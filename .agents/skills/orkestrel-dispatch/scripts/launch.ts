// Journaled launch of a bench exec or any command that outlives a turn. Run from the checkout root:
//   node .agents/skills/orkestrel-dispatch/scripts/launch.ts --journal tmp/codex/UNIT.jsonl --errors tmp/codex/UNIT.err --cap 1500 [--status] [--watch MODE] [--claude-auth subscription|api] [--detach [--env NAME]...] -- codex exec --json ...
//   node .agents/skills/orkestrel-dispatch/scripts/launch.ts --handoff tmp/codex/UNIT.jsonl.handoff.json
// The command's stdout goes to --journal and its stderr to --errors; attached runs also mirror
// sanitized child stderr lines live to stderr (and emit 15 s quiet pulses when --watch is absent);
// stdin is closed. Arguments after
// `--` pass to the command verbatim, so no shell quoting is involved. `--claude-auth` defaults to
// `subscription`, which strips `ANTHROPIC_API_KEY` and `ORKESTREL_ANTHROPIC_API_KEY` from the child
// environment; `--claude-auth api` requires a `claude` command (`claude`, `claude.exe`,
// `claude.cmd`, or path ending in one), a positive `--max-budget-usd` argument in child args, and
// `ORKESTREL_ANTHROPIC_API_KEY` in the runtime environment, mapping it in-memory only to
// `ANTHROPIC_API_KEY` while stripping `ORKESTREL_ANTHROPIC_API_KEY` from the child and writing no
// secret to handoff files, stdout, stderr, or logs. On Windows, an `npm` or `npx`
// command, `.cmd` or bare, runs as Node over the `npm-cli.js` or `npx-cli.js` entry beside the
// command or beside Node, because Windows spawns no `.cmd` shim without a shell. --cap is in seconds: when it
// expires the process tree is killed and the errors file records `capped=true`; a command that had
// already exited when the cap expired is not capped. A fractional cap
// truncates to whole milliseconds, with 1 ms the least. --status records
// `git status --porcelain` before and after beside the journal, which is how a read-only lane's
// containment is checked. Stdout carries up to two JSON lines. The spawn line
// `{"pid","journal","errors"}` prints as soon as the command starts, and the pid, as decimal digits
// and a newline, goes to `<journal>.pid`. A pid file an earlier run left on the same journal is
// removed before the spawn, so neither appears when the command cannot start. The summary line
// prints last, after the command exits, and the errors file ends with `exit=<code>`, written after
// every other file. At the cap, Windows kills the process tree; any other host kills the command
// alone, not its descendants. A surviving descendant can hold the command's piped stderr open, so
// an attached run closes that pipe `ERRORS_DRAIN_MS` after the cap kills the command, then writes
// the `capped=true` trailer and exits 124 while the descendant still runs.
// --detach starts the launch outside the caller's process tree, on Windows alone, through WMI's
// `Win32_Process` `Create` method, which gives the launcher the user's registry environment. The
// caller writes `<journal>.handoff.json` holding the command, its working directory, the cap, the
// --status switch, the absolute journal and errors paths, `PATH`, each variable an --env NAME
// names (it repeats), and optional `claudeAuth`; never name `ANTHROPIC_API_KEY`,
// `ORKESTREL_ANTHROPIC_API_KEY`, or any secret variable, because the record is a plain file.
// The detached launcher runs `--handoff` on that record: it writes its own id to
// `<journal>.launcher.pid`, deletes the record before the spawn, merges its variables over its own
// environment by case-folded name, applies `claudeAuth` against its own registry environment, writes
// every file an attached run writes, and writes its summary
// line to `<journal>.summary.json`. When it refuses the record, it writes the reason to
// `<journal>.handoff.json.refused`. The caller bounds each PowerShell call by `POWERSHELL_MS`, waits
// up to `HANDOFF_MS` for `<journal>.pid`, the errors file's `exit=` line, or the refusal file, prints
// `{"launcher","pid","journal","errors"}`, and exits 0; the line carries no `pid` when the command
// could not start. When the wait ends, the caller kills the launcher's tree only when that process's
// command line names the record. Stop a detached command by killing the tree of the id in
// `<journal>.pid`, never the launcher, so the launcher records `exit=`. --detach refuses a run inside
// a `lane.ts` ticket, which sets `ORKESTREL_LANE`.
// The launcher reads its own flags before the first bare `--` with `parseArgs` in strict mode, and
// passes every argument after it to the command. Exit: the command's code; 124 when capped;
// 127 when the command could not start (the errors file names why); 64 on usage, including a
// journal and errors path that resolve to one file (case-folded on Windows) in either form, a cap
// that is not a number of seconds from 0 to 2147483, invalid `--claude-auth`, `--claude-auth api`
// without a `claude` command, positive `--max-budget-usd`, or attached `ORKESTREL_ANTHROPIC_API_KEY`,
// --detach with no cap or a cap of 0 or with
// `ORKESTREL_LANE` set, an --env without --detach or naming `ANTHROPIC_API_KEY` or
// `ORKESTREL_ANTHROPIC_API_KEY` or a variable that is unset or holds `=`,
// and --handoff beside any other flag or a bare `--`; 69 when --detach runs on a host other than
// Windows; 75 when --detach finds `<journal>.launcher.pid` naming a live process, when PowerShell
// or `Create` fails or outlasts its bound, when the launcher refuses the record, or when the
// confirmation wait ends, and when --handoff refuses its record (a path without the record's name
// ending, a missing or malformed record, missing `ORKESTREL_ANTHROPIC_API_KEY` under `api`, or one
// it cannot delete or whose launcher pid file it
// cannot write), which runs nothing and creates no journal.
import type { ParseArgsOptionsConfig } from 'node:util'
import type { ChildProcess } from 'node:child_process'
import type { Readable } from 'node:stream'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import {
	closeSync,
	existsSync,
	lstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	watch,
	writeFileSync,
	writeSync,
} from 'node:fs'
import { hostname, userInfo } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, resolve, sep } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { fileURLToPath } from 'node:url'
import { parseArgs, stripVTControlCharacters } from 'node:util'

/**
 * Holds the longest cap in whole seconds.
 *
 * @remarks
 * The longest wait a Node timer holds is 2147483647 ms; floored to whole seconds, a longer cap would
 * throw from `AbortSignal.timeout` after the spawn or clamp to 1 ms and kill the command at once.
 */
export const MAX_CAP_SECONDS = 2_147_483

/** Holds the usage line printed when a call names no journal, no errors file, or no command. */
export const USAGE =
	'usage: launch.ts --journal PATH --errors PATH [--cap SECONDS] [--status] [--watch MODE] [--claude-auth subscription|api] [--detach [--env NAME]...] -- COMMAND [ARGS...] | launch.ts --handoff FILE; --env repeats, and --detach takes a cap above 0'

/** Lists the live journal watch modes admitted by `--watch`. */
export const WATCH_MODES: readonly string[] = Object.freeze([
	'claude',
	'cursor',
	'codex',
	'gemini',
	'text',
])

/** Lists the Claude authentication modes admitted by `--claude-auth`. */
export const CLAUDE_AUTH_MODES = Object.freeze(['subscription', 'api'] as const)

/** Names a Claude authentication mode admitted by `--claude-auth`. */
export type ClaudeAuthMode = (typeof CLAUDE_AUTH_MODES)[number]

/** Holds the standard Anthropic API key environment variable name. */
export const ANTHROPIC_API_KEY_VARIABLE = 'ANTHROPIC_API_KEY'

/** Holds the Orkestrel-scoped environment variable that supplies an Anthropic API key for `api` mode. */
export const ORKESTREL_ANTHROPIC_API_KEY_VARIABLE = 'ORKESTREL_ANTHROPIC_API_KEY'

/** Lists Claude secret environment variable names excluded from `--env`, handoff files, and default child envs. */
export const CLAUDE_SECRET_VARIABLES: readonly string[] = Object.freeze([
	ANTHROPIC_API_KEY_VARIABLE,
	ORKESTREL_ANTHROPIC_API_KEY_VARIABLE,
])

/** Lists optional keys a handoff record may carry in addition to {@link HANDOFF_KEYS}. */
export const HANDOFF_OPTIONAL_KEYS: readonly string[] = Object.freeze(['claudeAuth'])

/** Describes the child environment produced for a Claude authentication mode, or its refusal reason. */
export type ClaudeAuthEnvironmentResult =
	| { readonly ok: true; readonly env: Readonly<Record<string, string | undefined>> }
	| { readonly ok: false; readonly error: string }

/** Holds the default quiet heartbeat interval in milliseconds for attached runs without `--watch`. */
export const QUIET_HEARTBEAT_MS = 15_000

/** Holds the wait in milliseconds between the cap and the close of the command's piped stderr. */
export const ERRORS_DRAIN_MS = 2_000

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	journal: Object.freeze({ type: 'string' }),
	errors: Object.freeze({ type: 'string' }),
	cap: Object.freeze({ type: 'string' }),
	status: Object.freeze({ type: 'boolean' }),
	watch: Object.freeze({ type: 'string' }),
	'claude-auth': Object.freeze({ type: 'string' }),
	detach: Object.freeze({ type: 'boolean' }),
	env: Object.freeze({ type: 'string', multiple: true }),
	handoff: Object.freeze({ type: 'string' }),
})

/**
 * Holds the longest wait in milliseconds for a detached launcher to start its command or record that
 * it could not.
 *
 * @remarks
 * The wait outlasts a Node start and a git status read on a loaded host.
 */
export const HANDOFF_MS = 30_000

/**
 * Holds the longest wait in milliseconds for one `powershell.exe` call.
 *
 * @remarks
 * The bound sits inside {@link HANDOFF_MS}, and a warm CIM call answered in about 1.5 s on the Windows
 * host read 2026-11-20.
 */
export const POWERSHELL_MS = 20_000

/** Holds the name ending a detached run's handoff record adds to the journal path. */
export const HANDOFF_SUFFIX = '.handoff.json'

/** Holds the name ending the detached launcher adds to the record path when it refuses the record. */
export const REFUSED_SUFFIX = '.refused'

/** Holds the variable that carries a process id to {@link COMMAND_LINE_COMMAND}. */
export const PID_VARIABLE = 'ORKESTREL_DETACH_PID'

/** Holds the PowerShell text that prints the command line of the process {@link PID_VARIABLE} names. */
export const COMMAND_LINE_COMMAND = `$p=Get-CimInstance Win32_Process -Filter ('ProcessId='+[UInt32]$env:${PID_VARIABLE});if($p){[Console]::Out.WriteLine($p.CommandLine)}`

