import type { ChildProcess } from 'node:child_process'
import type { ScratchInterface } from '@orkestrel/test/server'
import type {
	BoardEntry,
	BoardStore,
} from '../../../../../.agents/skills/orkestrel-parallel/scripts/board.ts'
import type { TestBoardRecordInput, TestSkillRun } from '../../../../setupServer.js'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import {
	chmodSync,
	closeSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from 'node:fs'
import { hostname, tmpdir, userInfo } from 'node:os'
import { join } from 'node:path'
import { captureError, waitForCondition } from '@orkestrel/test'
import { createScratch } from '@orkestrel/test/server'
import { afterEach, describe, expect, it } from 'vitest'
import {
	BOARD_CATEGORIES,
	BOARD_HOOK_PREFIX,
	BOARD_HOOK_TIMEOUT_MS,
	BOARD_LINK_RETRY_DELAY_MS,
	BOARD_MAX_CAP_SECONDS,
	BOARD_MAX_ENTRIES,
	BOARD_MAX_TEXT_BYTES,
	BOARD_MAX_TTL_SECONDS,
	BOARD_PROTOCOL,
	BOARD_RESERVED_NAMES,
	BOARD_SESSION_MAX_AGE_MS,
	BOARD_STAGE_STALE_MS,
	OPTIONS,
	commitMessageStage,
	createStoreDirectories,
	evictBoardStore,
	executeWait,
	filterActiveEntries,
	isBoardWaiter,
	isPlainObject,
	isValidIdentity,
	knockWaiter,
	linkStageFile,
	main,
	matchesSafeSocketPath,
	readMessagesDirectory,
	readSeenSequences,
	readSessionLatestMtime,
	renderEntryLine,
	resolveGitCommonDir,
	resolveRoot,
	sanitizeBoardText,
	sharesDirectory,
	sliceUTF8Bytes,
	tryWriteSeen,
	unlinkUnblockedEntries,
} from '../../../../../.agents/skills/orkestrel-parallel/scripts/board.ts'
import {
	BOARD_SCRIPT,
	WORKSPACE_ROOT,
	buildBoardRecord,
	buildEnvironment,
	createCommittedRepository,
	denyDirectoryRead,
	runFlagRefusals,
	runSkillScript,
	spawnSkillScript,
	writeBoardRecord,
} from '../../../../setupServer.js'

const BOARD_SCRIPT_ABS = join(WORKSPACE_ROOT, BOARD_SCRIPT)
const ACTIVE_SCRATCHES: ScratchInterface[] = []

interface HookProcessRun {
	readonly status: number | null
	readonly stdout: string
	readonly stderr: string
}

interface HungHookRun extends HookProcessRun {
	readonly elapsedMs: number
}

interface SpawnedWaitProcess {
	readonly child: ChildProcess
	readonly result: Promise<HookProcessRun>
}

interface SnapshotEntry {
	readonly path: string
	readonly shape: 'dir' | 'file' | 'other'
	readonly mtimeMs: number
	readonly bytes?: string
}

function allocateScratch(prefix: string): ScratchInterface {
	const scratch = createScratch({ prefix })
	ACTIVE_SCRATCHES.push(scratch)
	return scratch
}

function requireBoardStore(root: string): BoardStore {
	const result = createStoreDirectories(root)
	if (!result.success) throw new Error(result.error)
	return result.value
}

function runBoard(
	args: readonly string[],
	options?: { readonly cwd?: string; readonly env?: Readonly<Record<string, string>> },
): TestSkillRun {
	return runSkillScript(BOARD_SCRIPT, args, options)
}

function runHookProcess(
	args: readonly string[],
	stdin: string,
	options?: { readonly cwd?: string; readonly env?: Readonly<Record<string, string>> },
): HookProcessRun {
	const result = spawnSync(process.execPath, [BOARD_SCRIPT_ABS, ...args], {
		cwd: options?.cwd ?? WORKSPACE_ROOT,
		encoding: 'utf8',
		input: stdin,
		env: buildEnvironment(options?.env),
		windowsHide: true,
		maxBuffer: 16 * 1024 * 1024,
	})
	return {
		status: result.status,
		stdout: result.stdout ?? '',
		stderr: result.stderr ?? '',
	}
}

async function spawnHungHookProcess(
	args: readonly string[],
	options?: { readonly cwd?: string; readonly env?: Readonly<Record<string, string>> },
): Promise<HungHookRun> {
	const started = performance.now()
	const child = spawn(process.execPath, [BOARD_SCRIPT_ABS, ...args], {
		cwd: options?.cwd ?? WORKSPACE_ROOT,
		env: buildEnvironment(options?.env),
		windowsHide: true,
		stdio: ['pipe', 'pipe', 'pipe'],
	})
	const stdoutChunks: string[] = []
	const stderrChunks: string[] = []
	child.stdout?.setEncoding('utf8')
	child.stderr?.setEncoding('utf8')
	child.stdout?.on('data', (chunk: string) => {
		stdoutChunks.push(chunk)
	})
	child.stderr?.on('data', (chunk: string) => {
		stderrChunks.push(chunk)
	})
	const [code]: readonly unknown[] = await once(child, 'close')
	const elapsedMs = performance.now() - started
	if (child.stdin !== null && !child.stdin.destroyed) {
		child.stdin.destroy()
	}
	return {
		status: typeof code === 'number' ? code : null,
		stdout: stdoutChunks.join(''),
		stderr: stderrChunks.join(''),
		elapsedMs,
	}
}

function spawnWaitProcess(
	args: readonly string[],
	options?: { readonly cwd?: string; readonly env?: Readonly<Record<string, string>> },
): SpawnedWaitProcess {
	const child = spawn(process.execPath, [BOARD_SCRIPT_ABS, ...args], {
		cwd: options?.cwd ?? WORKSPACE_ROOT,
		env: buildEnvironment(options?.env),
		windowsHide: true,
		stdio: ['ignore', 'pipe', 'pipe'],
	})
	const stdoutChunks: string[] = []
	const stderrChunks: string[] = []
	child.stdout?.setEncoding('utf8')
	child.stderr?.setEncoding('utf8')
	child.stdout?.on('data', (chunk: string) => {
		stdoutChunks.push(chunk)
	})
	child.stderr?.on('data', (chunk: string) => {
		stderrChunks.push(chunk)
	})
	const result = once(child, 'close').then(([code]) => ({
		status: typeof code === 'number' ? code : null,
		stdout: stdoutChunks.join(''),
		stderr: stderrChunks.join(''),
	}))
	return { child, result }
}

function hasPublishedWaiter(root: string): boolean {
	const waitersDir = join(root, 'waiters')
	if (!existsSync(waitersDir)) return false
	const files = readdirSync(waitersDir).filter((name) => name.endsWith('.json'))
	return files.some((name) => {
		try {
			const parsed: unknown = JSON.parse(readFileSync(join(waitersDir, name), 'utf8'))
			return isBoardWaiter(parsed)
		} catch {
			return false
		}
	})
}

async function waitForWaiterReady(root: string): Promise<void> {
	await waitForCondition(
		'board waiter descriptor published as valid JSON',
		() => hasPublishedWaiter(root),
		{ budget: 5_000, interval: 20 },
	)
}

function readJSONEntries(run: TestSkillRun): readonly BoardEntry[] {
	if (!isPlainObject(run.json) || !Array.isArray(run.json.entries)) return []
	return run.json.entries
}

function readStdoutJSON(stdout: string): Record<string, unknown> | undefined {
	const lines = stdout
		.split(/\r\n|\n/u)
		.map((line) => line.trim())
		.filter((line) => line !== '')
	const last = lines.at(-1)
	if (last === undefined) return undefined
	try {
		const parsed: unknown = JSON.parse(last)
		return isPlainObject(parsed) ? parsed : undefined
	} catch {
		return undefined
	}
}

function writeRawBoardMessage(
	messagesDir: string,
	sequence: number,
	fields: TestBoardRecordInput,
): string {
	return writeBoardRecord(messagesDir, sequence, buildBoardRecord(fields))
}

function buildLongText(bytes: number): string {
	return 'x'.repeat(bytes)
}

function createDirectoryLink(target: string, linkPath: string): void {
	symlinkSync(target, linkPath, process.platform === 'win32' ? 'junction' : 'dir')
}

function hashSessionId(sessionId: string): string {
	return createHash('sha256').update(sessionId).digest('hex')
}

function denyDirectoryWrite(dir: string): () => void {
	if (process.platform === 'win32') {
		const denied = spawnSync('icacls', [dir, '/deny', '*S-1-1-0:(W)'], {
			encoding: 'utf8',
			windowsHide: true,
		})
		if (denied.status !== 0) {
			throw new Error(`icacls deny write failed for ${dir}: ${denied.stderr}`)
		}
		return () => {
			spawnSync('icacls', [dir, '/remove:d', '*S-1-1-0'], { windowsHide: true })
		}
	}
	const before = statSync(dir).mode & 0o7777
	chmodSync(dir, 0o555)
	return () => {
		chmodSync(dir, before)
	}
}

function denySingleFileDelete(dir: string, filePath: string): () => void {
	if (process.platform !== 'win32') return denyDirectoryWrite(dir)
	const dirDenied = spawnSync('icacls', [dir, '/deny', '*S-1-1-0:(DC)'], {
		encoding: 'utf8',
		windowsHide: true,
	})
	if (dirDenied.status !== 0) {
		throw new Error(`icacls deny delete-child failed for ${dir}: ${dirDenied.stderr}`)
	}
	const fileDenied = spawnSync('icacls', [filePath, '/deny', '*S-1-1-0:(DE)'], {
		encoding: 'utf8',
		windowsHide: true,
	})
	if (fileDenied.status !== 0) {
		spawnSync('icacls', [dir, '/remove:d', '*S-1-1-0'], { windowsHide: true })
		throw new Error(`icacls deny delete failed for ${filePath}: ${fileDenied.stderr}`)
	}
	return () => {
		spawnSync('icacls', [filePath, '/remove:d', '*S-1-1-0'], { windowsHide: true })
		spawnSync('icacls', [dir, '/remove:d', '*S-1-1-0'], { windowsHide: true })
	}
}

function readStoreSnapshot(root: string, prefix = ''): readonly SnapshotEntry[] {
	const stat = lstatSync(root)
	if (!stat.isDirectory()) {
		return [
			{
				path: prefix,
				shape: stat.isFile() ? 'file' : 'other',
				mtimeMs: stat.mtimeMs,
				...(stat.isFile() ? { bytes: readFileSync(root, 'hex') } : {}),
			},
		]
	}
	const children = readdirSync(root).toSorted()
	return [
		{ path: prefix === '' ? '.' : prefix, shape: 'dir', mtimeMs: stat.mtimeMs },
		...children.flatMap((name) =>
			readStoreSnapshot(join(root, name), prefix === '' ? name : `${prefix}/${name}`),
		),
	]
}

describe('board.ts', () => {
	afterEach(() => {
		for (const scratch of ACTIVE_SCRATCHES.splice(0)) {
			scratch.destroy()
		}
	})

	describe('cli validation and secret preflight', () => {
		it('refuses unknown flags and ambiguous value flags through strict parseArgs', () => {
			expect(runFlagRefusals(BOARD_SCRIPT, OPTIONS)).toStrictEqual([])
		})

		it.each([
			['no mode', []],
			['two modes post and read', ['--post', '--read', '--as', 'a', '--text', 'hi']],
			['two modes status and wait', ['--status', '--wait', '--as', 'a']],
			['two modes retract and hook', ['--retract', '1', '--hook', 'claude']],
			['urgent flag passed to post', ['--post', '--as', 'a', '--text', 'hi', '--urgent']],
			['missing text on post', ['--post', '--as', 'a']],
			['empty text on post', ['--post', '--as', 'a', '--text', '']],
			['whitespace-only text on post', ['--post', '--as', 'a', '--text', '   ']],
			['ansi-only text on post', ['--post', '--as', 'a', '--text', '\u001b[31m\u001b[0m']],
			['multiline lf text on post', ['--post', '--as', 'a', '--text', 'line1\nline2']],
			['multiline cr text on post', ['--post', '--as', 'a', '--text', 'line1\rline2']],
			[
				'oversized utf8 text over 240 bytes',
				['--post', '--as', 'a', '--text', buildLongText(BOARD_MAX_TEXT_BYTES + 1)],
			],
			[
				'oversized multibyte utf8 text over 240 bytes',
				['--post', '--as', 'a', '--text', '€'.repeat(81)],
			],
			['invalid category on post', ['--post', '--as', 'a', '--text', 'hi', '--category', 'panic']],
			['passive topic using solo', ['--post', '--as', 'a', '--text', 'hi', '--topic', 'solo']],
			['passive topic using window', ['--post', '--as', 'a', '--text', 'hi', '--topic', 'window']],
			[
				'passive topic using withdraw',
				['--post', '--as', 'a', '--text', 'hi', '--topic', 'withdraw'],
			],
			['passive topic using hold', ['--post', '--as', 'a', '--text', 'hi', '--topic', 'hold']],
			['passive topic using stop', ['--post', '--as', 'a', '--text', 'hi', '--topic', 'stop']],
			['invalid uppercase topic', ['--post', '--as', 'a', '--text', 'hi', '--topic', 'BadTopic']],
			[
				'conflicting address scopes',
				['--post', '--as', 'a', '--text', 'hi', '--session', 'b', '--checkout', '.'],
			],
			['ttl zero', ['--post', '--as', 'a', '--text', 'hi', '--ttl', '0']],
			[
				'ttl over seven days',
				['--post', '--as', 'a', '--text', 'hi', '--ttl', String(BOARD_MAX_TTL_SECONDS + 1)],
			],
			['ttl non-integer', ['--post', '--as', 'a', '--text', 'hi', '--ttl', '1.5']],
			['missing identity on post without env', ['--post', '--text', 'hi']],
			['uppercase identity slug', ['--post', '--as', 'WorkerA', '--text', 'hi']],
			['retract sequence zero', ['--retract', '0', '--as', 'a']],
			['retract negative sequence', ['--retract', '-3', '--as', 'a']],
			['read after negative', ['--read', '--after', '-1']],
			['wait cap zero', ['--wait', '--as', 'a', '--cap', '0']],
			[
				'wait cap past launcher limit',
				['--wait', '--as', 'a', '--cap', String(BOARD_MAX_CAP_SECONDS + 1)],
			],
			['unknown hook harness', ['--hook', 'unknown']],
			['disallowed out flag on post', ['--post', '--as', 'a', '--text', 'hi', '--out', 'x.txt']],
			['disallowed as flag on status', ['--status', '--as', 'a']],
		])('exits 64 and creates no store on %s', (_label, args) => {
			const scratch = allocateScratch('board-cli-refusal-')
			const root = join(scratch.path, 'board')
			const run = runBoard(['--root', root, ...args], { env: { ORKESTREL_SESSION: '' } })
			expect(run.status).toBe(64)
			expect(run.stderr).toContain('usage: board.ts')
			expect(existsSync(root)).toBe(false)
		})

		it('names --category when --urgent or urgent --topic is passed to --post', () => {
			const scratch = allocateScratch('board-urgent-name-')
			const root = join(scratch.path, 'board')
			const urgentFlag = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'a',
				'--text',
				'hi',
				'--urgent',
			])
			const topicWord = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'a',
				'--text',
				'hi',
				'--topic',
				'hold',
			])
			expect(urgentFlag.status).toBe(64)
			expect(urgentFlag.stderr).toContain('--category')
			expect(topicWord.status).toBe(64)
			expect(topicWord.stderr).toContain('--category')
		})

		it('refuses every Windows reserved device name in session identities with or without extension', () => {
			const reservedSample = [...BOARD_RESERVED_NAMES].flatMap((name) => [
				name,
				`${name}.txt`,
				`${name}:s`,
			])
			expect(reservedSample.every((name) => !isValidIdentity(name))).toBe(true)
			expect(isValidIdentity('worker-1_a:b.c')).toBe(true)
			expect(isValidIdentity('con1')).toBe(true)
			const scratch = allocateScratch('board-reserved-')
			const root = join(scratch.path, 'board')
			const run = runBoard(['--root', root, '--post', '--as', 'con.json', '--text', 'hi'])
			expect(run.status).toBe(64)
			expect(existsSync(root)).toBe(false)
		})

		it('uses ORKESTREL_SESSION as fallback identity and refuses invalid env identity', () => {
			const scratch = allocateScratch('board-env-id-')
			const root = join(scratch.path, 'board')
			const okRun = runBoard(['--root', root, '--post', '--text', 'from env', '--json'], {
				env: { ORKESTREL_SESSION: 'env-session-1' },
			})
			expect(okRun.status).toBe(0)
			expect(okRun.json).toStrictEqual({
				sequence: 1,
				retries: 0,
				supersedes: [],
				knocked: 0,
				removed: 0,
			})
			const readRun = runBoard(['--root', root, '--read', '--json'], {
				env: { ORKESTREL_SESSION: '' },
			})
			expect(readRun.status).toBe(0)
			expect(readJSONEntries(readRun)[0]?.message.sender).toBe('env-session-1')

			const badRun = runBoard(['--root', root, '--post', '--text', 'bad env'], {
				env: { ORKESTREL_SESSION: 'nul' },
			})
			expect(badRun.status).toBe(64)
		})

		it('strips BOM and control characters in sanitizeBoardText while preserving spacing on tabs and newlines', () => {
			expect(
				sanitizeBoardText(' \u001b[31msk-\ufeffant-123\tline\nend\u0007\u0085\u001b[0m '),
			).toBe('sk-ant-123 line end')
			expect(sliceUTF8Bytes('aa€b', 4)).toBe('aa')
			expect(sliceUTF8Bytes('ab€c', 4)).toBe('ab')
			expect(sliceUTF8Bytes('😀a', 3)).toBe('')
			expect(sliceUTF8Bytes('😀a', 4)).toBe('😀')
			expect(
				renderEntryLine({
					sequence: 1,
					message: {
						protocol: BOARD_PROTOCOL,
						sender: 'peer',
						host: hostname(),
						platform: process.platform,
						cwd: WORKSPACE_ROOT,
						posted: 1,
						expiry: 2,
						topic: 'safe\nboard:\u001b[31mspoof',
						text: 'hello',
					},
				}),
			).toBe(
				'board: sequence=1 category=notice sender="peer" scope=host topic=safe board:spoof text="hello"',
			)
		})

		it.each([
			['.env', 'dotenv environment file'],
			['.env.local', 'dotenv environment file'],
			['config/.env.production', 'dotenv environment file'],
			['.npmrc', 'npm authentication config'],
			['.npmrc:$DATA', 'npm authentication config'],
			['.npmrc.', 'npm authentication config'],
			['config/.npmrc . :$DATA', 'npm authentication config'],
			['C:.npmrc', 'npm authentication config'],
			['auth.json', 'JSON auth credential file'],
			['sub/my-auth-tokens.json', 'JSON auth credential file'],
			['certs/server.pem', 'PEM private key or certificate'],
			['keys/private.key', 'key material file'],
			['certs/keystore.p12', 'PKCS12 keystore (.p12)'],
			['certs/keystore.pfx', 'PKCS12 keystore (.pfx)'],
			['certs/keystore.pkcs12', 'PKCS12 keystore (.pkcs12)'],
			['certs/trust.jks', 'Java keystore (.jks)'],
			['credentials', 'credentials file'],
			['credentials.json', 'credentials file'],
			['gcloud/application_default_credentials.json', 'Google application default credentials'],
			['keys/my-service-account.json', 'service account credential file'],
			['.pypirc', 'PyPI credential file'],
			['.netrc', 'netrc credential file'],
			['.git-credentials', 'git credential store'],
			['id_rsa', 'RSA private key'],
			['id_rsa.pub', 'RSA private key'],
			['id_ed25519', 'Ed25519 private key'],
			['keys/id_ed25519.pub', 'Ed25519 private key'],
			['~/.ssh/id_ecdsa', 'SSH configuration or key directory'],
			['.aws/config', 'AWS credential directory'],
			['.azure/accessTokens.json', 'Azure credential directory'],
			['.kube/config', 'Kubernetes config directory'],
			['.gnupg/secring.gpg', 'GnuPG keyring directory'],
			['.docker/config.json', 'Docker client credential file'],
			['kubeconfig', 'Kubernetes kubeconfig file'],
			['.config/gh/hosts.yml', 'GitHub CLI credential directory'],
			['.config/gcloud/access_tokens.db', 'Google Cloud SDK credential directory'],
			['.local/share/keyrings/login.keyring', 'GNOME keyring storage directory'],
		])(
			'refuses secret file path %s naming its rule with exit 64 before staging',
			(secretFile, ruleLabel) => {
				const scratch = allocateScratch('board-secret-file-')
				const root = join(scratch.path, 'board')
				const run = runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--text',
					'refused',
					'--file',
					secretFile,
				])
				expect(run.status).toBe(64)
				expect(run.stderr).toContain(ruleLabel)
				expect(existsSync(root)).toBe(false)
			},
		)

		it.each([
			['sk-ant-123456', 'Anthropic key prefix'],
			['sk-\ufeffant-123456', 'Anthropic key prefix'],
			['sk-\u001b[31mant-123456\u001b[0m', 'Anthropic key prefix'],
			['sk-proj-abcdef', 'OpenAI project key prefix'],
			['ghp_token123', 'GitHub personal access token prefix'],
			['github_pat_abc123', 'GitHub fine-grained token prefix'],
			['npm_1234567890abcdefghij', 'npm access token'],
			['AIzaSySecretKey', 'Google API key prefix'],
			['-----BEGIN RSA PRIVATE KEY-----', 'PEM private key header'],
			['CURSOR_API_KEY=secret', 'named provider credential assignment'],
			['ANTHROPIC_API_KEY = secret', 'named provider credential assignment'],
			['OPENAI_API_KEY=secret', 'named provider credential assignment'],
			['GEMINI_API_KEY=secret', 'named provider credential assignment'],
			['ANTIGRAVITY_CSRF_TOKEN=secret', 'named provider credential assignment'],
			['MY_SERVICE_PASSWORD=secret', 'secret environment assignment'],
			['APP_TOKEN=secret', 'secret environment assignment'],
			['TOKEN=secret', 'secret environment assignment'],
			['api_key=secret', 'secret environment assignment'],
			['SECRET = secret', 'secret environment assignment'],
			['password=secret', 'secret environment assignment'],
		])(
			'refuses secret text %s naming its rule with exit 64 before staging',
			(secretText, ruleLabel) => {
				const scratch = allocateScratch('board-secret-text-')
				const root = join(scratch.path, 'board')
				const run = runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--text',
					`prefix ${secretText}`,
				])
				expect(run.status).toBe(64)
				expect(run.stderr).toContain(ruleLabel)
				expect(existsSync(root)).toBe(false)
			},
		)

		it('accepts benign npm_config_cache text and ordinary file paths', () => {
			const scratch = allocateScratch('board-npm-config-cache-')
			const root = join(scratch.path, 'board')
			const run = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'worker-a',
				'--text',
				'isolating npm_config_cache in temp dir',
				'--file',
				'src/index.ts',
			])
			expect(run.status).toBe(0)
			expect(run.stdout).toBe('board: posted sequence=1 notice\n')
		})

		it('resolves the default board root under ~/.orkestrel/board and accepts 240-byte text with safe --file', () => {
			expect(resolveRoot()).toBe(join(userInfo().homedir, '.orkestrel', 'board'))
			const scratch = allocateScratch('board-defaults-')
			const root = join(scratch.path, 'board')
			const exact240 = buildLongText(BOARD_MAX_TEXT_BYTES)
			const postRun = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'worker-a',
				'--text',
				`\u001b[32m${exact240}\u001b[0m`,
				'--file',
				'src/index.ts',
				'--json',
			])
			expect(postRun.status).toBe(0)
			const readRun = runBoard(['--root', root, '--read', '--json'])
			expect(readRun.status).toBe(0)
			const entries = readJSONEntries(readRun)
			expect(entries).toHaveLength(1)
			expect(entries[0]?.message.text).toBe(exact240)
			expect(entries[0]?.message.file).toBe('src/index.ts')
			expect((entries[0]?.message.expiry ?? 0) - (entries[0]?.message.posted ?? 0)).toBe(86_400_000)
		})

		it.each([
			['solo', 900_000],
			['withdraw', 900_000],
			['window', 7_200_000],
			['hold', 7_200_000],
			['stop', 7_200_000],
		])('applies default ttl for category %s', (category, expectedMs) => {
			const scratch = allocateScratch(`board-ttl-${category}-`)
			const root = join(scratch.path, 'board')
			const postRun = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'worker-a',
				'--category',
				category,
				'--text',
				`category ${category}`,
			])
			expect(postRun.status).toBe(0)
			const readRun = runBoard(['--root', root, '--read', '--json'])
			expect(readRun.status).toBe(0)
			const entries = readJSONEntries(readRun)
			expect((entries[0]?.message.expiry ?? 0) - (entries[0]?.message.posted ?? 0)).toBe(expectedMs)
		})

		it('refuses serialized stage JSON exceeding 4096 UTF-8 bytes with exit 64 before creating an absent store', () => {
			const scratch = allocateScratch('board-stage-limit-')
			const absentRoot = join(scratch.path, 'absent-board')
			const hugeFile = `notes/${'a'.repeat(4_100)}.txt`
			const absentRun = runBoard([
				'--root',
				absentRoot,
				'--post',
				'--as',
				'worker-a',
				'--text',
				'short',
				'--file',
				hugeFile,
			])
			expect(absentRun.status).toBe(64)
			expect(existsSync(absentRoot)).toBe(false)

			const existingRoot = join(scratch.path, 'existing-board')
			createStoreDirectories(existingRoot)
			const existingRun = runBoard([
				'--root',
				existingRoot,
				'--post',
				'--as',
				'worker-a',
				'--text',
				'short',
				'--file',
				hugeFile,
			])
			expect(existingRun.status).toBe(64)
			expect(readdirSync(join(existingRoot, 'stages'))).toStrictEqual([])
			expect(readdirSync(join(existingRoot, 'messages'))).toStrictEqual([])
		})
	})

	describe('atomic publishing, supersession, retraction, and eviction', () => {
		it('allocates contiguous sequences under concurrent linkSync contention without residual stages', async () => {
			const scratch = allocateScratch('board-concurrent-')
			const root = join(scratch.path, 'board')
			const count = 12
			const runs = await Promise.all(
				Array.from({ length: count }, (_item, index) =>
					spawnSkillScript(
						BOARD_SCRIPT,
						[
							'--root',
							root,
							'--post',
							'--as',
							`worker-${String(index)}`,
							'--text',
							`notice ${String(index)}`,
							'--json',
						],
						{ cwd: scratch.path },
					),
				),
			)
			expect(runs.every((run) => run.status === 0)).toBe(true)
			const sequences = runs
				.map((run) => (isPlainObject(run.json) ? run.json.sequence : undefined))
				.filter((seq): seq is number => typeof seq === 'number')
				.toSorted((left, right) => left - right)
			expect(sequences).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
			const stored = readMessagesDirectory(join(root, 'messages'))
			expect(stored.success).toBe(true)
			expect(stored.success ? stored.value.length : 0).toBe(count)
			expect(readdirSync(join(root, 'stages'))).toStrictEqual([])
		})

		it('recomputes supersedes and preserves a single active entry across concurrent same-sender posts', async () => {
			const scratch = allocateScratch('board-concurrent-supersede-')
			const root = join(scratch.path, 'board')
			const count = 8
			const runs = await Promise.all(
				Array.from({ length: count }, (_item, index) =>
					spawnSkillScript(
						BOARD_SCRIPT,
						[
							'--root',
							root,
							'--post',
							'--as',
							'same-sender',
							'--category',
							'hold',
							'--text',
							`claim ${String(index)}`,
							'--json',
						],
						{ cwd: scratch.path },
					),
				),
			)
			expect(runs.every((run) => run.status === 0)).toBe(true)
			const stored = readMessagesDirectory(join(root, 'messages'))
			expect(stored.success).toBe(true)
			expect(stored.success ? stored.value.length : 0).toBe(count)
			const activeRun = runBoard(['--root', root, '--read', '--all', '--json'])
			expect(activeRun.status).toBe(0)
			const active = readJSONEntries(activeRun)
			expect(active).toHaveLength(1)

			const dirs = requireBoardStore(join(scratch.path, 'race-unit'))
			const now = Date.now()
			writeRawBoardMessage(dirs.messages, 1, {
				sender: 'same-sender',
				posted: now - 500,
				expiry: now + 60_000,
				cwd: scratch.path,
				category: 'hold',
				text: 'first claim',
			})
			const committed = await commitMessageStage(
				dirs,
				{
					protocol: BOARD_PROTOCOL,
					sender: 'same-sender',
					host: hostname(),
					platform: process.platform,
					cwd: scratch.path,
					posted: now,
					expiry: now + 60_000,
					category: 'hold',
					text: 'second claim',
				},
				1,
			)
			expect(committed).toStrictEqual({ sequence: 2, retries: 1, supersedes: [1] })
			const unitEntries = readMessagesDirectory(dirs.messages)
			expect(unitEntries.success).toBe(true)
			const unitActive = filterActiveEntries(unitEntries.success ? unitEntries.value : [], {
				now,
				host: hostname(),
				all: true,
			})
			expect(unitActive.map((entry) => entry.sequence)).toStrictEqual([2])
			expect(readdirSync(dirs.stages)).toStrictEqual([])
		})

		it('advances sequence on EEXIST collision in linkStageFile', async () => {
			const scratch = allocateScratch('board-eexist-')
			const messagesDir = scratch.ensure('messages')
			const stageFile = scratch.write('stage.json', '{"protocol":1}\n')
			writeFileSync(join(messagesDir, '000000000001.json'), '{"protocol":1}\n', 'utf8')
			writeFileSync(join(messagesDir, '000000000002.json'), '{"protocol":1}\n', 'utf8')
			const result = await linkStageFile(stageFile, messagesDir, 1)
			expect(result).toStrictEqual({ sequence: 3, retries: 1 })
			expect(existsSync(join(messagesDir, '000000000003.json'))).toBe(true)
		})

		it('retries linkStageFile on EPERM within bounded delay before failing', async (context) => {
			context.skip(
				process.platform !== 'win32',
				'POSIX chmodSync raises EACCES rather than EPERM on directory link denial',
			)
			const scratch = allocateScratch('board-eperm-retry-')
			const messagesDir = scratch.ensure('messages')
			const stageFile = scratch.write('stage.json', '{"protocol":1}\n')
			const restore = denyDirectoryWrite(messagesDir)
			const started = performance.now()
			try {
				const err = await linkStageFile(stageFile, messagesDir, 1).then(
					() => undefined,
					(reason: unknown) => reason,
				)
				const elapsed = performance.now() - started
				expect(err).toBeInstanceOf(Error)
				expect(elapsed).toBeGreaterThanOrEqual(BOARD_LINK_RETRY_DELAY_MS * 3)
			} finally {
				restore()
			}
		})

		it('never supersedes casual un-topicd notices while superseding matching topic or category entries', () => {
			const scratch = allocateScratch('board-supersede-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(['--root', root, '--post', '--as', 'worker-a', '--text', 'casual one']).status,
			).toBe(0)
			expect(
				runBoard(['--root', root, '--post', '--as', 'worker-a', '--text', 'casual two']).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--topic',
					'build',
					'--text',
					'topic one',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--topic',
					'build',
					'--text',
					'topic two',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--category',
					'hold',
					'--text',
					'hold one',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--category',
					'hold',
					'--text',
					'hold two',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-b',
					'--category',
					'hold',
					'--text',
					'hold b',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--category',
					'hold',
					'--session',
					'peer-1',
					'--text',
					'hold peer-1',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--category',
					'hold',
					'--session',
					'peer-2',
					'--text',
					'hold peer-2',
				]).status,
			).toBe(0)

			const readRun = runBoard(['--root', root, '--read', '--all', '--json'])
			expect(readRun.status).toBe(0)
			const entries = readJSONEntries(readRun)
			expect(entries.map((entry) => entry.message.text)).toStrictEqual([
				'casual one',
				'casual two',
				'topic two',
				'hold two',
				'hold b',
				'hold peer-1',
				'hold peer-2',
			])
			expect(entries[2]?.message.supersedes).toStrictEqual([3])
			expect(entries[3]?.message.supersedes).toStrictEqual([5])
			expect('sequence' in (entries[0]?.message ?? {})).toBe(false)
		})

		it('enforces retract ownership and appends byte-identical tombstones even while target handle remains open', () => {
			const scratch = allocateScratch('board-retract-')
			const root = join(scratch.path, 'board')
			const postRun = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'owner-1',
				'--category',
				'hold',
				'--text',
				'lock test',
				'--json',
			])
			expect(postRun.status).toBe(0)
			const targetFile = join(root, 'messages', '000000000001.json')
			const targetBytesBefore = readFileSync(targetFile)
			const fd = openSync(targetFile, 'r')
			try {
				const wrongOwner = runBoard(['--root', root, '--retract', '1', '--as', 'other-1'])
				expect(wrongOwner.status).toBe(75)

				const missingEntry = runBoard(['--root', root, '--retract', '999', '--as', 'owner-1'])
				expect(missingEntry.status).toBe(75)

				const ownerRetract = runBoard([
					'--root',
					root,
					'--retract',
					'1',
					'--as',
					'owner-1',
					'--json',
				])
				expect(ownerRetract.status).toBe(0)
				expect(ownerRetract.json).toStrictEqual({ sequence: 2, retracts: 1 })
				expect(readFileSync(targetFile)).toStrictEqual(targetBytesBefore)

				const plainRetract = runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'owner-1',
					'--text',
					'second post',
				])
				expect(plainRetract.status).toBe(0)
				expect(plainRetract.stdout).toBe('board: posted sequence=3 notice\n')
				const retractText = runBoard(['--root', root, '--retract', '3', '--as', 'owner-1'])
				expect(retractText.status).toBe(0)
				expect(retractText.stdout).toBe('board: retracted sequence=3 at sequence=4\n')

				const readAfter = runBoard(['--root', root, '--read', '--json'])
				expect(readAfter.status).toBe(0)
				expect(readJSONEntries(readAfter)).toStrictEqual([])

				const statusAfter = runBoard(['--root', root, '--status', '--json'])
				expect(statusAfter.status).toBe(0)
				expect(isPlainObject(statusAfter.json) ? statusAfter.json.settled : undefined).toBe(4)
				expect(isPlainObject(statusAfter.json) ? statusAfter.json.active : undefined).toBe(0)
			} finally {
				closeSync(fd)
			}
		})

		it('evicts expired, settled, stale stages, old sessions, and excess passive entries while preserving urgent entries', () => {
			const scratch = allocateScratch('board-evict-')
			const root = join(scratch.path, 'board')
			const messagesDir = scratch.ensure('board/messages')
			const stagesDir = scratch.ensure('board/stages')
			const sessionsDir = scratch.ensure('board/sessions')
			const now = Date.now()

			for (const index of Array.from({ length: 5 }, (_item, offset) => offset + 1)) {
				writeRawBoardMessage(messagesDir, index, {
					sender: 'worker-a',
					posted: now - 5_000,
					expiry: now - 1_000,
					cwd: scratch.path,
					text: `expired ${String(index)}`,
				})
			}
			writeRawBoardMessage(messagesDir, 6, {
				sender: 'worker-a',
				posted: now - 5_000,
				expiry: now + 60_000,
				cwd: scratch.path,
				category: 'hold',
				text: 'retracted urgent',
			})
			writeRawBoardMessage(messagesDir, 7, {
				sender: 'worker-a',
				posted: now - 4_000,
				expiry: now + 60_000,
				cwd: scratch.path,
				retracts: 6,
			})
			for (const index of [8, 9, 10]) {
				writeRawBoardMessage(messagesDir, index, {
					sender: 'worker-a',
					posted: now - 3_000,
					expiry: now + 600_000,
					cwd: scratch.path,
					category: 'stop',
					text: `active urgent ${String(index)}`,
				})
			}
			for (const index of Array.from({ length: 520 }, (_item, offset) => offset + 11)) {
				writeRawBoardMessage(messagesDir, index, {
					sender: 'worker-b',
					posted: now - 2_000,
					expiry: now + 600_000,
					cwd: scratch.path,
					text: `passive ${String(index)}`,
				})
			}

			const staleStage = join(stagesDir, 'stale.stage')
			const freshStage = join(stagesDir, 'fresh.stage')
			writeFileSync(staleStage, '{}\n', 'utf8')
			writeFileSync(freshStage, '{}\n', 'utf8')
			const staleEpoch = new Date(now - BOARD_STAGE_STALE_MS - 30_000)
			utimesSync(staleStage, staleEpoch, staleEpoch)

			const oldSession = join(sessionsDir, hashSessionId('old-session'))
			const oldSeen = join(oldSession, 'seen')
			mkdirSync(oldSeen, { recursive: true })
			const oldMarker = join(oldSeen, '000000000001.json')
			writeFileSync(oldMarker, '{"seen":1}\n', 'utf8')
			const expiredSessionEpoch = new Date(now - BOARD_SESSION_MAX_AGE_MS - 60_000)
			utimesSync(oldMarker, expiredSessionEpoch, expiredSessionEpoch)
			utimesSync(oldSeen, expiredSessionEpoch, expiredSessionEpoch)
			utimesSync(oldSession, expiredSessionEpoch, expiredSessionEpoch)

			const freshSession = join(sessionsDir, hashSessionId('fresh-session'))
			mkdirSync(join(freshSession, 'seen'), { recursive: true })
			writeFileSync(join(freshSession, 'seen', '000000000001.json'), '{"seen":1}\n', 'utf8')

			const postRun = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'worker-c',
				'--text',
				'trigger prune',
				'--json',
			])
			expect(postRun.status).toBe(0)
			const remainingFiles = readdirSync(messagesDir)
			expect(remainingFiles).toHaveLength(BOARD_MAX_ENTRIES)
			const remainingEntries = readMessagesDirectory(messagesDir)
			expect(remainingEntries.success).toBe(true)
			const activeTexts = (remainingEntries.success ? remainingEntries.value : []).map(
				(entry) => entry.message.text,
			)
			expect(activeTexts).toContain('active urgent 8')
			expect(activeTexts).toContain('active urgent 9')
			expect(activeTexts).toContain('active urgent 10')
			expect(activeTexts).not.toContain('retracted urgent')
			expect(existsSync(staleStage)).toBe(false)
			expect(existsSync(freshStage)).toBe(true)
			expect(existsSync(oldSession)).toBe(false)
			expect(existsSync(freshSession)).toBe(true)
		})

		it('retains all unexpired urgent entries even when urgent entries alone exceed 512', () => {
			const scratch = allocateScratch('board-urgent-retention-')
			const root = scratch.ensure('board')
			const messagesDir = scratch.ensure('board/messages')
			const stagesDir = scratch.ensure('board/stages')
			const sessionsDir = scratch.ensure('board/sessions')
			const waitersDir = scratch.ensure('board/waiters')
			const socketsDir = scratch.ensure('board/sockets')
			const now = Date.now()
			for (const index of Array.from({ length: 515 }, (_item, offset) => offset + 1)) {
				writeRawBoardMessage(messagesDir, index, {
					sender: 'worker-a',
					posted: now,
					expiry: now + 60_000,
					cwd: scratch.path,
					category: 'hold',
					text: `urgent ${String(index)}`,
				})
			}
			for (const index of [516, 517, 518, 519, 520]) {
				writeRawBoardMessage(messagesDir, index, {
					sender: 'worker-b',
					posted: now,
					expiry: now + 60_000,
					cwd: scratch.path,
					text: `passive ${String(index)}`,
				})
			}
			const summary = evictBoardStore(
				{
					root,
					messages: messagesDir,
					stages: stagesDir,
					sessions: sessionsDir,
					waiters: waitersDir,
					sockets: socketsDir,
				},
				now,
				hostname(),
			)
			expect(summary.passive).toBe(5)
			expect(readdirSync(messagesDir)).toHaveLength(515)
		})

		it('never resurrects a superseded entry when its shorter-ttl superseder expires first or target stays locked', () => {
			const scratch = allocateScratch('board-nonresurrect-short-ttl-')
			const dirs = requireBoardStore(join(scratch.path, 'board'))
			const now = Date.now()
			writeRawBoardMessage(dirs.messages, 1, {
				sender: 'worker-a',
				posted: now - 10_000,
				expiry: now + 7_200_000,
				cwd: scratch.path,
				category: 'window',
				text: 'freeze',
			})
			writeRawBoardMessage(dirs.messages, 2, {
				sender: 'worker-a',
				posted: now - 6_000,
				expiry: now - 1_000,
				cwd: scratch.path,
				category: 'window',
				text: 'all-clear',
				supersedes: [1],
			})
			const unlockedSummary = evictBoardStore(dirs, now, hostname())
			expect(unlockedSummary.settled).toBe(1)
			expect(unlockedSummary.expired).toBe(1)
			expect(readdirSync(dirs.messages)).toStrictEqual([])

			const lockedDirs = requireBoardStore(join(scratch.path, 'locked-board'))
			const targetFile = writeRawBoardMessage(lockedDirs.messages, 1, {
				sender: 'worker-a',
				posted: now - 10_000,
				expiry: now + 7_200_000,
				cwd: scratch.path,
				category: 'window',
				text: 'locked freeze',
			})
			const supersederFile = writeRawBoardMessage(lockedDirs.messages, 2, {
				sender: 'worker-a',
				posted: now - 6_000,
				expiry: now - 1_000,
				cwd: scratch.path,
				category: 'window',
				text: 'locked all-clear',
				supersedes: [1],
			})
			const releaseLock = denySingleFileDelete(lockedDirs.messages, targetFile)
			try {
				evictBoardStore(lockedDirs, now, hostname())
				expect(existsSync(targetFile)).toBe(true)
				expect(existsSync(supersederFile)).toBe(true)
				const readDuringLockRun = runBoard(['--root', lockedDirs.root, '--read', '--all', '--json'])
				expect(readDuringLockRun.status).toBe(0)
				const readDuringLock = readJSONEntries(readDuringLockRun)
				expect(readDuringLock).toStrictEqual([])
			} finally {
				releaseLock()
			}
			evictBoardStore(lockedDirs, now, hostname())
			expect(readdirSync(lockedDirs.messages)).toStrictEqual([])
		})

		it('retains a passive superseder while its superseded target remains locked under passive capacity eviction', () => {
			const scratch = allocateScratch('board-nonresurrect-passive-')
			const dirs = requireBoardStore(join(scratch.path, 'board'))
			const now = Date.now()
			const targetFile = writeRawBoardMessage(dirs.messages, 1, {
				sender: 'worker-a',
				posted: now - 10_000,
				expiry: now + 600_000,
				cwd: scratch.path,
				topic: 'build',
				text: 'old build notice',
			})
			const supersederFile = writeRawBoardMessage(dirs.messages, 2, {
				sender: 'worker-a',
				posted: now - 5_000,
				expiry: now + 600_000,
				cwd: scratch.path,
				topic: 'build',
				text: 'new build notice',
				supersedes: [1],
			})
			for (const index of Array.from({ length: 520 }, (_item, offset) => offset + 3)) {
				writeRawBoardMessage(dirs.messages, index, {
					sender: 'worker-b',
					posted: now,
					expiry: now + 600_000,
					cwd: scratch.path,
					text: `passive ${String(index)}`,
				})
			}
			const releaseLock = denySingleFileDelete(dirs.messages, targetFile)
			try {
				evictBoardStore(dirs, now, hostname())
				expect(existsSync(targetFile)).toBe(true)
				expect(existsSync(supersederFile)).toBe(true)
				const activeAfterLockRun = runBoard([
					'--root',
					dirs.root,
					'--read',
					'--topic',
					'build',
					'--all',
					'--json',
				])
				expect(activeAfterLockRun.status).toBe(0)
				const activeAfterLock = readJSONEntries(activeAfterLockRun)
				expect(activeAfterLock.map((entry) => entry.sequence)).toStrictEqual([2])
			} finally {
				releaseLock()
			}
		})

		it('blocks unlinking a settling entry while any target remains in remainingSeqs', () => {
			const scratch = allocateScratch('board-unlink-unblocked-')
			const dirs = requireBoardStore(join(scratch.path, 'board'))
			const now = Date.now()
			writeRawBoardMessage(dirs.messages, 1, {
				sender: 'worker-a',
				posted: now - 10_000,
				expiry: now + 600_000,
				cwd: scratch.path,
				category: 'window',
				text: 'hold',
			})
			const supersederFile = writeRawBoardMessage(dirs.messages, 2, {
				sender: 'worker-a',
				posted: now - 5_000,
				expiry: now + 600_000,
				cwd: scratch.path,
				category: 'window',
				text: 'clear',
				supersedes: [1],
			})
			const listing = readMessagesDirectory(dirs.messages)
			if (!listing.success) throw new Error('expected readable messages directory')
			const supersederEntry = listing.value.find((entry) => entry.sequence === 2)
			if (supersederEntry === undefined) throw new Error('expected superseder entry')

			expect(
				unlinkUnblockedEntries(dirs.messages, [supersederEntry], new Set([1, 2])),
			).toStrictEqual([])
			expect(existsSync(supersederFile)).toBe(true)

			const unblocked = unlinkUnblockedEntries(dirs.messages, [supersederEntry], new Set([2]))
			expect(unblocked.map((entry) => entry.sequence)).toStrictEqual([2])
			expect(existsSync(supersederFile)).toBe(false)
		})
	})

	describe('read-only views, addressing, worktrees, and root safety', () => {
		it('exits 0 cleanly on absent root, preserves populated store mtimes on --read and --status, and prints single --out line', () => {
			const scratch = allocateScratch('board-readonly-')
			const absentRoot = join(scratch.path, 'absent-board')

			const readAbsent = runBoard(['--root', absentRoot, '--read'])
			expect(readAbsent.status).toBe(0)
			expect(readAbsent.stdout).toBe('')
			expect(existsSync(absentRoot)).toBe(false)

			const statusAbsent = runBoard(['--root', absentRoot, '--status', '--json'])
			expect(statusAbsent.status).toBe(0)
			expect(isPlainObject(statusAbsent.json) ? statusAbsent.json.exists : undefined).toBe(false)
			expect(existsSync(absentRoot)).toBe(false)

			const populatedRoot = join(scratch.path, 'populated')
			expect(
				runBoard([
					'--root',
					populatedRoot,
					'--post',
					'--as',
					'worker-a',
					'--category',
					'window',
					'--topic',
					'window-a',
					'--text',
					'urgent window',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					populatedRoot,
					'--post',
					'--as',
					'worker-b',
					'--topic',
					'notes',
					'--text',
					'passive note',
				]).status,
			).toBe(0)

			const snapshotBefore = readStoreSnapshot(populatedRoot)
			const plainRead = runBoard(['--root', populatedRoot, '--read'])
			expect(plainRead.status).toBe(0)
			expect(plainRead.stdout).toContain('board: sequence=1 category=window')
			expect(plainRead.stdout).not.toContain('seq=')

			const urgentOut = join(scratch.path, 'out', 'urgent.json')
			const urgentRead = runBoard([
				'--root',
				populatedRoot,
				'--read',
				'--urgent',
				'--json',
				'--out',
				urgentOut,
			])
			expect(urgentRead.status).toBe(0)
			expect(urgentRead.stdout).toBe(`board: wrote ${urgentOut}\n`)
			const urgentParsed: unknown = JSON.parse(readFileSync(urgentOut, 'utf8'))
			expect(
				isPlainObject(urgentParsed) && Array.isArray(urgentParsed.entries)
					? urgentParsed.entries.length
					: 0,
			).toBe(1)

			const statusOut = join(scratch.path, 'out', 'status.txt')
			const statusWrite = runBoard([
				'--root',
				populatedRoot,
				'--status',
				'--json',
				'--out',
				statusOut,
			])
			expect(statusWrite.status).toBe(0)
			expect(statusWrite.stdout).toBe(`board: wrote ${statusOut}\n`)
			const statusFileParsed: unknown = JSON.parse(readFileSync(statusOut, 'utf8'))
			expect(isPlainObject(statusFileParsed) ? statusFileParsed.active : undefined).toBe(2)

			const statusPlainOut = join(scratch.path, 'out', 'status-plain.txt')
			const statusPlainWrite = runBoard([
				'--root',
				populatedRoot,
				'--status',
				'--out',
				statusPlainOut,
			])
			expect(statusPlainWrite.status).toBe(0)
			expect(statusPlainWrite.stdout).toBe(`board: wrote ${statusPlainOut}\n`)
			expect(readFileSync(statusPlainOut, 'utf8')).toContain('active=2 urgent=1 passive=1')

			expect(readStoreSnapshot(populatedRoot)).toStrictEqual(snapshotBefore)

			const blockedOutDir = scratch.ensure('out/existing-dir')
			const failedOutRead = runBoard(['--root', populatedRoot, '--read', '--out', blockedOutDir])
			expect(failedOutRead.status).toBe(75)
			const failedOutStatus = runBoard([
				'--root',
				populatedRoot,
				'--status',
				'--out',
				blockedOutDir,
			])
			expect(failedOutStatus.status).toBe(75)

			const topicAfterRead = runBoard([
				'--root',
				populatedRoot,
				'--read',
				'--topic',
				'notes',
				'--after',
				'1',
				'--json',
			])
			expect(topicAfterRead.status).toBe(0)
			expect(readJSONEntries(topicAfterRead).map((entry) => entry.sequence)).toStrictEqual([2])

			writeFileSync(join(populatedRoot, 'messages', '000000000003.json'), '{truncated', 'utf8')
			const readWithCorrupt = runBoard(['--root', populatedRoot, '--read', '--json'])
			expect(readWithCorrupt.status).toBe(0)
			expect(readJSONEntries(readWithCorrupt)).toHaveLength(2)
			const statusWithCorrupt = runBoard(['--root', populatedRoot, '--status', '--json'])
			expect(statusWithCorrupt.status).toBe(0)
			expect(
				isPlainObject(statusWithCorrupt.json) ? statusWithCorrupt.json.corrupt : undefined,
			).toBe(1)
		})

		it('routes session, checkout, repository across real linked git worktrees, and --all views', () => {
			const scratch = allocateScratch('board-addressing-')
			const root = join(scratch.path, 'board')
			const mainRepo = scratch.ensure('main-repo')
			createCommittedRepository(mainRepo)
			const worktreeDir = join(scratch.path, 'linked-wt')
			const wtAdd = spawnSync('git', ['worktree', 'add', '-b', 'wt-branch', worktreeDir], {
				cwd: mainRepo,
				encoding: 'utf8',
				windowsHide: true,
			})
			expect(wtAdd.status).toBe(0)
			const wtNested = join(worktreeDir, 'nested', 'pkg')
			mkdirSync(wtNested, { recursive: true })
			const unrelatedRepo = scratch.ensure('other-repo')
			createCommittedRepository(unrelatedRepo)
			const checkoutSub = join(mainRepo, 'sub')
			mkdirSync(checkoutSub, { recursive: true })

			expect(resolveGitCommonDir(mainRepo)).toBe(resolveGitCommonDir(wtNested))
			expect(sharesDirectory(checkoutSub, mainRepo)).toBe(true)
			expect(sharesDirectory(join(scratch.path, 'main-repo-sibling'), mainRepo)).toBe(false)

			const brokenSub = join(mainRepo, 'broken-wt')
			mkdirSync(brokenSub, { recursive: true })
			writeFileSync(join(brokenSub, '.git'), 'gitdir: ./missing-dir\n', 'utf8')
			expect(resolveGitCommonDir(brokenSub)).toBeUndefined()
			const badBrokenRepo = runBoard(
				[
					'--root',
					root,
					'--post',
					'--as',
					'sender',
					'--repository',
					brokenSub,
					'--text',
					'broken gitdir',
				],
				{ cwd: brokenSub },
			)
			expect(badBrokenRepo.status).toBe(64)

			expect(
				runBoard(
					['--root', root, '--post', '--as', 'sender', '--session', 'target-a', '--text', 'for a'],
					{ cwd: mainRepo },
				).status,
			).toBe(0)
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'sender',
						'--checkout',
						mainRepo,
						'--text',
						'for checkout',
					],
					{ cwd: mainRepo },
				).status,
			).toBe(0)
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'sender',
						'--repository',
						worktreeDir,
						'--text',
						'for repo',
					],
					{ cwd: worktreeDir },
				).status,
			).toBe(0)
			const badRepo = runBoard(
				[
					'--root',
					root,
					'--post',
					'--as',
					'sender',
					'--repository',
					scratch.path,
					'--text',
					'no git',
				],
				{ cwd: scratch.path },
			)
			expect(badRepo.status).toBe(64)

			const wtRead = runBoard(['--root', root, '--read', '--cwd', wtNested, '--json'])
			expect(wtRead.status).toBe(0)
			expect(readJSONEntries(wtRead).map((entry) => entry.message.text)).toStrictEqual(['for repo'])

			const mainSubRead = runBoard([
				'--root',
				root,
				'--read',
				'--cwd',
				checkoutSub,
				'--as',
				'target-a',
				'--json',
			])
			expect(mainSubRead.status).toBe(0)
			expect(readJSONEntries(mainSubRead).map((entry) => entry.message.text)).toStrictEqual([
				'for a',
				'for checkout',
				'for repo',
			])

			const unrelatedRead = runBoard([
				'--root',
				root,
				'--read',
				'--cwd',
				unrelatedRepo,
				'--as',
				'other-session',
				'--json',
			])
			expect(unrelatedRead.status).toBe(0)
			expect(readJSONEntries(unrelatedRead)).toStrictEqual([])

			const allRead = runBoard([
				'--root',
				root,
				'--read',
				'--cwd',
				unrelatedRepo,
				'--all',
				'--json',
			])
			expect(allRead.status).toBe(0)
			expect(readJSONEntries(allRead)).toHaveLength(3)
		})

		it('refuses symlink or NTFS junction root, parent, subdirectories, and message or session links', () => {
			const scratch = allocateScratch('board-symlink-')
			const physical = scratch.ensure('physical')
			const linkRoot = join(scratch.path, 'linked-root')
			createDirectoryLink(physical, linkRoot)

			expect(runBoard(['--root', linkRoot, '--post', '--as', 'a', '--text', 'hi']).status).toBe(75)
			expect(runBoard(['--root', linkRoot, '--read']).status).toBe(75)
			expect(runBoard(['--root', linkRoot, '--status']).status).toBe(75)
			expect(runBoard(['--root', linkRoot, '--wait', '--as', 'a', '--cap', '1']).status).toBe(75)
			expect(runBoard(['--root', linkRoot, '--retract', '1', '--as', 'a']).status).toBe(75)

			const linkParent = join(scratch.path, 'linked-parent')
			createDirectoryLink(physical, linkParent)
			expect(runBoard(['--root', join(linkParent, 'board'), '--read']).status).toBe(75)

			const subTarget = scratch.ensure('sub-target')
			const rootWithSubLink = scratch.ensure('root-with-sublink')
			createDirectoryLink(subTarget, join(rootWithSubLink, 'messages'))
			expect(runBoard(['--root', rootWithSubLink, '--read']).status).toBe(75)

			const msgLinkBoard = join(scratch.path, 'msg-link-board')
			createStoreDirectories(msgLinkBoard)
			const outsideDir = scratch.ensure('outside-msg-dir')
			createDirectoryLink(outsideDir, join(msgLinkBoard, 'messages', '000000000001.json'))
			const dirLinkRead = runBoard(['--root', msgLinkBoard, '--read', '--json'])
			expect(dirLinkRead.status).toBe(0)
			expect(readJSONEntries(dirLinkRead)).toStrictEqual([])
			const dirLinkStatus = runBoard(['--root', msgLinkBoard, '--status', '--json'])
			expect(dirLinkStatus.status).toBe(0)
			expect(isPlainObject(dirLinkStatus.json) ? dirLinkStatus.json.corrupt : undefined).toBe(1)
			expect(runBoard(['--root', msgLinkBoard, '--retract', '1', '--as', 'a']).status).toBe(75)

			const seenLinkBoard = join(scratch.path, 'seen-link-board')
			createStoreDirectories(seenLinkBoard)
			const outsideSeenTarget = scratch.ensure('outside-seen-target')
			const linkedSessionDir = join(seenLinkBoard, 'sessions', hashSessionId('linked-sess'))
			mkdirSync(linkedSessionDir, { recursive: true })
			createDirectoryLink(outsideSeenTarget, join(linkedSessionDir, 'seen'))
			expect(readSessionLatestMtime(linkedSessionDir)).toBeUndefined()
			expect(readSeenSequences(seenLinkBoard, 'linked-sess')).toBeUndefined()
			expect(tryWriteSeen(seenLinkBoard, 'linked-sess', [1])).toBe(false)

			const linkedSessionRootDir = join(
				seenLinkBoard,
				'sessions',
				hashSessionId('linked-root-sess'),
			)
			createDirectoryLink(outsideSeenTarget, linkedSessionRootDir)
			expect(readSessionLatestMtime(linkedSessionRootDir)).toBeUndefined()
			expect(readSeenSequences(seenLinkBoard, 'linked-root-sess')).toBeUndefined()
			expect(tryWriteSeen(seenLinkBoard, 'linked-root-sess', [1])).toBe(false)
		})

		it('skips symlinked regular message files in messages directory across read and status', (context) => {
			const scratch = allocateScratch('board-file-symlink-')
			const boardRoot = join(scratch.path, 'board')
			createStoreDirectories(boardRoot)
			const externalMsg = join(scratch.path, 'external.json')
			const now = Date.now()
			writeFileSync(
				externalMsg,
				`${JSON.stringify({
					protocol: BOARD_PROTOCOL,
					sender: 'peer-a',
					host: hostname(),
					platform: process.platform,
					cwd: scratch.path,
					posted: now,
					expiry: now + 60_000,
					category: 'hold',
					text: 'symlinked secret',
				})}\n`,
				'utf8',
			)
			const linkFile = join(boardRoot, 'messages', '000000000001.json')
			context.skip(
				captureError(() => symlinkSync(externalMsg, linkFile, 'file')) !== undefined,
				'the host refused unprivileged file symlink creation',
			)
			expect(readMessagesDirectory(join(boardRoot, 'messages'))).toStrictEqual({
				success: true,
				value: [],
			})
			const statusRun = runBoard(['--root', boardRoot, '--status', '--json'])
			expect(statusRun.status).toBe(0)
			expect(isPlainObject(statusRun.json) ? statusRun.json.active : undefined).toBe(0)
			expect(isPlainObject(statusRun.json) ? statusRun.json.corrupt : undefined).toBe(1)
		})

		it('exits 75 on --read and --status when messages directory denies listing', () => {
			const scratch = allocateScratch('board-eperm-')
			const root = scratch.ensure('board')
			const messages = scratch.ensure('board/messages')
			const restore = denyDirectoryRead(messages)
			try {
				expect(runBoard(['--root', root, '--read']).status).toBe(75)
				expect(runBoard(['--root', root, '--status']).status).toBe(75)
			} finally {
				restore()
			}
		})

		it('validates POSIX socket paths against symlinks, nesting, and normalized tmpdir prefixes', () => {
			const scratch = allocateScratch('board-socket-path-')
			const root = join(scratch.path, 'board')
			createStoreDirectories(root)
			const realSocket = join(root, 'sockets', 'token-1.sock')
			expect(matchesSafeSocketPath(root, realSocket, 'win32')).toBe(false)
			expect(matchesSafeSocketPath(root, join(root, 'sockets', 'token-1.txt'), 'linux')).toBe(false)
			expect(matchesSafeSocketPath(root, realSocket, 'linux')).toBe(true)

			const orkDir = mkdtempSync(join(tmpdir(), 'ork-b-'))
			const linkedOrk = join(tmpdir(), `ork-b-link-${String(process.pid)}`)
			const outsideDir = scratch.ensure('outside-sock')
			const nestedOrk = scratch.ensure('nested/ork-b-123')
			try {
				expect(matchesSafeSocketPath(root, join(orkDir, 'b.sock'), 'linux')).toBe(true)
				createDirectoryLink(outsideDir, linkedOrk)
				expect(matchesSafeSocketPath(root, join(linkedOrk, 'victim.sock'), 'linux')).toBe(false)
				expect(matchesSafeSocketPath(root, join(nestedOrk, 'b.sock'), 'linux')).toBe(false)
				expect(matchesSafeSocketPath(root, join(outsideDir, 'b.sock'), 'linux')).toBe(false)
			} finally {
				rmSync(linkedOrk, { recursive: true, force: true })
				rmSync(orkDir, { recursive: true, force: true })
			}
		})
	})

	describe('dual-barrier --wait', () => {
		it('returns immediately when matching urgent post already exists and skips redelivery on re-arm', async () => {
			const scratch = allocateScratch('board-wait-hit-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'poster',
						'--category',
						'hold',
						'--text',
						'already here',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)
			const firstWait = await spawnSkillScript(
				BOARD_SCRIPT,
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-1',
					'--cwd',
					scratch.path,
					'--cap',
					'5',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(firstWait.status).toBe(0)
			expect(readJSONEntries(firstWait).map((entry) => entry.sequence)).toStrictEqual([1])
			const markerPath = join(
				root,
				'sessions',
				hashSessionId('waiter-1'),
				'seen',
				'000000000001.json',
			)
			expect(existsSync(markerPath)).toBe(true)

			const secondWait = await spawnSkillScript(
				BOARD_SCRIPT,
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-1',
					'--cwd',
					scratch.path,
					'--cap',
					'0.2',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(secondWait.status).toBe(124)
			expect(isPlainObject(secondWait.json) ? secondWait.json.capped : undefined).toBe(true)
			expect(readJSONEntries(secondWait)).toStrictEqual([])
		})

		it('delivers unseen lower-sequence urgent entries after higher sequence markers exist and suppresses self-posts', async () => {
			const scratch = allocateScratch('board-wait-seen-set-')
			const root = join(scratch.path, 'board')
			const repoA = scratch.ensure('repo-a')
			const repoB = scratch.ensure('repo-b')

			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'hold',
						'--checkout',
						repoB,
						'--text',
						'for repo b first',
					],
					{ cwd: repoB },
				).status,
			).toBe(0)
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'window',
						'--text',
						'broadcast second',
					],
					{ cwd: repoA },
				).status,
			).toBe(0)
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'waiter-1',
						'--category',
						'solo',
						'--text',
						'self urgent claim',
					],
					{ cwd: repoA },
				).status,
			).toBe(0)

			const waitInA = await spawnSkillScript(
				BOARD_SCRIPT,
				['--root', root, '--wait', '--as', 'waiter-1', '--cwd', repoA, '--cap', '1', '--json'],
				{ cwd: repoA },
			)
			expect(waitInA.status).toBe(0)
			expect(readJSONEntries(waitInA).map((entry) => entry.sequence)).toStrictEqual([2])

			const waitInB = await spawnSkillScript(
				BOARD_SCRIPT,
				['--root', root, '--wait', '--as', 'waiter-1', '--cwd', repoB, '--cap', '1', '--json'],
				{ cwd: repoB },
			)
			expect(waitInB.status).toBe(0)
			expect(readJSONEntries(waitInB).map((entry) => entry.sequence)).toStrictEqual([1])

			const repeatB = await spawnSkillScript(
				BOARD_SCRIPT,
				['--root', root, '--wait', '--as', 'waiter-1', '--cwd', repoB, '--cap', '0.15', '--json'],
				{ cwd: repoB },
			)
			expect(repeatB.status).toBe(124)

			const selfRead = runBoard([
				'--root',
				root,
				'--read',
				'--as',
				'waiter-1',
				'--cwd',
				repoA,
				'--json',
			])
			expect(selfRead.status).toBe(0)
			expect(readJSONEntries(selfRead).map((entry) => entry.sequence)).toStrictEqual([2, 3])
		})

		it('exits 75 on --wait when seen directory is blocked or refuses writes', async () => {
			const scratch = allocateScratch('board-wait-seen-fail-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					['--root', root, '--post', '--as', 'poster', '--category', 'hold', '--text', 'alert'],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const blockedDir = join(root, 'sessions', hashSessionId('waiter-blocked'), 'seen')
			mkdirSync(blockedDir, { recursive: true })
			const restore = denyDirectoryWrite(blockedDir)
			try {
				const deniedCode = await executeWait({
					root,
					session: 'waiter-blocked',
					cwd: scratch.path,
					cap: 2,
					json: true,
				})
				expect(deniedCode).toBe(75)
			} finally {
				restore()
			}

			scratch.write(join('board', 'sessions', hashSessionId('waiter-file'), 'seen'), 'blocker')
			const fileBlockedCode = await executeWait({
				root,
				session: 'waiter-file',
				cwd: scratch.path,
				cap: 2,
				json: true,
			})
			expect(fileBlockedCode).toBe(75)
		})

		it('exits 75 immediately when seen directory becomes unreadable while --wait is parked', async () => {
			const scratch = allocateScratch('board-wait-mid-seen-fail-')
			const root = join(scratch.path, 'board')
			const seenDir = join(root, 'sessions', hashSessionId('waiter-midfail'), 'seen')
			mkdirSync(seenDir, { recursive: true })
			const waitProc = spawnWaitProcess(
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-midfail',
					'--cwd',
					scratch.path,
					'--cap',
					'15',
					'--json',
				],
				{ cwd: scratch.path },
			)
			await waitForWaiterReady(root)
			const restore = denyDirectoryRead(seenDir)
			try {
				const postRun = await spawnSkillScript(
					BOARD_SCRIPT,
					['--root', root, '--post', '--as', 'poster', '--category', 'hold', '--text', 'wake'],
					{ cwd: scratch.path },
				)
				expect(postRun.status).toBe(0)
				const waited = await waitProc.result
				expect(waited.status).toBe(75)
				expect(waited.stderr).toContain('cannot inspect seen cursor directory')
			} finally {
				restore()
			}
			expect(readdirSync(join(root, 'waiters'))).toStrictEqual([])
		})

		it('wakes parked waiter immediately on concurrent urgent --post without waking on unrelated or passive posts', async () => {
			const scratch = allocateScratch('board-wait-wake-')
			const root = join(scratch.path, 'board')
			const waitProc = spawnWaitProcess(
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-wake',
					'--after',
					'0',
					'--cwd',
					scratch.path,
					'--cap',
					'10',
					'--json',
				],
				{ cwd: scratch.path },
			)
			await waitForWaiterReady(root)

			const passivePost = await spawnSkillScript(
				BOARD_SCRIPT,
				['--root', root, '--post', '--as', 'poster', '--text', 'passive notice', '--json'],
				{ cwd: scratch.path },
			)
			expect(passivePost.status).toBe(0)

			const otherSessionPost = await spawnSkillScript(
				BOARD_SCRIPT,
				[
					'--root',
					root,
					'--post',
					'--as',
					'poster',
					'--category',
					'solo',
					'--session',
					'someone-else',
					'--text',
					'wrong recipient',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(otherSessionPost.status).toBe(0)

			const urgentPost = await spawnSkillScript(
				BOARD_SCRIPT,
				[
					'--root',
					root,
					'--post',
					'--as',
					'poster',
					'--category',
					'stop',
					'--text',
					'wake up now',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(urgentPost.status).toBe(0)
			expect(isPlainObject(urgentPost.json) ? urgentPost.json.knocked : undefined).toBe(1)

			const waitDone = await waitProc.result
			expect(waitDone.status).toBe(0)
			const parsed = readStdoutJSON(waitDone.stdout)
			expect(Array.isArray(parsed?.entries) ? parsed.entries.length : 0).toBe(1)
			expect(parsed?.capped).toBe(false)
			expect(readdirSync(join(root, 'waiters'))).toStrictEqual([])
		})

		it('reclaims dead waiter descriptors after listener termination on next urgent post', async () => {
			const scratch = allocateScratch('board-wait-dead-')
			const root = join(scratch.path, 'board')
			const waitProc = spawnWaitProcess(
				['--root', root, '--wait', '--as', 'doomed-waiter', '--cwd', scratch.path, '--cap', '30'],
				{ cwd: scratch.path },
			)
			await waitForWaiterReady(root)
			waitProc.child.kill()
			await waitProc.result
			expect(readdirSync(join(root, 'waiters'))).toHaveLength(1)

			const urgentPost = runBoard(
				[
					'--root',
					root,
					'--post',
					'--as',
					'poster',
					'--category',
					'hold',
					'--text',
					'sweep dead waiter',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(urgentPost.status).toBe(0)
			expect(isPlainObject(urgentPost.json) ? urgentPost.json.removed : undefined).toBe(1)
			expect(readdirSync(join(root, 'waiters'))).toStrictEqual([])
		})

		it('cleans up waiter descriptor and exits non-zero on POSIX SIGTERM', async (context) => {
			context.skip(
				process.platform === 'win32',
				'Windows terminates child processes without running cooperative SIGTERM handlers',
			)
			const scratch = allocateScratch('board-wait-sigterm-')
			const root = join(scratch.path, 'board')
			const waitProc = spawnWaitProcess(
				['--root', root, '--wait', '--as', 'sig-waiter', '--cwd', scratch.path, '--cap', '30'],
				{ cwd: scratch.path },
			)
			await waitForWaiterReady(root)
			waitProc.child.kill('SIGTERM')
			const done = await waitProc.result
			expect(done.status).toBe(75)
			expect(readdirSync(join(root, 'waiters'))).toStrictEqual([])
		})

		it('removes empty ork-b fallback temp directories when knocking dead POSIX fallback waiters', async (context) => {
			context.skip(
				process.platform === 'win32',
				'Windows uses named pipes rather than POSIX Unix domain sockets under tmpdir()',
			)
			const scratch = allocateScratch('board-knock-fallback-')
			const root = join(scratch.path, 'board')
			createStoreDirectories(root)
			const tempSockDir = mkdtempSync(join(tmpdir(), 'ork-b-'))
			const sockPath = join(tempSockDir, 'b.sock')
			const waiterFile = join(root, 'waiters', 'dead-fallback.json')
			writeFileSync(
				waiterFile,
				`${JSON.stringify({
					protocol: BOARD_PROTOCOL,
					token: 'dead-fallback',
					endpoint: sockPath,
					from: 'waiter-fallback',
					cwd: scratch.path,
					created: Date.now(),
				})}\n`,
				'utf8',
			)
			try {
				const outcome = await knockWaiter(root, waiterFile, 1)
				expect(outcome).toBe('dead')
				expect(existsSync(waiterFile)).toBe(false)
				expect(existsSync(tempSockDir)).toBe(false)
			} finally {
				rmSync(tempSockDir, { recursive: true, force: true })
			}
		})
	})

	describe('claude hook integration and fail-open behavior', () => {
		it('prints alerts to stdout and advances seen cursor on SessionStart and UserPromptSubmit', () => {
			const scratch = allocateScratch('board-hook-start-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'hold',
						'--text',
						'hold edits',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const sessionStart = runHookProcess(
				['--root', root, '--hook', 'claude', '--cwd', scratch.path],
				JSON.stringify({
					session_id: 'claude-sess-1',
					hook_event_name: 'SessionStart',
					cwd: scratch.path,
				}),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(sessionStart.status).toBe(0)
			expect(sessionStart.stdout).toContain(BOARD_HOOK_PREFIX)
			expect(sessionStart.stdout).toContain(
				'board: alert sequence=1 category=hold sender="peer-1" scope=host text="hold edits"',
			)
			expect(sessionStart.stdout).not.toContain('seq=')

			const repeatedStart = runHookProcess(
				['--root', root, '--hook', 'claude', '--cwd', scratch.path],
				JSON.stringify({
					session_id: 'claude-sess-1',
					hook_event_name: 'SessionStart',
					cwd: scratch.path,
				}),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(repeatedStart.status).toBe(0)
			expect(repeatedStart.stdout).toBe('')

			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-2',
						'--category',
						'window',
						'--text',
						'second alert',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)
			const promptSubmit = runHookProcess(
				['--root', root, '--hook', 'claude', '--cwd', scratch.path],
				JSON.stringify({
					session_id: 'claude-sess-1',
					hook_event_name: 'UserPromptSubmit',
					cwd: scratch.path,
				}),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(promptSubmit.status).toBe(0)
			expect(promptSubmit.stdout).toContain(
				'board: alert sequence=2 category=window sender="peer-2" scope=host text="second alert"',
			)
		})

		it('tracks uppercase session_id cursors, prioritizes ORKESTREL_SESSION, suppresses self-posts, and re-emits on compact', () => {
			const scratch = allocateScratch('board-hook-identity-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					['--root', root, '--post', '--as', 'peer-1', '--category', 'hold', '--text', 'peer hold'],
					{ cwd: scratch.path },
				).status,
			).toBe(0)
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'env-worker',
						'--category',
						'stop',
						'--text',
						'own post',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const upperInput = JSON.stringify({
				session_id: 'session_01JABC',
				hook_event_name: 'UserPromptSubmit',
				cwd: scratch.path,
			})
			const firstUpper = runHookProcess(['--root', root, '--hook', 'claude'], upperInput, {
				cwd: scratch.path,
				env: { ORKESTREL_SESSION: '' },
			})
			expect(firstUpper.status).toBe(0)
			expect(firstUpper.stdout).toContain('sequence=1')
			expect(firstUpper.stdout).toContain('sequence=2')

			const secondUpper = runHookProcess(['--root', root, '--hook', 'claude'], upperInput, {
				cwd: scratch.path,
				env: { ORKESTREL_SESSION: '' },
			})
			expect(secondUpper.status).toBe(0)
			expect(secondUpper.stdout).toBe('')

			const compactStart = runHookProcess(
				['--root', root, '--hook', 'claude'],
				JSON.stringify({
					session_id: 'session_01JABC',
					hook_event_name: 'SessionStart',
					source: 'compact',
					cwd: scratch.path,
				}),
				{ cwd: scratch.path, env: { ORKESTREL_SESSION: '' } },
			)
			expect(compactStart.status).toBe(0)
			expect(compactStart.stdout).toContain('sequence=1')
			expect(compactStart.stdout).toContain('sequence=2')

			const envFirst = runHookProcess(
				['--root', root, '--hook', 'claude'],
				JSON.stringify({
					session_id: 'session_01JABC',
					hook_event_name: 'Stop',
					cwd: scratch.path,
				}),
				{ cwd: scratch.path, env: { ORKESTREL_SESSION: 'env-worker' } },
			)
			expect(envFirst.status).toBe(2)
			expect(envFirst.stderr).toContain('sequence=1')
			expect(envFirst.stderr).not.toContain('sequence=2')
			expect(
				existsSync(
					join(root, 'sessions', hashSessionId('env-worker'), 'seen', '000000000001.json'),
				),
			).toBe(true)
		})

		it('exits 2 on Stop once after advancing seen cursor and exits 0 on subsequent Stop', () => {
			const scratch = allocateScratch('board-hook-stop-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'stop',
						'--text',
						'stop check',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const payload = JSON.stringify({
				session_id: 'claude-stop-1',
				hook_event_name: 'Stop',
				cwd: scratch.path,
			})
			const firstStop = runHookProcess(['--root', root, '--hook', 'claude'], payload, {
				env: { ORKESTREL_SESSION: '' },
			})
			expect(firstStop.status).toBe(2)
			expect(firstStop.stdout).toBe('')
			expect(firstStop.stderr).toContain(BOARD_HOOK_PREFIX)
			expect(firstStop.stderr).toContain('board: alert sequence=1 category=stop')

			const secondStop = runHookProcess(['--root', root, '--hook', 'claude'], payload, {
				env: { ORKESTREL_SESSION: '' },
			})
			expect(secondStop.status).toBe(0)
			expect(secondStop.stderr).toBe('')
		})

		it.each(['SessionStart', 'UserPromptSubmit', 'Stop'])(
			'exits 0 with no output on %s when identity is absent or seen cursor is blocked or unwritable',
			(eventName) => {
				const scratch = allocateScratch(`board-hook-guard-${eventName}-`)
				const root = join(scratch.path, 'board')
				const setupPost = runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'stop',
						'--text',
						'unwritable cursor',
					],
					{ cwd: scratch.path },
				)
				expect(setupPost.status).toBe(0)

				const missingIdRun = runHookProcess(
					['--root', root, '--hook', 'claude'],
					JSON.stringify({ hook_event_name: eventName, cwd: scratch.path }),
					{ env: { ORKESTREL_SESSION: '' } },
				)
				expect(missingIdRun.status).toBe(0)
				expect(missingIdRun.stdout).toBe('')
				expect(missingIdRun.stderr).toBe('')

				const fileBlockHash = hashSessionId('claude-file-blocked')
				scratch.write(join('board', 'sessions', fileBlockHash, 'seen'), 'file-blocking-dir')
				const fileBlockedRun = runHookProcess(
					['--root', root, '--hook', 'claude'],
					JSON.stringify({
						session_id: 'claude-file-blocked',
						hook_event_name: eventName,
						cwd: scratch.path,
					}),
					{ env: { ORKESTREL_SESSION: '' } },
				)
				expect(fileBlockedRun.status).toBe(0)
				expect(fileBlockedRun.stdout).toBe('')
				expect(fileBlockedRun.stderr).toBe('')

				const deniedDir = join(root, 'sessions', hashSessionId('claude-acl-denied'), 'seen')
				mkdirSync(deniedDir, { recursive: true })
				const restore = denyDirectoryWrite(deniedDir)
				try {
					const aclDeniedRun = runHookProcess(
						['--root', root, '--hook', 'claude'],
						JSON.stringify({
							session_id: 'claude-acl-denied',
							hook_event_name: eventName,
							cwd: scratch.path,
						}),
						{ env: { ORKESTREL_SESSION: '' } },
					)
					expect(aclDeniedRun.status).toBe(0)
					expect(aclDeniedRun.stdout).toBe('')
					expect(aclDeniedRun.stderr).toBe('')
				} finally {
					restore()
				}
			},
		)

		it('fails open with exit 0 within 3000 ms when hook stdin stays open without closing', async () => {
			const scratch = allocateScratch('board-hook-hung-stdin-')
			const root = join(scratch.path, 'board')
			const setupPost = runBoard(
				['--root', root, '--post', '--as', 'peer-1', '--category', 'hold', '--text', 'hung stdin'],
				{ cwd: scratch.path },
			)
			expect(setupPost.status).toBe(0)
			const run = await spawnHungHookProcess(['--root', root, '--hook', 'claude'], {
				cwd: scratch.path,
				env: { ORKESTREL_SESSION: '' },
			})
			expect(run.status).toBe(0)
			expect(run.stdout).toBe('')
			expect(run.stderr).toBe('')
			expect(run.elapsedMs).toBeGreaterThanOrEqual(BOARD_HOOK_TIMEOUT_MS - 300)
			expect(run.elapsedMs).toBeLessThan(15_000)
		})

		it.each([
			['empty stdin', ''],
			['whitespace stdin', '   \n'],
			['truncated JSON stdin', '{"hook_event_name":"Stop","session_id":'],
			['non-JSON stdin', 'plain text not json'],
			['JSON array stdin', '[1,2,3]'],
			['unknown event name', '{"hook_event_name":"PostToolUse","session_id":"abc"}'],
		])('fails open with exit 0 on %s', (_label, stdinText) => {
			const scratch = allocateScratch('board-hook-malformed-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'hold',
						'--text',
						'present alert',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)
			const run = runHookProcess(
				['--root', root, '--hook', 'claude', '--cwd', scratch.path],
				stdinText,
			)
			expect(run.status).toBe(0)
			expect(run.stdout).toBe('')
			expect(run.stderr).toBe('')
		})

		it('fails open with exit 0 on symlinked root and sanitizes malformed on-disk alert text', async () => {
			const scratch = allocateScratch('board-hook-faults-')
			const target = scratch.ensure('target')
			const linkedRoot = join(scratch.path, 'linked-board')
			createDirectoryLink(target, linkedRoot)
			const symlinkHook = runHookProcess(
				['--root', linkedRoot, '--hook', 'claude', '--cwd', scratch.path],
				JSON.stringify({
					session_id: 'claude-link',
					hook_event_name: 'Stop',
					cwd: scratch.path,
				}),
			)
			expect(symlinkHook.status).toBe(0)
			expect(symlinkHook.stderr).toBe('')

			const rawRoot = join(scratch.path, 'raw-board')
			const messagesDir = scratch.ensure('raw-board/messages')
			const now = Date.now()
			writeRawBoardMessage(messagesDir, 1, {
				sender: 'peer\u001b[31m-x\u001b[0m\nbad',
				posted: now,
				expiry: now + 60_000,
				cwd: scratch.path,
				category: BOARD_CATEGORIES[3],
				text: `\u001b[2Jalert line1\nline2 ${'z'.repeat(300)}`,
			})
			const sanitizedHook = runHookProcess(
				['--root', rawRoot, '--hook', 'claude', '--cwd', scratch.path],
				JSON.stringify({
					session_id: 'claude-sanitize',
					hook_event_name: 'SessionStart',
					cwd: scratch.path,
				}),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(sanitizedHook.status).toBe(0)
			const lines = sanitizedHook.stdout.trimEnd().split(/\r\n|\n/u)
			expect(lines).toHaveLength(2)
			expect(lines[0]).toBe(BOARD_HOOK_PREFIX)
			expect(lines[1]).not.toContain('\u001b')
			expect(lines[1]).toContain('board: alert sequence=1')

			const directCode = await main(
				['--root', join(scratch.path, 'absent-hook'), '--hook', 'claude'],
				scratch.path,
				{},
				JSON.stringify({ session_id: 'direct', hook_event_name: 'Stop', cwd: scratch.path }),
			)
			expect(directCode).toBe(0)
		})
	})
})
