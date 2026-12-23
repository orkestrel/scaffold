import type {
	Entry,
	HeavyState,
	LaneSpan,
	Limits,
	Measure,
	Member,
	Outcome,
} from '../../../../../.agents/skills/orkestrel-parallel/scripts/lane.ts'
import { spawn, spawnSync } from 'node:child_process'
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	realpathSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs'
import { constants, getPriority, hostname, tmpdir, userInfo } from 'node:os'
import { randomUUID } from 'node:crypto'
import { basename, dirname, join } from 'node:path'
import { describe, expect, it, onTestFinished } from 'vitest'
import { captureError, createRecorder, waitForCondition, waitForDelay } from '@orkestrel/test'
import { createScratch } from '@orkestrel/test/server'
import {
	BOARD_SCRIPT,
	LAUNCH_SCRIPT,
	LANE_SCRIPT,
	createCommittedRepository,
	createRepository,
	denyDirectoryRead,
	governLaneReplayArrivals,
	renderLaneZombie,
	readLaneReplayArrivals,
	readProcessPriority,
	renderLaneFixture,
	renderLaneFlags,
	renderLanePublisher,
	renderLaneResolver,
	replayLaneHistory,
	runSkillScript,
	startLaneBench,
	WORKSPACE_ROOT,
	runFlagRefusals,
	writeBoardRecord,
} from '../../../../setupServer.js'
import {
	BATON_GRACE_MS,
	BOARD_CATEGORIES,
	BOARD_DIRECTORY,
	BOARD_MESSAGES_DIRECTORY,
	BOARD_PROTOCOL,
	BOARD_SEQUENCE_PATTERN,
	BREACH_AGE_MS,
	CLEAN_RECOVERY_RUNS,
	MAX_WAIT_PROMOTE_MS,
	OPTIONS,
	PROTOCOL,
	SCAFFOLD_LIGHT_VERBS,
	SOLO_CAP_SECONDS,
	SOLO_COOLDOWN_MS,
	STAGES_DIRECTORY,
	UNIT_CAP_SECONDS,
	WINDOW_CAP_SECONDS,
	parseArguments,
	BREACH_CODE,
	BURST_MS,
	buildEnvironment,
	buildOutcome,
	buildTicket,
	Census,
	classifyHeavySpan,
	classifyTicket,
	CLOCK_TICK_MS,
	computeCalibratedLimits,
	claimAdmissionReclaim,
	computeUnprovenFootprint,
	RECLAIM_SUFFIX,
	FAMILIES_DIRECTORY,
	findGitRoot,
	findProgressRoot,
	isBasis,
	isBoardAddress,
	isBoardCategory,
	isBoardSequence,
	isBoardSequenceList,
	isCleanOutcome,
	isMonolithicCommand,
	isOutcome,
	matchLaneParts,
	PROGRESS_FILES,
	PROGRESS_VARIABLE,
	CACHE_VARIABLE,
	matchesReleaseCommand,
	matchesTestCommand,
	resolveCacheEnvironment,
	pruneProgress,
	ADMISSION_FILE,
	acquireClaim,
	CLAIMS_DIRECTORY,
	createAdmissionLock,
	decideInsideClaim,
	isAdmissionLock,
	readAdmissionLock,
	readRunRevisions,
	releaseClaim,
	removeAdmissionLock,
	renderRunName,
	findPowerShellCommandIndex,
	hasUnquotedShellChain,
	splitShellTokens,
	decideDirectory,
	readCommit,
	readHistory,
	readHoldEntries,
	readLaneSplit,
	readLatestRelease,
	readMedianDuration,
	readOutcomeTime,
	readReleases,
	readStageNames,
	readTool,
	readWords,
	renderFamily,
	renderFamilyKey,
	renderHistory,
	renderProgressName,
	resolveCommand,
	resolveProgressDestination,
	scanLimitsWarnings,
	scheduleHeavyQueue,
	summarizeOutcomes,
	unwrapShellCommand,
	writeHeavyRelease,
	collectTree,
	exceedsThreshold,
	extractMutation,
	killCensus,
	fitsBudget,
	HISTORY_AGE_MS,
	HISTORY_DIRECTORY,
	HANDOVER_MS,
	HEAVY_PROJECTS,
	HEAVY_SCRIPTS,
	HISTORY_KEYS,
	isBreach,
	isGone,
	isLimits,
	isTicket,
	KILL_BUDGET,
	KILL_PAUSE_MS,
	killMembers,
	LANE_VARIABLE,
	killTree,
	linkStage,
	MAX_CAP_SECONDS,
	measurePeak,
	normalizeDirectory,
	normalizeCommand,
	parkOn,
	parseCap,
	parseGauges,
	parseMember,
	parseResident,
	parseRows,
	parseSample,
	parseStat,
	matchesEnded,
	matchesHeavyName,
	pruneHistory,
	RECENT_RUNS,
	RUN_SUFFIX,
	SAMPLE_MS,
	scanLimitsProblems,
	quote,
	READY_LINE,
	READY_MS,
	readBoot,
	readBoardAlerts,
	readBoardRecord,
	readExecTool,
	readCommandId,
	readGroup,
	readListing,
	readMember,
	readMembers,
	readResident,
	readProcess,
	readTask,
	readThreads,
	readLimits,
	readMeasure,
	readNames,
	readOutcomeNames,
	readOutcomes,
	readProjects,
	readRun,
	readSeed,
	readSequences,
	readSnapshot,
	readTasks,
	readQueue,
	readStatus,
	readTree,
	reclaimTicket,
	removeRuns,
	renderBoardAlert,
	renderEndpoint,
	renderKey,
	renderOutcomeName,
	renderStatus,
	renderName,
	reportBoardAlerts,
	resolveBoardCommonDir,
	resolveCanonicalTool,
	resolveLauncher,
	resolveRoot,
	runHolder,
	Sampler,
	sanitizeBoardText,
	selectGroup,
	selectTree,
	sharesDirectory,
	selectMembers,
	splitEqualsFlags,
	sweepTree,
	tallySample,
	Token,
	TICKET_SUFFIX,
	TOKEN_PATTERN,
	waitForExit,
	writeOutcome,
	writeRun,
	writeStage,
} from '../../../../../.agents/skills/orkestrel-parallel/scripts/lane.ts'

const FIRST_TOKEN = '11111111-1111-4111-8111-111111111111'
const SECOND_TOKEN = '22222222-2222-4222-8222-222222222222'
const THIRD_TOKEN = '33333333-3333-4333-8333-333333333333'
const PUBLISHER_STAGE = '11111111-2222-4333-8444-555555555555.stage'
// Protocol 2 keeps stage files under `stages/`, claims under `claims/`, holds under `holds/`,
// releases under `releases/`, and POSIX sockets under `sockets/`.
function readActiveQueueState(root: string): {
	readonly tickets: readonly number[]
	readonly stages: readonly string[]
	readonly claims: readonly string[]
	readonly holds: readonly string[]
} {
	return {
		tickets: readSequences(readNames(root)),
		stages: readStageNames(root),
		claims: readNames(join(root, CLAIMS_DIRECTORY)),
		holds: readHoldEntries(root).map((entry) => entry.name),
	}
}
const EMPTY_QUEUE = Object.freeze({ tickets: [], stages: [], claims: [], holds: [] })
const DEFAULT_ROOT = join(userInfo().homedir, '.orkestrel', 'lane')
const DEFAULT_PRESENT = existsSync(DEFAULT_ROOT)
const GIB = 1024 ** 3
const LIMITS = {
	slots: 3,
	budget: { cores: 64, memory: 64 * GIB, processes: 1000 },
	threshold: { duration: 600_000, cores: 16, memory: 8 * GIB, processes: 100 },
}
const CLEAN = { duration: 1000, cpu: 100, memory: 50_000_000, processes: 3, code: 0 }
// Calibrated limits where two family peaks fit the budget while two thresholds overrun it.
const LIVE_LIMITS = {
	slots: 3,
	budget: { cores: 8, memory: 2.5 * GIB, processes: 20 },
	threshold: { duration: 600_000, cores: 4, memory: 2 * GIB, processes: 16 },
}
const UNSEEDED = { solo: false, edits: false, seed: undefined, outcomes: [], limits: LIMITS }
const SEEDED = { ...UNSEEDED, seed: 'light' as const }
const COMMIT = '0123456789abcdef0123456789abcdef01234567'
const OTHER_COMMIT = 'fedcba9876543210fedcba9876543210fedcba98'
const USAGE = { cores: 1, memory: 100_000_000, processes: 4 }
const NPM = ['node', 'C:/scoop/apps/nodejs22/node_modules/npm/bin/npm-cli.js']
const VITEST = ['node', 'node_modules/vitest/vitest.mjs', 'run', '--config', 'vite.config.ts']

function createScheduleEntry(
	sequence: number,
	session: string,
	span: LaneSpan,
	published: number,
	solo: boolean | 'timing' = false,
	edits = false,
	cwd = '/repos/default',
): Entry {
	return {
		sequence,
		ticket: {
			...buildTicket(
				`${String(sequence).padStart(8, '0')}-1111-4111-8111-111111111111`,
				`job-${String(sequence)}`,
				undefined,
				solo,
				edits,
				{ session, span },
			),
			cwd,
			published,
		},
	}
}

function createLinkedWorktree(repo: string, worktree: string, branch: string): void {
	createCommittedRepository(repo, 'init')
	const linked = spawnSync('git', ['worktree', 'add', '-b', branch, worktree], {
		cwd: repo,
		encoding: 'utf8',
		windowsHide: true,
	})
	if (linked.status !== 0) throw new Error(linked.stderr)
}

