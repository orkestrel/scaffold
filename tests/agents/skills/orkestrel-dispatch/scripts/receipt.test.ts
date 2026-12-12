import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs'
import { hostname } from 'node:os'
import { join } from 'node:path'
import type { ScratchInterface } from '@orkestrel/test/server'
import { createScratch } from '@orkestrel/test/server'
import { afterEach, describe, expect, it } from 'vitest'
import {
	BOARD_PROTOCOL,
	OPTIONS,
	RECEIPT_MAX_AGE_MS,
	buildKeyMaterial,
	computeDependencyDigest,
	hashDirectoryTree,
	isGateReceipt,
	isRecord,
	main,
	parseJSON,
	pruneReceipts,
	readBoardAlerts,
	readGitState,
	scanUntrackedDirectorySymlinks,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/receipt.ts'
import type { TestSkillRun } from '../../../../setupServer.js'
import {
	WORKSPACE_ROOT,
	commitFiles,
	createRepository,
	runFlagRefusals,
	runSkillScript,
	spawnSkillScript,
	trackFiles,
} from '../../../../setupServer.js'

const RECEIPT_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/receipt.ts'
const ACTIVE_SCRATCHES: ScratchInterface[] = []

interface FixtureRepoOptions {
	readonly extraScripts?: Readonly<Record<string, string>>
	readonly extraFiles?: Readonly<Record<string, string>>
	readonly commit?: boolean
}

interface TypedReportView {
	readonly outcome: unknown
	readonly reused: unknown
	readonly key: unknown
	readonly commit: unknown
	readonly dirty: unknown
	readonly recorded: unknown
	readonly gate: unknown
	readonly exit: unknown
	readonly reason: unknown
	readonly segments: ReadonlyArray<Record<string, unknown>>
}

interface TypedSegmentView {
	readonly gate: unknown
	readonly outcome: unknown
	readonly cacheable: unknown
	readonly scope: unknown
	readonly key: unknown
	readonly reason: unknown
	readonly stored: unknown
	readonly exit: unknown
	readonly digests: Readonly<Record<string, unknown>> | undefined
	readonly counts: Readonly<Record<string, unknown>> | undefined
}

function allocateScratch(prefix: string): ScratchInterface {
	const scratch = createScratch({ prefix })
	ACTIVE_SCRATCHES.push(scratch)
	return scratch
}

function buildToolShimSource(tool: string): string {
	return [
		"import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'",
		"import { dirname, join, resolve } from 'node:path'",
		`const tool = ${JSON.stringify(tool)}`,
		"const delayMs = Number(process.env.FIXTURE_DELAY_MS ?? '0')",
		'function finish() {',
		"  const logPath = join(process.cwd(), 'tmp', 'runs.log')",
		'  mkdirSync(dirname(logPath), { recursive: true })',
		"  appendFileSync(logPath, `${tool}:${process.argv.slice(2).join(' ')}\\n`, 'utf8')",
		'  const toctouFile = process.env.FIXTURE_TOCTOU_FILE',
		'  const toctouTool = process.env.FIXTURE_TOCTOU_TOOL',
		'  if (toctouFile && toctouTool === tool) {',
		"    writeFileSync(resolve(process.cwd(), toctouFile), process.env.FIXTURE_TOCTOU_TEXT ?? 'export const mutated = true\\n', 'utf8')",
		'  }',
		"  if (process.env.FIXTURE_CREATE_DIST === '1' && tool === 'vitest') {",
		"    const distFile = join(process.cwd(), 'dist', 'index.js')",
		'    mkdirSync(dirname(distFile), { recursive: true })',
		"    writeFileSync(distFile, 'export const distValue = 1\\n', 'utf8')",
		'  }',
		'  if (process.env.FIXTURE_FAIL_TOOL === tool) {',
		"    const code = Number(process.env.FIXTURE_FAIL_EXIT ?? '3')",
		'    console.error(`forced failure in ${tool}`)',
		'    process.exit(code)',
		'  }',
		'  console.log(`ok ${tool}`)',
		'  process.exit(0)',
		'}',
		'if (Number.isFinite(delayMs) && delayMs > 0) {',
		'  setTimeout(finish, delayMs)',
		'} else {',
		'  finish()',
		'}',
		'',
	].join('\n')
}

function writeToolShim(repoRoot: string, pkgName: string, binName: string): void {
	const binDir = join(repoRoot, 'node_modules', pkgName, 'bin')
	const dotBinDir = join(repoRoot, 'node_modules', '.bin')
	mkdirSync(binDir, { recursive: true })
	mkdirSync(dotBinDir, { recursive: true })
	writeFileSync(
		join(repoRoot, 'node_modules', pkgName, 'package.json'),
		`${JSON.stringify({ name: pkgName, version: '1.0.0', type: 'module', bin: { [binName]: `bin/${binName}.mjs` } }, null, '\t')}\n`,
		'utf8',
	)
	writeFileSync(join(binDir, `${binName}.mjs`), buildToolShimSource(binName), 'utf8')
	writeFileSync(
		join(dotBinDir, `${binName}.cmd`),
		`@"${process.execPath}" "%~dp0\\..\\${pkgName}\\bin\\${binName}.mjs" %*\r\n`,
		'utf8',
	)
	// A POSIX shell runs a `.bin` shim only with its execute bit set, as npm installs one.
	writeFileSync(
		join(dotBinDir, binName),
		`#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/../${pkgName}/bin/${binName}.mjs" "$@"\n`,
		{ encoding: 'utf8', mode: 0o755 },
	)
}

function createFixtureRepo(options?: FixtureRepoOptions): string {
	const scratch = allocateScratch('receipt-repo-')
	const repo = scratch.path
	const scripts = {
		format: 'oxfmt --write .',
		'format:check': 'oxfmt --check .',
		lint: 'oxlint .',
		'lint:check': 'oxlint --deny-warnings .',
		typecheck:
			'tsc --noEmit --project configs/src/tsconfig.app.json && tsc --noEmit --project configs/agents/tsconfig.skills.json',
		test: 'vitest run --config vite.config.ts --project code',
		check: 'npm run format:check && npm run lint:check && npm run typecheck && npm run test',
		'test:browser': 'vitest run --config vite.config.ts --project app:browser',
		build: 'vite build',
		mixed: 'npm run format:check && vitest run --config vite.config.ts --project app:browser',
		...(options?.extraScripts ?? {}),
	}
	const lockPackages = {
		'': { name: 'fixture-app', version: '1.0.0' },
		'node_modules/oxfmt': { version: '1.0.0' },
		'node_modules/oxlint': { version: '1.0.0' },
		'node_modules/typescript': { version: '1.0.0' },
		'node_modules/vitest': { version: '1.0.0' },
	}
	const lockText = `${JSON.stringify({ name: 'fixture-app', version: '1.0.0', lockfileVersion: 3, packages: lockPackages }, null, '\t')}\n`

	scratch.write('.gitignore', 'tmp/\ndist/\nnode_modules/\n')
	scratch.write(
		'package.json',
		`${JSON.stringify({ name: 'fixture-app', version: '1.0.0', scripts }, null, '\t')}\n`,
	)
	scratch.write('package-lock.json', lockText)
	scratch.write('.oxfmtrc.json', '{}\n')
	scratch.write('.oxlintrc.json', '{}\n')
	scratch.write(
		'tsconfig.json',
		`${JSON.stringify({ compilerOptions: { strict: true } }, null, '\t')}\n`,
	)
	scratch.write(
		'configs/src/tsconfig.app.json',
		`${JSON.stringify({ extends: '../../tsconfig.json' }, null, '\t')}\n`,
	)
	scratch.write(
		'configs/agents/tsconfig.skills.json',
		`${JSON.stringify({ extends: '../../tsconfig.json' }, null, '\t')}\n`,
	)
	scratch.write('vite.config.ts', 'export default {}\n')
	scratch.write('README.md', '# Fixture\n')
	scratch.write('.orkestrel/notes.md', '# Notes\n')
	scratch.write('guides/intro.md', '# Guide\n')
	scratch.write('showcase/index.html', '<html></html>\n')
	scratch.write('src/index.ts', 'export const value = 1\n')
	scratch.write('.agents/skills/demo/scripts/helper.ts', 'export const helper = 1\n')
	for (const [relPath, text] of Object.entries(options?.extraFiles ?? {})) {
		scratch.write(relPath, text)
	}

	createRepository(repo)
	if (options?.commit !== false) {
		trackFiles(repo)
		commitFiles(repo)
	}

	mkdirSync(join(repo, 'node_modules'), { recursive: true })
	writeFileSync(join(repo, 'node_modules', '.package-lock.json'), lockText, 'utf8')
	writeToolShim(repo, 'oxfmt', 'oxfmt')
	writeToolShim(repo, 'oxlint', 'oxlint')
	writeToolShim(repo, 'typescript', 'tsc')
	writeToolShim(repo, 'vitest', 'vitest')
	return repo
}

function mergeReceiptEnv(env?: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
	const hasCacheOverride = Object.keys(env ?? {}).some(
		(key) => key.toLowerCase() === 'orkestrel_receipt_cache',
	)
	return hasCacheOverride ? { ...(env ?? {}) } : { ORKESTREL_RECEIPT_CACHE: 'on', ...(env ?? {}) }
}

function runReceipt(
	cwd: string,
	args: readonly string[],
	env?: Readonly<Record<string, string>>,
): TestSkillRun {
	return runSkillScript(RECEIPT_SCRIPT, args, {
		cwd,
		env: mergeReceiptEnv(env),
	})
}

function readRuns(repoRoot: string): readonly string[] {
	const logPath = join(repoRoot, 'tmp', 'runs.log')
	if (!existsSync(logPath)) return []
	return readFileSync(logPath, 'utf8')
		.trimEnd()
		.split('\n')
		.filter((line) => line !== '')
}

function listReceiptEntries(repoRoot: string): readonly string[] {
	const v1Dir = join(repoRoot, 'tmp', 'receipts', 'v1')
	if (!existsSync(v1Dir)) return []
	return readdirSync(v1Dir).toSorted()
}

function expectReportView(run: TestSkillRun): TypedReportView {
	expect(isRecord(run.json)).toBe(true)
	const json = isRecord(run.json) ? run.json : {}
	const rawSegments = Array.isArray(json.segments) ? json.segments : []
	const segments: Array<Record<string, unknown>> = []
	for (const entry of rawSegments) {
		if (isRecord(entry)) segments.push(entry)
	}
	return {
		outcome: json.outcome,
		reused: json.reused,
		key: json.key,
		commit: json.commit,
		dirty: json.dirty,
		recorded: json.recorded,
		gate: json.gate,
		exit: json.exit,
		reason: json.reason,
		segments,
	}
}

function expectSegmentView(
	segments: ReadonlyArray<Record<string, unknown>>,
	index: number,
): TypedSegmentView {
	const seg = segments[index]
	expect(isRecord(seg)).toBe(true)
	const record = isRecord(seg) ? seg : {}
	return {
		gate: record.gate,
		outcome: record.outcome,
		cacheable: record.cacheable,
		scope: record.scope,
		key: record.key,
		reason: record.reason,
		stored: record.stored,
		exit: record.exit,
		digests: isRecord(record.digests) ? record.digests : undefined,
		counts: isRecord(record.counts) ? record.counts : undefined,
	}
}

function expectSegmentStringKey(
	segments: ReadonlyArray<Record<string, unknown>>,
	index: number,
): string {
	const view = expectSegmentView(segments, index)
	expect(typeof view.key).toBe('string')
	return typeof view.key === 'string' ? view.key : ''
}

function expectReportStringKey(run: TestSkillRun): string {
	const report = expectReportView(run)
	expect(typeof report.key).toBe('string')
	return typeof report.key === 'string' ? report.key : ''
}

function runGitCommand(cwd: string, args: readonly string[]): string {
	const result = runSyncCommand('git', args, cwd)
	expect(result.status).toBe(0)
	return result.stdout.trim()
}

function runConcurrentReceipts(
	cwd: string,
	count: number,
	args: readonly string[],
	env?: Readonly<Record<string, string>>,
): Promise<readonly TestSkillRun[]> {
	const mergedEnv = mergeReceiptEnv(env)
	return Promise.all(
		Array.from({ length: count }, () =>
			spawnSkillScript(RECEIPT_SCRIPT, args, { cwd, env: mergedEnv }),
		),
	)
}

function writeExpiredReceipt(repo: string, v1Dir: string, expiredKey: string): void {
	const gitRes = readGitState(repo)
	expect(gitRes.success).toBe(true)
	if (!gitRes.success) return
	const formatKeyOutcome = buildKeyMaterial(
		{
			cacheable: true,
			gate: 'format:check',
			scope: 'whole',
			output: 'unused',
			canonical: ['oxfmt', '--config', '.oxfmtrc.json', '--check', '.'],
			exec: ['oxfmt', '--check', '.'],
			script: 'format:check',
			configs: ['.oxfmtrc.json'],
		},
		repo,
		gitRes.value,
	)
	expect(formatKeyOutcome.success).toBe(true)
	if (!formatKeyOutcome.success) return
	const sampleMaterial = formatKeyOutcome.value
	writeFileSync(
		join(v1Dir, `${expiredKey}.json`),
		JSON.stringify({
			version: 1,
			key: expiredKey,
			gate: 'old',
			scope: 'whole',
			command: ['oxfmt', '--check', '.'],
			script: 'format:check',
			root: repo,
			commit: sampleMaterial.commit,
			dirty: false,
			exit: 0,
			duration: 5,
			recorded: Date.now() - RECEIPT_MAX_AGE_MS - 10_000,
			runtime: sampleMaterial.runtime,
			digests: sampleMaterial.digests,
			counts: sampleMaterial.counts,
		}),
		'utf8',
	)
}

function runSyncCommand(
	command: string,
	args: readonly string[],
	cwd: string,
): { readonly status: number | null; readonly stdout: string; readonly stderr: string } {
	const res = spawnSync(command, args, { cwd, encoding: 'utf8', windowsHide: true })
	return { status: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '' }
}

describe('receipt.ts', () => {
	afterEach(() => {
		for (const scratch of ACTIVE_SCRATCHES.splice(0)) {
			scratch.destroy()
		}
	})

	describe('flag refusals, environment policy, and storage validation', () => {
		it('refuses unknown flags and flag-like values while keeping unparsed arguments untouched', () => {
			expect(runFlagRefusals(RECEIPT_SCRIPT, OPTIONS)).toStrictEqual([])
		})

		it('refuses missing commands, conflicting modes, invalid flags with exit 64', () => {
			const repo = createFixtureRepo()
			expect(runReceipt(repo, ['--no-such-flag']).status).toBe(64)
			expect(runReceipt(repo, []).status).toBe(64)
			expect(runReceipt(repo, ['--']).status).toBe(64)
			expect(runReceipt(repo, ['--explain']).status).toBe(64)
			expect(
				runReceipt(repo, ['--explain', '--status', '--', 'npm', 'run', 'format:check']).status,
			).toBe(64)
			expect(runReceipt(repo, ['--fresh', '--status']).status).toBe(64)
			expect(
				runReceipt(repo, ['--fresh', '--explain', '--', 'npm', 'run', 'format:check']).status,
			).toBe(64)
			expect(runReceipt(repo, ['--status', '--', 'npm', 'run', 'format:check']).status).toBe(64)
			expect(runReceipt(repo, ['--prune', '--out', 'out.json']).status).toBe(64)
		})

		it('refuses invalid ORKESTREL_RECEIPT_CACHE values with exit 64', () => {
			const repo = createFixtureRepo()
			const bad = runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'format:check'], {
				ORKESTREL_RECEIPT_CACHE: 'sometimes',
			})
			expect(bad.status).toBe(64)
			expect(bad.stderr).toMatch(/ORKESTREL_RECEIPT_CACHE/u)
		})

		it('refuses unignored or symlinked storage roots with exit 75 without creating directories', () => {
			const repo = createFixtureRepo()
			const unignoredRoot = join(repo, 'unignored-cache')
			const runUnignored = runReceipt(repo, [
				'--root',
				unignoredRoot,
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(runUnignored.status).toBe(75)
			expect(existsSync(unignoredRoot)).toBe(false)

			const outside = allocateScratch('receipt-outside-')
			const junctionRoot = join(repo, 'tmp', 'junction-cache')
			mkdirSync(join(repo, 'tmp'), { recursive: true })
			symlinkSync(outside.path, junctionRoot, 'junction')
			const runJunction = runReceipt(repo, [
				'--root',
				junctionRoot,
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(runJunction.status).toBe(75)
		})

		it('refuses child paths under junctions and junctioned default storage with exit 75', () => {
			const repo = createFixtureRepo()
			const outside = allocateScratch('receipt-junc-child-')
			const junctionRoot = join(repo, 'tmp', 'junction-cache')
			mkdirSync(join(repo, 'tmp'), { recursive: true })
			symlinkSync(outside.path, junctionRoot, 'junction')
			const childTarget = join(junctionRoot, 'sub')
			const childRun = runReceipt(repo, ['--root', childTarget, '--', 'npm', 'run', 'format:check'])
			expect(childRun.status).toBe(75)
			expect(existsSync(join(outside.path, 'sub'))).toBe(false)

			const outsideRepo = createFixtureRepo()
			const juncToRepo = join(repo, 'tmp', 'junction-to-repo')
			symlinkSync(outsideRepo, juncToRepo, 'junction')
			const unignoredChild = join(juncToRepo, 'unignored-sub')
			const crossRepoRun = runReceipt(repo, [
				'--root',
				unignoredChild,
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(crossRepoRun.status).toBe(75)
			expect(existsSync(join(outsideRepo, 'unignored-sub'))).toBe(false)

			const defaultJuncRepo = createFixtureRepo()
			const outsideDefault = allocateScratch('receipt-junc-default-')
			symlinkSync(outsideDefault.path, join(defaultJuncRepo, 'tmp'), 'junction')
			const defaultRun = runReceipt(defaultJuncRepo, ['--', 'npm', 'run', 'format:check'])
			expect(defaultRun.status).toBe(75)
			expect(existsSync(join(outsideDefault.path, 'receipts'))).toBe(false)
		})

		it('writes relative --out files into the explicit working directory passed to main', async () => {
			const scratch = allocateScratch('receipt-out-cwd-')
			const statusCode = await main(['--status', '--out', 'nested/status.json'], scratch.path)
			expect(statusCode).toBe(0)
			expect(existsSync(join(scratch.path, 'nested', 'status.json'))).toBe(true)
			expect(existsSync(join(WORKSPACE_ROOT, 'nested', 'status.json'))).toBe(false)

			const repo = createFixtureRepo()
			const explainCode = await main(
				['--explain', '--out', 'nested/explain.json', '--', 'npm', 'run', 'format:check'],
				repo,
			)
			expect(explainCode).toBe(0)
			expect(existsSync(join(repo, 'nested', 'explain.json'))).toBe(true)
			expect(existsSync(join(WORKSPACE_ROOT, 'nested', 'explain.json'))).toBe(false)
		})

		it('keeps non-git scratch directories clean during status and prune when missing', () => {
			const plain = allocateScratch('receipt-plain-')
			const statusRun = runReceipt(plain.path, ['--status', '--json'])
			expect(statusRun.status).toBe(0)
			expect(statusRun.json).toMatchObject({ exists: false, count: 0, valid: 0 })
			expect(readdirSync(plain.path)).toEqual([])

			const pruneRun = runReceipt(plain.path, ['--prune', '--json'])
			expect(pruneRun.status).toBe(0)
			expect(pruneRun.json).toMatchObject({ kept: 0, removed: 0 })
			expect(readdirSync(plain.path)).toEqual([])
		})

		it('returns exit 127 when a command executable cannot start', () => {
			const repo = createFixtureRepo()
			const missing = runReceipt(repo, ['--json', '--', 'nonexistent-binary-orkestrel-xyz'])
			expect(missing.status).toBe(127)
			expect(listReceiptEntries(repo)).toEqual([])
		})
	})

	describe('cache hit, miss, fresh, and off lifecycle', () => {
		it('stores a valid receipt on cache miss and reuses it on subsequent hits', () => {
			const repo = createFixtureRepo()
			const first = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])
			expect(first.status).toBe(0)
			const firstReport = expectReportView(first)
			expect(firstReport.outcome).toBe('miss')
			expect(firstReport.reused).toBe(false)
			const key = expectReportStringKey(first)
			expect(readRuns(repo)).toEqual(['oxfmt:--check .'])
			expect(listReceiptEntries(repo)).toEqual([`${key}.json`])

			const storedText = readFileSync(join(repo, 'tmp', 'receipts', 'v1', `${key}.json`), 'utf8')
			expect(storedText.includes('\r\n')).toBe(false)
			const parsedStored = parseJSON(storedText)
			expect(isGateReceipt(parsedStored)).toBe(true)

			const second = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])
			expect(second.status).toBe(0)
			const secondReport = expectReportView(second)
			expect(secondReport.outcome).toBe('hit')
			expect(secondReport.reused).toBe(true)
			expect(secondReport.key).toBe(key)
			expect(readRuns(repo)).toEqual(['oxfmt:--check .'])

			const plainHit = runReceipt(repo, ['--', 'npm', 'run', 'format:check'])
			expect(plainHit.status).toBe(0)
			expect(plainHit.stdout).toMatch(/^receipt: hit /u)
		})

		it('writes JSON and plain reports cleanly when --out targets a file', () => {
			const repo = createFixtureRepo()
			const outJson = join(repo, 'tmp', 'explain.json')
			const res = runReceipt(repo, [
				'--explain',
				'--json',
				'--out',
				outJson,
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(res.status).toBe(0)
			expect(existsSync(outJson)).toBe(true)
			expect(isRecord(parseJSON(readFileSync(outJson, 'utf8')))).toBe(true)
		})

		it('skips reuse cleanly when --fresh or ORKESTREL_RECEIPT_CACHE=fresh or off is active', () => {
			const repo = createFixtureRepo()
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check']).status).toBe(0)

			const freshFlag = runReceipt(repo, ['--fresh', '--json', '--', 'npm', 'run', 'format:check'])
			expect(freshFlag.status).toBe(0)
			expect(expectReportView(freshFlag).outcome).toBe('fresh')
			expect(readRuns(repo)).toHaveLength(2)

			const freshEnv = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'], {
				ORKESTREL_RECEIPT_CACHE: 'fresh',
			})
			expect(freshEnv.status).toBe(0)
			expect(expectReportView(freshEnv).outcome).toBe('fresh')
			expect(readRuns(repo)).toHaveLength(3)

			const coldRepo = createFixtureRepo()
			const offRun = runReceipt(coldRepo, ['--json', '--', 'npm', 'run', 'format:check'], {
				ORKESTREL_RECEIPT_CACHE: 'off',
			})
			expect(offRun.status).toBe(0)
			const offReport = expectReportView(offRun)
			expect(offReport.outcome).toBe('uncacheable')
			expect(offReport.reused).toBe(false)
			expect(existsSync(join(coldRepo, 'tmp', 'receipts'))).toBe(false)
			expect(readRuns(coldRepo)).toHaveLength(1)
		})

		it('propagates failing command exit codes without writing any receipt', () => {
			const repo = createFixtureRepo()
			const failed = runReceipt(repo, ['--json', '--', 'npm', 'run', 'lint:check'], {
				FIXTURE_FAIL_TOOL: 'oxlint',
				FIXTURE_FAIL_EXIT: '3',
			})
			expect(failed.status).toBe(3)
			expect(expectReportView(failed).exit).toBe(3)
			expect(expectSegmentView(expectReportView(failed).segments, 0).stored).toBe(false)
			expect(existsSync(join(repo, 'tmp', 'receipts'))).toBe(false)
		})
	})

	describe('partition scope and output closure isolation', () => {
		it('invalidates only matching scope partitions when docs, src, or skill scripts change', () => {
			const repo = createFixtureRepo()
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check']).status).toBe(0)
			expect(
				runReceipt(repo, [
					'--json',
					'--',
					'tsc',
					'--noEmit',
					'--project',
					'configs/src/tsconfig.app.json',
				]).status,
			).toBe(0)
			expect(
				runReceipt(repo, [
					'--json',
					'--',
					'tsc',
					'--noEmit',
					'--project',
					'configs/agents/tsconfig.skills.json',
				]).status,
			).toBe(0)

			writeFileSync(join(repo, '.orkestrel', 'notes.md'), '# Edited docs\n', 'utf8')
			writeFileSync(join(repo, 'guides', 'intro.md'), '# Edited guide\n', 'utf8')
			writeFileSync(join(repo, 'showcase', 'index.html'), '<html><body>v2</body></html>\n', 'utf8')
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('miss')
			expect(
				expectReportView(
					runReceipt(repo, [
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('hit')
			expect(
				expectReportView(
					runReceipt(repo, [
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/agents/tsconfig.skills.json',
					]),
				).outcome,
			).toBe('hit')

			writeFileSync(join(repo, 'src', 'index.ts'), 'export const value = 2\n', 'utf8')
			expect(
				expectReportView(
					runReceipt(repo, [
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('miss')
			expect(
				expectReportView(
					runReceipt(repo, [
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/agents/tsconfig.skills.json',
					]),
				).outcome,
			).toBe('hit')

			writeFileSync(
				join(repo, '.agents', 'skills', 'demo', 'scripts', 'helper.ts'),
				'export const helper = 2\n',
				'utf8',
			)
			expect(
				expectReportView(
					runReceipt(repo, [
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/agents/tsconfig.skills.json',
					]),
				).outcome,
			).toBe('miss')
		})

		it('includes untracked unignored workspace files in tree digests', () => {
			const repo = createFixtureRepo()
			const before = expectReportStringKey(
				runReceipt(repo, [
					'--explain',
					'--json',
					'--',
					'tsc',
					'--noEmit',
					'-p',
					'configs/src/tsconfig.app.json',
				]),
			)
			writeFileSync(join(repo, 'src', 'extra.ts'), 'export const extra = true\n', 'utf8')
			const after = expectReportStringKey(
				runReceipt(repo, [
					'--explain',
					'--json',
					'--',
					'tsc',
					'--noEmit',
					'-p',
					'configs/src/tsconfig.app.json',
				]),
			)
			expect(after).not.toBe(before)
		})

		it('tracks dist directory state in vitest output closure without affecting unused gates', () => {
			const repo = createFixtureRepo()
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check']).status).toBe(0)
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'test']).status).toBe(0)

			const explainAbsent = runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'test'])
			const absentOutputDigest = expectSegmentView(expectReportView(explainAbsent).segments, 0)
				.digests?.output

			mkdirSync(join(repo, 'dist'), { recursive: true })
			writeFileSync(join(repo, 'dist', 'bundle.js'), 'console.log(1)\n', 'utf8')
			const explainPresent = runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'test'])
			const presentOutputDigest = expectSegmentView(expectReportView(explainPresent).segments, 0)
				.digests?.output
			expect(presentOutputDigest).not.toBe(absentOutputDigest)

			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'test'])).outcome,
			).toBe('miss')
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('hit')

			writeFileSync(join(repo, 'dist', 'bundle.js'), 'console.log(2)\n', 'utf8')
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'test'])).outcome,
			).toBe('miss')
		})
	})

	describe('dependency lockfile, tarball pins, and workspace package closures', () => {
		it('invalidates cached hits when node_modules/.package-lock.json changes even with unchanged manifests', () => {
			const repo = createFixtureRepo()
			const explainBefore = runReceipt(repo, [
				'--explain',
				'--json',
				'--',
				'npm',
				'run',
				'format:check',
			])
			const depsBefore = expectSegmentView(expectReportView(explainBefore).segments, 0).digests
				?.dependencies
			const first = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])
			expect(expectReportView(first).outcome).toBe('miss')
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('hit')

			const lockPath = join(repo, 'node_modules', '.package-lock.json')
			const mutated = readFileSync(lockPath, 'utf8').replace(
				'"version": "1.0.0"',
				'"version": "1.0.1"',
			)
			writeFileSync(lockPath, mutated, 'utf8')

			const explainAfter = runReceipt(repo, [
				'--explain',
				'--json',
				'--',
				'npm',
				'run',
				'format:check',
			])
			const depsAfter = expectSegmentView(expectReportView(explainAfter).segments, 0).digests
				?.dependencies
			expect(depsAfter).not.toBe(depsBefore)
			expect(expectReportView(explainAfter).key).not.toBe(expectReportView(first).key)

			const replay = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])
			expect(expectReportView(replay).outcome).toBe('miss')
			expect(readRuns(repo)).toHaveLength(2)
		})

		it('fails closed when node_modules/.package-lock.json is absent or contains link or file entries', () => {
			const missingRepo = createFixtureRepo()
			const missingLock = join(missingRepo, 'node_modules', '.package-lock.json')
			writeFileSync(missingLock, '{}\n', 'utf8')
			expect(
				expectReportView(
					runReceipt(missingRepo, ['--explain', '--json', '--', 'npm', 'run', 'format:check']),
				).outcome,
			).toBe('uncacheable')

			const linkRepo = createFixtureRepo()
			const linkJson = parseJSON(
				readFileSync(join(linkRepo, 'node_modules', '.package-lock.json'), 'utf8'),
			)
			expect(isRecord(linkJson)).toBe(true)
			writeFileSync(
				join(linkRepo, 'node_modules', '.package-lock.json'),
				JSON.stringify({
					name: 'fixture-app',
					lockfileVersion: 3,
					packages: { '': { version: '1.0.0' }, 'node_modules/local-pkg': { link: true } },
				}),
				'utf8',
			)
			const linkExplain = runReceipt(linkRepo, [
				'--explain',
				'--json',
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(expectReportView(linkExplain).outcome).toBe('uncacheable')
			expect(String(expectSegmentView(expectReportView(linkExplain).segments, 0).reason)).toMatch(
				/linked dependency/u,
			)

			const fileRepo = createFixtureRepo()
			writeFileSync(
				join(fileRepo, 'node_modules', '.package-lock.json'),
				JSON.stringify({
					name: 'fixture-app',
					lockfileVersion: 3,
					packages: {
						'': { version: '1.0.0' },
						'node_modules/local-pkg': { resolved: 'file:../local' },
					},
				}),
				'utf8',
			)
			const fileExplain = runReceipt(fileRepo, [
				'--explain',
				'--json',
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(expectReportView(fileExplain).outcome).toBe('uncacheable')
			expect(String(expectSegmentView(expectReportView(fileExplain).segments, 0).reason)).toMatch(
				/file: dependency/u,
			)
		})

		it('invalidates cached hits when tmp/tarballs/pins.json or installed @orkestrel packages change', () => {
			const repo = createFixtureRepo()
			const orkPkg = join(repo, 'node_modules', '@orkestrel', 'core')
			mkdirSync(orkPkg, { recursive: true })
			writeFileSync(join(orkPkg, 'index.js'), 'export const core = 1\n', 'utf8')
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('miss')

			mkdirSync(join(repo, 'tmp', 'tarballs'), { recursive: true })
			writeFileSync(join(repo, 'tmp', 'tarballs', 'pins.json'), '{"core":"1.0.0"}\n', 'utf8')
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('miss')

			writeFileSync(join(orkPkg, 'index.js'), 'export const core = 2\n', 'utf8')
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('miss')

			const outside = allocateScratch('orkestrel-linked-')
			const juncRepo = createFixtureRepo()
			mkdirSync(join(juncRepo, 'node_modules', '@orkestrel'), { recursive: true })
			symlinkSync(outside.path, join(juncRepo, 'node_modules', '@orkestrel', 'linked'), 'junction')
			const juncExplain = runReceipt(juncRepo, [
				'--explain',
				'--json',
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(expectReportView(juncExplain).outcome).toBe('uncacheable')
		})
	})

	describe('symlinks, gitlinks, nested cwd, tsconfig containment, exclusions, and composites', () => {
		it('fails closed on workspace junctions, git 120000 symlinks, and git 160000 submodules', () => {
			const juncRepo = createFixtureRepo()
			const outside = allocateScratch('junc-outside-')
			symlinkSync(outside.path, join(juncRepo, 'src', 'junc'), 'junction')
			expect(
				expectReportView(
					runReceipt(juncRepo, ['--explain', '--json', '--', 'npm', 'run', 'format:check']),
				).outcome,
			).toBe('uncacheable')

			const gitSymRepo = createFixtureRepo()
			const blobHash = runGitCommand(gitSymRepo, ['hash-object', '-w', '--stdin'])
			runGitCommand(gitSymRepo, [
				'update-index',
				'--add',
				'--cacheinfo',
				`120000,${blobHash},link.txt`,
			])
			expect(
				expectReportView(
					runReceipt(gitSymRepo, ['--explain', '--json', '--', 'npm', 'run', 'format:check']),
				).outcome,
			).toBe('uncacheable')

			const subRepo = createFixtureRepo()
			const head = runGitCommand(subRepo, ['rev-parse', 'HEAD'])
			runGitCommand(subRepo, ['update-index', '--add', '--cacheinfo', `160000,${head},vendor/sub`])
			expect(
				expectReportView(
					runReceipt(subRepo, ['--explain', '--json', '--', 'npm', 'run', 'format:check']),
				).outcome,
			).toBe('uncacheable')
		})

		it('fails closed when invoked from a nested directory or when tsconfig extends outside checkout', () => {
			const repo = createFixtureRepo()
			const nestedExplain = runReceipt(join(repo, 'src'), [
				'--explain',
				'--json',
				'--',
				'npm',
				'run',
				'format:check',
			])
			expect(expectReportView(nestedExplain).outcome).toBe('uncacheable')
			expect(String(expectReportView(nestedExplain).reason)).toMatch(/checkout root/u)

			const extRepo = createFixtureRepo({
				extraFiles: {
					'configs/src/tsconfig.app.json': JSON.stringify({
						extends: '@tsconfig/node24/tsconfig.json',
					}),
				},
			})
			const extExplain = runReceipt(extRepo, [
				'--explain',
				'--json',
				'--',
				'tsc',
				'--noEmit',
				'--project',
				'configs/src/tsconfig.app.json',
			])
			expect(expectReportView(extExplain).outcome).toBe('uncacheable')
		})

		it('fails closed on excluded scripts, partial vitest flags, browser projects, and script cycles', () => {
			const repo = createFixtureRepo({
				extraScripts: {
					'cycle:a': 'npm run cycle:b',
					'cycle:b': 'npm run cycle:a',
				},
			})
			expect(
				expectReportView(runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'format']))
					.outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'lint']))
					.outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(
					runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'test:browser']),
				).outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'build']))
					.outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(
					runReceipt(repo, [
						'--explain',
						'--json',
						'--',
						'vitest',
						'run',
						'--config',
						'vite.config.ts',
						'--project',
						'code',
						'--testNamePattern',
						'smoke',
					]),
				).outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(
					runReceipt(repo, ['--explain', '--json', '--', 'node', 'scripts/custom.mjs']),
				).outcome,
			).toBe('uncacheable')

			const cycleExplain = runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'cycle:a'])
			expect(expectReportView(cycleExplain).outcome).toBe('uncacheable')
			expect(String(expectReportView(cycleExplain).reason)).toMatch(/cycle/u)
		})

		it('fails closed on git-ignored config files and git-ignored extends or plugin targets', () => {
			const repo = createFixtureRepo()
			mkdirSync(join(repo, 'tmp'), { recursive: true })
			writeFileSync(
				join(repo, 'tmp', 'tsconfig.custom.json'),
				JSON.stringify({ compilerOptions: { strict: true } }),
				'utf8',
			)
			writeFileSync(join(repo, 'tmp', 'custom.oxlintrc.json'), '{}\n', 'utf8')
			writeFileSync(join(repo, 'tmp', 'custom.oxfmtrc.json'), '{}\n', 'utf8')
			writeFileSync(join(repo, 'tmp', 'ignored-plugin.ts'), 'export default {}\n', 'utf8')

			expect(
				expectReportView(
					runReceipt(repo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'tmp/tsconfig.custom.json',
					]),
				).outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(
					runReceipt(repo, [
						'--explain',
						'--json',
						'--',
						'oxlint',
						'--config',
						'tmp/custom.oxlintrc.json',
						'--deny-warnings',
						'.',
					]),
				).outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(
					runReceipt(repo, [
						'--explain',
						'--json',
						'--',
						'oxfmt',
						'--config',
						'tmp/custom.oxfmtrc.json',
						'--check',
						'.',
					]),
				).outcome,
			).toBe('uncacheable')

			writeFileSync(
				join(repo, '.oxlintrc.json'),
				JSON.stringify({ extends: ['./tmp/custom.oxlintrc.json'] }),
				'utf8',
			)
			expect(
				expectReportView(
					runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'lint:check']),
				).outcome,
			).toBe('uncacheable')

			writeFileSync(
				join(repo, '.oxlintrc.json'),
				JSON.stringify({
					jsPlugins: [{ name: 'local', specifier: './tmp/ignored-plugin.ts' }],
				}),
				'utf8',
			)
			expect(
				expectReportView(
					runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'lint:check']),
				).outcome,
			).toBe('uncacheable')
		})

		it('fails closed on JSONC configs and outside oxlint extends or tsconfig references, include, files, and paths', () => {
			const jsoncRepo = createFixtureRepo({
				extraFiles: {
					'configs/src/tsconfig.app.json': '// comment\n{"compilerOptions":{"strict":true}}\n',
					'.oxlintrc.json': '{"rules":{},}\n',
					'.oxfmtrc.json': '/* comment */ {}\n',
				},
			})
			expect(
				expectReportView(
					runReceipt(jsoncRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(
					runReceipt(jsoncRepo, ['--explain', '--json', '--', 'npm', 'run', 'lint:check']),
				).outcome,
			).toBe('uncacheable')
			expect(
				expectReportView(
					runReceipt(jsoncRepo, ['--explain', '--json', '--', 'npm', 'run', 'format:check']),
				).outcome,
			).toBe('uncacheable')

			const lintOutsideRepo = createFixtureRepo({
				extraFiles: {
					'.oxlintrc.json': JSON.stringify({ extends: ['../outside.oxlintrc.json'] }),
				},
			})
			expect(
				expectReportView(
					runReceipt(lintOutsideRepo, ['--explain', '--json', '--', 'npm', 'run', 'lint:check']),
				).outcome,
			).toBe('uncacheable')

			const lintCycleRepo = createFixtureRepo({
				extraFiles: {
					'.oxlintrc.json': JSON.stringify({ extends: ['./a.oxlintrc.json'] }),
					'a.oxlintrc.json': JSON.stringify({ extends: ['./b.oxlintrc.json'] }),
					'b.oxlintrc.json': JSON.stringify({ extends: ['./a.oxlintrc.json'] }),
				},
			})
			expect(
				expectReportView(
					runReceipt(lintCycleRepo, ['--explain', '--json', '--', 'npm', 'run', 'lint:check']),
				).outcome,
			).toBe('uncacheable')

			const refEscapeRepo = createFixtureRepo({
				extraFiles: {
					'configs/src/tsconfig.app.json': JSON.stringify({
						references: [{ path: '../../outside' }],
					}),
				},
			})
			expect(
				expectReportView(
					runReceipt(refEscapeRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('uncacheable')

			const includeEscapeRepo = createFixtureRepo({
				extraFiles: {
					'configs/src/tsconfig.app.json': JSON.stringify({
						include: ['../../../outside/**/*.ts'],
					}),
				},
			})
			expect(
				expectReportView(
					runReceipt(includeEscapeRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('uncacheable')

			const filesEscapeRepo = createFixtureRepo({
				extraFiles: {
					'configs/src/tsconfig.app.json': JSON.stringify({
						files: ['../../../outside/secret.ts'],
					}),
				},
			})
			expect(
				expectReportView(
					runReceipt(filesEscapeRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('uncacheable')

			const pathsEscapeRepo = createFixtureRepo({
				extraFiles: {
					'configs/src/tsconfig.app.json': JSON.stringify({
						compilerOptions: {
							baseUrl: '../..',
							paths: { '@outside/*': ['../outside/*'] },
						},
					}),
				},
			})
			expect(
				expectReportView(
					runReceipt(pathsEscapeRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('uncacheable')
		})

		it('fails closed on repo-wide junctions, symlinks, and gitlinks outside skills or code scope', () => {
			const juncRepo = createFixtureRepo()
			const outside = allocateScratch('junc-outside-scope-')
			symlinkSync(outside.path, join(juncRepo, 'src', 'junc'), 'junction')
			expect(
				expectReportView(
					runReceipt(juncRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/agents/tsconfig.skills.json',
					]),
				).outcome,
			).toBe('uncacheable')

			const gitSymRepo = createFixtureRepo()
			const blobHash = runGitCommand(gitSymRepo, ['hash-object', '-w', '--stdin'])
			runGitCommand(gitSymRepo, [
				'update-index',
				'--add',
				'--cacheinfo',
				`120000,${blobHash},guides/link.md`,
			])
			expect(
				expectReportView(
					runReceipt(gitSymRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/src/tsconfig.app.json',
					]),
				).outcome,
			).toBe('uncacheable')

			const subRepo = createFixtureRepo()
			const head = runGitCommand(subRepo, ['rev-parse', 'HEAD'])
			runGitCommand(subRepo, ['update-index', '--add', '--cacheinfo', `160000,${head},vendor/sub`])
			expect(
				expectReportView(
					runReceipt(subRepo, [
						'--explain',
						'--json',
						'--',
						'tsc',
						'--noEmit',
						'--project',
						'configs/agents/tsconfig.skills.json',
					]),
				).outcome,
			).toBe('uncacheable')
		})

		it('excludes wildcard projects, browser instance labels, bench labels, and colon-delimited special scripts', () => {
			const repo = createFixtureRepo({
				extraScripts: {
					'test:app:journey': 'vitest run --config vite.config.ts --project code',
					'test:app:capture': 'vitest run --config vite.config.ts --project code',
					'test:templates': 'vitest run --config vite.config.ts --project code',
					'test:integration': 'vitest run --config vite.config.ts --project code',
					'test:sheet': 'vitest run --config vite.config.ts --project code',
				},
			})
			for (const project of [
				'*',
				'src:*',
				'src:browser (chromium)',
				'probe (bench)',
				'app:journey',
				'app:capture',
				'src:styles',
				'service:local',
			]) {
				expect(
					expectReportView(
						runReceipt(repo, [
							'--explain',
							'--json',
							'--',
							'vitest',
							'run',
							'--config',
							'vite.config.ts',
							'--project',
							project,
						]),
					).outcome,
				).toBe('uncacheable')
			}
			for (const scriptName of [
				'test:app:journey',
				'test:app:capture',
				'test:templates',
				'test:integration',
				'test:sheet',
			]) {
				expect(
					expectReportView(
						runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', scriptName]),
					).outcome,
				).toBe('uncacheable')
			}
		})

		it('executes composite scripts containing inline non-allowlisted tools via fallbackExec without ENOENT', () => {
			const repo = createFixtureRepo({
				extraScripts: {
					'inline-mixed': 'oxfmt --check . && customtool --flag',
				},
			})
			writeToolShim(repo, 'customtool', 'customtool')
			const run = runReceipt(repo, ['--json', '--', 'npm', 'run', 'inline-mixed'])
			expect(run.status).toBe(0)
			const report = expectReportView(run)
			expect(report.outcome).toBe('uncacheable')
			expect(report.segments).toHaveLength(1)
			expect(expectSegmentView(report.segments, 0).gate).toBe('inline-mixed')
			expect(readRuns(repo)).toEqual(['oxfmt:--check .', 'customtool:--flag'])
		})

		it('preserves clean composite provenance across doc commits and clears commit on mixed-commit full hits', () => {
			const repo = createFixtureRepo({
				extraScripts: {
					'check:code':
						'tsc --noEmit --project configs/src/tsconfig.app.json && tsc --noEmit --project configs/agents/tsconfig.skills.json',
				},
			})
			const commitA = runGitCommand(repo, ['rev-parse', 'HEAD'])
			const warm = runReceipt(repo, ['--json', '--', 'npm', 'run', 'check:code'])
			expect(warm.status).toBe(0)
			expect(expectReportView(warm).outcome).toBe('miss')

			writeFileSync(join(repo, 'guides', 'intro.md'), '# Commit B doc edit\n', 'utf8')
			trackFiles(repo)
			commitFiles(repo)
			writeFileSync(join(repo, 'guides', 'intro.md'), '# Dirty doc edit\n', 'utf8')

			const hitAcrossDoc = runReceipt(repo, ['--json', '--', 'npm', 'run', 'check:code'])
			expect(hitAcrossDoc.status).toBe(0)
			const docReport = expectReportView(hitAcrossDoc)
			expect(docReport.outcome).toBe('hit')
			expect(docReport.reused).toBe(true)
			expect(docReport.commit).toBe(commitA)
			expect(docReport.dirty).toBe(false)
			expect(typeof docReport.recorded).toBe('number')

			const mixedRepo = createFixtureRepo({
				extraScripts: {
					'check:code':
						'tsc --noEmit --project configs/src/tsconfig.app.json && tsc --noEmit --project configs/agents/tsconfig.skills.json',
				},
			})
			const initialWarm = runReceipt(mixedRepo, ['--json', '--', 'npm', 'run', 'check:code'])
			expect(initialWarm.status).toBe(0)
			const initialSeg1 = expectReportView(initialWarm).segments[1]
			const initialSeg1Receipt =
				isRecord(initialSeg1) && isRecord(initialSeg1.receipt) ? initialSeg1.receipt : {}

			writeFileSync(join(mixedRepo, 'src', 'index.ts'), 'export const value = 42\n', 'utf8')
			trackFiles(mixedRepo)
			commitFiles(mixedRepo)
			writeFileSync(join(mixedRepo, 'guides', 'intro.md'), '# Dirty doc makes code dirty\n', 'utf8')

			const partialRun = runReceipt(mixedRepo, ['--json', '--', 'npm', 'run', 'check:code'])
			expect(partialRun.status).toBe(0)
			expect(expectSegmentView(expectReportView(partialRun).segments, 0).outcome).toBe('miss')
			expect(expectSegmentView(expectReportView(partialRun).segments, 1).outcome).toBe('hit')
			const seg0Hit = expectReportView(partialRun).segments[0]
			const seg0Receipt = isRecord(seg0Hit) && isRecord(seg0Hit.receipt) ? seg0Hit.receipt : {}

			const mixedHit = runReceipt(mixedRepo, ['--json', '--', 'npm', 'run', 'check:code'])
			expect(mixedHit.status).toBe(0)
			const mixedReport = expectReportView(mixedHit)
			expect(mixedReport.outcome).toBe('hit')
			expect(mixedReport.reused).toBe(true)
			expect(mixedReport.commit).toBeUndefined()
			expect(mixedReport.dirty).toBe(true)
			expect(mixedReport.recorded).toBe(initialSeg1Receipt.recorded)
			expect(mixedReport.recorded).toBeLessThanOrEqual(Number(seg0Receipt.recorded))
		})

		it('expands composite && scripts across shared leaf receipts and caches mixed scripts per leaf', () => {
			const repo = createFixtureRepo()
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check']).status).toBe(0)
			expect(readRuns(repo)).toHaveLength(1)

			const checkRun = runReceipt(repo, ['--json', '--', 'npm', 'run', 'check'])
			expect(checkRun.status).toBe(0)
			const checkReport = expectReportView(checkRun)
			expect(checkReport.outcome).toBe('miss')
			expect(checkReport.segments).toHaveLength(5)
			expect(expectSegmentView(checkReport.segments, 0).outcome).toBe('hit')
			expect(expectSegmentView(checkReport.segments, 1).outcome).toBe('miss')
			expect(readRuns(repo)).toHaveLength(5)

			const checkHit = runReceipt(repo, ['--json', '--', 'npm', 'run', 'check'])
			expect(checkHit.status).toBe(0)
			expect(expectReportView(checkHit).outcome).toBe('hit')
			expect(expectReportView(checkHit).reused).toBe(true)
			expect(readRuns(repo)).toHaveLength(5)

			const mixedFirst = runReceipt(repo, ['--json', '--', 'npm', 'run', 'mixed'])
			expect(mixedFirst.status).toBe(0)
			const mixedFirstView = expectReportView(mixedFirst)
			expect(mixedFirstView.outcome).toBe('uncacheable')
			expect(expectSegmentView(mixedFirstView.segments, 0).outcome).toBe('hit')
			expect(expectSegmentView(mixedFirstView.segments, 1).outcome).toBe('uncacheable')
			expect(readRuns(repo)).toHaveLength(6)
		})

		it('includes behavior env vars in environment digest while ignoring unrelated variables', () => {
			const repo = createFixtureRepo()
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check']).status).toBe(0)

			const unrelatedHit = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'], {
				UNRELATED_VAR: 'value-1',
			})
			expect(expectReportView(unrelatedHit).outcome).toBe('hit')

			const vitestMiss = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'], {
				VITEST_CUSTOM_ENV: 'changed',
			})
			expect(expectReportView(vitestMiss).outcome).toBe('miss')
		})
	})

	describe('mid-run mutation guard, corrupt receipt self-healing, status, prune, and concurrency', () => {
		it('refuses to store a receipt when a tracked file changes mid-run', () => {
			const repo = createFixtureRepo()
			const toctou = runReceipt(repo, ['--json', '--', 'npm', 'run', 'test'], {
				FIXTURE_TOCTOU_TOOL: 'vitest',
				FIXTURE_TOCTOU_FILE: 'src/index.ts',
				FIXTURE_TOCTOU_TEXT: 'export const mutated = 999\n',
			})
			expect(toctou.status).toBe(0)
			expect(toctou.stderr).toMatch(/TOCTOU guard/u)
			const report = expectReportView(toctou)
			const seg = expectSegmentView(report.segments, 0)
			expect(seg.stored).toBe(false)
			expect(String(seg.reason)).toMatch(/TOCTOU guard/u)
			expect(String(seg.reason)).toMatch(/tree/u)
			expect(listReceiptEntries(repo)).toEqual([])
			expect(existsSync(join(repo, 'tmp', 'receipts'))).toBe(false)

			const retry = runReceipt(repo, ['--json', '--', 'npm', 'run', 'test'])
			expect(retry.status).toBe(0)
			expect(expectReportView(retry).outcome).toBe('miss')
			expect(readRuns(repo)).toHaveLength(2)
		})

		it('warns on corrupt receipts, removes them, and stores a healed replacement', () => {
			const repo = createFixtureRepo()
			const explain = runReceipt(repo, ['--explain', '--json', '--', 'npm', 'run', 'format:check'])
			const key = expectSegmentStringKey(expectReportView(explain).segments, 0)
			const v1Dir = join(repo, 'tmp', 'receipts', 'v1')
			mkdirSync(v1Dir, { recursive: true })
			writeFileSync(join(v1Dir, `${key}.json`), '{not valid json', 'utf8')

			const healed = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])
			expect(healed.status).toBe(0)
			expect(healed.stderr).toMatch(/warning: corrupt receipt/u)
			expect(expectReportView(healed).outcome).toBe('miss')
			expect(expectSegmentView(expectReportView(healed).segments, 0).stored).toBe(true)

			const validRaw = parseJSON(readFileSync(join(v1Dir, `${key}.json`), 'utf8'))
			expect(isGateReceipt(validRaw)).toBe(true)
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('hit')
		})

		it('reports status counts and prunes corrupt, staged, expired, and overflow receipts', async () => {
			const repo = createFixtureRepo()
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check']).status).toBe(0)
			expect(runReceipt(repo, ['--json', '--', 'npm', 'run', 'lint:check']).status).toBe(0)

			const v1Dir = join(repo, 'tmp', 'receipts', 'v1')
			const stalePart = `.${'a'.repeat(64)}.999999-0000-0000-0000-000000000000.part`
			writeFileSync(join(v1Dir, stalePart), '{', 'utf8')
			writeFileSync(join(v1Dir, `${'b'.repeat(64)}.json`), '{}', 'utf8')

			const statusRes = runReceipt(repo, ['--status', '--json'])
			expect(statusRes.status).toBe(0)
			expect(statusRes.json).toMatchObject({ exists: true, valid: 2, corrupt: 1, staged: 1 })

			const storage = join(repo, 'tmp', 'receipts')
			writeExpiredReceipt(repo, v1Dir, 'c'.repeat(64))

			const pruned = await pruneReceipts(storage, repo, { maxCount: 1, now: Date.now() + 120_000 })
			expect(pruned).toMatchObject({
				success: true,
				value: {
					kept: 1,
					expired: 1,
					overflow: 1,
					corrupt: 1,
					staged: 1,
				},
			})
			expect(readdirSync(v1Dir)).toHaveLength(1)
		})

		it('completes concurrent same-key misses without leaving .part files behind', async () => {
			const repo = createFixtureRepo()
			const runs = await runConcurrentReceipts(
				repo,
				4,
				['--json', '--', 'npm', 'run', 'format:check'],
				{
					FIXTURE_DELAY_MS: '150',
				},
			)
			expect(runs.map((run) => run.status)).toEqual([0, 0, 0, 0])
			const entries = listReceiptEntries(repo)
			expect(entries).toHaveLength(1)
			expect(entries.some((name) => name.endsWith('.part'))).toBe(false)
			expect(
				expectReportView(runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'])).outcome,
			).toBe('hit')
		}, 20_000)

		it('returns failure outcomes cleanly when prune, dependency, directory tree, or untracked directory scans fail', async () => {
			const repo = createFixtureRepo()
			const missingTree = hashDirectoryTree(
				join(repo, 'missing-dir'),
				'missing-dir',
				createHash('sha256'),
				false,
			)
			expect(missingTree.success).toBe(false)

			const missingDeps = computeDependencyDigest(join(repo, 'missing-root'))
			expect(missingDeps.success).toBe(false)

			const fileStoragePrune = await pruneReceipts(join(repo, 'package.json'), repo)
			expect(fileStoragePrune.success).toBe(false)

			const outside = allocateScratch('untracked-junc-')
			symlinkSync(outside.path, join(repo, 'src', 'junc'), 'junction')
			const untrackedScan = scanUntrackedDirectorySymlinks(repo, 'src/junc', new Set())
			expect(untrackedScan.success).toBe(false)
		})

		it('prints active critical board alerts to stderr and blocks cached green hits during an active stop directive', () => {
			const repo = createFixtureRepo()
			const boardScratch = allocateScratch('receipt-board-')
			const boardRoot = join(boardScratch.path, 'board')
			const messagesDir = join(boardRoot, 'messages')
			mkdirSync(messagesDir, { recursive: true })

			const seed = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'], {
				ORKESTREL_BOARD_ROOT: boardRoot,
			})
			expect(seed.status).toBe(0)
			expect(expectReportView(seed).outcome).toBe('miss')
			expect(readRuns(repo)).toHaveLength(1)

			const now = Date.now()
			writeFileSync(
				join(messagesDir, '000000000001.json'),
				JSON.stringify({
					protocol: BOARD_PROTOCOL,
					sender: 'coord',
					host: hostname(),
					platform: process.platform,
					cwd: repo,
					posted: now - 1000,
					expiry: now + 60_000,
					priority: 'critical',
					category: 'directive',
					text: 'inspect board before release',
					targets: [{ checkout: repo }],
				}),
				'utf8',
			)
			const hitWithCritical = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'], {
				ORKESTREL_BOARD_ROOT: boardRoot,
			})
			expect(hitWithCritical.status).toBe(0)
			expect(hitWithCritical.stderr).toContain('receipt: alert sequence=1 priority=critical')
			expect(expectReportView(hitWithCritical).outcome).toBe('hit')
			expect(expectReportView(hitWithCritical).reused).toBe(true)
			expect(readRuns(repo)).toHaveLength(1)

			writeFileSync(
				join(messagesDir, '000000000002.json'),
				JSON.stringify({
					protocol: BOARD_PROTOCOL,
					sender: 'coord',
					host: hostname(),
					platform: process.platform,
					cwd: repo,
					posted: now - 500,
					expiry: now + 60_000,
					priority: 'critical',
					category: 'stop',
					text: 'hold all cached green hits',
					targets: [{ session: 'receipt-sess' }],
				}),
				'utf8',
			)
			expect(
				readBoardAlerts(boardRoot, { session: 'receipt-sess', cwd: repo }, now).stop?.sequence,
			).toBe(2)

			const explainStopped = runReceipt(
				repo,
				['--explain', '--json', '--', 'npm', 'run', 'format:check'],
				{ ORKESTREL_BOARD_ROOT: boardRoot, ORKESTREL_SESSION: 'receipt-sess' },
			)
			expect(explainStopped.status).toBe(0)
			expect(explainStopped.stderr).toContain('receipt: alert sequence=2 priority=critical')
			expect(expectReportView(explainStopped).outcome).toBe('uncacheable')
			expect(expectReportView(explainStopped).reused).toBe(false)

			const execStopped = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'], {
				ORKESTREL_BOARD_ROOT: boardRoot,
				ORKESTREL_SESSION: 'receipt-sess',
			})
			expect(execStopped.status).toBe(0)
			expect(execStopped.stderr).toContain('receipt: alert sequence=2 priority=critical')
			expect(expectReportView(execStopped).outcome).toBe('uncacheable')
			expect(expectReportView(execStopped).reused).toBe(false)
			expect(readRuns(repo)).toHaveLength(2)

			const otherSession = runReceipt(repo, ['--json', '--', 'npm', 'run', 'format:check'], {
				ORKESTREL_BOARD_ROOT: boardRoot,
				ORKESTREL_SESSION: 'other-sess',
			})
			expect(otherSession.status).toBe(0)
			expect(expectReportView(otherSession).outcome).toBe('hit')
			expect(expectReportView(otherSession).reused).toBe(true)
			expect(readRuns(repo)).toHaveLength(2)
		})
	})
})
