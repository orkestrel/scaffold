import { spawn, spawnSync } from 'node:child_process'
import {
	copyFileSync,
	existsSync,
	globSync,
	lstatSync,
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	symlinkSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isArray, isRecord, isString } from '@orkestrel/contract'
import { requireValue, waitForEvent } from '@orkestrel/test'
import { createScratch, readInventory, supportsDirectoryLinks } from '@orkestrel/test/server'
import { CLI } from '../../../../../src/bin/CLI.js'
import {
	OPTIONS,
	parseArguments,
	collectPriorRanges,
	collectPeerLookups,
	collectSpecs,
	compareRanges,
	computeRanges,
	computeSatisfaction,
	moveRange,
	describeFailure,
	describeChange,
	extractConflict,
	failed,
	isRecord as isScriptRecord,
	judgeCleanup,
	judgeLookup,
	judgeOverwrite,
	judgePin,
	judgeVerify,
	matchesLocalSpec,
	normalizeSlashes,
	parseJSONRecord,
	parseJSONRecords,
	parseRange,
	parseVersion,
	raisePeer,
	readDirtyPaths,
	readGateReport,
	readGateVerdict,
	parseJSONLine,
	readLayers,
	readManifest,
	readRanges,
	readReceipt,
	readReleasedRanges,
	readRegenerationRefusal,
	readReleases,
	readServedVersion,
	readString,
	readVerdict,
	RECEIPT,
	removeTree,
	renderCommand,
	renderVisit,
	resolveNpm,
	resolveScaffold,
	runGate,
	runNpm,
	scanLocalSpecs,
	validateWavePath,
	writeRanges,
	RANGE_FIELDS,
} from '../../../../../.agents/skills/orkestrel-publish/scripts/wave.ts'
import type {
	Release,
	Runner,
	StepResult,
	Visit,
} from '../../../../../.agents/skills/orkestrel-publish/scripts/wave.ts'
import type {
	TestWaveFixture,
	TestWaveOverwrite,
	TestWaveSession,
} from '../../../../setupServer.js'
import { TestHolder } from '../../../../setup.js'
import {
	buildDirtyStatus,
	buildSpawnResult,
	commitFiles,
	copyWaveSession,
	copyWaveWorkspace,
	buildCLIOptions,
	buildPackument,
	createFleet,
	createSink,
	createRepository,
	createStagedHost,
	createUpstreamServer,
	createWaveRecorder,
	createWaveWorkspace,
	createWaveSession,
	readInstalledRecord,
	renderPackageManifest,
	runSkillScript,
	spawnNpm,
	spawnSkillScript,
	trackFiles,
	WAVE_FAILURE_ROWS,
	WAVE_REFUSALS,
	WAVE_SATISFACTION_CASES,
	WAVE_JOURNAL_FAILURES,
	WAVE_SCRIPT,
	WAVE_STEPS,
	WAVE_IDENTITY,
	WORKSPACE_ROOT,
	FLEET_RELEASE_REPLIES,
	runFlagRefusals,
} from '../../../../setupServer.js'

const WAVE_TEMPLATE = new TestHolder<TestWaveSession>()
const RECORDER_TEMPLATE = new TestHolder<TestWaveOverwrite>()
const WORKSPACE_TEMPLATE = new TestHolder<TestWaveFixture>()