describe('lane.ts', () => {
	describe('command line', () => {
		it('reads flags by the script law', () => {
			expect(quote('x'.repeat(100))).toBe(`"${'x'.repeat(80)}…"`)
		})

		it.each([
			['no arguments', []],
			['an unknown flag', ['--nope']],
			['a run with only a cap in the equals form', ['--cap=5']],
			['a value given to a switch', ['--status', '--json=1']],
			['a flag with no value', ['--label']],
			['a positional', ['stray']],
			['no command', ['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '5', '--']],
			['no separator', ['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '5']],
			['a cap of 0', ['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '0', '--', 'c']],
			[
				'a cap that is no number',
				['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', 'soon', '--', 'c'],
			],
			[
				'a cap past the launcher limit',
				['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '2147484', '--', 'c'],
			],
			[
				'one file for the journal and the errors',
				['--label', 'a', '--journal', 'j', '--errors', 'j', '--cap', '5', '--', 'c'],
			],
			[
				'json with a run',
				['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '5', '--json', '--', 'c'],
			],
			['status with a label', ['--status', '--label', 'a']],
			['status with a journal', ['--status', '--journal', 'j']],
			['status with an errors file', ['--status', '--errors', 'e']],
			['status with a cap', ['--status', '--cap', '5']],
			['status with a command', ['--status', '--', 'c']],
			[
				'status with a whole run',
				['--status', '--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '5', '--', 'c'],
			],
			['status with history', ['--status', '--history']],
			['status with a history directory', ['--status', '--cwd', 'x']],
			['status with every history key', ['--status', '--all']],
			['history with a label', ['--history', '--label', 'a']],
			['history with a cap', ['--history', '--cap', '5']],
			['history with solo', ['--history', '--solo']],
			['history with a command', ['--history', '--', 'c']],
			['history with a directory and every key', ['--history', '--cwd', 'x', '--all']],
			[
				'a run with a history directory',
				['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '5', '--cwd', 'x', '--', 'c'],
			],
			[
				'a run with every history key',
				['--label', 'a', '--journal', 'j', '--errors', 'e', '--cap', '5', '--all', '--', 'c'],
			],
		])('exits 64 and takes no ticket on %s', async (_name, args) => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const root = join(bench.scratch.path, 'refused')
			const run = runSkillScript(LANE_SCRIPT, ['--root', root, ...args])
			expect(run.status).toBe(64)
			expect(run.stderr).toContain('usage: lane.ts')
			expect(existsSync(root)).toBe(false)
		})

		it.each([
			['a cap that is no number', 'soon', '"soon"'],
			['a cap of 0', '0', '"0"'],
			['a negative cap', '-5', '"-5"'],
			['a cap past the launcher limit', '2147484', '"2147484"'],
		])('names --cap and the value it takes on %s', async (_name, cap, quoted) => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const root = join(bench.scratch.path, 'refused')
			const run = runSkillScript(LANE_SCRIPT, [
				'--root',
				root,
				...['--label', 'a', '--journal', 'j', '--errors', 'e', `--cap=${cap}`, '--', 'c'],
			])
			expect(run.status).toBe(64)
			expect(run.stderr).toContain(
				`--cap takes a number of seconds above 0 up to ${String(MAX_CAP_SECONDS)}, not ${quoted}`,
			)
			expect(run.stderr).toContain('usage: lane.ts')
			expect(existsSync(root)).toBe(false)
		})

		it('reads a cap as a number of seconds above 0 up to the launcher limit', () => {
			expect(parseCap('5')).toBe(5)
			expect(parseCap('0.5')).toBe(0.5)
			expect(parseCap(String(MAX_CAP_SECONDS))).toBe(MAX_CAP_SECONDS)
			expect(parseCap(undefined)).toBeUndefined()
			expect(parseCap('')).toBeUndefined()
			expect(parseCap('0')).toBeUndefined()
			expect(parseCap('soon')).toBeUndefined()
			expect(parseCap(String(MAX_CAP_SECONDS + 1))).toBeUndefined()
		})

		it('exits 75 when the root cannot be created, naming the root', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const file = bench.scratch.write('occupied', 'a file')
			const run = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(join(file, 'root'), bench.journals, 'denied'),
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(run.status).toBe(75)
			expect(run.stderr).toContain('refused the run')
		})

		it('exits 75 and strands no ticket when the run record cannot be written', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			// A planted first revision makes the exclusive write refuse whatever the account's privileges.
			bench.scratch.write(join('root', renderRunName(1, 1)), '')
			expect(() => writeRun(bench.root, 1, 1, { started: 1, launcher: 1, command: 1 })).toThrow(
				/EEXIST/u,
			)
			const run = bench.lane('unwritable')
			expect(await run.exit()).toBe(75)
			expect(run.output).toContain(`the run record ${renderRunName(1, 1)} under ${bench.root}`)
			expect(run.output).toContain('could not be written')
			expect(bench.meter.marks).toStrictEqual([])
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('resolves the sibling launcher by the running extension', () => {
			expect(resolveLauncher()).toBe(join(WORKSPACE_ROOT, LAUNCH_SCRIPT))
		})
	})

	describe('the launcher the lane depends on', () => {
		it('reads the --flag=value form and passes everything after the first bare -- to the command unchanged', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const unknown = runSkillScript(LANE_SCRIPT, [
				'--root',
				join(bench.scratch.path, 'refused'),
				'--nope',
			])
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--nope'")
			const echo = bench.scratch.write(
				'echo.cjs',
				'process.stdout.write(JSON.stringify(process.argv.slice(2)))',
			)
			const journal = join(bench.journals, 'equals.jsonl')
			const run = runSkillScript(LANE_SCRIPT, [
				'--label=equals',
				`--journal=${journal}`,
				`--errors=${join(bench.journals, 'equals.err')}`,
				'--cap=40',
				`--root=${bench.root}`,
				'--',
				process.execPath,
				echo,
				'--label',
				'--',
				'--x=1',
			])
			expect(run.status).toBe(0)
			expect(readFileSync(journal, 'utf8')).toBe('["--label","--","--x=1"]')
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
			expect(parseArguments(['--status', '--root=r', '--json'])).toEqual({
				success: true,
				value: { values: { status: true, root: 'r', json: true }, positionals: [] },
			})
		})

		it('relays the spawn line and the summary line and passes on the command code', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const run = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'seven'),
				'--',
				process.execPath,
				'-e',
				'process.exit(7)',
			])
			expect(run.status).toBe(7)
			const lines = run.stdout.split(/\r\n|\n/u).filter((line) => line !== '')
			expect(lines).toHaveLength(2)
			const pid = readFileSync(`${join(bench.journals, 'seven.jsonl')}.pid`, 'utf8').trim()
			expect(readCommandId(lines[0] ?? '')).toBe(Number(pid))
			expect(readCommandId(lines[1] ?? '')).toBeUndefined()
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('passes on 127 when the command cannot start and releases', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const run = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'missing'),
				'--',
				join(bench.scratch.path, 'absent-executable'),
			])
			expect(run.status).toBe(127)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('exits 124 at the cap with an empty meter and releases', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const run = bench.lane('capped', { cap: 2 })
			expect(await run.exit()).toBe(124)
			expect(bench.meter.present).toStrictEqual([])
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})
	})

	describe('exclusive execution across processes and checkouts', () => {
		it('runs one command at a time from different working directories on one root', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const first = bench.lane('alpha', { cwd: bench.scratch.ensure('checkouts/one') })
			await bench.meter.reach('enter', 'alpha')
			const second = bench.lane('beta', { cwd: bench.scratch.ensure('checkouts/two') })
			await second.reach('lane: waiting behind "alpha"')
			const third = bench.lane('gamma', { cwd: bench.scratch.ensure('checkouts/three') })
			await third.reach('lane: waiting behind "alpha"')
			expect(bench.meter.present).toStrictEqual(['alpha'])
			bench.meter.release('alpha')
			await bench.meter.reach('enter', 'beta')
			expect(bench.meter.present).toStrictEqual(['beta'])
			bench.meter.release('beta')
			await bench.meter.reach('enter', 'gamma')
			expect(bench.meter.present).toStrictEqual(['gamma'])
			bench.meter.release('gamma')
			expect(await Promise.all([first.exit(), second.exit(), third.exit()])).toStrictEqual([
				0, 0, 0,
			])
			expect(bench.meter.marks.map((mark) => `${mark.event} ${mark.label}`)).toStrictEqual([
				'enter alpha',
				'leave alpha',
				'enter beta',
				'leave beta',
				'enter gamma',
				'leave gamma',
			])
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('admits one holder among arrivals started together', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const labels = ['one', 'two', 'three', 'four', 'five']
			const runs = labels.map((label) => bench.lane(label))
			await bench.serve(labels.length)
			expect(await Promise.all(runs.map((run) => run.exit()))).toStrictEqual([0, 0, 0, 0, 0])
			const marks = bench.meter.marks
			expect(marks.map((mark) => mark.event)).toStrictEqual(
				labels.flatMap(() => ['enter', 'leave']),
			)
			expect(marks.map((mark) => mark.label).toSorted()).toStrictEqual(
				labels.flatMap((label) => [label, label]).toSorted(),
			)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('overlaps on different roots, which shows the meter can read overlap', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.lane('left', { root: bench.scratch.ensure('roots/left') })
			bench.lane('right', { root: bench.scratch.ensure('roots/right') })
			await Promise.all([bench.meter.reach('enter', 'left'), bench.meter.reach('enter', 'right')])
			expect(bench.meter.present.toSorted()).toStrictEqual(['left', 'right'])
		})

		it('holds a lone ticket behind a live stage file and frees it when the stage ends', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const token = new Token()
			onTestFinished(() => token.destroy())
			await token.listen(renderEndpoint(bench.root, FIRST_TOKEN))
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'choosing'))
			const run = bench.lane('staged')
			await run.reach('lane: waiting behind an arrival')
			expect(bench.meter.marks).toStrictEqual([])
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			token.publish()
			await bench.meter.reach('enter', 'staged')
			bench.meter.release('staged')
			expect(await run.exit()).toBe(0)
		})

		it('wakes a stage waiter whose connection arrived after the publish', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const token = new Token()
			onTestFinished(() => token.destroy())
			const endpoint = renderEndpoint(bench.root, FIRST_TOKEN)
			await token.listen(endpoint)
			token.publish()
			expect(await parkOn(endpoint, true, () => undefined)).toBeUndefined()
		})

		it('keeps a ticket waiter parked after the publish until the process ends', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const token = new Token()
			onTestFinished(() => token.destroy())
			const endpoint = renderEndpoint(bench.root, FIRST_TOKEN)
			await token.listen(endpoint)
			token.publish()
			const connected = Promise.withResolvers<void>()
			const wait = parkOn(endpoint, false, connected.resolve)
			await connected.promise
			// A parked waiter emits no event while it stays parked, so a bounded window reads that it did not wake.
			expect(
				await Promise.race([wait.then(() => 'closed'), waitForDelay(200).then(() => 'open')]),
			).toBe('open')
			await token.destroy()
			expect(await wait).toBeUndefined()
		})

		it('admits the lower ticket, parks the later ticket on its hold, and refuses a gone ticket', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const owners = [
				{ token: FIRST_TOKEN, label: 'first', owner: new Token() },
				{ token: SECOND_TOKEN, label: 'second', owner: new Token() },
			]
			await Promise.all(
				owners.map((item) => {
					onTestFinished(() => item.owner.destroy())
					return item.owner.listen(renderEndpoint(bench.root, item.token))
				}),
			)
			for (const item of owners) {
				writeStage(bench.root, buildTicket(item.token, item.label))
				linkStage(bench.root, item.token)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${item.token}.stage`))
				item.owner.publish()
			}
			expect(await decideInsideClaim(bench.root, 1, undefined)).toStrictEqual({
				action: 'acquired',
				drain: false,
			})
			expect(
				readHoldEntries(bench.root).map((entry) => [entry.lane, entry.sequence]),
			).toStrictEqual([['heavy', 1]])
			const behind = await decideInsideClaim(bench.root, 2, undefined)
			expect(behind.action === 'wait-ticket' ? behind.entry.ticket?.label : behind.action).toBe(
				'first',
			)
			expect((await decideInsideClaim(bench.root, 3, undefined)).action).toBe('refused')
		})
	})

	describe('arrival order', () => {
		it('orders tickets taken in one millisecond by call, whatever their label', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const shared = buildTicket(FIRST_TOKEN, 'x')
			const calls = [
				{ token: FIRST_TOKEN, label: 'zulu' },
				{ token: SECOND_TOKEN, label: 'mike' },
				{ token: THIRD_TOKEN, label: 'alpha' },
			]
			const sequences = calls.map((call) => {
				writeStage(bench.root, { ...shared, token: call.token, label: call.label })
				const sequence = linkStage(bench.root, call.token)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${call.token}.stage`))
				return sequence
			})
			expect(sequences).toStrictEqual([1, 2, 3])
			const queue = readQueue(bench.root)
			const read = queue.map((entry) => entry.ticket?.label)
			expect(read).toStrictEqual(['zulu', 'mike', 'alpha'])
			// The control: every other key this fixture carries ties or reverses the call order.
			expect(calls.map((call) => call.label).toSorted()).not.toStrictEqual(read)
			expect(new Set(queue.map((entry) => entry.ticket?.arrived)).size).toBe(1)
			expect(new Set(queue.map((entry) => entry.ticket?.pid)).size).toBe(1)
		})

		it('lists again when another process took the name', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'first'))
			bench.scratch.write(join('root', renderName(1, TICKET_SUFFIX)), '{}')
			expect(linkStage(bench.root, FIRST_TOKEN)).toBe(2)
		})

		it('serves processes in the order they arrived', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const first = bench.lane('zulu')
			await bench.meter.reach('enter', 'zulu')
			const second = bench.lane('mike')
			await second.reach('lane: waiting behind "zulu"')
			const third = bench.lane('alpha')
			await third.reach('lane: waiting behind "zulu"')
			bench.meter.release('zulu')
			await bench.meter.reach('enter', 'mike')
			bench.meter.release('mike')
			await bench.meter.reach('enter', 'alpha')
			bench.meter.release('alpha')
			expect(await Promise.all([first.exit(), second.exit(), third.exit()])).toStrictEqual([
				0, 0, 0,
			])
			expect(
				bench.meter.marks.filter((mark) => mark.event === 'enter').map((mark) => mark.label),
			).toStrictEqual(['zulu', 'mike', 'alpha'])
		})
	})

	describe('recovery from an abandoned ticket', () => {
		it('reclaims a waiter ended while parked, and the later waiter runs', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const holder = bench.lane('holder')
			await bench.meter.reach('enter', 'holder')
			const abandoned = bench.lane('abandoned')
			await abandoned.reach('lane: waiting behind "holder"')
			const later = bench.lane('later')
			await later.reach('lane: waiting behind "holder"')
			await abandoned.kill()
			bench.meter.release('holder')
			await bench.meter.reach('enter', 'later')
			expect(bench.meter.marks.some((mark) => mark.label === 'abandoned')).toBe(false)
			bench.meter.release('later')
			expect(await Promise.all([holder.exit(), later.exit()])).toStrictEqual([0, 0])
		})

		it('keeps an arrival waiting while the token stays open, and frees it when the token closes', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const token = new Token()
			onTestFinished(() => token.destroy())
			await token.listen(renderEndpoint(bench.root, FIRST_TOKEN))
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'planted'))
			linkStage(bench.root, FIRST_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			const run = bench.lane('arrival')
			await run.reach('lane: waiting behind "planted"')
			expect(bench.meter.marks).toStrictEqual([])
			await token.destroy()
			await bench.meter.reach('enter', 'arrival')
			bench.meter.release('arrival')
			expect(await run.exit()).toBe(0)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('reads only a refused connect as gone', () => {
			expect(isGone('ENOENT')).toBe(true)
			expect(isGone('ECONNREFUSED')).toBe(true)
			expect(isGone('EBUSY')).toBe(false)
			expect(isGone('ETIMEDOUT')).toBe(false)
		})

		it.each([
			['a malformed ticket', '{"protocol":1}', 'cannot be read'],
			[
				'another protocol',
				JSON.stringify({ ...buildTicket(FIRST_TOKEN, 'old'), protocol: 0 }),
				'protocol 0',
			],
			[
				'another host',
				JSON.stringify({ ...buildTicket(FIRST_TOKEN, 'far'), host: 'elsewhere' }),
				'host "elsewhere"',
			],
			[
				'another platform',
				JSON.stringify({ ...buildTicket(FIRST_TOKEN, 'far'), platform: 'plan9' }),
				'platform "plan9"',
			],
		])('exits 75 on %s and removes its own ticket', async (_name, text, expected) => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(join('root', renderName(1, TICKET_SUFFIX)), text)
			const run = bench.lane('arrival')
			expect(await run.exit()).toBe(75)
			expect(run.output).toContain(expected)
			expect(bench.meter.marks).toStrictEqual([])
			expect(readSequences(readNames(bench.root))).toStrictEqual([1])
		})
	})

	describe('a publish that cannot strand', () => {
		it('leaves no ticket when a process ends between its stage file and its link', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const publisher = bench.spawn(
				[],
				bench.scratch.path,
				bench.scratch.write('publisher.mjs', renderLanePublisher(bench.root, 'stage')),
			)
			await publisher.reach('parked')
			expect(readStageNames(bench.root)).toStrictEqual([PUBLISHER_STAGE])
			const arrival = bench.lane('waiting')
			await arrival.reach('lane: waiting behind an arrival')
			expect(bench.meter.marks).toStrictEqual([])
			await publisher.kill()
			await bench.meter.reach('enter', 'waiting')
			expect(readStageNames(bench.root)).not.toContain(PUBLISHER_STAGE)
			bench.meter.release('waiting')
			expect(await arrival.exit()).toBe(0)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('removes the dead stage file for the next arrival when nobody was waiting', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const publisher = bench.spawn(
				[],
				bench.scratch.path,
				bench.scratch.write('publisher.mjs', renderLanePublisher(bench.root, 'stage')),
			)
			await publisher.reach('parked')
			await publisher.kill()
			expect(readSequences(readNames(bench.root))).toStrictEqual([])
			expect(readStageNames(bench.root)).toStrictEqual([PUBLISHER_STAGE])
			const arrival = bench.lane('next')
			await bench.meter.reach('enter', 'next')
			bench.meter.release('next')
			expect(await arrival.exit()).toBe(0)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('reclaims both names when a process ends after its link and before its unlink', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const publisher = bench.spawn(
				[],
				bench.scratch.path,
				bench.scratch.write('publisher.mjs', renderLanePublisher(bench.root, 'link')),
			)
			await publisher.reach('parked')
			expect(readSequences(readNames(bench.root))).toStrictEqual([1])
			await publisher.kill()
			const arrival = bench.lane('next')
			await bench.meter.reach('enter', 'next')
			bench.meter.release('next')
			expect(await arrival.exit()).toBe(0)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('publishes a complete ticket in one step', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const ticket = buildTicket(FIRST_TOKEN, 'whole')
			writeStage(bench.root, ticket)
			const sequence = linkStage(bench.root, FIRST_TOKEN)
			expect(readQueue(bench.root)).toStrictEqual([{ sequence, ticket }])
		})
	})

	describe('recovery from an owner that disappears at handover', () => {
		it('reclaims a dead ticket with no run record', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(
				join('root', renderName(1, TICKET_SUFFIX)),
				JSON.stringify(buildTicket(FIRST_TOKEN, 'dead')),
			)
			const run = bench.lane('arrival')
			await bench.meter.reach('enter', 'arrival')
			bench.meter.release('arrival')
			expect(await run.exit()).toBe(0)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('reclaims a dead ticket whose run record names a tree that is gone', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const started = Date.now()
			const gone = bench.spawn(['process.exit(0)'], bench.scratch.path, '-e')
			expect(await gone.exit()).toBe(0)
			bench.scratch.write(
				join('root', renderName(1, TICKET_SUFFIX)),
				JSON.stringify(buildTicket(FIRST_TOKEN, 'dead')),
			)
			writeRun(bench.root, 1, 1, { started, launcher: gone.pid, command: undefined })
			const run = bench.lane('arrival')
			await bench.meter.reach('enter', 'arrival')
			bench.meter.release('arrival')
			expect(await run.exit()).toBe(0)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('refuses a dead ticket whose run record names a live tree, until that tree ends', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const started = Date.now()
			const living = bench.spawn(
				['setInterval(() => undefined, 1000)'],
				bench.scratch.path,
				'-e',
				true,
			)
			bench.scratch.write(
				join('root', renderName(1, TICKET_SUFFIX)),
				JSON.stringify(buildTicket(FIRST_TOKEN, 'dead')),
			)
			writeRun(bench.root, 1, 1, { started, launcher: living.pid, command: undefined })
			const refused = bench.lane('refused')
			expect(await refused.exit()).toBe(75)
			expect(refused.output).toContain('"dead"')
			expect(refused.output).toContain(renderName(1, `-*${RUN_SUFFIX}`))
			expect(refused.output).toContain(String(living.pid))
			expect(bench.meter.marks).toStrictEqual([])
			await living.kill()
			const next = bench.lane('next')
			await bench.meter.reach('enter', 'next')
			bench.meter.release('next')
			expect(await next.exit()).toBe(0)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('refuses a dead ticket whose run record names no launcher', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(
				join('root', renderName(1, TICKET_SUFFIX)),
				JSON.stringify(buildTicket(FIRST_TOKEN, 'dead')),
			)
			writeRun(bench.root, 1, 1, { started: Date.now(), launcher: undefined, command: undefined })
			const refused = bench.lane('refused')
			expect(await refused.exit()).toBe(75)
			expect(refused.output).toContain('before its tree could be identified')
			expect(refused.output).toContain(renderName(1, `-*${RUN_SUFFIX}`))
			expect(bench.meter.marks).toStrictEqual([])
			expect(bench.scratch.has(join('root', renderName(1, TICKET_SUFFIX)))).toBe(true)
		})

		it('refuses a dead ticket whose run record is malformed', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(join('root', renderRunName(1, 1)), 'not json')
			expect(readRun(bench.root, 1)).toBe('unread')
			expect(readRun(bench.root, 2)).toBe('absent')
			expect(reclaimTicket(bench.root, 1, buildTicket(FIRST_TOKEN, 'dead'))).toContain(
				'before its tree could be identified',
			)
		})
	})

	describe('a checked kill', () => {
		it('selects members by parent link and creation date', () => {
			const rows = [
				{ pid: 10, parent: 1, created: 1000 },
				{ pid: 11, parent: 10, created: 1001 },
				{ pid: 12, parent: 11, created: 1002 },
				{ pid: 13, parent: 11, created: 900 },
				{ pid: 14, parent: 99, created: 1000 },
			]
			expect(selectMembers(rows, [10], 990, 2000).map((row) => row.pid)).toStrictEqual([10, 11, 12])
			expect(selectMembers(rows, [20], 990, 2000)).toStrictEqual([])
		})

		it('reaches an exited seed through its child and refuses a row that reused its id', () => {
			const orphan = { pid: 11, parent: 10, created: 1001 }
			expect(selectMembers([orphan], [10], 990, 2000)).toStrictEqual([orphan])
			expect(selectMembers([orphan], [10], 1100, 2000)).toStrictEqual([])
			expect(selectMembers([orphan], [10], 990, 1000)).toStrictEqual([])
			const reuser = { pid: 10, parent: 1, created: 3000 }
			const reuserChild = { pid: 12, parent: 10, created: 3001 }
			expect(selectMembers([reuser, reuserChild], [10], 990, 2000)).toStrictEqual([])
			expect(
				selectMembers([reuser, orphan, reuserChild], [10], 990, 2000).map((row) => row.pid),
			).toStrictEqual([11])
		})

		it('terminates on a parent cycle in a snapshot', () => {
			const rows = [
				{ pid: 10, parent: 11, created: 1000 },
				{ pid: 11, parent: 10, created: 1000 },
			]
			expect(selectMembers(rows, [10], 990, 2000).map((row) => row.pid)).toStrictEqual([10, 11])
		})

		it('parses snapshot rows split on either line ending', () => {
			expect(parseRows('10 1 1000\r\n11 10 1001\n\nnot a row\n')).toStrictEqual([
				{ pid: 10, parent: 1, created: 1000 },
				{ pid: 11, parent: 10, created: 1001 },
			])
		})

		it('kills a real parent and grandchild and confirms with a later reading', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const started = Date.now()
			const parent = bench.spawn(
				bench.command('parent', 'grandchild').slice(2),
				bench.scratch.path,
				'-e',
				true,
			)
			await Promise.all([
				bench.meter.reach('enter', 'parent'),
				bench.meter.reach('enter', 'grandchild'),
			])
			const run = { started, launcher: parent.pid, command: undefined }
			expect(readTree(run, Date.now())).toContain(parent.pid)
			const sweep = sweepTree(() => readTree(run, Date.now()), killMembers, KILL_BUDGET)
			expect(sweep).toStrictEqual({ gone: true, members: [] })
			await Promise.all([
				bench.meter.reach('drop', 'parent'),
				bench.meter.reach('drop', 'grandchild'),
			])
			expect(readTree(run, Date.now())).toStrictEqual([])
		})

		it('reports the members unconfirmed at a zero budget and leaves the tree alive', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const started = Date.now()
			const parent = bench.spawn(bench.command('parent').slice(2), bench.scratch.path, '-e', true)
			await bench.meter.reach('enter', 'parent')
			const run = { started, launcher: parent.pid, command: undefined }
			const sweep = sweepTree(() => readTree(run, Date.now()), killMembers, 0)
			expect(sweep.gone).toBe(false)
			expect(sweep.members).toContain(parent.pid)
			expect(bench.meter.present).toStrictEqual(['parent'])
		})

		it('reads the tree again after a kill that ended nothing', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const started = Date.now()
			const parent = bench.spawn(bench.command('parent').slice(2), bench.scratch.path, '-e', true)
			await bench.meter.reach('enter', 'parent')
			const run = { started, launcher: parent.pid, command: undefined }
			const sweep = sweepTree(
				() => readTree(run, Date.now()),
				() => undefined,
				1,
			)
			expect(sweep.gone).toBe(false)
			expect(sweep.members).toContain(parent.pid)
			expect(bench.meter.present).toStrictEqual(['parent'])
		})

		it('reports a tree it cannot read as not gone, and a run with no launcher as unread', () => {
			expect(
				sweepTree(
					() => undefined,
					() => undefined,
					5,
				),
			).toStrictEqual({ gone: false, members: [] })
			expect(readTree({ started: 0, launcher: undefined, command: undefined }, 0)).toBeUndefined()
		})

		it('parses a process-table line whose command name holds spaces and parentheses', () => {
			expect(parseStat('12 (a) (b c) Z 1 34 34 0 -1')).toStrictEqual({ state: 'Z', group: 34 })
			expect(parseStat('12 (node) S 1 12 12 0 -1\n')).toStrictEqual({ state: 'S', group: 12 })
			expect(parseStat('no command name')).toBeUndefined()
			expect(parseStat('12 (node)')).toBeUndefined()
			expect(parseStat('12 (node) R 1 group')).toBeUndefined()
		})

		// Node gives no call that ends the main thread while another thread runs, and this suite builds
		// no native fixture, so the exited-leader case is proved on readings here and the thread
		// listing on a live member below.
		it('reads two readings as ended only when both list the same threads, every one exited', () => {
			const leader = { id: '10/10', state: 'Z' }
			expect(matchesEnded([leader], [leader])).toBe(true)
			expect(matchesEnded([{ id: '10/10', state: 'X' }], [leader])).toBe(true)
			expect(
				matchesEnded([leader, { id: '11/11', state: 'S' }], [leader, { id: '11/11', state: 'S' }]),
			).toBe(false)
			expect(
				matchesEnded([leader, { id: '10/12', state: 'R' }], [leader, { id: '10/12', state: 'R' }]),
			).toBe(false)
			expect(matchesEnded([], [])).toBe(false)
			expect(matchesEnded([leader], [leader, { id: '13/13', state: 'Z' }])).toBe(false)
			expect(matchesEnded([leader, { id: '13/13', state: 'Z' }], [leader])).toBe(false)
		})

		// The group reading runs where the host publishes its process table at `/proc`, and the probe
		// signal reaches a process group there.
		it.skipIf(!existsSync('/proc/self/stat'))(
			'reads a group as present unless two successive readings agree that every thread exited',
			async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				const holder = bench.spawn(
					['setInterval(() => undefined, 1000)'],
					bench.scratch.path,
					'-e',
					true,
				)
				const leader = { id: '10/10', state: 'Z' }
				const shifting = [[leader], [leader, { id: '11/11', state: 'Z' }]].values()
				expect(readGroup(holder.pid, () => shifting.next().value)).toStrictEqual([holder.pid])
				const steady = [[leader], [leader]].values()
				expect(readGroup(holder.pid, () => steady.next().value)).toStrictEqual([])
				expect(readGroup(holder.pid, () => [])).toStrictEqual([holder.pid])
				expect(readGroup(holder.pid, () => undefined)).toStrictEqual([holder.pid])
			},
		)

		it.skipIf(!existsSync('/proc/self/stat'))(
			'reads each thread of this process from its own entry',
			() => {
				const pid = String(process.pid)
				const threads = readThreads(pid) ?? []
				// The main thread runs while it reads its own entry, and the runtime's other threads
				// sleep while it does.
				expect(threads).toContainEqual({ id: `${pid}/${pid}`, state: 'R' })
				expect(threads.some((task) => task.state !== 'R')).toBe(true)
			},
		)

		// A path beneath `/proc/self/stat` is refused with `ENOTDIR`, a refusal other than `ENOENT`
		// that stands in for `EACCES` under `hidepid=1`, which a process running as uid 0 never meets.
		it.skipIf(!existsSync('/proc/self/stat'))(
			'reads what it cannot read as unread, and a process that is gone as none',
			() => {
				expect(readListing(join('/proc', 'self', 'stat'))).toBeUndefined()
				expect(readThreads(join('self', 'stat'))).toBeUndefined()
				expect(readTask('self', 'gone')).toBeUndefined()
				expect(readMember(join('self', 'stat'), 0)).toBeUndefined()
				expect(readMember('2147483647', 0)).toStrictEqual([])
				expect(readThreads('2147483647')).toBeUndefined()
			},
		)

		// A table root under a scratch directory holds what `/proc` cannot be made to hold on demand:
		// a thread, an entry, or a line the reading cannot read, each of which must unread the group.
		it('reads a table holding an unreadable thread, entry, or line as unread', () => {
			const scratch = createScratch({ prefix: 'orkestrel-lane-table-' })
			onTestFinished(() => scratch.destroy())
			const table = join(scratch.path, 'table')
			scratch.write('table/self/stat', '1 (self) R 0 1 1\n')
			scratch.write('table/100/stat', '100 (holder) Z 1 100 100\n')
			scratch.write('table/100/task/100/stat', '100 (holder) Z 1 100 100\n')
			scratch.write('table/300/stat', '300 (other) S 1 300 300\n')
			expect(readTasks(100, table)).toStrictEqual([{ id: '100/100', state: 'Z' }])
			scratch.ensure('table/100/task/101/stat')
			expect(readThreads('100', table)).toBeUndefined()
			expect(readTasks(100, table)).toBeUndefined()
			scratch.remove('table/100/task/101/stat')
			scratch.write('table/100/task/101/stat', 'no fields\n')
			expect(readThreads('100', table)).toBeUndefined()
			scratch.remove('table/100/task/101')
			expect(readTasks(100, table)).toStrictEqual([{ id: '100/100', state: 'Z' }])
			scratch.ensure('table/200/stat')
			expect(readMember('200', 100, table)).toBeUndefined()
			expect(readTasks(100, table)).toBeUndefined()
			scratch.remove('table/200')
			scratch.write('table/400/stat', 'no fields\n')
			expect(readMember('400', 100, table)).toBeUndefined()
			expect(readTasks(100, table)).toBeUndefined()
		})

		// The reading consults the process table a Linux host publishes at `/proc`; a host without it
		// reads a group of zombies as present.
		it.skipIf(!existsSync('/proc/self/stat'))(
			'reads a group whose only member is a zombie as ended, though the probe signal reaches it',
			async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				const holder = bench.spawn([renderLaneZombie(true)], bench.scratch.path, '-e', true)
				await holder.reach('zombie ')
				const zombie = Number(/zombie (\d+)/u.exec(holder.output)?.[1])
				await waitForCondition(
					'the holder keeps its exited child as one zombie thread and no other thread',
					() => {
						const tasks = readTasks(zombie)
						return tasks?.length === 1 && tasks.every((task) => task.state === 'Z')
					},
					{ budget: 45_000, interval: 10 },
				)
				expect(readTasks(zombie)).toStrictEqual([
					{ id: `${String(zombie)}/${String(zombie)}`, state: 'Z' },
				])
				// The control: the probe signal still reaches the zombie's group, so a reading built on
				// that signal alone reads the group as present.
				expect(process.kill(-zombie, 0)).toBe(true)
				expect(readGroup(zombie)).toStrictEqual([])
				expect(readTree({ started: 0, launcher: zombie, command: undefined }, 0)).toStrictEqual([])
			},
		)

		it.skipIf(!existsSync('/proc/self/stat'))(
			'reads a group holding a zombie beside a live member as present, through every live thread',
			async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				const holder = bench.spawn([renderLaneZombie(false)], bench.scratch.path, '-e', true)
				await holder.reach('zombie ')
				const zombie = Number(/zombie (\d+)/u.exec(holder.output)?.[1])
				await waitForCondition(
					'the holder keeps its exited child as a zombie in its own group',
					() => readTasks(holder.pid)?.some((task) => task.state === 'Z') === true,
					{ budget: 45_000, interval: 10 },
				)
				const tasks = readTasks(holder.pid) ?? []
				expect(tasks).toContainEqual({ id: `${String(zombie)}/${String(zombie)}`, state: 'Z' })
				const threads = tasks.filter((task) => task.id.startsWith(`${String(holder.pid)}/`))
				// The holder's runtime starts threads beside its main thread, so a reading of the
				// process alone would list one task where the table lists several.
				expect(threads.map((task) => task.id)).toContain(
					`${String(holder.pid)}/${String(holder.pid)}`,
				)
				expect(threads.length).toBeGreaterThan(1)
				expect(threads.every((task) => task.state !== 'Z')).toBe(true)
				expect(readGroup(holder.pid)).toStrictEqual([holder.pid])
			},
		)
	})

	describe('no surviving process tree at handover', () => {
		it('ends a descendant the command left, before the next holder runs', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const first = bench.lane('first', { grandchild: 'descendant' })
			await Promise.all([
				bench.meter.reach('enter', 'first'),
				bench.meter.reach('enter', 'descendant'),
			])
			const second = bench.lane('second')
			await second.reach('lane: waiting behind "first"')
			bench.meter.release('first')
			expect(await first.exit()).toBe(0)
			await bench.meter.reach('enter', 'second')
			const marks = bench.meter.marks.map((mark) => `${mark.event} ${mark.label}`)
			expect(marks).toContain('drop descendant')
			expect(marks.indexOf('drop descendant')).toBeLessThan(marks.indexOf('enter second'))
			bench.meter.release('second')
			expect(await second.exit()).toBe(0)
		})

		it('leaves that descendant on the meter under the bare launcher, the failing control', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const launcher = bench.spawn(
				[
					'--journal',
					join(bench.journals, 'bare.jsonl'),
					'--errors',
					join(bench.journals, 'bare.err'),
					'--cap',
					'40',
					'--',
					...bench.command('bare', 'orphan'),
				],
				bench.scratch.path,
				join(WORKSPACE_ROOT, LAUNCH_SCRIPT),
			)
			await Promise.all([bench.meter.reach('enter', 'bare'), bench.meter.reach('enter', 'orphan')])
			bench.meter.release('bare')
			expect(await launcher.exit()).toBe(0)
			expect(bench.meter.present).toStrictEqual(['orphan'])
			bench.meter.release('orphan')
			await bench.meter.reach('leave', 'orphan')
		})

		// The Windows job Node assigns each child ends the launcher and the command with the lane, so the
		// holder's drop mark arrives on Windows alone; elsewhere the holder's command outlives the lane.
		it.for([
			{ host: 'win32', dropped: ['holder'] },
			{ host: 'posix', dropped: [] },
		])(
			'refuses the next arrival while a forced-out holder leaves a live descendant on $host',
			async ({ host, dropped }, { skip }) => {
				skip(
					(process.platform === 'win32') !== (host === 'win32'),
					`the row reads the ${host} process model, and a Windows job object ends a child tree only on win32`,
				)
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				const holder = bench.lane('holder', { grandchild: 'survivor' })
				await Promise.all([
					bench.meter.reach('enter', 'holder'),
					bench.meter.reach('enter', 'survivor'),
				])
				await waitForCondition(
					'the run record names the command',
					() => {
						const run = readRun(bench.root, 1)
						return typeof run === 'object' && run.command !== undefined
					},
					{ budget: 45_000, interval: 10 },
				)
				await holder.kill()
				await Promise.all(dropped.map((label) => bench.meter.reach('drop', label)))
				expect(bench.meter.present).toContain('survivor')
				const refused = bench.lane('refused')
				expect(await refused.exit()).toBe(75)
				expect(refused.output).toContain('"holder"')
				expect(refused.output).toContain('present')
				expect(bench.meter.marks.some((mark) => mark.label === 'refused')).toBe(false)
				// The control: the same arrival on another root enters beside the survivor.
				const elsewhere = bench.lane('elsewhere', { root: bench.scratch.ensure('roots/other') })
				await bench.meter.reach('enter', 'elsewhere')
				expect(bench.meter.present).toEqual(expect.arrayContaining(['survivor', 'elsewhere']))
				bench.meter.release('elsewhere')
				expect(await elsewhere.exit()).toBe(0)
				bench.meter.releaseAll()
				await bench.meter.closure('survivor')
				// The launcher outlives the killed lane until its command ends, so the next arrival waits
				// until the forced-out run's tree reads as gone.
				const forced = readRun(bench.root, 1)
				await waitForCondition(
					'the forced-out run tree reads as gone',
					() => typeof forced !== 'object' || readTree(forced, Date.now())?.length === 0,
					{ budget: 45_000, interval: 10 },
				)
				const next = bench.lane('next')
				await bench.meter.reach('enter', 'next')
				bench.meter.release('next')
				expect(await next.exit()).toBe(0)
				expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
			},
		)
	})

	describe('one queue per host', () => {
		it('resolves one root from any working directory and any temporary or home variable', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const fixture = bench.scratch.write('resolver.mjs', renderLaneResolver())
			const readings = ['a', 'b'].map((name) => {
				const cwd = bench.scratch.ensure(`elsewhere/${name}`)
				const overridden = join(cwd, 'variables')
				const run = bench.module(fixture, cwd, {
					HOME: overridden,
					USERPROFILE: overridden,
					TEMP: overridden,
					TMP: overridden,
					TMPDIR: overridden,
				})
				expect(run.status).toBe(0)
				return { json: run.json, overridden }
			})
			expect(resolveRoot()).toBe(DEFAULT_ROOT)
			expect(resolveRoot('given')).toBe('given')
			const [first, second] = readings
			expect(first?.json?.['root']).toBe(DEFAULT_ROOT)
			expect(second?.json?.['root']).toBe(DEFAULT_ROOT)
			// The control: a resolver built on the temporary or the working directory differs per child.
			expect(first?.json?.['temporary']).toBe(first?.overridden)
			expect(second?.json?.['temporary']).toBe(second?.overridden)
			expect(first?.json?.['temporary']).not.toBe(second?.json?.['temporary'])
			expect(first?.json?.['working']).not.toBe(second?.json?.['working'])
			expect(first?.overridden).not.toBe(tmpdir())
			expect(existsSync(DEFAULT_ROOT)).toBe(DEFAULT_PRESENT)
		})

		it('admits only a token form an endpoint can be built from', () => {
			expect(TOKEN_PATTERN.test(FIRST_TOKEN)).toBe(true)
			expect(TOKEN_PATTERN.test('../../outside')).toBe(false)
			expect(renderEndpoint('root', FIRST_TOKEN)).toContain(FIRST_TOKEN)
		})

		it('leaves the default root as the file found it, after every earlier case', () => {
			expect(existsSync(DEFAULT_ROOT)).toBe(DEFAULT_PRESENT)
		})
	})

	describe('--status', () => {
		it('names a live holder and waiter in order and changes no file', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const holder = bench.lane('holding')
			await bench.meter.reach('enter', 'holding')
			await waitForCondition(
				'the run record exists',
				() => typeof readRun(bench.root, 1) === 'object',
				{ budget: 45_000, interval: 10 },
			)
			const waiter = bench.lane('queued')
			await waiter.reach('lane: waiting behind "holding"')
			const before = bench.listing()
			const json = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'])
			const text = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root])
			expect(json.status).toBe(0)
			expect(text.status).toBe(0)
			expect(bench.listing()).toStrictEqual(before)
			expect(JSON.parse(json.stdout)).toMatchObject({
				holder: { label: 'holding', state: 'live', sequence: 1 },
				tickets: [
					{ label: 'holding', state: 'live', sequence: 1 },
					{ label: 'queued', state: 'live', sequence: 2 },
				],
			})
			expect(text.stdout).toContain('holder: "holding"')
			expect(text.stdout.indexOf('"holding" pid')).toBeLessThan(text.stdout.indexOf('"queued" pid'))
			bench.meter.release('holding')
			await bench.meter.reach('enter', 'queued')
			bench.meter.release('queued')
			expect(await Promise.all([holder.exit(), waiter.exit()])).toStrictEqual([0, 0])
		})

		it('reports a dead ticket as dead and removes neither it nor a dead stage file', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(
				join('root', renderName(1, TICKET_SUFFIX)),
				JSON.stringify(buildTicket(FIRST_TOKEN, 'dead')),
			)
			writeStage(bench.root, buildTicket(SECOND_TOKEN, 'stage'))
			const before = bench.listing()
			const status = await readStatus(bench.root)
			expect(status.holder).toBeUndefined()
			expect(status.tickets).toMatchObject([{ label: 'dead', state: 'dead', sequence: 1 }])
			expect(renderStatus(status)).toContain('holder: none')
			expect(runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root]).status).toBe(0)
			expect(bench.listing()).toStrictEqual(before)
		})

		it('reports a malformed or foreign ticket as unread', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(join('root', renderName(1, TICKET_SUFFIX)), 'not json')
			bench.scratch.write(
				join('root', renderName(2, TICKET_SUFFIX)),
				JSON.stringify({ ...buildTicket(FIRST_TOKEN, 'far'), host: 'elsewhere' }),
			)
			const status = await readStatus(bench.root)
			expect(status.tickets.map((row) => row.state)).toStrictEqual(['unread', 'unread'])
		})

		it('reads an absent root as an empty queue and creates nothing', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const root = join(bench.scratch.path, 'absent')
			const text = runSkillScript(LANE_SCRIPT, ['--status', '--root', root])
			expect(text.status).toBe(0)
			expect(text.stdout).toContain('holder: none')
			const json = runSkillScript(LANE_SCRIPT, ['--status', '--root', root, '--json'])
			expect(json.status).toBe(0)
			expect(JSON.parse(json.stdout)).toStrictEqual({ tickets: [] })
			expect(existsSync(root)).toBe(false)
		})

		it('exits 75 when the root cannot be listed', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const run = runSkillScript(LANE_SCRIPT, [
				'--status',
				'--root',
				bench.scratch.write('occupied', 'a file'),
			])
			expect(run.status).toBe(75)
			expect(run.stderr).toContain('cannot be read')
		})

		it('refuses --solo as a run flag', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const root = join(bench.scratch.path, 'refused')
			const run = runSkillScript(LANE_SCRIPT, ['--status', '--solo', '--root', root])
			expect(run.status).toBe(64)
			expect(run.stderr).toContain('two modes')
			expect(existsSync(root)).toBe(false)
		})

		it('refuses --watch paired with --status or an unknown --watch mode with exit 64', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const paired = runSkillScript(LANE_SCRIPT, [
				'--status',
				'--watch',
				'text',
				'--root',
				bench.root,
			])
			expect(paired.status).toBe(64)
			expect(paired.stderr).toContain('two modes')
			const invalid = runSkillScript(LANE_SCRIPT, [
				'--label',
				'bad-watch',
				'--journal',
				join(bench.journals, 'bad.log'),
				'--errors',
				join(bench.journals, 'bad.err'),
				'--cap',
				'10',
				'--root',
				bench.root,
				'--watch',
				'invalid',
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(invalid.status).toBe(64)
			expect(invalid.stderr).toContain('--watch takes one of')
		})

		it('streams attached stderr live and forwards --watch mode to the launcher', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const script = bench.scratch.write(
				'speak.cjs',
				"process.stdout.write('journal-milestone\\n'); process.stderr.write('live-stderr-milestone\\n')\n",
			)
			const run = runSkillScript(LANE_SCRIPT, [
				'--label',
				'streamed',
				'--journal',
				join(bench.journals, 'streamed.log'),
				'--errors',
				join(bench.journals, 'streamed.err'),
				'--cap',
				'30',
				'--root',
				bench.root,
				'--watch',
				'text',
				'--',
				process.execPath,
				script,
			])
			expect(run.status).toBe(0)
			expect(run.stderr).toContain('live-stderr-milestone')
			expect(run.stderr).toContain('journal-milestone')
			const stdoutLines = run.stdout
				.trim()
				.split(/\r\n|\n/u)
				.map((line) => JSON.parse(line))
			expect(stdoutLines).toHaveLength(2)
			expect(stdoutLines[1]).toMatchObject({ exit: 0, capped: false })
		})

		it('forwards --watch gemini to the launcher and names every mode in the refusal of another', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const script = bench.scratch.write(
				'stream.cjs',
				[
					{ event: 'init', conversation_id: 'conversation-1', init: { model: 'm', tools: ['t'] } },
					{ event: 'result', result: { status: 'SUCCESS', response: 'done' } },
				]
					.map((event) => `console.log(${JSON.stringify(JSON.stringify(event))})\n`)
					.join(''),
			)
			const flags = [
				'--label',
				'gemini-watch',
				'--journal',
				join(bench.journals, 'gemini.log'),
				'--errors',
				join(bench.journals, 'gemini.err'),
				'--cap',
				'30',
				'--root',
				bench.root,
			]
			const command = ['--', process.execPath, script]
			const run = runSkillScript(LANE_SCRIPT, [...flags, '--watch', 'gemini', ...command])
			expect(run.status).toBe(0)
			expect(run.stderr).toContain('init session=conversation-1 model=m tools=1')
			expect(run.stderr).toContain('result=SUCCESS turns=0 tools=0')
			const refused = runSkillScript(LANE_SCRIPT, [...flags, '--watch', 'agy', ...command])
			expect(refused.status).toBe(64)
			expect(refused.stderr).toContain(
				'lane: --watch takes one of claude, cursor, codex, gemini, text, not "agy"',
			)
		})
	})

	describe('the light reading', () => {
		it('reads a command with no records, a capped run, an exit 70, and a breach as heavy', () => {
			const unproven = { light: undefined, basis: 'unproven' }
			const breached = { light: undefined, basis: 'breach' }
			expect(classifyTicket(UNSEEDED)).toStrictEqual(unproven)
			expect(classifyTicket({ ...UNSEEDED, outcomes: [CLEAN, CLEAN] })).toStrictEqual(unproven)
			for (const code of [124, 70, 69]) {
				expect(
					classifyTicket({ ...UNSEEDED, outcomes: [CLEAN, CLEAN, { ...CLEAN, code }] }),
				).toStrictEqual(breached)
			}
			expect(classifyTicket({ ...UNSEEDED, outcomes: [CLEAN, CLEAN, undefined] })).toStrictEqual(
				breached,
			)
			for (const breach of [
				{ ...CLEAN, duration: LIMITS.threshold.duration + 1 },
				{ ...CLEAN, cpu: CLEAN.duration * (LIMITS.threshold.cores + 1) },
				{ ...CLEAN, memory: LIMITS.threshold.memory + 1 },
				{ ...CLEAN, processes: LIMITS.threshold.processes + 1 },
			]) {
				expect(isBreach(breach, LIMITS.threshold)).toBe(true)
				expect(classifyTicket({ ...UNSEEDED, outcomes: [CLEAN, CLEAN, breach] })).toStrictEqual(
					breached,
				)
			}
			// The control: the same records with no breach read light, with their peaks.
			expect(isBreach(CLEAN, LIMITS.threshold)).toBe(false)
			expect(
				classifyTicket({ ...UNSEEDED, outcomes: [CLEAN, CLEAN, { ...CLEAN, memory: 7 }] }),
			).toStrictEqual({
				light: {
					cores: CLEAN.cpu / CLEAN.duration,
					memory: CLEAN.memory,
					processes: CLEAN.processes,
				},
				basis: 'records',
			})
			expect(RECENT_RUNS).toBe(3)
		})

		it('seeds by kind: light before any record and demoted by a breach, heavy whatever the records', () => {
			const { cores, memory, processes } = LIMITS.threshold
			const threshold = { light: { cores, memory, processes }, basis: 'threshold' }
			expect(classifyTicket(SEEDED)).toStrictEqual(threshold)
			expect(classifyTicket({ ...SEEDED, outcomes: [CLEAN] })).toStrictEqual(threshold)
			expect(
				classifyTicket({ ...SEEDED, outcomes: [CLEAN, { ...CLEAN, processes: processes + 1 }] }),
			).toStrictEqual({ light: undefined, basis: 'breach' })
			expect(
				classifyTicket({ ...UNSEEDED, seed: 'heavy', outcomes: [CLEAN, CLEAN, CLEAN] }),
			).toStrictEqual({ light: undefined, basis: 'heavy' })
			expect(
				classifyTicket({ ...SEEDED, solo: true, outcomes: [CLEAN, CLEAN, CLEAN] }),
			).toStrictEqual({ light: undefined, basis: 'solo' })
			expect(
				classifyTicket({ ...SEEDED, edits: true, outcomes: [CLEAN, CLEAN, CLEAN] }),
			).toStrictEqual({ light: undefined, basis: 'edits' })
			expect(measurePeak([CLEAN, { ...CLEAN, memory: CLEAN.memory * 2 }])).toStrictEqual({
				cores: CLEAN.cpu / CLEAN.duration,
				memory: CLEAN.memory * 2,
				processes: CLEAN.processes,
			})
		})

		it.each([
			['an install', [...NPM, 'ci', '--ignore-scripts'], 'heavy'],
			['the full suite through npm', [...NPM, 'test'], 'heavy'],
			['the release chain', [...NPM, 'run', 'prepublishOnly'], 'heavy'],
			['the release steps', ['node', 'scripts/steps.ts'], 'heavy'],
			['a study', ['node', 'dist/bin/main.js', 'study', 'run'], 'heavy'],
			['a journey project', [...VITEST, '--project', 'journey'], 'heavy'],
			['a capture', [...NPM, 'run', 'test:capture'], 'heavy'],
			['a live-service run', [...NPM, 'run', 'test:live'], 'heavy'],
			['one live service suite script', [...NPM, 'run', 'test:service:ollama'], 'heavy'],
			['a bare live-service prefix script', [...NPM, 'run', 'test:service:'], 'light'],
			['a live-service script with no service', [...NPM, 'run', 'test:service'], 'light'],
			['the pack-and-install script', [...NPM, 'run', 'test:distribution'], 'heavy'],
			['the source aggregate script', [...NPM, 'run', 'test:src'], 'heavy'],
			['the application aggregate script', [...NPM, 'run', 'test:app'], 'heavy'],
			['one live service project', [...VITEST, '--project', 'service:ollama'], 'heavy'],
			[
				'one live service project in the equals form',
				[...VITEST, '--project=service:search'],
				'heavy',
			],
			['a bare live-service prefix project', [...VITEST, '--project', 'service:'], 'light'],
			['a live-service project with no service', [...VITEST, '--project', 'service'], 'light'],
			['the benchmark script', [...NPM, 'run', 'test:bench'], 'heavy'],
			['a direct vitest bench run', ['vitest', 'bench'], 'heavy'],
			[
				'a scoped vitest bench project',
				[...VITEST.slice(0, 2), 'bench', '--project', 'probe (bench)', '--mode', 'benchmark'],
				'heavy',
			],
			['a vitest bench file run', ['npx', 'vitest', 'bench', 'tests/a.bench.ts'], 'heavy'],
			['a vitest list run', ['npx', 'vitest', 'list', '--project', 'skills'], undefined],
			['a whole browser project', [...VITEST, '--project', 'src:browser'], 'heavy'],
			['a whole Vue project', [...VITEST, '--project', 'app:vue'], 'heavy'],
			['a whole styles project', [...VITEST, '--project', 'src:styles'], 'heavy'],
			['a whole styles project in the equals form', [...VITEST, '--project=app:styles'], 'heavy'],
			[
				'one styles test file',
				[...VITEST, '--project', 'src:styles', 'tests/src/styles/tokens.test.ts'],
				'light',
			],
			[
				'one browser test file',
				[...VITEST, '--project', 'src:browser', 'tests/src/browser/x.test.ts'],
				'light',
			],
			['a wildcard project filter', [...VITEST, '--project', 'src:*'], 'heavy'],
			[
				'a full run with a dotted report flag',
				[...VITEST, '--reporter=json', '--outputFile.json', 'tmp/r.json'],
				'heavy',
			],
			[
				'a report path beside one project',
				[...VITEST, '--project', 'skills', '--outputFile', 'tmp/r.json'],
				'light',
			],
			['the full suite through Vitest', [...VITEST], 'heavy'],
			['a format check', [...NPM, 'run', 'format:check'], 'light'],
			['a lint check', [...NPM, 'run', 'lint:check'], 'light'],
			['a type check through npm', [...NPM, 'run', 'check'], 'light'],
			[
				'a type check through tsc',
				['npx.cmd', '--yes', 'tsc', '--noEmit', '-p', 'x.json'],
				'light',
			],
			['one project', [...NPM, 'run', 'test:skills'], 'light'],
			['named files', [...VITEST, '--project', 'skills', 'tests/a/lane.test.ts'], 'light'],
			['one project in the equals form', ['npx', 'vitest', 'run', '--project=skills'], 'light'],
			['an oxfmt check', ['oxfmt.exe', '--check', '.'], 'light'],
			['an oxlint run', ['node', 'node_modules/oxlint/bin/oxlint', '.'], 'light'],
			['a build', [...NPM, 'run', 'build'], undefined],
			['a lint fix', ['oxlint', '--fix', '.'], undefined],
			['two projects', [...VITEST, '--project', 'skills', '--project', 'policy'], 'heavy'],
			['a directory filter', [...VITEST, 'tests/agents/'], undefined],
			['one project of the source aggregate', [...NPM, 'run', 'test:src:core'], 'light'],
			['inline code', ['node', '-e', 'process.exit(0)'], undefined],
			['a checkout path that holds a heavy word', ['/live/node', '/live/oxlint', '.'], 'light'],
			[
				'one project through npm exec',
				[...NPM, 'exec', '--', 'vitest', 'run', '--project', 'skills'],
				'light',
			],
			['the full suite through npm exec', [...NPM, 'exec', '--', 'vitest', 'run'], 'heavy'],
			['a format check through npm exec', [...NPM, 'exec', '--', 'oxfmt', '--check', '.'], 'light'],
			['a type check through npm x', [...NPM, 'x', '--', 'tsc', '--noEmit'], 'light'],
			['a type check through pnpm exec', ['pnpm', 'exec', 'tsc', '--noEmit'], 'light'],
			[
				'a tool before the bare -- of npm exec',
				[...NPM, 'exec', 'vitest', '--', 'run', '--project=skills'],
				'light',
			],
			[
				'a package flag through npx',
				['npx', '--package', 'typescript', 'tsc', '--noEmit'],
				'light',
			],
			[
				'a tool flag -c through npx',
				['npx', 'vitest', 'run', '-c', 'vite.config.ts', '--project', 'skills'],
				'light',
			],
			['inline code through npm exec', [...NPM, 'exec', '-c', 'vitest run'], undefined],
			[
				'a type check through npm --prefix exec',
				[...NPM, '--prefix', 'packages/a', 'exec', '--', 'tsc', '--noEmit'],
				'light',
			],
			[
				'a type check through npm -w before exec',
				[...NPM, '-w', 'packages/a', 'exec', 'tsc', '--noEmit'],
				'light',
			],
			[
				'a format check through npm --workspace before exec',
				[...NPM, '--workspace', 'a', 'exec', '--', 'oxfmt', '--check', '.'],
				'light',
			],
			[
				'one project through npm exec -w',
				[...NPM, 'exec', '-w', 'packages/a', '--', 'vitest', 'run', '--project', 'skills'],
				'light',
			],
			[
				'a type check through npm exec --workspace',
				[...NPM, 'exec', '--workspace', 'a', 'tsc', '--noEmit'],
				'light',
			],
			['a script beside npm --prefix', [...NPM, '--prefix', 'a', 'run', 'test:skills'], 'light'],
			['a type check through pnpx', ['pnpx', 'tsc', '--noEmit'], 'light'],
			['a format check through bunx', ['bunx.exe', 'oxfmt', '--check', '.'], 'light'],
			['the full suite through pnpm -w', ['pnpm', '-w', 'test'], 'heavy'],
			['a type check through pnpm -w run', ['pnpm', '-w', 'run', 'check'], 'light'],
			[
				'a type check through pnpm --filter exec',
				['pnpm', '--filter', 'a', 'exec', 'tsc', '--noEmit'],
				'light',
			],
			[
				'a type check through pnpm -C exec',
				['pnpm', '-C', 'a', 'exec', 'tsc', '--noEmit'],
				'light',
			],
			['a type check through pnpm --dir run', ['pnpm', '--dir', 'a', 'run', 'check'], 'light'],
			[
				'a type check through pnpm -F exec',
				['pnpm', '-F', 'a', 'exec', 'tsc', '--noEmit'],
				'light',
			],
			['a type check through yarn --cwd run', ['yarn', '--cwd', 'a', 'run', 'check'], 'light'],
			['a type check through bun --cwd run', ['bun', '--cwd', 'a', 'run', 'check'], 'light'],
			['a type check through pnpm dlx', ['pnpm', 'dlx', 'tsc', '--noEmit'], 'light'],
			['inline text through npx --call', ['npx', '--call', 'tsc --noEmit'], undefined],
			[
				'a mutate --restore run',
				[
					'node',
					'.agents/skills/orkestrel-falsify/scripts/mutate.ts',
					'--restore',
					'tmp/probes/mutate/run-x',
				],
				'heavy',
			],
		])('seeds %s', (_name, command, expected) => {
			expect(readSeed(command)).toBe(expected)
		})

		it('excludes a fast failure and a run that sampled nothing from proof, keeps a failed light run light, and demotes a breaching failure', () => {
			const fast = { ...CLEAN, code: 127, processes: 0 }
			const unsampled = { ...CLEAN, processes: 0 }
			const failed = { ...CLEAN, code: 1 }
			const { cores, memory, processes } = LIMITS.threshold
			expect(isBreach(fast, LIMITS.threshold)).toBe(false)
			expect(isCleanOutcome(fast, LIMITS.threshold)).toBe(false)
			expect(isCleanOutcome(unsampled, LIMITS.threshold)).toBe(false)
			expect(isCleanOutcome(failed, LIMITS.threshold)).toBe(false)
			expect(isCleanOutcome(undefined, LIMITS.threshold)).toBe(false)
			expect(classifyTicket({ ...UNSEEDED, outcomes: [fast, fast, fast] })).toStrictEqual({
				light: undefined,
				basis: 'unproven',
			})
			expect(
				classifyTicket({ ...UNSEEDED, outcomes: [unsampled, unsampled, unsampled] }).basis,
			).toBe('unproven')
			expect(classifyTicket({ ...SEEDED, outcomes: [CLEAN, failed, CLEAN] })).toStrictEqual({
				light: { cores, memory, processes },
				basis: 'threshold',
			})
			expect(
				classifyTicket({
					...SEEDED,
					outcomes: [CLEAN, { ...failed, memory: memory + 1 }, CLEAN],
				}),
			).toStrictEqual({ light: computeUnprovenFootprint(LIMITS), basis: 'threshold' })
			expect(
				classifyTicket({
					...SEEDED,
					outcomes: [CLEAN, CLEAN, { ...failed, memory: memory + 1 }],
				}),
			).toStrictEqual({ light: undefined, basis: 'breach' })
			// The control: three clean runs prove the key.
			expect(isCleanOutcome(CLEAN, LIMITS.threshold)).toBe(true)
			expect(classifyTicket({ ...UNSEEDED, outcomes: [CLEAN, CLEAN, CLEAN] }).basis).toBe('records')
		})

		it('summarizes records as breach, proven, or unproven', () => {
			expect(summarizeOutcomes([], LIMITS.threshold)).toBe('unproven')
			expect(summarizeOutcomes([CLEAN, CLEAN], LIMITS.threshold)).toBe('unproven')
			expect(summarizeOutcomes([CLEAN, CLEAN, CLEAN], LIMITS.threshold)).toBe('proven')
			expect(summarizeOutcomes([CLEAN, CLEAN, { ...CLEAN, code: 1 }], LIMITS.threshold)).toBe(
				'unproven',
			)
			expect(summarizeOutcomes([CLEAN, CLEAN, CLEAN, undefined], LIMITS.threshold)).toBe('breach')
			expect(isBasis('family')).toBe(true)
			expect(isBasis('light')).toBe(false)
		})

		it('runs a seeded light command at its proven family peak and bounds unproven light footprints by budget per slot', () => {
			const family = { ...CLEAN, memory: GIB }
			const outcome = classifyTicket({
				...SEEDED,
				limits: LIVE_LIMITS,
				familyOutcomes: [family, family, family],
			})
			expect(outcome).toStrictEqual({ light: measurePeak([family]), basis: 'family' })
			expect(fitsBudget([measurePeak([family]), measurePeak([family])], LIVE_LIMITS)).toBe(true)
			const unprovenUsage = computeUnprovenFootprint(LIVE_LIMITS)
			const threshold = classifyTicket({ ...SEEDED, limits: LIVE_LIMITS })
			expect(threshold).toStrictEqual({ light: unprovenUsage, basis: 'threshold' })
			expect(fitsBudget([unprovenUsage, unprovenUsage, unprovenUsage], LIVE_LIMITS)).toBe(true)
			expect(isLimits(LIVE_LIMITS)).toBe(true)
			// The controls: an unseeded command and a family short of proof never read the family.
			expect(
				classifyTicket({
					...UNSEEDED,
					limits: LIVE_LIMITS,
					familyOutcomes: [family, family, family],
				}),
			).toStrictEqual({ light: undefined, basis: 'unproven' })
			expect(
				classifyTicket({ ...SEEDED, limits: LIVE_LIMITS, familyOutcomes: [family, family] }).basis,
			).toBe('threshold')
		})

		it('reads the median duration of the readable records', () => {
			expect(readMedianDuration([])).toBeUndefined()
			expect(readMedianDuration([undefined])).toBeUndefined()
			expect(
				readMedianDuration([
					{ ...CLEAN, duration: 30 },
					{ ...CLEAN, duration: 10 },
					{ ...CLEAN, duration: 20 },
				]),
			).toBe(20)
			expect(
				readMedianDuration([{ ...CLEAN, duration: 10 }, undefined, { ...CLEAN, duration: 15 }]),
			).toBe(13)
		})

		it('reads a record with or without its context and refuses a malformed context field', () => {
			const full = {
				...CLEAN,
				waited: 5,
				command: ['npm', 'run', 'check'],
				cwd: 'C:/checkout',
				family: 'npm:run:check',
				basis: 'records',
				progress: 'C:/checkout/tmp/runs/lane.jsonl',
				commit: COMMIT,
			}
			expect(isOutcome(CLEAN)).toBe(true)
			expect(isOutcome(full)).toBe(true)
			for (const malformed of [
				{ waited: -1 },
				{ command: ['npm', 1] },
				{ command: 'npm run check' },
				{ cwd: 1 },
				{ family: 1 },
				{ basis: 'light' },
				{ progress: 1 },
				{ commit: 1 },
			]) {
				expect(isOutcome({ ...full, ...malformed })).toBe(false)
			}
		})

		it('builds a record with each defined context field and no other', () => {
			const tally = { cpu: new Map([['1:1', 40]]), memory: 9, processes: 2 }
			expect(Object.keys(buildOutcome(tally, 1000, 0))).toStrictEqual([
				'duration',
				'cpu',
				'memory',
				'processes',
				'code',
			])
			expect(
				buildOutcome(tally, 1000, 1, {
					waited: 7,
					command: ['tsc'],
					cwd: 'C:/checkout',
					family: undefined,
					basis: 'unproven',
					progress: undefined,
					commit: COMMIT,
				}),
			).toStrictEqual({
				duration: 1000,
				cpu: 40,
				memory: 9,
				processes: 2,
				code: 1,
				waited: 7,
				command: ['tsc'],
				cwd: 'C:/checkout',
				basis: 'unproven',
				commit: COMMIT,
			})
		})

		it('reads a relative path by its base name, so a folder name seeds nothing', () => {
			expect(readWords(['tests/journeys/'])).toStrictEqual(['journeys'])
			expect(readWords(['tests\\src\\captures\\a.test.ts'])).toStrictEqual(['a', 'test', 'ts'])
			expect(readWords(['test:capture'])).toStrictEqual(['test', 'capture'])
			expect(
				readSeed([
					...VITEST,
					'--project',
					'src:browser',
					'tests/src/browser/captures/Portfolio.test.ts',
				]),
			).toBe('light')
			// The control: a journeys directory and a capture script still seed heavy.
			expect(readSeed([...VITEST, 'tests/journeys/'])).toBe('heavy')
			expect(readSeed([...NPM, 'run', 'test:capture'])).toBe('heavy')
		})

		it('seeds a whole browser face suite heavy through its script, as through its project', () => {
			expect(readSeed([...NPM, 'run', 'test:src:browser'])).toBe('heavy')
			expect(readSeed([...NPM, 'run', 'test:app:vue'])).toBe('heavy')
			expect(readSeed([...NPM, 'run', 'test:src:styles'])).toBe('heavy')
			expect(readSeed([...VITEST, '--project', 'src:browser'])).toBe('heavy')
			expect(readSeed([...VITEST, '--project', 'src:styles'])).toBe('heavy')
			// The controls: another project's suite and browser or styles type checks stay light.
			expect(readSeed([...NPM, 'run', 'test:src:core'])).toBe('light')
			expect(readSeed([...NPM, 'run', 'check:src:browser'])).toBe('light')
			expect(readSeed([...NPM, 'run', 'check:src:styles'])).toBe('light')
		})

		it('reads through cmd /c to the tool it names, and refuses shell text', () => {
			expect(readTool(['cmd.exe', '/C', 'npx', 'tsc', '--noEmit'])).toStrictEqual([
				'tsc',
				'--noEmit',
			])
			expect(readSeed(['cmd', '/c', 'npm', 'run', 'check'])).toBe('light')
			// The controls: quoted shell text and an operator read as cmd, which seeds nothing.
			expect(readTool(['cmd', '/c', 'npm run check && npm test'])).toStrictEqual([
				'cmd',
				'/c',
				'npm run check && npm test',
			])
			expect(readSeed(['cmd', '/c', 'npm run check && npm test'])).toBeUndefined()
			expect(readSeed(['cmd', '/c', 'npm', 'run', 'check', '&&', 'npm', 'test'])).toBeUndefined()
			expect(readSeed(['cmd', '/c', 'npm', 'run', 'check', '>', 'out.txt'])).toBeUndefined()
		})

		it.each([
			['a script', [...NPM, 'run', 'format:check'], 'npm:run:format:check'],
			['an install', [...NPM, 'ci'], 'npm:ci'],
			[
				'a file run',
				[...VITEST, '--project', 'skills', 'tests/a/b.test.ts'],
				'vitest:run:skills:files',
			],
			[
				'a project run',
				['npx', 'vitest', 'run', '--project=skills', '--project', 'policy', '--project', 'skills'],
				'vitest:run:policy,skills:all',
			],
			['a full run', [...VITEST], 'vitest:run:*:all'],
			['a format check', ['oxfmt', '--check', '.'], 'oxfmt:check'],
			['a format write', ['prettier', '.'], 'prettier:write'],
			['a lint fix', ['oxlint', '--fix', '.'], 'oxlint:fix'],
			['a lint check', ['eslint', '.'], 'eslint:check'],
			['a type check', ['npx', 'tsc', '--noEmit'], 'tsc:check'],
			['an emit', ['vue-tsc', '-p', 'x.json'], 'vue-tsc:emit'],
			[
				'a mutation',
				['node', '.agents/skills/orkestrel-falsify/scripts/mutate.ts', '--restore', 'x'],
				'mutate',
			],
			['another tool', ['node', 'scripts/steps.ts'], 'steps'],
			['inline code', ['node', '-e', ''], undefined],
		])('names the family of %s', (_name, command, expected) => {
			expect(renderFamily(command)).toBe(expected)
		})

		it('normalizes wrapped oxlint and oxfmt CLI entry paths when naming the family', () => {
			expect(renderFamily(['node', 'node_modules/oxlint/dist/cli.js', '.'])).toBe('oxlint:check')
			expect(renderFamily(['node', 'node_modules/oxlint/dist/cli.js', '--fix', '.'])).toBe(
				'oxlint:fix',
			)
			expect(renderFamily(['node', 'node_modules/oxfmt/dist/cli.js', '--check', '.'])).toBe(
				'oxfmt:check',
			)
			expect(renderFamily(['node', 'node_modules/oxfmt/dist/cli.js', '.'])).toBe('oxfmt:write')
			expect(resolveCanonicalTool('node_modules/oxlint/dist/cli.js', true)).toBe('oxlint')
			expect(resolveCanonicalTool('node_modules/oxfmt/dist/cli.js', true)).toBe('oxfmt')
			expect(resolveCanonicalTool('oxlint.cmd', true)).toBeUndefined()
			expect(resolveCanonicalTool('oxlint.cmd', false)).toBe('oxlint')
		})

		it('keys a family apart from a command key, by directory and family', () => {
			const cwd = realpathSync(WORKSPACE_ROOT)
			expect(renderFamilyKey(cwd, 'tsc:check')).toMatch(/^[0-9a-f]{64}$/u)
			expect(renderFamilyKey(cwd, 'tsc:check')).not.toBe(renderFamilyKey(cwd, 'tsc:emit'))
			expect(renderFamilyKey(cwd, 'tsc:check')).not.toBe(renderFamilyKey(dirname(cwd), 'tsc:check'))
			expect(renderFamilyKey(cwd, 'tsc')).not.toBe(renderKey(cwd, ['tsc']))
		})

		it('reads the commit from HEAD, a loose ref, packed refs, and a worktree, with no process', () => {
			const scratch = createScratch({ prefix: 'lane-git-' })
			onTestFinished(() => scratch.destroy())
			scratch.write('main/.git/HEAD', 'ref: refs/heads/main\n')
			scratch.write('main/.git/refs/heads/main', `${COMMIT}\n`)
			scratch.ensure('main/nested/deep')
			expect(findGitRoot(join(scratch.path, 'main', 'nested', 'deep'))).toBe(
				normalizeDirectory(join(scratch.path, 'main')),
			)
			expect(readCommit(join(scratch.path, 'main', 'nested', 'deep'))).toBe(COMMIT)
			scratch.write('packed/.git/HEAD', 'ref: refs/heads/topic\n')
			scratch.write(
				'packed/.git/packed-refs',
				`# pack-refs with: peeled fully-peeled sorted\n${OTHER_COMMIT} refs/heads/other\n${COMMIT} refs/heads/topic\n^${OTHER_COMMIT}\n`,
			)
			expect(readCommit(join(scratch.path, 'packed'))).toBe(COMMIT)
			scratch.write('detached/.git/HEAD', `${OTHER_COMMIT}\n`)
			expect(readCommit(join(scratch.path, 'detached'))).toBe(OTHER_COMMIT)
			scratch.write('shared/.git/packed-refs', `${OTHER_COMMIT} refs/heads/feature\n`)
			scratch.write('shared/.git/worktrees/tree/HEAD', 'ref: refs/heads/feature\n')
			scratch.write('shared/.git/worktrees/tree/commondir', '../..\n')
			scratch.write(
				'tree/.git',
				`gitdir: ${join(scratch.path, 'shared', '.git', 'worktrees', 'tree')}\n`,
			)
			expect(readCommit(join(scratch.path, 'tree'))).toBe(OTHER_COMMIT)
			// The controls: an unborn branch and a directory outside any checkout name no commit.
			scratch.write('unborn/.git/HEAD', 'ref: refs/heads/main\n')
			expect(readCommit(join(scratch.path, 'unborn'))).toBeUndefined()
			scratch.ensure('outside')
			expect(findGitRoot(join(scratch.path, 'outside'))).toBeUndefined()
			expect(readCommit(join(scratch.path, 'outside'))).toBeUndefined()
		})

		it('injects a progress file only under a checkout that ignores tmp and names the progress plugin, and keeps a caller file', () => {
			const scratch = createScratch({ prefix: 'lane-progress-' })
			onTestFinished(() => scratch.destroy())
			scratch.ensure('plugin/.git')
			scratch.write('plugin/.gitignore', '# outputs\nnode_modules\n/tmp/\n')
			scratch.write(
				'plugin/vite.config.ts',
				"import { createProgressPlugin } from '@orkestrel/test/server'\n",
			)
			scratch.ensure('plugin/packages/a')
			const root = normalizeDirectory(join(scratch.path, 'plugin'))
			expect(findProgressRoot(join(root, 'packages', 'a'))).toBe(root)
			const destination = resolveProgressDestination(
				join(root, 'packages', 'a'),
				{},
				42,
				FIRST_TOKEN,
			)
			expect(destination).toStrictEqual({
				path: join(root, 'tmp', 'runs', renderProgressName(42, FIRST_TOKEN)),
				injected: true,
				directory: join(root, 'tmp', 'runs'),
			})
			expect(renderProgressName(42, FIRST_TOKEN)).toBe(`lane-000000000000042-${FIRST_TOKEN}.jsonl`)
			expect(existsSync(join(root, 'tmp'))).toBe(false)
			expect(
				resolveProgressDestination(
					root,
					{ [PROGRESS_VARIABLE.toLowerCase()]: 'own.jsonl' },
					42,
					FIRST_TOKEN,
				),
			).toStrictEqual({ path: join(root, 'own.jsonl'), injected: false, directory: undefined })
			expect(
				resolveProgressDestination(root, { [PROGRESS_VARIABLE]: '' }, 42, FIRST_TOKEN)?.injected,
			).toBe(true)
			// The controls: a checkout that names no plugin, as @orkestrel/test's does, and one with no .gitignore.
			scratch.ensure('bare/.git')
			scratch.write('bare/.gitignore', 'tmp\n')
			scratch.write('bare/vite.config.ts', 'export default {}\n')
			expect(findProgressRoot(join(scratch.path, 'bare'))).toBeUndefined()
			expect(
				resolveProgressDestination(join(scratch.path, 'bare'), {}, 42, FIRST_TOKEN),
			).toBeUndefined()
			scratch.ensure('unignored/.git')
			scratch.write('unignored/vite.config.mts', 'createProgressPlugin()\n')
			expect(findProgressRoot(join(scratch.path, 'unignored'))).toBeUndefined()
			scratch.write('unignored/.gitignore', 'tmp/cache\n')
			expect(findProgressRoot(join(scratch.path, 'unignored'))).toBeUndefined()
		})

		it('prunes injected progress files past the age and count bounds and keeps every other file', () => {
			const scratch = createScratch({ prefix: 'lane-runs-' })
			onTestFinished(() => scratch.destroy())
			const now = Date.now()
			const stale = renderProgressName(now - HISTORY_AGE_MS - 1, FIRST_TOKEN)
			const fresh = Array.from({ length: PROGRESS_FILES + 1 }, (_value, index) =>
				renderProgressName(now - index, randomUUID()),
			)
			for (const name of [stale, ...fresh, 'journey.progress.jsonl', 'lane-notes.jsonl']) {
				scratch.write(name, '{}\n')
			}
			const pruned = pruneProgress(scratch.path, now)
			expect(pruned.removed.toSorted()).toStrictEqual([stale, fresh.at(-1)].toSorted())
			expect(pruned.skipped).toStrictEqual([])
			expect(readNames(scratch.path)).toContain('journey.progress.jsonl')
			expect(readNames(scratch.path)).toContain('lane-notes.jsonl')
			expect(readNames(scratch.path)).toHaveLength(PROGRESS_FILES + 2)
			expect(pruneProgress(join(scratch.path, 'absent'), now)).toStrictEqual({
				removed: [],
				skipped: [],
			})
		})

		it('covers a name an entry equals or a longer name a colon-ending entry opens', () => {
			const names = ['distribution', 'service:']
			expect(matchesHeavyName('distribution', names)).toBe(true)
			expect(matchesHeavyName('service:ollama', names)).toBe(true)
			expect(matchesHeavyName('service:', names)).toBe(false)
			expect(matchesHeavyName('service', names)).toBe(false)
			expect(matchesHeavyName('distributions', names)).toBe(false)
			expect(matchesHeavyName('src:service:ollama', names)).toBe(false)
			expect(matchesHeavyName('test:service:ollama', HEAVY_SCRIPTS)).toBe(true)
			expect(matchesHeavyName('test:service', HEAVY_SCRIPTS)).toBe(false)
			expect(matchesHeavyName('service:ollama', HEAVY_PROJECTS)).toBe(true)
			expect(matchesHeavyName('service', HEAVY_PROJECTS)).toBe(false)
		})

		it('fits the slots and each budget, and the boundary fits', () => {
			const usage = { cores: 1, memory: 100, processes: 10 }
			const limits = { ...LIMITS, slots: 2, budget: { cores: 2, memory: 200, processes: 20 } }
			expect(fitsBudget([usage, usage], limits)).toBe(true)
			expect(fitsBudget([usage, usage, { cores: 0, memory: 0, processes: 0 }], limits)).toBe(false)
			expect(fitsBudget([usage, { ...usage, cores: 1.5 }], limits)).toBe(false)
			expect(fitsBudget([usage, { ...usage, memory: 101 }], limits)).toBe(false)
			expect(fitsBudget([usage, { ...usage, processes: 11 }], limits)).toBe(false)
		})

		it('reads limits.json as absent, unread, or limits and enforces threshold <= budget on every axis', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			expect(readLimits(bench.root)).toBe('absent')
			bench.limit({ ...LIMITS, slots: 0 })
			expect(readLimits(bench.root)).toBe('unread')
			bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, duration: -1 } })
			expect(readLimits(bench.root)).toBe('unread')
			bench.limit(LIMITS)
			expect(readLimits(bench.root)).toStrictEqual(LIMITS)
			expect(isLimits(LIMITS)).toBe(true)
			expect(scanLimitsProblems(LIMITS)).toStrictEqual([])
			const equal = {
				slots: 2,
				budget: { cores: 4.5, memory: 2 * GIB, processes: 12 },
				threshold: { duration: 300_000, cores: 4.5, memory: 2 * GIB, processes: 12 },
			}
			expect(scanLimitsProblems(equal)).toStrictEqual([])
			expect(isLimits(equal)).toBe(true)
			bench.limit(equal)
			expect(readLimits(bench.root)).toStrictEqual(equal)
			const invertedCores = {
				...equal,
				threshold: { ...equal.threshold, cores: 4.6 },
			}
			expect(scanLimitsProblems(invertedCores)).toStrictEqual([
				'threshold.cores (4.6) exceeds budget.cores (4.5)',
			])
			expect(isLimits(invertedCores)).toBe(false)
			bench.limit(invertedCores)
			expect(readLimits(bench.root)).toBe('unread')
			const invertedMemory = {
				...equal,
				threshold: { ...equal.threshold, memory: 2 * GIB + 1 },
			}
			expect(scanLimitsProblems(invertedMemory)).toStrictEqual([
				`threshold.memory (${String(2 * GIB + 1)}) exceeds budget.memory (${String(2 * GIB)})`,
			])
			expect(isLimits(invertedMemory)).toBe(false)
			bench.limit(invertedMemory)
			expect(readLimits(bench.root)).toBe('unread')
			const invertedProcesses = {
				...equal,
				threshold: { ...equal.threshold, processes: 13 },
			}
			expect(scanLimitsProblems(invertedProcesses)).toStrictEqual([
				'threshold.processes (13) exceeds budget.processes (12)',
			])
			expect(isLimits(invertedProcesses)).toBe(false)
			bench.limit(invertedProcesses)
			expect(readLimits(bench.root)).toBe('unread')
			const multiInverted = {
				slots: 2,
				budget: { cores: 6.36, memory: 2_445_656_064, processes: 8 },
				threshold: { duration: 396_388, cores: 3.18, memory: 3_110_184_960, processes: 35 },
			}
			expect(scanLimitsProblems(multiInverted)).toStrictEqual([
				'threshold.memory (3110184960) exceeds budget.memory (2445656064)',
				'threshold.processes (35) exceeds budget.processes (8)',
			])
			expect(isLimits(multiInverted)).toBe(false)
			expect(scanLimitsProblems(null)).toStrictEqual(['limits must be a JSON object'])
			expect(scanLimitsProblems([])).toStrictEqual(['limits must be a JSON object'])
			const throwing = new Proxy(
				{},
				{
					has() {
						throw new Error('unreadable')
					},
				},
			)
			expect(isLimits(throwing)).toBe(false)
			expect(scanLimitsProblems(throwing)).toStrictEqual(['limits cannot be inspected'])
		})

		it('keys a command by the real working directory and the arguments', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const command = [process.execPath, '-e', '']
			const key = renderKey(realpathSync(WORKSPACE_ROOT), command)
			expect(join('root', HISTORY_DIRECTORY, key)).toBe(bench.history(command))
			expect(renderKey(realpathSync(WORKSPACE_ROOT), [...command, 'x'])).not.toBe(key)
		})

		it('writes each record once, lands two records of one key and one millisecond, and prunes', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const key = 'k'
			for (const [index, token] of [FIRST_TOKEN, SECOND_TOKEN, THIRD_TOKEN].entries()) {
				writeOutcome(bench.root, key, renderOutcomeName(index, token), CLEAN)
			}
			const same = renderOutcomeName(10, FIRST_TOKEN)
			writeOutcome(bench.root, key, same, { ...CLEAN, code: 1 })
			writeOutcome(bench.root, key, renderOutcomeName(10, SECOND_TOKEN), { ...CLEAN, code: 2 })
			expect(readOutcomeNames(bench.root, key)).toStrictEqual([
				renderOutcomeName(2, THIRD_TOKEN),
				same,
				renderOutcomeName(10, SECOND_TOKEN),
			])
			// The records end near the epoch, so the reading's clock sits a few milliseconds past them.
			expect(readOutcomes(bench.root, key, 20).map((outcome) => outcome?.code)).toStrictEqual([
				0, 1, 2,
			])
			expect(() => writeOutcome(bench.root, key, same, CLEAN)).toThrow('EEXIST')
			bench.scratch.write(
				join('root', HISTORY_DIRECTORY, key, renderOutcomeName(11, THIRD_TOKEN)),
				'{',
			)
			expect(readOutcomes(bench.root, key, 20).at(-1)).toBeUndefined()
		})

		it('reads only records written inside the age bound, in the history and the families directory', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const now = Date.now()
			const edge = now - HISTORY_AGE_MS
			for (const [directory, code] of [
				[HISTORY_DIRECTORY, 0],
				[FAMILIES_DIRECTORY, 5],
			] as const) {
				writeOutcome(
					bench.root,
					'k',
					renderOutcomeName(edge - 3, FIRST_TOKEN),
					{ ...CLEAN, code: 9 },
					directory,
				)
				writeOutcome(
					bench.root,
					'k',
					renderOutcomeName(edge - 2, SECOND_TOKEN),
					{ ...CLEAN, code: 9 },
					directory,
				)
				writeOutcome(
					bench.root,
					'k',
					renderOutcomeName(edge, THIRD_TOKEN),
					{ ...CLEAN, code },
					directory,
				)
				expect(
					readOutcomes(bench.root, 'k', now, directory).map((outcome) => outcome?.code),
				).toStrictEqual([code])
				// The control: one millisecond later the edge record ages out too.
				expect(readOutcomes(bench.root, 'k', now + 1, directory)).toStrictEqual([])
			}
			expect(readOutcomeTime(renderOutcomeName(edge, FIRST_TOKEN))).toBe(edge)
			expect(readOutcomeTime('seeded.json')).toBeUndefined()
		})

		it('reads a ticket without the optional fields as heavy and refuses malformed ones', () => {
			const ticket = buildTicket(FIRST_TOKEN, 'plain')
			expect('light' in ticket || 'solo' in ticket).toBe(false)
			expect(isTicket(ticket)).toBe(true)
			expect(isTicket({ ...ticket, light: { cores: 1 } })).toBe(false)
			expect(isTicket({ ...ticket, solo: 'yes' })).toBe(false)
			const light = buildTicket(FIRST_TOKEN, 'light', USAGE, true)
			expect(light).toMatchObject({ light: USAGE, solo: 'timing' })
			expect(isTicket(light)).toBe(true)
		})

		it('parses a sample line by its marker and reads the ready line as no sample', () => {
			expect(parseSample('1|10 1 1000 20000 300;bad')).toStrictEqual({
				requested: true,
				gauges: [{ pid: 10, parent: 1, created: 1000, cpu: 2, memory: 300 }],
			})
			expect(parseSample('0|')).toStrictEqual({ requested: false, gauges: [] })
			expect(parseSample(READY_LINE)).toBeUndefined()
		})

		it('selects a run tree from rows, and none for a record without a launcher', () => {
			const rows = parseRows('10 1 1000\n11 10 1001\n12 1 1002')
			const run = { started: 1000, launcher: 10, command: undefined }
			expect(selectTree(rows, run, 2000)).toStrictEqual([10, 11])
			expect(selectTree(rows, { ...run, launcher: undefined }, 2000)).toBeUndefined()
		})

		it('extracts the command a mutation wraps and keys a mutation without its edits file', () => {
			const mutate = ['node', '.agents/skills/orkestrel-falsify/scripts/mutate.ts']
			expect(extractMutation([...mutate, '--edits', 'a.md', '--', 'npm', 'test'])).toStrictEqual([
				'npm',
				'test',
			])
			expect(extractMutation([...mutate, '--edits=a.md', '--', 'npm', 'test'])).toStrictEqual([
				'npm',
				'test',
			])
			expect(extractMutation([...mutate, '--restore', 'tmp/probes/mutate/run-x'])).toBeUndefined()
			expect(extractMutation([...mutate, '--edits', 'a.md', '--'])).toBeUndefined()
			expect(extractMutation(['node', 'cases.ts', '--edits', 'a.md', '--', 'x'])).toBeUndefined()
			expect(
				normalizeCommand([...mutate, '--edits', 'a.md', '--', 'x', '--edits', 'b.md']),
			).toStrictEqual([...mutate, '--', 'x', '--edits', 'b.md'])
			expect(normalizeCommand([...mutate, '--edits=a.md', '--', 'x'])).toStrictEqual([
				...mutate,
				'--',
				'x',
			])
			const other = ['node', 'cases.ts', '--edits', 'a.md', '--', 'x']
			expect(normalizeCommand(other)).toStrictEqual(other)
			expect(readExecTool(['--yes', '--', 'tsc', '--noEmit'])).toStrictEqual(['tsc', '--noEmit'])
			expect(readExecTool(['--yes'])).toStrictEqual([])
			expect(readExecTool(['--call=tsc'])).toStrictEqual([])
		})

		it('canonicalizes wrappers, strips transient output flags, splits equals flags, and preserves distinct invocations', () => {
			expect(
				normalizeCommand([
					'node',
					'C:/scoop/apps/nodejs22/node_modules/npm/bin/npm-cli.js',
					'run',
					'check',
				]),
			).toStrictEqual(['npm', 'run', 'check'])
			expect(normalizeCommand(['C:\\nodejs\\npm.cmd', 'run', 'check'])).toStrictEqual([
				'npm',
				'run',
				'check',
			])
			expect(
				normalizeCommand([
					'node',
					'C:\\nodejs\\node_modules\\npm\\bin\\npx-cli.js',
					'vitest',
					'run',
					'--project=skills',
				]),
			).toStrictEqual(['npx', 'vitest', 'run', '--project', 'skills'])
			expect(normalizeCommand(['npx.cmd', 'oxlint', '.'])).toStrictEqual(['npx', 'oxlint', '.'])
			expect(
				normalizeCommand([
					'node',
					'node_modules/vitest/vitest.mjs',
					'run',
					'--project=skills',
					'--config=vite.config.ts',
					'--reporter=json',
					'--outputFile.json=tmp/r.json',
					'--outputFile.progress',
					'tmp/p.jsonl',
					'--outputFile',
					'tmp/out.txt',
					'--bail=1',
					'--shard=1/2',
					'--mode=custom',
					'--no-cache',
					'tests/a.test.ts',
				]),
			).toStrictEqual([
				'vitest',
				'run',
				'--project',
				'skills',
				'--config',
				'vite.config.ts',
				'--reporter',
				'json',
				'--bail=1',
				'--shard=1/2',
				'--mode=custom',
				'--no-cache',
				'tests/a.test.ts',
			])
			expect(
				normalizeCommand([
					'node',
					'node_modules/oxlint/bin/oxlint',
					'--config',
					'.oxlintrc.json',
					'.',
				]),
			).toStrictEqual(['oxlint', '--config', '.oxlintrc.json', '.'])
			expect(normalizeCommand(['node_modules/.bin/oxfmt.cmd', '--check', '.'])).toStrictEqual([
				'oxfmt',
				'--check',
				'.',
			])
			expect(
				normalizeCommand([
					'node',
					'node_modules/typescript/bin/tsc',
					'--noEmit',
					'--project=configs/agents/tsconfig.skills.json',
				]),
			).toStrictEqual(['tsc', '--noEmit', '--project', 'configs/agents/tsconfig.skills.json'])
			expect(
				normalizeCommand([
					'node',
					'node_modules/vue-tsc/bin/vue-tsc.js',
					'--noEmit',
					'--project=tsconfig.vue.json',
				]),
			).toStrictEqual(['vue-tsc', '--noEmit', '--project', 'tsconfig.vue.json'])
			expect(
				normalizeCommand([
					process.execPath,
					'--experimental-strip-types',
					'.agents\\skills\\orkestrel-parallel\\scripts\\lane.ts',
					'--status',
				]),
			).toStrictEqual([
				'node',
				'--experimental-strip-types',
				'.agents/skills/orkestrel-parallel/scripts/lane.ts',
				'--status',
			])
			const inline = [process.execPath, '-e', 'console.log("a\\\\b")']
			expect(normalizeCommand(inline)).toStrictEqual(inline)
			expect(normalizeCommand(['node', '-p', '1+1'])).toStrictEqual(['node', '-p', '1+1'])
			expect(
				normalizeCommand([
					'node',
					'.agents/skills/orkestrel-publish/scripts/steps.ts',
					'--journal',
					'tmp/j1',
					'--no-ci',
				]),
			).toStrictEqual(['node', '.agents/skills/orkestrel-publish/scripts/steps.ts', '--no-ci'])
			expect(
				normalizeCommand([
					'node',
					'.agents/skills/orkestrel-publish/scripts/steps.ts',
					'--journal=tmp/j2',
					'--no-ci',
				]),
			).toStrictEqual(['node', '.agents/skills/orkestrel-publish/scripts/steps.ts', '--no-ci'])
			for (const script of ['wave', 'discovery', 'titles', 'census', 'interleave', 'result']) {
				expect(
					normalizeCommand([
						'node',
						`.agents/skills/test/scripts/${script}.ts`,
						'--fresh',
						'--from',
						'pin',
						'--to',
						'gates',
						'--out',
						'tmp/run1.json',
					]),
				).toStrictEqual([
					'node',
					`.agents/skills/test/scripts/${script}.ts`,
					'--fresh',
					'--from',
					'pin',
					'--to',
					'gates',
				])
				expect(
					normalizeCommand([
						'node',
						`.agents/skills/test/scripts/${script}.ts`,
						'--out=tmp/run2.json',
					]),
				).toStrictEqual(['node', `.agents/skills/test/scripts/${script}.ts`])
			}
			expect(
				normalizeCommand([
					'node',
					'.agents/skills/orkestrel-dispatch/scripts/receipt.ts',
					'--out=tmp/r1.json',
					'--fresh',
					'--',
					'node',
					'node_modules/vitest/vitest.mjs',
					'run',
					'--project=skills',
					'--outputFile.json=tmp/v.json',
				]),
			).toStrictEqual([
				'node',
				'.agents/skills/orkestrel-dispatch/scripts/receipt.ts',
				'--fresh',
				'--',
				'vitest',
				'run',
				'--project',
				'skills',
			])
			expect(normalizeCommand(['node', 'scripts/one.ts'])).not.toStrictEqual(
				normalizeCommand(['node', 'scripts/two.ts']),
			)
		})

		// Backslash rewriting in positional path arguments runs only when process.platform === 'win32'.
		it.runIf(process.platform === 'win32')(
			'normalizes Windows path separators in positional arguments while leaving regex flag values untouched',
			() => {
				expect(
					normalizeCommand([
						'vitest',
						'run',
						'--project',
						'skills',
						'-t',
						'reads a\\b',
						'--testNamePattern',
						'matches\\d+',
						'--tags-filter',
						'smoke\\1',
						'--config',
						'configs\\vite.config.ts',
						'tests\\agents\\skills\\orkestrel-parallel\\scripts\\lane.test.ts',
					]),
				).toStrictEqual([
					'vitest',
					'run',
					'--project',
					'skills',
					'-t',
					'reads a\\b',
					'--testNamePattern',
					'matches\\d+',
					'--tags-filter',
					'smoke\\1',
					'--config',
					'configs/vite.config.ts',
					'tests/agents/skills/orkestrel-parallel/scripts/lane.test.ts',
				])
				expect(
					normalizeCommand(['tsc', '--noEmit', '--project=configs\\agents\\tsconfig.skills.json']),
				).toStrictEqual(['tsc', '--noEmit', '--project', 'configs/agents/tsconfig.skills.json'])
			},
		)

		it('preserves regex flag arguments matching split flags without splitting equals tokens', () => {
			expect(normalizeCommand(['vitest', 'run', '-t', '--project=foo'])).toStrictEqual([
				'vitest',
				'run',
				'-t',
				'--project=foo',
			])
			expect(
				normalizeCommand([
					'vitest',
					'run',
					'--testNamePattern',
					'--config=vite.config.ts',
					'--tags-filter',
					'--reporter=json',
					'--project=skills',
				]),
			).toStrictEqual([
				'vitest',
				'run',
				'--testNamePattern',
				'--config=vite.config.ts',
				'--tags-filter',
				'--reporter=json',
				'--project',
				'skills',
			])
			expect(
				splitEqualsFlags(['-t', '--project=foo', '--project=skills'], ['--project']),
			).toStrictEqual(['-t', '--project=foo', '--project', 'skills'])
			expect(readProjects(['run', '-t', '--project=foo'])).toStrictEqual([])
			expect(readProjects(['run', '--project=skills', '-t', '--project=foo'])).toStrictEqual([
				'skills',
			])
			expect(readSeed(['vitest', 'run', '-t', '--project=foo'])).toBe('heavy')
			expect(renderFamily(['vitest', 'run', '-t', '--project=foo'])).toBe('vitest:run:*:all')
			expect(readSeed(['vitest', 'run', '--project=skills', '-t', '--project=foo'])).toBe('light')
		})

		it.each([
			['npm-cli wrapper', [...NPM, 'run', 'check']],
			['npm exec vitest', [...NPM, 'exec', '--', 'vitest', 'run', '--project=skills']],
			['npx vitest equals', ['npx.cmd', 'vitest', 'run', '--project=src:styles']],
			[
				'vitest capture outputFile',
				[
					...VITEST,
					'--project=skills',
					'--reporter=json',
					'--outputFile.json=tmp/capture.json',
					'--outputFile.progress=tmp/capture.jsonl',
					'-t',
					'keeps\\regex',
					'tests/agents/lane.test.ts',
				],
			],
			['vitest bench', ['node', 'node_modules/vitest/vitest.mjs', 'bench', 'tests/a.bench.ts']],
			['oxlint package entry', ['node', 'node_modules/oxlint/bin/oxlint', '.']],
			['oxlint cli entry check', ['node', 'node_modules/oxlint/dist/cli.js', '.']],
			['oxlint cli entry fix', ['node', 'node_modules/oxlint/dist/cli.js', '--fix', '.']],
			['oxfmt shim', ['node_modules/.bin/oxfmt.cmd', '--check', '.']],
			['oxfmt cli entry check', ['node', 'node_modules/oxfmt/dist/cli.js', '--check', '.']],
			['oxfmt cli entry write', ['node', 'node_modules/oxfmt/dist/cli.js', '.']],
			['vitest regex pattern matching split flag', ['vitest', 'run', '-t', '--project=foo']],
			[
				'tsc package entry',
				['node', 'node_modules/typescript/bin/tsc', '--noEmit', '-p', 'x.json'],
			],
			['vue-tsc package entry', ['node_modules/.bin/vue-tsc', '--noEmit']],
			[
				'steps with journal',
				['node', '.agents/skills/orkestrel-publish/scripts/steps.ts', '--journal', 'tmp/j'],
			],
			[
				'discovery with out',
				['node', '.agents/skills/orkestrel-harden/scripts/discovery.ts', '--out=tmp/study.json'],
			],
			[
				'mutate wrapping vitest',
				[
					'node',
					'.agents/skills/orkestrel-falsify/scripts/mutate.ts',
					'--edits',
					'tmp/edits.md',
					'--',
					...VITEST,
					'--project=skills',
					'--outputFile.json=tmp/m.json',
				],
			],
			['inline node', [process.execPath, '-e', 'console.log(1)']],
			['cmd /c check', ['cmd', '/c', 'npm', 'run', 'check']],
		])('preserves seed, family, and idempotency for %s', (_name, command) => {
			const normalized = normalizeCommand(command)
			expect(readSeed(normalized)).toBe(readSeed(command))
			expect(renderFamily(normalized)).toBe(renderFamily(command))
			expect(normalizeCommand(normalized)).toStrictEqual(normalized)
		})

		it('prunes keys past the age bound and past the count bound, newest kept', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const now = Date.now()
			const history = join('root', HISTORY_DIRECTORY)
			bench.scratch.write(
				join(history, 'stale', renderOutcomeName(now - HISTORY_AGE_MS - 1, FIRST_TOKEN)),
				'{}',
			)
			bench.scratch.write(
				join(history, 'edge', renderOutcomeName(now - HISTORY_AGE_MS, FIRST_TOKEN)),
				'{}',
			)
			bench.scratch.ensure(join(history, 'empty'))
			expect(pruneHistory(bench.root, now)).toStrictEqual({ removed: ['stale'], skipped: [] })
			expect(bench.scratch.names(history).toSorted()).toStrictEqual(['edge', 'empty'])
			expect(pruneHistory(bench.root, now)).toStrictEqual({ removed: [], skipped: [] })
			expect(HISTORY_KEYS).toBe(2048)
			const recent = Date.now() + 1000
			for (const [index, name] of ['k1', 'k2', 'k3', 'k4'].entries()) {
				bench.scratch.write(
					join(history, name, renderOutcomeName(recent + index, FIRST_TOKEN)),
					'{}',
				)
			}
			expect(pruneHistory(bench.root, now, HISTORY_DIRECTORY, 3).removed.toSorted()).toStrictEqual([
				'edge',
				'empty',
				'k1',
			])
			expect(bench.scratch.names(history).toSorted()).toStrictEqual(['k2', 'k3', 'k4'])
		})

		it('skips a stray file under the history and a history that is a file, and throws neither', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const now = Date.now()
			const history = join('root', HISTORY_DIRECTORY)
			bench.scratch.write(join(history, 'stray'), 'x')
			bench.scratch.write(
				join(history, 'stale', renderOutcomeName(now - HISTORY_AGE_MS - 1, FIRST_TOKEN)),
				'{}',
			)
			expect(pruneHistory(bench.root, now)).toStrictEqual({
				removed: ['stale'],
				skipped: ['stray'],
			})
			bench.scratch.remove(history)
			bench.scratch.write(history, 'x')
			expect(pruneHistory(bench.root, now)).toStrictEqual({
				removed: [],
				skipped: [HISTORY_DIRECTORY],
			})
		})

		it('keys a mutation wrapped by npm exec without its edits file, at its own bare --', () => {
			const mutate = ['node', '.agents/skills/orkestrel-falsify/scripts/mutate.ts']
			expect(
				normalizeCommand([...NPM, 'exec', '--', ...mutate, '--edits', 'a.md', '--', 'x']),
			).toStrictEqual(['npm', 'exec', '--', ...mutate, '--', 'x'])
		})

		it('tallies samples by member and peak and builds the record', () => {
			const gauges = parseGauges('10 1 1000 20000 300; 11 10 1001 10000 200;bad')
			expect(gauges).toStrictEqual([
				{ pid: 10, parent: 1, created: 1000, cpu: 2, memory: 300 },
				{ pid: 11, parent: 10, created: 1001, cpu: 1, memory: 200 },
			])
			const first = tallySample({ cpu: new Map(), memory: 0, processes: 0 }, gauges)
			const second = tallySample(first, parseGauges('10 1 1000 50000 100'))
			expect(second.memory).toBe(500)
			expect(second.processes).toBe(2)
			expect(buildOutcome(second, 1000, 0)).toStrictEqual({
				duration: 1000,
				cpu: 6,
				memory: 500,
				processes: 2,
				code: 0,
			})
		})
	})

	describe('the light admission rule', () => {
		it('wakes a hold waiter when the ticket holds, before and after, and keeps a leave waiter', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const token = new Token()
			onTestFinished(() => token.destroy())
			const endpoint = renderEndpoint(bench.root, FIRST_TOKEN)
			await token.listen(endpoint)
			token.publish()
			const parked = Promise.withResolvers<void>()
			const early = parkOn(endpoint, false, parked.resolve, undefined, true)
			const leave = parkOn(endpoint, false, () => undefined)
			await parked.promise
			// The endpoint emits no event when it reads the early waiter's hold byte, so a bounded window lets that read land before the hold.
			await waitForDelay(100)
			token.hold()
			expect(await early).toBeUndefined()
			expect(await parkOn(endpoint, false, () => undefined, undefined, true)).toBeUndefined()
			// A leave waiter emits no event while the hold keeps it parked, so a bounded window reads that it did not wake.
			expect(
				await Promise.race([leave.then(() => 'closed'), waitForDelay(200).then(() => 'open')]),
			).toBe('open')
			await token.destroy()
			expect(await leave).toBeUndefined()
		})

		it('parks a hold waiter that arrives after the ticket leaves until the process ends', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const token = new Token()
			onTestFinished(() => token.destroy())
			const endpoint = renderEndpoint(bench.root, FIRST_TOKEN)
			await token.listen(endpoint)
			token.publish()
			token.hold()
			token.leave()
			const late = parkOn(endpoint, false, () => undefined, undefined, true)
			// A late hold waiter emits no event while it stays parked, so a bounded window reads that it did not wake.
			expect(
				await Promise.race([late.then(() => 'closed'), waitForDelay(200).then(() => 'open')]),
			).toBe('open')
			await token.destroy()
			expect(await late).toBeUndefined()
		})

		it.each([
			['a light ticket behind a light ticket that does not hold', ['light'], [], 'wait-tickets'],
			['a light ticket beside a light holder that fits', ['light'], [1], 'acquired'],
			['a light ticket beside a heavy holder', ['heavy'], [1], 'acquired'],
			['a light ticket behind a pre-hold solo ticket', ['solo'], [], 'acquired'],
			['a light ticket behind a holding solo ticket', ['solo'], [1], 'wait-ticket'],
			['a light ticket past the slots', ['light', 'light', 'light'], [1, 2, 3], 'wait-tickets'],
			['a heavy ticket beside light holders', ['light', 'light'], [1, 2], 'acquired'],
			['a heavy ticket behind a heavy ticket', ['light', 'heavy'], [1], 'wait-ticket'],
			['a solo ticket beside a light holder, which it drains', ['light'], [1], 'acquired'],
		])('decides %s', async (name, earlier, holding, expected) => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const own = name.startsWith('a light')
				? buildTicket(SECOND_TOKEN, 'own', USAGE)
				: buildTicket(SECOND_TOKEN, 'own', undefined, name.startsWith('a solo'))
			const tickets = earlier.map((lane, index) =>
				buildTicket(
					`${String(index).repeat(8)}-1111-4111-8111-111111111111`,
					lane,
					lane === 'light' ? USAGE : undefined,
					lane === 'solo',
				),
			)
			// Every earlier ticket's owner listens, so the admission reads it live rather than reclaiming it.
			await Promise.all(
				tickets.map((ticket) => {
					const owner = new Token()
					onTestFinished(() => owner.destroy())
					return owner.listen(renderEndpoint(bench.root, ticket.token))
				}),
			)
			for (const ticket of [...tickets, own]) {
				writeStage(bench.root, ticket)
				linkStage(bench.root, ticket.token)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${ticket.token}.stage`))
			}
			for (const sequence of holding) {
				writeRun(bench.root, sequence, 1, { started: 0, launcher: undefined, command: undefined })
			}
			const limits = { ...LIMITS, slots: 3 }
			const step = await decideInsideClaim(bench.root, earlier.length + 1, limits)
			expect(step.action).toBe(expected)
			expect(step.action === 'acquired' ? step.drain : undefined).toBe(
				expected === 'acquired' ? name.startsWith('a solo') : undefined,
			)
		})

		it.each([
			[
				'a light arrival behind a light mutation of its directory that holds',
				{ lane: 'light', edits: false },
				[{ lane: 'light', edits: true, directory: 'same' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a heavy arrival behind a light mutation of its directory that holds',
				{ lane: 'heavy', edits: false },
				[{ lane: 'light', edits: true, directory: 'same' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a heavy mutation behind a light holder of its directory',
				{ lane: 'heavy', edits: true },
				[{ lane: 'light', edits: false, directory: 'same' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a light mutation behind a light holder of its directory',
				{ lane: 'light', edits: true },
				[{ lane: 'light', edits: false, directory: 'same' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a light mutation behind a heavy holder of its directory',
				{ lane: 'light', edits: true },
				[{ lane: 'heavy', edits: false, directory: 'same' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a heavy mutation behind the nearest earlier ticket of its directory',
				{ lane: 'heavy', edits: true },
				[
					{ lane: 'light', edits: false, directory: 'same' },
					{ lane: 'light', edits: false, directory: 'other' },
					{ lane: 'light', edits: false, directory: 'same' },
				],
				[1, 2, 3],
				'wait-ticket',
				3,
			],
			[
				'a light arrival beside a light mutation of another directory',
				{ lane: 'light', edits: false },
				[{ lane: 'light', edits: true, directory: 'other' }],
				[1],
				'acquired',
				undefined,
			],
			[
				'a light mutation beside a heavy holder of another directory',
				{ lane: 'light', edits: true },
				[{ lane: 'heavy', edits: false, directory: 'other' }],
				[1],
				'acquired',
				undefined,
			],
			[
				'a heavy mutation beside a light holder of another directory',
				{ lane: 'heavy', edits: true },
				[{ lane: 'light', edits: false, directory: 'other' }],
				[1],
				'acquired',
				undefined,
			],
			[
				'a light ticket of another directory past a light ticket the directory rule blocks',
				{ lane: 'light', edits: false },
				[
					{ lane: 'heavy', edits: true, directory: 'other' },
					{ lane: 'light', edits: false, directory: 'other' },
				],
				[1],
				'acquired',
				undefined,
			],
			[
				'a light ticket past a light mutation the directory rule blocks',
				{ lane: 'light', edits: false },
				[
					{ lane: 'heavy', edits: false, directory: 'other' },
					{ lane: 'light', edits: true, directory: 'other' },
				],
				[1],
				'acquired',
				undefined,
			],
			[
				'a light arrival behind a light mutation of its parent directory',
				{ lane: 'light', edits: false },
				[{ lane: 'light', edits: true, directory: 'parent' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a light arrival behind a light mutation of a child directory',
				{ lane: 'light', edits: false },
				[{ lane: 'light', edits: true, directory: 'child' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a heavy mutation behind a light holder of a child directory',
				{ lane: 'heavy', edits: true },
				[{ lane: 'light', edits: false, directory: 'child' }],
				[1],
				'wait-ticket',
				1,
			],
			[
				'a light arrival beside a light mutation of a sibling directory that shares its name',
				{ lane: 'light', edits: false },
				[{ lane: 'light', edits: true, directory: 'sibling' }],
				[1],
				'acquired',
				undefined,
			],
		])('decides by directory: %s', async (_name, own, earlier, holding, expected, entry) => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const tickets = earlier.map((item, index) => {
				const ticket = buildTicket(
					`${String(index + 1).repeat(8)}-1111-4111-8111-111111111111`,
					`earlier-${String(index + 1)}`,
					item.lane === 'light' ? USAGE : undefined,
					false,
					item.edits,
				)
				const base = ticket.directory ?? ticket.cwd
				const directories = new Map([
					// A fresh scratch directory shares no ancestry with a checkout, wherever the checkout sits.
					['other', realpathSync(bench.scratch.path)],
					['child', join(base, 'tests')],
					['parent', dirname(base)],
					['sibling', `${base}-sibling`],
				])
				const directory = directories.get(item.directory) ?? base
				return { ...ticket, cwd: directory, directory }
			})
			// Every earlier ticket's owner listens, so the admission reads it live rather than reclaiming it.
			await Promise.all(
				tickets.map((ticket) => {
					const owner = new Token()
					onTestFinished(() => owner.destroy())
					return owner.listen(renderEndpoint(bench.root, ticket.token))
				}),
			)
			for (const ticket of tickets) {
				writeStage(bench.root, ticket)
				linkStage(bench.root, ticket.token)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${ticket.token}.stage`))
			}
			const ticket = buildTicket(
				SECOND_TOKEN,
				'own',
				own.lane === 'light' ? USAGE : undefined,
				false,
				own.edits,
			)
			writeStage(bench.root, ticket)
			linkStage(bench.root, SECOND_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${SECOND_TOKEN}.stage`))
			for (const sequence of holding) {
				writeRun(bench.root, sequence, 1, { started: 0, launcher: undefined, command: undefined })
			}
			const step = await decideInsideClaim(bench.root, earlier.length + 1, LIMITS)
			expect(step.action).toBe(expected)
			expect(step.action === 'wait-ticket' ? step.entry.sequence : undefined).toBe(entry)
		})

		it('decides by directory: a heavy mutation behind an unreadable ticket', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			// The earlier ticket is a record that does not parse.
			bench.scratch.write(join('root', renderName(1, TICKET_SUFFIX)), '{')
			writeStage(bench.root, buildTicket(SECOND_TOKEN, 'own', undefined, false, true))
			linkStage(bench.root, SECOND_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${SECOND_TOKEN}.stage`))
			const step = await decideInsideClaim(bench.root, 2, LIMITS)
			expect(step.action === 'wait-ticket' ? step.entry.sequence : step.action).toBe(1)
		})

		it('compares the directories tickets stored at arrival and reads no file system', () => {
			const stored = 'C:\\Work\\App'
			const mutation = {
				...buildTicket(FIRST_TOKEN, 'mutation', undefined, false, true),
				cwd: stored,
				directory: stored,
			}
			// The second spelling names no directory on this host, so only the stored strings can decide.
			const child = {
				...buildTicket(SECOND_TOKEN, 'child'),
				cwd: 'c:\\work\\app\\pkg',
				directory: join(stored, 'pkg'),
			}
			const unrelated = { ...child, directory: join(`${stored}-sibling`, 'pkg') }
			expect(decideDirectory([{ sequence: 1, ticket: mutation }], child)).toStrictEqual({
				state: 'behind',
				entry: { sequence: 1, ticket: mutation },
			})
			expect(decideDirectory([{ sequence: 1, ticket: mutation }], unrelated)).toBeUndefined()
			const scheduled = scheduleHeavyQueue({
				queue: [
					{ sequence: 1, ticket: mutation },
					{ sequence: 2, ticket: child },
				],
				running: [],
				limits: LIMITS,
				now: 0,
			})
			expect(scheduled.blocked).toStrictEqual([2])
			expect(scheduled.winner).toBe(1)
		})

		it('charges zero light budget to a directory-blocked light ticket so an unrelated light ticket holds', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const live = {
				slots: 2,
				budget: { cores: 6.36, memory: 2_445_656_064, processes: 8 },
				threshold: { duration: 396_388, cores: 3.18, memory: 2_000_000_000, processes: 8 },
			}
			const seeded = computeUnprovenFootprint(live)
			const other = realpathSync(bench.scratch.path)
			const tickets = [
				{
					...buildTicket(FIRST_TOKEN, 'mutation', undefined, false, true),
					cwd: other,
					directory: other,
					resolvedCwd: other,
				},
				{
					...buildTicket(THIRD_TOKEN, 'blocked', seeded),
					cwd: other,
					directory: other,
					resolvedCwd: other,
				},
				buildTicket(SECOND_TOKEN, 'own', seeded),
			]
			// Every ticket's owner listens, so the admission reads it live rather than reclaiming it.
			await Promise.all(
				tickets.map((ticket) => {
					const owner = new Token()
					onTestFinished(() => owner.destroy())
					return owner.listen(renderEndpoint(bench.root, ticket.token))
				}),
			)
			for (const ticket of tickets) {
				writeStage(bench.root, ticket)
				linkStage(bench.root, ticket.token)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${ticket.token}.stage`))
			}
			writeRun(bench.root, 1, 1, { started: 0, launcher: undefined, command: undefined })
			const blocked = await decideInsideClaim(bench.root, 2, live)
			expect(blocked.action === 'wait-ticket' ? blocked.entry.sequence : blocked.action).toBe(1)
			expect(await decideInsideClaim(bench.root, 3, live)).toStrictEqual({
				action: 'acquired',
				drain: false,
			})
			expect(
				readHoldEntries(bench.root).map((entry) => [entry.lane, entry.sequence]),
			).toStrictEqual([['light', 3]])
		})
	})

	describe('the Linux census', () => {
		// A table root under a scratch directory holds entries `/proc` cannot be made to hold on demand:
		// a member in a group of its own, a zombie, a malformed entry, and a table with no boot line.
		const TABLE = {
			'table/stat': 'cpu  1 2 3\nbtime 1700000000\nprocesses 5\n',
			'table/100/stat': '100 (lead) S 1 100 100 0 -1 0 0 0 0 0 30 20 0 0 20 0 1 0 500 0 0\n',
			'table/100/status': 'Name:\tlead\nVmRSS:\t    1000 kB\n',
			'table/101/stat': '101 (child (x) y) S 100 100 100 0 -1 0 0 0 0 0 5 5 0 0 20 0 1 0 600 0 0\n',
			'table/101/status': 'Name:\tchild\r\nVmRSS:\t2000 kB\r\n',
			'table/102/stat': '102 (browser) S 101 102 102 0 -1 0 0 0 0 0 1 1 0 0 20 0 1 0 700 0 0\n',
			'table/102/status': 'VmRSS:\t500 kB\n',
			'table/103/stat': '103 (gone) Z 100 100 100 0 -1 0 0 0 0 0 0 0 0 0 20 0 1 0 800 0 0\n',
			'table/300/stat': '300 (other) S 1 300 300 0 -1 0 0 0 0 0 9 9 0 0 20 0 1 0 900 0 0\n',
			'table/300/status': 'VmRSS:\t9 kB\n',
			'table/400/stat': 'no fields\n',
			'table/self/stat': '1 (self) R 0 1 1\n',
		}
		const BOOT = 1_700_000_000_000

		it('parses a stat line into a member through a command name holding spaces and parentheses, and refuses a malformed one', () => {
			expect(parseMember(TABLE['table/101/stat'], BOOT)).toStrictEqual({
				pid: 101,
				parent: 100,
				group: 100,
				state: 'S',
				created: BOOT + 600 * CLOCK_TICK_MS,
				cpu: 10 * CLOCK_TICK_MS,
				memory: 0,
				start: 600,
			})
			expect(parseMember('no fields\n', BOOT)).toBeUndefined()
			expect(parseMember('100 (lead) S 1 100 100\n', BOOT)).toBeUndefined()
			expect(
				parseMember(TABLE['table/100/stat'].replace(' 30 20 ', ' x 20 '), BOOT),
			).toBeUndefined()
			expect(parseMember(TABLE['table/100/stat'].replace(') S ', ')  '), BOOT)).toBeUndefined()
		})

		it('parses VmRSS in bytes on either line ending and reads a status without it as absent', () => {
			expect(parseResident(TABLE['table/100/status'])).toBe(1000 * 1024)
			expect(parseResident(TABLE['table/101/status'])).toBe(2000 * 1024)
			expect(parseResident('Name:\tkthreadd\nState:\tS (sleeping)\n')).toBeUndefined()
			expect(parseResident('')).toBeUndefined()
		})

		it('reads a fixture table: the boot second, every live entry, each resident size, and a tree by group and parent link', () => {
			const scratch = createScratch({ prefix: 'orkestrel-lane-census-' })
			onTestFinished(() => scratch.destroy())
			for (const [path, text] of Object.entries(TABLE)) scratch.write(path, text)
			const table = join(scratch.path, 'table')
			expect(readBoot(table)).toBe(BOOT)
			const members = readMembers(table) ?? []
			expect(members.map((member) => member.pid).toSorted()).toStrictEqual([100, 101, 102, 300])
			expect(readResident(100, table)).toBe(1000 * 1024)
			expect(readResident(103, table)).toBe(0)
			expect(readResident(999, table)).toBe(0)
			expect(
				selectGroup(members, 100)
					.map((member) => member.pid)
					.toSorted(),
			).toStrictEqual([100, 101, 102])
			// The controls: another group reaches only its own, and an absent group reaches nothing.
			expect(selectGroup(members, 300).map((member) => member.pid)).toStrictEqual([300])
			expect(selectGroup(members, 999)).toStrictEqual([])
			// A known member the table still shows with its start ticks is counted outside the group, and
			// one whose id now reads another start is not.
			const browser = members.filter((member) => member.pid === 102)
			expect(
				selectGroup(members, 300, browser)
					.map((member) => member.pid)
					.toSorted(),
			).toStrictEqual([102, 300])
			expect(
				selectGroup(
					members,
					300,
					browser.map((member) => ({ ...member, start: member.start + 1 })),
				).map((member) => member.pid),
			).toStrictEqual([300])
			scratch.remove('table/stat')
			scratch.write('table/stat', 'cpu  1 2 3\n')
			expect(readBoot(table)).toBeUndefined()
			expect(readMembers(table)).toBeUndefined()
			expect(readBoot(join(scratch.path, 'absent'))).toBeUndefined()
		})

		it.skipIf(!existsSync('/proc/self/stat'))(
			'reads this process from the real table, against process.cpuUsage, process.memoryUsage, and process.uptime',
			() => {
				const before = process.cpuUsage()
				const resident = process.memoryUsage().rss
				const own = readMembers()?.find((member) => member.pid === process.pid)
				const memory = readResident(process.pid)
				const after = process.cpuUsage()
				const origin = Date.now() - process.uptime() * 1000
				expect(own?.parent).toBe(process.ppid)
				expect(own?.state).not.toBe('Z')
				expect(own?.cpu).toBeGreaterThanOrEqual(
					(before.user + before.system) / 1000 - 2 * CLOCK_TICK_MS,
				)
				expect(own?.cpu).toBeLessThanOrEqual((after.user + after.system) / 1000 + CLOCK_TICK_MS)
				expect(own?.created).toBeLessThanOrEqual(origin + CLOCK_TICK_MS)
				expect(own?.created).toBeGreaterThan(origin - 60_000)
				expect(memory).toBeGreaterThan(resident / 2)
				expect(memory).toBeLessThan(resident * 2)
			},
		)

		it.skipIf(!existsSync('/proc/self/stat'))(
			'selects a real group with its descendant, and nothing after the group has ended',
			async () => {
				const child = spawn(
					process.execPath,
					[
						'-e',
						"require('node:child_process').spawn(process.execPath,['-e','setTimeout(()=>{},60000)'],{stdio:'ignore'});setTimeout(()=>{},60000)",
					],
					{ detached: true, stdio: 'ignore' },
				)
				const group = child.pid ?? 0
				onTestFinished(() => {
					try {
						process.kill(-group, 'SIGKILL')
					} catch {}
				})
				await waitForCondition(
					'the group holds its leader and the leader child',
					() => selectGroup(readMembers() ?? [], group).length === 2,
					{ budget: 45_000, interval: 10 },
				)
				const tree = selectGroup(readMembers() ?? [], group)
				expect(tree.map((member) => member.pid)).toContain(group)
				expect(tree.every((member) => member.group === group)).toBe(true)
				process.kill(-group, 'SIGKILL')
				await waitForCondition(
					'the group reads empty',
					() => selectGroup(readMembers() ?? [], group).length === 0,
					{ budget: 45_000, interval: 10 },
				)
			},
		)

		// The fixture table stands in for the moment between the sample and the kill: it holds one real
		// member's own `stat`, and another's with its start ticks changed, as a process that took that id
		// after the sample would show. It holds no boot line, so the readings after the stop fail.
		it.skipIf(!existsSync('/proc/self/stat'))(
			'ends the group and a counted member outside it whose start ticks still match after a failed reading, and leaves one whose id reads another start running',
			async () => {
				const scratch = createScratch({ prefix: 'orkestrel-lane-census-' })
				onTestFinished(() => scratch.destroy())
				const sleepers = ['leader', 'matched', 'reused'].map(() =>
					spawn(process.execPath, ['-e', 'setTimeout(() => undefined, 60000)'], {
						detached: true,
						stdio: 'ignore',
					}),
				)
				const pids = sleepers.map((child) => child.pid ?? 0)
				onTestFinished(() => {
					for (const pid of pids) {
						try {
							process.kill(-pid, 'SIGKILL')
						} catch {}
					}
				})
				const [leader = 0, matched = 0, reused = 0] = pids
				await waitForCondition(
					'every sleeper reads in the table',
					() => pids.every((pid) => readProcess(pid) !== undefined),
					{ budget: 45_000, interval: 10 },
				)
				const members = (readMembers() ?? []).filter((member) => pids.includes(member.pid))
				expect(members.map((member) => member.group).toSorted()).toStrictEqual(pids.toSorted())
				const own = readFileSync(join('/proc', String(reused), 'stat'), 'utf8')
				const close = own.lastIndexOf(')')
				const fields = own.slice(close + 2).split(' ')
				const shifted = fields.map((field, index) =>
					index === 19 ? String(Number(field) + 1) : field,
				)
				scratch.write(
					`table/${String(matched)}/stat`,
					readFileSync(join('/proc', String(matched), 'stat'), 'utf8'),
				)
				scratch.write(
					`table/${String(reused)}/stat`,
					`${own.slice(0, close + 2)}${shifted.join(' ')}`,
				)
				const table = join(scratch.path, 'table')
				expect(readProcess(reused, table)?.start).toBe((readProcess(reused)?.start ?? 0) + 1)
				expect(readMembers(table)).toBeUndefined()
				expect(killCensus(leader, members, table)).toStrictEqual({
					settled: false,
					groups: [matched, leader],
					members: [matched],
				})
				await waitForCondition(
					'the leader and the matched member have ended',
					() =>
						!(readMembers() ?? []).some(
							(member) => member.pid === leader || member.pid === matched,
						),
					{ budget: 45_000, interval: 10 },
				)
				expect(process.kill(reused, 0)).toBe(true)
				expect(readProcess(reused)?.state).not.toBe('T')
				expect(readProcess(999_999_999)).toBeUndefined()
			},
		)

		// The leader leads a group of its own, and the orphan sits in that group after its parent exited,
		// so no parent link reaches it: only a signal to the leader's group does.
		it.skipIf(!existsSync('/proc/self/stat'))(
			'ends a process in a counted leader’s group that no parent link reaches',
			async () => {
				const orphan = 'setTimeout(() => undefined, 60000)'
				const middle = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(orphan)}],{stdio:'ignore'}).unref()`
				const leader = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(middle)}],{stdio:'ignore'});setTimeout(()=>{},60000)`
				const launcher = spawn(
					process.execPath,
					[
						'-e',
						`require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(leader)}],{stdio:'ignore',detached:true});setTimeout(()=>{},60000)`,
					],
					{ detached: true, stdio: 'ignore' },
				)
				const group = launcher.pid ?? 0
				onTestFinished(() => {
					try {
						process.kill(-group, 'SIGKILL')
					} catch {}
				})
				await waitForCondition(
					'the leader holds an orphan in its group whose parent exited',
					() => {
						const members = readMembers() ?? []
						const lead = members.find((member) => member.parent === group)
						const held = members.filter((member) => member.group === lead?.pid)
						return (
							held.length === 2 &&
							held.some((member) => member.pid !== lead?.pid && member.parent !== lead?.pid)
						)
					},
					{ budget: 45_000, interval: 10 },
				)
				const members = readMembers() ?? []
				const lead = members.find((member) => member.parent === group)?.pid ?? 0
				const stray = members.find((member) => member.group === lead && member.pid !== lead)?.pid
				onTestFinished(() => {
					try {
						process.kill(-lead, 'SIGKILL')
					} catch {}
				})
				const sample = selectGroup(members, group)
				expect(
					sample.map((member) => member.pid).toSorted((left, right) => left - right),
				).toStrictEqual([group, lead].toSorted((left, right) => left - right))
				expect(stray).toBeGreaterThan(0)
				expect(killCensus(group, sample)).toMatchObject({ settled: true, groups: [lead, group] })
				await waitForCondition(
					'no member of the launcher’s group or of the leader’s group lives',
					() =>
						!(readMembers() ?? []).some(
							(member) => member.group === group || member.group === lead,
						),
					{ budget: 45_000, interval: 10 },
				)
			},
		)

		// The leader leads a group of its own, its child starts a member of that group, and the member
		// starts a child in a group of its own. When the leader's child exits, no parent link reaches the
		// member, so only its group's membership selects it; the control keeps the leader's child alive.
		it.skipIf(!existsSync('/proc/self/stat')).each([
			['no parent link reaches started', false],
			['a parent link reaches started', true],
		])('ends the group that a member %s, with the leader’s group', async (_title, kept) => {
			const descendant = 'setTimeout(() => undefined, 60000)'
			const outer = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(descendant)}],{stdio:'ignore',detached:true});setTimeout(()=>{},60000)`
			const middle = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(outer)}],{stdio:'ignore'})${kept ? ';setTimeout(()=>{},60000)' : '.unref()'}`
			const leader = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(middle)}],{stdio:'ignore'});setTimeout(()=>{},60000)`
			const launcher = spawn(
				process.execPath,
				[
					'-e',
					`require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(leader)}],{stdio:'ignore',detached:true});setTimeout(()=>{},60000)`,
				],
				{ detached: true, stdio: 'ignore' },
			)
			const group = launcher.pid ?? 0
			onTestFinished(() => {
				try {
					process.kill(-group, 'SIGKILL')
				} catch {}
			})
			await waitForCondition(
				'the leader’s group holds a member whose child leads a group of its own',
				() => {
					const members = readMembers() ?? []
					const lead = members.find((member) => member.parent === group)
					const held = members.filter((member) => member.group === lead?.pid)
					return (
						held.length === (kept ? 3 : 2) &&
						held.some((member) =>
							members.some((row) => row.parent === member.pid && row.group === row.pid),
						)
					)
				},
				{ budget: 45_000, interval: 10 },
			)
			const members = readMembers() ?? []
			const lead = members.find((member) => member.parent === group)?.pid ?? 0
			const held = members.filter((member) => member.group === lead).map((member) => member.pid)
			const detached =
				members.find((row) => held.includes(row.parent) && row.group === row.pid)?.pid ?? 0
			onTestFinished(() => {
				for (const id of [lead, detached]) {
					try {
						process.kill(-id, 'SIGKILL')
					} catch {}
				}
			})
			const sample = selectGroup(members, group)
			expect(detached).toBeGreaterThan(0)
			expect(
				sample.map((member) => member.pid).toSorted((left, right) => left - right),
			).toStrictEqual(
				(kept ? [group, ...held, detached] : [group, lead]).toSorted((left, right) => left - right),
			)
			const kill = killCensus(group, sample)
			await waitForCondition(
				'no member of the launcher’s group, the leader’s group, or the detached child’s group lives',
				() =>
					!(readMembers() ?? []).some((member) => [group, lead, detached].includes(member.group)),
				{ budget: 45_000, interval: 10 },
			)
			expect(kill).toMatchObject({ settled: true, groups: [detached, lead, group] })
			expect(kill.members.toSorted((left, right) => left - right)).toStrictEqual(
				[...held, detached].toSorted((left, right) => left - right),
			)
		})

		// The launcher's child leads a session of its own and has a child, and the breaching sample holds
		// the launcher's group alone, so only a reading after the stop reaches either.
		it.skipIf(!existsSync('/proc/self/stat'))(
			'ends a descendant that formed a group of its own after the sample, and its child',
			async () => {
				const grandchild = 'setTimeout(() => undefined, 60000)'
				const child = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(grandchild)}],{stdio:'ignore'});setTimeout(()=>{},60000)`
				const launcher = spawn(
					process.execPath,
					[
						'-e',
						`require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(child)}],{stdio:'ignore',detached:true});setTimeout(()=>{},60000)`,
					],
					{ detached: true, stdio: 'ignore' },
				)
				const group = launcher.pid ?? 0
				onTestFinished(() => {
					try {
						process.kill(-group, 'SIGKILL')
					} catch {}
				})
				await waitForCondition(
					'the launcher’s child and its child read in the table',
					() => selectGroup(readMembers() ?? [], group).length === 3,
					{ budget: 45_000, interval: 10 },
				)
				const tree = selectGroup(readMembers() ?? [], group)
				const leader = tree.find((member) => member.parent === group)?.pid ?? 0
				const descendant = tree.find((member) => member.parent === leader)?.pid ?? 0
				onTestFinished(() => {
					try {
						process.kill(-leader, 'SIGKILL')
					} catch {}
				})
				expect(tree.find((member) => member.pid === leader)?.group).toBe(leader)
				const sample = tree.filter((member) => member.group === group)
				expect(sample.map((member) => member.pid)).toStrictEqual([group])
				const kill = killCensus(group, sample)
				expect(kill).toMatchObject({ settled: true, groups: [leader, group] })
				expect(kill.members.toSorted((left, right) => left - right)).toStrictEqual(
					[leader, descendant].toSorted((left, right) => left - right),
				)
				await waitForCondition(
					'no member of the launcher’s group or of its child’s group lives',
					() =>
						!(readMembers() ?? []).some(
							(member) => member.group === group || member.group === leader,
						),
					{ budget: 45_000, interval: 10 },
				)
			},
		)

		// killMembers ends the launcher's group through taskkill on Windows, which the recorder cannot observe.
		it.skipIf(process.platform === 'win32')(
			'stops reading at the budget and kills every group it stopped, the launcher’s last',
			() => {
				// Each reading shows one more process, the child of the last, in a group of its own.
				const chain = Array.from({ length: KILL_BUDGET + 2 }, (_, index) => ({
					pid: 10 + index,
					parent: index === 0 ? 1 : 9 + index,
					group: 10 + index,
					state: 'S',
					created: 0,
					cpu: 0,
					memory: 0,
					start: index,
				}))
				const readings = Array.from({ length: KILL_BUDGET + 1 }, (_, index) =>
					chain.slice(0, index + 2),
				)
				const start = { group: 10, groups: [10], members: [], settled: false }
				const reads = createRecorder<[]>()
				const stops = createRecorder<[number, NodeJS.Signals]>()
				const cursor = readings.values()
				const collection = collectTree(
					() => {
						reads.handler()
						return cursor.next().value ?? readings.at(-1)
					},
					stops.handler,
					start,
					KILL_BUDGET,
				)
				expect(reads.count).toBe(KILL_BUDGET)
				expect(collection.settled).toBe(false)
				const stopped = chain.slice(1, KILL_BUDGET + 1).map((member) => member.group)
				expect(collection.groups).toStrictEqual([10, ...stopped])
				expect(stops.calls).toStrictEqual(stopped.map((id) => [-id, 'SIGSTOP']))
				const kills = createRecorder<[number, NodeJS.Signals]>()
				expect(killTree(collection, kills.handler)).toStrictEqual({
					settled: false,
					groups: [...stopped.toReversed(), 10],
					members: stopped,
				})
				expect(kills.calls).toStrictEqual([
					...stopped.toReversed().map((id) => [-id, 'SIGKILL']),
					...stopped.map((id) => [id, 'SIGKILL']),
					[-10, 'SIGKILL'],
				])
				// The control: a budget past the growth settles on the first reading that adds no group.
				const more = createRecorder<[]>()
				const again = readings.values()
				const settled = collectTree(
					() => {
						more.handler()
						return again.next().value ?? readings.at(-1)
					},
					createRecorder<[number, NodeJS.Signals]>().handler,
					start,
					KILL_BUDGET + 3,
				)
				expect(more.count).toBe(KILL_BUDGET + 2)
				expect(settled.settled).toBe(true)
				// A reading that fails or throws ends the collection unsettled, with what it held.
				expect(collectTree(() => undefined, stops.handler, start, KILL_BUDGET)).toBe(start)
				expect(
					collectTree(
						() => {
							throw new Error('the table is unreadable')
						},
						stops.handler,
						start,
						KILL_BUDGET,
					),
				).toBe(start)
				expect(stops.count).toBe(stopped.length)
			},
		)

		it('checks a tally against the memory and the process threshold, the boundary inside', () => {
			const threshold = { cores: 0, memory: 100, processes: 2 }
			const tally = { cpu: new Map<string, number>(), memory: 100, processes: 2 }
			expect(exceedsThreshold(tally, threshold)).toBe(false)
			expect(exceedsThreshold({ ...tally, memory: 101 }, threshold)).toBe(true)
			expect(exceedsThreshold({ ...tally, processes: 3 }, threshold)).toBe(true)
		})

		it('samples a fixture table: the tree with its memory, one breach before the seal, none after, and nothing after a stop', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-lane-census-' })
			onTestFinished(() => scratch.destroy())
			for (const [path, text] of Object.entries(TABLE)) scratch.write(path, text)
			const table = join(scratch.path, 'table')
			const threshold = { cores: 0, memory: 10_000_000, processes: 2 }
			const breach = createRecorder<[number, readonly Member[]]>()
			const census = new Census(threshold, breach.handler, table)
			onTestFinished(() => census.stop())
			expect(await census.ready(0)).toBe(true)
			expect(await census.sample()).toStrictEqual([])
			census.seed([100], 0)
			census.seed([100, 101], 0)
			const rows = (await census.sample()) ?? []
			expect(rows.map((row) => row.pid).toSorted()).toStrictEqual([100, 101, 102])
			expect(census.tally.memory).toBe(3500 * 1024)
			expect(census.tally.processes).toBe(3)
			expect(buildOutcome(census.tally, 1000, 0).cpu).toBe(62 * CLOCK_TICK_MS)
			// The handler receives the members of the breaching sample, the one outside the group included.
			expect(
				breach.calls.map(([launcher, members]) => [
					launcher,
					members.map((member) => `${String(member.pid)}:${String(member.start)}`).toSorted(),
				]),
			).toStrictEqual([[100, ['100:500', '101:600', '102:700']]])
			expect(census.breached).toBe(true)
			await census.sample()
			expect(breach.count).toBe(1)
			// The control: the same table read after the seal counts the tree and ends nothing.
			const quiet = createRecorder<[number, readonly Member[]]>()
			const sealed = new Census(threshold, quiet.handler, table)
			onTestFinished(() => sealed.stop())
			sealed.seed([100], 0)
			sealed.seal(Date.now())
			await sealed.sample()
			expect(sealed.tally.processes).toBe(3)
			expect(quiet.count).toBe(0)
			expect(sealed.breached).toBe(false)
			await census.stop()
			expect(await census.sample()).toBeUndefined()
			expect(await census.ready(0)).toBe(false)
			const memory = createRecorder<[number, readonly Member[]]>()
			const large = new Census(
				{ ...threshold, memory: 3000 * 1024, processes: 100 },
				memory.handler,
				table,
			)
			onTestFinished(() => large.stop())
			large.seed([100], 0)
			await large.sample()
			expect(memory.calls.map(([launcher]) => launcher)).toStrictEqual([100])
			const blind = new Census(undefined, () => undefined, join(scratch.path, 'absent'))
			expect(await blind.ready(0)).toBe(false)
			await blind.destroy()
			expect(await blind.sample()).toBeUndefined()
		})

		it('paces a burst by its interval to its end, and ends an aborted burst after one sample', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-lane-census-' })
			onTestFinished(() => scratch.destroy())
			for (const [path, text] of Object.entries(TABLE)) scratch.write(path, text)
			const census = new Census(undefined, () => undefined, join(scratch.path, 'table'))
			onTestFinished(() => census.stop())
			census.seed([100], 0)
			const paced = performance.now()
			await census.burst(Date.now() + 3 * BURST_MS, new AbortController().signal)
			const span = performance.now() - paced
			expect(span).toBeGreaterThanOrEqual(2 * BURST_MS)
			const aborted = new AbortController()
			aborted.abort()
			const single = performance.now()
			await census.burst(Date.now() + 3 * BURST_MS, aborted.signal)
			expect(performance.now() - single).toBeLessThan(span)
			expect(census.tally.processes).toBe(3)
		})
	})

	// The census reads the process table at `/proc`, which a Linux host serves, and `readMeasure`
	// measures on Windows and Linux alone; the Windows rows follow in their own block.
	describe.runIf(process.platform === 'linux' && existsSync('/proc/self/stat'))(
		'light lanes on Linux, driven as processes',
		() => {
			it('runs every ticket heavy without limits.json and writes no record', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
				bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
				const one = bench.lane('one')
				await bench.meter.reach('enter', 'one')
				const two = bench.lane('two')
				await two.reach('lane: waiting behind "one"')
				expect(bench.meter.present).toStrictEqual(['one'])
				bench.meter.release('one')
				await bench.meter.reach('enter', 'two')
				bench.meter.release('two')
				expect(await Promise.all([one.exit(), two.exit()])).toStrictEqual([0, 0])
				expect(bench.scratch.names(bench.history(bench.command('one')))).toHaveLength(3)
				expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
			})

			it('overlaps two light runs, holds a --solo run alone after both, records each run, and ends a run past its threshold with exit 69', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, processes: 2 } })
				const narrow = { ...CLEAN, processes: 2 }
				for (const label of ['one', 'two', 'late']) {
					bench.record(bench.command(label), [narrow, narrow, narrow])
				}
				const one = bench.lane('one')
				await bench.meter.reach('enter', 'one')
				const two = bench.lane('two')
				await Promise.race([bench.meter.reach('enter', 'two'), two.reach('lane: waiting behind')])
				expect(bench.meter.present).toStrictEqual(['one', 'two'])
				const sole = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'sole'),
					'--solo',
					'--reason',
					'timing',
					'--',
					...bench.command('sole'),
				])
				await sole.reach('lane: waiting behind "two"')
				bench.meter.release('two')
				await sole.reach('lane: waiting behind "one"')
				expect(bench.meter.present).toStrictEqual(['one'])
				bench.meter.release('one')
				await bench.meter.reach('enter', 'sole')
				const late = bench.lane('late')
				await late.reach('lane: waiting behind "sole"')
				expect(bench.meter.present).toStrictEqual(['sole'])
				bench.meter.release('sole')
				await bench.meter.reach('enter', 'late')
				bench.meter.release('late')
				expect(await Promise.all([one.exit(), two.exit(), sole.exit(), late.exit()])).toStrictEqual(
					[0, 0, 0, 0],
				)
				const cwd = realpathSync(WORKSPACE_ROOT)
				for (const label of ['one', 'two']) {
					const records = readOutcomes(bench.root, renderKey(cwd, bench.command(label)))
					expect(records).toHaveLength(RECENT_RUNS)
					expect(records.at(-1)?.code).toBe(0)
					expect(records.at(-1)?.processes).toBe(2)
					expect(records.at(-1)?.memory).toBeGreaterThan(0)
				}
				const wide = bench.command('wide', 'branch')
				bench.record(wide, [narrow, narrow, narrow])
				const breached = bench.lane('wide', { grandchild: 'branch' })
				expect(await breached.exit()).toBe(BREACH_CODE)
				expect(breached.output).toContain('passed the light threshold')
				const records = readOutcomes(bench.root, renderKey(cwd, wide))
				expect(records.at(-1)).toMatchObject({ code: BREACH_CODE })
				expect(records.at(-1)?.processes).toBeGreaterThan(2)
				await waitForCondition(
					'the ended tree leaves the meter',
					() => !bench.meter.present.some((label) => label === 'wide' || label === 'branch'),
					{ budget: 45_000, interval: 10 },
				)
				expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
			})

			it('shares one queue with a planted heavy ticket: its heavy holder runs beside light runs, its arrival waits on heavy tickets alone, and a --solo run waits for it', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit(LIMITS)
				bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
				const holder = new Token()
				onTestFinished(() => holder.destroy())
				const arrival = new Token()
				onTestFinished(() => arrival.destroy())
				await holder.listen(renderEndpoint(bench.root, FIRST_TOKEN))
				writeStage(bench.root, buildTicket(FIRST_TOKEN, 'released-heavy'))
				linkStage(bench.root, FIRST_TOKEN)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
				writeRun(bench.root, 1, 1, { started: Date.now(), launcher: undefined, command: undefined })
				holder.publish()
				holder.hold()
				const one = bench.lane('one')
				await Promise.race([bench.meter.reach('enter', 'one'), one.reach('lane: waiting behind')])
				expect(bench.meter.present).toStrictEqual(['one'])
				await arrival.listen(renderEndpoint(bench.root, THIRD_TOKEN))
				writeStage(bench.root, buildTicket(THIRD_TOKEN, 'released-arrival'))
				const sequence = linkStage(bench.root, THIRD_TOKEN)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${THIRD_TOKEN}.stage`))
				arrival.publish()
				expect(readQueue(bench.root).map((entry) => entry.ticket?.light)).toStrictEqual([
					undefined,
					{ cores: CLEAN.cpu / CLEAN.duration, memory: CLEAN.memory, processes: CLEAN.processes },
					undefined,
				])
				const step = await decideInsideClaim(bench.root, sequence, LIMITS)
				expect(step.action === 'wait-ticket' ? step.entry.sequence : step.action).toBe(1)
				const sole = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'sole'),
					'--solo',
					'--reason',
					'timing',
					'--',
					...bench.command('sole'),
				])
				await sole.reach('lane: waiting behind "released-heavy"')
				bench.scratch.remove(join('root', renderName(sequence, TICKET_SUFFIX)))
				await arrival.destroy()
				bench.scratch.remove(join('root', renderRunName(1, 1)))
				bench.scratch.remove(join('root', renderName(1, TICKET_SUFFIX)))
				await holder.destroy()
				await sole.reach('lane: waiting behind "one"')
				bench.meter.release('one')
				await bench.meter.reach('enter', 'sole')
				bench.meter.release('sole')
				expect(await Promise.all([one.exit(), sole.exit()])).toStrictEqual([0, 0])
			})

			it('reads a measure at arrival from limits.json: a seeded light kind at the threshold, any other command heavy and measured', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				const run = {
					root: bench.root,
					label: 'measure',
					journal: 'run.jsonl',
					errors: 'run.err',
					cap: 40,
					solo: false,
				}
				const format = [...NPM, 'run', 'format:check']
				expect(readMeasure({ ...run, command: format }, FIRST_TOKEN)).toBeUndefined()
				bench.limit(LIMITS)
				const measure = readMeasure({ ...run, command: format }, FIRST_TOKEN)
				const { cores, memory, processes } = LIMITS.threshold
				expect(measure?.light).toStrictEqual({ cores, memory, processes })
				expect(measure?.limits).toStrictEqual(LIMITS)
				expect(join('root', HISTORY_DIRECTORY, measure?.key ?? '')).toBe(
					bench.history(normalizeCommand(format)),
				)
				const inline = readMeasure({ ...run, command: [process.execPath, '-e', ''] }, FIRST_TOKEN)
				expect(inline).toBeDefined()
				expect(inline?.light).toBeUndefined()
				expect(readMeasure({ ...run, command: format, solo: true }, FIRST_TOKEN)?.light).toBe(
					undefined,
				)
			})

			it('runs a light command at below-normal priority and a heavy one at the priority of the lane', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit(LIMITS)
				bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
				const one = bench.lane('one')
				const alpha = bench.lane('alpha')
				await Promise.all([bench.meter.reach('enter', 'one'), bench.meter.reach('enter', 'alpha')])
				const [light, heavy] = ['one', 'alpha'].map((label) =>
					Number(readFileSync(`${join(bench.journals, `${label}.jsonl`)}.pid`, 'utf8').trim()),
				)
				expect(getPriority(light)).toBe(constants.priority.PRIORITY_BELOW_NORMAL)
				expect(getPriority(heavy)).toBe(getPriority(process.pid))
				bench.meter.releaseAll()
				expect(await Promise.all([one.exit(), alpha.exit()])).toStrictEqual([0, 0])
			})

			it('ends a light run past its threshold and leaves a heavy holder of this build and a sibling light run alive', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, processes: 2 } })
				const narrow = { ...CLEAN, processes: 2 }
				bench.record(bench.command('one'), [narrow, narrow, narrow])
				bench.record(bench.command('wide', 'branch'), [narrow, narrow, narrow])
				const holding = bench.lane('alpha')
				await bench.meter.reach('enter', 'alpha')
				// A failure leaves the holder's tree outside every bench kill, stopped if a breach stopped it.
				const run = readRun(bench.root, 1)
				const tree = typeof run === 'object' ? run.launcher : undefined
				expect(tree).toBeGreaterThan(0)
				if (tree === undefined) throw new Error('The run record names no launcher')
				onTestFinished(() => {
					try {
						process.kill(-tree, 'SIGKILL')
					} catch {}
				})
				const one = bench.lane('one')
				await bench.meter.reach('enter', 'one')
				const breached = bench.lane('wide', { grandchild: 'branch' })
				expect(await breached.exit()).toBe(BREACH_CODE)
				await waitForCondition(
					'the ended tree leaves the meter',
					() => !bench.meter.present.some((label) => label === 'wide' || label === 'branch'),
					{ budget: 45_000, interval: 10 },
				)
				expect(bench.meter.present.toSorted()).toStrictEqual(['alpha', 'one'].toSorted())
				expect(
					bench.meter.marks.filter((mark) => mark.event === 'drop').map((mark) => mark.label),
				).not.toContain('one')
				bench.meter.release('one')
				expect(await one.exit()).toBe(0)
				expect(bench.meter.present).toStrictEqual(['alpha'])
				// A holder the breach stopped keeps its meter socket, so only its release reads it running.
				bench.meter.release('alpha')
				expect(await holding.exit()).toBe(0)
			})

			it('ends a light run past its threshold and leaves a holder of the 0.0.138 build and a sibling light run alive', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, processes: 2 } })
				const narrow = { ...CLEAN, processes: 2 }
				bench.record(bench.command('one'), [narrow, narrow, narrow])
				bench.record(bench.command('wide', 'branch'), [narrow, narrow, narrow])
				const holder = 'released'
				// The 0.0.138 holder's tree leads a group of its own, as a launcher does, and its run
				// record names it.
				const holding = bench.spawn([bench.command('released')[2] ?? ''], undefined, '-e', true)
				await bench.meter.reach('enter', holder)
				// The 0.0.138 holder answers on a token endpoint its own ticket names.
				const token = new Token()
				onTestFinished(() => token.destroy())
				await token.listen(renderEndpoint(bench.root, FIRST_TOKEN))
				writeStage(bench.root, buildTicket(FIRST_TOKEN, 'released'))
				linkStage(bench.root, FIRST_TOKEN)
				bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
				writeRun(bench.root, 1, 1, {
					started: Date.now(),
					launcher: holding.pid,
					command: undefined,
				})
				token.publish()
				token.hold()
				// A failure leaves the holder's tree outside every bench kill, stopped if a breach stopped it.
				const run = readRun(bench.root, 1)
				const tree = typeof run === 'object' ? run.launcher : undefined
				expect(tree).toBeGreaterThan(0)
				if (tree === undefined) throw new Error('The run record names no launcher')
				onTestFinished(() => {
					try {
						process.kill(-tree, 'SIGKILL')
					} catch {}
				})
				const one = bench.lane('one')
				await bench.meter.reach('enter', 'one')
				const breached = bench.lane('wide', { grandchild: 'branch' })
				expect(await breached.exit()).toBe(BREACH_CODE)
				await waitForCondition(
					'the ended tree leaves the meter',
					() => !bench.meter.present.some((label) => label === 'wide' || label === 'branch'),
					{ budget: 45_000, interval: 10 },
				)
				expect(bench.meter.present.toSorted()).toStrictEqual([holder, 'one'].toSorted())
				expect(
					bench.meter.marks.filter((mark) => mark.event === 'drop').map((mark) => mark.label),
				).not.toContain('one')
				bench.meter.release('one')
				expect(await one.exit()).toBe(0)
				expect(bench.meter.present).toStrictEqual([holder])
				// A holder the breach stopped keeps its meter socket, so only its release reads it running.
				bench.meter.release(holder)
				expect(await holding.exit()).toBe(0)
			})

			it('counts a descendant in a group of its own and ends it with the run past its threshold', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, processes: 2 } })
				const narrow = { ...CLEAN, processes: 2 }
				const stray = renderLaneFixture(bench.meter.port, 'stray')
				const command = [
					process.execPath,
					'-e',
					`const c=require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(stray)}],{stdio:'ignore',detached:true});c.unref();console.log('stray '+c.pid);${renderLaneFixture(bench.meter.port, 'detacher')}`,
				]
				bench.record(command, [narrow, narrow, narrow])
				const run = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'detacher'),
					'--',
					...command,
				])
				expect(await run.exit()).toBe(BREACH_CODE)
				const pid = Number(
					/stray (\d+)/u.exec(readFileSync(join(bench.journals, 'detacher.jsonl'), 'utf8'))?.[1],
				)
				expect(pid).toBeGreaterThan(0)
				const records = readOutcomes(bench.root, renderKey(realpathSync(WORKSPACE_ROOT), command))
				expect(records.at(-1)).toMatchObject({ code: BREACH_CODE })
				expect(records.at(-1)?.processes).toBeGreaterThan(2)
				await waitForCondition(
					'the descendant in a group of its own has ended and left the meter',
					() =>
						!(readMembers() ?? []).some((member) => member.pid === pid) &&
						!bench.meter.present.includes('stray'),
					{ budget: 45_000, interval: 10 },
				)
			})

			// The leader starts its children when the command holding its stdin ends, which falls after
			// the breaching sample and inside the pause of a kill that ends the launcher's group first.
			it('ends the children a counted leader in a group of its own starts after the breaching sample', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, processes: 2 } })
				const narrow = { ...CLEAN, processes: 2 }
				const late = renderLaneFixture(bench.meter.port, 'late')
				const leader = `process.stdin.on('end',()=>[1,2,3].forEach(()=>require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(late)}],{stdio:'ignore'})));process.stdin.resume();setTimeout(()=>{},60000)`
				const command = [
					process.execPath,
					'-e',
					`const c=require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(leader)}],{stdio:['pipe','ignore','ignore'],detached:true});console.log('leader '+c.pid);${renderLaneFixture(bench.meter.port, 'starter')}`,
				]
				bench.record(command, [narrow, narrow, narrow])
				const run = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'starter'),
					'--',
					...command,
				])
				const code = await run.exit()
				const pid = Number(
					/leader (\d+)/u.exec(readFileSync(join(bench.journals, 'starter.jsonl'), 'utf8'))?.[1],
				)
				onTestFinished(() => {
					try {
						process.kill(-pid, 'SIGKILL')
					} catch {}
				})
				expect(code).toBe(BREACH_CODE)
				expect(pid).toBeGreaterThan(0)
				await waitForCondition(
					'the leader and every child it started have ended and left the meter',
					() =>
						!(readMembers() ?? []).some((member) => member.group === pid) &&
						!bench.meter.present.some((label) => label === 'late' || label === 'starter'),
					{ budget: 45_000, interval: 10 },
				)
			})

			it('ends a counted leader in a group of its own that keeps starting children, and every child', async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, processes: 2 } })
				const narrow = { ...CLEAN, processes: 2 }
				const forker = `const go=(n)=>{if(n>0){require('node:child_process').spawn('sleep',['60'],{stdio:'ignore'});setTimeout(()=>go(n-1),${String(KILL_PAUSE_MS / 5)})}};go(250);${renderLaneFixture(bench.meter.port, 'forker')}`
				const command = [
					process.execPath,
					'-e',
					`const c=require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(forker)}],{stdio:'ignore',detached:true});console.log('leader '+c.pid);${renderLaneFixture(bench.meter.port, 'spawner')}`,
				]
				bench.record(command, [narrow, narrow, narrow])
				const run = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'spawner'),
					'--',
					...command,
				])
				const code = await run.exit()
				const pid = Number(
					/leader (\d+)/u.exec(readFileSync(join(bench.journals, 'spawner.jsonl'), 'utf8'))?.[1],
				)
				onTestFinished(() => {
					try {
						process.kill(-pid, 'SIGKILL')
					} catch {}
				})
				expect(code).toBe(BREACH_CODE)
				expect(pid).toBeGreaterThan(0)
				await waitForCondition(
					'the leader and every child it started have ended and left the meter',
					() =>
						!(readMembers() ?? []).some((member) => member.group === pid) &&
						!bench.meter.present.some((label) => label === 'forker' || label === 'spawner'),
					{ budget: 45_000, interval: 10 },
				)
			})
		},
	)

	// The sampler reads `Win32_Process` through PowerShell, which only Windows serves; Linux reads its
	// own table in the preceding block, and any other host runs every ticket heavy.
	describe.runIf(process.platform === 'win32')('light lanes, driven as processes', () => {
		it('runs every ticket heavy without limits.json and writes no record', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const two = bench.lane('two')
			await two.reach('lane: waiting behind "one"')
			expect(bench.meter.present).toStrictEqual(['one'])
			bench.meter.release('one')
			await bench.meter.reach('enter', 'two')
			bench.meter.release('two')
			expect(await Promise.all([one.exit(), two.exit()])).toStrictEqual([0, 0])
			expect(bench.scratch.names(bench.history(bench.command('one')))).toHaveLength(3)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('runs every ticket heavy on inverted limits.json, names each offending axis on stderr, and falls back to heavy', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit({
				slots: 2,
				budget: { cores: 6.36, memory: 2_445_656_064, processes: 8 },
				threshold: { duration: 396_388, cores: 3.18, memory: 3_110_184_960, processes: 35 },
			})
			expect(readLimits(bench.root)).toBe('unread')
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const two = bench.lane('two')
			await two.reach('lane: waiting behind "one"')
			expect(two.output).toContain(
				`lane: limits.json under ${bench.root} is invalid (threshold.memory (3110184960) exceeds budget.memory (2445656064); threshold.processes (35) exceeds budget.processes (8)); the ticket runs heavy`,
			)
			bench.meter.releaseAll()
			await bench.meter.reach('enter', 'two')
			bench.meter.release('two')
			expect(await Promise.all([one.exit(), two.exit()])).toStrictEqual([0, 0])
		})

		it('runs every ticket heavy on a malformed limits.json and says so', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(join('root', 'limits.json'), '{"slots":')
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const two = bench.lane('two')
			await two.reach('lane: waiting behind "one"')
			expect(two.output).toContain('cannot be read as limits')
			bench.meter.releaseAll()
			await bench.meter.reach('enter', 'two')
			bench.meter.release('two')
			expect(await Promise.all([one.exit(), two.exit()])).toStrictEqual([0, 0])
		})

		it('overlaps a heavy ticket and light tickets, and never two heavy tickets', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			const alpha = bench.lane('alpha')
			await bench.meter.reach('enter', 'alpha')
			const one = bench.lane('one')
			const two = bench.lane('two')
			await Promise.all([bench.meter.reach('enter', 'one'), bench.meter.reach('enter', 'two')])
			const beta = bench.lane('beta')
			await beta.reach('lane: waiting behind "alpha"')
			expect(bench.meter.present.toSorted()).toStrictEqual(['alpha', 'one', 'two'])
			bench.meter.release('alpha')
			await bench.meter.reach('enter', 'beta')
			expect(bench.meter.present.toSorted()).toStrictEqual(['beta', 'one', 'two'])
			bench.meter.releaseAll()
			expect(await Promise.all([alpha.exit(), one.exit(), two.exit(), beta.exit()])).toStrictEqual([
				0, 0, 0, 0,
			])
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('waits in neither lane behind the other', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const alpha = bench.lane('alpha')
			await bench.meter.reach('enter', 'alpha')
			const two = bench.lane('two')
			await bench.meter.reach('enter', 'two')
			expect(bench.meter.present).toStrictEqual(['one', 'alpha', 'two'])
			expect(one.output + alpha.output + two.output).not.toContain('waiting')
			bench.meter.releaseAll()
			expect(await Promise.all([one.exit(), alpha.exit(), two.exit()])).toStrictEqual([0, 0, 0])
		})

		it('holds the slots, and wakes a light waiter on the first earlier light ticket to leave', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit({ ...LIMITS, slots: 2 })
			for (const label of ['one', 'two', 'three']) {
				bench.record(bench.command(label), [CLEAN, CLEAN, CLEAN])
			}
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const two = bench.lane('two')
			await bench.meter.reach('enter', 'two')
			const three = bench.lane('three')
			await three.reach('lane: waiting behind "one", "two"')
			expect(bench.meter.present).toStrictEqual(['one', 'two'])
			bench.meter.release('two')
			await bench.meter.reach('enter', 'three')
			expect(bench.meter.present).toStrictEqual(['one', 'three'])
			bench.meter.releaseAll()
			expect(await Promise.all([one.exit(), two.exit(), three.exit()])).toStrictEqual([0, 0, 0])
		})

		it('runs light tickets first in, first out, past a later ticket the budget would admit', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const unit = CLEAN.memory
			bench.limit({
				...LIMITS,
				budget: { ...LIMITS.budget, memory: unit * 3.5 },
				threshold: { ...LIMITS.threshold, memory: unit * 3.5 },
			})
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			const big = { ...CLEAN, memory: unit * 3 }
			bench.record(bench.command('big'), [big, big, big])
			bench.record(bench.command('small'), [CLEAN, CLEAN, CLEAN])
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const large = bench.lane('big')
			await large.reach('lane: waiting behind "one"')
			const small = bench.lane('small')
			await small.reach('lane: waiting behind "one", "big"')
			expect(bench.meter.present).toStrictEqual(['one'])
			bench.meter.release('one')
			await bench.meter.reach('enter', 'big')
			// The head of the light lane always fits; big and small together do not.
			await small.reach('lane: waiting behind "big"')
			expect(bench.meter.present).toStrictEqual(['big'])
			bench.meter.release('big')
			await bench.meter.reach('enter', 'small')
			bench.meter.release('small')
			expect(await Promise.all([one.exit(), large.exit(), small.exit()])).toStrictEqual([0, 0, 0])
			expect(
				bench.meter.marks.filter((mark) => mark.event === 'enter').map((mark) => mark.label),
			).toStrictEqual(['one', 'big', 'small'])
		})

		it('isolates a --solo run from every light ticket', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('sole'), [CLEAN, CLEAN, CLEAN])
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const sole = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'sole'),
				'--solo',
				'--reason',
				'timing',
				'--',
				...bench.command('sole'),
			])
			await sole.reach('lane: waiting behind "one"')
			const two = bench.lane('two')
			await two.reach('lane: waiting behind "sole"')
			expect(bench.meter.present).toStrictEqual(['one'])
			bench.meter.release('one')
			await bench.meter.reach('enter', 'sole')
			expect(bench.meter.present).toStrictEqual(['sole'])
			bench.meter.release('sole')
			await bench.meter.reach('enter', 'two')
			bench.meter.release('two')
			expect(await Promise.all([one.exit(), sole.exit(), two.exit()])).toStrictEqual([0, 0, 0])
		})

		it('admits a light waiter on the hold of an earlier light ticket that stays live', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			const token = new Token()
			onTestFinished(() => token.destroy())
			await token.listen(renderEndpoint(bench.root, FIRST_TOKEN))
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'planted', USAGE))
			linkStage(bench.root, FIRST_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			token.publish()
			const two = bench.lane('two')
			await two.reach('lane: waiting behind "planted"')
			// A waiting lane emits no event while it stays out, so a bounded window reads that it did not enter.
			await waitForDelay(200)
			expect(bench.meter.marks).toStrictEqual([])
			writeRun(bench.root, 1, 1, { started: Date.now(), launcher: undefined, command: undefined })
			token.hold()
			await bench.meter.reach('enter', 'two')
			bench.meter.release('two')
			expect(await two.exit()).toBe(0)
			expect(readSequences(readNames(bench.root))).toStrictEqual([1])
		})

		it('reclaims a dead light ticket a light waiter parks on, and enters', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			bench.scratch.write(
				join('root', renderName(1, TICKET_SUFFIX)),
				JSON.stringify(buildTicket(THIRD_TOKEN, 'dead', USAGE)),
			)
			const two = bench.lane('two')
			await bench.meter.reach('enter', 'two')
			expect(readSequences(readNames(bench.root))).toStrictEqual([2])
			bench.meter.release('two')
			expect(await two.exit()).toBe(0)
			expect(readSequences(readNames(bench.root))).toStrictEqual([])
		})

		it('reads a ticket of the first release as heavy', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			const token = new Token()
			onTestFinished(() => token.destroy())
			await token.listen(renderEndpoint(bench.root, FIRST_TOKEN))
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'planted'))
			linkStage(bench.root, FIRST_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			writeRun(bench.root, 1, 1, { started: Date.now(), launcher: undefined, command: undefined })
			const one = bench.lane('one')
			await bench.meter.reach('enter', 'one')
			const alpha = bench.lane('alpha')
			await alpha.reach('lane: waiting behind "planted"')
			expect(bench.meter.present).toStrictEqual(['one'])
			bench.scratch.remove(join('root', renderRunName(1, 1)))
			bench.scratch.remove(join('root', renderName(1, TICKET_SUFFIX)))
			await token.destroy()
			await bench.meter.reach('enter', 'alpha')
			bench.meter.releaseAll()
			expect(await Promise.all([one.exit(), alpha.exit()])).toStrictEqual([0, 0])
		})

		it('ends a light run past its threshold with exit 69, and its next arrival queues heavy', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit({ ...LIMITS, threshold: { ...LIMITS.threshold, processes: 2 } })
			const command = bench.command('wide', 'branch')
			const narrow = { ...CLEAN, processes: 2 }
			bench.record(command, [narrow, narrow, narrow])
			const breached = bench.lane('wide', { grandchild: 'branch' })
			expect(await breached.exit()).toBe(BREACH_CODE)
			expect(breached.output).toContain('passed the light threshold')
			const records = readOutcomes(bench.root, renderKey(realpathSync(WORKSPACE_ROOT), command))
			expect(records.at(-1)).toMatchObject({ code: BREACH_CODE })
			expect(records.at(-1)?.processes).toBeGreaterThan(2)
			await Promise.all([bench.meter.closure('wide'), bench.meter.closure('branch')])
			const alpha = bench.lane('alpha')
			await bench.meter.reach('enter', 'alpha')
			const again = bench.lane('wide', { grandchild: 'branch' })
			await again.reach('lane: waiting behind "alpha"')
			bench.meter.release('alpha')
			await bench.meter.reach('leave', 'alpha')
			await waitForCondition(
				'the second wide run joins the meter',
				() => bench.meter.present.includes('wide'),
				{ budget: 45_000, interval: 10 },
			)
			bench.meter.releaseAll()
			expect(await Promise.all([alpha.exit(), again.exit()])).toStrictEqual([0, 0])
		})

		it('lands both records of two concurrent runs of one command, with the sampled tree', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			const command = [process.execPath, '-e', 'setTimeout(() => undefined, 3000)']
			const seeded = bench.record(command, [CLEAN, CLEAN, CLEAN])
			const runs = ['first', 'second'].map((label) =>
				bench.spawn([...renderLaneFlags(bench.root, bench.journals, label), '--', ...command]),
			)
			expect(await Promise.all(runs.map((run) => run.exit()))).toStrictEqual([0, 0])
			const names = bench.scratch.names(bench.history(command))
			expect(names).toHaveLength(RECENT_RUNS)
			expect(names[0]).toBe(seeded.at(-1))
			const key = renderKey(realpathSync(WORKSPACE_ROOT), command)
			for (const outcome of readOutcomes(bench.root, key).slice(1)) {
				expect(outcome?.code).toBe(0)
				expect(outcome?.duration).toBeGreaterThanOrEqual(3000)
				expect(outcome?.processes).toBeGreaterThanOrEqual(2)
				expect(outcome?.memory).toBeGreaterThan(0)
			}
		})

		it('runs a light command at below-normal priority and a heavy one at normal', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			const one = bench.lane('one')
			const alpha = bench.lane('alpha')
			await Promise.all([bench.meter.reach('enter', 'one'), bench.meter.reach('enter', 'alpha')])
			const [light, heavy] = ['one', 'alpha'].map((label) =>
				Number(readFileSync(`${join(bench.journals, `${label}.jsonl`)}.pid`, 'utf8').trim()),
			)
			// A heavy child inherits this run's own priority, which is below normal when the lane runs this file light.
			expect(readProcessPriority(light ?? 0)).toBe(6)
			expect(readProcessPriority(heavy ?? 0)).toBe(readProcessPriority(process.pid))
			bench.meter.releaseAll()
			expect(await Promise.all([one.exit(), alpha.exit()])).toStrictEqual([0, 0])
		})

		it('ends the sampler with the lane, and with its own stdin', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			const holder = bench.lane('holder')
			await bench.meter.reach('enter', 'holder')
			await waitForCondition(
				'the run record names the launcher',
				() => {
					const run = readRun(bench.root, 1)
					return typeof run === 'object' && run.launcher !== undefined
				},
				{ budget: 45_000, interval: 10 },
			)
			const run = readRun(bench.root, 1)
			const launcher = typeof run === 'object' ? run.launcher : undefined
			await waitForCondition(
				'the sampler is a child of the lane',
				() =>
					readSnapshot()?.some((row) => row.parent === holder.pid && row.pid !== launcher) === true,
				{ budget: 45_000, interval: 10 },
			)
			const sampler = readSnapshot()?.find(
				(row) => row.parent === holder.pid && row.pid !== launcher,
			)?.pid
			expect(sampler).toBeDefined()
			await holder.kill()
			await waitForCondition(
				'the sampler is gone',
				() => readSnapshot()?.every((row) => row.pid !== sampler) === true,
				{ budget: 45_000, interval: 10 },
			)
			const own = new Sampler(undefined, () => undefined)
			const pid = own.pid
			expect(await own.ready(READY_MS)).toBe(true)
			const rows = await own.sample()
			expect(rows?.some((row) => row.pid === process.pid)).toBe(true)
			await own.stop()
			expect(readSnapshot()?.some((row) => row.pid === pid)).toBe(false)
			expect(await own.sample()).toBeUndefined()
		})

		it('names each ticket lane and every holder in --status', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('two'), [CLEAN, CLEAN, CLEAN])
			const runs = [bench.lane('alpha')]
			await bench.meter.reach('enter', 'alpha')
			runs.push(bench.lane('one'))
			await bench.meter.reach('enter', 'one')
			runs.push(bench.lane('two'))
			await bench.meter.reach('enter', 'two')
			runs.push(bench.lane('beta'))
			await runs[3]?.reach('lane: waiting behind "alpha"')
			await waitForCondition(
				'every holder has its run record',
				() => [1, 2, 3].every((sequence) => typeof readRun(bench.root, sequence) === 'object'),
				{ budget: 45_000, interval: 10 },
			)
			const json = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'])
			const text = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root])
			expect(JSON.parse(json.stdout)).toMatchObject({
				holder: { label: 'alpha' },
				tickets: [
					{ label: 'alpha', light: false, solo: false, holding: true },
					{ label: 'one', light: true, holding: true },
					{ label: 'two', light: true, holding: true },
					{ label: 'beta', light: false, holding: false, state: 'live' },
				],
			})
			expect(text.stdout).toContain('holder: "alpha"')
			expect(text.stdout).toContain('light: "one", "two"')
			expect(text.stdout).toContain('live heavy holding "alpha"')
			expect(text.stdout).toContain('live light holding "one"')
			expect(text.stdout).toContain('live heavy "beta"')
			bench.meter.releaseAll()
			await bench.meter.reach('enter', 'beta')
			bench.meter.release('beta')
			expect(await Promise.all(runs.map((run) => run.exit()))).toStrictEqual([0, 0, 0, 0])
		})
	})

	describe.runIf(process.platform === 'win32')('the light-lane follow-ups', () => {
		it('prunes a history key past the age bound when a run opens a key, and keeps a recent one', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			const history = join('root', HISTORY_DIRECTORY)
			const now = Date.now()
			bench.scratch.write(
				join(history, 'stale', renderOutcomeName(now - HISTORY_AGE_MS - 60_000, FIRST_TOKEN)),
				JSON.stringify(CLEAN),
			)
			bench.scratch.write(
				join(history, 'recent', renderOutcomeName(now - 60_000, FIRST_TOKEN)),
				JSON.stringify(CLEAN),
			)
			const command = [process.execPath, '-e', '']
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'opener'),
				'--',
				...command,
			])
			expect(await run.exit()).toBe(0)
			const key = renderKey(realpathSync(WORKSPACE_ROOT), command)
			expect(bench.scratch.names(history).toSorted()).toStrictEqual(['recent', key].toSorted())
		})

		it('keeps the latest keys up to the count bound when a run opens a key', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			const history = join('root', HISTORY_DIRECTORY)
			const now = Date.now()
			const extra = 5
			for (const index of Array.from({ length: HISTORY_KEYS + extra }, (_value, item) => item)) {
				bench.scratch.write(
					join(
						history,
						`key${String(index).padStart(4, '0')}`,
						renderOutcomeName(now - 600_000 + index, FIRST_TOKEN),
					),
					JSON.stringify(CLEAN),
				)
			}
			const command = [process.execPath, '-e', '']
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'opener'),
				'--',
				...command,
			])
			expect(await run.exit()).toBe(0)
			const names = bench.scratch.names(history)
			expect(names).toHaveLength(HISTORY_KEYS)
			expect(names).toContain(renderKey(realpathSync(WORKSPACE_ROOT), command))
			expect(names).not.toContain('key0000')
			expect(names).not.toContain(`key${String(extra).padStart(4, '0')}`)
			expect(names).toContain(`key${String(extra + 1).padStart(4, '0')}`)
		})

		it('measures a run shorter than the sample interval', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			// The command and its launcher end before a sampler that starts beside the launcher can read either.
			const command = [process.execPath, '-e', 'setTimeout(() => undefined, 150)']
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'short'),
				'--',
				...command,
			])
			expect(await run.exit()).toBe(0)
			const [outcome] = readOutcomes(bench.root, renderKey(realpathSync(WORKSPACE_ROOT), command))
			expect(outcome?.processes).toBeGreaterThanOrEqual(1)
			expect(outcome?.memory).toBeGreaterThan(0)
		})

		it('exits within half a sample interval of its release', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			const ticket = join('root', renderName(1, TICKET_SUFFIX))
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'quick'),
				'--',
				process.execPath,
				'-e',
				'',
			])
			await waitForCondition('the ticket is published', () => bench.scratch.has(ticket), {
				budget: 45_000,
				interval: 5,
			})
			await waitForCondition('the ticket is released', () => !bench.scratch.has(ticket), {
				budget: 45_000,
				interval: 5,
			})
			const released = performance.now()
			expect(await run.exit()).toBe(0)
			expect(performance.now() - released).toBeLessThan(SAMPLE_MS / 2)
		})

		it('keeps the exit when a stray file sits under the history', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.scratch.write(join('root', HISTORY_DIRECTORY, 'stray'), 'x')
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'opener'),
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(await run.exit()).toBe(0)
			expect(run.output).not.toContain('refused the run')
			expect(run.output.split(/\r\n|\n/u).filter((line) => line.includes('prune'))).toHaveLength(1)
		})

		it('leaves no sampler process after a refused arrival', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			bench.scratch.write(join('root', renderName(1, TICKET_SUFFIX)), '{')
			const refused = bench.lane('one')
			expect(await refused.exit()).toBe(75)
			expect(refused.output).toContain('cannot be read')
			expect(readSnapshot()?.some((row) => row.parent === refused.pid)).toBe(false)
		})

		it('bounds the wait for a sampler that never readies, and destroys it', async () => {
			const stalled = new Sampler(undefined, () => undefined, 'Start-Sleep -Seconds 60')
			const pid = stalled.pid
			expect(await stalled.ready(200)).toBe(false)
			await stalled.destroy()
			expect(readSnapshot()?.some((row) => row.pid === pid)).toBe(false)
			expect(READY_MS).toBeGreaterThan(SAMPLE_MS)
		})

		it('holds a light arrival back behind a live mutation of its directory', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			const mutation = new Token()
			onTestFinished(() => mutation.destroy())
			await mutation.listen(renderEndpoint(bench.root, THIRD_TOKEN))
			writeStage(bench.root, buildTicket(THIRD_TOKEN, 'mutation', USAGE, false, true))
			linkStage(bench.root, THIRD_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${THIRD_TOKEN}.stage`))
			writeRun(bench.root, 1, 1, { started: Date.now(), launcher: undefined, command: undefined })
			mutation.publish()
			mutation.hold()
			const one = bench.lane('one')
			await Promise.race([
				one.reach('lane: waiting behind "mutation"'),
				bench.meter.reach('enter', 'one'),
			])
			expect(bench.meter.present).not.toContain('one')
			bench.scratch.remove(join('root', renderRunName(1, 1)))
			await mutation.destroy()
			await bench.meter.reach('enter', 'one')
			bench.meter.release('one')
			expect(await one.exit()).toBe(0)
		})

		it('reads every mutate run heavy, --restore included, whatever its wrapped command seeds or its records hold, under one key', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			const run = {
				root: bench.root,
				label: 'mutation',
				journal: 'run.jsonl',
				errors: 'run.err',
				cap: 40,
				solo: false,
			}
			const script = ['node', '.agents/skills/orkestrel-falsify/scripts/mutate.ts', '--edits']
			const wrapped = [...NPM, 'run', 'test:skills']
			const { cores, memory, processes } = LIMITS.threshold
			// The control: the wrapped command alone seeds light and reads light.
			expect(readSeed(wrapped)).toBe('light')
			expect(readMeasure({ ...run, command: wrapped }, FIRST_TOKEN)?.light).toStrictEqual({
				cores,
				memory,
				processes,
			})
			const one = [...script, 'tmp/units/one/edits.md', '--', ...wrapped]
			const two = [...script, 'tmp/units/live-two/edits.md', '--', ...wrapped]
			expect(readSeed(one)).toBe('heavy')
			expect(readSeed([...NPM, 'exec', '--', ...one])).toBe('heavy')
			expect(
				readSeed([
					'node',
					'.agents/skills/orkestrel-falsify/scripts/mutate.ts',
					'--restore',
					'tmp/probes/mutate/run-x',
				]),
			).toBe('heavy')
			const first = readMeasure({ ...run, command: one }, FIRST_TOKEN)
			const second = readMeasure({ ...run, command: two }, SECOND_TOKEN)
			expect(first).toBeDefined()
			expect(first?.light).toBeUndefined()
			expect(second?.light).toBeUndefined()
			expect(first?.key).toBe(second?.key)
			bench.record(normalizeCommand(one), [CLEAN, CLEAN, CLEAN])
			expect(readOutcomes(bench.root, first?.key ?? '')).toHaveLength(3)
			const recorded = readMeasure({ ...run, command: two }, FIRST_TOKEN)
			expect(recorded?.key).toBe(first?.key)
			expect(recorded?.light).toBeUndefined()
		})

		it('marks a ticket that carries edits in --status, in its text and its JSON', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const mutation = new Token()
			onTestFinished(() => mutation.destroy())
			await mutation.listen(renderEndpoint(bench.root, THIRD_TOKEN))
			writeStage(bench.root, buildTicket(THIRD_TOKEN, 'mutation', undefined, false, true))
			linkStage(bench.root, THIRD_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${THIRD_TOKEN}.stage`))
			mutation.publish()
			const status = await readStatus(bench.root)
			expect(status.tickets).toMatchObject([{ label: 'mutation', edits: true }])
			expect(renderStatus(status)).toContain('live heavy edits "mutation"')
			const json = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'])
			expect(JSON.parse(json.stdout)).toMatchObject({ tickets: [{ edits: true }] })
		})

		it('reads the stored name of a directory, reads a vanished one without a throw or a match, and compares by containment', () => {
			const cwd = realpathSync.native(WORKSPACE_ROOT)
			const upper = cwd.toUpperCase()
			expect(normalizeDirectory(upper)).toBe(existsSync(upper) ? cwd : upper)
			const gone = join(realpathSync(tmpdir()), `lane-gone-${randomUUID()}`)
			expect(() => normalizeDirectory(gone)).not.toThrow()
			expect(sharesDirectory(gone, cwd)).toBe(false)
			expect(sharesDirectory(upper, cwd)).toBe(existsSync(upper))
			expect(sharesDirectory(join(cwd, 'tests'), cwd)).toBe(true)
			expect(sharesDirectory(cwd, join(cwd, 'tests'))).toBe(true)
			expect(sharesDirectory(`${cwd}-sibling`, cwd)).toBe(false)
		})

		it('triggers no breach from a sample after the launcher exited, beside a control that does', async () => {
			const exited = Date.now()
			const command = `$i=[Console]::OpenStandardInput();[Console]::Out.WriteLine('${READY_LINE}');[Console]::Out.Flush();while($i.ReadByte() -ge 0){[Console]::Out.WriteLine('1|4242 1 ${String(exited - 500)} 0 999999999');[Console]::Out.Flush()}`
			const threshold = { cores: 1, memory: 1000, processes: 100 }
			const control = createRecorder<[number]>()
			const unsealed = new Sampler(threshold, control.handler, command)
			onTestFinished(() => unsealed.destroy())
			expect(await unsealed.ready(READY_MS)).toBe(true)
			unsealed.seed([4242, 4343], exited - 1000)
			expect(await unsealed.sample()).toHaveLength(1)
			expect(control.calls).toStrictEqual([[4242]])
			const breach = createRecorder<[number]>()
			const sealed = new Sampler(threshold, breach.handler, command)
			onTestFinished(() => sealed.destroy())
			expect(await sealed.ready(READY_MS)).toBe(true)
			sealed.seed([4242, 4343], exited - 1000)
			sealed.seal(exited)
			expect(await sealed.sample()).toHaveLength(1)
			expect(sealed.tally.processes).toBe(1)
			expect(breach.count).toBe(0)
			expect(sealed.breached).toBe(false)
		})

		it('reads when a launcher exited, before its streams close', async () => {
			const before = Date.now()
			const child = spawn(process.execPath, ['-e', ''], { stdio: 'ignore' })
			const at = await waitForExit(child)
			expect(at).toBeGreaterThanOrEqual(before)
			expect(at).toBeLessThanOrEqual(Date.now())
		})

		it('publishes edits in the ticket of a mutate --restore run, which waits on its directory', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const holder = new Token()
			onTestFinished(() => holder.destroy())
			await holder.listen(renderEndpoint(bench.root, FIRST_TOKEN))
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'holder', USAGE))
			linkStage(bench.root, FIRST_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			writeRun(bench.root, 1, 1, { started: Date.now(), launcher: undefined, command: undefined })
			holder.publish()
			holder.hold()
			const restore = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'restore'),
				'--',
				process.execPath,
				'.agents/skills/orkestrel-falsify/scripts/mutate.ts',
				'--restore',
				'tmp/probes/mutate/run-absent',
			])
			await restore.reach('lane: waiting behind "holder"')
			expect(readQueue(bench.root).map((entry) => entry.ticket?.edits)).toStrictEqual([
				undefined,
				true,
			])
			await restore.kill()
		})

		it('refuses a real mutate run behind an earlier ticket it cannot read', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.scratch.write(join('root', renderName(1, TICKET_SUFFIX)), '{')
			const mutation = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'mutation'),
				'--',
				process.execPath,
				'.agents/skills/orkestrel-falsify/scripts/mutate.ts',
				'--edits',
				join(bench.journals, 'edits.md'),
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(await mutation.exit()).toBe(75)
			expect(mutation.output).toContain('cannot be read')
			expect(bench.scratch.has(join('root', renderName(2, TICKET_SUFFIX)))).toBe(false)
		})

		it('publishes edits in the ticket of a real mutate command', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const holder = new Token()
			onTestFinished(() => holder.destroy())
			await holder.listen(renderEndpoint(bench.root, FIRST_TOKEN))
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'holder'))
			linkStage(bench.root, FIRST_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			holder.publish()
			const mutation = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'mutation'),
				'--',
				process.execPath,
				'.agents/skills/orkestrel-falsify/scripts/mutate.ts',
				'--edits',
				join(bench.journals, 'edits.md'),
				'--',
				process.execPath,
				'-e',
				'',
			])
			await mutation.reach('lane: waiting behind "holder"')
			expect(readQueue(bench.root).map((entry) => entry.ticket?.edits)).toStrictEqual([
				undefined,
				true,
			])
			await mutation.kill()
		})

		it('runs the command unmeasured and records nothing past the ready bound', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'stalled'))
			const sequence = linkStage(bench.root, FIRST_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			const sampler = new Sampler(undefined, () => undefined, 'Start-Sleep -Seconds 60')
			onTestFinished(() => sampler.destroy())
			const options = {
				root: bench.root,
				label: 'stalled',
				journal: join(bench.journals, 'stalled.jsonl'),
				errors: join(bench.journals, 'stalled.err'),
				cap: 40,
				solo: false,
				command: [process.execPath, '-e', ''],
			}
			const measure: Measure = {
				limits: LIMITS,
				key: 'stalled',
				token: FIRST_TOKEN,
				light: undefined,
				basis: 'unproven',
				cwd: normalizeDirectory(WORKSPACE_ROOT),
				command: options.command,
				family: undefined,
				medianMs: undefined,
			}
			expect(
				await runHolder(options, resolveLauncher(), sequence, measure, undefined, sampler),
			).toBe(0)
			expect(bench.scratch.has(join('root', HISTORY_DIRECTORY))).toBe(false)
			expect(bench.scratch.has(join('root', renderName(sequence, TICKET_SUFFIX)))).toBe(false)
		}, 30_000)

		it('bounds the handover of a sampler that hangs after it readied, and records nothing', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			writeStage(bench.root, buildTicket(FIRST_TOKEN, 'hung'))
			const sequence = linkStage(bench.root, FIRST_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${FIRST_TOKEN}.stage`))
			const sampler = new Sampler(
				undefined,
				() => undefined,
				`[Console]::Out.WriteLine('${READY_LINE}');[Console]::Out.Flush();Start-Sleep -Seconds 60`,
			)
			onTestFinished(() => sampler.destroy())
			const options = {
				root: bench.root,
				label: 'hung',
				journal: join(bench.journals, 'hung.jsonl'),
				errors: join(bench.journals, 'hung.err'),
				cap: 40,
				solo: false,
				command: [process.execPath, '-e', ''],
			}
			const measure: Measure = {
				limits: LIMITS,
				key: 'hung',
				token: FIRST_TOKEN,
				light: undefined,
				basis: 'unproven',
				cwd: normalizeDirectory(WORKSPACE_ROOT),
				command: options.command,
				family: undefined,
				medianMs: undefined,
			}
			const started = performance.now()
			expect(
				await runHolder(options, resolveLauncher(), sequence, measure, undefined, sampler),
			).toBe(0)
			expect(performance.now() - started).toBeLessThan(HANDOVER_MS * 3)
			expect(bench.scratch.has(join('root', HISTORY_DIRECTORY))).toBe(false)
			const pid = sampler.pid
			expect(readSnapshot()?.some((row) => row.pid === pid)).toBe(false)
		}, 30_000)

		it('bounds the stop of a sampler that ignores its stdin', async () => {
			const sampler = new Sampler(
				undefined,
				() => undefined,
				`[Console]::Out.WriteLine('${READY_LINE}');[Console]::Out.Flush();Start-Sleep -Seconds 60`,
			)
			onTestFinished(() => sampler.destroy())
			expect(await sampler.ready(READY_MS)).toBe(true)
			const pid = sampler.pid
			await sampler.stop()
			expect(readSnapshot()?.some((row) => row.pid === pid)).toBe(false)
		}, 30_000)

		// Each row states the records its holder leaves behind: a holder that exits 69 releases its run
		// record and its ticket.
		it.for([
			{ outcome: 'dies, or exits 70 and its tree ends', released: [] },
			{
				outcome: 'exits 69 and releases',
				released: [renderRunName(1, 1), renderName(1, TICKET_SUFFIX)],
			},
		])('resumes a waiter behind a mutation holder that $outcome', async ({ released }) => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('one'), [CLEAN, CLEAN, CLEAN])
			const mutation = new Token()
			onTestFinished(() => mutation.destroy())
			await mutation.listen(renderEndpoint(bench.root, THIRD_TOKEN))
			writeStage(bench.root, buildTicket(THIRD_TOKEN, 'mutation', undefined, false, true))
			linkStage(bench.root, THIRD_TOKEN)
			bench.scratch.remove(join('root', STAGES_DIRECTORY, `${THIRD_TOKEN}.stage`))
			const started = Date.now()
			const ended = spawnSync(process.execPath, ['-e', ''], { windowsHide: true })
			writeRun(bench.root, 1, 1, { started, launcher: ended.pid, command: undefined })
			mutation.publish()
			mutation.hold()
			const one = bench.lane('one')
			await one.reach('lane: waiting behind "mutation"')
			for (const name of released) bench.scratch.remove(join('root', name))
			await mutation.destroy()
			await bench.meter.reach('enter', 'one')
			bench.meter.release('one')
			expect(await one.exit()).toBe(0)
			expect(bench.scratch.has(join('root', renderName(1, TICKET_SUFFIX)))).toBe(false)
		})
	})

	describe('the history reading', () => {
		it('prints an empty history for an absent root, creates nothing, and exits 75 on a history it cannot list', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const absent = join(bench.scratch.path, 'absent')
			const json = runSkillScript(LANE_SCRIPT, ['--history', '--root', absent, '--json'])
			expect(json.status).toBe(0)
			expect(JSON.parse(json.stdout)).toStrictEqual({ entries: [], unidentified: 0 })
			const text = runSkillScript(LANE_SCRIPT, ['--history', '--root', absent, '--all'])
			expect(text.status).toBe(0)
			expect(text.stdout.trim()).toBe('history: 0 keys, 0 unidentified')
			expect(existsSync(absent)).toBe(false)
			bench.scratch.write(join('root', HISTORY_DIRECTORY), 'x')
			const refused = runSkillScript(LANE_SCRIPT, ['--history', '--root', bench.root])
			expect(refused.status).toBe(75)
			expect(refused.stderr).toContain('cannot be read')
		})

		it('reads each fresh key of a directory, re-reads its lane against live limits, sorts by median, and counts unidentified keys', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const one = normalizeDirectory(bench.scratch.ensure('one'))
			const two = normalizeDirectory(bench.scratch.ensure('two'))
			const progress = join(bench.journals, 'progress.jsonl')
			bench.scratch.write(join('journals', 'progress.jsonl'), '{}\n')
			const now = Date.now()
			const context = {
				command: ['npm', 'run', 'check'],
				cwd: one,
				family: 'npm:run:check',
				basis: 'threshold' as const,
				commit: COMMIT,
			}
			for (const [index, duration] of [100, 300, 200].entries()) {
				writeOutcome(bench.root, 'alpha', renderOutcomeName(now - 3000 + index, FIRST_TOKEN), {
					...CLEAN,
					...context,
					duration,
					waited: index,
					progress,
				})
				writeOutcome(bench.root, 'beta', renderOutcomeName(now - 3000 + index, SECOND_TOKEN), {
					...CLEAN,
					duration: 900,
					cwd: two,
					command: ['tsc', '--noEmit'],
					progress: join(bench.journals, 'gone.jsonl'),
				})
			}
			writeOutcome(bench.root, 'legacy', renderOutcomeName(now - 1000, FIRST_TOKEN), CLEAN)
			writeOutcome(bench.root, 'stale', renderOutcomeName(now - HISTORY_AGE_MS - 1, FIRST_TOKEN), {
				...CLEAN,
				cwd: one,
			})
			const unlimited = readHistory(bench.root, one, false, now)
			expect(unlimited.entries.map((row) => [row.key, row.lane, row.basis])).toStrictEqual([
				['alpha', 'heavy', 'threshold'],
			])
			bench.limit(LIMITS)
			const scoped = readHistory(bench.root, one, false, now)
			expect(scoped.unidentified).toBe(1)
			expect(scoped.entries).toStrictEqual([
				{
					key: 'alpha',
					cwd: one,
					command: context.command,
					family: context.family,
					lane: 'light',
					basis: 'records',
					runs: 3,
					latestMs: 200,
					medianMs: 200,
					waitedMs: 2,
					peakCores: CLEAN.cpu / 100,
					peakMemory: CLEAN.memory,
					peakProcesses: CLEAN.processes,
					code: 0,
					ageMs: 2998,
					commit: COMMIT,
					progress,
				},
			])
			const every = readHistory(bench.root, undefined, true, now)
			expect(every.entries.map((row) => row.key)).toStrictEqual(['beta', 'alpha'])
			expect(every.entries[0]).not.toHaveProperty('progress')
			expect(every.entries[0]).toMatchObject({ lane: 'light', basis: 'records', medianMs: 900 })
			expect(renderHistory(every).split('\n')[0]).toBe('history: 2 keys, 1 unidentified')
			const json = runSkillScript(LANE_SCRIPT, [
				'--history',
				'--root',
				bench.root,
				'--cwd',
				two,
				'--json',
			])
			expect(json.status).toBe(0)
			expect(JSON.parse(json.stdout)).toMatchObject({ entries: [{ key: 'beta' }], unidentified: 1 })
			const text = runSkillScript(LANE_SCRIPT, ['--history', '--root', bench.root, '--all'])
			expect(text.status).toBe(0)
			expect(text.stdout).toContain('history: 2 keys, 1 unidentified')
			expect(text.stdout).toContain(
				'light records medianMs=200 latestMs=200 waitedMs=2 runs=3 exit=0',
			)
			expect(bench.scratch.names(join('root', HISTORY_DIRECTORY)).toSorted()).toStrictEqual([
				'alpha',
				'beta',
				'legacy',
				'stale',
			])
		})
	})

	describe('the arrival line', () => {
		it('prints the lane, basis, and median before the wait, with no record or limits', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const command = [process.execPath, '-e', '']
			const plain = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'plain'),
				'--',
				...command,
			])
			expect(await plain.exit()).toBe(0)
			expect(plain.output).toContain(
				'lane: arrived "plain" lane=heavy basis=unproven medianMs=none',
			)
			expect(plain.output.indexOf('lane: arrived')).toBeLessThan(
				plain.output.indexOf('lane: holding'),
			)
			const sole = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'sole'),
				'--solo',
				'--reason',
				'timing',
				'--',
				...command,
			])
			expect(await sole.exit()).toBe(0)
			expect(sole.output).toContain('lane: arrived "sole" lane=solo basis=solo medianMs=none')
		})

		// The lane measures and records on Windows and Linux alone, as readMeasure's remarks state.
		it.runIf(process.platform === 'win32' || process.platform === 'linux')(
			'records the wait, the identity, the basis, and the commit, and names the median at the next arrival',
			async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit(LIMITS)
				const command = [process.execPath, '-e', '']
				const first = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'first'),
					'--',
					...command,
				])
				expect(await first.exit()).toBe(0)
				expect(first.output).toContain(
					'lane: arrived "first" lane=heavy basis=unproven medianMs=none',
				)
				const key = renderKey(normalizeDirectory(WORKSPACE_ROOT), command)
				const [outcome] = readOutcomes(bench.root, key)
				expect(outcome).toMatchObject({
					command,
					cwd: normalizeDirectory(WORKSPACE_ROOT),
					basis: 'unproven',
				})
				expect(outcome?.waited).toBeGreaterThanOrEqual(0)
				expect(outcome?.family).toBeUndefined()
				expect(outcome?.commit).toMatch(/^[0-9a-f]{40}$/u)
				expect(bench.scratch.has(join('root', FAMILIES_DIRECTORY))).toBe(false)
				const second = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'second'),
					'--',
					...command,
				])
				expect(await second.exit()).toBe(0)
				expect(second.output).toContain(
					`lane: arrived "second" lane=heavy basis=unproven medianMs=${String(outcome?.duration)}`,
				)
			},
		)

		it.runIf(process.platform === 'win32' || process.platform === 'linux')(
			'writes a run of a named tool to its family as well as its key',
			async () => {
				const bench = await startLaneBench()
				onTestFinished(() => bench.destroy())
				bench.limit(LIMITS)
				const command = [process.execPath, 'scripts/tool.ts']
				const run = bench.spawn([
					...renderLaneFlags(bench.root, bench.journals, 'tool'),
					'--',
					...command,
				])
				// The script does not exist, so Node exits 1 after it starts, which a family records as well.
				expect(await run.exit()).toBe(1)
				const cwd = normalizeDirectory(WORKSPACE_ROOT)
				const [record] = readOutcomes(
					bench.root,
					renderFamilyKey(cwd, 'tool'),
					Date.now(),
					FAMILIES_DIRECTORY,
				)
				expect(record).toMatchObject({ family: 'tool', command })
				expect(readOutcomes(bench.root, renderKey(cwd, normalizeCommand(command)))).toStrictEqual([
					record,
				])
			},
		)
	})

	describe('the lane marker', () => {
		it('gives the command the progress file the lane injects under a checkout whose Vite configuration names the plugin, and creates no file', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			expect(findProgressRoot(WORKSPACE_ROOT)).toBe(normalizeDirectory(WORKSPACE_ROOT))
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'progress'),
				'--',
				process.execPath,
				'-e',
				`process.stdout.write(String(process.env.${PROGRESS_VARIABLE}))`,
			])
			expect(await run.exit()).toBe(0)
			const path = readFileSync(join(bench.journals, 'progress.jsonl'), 'utf8')
			expect(dirname(path)).toBe(join(normalizeDirectory(WORKSPACE_ROOT), 'tmp', 'runs'))
			expect(basename(path)).toMatch(/^lane-\d{15}-[0-9a-f-]{36}\.jsonl$/u)
			expect(existsSync(path)).toBe(false)
		})

		it('gives the command a run starts the run label in ORKESTREL_LANE', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'marked'),
				'--',
				process.execPath,
				'-e',
				`process.stdout.write(String(process.env.${LANE_VARIABLE}))`,
			])
			expect(await run.exit()).toBe(0)
			expect(readFileSync(join(bench.journals, 'marked.jsonl'), 'utf8')).toBe('marked')
		})

		it('drops an inherited variable whose name differs from an added one only by case', () => {
			expect(
				buildEnvironment({ orkestrel_lane: 'stale', Path: 'lead' }, { [LANE_VARIABLE]: 'marked' }),
			).toEqual({ Path: 'lead', ORKESTREL_LANE: 'marked' })
		})
	})

	describe('the test result cache', () => {
		it.for([
			{ name: 'npm publish', command: ['npm', 'publish'], test: false, release: true },
			{
				name: 'npm run prepublishOnly',
				command: ['npm', 'run', 'prepublishOnly'],
				test: false,
				release: true,
			},
			{ name: 'npm run prepack', command: ['npm', 'run', 'prepack'], test: false, release: true },
			{ name: 'npm run prepare', command: ['npm', 'run', 'prepare'], test: false, release: true },
			{
				name: 'the release chain step runner',
				command: [
					'node',
					'.agents/skills/orkestrel-publish/scripts/steps.ts',
					'--journal',
					'tmp/chain',
				],
				test: false,
				release: true,
			},
			{
				name: 'the release chain driver',
				command: [
					'node',
					'.agents/skills/orkestrel-publish/scripts/chain.ts',
					'--journal',
					'tmp/chain',
				],
				test: false,
				release: true,
			},
			{
				name: 'a test run whose path names a chain directory',
				command: ['npx', 'vitest', 'run', 'tests/chain/a.test.ts'],
				test: true,
				release: false,
			},
			{
				name: 'vitest run --mode release',
				command: ['vitest', 'run', '--mode', 'release'],
				test: true,
				release: true,
			},
			{
				name: 'vitest run --mode=release',
				command: ['vitest', 'run', '--mode=release'],
				test: true,
				release: true,
			},
			{
				name: 'npx vitest run --project tree',
				command: ['npx', 'vitest', 'run', '--project', 'tree'],
				test: true,
				release: false,
			},
			{ name: 'npm test', command: ['npm', 'test'], test: true, release: false },
			{ name: 'npm test through npm-cli', command: [...NPM, 'test'], test: true, release: false },
			{
				name: 'npm run test:src:core',
				command: ['npm', 'run', 'test:src:core'],
				test: true,
				release: false,
			},
			{ name: 'npm run test:src', command: ['npm', 'run', 'test:src'], test: true, release: false },
			{
				name: 'a scoped Vitest file run',
				command: [...VITEST, 'tests/a.test.ts'],
				test: true,
				release: false,
			},
			{
				name: 'vitest run over several projects',
				command: ['vitest', 'run', '--project', 'setup', '--project', 'skills'],
				test: true,
				release: false,
			},
			{
				name: 'npm run test:distribution',
				command: ['npm', 'run', 'test:distribution'],
				test: false,
				release: false,
			},
			{
				name: 'npm run test:service:ollama',
				command: ['npm', 'run', 'test:service:ollama'],
				test: false,
				release: false,
			},
			{
				name: 'npm run test:bench',
				command: ['npm', 'run', 'test:bench'],
				test: false,
				release: false,
			},
			{
				name: 'npm run test:journey',
				command: ['npm', 'run', 'test:journey'],
				test: false,
				release: false,
			},
			{
				name: 'vitest run --project distribution',
				command: ['vitest', 'run', '--project', 'distribution'],
				test: false,
				release: false,
			},
			{ name: 'vitest bench', command: ['vitest', 'bench'], test: false, release: false },
			{
				name: 'npx oxfmt --check .',
				command: ['npx', 'oxfmt', '--check', '.'],
				test: false,
				release: false,
			},
			{
				name: 'npm run format:check',
				command: ['npm', 'run', 'format:check'],
				test: false,
				release: false,
			},
			{
				name: 'npx tsc --noEmit',
				command: ['npx', 'tsc', '--noEmit'],
				test: false,
				release: false,
			},
			{ name: 'npm ci', command: ['npm', 'ci'], test: false, release: false },
			{ name: 'npm pack', command: ['npm', 'pack'], test: false, release: false },
		])('classifies $name as test $test and release $release', ({ command, test, release }) => {
			expect(matchesTestCommand(command)).toBe(test)
			expect(matchesReleaseCommand(command)).toBe(release)
		})

		it('drops the variable from a release command under any case and sets it on a test command the caller left unset or empty', () => {
			expect(CACHE_VARIABLE).toBe('ORKESTREL_TEST_CACHE')
			expect(
				resolveCacheEnvironment({ orkestrel_test_cache: '1', Path: 'lead' }, ['npm', 'publish']),
			).toEqual({ Path: 'lead' })
			expect(resolveCacheEnvironment({ Path: 'lead' }, ['npm', 'test'])).toEqual({
				Path: 'lead',
				ORKESTREL_TEST_CACHE: '1',
			})
			expect(resolveCacheEnvironment({ ORKESTREL_TEST_CACHE: '' }, ['npm', 'test'])).toEqual({
				ORKESTREL_TEST_CACHE: '1',
			})
			expect(resolveCacheEnvironment({ orkestrel_test_cache: '0' }, ['npm', 'test'])).toEqual({
				orkestrel_test_cache: '0',
			})
			expect(resolveCacheEnvironment({ Path: 'lead' }, ['npx', 'oxfmt', '--check'])).toEqual({
				Path: 'lead',
			})
		})

		it.for([
			{
				name: 'a scoped test run the caller left unset',
				script: 'vitest.mjs',
				args: ['run', '--project', 'skills'],
				caller: {},
				reading: '1',
			},
			{
				name: 'a release run the caller set to 1',
				script: 'vitest.mjs',
				args: ['run', '--project', 'skills', '--mode', 'release'],
				caller: { ORKESTREL_TEST_CACHE: '1' },
				reading: 'undefined',
			},
			{
				name: 'a scoped test run the caller set to 0',
				script: 'vitest.mjs',
				args: ['run', '--project', 'skills'],
				caller: { ORKESTREL_TEST_CACHE: '0' },
				reading: '0',
			},
			{
				name: 'a format check the caller left unset',
				script: 'oxfmt.mjs',
				args: ['--check', '.'],
				caller: {},
				reading: 'undefined',
			},
		])('leaves $reading in ORKESTREL_TEST_CACHE for $name', ({ script, args, caller, reading }) => {
			const scratch = createScratch({ prefix: 'lane-cache-' })
			onTestFinished(() => scratch.destroy())
			scratch.ensure('root')
			scratch.ensure('journals')
			scratch.write(script, 'process.stdout.write(String(process.env.ORKESTREL_TEST_CACHE))\n')
			const run = spawnSync(
				process.execPath,
				[
					join(WORKSPACE_ROOT, LANE_SCRIPT),
					...renderLaneFlags(join(scratch.path, 'root'), join(scratch.path, 'journals'), 'cache'),
					'--',
					process.execPath,
					join(scratch.path, script),
					...args,
				],
				{
					cwd: WORKSPACE_ROOT,
					encoding: 'utf8',
					windowsHide: true,
					// The caller's own export, absent or set, is the input under test, so the suite's is dropped.
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(
								([name]) => name.toLowerCase() !== 'orkestrel_test_cache',
							),
						),
						...caller,
					},
				},
			)
			expect(run.status).toBe(0)
			expect(readFileSync(join(scratch.path, 'journals', 'cache.jsonl'), 'utf8')).toBe(reading)
		})
	})

	describe('the board alert reading', () => {
		it('returns no alerts and emits nothing when the board directory is absent', () => {
			const scratch = createScratch({ prefix: 'lane-board-absent-' })
			onTestFinished(() => scratch.destroy())
			const root = join(scratch.path, 'lane')
			expect(BOARD_PROTOCOL).toBe(2)
			expect(BOARD_CATEGORIES).toStrictEqual([
				'stop',
				'hold',
				'directive',
				'solo',
				'window',
				'withdraw',
				'handoff',
				'request',
				'alert',
			])
			expect(BOARD_SEQUENCE_PATTERN.test('000000000001.json')).toBe(true)
			expect(BOARD_SEQUENCE_PATTERN.test('1.json')).toBe(false)
			expect(isBoardCategory('solo')).toBe(true)
			expect(isBoardCategory('info')).toBe(false)
			expect(isBoardSequence(1)).toBe(true)
			expect(isBoardSequence(0)).toBe(false)
			expect(isBoardSequenceList([1, 2])).toBe(true)
			expect(isBoardSequenceList([1, '2'])).toBe(false)
			expect(isBoardAddress({ checkout: scratch.path })).toBe(true)
			expect(isBoardAddress({ scope: 'other', target: scratch.path })).toBe(false)
			expect(readBoardAlerts(root, { cwd: scratch.path }, 1_000)).toStrictEqual({ alerts: [] })
			expect(() => reportBoardAlerts(root, scratch.path, 1_000)).not.toThrow()
			const status = runSkillScript(LANE_SCRIPT, ['--status', '--root', root, '--json'])
			expect(status.status).toBe(0)
			expect(JSON.parse(status.stdout)).toStrictEqual({ tickets: [] })
			expect(status.stderr).toBe('')
		})

		it('reads host-wide critical and active alerts in sequence order and renders sanitized control characters', () => {
			const scratch = createScratch({ prefix: 'lane-board-alerts-' })
			onTestFinished(() => scratch.destroy())
			const root = join(scratch.path, 'lane')
			const messagesDir = join(scratch.path, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			const now = 10_000
			writeBoardRecord(messagesDir, 2, {
				protocol: 2,
				sender: 'peer-b\u001b[31m',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'hold',
				text: 'holding\u001b[31m red\u001b[0m\u0007\nline\u0085\ufeff',
			})
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 200,
				expiry: now + 60_000,
				priority: 'active',
				category: 'solo',
				targets: [{ session: 'agent-1' }],
				text: 'running bench',
			})
			writeBoardRecord(messagesDir, 3, {
				protocol: 2,
				sender: 'peer-c',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 50,
				expiry: now + 60_000,
				priority: 'active',
				text: 'categoryless notice',
			})
			const result = readBoardAlerts(root, { cwd: scratch.path, session: 'agent-1' }, now)
			expect(result.stop).toBeUndefined()
			expect(result.alerts).toStrictEqual([
				{
					sequence: 1,
					sender: 'peer-a',
					priority: 'active',
					category: 'solo',
					text: 'running bench',
					posted: now - 200,
					expiry: now + 60_000,
				},
				{
					sequence: 2,
					sender: 'peer-b\u001b[31m',
					priority: 'critical',
					category: 'hold',
					text: 'holding\u001b[31m red\u001b[0m\u0007\nline\u0085\ufeff',
					posted: now - 100,
					expiry: now + 60_000,
				},
				{
					sequence: 3,
					sender: 'peer-c',
					priority: 'active',
					text: 'categoryless notice',
					posted: now - 50,
					expiry: now + 60_000,
				},
			])
			expect(result.alerts.map((alert) => renderBoardAlert(alert))).toStrictEqual([
				'lane: alert sequence=1 priority=active category=solo sender="peer-a" text="running bench"',
				'lane: alert sequence=2 priority=critical category=hold sender="peer-b" text="holding red line"',
				'lane: alert sequence=3 priority=active category=active sender="peer-c" text="categoryless notice"',
			])
			expect(sanitizeBoardText('\u001b[32mok\u001b[0m\u0000\t\r\n\u007f\u009b\ufeff!')).toBe(
				'ok   !',
			)
			expect(sanitizeBoardText('  \t\u001b[32mok\u001b[0m\n\ufeff ')).toBe('ok')
		})

		it('matches checkout-scoped alerts across shared directory ancestry and excludes sibling checkouts', () => {
			const scratch = createScratch({ prefix: 'lane-board-checkout-' })
			onTestFinished(() => scratch.destroy())
			const root = join(scratch.path, 'lane')
			const messagesDir = join(scratch.path, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			const checkout = scratch.ensure('checkout')
			const nested = scratch.ensure(join('checkout', 'packages', 'sub'))
			const sibling = scratch.ensure('sibling')
			const now = 20_000
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: checkout,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'active',
				category: 'window',
				targets: [{ checkout }],
				text: 'checkout freeze',
			})
			expect(readBoardAlerts(root, { cwd: checkout }, now).alerts).toHaveLength(1)
			expect(readBoardAlerts(root, { cwd: nested }, now).alerts).toHaveLength(1)
			expect(readBoardAlerts(root, { cwd: sibling }, now)).toStrictEqual({ alerts: [] })
		})

		it('matches repository-scoped alerts across a linked git worktree through the shared common directory', () => {
			const scratch = createScratch({ prefix: 'lane-board-worktree-' })
			const repo = scratch.ensure('repo')
			const worktree = join(scratch.path, 'linked-worktree')
			const outside = scratch.ensure('outside')
			onTestFinished(() => {
				spawnSync('git', ['worktree', 'remove', '--force', worktree], {
					cwd: repo,
					windowsHide: true,
				})
				scratch.destroy()
			})
			createLinkedWorktree(repo, worktree, 'linked')
			const nestedWorktree = join(worktree, 'nested')
			mkdirSync(nestedWorktree, { recursive: true })
			const mainCommon = resolveBoardCommonDir(repo)
			expect(mainCommon).toBeDefined()
			if (mainCommon === undefined) throw new Error('expected git common dir')
			expect(resolveBoardCommonDir(worktree)).toBe(mainCommon)
			expect(resolveBoardCommonDir(nestedWorktree)).toBe(mainCommon)
			expect(resolveBoardCommonDir(outside)).toBeUndefined()
			const root = join(scratch.path, 'lane')
			const messagesDir = join(scratch.path, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			const now = 30_000
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'peer-repo',
				host: hostname(),
				platform: process.platform,
				cwd: repo,
				repository: mainCommon,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'stop',
				targets: [{ repository: mainCommon }],
				text: 'stop edits across worktrees',
			})
			const repoResult = readBoardAlerts(root, { cwd: repo, repository: mainCommon }, now)
			expect(repoResult.alerts).toHaveLength(1)
			expect(repoResult.stop?.sequence).toBe(1)
			expect(
				readBoardAlerts(root, { cwd: worktree, repository: mainCommon }, now).alerts,
			).toHaveLength(1)
			expect(
				readBoardAlerts(root, { cwd: nestedWorktree, repository: mainCommon }, now).alerts,
			).toHaveLength(1)
			expect(readBoardAlerts(root, { cwd: outside }, now)).toStrictEqual({ alerts: [] })
		})

		it('omits retracted, superseded, expired, passive, wrong-protocol, foreign-host, malformed-target, and truncated records fail-open', () => {
			const scratch = createScratch({ prefix: 'lane-board-filter-' })
			onTestFinished(() => scratch.destroy())
			const root = join(scratch.path, 'lane')
			const messagesDir = join(scratch.path, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			const now = 40_000
			const base = {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 500,
				expiry: now + 60_000,
				priority: 'active',
			}
			writeBoardRecord(messagesDir, 1, { ...base, category: 'solo', text: 'retracted alert' })
			writeBoardRecord(messagesDir, 2, { ...base, retracts: 1 })
			writeBoardRecord(messagesDir, 3, {
				...base,
				priority: 'critical',
				category: 'hold',
				text: 'old hold',
			})
			writeBoardRecord(messagesDir, 4, {
				...base,
				priority: 'critical',
				category: 'hold',
				text: 'updated hold',
				supersedes: [3],
			})
			writeBoardRecord(messagesDir, 5, {
				...base,
				priority: 'critical',
				category: 'stop',
				text: 'boundary expired',
				expiry: now,
			})
			writeBoardRecord(messagesDir, 6, {
				...base,
				category: 'withdraw',
				text: 'past expired',
				expiry: now - 1,
			})
			writeBoardRecord(messagesDir, 7, {
				...base,
				priority: 'passive',
				topic: 'note',
				text: 'passive notice',
			})
			writeBoardRecord(messagesDir, 8, { ...base, category: 'info', text: 'unknown category' })
			writeBoardRecord(messagesDir, 9, {
				...base,
				protocol: 1,
				priority: 'critical',
				category: 'stop',
				text: 'legacy protocol',
				retracts: 4,
			})
			writeBoardRecord(messagesDir, 10, {
				...base,
				host: 'foreign-host-never-matches',
				priority: 'critical',
				category: 'stop',
				text: 'foreign alert',
				retracts: 4,
			})
			writeFileSync(join(messagesDir, '000000000011.json'), '{"protocol":2,"category":"stop"')
			writeBoardRecord(messagesDir, 12, {
				...base,
				priority: 'critical',
				category: 'stop',
				text: 'bad targets',
				targets: [{ scope: 'unknown' }],
			})
			writeBoardRecord(messagesDir, 13, {
				...base,
				category: 'withdraw',
				text: 'active withdraw',
				expiry: now + 1,
			})
			expect(readBoardAlerts(root, { cwd: scratch.path }, now)).toStrictEqual({
				alerts: [
					{
						sequence: 4,
						sender: 'peer-a',
						priority: 'critical',
						category: 'hold',
						text: 'updated hold',
						posted: now - 500,
						expiry: now + 60_000,
					},
					{
						sequence: 13,
						sender: 'peer-a',
						priority: 'active',
						category: 'withdraw',
						text: 'active withdraw',
						posted: now - 500,
						expiry: now + 1,
					},
				],
			})
		})

		it('skips symlinked board and messages directories fail-open', () => {
			const scratch = createScratch({ prefix: 'lane-board-symlink-' })
			onTestFinished(() => scratch.destroy())
			const now = 50_000
			const realBoard = scratch.ensure('real-board')
			const realMessages = join(realBoard, BOARD_MESSAGES_DIRECTORY)
			writeBoardRecord(realMessages, 1, {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'stop',
				text: 'through link',
			})
			const dirLinkType = process.platform === 'win32' ? 'junction' : 'dir'
			const linkedBoardParent = scratch.ensure('case-board-link')
			symlinkSync(realBoard, join(linkedBoardParent, BOARD_DIRECTORY), dirLinkType)
			expect(
				readBoardAlerts(join(linkedBoardParent, 'lane'), { cwd: scratch.path }, now),
			).toStrictEqual({
				alerts: [],
			})
			const linkedMessagesParent = scratch.ensure('case-messages-link')
			mkdirSync(join(linkedMessagesParent, BOARD_DIRECTORY), { recursive: true })
			symlinkSync(
				realMessages,
				join(linkedMessagesParent, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY),
				dirLinkType,
			)
			expect(
				readBoardAlerts(join(linkedMessagesParent, 'lane'), { cwd: scratch.path }, now),
			).toStrictEqual({ alerts: [] })
		})

		it('skips symlinked message files fail-open', (context) => {
			const scratch = createScratch({ prefix: 'lane-board-file-symlink-' })
			onTestFinished(() => scratch.destroy())
			const now = 50_000
			const realMessages = join(scratch.ensure('real-board'), BOARD_MESSAGES_DIRECTORY)
			const realFile = writeBoardRecord(realMessages, 1, {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'stop',
				text: 'through file link',
			})
			const linkedFileParent = scratch.ensure('case-file-link')
			const linkedFileMessages = join(linkedFileParent, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			mkdirSync(linkedFileMessages, { recursive: true })
			context.skip(
				captureError(() =>
					symlinkSync(realFile, join(linkedFileMessages, '000000000001.json'), 'file'),
				) !== undefined,
				'the host refused unprivileged file symlink creation',
			)
			expect(
				readBoardAlerts(join(linkedFileParent, 'lane'), { cwd: scratch.path }, now),
			).toStrictEqual({
				alerts: [],
			})
		})

		it('rejects malformed records and tombstones without emitting or suppressing valid alerts', () => {
			const scratch = createScratch({ prefix: 'lane-board-malformed-' })
			onTestFinished(() => scratch.destroy())
			const root = join(scratch.path, 'lane')
			const messagesDir = join(scratch.path, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			const now = 55_000
			const base = {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 500,
				expiry: now + 60_000,
				priority: 'active',
			}
			const validOne = writeBoardRecord(messagesDir, 1, {
				...base,
				category: 'solo',
				text: 'valid alert one',
			})
			writeBoardRecord(messagesDir, 2, {
				...base,
				priority: 'critical',
				category: 'hold',
				text: 'valid alert two',
			})
			const invalidFiles = [
				writeBoardRecord(messagesDir, 3, {
					...base,
					protocol: 1,
					category: 'stop',
					text: 'bad protocol',
					retracts: 1,
					supersedes: [2],
				}),
				writeBoardRecord(messagesDir, 4, {
					protocol: 2,
					sender: 'peer-a',
					host: hostname(),
					cwd: scratch.path,
					posted: now - 100,
					expiry: now + 60_000,
					priority: 'critical',
					category: 'stop',
					text: 'missing platform',
					retracts: 1,
					supersedes: [2],
				}),
				writeBoardRecord(messagesDir, 5, {
					protocol: 2,
					sender: 'peer-a',
					host: hostname(),
					platform: process.platform,
					posted: now - 100,
					expiry: now + 60_000,
					priority: 'critical',
					category: 'stop',
					text: 'missing cwd',
					retracts: 1,
					supersedes: [2],
				}),
				writeBoardRecord(messagesDir, 6, {
					protocol: 2,
					sender: 'peer-a',
					host: hostname(),
					platform: process.platform,
					cwd: scratch.path,
					expiry: now + 60_000,
					priority: 'critical',
					category: 'stop',
					text: 'missing posted',
					retracts: 1,
					supersedes: [2],
				}),
				writeBoardRecord(messagesDir, 7, {
					...base,
					category: 'stop',
					text: 'unknown targets',
					targets: [{ scope: 'unknown' }],
					retracts: 1,
					supersedes: [2],
				}),
				writeBoardRecord(messagesDir, 8, {
					...base,
					category: 'info',
					text: 'invalid category',
					retracts: 1,
					supersedes: [2],
				}),
				writeBoardRecord(messagesDir, 9, {
					...base,
					category: 'stop',
					text: 'float supersedes',
					supersedes: [1.5],
				}),
				writeBoardRecord(messagesDir, 10, {
					...base,
					category: 'stop',
					text: 'string supersedes',
					supersedes: ['2'],
				}),
				writeBoardRecord(messagesDir, 11, {
					...base,
					retracts: 0,
				}),
				writeBoardRecord(messagesDir, 12, {
					...base,
					category: 'stop',
					topic: 123,
					text: 'invalid topic',
					retracts: 1,
				}),
			]
			expect(readBoardRecord(validOne, 1, hostname())).toStrictEqual({
				sequence: 1,
				sender: 'peer-a',
				priority: 'active',
				category: 'solo',
				text: 'valid alert one',
				posted: now - 500,
				expiry: now + 60_000,
				supersedes: [],
			})
			expect(
				invalidFiles.map((file, index) => readBoardRecord(file, index + 3, hostname())),
			).toStrictEqual(Array.from({ length: invalidFiles.length }, () => undefined))
			const scanned = readBoardAlerts(root, { cwd: scratch.path }, now)
			expect(scanned.alerts.map((alert) => alert.sequence)).toStrictEqual([1, 2])
		})

		it('skips a symlinked board parent directory fail-open', () => {
			const scratch = createScratch({ prefix: 'lane-board-parent-symlink-' })
			onTestFinished(() => scratch.destroy())
			const now = 56_000
			const realParent = scratch.ensure('real-parent')
			writeBoardRecord(join(realParent, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY), 1, {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'stop',
				text: 'through parent link',
			})
			const dirLinkType = process.platform === 'win32' ? 'junction' : 'dir'
			const linkedParent = join(scratch.path, 'linked-parent')
			symlinkSync(realParent, linkedParent, dirLinkType)
			const linkedLaneRoot = join(linkedParent, 'lane')
			expect(readBoardAlerts(linkedLaneRoot, { cwd: scratch.path }, now)).toStrictEqual({
				alerts: [],
			})
			const status = runSkillScript(LANE_SCRIPT, ['--status', '--root', linkedLaneRoot, '--json'])
			expect(status.status).toBe(0)
			expect(JSON.parse(status.stdout)).toStrictEqual({ tickets: [] })
			expect(status.stderr).toBe('')
		})

		it('ignores broken gitdir pointers without matching phantom or unrelated repository alerts', () => {
			const scratch = createScratch({ prefix: 'lane-board-broken-git-' })
			onTestFinished(() => scratch.destroy())
			const now = 57_000
			const brokenRepo = scratch.ensure('broken-repo')
			writeFileSync(join(brokenRepo, '.git'), 'gitdir: ./missing\n')
			const realRepo = scratch.ensure('real-repo')
			createRepository(realRepo)
			const realCommon = resolveBoardCommonDir(realRepo)
			if (realCommon === undefined) throw new Error('expected git common directory for realRepo')
			expect(resolveBoardCommonDir(brokenRepo)).toBeUndefined()
			const root = join(scratch.path, 'lane')
			const messagesDir = join(scratch.path, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'peer-phantom',
				host: hostname(),
				platform: process.platform,
				cwd: brokenRepo,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'stop',
				targets: [{ repository: join(brokenRepo, 'missing') }],
				text: 'phantom repository alert',
			})
			writeBoardRecord(messagesDir, 2, {
				protocol: 2,
				sender: 'peer-real',
				host: hostname(),
				platform: process.platform,
				cwd: realRepo,
				posted: now - 50,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'hold',
				targets: [{ repository: realCommon }],
				text: 'real repository alert',
			})
			expect(readBoardAlerts(root, { cwd: brokenRepo }, now)).toStrictEqual({ alerts: [] })
			expect(readBoardAlerts(root, { cwd: realRepo, repository: realCommon }, now)).toStrictEqual({
				alerts: [
					{
						sequence: 2,
						sender: 'peer-real',
						priority: 'critical',
						category: 'hold',
						text: 'real repository alert',
						posted: now - 50,
						expiry: now + 60_000,
					},
				],
			})
		})

		it('returns no alerts and keeps the lane running when the messages directory cannot be read', (context) => {
			const scratch = createScratch({ prefix: 'lane-board-unreadable-' })
			onTestFinished(() => scratch.destroy())
			const now = 58_000
			const root = join(scratch.path, 'lane')
			const messagesDir = join(scratch.path, BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'peer-a',
				host: hostname(),
				platform: process.platform,
				cwd: scratch.path,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'hold',
				text: 'hidden while unreadable',
			})
			expect(readBoardAlerts(root, { cwd: scratch.path }, now).alerts).toHaveLength(1)
			const restore = denyDirectoryRead(messagesDir)
			try {
				context.skip(
					captureError(() => readdirSync(messagesDir)) === undefined,
					'the host let this process list a directory after read access was withheld',
				)
				expect(readBoardAlerts(root, { cwd: scratch.path }, now)).toStrictEqual({ alerts: [] })
				const status = runSkillScript(LANE_SCRIPT, ['--status', '--root', root, '--json'])
				expect(status.status).toBe(0)
				expect(JSON.parse(status.stdout)).toStrictEqual({ tickets: [] })
				expect(status.stderr).toBe('')
			} finally {
				restore()
			}
			expect(readBoardAlerts(root, { cwd: scratch.path }, now).alerts).toHaveLength(1)
		})

		it('prints active and critical alerts to stderr on --status, --history, and runs while preserving pure JSON stdout and exit codes', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const messagesDir = join(dirname(bench.root), BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			const now = Date.now()
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'peer-1',
				host: hostname(),
				platform: process.platform,
				cwd: WORKSPACE_ROOT,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'active',
				category: 'solo',
				text: 'bench running',
			})
			writeBoardRecord(messagesDir, 2, {
				protocol: 2,
				sender: 'peer-2',
				host: hostname(),
				platform: process.platform,
				cwd: WORKSPACE_ROOT,
				posted: now - 50,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'hold',
				text: 'pause edits',
			})
			const firstLine =
				'lane: alert sequence=1 priority=active category=solo sender="peer-1" text="bench running"'
			const secondLine =
				'lane: alert sequence=2 priority=critical category=hold sender="peer-2" text="pause edits"'
			const status = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'])
			expect(status.status).toBe(0)
			expect(JSON.parse(status.stdout)).toStrictEqual({ tickets: [] })
			expect(status.stderr).toContain(firstLine)
			expect(status.stderr).toContain(secondLine)
			const history = runSkillScript(LANE_SCRIPT, ['--history', '--root', bench.root, '--json'])
			expect(history.status).toBe(0)
			expect(JSON.parse(history.stdout)).toStrictEqual({ entries: [], unidentified: 0 })
			expect(history.stderr).toContain(firstLine)
			expect(history.stderr).toContain(secondLine)
			const run = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'alerted'),
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(await run.exit()).toBe(0)
			const arrivedAt = run.output.indexOf('lane: arrived "alerted"')
			const releasedAt = run.output.indexOf('lane: released "alerted"')
			const arrivalAlertAt = run.output.indexOf(firstLine, arrivedAt)
			const releaseAlertAt = run.output.indexOf(firstLine, releasedAt)
			expect(arrivedAt).toBeGreaterThanOrEqual(0)
			expect(releasedAt).toBeGreaterThan(arrivedAt)
			expect(arrivalAlertAt).toBeGreaterThan(arrivedAt)
			expect(arrivalAlertAt).toBeLessThan(releasedAt)
			expect(releaseAlertAt).toBeGreaterThan(releasedAt)
			expect(readSequences(readNames(bench.root))).toStrictEqual([])
		})

		it('reads alerts posted by board.ts and clears them after board.ts retracts them', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const boardRoot = join(dirname(bench.root), BOARD_DIRECTORY)
			const posted = runSkillScript(BOARD_SCRIPT, [
				'--post',
				'--as',
				'parity-sender',
				'--category',
				'hold',
				'--text',
				'running full suite',
				'--root',
				boardRoot,
			])
			expect(posted.status).toBe(0)
			const expectedLine =
				'lane: alert sequence=1 priority=critical category=hold sender="parity-sender" text="running full suite"'
			const before = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'])
			expect(before.status).toBe(0)
			expect(JSON.parse(before.stdout)).toStrictEqual({ tickets: [] })
			expect(before.stderr).toContain(expectedLine)
			const readBefore = readBoardAlerts(bench.root, { cwd: WORKSPACE_ROOT })
			expect(readBefore.alerts).toMatchObject([
				{
					sequence: 1,
					priority: 'critical',
					category: 'hold',
					sender: 'parity-sender',
					text: 'running full suite',
				},
			])
			const retracted = runSkillScript(BOARD_SCRIPT, [
				'--retract',
				'1',
				'--as',
				'parity-sender',
				'--root',
				boardRoot,
			])
			expect(retracted.status).toBe(0)
			const after = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'])
			expect(after.status).toBe(0)
			expect(JSON.parse(after.stdout)).toStrictEqual({ tickets: [] })
			expect(after.stderr).not.toContain('lane: alert')
			expect(readBoardAlerts(bench.root, { cwd: WORKSPACE_ROOT })).toStrictEqual({ alerts: [] })
		})

		it('matches checkout and linked-worktree repository alerts posted by board.ts', async () => {
			const bench = await startLaneBench()
			const repo = bench.scratch.ensure('parity-repo')
			const nested = bench.scratch.ensure(join('parity-repo', 'packages', 'sub'))
			const worktree = join(bench.scratch.path, 'parity-worktree')
			const outside = bench.scratch.ensure('parity-outside')
			onTestFinished(() => {
				spawnSync('git', ['worktree', 'remove', '--force', worktree], {
					cwd: repo,
					windowsHide: true,
				})
				bench.destroy()
			})
			createLinkedWorktree(repo, worktree, 'parity-linked')
			const boardRoot = join(dirname(bench.root), BOARD_DIRECTORY)
			const postedCheckout = runSkillScript(
				BOARD_SCRIPT,
				[
					'--post',
					'--as',
					'peer-checkout',
					'--category',
					'window',
					'--checkout',
					repo,
					'--text',
					'checkout lock',
					'--root',
					boardRoot,
				],
				{ cwd: repo },
			)
			expect(postedCheckout.status).toBe(0)
			const postedRepo = runSkillScript(
				BOARD_SCRIPT,
				[
					'--post',
					'--as',
					'peer-repo',
					'--category',
					'stop',
					'--repository',
					worktree,
					'--text',
					'repo freeze',
					'--root',
					boardRoot,
				],
				{ cwd: worktree },
			)
			expect(postedRepo.status).toBe(0)
			const checkoutLine =
				'lane: alert sequence=1 priority=active category=window sender="peer-checkout" text="checkout lock"'
			const repoLine =
				'lane: alert sequence=2 priority=critical category=stop sender="peer-repo" text="repo freeze"'
			const atRepo = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'], {
				cwd: repo,
			})
			expect(atRepo.status).toBe(0)
			expect(JSON.parse(atRepo.stdout)).toStrictEqual({ tickets: [] })
			expect(atRepo.stderr).toContain(checkoutLine)
			expect(atRepo.stderr).toContain(repoLine)
			const atNested = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'], {
				cwd: nested,
			})
			expect(atNested.status).toBe(0)
			expect(JSON.parse(atNested.stdout)).toStrictEqual({ tickets: [] })
			expect(atNested.stderr).toContain(checkoutLine)
			expect(atNested.stderr).toContain(repoLine)
			const atWorktree = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'], {
				cwd: worktree,
			})
			expect(atWorktree.status).toBe(0)
			expect(JSON.parse(atWorktree.stdout)).toStrictEqual({ tickets: [] })
			expect(atWorktree.stderr).not.toContain('checkout lock')
			expect(atWorktree.stderr).toContain(repoLine)
			const atOutside = runSkillScript(LANE_SCRIPT, ['--status', '--root', bench.root, '--json'], {
				cwd: outside,
			})
			expect(atOutside.status).toBe(0)
			expect(JSON.parse(atOutside.stdout)).toStrictEqual({ tickets: [] })
			expect(atOutside.stderr).toBe('')
			expect(
				runSkillScript(BOARD_SCRIPT, [
					'--retract',
					'1',
					'--as',
					'peer-checkout',
					'--root',
					boardRoot,
				]).status,
			).toBe(0)
			expect(
				runSkillScript(BOARD_SCRIPT, ['--retract', '2', '--as', 'peer-repo', '--root', boardRoot])
					.status,
			).toBe(0)
			const afterRetract = runSkillScript(
				LANE_SCRIPT,
				['--status', '--root', bench.root, '--json'],
				{ cwd: repo },
			)
			expect(afterRetract.status).toBe(0)
			expect(afterRetract.stderr).toBe('')
		})

		it('matches --history --cwd checkout and repository alerts against the target directory rather than process.cwd', async () => {
			const bench = await startLaneBench()
			const repo = bench.scratch.ensure('history-repo')
			const worktree = join(bench.scratch.path, 'history-worktree')
			const otherDir = bench.scratch.ensure('history-other')
			onTestFinished(() => {
				spawnSync('git', ['worktree', 'remove', '--force', worktree], {
					cwd: repo,
					windowsHide: true,
				})
				bench.destroy()
			})
			createLinkedWorktree(repo, worktree, 'history-linked')
			const commonDir = resolveBoardCommonDir(repo)
			if (commonDir === undefined) throw new Error('expected git common directory')
			const messagesDir = join(dirname(bench.root), BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			const now = Date.now()
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'peer-checkout',
				host: hostname(),
				platform: process.platform,
				cwd: repo,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'active',
				category: 'window',
				targets: [{ checkout: repo }],
				text: 'target checkout',
			})
			writeBoardRecord(messagesDir, 2, {
				protocol: 2,
				sender: 'peer-repo',
				host: hostname(),
				platform: process.platform,
				cwd: repo,
				posted: now - 50,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'stop',
				targets: [{ repository: commonDir }],
				text: 'target repository',
			})
			writeBoardRecord(messagesDir, 3, {
				protocol: 2,
				sender: 'peer-other',
				host: hostname(),
				platform: process.platform,
				cwd: otherDir,
				posted: now - 25,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'hold',
				targets: [{ checkout: otherDir }],
				text: 'caller cwd',
			})
			const checkoutLine =
				'lane: alert sequence=1 priority=active category=window sender="peer-checkout" text="target checkout"'
			const repoLine =
				'lane: alert sequence=2 priority=critical category=stop sender="peer-repo" text="target repository"'
			const otherLine =
				'lane: alert sequence=3 priority=critical category=hold sender="peer-other" text="caller cwd"'
			const forRepo = runSkillScript(
				LANE_SCRIPT,
				['--history', '--cwd', repo, '--root', bench.root, '--json'],
				{ cwd: otherDir },
			)
			expect(forRepo.status).toBe(0)
			expect(JSON.parse(forRepo.stdout)).toStrictEqual({ entries: [], unidentified: 0 })
			expect(forRepo.stderr).toContain(checkoutLine)
			expect(forRepo.stderr).toContain(repoLine)
			expect(forRepo.stderr).not.toContain('caller cwd')
			const forWorktree = runSkillScript(
				LANE_SCRIPT,
				['--history', '--cwd', worktree, '--root', bench.root, '--json'],
				{ cwd: otherDir },
			)
			expect(forWorktree.status).toBe(0)
			expect(JSON.parse(forWorktree.stdout)).toStrictEqual({ entries: [], unidentified: 0 })
			expect(forWorktree.stderr).not.toContain('target checkout')
			expect(forWorktree.stderr).toContain(repoLine)
			expect(forWorktree.stderr).not.toContain('caller cwd')
			const forProcessCwd = runSkillScript(
				LANE_SCRIPT,
				['--history', '--root', bench.root, '--json'],
				{ cwd: otherDir },
			)
			expect(forProcessCwd.status).toBe(0)
			expect(JSON.parse(forProcessCwd.stdout)).toStrictEqual({ entries: [], unidentified: 0 })
			expect(forProcessCwd.stderr).not.toContain('target checkout')
			expect(forProcessCwd.stderr).not.toContain('target repository')
			expect(forProcessCwd.stderr).toContain(otherLine)
		})
	})

	describe('protocol 2 scheduling, calibration, Dekker solo, preflight guards, and replay SLOs', () => {
		it('computes calibrated limits, bounded unproven footprints, and overcommit warnings', () => {
			const calibrated = computeCalibratedLimits(16, Math.round(127.73 * GIB))
			expect(calibrated).toStrictEqual({
				slots: 4,
				budget: { cores: 12, memory: 32 * GIB, processes: 80 },
				threshold: { duration: 90_000, cores: 3, memory: 8 * GIB, processes: 20 },
			})
			expect(scanLimitsProblems(calibrated)).toStrictEqual([])
			expect(scanLimitsWarnings(calibrated)).toStrictEqual([])
			const unproven = computeUnprovenFootprint(calibrated)
			expect(unproven).toStrictEqual({ cores: 3, memory: 8 * GIB, processes: 20 })
			expect(fitsBudget([unproven, unproven, unproven, unproven], calibrated)).toBe(true)
			expect(fitsBudget([unproven, unproven, unproven, unproven, unproven], calibrated)).toBe(false)

			const overcommitted: Limits = {
				slots: 4,
				budget: { cores: 8, memory: 16 * GIB, processes: 40 },
				threshold: { duration: 90_000, cores: 4, memory: 8 * GIB, processes: 20 },
			}
			expect(scanLimitsProblems(overcommitted)).toStrictEqual([])
			expect(scanLimitsWarnings(overcommitted)).toHaveLength(3)
			expect(computeUnprovenFootprint(overcommitted)).toStrictEqual({
				cores: 2,
				memory: 4 * GIB,
				processes: 10,
			})
		})

		it('calibrates limits.json with --calibrate --json and refuses mode conflicts', () => {
			const scratch = createScratch({ prefix: 'lane-calibrate-' })
			onTestFinished(() => scratch.destroy())
			const root = join(scratch.path, 'lane')
			const run = runSkillScript(LANE_SCRIPT, ['--calibrate', '--root', root, '--json'])
			expect(run.status).toBe(0)
			const parsed: unknown = JSON.parse(run.stdout)
			expect(isLimits(parsed)).toBe(true)
			expect(readLimits(root)).toStrictEqual(parsed)
			expect(runSkillScript(LANE_SCRIPT, ['--calibrate', '--status', '--root', root]).status).toBe(
				64,
			)
		})

		it('seeds SCAFFOLD_LIGHT_VERBS light and leaves other scaffold verbs unseeded', () => {
			expect(SCAFFOLD_LIGHT_VERBS).toStrictEqual(['audit', 'surface'])
			expect(readSeed(['npx', 'scaffold', 'audit'])).toBe('light')
			expect(readSeed(['npx', 'scaffold', 'audit', '--offline'])).toBe('light')
			expect(readSeed(['npx', 'scaffold', 'surface'])).toBe('light')
			expect(readSeed(['scaffold', 'surface'])).toBe('light')
			expect(readSeed(['npx', 'scaffold', 'repair'])).toBeUndefined()
			expect(readSeed(['npx', 'scaffold', 'overwrite'])).toBeUndefined()
		})

		it('recovers breaches after CLEAN_RECOVERY_RUNS and ages out breaches past BREACH_AGE_MS', () => {
			expect(CLEAN_RECOVERY_RUNS).toBe(1)
			expect(BREACH_AGE_MS).toBe(86_400_000)
			const breach: Outcome = { ...CLEAN, code: BREACH_CODE }
			const now = 200_000_000
			expect(summarizeOutcomes([breach], LIMITS.threshold, now, [now - 1_000])).toBe('breach')
			expect(
				summarizeOutcomes([breach, CLEAN], LIMITS.threshold, now, [now - 2_000, now - 1_000]),
			).toBe('unproven')
			expect(summarizeOutcomes([breach], LIMITS.threshold, now, [now - BREACH_AGE_MS - 1])).toBe(
				'unproven',
			)
		})

		it('classifies heavy spans and orders heavy queue with a static cycle-free total order', () => {
			expect(classifyHeavySpan({ solo: false, median: 12_000, cap: 600, monolith: true })).toBe(
				'short',
			)
			expect(classifyHeavySpan({ solo: false, median: 120_000, cap: 600, monolith: true })).toBe(
				'standard',
			)
			expect(classifyHeavySpan({ solo: false, median: 400_000, cap: 600, monolith: false })).toBe(
				'long',
			)
			expect(classifyHeavySpan({ solo: false, cap: 120, monolith: true })).toBe('long')
			expect(classifyHeavySpan({ solo: true, cap: 120, monolith: false })).toBe('standard')
			expect(classifyHeavySpan({ solo: false, cap: 120, monolith: false })).toBe('short')

			const baseTime = 1_000_000
			const last: HeavyState = {
				protocol: PROTOCOL,
				sequence: 1,
				session: 'session-a',
				ended: baseTime,
				duration: 10_000,
				expiry: baseTime + BATON_GRACE_MS,
			}
			// Non-starving: other session beats same session; within other session, short beats standard beats long beats solo.
			const queueFair: readonly Entry[] = [
				createScheduleEntry(2, 'session-a', 'short', baseTime - 5_000),
				createScheduleEntry(3, 'session-b', 'short', baseTime - 5_000, 'timing'),
				createScheduleEntry(4, 'session-b', 'long', baseTime - 5_000),
				createScheduleEntry(5, 'session-b', 'short', baseTime - 1_000),
			]
			const fair = scheduleHeavyQueue({
				queue: queueFair,
				running: [],
				last,
				limits: LIMITS,
				now: baseTime + 5_000,
			})
			expect(fair.winner).toBe(5)
			expect(fair.overdue).toStrictEqual([])

			// Starvation promotion: evaluated strictly against last.ended (never Date.now()); lowest overdue seq wins even if same session + solo.
			const queueOverdue: readonly Entry[] = [
				createScheduleEntry(
					2,
					'session-a',
					'long',
					baseTime - MAX_WAIT_PROMOTE_MS - 1_000,
					'timing',
				),
				createScheduleEntry(3, 'session-b', 'short', baseTime - 1_000),
			]
			const overdueAtEarly = scheduleHeavyQueue({
				queue: queueOverdue,
				running: [],
				last,
				limits: LIMITS,
				now: baseTime + 5_000,
			})
			const overdueAtLate = scheduleHeavyQueue({
				queue: queueOverdue,
				running: [],
				last,
				limits: LIMITS,
				now: baseTime + 500_000,
			})
			expect(overdueAtEarly.winner).toBe(2)
			expect(overdueAtEarly.overdue).toStrictEqual([2])
			expect(overdueAtLate).toStrictEqual(overdueAtEarly)

			// Baton grace: honors baton while now < expiry, falls through at expiry.
			const withBaton: HeavyState = { ...last, baton: 4, expiry: baseTime + BATON_GRACE_MS }
			expect(
				scheduleHeavyQueue({
					queue: queueFair,
					running: [],
					last: withBaton,
					limits: LIMITS,
					now: baseTime + 500,
				}).winner,
			).toBe(4)
			expect(
				scheduleHeavyQueue({
					queue: queueFair,
					running: [],
					last: withBaton,
					limits: LIMITS,
					now: baseTime + BATON_GRACE_MS,
				}).winner,
			).toBe(5)

			// Directory-blocked heavy entry reported in `blocked` and skipped.
			const blockedQueue: readonly Entry[] = [
				createScheduleEntry(
					2,
					'session-b',
					'short',
					baseTime - 1_000,
					false,
					true,
					'/repos/shared',
				),
				createScheduleEntry(3, 'session-c', 'short', baseTime - 500, false, false, '/repos/shared'),
			]
			const runningBlocker = blockedQueue[0]
			if (runningBlocker === undefined) throw new Error('expected running blocker entry')
			const blockedResult = scheduleHeavyQueue({
				queue: blockedQueue,
				running: [runningBlocker],
				last,
				limits: LIMITS,
				now: baseTime + 5_000,
			})
			expect(blockedResult.winner).toBeUndefined()
			expect(blockedResult.blocked).toStrictEqual([3])
		})

		it('unwraps single shell commands and refuses chained shell commands', () => {
			expect(unwrapShellCommand(['cmd', '/c', 'npm run check'])).toStrictEqual({
				command: ['npm', 'run', 'check'],
				unwrapped: true,
				chained: false,
			})
			expect(unwrapShellCommand(['pwsh', '-NoProfile', '-c', 'npm run lint:check'])).toStrictEqual({
				command: ['npm', 'run', 'lint:check'],
				unwrapped: true,
				chained: false,
			})
			expect(unwrapShellCommand(['cmd', '/c', 'npm run check && npm test']).chained).toBe(true)
			expect(unwrapShellCommand(['cmd', '/c', 'npm run a || npm run b']).chained).toBe(true)
			expect(unwrapShellCommand(['pwsh', '-c', 'npm run a; npm run b']).chained).toBe(true)
			expect(unwrapShellCommand(['pwsh', '-Command', 'npm run check | cat']).chained).toBe(true)
			expect(unwrapShellCommand(['node', '-e', 'const ok = true && false;']).chained).toBe(false)
			expect(isMonolithicCommand(['npm', 'test'])).toBe(true)
			expect(isMonolithicCommand(['npm', 'run', 'prepublishOnly'])).toBe(true)
			expect(isMonolithicCommand(['npm', 'run', 'format:check'])).toBe(false)
		})

		it('resolves Windows direct JS entries and preserves non-win32 commands', () => {
			expect(
				resolveCommand('npm', ['test'], 'linux', '/usr/bin/node', WORKSPACE_ROOT),
			).toStrictEqual({
				command: 'npm',
				args: ['test'],
			})
			const scratch = createScratch({ prefix: 'lane-resolve-' })
			onTestFinished(() => scratch.destroy())
			const fakeNodeDir = scratch.ensure('node')
			const fakeNode = join(fakeNodeDir, 'node.exe')
			const npmCli = scratch.write(join('node', 'node_modules', 'npm', 'bin', 'npm-cli.js'), '')
			const tscBin = scratch.write(join('work', 'node_modules', 'typescript', 'bin', 'tsc'), '')
			const vitestBin = scratch.write(join('work', 'node_modules', 'vitest', 'vitest.mjs'), '')
			const workDir = join(scratch.path, 'work')
			expect(resolveCommand('npm', ['run', 'check'], 'win32', fakeNode, workDir)).toStrictEqual({
				command: fakeNode,
				args: [npmCli, 'run', 'check'],
			})
			expect(resolveCommand('tsc', ['--noEmit'], 'win32', fakeNode, workDir)).toStrictEqual({
				command: fakeNode,
				args: [tscBin, '--noEmit'],
			})
			expect(resolveCommand('vitest', ['run'], 'win32', fakeNode, workDir)).toStrictEqual({
				command: fakeNode,
				args: [vitestBin, 'run'],
			})
		})

		it('enforces all Protocol 2 preflight guards with exit 64 and exit 75', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())

			// 1. --solo without --reason -> 64
			const noReason = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'no-reason'),
				'--solo',
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(noReason.status).toBe(64)

			// 2. --solo with invalid --reason -> 64
			const badReason = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'bad-reason'),
				'--solo',
				'--reason',
				'bogus',
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(badReason.status).toBe(64)

			// 3. --solo refuses edits (mutate) -> 64
			const soloEdits = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'solo-edits'),
				'--solo',
				'--reason',
				'timing',
				'--',
				process.execPath,
				'.agents/skills/orkestrel-falsify/scripts/mutate.ts',
				'--restore',
				'tmp/absent',
			])
			expect(soloEdits.status).toBe(64)

			// 4. --solo cap limits: timing <= 300, device <= 600 -> 64
			expect(
				runSkillScript(LANE_SCRIPT, [
					...renderLaneFlags(
						bench.root,
						bench.journals,
						'solo-timing-cap',
						SOLO_CAP_SECONDS.timing + 1,
					),
					'--solo',
					'--reason',
					'timing',
					'--',
					process.execPath,
					'-e',
					'',
				]).status,
			).toBe(64)
			expect(
				runSkillScript(LANE_SCRIPT, [
					...renderLaneFlags(
						bench.root,
						bench.journals,
						'solo-device-cap',
						SOLO_CAP_SECONDS.device + 1,
					),
					'--solo',
					'--reason',
					'device',
					'--',
					process.execPath,
					'-e',
					'',
				]).status,
			).toBe(64)

			// 5. Chained shell command -> 64
			const chained = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'chained'),
				'--',
				'cmd',
				'/c',
				'npm run check && npm test',
			])
			expect(chained.status).toBe(64)

			// 6. Role guard: non-runner refused on --solo, monolith, and cap > 300 printing handback: <command>
			const roleSolo = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'role-solo'),
				'--role',
				'builder',
				'--solo',
				'--reason',
				'timing',
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(roleSolo.status).toBe(64)
			expect(roleSolo.stderr).toContain('handback:')

			const roleMonolith = runSkillScript(
				LANE_SCRIPT,
				[...renderLaneFlags(bench.root, bench.journals, 'role-monolith'), '--', 'npm', 'test'],
				{ env: { ORKESTREL_ROLE: 'builder' } },
			)
			expect(roleMonolith.status).toBe(64)
			expect(roleMonolith.stderr).toContain('handback: npm test')

			const roleCap = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'role-cap', UNIT_CAP_SECONDS + 1),
				'--role',
				'reviewer',
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(roleCap.status).toBe(64)
			expect(roleCap.stderr).toContain('handback:')

			// 7. --cap > 900 requires --window or active matching board window -> 64 without, 0 with --window
			expect(
				runSkillScript(LANE_SCRIPT, [
					...renderLaneFlags(bench.root, bench.journals, 'over-window', WINDOW_CAP_SECONDS + 1),
					'--',
					process.execPath,
					'-e',
					'',
				]).status,
			).toBe(64)
			expect(
				runSkillScript(LANE_SCRIPT, [
					...renderLaneFlags(bench.root, bench.journals, 'with-window', WINDOW_CAP_SECONDS + 1),
					'--window',
					'7',
					'--',
					process.execPath,
					'-e',
					'',
				]).status,
			).toBe(0)

			// 8. --solo per-session 1,800s cooldown -> 75 for same session, 0 for different session
			const now = Date.now()
			writeHeavyRelease(bench.root, {
				protocol: PROTOCOL,
				sequence: 99,
				session: 'session-cool',
				ended: now - 1_000,
				duration: 2_000,
				solo: 'timing',
				expiry: now + BATON_GRACE_MS,
			})
			expect(SOLO_COOLDOWN_MS).toBe(1_800_000)
			const cooled = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'cooled-solo'),
				'--as',
				'session-cool',
				'--solo',
				'--reason',
				'timing',
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(cooled.status).toBe(75)
			expect(cooled.stderr).toContain('cooldown')

			// 9. Pre-exec board stop alert -> 75
			const messagesDir = join(dirname(bench.root), BOARD_DIRECTORY, BOARD_MESSAGES_DIRECTORY)
			writeBoardRecord(messagesDir, 1, {
				protocol: 2,
				sender: 'coordinator',
				host: hostname(),
				platform: process.platform,
				cwd: WORKSPACE_ROOT,
				posted: now - 100,
				expiry: now + 60_000,
				priority: 'critical',
				category: 'stop',
				text: 'freeze host',
			})
			const stopped = runSkillScript(LANE_SCRIPT, [
				...renderLaneFlags(bench.root, bench.journals, 'board-stopped'),
				'--',
				process.execPath,
				'-e',
				'',
			])
			expect(stopped.status).toBe(75)
			expect(stopped.stderr).toContain('board stop')
		})

		it('runs Dekker two-phase --solo: light runs unblocked while solo waits in heavy, then solo drains lights and auto-posts/retracts board notice', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			bench.limit(LIMITS)
			bench.record(bench.command('light-a'), [CLEAN, CLEAN, CLEAN])
			bench.record(bench.command('light-b'), [CLEAN, CLEAN, CLEAN])
			const boardRoot = join(dirname(bench.root), BOARD_DIRECTORY)
			mkdirSync(join(boardRoot, BOARD_MESSAGES_DIRECTORY), { recursive: true })

			const heavy = bench.lane('heavy-first')
			await bench.meter.reach('enter', 'heavy-first')

			const solo = bench.spawn([
				...renderLaneFlags(bench.root, bench.journals, 'solo-run'),
				'--as',
				'solo-session',
				'--solo',
				'--reason',
				'timing',
				'--',
				...bench.command('solo-run'),
			])
			await solo.reach('lane: waiting behind "heavy-first"')

			// While solo waits in heavy (no holds/solo-*.hold), light-a enters completely unblocked!
			const lightA = bench.lane('light-a')
			await bench.meter.reach('enter', 'light-a')
			expect(bench.meter.present.toSorted()).toStrictEqual(['heavy-first', 'light-a'])

			// Release heavy-first -> solo claims holds/solo-*.hold and drains light-a before entering!
			bench.meter.release('heavy-first')
			await solo.reach('lane: waiting behind "light-a"')
			expect(readHoldEntries(bench.root).some((entry) => entry.lane === 'solo')).toBe(true)

			// light-b arriving AFTER holds/solo-*.hold is blocked by solo!
			const lightB = bench.lane('light-b')
			await lightB.reach('lane: waiting behind "solo-run"')
			expect(bench.meter.present).toStrictEqual(['light-a'])

			// Release light-a -> solo enters and auto-posts board solo notice!
			bench.meter.release('light-a')
			await bench.meter.reach('enter', 'solo-run')
			expect(bench.meter.present).toStrictEqual(['solo-run'])
			const activeSoloBoard = readBoardAlerts(bench.root, { cwd: WORKSPACE_ROOT })
			expect(activeSoloBoard.alerts.some((alert) => alert.category === 'solo')).toBe(true)

			// Release solo -> board solo notice auto-retracted, release record published, light-b enters!
			bench.meter.release('solo-run')
			await bench.meter.reach('enter', 'light-b')
			bench.meter.release('light-b')
			expect(
				await Promise.all([heavy.exit(), solo.exit(), lightA.exit(), lightB.exit()]),
			).toStrictEqual([0, 0, 0, 0])
			expect(
				readBoardAlerts(bench.root, { cwd: WORKSPACE_ROOT }).alerts.some(
					(alert) => alert.category === 'solo',
				),
			).toBe(false)
			expect(readLatestRelease(bench.root)?.solo).toBe('timing')
			expect(readReleases(bench.root).length).toBeLessThanOrEqual(3)
		})

		it('recovers immediately from a dead baton on ECONNREFUSED/ENOENT without waiting BATON_GRACE_MS', async () => {
			const bench = await startLaneBench()
			onTestFinished(() => bench.destroy())
			const now = Date.now()
			// Plant dead ticket 2 (no listening endpoint) + release 1 granting baton to 2 for 60 s!
			bench.scratch.write(
				join('root', renderName(2, TICKET_SUFFIX)),
				JSON.stringify(buildTicket(FIRST_TOKEN, 'dead-baton')),
			)
			writeHeavyRelease(bench.root, {
				protocol: PROTOCOL,
				sequence: 1,
				session: 'prev-session',
				ended: now,
				duration: 500,
				baton: 2,
				expiry: now + 60_000,
			})
			const started = performance.now()
			const next = bench.lane('recover-baton')
			await bench.meter.reach('enter', 'recover-baton')
			const elapsed = performance.now() - started
			bench.meter.release('recover-baton')
			expect(await next.exit()).toBe(0)
			expect(elapsed).toBeLessThan(15_000)
			expect(readActiveQueueState(bench.root)).toStrictEqual(EMPTY_QUEUE)
		})

		it('validates root lane.json and auto-expands matched commands from checkout lane.json', () => {
			const rootSplit = readLaneSplit(WORKSPACE_ROOT)
			expect(rootSplit).toBeDefined()
			const testParts = matchLaneParts(WORKSPACE_ROOT, ['npm', 'test'])
			const prepublishParts = matchLaneParts(WORKSPACE_ROOT, ['npm', 'run', 'prepublishOnly'])
			expect(testParts?.length).toBeGreaterThan(0)
			expect(prepublishParts?.length).toBeGreaterThan(0)
			const allLabels = [...(testParts ?? []), ...(prepublishParts ?? [])].map((part) => part.label)
			for (const required of [
				'part:checks',
				'part:core-policy',
				'part:setup',
				'part:bin',
				'part:tree',
				'part:skills-board',
				'part:skills-dispatch',
				'part:skills-receipt',
				'part:skills-publish',
				'part:skills-other',
				'part:skills-lane',
				'part:server',
				'part:distribution',
			]) {
				expect(allLabels).toContain(required)
			}
			for (const part of [...(testParts ?? []), ...(prepublishParts ?? [])]) {
				expect(unwrapShellCommand(part.command).chained).toBe(false)
			}

			// Live auto-expansion in a scratch checkout with its own lane.json
			const scratch = createScratch({ prefix: 'lane-parts-' })
			onTestFinished(() => scratch.destroy())
			const marker = join(scratch.path, 'ran.txt')
			const root = join(scratch.path, 'lane-root')
			const journals = scratch.ensure('journals')
			scratch.write(
				'lane.json',
				JSON.stringify({
					parts: {
						'npm run synthetic-suite': [
							{
								label: 'part:one',
								command: [
									process.execPath,
									'-e',
									`require('node:fs').appendFileSync(${JSON.stringify(marker)}, 'one\\n')`,
								],
							},
							{
								label: 'part:two',
								command: [
									process.execPath,
									'-e',
									`require('node:fs').appendFileSync(${JSON.stringify(marker)}, 'two\\n')`,
								],
							},
						],
					},
				}),
			)
			const run = runSkillScript(
				LANE_SCRIPT,
				[...renderLaneFlags(root, journals, 'expanded'), '--', 'npm', 'run', 'synthetic-suite'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.stderr).toContain('expanding')
			expect(readFileSync(marker, 'utf8')).toBe('one\ntwo\n')
		})

		it('proves deterministic Protocol 2 replay SLOs against tests/fixtures/lanes/history.json', () => {
			const arrivals = readLaneReplayArrivals(
				join(WORKSPACE_ROOT, 'tests', 'fixtures', 'lanes', 'history.json'),
			)
			expect(arrivals.length).toBeGreaterThan(2_000)
			const limits = computeCalibratedLimits(16, Math.round(127.73 * GIB))
			const replay = replayLaneHistory(arrivals, limits)
			expect(replay.finished).toBe(arrivals.length)
			expect(replay.slots).toBe(4)
			expect(replay.promoted).toBe(true)
			expect(replay.outlier).toBe(0)
			expect(replay.penalty).toBe(0)
			expect(replay.max).toBeLessThan(1_267_000)

			const governed = replayLaneHistory(governLaneReplayArrivals(arrivals), limits)
			expect(governed.promoted).toBe(true)
			expect(governed.penalty).toBe(0)
			expect(governed.p95).toBeLessThanOrEqual(90_000)
			expect(governed.max).toBeLessThanOrEqual(180_000)
			expect(governed.ceiling).toBeLessThanOrEqual(900_000)
			// Cold-start history.json holds 530 one-off unproven scripts plus 245 heavy-seeded and 80 edits
			// runs (phase-b-replay-report.md); total governed heavy share drops below raw replay (<= 0.65)
			// while heavy-forced share among light-seeded non-solo non-edits runs stays <= 0.15.
			expect(governed.share).toBeLessThan(replay.share)
			expect(governed.share).toBeLessThanOrEqual(0.65)
			expect(governed.forced).toBeLessThanOrEqual(0.15)
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(LANE_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})

	describe('the admission lock', () => {
		it('parks a second claim on the holder endpoint until the holder releases, so one claim enters at a time', async () => {
			const scratch = createScratch({ prefix: 'lane-admission-' })
			onTestFinished(() => scratch.destroy())
			const root = scratch.ensure('root')
			const holder = new Token()
			onTestFinished(() => holder.destroy())
			const waiter = new Token()
			onTestFinished(() => waiter.destroy())
			await holder.listen(renderEndpoint(root, FIRST_TOKEN))
			await waiter.listen(renderEndpoint(root, SECOND_TOKEN))
			const path = join(root, CLAIMS_DIRECTORY, ADMISSION_FILE)
			expect(await acquireClaim(root, FIRST_TOKEN, holder)).toStrictEqual({ path })
			expect(createAdmissionLock(root, THIRD_TOKEN)).toBe(false)
			const second = acquireClaim(root, SECOND_TOKEN, waiter)
			// A parked claim emits no event while it stays parked, so a bounded window reads that it did not enter.
			expect(
				await Promise.race([second.then(() => 'entered'), waitForDelay(200).then(() => 'parked')]),
			).toBe('parked')
			expect(readAdmissionLock(root)).toMatchObject({ token: FIRST_TOKEN })
			releaseClaim(root, FIRST_TOKEN, holder)
			expect(await second).toStrictEqual({ path })
			expect(readAdmissionLock(root)).toMatchObject({ token: SECOND_TOKEN })
			releaseClaim(root, SECOND_TOKEN, waiter)
			expect(readAdmissionLock(root)).toBe('absent')
			expect(readNames(join(root, CLAIMS_DIRECTORY))).toStrictEqual([])
		})

		it('removes the lock only while it names the token, leaving a later holder lock intact', () => {
			const scratch = createScratch({ prefix: 'lane-admission-' })
			onTestFinished(() => scratch.destroy())
			const root = scratch.ensure('root')
			expect(readAdmissionLock(root)).toBe('absent')
			expect(removeAdmissionLock(root, FIRST_TOKEN)).toBe(false)
			expect(createAdmissionLock(root, FIRST_TOKEN)).toBe(true)
			expect(createAdmissionLock(root, SECOND_TOKEN)).toBe(false)
			expect(removeAdmissionLock(root, FIRST_TOKEN)).toBe(true)
			expect(createAdmissionLock(root, SECOND_TOKEN)).toBe(true)
			expect(removeAdmissionLock(root, FIRST_TOKEN)).toBe(false)
			expect(readAdmissionLock(root)).toStrictEqual({
				protocol: PROTOCOL,
				token: SECOND_TOKEN,
				endpoint: renderEndpoint(root, SECOND_TOKEN),
				pid: process.pid,
				host: hostname(),
				platform: process.platform,
			})
			expect(removeAdmissionLock(root, SECOND_TOKEN)).toBe(true)
			expect(readAdmissionLock(root)).toBe('absent')
			expect(readNames(join(root, CLAIMS_DIRECTORY))).toStrictEqual([])
		})

		it('reads a malformed lock as unread, keeps it, and refuses a claim behind it', async () => {
			const scratch = createScratch({ prefix: 'lane-admission-' })
			onTestFinished(() => scratch.destroy())
			const root = scratch.ensure('root')
			const valid = {
				protocol: PROTOCOL,
				token: FIRST_TOKEN,
				endpoint: renderEndpoint(root, FIRST_TOKEN),
				pid: 1,
				host: 'host',
				platform: 'platform',
			}
			expect(isAdmissionLock(valid)).toBe(true)
			expect(isAdmissionLock({ ...valid, token: 'not-a-token' })).toBe(false)
			expect(isAdmissionLock({ ...valid, pid: '1' })).toBe(false)
			expect(isAdmissionLock({ protocol: PROTOCOL, token: FIRST_TOKEN })).toBe(false)
			expect(isAdmissionLock(null)).toBe(false)
			expect(isAdmissionLock([])).toBe(false)
			expect(isAdmissionLock('lock')).toBe(false)
			const path = join(root, CLAIMS_DIRECTORY, ADMISSION_FILE)
			mkdirSync(join(root, CLAIMS_DIRECTORY), { recursive: true })
			writeFileSync(path, JSON.stringify({ ...valid, token: 'not-a-token' }))
			expect(readAdmissionLock(root)).toBe('unread')
			writeFileSync(path, '{"protocol":')
			expect(readAdmissionLock(root)).toBe('unread')
			expect(removeAdmissionLock(root, FIRST_TOKEN)).toBe(false)
			const owner = new Token()
			onTestFinished(() => owner.destroy())
			await owner.listen(renderEndpoint(root, THIRD_TOKEN))
			expect(await acquireClaim(root, THIRD_TOKEN, owner)).toStrictEqual({
				refusal: `admission lock ${path} cannot be read; end its owner, then delete it`,
			})
			expect(readNames(join(root, CLAIMS_DIRECTORY))).toStrictEqual([ADMISSION_FILE])
			writeFileSync(path, JSON.stringify(valid))
			expect(readAdmissionLock(root)).toStrictEqual(valid)
		})

		it('claims dead-holder reclamation atomically so only the first concurrent waiter removes admission.lock', async () => {
			const scratch = createScratch({ prefix: 'lane-reclaim-' })
			onTestFinished(() => scratch.destroy())
			const root = scratch.ensure('root')
			expect(claimAdmissionReclaim(root, FIRST_TOKEN)).toBe(true)
			expect(claimAdmissionReclaim(root, FIRST_TOKEN)).toBe(false)
			expect(readNames(join(root, CLAIMS_DIRECTORY))).toStrictEqual([
				`${FIRST_TOKEN}${RECLAIM_SUFFIX}`,
			])

			const concurrentRoot = scratch.ensure('concurrent')
			expect(createAdmissionLock(concurrentRoot, FIRST_TOKEN)).toBe(true)
			const firstWaiter = new Token()
			onTestFinished(() => firstWaiter.destroy())
			const secondWaiter = new Token()
			onTestFinished(() => secondWaiter.destroy())
			await firstWaiter.listen(renderEndpoint(concurrentRoot, SECOND_TOKEN))
			await secondWaiter.listen(renderEndpoint(concurrentRoot, THIRD_TOKEN))
			const lockPath = join(concurrentRoot, CLAIMS_DIRECTORY, ADMISSION_FILE)
			const first = acquireClaim(concurrentRoot, SECOND_TOKEN, firstWaiter).then(async (result) => {
				expect(result).toStrictEqual({ path: lockPath })
				expect(readAdmissionLock(concurrentRoot)).toMatchObject({ token: SECOND_TOKEN })
				await waitForDelay(50)
				expect(readAdmissionLock(concurrentRoot)).toMatchObject({ token: SECOND_TOKEN })
				releaseClaim(concurrentRoot, SECOND_TOKEN, firstWaiter)
				return 'second'
			})
			const second = acquireClaim(concurrentRoot, THIRD_TOKEN, secondWaiter).then(
				async (result) => {
					expect(result).toStrictEqual({ path: lockPath })
					expect(readAdmissionLock(concurrentRoot)).toMatchObject({ token: THIRD_TOKEN })
					await waitForDelay(50)
					expect(readAdmissionLock(concurrentRoot)).toMatchObject({ token: THIRD_TOKEN })
					releaseClaim(concurrentRoot, THIRD_TOKEN, secondWaiter)
					return 'third'
				},
			)
			expect((await Promise.all([first, second])).toSorted()).toStrictEqual(['second', 'third'])
			expect(readAdmissionLock(concurrentRoot)).toBe('absent')
			expect(readNames(join(concurrentRoot, CLAIMS_DIRECTORY))).toStrictEqual([
				`${FIRST_TOKEN}${RECLAIM_SUFFIX}`,
			])
		})
	})

	describe('the run record revisions', () => {
		it('falls back to the highest readable revision past empty and cut-short later revisions', () => {
			const scratch = createScratch({ prefix: 'lane-runs-' })
			onTestFinished(() => scratch.destroy())
			const root = scratch.ensure('root')
			const first = { started: 1000, launcher: 11, command: 12 }
			const other = { started: 2000, launcher: 21, command: 22 }
			expect(readRunRevisions(root, 1)).toStrictEqual([])
			expect(readRun(root, 1)).toBe('absent')
			writeRun(root, 1, 1, first)
			writeFileSync(join(root, renderRunName(1, 2)), '')
			writeFileSync(join(root, renderRunName(1, 3)), JSON.stringify(other).slice(0, 10))
			writeRun(root, 2, 1, other)
			expect(readRunRevisions(root, 1)).toStrictEqual([1, 2, 3])
			expect(readRun(root, 1)).toStrictEqual(first)
			expect(() => writeRun(root, 1, 2, other)).toThrow(/EEXIST/u)
			removeRuns(root, 1)
			expect(readRunRevisions(root, 1)).toStrictEqual([])
			expect(readRun(root, 1)).toBe('absent')
			expect(readRunRevisions(root, 2)).toStrictEqual([1])
			expect(readRun(root, 2)).toStrictEqual(other)
		})
	})

	describe('the shell wrapper scanners', () => {
		it('returns the payload index after a command flag and undefined without one', () => {
			expect(findPowerShellCommandIndex(['node', 'script.ts'])).toBeUndefined()
			expect(findPowerShellCommandIndex([])).toBeUndefined()
			expect(findPowerShellCommandIndex(['-NoProfile', '-File', 'build.ps1'])).toBeUndefined()
			expect(findPowerShellCommandIndex(['-ExecutionPolicy'])).toBeUndefined()
			expect(findPowerShellCommandIndex(['-Command', 'npm test'])).toBe(1)
			expect(findPowerShellCommandIndex(['-c', 'npm test'])).toBe(1)
			expect(
				findPowerShellCommandIndex([
					'-NoProfile',
					'-ExecutionPolicy',
					'Bypass',
					'-command',
					'npm test',
				]),
			).toBe(4)
		})

		it('detects only unquoted chain operators, starting unquoted when the quote is undefined', () => {
			expect(hasUnquotedShellChain('npm run a && npm run b')).toBe(true)
			expect(hasUnquotedShellChain('npm run a; npm run b')).toBe(true)
			expect(hasUnquotedShellChain('npm run a || npm run b')).toBe(true)
			expect(hasUnquotedShellChain('npm run check | cat')).toBe(true)
			expect(hasUnquotedShellChain('echo "a && b"')).toBe(false)
			expect(hasUnquotedShellChain("echo 'a; b'")).toBe(false)
			expect(hasUnquotedShellChain('echo "a \\" && b"')).toBe(false)
			expect(hasUnquotedShellChain('echo a & b')).toBe(false)
			expect(hasUnquotedShellChain('')).toBe(false)
			expect(hasUnquotedShellChain('a && b', 0, undefined)).toBe(true)
			expect(hasUnquotedShellChain('a && b', 0, '"')).toBe(false)
		})

		it('splits quoted arguments whole and returns undefined for an unclosed quote', () => {
			expect(splitShellTokens('npm run check')).toStrictEqual(['npm', 'run', 'check'])
			expect(splitShellTokens('  spaced   out  ')).toStrictEqual(['spaced', 'out'])
			expect(splitShellTokens('echo "a && b" \'c; d\'')).toStrictEqual(['echo', 'a && b', 'c; d'])
			expect(splitShellTokens('node -e ""')).toStrictEqual(['node', '-e', ''])
			expect(splitShellTokens('say "a \\"b\\""')).toStrictEqual(['say', 'a "b"'])
			expect(splitShellTokens('')).toStrictEqual([])
			expect(splitShellTokens('echo "open')).toBeUndefined()
			expect(splitShellTokens('npm test', 0, undefined)).toStrictEqual(['npm', 'test'])
			expect(splitShellTokens('a b"', 0, '"')).toStrictEqual(['a b'])
		})
	})

	describe('the role guard and command resolution', () => {
		it('refuses with exit 64 when --role raises a non-runner ORKESTREL_ROLE to a runner, and admits lowering', () => {
			const scratch = createScratch({ prefix: 'lane-role-' })
			onTestFinished(() => scratch.destroy())
			const root = join(scratch.path, 'root')
			const journals = scratch.ensure('journals')
			const raised = runSkillScript(
				LANE_SCRIPT,
				[
					...renderLaneFlags(root, journals, 'raised'),
					'--role',
					'orchestrator',
					'--',
					process.execPath,
					'-e',
					'',
				],
				{ env: { ORKESTREL_ROLE: 'builder' } },
			)
			expect(raised.status).toBe(64)
			expect(raised.stderr).toContain(
				'ORKESTREL_ROLE names "builder", which cannot raise --role to "orchestrator"',
			)
			expect(readActiveQueueState(root)).toStrictEqual(EMPTY_QUEUE)
			const lowered = runSkillScript(
				LANE_SCRIPT,
				[
					...renderLaneFlags(root, journals, 'lowered'),
					'--role',
					'builder',
					'--',
					process.execPath,
					'-e',
					'',
				],
				{ env: { ORKESTREL_ROLE: 'orchestrator' } },
			)
			expect(lowered.status).toBe(0)
			expect(readActiveQueueState(root)).toStrictEqual(EMPTY_QUEUE)

			const emptyFlagRaised = runSkillScript(
				LANE_SCRIPT,
				[
					...renderLaneFlags(root, journals, 'empty-role'),
					'--role=',
					'--',
					process.execPath,
					'-e',
					'',
				],
				{ env: { ORKESTREL_ROLE: 'builder' } },
			)
			expect(emptyFlagRaised.status).toBe(64)
			expect(emptyFlagRaised.stderr).toContain('--role takes one of')

			const badEnvRaised = runSkillScript(
				LANE_SCRIPT,
				[
					...renderLaneFlags(root, journals, 'bad-env-role'),
					'--role',
					'orchestrator',
					'--',
					process.execPath,
					'-e',
					'',
				],
				{ env: { ORKESTREL_ROLE: 'unknown-role' } },
			)
			expect(badEnvRaised.status).toBe(64)
			expect(badEnvRaised.stderr).toContain('ORKESTREL_ROLE takes one of')

			const unsetEmptyFlag = runSkillScript(
				LANE_SCRIPT,
				[
					...renderLaneFlags(root, journals, 'unset-empty'),
					'--role=',
					'--',
					process.execPath,
					'-e',
					'',
				],
				{ env: { ORKESTREL_ROLE: '' } },
			)
			expect(unsetEmptyFlag.status).toBe(64)
			expect(unsetEmptyFlag.stderr).toContain('--role takes one of')
		})

		it('resolves Object.prototype command names safely on win32 without throwing', () => {
			for (const name of ['constructor', 'toString', '__proto__']) {
				expect(
					resolveCommand(name, ['--version'], 'win32', process.execPath, WORKSPACE_ROOT, ''),
				).toStrictEqual({
					command: name,
					args: ['--version'],
				})
			}
		})

		it('searches the given PATH instead of the process PATH for a bare Windows executable', () => {
			const scratch = createScratch({ prefix: 'lane-resolve-' })
			onTestFinished(() => scratch.destroy())
			const empty = scratch.ensure('empty')
			const bin = scratch.ensure('bin')
			const executable = scratch.write(join('bin', 'lanewidget.exe'), '')
			expect(
				resolveCommand(
					'lanewidget',
					['--flag'],
					'win32',
					process.execPath,
					scratch.path,
					`${empty};${bin}`,
				),
			).toStrictEqual({ command: executable, args: ['--flag'] })
			expect(
				resolveCommand('lanewidget', ['--flag'], 'win32', process.execPath, scratch.path, ''),
			).toStrictEqual({ command: 'lanewidget', args: ['--flag'] })
			expect(
				resolveCommand('lanewidget', ['--flag'], 'win32', process.execPath, scratch.path),
			).toStrictEqual({ command: 'lanewidget', args: ['--flag'] })
		})

		it.each(['hasOwnProperty', 'constructor', 'isPrototypeOf', '__proto__', 'toString'])(
			'returns undefined from lane.json parts for the prototype key %s',
			(key) => {
				const scratch = createScratch({ prefix: 'lane-parts-' })
				onTestFinished(() => scratch.destroy())
				const part = { label: 'part:one', command: [process.execPath, '-e', '1'] }
				scratch.write('lane.json', JSON.stringify({ parts: { 'npm run synthetic-suite': [part] } }))
				expect(matchLaneParts(scratch.path, ['npm', 'run', 'synthetic-suite'])).toStrictEqual([
					part,
				])
				expect(matchLaneParts(scratch.path, [key])).toBeUndefined()
			},
		)
	})
})
