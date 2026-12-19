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
	BOARD_HOLD_PROTOCOL,
	BOARD_HOOK_PREFIX,
	BOARD_HOOK_TIMEOUT_MS,
	BOARD_LINK_RETRY_DELAY_MS,
	BOARD_MAX_CAP_SECONDS,
	BOARD_MAX_ENTRIES,
	BOARD_MAX_STAGE_BYTES,
	BOARD_MAX_TEXT_BYTES,
	BOARD_MAX_TTL_SECONDS,
	BOARD_PRETOOLUSE_THROTTLE_MS,
	BOARD_PROTOCOL,
	BOARD_RESERVED_NAMES,
	BOARD_ROSTER_STALE_MS,
	BOARD_SESSION_MAX_AGE_MS,
	BOARD_STAGE_STALE_MS,
	OPTIONS,
	commitMessageStage,
	createStoreDirectories,
	evictBoardStore,
	executeWait,
	extractBoardMentions,
	filterActiveEntries,
	hasLiveSoloHold,
	isBoardWaiter,
	isPlainObject,
	isValidIdentity,
	knockWaiter,
	linkStageFile,
	main,
	matchesBoardEntry,
	matchesLiveSoloHold,
	matchesSafeSocketPath,
	normalizeNative,
	readAckedSequences,
	readBoardCursor,
	readBoardStatus,
	readMessagesDirectory,
	readRosterMembers,
	readSeenSequences,
	readSessionLatestMtime,
	renderEntryLine,
	resolveGitCommonDir,
	resolveHookIdentity,
	resolveLaneRoot,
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
	supportsDenial,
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
				'oversized utf8 text over 1024 bytes',
				['--post', '--as', 'a', '--text', buildLongText(BOARD_MAX_TEXT_BYTES + 1)],
			],
			[
				'oversized multibyte utf8 text over 1024 bytes',
				['--post', '--as', 'a', '--text', '€'.repeat(342)],
			],
			['invalid category on post', ['--post', '--as', 'a', '--text', 'hi', '--category', 'panic']],
			[
				'agent solo without lane env',
				['--post', '--as', 'a', '--text', 'hi', '--category', 'solo'],
			],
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
				['--post', '--as', 'a', '--text', 'hi', '--to', 'b', '--checkout', '.'],
			],
			[
				'invalid supersede sequence zero',
				['--post', '--as', 'a', '--text', 'hi', '--supersede', '0'],
			],
			['ack sequence zero', ['--ack', '0', '--as', 'a']],
			['join without identity', ['--join']],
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

		it('names --category when retired --urgent or category --topic is passed to --post', () => {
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
						priority: 'passive',
						topic: 'safe\nboard:\u001b[31mspoof',
						text: 'hello',
					},
				}),
			).toBe(
				'board: sequence=1 category=passive sender="peer" scope=host topic=safe board:spoof text="hello"',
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
			expect(run.stdout).toBe('board: posted sequence=1 passive\n')
		})

		it('resolves the default board root under ~/.orkestrel/board and accepts 1024-byte text with safe --file', () => {
			expect(resolveRoot()).toBe(join(userInfo().homedir, '.orkestrel', 'board'))
			const scratch = allocateScratch('board-defaults-')
			const root = join(scratch.path, 'board')
			const exactMax = buildLongText(BOARD_MAX_TEXT_BYTES)
			const postRun = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'worker-a',
				'--text',
				`\u001b[32m${exactMax}\u001b[0m`,
				'--file',
				'src/index.ts',
				'--json',
			])
			expect(postRun.status).toBe(0)
			const readRun = runBoard(['--root', root, '--read', '--json'])
			expect(readRun.status).toBe(0)
			const entries = readJSONEntries(readRun)
			expect(entries).toHaveLength(1)
			expect(entries[0]?.message.text).toBe(exactMax)
			expect(entries[0]?.message.file).toBe('src/index.ts')
			expect((entries[0]?.message.expiry ?? 0) - (entries[0]?.message.posted ?? 0)).toBe(86_400_000)
		})

		it.each([
			['solo', 900_000],
			['withdraw', 900_000],
			['window', 7_200_000],
			['hold', 7_200_000],
			['stop', 7_200_000],
			['directive', 7_200_000],
			['handoff', 7_200_000],
			['request', 7_200_000],
			['alert', 7_200_000],
		])('applies default ttl for category %s', (category, expectedMs) => {
			const scratch = allocateScratch(`board-ttl-${category}-`)
			const root = join(scratch.path, 'board')
			scratch.write(
				'lane/holds/solo-000000000001.hold',
				JSON.stringify({
					protocol: 2,
					lane: 'solo',
					sequence: 1,
					token: 'ttl-hold-token',
					pid: process.pid,
					host: hostname(),
					platform: process.platform,
				}),
			)
			const postRun = runBoard(
				[
					'--root',
					root,
					'--post',
					'--as',
					'worker-a',
					'--category',
					category,
					'--text',
					`category ${category}`,
				],
				{ env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: '' } },
			)
			expect(postRun.status).toBe(0)
			const readRun = runBoard(['--root', root, '--read', '--json'])
			expect(readRun.status).toBe(0)
			const entries = readJSONEntries(readRun)
			expect((entries[0]?.message.expiry ?? 0) - (entries[0]?.message.posted ?? 0)).toBe(expectedMs)
		})

		it('refuses serialized stage JSON exceeding 8192 UTF-8 bytes with exit 64 before creating an absent store', () => {
			const scratch = allocateScratch('board-stage-limit-')
			const absentRoot = join(scratch.path, 'absent-board')
			const hugeFile = `notes/${'a'.repeat(BOARD_MAX_STAGE_BYTES + 100)}.txt`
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
							'window',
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
				priority: 'active',
				category: 'window',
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
					priority: 'active',
					category: 'window',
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
			const stageFile = scratch.write('stage.json', '{"protocol":2}\n')
			writeFileSync(join(messagesDir, '000000000001.json'), '{"protocol":2}\n', 'utf8')
			writeFileSync(join(messagesDir, '000000000002.json'), '{"protocol":2}\n', 'utf8')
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
			const stageFile = scratch.write('stage.json', '{"protocol":2}\n')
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

		it('never auto-supersedes casual or non-lock entries without --topic while superseding matching topic or lock categories', () => {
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
					'window',
					'--text',
					'window one',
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
					'window',
					'--text',
					'window two',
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
					'window',
					'--text',
					'window b',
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
					'window',
					'--to',
					'peer-1',
					'--text',
					'window peer-1',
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
					'window',
					'--to',
					'peer-2',
					'--text',
					'window peer-2',
				]).status,
			).toBe(0)

			const readRun = runBoard(['--root', root, '--read', '--all', '--json'])
			expect(readRun.status).toBe(0)
			const entries = readJSONEntries(readRun)
			expect(entries.map((entry) => entry.message.text)).toStrictEqual([
				'casual one',
				'casual two',
				'topic two',
				'window two',
				'window b',
				'window peer-1',
				'window peer-2',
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
				expect(plainRetract.stdout).toBe('board: posted sequence=3 passive\n')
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
			const rosterDir = scratch.ensure('board/roster')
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
					roster: rosterDir,
				},
				now,
				hostname(),
			)
			expect(summary.passive).toBe(5)
			expect(readdirSync(messagesDir)).toHaveLength(515)
		})

		it('never resurrects a superseded entry when its shorter-ttl superseder expires first or target stays locked', (context) => {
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
			context.skip(
				!supportsDenial(
					(dir) => denySingleFileDelete(dir, writeBoardRecord(dir, 1, {})),
					(dir) => rmSync(join(dir, '000000000001.json')),
				),
				'the host lets this process delete a file the denial withholds deletion of, so no lock holds the target',
			)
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

		it('retains a passive superseder while its superseded target remains locked under passive capacity eviction', (context) => {
			context.skip(
				!supportsDenial(
					(dir) => denySingleFileDelete(dir, writeBoardRecord(dir, 1, {})),
					(dir) => rmSync(join(dir, '000000000001.json')),
				),
				'the host lets this process delete a file the denial withholds deletion of, so no lock holds the target',
			)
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

			const activeOut = join(scratch.path, 'out', 'active.json')
			const activeRead = runBoard([
				'--root',
				populatedRoot,
				'--read',
				'--priority',
				'active',
				'--json',
				'--out',
				activeOut,
			])
			expect(activeRead.status).toBe(0)
			expect(activeRead.stdout).toBe(`board: wrote ${activeOut}\n`)
			const activeParsed: unknown = JSON.parse(readFileSync(activeOut, 'utf8'))
			expect(
				isPlainObject(activeParsed) && Array.isArray(activeParsed.entries)
					? activeParsed.entries.length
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
			expect(isPlainObject(statusFileParsed) ? statusFileParsed.active : undefined).toBe(1)
			expect(isPlainObject(statusFileParsed) ? statusFileParsed.critical : undefined).toBe(0)
			expect(isPlainObject(statusFileParsed) ? statusFileParsed.passive : undefined).toBe(1)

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
			expect(readFileSync(statusPlainOut, 'utf8')).toContain('active=1 critical=0 passive=1')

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
					['--root', root, '--post', '--as', 'sender', '--to', 'target-a', '--text', 'for a'],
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
					priority: 'critical',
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

		it('exits 75 on --read and --status when messages directory denies listing', (context) => {
			context.skip(
				!supportsDenial(denyDirectoryRead, (dir) => readdirSync(dir)),
				'the host lets this process list a directory the denial withholds read from, so no listing fails',
			)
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
			scratch.write(
				'lane/holds/solo-000000000001.hold',
				JSON.stringify({
					protocol: 2,
					lane: 'solo',
					sequence: 1,
					token: 'self-solo-token',
					pid: process.pid,
					host: hostname(),
					platform: process.platform,
				}),
			)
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
						'self solo claim',
					],
					{ cwd: repoA, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: '' } },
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

		it('exits 75 on --wait when seen directory is blocked or refuses writes', async (context) => {
			const scratch = allocateScratch('board-wait-seen-fail-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					['--root', root, '--post', '--as', 'poster', '--category', 'hold', '--text', 'alert'],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			scratch.write(join('board', 'sessions', hashSessionId('waiter-file'), 'seen'), 'blocker')
			const fileBlockedCode = await executeWait({
				root,
				session: 'waiter-file',
				cwd: scratch.path,
				cap: 2,
				json: true,
			})
			expect(fileBlockedCode).toBe(75)

			context.skip(
				!supportsDenial(denyDirectoryWrite, (dir) => mkdirSync(join(dir, 'probe'))),
				'the host lets this process write into a directory the denial withholds writes from, so no write fails',
			)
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
		})

		it('exits 75 immediately when seen directory becomes unreadable while --wait is parked', async (context) => {
			context.skip(
				!supportsDenial(denyDirectoryRead, (dir) => readdirSync(dir)),
				'the host lets this process list a directory the denial withholds read from, so no listing fails',
			)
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
			scratch.write(
				'queue/holds/solo-000000000004.hold',
				JSON.stringify({
					protocol: 2,
					lane: 'solo',
					sequence: 4,
					token: 'wake-hold-token',
					pid: process.pid,
					host: hostname(),
					platform: process.platform,
				}),
			)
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
					'--to',
					'someone-else',
					'--text',
					'wrong recipient',
					'--json',
				],
				{
					cwd: scratch.path,
					env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: join(scratch.path, 'queue') },
				},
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
			// SIGKILL runs no handler on any host, so the dead waiter leaves its descriptor behind.
			waitProc.child.kill('SIGKILL')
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

		it.for(['SessionStart', 'UserPromptSubmit', 'Stop'])(
			'falls back to normalized cwd identity when session_id is absent and exits 0 when seen cursor is blocked or unwritable on %s',
			(eventName, context) => {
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

				const fallbackRun = runHookProcess(
					['--root', root, '--hook', 'claude'],
					JSON.stringify({ hook_event_name: eventName, cwd: scratch.path }),
					{ env: { ORKESTREL_SESSION: '' } },
				)
				expect(fallbackRun.status).toBe(eventName === 'Stop' ? 2 : 0)
				expect(eventName === 'Stop' ? fallbackRun.stderr : fallbackRun.stdout).toContain(
					'board: alert sequence=1',
				)
				const fallbackRepeat = runHookProcess(
					['--root', root, '--hook', 'claude'],
					JSON.stringify({ hook_event_name: eventName, cwd: scratch.path }),
					{ env: { ORKESTREL_SESSION: '' } },
				)
				expect(fallbackRepeat.status).toBe(0)
				expect(fallbackRepeat.stdout).toBe('')
				expect(fallbackRepeat.stderr).toBe('')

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

				context.skip(
					!supportsDenial(denyDirectoryWrite, (dir) => mkdirSync(join(dir, 'probe'))),
					'the host lets this process write into a directory the denial withholds writes from, so no write fails',
				)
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

	describe('protocol 2 mentions, multi-target, supersession, and solo refusal', () => {
		it('refuses --category solo at exit 64 without both ORKESTREL_LANE_SOLO=1 and a live solo hold, then admits it with both', () => {
			const scratch = allocateScratch('board-solo-gate-')
			const root = join(scratch.path, 'board')
			const holdless = runBoard(
				['--root', root, '--post', '--as', 'agent-1', '--category', 'solo', '--text', 'no hold'],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: '' } },
			)
			expect(holdless.status).toBe(64)
			expect(holdless.stderr).toContain('--category solo requires a live solo-*.hold record')
			expect(holdless.stderr).toContain(JSON.stringify(join(scratch.path, 'lane', 'holds')))
			expect(existsSync(root)).toBe(false)

			scratch.write(
				'lane/holds/solo-000000000007.hold',
				JSON.stringify({
					protocol: 2,
					lane: 'solo',
					sequence: 7,
					token: 'gate-hold-token',
					pid: process.pid,
					host: hostname(),
					platform: process.platform,
				}),
			)
			const refused = runBoard(
				['--root', root, '--post', '--as', 'agent-1', '--category', 'solo', '--text', 'no solo'],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '', ORKESTREL_LANE_ROOT: '' } },
			)
			expect(refused.status).toBe(64)
			expect(refused.stderr).toContain('--category solo is reserved for lane.ts')
			expect(existsSync(root)).toBe(false)

			const allowed = runBoard(
				[
					'--root',
					root,
					'--post',
					'--as',
					'lane-1',
					'--category',
					'solo',
					'--origin',
					'agent',
					'--text',
					'lane solo window',
					'--json',
				],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: '' } },
			)
			expect(allowed.status).toBe(0)
			const readRun = runBoard(['--root', root, '--read', '--json'])
			expect(readRun.status).toBe(0)
			const entries = readJSONEntries(readRun)
			expect(entries).toHaveLength(1)
			expect(entries[0]?.message.category).toBe('solo')
			expect(entries[0]?.message.priority).toBe('active')
			expect(entries[0]?.message.origin).toBe('agent')
		})

		it('admits --category solo from a hold under ORKESTREL_LANE_ROOT while the sibling lane folder is empty', () => {
			const scratch = allocateScratch('board-solo-lane-root-')
			const root = join(scratch.path, 'board')
			scratch.ensure('lane/holds')
			const laneRoot = join(scratch.path, 'root')
			const sibling = runBoard(
				['--root', root, '--post', '--as', 'lane-1', '--category', 'solo', '--text', 'sibling'],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: laneRoot } },
			)
			expect(sibling.status).toBe(64)
			expect(sibling.stderr).toContain(JSON.stringify(join(laneRoot, 'holds')))

			scratch.write(
				'root/holds/solo-000000000002.hold',
				JSON.stringify({
					protocol: 2,
					lane: 'solo',
					sequence: 2,
					token: 'root-hold-token',
					pid: process.pid,
					host: hostname(),
					platform: process.platform,
				}),
			)
			const allowed = runBoard(
				['--root', root, '--post', '--as', 'lane-1', '--category', 'solo', '--text', 'bench root'],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: laneRoot } },
			)
			expect(allowed.status).toBe(0)
			const deadChild = spawnSync(process.execPath, ['-e', 'process.exit(0)'])
			expect(deadChild.status).toBe(0)
			const deadPid = deadChild.pid
			expect(deadPid).toBeGreaterThan(0)
			scratch.write(
				'root/holds/solo-000000000002.hold',
				JSON.stringify({
					protocol: 2,
					lane: 'solo',
					sequence: 2,
					token: 'dead-hold-token',
					pid: deadPid,
					host: hostname(),
					platform: process.platform,
				}),
			)
			expect(hasLiveSoloHold(root, laneRoot)).toBe(false)
			const staleRefused = runBoard(
				['--root', root, '--post', '--as', 'lane-1', '--category', 'solo', '--text', 'stale hold'],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: laneRoot } },
			)
			expect(staleRefused.status).toBe(64)
			expect(staleRefused.stderr).toContain('--category solo requires a live solo-*.hold record')

			const fallback = runBoard(
				['--root', root, '--post', '--as', 'lane-2', '--category', 'solo', '--text', 'fallback'],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: '' } },
			)
			expect(fallback.status).toBe(64)
			expect(fallback.stderr).toContain(JSON.stringify(join(scratch.path, 'lane', 'holds')))
		})

		it.each([
			[
				'wrong protocol',
				'solo-000000000001.hold',
				'{"protocol":1,"lane":"solo","sequence":1,"token":"t","pid":1,"host":"HOST","platform":"win32"}',
			],
			[
				'wrong lane',
				'solo-000000000001.hold',
				'{"protocol":2,"lane":"heavy","sequence":1,"token":"t","pid":1,"host":"HOST","platform":"win32"}',
			],
			[
				'wrong host',
				'solo-000000000001.hold',
				'{"protocol":2,"lane":"solo","sequence":1,"token":"t","pid":1,"host":"other-host.invalid","platform":"win32"}',
			],
			[
				'empty token',
				'solo-000000000001.hold',
				'{"protocol":2,"lane":"solo","sequence":1,"token":"","pid":1,"host":"HOST","platform":"win32"}',
			],
			[
				'missing token',
				'solo-000000000001.hold',
				'{"protocol":2,"lane":"solo","sequence":1,"pid":1,"host":"HOST","platform":"win32"}',
			],
			[
				'zero sequence',
				'solo-000000000000.hold',
				'{"protocol":2,"lane":"solo","sequence":0,"token":"t","pid":1,"host":"HOST","platform":"win32"}',
			],
			[
				'fractional sequence',
				'solo-000000000001.hold',
				'{"protocol":2,"lane":"solo","sequence":1.5,"token":"t","pid":1,"host":"HOST","platform":"win32"}',
			],
			[
				'string sequence',
				'solo-000000000001.hold',
				'{"protocol":2,"lane":"solo","sequence":"1","token":"t","pid":1,"host":"HOST","platform":"win32"}',
			],
			['malformed JSON', 'solo-000000000001.hold', '{"protocol":2,"lane":"solo"'],
			['JSON array', 'solo-000000000001.hold', '[]'],
			[
				'heavy filename',
				'heavy-000000000001.hold',
				'{"protocol":2,"lane":"solo","sequence":1,"token":"t","pid":1,"host":"HOST","platform":"win32"}',
			],
			[
				'non-hold suffix',
				'solo-000000000001.json',
				'{"protocol":2,"lane":"solo","sequence":1,"token":"t","pid":1,"host":"HOST","platform":"win32"}',
			],
		])('refuses --category solo at exit 64 when the only hold has %s', (_label, name, template) => {
			const scratch = allocateScratch('board-solo-bad-hold-')
			const root = join(scratch.path, 'board')
			scratch.write(`lane/holds/${name}`, template.replace('HOST', hostname()))
			const run = runBoard(
				['--root', root, '--post', '--as', 'lane-1', '--category', 'solo', '--text', 'spoof'],
				{ cwd: scratch.path, env: { ORKESTREL_LANE_SOLO: '1', ORKESTREL_LANE_ROOT: '' } },
			)
			expect(run.status).toBe(64)
			expect(run.stderr).toContain('--category solo requires a live solo-*.hold record')
			expect(existsSync(root)).toBe(false)
		})

		it('matches only protocol 2 solo hold records naming the given host with a positive integer sequence and non-empty token', () => {
			const valid = {
				protocol: BOARD_HOLD_PROTOCOL,
				lane: 'solo',
				sequence: 3,
				token: 'hold-token',
				pid: process.pid,
				host: 'build-host',
				platform: 'linux',
			}
			expect(matchesLiveSoloHold(valid, 'build-host')).toBe(true)
			expect(matchesLiveSoloHold({ ...valid, pid: 0 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, pid: -1 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, pid: 1.5 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, pid: '1' }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, pid: undefined }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold(valid, 'other-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, protocol: 1 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, lane: 'light' }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, sequence: 0 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, sequence: -1 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, sequence: 2.5 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, sequence: Number.NaN }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, token: '' }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold({ ...valid, token: 7 }, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold(undefined, 'build-host')).toBe(false)
			expect(matchesLiveSoloHold([valid], 'build-host')).toBe(false)
		})

		it('resolves the lane root from a non-empty override and falls back to the board sibling lane folder', () => {
			const scratch = allocateScratch('board-lane-root-')
			const boardRoot = join(scratch.path, 'board')
			expect(resolveLaneRoot(boardRoot, join(scratch.path, 'queue'))).toBe(
				join(scratch.path, 'queue'),
			)
			expect(resolveLaneRoot(boardRoot, '')).toBe(join(scratch.path, 'lane'))
			expect(resolveLaneRoot(boardRoot)).toBe(join(scratch.path, 'lane'))
		})

		it('reports a live solo hold only for a matching solo-*.hold file under the resolved holds folder', () => {
			const scratch = allocateScratch('board-live-hold-')
			const boardRoot = join(scratch.path, 'board')
			const record = JSON.stringify({
				protocol: 2,
				lane: 'solo',
				sequence: 9,
				token: 'live-token',
				pid: process.pid,
				host: 'build-host',
				platform: 'linux',
			})
			expect(hasLiveSoloHold(boardRoot, undefined, 'build-host')).toBe(false)
			scratch.write('lane/holds/heavy-000000000009.hold', record)
			scratch.write('lane/holds/solo-000000000009.json', record)
			scratch.ensure('lane/holds/solo-000000000008.hold')
			expect(hasLiveSoloHold(boardRoot, undefined, 'build-host')).toBe(false)
			scratch.write('lane/holds/solo-000000000009.hold', record)
			expect(hasLiveSoloHold(boardRoot, undefined, 'build-host')).toBe(true)
			expect(hasLiveSoloHold(boardRoot, '', 'build-host')).toBe(true)
			expect(hasLiveSoloHold(boardRoot, undefined, 'other-host')).toBe(false)
			expect(hasLiveSoloHold(boardRoot, join(scratch.path, 'queue'), 'build-host')).toBe(false)
		})

		it('preserves non-lock categories without --topic and applies explicit --supersede', () => {
			const scratch = allocateScratch('board-explicit-supersede-')
			const root = join(scratch.path, 'board')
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
					'worker-a',
					'--category',
					'handoff',
					'--text',
					'handoff one',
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
					'handoff',
					'--text',
					'handoff two',
				]).status,
			).toBe(0)

			const beforeExplicit = runBoard(['--root', root, '--read', '--all', '--json'])
			expect(beforeExplicit.status).toBe(0)
			expect(readJSONEntries(beforeExplicit).map((entry) => entry.sequence)).toStrictEqual([
				1, 2, 3, 4,
			])

			const explicit = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'worker-a',
				'--category',
				'hold',
				'--supersede',
				'1',
				'--text',
				'hold three replaces one',
				'--json',
			])
			expect(explicit.status).toBe(0)
			expect(isPlainObject(explicit.json) ? explicit.json.supersedes : undefined).toStrictEqual([1])

			const afterExplicit = runBoard(['--root', root, '--read', '--all', '--json'])
			expect(afterExplicit.status).toBe(0)
			expect(readJSONEntries(afterExplicit).map((entry) => entry.sequence)).toStrictEqual([
				2, 3, 4, 5,
			])
		})

		it('extracts leading targets, mid-text mentions, and broadcasts while excluding JSDoc tags, emails, and npm scopes', () => {
			expect(extractBoardMentions('@alpha, @beta: review with @gamma now')).toStrictEqual({
				targets: [{ session: 'alpha' }, { session: 'beta' }],
				mentions: ['gamma'],
				broadcast: false,
			})
			expect(extractBoardMentions('@all pause builds')).toStrictEqual({
				targets: [],
				mentions: [],
				broadcast: true,
			})
			expect(extractBoardMentions('heads up @everyone please check')).toStrictEqual({
				targets: [],
				mentions: [],
				broadcast: true,
			})
			expect(
				extractBoardMentions(
					'see @param x @returns y @remarks z @throws e @deprecated old @example ex @see a @link b @type t @override m @default d @internal i alice@example.com @orkestrel/scaffold @types/node @Component @con',
				),
			).toStrictEqual({
				targets: [],
				mentions: [],
				broadcast: false,
			})
			expect(extractBoardMentions('@alpha check @alpha and @beta.')).toStrictEqual({
				targets: [{ session: 'alpha' }],
				mentions: ['beta'],
				broadcast: false,
			})
		})

		it('extracts comma-joined mentions while still excluding emails, npm scopes, JSDoc tags, and word-joined tokens', () => {
			expect(extractBoardMentions('@anvil,@forge stop the build')).toStrictEqual({
				targets: [{ session: 'anvil' }, { session: 'forge' }],
				mentions: [],
				broadcast: false,
			})
			expect(extractBoardMentions('stop the build for @anvil,@forge;@smith now')).toStrictEqual({
				targets: [],
				mentions: ['anvil', 'forge', 'smith'],
				broadcast: false,
			})
			expect(
				extractBoardMentions(
					'@anvil,@forge see @scope/pkg user@example.com @param x lane-@hyphen a+@plus a/@slash a%@percent',
				),
			).toStrictEqual({
				targets: [{ session: 'anvil' }, { session: 'forge' }],
				mentions: [],
				broadcast: false,
			})
		})

		it('routes repeatable --to, leading @mentions, mid-text mentions, @all escalation, and --plain suppression', () => {
			const scratch = allocateScratch('board-mentions-cli-')
			const root = join(scratch.path, 'board')

			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'lead',
					'--to',
					'alpha',
					'--to',
					'beta',
					'--text',
					'multi target cc @gamma',
				]).status,
			).toBe(0)
			expect(
				runBoard(['--root', root, '--post', '--as', 'lead', '--text', '@alpha please take over'])
					.status,
			).toBe(0)
			expect(
				runBoard(['--root', root, '--post', '--as', 'lead', '--text', '@all host freeze soon'])
					.status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'lead',
					'--plain',
					'--text',
					'@alpha literal mention stays passive',
				]).status,
			).toBe(0)

			const allEntries = readJSONEntries(runBoard(['--root', root, '--read', '--all', '--json']))
			expect(allEntries).toHaveLength(4)
			expect(allEntries[0]?.message.targets).toStrictEqual([
				{ session: 'alpha' },
				{ session: 'beta' },
			])
			expect(allEntries[0]?.message.mentions).toStrictEqual(['gamma'])
			expect(allEntries[0]?.message.priority).toBe('passive')
			expect(allEntries[1]?.message.targets).toStrictEqual([{ session: 'alpha' }])
			expect(allEntries[1]?.message.priority).toBe('active')
			expect(allEntries[2]?.message.targets).toBeUndefined()
			expect(allEntries[2]?.message.priority).toBe('active')
			expect(allEntries[3]?.message.targets).toBeUndefined()
			expect(allEntries[3]?.message.mentions).toBeUndefined()
			expect(allEntries[3]?.message.priority).toBe('passive')

			const alphaEntries = readJSONEntries(
				runBoard(['--root', root, '--read', '--as', 'alpha', '--json']),
			)
			expect(alphaEntries.map((entry) => entry.sequence)).toStrictEqual([1, 2, 3, 4])

			const gammaEntries = readJSONEntries(
				runBoard(['--root', root, '--read', '--as', 'gamma', '--json']),
			)
			expect(gammaEntries.map((entry) => entry.sequence)).toStrictEqual([1, 3, 4])

			const deltaEntries = readJSONEntries(
				runBoard(['--root', root, '--read', '--as', 'delta', '--json']),
			)
			expect(deltaEntries.map((entry) => entry.sequence)).toStrictEqual([3, 4])

			const firstEntry = allEntries[0]
			if (firstEntry === undefined) throw new Error('expected first entry')
			expect(matchesBoardEntry(firstEntry, { cwd: scratch.path, session: 'gamma' })).toBe(true)
			expect(matchesBoardEntry(firstEntry, { cwd: scratch.path, session: 'delta' })).toBe(false)
		})
	})

	describe('protocol 2 roster, --join, --strict, and derived staleness', () => {
		it('joins roster, prunes old heartbeats, enforces --strict, warns non-strict, and derives staleness from markers', () => {
			const scratch = allocateScratch('board-roster-')
			const root = join(scratch.path, 'board')

			const joinAlpha1 = runBoard([
				'--root',
				root,
				'--join',
				'--as',
				'alpha',
				'--cwd',
				scratch.path,
				'--json',
			])
			expect(joinAlpha1.status).toBe(0)
			expect(isPlainObject(joinAlpha1.json) && isPlainObject(joinAlpha1.json.member)).toBe(true)
			const memberDir = join(root, 'roster', hashSessionId('alpha'))
			expect(readdirSync(memberDir)).toHaveLength(1)

			const joinAlpha2 = runBoard([
				'--root',
				root,
				'--join',
				'--as',
				'alpha',
				'--cwd',
				scratch.path,
			])
			expect(joinAlpha2.status).toBe(0)
			expect(joinAlpha2.stdout).toContain('board: joined "alpha"')
			expect(readdirSync(memberDir)).toHaveLength(1)

			const strictUnknown = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'lead',
				'--to',
				'ghost',
				'--strict',
				'--text',
				'refused target',
			])
			expect(strictUnknown.status).toBe(64)
			expect(strictUnknown.stderr).toContain('ghost')
			expect(strictUnknown.stderr).toContain('alpha')
			expect(readdirSync(join(root, 'messages'))).toStrictEqual([])

			const relaxedUnknown = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'lead',
				'--to',
				'ghost',
				'--text',
				'warned target',
			])
			expect(relaxedUnknown.status).toBe(0)
			expect(relaxedUnknown.stderr).toContain('warning')
			expect(relaxedUnknown.stderr).toContain('alpha')

			const staleDir = join(root, 'roster', hashSessionId('stale-peer'))
			mkdirSync(staleDir, { recursive: true })
			const staleTimestamp = Date.now() - BOARD_ROSTER_STALE_MS - 30_000
			writeFileSync(
				join(
					staleDir,
					`${String(staleTimestamp).padStart(15, '0')}-00000000-0000-4000-8000-000000000001.json`,
				),
				`${JSON.stringify({ name: 'stale-peer', cwd: scratch.path, joined: staleTimestamp })}\n`,
				'utf8',
			)
			const rosterBefore = readRosterMembers(root)
			expect(rosterBefore.success).toBe(true)
			const staleEntry = (rosterBefore.success ? rosterBefore.value : []).find(
				(entry) => entry.member.name === 'stale-peer',
			)
			expect(staleEntry?.stale).toBe(true)
			expect(staleEntry?.heartbeat).toBe(staleTimestamp)

			const postToStale = runBoard([
				'--root',
				root,
				'--post',
				'--as',
				'lead',
				'--to',
				'stale-peer',
				'--text',
				'are you alive',
			])
			expect(postToStale.status).toBe(0)
			expect(postToStale.stderr).toContain('stale: stale-peer')

			const statusWithStale = runBoard(['--root', root, '--status'])
			expect(statusWithStale.status).toBe(0)
			expect(statusWithStale.stderr).toContain('stale: stale-peer')

			expect(tryWriteSeen(root, 'stale-peer', [1])).toBe(true)
			const rosterAfterSeen = readRosterMembers(root)
			expect(rosterAfterSeen.success).toBe(true)
			const refreshedEntry = (rosterAfterSeen.success ? rosterAfterSeen.value : []).find(
				(entry) => entry.member.name === 'stale-peer',
			)
			expect(refreshedEntry?.stale).toBe(false)
			expect(refreshedEntry?.heartbeat ?? 0).toBeGreaterThan(staleTimestamp)
		})

		it('treats peers with live waiter processes as non-stale while still warning on dead waiter descriptors', async () => {
			const scratch = allocateScratch('board-roster-waiter-')
			const root = join(scratch.path, 'board')
			const staleTimestamp = Date.now() - BOARD_ROSTER_STALE_MS - 30_000
			const baseWaiter = {
				protocol: BOARD_PROTOCOL,
				token: '00000000-0000-4000-8000-000000000002',
				endpoint: '\\\\.\\pipe\\orkestrel-test-waiter',
				from: 'waiting-peer',
				cwd: scratch.path,
				created: staleTimestamp,
			}
			expect(isBoardWaiter(baseWaiter)).toBe(true)
			expect(isBoardWaiter({ ...baseWaiter, pid: process.pid })).toBe(true)
			for (const badPid of [0, -1, 1.5, '123', null]) {
				expect(isBoardWaiter({ ...baseWaiter, pid: badPid })).toBe(false)
			}

			for (const [name, suffix] of [
				['waiting-peer', '00000000-0000-4000-8000-000000000003'],
				['dead-peer', '00000000-0000-4000-8000-000000000004'],
			] as const) {
				const dir = join(root, 'roster', hashSessionId(name))
				mkdirSync(dir, { recursive: true })
				writeFileSync(
					join(dir, `${String(staleTimestamp).padStart(15, '0')}-${suffix}.json`),
					`${JSON.stringify({ name, cwd: scratch.path, joined: staleTimestamp })}\n`,
					'utf8',
				)
			}

			const liveWait = spawnWaitProcess(
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiting-peer',
					'--all',
					'--cwd',
					scratch.path,
					'--cap',
					'30',
				],
				{ cwd: scratch.path },
			)
			try {
				await waitForWaiterReady(root)
				const liveRoster = readRosterMembers(root)
				expect(liveRoster.success).toBe(true)
				const liveEntry = (liveRoster.success ? liveRoster.value : []).find(
					(entry) => entry.member.name === 'waiting-peer',
				)
				expect(liveEntry?.stale).toBe(false)

				const statusLive = runBoard(['--root', root, '--status'])
				expect(statusLive.status).toBe(0)
				expect(statusLive.stderr).not.toContain('stale: waiting-peer')
				expect(statusLive.stderr).toContain('stale: dead-peer')

				const postToLive = runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'lead',
					'--to',
					'waiting-peer',
					'--text',
					'wake parked waiter',
				])
				expect(postToLive.status).toBe(0)
				expect(postToLive.stderr).not.toContain('stale: waiting-peer')
				expect((await liveWait.result).status).toBe(0)
			} finally {
				// No-op when postToLive already woke and exited the child; avoids hanging 30s on failure.
				liveWait.child.kill('SIGKILL')
				await liveWait.result
			}

			const deadWait = spawnWaitProcess(
				[
					'--root',
					root,
					'--wait',
					'--as',
					'dead-peer',
					'--all',
					'--cwd',
					scratch.path,
					'--cap',
					'30',
				],
				{ cwd: scratch.path },
			)
			try {
				await waitForWaiterReady(root)
			} finally {
				// SIGKILL skips cleanup handlers, leaving a dead waiter descriptor on disk.
				deadWait.child.kill('SIGKILL')
				await deadWait.result
			}
			expect(readdirSync(join(root, 'waiters'))).toHaveLength(1)

			const deadRoster = readRosterMembers(root)
			expect(deadRoster.success).toBe(true)
			const deadEntry = (deadRoster.success ? deadRoster.value : []).find(
				(entry) => entry.member.name === 'dead-peer',
			)
			expect(deadEntry?.stale).toBe(true)
			const statusDead = runBoard(['--root', root, '--status'])
			expect(statusDead.status).toBe(0)
			expect(statusDead.stderr).toContain('stale: dead-peer')

			// Legacy waiter descriptors without `pid` must not keep a silent peer non-stale.
			writeFileSync(
				join(root, 'waiters', '00000000-0000-4000-8000-000000000005.json'),
				`${JSON.stringify({ ...baseWaiter, token: '00000000-0000-4000-8000-000000000005', from: 'dead-peer' })}\n`,
				'utf8',
			)
			const legacyRoster = readRosterMembers(root)
			expect(legacyRoster.success).toBe(true)
			const legacyEntry = (legacyRoster.success ? legacyRoster.value : []).find(
				(entry) => entry.member.name === 'dead-peer',
			)
			expect(legacyEntry?.stale).toBe(true)
		})
	})

	describe('protocol 2 --check, --ack, --wait cursor/--peek/--all, and --watch', () => {
		it('reports unseen active and un-acked critical via --check exit 2 and clears critical on --ack', () => {
			const scratch = allocateScratch('board-check-ack-')
			const root = join(scratch.path, 'board')

			const cleanAbsent = runBoard(['--root', root, '--check', '--as', 'reader-1', '--json'])
			expect(cleanAbsent.status).toBe(0)
			expect(cleanAbsent.json).toStrictEqual({ alerts: [] })
			expect(existsSync(root)).toBe(false)

			expect(
				runBoard(['--root', root, '--post', '--as', 'peer-1', '--text', 'passive note']).status,
			).toBe(0)
			expect(runBoard(['--root', root, '--check', '--as', 'reader-1']).status).toBe(0)

			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'peer-1',
					'--category',
					'directive',
					'--text',
					'critical directive',
				]).status,
			).toBe(0)
			expect(
				runBoard([
					'--root',
					root,
					'--post',
					'--as',
					'peer-1',
					'--category',
					'handoff',
					'--text',
					'active handoff',
				]).status,
			).toBe(0)

			const checkBoth = runBoard(['--root', root, '--check', '--as', 'reader-1', '--json'])
			expect(checkBoth.status).toBe(2)
			const alertsBoth =
				isPlainObject(checkBoth.json) && Array.isArray(checkBoth.json.alerts)
					? checkBoth.json.alerts
					: []
			expect(alertsBoth).toHaveLength(2)

			expect(tryWriteSeen(root, 'reader-1', [2, 3])).toBe(true)
			const checkAfterSeen = runBoard(['--root', root, '--check', '--as', 'reader-1', '--json'])
			expect(checkAfterSeen.status).toBe(2)
			const alertsAfterSeen =
				isPlainObject(checkAfterSeen.json) && Array.isArray(checkAfterSeen.json.alerts)
					? checkAfterSeen.json.alerts
					: []
			expect(alertsAfterSeen).toHaveLength(1)

			const ackMissing = runBoard(['--root', root, '--ack', '999', '--as', 'reader-1'])
			expect(ackMissing.status).toBe(75)

			const ackRun = runBoard(['--root', root, '--ack', '2', '--as', 'reader-1', '--json'])
			expect(ackRun.status).toBe(0)
			expect(ackRun.json).toStrictEqual({ sequence: 2, acked: true, session: 'reader-1' })
			expect(readBoardCursor(root, 'reader-1')).toStrictEqual({ sequence: 3, acked: [2] })

			const checkAfterAck = runBoard(['--root', root, '--check', '--as', 'reader-1'])
			expect(checkAfterAck.status).toBe(0)
			expect(checkAfterAck.stdout).toBe('')
		})

		it('supports --wait zero-gap cursor, --peek without persisting seen, and --all for passive posts', async () => {
			const scratch = allocateScratch('board-wait-p2-')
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
						'handoff',
						'--text',
						'first handoff',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const peekWait = await spawnSkillScript(
				BOARD_SCRIPT,
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-p2',
					'--peek',
					'--cwd',
					scratch.path,
					'--cap',
					'2',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(peekWait.status).toBe(0)
			expect(readJSONEntries(peekWait).map((entry) => entry.sequence)).toStrictEqual([1])
			expect(readSeenSequences(root, 'waiter-p2')).toStrictEqual(new Set())

			const consumeFirst = await spawnSkillScript(
				BOARD_SCRIPT,
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-p2',
					'--cwd',
					scratch.path,
					'--cap',
					'2',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(consumeFirst.status).toBe(0)
			expect(readJSONEntries(consumeFirst).map((entry) => entry.sequence)).toStrictEqual([1])
			expect(readSeenSequences(root, 'waiter-p2')).toStrictEqual(new Set([1]))

			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'poster',
						'--category',
						'request',
						'--text',
						'posted while disconnected',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const zeroGapSecond = await spawnSkillScript(
				BOARD_SCRIPT,
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-p2',
					'--cwd',
					scratch.path,
					'--cap',
					'2',
					'--json',
				],
				{ cwd: scratch.path },
			)
			expect(zeroGapSecond.status).toBe(0)
			expect(readJSONEntries(zeroGapSecond).map((entry) => entry.sequence)).toStrictEqual([2])
			expect(readSeenSequences(root, 'waiter-p2')).toStrictEqual(new Set([1, 2]))

			const allWaitProc = spawnWaitProcess(
				[
					'--root',
					root,
					'--wait',
					'--as',
					'waiter-p2',
					'--all',
					'--cwd',
					scratch.path,
					'--cap',
					'10',
					'--json',
				],
				{ cwd: scratch.path },
			)
			await waitForWaiterReady(root)
			expect(
				(
					await spawnSkillScript(
						BOARD_SCRIPT,
						['--root', root, '--post', '--as', 'poster', '--text', 'passive wake'],
						{ cwd: scratch.path },
					)
				).status,
			).toBe(0)
			const allWaitDone = await allWaitProc.result
			expect(allWaitDone.status).toBe(0)
			const parsedAll = readStdoutJSON(allWaitDone.stdout)
			expect(Array.isArray(parsedAll?.entries) ? parsedAll.entries.length : 0).toBe(1)
		})

		it('streams initial and concurrent entries as NDJSON over socket events in --watch', async () => {
			const scratch = allocateScratch('board-watch-')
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
						'handoff',
						'--text',
						'initial stream item',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const watchProc = spawnWaitProcess(
				['--root', root, '--watch', '--as', 'watcher-1', '--cwd', scratch.path, '--cap', '1.5'],
				{ cwd: scratch.path },
			)
			await waitForWaiterReady(root)
			expect(
				(
					await spawnSkillScript(
						BOARD_SCRIPT,
						[
							'--root',
							root,
							'--post',
							'--as',
							'poster',
							'--category',
							'alert',
							'--text',
							'live stream item',
						],
						{ cwd: scratch.path },
					)
				).status,
			).toBe(0)

			const watchDone = await watchProc.result
			expect(watchDone.status).toBe(0)
			const events = watchDone.stdout
				.trim()
				.split(/\r\n|\n/u)
				.filter((line) => line !== '')
				.map((line) => {
					const parsed: unknown = JSON.parse(line)
					return isPlainObject(parsed) ? parsed : {}
				})
			expect(events).toHaveLength(2)
			expect(events[0]?.event).toBe('entry')
			expect(events[1]?.event).toBe('entry')
			expect(readSeenSequences(root, 'watcher-1')).toStrictEqual(new Set([1, 2]))
			expect(readdirSync(join(root, 'waiters'))).toStrictEqual([])
		})

		it('excludes initial and live self-posts from --watch --all while streaming peer entries of every priority', async () => {
			const scratch = allocateScratch('board-watch-self-')
			const root = join(scratch.path, 'board')
			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'watcher-self',
						'--category',
						'handoff',
						'--text',
						'own initial handoff',
					],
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
						'poster',
						'--category',
						'handoff',
						'--text',
						'peer initial handoff',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)
			expect(
				runBoard(['--root', root, '--post', '--as', 'watcher-self', '--text', 'own passive'], {
					cwd: scratch.path,
				}).status,
			).toBe(0)

			const watchProc = spawnWaitProcess(
				[
					'--root',
					root,
					'--watch',
					'--all',
					'--as',
					'watcher-self',
					'--cwd',
					scratch.path,
					'--cap',
					'1.5',
				],
				{ cwd: scratch.path },
			)
			await waitForWaiterReady(root)
			expect(
				(
					await spawnSkillScript(
						BOARD_SCRIPT,
						[
							'--root',
							root,
							'--post',
							'--as',
							'watcher-self',
							'--category',
							'alert',
							'--text',
							'own live alert',
						],
						{ cwd: scratch.path },
					)
				).status,
			).toBe(0)
			expect(
				(
					await spawnSkillScript(
						BOARD_SCRIPT,
						['--root', root, '--post', '--as', 'poster', '--text', 'peer live passive'],
						{ cwd: scratch.path },
					)
				).status,
			).toBe(0)

			const watchDone = await watchProc.result
			expect(watchDone.status).toBe(0)
			const entries = watchDone.stdout
				.trim()
				.split(/\r\n|\n/u)
				.filter((line) => line !== '')
				.map((line): Record<string, unknown> => {
					const parsed: unknown = JSON.parse(line)
					return isPlainObject(parsed) && isPlainObject(parsed.entry) ? parsed.entry : {}
				})
			expect(entries.map((entry) => entry.sequence)).toStrictEqual([2, 5])
			expect(
				entries.map((entry) => (isPlainObject(entry.message) ? entry.message.sender : undefined)),
			).toStrictEqual(['poster', 'poster'])
			expect(readSeenSequences(root, 'watcher-self')).toStrictEqual(new Set([2, 5]))
			expect(readdirSync(join(root, 'waiters'))).toStrictEqual([])
		})
	})

	describe('protocol 2 hooks (claude, gemini, generic), compact/resume replay, and PreToolUse throttle', () => {
		it('enforces hook identity precedence --as > ORKESTREL_SESSION > stdin.session_id > cwd', () => {
			expect(
				resolveHookIdentity('stdin-1', { ORKESTREL_SESSION: 'env-1' }, 'cli-1', '/tmp/a'),
			).toBe('cli-1')
			expect(
				resolveHookIdentity('stdin-1', { ORKESTREL_SESSION: 'env-1' }, undefined, '/tmp/a'),
			).toBe('env-1')
			expect(resolveHookIdentity('stdin-1', {}, undefined, '/tmp/a')).toBe('stdin-1')
			expect(resolveHookIdentity(undefined, {}, undefined, WORKSPACE_ROOT)).toBe(
				normalizeNative(WORKSPACE_ROOT),
			)
		})

		it('replays un-acked critical and active locks on compact/resume while skipping seen active and acked critical', () => {
			const scratch = allocateScratch('board-hook-replay-')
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
						'directive',
						'--text',
						'crit 1',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)
			expect(
				runBoard(
					['--root', root, '--post', '--as', 'peer-1', '--category', 'window', '--text', 'lock 2'],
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
						'peer-1',
						'--category',
						'handoff',
						'--text',
						'active 3',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const initial = runHookProcess(
				['--root', root, '--hook', 'claude', '--as', 'agent-replay', '--cwd', scratch.path],
				JSON.stringify({ hook_event_name: 'SessionStart', cwd: scratch.path }),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(initial.status).toBe(0)
			expect(initial.stdout).toContain('sequence=1')
			expect(initial.stdout).toContain('sequence=2')
			expect(initial.stdout).toContain('sequence=3')

			const compact = runHookProcess(
				['--root', root, '--hook', 'claude', '--as', 'agent-replay', '--cwd', scratch.path],
				JSON.stringify({ hook_event_name: 'SessionStart', source: 'compact', cwd: scratch.path }),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(compact.status).toBe(0)
			expect(compact.stdout).toContain('sequence=1')
			expect(compact.stdout).toContain('sequence=2')
			expect(compact.stdout).not.toContain('sequence=3')

			expect(runBoard(['--root', root, '--ack', '1', '--as', 'agent-replay']).status).toBe(0)
			const resume = runHookProcess(
				['--root', root, '--hook', 'claude', '--as', 'agent-replay', '--cwd', scratch.path],
				JSON.stringify({ hook_event_name: 'SessionStart', source: 'resume', cwd: scratch.path }),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(resume.status).toBe(0)
			expect(resume.stdout).not.toContain('sequence=1')
			expect(resume.stdout).toContain('sequence=2')
			expect(resume.stdout).not.toContain('sequence=3')
		})

		it('supports --hook gemini JSON contract and --hook generic stdout contract', () => {
			const scratch = allocateScratch('board-hook-harnesses-')
			const root = join(scratch.path, 'board')

			const geminiAbsent = runHookProcess(
				['--root', root, '--hook', 'gemini', '--cwd', scratch.path],
				JSON.stringify({ session_id: 'gem-1', hook_event_name: 'SessionStart', cwd: scratch.path }),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(geminiAbsent.status).toBe(0)
			expect(geminiAbsent.stdout.trim()).toBe('{}')

			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'directive',
						'--text',
						'gem alert',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const geminiHit = runHookProcess(
				['--root', root, '--hook', 'gemini', '--cwd', scratch.path],
				JSON.stringify({ session_id: 'gem-1', hook_event_name: 'SessionStart', cwd: scratch.path }),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(geminiHit.status).toBe(0)
			const geminiParsed: unknown = JSON.parse(geminiHit.stdout)
			expect(isPlainObject(geminiParsed) && typeof geminiParsed.systemMessage === 'string').toBe(
				true,
			)
			expect(
				isPlainObject(geminiParsed) && typeof geminiParsed.systemMessage === 'string'
					? geminiParsed.systemMessage
					: '',
			).toContain('board: alert sequence=1')

			const geminiRepeat = runHookProcess(
				['--root', root, '--hook', 'gemini', '--cwd', scratch.path],
				JSON.stringify({ session_id: 'gem-1', hook_event_name: 'SessionStart', cwd: scratch.path }),
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(geminiRepeat.status).toBe(0)
			expect(geminiRepeat.stdout.trim()).toBe('{}')

			const genericHit = runHookProcess(
				['--root', root, '--hook', 'generic', '--as', 'gen-1', '--cwd', scratch.path],
				'',
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(genericHit.status).toBe(0)
			expect(genericHit.stdout).toContain(BOARD_HOOK_PREFIX)
			expect(genericHit.stdout).toContain('board: alert sequence=1')

			const genericRepeat = runHookProcess(
				['--root', root, '--hook', 'generic', '--as', 'gen-1', '--cwd', scratch.path],
				'',
				{ env: { ORKESTREL_SESSION: '' } },
			)
			expect(genericRepeat.status).toBe(0)
			expect(genericRepeat.stdout).toBe('')
		})

		it('throttles opt-in PreToolUse checks at 30_000 ms via sessions/<hash>/checked', () => {
			const scratch = allocateScratch('board-hook-pretooluse-')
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
						'alert',
						'--text',
						'first tool alert',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)

			const payload = JSON.stringify({
				session_id: 'tool-sess-1',
				hook_event_name: 'PreToolUse',
				cwd: scratch.path,
			})
			const first = runHookProcess(['--root', root, '--hook', 'claude'], payload, {
				cwd: scratch.path,
				env: { ORKESTREL_SESSION: '' },
			})
			expect(first.status).toBe(0)
			expect(first.stdout).toContain('sequence=1')
			const checkedFile = join(root, 'sessions', hashSessionId('tool-sess-1'), 'checked')
			expect(existsSync(checkedFile)).toBe(true)

			expect(
				runBoard(
					[
						'--root',
						root,
						'--post',
						'--as',
						'peer-1',
						'--category',
						'alert',
						'--text',
						'second tool alert',
					],
					{ cwd: scratch.path },
				).status,
			).toBe(0)
			const throttled = runHookProcess(['--root', root, '--hook', 'claude'], payload, {
				cwd: scratch.path,
				env: { ORKESTREL_SESSION: '' },
			})
			expect(throttled.status).toBe(0)
			expect(throttled.stdout).toBe('')

			const aged = new Date(Date.now() - BOARD_PRETOOLUSE_THROTTLE_MS - 1_000)
			utimesSync(checkedFile, aged, aged)
			const afterThrottle = runHookProcess(['--root', root, '--hook', 'claude'], payload, {
				cwd: scratch.path,
				env: { ORKESTREL_SESSION: '' },
			})
			expect(afterThrottle.status).toBe(0)
			expect(afterThrottle.stdout).toContain('sequence=2')
		})
	})

	describe('shared protocol 2 fixture store', () => {
		it('covers stop, directive, handoff, passive, retracted, superseded, expired, seen, and acked states cleanly', () => {
			const fixtureRoot = join(WORKSPACE_ROOT, 'tests', 'fixtures', 'boards', 'store')
			const now = 1_800_000_000_000
			const status = readBoardStatus(fixtureRoot, now, 'fixture-host')
			expect(status.success).toBe(true)
			if (!status.success) throw new Error(status.error)
			expect(status.value.protocol).toBe(BOARD_PROTOCOL)
			expect(status.value.corrupt).toBe(0)
			expect(status.value.critical).toBe(3)
			expect(status.value.active).toBe(3)
			expect(status.value.passive).toBe(1)
			expect(status.value.expired).toBe(1)
			expect(status.value.settled).toBe(3)

			expect(readSeenSequences(fixtureRoot, 'fixture-reader')).toStrictEqual(new Set([4]))
			expect(readAckedSequences(fixtureRoot, 'fixture-reader')).toStrictEqual(new Set([2]))

			const listing = readMessagesDirectory(join(fixtureRoot, 'messages'))
			expect(listing.success).toBe(true)
			const active = filterActiveEntries(listing.success ? listing.value : [], {
				now,
				host: 'fixture-host',
				cwd: '/workspace/fixture',
				session: 'fixture-reader',
			})
			expect(active.map((entry) => entry.sequence)).toStrictEqual([1, 2, 3, 4, 5, 6, 10])
		})
	})
})