/** Lists the admitted agent roles in the orchestration hierarchy, frozen. */
export const ROLES = Object.freeze([
	'orchestrator',
	'grok',
	'analyst',
	'astra',
	'planner',
	'reviewer',
	'opus',
	'neon',
	'builder',
	'checker',
	'verifier',
	'scout',
	'distiller',
	'researcher',
	'orkestrel',
] as const)

/** Names an admitted agent role in the orchestration hierarchy. */
export type Role = (typeof ROLES)[number]

/** Holds the variable that carries the active session identity to child processes. */
export const SESSION_VARIABLE = 'ORKESTREL_SESSION'

/** Holds the variable that carries the active orchestration role to child processes. */
export const ROLE_VARIABLE = 'ORKESTREL_ROLE'

/** Holds the variable that marks a spawned process as a dispatched subagent. */
export const SUBAGENT_VARIABLE = 'ORKESTREL_SUBAGENT'

/** Holds the wire schema version read from peer-board messages. */
export const BOARD_PROTOCOL = 2

/** Lists the admitted urgency tiers on peer-board messages, frozen. */
export const BOARD_PRIORITIES = Object.freeze(['critical', 'active', 'passive'] as const)

/** Names an urgency tier on a peer-board message. */
export type BoardPriority = (typeof BOARD_PRIORITIES)[number]

/** Lists the admitted categories on peer-board messages, frozen. */
export const BOARD_CATEGORIES = Object.freeze([
	'stop',
	'hold',
	'directive',
	'solo',
	'window',
	'withdraw',
	'handoff',
	'request',
	'alert',
] as const)

/** Names a category on a peer-board message. */
export type BoardCategory = (typeof BOARD_CATEGORIES)[number]

/** Describes one targeting scope on a peer-board message: a session, checkout, or repository. */
export interface BoardAddress {
	readonly session?: string
	readonly checkout?: string
	readonly repository?: string
}

/** Describes the reader identity, working directory, and optional repository root for peer-board scans. */
export interface BoardReader {
	readonly session?: string
	readonly cwd: string
	readonly repository?: string
}

/** Describes one active peer-board alert surfaced to a reader. */
export interface BoardAlert {
	readonly sequence: number
	readonly sender: string
	readonly priority: BoardPriority
	readonly category?: BoardCategory
	readonly topic?: string
	readonly text?: string
	readonly file?: string
	readonly posted: number
	readonly expiry: number
}

/** Describes the active alerts and matching stop directive found on the peer board. */
export interface BoardAlertResult {
	readonly alerts: readonly BoardAlert[]
	readonly stop?: BoardAlert
}

/**
 * Reads active peer-board alerts matching a reader context, failing open when the store is absent or unreadable.
 *
 * @param root - The board root or sibling lane root directory.
 * @param reader - The reader identity, working directory, and optional repository root.
 * @param now - The current timestamp in epoch milliseconds. Default: `Date.now()`.
 * @returns The matching active alerts sorted ascending by sequence and the latest matching stop directive.
 */
export function readBoardAlerts(
	root: string,
	reader: BoardReader,
	now: number = Date.now(),
): BoardAlertResult {
	try {
		if (root === '' || reader.cwd === '' || !Number.isFinite(now)) return { alerts: [] }
		const directMessages = join(root, 'messages')
		const siblingMessages = join(dirname(root), 'board', 'messages')
		const messagesDir = existsSync(directMessages)
			? directMessages
			: existsSync(siblingMessages)
				? siblingMessages
				: undefined
		if (messagesDir === undefined) return { alerts: [] }
		if (messagesDir === siblingMessages) {
			const parentStat = lstatSync(dirname(root))
			if (parentStat.isSymbolicLink() || !parentStat.isDirectory()) return { alerts: [] }
		}
		const boardRoot = dirname(messagesDir)
		const rootStat = lstatSync(boardRoot)
		if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) return { alerts: [] }
		const messagesStat = lstatSync(messagesDir)
		if (messagesStat.isSymbolicLink() || !messagesStat.isDirectory()) return { alerts: [] }
		const localHost = hostname()
		const sequencePattern = /^(\d{12})\.json$/u
		const acked = new Set<number>()
		const seen = new Set<number>()
		if (reader.session !== undefined && reader.session !== '') {
			const sessionHash = createHash('sha256').update(reader.session).digest('hex')
			const sessionDir = join(boardRoot, 'sessions', sessionHash)
			if (existsSync(sessionDir)) {
				const sessionStat = lstatSync(sessionDir)
				if (!sessionStat.isSymbolicLink() && sessionStat.isDirectory()) {
					const cursorDirs: ReadonlyArray<readonly [string, Set<number>]> = [
						['acked', acked],
						['seen', seen],
					]
					for (const [sub, target] of cursorDirs) {
						const dir = join(sessionDir, sub)
						if (!existsSync(dir)) continue
						const dirStat = lstatSync(dir)
						if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) continue
						for (const name of readdirSync(dir)) {
							const match = sequencePattern.exec(name)
							if (match?.[1] === undefined) continue
							const filePath = join(dir, name)
							const fileStat = lstatSync(filePath)
							if (!fileStat.isSymbolicLink() && fileStat.isFile()) {
								target.add(Number(match[1]))
							}
						}
					}
				}
			}
		}
		const entries: Array<{
			readonly sequence: number
			readonly sender: string
			readonly priority: BoardPriority
			readonly category?: BoardCategory
			readonly topic?: string
			readonly text?: string
			readonly file?: string
			readonly posted: number
			readonly expiry: number
			readonly targets?: readonly BoardAddress[]
			readonly mentions?: readonly string[]
			readonly supersedes: readonly number[]
			readonly retracts?: number
		}> = []
		const retracted = new Set<number>()
		const superseded = new Set<number>()
		for (const name of readdirSync(messagesDir)) {
			const match = sequencePattern.exec(name)
			if (match?.[1] === undefined) continue
			const sequence = Number(match[1])
			const filePath = join(messagesDir, name)
			try {
				const stats = lstatSync(filePath)
				if (stats.isSymbolicLink() || !stats.isFile()) continue
				const raw: unknown = JSON.parse(readFileSync(filePath, 'utf8'))
				if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) continue
				if (!('protocol' in raw) || raw.protocol !== BOARD_PROTOCOL) continue
				if (!('host' in raw) || raw.host !== localHost) continue
				if (!('platform' in raw) || typeof raw.platform !== 'string') continue
				if (!('cwd' in raw) || typeof raw.cwd !== 'string') continue
				if (!('sender' in raw) || typeof raw.sender !== 'string' || raw.sender === '') continue
				if (!('posted' in raw) || typeof raw.posted !== 'number' || !Number.isFinite(raw.posted)) {
					continue
				}
				if (!('expiry' in raw) || typeof raw.expiry !== 'number' || !Number.isFinite(raw.expiry)) {
					continue
				}
				if (
					!('priority' in raw) ||
					typeof raw.priority !== 'string' ||
					!BOARD_PRIORITIES.some((value) => value === raw.priority)
				) {
					continue
				}
				const category =
					'category' in raw && typeof raw.category === 'string'
						? BOARD_CATEGORIES.find((value) => value === raw.category)
						: undefined
				if ('category' in raw && raw.category !== undefined && category === undefined) continue
				if ('topic' in raw && raw.topic !== undefined && typeof raw.topic !== 'string') continue
				if ('text' in raw && raw.text !== undefined && typeof raw.text !== 'string') continue
				if ('file' in raw && raw.file !== undefined && typeof raw.file !== 'string') continue
				if (
					'supersedes' in raw &&
					raw.supersedes !== undefined &&
					(!Array.isArray(raw.supersedes) ||
						!raw.supersedes.every(
							(item): item is number =>
								typeof item === 'number' && Number.isSafeInteger(item) && item > 0,
						))
				) {
					continue
				}
				const supersedes =
					'supersedes' in raw && Array.isArray(raw.supersedes)
						? raw.supersedes.filter(
								(item): item is number =>
									typeof item === 'number' && Number.isSafeInteger(item) && item > 0,
							)
						: []
				if (
					'retracts' in raw &&
					raw.retracts !== undefined &&
					!(
						typeof raw.retracts === 'number' &&
						Number.isSafeInteger(raw.retracts) &&
						raw.retracts > 0
					)
				) {
					continue
				}
				const retracts =
					'retracts' in raw &&
					typeof raw.retracts === 'number' &&
					Number.isSafeInteger(raw.retracts) &&
					raw.retracts > 0
						? raw.retracts
						: undefined
				if ('targets' in raw && raw.targets !== undefined && !Array.isArray(raw.targets)) continue
				const rawTargets = 'targets' in raw && Array.isArray(raw.targets) ? raw.targets : undefined
				const parsedTargets =
					rawTargets === undefined
						? []
						: rawTargets.map((candidate): BoardAddress | undefined => {
								if (
									typeof candidate !== 'object' ||
									candidate === null ||
									Array.isArray(candidate)
								) {
									return undefined
								}
								const targetSession =
									'session' in candidate && typeof candidate.session === 'string'
										? candidate.session
										: undefined
								const targetCheckout =
									'checkout' in candidate && typeof candidate.checkout === 'string'
										? candidate.checkout
										: undefined
								const targetRepo =
									'repository' in candidate && typeof candidate.repository === 'string'
										? candidate.repository
										: undefined
								if (
									targetSession === undefined &&
									targetCheckout === undefined &&
									targetRepo === undefined
								) {
									return undefined
								}
								return {
									...(targetSession === undefined ? {} : { session: targetSession }),
									...(targetCheckout === undefined ? {} : { checkout: targetCheckout }),
									...(targetRepo === undefined ? {} : { repository: targetRepo }),
								}
							})
				if (parsedTargets.some((target) => target === undefined)) continue
				const targets = parsedTargets.filter(
					(target): target is BoardAddress => target !== undefined,
				)
				const mentions =
					'mentions' in raw &&
					Array.isArray(raw.mentions) &&
					raw.mentions.every((item): item is string => typeof item === 'string')
						? raw.mentions
						: undefined
				for (const item of supersedes) superseded.add(item)
				if (retracts !== undefined) retracted.add(retracts)
				const priority: BoardPriority =
					raw.priority === 'critical'
						? 'critical'
						: raw.priority === 'active'
							? 'active'
							: 'passive'
				entries.push({
					sequence,
					sender: raw.sender,
					priority,
					...(category === undefined ? {} : { category }),
					...('topic' in raw && typeof raw.topic === 'string' ? { topic: raw.topic } : {}),
					...('text' in raw && typeof raw.text === 'string' ? { text: raw.text } : {}),
					...('file' in raw && typeof raw.file === 'string' ? { file: raw.file } : {}),
					posted: raw.posted,
					expiry: raw.expiry,
					...(targets.length === 0 ? {} : { targets }),
					...(mentions === undefined ? {} : { mentions }),
					supersedes,
					...(retracts === undefined ? {} : { retracts }),
				})
			} catch {
				// Ignore individual malformed or unreadable message files.
			}
		}
		const normalizedCwd =
			[reader.cwd].map((target) => {
				try {
					return realpathSync.native(target)
				} catch {
					return resolve(target)
				}
			})[0] ?? resolve(reader.cwd)
		const normalizedRepo =
			reader.repository === undefined || reader.repository === ''
				? undefined
				: [reader.repository].map((target) => {
						try {
							return realpathSync.native(target)
						} catch {
							return resolve(target)
						}
					})[0]
		const alerts: BoardAlert[] = []
		for (const entry of entries) {
			if (entry.retracts !== undefined) continue
			if (retracted.has(entry.sequence) || superseded.has(entry.sequence)) continue
			if (entry.expiry <= now) continue
			if (entry.priority === 'passive') continue
			if (entry.priority === 'critical' && acked.has(entry.sequence)) continue
			if (entry.priority === 'active' && (seen.has(entry.sequence) || acked.has(entry.sequence))) {
				continue
			}
			const matchesTarget =
				entry.targets === undefined ||
				entry.targets.length === 0 ||
				entry.targets.some((target) => {
					if (
						target.session !== undefined &&
						reader.session !== undefined &&
						target.session === reader.session
					) {
						return true
					}
					if (target.checkout !== undefined) {
						const normalizedTarget =
							[target.checkout].map((candidate) => {
								try {
									return realpathSync.native(candidate)
								} catch {
									return resolve(candidate)
								}
							})[0] ?? resolve(target.checkout)
						if (
							normalizedCwd === normalizedTarget ||
							normalizedCwd.startsWith(`${normalizedTarget}${sep}`) ||
							normalizedTarget.startsWith(`${normalizedCwd}${sep}`)
						) {
							return true
						}
					}
					if (target.repository !== undefined && normalizedRepo !== undefined) {
						const targetRepo =
							[target.repository].map((candidate) => {
								try {
									return realpathSync.native(candidate)
								} catch {
									return resolve(candidate)
								}
							})[0] ?? resolve(target.repository)
						if (targetRepo === normalizedRepo) return true
					}
					return false
				})
			const matchesMention =
				reader.session !== undefined &&
				entry.mentions !== undefined &&
				entry.mentions.includes(reader.session)
			if (!matchesTarget && !matchesMention) continue
			alerts.push({
				sequence: entry.sequence,
				sender: entry.sender,
				priority: entry.priority,
				...(entry.category === undefined ? {} : { category: entry.category }),
				...(entry.topic === undefined ? {} : { topic: entry.topic }),
				...(entry.text === undefined ? {} : { text: entry.text }),
				...(entry.file === undefined ? {} : { file: entry.file }),
				posted: entry.posted,
				expiry: entry.expiry,
			})
		}
		alerts.sort((left, right) => left.sequence - right.sequence)
		const stop = alerts.filter((alert) => alert.category === 'stop').at(-1)
		return stop === undefined ? { alerts } : { alerts, stop }
	} catch {
		return { alerts: [] }
	}
}