describe('wave.ts', () => {
	beforeAll(async () => {
		mkdirSync(join(WORKSPACE_ROOT, 'tmp', 'units'), { recursive: true })
		WAVE_TEMPLATE.hold(await createWaveSession('orkestrel-wave-template-'))
		RECORDER_TEMPLATE.hold(await createWaveRecorder('orkestrel-wave-recorder-template-'))
		WORKSPACE_TEMPLATE.hold(createWaveWorkspace('orkestrel-wave-workspace-template-'))
	}, 120_000)
	afterAll(async () => {
		await WAVE_TEMPLATE.clear()?.destroy()
		await RECORDER_TEMPLATE.clear()?.destroy()
		WORKSPACE_TEMPLATE.clear()?.scratch.destroy()
	}, 60_000)
	// Each row states the working-tree state it leaves after the record, the formatter's trailing
	// statement, and what the visit returns; `{version}` stands for the installed formatter's version.
	it.for([
		{
			condition: 'same run',
			writes: [['overwritten.txt', 'after\n']],
			removes: [],
			trailer: [],
			status: 0,
			commits: [
				'Overwrite with scaffold 1.2.3',
				'overwritten.txt',
				'Format with oxfmt {version}',
				'owned.ts',
			],
			clean: true,
			named: 'Format with oxfmt {version}',
		},
		{
			condition: 'unrelated',
			writes: [
				['overwritten.txt', 'after\n'],
				['stray.txt', 'unrelated\n'],
			],
			removes: [],
			trailer: [],
			status: 1,
			commits: [],
			clean: false,
			named: 'stray.txt',
		},
		{
			condition: 'missing version',
			writes: [['overwritten.txt', 'after\n']],
			removes: ['node_modules/oxfmt/package.json'],
			trailer: [],
			status: 1,
			commits: [],
			clean: false,
			named: 'oxfmt/package.json',
		},
		{
			condition: 'format failure',
			writes: [['overwritten.txt', 'after\n']],
			removes: [],
			trailer: ['process.exitCode = 1'],
			status: 1,
			commits: [],
			clean: false,
			named: '"step":"format"',
		},
		{
			condition: 'format only',
			writes: [],
			removes: [],
			trailer: [],
			status: 0,
			commits: ['Format with oxfmt {version}', 'owned.ts'],
			clean: true,
			named: 'Format with oxfmt {version}',
		},
	] satisfies ReadonlyArray<{
		readonly condition: string
		readonly writes: ReadonlyArray<readonly [string, string]>
		readonly removes: readonly string[]
		readonly trailer: readonly string[]
		readonly status: number
		readonly commits: readonly string[]
		readonly clean: boolean
		readonly named: string
	}>)(
		'attributes formatter rewrites from the visit evidence: $condition',
		{ timeout: 30_000 },
		({ writes, removes, trailer, status, commits, clean, named }) => {
			const scratch = createScratch({
				parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
				prefix: 'wave-format-',
			})
			try {
				scratch.write('.gitignore', 'tmp/\nnode_modules/\n')
				scratch.write(
					'package.json',
					renderPackageManifest({
						name: '@fixture/format',
						version: '1.0.0',
						type: 'module',
						scripts: { format: 'node format.ts' },
					}),
				)
				scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
				const formatter = readInstalledRecord(join(WORKSPACE_ROOT, 'node_modules', 'oxfmt'))
				scratch.write('node_modules/oxfmt/package.json', JSON.stringify(formatter))
				scratch.write('owned.ts', 'export const value={answer:42};\n')
				scratch.write('overwritten.txt', 'before\n')
				scratch.write(
					'format.ts',
					[
						"import { spawnSync } from 'node:child_process'",
						"import { readFileSync, writeFileSync } from 'node:fs'",
						`const formatted = spawnSync(process.execPath, ${JSON.stringify([join(WORKSPACE_ROOT, 'node_modules', 'oxfmt', 'bin', 'oxfmt'), '--stdin-filepath', 'owned.ts'])}, { encoding: 'utf8', input: readFileSync('owned.ts', 'utf8') })`,
						'if (formatted.status !== 0) throw new Error(formatted.stderr)',
						"writeFileSync('owned.ts', formatted.stdout)",
						...trailer,
					].join('\n'),
				)
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const head = spawnSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
				}).stdout.trim()
				scratch.write(
					'tmp/units/wave/overwrite.json',
					JSON.stringify({
						head,
						version: '1.2.3',
						offline: false,
						written: ['overwritten.txt'],
						removed: [],
					}),
				)
				for (const [file, content] of writes) scratch.write(file, content)
				for (const path of removes) scratch.remove(path)
				const options = { cwd: scratch.path, env: WAVE_IDENTITY }
				const run = runSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'format', '--to', 'record', '--json'],
					options,
				)
				expect(run.status).toBe(status)
				const version = String(formatter.version)
				expect(
					spawnSync(
						'git',
						['log', '--reverse', '--format=%s', '--name-only', `${head}..HEAD`],
						options,
					)
						.stdout.toString()
						.split(/\r\n|\n/u)
						.filter(Boolean),
				).toEqual(commits.map((subject) => subject.replace('{version}', version)))
				expect(spawnSync('git', ['status', '--porcelain'], options).stdout.toString() === '').toBe(
					clean,
				)
				expect(run.stdout).toContain(named.replace('{version}', version))
			} finally {
				scratch.destroy()
			}
		},
	)

	it('attributes formatter rewrites from the visit evidence: resume', () => {
		const scratch = createScratch({
			parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
			prefix: 'wave-format-',
		})
		try {
			scratch.write('.gitignore', 'tmp/\nnode_modules/\n')
			scratch.write(
				'package.json',
				renderPackageManifest({
					name: '@fixture/format',
					version: '1.0.0',
					type: 'module',
					scripts: { format: 'node format.ts' },
				}),
			)
			scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
			const formatter = readInstalledRecord(join(WORKSPACE_ROOT, 'node_modules', 'oxfmt'))
			scratch.write('node_modules/oxfmt/package.json', JSON.stringify(formatter))
			scratch.write('owned.ts', 'export const value={answer:42};\n')
			scratch.write('overwritten.txt', 'before\n')
			scratch.write(
				'format.ts',
				[
					"import { spawnSync } from 'node:child_process'",
					"import { readFileSync, writeFileSync } from 'node:fs'",
					`const formatted = spawnSync(process.execPath, ${JSON.stringify([join(WORKSPACE_ROOT, 'node_modules', 'oxfmt', 'bin', 'oxfmt'), '--stdin-filepath', 'owned.ts'])}, { encoding: 'utf8', input: readFileSync('owned.ts', 'utf8') })`,
					'if (formatted.status !== 0) throw new Error(formatted.stderr)',
					"writeFileSync('owned.ts', formatted.stdout)",
				].join('\n'),
			)
			createRepository(scratch.path)
			trackFiles(scratch.path)
			commitFiles(scratch.path)
			const head = spawnSync('git', ['rev-parse', 'HEAD'], {
				cwd: scratch.path,
				encoding: 'utf8',
			}).stdout.trim()
			scratch.write(
				'tmp/units/wave/overwrite.json',
				JSON.stringify({
					head,
					version: '1.2.3',
					offline: false,
					written: ['overwritten.txt'],
					removed: [],
				}),
			)
			scratch.write('overwritten.txt', 'after\n')
			const options = { cwd: scratch.path, env: WAVE_IDENTITY }
			// The format step runs in a visit of its own, so the record run that follows reads none of
			// its evidence.
			const format = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'format', '--to', 'format', '--json'],
				options,
			)
			expect(format.status).toBe(0)
			const run = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				options,
			)
			expect(run.status).toBe(1)
			expect(
				spawnSync(
					'git',
					['log', '--reverse', '--format=%s', '--name-only', `${head}..HEAD`],
					options,
				)
					.stdout.toString()
					.split(/\r\n|\n/u)
					.filter(Boolean),
			).toEqual([])
			expect(spawnSync('git', ['status', '--porcelain'], options).stdout.toString()).not.toBe('')
			expect(run.stdout).toContain('format evidence is absent in this run')
		} finally {
			scratch.destroy()
		}
	}, 30_000)

	it('refuses another bin package without an installed scaffold and never executes its own bin', () => {
		const scratch = createScratch({
			parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
			prefix: 'wave-bin-',
		})
		try {
			scratch.write('package.json', '{"name":"@fixture/tool","version":"1.0.0"}')
			scratch.write('dist/bin/main.js', "require('node:fs').writeFileSync('called.txt', 'called')")
			const run = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'verify', '--to', 'verify', '--json'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(2)
			expect(run.stderr.trim()).toBe(
				`wave: no @orkestrel/scaffold executable under ${scratch.path}, and its manifest declares none; run npm install --save-dev @orkestrel/scaffold first`,
			)
			expect(scratch.has('called.txt')).toBe(false)
			scratch.write(
				'package.json',
				'{"name":"@fixture/tool","version":"1.0.0","devDependencies":{"@orkestrel/scaffold":"^1.0.0"}}',
			)
			const declared = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'verify', '--to', 'verify', '--json'],
				{ cwd: scratch.path },
			)
			expect(declared.status).toBe(2)
			expect(declared.stderr.trim()).toBe(
				`wave: no @orkestrel/scaffold executable under ${scratch.path}; run npm install to install its declared @orkestrel/scaffold dependency first`,
			)
			expect(scratch.has('called.txt')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unreported descendant of a reported file and preserves HEAD', () => {
		const fixture = copyWaveWorkspace(WORKSPACE_TEMPLATE.value, 'orkestrel-wave-descendant-')
		try {
			fixture.scratch.write('.editorconfig', 'stale\n')
			trackFiles(fixture.target)
			commitFiles(fixture.target)
			const repaired = runSkillScript(
				'dist/bin/main.js',
				['repair', '--offline', '--target', fixture.target, '--json'],
				{ env: fixture.environment },
			)
			expect(repaired.status).toBe(0)
			expect(repaired.json?.written).toEqual(['.editorconfig'])
			const head = spawnSync('git', ['rev-parse', 'HEAD'], {
				cwd: fixture.target,
				encoding: 'utf8',
			}).stdout
			fixture.scratch.write(
				'tmp/units/wave/overwrite.json',
				JSON.stringify({
					head: head.trim(),
					version: readInstalledRecord(WORKSPACE_ROOT).version,
					offline: false,
					written: repaired.json?.written,
					removed: repaired.json?.removed,
				}),
			)
			if (lstatSync(join(fixture.target, '.editorconfig')).isSymbolicLink())
				throw new Error('Fixture refuses to delete a link')
			unlinkSync(join(fixture.target, '.editorconfig'))
			fixture.scratch.write('.editorconfig/unreported.txt', 'unreported\n')
			const run = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(run.status).toBe(1)
			expect(run.stdout).toContain(
				'dirty paths outside the overwrite: .editorconfig/unreported.txt',
			)
			expect(
				spawnSync('git', ['rev-parse', 'HEAD'], { cwd: fixture.target, encoding: 'utf8' }).stdout,
			).toBe(head)
			expect(
				spawnSync('git', ['diff', '--cached', '--name-only'], {
					cwd: fixture.target,
					encoding: 'utf8',
				}).stdout,
			).toBe('')
		} finally {
			fixture.scratch.destroy()
		}
	}, 30_000)

	it('executes the documented peer-only and tilde audit examples', async () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-scope-' })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			'/vite': { status: 200, body: buildPackument('8.3.4') },
		})
		try {
			const fleet = createFleet(scratch)
			const manifest = readInstalledRecord(fleet.target)
			scratch.write(
				'target/package.json',
				renderPackageManifest({
					...manifest,
					peerDependencies: { '@orkestrel/peer-only': '^0.0.1' },
				}),
			)
			const sink = createSink()
			await new CLI(buildCLIOptions(sink, server.base)).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const answer: unknown = JSON.parse(sink.output[0] ?? '')
			if (!isRecord(answer) || !isArray(answer.releases)) throw new Error('No audit releases')
			const vite = answer.releases.find((entry) => isRecord(entry) && entry.name === 'vite')
			expect(vite).toMatchObject({ range: '~8.2.0', latest: '8.3.4' })
			expect(
				answer.releases.some((entry) => isRecord(entry) && entry.name === '@orkestrel/peer-only'),
			).toBe(false)
			const wave = readFileSync(
				join(WORKSPACE_ROOT, '.agents/skills/orkestrel-publish/references/wave.md'),
				'utf8',
			)
			if (!isRecord(vite)) throw new Error('No vite reading')
			expect(wave).toContain(`vite: ${String(vite.range)} -> ^${String(vite.latest)}`)
			const prose = wave.replace(/\s+/gu, ' ')
			for (const statement of [
				'Peer-only dependencies produce no audit reading, so the visit looks each one up with `npm view` under the same bounds:',
				'A peer-only reading moves `peerDependencies` ranges alone and never a dependency range the audit did not read.',
				'When a lookup exits non-zero, stop the step before the rewrite and the install.',
				'When a lookup exits 0 and serves no eligible release, keep the peer and name it `no eligible release`.',
				'Offline, look up nothing and keep each peer-only dependency as `no release reading`.',
				"When more than one arm of a peer range sits in the release's major, keep the peer and name it `several arms in the major of` the release.",
				'A peer whose arms span several majors and that no dependency reading names never rises,',
			])
				expect(prose).toContain(statement)
			expect(wave).toContain('Force-verify the same audit population and lookup bounds')
		} finally {
			await server.destroy()
			scratch.destroy()
		}
	}, 30_000)

	it.each(WAVE_JOURNAL_FAILURES)(
		'preserves the installation when completion journaling fails, restored=%s',
		async (restored) => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-journal-failure-')
			try {
				session.scratch.write(
					'consumer/hook.ts',
					[
						"import { readdirSync, mkdirSync } from 'node:fs'",
						"import { basename, dirname, join } from 'node:path'",
						"for (const name of readdirSync('tmp/units/wave')) mkdirSync(join('tmp/units/wave', name, '08-pin.log'))",
						`process.exitCode = ${restored ? 1 : 0}`,
					].join('\n'),
				)
				writeFileSync(
					join(session.target, 'package.json'),
					renderPackageManifest({
						...readInstalledRecord(session.target),
						scripts: { postinstall: 'node hook.ts' },
					}),
				)
				const lock = readFileSync(join(session.target, 'package-lock.json'))
				const inventory = readInventory(session.target, ['node_modules'])
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(existsSync(join(session.target, 'node_modules'))).toBe(true)
				expect(run.status).toBe(1)
				expect(JSON.stringify(run.json)).toContain('journal failed')
				expect(run.stdout).toContain(restored ? 'tree and lock restored' : 'installed ')
				// A restored run leaves the lock and the tree it found; an installed one leaves the new ones.
				expect(readFileSync(join(session.target, 'package-lock.json')).equals(lock)).toBe(restored)
				expect(isDeepStrictEqual(readInventory(session.target, ['node_modules']), inventory)).toBe(
					restored,
				)
				for (const name of ['vt', 'bp', 'br', 'pr'])
					expect(readInstalledRecord(join(session.target, 'node_modules', name)).version).toBe(
						restored ? '1.0.0' : '1.0.1',
					)
				expect(
					(
						await spawnNpm(['ls', '--all'], {
							workspace: session.target,
							environment: session.environment,
						})
					).code,
				).toBe(restored ? 1 : 0)
			} finally {
				await session.destroy()
			}
		},
		60_000,
	)

	it.skipIf(!supportsDirectoryLinks())(
		'refuses a destination ancestor junction before writes and preserves the outside sentinel',
		async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-destination-')
			const link = join(session.target, 'tmp', 'units')
			try {
				const outside = session.scratch.ensure('outside-target')
				const sentinel = session.scratch.write('outside-target/keep.txt', 'keep\n')
				symlinkSync(outside, link, 'junction')
				const lock = readFileSync(join(session.target, 'package-lock.json'))
				const inventory = readInventory(session.target, ['node_modules'])
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(session.scratch.names('outside-target')).toEqual(['keep.txt'])
				expect(readFileSync(sentinel, 'utf8')).toBe('keep\n')
				expect(run.status).toBe(1)
				expect(`${run.stdout}${run.stderr}`).toContain('unsafe wave path')
				expect(readFileSync(join(session.target, 'package-lock.json'))).toEqual(lock)
				expect(readInventory(session.target, ['node_modules'])).toEqual(inventory)
			} finally {
				// A non-recursive removal unlinks the junction itself and never walks into its target.
				rmSync(link, { force: true })
				await session.destroy()
			}
		},
		60_000,
	)

	it.skipIf(!supportsDirectoryLinks())(
		'refuses to regenerate the lock of a target whose units directory is a junction',
		async () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-regeneration-link-' })
			const target = scratch.ensure('target')
			const link = join(target, 'tmp', 'units')
			try {
				scratch.write('target/.gitignore', 'tmp/\nnode_modules/\n')
				scratch.write('target/package.json', '{"name":"@fixture/wave","version":"1.0.0"}\n')
				scratch.write('target/package-lock.json', '{"name":"@fixture/wave","lockfileVersion":3}\n')
				scratch.ensure('target/tmp')
				createRepository(target)
				trackFiles(target)
				commitFiles(target)
				const runner = {
					target,
					dry: false,
					offline: false,
					regenerate: true,
					directory: undefined,
					steps: [],
				}
				// The control: the same target without the junction reaches no wave-path refusal.
				expect((await readRegenerationRefusal(runner)) ?? '').not.toContain('unsafe wave path')
				symlinkSync(scratch.ensure('outside-target'), link, 'junction')
				expect(await readRegenerationRefusal(runner)).toContain('unsafe wave path')
			} finally {
				// A non-recursive removal unlinks the junction itself and never walks into its target.
				rmSync(link, { force: true })
				scratch.destroy()
			}
		},
	)

	it.skipIf(!supportsDirectoryLinks())(
		'refuses the journal of a visit whose units directory is a junction',
		async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-journal-junction-')
			const link = join(session.target, 'tmp', 'units')
			try {
				const outside = session.scratch.ensure('outside-target')
				const sentinel = session.scratch.write('outside-target/keep.txt', 'keep\n')
				symlinkSync(outside, link, 'junction')
				const manifest = readFileSync(join(session.target, 'package.json'))
				const run = await spawnSkillScript(WAVE_SCRIPT, ['--visit', '--to', 'pin', '--json'], {
					cwd: session.target,
					env: session.environment,
				})
				expect(session.scratch.names('outside-target')).toEqual(['keep.txt'])
				expect(readFileSync(sentinel, 'utf8')).toBe('keep\n')
				expect(run.status).toBe(1)
				expect(`${run.stdout}${run.stderr}`).toContain('unsafe wave path')
				expect(readFileSync(join(session.target, 'package.json'))).toEqual(manifest)
			} finally {
				// A non-recursive removal unlinks the junction itself and never walks into its target.
				rmSync(link, { force: true })
				await session.destroy()
			}
		},
		60_000,
	)

	it('keeps the active installation when the rollback backup is unavailable', async () => {
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-missing-backup-')
		try {
			session.scratch.write(
				'consumer/hook.ts',
				[
					"import { readdirSync, renameSync } from 'node:fs'",
					"import { basename, dirname, join } from 'node:path'",
					"for (const name of readdirSync('tmp/units/wave')) renameSync(join('tmp/units/wave', name, 'node_modules.before'), join('tmp/units/wave', name, 'node_modules.saved'))",
					'process.exitCode = 1',
				].join('\n'),
			)
			writeFileSync(
				join(session.target, 'package.json'),
				renderPackageManifest({
					...readInstalledRecord(session.target),
					scripts: { postinstall: 'node hook.ts' },
				}),
			)
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--regenerate', '--to', 'pin', '--json'],
				{ cwd: session.target, env: session.environment },
			)
			expect(existsSync(join(session.target, 'node_modules'))).toBe(true)
			expect(run.status).toBe(1)
			expect(run.stdout).toContain('rollback failed')
			expect(readInstalledRecord(join(session.target, 'node_modules', 'pr')).version).toBe('1.0.1')
		} finally {
			await session.destroy()
		}
	}, 60_000)

	it.skipIf(!supportsDirectoryLinks())(
		'revalidates cleanup ancestry and keeps the proved installation on backup cleanup failure',
		async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-cleanup-ancestor-')
			const link = join(session.target, 'tmp', 'units', 'wave')
			try {
				const outside = session.scratch.ensure('outside-target')
				const sentinel = session.scratch.write('outside-target/keep.txt', 'keep\n')
				session.scratch.write(
					'consumer/hook.ts',
					[
						"import { renameSync, symlinkSync } from 'node:fs'",
						"renameSync('tmp/units/wave', 'tmp/units/wave.saved')",
						`symlinkSync(${JSON.stringify(outside)}, 'tmp/units/wave', 'junction')`,
					].join('\n'),
				)
				writeFileSync(
					join(session.target, 'package.json'),
					renderPackageManifest({
						...readInstalledRecord(session.target),
						scripts: { postinstall: 'node hook.ts' },
					}),
				)
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(run.status).toBe(1)
				expect(run.stdout).toContain('backup cleanup failed')
				expect(run.stdout).toContain('unsafe wave path')
				expect(session.scratch.names('outside-target')).toEqual(['keep.txt'])
				expect(readFileSync(sentinel, 'utf8')).toBe('keep\n')
				expect(
					globSync('tmp/units/wave.saved/**/node_modules.before', { cwd: session.target }),
				).toHaveLength(1)
				for (const name of ['vt', 'bp', 'br', 'pr'])
					expect(readInstalledRecord(join(session.target, 'node_modules', name)).version).toBe(
						'1.0.1',
					)
				expect(
					(
						await spawnNpm(['ls', '--all'], {
							workspace: session.target,
							environment: session.environment,
						})
					).code,
				).toBe(0)
			} finally {
				// A non-recursive removal unlinks the junction itself and never walks into its target.
				rmSync(link, { force: true })
				await session.destroy()
			}
		},
		60_000,
	)

	const addon = join(
		WORKSPACE_ROOT,
		'node_modules/@oxlint/binding-win32-x64-msvc/oxlint.win32-x64-msvc.node',
	)

	// Loading an addon maps its image, and Windows refuses to unlink a mapped image. npm installs this
	// addon on a win32-x64 host alone; elsewhere the judgeCleanup table carries the claim.
	it.skipIf(!existsSync(addon))(
		'keeps the exit of a proved regeneration when a process holds a file in the moved tree',
		async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-held-')
			const copy = join(session.scratch.ensure('consumer/node_modules/held'), 'held.node')
			copyFileSync(addon, copy)
			const holder = spawn(
				process.execPath,
				[
					'-e',
					`process.dlopen({ exports: {} }, ${JSON.stringify(copy)}); process.stdout.write('loaded\\n'); setInterval(() => {}, 1000)`,
				],
				{ stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true },
			)
			// The wait subscribes before the holder can exit, so the kill in the finally block always
			// meets a pending exit, and the budget outlasts the case's own timeout.
			const exited = waitForEvent<readonly [unknown]>(
				(listener) => {
					holder.once('exit', listener)
					return () => holder.off('exit', listener)
				},
				'the holder exits',
				{ budget: 150_000 },
			)
			try {
				await waitForEvent<readonly [unknown]>(
					(listener) => {
						holder.stdout.once('data', listener)
						return () => holder.stdout.off('data', listener)
					},
					'the holder loads the addon',
					{ budget: 30_000 },
				)
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(run.status).toBe(0)
				const steps = run.json?.steps
				if (!isArray(steps)) throw new Error('The visit carries no steps')
				const row = steps.find(
					(step) => isRecord(step) && step.command === 'regenerate lock and modules',
				)
				if (!isRecord(row) || !isString(row.note)) throw new Error('The visit regenerated nothing')
				expect(row.exit).toBe(0)
				expect(row.note).toContain('proved installation retained')
				expect(row.note).toMatch(/\b(?:EBUSY|EPERM)\b/u)
				expect(row.note).toContain('package-lock.before.json')
				expect(row.note).toContain('node_modules.before')
				expect(row.note).not.toContain('backup cleanup failed')
				expect(
					globSync('tmp/units/wave/**/node_modules.before/held/held.node', { cwd: session.target }),
				).toHaveLength(1)
				expect(readInstalledRecord(join(session.target, 'node_modules', 'pr')).version).toBe(
					'1.0.1',
				)
			} finally {
				holder.kill()
				await exited
				await session.destroy()
			}
		},
		120_000,
	)

	it('rules a removal a held file stopped apart from every other cleanup failure', () => {
		const backup = join('wave', 'package-lock.before.json')
		const moved = join('wave', 'node_modules.before')
		const unsafe = new Error('unsafe wave path: wave is a link')
		const cases: ReadonlyArray<
			readonly [failure: unknown, removing: boolean, exit: number, named: string]
		> = [
			[Object.assign(new Error('EBUSY: rm'), { code: 'EBUSY' }), true, 0, 'EBUSY'],
			[Object.assign(new Error('EPERM: rm'), { code: 'EPERM' }), true, 0, 'EPERM'],
			[Object.assign(new Error('ENOENT: rm'), { code: 'ENOENT' }), true, 1, 'ENOENT'],
			[unsafe, true, 1, 'unsafe wave path'],
			['not an error', true, 1, 'not an error'],
			[Object.assign(new Error('EPERM: lstat'), { code: 'EPERM' }), false, 1, 'EPERM'],
			[unsafe, false, 1, 'unsafe wave path'],
		]
		for (const [failure, removing, exit, named] of cases) {
			const verdict = judgeCleanup(failure, removing, backup, moved)
			expect(verdict.exit).toBe(exit)
			expect(verdict.note).toContain('proved installation retained')
			expect(verdict.note).toContain(`backups: ${backup}; ${moved}`)
			expect(verdict.note).toContain(named)
			expect(verdict.note?.includes('backup cleanup failed')).toBe(exit === 1)
		}
	})

	it('accepts the note the offline overwrite of this checkout prints', async () => {
		const workspace = createScratch({ prefix: 'orkestrel-wave-note-' })
		try {
			const host = createStagedHost(workspace)
			const target = workspace.ensure('offline-note')
			const created = createSink()
			expect(
				await new CLI(buildCLIOptions(created, 'http://127.0.0.1:1')).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--offline',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(0)
			createRepository(target)
			trackFiles(target)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, 'http://127.0.0.1:1')).execute([
				'overwrite',
				'--offline',
				'--dirty',
				'--from',
				host,
				'--target',
				target,
				'--json',
			])
			expect(code).toBe(1)
			expect(judgeOverwrite(buildSpawnResult(code, sink.output[0]), true)).toEqual({
				exit: 0,
				note: 'offline overwrite skipped the catalog step by design',
			})
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('completes the overwrite commit manually after an unrelated commit and resumes at gates', async () => {
		const fixture = copyWaveWorkspace(RECORDER_TEMPLATE.value, 'orkestrel-wave-manual-recovery-')
		try {
			fixture.scratch.write('gate.js', "process.stdout.write('recovery gate reached\\n')\n")
			trackFiles(fixture.target)
			commitFiles(fixture.target)
			const options = { cwd: fixture.target, env: fixture.environment }
			expect(
				(
					await spawnSkillScript(
						WAVE_SCRIPT,
						['--visit', '--from', 'overwrite', '--to', 'overwrite', '--json'],
						options,
					)
				).status,
			).toBe(0)
			fixture.scratch.write(
				'package.json',
				renderPackageManifest({
					...readInstalledRecord(fixture.target),
					scripts: {
						'format:check': 'node gate.js',
						'lint:check': 'node gate.js',
						check: 'node gate.js',
						build: 'node gate.js',
						test: 'node gate.js',
					},
				}),
			)
			fixture.scratch.write('src/stray.ts', 'unreported\n')
			fixture.scratch.write('package-lock.json', '{"lockfileVersion":3}\n')
			const refused = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				options,
			)
			expect(refused.status).toBe(1)
			expect(refused.stdout).toContain('dirty paths outside the overwrite: src/stray.ts')
			expect(spawnSync('git', ['add', '--', 'src/stray.ts'], { cwd: fixture.target }).status).toBe(
				0,
			)
			commitFiles(fixture.target)
			const receipt = fixture.scratch.read('tmp/units/wave/overwrite.json')
			const head = spawnSync('git', ['rev-parse', 'HEAD'], {
				cwd: fixture.target,
				encoding: 'utf8',
			}).stdout
			const stale = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				options,
			)
			expect(stale.status).toBe(1)
			expect(stale.stdout).toContain('cannot attribute to an overwrite at HEAD')
			expect(
				spawnSync('git', ['rev-parse', 'HEAD'], { cwd: fixture.target, encoding: 'utf8' }).stdout,
			).toBe(head)
			expect(
				spawnSync(
					'git',
					[
						'add',
						'-A',
						'--',
						'.editorconfig',
						'.claude/rules/removed.md',
						'package.json',
						'package-lock.json',
					],
					{
						cwd: fixture.target,
					},
				).status,
			).toBe(0)
			expect(
				spawnSync(
					'git',
					[
						'commit',
						'-m',
						`Overwrite with scaffold ${String(readInstalledRecord(WORKSPACE_ROOT).version)}`,
					],
					{
						cwd: fixture.target,
						env: { ...process.env, ...fixture.environment },
					},
				).status,
			).toBe(0)
			expect(
				spawnSync('git', ['show', '--format=', '--name-only', 'HEAD'], {
					cwd: fixture.target,
					encoding: 'utf8',
				})
					.stdout.split(/\r\n|\n/)
					.filter(Boolean)
					.sort(),
			).toEqual(['.claude/rules/removed.md', '.editorconfig', 'package-lock.json', 'package.json'])
			expect(
				spawnSync('git', ['status', '--porcelain'], { cwd: fixture.target, encoding: 'utf8' })
					.stdout,
			).toBe('')
			expect(fixture.scratch.read('tmp/units/wave/overwrite.json')).toBe(receipt)
			const gates = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'gates', '--to', 'gates', '--json'],
				options,
			)
			expect(gates.status).toBe(0)
			if (!isArray(gates.json?.steps)) throw new Error('No recovery gate rows')
			expect(gates.json.steps.map((row) => (isRecord(row) ? row.command : undefined))).toEqual([
				'npm run format:check',
				'npm run lint:check',
				'npm run check',
				'npm run build',
				'npm run test',
			])
			expect(gates.stdout).not.toContain('cannot attribute')
			const wave = readFileSync(
				join(WORKSPACE_ROOT, '.agents/skills/orkestrel-publish/references/wave.md'),
				'utf8',
			)
			expect(wave).toContain('complete the intended overwrite commit by hand')
			expect(wave).toContain('resume with `--from gates`')
		} finally {
			fixture.scratch.destroy()
		}
	}, 60_000)

	it('documents the audit release pin scope and the npm route with the declared step order', () => {
		const wave = readFileSync(
			join(WORKSPACE_ROOT, '.agents/skills/orkestrel-publish/references/wave.md'),
			'utf8',
		)
		expect(wave).toContain(
			"Re-pin every `dependencies` and `devDependencies` range the audit's release readings name",
		)
		expect(wave.replace(/\s+/gu, ' ')).toContain(
			'Keep a published `peerDependencies` range at the floor the release needs: raise it only when its floor fails the release.',
		)
		expect(wave).toContain('Force-verify the same audit population and lookup bounds')
		expect(wave).toContain('scripts spawn the npm CLI beside the running')
		const skill = readFileSync(
			join(WORKSPACE_ROOT, '.agents/skills/orkestrel-publish/SKILL.md'),
			'utf8',
		)
		const row = skill.split(/\r\n|\n/).find((line) => line.startsWith('| `scripts/wave.ts`'))
		expect(row).toContain(`(${WAVE_STEPS.join(', ')})`)
		const script = readFileSync(
			join(WORKSPACE_ROOT, '.agents/skills/orkestrel-publish/scripts/wave.ts'),
			'utf8',
		)
		expect(script).toContain(
			"join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')",
		)
	})
	it('refuses ERESOLVE without regeneration and preserves the locked tree', async () => {
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-refuse-')
		try {
			const lock = readFileSync(join(session.target, 'package-lock.json'))
			const inventory = readInventory(session.target, ['node_modules'])
			const run = await spawnSkillScript(WAVE_SCRIPT, ['--visit', '--to', 'commit', '--json'], {
				cwd: session.target,
				env: session.environment,
			})
			expect(run.status).toBe(1)
			expect(run.json?.steps).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						command: 'npm install',
						exit: 1,
						note: expect.stringContaining('ERESOLVE ('),
					}),
				]),
			)
			expect(JSON.stringify(run.json)).toContain('--regenerate and resume with --from pin')
			const manifest = readInstalledRecord(session.target)
			expect(manifest.devDependencies).toEqual({
				'@orkestrel/scaffold': '1.0.0',
				vt: '^1.0.0',
				bp: '^1.0.0',
				pr: '^1.0.1',
			})
			expect(readFileSync(join(session.target, 'package-lock.json'))).toEqual(lock)
			expect(readInventory(session.target, ['node_modules'])).toEqual(inventory)
			expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: session.target })).toEqual([])
		} finally {
			await session.destroy()
		}
	}, 60_000)

	it.skipIf(!supportsDirectoryLinks())(
		'regenerates the peer cluster and preserves a junction target when deleting the moved tree',
		async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-regenerate-')
			try {
				const sentinel = session.scratch.write('sentinel/keep.txt', 'keep\n')
				symlinkSync(
					join(session.scratch.path, 'sentinel'),
					join(session.target, 'node_modules', 'sentinel'),
					'junction',
				)
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'commit', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(run.status).toBe(0)
				expect(run.json?.steps).toEqual(
					expect.arrayContaining([
						expect.objectContaining({ command: 'npm install', exit: 1, superseded: true }),
						expect.objectContaining({ command: 'npm install (regenerated)', exit: 0 }),
						expect.objectContaining({ command: 'npm ls --all --json', exit: 0 }),
					]),
				)
				for (const name of ['vt', 'bp', 'br', 'pr'])
					expect(readInstalledRecord(join(session.target, 'node_modules', name)).version).toBe(
						'1.0.1',
					)
				expect(
					(
						await spawnNpm(['ls', '--all'], {
							workspace: session.target,
							environment: session.environment,
						})
					).code,
				).toBe(0)
				const committed = spawnSync('git', ['show', 'HEAD:package-lock.json'], {
					cwd: session.target,
					encoding: 'utf8',
				})
				expect(committed.stdout).toContain('"version": "1.0.1"')
				expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: session.target })).toEqual(
					[],
				)
				expect(readFileSync(sentinel, 'utf8')).toBe('keep\n')
				expect(resolveScaffold(session.target)).toEqual([
					process.execPath,
					join(session.target, 'node_modules', '@orkestrel', 'scaffold', 'dist', 'bin', 'main.js'),
				])
				const audit = spawnSync(
					process.execPath,
					[
						join(
							session.target,
							'node_modules',
							'@orkestrel',
							'scaffold',
							'dist',
							'bin',
							'main.js',
						),
						'audit',
						'--json',
					],
					{ cwd: session.target, encoding: 'utf8' },
				)
				expect(audit.status, `${audit.stdout}${audit.stderr}`).toBe(0)
				expect(session.scratch.read('consumer/tmp/calls.txt')).toBe('audit --json\naudit --json\n')
			} finally {
				await session.destroy()
			}
		},
		60_000,
	)

	it('restores the tree and lock when a regenerated peer cluster is unsatisfiable', async () => {
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-rollback-')
		try {
			const manifest = readInstalledRecord(session.target)
			if (!isRecord(manifest.devDependencies)) throw new Error('No wave dependencies')
			writeFileSync(
				join(session.target, 'package.json'),
				renderPackageManifest({
					...manifest,
					devDependencies: { ...manifest.devDependencies, bp: '1.0.0' },
				}),
			)
			const lock = readFileSync(join(session.target, 'package-lock.json'))
			const inventory = readInventory(session.target, ['node_modules'])
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--regenerate', '--to', 'pin', '--json'],
				{ cwd: session.target, env: session.environment },
			)
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain('tree and lock restored')
			expect(readFileSync(join(session.target, 'package-lock.json'))).toEqual(lock)
			expect(readInventory(session.target, ['node_modules'])).toEqual(inventory)
		} finally {
			await session.destroy()
		}
	}, 60_000)

	// Each refusal condition arranges its own target state, and every case reads its reason from the
	// table the fixture reports against.
	it('refuses regeneration before moving anything: link', async () => {
		const reason = requireValue(new Map(WAVE_REFUSALS).get('link'))
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-guard-')
		try {
			const target = session.target
			const moved = join(session.scratch.path, 'linked-modules')
			renameSync(join(target, 'node_modules'), moved)
			symlinkSync(moved, join(target, 'node_modules'), 'junction')
			session.scratch.write('linked-modules/sentinel.txt', 'keep\n')
			const lock = readFileSync(join(target, 'package-lock.json'))
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--regenerate', '--to', 'pin', '--json'],
				{ cwd: target, env: session.environment },
			)
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain(`ERESOLVE; regeneration refused: ${reason}`)
			expect(readFileSync(join(target, 'package-lock.json'))).toEqual(lock)
			expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: target })).toEqual([])
			expect(session.scratch.read('linked-modules/sentinel.txt')).toBe('keep\n')
		} finally {
			await session.destroy()
		}
	}, 60_000)

	it('refuses regeneration before moving anything: untracked', async () => {
		const reason = requireValue(new Map(WAVE_REFUSALS).get('untracked'))
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-guard-')
		try {
			const target = session.target
			spawnSync('git', ['rm', '--cached', 'package-lock.json'], { cwd: target })
			const lock = readFileSync(join(target, 'package-lock.json'))
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--regenerate', '--to', 'pin', '--json'],
				{ cwd: target, env: session.environment },
			)
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain(`ERESOLVE; regeneration refused: ${reason}`)
			expect(readFileSync(join(target, 'package-lock.json'))).toEqual(lock)
			expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: target })).toEqual([])
		} finally {
			await session.destroy()
		}
	}, 60_000)

	it('refuses regeneration before moving anything: dirty', async () => {
		const reason = requireValue(new Map(WAVE_REFUSALS).get('dirty'))
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-guard-')
		try {
			const target = session.target
			writeFileSync(
				join(target, 'package-lock.json'),
				`${readFileSync(join(target, 'package-lock.json'), 'utf8')}\n`,
			)
			const lock = readFileSync(join(target, 'package-lock.json'))
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--regenerate', '--to', 'pin', '--json'],
				{ cwd: target, env: session.environment },
			)
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain(`ERESOLVE; regeneration refused: ${reason}`)
			expect(readFileSync(join(target, 'package-lock.json'))).toEqual(lock)
			expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: target })).toEqual([])
		} finally {
			await session.destroy()
		}
	}, 60_000)

	// Each row states the manifest fields its target adds.
	it.for([
		{ condition: 'local', fields: { overrides: { unused: 'file:../vt-1.0.0' } } },
		{ condition: 'workspaces', fields: { workspaces: [] } },
	])(
		'refuses regeneration before moving anything: $condition',
		{ timeout: 60_000 },
		async ({ condition, fields }) => {
			const reason = requireValue(new Map(WAVE_REFUSALS).get(condition))
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-guard-')
			try {
				const target = session.target
				writeFileSync(
					join(target, 'package.json'),
					renderPackageManifest({ ...readInstalledRecord(target), ...fields }),
				)
				const lock = readFileSync(join(target, 'package-lock.json'))
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: target, env: session.environment },
				)
				expect(run.status).toBe(1)
				expect(JSON.stringify(run.json)).toContain(`ERESOLVE; regeneration refused: ${reason}`)
				expect(readFileSync(join(target, 'package-lock.json'))).toEqual(lock)
				expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: target })).toEqual([])
			} finally {
				await session.destroy()
			}
		},
	)

	it('refuses regeneration before moving anything: ignored', async () => {
		const reason = requireValue(new Map(WAVE_REFUSALS).get('ignored'))
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-guard-')
		try {
			const target = session.target
			writeFileSync(join(target, '.gitignore'), 'node_modules/\n')
			const lock = readFileSync(join(target, 'package-lock.json'))
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--regenerate', '--to', 'pin', '--json'],
				{ cwd: target, env: session.environment },
			)
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain(`ERESOLVE; regeneration refused: ${reason}`)
			expect(readFileSync(join(target, 'package-lock.json'))).toEqual(lock)
			expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: target })).toEqual([])
		} finally {
			await session.destroy()
		}
	}, 60_000)

	it('refuses regeneration before moving anything: nested', async () => {
		const reason = requireValue(new Map(WAVE_REFUSALS).get('nested'))
		const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-guard-')
		try {
			const target = session.scratch.ensure('consumer/nested')
			for (const entry of session.scratch
				.names('consumer')
				.filter((name) => name !== '.git' && name !== 'nested'))
				renameSync(join(session.target, entry), join(target, entry))
			trackFiles(session.target)
			commitFiles(session.target)
			const lock = readFileSync(join(target, 'package-lock.json'))
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--regenerate', '--to', 'pin', '--json'],
				{ cwd: target, env: session.environment },
			)
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain(`ERESOLVE; regeneration refused: ${reason}`)
			expect(readFileSync(join(target, 'package-lock.json'))).toEqual(lock)
			expect(globSync('tmp/units/wave/**/node_modules.before', { cwd: target })).toEqual([])
		} finally {
			await session.destroy()
		}
	}, 60_000)

	it('records exactly the reported overwrite paths in a clean commit', async () => {
		const fixture = copyWaveWorkspace(RECORDER_TEMPLATE.value, 'orkestrel-wave-record-')
		try {
			const overwrite = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'overwrite', '--to', 'overwrite', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(overwrite.status).toBe(0)
			expect(JSON.parse(fixture.scratch.read('tmp/units/wave/overwrite.json') ?? '')).toMatchObject(
				{
					version: readInstalledRecord(WORKSPACE_ROOT).version,
					offline: false,
					written: ['.editorconfig'],
					removed: ['.claude/rules/removed.md'],
				},
			)
			fixture.scratch.write(
				'package.json',
				renderPackageManifest({
					...readInstalledRecord(fixture.target),
					description: 'Converged manifest.',
				}),
			)
			fixture.scratch.write('package-lock.json', '{"lockfileVersion":3}\n')
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(run.status).toBe(0)
			expect(
				spawnSync('git', ['log', '-1', '--format=%s'], {
					cwd: fixture.target,
					encoding: 'utf8',
				}).stdout.trim(),
			).toBe(`Overwrite with scaffold ${String(readInstalledRecord(WORKSPACE_ROOT).version)}`)
			expect(
				spawnSync('git', ['show', '--format=', '--name-only', 'HEAD'], {
					cwd: fixture.target,
					encoding: 'utf8',
				})
					.stdout.split(/\r\n|\n/)
					.filter(Boolean)
					.sort(),
			).toEqual(['.claude/rules/removed.md', '.editorconfig', 'package-lock.json', 'package.json'])
			expect(
				spawnSync('git', ['status', '--porcelain'], { cwd: fixture.target, encoding: 'utf8' })
					.stdout,
			).toBe('')
		} finally {
			fixture.scratch.destroy()
		}
	}, 30_000)

	it('refuses an unreported dirty path and preserves HEAD', async () => {
		const fixture = copyWaveWorkspace(RECORDER_TEMPLATE.value, 'orkestrel-wave-stray-')
		try {
			const head = spawnSync('git', ['rev-parse', 'HEAD'], {
				cwd: fixture.target,
				encoding: 'utf8',
			}).stdout
			const overwrite = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'overwrite', '--to', 'overwrite', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(overwrite.status).toBe(0)
			fixture.scratch.write('src/stray.ts', 'unreported\n')
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain('dirty paths outside the overwrite: src/stray.ts')
			expect(
				spawnSync('git', ['rev-parse', 'HEAD'], { cwd: fixture.target, encoding: 'utf8' }).stdout,
			).toBe(head)
		} finally {
			fixture.scratch.destroy()
		}
	}, 30_000)

	it('leaves an offline overwrite uncommitted', async () => {
		const fixture = copyWaveWorkspace(RECORDER_TEMPLATE.value, 'orkestrel-wave-offline-')
		try {
			const head = spawnSync('git', ['rev-parse', 'HEAD'], {
				cwd: fixture.target,
				encoding: 'utf8',
			}).stdout
			const overwrite = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--offline', '--from', 'overwrite', '--to', 'overwrite', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(overwrite.status).toBe(0)
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(run.status).toBe(0)
			expect(JSON.stringify(run.json)).toContain(
				'an offline overwrite stays uncommitted until scaffold publishes',
			)
			expect(
				spawnSync('git', ['rev-parse', 'HEAD'], { cwd: fixture.target, encoding: 'utf8' }).stdout,
			).toBe(head)
		} finally {
			fixture.scratch.destroy()
		}
	}, 30_000)

	it('refuses a stale or absent receipt for dirty paths and accepts a clean tree', async () => {
		const fixture = copyWaveWorkspace(WORKSPACE_TEMPLATE.value, 'orkestrel-wave-stale-')
		try {
			fixture.scratch.write('configs/fixture.ts', 'dirty\n')
			const options = { cwd: fixture.target, env: fixture.environment }
			const missing = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				options,
			)
			expect(missing.status).toBe(1)
			expect(JSON.stringify(missing.json)).toContain(
				'cannot attribute to an overwrite at HEAD: configs/fixture.ts',
			)
			fixture.scratch.write(
				'tmp/units/wave/overwrite.json',
				JSON.stringify({
					head: 'stale',
					version: '9.9.9',
					offline: false,
					written: ['configs/fixture.ts'],
					removed: [],
				}),
			)
			const stale = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				options,
			)
			expect(stale.status).toBe(1)
			expect(JSON.stringify(stale.json)).toContain(
				'cannot attribute to an overwrite at HEAD: configs/fixture.ts',
			)
			trackFiles(fixture.target)
			commitFiles(fixture.target)
			const clean = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				options,
			)
			expect(clean.status).toBe(0)
			expect(JSON.stringify(clean.json)).toContain('nothing to commit')
		} finally {
			fixture.scratch.destroy()
		}
	}, 30_000)

	it('journals full failed-gate output while keeping the stderr tail in the note', async () => {
		const fixture = copyWaveWorkspace(WORKSPACE_TEMPLATE.value, 'orkestrel-wave-journal-')
		try {
			fixture.scratch.write(
				'gate.js',
				"process.stderr.write(Array.from({length:10},(_,index)=>'gate line '+index).join('\\n')+'\\n');process.exitCode=1\n",
			)
			fixture.scratch.write(
				'package.json',
				renderPackageManifest({
					...readInstalledRecord(fixture.target),
					scripts: { 'format:check': 'node gate.js' },
				}),
			)
			const run = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'gates', '--to', 'gates', '--json'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(run.status).toBe(1)
			expect(run.stderr).toContain('wave: [gates] gate line 0')
			expect(run.stderr).toContain('wave: [gates] gate line 9')
			if (!isArray(run.json?.steps)) throw new Error('No gate rows')
			const row = run.json.steps.find((entry) => isRecord(entry) && entry.step === 'gates')
			if (!isRecord(row) || !isString(row.journal)) throw new Error('No gate journal')
			const journal = readFileSync(row.journal, 'utf8')
			for (const index of Array.from({ length: 10 }, (_, value) => value))
				expect(journal).toContain(`gate line ${index}\n`)
			expect(row.note).toContain('gate line 7 | gate line 8 | gate line 9')
			expect(journal).toContain('command: npm run format:check\nexit: 1\nstdout:')
			const text = await spawnSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'gates', '--to', 'gates'],
				{ cwd: fixture.target, env: fixture.environment },
			)
			expect(text.status).toBe(1)
			expect(text.stdout).toContain('journal=')
		} finally {
			fixture.scratch.destroy()
		}
	}, 30_000)

	it.each(['commit', 'record'])('refuses local manifest specs at %s', (step) => {
		const fixture = copyWaveWorkspace(WORKSPACE_TEMPLATE.value, 'orkestrel-wave-spec-')
		try {
			fixture.scratch.write(
				'package.json',
				renderPackageManifest({
					...readInstalledRecord(fixture.target),
					overrides: { x: { y: 'file:../archive.tgz' } },
				}),
			)
			const run = runSkillScript(WAVE_SCRIPT, ['--visit', '--from', step, '--to', step, '--json'], {
				cwd: fixture.target,
				env: fixture.environment,
			})
			expect(run.status).toBe(1)
			expect(JSON.stringify(run.json)).toContain('overrides.x.y: file:../archive.tgz')
		} finally {
			fixture.scratch.destroy()
		}
	})
	it('prints the layer order from the catalog table and refuses a table it cannot find', () => {
		const plan = runSkillScript(WAVE_SCRIPT, ['--plan', '--json'], { cwd: WORKSPACE_ROOT })
		expect(plan.status).toBe(0)
		expect(
			isRecord(plan.json) &&
				isArray(plan.json.L0) &&
				plan.json.L0.some((entry) => isString(entry) && entry.startsWith('@orkestrel/contract')),
		).toBe(true)
		const text = runSkillScript(WAVE_SCRIPT, ['--plan'], { cwd: WORKSPACE_ROOT })
		expect(text.status).toBe(0)
		expect(text.stdout.startsWith('L0\t@orkestrel/contract')).toBe(true)
		const scratch = createScratch({ prefix: 'orkestrel-wave-plan-' })
		try {
			expect(runSkillScript(WAVE_SCRIPT, ['--plan'], { cwd: scratch.path }).status).toBe(2)
			scratch.write(
				'table.md',
				'<!-- orkestrel:catalog -->\n| `@orkestrel/one` | `1.0.0` | L1 | | |\n| `@orkestrel/zero` | `0.1.0` | L0 | | |\n<!-- /orkestrel:catalog -->\n',
			)
			const custom = runSkillScript(WAVE_SCRIPT, ['--plan', '--catalog', 'table.md', '--json'], {
				cwd: scratch.path,
			})
			expect(custom.status).toBe(0)
			expect(custom.json).toEqual({ L0: ['@orkestrel/zero 0.1.0'], L1: ['@orkestrel/one 1.0.0'] })
		} finally {
			scratch.destroy()
		}
	})

	it('dry-runs a visit as the ordered command list without running a command, and slices it with --from and --to', () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-visit-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify(
					{
						name: '@fixture/pkg',
						version: '1.0.0',
						dependencies: { '@orkestrel/contract': '^0.0.1' },
					},
					null,
					'\t',
				),
			)
			scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
			const run = runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--json'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(0)
			const regeneration = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--dry-run', '--regenerate', '--json'],
				{ cwd: scratch.path },
			)
			expect(regeneration.status).toBe(0)
			if (!isArray(regeneration.json?.steps)) throw new Error('No regeneration plan')
			expect(
				regeneration.json.steps.filter((row) => isRecord(row) && row.command === 'npm install'),
			).toEqual(
				expect.arrayContaining([
					expect.objectContaining({ step: 'pin', note: 'dry run (regenerates on ERESOLVE)' }),
					expect.objectContaining({ step: 'install', note: 'dry run (regenerates on ERESOLVE)' }),
				]),
			)
			const steps = run.json?.steps
			if (!isArray(steps)) throw new Error('The visit carries no steps')
			const names = steps.map((step) => (isRecord(step) ? step.step : ''))
			expect([...new Set(names)]).toEqual(WAVE_STEPS)
			expect(
				steps.every((step) => isRecord(step) && (step.exit === undefined || step.exit === 0)),
			).toBe(true)
			expect(
				steps.filter((step) => isRecord(step) && step.note === 'dry run').length,
			).toBeGreaterThan(8)
			expect(isRecord(run.json?.ruling) && run.json.ruling.rangesMoved === undefined).toBe(true)
			expect(
				isString(run.json?.row) && run.json.row.startsWith('| @fixture/pkg | 1.0.0 | unanswered |'),
			).toBe(true)
			const text = runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run'], { cwd: scratch.path })
			expect(text.status).toBe(0)
			expect(text.stdout).toContain(
				'git commit --only -m Re-pin the @orkestrel ranges for the release visit -- package.json package-lock.json',
			)
			for (const message of ['Overwrite with scaffold <version>', 'Format with oxfmt <version>'])
				expect(text.stdout).toContain(
					`git --literal-pathspecs commit --only -m ${message} --pathspec-from-file=- --pathspec-file-nul`,
				)
			expect(text.stdout).toContain('audit --json')
			expect(text.stdout).toContain('--version 1.0.0')
			expect(text.stdout).toContain(`${join('orkestrel-publish', 'scripts', 'pins.ts')} --version`)
			expect(text.stdout).toContain('npm view @fixture/pkg --json')
			expect(text.stdout).toContain('wave: ruling dist unanswered, ranges unanswered')
			const prior = runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--prior', '0.9.0'], {
				cwd: scratch.path,
			})
			expect(prior.status).toBe(0)
			expect(prior.stdout).toContain('--version 0.9.0')
			expect(prior.stdout).not.toContain('--version 1.0.0')
			const offline = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--dry-run', '--offline', '--from', 'overwrite', '--to', 'overwrite'],
				{ cwd: scratch.path },
			)
			expect(offline.status).toBe(0)
			expect(offline.stdout).toContain('overwrite --json --offline')
			expect(offline.stdout).toContain('audit --offline')
			const sliced = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--dry-run', '--from', 'format', '--to', 'gates', '--json'],
				{ cwd: scratch.path },
			)
			const slice = sliced.json?.steps
			if (!isArray(slice)) throw new Error('The sliced visit carries no steps')
			expect(new Set(slice.map((step) => (isRecord(step) ? step.step : '')))).toEqual(
				new Set(['format', 'record', 'gates']),
			)
			const written = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--dry-run', '--out', 'tmp/units/visit.txt'],
				{ cwd: scratch.path },
			)
			expect(written.status).toBe(0)
			expect(scratch.read('tmp/units/visit.txt')).toContain('wave: ruling')
		} finally {
			scratch.destroy()
		}
	})

	it('skips the overwrite on the scaffold package and reads exit 1 of the verify audit as expected, and fails verify on that exit for any other target', () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-self-' })
		try {
			// The recorder stands in for the scaffold executable: it logs each command
			// line and answers a JSON audit with an empty releases envelope and exit 1, the
			// drift exit scaffold's own checkout always reports.
			scratch.write(
				'dist/bin/main.js',
				[
					"const { appendFileSync } = require('node:fs')",
					"const args = process.argv.slice(2).join(' ')",
					"appendFileSync('calls.txt', `${args}\\n`)",
					"if (args.startsWith('audit --json')) {",
					'	process.stdout.write(\'{"releases":[]}\')',
					'	process.exitCode = 1',
					'}',
					'',
				].join('\n'),
			)
			scratch.write('package.json', '{"name":"@orkestrel/scaffold","version":"1.0.0"}')
			const planned = runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--json'], {
				cwd: scratch.path,
			})
			expect(planned.status).toBe(0)
			const steps = planned.json?.steps
			if (!isArray(steps)) throw new Error('The visit carries no steps')
			expect([...new Set(steps.map((step) => (isRecord(step) ? step.step : '')))]).toEqual(
				WAVE_STEPS,
			)
			const skipped = steps.filter((step) => isRecord(step) && step.step === 'overwrite')
			expect(skipped).toEqual([
				{
					step: 'overwrite',
					command: expect.stringContaining('overwrite --json'),
					durationMs: 0,
					note: 'skipped with its audit: @orkestrel/scaffold is the package whose checkout the vendored host is staged from',
				},
			])
			const own = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'overwrite', '--to', 'verify'],
				{
					cwd: scratch.path,
				},
			)
			expect(own.status).toBe(0)
			const record = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'record', '--to', 'record', '--json'],
				{ cwd: scratch.path },
			)
			expect(record.status).toBe(0)
			expect(record.json?.steps).toEqual([
				expect.objectContaining({ step: 'record', note: 'skipped: @orkestrel/scaffold' }),
			])
			expect(scratch.read('calls.txt')).toBe('audit --json\n')
			if (lstatSync(join(scratch.path, 'calls.txt')).isSymbolicLink())
				throw new Error('Fixture refuses to delete a link')
			scratch.remove('calls.txt')
			scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
			scratch.write(
				'node_modules/@orkestrel/scaffold/dist/bin/main.js',
				scratch.read('dist/bin/main.js') ?? '',
			)
			const other = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'overwrite', '--to', 'verify'],
				{
					cwd: scratch.path,
				},
			)
			expect(other.status).toBe(1)
			expect(scratch.read('calls.txt')).toBe('overwrite --json\naudit\naudit --json\n')
		} finally {
			scratch.destroy()
		}
	})

	it('carries the refusal a JSON verb writes on stdout into its step row, online and offline, and the stderr tail otherwise', () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-refusal-' })
		const message =
			'The manifest at . does not declare a planned dependency: @orkestrel/browser. The configs and tests groups are blocked.'
		const cases: ReadonlyArray<readonly [answer: string, flags: readonly string[], note: string]> =
			[
				[JSON.stringify({ error: { code: 'TARGET', message } }), [], `TARGET: ${message}`],
				[
					JSON.stringify({ error: { code: 'TARGET', message } }),
					['--offline'],
					`TARGET: ${message}`,
				],
				[
					JSON.stringify({
						note: 'The catalog step did not complete: FETCH: the registry refused.',
					}),
					[],
					'The catalog step did not complete: FETCH: the registry refused.',
				],
				['not a JSON value', [], 'second | third | last'],
				['not a JSON value', ['--offline'], 'second | third | last'],
			]
		try {
			// The recorder stands in for the scaffold executable: every verb prints the
			// answer file on stdout and four lines on stderr, then exits 1.
			scratch.write(
				'node_modules/@orkestrel/scaffold/dist/bin/main.js',
				[
					"const { readFileSync } = require('node:fs')",
					"process.stdout.write(readFileSync('answer.txt', 'utf8'))",
					"process.stderr.write('first\\nsecond\\nthird\\nlast\\n')",
					'process.exitCode = 1',
					'',
				].join('\n'),
			)
			scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
			const notes = cases.map(([answer, flags]): unknown => {
				scratch.write('answer.txt', `${answer}\n`)
				const run = runSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'overwrite', '--to', 'overwrite', '--json', ...flags],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(1)
				const steps = run.json?.steps
				if (!isArray(steps)) throw new Error('The visit carries no steps')
				const row = steps.find((step) => isRecord(step) && step.step === 'overwrite')
				return isRecord(row) ? row.note : undefined
			})
			expect(notes).toStrictEqual(cases.map(([, , note]) => note))
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unknown or inverted step range, a flag with no value, a malformed prior version, no mode, two modes, and reports an unreadable target as 2', () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-usage-' })
		try {
			scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
			expect(runSkillScript(WAVE_SCRIPT, [], { cwd: scratch.path }).status).toBe(64)
			expect(
				runSkillScript(WAVE_SCRIPT, ['--plan', '--regenerate'], { cwd: scratch.path }).status,
			).toBe(64)
			const two = runSkillScript(WAVE_SCRIPT, ['--plan', '--visit', '--dry-run'], {
				cwd: scratch.path,
			})
			expect(two.status).toBe(64)
			expect(two.stderr).toContain('--plan and --visit are two modes')
			const bogus = runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--from=bogus'], {
				cwd: scratch.path,
			})
			expect(bogus.status).toBe(64)
			expect(bogus.stderr).toContain('--from and --to take steps in order from: pin')
			expect(bogus.stderr).toContain('not "bogus" and "compare"')
			expect(
				runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--from', 'gates', '--to', 'pin'], {
					cwd: scratch.path,
				}).status,
			).toBe(64)
			expect(
				runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--target'], { cwd: scratch.path })
					.status,
			).toBe(64)
			expect(
				runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run'], { cwd: scratch.path }).status,
			).toBe(2)
			scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
			const prior = runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--prior', 'x'], {
				cwd: scratch.path,
			})
			expect(prior.status).toBe(64)
			expect(prior.stderr).toContain('--prior takes the version')
			expect(prior.stderr).toContain('not "x"')
			expect(
				runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run', '--prior'], { cwd: scratch.path })
					.status,
			).toBe(64)
			scratch.write('package.json', '{ this is not json')
			expect(
				runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run'], { cwd: scratch.path }).status,
			).toBe(2)
			scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
			if (lstatSync(join(scratch.path, 'node_modules')).isSymbolicLink())
				throw new Error('Fixture refuses to delete a link')
			scratch.remove('node_modules')
			expect(
				runSkillScript(WAVE_SCRIPT, ['--visit', '--dry-run'], { cwd: scratch.path }).status,
			).toBe(2)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a flag it does not read, a value given to a switch, and a positional before it runs a step, and reads the --flag=value form', () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-unknown-' })
		try {
			scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
			scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
			for (const argv of [
				['--visit', '--dry-run', '--bogus'],
				['--visit', '--dry-run', '--json=1'],
				['--plan', '--json=1'],
				['--plan', 'stray'],
				['--bogus'],
			]) {
				const run = runSkillScript(WAVE_SCRIPT, argv, { cwd: scratch.path })
				expect([argv, run.status]).toStrictEqual([argv, 64])
				expect(run.stderr).toContain('wave: ')
				expect(run.stderr).toContain('usage: wave.ts --visit')
				expect(run.stdout).toBe('')
			}
			expect(runSkillScript(WAVE_SCRIPT, ['--bogus'], { cwd: scratch.path }).stderr).toContain(
				"'--bogus'",
			)
			const equals = runSkillScript(WAVE_SCRIPT, ['--plan', '--catalog=table.md'], {
				cwd: scratch.path,
			})
			expect(equals.status).toBe(2)
			expect(equals.stderr).toContain('no marker-bounded catalog table')
			expect(parseArguments(['--visit', '--from=pin', '--to', 'gates'])).toEqual({
				success: true,
				value: { values: { visit: true, from: 'pin', to: 'gates' }, positionals: [] },
			})
		} finally {
			scratch.destroy()
		}
	})

	it('reports a sweep hit as a reading and keeps the exit at zero', () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-reading-' })
		try {
			scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
			scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
			scratch.write('src/a.ts', '"1.0.0"\n')
			const run = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'pins', '--to', 'pins', '--json'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.json?.steps).toEqual([
				expect.objectContaining({
					step: 'pins',
					exit: 3,
					note: expect.stringContaining('no "Release 1.0.0" commit touched package.json'),
				}),
			])
			expect(run.json?.ruling).toMatchObject({ hits: 1 })
		} finally {
			scratch.destroy()
		}
	})

	it('sweeps a range re-pinned and committed after the release commit, before the visit starts', () => {
		const scratch = createScratch({ prefix: 'orkestrel-wave-repin-' })
		try {
			const options = { cwd: scratch.path, env: { ...process.env, ...WAVE_IDENTITY } }
			scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
			scratch.write('.gitignore', 'node_modules/\n')
			scratch.write(
				'package.json',
				renderPackageManifest({
					name: '@fixture/pkg',
					version: '1.0.0',
					devDependencies: { '@orkestrel/test': '^0.0.31' },
				}),
			)
			scratch.write('tests/src/bin/CLI.test.ts', "const pin = { '@orkestrel/test': '^0.0.31' }\n")
			createRepository(scratch.path)
			trackFiles(scratch.path)
			expect(
				spawnSync('git', ['commit', '--quiet', '--message', 'Release 1.0.0'], options).status,
			).toBe(0)
			scratch.write(
				'package.json',
				renderPackageManifest({
					name: '@fixture/pkg',
					version: '1.0.0',
					devDependencies: { '@orkestrel/test': '^0.0.32' },
				}),
			)
			expect(
				spawnSync('git', ['commit', '--quiet', '--all', '--message', 'Re-pin by hand'], options)
					.status,
			).toBe(0)
			const run = runSkillScript(
				WAVE_SCRIPT,
				['--visit', '--from', 'pins', '--to', 'pins', '--json'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.json?.steps).toEqual([
				expect.objectContaining({
					step: 'pins',
					exit: 3,
					command: expect.stringContaining('--version 1.0.0 --range ^0.0.31'),
					note: expect.stringContaining('moved since the "Release 1.0.0" commit'),
				}),
			])
			expect(run.json?.ruling).toMatchObject({ hits: 1 })
		} finally {
			scratch.destroy()
		}
	})

	describe('the prior ranges', () => {
		it('reads the manifest of the newest commit whose subject is exactly the release of a version', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-released-' })
			try {
				const options = { cwd: scratch.path, env: { ...process.env, ...WAVE_IDENTITY } }
				expect(readReleasedRanges(scratch.path, '1.0.0')).toBeUndefined()
				createRepository(scratch.path)
				for (const { subject, range } of [
					{ subject: 'Release 1.0.0', range: '^1.0.0' },
					{ subject: 'Release 1.0.0', range: '^1.1.0' },
					{ subject: 'Release 1.0.0-rc.1', range: '^1.2.0' },
					{ subject: 'Prepare Release 1.0.0', range: '^1.3.0' },
				]) {
					scratch.write(
						'package.json',
						renderPackageManifest({ name: '@fixture/pkg', dependencies: { left: range } }),
					)
					trackFiles(scratch.path)
					expect(
						spawnSync('git', ['commit', '--quiet', '--message', subject], options).status,
					).toBe(0)
				}
				expect(readReleasedRanges(scratch.path, '1.0.0')).toEqual(
					new Map([['dependencies left', '^1.1.0']]),
				)
				expect(readReleasedRanges(scratch.path, '1.0.0-rc.1')).toEqual(
					new Map([['dependencies left', '^1.2.0']]),
				)
				expect(readReleasedRanges(scratch.path, '2.0.0')).toBeUndefined()
			} finally {
				scratch.destroy()
			}
		})

		it('collects each distinct prior range whose key no longer holds it, in reading order', () => {
			const after = new Map([
				['dependencies a', '^2.0.0'],
				['dependencies b', '^1.0.0'],
				['devDependencies c', '^3.0.0'],
			])
			const released = new Map([
				['dependencies a', '^1.0.0'],
				['dependencies b', '^1.0.0'],
				['devDependencies gone', '^9.0.0'],
			])
			const before = new Map([
				['dependencies a', '^1.5.0'],
				['devDependencies c', '^1.0.0'],
			])
			expect(collectPriorRanges(after, [released, before])).toEqual(['^1.0.0', '^9.0.0', '^1.5.0'])
			expect(collectPriorRanges(after, [before])).toEqual(['^1.5.0', '^1.0.0'])
			expect(collectPriorRanges(after, [after])).toEqual([])
			expect(collectPriorRanges(after, [])).toEqual([])
		})
	})

	describe('the refused sweep', () => {
		it('fails the visit and reports no hit count when the sweep exits other than 0 or 3', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-refused-' })
			try {
				scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
				scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
				scratch.write('.claude/agents/orkestrel.md', 'no table\n')
				scratch.write('src/a.ts', '"1.0.0"\n')
				const run = runSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'pins', '--to', 'pins', '--json'],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(1)
				expect(run.json?.steps).toEqual([expect.objectContaining({ step: 'pins', exit: 64 })])
				expect(run.json?.ruling).not.toHaveProperty('hits')
			} finally {
				scratch.destroy()
			}
		})

		it('reads a pins exit of 3 as a reading and any other nonzero exit as a failure', () => {
			for (const [exit, expected] of [
				[0, false],
				[3, false],
				[64, true],
			] as const) {
				const rows: readonly StepResult[] = [
					{ step: 'pins', command: 'pins', exit, durationMs: 0, note: undefined },
				]
				expect([exit, failed(rows)]).toStrictEqual([exit, expected])
			}
		})
	})

	describe('the failure predicate', () => {
		it('reads a nonzero exit as a failure unless it is superseded, a dry run, or a pins or compare reading', () => {
			for (const [label, rows, expected] of WAVE_FAILURE_ROWS) {
				const steps = rows.map(([step, exit, superseded]): StepResult => ({
					step,
					command: step,
					exit,
					durationMs: 0,
					note: undefined,
					...(superseded ? { superseded: true as const } : {}),
				}))
				expect([label, failed(steps)]).toStrictEqual([label, expected])
			}
		})
	})

	describe('the dirty paths', () => {
		it('reads each entry once and a rename or copy with its original path', () => {
			expect(readDirtyPaths('')).toEqual([])
			expect(readDirtyPaths('?? a.ts\0')).toEqual(['a.ts'])
			expect(readDirtyPaths(' M src/b.ts\0A  c.ts\0')).toEqual(['src/b.ts', 'c.ts'])
			expect(readDirtyPaths('R  new.ts\0M  old name.ts\0?? other.ts\0')).toEqual([
				'new.ts',
				'M  old name.ts',
				'other.ts',
			])
			expect(readDirtyPaths('C  copy.ts\0src.ts\0')).toEqual(['copy.ts', 'src.ts'])
			expect(readDirtyPaths(' R new.ts\0old.ts\0')).toEqual(['new.ts', 'old.ts'])
			expect(readDirtyPaths('?? a\nb.ts\0')).toEqual(['a\nb.ts'])
			expect(readDirtyPaths('?? Copy.ts\0?? Rename.ts\0')).toEqual(['Copy.ts', 'Rename.ts'])
			expect(readDirtyPaths('?? last.ts')).toEqual(['last.ts'])
		})

		it('reads a status of many entries without recursing once per path', () => {
			const paths = readDirtyPaths(buildDirtyStatus(50_000))
			expect(paths).toHaveLength(50_000)
			expect(paths[0]).toBe('src/file0.ts')
			expect(paths.at(-1)).toBe('src/file49999.ts')
		})
	})

	describe('the command rendering', () => {
		it('names the running Node binary as node and joins the arguments', () => {
			expect(renderCommand(process.execPath, ['x.js', '--a'])).toBe('node x.js --a')
			expect(renderCommand('git', ['status', '--porcelain'])).toBe('git status --porcelain')
			expect(renderCommand('git', [])).toBe('git')
		})

		it('renders a visit as one line per step, the ruling, each moved range, and the release row', () => {
			const visit: Visit = {
				target: '/t',
				name: '@fixture/pkg',
				version: '1.0.0',
				steps: [
					{ step: 'pin', command: 'npm install', exit: 0, durationMs: 12, note: 'done' },
					{
						step: 'compare',
						command: 'x',
						exit: undefined,
						durationMs: 0,
						note: undefined,
						journal: 'j.log',
					},
				],
				ruling: { distMoved: true, rangesMoved: false, ranges: ['r1'], hits: 2 },
				row: '| @fixture/pkg | 1.0.0 | bump | reading | round |',
			}
			const lines = renderVisit(visit).split('\n')
			expect(lines[0]).toMatch(/^wave: pin +exit=0 +12 ms {2}npm install {2}\(done\)$/u)
			expect(lines[1]).toMatch(/^wave: compare +exit=dry +0 ms {2}x {2}journal=j\.log$/u)
			expect(lines.slice(2)).toEqual([
				'wave: ruling dist moved, ranges same, 2 self-pin hit(s)',
				'wave: range r1',
				'| @fixture/pkg | 1.0.0 | bump | reading | round |',
				'',
			])
			expect(describeChange(undefined, 'moved', 'same')).toBe('unanswered')
			expect(describeChange(true, 'moved', 'same')).toBe('moved')
			expect(describeChange(false, 'moved', 'same')).toBe('same')
		})
	})

	describe('the audit readings', () => {
		it('reads the release readings out of an audit envelope and refuses one that carries none', () => {
			const envelope =
				'noise\n{"releases":[{"name":"a","range":"^1.0.0","latest":"1.2.0"},{"name":"b"},5,{"name":"c","range":"1.0.0"}]}\n'
			expect(readReleases(envelope)).toEqual([
				{ name: 'a', range: '^1.0.0', latest: '1.2.0' },
				{ name: 'c', range: '1.0.0', latest: undefined },
			])
			expect(readReleases('{"releases":[]}')).toEqual([])
			expect(readReleases('{}')).toBeUndefined()
			expect(readReleases('{"releases":"x"}')).toBeUndefined()
			expect(readReleases('')).toBeUndefined()
		})

		it('names a failure by its envelope, its note, or the tail of its standard error', () => {
			expect(describeFailure(buildSpawnResult(0, '{"note":"n"}', 'e'))).toBeUndefined()
			expect(
				describeFailure(buildSpawnResult(1, '{"error":{"code":"TARGET","message":"m"}}', 'e')),
			).toBe('TARGET: m')
			expect(describeFailure(buildSpawnResult(1, '{"note":"n"}', 'e'))).toBe('n')
			expect(describeFailure(buildSpawnResult(1, '', 'a\nb\n\nc\nd\n'))).toBe('b | c | d')
			expect(describeFailure(buildSpawnResult(1, '{"error":{"code":"X"}}', 'e1\n'))).toBe('e1')
			expect(readVerdict(buildSpawnResult(null))).toEqual({ exit: undefined, note: '' })
			expect(readVerdict(buildSpawnResult(0))).toEqual({ exit: 0, note: undefined })
		})

		it('reads the pin audit exit 1 as the drift the step closes and refuses an audit with no envelope', () => {
			const envelope = '{"releases":[{"name":"a","range":"^1.0.0","latest":"1.2.0"}]}'
			expect(judgePin(buildSpawnResult(0, envelope))).toEqual({
				exit: 0,
				note: '1 release reading(s)',
			})
			expect(judgePin(buildSpawnResult(1, envelope))).toEqual({
				exit: 0,
				note: '1 release reading(s)',
			})
			expect(judgePin(buildSpawnResult(2, envelope, 'bad\n'))).toEqual({ exit: 2, note: 'bad' })
			expect(judgePin(buildSpawnResult(0, ''))).toEqual({
				exit: 2,
				note: 'the audit printed no releases envelope',
			})
			expect(judgePin(buildSpawnResult(3, ''))).toEqual({
				exit: 3,
				note: 'the audit printed no releases envelope',
			})
			expect(judgePin(buildSpawnResult(null, ''))).toMatchObject({ exit: 2 })
		})

		it('reads the offline catalog refusal as a pass and every other overwrite exit by its code', () => {
			const refusal = '{"note":"\'catalog\' does not take --offline"}'
			for (const answer of [
				refusal,
				'{"note":"The catalog step did not complete: the catalog reads upstream and --offline reads none."}',
			])
				expect(judgeOverwrite(buildSpawnResult(1, answer), true)).toEqual({
					exit: 0,
					note: 'offline overwrite skipped the catalog step by design',
				})
			expect(
				judgeOverwrite(
					buildSpawnResult(1, '{"note":"The catalog step did not complete: FETCH: refused."}'),
					true,
				),
			).toEqual({ exit: 1, note: 'The catalog step did not complete: FETCH: refused.' })
			expect(judgeOverwrite(buildSpawnResult(1, '{"note":"other"}'), true)).toEqual({
				exit: 1,
				note: 'other',
			})
			expect(judgeOverwrite(buildSpawnResult(1, refusal), false)).toEqual({
				exit: 1,
				note: expect.any(String),
			})
			expect(judgeOverwrite(buildSpawnResult(0), true)).toEqual({ exit: 0, note: undefined })
			expect(judgeOverwrite(buildSpawnResult(2, refusal), true).exit).toBe(2)
		})

		it('reads the verify audit exit 1 as expected on the scaffold checkout alone', () => {
			const envelope = '{"releases":[]}'
			expect(judgeVerify(buildSpawnResult(1, envelope), true)).toEqual({
				exit: 0,
				note: 'foreign-path findings are expected on the scaffold checkout',
			})
			expect(judgeVerify(buildSpawnResult(1, envelope, 'drift\n'), false)).toEqual({
				exit: 1,
				note: 'drift',
			})
			expect(judgeVerify(buildSpawnResult(0, envelope), false)).toEqual({
				exit: 0,
				note: undefined,
			})
			expect(judgeVerify(buildSpawnResult(2, envelope), true).exit).toBe(2)
			expect(judgeVerify(buildSpawnResult(1, ''), true)).toEqual({
				exit: 1,
				note: 'the audit printed no releases envelope',
			})
			expect(judgeVerify(buildSpawnResult(0, ''), false).exit).toBe(2)
		})

		it('reads the conflict an ERESOLVE install names and nothing from another failure', () => {
			const code = 'npm error code ERESOLVE\n'
			expect(
				extractConflict(
					buildSpawnResult(
						1,
						'',
						`${code}npm error Could not resolve dependency:\nnpm error Conflicting peer dependency: x@1\n`,
					),
				),
			).toBe('Conflicting peer dependency: x@1')
			expect(
				extractConflict(buildSpawnResult(1, '', `${code}npm ERR! Could not resolve dependency:\n`)),
			).toBe('Could not resolve dependency:')
			expect(extractConflict(buildSpawnResult(1, '', code))).toBe(
				'the install could not move a locked peer',
			)
			expect(extractConflict(buildSpawnResult(1, '', 'npm error code E404\n'))).toBeUndefined()
			expect(extractConflict(buildSpawnResult(0, '', 'ERESOLVEX'))).toBeUndefined()
		})
	})

	describe('the manifest ranges', () => {
		it('reads a manifest, the string ranges of its fields, and refuses an absent or unreadable one', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-ranges-' })
			try {
				expect(readManifest(scratch.path)).toBeUndefined()
				scratch.write('package.json', '{ this is not json')
				expect(readManifest(scratch.path)).toBeUndefined()
				scratch.write(
					'package.json',
					JSON.stringify({
						dependencies: { a: '^1.0.0' },
						devDependencies: { b: '~2.0.0', n: 1 },
						peerDependencies: 'x',
					}),
				)
				const manifest = readManifest(scratch.path)
				if (manifest === undefined) throw new Error('The manifest did not read')
				expect([...readRanges(manifest, RANGE_FIELDS)]).toEqual([
					['dependencies a', '^1.0.0'],
					['devDependencies b', '~2.0.0'],
				])
			} finally {
				scratch.destroy()
			}
		})

		it('lists each range the final set added, removed, or changed against the published set, sorted', () => {
			expect(
				compareRanges(
					new Map([
						['dependencies a', '^1.0.0'],
						['dependencies c', '^1.0.0'],
						['dependencies d', '^1.0.0'],
					]),
					new Map([
						['dependencies a', '^1.1.0'],
						['dependencies b', '^1.0.0'],
						['dependencies d', '^1.0.0'],
					]),
				),
			).toEqual([
				'dependencies a ^1.0.0 -> ^1.1.0',
				'dependencies b ^1.0.0 added',
				'dependencies c ^1.0.0 removed',
			])
			expect(compareRanges(new Map(), new Map())).toEqual([])
		})

		it('moves each named dependency to the caret of its latest release, once per name', () => {
			const releases: readonly Release[] = [
				{ name: 'a', range: '^1.0.0', latest: '1.2.0' },
				{ name: 'a', range: '^1.0.0', latest: '1.2.0' },
				{ name: 'b', range: '^1.0.0', latest: undefined },
				{ name: 'c', range: '^1.0.0', latest: '3.0.0' },
			]
			expect(computeRanges({ a: '^1.0.0', b: '^1.0.0', n: 1 }, releases)).toEqual({
				ranges: { a: '^1.2.0', b: '^1.0.0', n: 1 },
				moved: ['a ^1.0.0 -> ^1.2.0'],
			})
			expect(computeRanges({ a: '^1.2.0' }, releases)).toEqual({
				ranges: { a: '^1.2.0' },
				moved: [],
			})
		})

		it('moves only the arm of a disjunctive range in the release major and keeps every other arm', () => {
			expect(moveRange('^4.1.11', '4.1.12')).toBe('^4.1.12')
			expect(moveRange('^4.1.11 || ^5.0.4', '5.0.5')).toBe('^4.1.11 || ^5.0.5')
			expect(moveRange('^6.0.3 || ^7.0.2', '6.0.3')).toBe('^6.0.3 || ^7.0.2')
			expect(moveRange('^6.0.2||~7.0.1', '6.0.3')).toBe('^6.0.3 || ~7.0.1')
			expect(moveRange('^4.1.12 || ^5.0.5', '6.0.0')).toBe('^4.1.12 || ^5.0.5')
			expect(moveRange(undefined, '1.2.0')).toBe('^1.2.0')
			const releases: readonly Release[] = [{ name: 'vitest', range: '^4.1.11', latest: '4.1.12' }]
			expect(computeRanges({ vitest: '^4.1.11 || ^5.0.5' }, releases)).toEqual({
				ranges: { vitest: '^4.1.12 || ^5.0.5' },
				moved: ['vitest ^4.1.11 || ^5.0.5 -> ^4.1.12 || ^5.0.5'],
			})
			expect(computeRanges({ vitest: '^4.1.12 || ^5.0.5' }, releases)).toEqual({
				ranges: { vitest: '^4.1.12 || ^5.0.5' },
				moved: [],
			})
		})

		it('rewrites the manifest only when a range moved', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-write-' })
			try {
				expect(writeRanges(scratch.path, [])).toEqual({ moved: [], kept: [] })
				const original = `{\n  "name": "x",\n  "dependencies": { "a": "^1.2.0" }\n}\n`
				scratch.write('package.json', original)
				const same: readonly Release[] = [{ name: 'a', range: '^1.2.0', latest: '1.2.0' }]
				expect(writeRanges(scratch.path, same)).toEqual({ moved: [], kept: [] })
				expect(scratch.read('package.json')).toBe(original)
				const peer = `{\n  "name": "x",\n  "peerDependencies": { "a": "^1.0.0" }\n}\n`
				scratch.write('package.json', peer)
				const moved: readonly Release[] = [{ name: 'a', range: '^1.0.0', latest: '1.2.0' }]
				expect(writeRanges(scratch.path, moved)).toEqual({
					moved: [],
					kept: ['peer a ^1.0.0 kept, admits 1.2.0'],
				})
				expect(scratch.read('package.json')).toBe(peer)
			} finally {
				scratch.destroy()
			}
		})

		it('moves the runtime and development ranges and keeps a peer range the release satisfies', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-peer-' })
			try {
				scratch.write(
					'package.json',
					JSON.stringify({
						name: '@fixture/capture',
						dependencies: { '@orkestrel/contract': '^0.0.22' },
						peerDependencies: { vite: '^8.3.7' },
						devDependencies: { vite: '^8.3.7' },
					}),
				)
				const releases: readonly Release[] = [
					{ name: '@orkestrel/contract', range: '*', latest: '0.0.23' },
					{ name: 'vite', range: '^8', latest: '8.3.8' },
				]
				expect(writeRanges(scratch.path, releases)).toEqual({
					moved: ['@orkestrel/contract ^0.0.22 -> ^0.0.23', 'vite ^8.3.7 -> ^8.3.8'],
					kept: ['peer vite ^8.3.7 kept, admits 8.3.8'],
				})
				expect(scratch.read('package.json')).toBe(
					`${JSON.stringify(
						{
							name: '@fixture/capture',
							dependencies: { '@orkestrel/contract': '^0.0.23' },
							peerDependencies: { vite: '^8.3.7' },
							devDependencies: { vite: '^8.3.8' },
						},
						null,
						'\t',
					)}\n`,
				)
			} finally {
				scratch.destroy()
			}
		})

		it.each(WAVE_SATISFACTION_CASES)(
			'computes whether %j admits %s',
			(range, version, satisfied) => {
				expect(computeSatisfaction(range, version)).toBe(satisfied)
			},
		)

		it('parses plain versions and the exact, caret, tilde, and disjunctive range forms alone', () => {
			expect(parseVersion('0.0.24')).toEqual([0, 0, 24])
			expect(parseVersion('01.0.0')).toBeUndefined()
			expect(parseVersion('1.0')).toBeUndefined()
			expect(parseRange('^0.0.23')).toEqual([{ floor: [0, 0, 23], ceiling: [0, 0, 24] }])
			expect(parseRange('^0.2.3')).toEqual([{ floor: [0, 2, 3], ceiling: [0, 3, 0] }])
			expect(parseRange('^8.3.7')).toEqual([{ floor: [8, 3, 7], ceiling: [9, 0, 0] }])
			expect(parseRange('~4.1.11')).toEqual([{ floor: [4, 1, 11], ceiling: [4, 2, 0] }])
			expect(parseRange('1.2.3')).toEqual([{ floor: [1, 2, 3], ceiling: [1, 2, 4] }])
			expect(parseRange(' ^4.1.11 || 5.0.5 ')).toEqual([
				{ floor: [4, 1, 11], ceiling: [5, 0, 0] },
				{ floor: [5, 0, 5], ceiling: [5, 0, 6] },
			])
			for (const range of ['*', '^8', '>=8.0.0', '^8.3.7 ||', '8.3.7 - 9.0.0', 'workspace:^1.0.0'])
				expect(parseRange(range)).toBeUndefined()
		})

		it('raises a peer range whose floor fails the served release and keeps every other one', () => {
			expect(
				raisePeer('@orkestrel/database', '^0.0.23', {
					name: '@orkestrel/database',
					range: '*',
					latest: '0.0.24',
				}),
			).toEqual({
				range: '^0.0.24',
				message: 'peer @orkestrel/database ^0.0.23 -> ^0.0.24',
				raised: true,
			})
			expect(raisePeer('vite', '^8.3.7', { name: 'vite', range: '*', latest: '8.3.8' })).toEqual({
				range: '^8.3.7',
				message: 'peer vite ^8.3.7 kept, admits 8.3.8',
				raised: false,
			})
			expect(
				raisePeer('vitest', '~4.1.11 || ^5.0.5', { name: 'vitest', range: '*', latest: '4.2.0' }),
			).toEqual({
				range: '^4.2.0 || ^5.0.5',
				message: 'peer vitest ~4.1.11 || ^5.0.5 -> ^4.2.0 || ^5.0.5',
				raised: true,
			})
			expect(
				raisePeer('vitest', '^4.1.11 || ^5.0.5', { name: 'vitest', range: '*', latest: '4.1.12' })
					.message,
			).toBe('peer vitest ^4.1.11 || ^5.0.5 kept, admits 4.1.12')
			expect(raisePeer('pp', '1.2.3', { name: 'pp', range: '*', latest: '1.2.4' })).toEqual({
				range: '^1.2.4',
				message: 'peer pp 1.2.3 -> ^1.2.4',
				raised: true,
			})
			expect(raisePeer('pp', '>=1.0.0', { name: 'pp', range: '*', latest: '1.2.4' }).message).toBe(
				'peer pp >=1.0.0 kept, unreadable range',
			)
			expect(raisePeer('pp', '*', undefined).message).toBe('peer pp * kept, unreadable range')
			expect(raisePeer('pp', '^1.0.0', undefined).message).toBe(
				'peer pp ^1.0.0 kept, no release reading',
			)
			expect(
				raisePeer('pp', '^1.0.0', { name: 'pp', range: '*', latest: '2.0.0-rc.1' }).message,
			).toBe('peer pp ^1.0.0 kept, unreadable release 2.0.0-rc.1')
			expect(
				raisePeer('pp', '^4.1.11 || ^5.0.5', { name: 'pp', range: '*', latest: '6.0.0' }),
			).toEqual({
				range: '^4.1.11 || ^5.0.5',
				message: 'peer pp ^4.1.11 || ^5.0.5 kept, no arm in the major of 6.0.0',
				raised: false,
			})
			expect(raisePeer('pp', '^1.2.0', { name: 'pp', range: '*', latest: '1.1.0' }).message).toBe(
				'peer pp ^1.2.0 kept, its floor is above 1.1.0',
			)
			expect(raisePeer('pp', '^0.2.0', { name: 'pp', range: '*', latest: '0.1.5' }).message).toBe(
				'peer pp ^0.2.0 kept, its floor is above 0.1.5',
			)
		})

		it('keeps a peer that carries a reading with no release or several arms in the release major', () => {
			expect(raisePeer('pp', '^1.0.0', { name: 'pp', range: '^1', latest: undefined })).toEqual({
				range: '^1.0.0',
				message: 'peer pp ^1.0.0 kept, no eligible release',
				raised: false,
			})
			expect(
				raisePeer('pp', '>=1.0.0', { name: 'pp', range: '^1', latest: undefined }).message,
			).toBe('peer pp >=1.0.0 kept, unreadable range')
			expect(
				raisePeer('pp', '1.2.3 || ^1.5.0', { name: 'pp', range: '^1', latest: '1.3.0' }),
			).toEqual({
				range: '1.2.3 || ^1.5.0',
				message: 'peer pp 1.2.3 || ^1.5.0 kept, several arms in the major of 1.3.0',
				raised: false,
			})
			expect(
				raisePeer('pp', '1.2.3 || ^1.5.0', { name: 'pp', range: '^1', latest: '1.5.2' }).message,
			).toBe('peer pp 1.2.3 || ^1.5.0 kept, admits 1.5.2')
		})

		it('keeps a peer range with several arms in the release major instead of lowering or merging them', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-arms-' })
			try {
				const declared = {
					name: '@fixture/arms',
					peerDependencies: {
						one: '1.2.3 || ^1.5.0',
						zero: '^0.1.0 || ^0.2.0',
						twin: '1.2.3 || 1.2.5',
					},
				}
				scratch.write('package.json', JSON.stringify(declared))
				const releases: readonly Release[] = [
					{ name: 'one', range: '^1', latest: '1.3.0' },
					{ name: 'zero', range: '^0', latest: '0.3.0' },
					{ name: 'twin', range: '^1', latest: '1.2.4' },
				]
				expect(writeRanges(scratch.path, releases)).toEqual({
					moved: [],
					kept: [
						'peer one 1.2.3 || ^1.5.0 kept, several arms in the major of 1.3.0',
						'peer zero ^0.1.0 || ^0.2.0 kept, several arms in the major of 0.3.0',
						'peer twin 1.2.3 || 1.2.5 kept, several arms in the major of 1.2.4',
					],
				})
				expect(readManifest(scratch.path)).toEqual(declared)
			} finally {
				scratch.destroy()
			}
		})

		it('applies a peer-only reading to the peer range alone and never to a dependency range', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-leak-' })
			try {
				const declared = {
					name: '@fixture/leak',
					peerDependencies: { typescript: '^5.0.0', pp: '1.0.0' },
					devDependencies: { typescript: '~5.8.0', pp: '~1.0.0' },
				}
				scratch.write('package.json', JSON.stringify(declared))
				const peers: readonly Release[] = [
					{ name: 'typescript', range: '^5', latest: '5.9.3' },
					{ name: 'pp', range: '^1', latest: '1.0.1' },
				]
				expect(writeRanges(scratch.path, [], peers)).toEqual({
					moved: ['peer pp 1.0.0 -> ^1.0.1'],
					kept: ['peer typescript ^5.0.0 kept, admits 5.9.3'],
				})
				expect(readManifest(scratch.path)).toEqual({
					...declared,
					peerDependencies: { typescript: '^5.0.0', pp: '^1.0.1' },
				})
			} finally {
				scratch.destroy()
			}
		})

		it('keeps a peer whose lookup served no eligible release and names it', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-eligible-' })
			try {
				const declared = { name: '@fixture/eligible', peerDependencies: { pp: '^1.0.0' } }
				scratch.write('package.json', JSON.stringify(declared))
				expect(
					writeRanges(scratch.path, [], [{ name: 'pp', range: '^1', latest: undefined }]),
				).toEqual({ moved: [], kept: ['peer pp ^1.0.0 kept, no eligible release'] })
				expect(writeRanges(scratch.path, [], [])).toEqual({
					moved: [],
					kept: ['peer pp ^1.0.0 kept, no release reading'],
				})
				expect(readManifest(scratch.path)).toEqual(declared)
			} finally {
				scratch.destroy()
			}
		})

		it('raises each failing peer in the manifest from the reading that names it', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-raise-' })
			try {
				scratch.write(
					'package.json',
					JSON.stringify({
						name: '@orkestrel/middleware',
						peerDependencies: {
							'@orkestrel/database': '^0.0.23',
							vite: '^8.3.7',
							vitest: '4.1.11 || ^5.0.5',
							exact: '1.2.3',
							wide: '>=1.0.0',
							count: 1,
						},
						devDependencies: { vite: '^8.3.7', vitest: '^4.1.11' },
					}),
				)
				const releases: readonly Release[] = [
					{ name: 'vite', range: '^8', latest: '8.3.8' },
					{ name: 'vitest', range: '^4', latest: '4.1.12' },
					{ name: '@orkestrel/database', range: '*', latest: '0.0.24' },
					{ name: 'exact', range: '^1', latest: '1.2.4' },
					{ name: 'wide', range: '>=1.0.0', latest: '1.2.4' },
				]
				expect(writeRanges(scratch.path, releases)).toEqual({
					moved: [
						'peer @orkestrel/database ^0.0.23 -> ^0.0.24',
						'peer vitest 4.1.11 || ^5.0.5 -> ^4.1.12 || ^5.0.5',
						'peer exact 1.2.3 -> ^1.2.4',
						'vite ^8.3.7 -> ^8.3.8',
						'vitest ^4.1.11 -> ^4.1.12',
					],
					kept: ['peer vite ^8.3.7 kept, admits 8.3.8', 'peer wide >=1.0.0 kept, unreadable range'],
				})
				expect(readManifest(scratch.path)).toEqual({
					name: '@orkestrel/middleware',
					peerDependencies: {
						'@orkestrel/database': '^0.0.24',
						vite: '^8.3.7',
						vitest: '^4.1.12 || ^5.0.5',
						exact: '^1.2.4',
						wide: '>=1.0.0',
						count: 1,
					},
					devDependencies: { vite: '^8.3.8', vitest: '^4.1.12' },
				})
			} finally {
				scratch.destroy()
			}
		})

		it('looks up each peer-only dependency the audit names in no reading, bounded as a dependency', () => {
			const manifest = {
				peerDependencies: {
					'@orkestrel/database': '^0.0.23',
					vite: '^8.3.7',
					vitest: '^4.1.11 || ^5.0.5',
					exact: '1.2.3',
					tilde: '~2.4.0',
					wide: '>=1.0.0',
					count: 1,
				},
				devDependencies: { vite: '^8.3.7' },
			}
			expect(
				collectPeerLookups(manifest, [{ name: 'vite', range: '^8', latest: '8.3.8' }]),
			).toEqual([
				{ name: '@orkestrel/database', bound: '*' },
				{ name: 'vitest', bound: '^4.1.11 || ^5.0.5' },
				{ name: 'exact', bound: '^1' },
				{ name: 'tilde', bound: '^2' },
			])
			expect(collectPeerLookups({ peerDependencies: 'x' }, [])).toEqual([])
			expect(collectPeerLookups({}, [])).toEqual([])
		})

		it('reads the served release out of a peer lookup, skipping deprecated and post-latest versions', () => {
			const one = JSON.stringify({ version: '0.0.24', 'dist-tags.latest': '0.0.24' })
			expect(readServedVersion(one, '*')).toBe('0.0.24')
			const many = JSON.stringify([
				{ version: '8.3.7', 'dist-tags.latest': '8.3.8' },
				{ version: '8.4.0', 'dist-tags.latest': '8.3.8' },
				{ version: '8.3.9', deprecated: 'broken', 'dist-tags.latest': '8.3.8' },
				{ version: '8.3.8', 'dist-tags.latest': '8.3.8' },
				{ version: '8.5.0-beta.1', 'dist-tags.latest': '8.3.8' },
			])
			expect(readServedVersion(many, '^8')).toBe('8.3.8')
			expect(readServedVersion(many, '^8.3.7 || ^9.0.0')).toBe('8.4.0')
			const behind = JSON.stringify([
				{ version: '4.1.12', 'dist-tags.latest': '5.0.6' },
				{ version: '4.1.11', 'dist-tags.latest': '5.0.6' },
			])
			expect(readServedVersion(behind, '^4')).toBe('4.1.12')
			expect(readServedVersion('', '*')).toBeUndefined()
			expect(readServedVersion('[]', '*')).toBeUndefined()
			expect(
				readServedVersion(JSON.stringify({ version: '1.0.0', deprecated: 'gone' }), '*'),
			).toBeUndefined()
			expect(parseJSONRecords('{ not json')).toEqual([])
			expect(parseJSONRecords('[1, {"a": 2}]')).toEqual([{ a: 2 }])
		})

		it('passes a peer lookup that exited 0, naming the served release or that none is eligible', () => {
			expect(judgeLookup(buildSpawnResult(0, JSON.stringify({ version: '1.0.1' })), '^1')).toEqual({
				exit: 0,
				note: 'serves 1.0.1',
			})
			expect(judgeLookup(buildSpawnResult(0, ''), '^1')).toEqual({
				exit: 0,
				note: 'no eligible release within ^1',
			})
			const deprecated = JSON.stringify([
				{ version: '1.0.0', deprecated: 'broken' },
				{ version: '1.0.1', deprecated: 'broken' },
			])
			expect(judgeLookup(buildSpawnResult(0, deprecated), '^1')).toEqual({
				exit: 0,
				note: 'no eligible release within ^1',
			})
		})

		it('fails a peer lookup that npm refused with its exit and reason', () => {
			expect(judgeLookup(buildSpawnResult(1, '', 'npm error 404 Not Found'), '^1')).toEqual({
				exit: 1,
				note: 'npm error 404 Not Found',
			})
		})
	})

	describe('the pin step', () => {
		it('raises a failing peer-only range from its own lookup, keeps a satisfied peer, and names both', async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-peer-')
			try {
				session.scratch.write(
					'consumer/package.json',
					renderPackageManifest({
						...readInstalledRecord(session.target),
						peerDependencies: { pr: '^1.0.0', pp: '1.0.0' },
						devDependencies: {
							'@orkestrel/scaffold': '1.0.0',
							vt: '^1.0.0',
							bp: '^1.0.0',
							pr: '^1.0.0',
							pp: '~1.0.0',
						},
					}),
				)
				trackFiles(session.target)
				commitFiles(session.target)
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(run.status).toBe(0)
				const steps = run.json?.steps
				if (!isArray(steps)) throw new Error('The visit carries no steps')
				const row = steps.find(
					(step) =>
						isRecord(step) && step.command === 'rewrite audit release ranges to the registry caret',
				)
				if (!isRecord(row) || !isString(row.note) || !isString(row.journal))
					throw new Error('The visit carries no rewrite row')
				expect(row.note).toBe(
					'peer pp 1.0.0 -> ^1.0.1, pr ^1.0.0 -> ^1.0.1; peer pr ^1.0.0 kept, admits 1.0.1',
				)
				expect(readFileSync(row.journal, 'utf8')).toContain('peer pr ^1.0.0 kept, admits 1.0.1')
				expect(steps).toContainEqual(
					expect.objectContaining({
						step: 'pin',
						command: 'npm view pp@^1 version deprecated dist-tags.latest --json',
						exit: 0,
						note: 'serves 1.0.1',
					}),
				)
				expect(
					steps.some(
						(step) => isRecord(step) && isString(step.command) && step.command.includes('view pr@'),
					),
				).toBe(false)
				const written = readInstalledRecord(session.target)
				expect(written.peerDependencies).toEqual({ pr: '^1.0.0', pp: '^1.0.1' })
				expect(written.devDependencies).toEqual({
					'@orkestrel/scaffold': '1.0.0',
					vt: '^1.0.0',
					bp: '^1.0.0',
					pr: '^1.0.1',
					pp: '~1.0.0',
				})
			} finally {
				await session.destroy()
			}
		})

		it('stops before the rewrite and the install when a peer-only lookup exits non-zero', async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-lookup-')
			try {
				const manifest = renderPackageManifest({
					...readInstalledRecord(session.target),
					peerDependencies: { absent: '1.0.0' },
				})
				session.scratch.write('consumer/package.json', manifest)
				trackFiles(session.target)
				commitFiles(session.target)
				const lock = readFileSync(join(session.target, 'package-lock.json'), 'utf8')
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(run.status).toBe(1)
				const steps = run.json?.steps
				if (!isArray(steps)) throw new Error('The visit carries no steps')
				const view = steps.find(
					(step) =>
						isRecord(step) &&
						step.command === 'npm view absent@^1 version deprecated dist-tags.latest --json',
				)
				expect(isRecord(view) && typeof view.exit === 'number' && view.exit !== 0).toBe(true)
				expect(steps.at(-1)).toBe(view)
				expect(
					steps.some(
						(step) =>
							isRecord(step) &&
							(step.command === 'rewrite audit release ranges to the registry caret' ||
								step.command === 'npm install'),
					),
				).toBe(false)
				expect(readFileSync(join(session.target, 'package.json'), 'utf8')).toBe(manifest)
				expect(readFileSync(join(session.target, 'package-lock.json'), 'utf8')).toBe(lock)
			} finally {
				await session.destroy()
			}
		})

		it('looks up no peer-only release offline and keeps that peer as having no release reading', async () => {
			const session = copyWaveSession(WAVE_TEMPLATE.value, 'orkestrel-wave-offline-')
			try {
				session.scratch.write(
					'consumer/package.json',
					renderPackageManifest({
						...readInstalledRecord(session.target),
						peerDependencies: { pr: '^1.0.0', pp: '1.0.0' },
					}),
				)
				trackFiles(session.target)
				commitFiles(session.target)
				const run = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--offline', '--regenerate', '--to', 'pin', '--json'],
					{ cwd: session.target, env: session.environment },
				)
				expect(run.status).toBe(0)
				const steps = run.json?.steps
				if (!isArray(steps)) throw new Error('The visit carries no steps')
				expect(steps).toContainEqual(
					expect.objectContaining({
						step: 'pin',
						command: 'npm view',
						exit: 0,
						note: 'offline: no peer-only lookup for pp',
					}),
				)
				expect(
					steps.some(
						(step) =>
							isRecord(step) && isString(step.command) && step.command.startsWith('npm view '),
					),
				).toBe(false)
				expect(steps).toContainEqual(
					expect.objectContaining({
						command: 'rewrite audit release ranges to the registry caret',
						note: 'pr ^1.0.0 -> ^1.0.1; peer pr ^1.0.0 kept, admits 1.0.1; peer pp 1.0.0 kept, no release reading',
					}),
				)
				expect(readInstalledRecord(session.target).peerDependencies).toEqual({
					pr: '^1.0.0',
					pp: '1.0.0',
				})
			} finally {
				await session.destroy()
			}
		})
	})

	describe('the scaffold executable, the receipt, and the catalog', () => {
		it('prefers the installed scaffold entry and permits an own build only for the scaffold manifest', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-scaffold-' })
			try {
				expect(resolveScaffold(scratch.path)).toEqual([])
				const own = scratch.write('dist/bin/main.js', '')
				expect(resolveScaffold(scratch.path)).toEqual([])
				scratch.write('package.json', '{"name":"@fixture/tool"}')
				expect(resolveScaffold(scratch.path)).toEqual([])
				scratch.write('package.json', '{"name":"@orkestrel/scaffold"}')
				expect(resolveScaffold(scratch.path).map((path) => normalizeSlashes(path))).toEqual(
					[process.execPath, own].map((path) => normalizeSlashes(path)),
				)
				const installed = scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
				expect(resolveScaffold(scratch.path).map((path) => normalizeSlashes(path))).toEqual(
					[process.execPath, installed].map((path) => normalizeSlashes(path)),
				)
			} finally {
				scratch.destroy()
			}
		})

		it('reads the overwrite receipt and refuses one that is absent, unreadable, or short a field', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-receipt-' })
			try {
				expect(readReceipt(scratch.path)).toBeUndefined()
				const receipt = {
					head: 'abc',
					version: '1.0.0',
					offline: false,
					written: ['a'],
					removed: [],
				}
				scratch.write('tmp/units/wave/overwrite.json', JSON.stringify(receipt))
				expect(readReceipt(scratch.path)).toEqual(receipt)
				for (const bad of [
					'not json',
					'[]',
					JSON.stringify({ ...receipt, head: 1 }),
					JSON.stringify({ ...receipt, version: undefined }),
					JSON.stringify({ ...receipt, offline: 'no' }),
					JSON.stringify({ ...receipt, written: 'a' }),
					JSON.stringify({ ...receipt, written: [1] }),
					JSON.stringify({ ...receipt, removed: [null] }),
				]) {
					scratch.write('tmp/units/wave/overwrite.json', bad)
					expect([bad, readReceipt(scratch.path)]).toStrictEqual([bad, undefined])
				}
			} finally {
				scratch.destroy()
			}
		})

		it('reads the catalog table by layer in numeric order and refuses a file with no table', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-catalog-' })
			try {
				expect(readLayers(join(scratch.path, 'absent.md'))).toBeUndefined()
				const bare = scratch.write('bare.md', '| `@orkestrel/a` | `1.0.0` | L0 | |\n')
				expect(readLayers(bare)).toBeUndefined()
				const table = scratch.write(
					'table.md',
					[
						'<!-- orkestrel:catalog -->',
						'| `@orkestrel/b` | `1.0.0` | L10 | x |',
						'| `@orkestrel/a` | `0.1.0` | L2 | |',
						'| `@orkestrel/c` | `0.2.0` | L2 | |',
						'| not a row |',
						'<!-- /orkestrel:catalog -->',
						'| `@orkestrel/d` | `0.3.0` | L0 | |',
					].join('\n'),
				)
				const layers = readLayers(table)
				expect([...(layers ?? [])]).toEqual([
					['L2', ['@orkestrel/a 0.1.0', '@orkestrel/c 0.2.0']],
					['L10', ['@orkestrel/b 1.0.0']],
				])
			} finally {
				scratch.destroy()
			}
		})

		it('keeps a wave path inside the target, off links, and under directories', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-path-' })
			try {
				expect(() => {
					validateWavePath(scratch.path, join(scratch.path, 'tmp', 'units', 'wave', 'x.log'))
				}).not.toThrow()
				expect(() => {
					validateWavePath(scratch.path, scratch.path)
				}).not.toThrow()
				expect(() => {
					validateWavePath(scratch.path, join(scratch.path, '..', 'outside'))
				}).toThrow('unsafe wave path')
				expect(() => {
					validateWavePath(scratch.path, join(scratch.path, '..'))
				}).toThrow('resolves outside')
				const file = scratch.write('file.txt', 'x')
				expect(() => {
					validateWavePath(scratch.path, join(file, 'child'))
				}).toThrow('is not a directory')
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the copied helpers', () => {
		it('reads the last JSON object line and a whole document, and typed members', () => {
			expect(parseJSONLine('noise\n{"a":1,"b":"x"}\n\n')).toEqual({ a: 1, b: 'x' })
			expect(parseJSONLine('{"a":1}\n[1]\n')).toBeUndefined()
			expect(parseJSONLine('')).toBeUndefined()
			const formatted = '{\n\t"name": "@fixture/pkg",\n\t"version": "1.0.0"\n}\n'
			expect(parseJSONRecord(formatted)).toEqual({ name: '@fixture/pkg', version: '1.0.0' })
			expect(parseJSONLine(formatted)).toBeUndefined()
			expect(parseJSONRecord('[1]')).toBeUndefined()
			expect(parseJSONRecord('not json')).toBeUndefined()
			expect(parseJSONRecord('')).toBeUndefined()
			expect(readString({ b: 'x' }, 'b')).toBe('x')
			expect(readString({ b: 1 }, 'b')).toBeUndefined()
			expect(readString(undefined, 'b')).toBeUndefined()
			expect(normalizeSlashes('a\\b\\c.ts')).toBe('a/b/c.ts')
			expect(normalizeSlashes('a/b')).toBe('a/b')
			expect(isScriptRecord({})).toBe(true)
			expect(isScriptRecord(Object.create(null))).toBe(true)
			expect(isScriptRecord(null)).toBe(false)
			expect(isScriptRecord([])).toBe(false)
			expect(isScriptRecord('record')).toBe(false)
		})

		it('matches the local specs, collects nested specs, and names the local ones by path', () => {
			for (const spec of [
				'file:../other',
				'link:../other',
				'./peer',
				'../up',
				'/abs',
				'C:/x',
				'a.tgz',
			]) {
				expect([spec, matchesLocalSpec(spec)]).toStrictEqual([spec, true])
			}
			for (const spec of [
				'^1.0.0',
				'npm:other@^1.0.0',
				'owner/other.tgz',
				'github:orkestrel/other',
				'',
			]) {
				expect([spec, matchesLocalSpec(spec)]).toStrictEqual([spec, false])
			}
			expect(collectSpecs('overrides', { a: { b: 'file:../other' }, c: '^1.0.0' })).toEqual([
				['overrides.a.b', 'file:../other'],
				['overrides.c', '^1.0.0'],
			])
			expect(collectSpecs('overrides', { a: null, b: ['file:../other'], c: 1 })).toEqual([])
			expect(
				scanLocalSpecs({
					dependencies: { local: 'file:../dependency', remote: '^1.0.0' },
					overrides: { a: { b: 'file:../override' } },
				}),
			).toEqual([
				['dependencies.local', 'file:../dependency'],
				['overrides.a.b', 'file:../override'],
			])
			expect(scanLocalSpecs({})).toEqual([])
		})

		it('removes a nested tree, preserves its sibling, and accepts a missing tree', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-removal-' })
			try {
				scratch.write('owned/deep/file.txt', 'remove')
				scratch.write('sibling/file.txt', 'keep')
				const owned = scratch.ensure('owned')
				removeTree(owned)
				expect(scratch.has('owned')).toBe(false)
				expect(scratch.read('sibling/file.txt')).toBe('keep')
				removeTree(owned)
				expect(scratch.has('owned')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('resolves an npm command that answers', () => {
			const npm = resolveNpm()
			expect(npm.prefix.length === 0 || existsSync(npm.prefix[0] ?? '')).toBe(true)
			const result = runNpm(['--version'])
			expect(result.status).toBe(0)
			expect(/^\d+\.\d+\.\d+/u.test(result.stdout.trim())).toBe(true)
		})
	})

	describe('the gate receipt integration', () => {
		it('resolves the sibling receipt script and interprets hit, dirty, partial, and failure sidecars', () => {
			expect(basename(RECEIPT)).toBe('receipt.ts')
			expect(existsSync(RECEIPT)).toBe(true)
			const scratch = createScratch({ prefix: 'orkestrel-wave-verdict-' })
			try {
				const target = scratch.ensure('repo')
				const key = 'a'.repeat(64)
				const commit = 'b'.repeat(40)
				const cleanSidecar = scratch.write(
					'repo/tmp/clean.json',
					JSON.stringify({ reused: true, key, commit, dirty: false, segments: [] }),
				)
				expect(readGateVerdict(buildSpawnResult(0), cleanSidecar, target)).toStrictEqual({
					exit: 0,
					note: `reused receipt ${key.slice(0, 12)} (commit ${commit.slice(0, 12)})`,
					reused: true,
					keys: [key],
				})
				const dirtySidecar = scratch.write(
					'repo/tmp/dirty.json',
					JSON.stringify({ reused: true, key, commit, dirty: true, segments: [] }),
				)
				expect(readGateVerdict(buildSpawnResult(0), dirtySidecar, target)).toStrictEqual({
					exit: 0,
					note: `reused receipt ${key.slice(0, 12)} (commit dirty)`,
					reused: true,
					keys: [key],
				})
				const unbornSidecar = scratch.write(
					'repo/tmp/unborn.json',
					JSON.stringify({ reused: true, key, dirty: false, segments: [] }),
				)
				expect(readGateVerdict(buildSpawnResult(0), unbornSidecar, target)).toStrictEqual({
					exit: 0,
					note: `reused receipt ${key.slice(0, 12)} (commit none)`,
					reused: true,
					keys: [key],
				})
				const keyOne = '1'.repeat(64)
				const keyTwo = '2'.repeat(64)
				const keyThree = '3'.repeat(64)
				const commitA = '4'.repeat(40)
				const commitB = '5'.repeat(40)
				const singleLeafSidecar = scratch.write(
					'repo/tmp/single-leaf.json',
					JSON.stringify({
						reused: true,
						key: '0'.repeat(64),
						commit: commitB,
						dirty: true,
						segments: [
							{
								gate: 'check',
								outcome: 'hit',
								key: keyOne,
								receipt: { commit: commitA, dirty: false },
							},
						],
					}),
				)
				expect(readGateVerdict(buildSpawnResult(0), singleLeafSidecar, target)).toStrictEqual({
					exit: 0,
					note: `reused receipt ${keyOne.slice(0, 12)} (commit ${commitA.slice(0, 12)})`,
					reused: true,
					keys: [keyOne],
				})
				const compositeSameSidecar = scratch.write(
					'repo/tmp/composite-same.json',
					JSON.stringify({
						reused: true,
						key: '0'.repeat(64),
						commit: commitB,
						dirty: true,
						segments: [
							{
								gate: 'check:root',
								outcome: 'hit',
								key: keyOne,
								receipt: { commit: commitA, dirty: false },
							},
							{
								gate: 'check:skills',
								outcome: 'hit',
								key: keyTwo,
								receipt: { commit: commitA, dirty: false },
							},
						],
					}),
				)
				expect(readGateVerdict(buildSpawnResult(0), compositeSameSidecar, target)).toStrictEqual({
					exit: 0,
					note: `reused 2 receipts (commit ${commitA.slice(0, 12)})`,
					reused: true,
					keys: [keyOne, keyTwo],
				})
				const compositeDirtySidecar = scratch.write(
					'repo/tmp/composite-dirty.json',
					JSON.stringify({
						reused: true,
						key: '0'.repeat(64),
						commit: commitA,
						dirty: false,
						segments: [
							{
								gate: 'check:root',
								outcome: 'hit',
								key: keyOne,
								receipt: { commit: commitA, dirty: true },
							},
							{
								gate: 'check:skills',
								outcome: 'hit',
								key: keyTwo,
								receipt: { commit: commitB, dirty: true },
							},
						],
					}),
				)
				expect(readGateVerdict(buildSpawnResult(0), compositeDirtySidecar, target)).toStrictEqual({
					exit: 0,
					note: 'reused 2 receipts (commit dirty)',
					reused: true,
					keys: [keyOne, keyTwo],
				})
				const compositeMixedSidecar = scratch.write(
					'repo/tmp/composite-mixed.json',
					JSON.stringify({
						reused: true,
						key: '0'.repeat(64),
						segments: [
							{
								gate: 'check:root',
								outcome: 'hit',
								key: keyOne,
								receipt: { commit: commitA, dirty: false },
							},
							{
								gate: 'check:src',
								outcome: 'hit',
								key: keyTwo,
								receipt: { commit: commitB, dirty: true },
							},
							{
								gate: 'check:skills',
								outcome: 'hit',
								key: keyThree,
								receipt: { dirty: false },
							},
						],
					}),
				)
				expect(readGateVerdict(buildSpawnResult(0), compositeMixedSidecar, target)).toStrictEqual({
					exit: 0,
					note: `reused 3 receipts (commits ${commitA.slice(0, 12)}, dirty, none)`,
					reused: true,
					keys: [keyOne, keyTwo, keyThree],
				})
				const nonEmptyNoHitKeySidecar = scratch.write(
					'repo/tmp/non-empty-no-keys.json',
					JSON.stringify({
						reused: true,
						key: '0'.repeat(64),
						segments: [{ gate: 'check', outcome: 'hit' }],
					}),
				)
				expect(readGateVerdict(buildSpawnResult(0), nonEmptyNoHitKeySidecar, target)).toStrictEqual(
					{
						exit: 0,
						note: undefined,
					},
				)
				const partialSidecar = scratch.write(
					'repo/tmp/partial.json',
					JSON.stringify({
						reused: false,
						key,
						segments: [
							{ gate: 'test:a', outcome: 'hit' },
							{ gate: 'test:b', outcome: 'hit' },
							{ gate: 'test:c', outcome: 'miss' },
						],
					}),
				)
				expect(readGateVerdict(buildSpawnResult(0), partialSidecar, target)).toStrictEqual({
					exit: 0,
					note: 'reused 2/3 segments',
				})
				expect(
					readGateVerdict(buildSpawnResult(1, '', 'boom\n'), partialSidecar, target),
				).toStrictEqual({
					exit: 1,
					note: 'boom; reused 2/3 segments',
				})
				const missSidecar = scratch.write(
					'repo/tmp/miss.json',
					JSON.stringify({ reused: false, segments: [{ gate: 'check', outcome: 'miss' }] }),
				)
				expect(readGateVerdict(buildSpawnResult(0), missSidecar, target)).toStrictEqual({
					exit: 0,
					note: undefined,
				})
				expect(
					readGateVerdict(buildSpawnResult(0), join(target, 'tmp', 'absent.json'), target),
				).toStrictEqual({ exit: 0, note: undefined })
				const outside = scratch.write('outside.json', JSON.stringify({ reused: true, key }))
				expect(readGateReport(outside, target).error).toContain('unsafe wave path')
				expect(readGateVerdict(buildSpawnResult(0), outside, target).exit).toBe(1)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses --plan with --fresh and exits 64', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-plan-fresh-' })
			try {
				const refused = runSkillScript(WAVE_SCRIPT, ['--plan', '--fresh'], { cwd: scratch.path })
				expect(refused.status).toBe(64)
				expect(refused.stderr).toContain('--fresh requires --visit, not --plan')
			} finally {
				scratch.destroy()
			}
		})

		it('marks non-build gates as fresh in --visit --dry-run --fresh --json', () => {
			const scratch = createScratch({ prefix: 'orkestrel-wave-dry-fresh-' })
			try {
				scratch.write('package.json', '{"name":"@fixture/pkg","version":"1.0.0"}')
				scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
				const run = runSkillScript(
					WAVE_SCRIPT,
					['--visit', '--dry-run', '--fresh', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(0)
				const steps = run.json?.steps
				if (!isArray(steps)) throw new Error('Expected gate steps in dry-run JSON')
				expect(
					steps.map((entry) =>
						isRecord(entry) ? [entry.command, entry.note] : [undefined, undefined],
					),
				).toStrictEqual([
					['npm run format:check', 'dry run (fresh)'],
					['npm run lint:check', 'dry run (fresh)'],
					['npm run check', 'dry run (fresh)'],
					['npm run build', 'dry run'],
					['npm run test', 'dry run (fresh)'],
				])
			} finally {
				scratch.destroy()
			}
		})

		it('reuses non-build receipts, keeps build fresh, preserves pins, honors --fresh, and invalidates on mid-visit edits', async () => {
			mkdirSync(join(WORKSPACE_ROOT, 'tmp', 'units'), { recursive: true })
			const scratch = createScratch({
				parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
				prefix: 'orkestrel-wave-receipts-',
			})
			try {
				scratch.write('.gitignore', 'tmp/\nnode_modules/\ndist/\n')
				scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
				scratch.write(
					'node_modules/.package-lock.json',
					JSON.stringify({ lockfileVersion: 3, packages: {} }),
				)
				scratch.write('src/input.txt', 'initial\n')
				scratch.write(
					'tests/guides.test.ts',
					[
						"const fs = require('node:fs')",
						"const val = fs.readFileSync('src/input.txt', 'utf8').trim()",
						"fs.appendFileSync('tmp/guide-runs.log', val + '\\n')",
						"process.stderr.write('guide stderr line\\n')",
					].join('\n'),
				)
				scratch.write(
					'lint.js',
					"process.stderr.write('lint stderr line\\n')\nrequire('node:fs').appendFileSync('tmp/lint-runs.log', 'lint\\n')\n",
				)
				scratch.write(
					'build.js',
					[
						"const fs = require('node:fs')",
						"fs.mkdirSync('dist', { recursive: true })",
						"fs.writeFileSync('dist/out.txt', 'built:artifact\\n')",
						"fs.appendFileSync('tmp/build-runs.log', 'build\\n')",
					].join('\n'),
				)
				scratch.write(
					'test-two.js',
					"require('node:fs').appendFileSync('tmp/test-two-runs.log', 'two\\n')\n",
				)
				scratch.write(
					'package.json',
					renderPackageManifest({
						name: '@fixture/wave-receipts',
						version: '1.0.0',
						scripts: {
							'format:check': 'node tests/guides.test.ts',
							'lint:check': 'node lint.js',
							check: 'node tests/guides.test.ts',
							build: 'node build.js',
							test: 'npm run test:one && npm run test:two',
							'test:one': 'node tests/guides.test.ts',
							'test:two': 'node test-two.js',
						},
					}),
				)
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const head = spawnSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
				}).stdout.trim()
				// Seed dist/out.txt matching build.js so build output stays constant across gate visits.
				scratch.write('dist/out.txt', 'built:artifact\n')
				const env = { ...WAVE_IDENTITY, ORKESTREL_RECEIPT_CACHE: 'on' }

				// Visit 1: warms receipts for format:check, check, and test:one; build runs directly.
				const first = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect({ status: first.status, stderr: first.stderr }).toMatchObject({ status: 0 })
				expect(first.stderr).toContain('wave: [gates] guide stderr line')
				expect(first.stderr).toContain('wave: [gates] lint stderr line')
				expect(scratch.read('tmp/guide-runs.log')).toBe('initial\ninitial\ninitial\n')
				expect(scratch.read('tmp/lint-runs.log')).toBe('lint\n')
				expect(scratch.read('tmp/build-runs.log')).toBe('build\n')
				expect(scratch.read('tmp/test-two-runs.log')).toBe('two\n')
				if (!isArray(first.json?.steps)) throw new Error('Expected Visit 1 steps')
				expect(
					first.json.steps.map((row) => (isRecord(row) ? row.command : undefined)),
				).toStrictEqual([
					'npm run format:check',
					'npm run lint:check',
					'npm run check',
					'npm run build',
					'npm run test',
				])

				// Visit 2: reuses format:check and check receipts, keeps build fresh directly, and reports partial hit on test.
				const second = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect({ status: second.status, stderr: second.stderr }).toMatchObject({ status: 0 })
				// Only test:two ran for test, and lint:check ran uncacheable; tests/guides.test.ts stayed cached across all 3 gates.
				expect(scratch.read('tmp/guide-runs.log')).toBe('initial\ninitial\ninitial\n')
				expect(scratch.read('tmp/lint-runs.log')).toBe('lint\nlint\n')
				expect(scratch.read('tmp/build-runs.log')).toBe('build\nbuild\n')
				expect(scratch.read('tmp/test-two-runs.log')).toBe('two\ntwo\n')
				expect(second.stderr).toContain('wave: [gates] lint stderr line')
				if (!isArray(second.json?.steps)) throw new Error('Expected Visit 2 steps')
				const secondRows = second.json.steps
				const formatRow = secondRows[0]
				const checkRow = secondRows[2]
				const buildRow = secondRows[3]
				const testRow = secondRows[4]
				if (
					!isRecord(formatRow) ||
					!isRecord(checkRow) ||
					!isRecord(buildRow) ||
					!isRecord(testRow) ||
					!isString(formatRow.journal) ||
					!isString(buildRow.journal)
				) {
					throw new Error('Expected structured Visit 2 gate rows')
				}
				expect(formatRow.command).toBe('npm run format:check')
				expect(formatRow.reused).toBe(true)
				const formatKeys = formatRow.keys
				if (!isArray(formatKeys) || !isString(formatKeys[0])) {
					throw new Error('Expected Visit 2 formatRow keys')
				}
				expect(formatKeys).toHaveLength(1)
				expect(formatKeys[0]).toMatch(/^[0-9a-f]{64}$/u)
				expect(formatRow.note).toBe(
					`reused receipt ${formatKeys[0].slice(0, 12)} (commit ${head.slice(0, 12)})`,
				)
				expect(readFileSync(formatRow.journal, 'utf8')).toContain(
					'command: npm run format:check\nexit: 0\nstdout:',
				)
				expect(checkRow.reused).toBe(true)
				expect(buildRow.command).toBe('npm run build')
				expect(buildRow.reused).toBeUndefined()
				expect(buildRow.keys).toBeUndefined()
				expect(existsSync(join(dirname(buildRow.journal), '.receipts', 'build.json'))).toBe(false)
				expect(testRow.reused).toBeUndefined()
				expect(testRow.note).toBe('reused 1/2 segments')

				// Visit 3: --fresh skips stored receipts and runs every gate live.
				const freshVisit = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--fresh', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect({ status: freshVisit.status, stderr: freshVisit.stderr }).toMatchObject({
					status: 0,
				})
				expect(scratch.read('tmp/guide-runs.log')).toBe(
					'initial\ninitial\ninitial\ninitial\ninitial\ninitial\n',
				)
				expect(scratch.read('tmp/build-runs.log')).toBe('build\nbuild\nbuild\n')
				if (!isArray(freshVisit.json?.steps)) throw new Error('Expected Visit 3 steps')
				for (const row of freshVisit.json.steps) {
					expect(isRecord(row) ? row.reused : 'unexpected').toBeUndefined()
				}

				// Visit 4: mid-visit edit invalidates stored receipts, then Visit 5 reuses the dirty receipt.
				scratch.write('src/input.txt', 'edited\n')
				const invalidated = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect({ status: invalidated.status, stderr: invalidated.stderr }).toMatchObject({
					status: 0,
				})
				expect(scratch.read('tmp/guide-runs.log')).toBe(
					'initial\ninitial\ninitial\ninitial\ninitial\ninitial\nedited\nedited\nedited\n',
				)
				if (!isArray(invalidated.json?.steps)) throw new Error('Expected Visit 4 steps')
				expect(
					isRecord(invalidated.json.steps[0]) ? invalidated.json.steps[0].reused : 'unexpected',
				).toBeUndefined()

				const dirtyReuse = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect({ status: dirtyReuse.status, stderr: dirtyReuse.stderr }).toMatchObject({
					status: 0,
				})
				expect(scratch.read('tmp/guide-runs.log')).toBe(
					'initial\ninitial\ninitial\ninitial\ninitial\ninitial\nedited\nedited\nedited\n',
				)
				if (!isArray(dirtyReuse.json?.steps)) throw new Error('Expected Visit 5 steps')
				const dirtyFormatRow = dirtyReuse.json.steps[0]
				if (!isRecord(dirtyFormatRow)) throw new Error('Expected Visit 5 format row')
				expect(dirtyFormatRow.reused).toBe(true)
				const dirtyKeys = dirtyFormatRow.keys
				if (!isArray(dirtyKeys) || !isString(dirtyKeys[0])) {
					throw new Error('Expected Visit 5 dirtyFormatRow keys')
				}
				expect(dirtyKeys).toHaveLength(1)
				expect(dirtyFormatRow.note).toBe(
					`reused receipt ${dirtyKeys[0].slice(0, 12)} (commit dirty)`,
				)
			} finally {
				scratch.destroy()
			}
		}, 90_000)

		it('reports real stored leaf keys and clean commit provenance for composite full hits across doc commits and dirty trees', async () => {
			mkdirSync(join(WORKSPACE_ROOT, 'tmp', 'units'), { recursive: true })
			const scratch = createScratch({
				parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
				prefix: 'orkestrel-wave-composite-',
			})
			try {
				scratch.write('.gitignore', 'tmp/\nnode_modules/\ndist/\n')
				scratch.write('node_modules/@orkestrel/scaffold/dist/bin/main.js', '')
				scratch.write(
					'node_modules/.package-lock.json',
					JSON.stringify({
						lockfileVersion: 3,
						packages: { '': { version: '1.0.0' }, 'node_modules/typescript': { version: '1.0.0' } },
					}),
				)
				scratch.write(
					'node_modules/typescript/package.json',
					JSON.stringify({
						name: 'typescript',
						version: '1.0.0',
						type: 'module',
						bin: { tsc: 'bin/tsc.mjs' },
					}),
				)
				scratch.write(
					'node_modules/typescript/bin/tsc.mjs',
					"import { appendFileSync, mkdirSync } from 'node:fs'\nmkdirSync('tmp', { recursive: true })\nappendFileSync('tmp/tsc-runs.log', `${process.argv.slice(2).join(' ')}\\n`)\n",
				)
				scratch.write('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true } }))
				scratch.write(
					'configs/agents/tsconfig.skills.json',
					JSON.stringify({ extends: '../../tsconfig.json' }),
				)
				scratch.write('src/index.ts', 'export const value = 1\n')
				scratch.write('.agents/skills/demo/scripts/helper.ts', 'export const helper = 1\n')
				scratch.write('guides/intro.md', '# Guide\n')
				scratch.write('noop.js', 'process.exitCode = 0\n')
				scratch.write(
					'package.json',
					renderPackageManifest({
						name: '@fixture/wave-composite',
						version: '1.0.0',
						scripts: {
							'format:check': 'node noop.js',
							'lint:check': 'node noop.js',
							check: 'npm run check:root && npm run check:skills',
							'check:root': 'tsc --noEmit --project tsconfig.json',
							'check:skills': 'tsc --noEmit --project configs/agents/tsconfig.skills.json',
							build: 'node noop.js',
							test: 'node noop.js',
						},
					}),
				)
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commitA = spawnSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
				}).stdout.trim()
				const env = { ...WAVE_IDENTITY, ORKESTREL_RECEIPT_CACHE: 'on' }

				const first = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect({ status: first.status, stderr: first.stderr }).toMatchObject({ status: 0 })
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(2)

				// Commit an excluded guide edit at B and add an uncommitted guide edit to dirty the tree.
				scratch.write('guides/intro.md', '# Commit B guide\n')
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commitB = spawnSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
				}).stdout.trim()
				expect(commitB).not.toBe(commitA)
				scratch.write('guides/intro.md', '# Dirty guide\n')

				const second = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect({ status: second.status, stderr: second.stderr }).toMatchObject({ status: 0 })
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(2)
				if (!isArray(second.json?.steps)) throw new Error('Expected Visit 2 steps')
				const checkRow = second.json.steps[2]
				if (!isRecord(checkRow) || !isString(checkRow.journal) || !isArray(checkRow.keys)) {
					throw new Error('Expected structured composite checkRow')
				}
				const sidecar = parseJSONRecord(
					readFileSync(join(dirname(checkRow.journal), '.receipts', 'check.json'), 'utf8'),
				)
				const syntheticKey = readString(sidecar, 'key')
				expect(syntheticKey).toMatch(/^[0-9a-f]{64}$/u)
				expect(
					existsSync(join(scratch.path, 'tmp', 'receipts', 'v1', `${String(syntheticKey)}.json`)),
				).toBe(false)
				expect(checkRow.reused).toBe(true)
				expect(checkRow.keys).toHaveLength(2)
				for (const leafKey of checkRow.keys) {
					if (!isString(leafKey)) throw new Error('Expected string leaf key')
					expect(leafKey).not.toBe(syntheticKey)
					expect(existsSync(join(scratch.path, 'tmp', 'receipts', 'v1', `${leafKey}.json`))).toBe(
						true,
					)
				}
				expect(checkRow.note).toBe(`reused 2 receipts (commit ${commitA.slice(0, 12)})`)

				// Dirty src/index.ts so check:root stores a dirty leaf while check:skills keeps clean A.
				scratch.write('src/index.ts', 'export const value = 2\n')
				const third = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect(third.status).toBe(0)
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(3)

				const fourth = await spawnSkillScript(
					WAVE_SCRIPT,
					['--visit', '--from', 'gates', '--to', 'gates', '--json'],
					{ cwd: scratch.path, env },
				)
				expect(fourth.status).toBe(0)
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(3)
				if (!isArray(fourth.json?.steps)) throw new Error('Expected Visit 4 steps')
				const mixedRow = fourth.json.steps[2]
				if (!isRecord(mixedRow) || !isArray(mixedRow.keys)) {
					throw new Error('Expected structured mixed checkRow')
				}
				expect(mixedRow.reused).toBe(true)
				expect(mixedRow.keys).toHaveLength(2)
				for (const leafKey of mixedRow.keys) {
					if (!isString(leafKey)) throw new Error('Expected string leaf key')
					expect(existsSync(join(scratch.path, 'tmp', 'receipts', 'v1', `${leafKey}.json`))).toBe(
						true,
					)
				}
				expect(mixedRow.note).toBe(`reused 2 receipts (commits dirty, ${commitA.slice(0, 12)})`)
			} finally {
				scratch.destroy()
			}
		}, 90_000)

		it('executes gates directly without receipt wrapping when runner npm requires a shell', async () => {
			mkdirSync(join(WORKSPACE_ROOT, 'tmp', 'units'), { recursive: true })
			const scratch = createScratch({
				parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
				prefix: 'orkestrel-wave-shell-fallback-',
			})
			try {
				scratch.write('.gitignore', 'tmp/\n')
				scratch.write(
					'check.js',
					"const fs = require('node:fs'); fs.mkdirSync('tmp', { recursive: true }); fs.appendFileSync('tmp/shell-gate.log', 'ran\\n');\n",
				)
				scratch.write(
					'package.json',
					renderPackageManifest({
						name: '@fixture/wave-shell',
						version: '1.0.0',
						scripts: { check: 'node check.js' },
					}),
				)
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const journalDirectory = join(scratch.path, 'tmp', 'units', 'wave', 'shell-fallback')
				const runner: Runner = {
					target: scratch.path,
					dry: false,
					offline: false,
					regenerate: false,
					fresh: false,
					npm: { file: 'npm', prefix: [], shell: true },
					directory: journalDirectory,
					steps: [],
				}
				const first = await runGate(runner, 'check')
				const second = await runGate(runner, 'check')
				expect(first?.status).toBe(0)
				expect(second?.status).toBe(0)
				expect(scratch.read('tmp/shell-gate.log')).toBe('ran\nran\n')
				expect(existsSync(join(journalDirectory, '.receipts'))).toBe(false)
				expect(runner.steps).toHaveLength(2)
				expect(runner.steps[0]).toMatchObject({
					step: 'gates',
					command: 'npm run check',
					exit: 0,
				})
				expect(runner.steps[0]?.reused).toBeUndefined()
				expect(runner.steps[0]?.keys).toBeUndefined()
			} finally {
				scratch.destroy()
			}
		}, 60_000)
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(WAVE_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