/**
 * Reads an environment variable by case-folded name, returning undefined when absent or empty.
 *
 * @param env - Environment mapping.
 * @param name - Variable name.
 * @returns Non-empty variable value, or undefined.
 */
export function readEnvVariable(
	env: Readonly<Record<string, string | undefined>>,
	name: string,
): string | undefined {
	const target = name.toLowerCase()
	const entry = Object.entries(env).find(
		([key, value]) => key.toLowerCase() === target && value !== undefined && value !== '',
	)
	return entry?.[1]
}

/**
 * Resolves the peer-board root directory from `ORKESTREL_BOARD_ROOT` or the user's home directory.
 *
 * @param env - Environment mapping. Default: `process.env`.
 * @returns Resolved peer-board root path.
 */
export function resolveBoardRoot(
	env: Readonly<Record<string, string | undefined>> = process.env,
): string {
	const override = readEnvVariable(env, 'ORKESTREL_BOARD_ROOT')
	return override !== undefined
		? resolve(override)
		: join(userInfo().homedir, '.orkestrel', 'board')
}

/**
 * Renders one peer-board alert as a sanitized single-line stderr message.
 *
 * @param alert - Active peer-board alert.
 * @returns Formatted stderr line.
 */
export function renderBoardAlert(alert: BoardAlert): string {
	return `launch: alert sequence=${String(alert.sequence)} priority=${alert.priority} category=${alert.category ?? alert.priority} sender=${JSON.stringify(sanitizeStreamLine(alert.sender))} text=${JSON.stringify(sanitizeStreamLine(alert.text ?? ''))}`
}

/**
 * Builds the child environment propagating `ORKESTREL_SESSION`, `ORKESTREL_ROLE`, and `ORKESTREL_SUBAGENT='1'`.
 *
 * @param base - Base environment inherited by the launched command.
 * @returns Merged environment with canonical Orkestrel propagation variables.
 */
export function buildChildEnvironment(
	base: Readonly<Record<string, string | undefined>>,
): Readonly<Record<string, string | undefined>> {
	const session = readEnvVariable(base, SESSION_VARIABLE)
	const role = readEnvVariable(base, ROLE_VARIABLE)
	const added: Record<string, string> = {
		[SUBAGENT_VARIABLE]: '1',
		...(session === undefined ? {} : { [SESSION_VARIABLE]: session }),
		...(role === undefined ? {} : { [ROLE_VARIABLE]: role }),
	}
	return buildEnvironment(base, added)
}

/** Holds the variable `lane.ts` sets for its launcher, which --detach refuses. */
export const LANE_VARIABLE = 'ORKESTREL_LANE'

/** Holds the variable that carries the detached launcher's command line to PowerShell. */
export const LINE_VARIABLE = 'ORKESTREL_DETACH_LINE'

/** Holds the variable that carries the detached launcher's working directory to PowerShell. */
export const DIRECTORY_VARIABLE = 'ORKESTREL_DETACH_DIRECTORY'

/**
 * Holds the PowerShell text that starts the detached launcher and prints `<ReturnValue> <ProcessId>`.
 *
 * @remarks
 * The text reads the command line and the working directory from {@link LINE_VARIABLE} and
 * {@link DIRECTORY_VARIABLE}, so no caller value enters the code. `ShowWindow` 0 hides the console
 * the launcher's start opens.
 */
export const DETACH_COMMAND = `$ErrorActionPreference='Stop';$s=New-CimInstance -CimClass (Get-CimClass -ClassName Win32_ProcessStartup) -ClientOnly -Property @{ShowWindow=[UInt16]0};$r=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=$env:${LINE_VARIABLE};CurrentDirectory=$env:${DIRECTORY_VARIABLE};ProcessStartupInformation=$s};[Console]::Out.WriteLine(('{0} {1}' -f $r.ReturnValue,$r.ProcessId))`

/** Matches the line {@link DETACH_COMMAND} prints: the return value and the process id, absent on a failure. */
export const CREATION_PATTERN = /^(\d+)(?: (\d+))?$/u

/** Matches the errors file of a run that ended: its last line is the `exit=` trailer. */
export const TRAILER_PATTERN =
	/(?:^|\n)exit=\S+ signal=\S+ capped=(?:true|false) duration_ms=\d+\n$/u

/** Lists a handoff record's keys in sorted order; the record holds these and no other. */
export const HANDOFF_KEYS: readonly string[] = Object.freeze([
	'cap',
	'command',
	'cwd',
	'errors',
	'journal',
	'status',
	'variables',
])

/**
 * Describes the record a detached run hands its launcher.
 *
 * @remarks
 * `command` holds the executable and its arguments, `cwd` the caller's absolute working directory,
 * `cap` the cap in seconds above 0, `status` the --status switch, `journal` and `errors` the absolute
 * paths, and `variables` `PATH` and each --env variable by name.
 */
export interface Handoff {
	readonly command: readonly string[]
	readonly cwd: string
	readonly cap: number
	readonly status: boolean
	readonly journal: string
	readonly errors: string
	readonly variables: Readonly<Record<string, string>>
	readonly claudeAuth?: ClaudeAuthMode
}

/** Describes what WMI's `Create` method answered: its return value, and the process id on a success. */
export interface Creation {
	readonly code: number
	readonly pid: number | undefined
}

/**
 * Describes what ends a detached start's wait: the command's pid, undefined when it could not start,
 * and the launcher's refusal of the record, undefined when it accepted it.
 */
export interface Confirmation {
	readonly pid: number | undefined
	readonly refusal: string | undefined
}

/** Describes one `powershell.exe` call: its exit status, its output, and whether its bound ended it. */
export interface PowerShellResult {
	readonly status: number | null
	readonly stdout: string
	readonly stderr: string
	readonly timedOut: boolean
}

/**
 * Describes the files a launch writes after its command ends.
 *
 * @remarks
 * `summary` is the summary line a detached launch writes to `<journal>.summary.json`, undefined for an
 * attached launch; `status` is the `git status --porcelain` text for `<journal>.status-after.txt`,
 * undefined without --status; `trailer` is the text appended to the errors file, ending in `exit=`.
 */
export interface Closing {
	readonly journal: string
	readonly errors: string
	readonly summary: string | undefined
	readonly status: string | undefined
	readonly trailer: string
}

/** Writes one file's text, replacing it under flag `w` and appending under flag `a`. */
export type WriterFunction = (path: string, text: string, flag: 'w' | 'a') => void

/** Describes where a command runs: its working directory and its whole environment, each undefined to inherit. */
export interface Placement {
	readonly cwd: string | undefined
	readonly env: Readonly<Record<string, string | undefined>> | undefined
}

/**
 * Describes one validated launch.
 *
 * @remarks
 * `cap` is in seconds, 0 for none; `detached` marks a launch a handoff record started, which writes
 * its summary line to `<journal>.summary.json`.
 */
export interface Launch {
	readonly command: string
	readonly args: readonly string[]
	readonly journal: string
	readonly errors: string
	readonly cap: number
	readonly status: boolean
	readonly placement: Placement
	readonly detached: boolean
	readonly watch?: string
	readonly claudeAuth?: ClaudeAuthMode
}

/** Describes the arguments `parseArgs` read: each flag's value by name, and the positionals. */
export interface Arguments {
	readonly values: Readonly<
		Record<string, string | boolean | ReadonlyArray<string | boolean> | undefined>
	>
	readonly positionals: readonly string[]
}

/** Describes how `parseArgs` read the arguments: the arguments, or the message it refused them with. */
export type ArgumentsResult =
	| { readonly success: true; readonly value: Arguments }
	| { readonly success: false; readonly error: string }

/**
 * Parses the arguments in strict mode against `OPTIONS`.
 *
 * @param argv - The arguments after the script path.
 * @returns The values and positionals, or the message `parseArgs` refused the arguments with.
 */
export function parseArguments(argv: readonly string[]): ArgumentsResult {
	try {
		const { values, positionals } = parseArgs({
			args: [...argv],
			options: OPTIONS,
			strict: true,
			allowPositionals: false,
		})
		return { success: true, value: { values, positionals } }
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : String(error) }
	}
}

/** Describes how the command ended: its code, its signal, or the reason it could not start. */
export interface Exit {
	readonly code: number | null
	readonly signal: NodeJS.Signals | null
	readonly error: string | undefined
}

/**
 * Computes the cap in whole milliseconds that the timer takes.
 *
 * @remarks
 * `AbortSignal.timeout` throws on a fractional delay, which `setTimeout` truncates and raises to 1 ms
 * from below, so the cap takes that form before the command starts.
 *
 * @param cap - The cap in seconds.
 * @returns The whole milliseconds, at least 1.
 */
export function computeCapMilliseconds(cap: number): number {
	return Math.max(1, Math.trunc(cap * 1000))
}

/**
 * Reads the working tree's `git status --porcelain` output.
 *
 * @param cwd - The directory to read the status in. Default: the current directory.
 * @param env - The environment whose `PATH` resolves git. Default: this process's.
 * @returns The porcelain text, or a `git status failed:` line carrying git's own message.
 */
export function readGitStatus(
	cwd?: string,
	env?: Readonly<Record<string, string | undefined>>,
): string {
	const result = spawnSync('git', ['status', '--porcelain'], {
		encoding: 'utf8',
		...(cwd === undefined ? {} : { cwd }),
		...(env === undefined ? {} : { env }),
	})
	return result.status === 0 ? result.stdout : `git status failed: ${result.stderr}`
}

/**
 * Kills a process and every process it started, at once and without a chance to clean up.
 *
 * @param pid - The process to kill. A process that is already gone is not an error.
 */
export function forceKillTree(pid: number): void {
	if (process.platform === 'win32') {
		spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' })
		return
	}
	try {
		process.kill(pid, 'SIGKILL')
	} catch {}
}

/**
 * Ends a command that is still running and aborts the controller to say the cap ended it.
 *
 * @remarks
 * The cap's timer cannot be cleared, so it can elapse after the command exited on its own. The
 * controller aborts only when the command is still running at that moment, which is how the run
 * records that the cap, and not the command, ended it; a reused pid is never this command's.
 *
 * @param child - The running command.
 * @param ended - The controller that aborts when the cap ended the command.
 */
export function endRunning(child: ChildProcess, ended: AbortController): void {
	if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
		ended.abort()
		forceKillTree(child.pid)
	}
}

/**
 * Closes a command's piped stderr after a delay, so a process that still holds it open cannot keep
 * the launch waiting for the command's close.
 *
 * @remarks
 * The delay lets the bytes the ended command wrote arrive first. A command with no piped stderr
 * needs no release.
 *
 * @param child - The command.
 * @param delay - The milliseconds before the close.
 * @example
 * ```ts
 * releaseErrors(child, ERRORS_DRAIN_MS) // `child.stderr` is destroyed 2000 ms later
 * ```
 */
export function releaseErrors(child: ChildProcess, delay: number): void {
	const { stderr } = child
	if (stderr === null) return
	setTimeout(() => stderr.destroy(), delay).unref()
}

/** Describes the executable a launch spawns and the arguments it passes. */
export interface ResolvedCommand {
	readonly command: string
	readonly args: readonly string[]
}

/**
 * Resolves a command to its direct Windows `.exe` binary or Node JavaScript entry when available.
 *
 * @remarks
 * On `win32`, `npm` and `npx` (`.cmd` or bare) resolve to `npm-cli.js` / `npx-cli.js` beside the
 * command or `execPath`; workspace developer tools (`tsc`, `vitest`, `oxlint`, `oxfmt`, `pnpm`,
 * `scaffold`) resolve directly to their Node JS entry under `cwd/node_modules/` or `dist/bin/`;
 * other bare executables check `<dir>/<name>.exe` then `<dir>/<name>.cmd` node-shim entries along `PATH`.
 *
 * @param command - The executable the launch names.
 * @param args - The command's arguments.
 * @param platform - The host platform. Default: `process.platform`.
 * @param execPath - The Node binary that runs a resolved entry. Default: `process.execPath`.
 * @param cwd - The working directory checked for local `node_modules/` binaries. Default: `process.cwd()`.
 * @param pathEnv - The `PATH` of the environment the command runs in, searched for a bare
 * executable. Default: `process.env.PATH`.
 * @returns The executable to spawn and its arguments.
 */
export function resolveCommand(
	command: string,
	args: readonly string[],
	platform: NodeJS.Platform = process.platform,
	execPath: string = process.execPath,
	cwd: string = process.cwd(),
	pathEnv: string | undefined = process.env.PATH,
): ResolvedCommand {
	if (platform !== 'win32') return { command, args }
	const lowerBase = basename(command).toLowerCase()
	const name = lowerBase.replace(/\.cmd$/u, '')
	if (name === 'npm' || name === 'npx') {
		const roots =
			basename(command) === command ? [dirname(execPath)] : [dirname(command), dirname(execPath)]
		const cli = roots
			.map((root) => join(root, 'node_modules', 'npm', 'bin', `${name}-cli.js`))
			.find((path) => existsSync(path))
		return cli === undefined ? { command, args } : { command: execPath, args: [cli, ...args] }
	}
	const jsCandidates: ReadonlyMap<string, readonly string[]> = new Map([
		['tsc', [join(cwd, 'node_modules', 'typescript', 'bin', 'tsc')]],
		['vitest', [join(cwd, 'node_modules', 'vitest', 'vitest.mjs')]],
		['oxlint', [join(cwd, 'node_modules', 'oxlint', 'bin', 'oxlint')]],
		['oxfmt', [join(cwd, 'node_modules', 'oxfmt', 'bin', 'oxfmt')]],
		[
			'pnpm',
			[
				join(cwd, 'node_modules', 'pnpm', 'bin', 'pnpm.cjs'),
				join(dirname(execPath), 'node_modules', 'pnpm', 'bin', 'pnpm.cjs'),
			],
		],
		[
			'scaffold',
			[
				join(cwd, 'node_modules', '@orkestrel', 'scaffold', 'dist', 'bin', 'main.js'),
				join(cwd, 'dist', 'bin', 'main.js'),
			],
		],
	])
	const directJs = (jsCandidates.get(name) ?? []).find((candidate) => existsSync(candidate))
	if (directJs !== undefined) return { command: execPath, args: [directJs, ...args] }
	if (basename(command) !== command || extname(command) !== '') return { command, args }
	const pathEntries = (pathEnv ?? '')
		.split(';')
		.map((entry) => entry.trim())
		.filter((entry) => entry !== '')
	for (const entry of pathEntries) {
		const exePath = join(entry, `${name}.exe`)
		if (existsSync(exePath)) return { command: exePath, args }
	}
	for (const entry of pathEntries) {
		const cmdPath = join(entry, `${name}.cmd`)
		if (!existsSync(cmdPath)) continue
		try {
			const shim = readFileSync(cmdPath, 'utf8')
			const match = /"%~dp0\\([^"\r\n]+\.(?:js|mjs|cjs))"/iu.exec(shim)
			if (match?.[1] !== undefined) {
				const target = resolve(entry, match[1].replaceAll('\\', '/'))
				if (existsSync(target)) return { command: execPath, args: [target, ...args] }
			}
		} catch {
			// Fall back to direct `.cmd` path if shim text cannot be read.
		}
		return { command: cmdPath, args }
	}
	return { command, args }
}

/**
 * Starts the command with its output sent to the journal and errors files.
 *
 * @param command - The executable.
 * @param args - The command's arguments, passed verbatim.
 * @param journal - The open journal file descriptor that receives stdout.
 * @param errors - The open errors file descriptor that receives stderr.
 * @param placement - The working directory and environment, each undefined to inherit. Default: both
 * inherited. A given environment's `PATH` resolves the executable, apart from Windows `npm` and
 * `npx` commands resolved through {@link resolveCommand}.
 * @returns The child process, or the failure when the spawn throws.
 */
export function startCommand(
	command: string,
	args: readonly string[],
	journal: number,
	errors: number,
	placement?: Placement,
): ChildProcess | Exit {
	const resolved = resolveCommand(
		command,
		args,
		process.platform,
		process.execPath,
		placement?.cwd,
		placement?.env === undefined ? undefined : (readEnvVariable(placement.env, 'PATH') ?? ''),
	)
	try {
		return spawn(resolved.command, resolved.args, {
			stdio: ['ignore', journal, errors],
			windowsHide: true,
			...(placement?.cwd === undefined ? {} : { cwd: placement.cwd }),
			...(placement?.env === undefined ? {} : { env: placement.env }),
		})
	} catch (error) {
		return {
			code: null,
			signal: null,
			error: error instanceof Error ? error.message : String(error),
		}
	}
}

/**
 * Sanitizes one child output line into single-line plain ASCII.
 *
 * @param text - Raw output text.
 * @returns Sanitized single-line plain ASCII string.
 */
export function sanitizeStreamLine(text: string): string {
	return stripVTControlCharacters(text)
		.replace(/[\r\n\t]+/gu, ' ')
		.replace(/[^\x20-\x7e]/gu, '?')
		.trim()
}

/**
 * Starts an attached command sending stdout directly to `--journal` and piping stderr for live mirroring.
 *
 * @param command - The executable.
 * @param args - The command's arguments, passed verbatim.
 * @param journal - Open journal file descriptor receiving stdout.
 * @param placement - Optional working directory and environment. A given environment's `PATH`
 * resolves the executable, apart from Windows `npm` and `npx` commands resolved through
 * {@link resolveCommand}.
 * @returns The started child process, or an immediate launch failure.
 */
export function startAttachedCommand(
	command: string,
	args: readonly string[],
	journal: number,
	placement?: Placement,
): ChildProcess | Exit {
	const resolved = resolveCommand(
		command,
		args,
		process.platform,
		process.execPath,
		placement?.cwd,
		placement?.env === undefined ? undefined : (readEnvVariable(placement.env, 'PATH') ?? ''),
	)
	try {
		return spawn(resolved.command, resolved.args, {
			stdio: ['ignore', journal, 'pipe'],
			windowsHide: true,
			...(placement?.cwd === undefined ? {} : { cwd: placement.cwd }),
			...(placement?.env === undefined ? {} : { env: placement.env }),
		})
	} catch (error) {
		return {
			code: null,
			signal: null,
			error: error instanceof Error ? error.message : String(error),
		}
	}
}

/** Mirrors piped child stderr raw chunks to `--errors`, streams sanitized lines to `stderr`, and emits quiet pulses. */
export class ErrorsMirror {
	readonly #errorsFd: number
	readonly #journal: string
	readonly #started = Date.now()
	readonly #decoder = new StringDecoder('utf8')
	#partial = ''
	#errorsBytes = 0
	#lastActivityAt = Date.now()
	#timer: ReturnType<typeof setInterval> | undefined
	#finished = false

	constructor(stderr: Readable | null, errorsFd: number, journal: string, heartbeat: boolean) {
		this.#errorsFd = errorsFd
		this.#journal = journal
		if (stderr !== null) {
			stderr.on('data', (chunk: Buffer) => {
				this.#onData(chunk)
			})
		}
		if (heartbeat) {
			const timer = setInterval(() => {
				this.#pulse()
			}, QUIET_HEARTBEAT_MS)
			timer.unref()
			this.#timer = timer
		}
	}

	/** Stops the quiet heartbeat timer and flushes any remaining decoded bytes to `stderr`. */
	finish(): void {
		if (this.#finished) return
		this.#finished = true
		if (this.#timer !== undefined) {
			clearInterval(this.#timer)
			this.#timer = undefined
		}
		this.#forward(this.#decoder.end(), true)
	}

	#onData(chunk: Buffer): void {
		writeSync(this.#errorsFd, chunk)
		this.#errorsBytes += chunk.length
		this.#lastActivityAt = Date.now()
		this.#forward(this.#decoder.write(chunk), false)
	}

	#forward(text: string, final: boolean): void {
		const combined = `${this.#partial}${text}`
		const parts = combined.split(/\r\n|\n|\r/u)
		const tail = final ? '' : (parts.pop() ?? '')
		this.#partial = tail.length > 65_536 ? tail.slice(-65_536) : tail
		for (const raw of parts) {
			const clean = sanitizeStreamLine(raw)
			if (clean !== '') process.stderr.write(`${clean}\n`)
		}
	}

	#pulse(): void {
		if (this.#finished) return
		const now = Date.now()
		if (now - this.#lastActivityAt < QUIET_HEARTBEAT_MS) return
		this.#lastActivityAt = now
		const seconds = Math.round((now - this.#started) / 1000)
		const journalBytes = statSync(this.#journal, { throwIfNoEntry: false })?.size ?? 0
		process.stderr.write(
			`launch: quiet ${String(seconds)}s journalBytes=${String(journalBytes)} errorsBytes=${String(this.#errorsBytes)}\n`,
		)
	}
}

/**
 * Waits for a started command to close.
 *
 * @param child - The started command.
 * @returns How it ended: its code and signal, or the error that stopped it.
 */
export function waitForExit(child: ChildProcess): Promise<Exit> {
	return new Promise((resolveExit) => {
		child.on('error', (error) => resolveExit({ code: null, signal: null, error: error.message }))
		child.on('close', (code, signal) => resolveExit({ code, signal, error: undefined }))
	})
}

/**
 * Quotes one argument the way `CommandLineToArgvW` and the C runtime read it back.
 *
 * @remarks
 * The argument is always wrapped in quotes. A run of backslashes before a quote doubles and the quote
 * takes one more backslash; a run at the end doubles, because the closing quote follows it; every
 * other backslash stays as it is. A program name, which the reader takes up to its closing quote with
 * no escapes, reads back the same while it holds no quote and ends in no backslash, as an executable
 * path does.
 *
 * @param text - The argument.
 * @returns The quoted argument.
 */
export function quoteArgument(text: string): string {
	return `"${text.replace(/(\\*)"/gu, '$1$1\\"').replace(/(\\+)$/u, '$1$1')}"`
}

/**
 * Renders a Windows command line from an argument array.
 *
 * @param args - The program and its arguments.
 * @returns Each argument quoted by {@link quoteArgument}, joined by spaces.
 */
export function renderCommandLine(args: readonly string[]): string {
	return args.map(quoteArgument).join(' ')
}

/**
 * Builds a child environment from a base environment and the variables a run adds.
 *
 * @remarks
 * A Windows environment block folds names by case, so an inherited variable whose lower-cased name an
 * added variable claims is dropped before the added one is laid over the rest.
 *
 * @param base - The environment the child would inherit.
 * @param added - The variables the run adds.
 * @returns The merged environment.
 */
export function buildEnvironment(
	base: Readonly<Record<string, string | undefined>>,
	added: Readonly<Record<string, string>>,
): Readonly<Record<string, string | undefined>> {
	const claimed = new Set(Object.keys(added).map((name) => name.toLowerCase()))
	return {
		...Object.fromEntries(
			Object.entries(base).filter(([name]) => !claimed.has(name.toLowerCase())),
		),
		...added,
	}
}

/**
 * Checks whether a value names an admitted Claude authentication mode.
 *
 * @param value - Candidate mode value.
 * @returns True for `'subscription'` or `'api'`; false otherwise.
 */
export function isClaudeAuthMode(value: unknown): value is ClaudeAuthMode {
	return typeof value === 'string' && CLAUDE_AUTH_MODES.some((mode) => mode === value)
}

/**
 * Checks whether an environment variable name refers to a restricted Claude API secret key.
 *
 * @param name - Environment variable name.
 * @returns True when `name` matches `ANTHROPIC_API_KEY` or `ORKESTREL_ANTHROPIC_API_KEY` case-insensitively.
 */
export function isClaudeSecretVariable(name: string): boolean {
	const lowered = name.toLowerCase()
	return CLAUDE_SECRET_VARIABLES.some((secret) => secret.toLowerCase() === lowered)
}

/**
 * Checks whether a command string invokes the `claude` CLI executable.
 *
 * @param command - Executable name or path.
 * @returns True when the final path segment is `claude`, `claude.exe`, or `claude.cmd` case-insensitively.
 */
export function isClaudeCommand(command: string): boolean {
	const base = basename(command.replaceAll('\\', '/')).toLowerCase()
	return base === 'claude' || base === 'claude.exe' || base === 'claude.cmd'
}

/**
 * Parses a `--max-budget-usd` string as a strictly positive finite number.
 *
 * @param text - Flag value string, or undefined when missing.
 * @returns Parsed finite number above 0, or undefined.
 */
export function parsePositiveBudget(text: string | undefined): number | undefined {
	if (text === undefined || text.trim() === '') return undefined
	const value = Number(text)
	return Number.isFinite(value) && value > 0 ? value : undefined
}

/**
 * Checks whether `claude` arguments before the first `--` declare at least one positive `--max-budget-usd`.
 *
 * @param args - Child command arguments.
 * @returns True when `--max-budget-usd` is present at least once and every occurrence carries a positive finite number.
 */
export function hasMaxBudgetUsd(args: readonly string[]): boolean {
	const stop = args.indexOf('--')
	const flags = stop === -1 ? args : args.slice(0, stop)
	const values = flags.flatMap((arg, index) => {
		if (arg === '--max-budget-usd') return [flags[index + 1]]
		if (arg.startsWith('--max-budget-usd=')) return [arg.slice('--max-budget-usd='.length)]
		return []
	})
	return values.length > 0 && values.every((value) => parsePositiveBudget(value) !== undefined)
}

/**
 * Returns a shallow copy of `env` with every named variable removed case-insensitively.
 *
 * @param env - Environment mapping.
 * @param names - Variable names to exclude.
 * @returns Environment mapping without any matching variable.
 */
export function stripEnvVariables(
	env: Readonly<Record<string, string | undefined>>,
	names: readonly string[],
): Readonly<Record<string, string | undefined>> {
	const stripped = new Set(names.map((name) => name.toLowerCase()))
	return Object.fromEntries(
		Object.entries(env).filter(([name]) => !stripped.has(name.toLowerCase())),
	)
}

/**
 * Applies the selected Claude authentication policy to a base child environment in memory.
 *
 * @param base - Inherited and propagated environment variables.
 * @param mode - Selected Claude authentication mode. Default: `'subscription'`.
 * @returns Sanitized child environment on success, or an error without secret values.
 */
export function applyClaudeAuthEnvironment(
	base: Readonly<Record<string, string | undefined>>,
	mode: ClaudeAuthMode = 'subscription',
): ClaudeAuthEnvironmentResult {
	const cleaned = stripEnvVariables(base, CLAUDE_SECRET_VARIABLES)
	if (mode === 'subscription') return { ok: true, env: cleaned }
	const apiKey = readEnvVariable(base, ORKESTREL_ANTHROPIC_API_KEY_VARIABLE)
	if (apiKey === undefined || apiKey.trim() === '') {
		return {
			ok: false,
			error: `--claude-auth api requires ${ORKESTREL_ANTHROPIC_API_KEY_VARIABLE} in the environment (never pass secrets through --env or handoff files)`,
		}
	}
	return {
		ok: true,
		env: buildEnvironment(cleaned, { [ANTHROPIC_API_KEY_VARIABLE]: apiKey }),
	}
}

/**
 * Collects `PATH` and each named variable that a source environment sets.
 *
 * @param names - The variables --env names.
 * @param source - The caller's environment.
 * @returns Each set variable by the name it was asked for, `PATH` first, keeping the first of names
 * that differ only by case and excluding secret variables.
 */
export function collectVariables(
	names: readonly string[],
	source: Readonly<Record<string, string | undefined>>,
): Readonly<Record<string, string>> {
	const entries = ['PATH', ...names]
		.filter((name) => !isClaudeSecretVariable(name))
		.flatMap((name) => {
			const value = source[name]
			return value === undefined ? [] : [[name, value] as const]
		})
	return Object.fromEntries(
		entries.filter(
			([name], index) =>
				entries.findIndex(([other]) => other.toLowerCase() === name.toLowerCase()) === index,
		),
	)
}

/**
 * Checks whether a value is a record of environment variables.
 *
 * @param value - The parsed JSON value.
 * @returns True for a plain object whose every name is non-empty and holds no `=`, and whose every
 * value is a string; false otherwise.
 */
export function isVariables(value: unknown): value is Readonly<Record<string, string>> {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		Object.entries(value).every(
			([name, text]) => name !== '' && !name.includes('=') && typeof text === 'string',
		)
	)
}

/**
 * Checks whether a value is a handoff record.
 *
 * @param value - The parsed JSON value.
 * @returns True when the value holds {@link HANDOFF_KEYS} (and optional `claudeAuth`), a command whose
 * executable is a non-empty string and whose every argument is a string, an absolute working
 * directory, a cap above 0 up to {@link MAX_CAP_SECONDS}, a boolean status, two different absolute
 * paths, non-secret variables, and valid `api` budget guards; false otherwise, a value whose read
 * throws included.
 */
export function isHandoff(value: unknown): value is Handoff {
	try {
		if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
		const keys = Object.keys(value)
		const requiredPresent = HANDOFF_KEYS.every((key) => keys.includes(key))
		const allAllowed = keys.every(
			(key) => HANDOFF_KEYS.includes(key) || HANDOFF_OPTIONAL_KEYS.includes(key),
		)
		if (!requiredPresent || !allAllowed) return false
		if (
			!('command' in value) ||
			!Array.isArray(value.command) ||
			!value.command.every((part: unknown) => typeof part === 'string') ||
			typeof value.command[0] !== 'string' ||
			value.command[0] === '' ||
			!('cwd' in value) ||
			typeof value.cwd !== 'string' ||
			!isAbsolute(value.cwd) ||
			!('cap' in value) ||
			typeof value.cap !== 'number' ||
			!Number.isFinite(value.cap) ||
			value.cap <= 0 ||
			value.cap > MAX_CAP_SECONDS ||
			!('status' in value) ||
			typeof value.status !== 'boolean' ||
			!('journal' in value) ||
			typeof value.journal !== 'string' ||
			!isAbsolute(value.journal) ||
			!('errors' in value) ||
			typeof value.errors !== 'string' ||
			!isAbsolute(value.errors) ||
			value.journal === value.errors ||
			!('variables' in value) ||
			!isVariables(value.variables) ||
			Object.keys(value.variables).some((name) => isClaudeSecretVariable(name))
		) {
			return false
		}
		if (!('claudeAuth' in value)) return true
		const auth: unknown = value.claudeAuth
		if (!isClaudeAuthMode(auth)) return false
		return (
			auth !== 'api' ||
			(isClaudeCommand(value.command[0]) && hasMaxBudgetUsd(value.command.slice(1)))
		)
	} catch {
		return false
	}
}

/**
 * Reads a pid file.
 *
 * @param path - The file.
 * @returns The id it holds as decimal digits and a newline, or undefined when the file is absent,
 * unreadable, or not yet complete.
 */
export function readPid(path: string): number | undefined {
	try {
		const match = /^(\d+)\n$/u.exec(readFileSync(path, 'utf8'))
		return match?.[1] === undefined ? undefined : Number(match[1])
	} catch {
		return undefined
	}
}

/**
 * Reads whether a process runs.
 *
 * @param pid - The process id.
 * @returns True when the host reports the process, a process this one may not signal included; false
 * otherwise.
 */
export function readRunning(pid: number): boolean {
	try {
		process.kill(pid, 0)
		return true
	} catch (error) {
		return error instanceof Error && 'code' in error && error.code === 'EPERM'
	}
}

/**
 * Parses what {@link DETACH_COMMAND} printed.
 *
 * @param text - PowerShell's standard output.
 * @returns The return value and the process id, or undefined when the first non-empty line has
 * another form.
 */
export function parseCreation(text: string): Creation | undefined {
	const line = text
		.split(/\r\n|\n/u)
		.map((part) => part.trim())
		.find((part) => part !== '')
	const match = line === undefined ? null : CREATION_PATTERN.exec(line)
	if (match?.[1] === undefined) return undefined
	return { code: Number(match[1]), pid: match[2] === undefined ? undefined : Number(match[2]) }
}

/**
 * Reads a launcher's refusal file.
 *
 * @param path - The `<record>.refused` file.
 * @returns The one-line reason when the file holds it whole, or undefined.
 */
export function readRefusal(path: string): string | undefined {
	try {
		const text = readFileSync(path, 'utf8')
		return text.endsWith('\n') && text.trim() !== '' ? text.trim() : undefined
	} catch {
		return undefined
	}
}

/**
 * Reads whether a detached start is confirmed or refused.
 *
 * @param journal - The absolute journal path.
 * @param errors - The absolute errors path.
 * @returns The launcher's refusal when `<journal>.handoff.json.refused` is complete; else the
 * command's pid when `<journal>.pid` is complete; else a confirmation with no pid when the errors file
 * ends with its `exit=` line; undefined before any of them.
 */
export function readConfirmation(journal: string, errors: string): Confirmation | undefined {
	const refusal = readRefusal(`${journal}${HANDOFF_SUFFIX}${REFUSED_SUFFIX}`)
	if (refusal !== undefined) return { pid: undefined, refusal }
	const pid = readPid(`${journal}.pid`)
	if (pid !== undefined) return { pid, refusal: undefined }
	try {
		return TRAILER_PATTERN.test(readFileSync(errors, 'utf8'))
			? { pid: undefined, refusal: undefined }
			: undefined
	} catch {
		return undefined
	}
}

/**
 * Runs one bounded `powershell.exe` call with no shell.
 *
 * @param command - The fixed PowerShell text.
 * @param added - The variables that carry the call's values, merged by case-folded name.
 * @param timeout - The longest wait in milliseconds, after which the call is ended.
 * @returns The exit status, the output, and whether the bound ended the call.
 */
export function runPowerShell(
	command: string,
	added: Readonly<Record<string, string>>,
	timeout: number,
): PowerShellResult {
	const result = spawnSync(
		'powershell.exe',
		['-NoProfile', '-NonInteractive', '-Command', command],
		{
			encoding: 'utf8',
			windowsHide: true,
			timeout,
			env: buildEnvironment(process.env, added),
		},
	)
	const error: unknown = result.error
	return {
		status: result.status,
		stdout: typeof result.stdout === 'string' ? result.stdout : '',
		stderr: error instanceof Error ? error.message : String(result.stderr),
		timedOut: error instanceof Error && 'code' in error && error.code === 'ETIMEDOUT',
	}
}

/**
 * Reads a process's command line through WMI.
 *
 * @param pid - The process id.
 * @param timeout - The longest wait in milliseconds.
 * @returns The command line, or undefined when the process is gone, the call fails, or the bound ends.
 */
export function readCommandLine(pid: number, timeout: number): string | undefined {
	const result = runPowerShell(COMMAND_LINE_COMMAND, { [PID_VARIABLE]: String(pid) }, timeout)
	const line = result.stdout.trim()
	return result.status !== 0 || result.timedOut || line === '' ? undefined : line
}

/**
 * Kills a detached launcher's tree only when its command line names this run's record.
 *
 * @remarks
 * A pid the host reused names another command line, so the check keeps the kill on the launcher this
 * run created.
 *
 * @param pid - The id WMI returned for the launcher.
 * @param record - The absolute handoff record path.
 * @param timeout - The longest wait in milliseconds for the command line.
 * @returns True when the tree was killed; false when the command line does not name the record or
 * cannot be read, in which case nothing is killed.
 */
export function killLauncher(pid: number, record: string, timeout: number): boolean {
	const line = readCommandLine(pid, timeout)
	if (line === undefined || !matchesRecord(line, record)) return false
	forceKillTree(pid)
	return true
}

/**
 * Checks whether a command line names a handoff record as a whole argument.
 *
 * @param line - The command line a process was created with.
 * @param record - The absolute handoff record path.
 * @returns True when the record path stands between the line's start, a space, or a quote and the
 * line's end, a space, or a quote; false otherwise, so a path that only begins with the record
 * path does not match.
 * @example
 * ```ts
 * matchesRecord('"node" "launch.ts" "--handoff" "C:\\run.jsonl.handoff.json"', 'C:\\run.jsonl.handoff.json') // true
 * ```
 */
export function matchesRecord(line: string, record: string): boolean {
	const pattern = record.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
	return new RegExp(`(?:^|[\\s"])${pattern}(?:$|[\\s"])`, 'u').test(line)
}

/**
 * Writes the files a launch writes after its command ends, `exit=` last.
 *
 * @param closing - The texts and paths.
 * @param write - The writer. Default: {@link writeText}.
 */
export function writeClosing(closing: Closing, write: WriterFunction = writeText): void {
	if (closing.summary !== undefined) {
		write(`${closing.journal}.summary.json`, closing.summary, 'w')
	}
	if (closing.status !== undefined) {
		write(`${closing.journal}.status-after.txt`, closing.status, 'w')
	}
	write(closing.errors, closing.trailer, 'a')
}

/**
 * Writes one file's text.
 *
 * @param path - The file.
 * @param text - The text.
 * @param flag - `w` to replace the file, `a` to append to it.
 */
export function writeText(path: string, text: string, flag: 'w' | 'a'): void {
	writeFileSync(path, text, { flag })
}

/**
 * Checks whether two paths name one file.
 *
 * @remarks
 * The comparison is platform-defined: a Windows file system folds names by case, so both resolved
 * paths are case-folded there; any other host compares them as they resolve.
 *
 * @param left - One path, relative to the working directory or absolute.
 * @param right - The other path.
 * @param platform - The host platform, `process.platform` in a run.
 * @returns True when the resolved paths are equal under the host's folding; false otherwise.
 */
export function matchesSameFile(left: string, right: string, platform: string): boolean {
	const [first, second] = [resolve(left), resolve(right)]
	return platform === 'win32' ? first.toLowerCase() === second.toLowerCase() : first === second
}

/**
 * Waits for a detached start's confirmation on the directories that hold the journal and errors files.
 *
 * @param journal - The absolute journal path.
 * @param errors - The absolute errors path.
 * @param budget - The longest wait in milliseconds.
 * @returns The confirmation or the launcher's refusal, or undefined when the budget ends first or a
 * watch fails.
 */
export async function waitForConfirmation(
	journal: string,
	errors: string,
	budget: number,
): Promise<Confirmation | undefined> {
	const done = new AbortController()
	const timer = setTimeout(() => done.abort(), budget)
	try {
		for (const directory of new Set([dirname(journal), dirname(errors)])) {
			watch(directory, { signal: done.signal }, () => {
				if (readConfirmation(journal, errors) !== undefined) done.abort()
			}).on('error', () => done.abort())
		}
		if (readConfirmation(journal, errors) !== undefined) done.abort()
		if (!done.signal.aborted) await once(done.signal, 'abort')
		return readConfirmation(journal, errors)
	} finally {
		clearTimeout(timer)
		done.abort()
	}
}

/**
 * Starts the sibling `watch` script forwarding milestone lines to `stderr` for an attached launch.
 *
 * @param mode - Validated watch mode name (`claude`, `cursor`, `codex`, `gemini`, or `text`).
 * @param journal - Journal file path already opened for the child process.
 * @param errors - Errors file path written alongside `journal`.
 * @returns Spawned watcher child process, or undefined when disabled or unable to spawn.
 */
export function startWatcher(
	mode: string | undefined,
	journal: string,
	errors?: string,
): ChildProcess | undefined {
	if (mode === undefined) return undefined
	const base = dirname(fileURLToPath(import.meta.url))
	const extension = extname(fileURLToPath(import.meta.url))
	const script = resolve(base, `watch${extension}`)
	const args = [
		script,
		`--${mode}`,
		journal,
		...(errors === undefined ? [] : ['--errors', errors]),
		'--interval',
		'250',
	]
	try {
		const watcher = spawn(process.execPath, args, {
			stdio: ['ignore', 'pipe', 'ignore'],
			windowsHide: true,
		})
		watcher.stdout?.on('data', (chunk: Buffer) => {
			process.stderr.write(chunk)
		})
		watcher.on('error', () => undefined)
		return watcher
	} catch {
		return undefined
	}
}

/**
 * Waits briefly for a live watcher to drain after the exit trailer lands, stopping it at a bound.
 *
 * @param watcher - Running watcher child process, or undefined.
 * @returns Promise resolved when the watcher exits or is stopped after 2,000 ms.
 */
export async function finishWatcher(watcher: ChildProcess | undefined): Promise<void> {
	if (watcher === undefined || watcher.exitCode !== null || watcher.signalCode !== null) return
	await new Promise<void>((resolvePromise) => {
		const timer = setTimeout(() => {
			try {
				watcher.kill()
			} catch {}
			resolvePromise()
		}, 2_000)
		watcher.once('close', () => {
			clearTimeout(timer)
			resolvePromise()
		})
	})
}

/**
 * Runs one validated launch and records it.
 *
 * @param launch - The launch.
 * @returns The command's code, 124 when capped, 127 when it could not start.
 */
export async function runLaunch(launch: Launch): Promise<number> {
	const { journal, errors, status, placement } = launch
	const effectiveCwd = placement.cwd ?? process.cwd()
	const propagatedEnv = buildChildEnvironment(placement.env ?? process.env)
	const authResult = applyClaudeAuthEnvironment(propagatedEnv, launch.claudeAuth ?? 'subscription')
	if (!authResult.ok) {
		console.error(`launch: ${authResult.error}`)
		return launch.detached ? 75 : 64
	}
	const childEnv = authResult.env
	const statusEnv = stripEnvVariables(childEnv, CLAUDE_SECRET_VARIABLES)
	const session = readEnvVariable(childEnv, SESSION_VARIABLE)
	const boardRoot = resolveBoardRoot(childEnv)
	const boardReader: BoardReader = {
		...(session === undefined ? {} : { session }),
		cwd: effectiveCwd,
	}
	const preBoard = readBoardAlerts(boardRoot, boardReader)
	for (const alert of preBoard.alerts) {
		console.error(renderBoardAlert(alert))
	}
	if (preBoard.stop !== undefined) {
		console.error(
			`launch: refused by active board stop sequence=${String(preBoard.stop.sequence)} sender=${JSON.stringify(sanitizeStreamLine(preBoard.stop.sender))} text=${JSON.stringify(sanitizeStreamLine(preBoard.stop.text ?? ''))}`,
		)
		return 75
	}
	const childPlacement: Placement = { cwd: placement.cwd, env: childEnv }
	const capMilliseconds = launch.cap > 0 ? computeCapMilliseconds(launch.cap) : undefined
	mkdirSync(dirname(journal), { recursive: true })
	mkdirSync(dirname(errors), { recursive: true })
	if (status)
		writeFileSync(`${journal}.status-before.txt`, readGitStatus(childPlacement.cwd, statusEnv))
	const journalFd = openSync(journal, 'w')
	const errorsFd = openSync(errors, 'w')
	rmSync(`${journal}.pid`, { force: true })
	if (launch.detached) rmSync(`${journal}.summary.json`, { force: true })
	const started = Date.now()
	const launched = launch.detached
		? startCommand(launch.command, launch.args, journalFd, errorsFd, childPlacement)
		: startAttachedCommand(launch.command, launch.args, journalFd, childPlacement)
	const child = 'error' in launched ? undefined : launched
	const mirror =
		!launch.detached && child !== undefined
			? new ErrorsMirror(child.stderr, errorsFd, journal, launch.watch === undefined)
			: undefined
	const watcher =
		!launch.detached && child !== undefined
			? startWatcher(launch.watch, journal, errors)
			: undefined
	if (child?.pid !== undefined) {
		writeFileSync(`${journal}.pid`, `${child.pid}\n`)
		console.log(JSON.stringify({ pid: child.pid, journal, errors }))
	}
	// The ended controller aborts only when the cap found the command still running, so whether it
	// aborted is whether the cap ended the run.
	const ended = new AbortController()
	const deadline =
		child === undefined || capMilliseconds === undefined
			? undefined
			: AbortSignal.timeout(capMilliseconds)
	deadline?.addEventListener(
		'abort',
		() => {
			if (child === undefined) return
			endRunning(child, ended)
			if (ended.signal.aborted) releaseErrors(child, ERRORS_DRAIN_MS)
		},
		{ once: true },
	)
	const exit = 'error' in launched ? launched : await waitForExit(launched)
	mirror?.finish()
	const capped = ended.signal.aborted
	closeSync(journalFd)
	closeSync(errorsFd)
	const durationMs = Date.now() - started
	const summary = JSON.stringify({
		pid: child?.pid,
		exit: exit.error === undefined ? exit.code : 127,
		signal: exit.signal,
		capped,
		durationMs,
		journal,
		errors,
		error: exit.error,
	})
	writeClosing({
		journal,
		errors,
		summary: launch.detached ? `${summary}\n` : undefined,
		status: status ? readGitStatus(childPlacement.cwd, statusEnv) : undefined,
		trailer: `${exit.error === undefined ? '' : `launch: the command could not start: ${exit.error}\n`}\nexit=${exit.error === undefined ? (exit.code ?? 'null') : '127'} signal=${exit.signal ?? 'none'} capped=${capped} duration_ms=${durationMs}\n`,
	})
	await finishWatcher(watcher)
	const postBoard = readBoardAlerts(boardRoot, boardReader)
	for (const alert of postBoard.alerts) {
		console.error(renderBoardAlert(alert))
	}
	console.log(summary)
	if (exit.error !== undefined) return 127
	return capped ? 124 : (exit.code ?? 1)
}

/**
 * Starts a launch outside this process's tree and waits for it to start its command.
 *
 * @remarks
 * The procedure is platform-defined: WMI's `Win32_Process` `Create` method is the detach that
 * `.agents/platforms/windows.md` records, and no other platform page records one. The record is
 * removed again on every refusal after it is written. The launcher writes `<journal>.launcher.pid`
 * itself; this caller only reads it.
 *
 * @param handoff - The validated record, its paths absolute.
 * @param platform - The host platform, `process.platform` in a run.
 * @param budget - The longest confirmation wait in milliseconds. Default: {@link HANDOFF_MS}.
 * @returns 0 when the command started or recorded that it could not; 69 on a host other than
 * Windows; 75 when a live launcher holds the journal, when PowerShell or `Create` fails or outlasts
 * {@link POWERSHELL_MS}, when the launcher refuses the record, or when the confirmation wait ends.
 */
export async function runDetach(
	handoff: Handoff,
	platform: string,
	budget = HANDOFF_MS,
): Promise<number> {
	const { journal, errors } = handoff
	if (platform !== 'win32') {
		console.error(
			`launch: --detach has no proven procedure on ${JSON.stringify(platform)}; .agents/platforms/posix.md § Processes records none, so run the command attached and keep the session in its turn`,
		)
		return 69
	}
	const detachEnv = buildEnvironment(process.env, handoff.variables)
	const detachSession = readEnvVariable(detachEnv, SESSION_VARIABLE)
	const preBoard = readBoardAlerts(resolveBoardRoot(detachEnv), {
		...(detachSession === undefined ? {} : { session: detachSession }),
		cwd: handoff.cwd,
	})
	for (const alert of preBoard.alerts) {
		console.error(renderBoardAlert(alert))
	}
	if (preBoard.stop !== undefined) {
		console.error(
			`launch: refused by active board stop sequence=${String(preBoard.stop.sequence)} sender=${JSON.stringify(sanitizeStreamLine(preBoard.stop.sender))} text=${JSON.stringify(sanitizeStreamLine(preBoard.stop.text ?? ''))}`,
		)
		return 75
	}
	const launcherFile = `${journal}.launcher.pid`
	const earlier = readPid(launcherFile)
	if (earlier !== undefined && readRunning(earlier)) {
		console.error(
			`launch: the launcher ${String(earlier)} that ${JSON.stringify(launcherFile)} names still runs; stop its command through ${JSON.stringify(`${journal}.pid`)}, or name another journal`,
		)
		return 75
	}
	mkdirSync(dirname(journal), { recursive: true })
	mkdirSync(dirname(errors), { recursive: true })
	const record = `${journal}${HANDOFF_SUFFIX}`
	const refused = `${record}${REFUSED_SUFFIX}`
	for (const stale of [launcherFile, `${journal}.pid`, errors, refused]) {
		rmSync(stale, { force: true })
	}
	writeFileSync(record, JSON.stringify(handoff))
	const line = renderCommandLine([process.execPath, import.meta.filename, '--handoff', record])
	const result = runPowerShell(
		DETACH_COMMAND,
		{ [LINE_VARIABLE]: line, [DIRECTORY_VARIABLE]: handoff.cwd },
		POWERSHELL_MS,
	)
	const creation = result.status === 0 ? parseCreation(result.stdout) : undefined
	if (creation === undefined || creation.code !== 0 || creation.pid === undefined) {
		rmSync(record, { force: true })
		console.error(
			result.timedOut
				? `launch: PowerShell did not answer Win32_Process Create within ${String(POWERSHELL_MS)} ms and was ended; a launcher it started might be running. Read \`${journal}.launcher.pid\` and the errors file before you rerun, or run the command attached and keep the session in its turn`
				: creation === undefined
					? `launch: PowerShell could not run Win32_Process Create (exit ${String(result.status)}): ${JSON.stringify(result.stderr.trim().slice(0, 400))}; nothing started. Read that message, fix its cause, and rerun, or run the command attached and keep the session in its turn`
					: `launch: Win32_Process Create returned ReturnValue ${String(creation.code)}; nothing started. Read that return value in the WMI documentation of Create, fix its cause, such as a working directory that does not exist, and rerun, or run the command attached and keep the session in its turn`,
		)
		return 75
	}
	const confirmation = await waitForConfirmation(journal, errors, budget).catch(() => undefined)
	if (confirmation?.refusal !== undefined) {
		rmSync(refused, { force: true })
		rmSync(record, { force: true })
		console.error(
			`launch: the detached launcher ${String(creation.pid)} refused the handoff and ran nothing: ${confirmation.refusal}. Fix that cause and rerun`,
		)
		return 75
	}
	if (confirmation === undefined) {
		const killed = killLauncher(creation.pid, record, POWERSHELL_MS)
		const consumed = !existsSync(record)
		rmSync(record, { force: true })
		console.error(
			`launch: the detached launcher ${String(creation.pid)} wrote neither ${JSON.stringify(`${journal}.pid`)} nor an exit= line within ${String(budget)} ms; ${killed ? 'its tree was killed' : `its command line does not name ${JSON.stringify(record)} or cannot be read, so ${String(creation.pid)} was left alive`}; ${consumed ? 'it had read the handoff record' : 'it never read the handoff record'}. Read ${JSON.stringify(errors)} and ${JSON.stringify(launcherFile)}, then rerun`,
		)
		return 75
	}
	console.log(JSON.stringify({ launcher: creation.pid, pid: confirmation.pid, journal, errors }))
	return 0
}

/**
 * Refuses a handoff record and tells the waiting caller why.
 *
 * @remarks
 * The detached launcher's standard error reaches no reader, so the reason also goes to
 * `<record>.refused`, which the caller's confirmation wait reads. A directory that refuses the write
 * leaves the caller to its timeout.
 *
 * @param path - The record.
 * @param reason - The one-line reason.
 * @returns 75.
 */
export function refuseHandoff(path: string, reason: string): number {
	console.error(`launch: ${reason}`)
	try {
		writeFileSync(`${path}${REFUSED_SUFFIX}`, `${reason}\n`)
	} catch {}
	return 75
}

/**
 * Runs the launch a handoff record names: writes `<journal>.launcher.pid`, deletes the record, then
 * starts the command.
 *
 * @param path - The record, which must end in {@link HANDOFF_SUFFIX}.
 * @returns The launch's code; 75 when the path does not end in {@link HANDOFF_SUFFIX}, which writes
 * nothing, and when the record is missing or malformed or its launcher pid file or deletion fails,
 * which writes `<record>.refused`; in each case nothing runs and no journal is created.
 */
export async function runHandoff(path: string): Promise<number> {
	if (!path.endsWith(HANDOFF_SUFFIX)) {
		console.error(
			`launch: --handoff takes the <journal>${HANDOFF_SUFFIX} record that --detach writes, not ${JSON.stringify(path)}; nothing ran`,
		)
		return 75
	}
	const text = readHandoffText(path)
	if (text === undefined) {
		return refuseHandoff(
			path,
			`the handoff record ${JSON.stringify(path)} cannot be read; --detach writes it and its launcher reads it once, so start the run again with --detach; nothing ran`,
		)
	}
	const handoff = parseHandoff(text)
	if (handoff === undefined) {
		return refuseHandoff(
			path,
			`${JSON.stringify(path)} is not a handoff record: it must hold ${HANDOFF_KEYS.join(', ')} (optional claudeAuth), with absolute paths, no secret variables, and a cap above 0; nothing ran`,
		)
	}
	const mergedEnv = buildEnvironment(process.env, handoff.variables)
	const authMode: ClaudeAuthMode = handoff.claudeAuth ?? 'subscription'
	const authCheck = applyClaudeAuthEnvironment(mergedEnv, authMode)
	if (!authCheck.ok) {
		return refuseHandoff(path, `${authCheck.error}; nothing ran`)
	}
	try {
		writeFileSync(`${handoff.journal}.launcher.pid`, `${process.pid}\n`)
		rmSync(path)
	} catch (error) {
		return refuseHandoff(
			path,
			`the handoff record ${JSON.stringify(path)} cannot be deleted or its launcher pid file written (${error instanceof Error ? error.message : String(error)}); nothing ran`,
		)
	}
	const [command = '', ...args] = handoff.command
	return runLaunch({
		command,
		args,
		journal: handoff.journal,
		errors: handoff.errors,
		cap: handoff.cap,
		status: handoff.status,
		placement: { cwd: handoff.cwd, env: mergedEnv },
		detached: true,
		claudeAuth: authMode,
	})
}

/**
 * Reads a handoff record's text.
 *
 * @param path - The record.
 * @returns The text, or undefined when the file cannot be read.
 */
export function readHandoffText(path: string): string | undefined {
	try {
		return readFileSync(path, 'utf8')
	} catch {
		return undefined
	}
}

/**
 * Parses a handoff record's text.
 *
 * @param text - The record's text.
 * @returns The record, or undefined when the text is not JSON or fails {@link isHandoff}.
 */
export function parseHandoff(text: string): Handoff | undefined {
	try {
		const parsed: unknown = JSON.parse(text)
		return isHandoff(parsed) ? parsed : undefined
	} catch {
		return undefined
	}
}

/**
 * Runs the launcher on its arguments.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code the opening comment names.
 */
export async function main(argv: readonly string[]): Promise<number> {
	const separator = argv.indexOf('--')
	const parsed = parseArguments(separator === -1 ? argv : argv.slice(0, separator))
	if (!parsed.success) {
		console.error(`launch: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	if (typeof values.handoff === 'string') {
		const others = Object.keys(values).filter(
			(name) => name !== 'handoff' && values[name] !== undefined,
		)
		if (separator !== -1 || others.length > 0) {
			console.error(
				`launch: --handoff takes no other flag and no \`--\`, not ${[...others.map((name) => `--${name}`), ...(separator === -1 ? [] : ['--'])].join(' ')}; ${USAGE}`,
			)
			return 64
		}
		return runHandoff(values.handoff)
	}
	const journal = typeof values.journal === 'string' ? values.journal : undefined
	const errors = typeof values.errors === 'string' ? values.errors : undefined
	const text = typeof values.cap === 'string' ? values.cap : '0'
	const cap = Number(text)
	const [command, ...args] = separator === -1 ? [] : argv.slice(separator + 1)
	if (
		separator === -1 ||
		journal === undefined ||
		errors === undefined ||
		command === undefined ||
		command === ''
	) {
		console.error(USAGE)
		return 64
	}
	if (matchesSameFile(journal, errors, process.platform)) {
		console.error(`launch: --journal and --errors name the same file; ${USAGE}`)
		return 64
	}
	if (text === '' || !Number.isFinite(cap) || cap < 0 || cap > MAX_CAP_SECONDS) {
		console.error(
			`launch: --cap takes a number of seconds from 0 to ${String(MAX_CAP_SECONDS)} (0 for none), not ${JSON.stringify(text)}; ${USAGE}`,
		)
		return 64
	}
	const status = values.status === true
	const watchMode = typeof values.watch === 'string' ? values.watch : undefined
	if (watchMode !== undefined && !WATCH_MODES.includes(watchMode)) {
		console.error(
			`launch: --watch takes one of ${WATCH_MODES.join(', ')}, not ${JSON.stringify(watchMode)}; ${USAGE}`,
		)
		return 64
	}
	const rawAuth = typeof values['claude-auth'] === 'string' ? values['claude-auth'] : undefined
	if (rawAuth !== undefined && !isClaudeAuthMode(rawAuth)) {
		console.error(
			`launch: --claude-auth takes one of ${CLAUDE_AUTH_MODES.join(', ')}, not ${JSON.stringify(rawAuth)}; ${USAGE}`,
		)
		return 64
	}
	const claudeAuth: ClaudeAuthMode =
		rawAuth !== undefined && isClaudeAuthMode(rawAuth) ? rawAuth : 'subscription'
	if (claudeAuth === 'api') {
		if (!isClaudeCommand(command)) {
			console.error(
				`launch: --claude-auth api requires a claude command, not ${JSON.stringify(command)}; ${USAGE}`,
			)
			return 64
		}
		if (!hasMaxBudgetUsd(args)) {
			console.error(
				`launch: --claude-auth api requires a positive --max-budget-usd in the claude arguments; ${USAGE}`,
			)
			return 64
		}
	}
	const names =
		typeof values.env === 'object'
			? values.env.flatMap((name) => (typeof name === 'string' ? [name] : []))
			: []
	if (values.detach !== true) {
		if (names.length > 0) {
			console.error(`launch: --env belongs to --detach, which hands the variable over; ${USAGE}`)
			return 64
		}
		const authCheck = applyClaudeAuthEnvironment(process.env, claudeAuth)
		if (!authCheck.ok) {
			console.error(`launch: ${authCheck.error}; ${USAGE}`)
			return 64
		}
		return runLaunch({
			command,
			args,
			journal,
			errors,
			cap,
			status,
			placement: { cwd: undefined, env: undefined },
			detached: false,
			claudeAuth,
			...(watchMode === undefined ? {} : { watch: watchMode }),
		})
	}
	if (watchMode !== undefined) {
		console.error(`launch: --watch cannot pair with --detach; run watch.ts beside it; ${USAGE}`)
		return 64
	}
	if (cap === 0) {
		console.error(
			`launch: --detach takes --cap above 0, because no session watches a detached run; ${USAGE}`,
		)
		return 64
	}
	const malformed = names.filter((name) => name === '' || name.includes('='))
	const forbidden = names.filter(
		(name) => !malformed.includes(name) && isClaudeSecretVariable(name),
	)
	if (forbidden.length > 0) {
		console.error(
			`launch: --env refuses secret variables (${forbidden.map((name) => JSON.stringify(name)).join(', ')}); detached --claude-auth api reads ${ORKESTREL_ANTHROPIC_API_KEY_VARIABLE} from the launcher environment; ${USAGE}`,
		)
		return 64
	}
	const unset = names.filter((name) => !malformed.includes(name) && process.env[name] === undefined)
	if (malformed.length > 0 || unset.length > 0) {
		console.error(
			`launch: --env takes the name of a variable this process sets, and a name holds no \`=\`; ${[...malformed.map((name) => `${JSON.stringify(name)} is no name`), ...unset.map((name) => `${JSON.stringify(name)} is unset`)].join(', ')}; ${USAGE}`,
		)
		return 64
	}
	const lane = process.env[LANE_VARIABLE] ?? ''
	if (lane !== '') {
		console.error(
			`launch: --detach refuses a run inside the lane ticket ${JSON.stringify(lane)} (${LANE_VARIABLE} is set): a detached run takes no ticket, so start it from the session, outside lane.ts`,
		)
		return 64
	}
	return runDetach(
		{
			command: [command, ...args],
			cwd: process.cwd(),
			cap,
			status,
			journal: resolve(journal),
			errors: resolve(errors),
			variables: collectVariables(
				[...names, SESSION_VARIABLE, ROLE_VARIABLE, 'ORKESTREL_BOARD_ROOT'],
				process.env,
			),
			...(rawAuth === undefined ? {} : { claudeAuth }),
		},
		process.platform,
	)
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	main(process.argv.slice(2))
		.then((code) => {
			process.exitCode = code
		})
		.catch((error: unknown) => {
			console.error(`launch: ${error instanceof Error ? error.message : String(error)}`)
			process.exitCode = 1
		})
}
