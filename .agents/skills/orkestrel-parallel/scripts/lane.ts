// Run process-running commands on this host in one heavy lane and several light lanes, in arrival
// order, across every checkout and shell of one user account. Run from the checkout root:
//   node .agents/skills/orkestrel-parallel/scripts/lane.ts --label NAME --journal PATH --errors PATH --cap SECONDS [--root DIR] [--solo] [--watch MODE] -- COMMAND [ARGS...]
//   node .agents/skills/orkestrel-parallel/scripts/lane.ts --status [--root DIR] [--json]
//   node .agents/skills/orkestrel-parallel/scripts/lane.ts --history [--root DIR] [--cwd DIR | --all] [--json]
// A run takes a ticket, waits for its turn, runs the command through the dispatch skill's `launch`
// script, reads the process tree, and releases. The launcher owns the cap, the journal, and the
// errors file; its stdout lines pass through verbatim, attached runs mirror sanitized child stderr
// lines live to stderr (`--watch MODE` forwards to the launcher), and the cap must be above 0. The launcher and
// the command read `ORKESTREL_LANE` set to the run's label, so the launcher's `--detach` refuses a
// run inside a ticket; a detached run takes no ticket, and
// `.agents/skills/orkestrel-dispatch/references/launch.md` § Launch ownership states which runs to
// detach. The script reads
// its flags before the first bare `--` with `parseArgs` in strict mode, and passes every argument
// after it to the command. The three forms are three operation modes, so `--status` or `--history`
// with a run's flag (`--solo` and `--watch` included) or a bare `--` is refused, `--status` with
// `--history`, `--cwd`, or `--all` is refused, `--cwd` with `--all` is refused, and `--json` belongs
// to the two read modes alone. A run therefore cannot ask the launcher for its own `--status` files.
// Lanes: a ticket is heavy unless its arrival reads it light, and the reading is frozen in the
// ticket. A heavy ticket holds when it is the earliest live non-light ticket; a `--solo` ticket is
// heavy and also waits out every earlier light ticket. A light ticket holds when every earlier light
// ticket that the directory rule does not block holds, no earlier `--solo` ticket is live, and the
// earlier light tickets' summed peaks with its own fit `slots` and each budget; the earliest light
// ticket always fits. A light holder runs at below-normal priority, and its holder ends it and exits
// 69 when a sample taken before the launcher exits passes the memory or process threshold; a sample
// after the exit ends nothing, and on Windows reads no member created after it.
// Directories: a run of the falsify skill's `mutate` script, `--restore` included, publishes
// `edits` in its ticket, because it edits source in its working directory. Every ticket also waits
// on the nearest earlier ticket that carries `edits` and shares its working directory, and a ticket
// that carries `edits` also waits on the nearest earlier ticket of its working directory in either
// lane, and on an earlier ticket it cannot read. That last wait is the lane's existing refusal,
// because a ticket's endpoint token lives in its record, so a mutation exits 75 on any unreadable
// earlier ticket, one a writer has not finished included. Two directories share source when their
// real paths, as the file system stores them, are equal or one sits inside the other. Every wait
// names an earlier ticket, so no cycle of waits forms, and each process derives from the earlier
// tickets alone which light tickets the rule blocks.
// Light reading: `<root>/limits.json` holds `slots`, the `budget` and the per-run `threshold`; while
// it is absent, invalid, or exceeds a budget, or on a host other than Windows and Linux, every ticket is heavy, no
// sampler runs, and no record is written. Otherwise each Windows run starts one PowerShell sampler at
// arrival, which readies while the ticket waits, with no timer until its first sample, and exits when
// its stdin closes; a Linux run reads the process table at `/proc` inside the lane process, each
// sample a `stat` read per entry for its parent, group, and CPU time and a `status` read per member
// for its `VmRSS`, and its tree is the launcher's process group with every process a parent link
// reaches from it. The holder starts its command after the sampler readies, or unmeasured after
// `READY_MS` passes, samples the tree through the command's first second, back to back on Windows and
// every `BURST_MS` on Linux, and once a second after, and reads the handover through one more sample.
// On Windows, when that sample lists a member or no sampler answers, the handover reads, kills, and
// reads again through fresh snapshots, each a second PowerShell; on Linux the handover reads the
// launcher's group, as an unmeasured run's does. The
// holder writes one record per run under `<root>/history/<key>/`, keyed by the working directory and
// the command, keeping the latest runs. A record that opens a key prunes the history after the
// release, keeping only the keys written inside `HISTORY_AGE_MS` (7 days), and of those at most the
// `HISTORY_KEYS` (2048) written last; a
// name it cannot list or remove stays, one stderr line names it, and the exit stays the run's. The
// command's kind seeds the reading: a format check, a lint check, a type check, and a scoped test run
// read light until a record breaches; a full suite, a run of several projects, an install, a
// pack-and-install suite, a release chain, a journey, a study, a capture, and a live-service run read
// heavy; `npx` and a package manager's `exec`, `x`, or `dlx` verb read as the tool they run; any other
// command reads light only when its latest runs each sit inside the threshold, none capped and none
// ending 69 or 70. A `mutate` run, `--restore` included, reads heavy whatever its wrapped command
// seeds or its records hold, so the light threshold never ends it between its edit and its restore;
// its key leaves out its edits file.
// Records: a record holds the run's duration, CPU time, peaks, and exit code, and from 0.0.154 on its
// queue wait (`waited`), the command, the working directory, the command's family, the basis that
// classified its ticket, the commit its checkout's `HEAD` names, and the progress file the run wrote.
// A reading takes only the records written inside `HISTORY_AGE_MS`. A record is clean when it
// breaches nothing, exits 0, and sampled at least one process. A key reads `breach` when one of its
// latest `RECENT_RUNS` records breaches, `proven` when that many are clean, and `unproven` otherwise;
// an exit of 1 or 127 breaches nothing and proves nothing. A ticket's basis is the first that applies:
// `solo`; `edits` for a `mutate` run; `heavy` for a heavy seed; `breach`; `records`, light at its
// records' peak, for a proven key; `family`, light at the family's peak, for a light seed whose family
// is proven; `threshold`, light at the threshold, for any other light seed; and `unproven`, heavy. A
// family names the tool and its mode, such as `npm:run:check` or `vitest:run:skills:files`; each record
// is also written under `<root>/families/<key>/`, keyed by the working directory and the family, and
// that directory is pruned as the history is.
// Arrival: before it waits, a run prints one stderr line, `lane: arrived LABEL lane=LANE basis=BASIS
// medianMs=MS`, where `MS` is the median duration of its key's fresh records, or `none` when no
// record is fresh or no limits apply; the holder's record names how long the ticket waited.
// Progress: when the run's environment names no `ORKESTREL_PROGRESS_FILE` and the working directory
// sits in a git checkout whose `.gitignore` ignores `tmp` and whose Vite configuration names
// `createProgressPlugin`, the launcher reads that variable set to
// `tmp/runs/lane-<started>-<token>.jsonl` under the checkout; the lane creates neither the directory
// nor the file. A variable the caller set passes through unchanged. The record names the file when it
// exists, and after an injected run the lane removes the `tmp/runs/lane-*.jsonl` files older than
// `HISTORY_AGE_MS` or past the newest `PROGRESS_FILES` (128), and no other file.
// `--history` prints each history key whose fresh records name the working directory, or `--cwd DIR`,
// or every key with `--all`: its lane and basis read against the live limits, its run count, its
// latest and median duration, its latest wait, its peaks, its exit code, its age, its commit, and its
// progress file, slowest median first, and counts as unidentified the keys whose fresh records name no
// working directory. It writes nothing and creates no root; an absent root or history reads as empty.
// `--status` prints each ticket in arrival order with its label, `live`, `dead`, or `unread`, its
// lane, `edits` for a `mutate` run, and `holding` for a holder, and names the heavy holder and every
// light holder. It writes nothing, removes nothing, and creates no root; an absent root reads as an
// empty queue. The root is `.orkestrel/lane` under the account's home directory, read from the
// account record and never from an environment variable; `--root DIR` is for a proof. Bench execs
// stay outside the lane, because the host bound counts process-running commands.
// Board: at arrival, release, `--status`, and `--history`, the lane reads active urgent entries from
// `<dirname(root)>/board` (`~/.orkestrel/board` by default) and prints each matching alert as
// `lane: alert sequence=N ...` to stderr, matching `--history --cwd DIR` against `DIR` and other
// modes against `process.cwd()`. Any missing, symlinked, or unreadable board or malformed record
// fails open with zero alerts, and board alerts alter neither stdout nor the exit code.
// Exit: the launcher's code (the command's code, 124 when capped, 127 when the command could not
// start); 1 when a signal ended the launcher; 64 on usage; 69 when a light run passed its threshold
// and its holder ended it; 75 when the lane refused before the command ran; 70 when the command ran
// and its tree still reads as present, or its ticket could not be removed. `--status` and `--history`
// exit 0 on a read and 75 when the root or the history cannot be listed. A command that itself exits 64, 69, 70, or 75 reads
// like the lane's own code.
// Protocol: a process listens on an endpoint named by a random token, writes the complete ticket to
// `<token>.stage`, and hard-links that file to `<sequence>.ticket`, which publishes it in one step.
// A waiter parks on the `close` of each earlier ticket's endpoint it waits on with no timer, and a
// refused connect means that owner is gone. A waiter on a stage file writes one byte, and a published
// owner closes that connection, because a connection its synchronous allocation left unaccepted
// would otherwise stay parked on a process that waits behind it. A light waiter writes `h` to an
// earlier light ticket that did not hold yet, and that owner closes the connection when it holds,
// so the waiter decides again; a byte that reaches an owner that is releasing parks until it ends.
// The protocol stays 1: the `light`, `solo`, and `edits` ticket fields are optional, a ticket
// without them reads as heavy, and a process of the first release holds only as the earliest ticket.
// Limits:
// - Process-identifier reuse, Windows. A row is matched by id and creation date, bounded by a clock
//   comparison, so a reuse of an exited seed's id inside the clock allowance can misattribute a row.
//   Only the holder kills, and only inside its own bounds.
// - Process-identifier reuse, other hosts. A group id cannot be reused while the group has a member.
//   An empty group's id can be reused by a later group leader, so a reclaimer might refuse on a stale
//   run record. It never kills on one. A breach signals the launcher's group by the launcher's id,
//   which the host keeps while the lane has not reaped the launcher. It signals any other group, and
//   a member by its id, only after a read of the process table shows that member with the start
//   ticks recorded for it. These reuses pass that check, and each needs the id space to wrap inside
//   its window: an id given to another process inside the `CLOCK_TICK_MS` tick of the recorded
//   start; an id given to another process between that read and the signal; and a parent id given
//   to another process inside one reading, whose children then read as the member's. A reading also
//   selects every member of a group the breach stopped, whose id the host holds while a stopped
//   member lives; it reads another process there only after every member is killed from outside
//   the lane and the id goes to another group inside one reading, a reuse of the second kind. On
//   the Linux container measured 2026-11-16, `pid_max` is 32,768 and Node started 366 processes a
//   second.
// - A descendant that detached itself. A process that left the group, a run started through the WMI
//   detach of `.agents/platforms/windows.md`, and a Windows descendant whose parent exited before the
//   reading and is no recorded seed are all outside every reading. A background child of a `bash`
//   command can be that case, so pass a command directly rather than through `bash -c`. "No surviving
//   process tree" means the group, or the parent-link closure, and no more.
//   A Linux census counts a process that left the group while its parent is a member, such as a
//   browser a test runner starts. A breach sends `SIGSTOP` to the launcher's group and to the group
//   of every counted member, reads the table again while each parent still lives, sends `SIGSTOP`
//   to the group of every process a parent link then reaches from a counted member or from any
//   member of a stopped group, and repeats until a reading adds no group or `KILL_BUDGET` readings
//   have run. It then sends `SIGKILL` to every group and member it collected, the launcher's group
//   last. These cases stay outside that kill: a process outside every stopped group whose parent
//   exited before a reading could link it, such as a daemon that forks twice, which reads as a
//   child of the host's init in a group and a session of its own; a process started after the last
//   reading when the budget ended the readings, which a tree that keeps starting detached processes
//   produces; a member the lane's account may not signal; and a member the host hides from
//   `/proc`. A lane that ends between the stop and the kill leaves its tree stopped, and arrivals
//   exit 75 until a person ends that tree. The handover reading reads the group alone, so
//   a process outside the group that outlives a run that ended without a breach stays outside it.
// - An owner ended alone mid-run. No event reports a foreign tree's end. Arrivals exit 75 until that
//   tree is gone, and the next arrival then reclaims.
// - An owner ended between the run record and the launcher id. The tree cannot be identified. Arrivals
//   exit 75 until a person deletes the named files. An owner ended between the launcher id and the
//   command id leaves the command as no seed, so its tree reads through the launcher alone.
// - A dead light holder with a live tree. Light arrivals exit 75 until that tree is gone. A heavy
//   arrival passes it, unless the directory rule points the arrival at it; that arrival waits on it,
//   then exits 75 while its tree lives.
// - Sampling. A process that lives between two samples goes uncounted, the CPU time of a member that
//   exits between samples is lost, and disk input and output are not measured. A command that ends
//   before one process query answers, about 140 ms on the Windows host measured 2026-11-12, can
//   record zero, so it counts nothing until a later run is read; a Linux census of 142 processes read
//   in 1 to 3 ms on the Linux container measured 2026-11-16.
// - Linux readings. The census counts CPU time in ticks of `CLOCK_TICK_MS`, the `USER_HZ` of x86 and
//   arm64, so a kernel with another `USER_HZ` misreads cores. It sums `VmRSS`, which counts a shared
//   page once per member that maps it, so a Linux tree reads above the private bytes Windows sums, and
//   a `limits.json` carries figures measured on its own host.
// - Transition. A process of an earlier release reads no `edits` field: it does not wait on a mutation
//   of its directory, a `mutate` run it carries publishes no `edits`, so the directory rule cannot see
//   that run, and as a light ticket it counts a directory-blocked light ticket of this release as one
//   that has not held, so it queues behind it. Every checkout on an earlier `@orkestrel/scaffold`
//   keeps starting such processes on the shared root until that checkout adopts this release, so the
//   bound is the last adoption, not one process's exit. A mutation of this release does wait on an
//   earlier ticket of its directory, whichever release wrote it. A Linux process of 0.0.138 or earlier
//   reads no limits, so its ticket is heavy and its run writes no record; it waits on the earlier
//   heavy tickets and passes the light ones, as a heavy ticket of this release does, so both releases
//   share one queue on one root.
// - Heavy throughput. A heavy ticket that the directory rule blocks still keeps every later heavy
//   ticket out, from every directory, because passing it would let two heavy tickets hold at once.
// - Light budget. A light ticket that the directory rule blocks is not one later light tickets wait to
//   hold, but its footprint still counts in their budget sums and their slot count. Where the per-run
//   threshold is over the budget, as in the live `limits.json` of 2026-11-12, one blocked ticket with
//   fewer than `RECENT_RUNS` records fills the budget, so every later light ticket on the host queues
//   until the mutation ends and that ticket has run and left. The count stays, because leaving the ticket out and
//   counting later holders when it unblocks would race two processes on one budget.
// - The ready wait. A holder waits for its sampler before it writes its run record and signals that
//   it holds, so later light tickets count it as one that has not held for up to `READY_MS` when its
//   sampler never reports ready.
// - The idle sampler. Each queued measured Windows ticket keeps its PowerShell sampler from arrival,
//   about 75 MB of private memory after it readies on the Windows host measured 2026-11-13, and no budget
//   counts that memory, so a long queue of measured tickets costs that much per ticket. A Linux
//   census starts no process.
// - A prune beside a write. A holder that writes a record to an existing key that is past a bound can
//   lose that record to another holder's prune, which removes the key with the record in it.
// - An unreaped member. A group reads as ended when two readings of the process table at `/proc`,
//   one after the other, show the same threads of its members and every one exited (`Z` or `X`),
//   whether or not the host's init has reaped them; a member whose main thread exited while another
//   thread runs reads as present. An empty reading reads as present, and so does any reading that
//   cannot list the table, a member's threads, or an entry's `stat` for a reason other than the
//   entry being gone. Three cases are outside the reading: a process that joins the group from
//   outside it through `setpgid` during the second listing; a chain of members that each fork,
//   exit, and are reaped between the listing and the read, in both readings; and a member the host
//   hides from `/proc` entirely (`hidepid=2`). On a host without that table, a killed member its
//   parent has not reaped keeps reading as present, and the lane exits 70 and stays held.
// - Listing completeness. No probe proves that a listing returns every stable entry. The design takes
//   it from the documented directory-read contract.
// - Queue scope. The queue is one per user account per host. A wiped root, a second account, or a
//   `--root` outside a proof gives a second queue that does not see the first.
// - A denied root. A sandbox that refuses the root or the endpoint exits 75; no sandboxed bench exec
//   has run this script.
// - Linux. The socket file, the process group, and the zombie reading were read on a Linux container
//   on 2026-11-14 (Node 22.23.5, an init that does not reap as a child ends), the census and the
//   light lanes on 2026-11-16 (4 CPUs), and the breach kill's group stop, its fixpoint readings,
//   and its kill order on the same container on 2026-11-16; the handling of a signal the lane
//   process receives is unread on Linux.
// Migration stop: a second queue does not see the first, so while a host's sessions run another
// serializer, no caller moves. After a scaffold release carries this script and no command runs on the
// host, move every caller in one step and delete the serializer this replaces.
import type { ParseArgsOptionsConfig } from 'node:util'
import type { ChildProcess } from 'node:child_process'
import type { Server, Socket } from 'node:net'
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import {
	existsSync,
	linkSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync,
} from 'node:fs'
import { connect, createServer } from 'node:net'
import { constants, hostname, setPriority, userInfo } from 'node:os'
import { basename, dirname, extname, join, resolve as resolvePath, sep } from 'node:path'
import { createInterface } from 'node:readline'
import { setImmediate as yieldTurn, setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs, stripVTControlCharacters } from 'node:util'

/** Holds the protocol version a ticket carries, so a process refuses a ticket it cannot read. */
export const PROTOCOL = 1

/** Holds the variable the launcher's environment carries the run's label in, which the launcher's `--detach` refuses. */
export const LANE_VARIABLE = 'ORKESTREL_LANE'

/** Lists the flags only a run reads, which `--status` refuses, by the name `parseArgs` reads them under. */
export const RUN_OPTIONS: readonly string[] = ['label', 'journal', 'errors', 'cap', 'solo', 'watch']

/** Lists the live journal watch modes admitted by `--watch`. */
export const WATCH_MODES: readonly string[] = Object.freeze(['claude', 'cursor', 'codex', 'text'])

/** Holds the usage line printed on a usage refusal. */
export const USAGE =
	'usage: lane.ts --label NAME --journal PATH --errors PATH --cap SECONDS [--root DIR] [--solo] [--watch MODE] -- COMMAND [ARGS...] | lane.ts --status [--root DIR] [--json] | lane.ts --history [--root DIR] [--cwd DIR | --all] [--json]; the journal and the errors file differ, and the cap is a number of seconds above 0 up to 2147483'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	label: Object.freeze({ type: 'string' }),
	journal: Object.freeze({ type: 'string' }),
	errors: Object.freeze({ type: 'string' }),
	cap: Object.freeze({ type: 'string' }),
	root: Object.freeze({ type: 'string' }),
	status: Object.freeze({ type: 'boolean' }),
	history: Object.freeze({ type: 'boolean' }),
	cwd: Object.freeze({ type: 'string' }),
	all: Object.freeze({ type: 'boolean' }),
	json: Object.freeze({ type: 'boolean' }),
	solo: Object.freeze({ type: 'boolean' }),
	watch: Object.freeze({ type: 'string' }),
})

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

/** Holds the longest cap in whole seconds, equal to the limit of the sibling launcher. */
export const MAX_CAP_SECONDS = 2_147_483

/** Holds the digit count of a ticket name, which keeps a directory listing readable in order. */
export const SEQUENCE_WIDTH = 12

/** Holds the byte a light waiter writes to an earlier light ticket that does not hold yet. */
export const HOLD_BYTE = 'h'

/** Holds the name ending of a stage file. */
export const STAGE_SUFFIX = '.stage'

/** Holds the name ending of a ticket. */
export const TICKET_SUFFIX = '.ticket'

/** Holds the name ending of a run record. */
export const RUN_SUFFIX = '.run'

/** Holds the name ending of a token's socket file on a host without named pipes. */
export const SOCKET_SUFFIX = '.sock'

/** Matches a token, which every endpoint name and stage file name is built from. */
export const TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u

/** Matches a ticket name and captures its sequence. */
export const TICKET_PATTERN = /^(\d+)\.ticket$/u

/** Matches one snapshot row: process id, parent id, and creation time in milliseconds. */
export const ROW_PATTERN = /^(\d+) (\d+) (\d+)$/u

/** Names the directory where a Linux host publishes its process table. */
export const PROCESS_TABLE = '/proc'

/**
 * Lists the process-table states of a member that has exited and that its parent has not reaped:
 * `Z` for a zombie, and `X` for a process the kernel is releasing.
 */
export const ENDED_STATES: readonly string[] = ['Z', 'X']

/** Lists the signals that interrupt a lane on a host that delivers them. */
export const STOP_SIGNALS: readonly NodeJS.Signals[] = ['SIGINT', 'SIGTERM', 'SIGHUP']

/**
 * Holds the clock allowance in milliseconds between `Date.now` and a process's creation date.
 *
 * @remarks
 * The allowance is one default clock tick of 15.625 ms, rounded up, in case the kernel stamps from
 * the tick.
 */
export const CLOCK_ALLOWANCE_MS = 16

/**
 * Holds the kill attempts the handover reading makes before it stays held, and the readings a Linux
 * breach kill takes toward a fixpoint.
 *
 * @remarks
 * Each attempt on Windows is a synchronous `taskkill` per member and a process snapshot. A member
 * that outlives this many forced kills is a defect a person reads rather than a wait the queue absorbs.
 * A breach kill of a Chromium launch and of a tree of 41 to 46 processes settled in 1 or 2 readings
 * of 1 to 4 ms each on the Linux container measured 2026-11-16.
 */
export const KILL_BUDGET = 5

/** Holds the pause in milliseconds after a group signal, because no event reports a group's end. */
export const KILL_PAUSE_MS = 200

/**
 * Holds the removal retries, each `rmSync` delay growing by {@link REMOVAL_DELAY_MS}.
 *
 * @remarks
 * The retries outlast a scanner holding a file.
 */
export const REMOVAL_RETRIES = 10

/** Holds the base delay in milliseconds between removal retries. */
export const REMOVAL_DELAY_MS = 100

/** Holds the PowerShell text that prints one row per process with a creation date. */
export const SNAPSHOT_COMMAND =
	"Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate | Where-Object { $_.CreationDate } | ForEach-Object { '{0} {1} {2}' -f $_.ProcessId, $_.ParentProcessId, ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() }"

/** Holds the name of the file under the root that holds the light lanes' limits. */
export const LIMITS_FILE = 'limits.json'

/** Holds the name of the directory under the root that holds each command's run records. */
export const HISTORY_DIRECTORY = 'history'

/** Holds the name ending of a run record under the history directory. */
export const OUTCOME_SUFFIX = '.json'

/** Holds the digit count of the end time that opens a record's name, which keeps a listing in time order. */
export const ENDED_WIDTH = 15

/** Holds the count of latest records the light reading takes, which is also the count each key keeps. */
export const RECENT_RUNS = 3

/** Holds the age in milliseconds past which a history key is pruned. */
export const HISTORY_AGE_MS = 7 * 24 * 60 * 60 * 1000

/** Holds the count of history keys kept, the latest by their newest record. */
export const HISTORY_KEYS = 2048

/** Holds the name of the directory under the root that holds each command family's run records. */
export const FAMILIES_DIRECTORY = 'families'

/** Holds the wire schema version carried by board messages. */
export const BOARD_PROTOCOL = 1

/** Holds the sibling directory name under the account root that stores board state. */
export const BOARD_DIRECTORY = 'board'

/** Holds the subdirectory name under the board root that stores sequenced message files. */
export const BOARD_MESSAGES_DIRECTORY = 'messages'

/** Lists the urgent board alert categories surfaced inline on lane transitions, frozen. */
export const BOARD_CATEGORIES = Object.freeze([
	'solo',
	'window',
	'withdraw',
	'hold',
	'stop',
] as const)

/** Matches a sequenced board message file name and captures its 12-digit sequence. */
export const BOARD_SEQUENCE_PATTERN = /^(\d{12})\.json$/u

/** Holds the variable that names the file a Vitest progress plugin appends a run's progress to. */
export const PROGRESS_VARIABLE = 'ORKESTREL_PROGRESS_FILE'

/** Holds the checkout-relative directory an injected progress file goes under. */
export const PROGRESS_DIRECTORY = join('tmp', 'runs')

/** Holds the count of injected progress files a prune keeps, the newest by their start time. */
export const PROGRESS_FILES = 128

/** Matches an injected progress file's name and captures its start time in epoch milliseconds. */
export const PROGRESS_FILE_PATTERN =
	/^lane-(\d{15})-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jsonl$/u

/** Lists the Vite configuration files a checkout's progress plugin is read from, in lookup order. */
export const PROGRESS_PLUGIN_FILES = Object.freeze([
	'vite.config.ts',
	'vite.config.mts',
	'vite.config.js',
	'vite.config.mjs',
] as const)

/** Matches a commit a checkout's `HEAD` or ref names: 40 lowercase hex digits. */
export const COMMIT_PATTERN = /^[0-9a-f]{40}$/u

/** Lists the shell operators that keep a `cmd /c` command from reading as the tool it names. */
export const SHELL_OPERATORS: readonly string[] = ['&&', '||', '|', '&', '>', '<', '^', ';']

/**
 * Lists the bases a ticket's classification can rest on, in the order the rules read them, frozen.
 *
 * @remarks
 * `solo`, `edits`, `heavy`, `breach`, and `unproven` run heavy; `records`, `family`, and `threshold`
 * run light at the footprint they name.
 */
export const BASES = Object.freeze([
	'solo',
	'edits',
	'heavy',
	'breach',
	'unproven',
	'threshold',
	'family',
	'records',
] as const)

/** Names the rule that classified a ticket. */
export type Basis = (typeof BASES)[number]

/** Lists the states a key's or a family's fresh records read as, frozen. */
export const HISTORY_STATES = Object.freeze(['breach', 'proven', 'unproven'] as const)

/** Names the state a key's or a family's fresh records read as. */
export type HistoryState = (typeof HISTORY_STATES)[number]

/**
 * Holds the longest wait in milliseconds for a sampler to ready before its holder starts the command
 * unmeasured.
 *
 * @remarks
 * The wait outlasts a sampler's start on a loaded host, and it bounds what a sampler that neither
 * readies nor exits costs the lane.
 */
export const READY_MS = 5000

/**
 * Holds the longest wait in milliseconds for a sampler's handover sample and for its exit after its
 * stdin closes.
 *
 * @remarks
 * A warm process query answered in about 140 ms on the Windows host measured 2026-11-12, so the wait
 * outlasts a query on a loaded host, and it bounds what a sampler that hangs after it readied costs
 * the lane at handover.
 */
export const HANDOVER_MS = 5000

/** Holds the pause in milliseconds between two samples of a holder's tree. */
export const SAMPLE_MS = 1000

/**
 * Holds the pause in milliseconds between two samples of a Linux holder's first second.
 *
 * @remarks
 * A Linux sample reads the process table inside the lane process in a few milliseconds, so a burst
 * paced back to back, as the Windows sampler's is, would hold a core for that second.
 */
export const BURST_MS = 50

/**
 * Holds the milliseconds of one clock tick in the Linux process table.
 *
 * @remarks
 * The table counts CPU time and a start time in `USER_HZ` ticks, which the kernel fixes at 100 per
 * second on x86 and arm64; Node exposes no `sysconf` to read it.
 */
export const CLOCK_TICK_MS = 10

/** Matches the boot-time line of the Linux `/proc/stat`, in whole seconds since the epoch. */
export const BOOT_PATTERN = /^btime (\d+)$/u

/** Matches the resident-memory line of a Linux `/proc/<pid>/status`, in kibibytes. */
export const RESIDENT_PATTERN = /^VmRSS:\s+(\d+) kB$/u

/** Holds the exit code of a light run its holder ended at a threshold. */
export const BREACH_CODE = 69

/** Holds the exit code of a run whose tree still reads as present at handover. */
export const HELD_CODE = 70

/** Holds the launcher's exit code at the cap. */
export const CAPPED_CODE = 124

/** Lists the words that seed a command heavy: a journey, a study, a capture, a live-service run, and a release chain. */
export const HEAVY_WORDS: readonly string[] = [
	'journey',
	'journeys',
	'study',
	'studies',
	'capture',
	'captures',
	'live',
	'prepublishonly',
]

/** Lists the package-manager verbs that seed a command heavy: an install, a full suite, and a publish. */
export const HEAVY_VERBS: readonly string[] = [
	'ci',
	'i',
	'install',
	'add',
	'update',
	'rebuild',
	'uninstall',
	'publish',
	'test',
	't',
]

/**
 * Lists the package scripts a seed reads heavy: the full suite, the aggregates that build and run
 * several projects, the pack-and-install suite, each live service's suite under the
 * `test:service:` prefix, and the benchmark run. {@link matchesHeavyName} reads an entry ending in
 * `:` as a prefix.
 */
export const HEAVY_SCRIPTS: readonly string[] = [
	'test',
	'test:src',
	'test:app',
	'test:distribution',
	'test:service:',
	'test:bench',
]

/**
 * Lists the Vitest projects a seed reads heavy: the pack-and-install project and each live
 * service's project under the `service:` prefix, which {@link matchesHeavyName} reads.
 */
export const HEAVY_PROJECTS: readonly string[] = ['distribution', 'service:']

/** Matches a browser or styles face's Vitest project, whose whole run a seed reads heavy: `src:browser`, `app:vue`, `src:styles`. */
export const BROWSER_PROJECT = /(?:^|:)(?:browser|vue|styles)$/u

/** Matches a named test file, which a Vitest seed and family read as a run of files. */
export const TEST_FILE = /\.(?:test|spec)\./u

/** Matches a Vitest mode word, which a family names; any other first operand reads as no mode. */
export const VITEST_MODE = /^[a-z]+$/u

/** Matches a dotted flag such as `--outputFile.json`, whose separate value a seed skips. */
export const DOTTED_FLAG = /^--[^=.]+\.[^=]+$/u

/** Lists the package managers whose verbs and scripts a seed reads. */
export const MANAGERS: readonly string[] = ['npm', 'pnpm', 'yarn', 'bun']

/** Lists the package-manager verbs that run a tool, which a seed reads through to the tool. */
export const EXEC_VERBS: readonly string[] = ['exec', 'x', 'dlx']

/** Lists, by tool, the exec flags that take a separate value, so a seed reads no flag value as the tool. */
export const EXEC_VALUE_FLAGS: Readonly<Record<string, readonly string[]>> = Object.freeze({
	npm: Object.freeze(['--package', '-p', '--workspace', '-w']),
	npx: Object.freeze(['--package', '-p', '--workspace', '-w']),
	pnpm: Object.freeze(['--package']),
	pnpx: Object.freeze(['--package']),
	yarn: Object.freeze(['--package']),
	bun: Object.freeze(['--package']),
	bunx: Object.freeze(['--package']),
})

/**
 * Lists, by package manager, the flags before the verb that take a separate value, so a seed reads no
 * flag value as the verb.
 *
 * @remarks
 * npm's `-w` names a workspace and takes a value; pnpm's `-w` is the boolean `--workspace-root`.
 */
export const MANAGER_VALUE_FLAGS: Readonly<Record<string, readonly string[]>> = Object.freeze({
	npm: Object.freeze(['--prefix', '--workspace', '-w']),
	pnpm: Object.freeze(['--dir', '-C', '--filter', '-F']),
	yarn: Object.freeze(['--cwd']),
	bun: Object.freeze(['--cwd']),
})

/** Lists the tools that run another tool the way `npx` does. */
export const NPX_TOOLS: readonly string[] = ['npx', 'pnpx', 'bunx']

/** Lists the `npm exec` and `npx` flags that run inline shell text, which names no tool a seed reads. */
export const EXEC_INLINE_FLAGS: readonly string[] = ['-c', '--call']

/** Holds the tool name of the falsify skill's `mutate` script, whose every run a seed reads heavy. */
export const MUTATION_TOOL = 'mutate'

/** Holds the `mutate` flag that names the edits file, which a run's key leaves out. */
export const MUTATION_FLAG = '--edits'

/** Holds the `mutate` flag that writes saved originals back, which edits source and wraps no command. */
export const RESTORE_FLAG = '--restore'

/** Holds the step-runner flag that names a journal directory, which a run's key leaves out. */
export const JOURNAL_FLAG = '--journal'

/** Holds the skill-script flag that names an output file, which a run's key leaves out. */
export const OUT_FLAG = '--out'

/** Holds the Vitest flag that names an output file, which a run's key leaves out. */
export const OUTPUT_FILE_FLAG = '--outputFile'

/** Matches a Vitest output-file flag in bare or dotted form, before any equals separator. */
export const OUTPUT_FILE_PATTERN = /^--outputFile(?:\.[^=]+)?$/u

/** Lists the skill scripts whose transient `--out` flag is stripped before keying a command. */
export const OUT_TOOLS: readonly string[] = Object.freeze([
	'wave',
	'discovery',
	'titles',
	'census',
	'interleave',
	'result',
	'receipt',
])

/** Maps each tool whose `--flag=value` options split into separate tokens to those flags. */
export const SPLIT_FLAGS: Readonly<Record<string, readonly string[]>> = Object.freeze({
	vitest: Object.freeze(['--project', '--config', '--reporter']),
	tsc: Object.freeze(['--project']),
	'vue-tsc': Object.freeze(['--project']),
})

/** Lists the Vitest pattern flags whose following regex value keeps backslashes untouched. */
export const REGEX_FLAGS: readonly string[] = Object.freeze([
	'-t',
	'--testNamePattern',
	'--tags-filter',
])

/** Lists the shell tools whose inline script arguments stay untouched during path normalization. */
export const SHELL_TOOLS: readonly string[] = Object.freeze([
	'sh',
	'bash',
	'zsh',
	'pwsh',
	'powershell',
])

/** Maps each canonical tool name to the direct executable names and entry paths normalized to it. */
export const CANONICAL_TOOLS: Readonly<
	Record<string, { readonly direct: readonly string[]; readonly entry: RegExp }>
> = Object.freeze({
	npm: Object.freeze({
		direct: Object.freeze([
			'npm',
			'npm.cmd',
			'npm.exe',
			'npm.bat',
			'npm-cli.js',
			'npm-cli.mjs',
			'npm-cli.cjs',
		]),
		entry: /(?:^|\/)(?:npm-cli\.[cm]?js|\.bin\/npm(?:\.(?:cmd|exe|bat|ps1))?)$/iu,
	}),
	npx: Object.freeze({
		direct: Object.freeze([
			'npx',
			'npx.cmd',
			'npx.exe',
			'npx.bat',
			'npx-cli.js',
			'npx-cli.mjs',
			'npx-cli.cjs',
		]),
		entry: /(?:^|\/)(?:npx-cli\.[cm]?js|\.bin\/npx(?:\.(?:cmd|exe|bat|ps1))?)$/iu,
	}),
	vitest: Object.freeze({
		direct: Object.freeze([
			'vitest',
			'vitest.cmd',
			'vitest.exe',
			'vitest.mjs',
			'vitest.js',
			'vitest.cjs',
		]),
		entry:
			/(?:^|\/)(?:vitest\.mjs|\.bin\/vitest(?:\.(?:cmd|exe|ps1))?|vitest\/bin\/vitest(?:\.[cm]?js)?)$/iu,
	}),
	oxlint: Object.freeze({
		direct: Object.freeze([
			'oxlint',
			'oxlint.cmd',
			'oxlint.exe',
			'oxlint.js',
			'oxlint.mjs',
			'oxlint.cjs',
		]),
		entry:
			/(?:^|\/)(?:\.bin\/oxlint(?:\.(?:cmd|exe|ps1))?|oxlint\/bin\/oxlint(?:\.[cm]?js)?|oxlint\/dist\/cli\.[cm]?js)$/iu,
	}),
	oxfmt: Object.freeze({
		direct: Object.freeze([
			'oxfmt',
			'oxfmt.cmd',
			'oxfmt.exe',
			'oxfmt.js',
			'oxfmt.mjs',
			'oxfmt.cjs',
		]),
		entry:
			/(?:^|\/)(?:\.bin\/oxfmt(?:\.(?:cmd|exe|ps1))?|oxfmt\/bin\/oxfmt(?:\.[cm]?js)?|oxfmt\/dist\/cli\.[cm]?js)$/iu,
	}),
	tsc: Object.freeze({
		direct: Object.freeze(['tsc', 'tsc.cmd', 'tsc.exe', 'tsc.js', 'tsc.mjs', 'tsc.cjs']),
		entry:
			/(?:^|\/)(?:\.bin\/tsc(?:\.(?:cmd|exe|ps1))?|typescript\/bin\/tsc(?:\.[cm]?js)?|typescript\/lib\/tsc(?:\.[cm]?js)?)$/iu,
	}),
	'vue-tsc': Object.freeze({
		direct: Object.freeze([
			'vue-tsc',
			'vue-tsc.cmd',
			'vue-tsc.exe',
			'vue-tsc.js',
			'vue-tsc.mjs',
			'vue-tsc.cjs',
		]),
		entry:
			/(?:^|\/)(?:\.bin\/vue-tsc(?:\.(?:cmd|exe|ps1))?|vue-tsc\/bin\/vue-tsc(?:\.[cm]?js)?)$/iu,
	}),
})

/** Lists the tools a seed reads heavy by name: the release chain's step runner. */
export const HEAVY_TOOLS: readonly string[] = ['steps']

/** Lists the Vitest flags that take a separate value, so a seed reads no flag value as a file. */
export const VITEST_VALUE_FLAGS: readonly string[] = [
	'--config',
	'-c',
	'--configLoader',
	'--project',
	'--reporter',
	'--mode',
	'--root',
	'-r',
	'--dir',
	'--outputFile',
	'--pool',
	'--environment',
	'--shard',
	'--tags-filter',
	'--testNamePattern',
	'-t',
	'--bail',
	'--retry',
	'--maxWorkers',
	'--minWorkers',
	'--testTimeout',
	'--hookTimeout',
	'--exclude',
	'--include',
]

/** Matches a package script that runs a type check: `check`, `typecheck`, `check:<scope>`, or `<tool>:check`. */
export const CHECK_SCRIPT = /^(?:check|typecheck|type-check)(?::|$)|:check$/u

/** Matches a package script that runs one project's suite. */
export const SCOPED_SCRIPT = /^test:/u

/** Matches one sampler row: process id, parent id, creation time in milliseconds, CPU time in 100 ns units, and private bytes. */
export const GAUGE_PATTERN = /^(\d+) (\d+) (\d+) (\d+) (\d+)$/u

/** Holds the line a sampler prints when its first process query has run, which readies it. */
export const READY_LINE = 'ready'

/** Holds the byte a holder writes to its sampler to ask for one sample at once. */
export const SAMPLE_BYTE = 's'

/**
 * Holds the PowerShell text of a sampler.
 *
 * @remarks
 * The child runs one process query, the one a sample runs, so its first sample answers warm, and
 * prints {@link READY_LINE}. Until the first byte it waits on its
 * stdin with no timer. Each byte on its stdin starts one sample at once, and after the first byte it
 * also samples every {@link SAMPLE_MS}. A sample prints one line: `1` for a sample a byte asked for or `0`, a `|`,
 * and the rows separated by semicolons. The child exits when its stdin closes.
 */
export const SAMPLER_COMMAND = `$i=[Console]::OpenStandardInput();$b=New-Object byte[] 1;$t=$i.ReadAsync($b,0,1);$null=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate,KernelModeTime,UserModeTime,PrivatePageCount;[Console]::Out.WriteLine('${READY_LINE}');[Console]::Out.Flush();$a=$false;$q=0;$d=-1;while($true){if($a){$r=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate,KernelModeTime,UserModeTime,PrivatePageCount | Where-Object { $_.CreationDate } | ForEach-Object { '{0} {1} {2} {3} {4}' -f $_.ProcessId,$_.ParentProcessId,([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds(),($_.KernelModeTime+$_.UserModeTime),$_.PrivatePageCount };[Console]::Out.WriteLine([string]$q+'|'+($r -join ';'));[Console]::Out.Flush();$q=0};if($t.Wait($d)){if($t.Status -ne 'RanToCompletion' -or $t.Result -eq 0){break};$a=$true;$q=1;$d=${String(SAMPLE_MS)};$t=$i.ReadAsync($b,0,1)}}`

/** Describes the footprint the light lanes add up: average cores, peak private bytes, and peak processes. */
export interface Usage {
	readonly cores: number
	readonly memory: number
	readonly processes: number
}

/** Describes the per-run threshold of a light run: a footprint and a duration in milliseconds. */
export interface Threshold extends Usage {
	readonly duration: number
}

/** Describes `limits.json`: the light holders allowed at once, their summed budget, and the per-run threshold. */
export interface Limits {
	readonly slots: number
	readonly budget: Usage
	readonly threshold: Threshold
}

/**
 * Describes what a holder knows about its run beside its measures, each field undefined when unknown:
 * the queue wait in milliseconds, the command, the real working directory, the command's family, the
 * basis that classified its ticket, the progress file it wrote, and the commit its checkout's `HEAD`
 * named.
 */
export interface OutcomeContext {
	readonly waited?: number | undefined
	readonly command?: readonly string[] | undefined
	readonly cwd?: string | undefined
	readonly family?: string | undefined
	readonly basis?: Basis | undefined
	readonly progress?: string | undefined
	readonly commit?: string | undefined
}

/**
 * Describes one run's record: its duration and CPU time in milliseconds, its peaks, its exit code,
 * and each context field {@link OutcomeContext} names that its holder knew; a record an earlier
 * release wrote carries no context.
 */
export interface Outcome {
	readonly duration: number
	readonly cpu: number
	readonly memory: number
	readonly processes: number
	readonly code: number
	readonly waited?: number
	readonly command?: readonly string[]
	readonly cwd?: string
	readonly family?: string
	readonly basis?: Basis
	readonly progress?: string
	readonly commit?: string
}

/** Describes how a ticket reads: the footprint it counts, undefined for a heavy ticket, and the rule that decided it. */
export interface Classification {
	readonly light: Usage | undefined
	readonly basis: Basis
}

/**
 * Describes what a ticket's classification reads: whether it is `--solo`, whether it carries
 * `edits`, the lane its kind seeds, its key's fresh records, its family's fresh records, and the
 * limits.
 */
export interface ClassificationInput {
	readonly solo: boolean
	readonly edits: boolean
	readonly seed: Seed | undefined
	readonly outcomes: ReadonlyArray<Outcome | undefined>
	readonly familyOutcomes?: ReadonlyArray<Outcome | undefined>
	readonly limits: Limits
}

/**
 * Describes where a run's progress file goes: its path, whether the lane injected the variable, and
 * the directory an injected file's prune reads, undefined for a file the caller named.
 */
export interface ProgressDestination {
	readonly path: string
	readonly injected: boolean
	readonly directory: string | undefined
}

/**
 * Describes one history key as `--history` reports it: its identity, its lane and basis read against
 * the live limits, and what its fresh records measured.
 *
 * @remarks
 * `latestMs` and `medianMs` are durations, `waitedMs` is the latest record's queue wait, the peaks
 * are the largest across the fresh records, and `ageMs` counts from the newest record's end.
 */
export interface HistoryRow {
	readonly key: string
	readonly cwd: string
	readonly command: readonly string[] | undefined
	readonly family: string | undefined
	readonly lane: 'light' | 'heavy'
	readonly basis: Basis
	readonly runs: number
	readonly latestMs: number
	readonly medianMs: number | undefined
	readonly waitedMs: number | undefined
	readonly peakCores: number
	readonly peakMemory: number
	readonly peakProcesses: number
	readonly code: number
	readonly ageMs: number
	readonly commit?: string
	readonly progress?: string
}

/** Describes what `--history` reads: each matching key, slowest median first, and the count of keys whose records name no working directory. */
export interface HistorySummary {
	readonly entries: readonly HistoryRow[]
	readonly unidentified: number
}

/** Names one urgent board alert category. */
export type BoardCategory = (typeof BOARD_CATEGORIES)[number]

/** Names the scope of a board message address. */
export type BoardScope = 'checkout' | 'repository' | 'session'

/** Describes the target scope of an addressed board message. */
export interface BoardAddress {
	readonly scope: BoardScope
	readonly target: string
}

/** Describes one parsed board message record read from disk. */
export interface BoardRecord {
	readonly sequence: number
	readonly sender: string
	readonly category?: BoardCategory
	readonly text?: string
	readonly expiry: number
	readonly address?: BoardAddress
	readonly retracts?: number
	readonly supersedes: readonly number[]
}

/** Describes one active urgent board alert matched for a lane call. */
export interface BoardAlert {
	readonly sequence: number
	readonly category: BoardCategory
	readonly sender: string
	readonly text: string
	readonly target?: string
}

/** Names the lane a command's kind seeds. */
export type Seed = 'light' | 'heavy'

/** Describes one process in a sampler row: a snapshot row with its CPU time and private bytes. */
export interface Gauge extends Row {
	readonly cpu: number
	readonly memory: number
}

/**
 * Describes one Linux process-table entry a census reads: a gauge whose creation date is the boot
 * second plus its start ticks, whose memory is its resident bytes, with its process group, its
 * state, and its start ticks since boot (the twenty-second `stat` field), which a kill compares to
 * confirm the process it signals is the one the census counted.
 */
export interface Member extends Gauge {
	readonly group: number
	readonly state: string
	readonly start: number
}

/** Describes what a history prune did: the keys it removed and the names it skipped. */
export interface Prune {
	readonly removed: readonly string[]
	readonly skipped: readonly string[]
}

/** Describes one sample line: whether a byte asked for it, and its rows. */
export interface Sample {
	readonly requested: boolean
	readonly gauges: readonly Gauge[]
}

/** Describes what a sampler has read: each member's latest CPU time by id and creation date, and the peaks. */
export interface Tally {
	readonly cpu: ReadonlyMap<string, number>
	readonly memory: number
	readonly processes: number
}

/**
 * Describes what a measured holder needs: the limits, the command's key, its token, its light
 * footprint, undefined for a heavy run, the basis that decided it, the real working directory, the
 * command, its family, and the median duration of its fresh records.
 */
export interface Measure {
	readonly limits: Limits
	readonly key: string
	readonly token: string
	readonly light: Usage | undefined
	readonly basis: Basis
	readonly cwd: string
	readonly command: readonly string[]
	readonly family: string | undefined
	readonly medianMs: number | undefined
}

/**
 * Describes the complete record a stage file holds and a ticket publishes; `light` holds the footprint
 * a light ticket counts, and `edits` marks a `mutate` run that edits source in its working directory.
 */
export interface Ticket {
	readonly protocol: number
	readonly token: string
	readonly label: string
	readonly pid: number
	readonly host: string
	readonly platform: string
	readonly cwd: string
	readonly arrived: string
	readonly light?: Usage
	readonly solo?: boolean
	readonly edits?: boolean
}

/** Describes one ticket in the queue: its sequence and its record, undefined when unreadable. */
export interface Entry {
	readonly sequence: number
	readonly ticket: Ticket | undefined
}

/** Describes the record of a started command: when it started and the ids that seed its tree. */
export interface Run {
	readonly started: number
	readonly launcher: number | undefined
	readonly command: number | undefined
}

/** Describes one process in a Windows snapshot. */
export interface Row {
	readonly pid: number
	readonly parent: number
	readonly created: number
}

/**
 * Describes what a process does next on the queue; a light waiter that parks on several earlier
 * tickets is `queued`, and `pending` names the earlier light tickets that did not hold yet.
 */
export type Turn =
	| { readonly state: 'holder' }
	| { readonly state: 'staged'; readonly name: string }
	| { readonly state: 'behind'; readonly entry: Entry }
	| {
			readonly state: 'queued'
			readonly entries: readonly Entry[]
			readonly pending: readonly number[]
	  }
	| { readonly state: 'refused'; readonly reason: string }

/** Describes one process-table entry the group reading needs: its state and its process group. */
export interface Stat {
	readonly state: string
	readonly group: number
}

/** Describes one thread of a group member: its `<pid>/<tid>` key and its process-table state. */
export interface Task {
	readonly id: string
	readonly state: string
}

/** Describes what a sweep confirmed: whether the tree reads as gone, and the members it left. */
export interface Sweep {
	readonly gone: boolean
	readonly members: readonly number[]
}

/**
 * Describes what the readings of a breach kill collected: the launcher's group, every group sent
 * `SIGSTOP` in order with the launcher's first, the members the last reading selected, and whether
 * a reading added no group.
 */
export interface Collection {
	readonly group: number
	readonly groups: readonly number[]
	readonly members: readonly Member[]
	readonly settled: boolean
}

/**
 * Describes what a breach kill signalled: whether its readings settled, each group sent `SIGKILL`
 * in order with the launcher's last, and each member sent `SIGKILL` by its id.
 */
export interface Kill {
	readonly settled: boolean
	readonly groups: readonly number[]
	readonly members: readonly number[]
}

/** Lists the ticket states a lane status check assigns, frozen. */
export const LANE_TICKET_STATES = Object.freeze(['live', 'dead', 'unread'] as const)

/** Identifies one ticket state reported by lane status. */
export type LaneTicketState = (typeof LANE_TICKET_STATES)[number]

/** Describes one ticket as `--status` reports it; `edits` marks a `mutate` run, and `holding` a live ticket with a run record. */
export interface StatusRow {
	readonly sequence: number
	readonly label: string | undefined
	readonly pid: number | undefined
	readonly state: LaneTicketState
	readonly light: boolean
	readonly solo: boolean
	readonly edits: boolean
	readonly holding: boolean
	readonly ageMs?: number
	readonly runAgeMs?: number
	readonly waitingOn?: readonly string[]
}

/** Describes what `--status` reads: every ticket in arrival order and the heavy holder among them. */
export interface Status {
	readonly tickets: readonly StatusRow[]
	readonly holder: StatusRow | undefined
}

/** Describes one validated run. */
export interface LaneOptions {
	readonly root: string
	readonly label: string
	readonly journal: string
	readonly errors: string
	readonly cap: number
	readonly solo: boolean
	readonly watch?: string
	readonly command: readonly string[]
}

/**
 * Holds a process's endpoint, whose existence is the process's liveness.
 *
 * @remarks
 * The host closes the endpoint however the process ends. The server sends nothing. A stage waiter
 * writes one byte, and a published owner closes that connection on reading it; the connection of a
 * ticket waiter stays open until the process ends.
 */
export class Token {
	readonly #sockets = new Set<Socket>()
	readonly #waiters = new Set<Socket>()
	readonly #server: Server
	#published = false
	#holding = false

	constructor() {
		this.#server = createServer((socket) => this.#admit(socket))
	}

	/**
	 * Starts listening.
	 *
	 * @param endpoint - The endpoint to listen on.
	 * @returns A promise that resolves when the endpoint accepts connections, and rejects with the
	 * listen failure.
	 */
	async listen(endpoint: string): Promise<void> {
		this.#server.listen(endpoint)
		await once(this.#server, 'listening')
	}

	/** Marks the stage as ended and closes every accepted connection, which wakes each waiter. */
	publish(): void {
		this.#published = true
		for (const socket of this.#sockets) socket.destroy()
	}

	/** Marks the process as a holder and closes every connection that waits for it to hold. */
	hold(): void {
		this.#holding = true
		for (const socket of this.#waiters) socket.destroy()
	}

	/** Marks the process as leaving, so a hold waiter that arrives later parks until the process ends. */
	leave(): void {
		this.#holding = false
	}

	/**
	 * Closes the endpoint and every connection.
	 *
	 * @returns A promise that resolves when the server has closed.
	 */
	async destroy(): Promise<void> {
		for (const socket of this.#sockets) socket.destroy()
		this.#server.close()
		await once(this.#server, 'close')
	}

	// Another byte after the publish comes from a stage waiter whose connection the allocation left unaccepted.
	#admit(socket: Socket): void {
		this.#sockets.add(socket)
		socket.on('error', () => undefined)
		socket.on('close', () => {
			this.#sockets.delete(socket)
			this.#waiters.delete(socket)
		})
		socket.on('data', (data: Buffer) => {
			if (!data.includes(HOLD_BYTE)) {
				if (this.#published) socket.destroy()
			} else if (this.#holding) {
				socket.destroy()
			} else {
				this.#waiters.add(socket)
			}
		})
	}
}

/**
 * Quotes an untrusted text for a diagnostic, JSON-encoded and cut to a bounded length.
 *
 * @param text - The text to quote.
 * @returns The JSON string literal of the text, ending in an ellipsis inside the quotes when cut.
 */
export function quote(text: string): string {
	return JSON.stringify(text.length > 80 ? `${text.slice(0, 80)}…` : text)
}

/**
 * Reads the system error code a thrown value carries.
 *
 * @param error - The thrown value.
 * @returns The code, or the value's text when it carries none.
 */
export function readCode(error: unknown): string {
	return error instanceof Error && 'code' in error && typeof error.code === 'string'
		? error.code
		: String(error)
}

/**
 * Resolves the queue root.
 *
 * @remarks
 * `os.userInfo` reads the account record rather than `HOME`, `USERPROFILE`, or `TEMP`, so every
 * checkout and shell of one account resolves one directory.
 *
 * @param argument - The `--root` value, for a proof.
 * @returns The directory that holds the queue.
 */
export function resolveRoot(argument?: string): string {
	return argument ?? join(userInfo().homedir, '.orkestrel', 'lane')
}

/**
 * Resolves the sibling launcher from the running file, so a built twin spawns its `.js` sibling.
 *
 * @returns The path of the dispatch skill's `launch` script.
 */
export function resolveLauncher(): string {
	const self = fileURLToPath(import.meta.url)
	return join(dirname(self), '..', '..', 'orkestrel-dispatch', 'scripts', `launch${extname(self)}`)
}

/**
 * Renders the endpoint a token names.
 *
 * @remarks
 * The form is platform-defined: Windows has named pipes, and any other host takes a socket file
 * under the root. The Windows host closes a pipe with its process, and a socket file outlives its
 * process, so a reclaimer removes it.
 *
 * @param root - The queue root.
 * @param token - The token.
 * @returns The path `net.listen` and `net.connect` take.
 */
export function renderEndpoint(root: string, token: string): string {
	return process.platform === 'win32'
		? `\\\\.\\pipe\\orkestrel-lane-${token}`
		: join(root, `${token}${SOCKET_SUFFIX}`)
}

/**
 * Renders the name of a ticket or a run record.
 *
 * @param sequence - The ticket's sequence.
 * @param suffix - The name ending: `TICKET_SUFFIX` for a ticket, `RUN_SUFFIX` for its run record.
 * @returns The file name, at a fixed width.
 */
export function renderName(sequence: number, suffix: string): string {
	return `${String(sequence).padStart(SEQUENCE_WIDTH, '0')}${suffix}`
}

/**
 * Lists a directory's names.
 *
 * @param root - The queue root.
 * @returns The names; empty when the directory is absent.
 */
export function readNames(root: string): readonly string[] {
	try {
		return readdirSync(root)
	} catch (error) {
		if (readCode(error) === 'ENOENT') return []
		throw error
	}
}

/**
 * Reads the sequences a listing holds.
 *
 * @param names - The directory's names.
 * @returns Each ticket's sequence, in no promised order.
 */
export function readSequences(names: readonly string[]): readonly number[] {
	return names.flatMap((name) => {
		const match = TICKET_PATTERN.exec(name)
		return match?.[1] === undefined ? [] : [Number(match[1])]
	})
}

/**
 * Checks whether a value is a ticket record.
 *
 * @param value - The parsed JSON value.
 * @returns True when every field has its type, each present optional field too, and the token has
 * the token's form; false otherwise.
 */
export function isTicket(value: unknown): value is Ticket {
	return (
		typeof value === 'object' &&
		value !== null &&
		'protocol' in value &&
		typeof value.protocol === 'number' &&
		'token' in value &&
		typeof value.token === 'string' &&
		TOKEN_PATTERN.test(value.token) &&
		'label' in value &&
		typeof value.label === 'string' &&
		'pid' in value &&
		typeof value.pid === 'number' &&
		'host' in value &&
		typeof value.host === 'string' &&
		'platform' in value &&
		typeof value.platform === 'string' &&
		'cwd' in value &&
		typeof value.cwd === 'string' &&
		'arrived' in value &&
		typeof value.arrived === 'string' &&
		(!('light' in value) || isUsage(value.light)) &&
		(!('solo' in value) || typeof value.solo === 'boolean') &&
		(!('edits' in value) || typeof value.edits === 'boolean')
	)
}

/**
 * Checks whether a value is a footprint.
 *
 * @param value - The parsed JSON value.
 * @returns True when `cores`, `memory`, and `processes` are finite numbers of at least 0; false
 * otherwise.
 */
export function isUsage(value: unknown): value is Usage {
	return (
		typeof value === 'object' &&
		value !== null &&
		'cores' in value &&
		isAmount(value.cores) &&
		'memory' in value &&
		isAmount(value.memory) &&
		'processes' in value &&
		isAmount(value.processes)
	)
}

/**
 * Checks whether a value is a finite number of at least 0.
 *
 * @param value - The value.
 * @returns True for a finite number of at least 0; false otherwise.
 */
export function isAmount(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

/**
 * Scans a parsed `limits` structure for structural and budget-order problems.
 *
 * @param value - The parsed JSON value.
 * @returns Each structural or `threshold > budget` diagnostic, or `limits cannot be inspected`
 * when property inspection throws; empty when valid.
 */
export function scanLimitsProblems(value: unknown): readonly string[] {
	try {
		if (typeof value !== 'object' || value === null || Array.isArray(value)) {
			return ['limits must be a JSON object']
		}
		const slotsValid =
			'slots' in value &&
			typeof value.slots === 'number' &&
			Number.isSafeInteger(value.slots) &&
			value.slots >= 1
		const budgetRecord =
			'budget' in value &&
			typeof value.budget === 'object' &&
			value.budget !== null &&
			!Array.isArray(value.budget)
				? value.budget
				: undefined
		const thresholdRecord =
			'threshold' in value &&
			typeof value.threshold === 'object' &&
			value.threshold !== null &&
			!Array.isArray(value.threshold)
				? value.threshold
				: undefined
		const budgetCores =
			budgetRecord !== undefined && 'cores' in budgetRecord && isAmount(budgetRecord.cores)
				? budgetRecord.cores
				: undefined
		const budgetMemory =
			budgetRecord !== undefined && 'memory' in budgetRecord && isAmount(budgetRecord.memory)
				? budgetRecord.memory
				: undefined
		const budgetProcesses =
			budgetRecord !== undefined && 'processes' in budgetRecord && isAmount(budgetRecord.processes)
				? budgetRecord.processes
				: undefined
		const thresholdDuration =
			thresholdRecord !== undefined &&
			'duration' in thresholdRecord &&
			isAmount(thresholdRecord.duration)
				? thresholdRecord.duration
				: undefined
		const thresholdCores =
			thresholdRecord !== undefined && 'cores' in thresholdRecord && isAmount(thresholdRecord.cores)
				? thresholdRecord.cores
				: undefined
		const thresholdMemory =
			thresholdRecord !== undefined &&
			'memory' in thresholdRecord &&
			isAmount(thresholdRecord.memory)
				? thresholdRecord.memory
				: undefined
		const thresholdProcesses =
			thresholdRecord !== undefined &&
			'processes' in thresholdRecord &&
			isAmount(thresholdRecord.processes)
				? thresholdRecord.processes
				: undefined
		const budgetProblems =
			budgetRecord === undefined
				? ['budget must be a usage object']
				: [
						...(budgetCores === undefined
							? ['budget.cores must be a finite number of at least 0']
							: []),
						...(budgetMemory === undefined
							? ['budget.memory must be a finite number of at least 0']
							: []),
						...(budgetProcesses === undefined
							? ['budget.processes must be a finite number of at least 0']
							: []),
					]
		const thresholdProblems =
			thresholdRecord === undefined
				? ['threshold must be a threshold object']
				: [
						...(thresholdDuration === undefined
							? ['threshold.duration must be a finite number of at least 0']
							: []),
						...(thresholdCores === undefined
							? ['threshold.cores must be a finite number of at least 0']
							: []),
						...(thresholdMemory === undefined
							? ['threshold.memory must be a finite number of at least 0']
							: []),
						...(thresholdProcesses === undefined
							? ['threshold.processes must be a finite number of at least 0']
							: []),
					]
		const orderProblems = [
			...(thresholdCores !== undefined && budgetCores !== undefined && thresholdCores > budgetCores
				? [
						`threshold.cores (${String(thresholdCores)}) exceeds budget.cores (${String(budgetCores)})`,
					]
				: []),
			...(thresholdMemory !== undefined &&
			budgetMemory !== undefined &&
			thresholdMemory > budgetMemory
				? [
						`threshold.memory (${String(thresholdMemory)}) exceeds budget.memory (${String(budgetMemory)})`,
					]
				: []),
			...(thresholdProcesses !== undefined &&
			budgetProcesses !== undefined &&
			thresholdProcesses > budgetProcesses
				? [
						`threshold.processes (${String(thresholdProcesses)}) exceeds budget.processes (${String(budgetProcesses)})`,
					]
				: []),
		]
		return [
			...(slotsValid ? [] : ['slots must be an integer of at least 1']),
			...budgetProblems,
			...thresholdProblems,
			...orderProblems,
		]
	} catch {
		return ['limits cannot be inspected']
	}
}

/**
 * Checks whether a value is the content of `limits.json`.
 *
 * @param value - The parsed JSON value.
 * @returns True when {@link scanLimitsProblems} finds no structural or budget-order diagnostic;
 * false otherwise.
 */
export function isLimits(value: unknown): value is Limits {
	return scanLimitsProblems(value).length === 0
}

/**
 * Checks whether a value is a run's record.
 *
 * @param value - The parsed JSON value.
 * @returns True when the measures are finite numbers of at least 0, `code` is an integer, and each
 * present context field has its type; false otherwise.
 */
export function isOutcome(value: unknown): value is Outcome {
	return (
		typeof value === 'object' &&
		value !== null &&
		'duration' in value &&
		isAmount(value.duration) &&
		'cpu' in value &&
		isAmount(value.cpu) &&
		'memory' in value &&
		isAmount(value.memory) &&
		'processes' in value &&
		isAmount(value.processes) &&
		'code' in value &&
		Number.isSafeInteger(value.code) &&
		(!('waited' in value) || value.waited === undefined || isAmount(value.waited)) &&
		(!('command' in value) ||
			value.command === undefined ||
			(Array.isArray(value.command) &&
				value.command.every((item: unknown) => typeof item === 'string'))) &&
		(!('cwd' in value) || value.cwd === undefined || typeof value.cwd === 'string') &&
		(!('family' in value) || value.family === undefined || typeof value.family === 'string') &&
		(!('basis' in value) || value.basis === undefined || isBasis(value.basis)) &&
		(!('progress' in value) ||
			value.progress === undefined ||
			typeof value.progress === 'string') &&
		(!('commit' in value) || value.commit === undefined || typeof value.commit === 'string')
	)
}

/**
 * Checks whether a value is a basis.
 *
 * @param value - The value.
 * @returns True for a member of {@link BASES}; false otherwise.
 */
export function isBasis(value: unknown): value is Basis {
	return BASES.some((basis) => basis === value)
}

/**
 * Checks whether a value is a run record.
 *
 * @param value - The parsed JSON value.
 * @returns True when `started` is a number and each present id is a number; false otherwise.
 */
export function isRun(value: unknown): value is Run {
	return (
		typeof value === 'object' &&
		value !== null &&
		'started' in value &&
		typeof value.started === 'number' &&
		(!('launcher' in value) || typeof value.launcher === 'number') &&
		(!('command' in value) || typeof value.command === 'number')
	)
}

/**
 * Parses text as JSON.
 *
 * @param text - The text.
 * @returns The parsed value, or undefined when the text is not JSON.
 */
export function parseText(text: string): unknown {
	try {
		const parsed: unknown = JSON.parse(text)
		return parsed
	} catch {
		return undefined
	}
}

/**
 * Reads one queue entry.
 *
 * @param root - The queue root.
 * @param sequence - The ticket's sequence.
 * @returns The entry, its ticket undefined when the file is unreadable or malformed; empty when the
 * ticket is gone.
 */
export function readEntry(root: string, sequence: number): readonly Entry[] {
	try {
		const parsed = parseText(readFileSync(join(root, renderName(sequence, TICKET_SUFFIX)), 'utf8'))
		return [{ sequence, ticket: isTicket(parsed) ? parsed : undefined }]
	} catch (error) {
		return readCode(error) === 'ENOENT' ? [] : [{ sequence, ticket: undefined }]
	}
}

/**
 * Orders entries by arrival.
 *
 * @param entries - The entries in any order.
 * @returns The entries by ascending sequence, which the exclusive link allocated.
 */
export function orderEntries(entries: readonly Entry[]): readonly Entry[] {
	return entries.toSorted((left, right) => left.sequence - right.sequence)
}

/**
 * Reads the queue in arrival order.
 *
 * @param root - The queue root.
 * @returns Every ticket that exists when it is read.
 */
export function readQueue(root: string): readonly Entry[] {
	return orderEntries(
		readSequences(readNames(root)).flatMap((sequence) => readEntry(root, sequence)),
	)
}

/**
 * Reads a run record.
 *
 * @param root - The queue root.
 * @param sequence - The ticket's sequence.
 * @returns The record; `absent` when no record exists; `unread` when it cannot be read as a record.
 */
export function readRun(root: string, sequence: number): Run | 'absent' | 'unread' {
	try {
		const parsed = parseText(readFileSync(join(root, renderName(sequence, RUN_SUFFIX)), 'utf8'))
		return isRun(parsed)
			? {
					started: parsed.started,
					launcher: parsed.launcher,
					command: parsed.command,
				}
			: 'unread'
	} catch (error) {
		return readCode(error) === 'ENOENT' ? 'absent' : 'unread'
	}
}

/**
 * Writes a run record.
 *
 * @param root - The queue root.
 * @param sequence - The ticket's sequence.
 * @param run - The record.
 */
export function writeRun(root: string, sequence: number, run: Run): void {
	writeFileSync(join(root, renderName(sequence, RUN_SUFFIX)), JSON.stringify(run))
}

/**
 * Removes a file inside the removal budget.
 *
 * @param path - The file; a file that is already gone is not an error.
 */
export function removeFile(path: string): void {
	rmSync(path, { force: true, maxRetries: REMOVAL_RETRIES, retryDelay: REMOVAL_DELAY_MS })
}

/**
 * Builds the ticket of this process.
 *
 * @param token - The process's token.
 * @param label - The run's label.
 * @param light - The footprint a light ticket counts, or undefined for a heavy ticket.
 * @param solo - If `true`, marks a ticket that waits out every earlier light ticket; if `false`, omits
 * the field.
 * @param edits - If `true`, marks a `mutate` run that edits source in its working directory; if
 * `false`, omits the field.
 * @returns The complete ticket, carrying `light`, `solo`, and `edits` only when they are set.
 */
export function buildTicket(
	token: string,
	label: string,
	light?: Usage,
	solo = false,
	edits = false,
): Ticket {
	return {
		protocol: PROTOCOL,
		token,
		label,
		pid: process.pid,
		host: hostname(),
		platform: process.platform,
		cwd: process.cwd(),
		arrived: new Date().toISOString(),
		...(light === undefined ? {} : { light }),
		...(solo ? { solo } : {}),
		...(edits ? { edits } : {}),
	}
}

/**
 * Reads `limits.json` under the root.
 *
 * @param root - The queue root.
 * @returns The limits; `absent` when the file does not exist; `unread` when it cannot be read or
 * {@link scanLimitsProblems} reports diagnostics.
 */
export function readLimits(root: string): Limits | 'absent' | 'unread' {
	try {
		const parsed = parseText(readFileSync(join(root, LIMITS_FILE), 'utf8'))
		return isLimits(parsed) ? parsed : 'unread'
	} catch (error) {
		return readCode(error) === 'ENOENT' ? 'absent' : 'unread'
	}
}

/**
 * Renders the key of a command's run records.
 *
 * @param cwd - The real working directory.
 * @param command - The command and its arguments.
 * @returns The hex sha256 of the directory and the arguments.
 */
export function renderKey(cwd: string, command: readonly string[]): string {
	return createHash('sha256')
		.update(JSON.stringify([cwd, ...command]))
		.digest('hex')
}

/**
 * Renders the name of a run's record.
 *
 * @param ended - When the run ended, in epoch milliseconds.
 * @param token - The run's token, which keeps two records of one key and one millisecond apart.
 * @returns The file name, opening with the end time at a fixed width.
 */
export function renderOutcomeName(ended: number, token: string): string {
	return `${String(ended).padStart(ENDED_WIDTH, '0')}-${token}${OUTCOME_SUFFIX}`
}

/**
 * Reads the names of a key's records, oldest first.
 *
 * @param root - The queue root.
 * @param key - The command's key.
 * @param directory - The directory under the root that holds the key. Default: {@link HISTORY_DIRECTORY}.
 * @returns Every record name under the key, sorted by end time.
 */
export function readOutcomeNames(
	root: string,
	key: string,
	directory: string = HISTORY_DIRECTORY,
): readonly string[] {
	return readNames(join(root, directory, key))
		.filter((name) => name.endsWith(OUTCOME_SUFFIX))
		.toSorted()
}

/**
 * Reads the end time a record's name opens with.
 *
 * @param name - The record's name, `<ended>-<token>.json`.
 * @returns The end time in epoch milliseconds; undefined for a name that does not open with
 * {@link ENDED_WIDTH} digits and a hyphen.
 */
export function readOutcomeTime(name: string): number | undefined {
	const match = /^(\d{15})-/u.exec(name)
	return match?.[1] === undefined ? undefined : Number(match[1])
}

/**
 * Reads the names of a key's records written inside {@link HISTORY_AGE_MS}, oldest first.
 *
 * @param root - The queue root.
 * @param key - The key.
 * @param now - The current time in epoch milliseconds.
 * @param directory - The directory under the root that holds the key. Default: {@link HISTORY_DIRECTORY}.
 * @returns Each record name whose end time is at least `now` less the age bound.
 */
export function readFreshNames(
	root: string,
	key: string,
	now: number,
	directory: string = HISTORY_DIRECTORY,
): readonly string[] {
	return readOutcomeNames(root, key, directory).filter(
		(name) => (readOutcomeTime(name) ?? Number.NEGATIVE_INFINITY) >= now - HISTORY_AGE_MS,
	)
}

/**
 * Reads a key's latest records written inside {@link HISTORY_AGE_MS}.
 *
 * @param root - The queue root.
 * @param key - The command's key.
 * @param now - The current time in epoch milliseconds. Default: `Date.now()`.
 * @param directory - The directory under the root that holds the key. Default: {@link HISTORY_DIRECTORY}.
 * @returns Up to {@link RECENT_RUNS} fresh records, oldest first, each undefined when it cannot be
 * read as a record; a record removed while it is read is skipped.
 */
export function readOutcomes(
	root: string,
	key: string,
	now: number = Date.now(),
	directory: string = HISTORY_DIRECTORY,
): ReadonlyArray<Outcome | undefined> {
	return readFreshNames(root, key, now, directory)
		.slice(-RECENT_RUNS)
		.flatMap((name) => {
			try {
				const parsed = parseText(readFileSync(join(root, directory, key, name), 'utf8'))
				return [isOutcome(parsed) ? parsed : undefined]
			} catch (error) {
				return readCode(error) === 'ENOENT' ? [] : [undefined]
			}
		})
}

/**
 * Writes a run's record once and prunes its key to the latest {@link RECENT_RUNS} records.
 *
 * @param root - The queue root.
 * @param key - The command's key.
 * @param name - The record's name.
 * @param outcome - The record.
 * @param directory - The directory under the root that holds the key. Default: {@link HISTORY_DIRECTORY}.
 * @returns True when the write created the key's directory; false when the key existed.
 */
export function writeOutcome(
	root: string,
	key: string,
	name: string,
	outcome: Outcome,
	directory: string = HISTORY_DIRECTORY,
): boolean {
	const path = join(root, directory, key)
	const created = mkdirSync(path, { recursive: true }) !== undefined
	writeFileSync(join(path, name), JSON.stringify(outcome), { flag: 'wx' })
	for (const stale of readOutcomeNames(root, key, directory).slice(0, -RECENT_RUNS)) {
		removeFile(join(path, stale))
	}
	return created
}

/**
 * Reads when a history key was last written.
 *
 * @param root - The queue root.
 * @param key - The key.
 * @param directory - The directory under the root that holds the key. Default: {@link HISTORY_DIRECTORY}.
 * @returns The end time its newest record's name opens with; the directory's modification time when
 * it holds no record with an end time; `gone` when the entry no longer exists; `unread` when the host
 * refuses to list it, as it does for a file that is no directory.
 */
export function readKeyTime(
	root: string,
	key: string,
	directory: string = HISTORY_DIRECTORY,
): number | 'gone' | 'unread' {
	try {
		const newest = readOutcomeNames(root, key, directory)
			.flatMap((name) => {
				const time = readOutcomeTime(name)
				return time === undefined ? [] : [time]
			})
			.at(-1)
		return newest ?? statSync(join(root, directory, key)).mtimeMs
	} catch (error) {
		return readCode(error) === 'ENOENT' ? 'gone' : 'unread'
	}
}

/**
 * Lists the names under the history directory, or another directory under a root.
 *
 * @param root - The queue root.
 * @param directory - The directory under the root to list; `''` lists the root itself. Default:
 * {@link HISTORY_DIRECTORY}.
 * @returns The names, empty when the directory is absent; undefined when the host refuses to list it.
 */
export function readHistoryNames(
	root: string,
	directory: string = HISTORY_DIRECTORY,
): readonly string[] | undefined {
	try {
		return readNames(join(root, directory))
	} catch {
		return undefined
	}
}

/**
 * Removes one history key, or another entry under a root, inside the removal budget.
 *
 * @param root - The queue root.
 * @param key - The key.
 * @param directory - The directory under the root that holds the key; `''` names the root itself.
 * Default: {@link HISTORY_DIRECTORY}.
 * @returns True when the key is gone; false when the host refused the removal.
 */
export function removeKey(
	root: string,
	key: string,
	directory: string = HISTORY_DIRECTORY,
): boolean {
	try {
		rmSync(join(root, directory, key), {
			recursive: true,
			force: true,
			maxRetries: REMOVAL_RETRIES,
			retryDelay: REMOVAL_DELAY_MS,
		})
		return true
	} catch {
		return false
	}
}

/**
 * Prunes the history to the keys written inside {@link HISTORY_AGE_MS}, at most the
 * latest `limit` keys written last.
 *
 * @remarks
 * The prune throws nothing, so it never changes the lane's exit: a name the host refuses to list or
 * remove stays and is reported as skipped.
 *
 * @param root - The queue root.
 * @param now - The current time in epoch milliseconds.
 * @param directory - The directory under the root to prune: {@link HISTORY_DIRECTORY} or
 * {@link FAMILIES_DIRECTORY}. Default: {@link HISTORY_DIRECTORY}.
 * @param limit - The count of latest keys to keep. Default: {@link HISTORY_KEYS}.
 * @returns The keys removed, and the names skipped: the directory itself when it cannot be listed.
 */
export function pruneHistory(
	root: string,
	now: number,
	directory: string = HISTORY_DIRECTORY,
	limit: number = HISTORY_KEYS,
): Prune {
	const names = readHistoryNames(root, directory)
	if (names === undefined) return { removed: [], skipped: [directory] }
	const times = names.map((key) => ({ key, time: readKeyTime(root, key, directory) }))
	const unread = times.flatMap((item) => (item.time === 'unread' ? [item.key] : []))
	const results = times
		.flatMap((item) => (typeof item.time === 'number' ? [{ key: item.key, time: item.time }] : []))
		.toSorted((left, right) => right.time - left.time)
		.filter((item, index) => index >= limit || item.time < now - HISTORY_AGE_MS)
		.map((item) => ({ key: item.key, removed: removeKey(root, item.key, directory) }))
	return {
		removed: results.flatMap((item) => (item.removed ? [item.key] : [])),
		skipped: [...unread, ...results.flatMap((item) => (item.removed ? [] : [item.key]))],
	}
}

/**
 * Reads the average cores a run used.
 *
 * @param outcome - The run's record.
 * @returns The CPU time over the duration; 0 for a run of no duration.
 */
export function readCores(outcome: Outcome): number {
	return outcome.duration > 0 ? outcome.cpu / outcome.duration : 0
}

/**
 * Checks whether a run's record breaches the per-run threshold.
 *
 * @param outcome - The run's record, or undefined when it cannot be read.
 * @param threshold - The per-run threshold.
 * @returns True for an unreadable record, a capped run, an exit of 69 or 70, and a measure past the
 * threshold; false otherwise.
 */
export function isBreach(outcome: Outcome | undefined, threshold: Threshold): boolean {
	return (
		outcome === undefined ||
		outcome.code === CAPPED_CODE ||
		outcome.code === HELD_CODE ||
		outcome.code === BREACH_CODE ||
		outcome.duration > threshold.duration ||
		readCores(outcome) > threshold.cores ||
		outcome.memory > threshold.memory ||
		outcome.processes > threshold.processes
	)
}

/**
 * Reads the footprint a light ticket counts from its command's records.
 *
 * @param outcomes - The records, none of which breaches.
 * @returns The largest cores, memory, and process count across the records.
 */
export function measurePeak(outcomes: readonly Outcome[]): Usage {
	return {
		cores: Math.max(0, ...outcomes.map(readCores)),
		memory: Math.max(0, ...outcomes.map((outcome) => outcome.memory)),
		processes: Math.max(0, ...outcomes.map((outcome) => outcome.processes)),
	}
}

/**
 * Checks whether a run's record proves its command: it breaches nothing, exits 0, and sampled a
 * process.
 *
 * @remarks
 * A failed exit, such as 1 or 127, breaches nothing, so it keeps a seeded light command light, but it
 * proves nothing; nor does a run whose samples read no process.
 *
 * @param outcome - The run's record, or undefined when it cannot be read.
 * @param threshold - The per-run threshold.
 * @returns True for a readable record within the threshold with exit 0 and at least one process;
 * false otherwise.
 */
export function isCleanOutcome(
	outcome: Outcome | undefined,
	threshold: Threshold,
): outcome is Outcome {
	return (
		outcome !== undefined &&
		!isBreach(outcome, threshold) &&
		outcome.code === 0 &&
		outcome.processes > 0
	)
}

/**
 * Reads the state a key's or a family's fresh records hold.
 *
 * @param outcomes - The latest fresh records.
 * @param threshold - The per-run threshold.
 * @returns `breach` when one record breaches, `proven` when {@link RECENT_RUNS} records are clean,
 * and `unproven` otherwise.
 */
export function summarizeOutcomes(
	outcomes: ReadonlyArray<Outcome | undefined>,
	threshold: Threshold,
): HistoryState {
	if (outcomes.some((outcome) => isBreach(outcome, threshold))) return 'breach'
	return filterCleanOutcomes(outcomes, threshold).length >= RECENT_RUNS ? 'proven' : 'unproven'
}

/**
 * Classifies a ticket from its flags, its seed, its key's records, and its family's records.
 *
 * @remarks
 * The first rule that applies decides: `solo`, `edits`, and a heavy seed run heavy; a key with a
 * breaching record runs heavy; a proven key runs light at its records' peak; a light seed whose family
 * is proven runs light at the family's peak; any other light seed runs light at the threshold; and
 * any other command runs heavy as `unproven`. A heavy seed stays heavy whatever its records hold.
 *
 * @param input - The ticket's flags, seed, records, and limits.
 * @returns The footprint the ticket counts, undefined for a heavy ticket, and its basis.
 */
export function classifyTicket(input: ClassificationInput): Classification {
	const { threshold } = input.limits
	if (input.solo) return { light: undefined, basis: 'solo' }
	if (input.edits) return { light: undefined, basis: 'edits' }
	if (input.seed === 'heavy') return { light: undefined, basis: 'heavy' }
	const keyState = summarizeOutcomes(input.outcomes, threshold)
	if (keyState === 'breach') return { light: undefined, basis: 'breach' }
	if (keyState === 'proven') {
		return { light: measurePeak(filterCleanOutcomes(input.outcomes, threshold)), basis: 'records' }
	}
	if (input.seed !== 'light') return { light: undefined, basis: 'unproven' }
	const family = input.familyOutcomes ?? []
	if (summarizeOutcomes(family, threshold) === 'proven') {
		return { light: measurePeak(filterCleanOutcomes(family, threshold)), basis: 'family' }
	}
	const { cores, memory, processes } = threshold
	return { light: { cores, memory, processes }, basis: 'threshold' }
}

/**
 * Filters the records that prove their command.
 *
 * @param outcomes - The records.
 * @param threshold - The per-run threshold.
 * @returns The records {@link isCleanOutcome} accepts, in order.
 */
export function filterCleanOutcomes(
	outcomes: ReadonlyArray<Outcome | undefined>,
	threshold: Threshold,
): readonly Outcome[] {
	return outcomes.flatMap((outcome) => (isCleanOutcome(outcome, threshold) ? [outcome] : []))
}

/**
 * Reads the median duration of a key's records.
 *
 * @param outcomes - The records.
 * @returns The middle duration of the readable records, the rounded mean of the two middle ones for
 * an even count; undefined when no record is readable.
 */
export function readMedianDuration(
	outcomes: ReadonlyArray<Outcome | undefined>,
): number | undefined {
	const durations = outcomes
		.flatMap((outcome) => (outcome === undefined ? [] : [outcome.duration]))
		.toSorted((left, right) => left - right)
	const middle = Math.floor(durations.length / 2)
	const high = durations[middle]
	if (high === undefined) return undefined
	const low = durations[middle - 1]
	return durations.length % 2 === 1 || low === undefined ? high : Math.round((low + high) / 2)
}

/**
 * Checks whether light footprints fit the slots and every budget together.
 *
 * @param usages - The footprints of the light holders and the arrival.
 * @param limits - The limits.
 * @returns True when the count fits `slots` and each summed measure fits its budget; false otherwise.
 */
export function fitsBudget(usages: readonly Usage[], limits: Limits): boolean {
	const total = usages.reduce(
		(sum, usage) => ({
			cores: sum.cores + usage.cores,
			memory: sum.memory + usage.memory,
			processes: sum.processes + usage.processes,
		}),
		{ cores: 0, memory: 0, processes: 0 },
	)
	return (
		usages.length <= limits.slots &&
		total.cores <= limits.budget.cores &&
		total.memory <= limits.budget.memory &&
		total.processes <= limits.budget.processes
	)
}

/**
 * Splits a command into the words a seed reads.
 *
 * @remarks
 * A path, absolute or relative, contributes its base name alone, so neither a checkout's location
 * nor the folder a test file sits in seeds a command: `tests/journeys/` reads as `journeys`, and
 * `tests/src/browser/captures/Portfolio.test.ts` reads as its file name.
 *
 * @param args - The arguments after the executable.
 * @returns The lowercase alphanumeric words.
 */
export function readWords(args: readonly string[]): readonly string[] {
	return args.flatMap((argument) => {
		const normalized = argument.replaceAll('\\', '/')
		return (normalized.includes('/') ? basename(normalized) : normalized)
			.toLowerCase()
			.split(/[^a-z0-9]+/u)
			.filter((word) => word !== '')
	})
}

/**
 * Reads a tool's name from an executable or script path.
 *
 * @param path - The path.
 * @returns The lowercase base name without its extension, `npm-cli` and `npx-cli` read as `npm` and
 * `npx`.
 */
export function readToolName(path: string): string {
	const name = basename(path.replaceAll('\\', '/'))
		.toLowerCase()
		.replace(/\.(?:exe|cmd|bat|ps1|js|mjs|cjs|ts|mts|cts)$/u, '')
	return name.replace(/-cli$/u, '')
}

/**
 * Reads the tool a command runs and the tool's arguments, past Node, `cmd /c`, `npx`, `pnpx`,
 * `bunx`, and a package manager's `exec`, `x`, or `dlx` verb.
 *
 * @remarks
 * `cmd /c` reads through only when the word after `/c` holds no whitespace and no argument after it
 * holds a {@link SHELL_OPERATORS} member, so `cmd /c npm run check` reads as npm and
 * `cmd /c "npm run check && npm test"` reads as `cmd`.
 *
 * @param command - The command and its arguments.
 * @returns The tool's name followed by its arguments; empty for inline Node code, inline exec text,
 * or no script.
 */
export function readTool(command: readonly string[]): readonly string[] {
	const [executable, ...rest] = command
	if (executable === undefined) return []
	const name = readToolName(executable)
	if (
		name === 'cmd' &&
		rest[0]?.toLowerCase() === '/c' &&
		rest[1] !== undefined &&
		!/\s/u.test(rest[1]) &&
		!rest
			.slice(1)
			.some((argument) => SHELL_OPERATORS.some((operator) => argument.includes(operator)))
	) {
		return readTool(rest.slice(1))
	}
	if (name === 'node') {
		const script = rest.findIndex((argument) => !argument.startsWith('-'))
		const flags = script === -1 ? rest : rest.slice(0, script)
		if (script === -1 || flags.some((flag) => ['-e', '--eval', '-p', '--print'].includes(flag))) {
			return []
		}
		return readTool(rest.slice(script))
	}
	if (NPX_TOOLS.includes(name)) return readExecTool(rest, EXEC_VALUE_FLAGS[name])
	if (MANAGERS.includes(name)) {
		const flags = MANAGER_VALUE_FLAGS[name] ?? []
		const verb = rest.findIndex(
			(argument, index) => !argument.startsWith('-') && !flags.includes(rest[index - 1] ?? ''),
		)
		if (EXEC_VERBS.includes(rest[verb] ?? '')) {
			return readExecTool(rest.slice(verb + 1), EXEC_VALUE_FLAGS[name])
		}
	}
	return [name, ...rest]
}

/**
 * Reads the tool an `npx` or `npm exec` call runs, from the arguments after the verb.
 *
 * @remarks
 * The tool is the first argument before a bare `--` that is neither a flag nor the value of a
 * listed flag, else the first argument after the bare `--`. A flag {@link EXEC_INLINE_FLAGS} names
 * before the tool runs shell text instead.
 *
 * @param args - The arguments after `npx` or after the exec verb.
 * @param valueFlags - The flags that take a separate value, from {@link EXEC_VALUE_FLAGS}. Default:
 * none.
 * @returns The tool's name followed by its arguments; empty for inline text or no tool.
 */
export function readExecTool(
	args: readonly string[],
	valueFlags: readonly string[] = [],
): readonly string[] {
	const end = args.indexOf('--')
	const named = args.findIndex(
		(argument, index) =>
			(end === -1 || index < end) &&
			!argument.startsWith('-') &&
			!valueFlags.includes(args[index - 1] ?? ''),
	)
	const start = named !== -1 ? named : end === -1 ? -1 : end + 1
	if (start === -1 || start >= args.length) return []
	const inline = args
		.slice(0, start)
		.some(
			(flag) =>
				EXEC_INLINE_FLAGS.includes(flag) ||
				EXEC_INLINE_FLAGS.some((name) => flag.startsWith(`${name}=`)),
		)
	return inline ? [] : readTool(args.slice(start))
}

/**
 * Checks whether a command is a `mutate --restore` run, which writes source files back.
 *
 * @param command - The command and its arguments.
 * @returns True for a `mutate` call with its restore flag before any bare `--`; false otherwise.
 */
export function matchesRestore(command: readonly string[]): boolean {
	const [tool, ...args] = readTool(command)
	if (tool !== MUTATION_TOOL) return false
	const end = args.indexOf('--')
	return (end === -1 ? args : args.slice(0, end)).some(
		(flag) => flag === RESTORE_FLAG || flag.startsWith(`${RESTORE_FLAG}=`),
	)
}

/**
 * Extracts the command a `mutate` run wraps.
 *
 * @param command - The command and its arguments.
 * @returns The arguments after the run's own bare `--`; undefined for any other command, or a
 * `mutate` call with no edits file or no wrapped command.
 */
export function extractMutation(command: readonly string[]): readonly string[] | undefined {
	const [tool, ...args] = readTool(command)
	if (tool !== MUTATION_TOOL) return undefined
	const end = args.indexOf('--')
	if (end === -1) return undefined
	const edits = args
		.slice(0, end)
		.some((flag) => flag === MUTATION_FLAG || flag.startsWith(`${MUTATION_FLAG}=`))
	const wrapped = args.slice(end + 1)
	return edits && wrapped.length > 0 ? wrapped : undefined
}

/**
 * Checks whether an executable path names Node.
 *
 * @param executable - The executable path or command token.
 * @returns True when the executable is `process.execPath`, `node`, or `node.exe`; false otherwise.
 */
export function isNodeExecutable(executable: string): boolean {
	if (executable === process.execPath) return true
	const base = basename(executable.replaceAll('\\', '/')).toLowerCase()
	return base === 'node' || base === 'node.exe'
}

/**
 * Resolves a wrapper executable or package entry path to its canonical tool name.
 *
 * @param path - The executable or script path.
 * @param viaNode - If `true`, matches only package-entry and `.bin` paths; if `false`, matches direct
 * binary names as well.
 * @returns The canonical tool name, or undefined when the path is not a listed wrapper.
 */
export function resolveCanonicalTool(path: string, viaNode: boolean): string | undefined {
	const normalized = path.replaceAll('\\', '/')
	const base = basename(normalized).toLowerCase()
	for (const [tool, spec] of Object.entries(CANONICAL_TOOLS)) {
		if (spec.entry.test(normalized) || (!viaNode && spec.direct.includes(base))) return tool
	}
	return undefined
}

/**
 * Strips matching value flags and their equals or separate values from an argument list.
 *
 * @param args - The arguments to filter.
 * @param matchesBare - Tests whether an argument is a matching flag without `=`.
 * @param matchesEquals - Tests whether an argument is a matching flag in `--flag=value` form.
 * @param index - The current position in `args`.
 * @param acc - The kept arguments accumulated so far.
 * @returns The arguments with every matching flag and its value removed.
 */
export function stripFlagList(
	args: readonly string[],
	matchesBare: (flag: string) => boolean,
	matchesEquals: (flag: string) => boolean,
	index = 0,
	acc: readonly string[] = [],
): readonly string[] {
	if (index >= args.length) return acc
	const arg = args[index]
	if (arg === undefined) return acc
	if (matchesEquals(arg)) return stripFlagList(args, matchesBare, matchesEquals, index + 1, acc)
	if (matchesBare(arg)) {
		const next = args[index + 1]
		const step = next !== undefined && (!next.startsWith('-') || next === '-') ? 2 : 1
		return stripFlagList(args, matchesBare, matchesEquals, index + step, acc)
	}
	return stripFlagList(args, matchesBare, matchesEquals, index + 1, [...acc, arg])
}

/**
 * Splits listed `--flag=value` arguments into separate flag and value tokens outside regex flags.
 *
 * @param args - The arguments.
 * @param flags - The flags whose equals form splits.
 * @returns The arguments with each listed `--flag=value` outside {@link REGEX_FLAGS} values
 * split into `['--flag', 'value']`.
 */
export function splitEqualsFlags(
	args: readonly string[],
	flags: readonly string[],
): readonly string[] {
	return args.flatMap((arg, index) => {
		const previous = args[index - 1]
		if (previous !== undefined && REGEX_FLAGS.includes(previous)) return [arg]
		const flag = flags.find((name) => arg.startsWith(`${name}=`))
		return flag === undefined ? [arg] : [flag, arg.slice(flag.length + 1)]
	})
}

/**
 * Normalizes Windows backslashes to forward slashes in positional path arguments outside regex flags.
 *
 * @remarks
 * Slash rewriting runs only when `process.platform === 'win32'`, leaving regex values immediately
 * following `-t`, `--testNamePattern`, and `--tags-filter` untouched.
 *
 * @param args - The tool arguments.
 * @returns The arguments with Windows positional path separators normalized to `/`.
 */
export function normalizeCommandPaths(args: readonly string[]): readonly string[] {
	if (process.platform !== 'win32') return [...args]
	return args.map((arg, index) => {
		const previous = args[index - 1]
		if (arg.startsWith('-') || (previous !== undefined && REGEX_FLAGS.includes(previous))) {
			return arg
		}
		return arg.replaceAll('\\', '/')
	})
}

/**
 * Normalizes the wrapped tool command inside an `npx` or package-manager exec invocation.
 *
 * @param args - The arguments after `npx` or after the exec verb.
 * @param valueFlags - The flags that take a separate value before the wrapped tool.
 * @returns The arguments with the wrapped command normalized; unchanged for inline shell text.
 */
export function normalizeExecArguments(
	args: readonly string[],
	valueFlags: readonly string[] = [],
): readonly string[] {
	const end = args.indexOf('--')
	const named = args.findIndex(
		(argument, index) =>
			(end === -1 || index < end) &&
			!argument.startsWith('-') &&
			!valueFlags.includes(args[index - 1] ?? ''),
	)
	const start = named !== -1 ? named : end === -1 ? -1 : end + 1
	if (start === -1 || start >= args.length) return [...args]
	const inline = args
		.slice(0, start)
		.some(
			(flag) =>
				EXEC_INLINE_FLAGS.includes(flag) ||
				EXEC_INLINE_FLAGS.some((name) => flag.startsWith(`${name}=`)),
		)
	return inline ? [...args] : [...args.slice(0, start), ...normalizeCommand(args.slice(start))]
}

/**
 * Normalizes the arguments of a single resolved tool for history keying.
 *
 * @param tool - The resolved tool name.
 * @param args - The arguments after the tool or script path.
 * @returns The normalized argument list.
 */
export function normalizeToolArguments(tool: string, args: readonly string[]): readonly string[] {
	if (NPX_TOOLS.includes(tool)) {
		return normalizeExecArguments(args, EXEC_VALUE_FLAGS[tool])
	}
	if (MANAGERS.includes(tool)) {
		const flags = MANAGER_VALUE_FLAGS[tool] ?? []
		const verb = args.findIndex(
			(argument, index) => !argument.startsWith('-') && !flags.includes(args[index - 1] ?? ''),
		)
		if (verb !== -1 && EXEC_VERBS.includes(args[verb] ?? '')) {
			return [
				...args.slice(0, verb + 1),
				...normalizeExecArguments(args.slice(verb + 1), EXEC_VALUE_FLAGS[tool]),
			]
		}
		return normalizeCommandPaths(args)
	}
	if (tool === MUTATION_TOOL) {
		const end = args.indexOf('--')
		if (end === -1) return normalizeCommandPaths(args)
		const own = stripFlagList(
			args.slice(0, end),
			(flag) => flag === MUTATION_FLAG,
			(flag) => flag.startsWith(`${MUTATION_FLAG}=`),
		)
		return [...normalizeCommandPaths(own), '--', ...normalizeCommand(args.slice(end + 1))]
	}
	if (tool === 'vitest') {
		const stripped = stripFlagList(
			args,
			(flag) => OUTPUT_FILE_PATTERN.test(flag),
			(flag) => flag.startsWith(`${OUTPUT_FILE_FLAG}=`) || /^--outputFile\.[^=]+=/u.test(flag),
		)
		return normalizeCommandPaths(splitEqualsFlags(stripped, SPLIT_FLAGS['vitest'] ?? []))
	}
	if (tool === 'tsc' || tool === 'vue-tsc') {
		return normalizeCommandPaths(splitEqualsFlags(args, SPLIT_FLAGS[tool] ?? []))
	}
	if (tool === 'steps') {
		return normalizeCommandPaths(
			stripFlagList(
				args,
				(flag) => flag === JOURNAL_FLAG,
				(flag) => flag.startsWith(`${JOURNAL_FLAG}=`),
			),
		)
	}
	if (OUT_TOOLS.includes(tool)) {
		const end = args.indexOf('--')
		if (end !== -1 && tool === 'receipt') {
			const own = stripFlagList(
				args.slice(0, end),
				(flag) => flag === OUT_FLAG,
				(flag) => flag.startsWith(`${OUT_FLAG}=`),
			)
			return [...normalizeCommandPaths(own), '--', ...normalizeCommand(args.slice(end + 1))]
		}
		return normalizeCommandPaths(
			stripFlagList(
				args,
				(flag) => flag === OUT_FLAG,
				(flag) => flag.startsWith(`${OUT_FLAG}=`),
			),
		)
	}
	if (SHELL_TOOLS.includes(tool)) return [...args]
	return normalizeCommandPaths(args)
}

/**
 * Normalizes a command whose leading executable is not `node` or `cmd`.
 *
 * @param command - The command and its arguments.
 * @returns The canonicalized command array.
 */
export function normalizeToolCommand(command: readonly string[]): readonly string[] {
	const [executable, ...rest] = command
	if (executable === undefined) return []
	const canonical = resolveCanonicalTool(executable, false)
	const tool = canonical ?? readToolName(executable)
	return [canonical ?? executable, ...normalizeToolArguments(tool, rest)]
}

/**
 * Normalizes a command to the arguments its key hashes.
 *
 * @remarks
 * Leading wrappers (`npm-cli.js`, `npm.cmd`, `npx-cli.js`, `npx.cmd`, `vitest.mjs`, `.bin` and
 * package entries for `oxlint`, `oxfmt`, `tsc`, and `vue-tsc`, and `node.exe` or `process.execPath`
 * with a non-`-e`/`-p` script) canonicalize to one invocation form while preserving inline Node and
 * shell text, filter/selector flags, and script distinctness. Transient output flags (`--edits` on
 * `mutate` before `--`, `--outputFile*` on `vitest`, `--journal` on `steps`, and `--out` on
 * `wave`, `discovery`, `titles`, `census`, `interleave`, `result`, and `receipt`) are stripped,
 * `--project`/`--config`/`--reporter` on `vitest` and `--project` on `tsc`/`vue-tsc` split their
 * `=` form, and on `process.platform === 'win32'` positional paths outside regex flags (`-t`,
 * `--testNamePattern`, `--tags-filter`) rewrite `\` to `/`.
 *
 * @param command - The command and its arguments.
 * @returns The normalized command arguments; satisfies `readSeed(normalizeCommand(c)) === readSeed(c)`
 * and `renderFamily(normalizeCommand(c)) === renderFamily(c)`.
 */
export function normalizeCommand(command: readonly string[]): readonly string[] {
	const [executable, ...rest] = command
	if (executable === undefined) return []
	const name = readToolName(executable)
	if (
		name === 'cmd' &&
		rest[0]?.toLowerCase() === '/c' &&
		rest[1] !== undefined &&
		!/\s/u.test(rest[1]) &&
		!rest
			.slice(1)
			.some((argument) => SHELL_OPERATORS.some((operator) => argument.includes(operator)))
	) {
		return [executable, rest[0], ...normalizeCommand(rest.slice(1))]
	}
	if (isNodeExecutable(executable)) {
		const script = rest.findIndex((argument) => !argument.startsWith('-'))
		const flags = script === -1 ? rest : rest.slice(0, script)
		if (
			script === -1 ||
			flags.some(
				(flag) =>
					['-e', '--eval', '-p', '--print'].includes(flag) ||
					flag.startsWith('--eval=') ||
					flag.startsWith('--print='),
			)
		) {
			return [...command]
		}
		const target = rest[script]
		if (target === undefined) return [...command]
		if (script === 0) {
			const canonical = resolveCanonicalTool(target, true)
			if (canonical !== undefined) return normalizeToolCommand([canonical, ...rest.slice(1)])
		}
		const scriptPath = target.replaceAll('\\', '/')
		return [
			'node',
			...flags,
			scriptPath,
			...normalizeToolArguments(readToolName(scriptPath), rest.slice(script + 1)),
		]
	}
	return normalizeToolCommand(command)
}

/**
 * Normalizes a working directory for the comparison that decides whether two tickets share it.
 *
 * @remarks
 * Every side of the comparison passes through this one function. It reads the real path through
 * `realpathSync.native`, which returns the name and the case the file system stores, so two
 * spellings of one directory compare equal without folding case.
 *
 * @param path - The directory.
 * @returns The real path; the resolved path when it cannot be read, as for a vanished directory.
 */
export function normalizeDirectory(path: string): string {
	try {
		return realpathSync.native(path)
	} catch {
		return resolvePath(path)
	}
}

/**
 * Checks whether two working directories share source.
 *
 * @remarks
 * Both sides pass through {@link normalizeDirectory}, so a child directory, such as a check run from
 * `packages/a`, shares source with a mutation at the checkout root, and the reverse.
 *
 * @param left - One directory.
 * @param right - The other directory.
 * @returns True when the two normalize to one directory or one sits inside the other at a separator
 * boundary; false otherwise.
 */
export function sharesDirectory(left: string, right: string): boolean {
	const one = normalizeDirectory(left)
	const other = normalizeDirectory(right)
	return one === other || matchesInside(one, other) || matchesInside(other, one)
}

/**
 * Checks whether a normalized path sits inside another at a separator boundary.
 *
 * @param inner - The path that might sit inside.
 * @param outer - The path that might contain it.
 * @returns True when `inner` opens with `outer` and a separator; false otherwise, the same path
 * included.
 */
export function matchesInside(inner: string, outer: string): boolean {
	return inner.startsWith(outer.endsWith(sep) ? outer : `${outer}${sep}`)
}

/**
 * Reads the positional arguments of a command, skipping each value of a value-taking flag.
 *
 * @param args - The arguments.
 * @param valueFlags - The flags that take a separate value.
 * @returns The arguments that are neither a flag nor the value of a listed or dotted flag.
 */
export function readOperands(
	args: readonly string[],
	valueFlags: readonly string[],
): readonly string[] {
	return args.filter(
		(argument, index) =>
			!argument.startsWith('-') &&
			!valueFlags.includes(args[index - 1] ?? '') &&
			!DOTTED_FLAG.test(args[index - 1] ?? ''),
	)
}

/**
 * Checks whether a list of heavy names covers a script or project name.
 *
 * @param name - The script or project name.
 * @param names - The heavy names: an entry ending in `:` covers each longer name it opens, and any
 * other entry covers the name equal to it.
 * @returns True if an entry covers the name; false otherwise.
 */
export function matchesHeavyName(name: string, names: readonly string[]): boolean {
	return names.some((entry) =>
		entry.endsWith(':') ? name.length > entry.length && name.startsWith(entry) : name === entry,
	)
}

/**
 * Reads the lane a package script's name seeds.
 *
 * @param name - The script's name.
 * @returns `heavy` for a script {@link HEAVY_SCRIPTS} names and a `test:` suite of a whole browser
 * or styles face, such as `test:src:browser`, `test:app:vue`, or `test:src:styles`, as
 * {@link readVitestSeed} reads its project; `light` for a type, format, or lint check and any other
 * `test:` suite; and undefined for any other script.
 */
export function readScriptSeed(name: string): Seed | undefined {
	if (
		matchesHeavyName(name, HEAVY_SCRIPTS) ||
		(SCOPED_SCRIPT.test(name) && BROWSER_PROJECT.test(name))
	) {
		return 'heavy'
	}
	return CHECK_SCRIPT.test(name) || SCOPED_SCRIPT.test(name) ? 'light' : undefined
}

/**
 * Reads the lane a Vitest command seeds.
 *
 * @param args - The arguments after `vitest`.
 * @returns `heavy` for `bench` mode, or a run of every project, of several projects, of a project
 * {@link HEAVY_PROJECTS} names, or of a whole browser or styles project; `light` for a run of named
 * test files or one other project; undefined for any other run or mode.
 */
export function readVitestSeed(args: readonly string[]): Seed | undefined {
	const [mode, ...operands] = readOperands(args, VITEST_VALUE_FLAGS)
	if (mode === 'bench') return 'heavy'
	if (mode !== 'run') return undefined
	const projects = readProjects(args)
	if (
		projects.length > 1 ||
		projects.some((project) => project.includes('*') || matchesHeavyName(project, HEAVY_PROJECTS))
	) {
		return 'heavy'
	}
	const files = operands.filter((operand) => TEST_FILE.test(operand))
	if (files.length === 0 && projects.some((project) => BROWSER_PROJECT.test(project)))
		return 'heavy'
	if (files.length > 0 || projects.length === 1) return 'light'
	return projects.length === 0 && operands.length === 0 ? 'heavy' : undefined
}

/**
 * Reads the lane a command's kind seeds.
 *
 * @remarks
 * Heavy wins: a word that names a journey, a study, a capture, a live-service run, or the release
 * chain seeds heavy wherever it appears, before any light kind is read. A `mutate` run, which edits
 * source and writes it back, seeds heavy whatever it wraps, `--restore` included.
 *
 * @param command - The command and its arguments.
 * @returns The seeded lane, or undefined when no kind names the command.
 */
export function readSeed(command: readonly string[]): Seed | undefined {
	const normalized = normalizeCommand(command)
	if (readWords(normalized.slice(1)).some((word) => HEAVY_WORDS.includes(word))) return 'heavy'
	const [tool, ...args] = readTool(normalized)
	if (tool === undefined) return undefined
	if (HEAVY_TOOLS.includes(tool) || tool === MUTATION_TOOL) return 'heavy'
	if (MANAGERS.includes(tool)) {
		const [verb, script] = readOperands(args, MANAGER_VALUE_FLAGS[tool] ?? [])
		if (verb === undefined) return undefined
		if (HEAVY_VERBS.includes(verb)) return 'heavy'
		return (verb === 'run' || verb === 'run-script') && script !== undefined
			? readScriptSeed(script)
			: undefined
	}
	if (tool === 'vitest') return readVitestSeed(args)
	if (tool === 'oxfmt' || tool === 'prettier') return args.includes('--check') ? 'light' : undefined
	if (tool === 'oxlint' || tool === 'eslint') {
		return args.some((argument) => argument.startsWith('--fix')) ? undefined : 'light'
	}
	if (tool === 'tsc' || tool === 'vue-tsc') return args.includes('--noEmit') ? 'light' : undefined
	return undefined
}

/**
 * Reads the Vitest projects a command names outside value-taking flags, in both the separate and
 * the equals form.
 *
 * @param args - The arguments after `vitest`.
 * @returns Each `--project` value, in order.
 */
export function readProjects(args: readonly string[]): readonly string[] {
	return args.flatMap((argument, index) => {
		const previous = args[index - 1]
		if (previous === '--project') return [argument]
		if (previous !== undefined && VITEST_VALUE_FLAGS.includes(previous)) return []
		return argument.startsWith('--project=') ? [argument.slice('--project='.length)] : []
	})
}

/**
 * Checks whether a command is a `mutate` run that edits source in its working directory.
 *
 * @param command - The command and its arguments.
 * @returns True for a `mutate` run with an edits file and a wrapped command, and for a
 * `mutate --restore` run; false otherwise.
 */
export function matchesEdits(command: readonly string[]): boolean {
	return extractMutation(command) !== undefined || matchesRestore(command)
}

/**
 * Renders the family a command belongs to: its tool and the mode it runs the tool in.
 *
 * @remarks
 * A package manager's family is `<tool>:run:<script>` for `run` and `run-script`, and
 * `<tool>:<verb>` for any other verb. Vitest's is `vitest:<mode>:<projects>:<files|all>`, its
 * projects sorted and joined by commas, or `*` for none. A format tool reads `check` or `write`, a
 * lint tool `fix` or `check`, a type checker `check` or `emit`, and a `mutate` run `mutate`; any other
 * tool is its name alone.
 *
 * @param command - The command and its arguments.
 * @returns The family; undefined when the command names no tool, as inline Node code does.
 */
export function renderFamily(command: readonly string[]): string | undefined {
	const [tool, ...args] = readTool(normalizeCommand(command))
	if (tool === undefined) return undefined
	if (MANAGERS.includes(tool)) {
		const [verb, script] = readOperands(args, MANAGER_VALUE_FLAGS[tool] ?? [])
		if (verb === undefined) return tool
		return (verb === 'run' || verb === 'run-script') && script !== undefined
			? `${tool}:run:${script}`
			: `${tool}:${verb}`
	}
	if (tool === 'vitest') {
		const [first, ...rest] = readOperands(args, VITEST_VALUE_FLAGS)
		const moded = first !== undefined && VITEST_MODE.test(first)
		const operands = moded || first === undefined ? rest : [first, ...rest]
		const projects = [...new Set(readProjects(args))].toSorted()
		return [
			'vitest',
			moded ? first : 'none',
			projects.length === 0 ? '*' : projects.join(','),
			operands.some((operand) => TEST_FILE.test(operand)) ? 'files' : 'all',
		].join(':')
	}
	if (tool === 'oxfmt' || tool === 'prettier') {
		return `${tool}:${args.includes('--check') ? 'check' : 'write'}`
	}
	if (tool === 'oxlint' || tool === 'eslint') {
		return `${tool}:${args.some((argument) => argument.startsWith('--fix')) ? 'fix' : 'check'}`
	}
	if (tool === 'tsc' || tool === 'vue-tsc') {
		return `${tool}:${args.includes('--noEmit') ? 'check' : 'emit'}`
	}
	return tool
}

/**
 * Renders the key of a family's run records.
 *
 * @param cwd - The real working directory.
 * @param family - The family {@link renderFamily} names.
 * @returns The hex sha256 of the marker `family`, the directory, and the family.
 */
export function renderFamilyKey(cwd: string, family: string): string {
	return createHash('sha256')
		.update(JSON.stringify(['family', cwd, family]))
		.digest('hex')
}

/**
 * Finds the root of the git checkout a directory sits in.
 *
 * @param cwd - The directory.
 * @returns The nearest directory at or above it that holds a `.git` entry; undefined when none does.
 */
export function findGitRoot(cwd: string): string | undefined {
	const directory = normalizeDirectory(cwd)
	if (existsSync(join(directory, '.git'))) return directory
	const parent = dirname(directory)
	return parent === directory ? undefined : findGitRoot(parent)
}

/**
 * Reads a file's text.
 *
 * @param path - The file.
 * @returns The text; undefined when the file cannot be read.
 */
export function readText(path: string): string | undefined {
	try {
		return readFileSync(path, 'utf8')
	} catch {
		return undefined
	}
}

/**
 * Reads the commit a directory's checkout has checked out, from its files alone.
 *
 * @remarks
 * The read starts no process. It follows a `.git` file's `gitdir:` line to a worktree's directory,
 * that directory's `commondir` to the shared refs, and a symbolic `HEAD` to a loose ref or a
 * `packed-refs` line.
 *
 * @param cwd - The directory.
 * @returns The 40-digit lowercase hex commit; undefined outside a checkout, for an unborn branch, or
 * when a file cannot be read.
 */
export function readCommit(cwd: string): string | undefined {
	const root = findGitRoot(cwd)
	if (root === undefined) return undefined
	const dotGit = join(root, '.git')
	const pointer = /^gitdir:\s*(.+)$/mu.exec(readText(dotGit) ?? '')?.[1]?.trim()
	const gitDirectory = pointer === undefined ? dotGit : resolvePath(root, pointer)
	const shared = readText(join(gitDirectory, 'commondir'))?.trim()
	const common =
		shared === undefined || shared === '' ? gitDirectory : resolvePath(gitDirectory, shared)
	const head = readText(join(gitDirectory, 'HEAD'))?.trim()
	if (head === undefined) return undefined
	const ref = /^ref:\s*(.+)$/u.exec(head)?.[1]?.trim()
	if (ref === undefined) return COMMIT_PATTERN.test(head) ? head : undefined
	const loose = (readText(join(gitDirectory, ref)) ?? readText(join(common, ref)))?.trim()
	if (loose !== undefined && COMMIT_PATTERN.test(loose)) return loose
	return (readText(join(common, 'packed-refs')) ?? '')
		.split(/\r\n|\n/u)
		.map((line) => line.trim().split(' '))
		.find(
			([commit, name]) => name === ref && commit !== undefined && COMMIT_PATTERN.test(commit),
		)?.[0]
}

/**
 * Checks whether a value is an urgent board alert category.
 *
 * @param value - The value to check.
 * @returns True if a member of {@link BOARD_CATEGORIES}; false otherwise.
 */
export function isBoardCategory(value: unknown): value is BoardCategory {
	return BOARD_CATEGORIES.some((category) => category === value)
}

/**
 * Checks whether a value is a safe positive integer board sequence number.
 *
 * @param value - The value to check.
 * @returns True if `value` is a safe integer greater than 0; false otherwise.
 */
export function isBoardSequence(value: unknown): value is number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/**
 * Checks whether a value is an array of safe positive integer board sequence numbers.
 *
 * @param value - The value to check.
 * @returns True if `value` is an array of safe integers greater than 0; false otherwise.
 */
export function isBoardSequenceList(value: unknown): value is readonly number[] {
	return Array.isArray(value) && value.every((item) => isBoardSequence(item))
}

/**
 * Checks whether a value is a valid board message address.
 *
 * @param value - The value to check.
 * @returns True if `scope` is `checkout`, `repository`, or `session` and `target` is a non-empty
 * string; false otherwise.
 */
export function isBoardAddress(value: unknown): value is BoardAddress {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		'scope' in value &&
		(value.scope === 'checkout' || value.scope === 'repository' || value.scope === 'session') &&
		'target' in value &&
		typeof value.target === 'string' &&
		value.target !== ''
	)
}

/**
 * Removes VT control sequences, C0 and C1 control characters, and byte-order marks from alert text.
 *
 * @param text - The untrusted board text.
 * @returns The sanitized trimmed single-line text.
 */
export function sanitizeBoardText(text: string): string {
	return Array.from(stripVTControlCharacters(text), (character) => {
		const code = character.codePointAt(0) ?? 0
		if (code === 0xfeff) return ''
		if (code === 0x09 || code === 0x0a || code === 0x0d) return ' '
		if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return ''
		return character
	})
		.join('')
		.trim()
}

/**
 * Resolves the shared git common directory for a working directory from files alone.
 *
 * @remarks
 * The read starts no process and follows a `.git` file's `gitdir:` pointer and its `commondir`
 * file to the shared `.git` directory so linked worktrees resolve the same path as the main
 * checkout.
 *
 * @param cwd - The working directory.
 * @returns The normalized real path of the git common directory, or undefined outside a checkout
 * or when a git file or target directory cannot be read.
 */
export function resolveBoardCommonDir(cwd: string): string | undefined {
	try {
		const gitRoot = findGitRoot(cwd)
		if (gitRoot === undefined) return undefined
		const dotGit = join(gitRoot, '.git')
		const stats = statSync(dotGit)
		if (!stats.isDirectory() && !stats.isFile()) return undefined
		const pointer = stats.isDirectory()
			? undefined
			: /^gitdir:\s*(.+)$/mu.exec(readText(dotGit) ?? '')?.[1]?.trim()
		if (!stats.isDirectory() && (pointer === undefined || pointer === '')) return undefined
		const gitDirectory = pointer === undefined ? dotGit : resolvePath(gitRoot, pointer)
		const shared = readText(join(gitDirectory, 'commondir'))?.trim()
		const common =
			shared === undefined || shared === '' ? gitDirectory : resolvePath(gitDirectory, shared)
		if (!statSync(common).isDirectory()) return undefined
		return normalizeDirectory(common)
	} catch {
		return undefined
	}
}

/**
 * Reads one regular board message file as a protocol-1 local-host record, skipping malformed or
 * symlinked files.
 *
 * @param filePath - The message file path.
 * @param sequence - The message sequence derived from the file name.
 * @param localHost - The current host name.
 * @returns The parsed record, or undefined when unreadable, symlinked, wrong-protocol, from
 * another host, or invalid against the board schema.
 */
export function readBoardRecord(
	filePath: string,
	sequence: number,
	localHost: string,
): BoardRecord | undefined {
	try {
		const stats = lstatSync(filePath)
		if (stats.isSymbolicLink() || !stats.isFile()) return undefined
		const parsed = parseText(readFileSync(filePath, 'utf8'))
		if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return undefined
		if (!('protocol' in parsed) || parsed.protocol !== BOARD_PROTOCOL) return undefined
		if (
			!('host' in parsed) ||
			typeof parsed.host !== 'string' ||
			parsed.host === '' ||
			parsed.host !== localHost
		) {
			return undefined
		}
		if (!('sender' in parsed) || typeof parsed.sender !== 'string' || parsed.sender === '') {
			return undefined
		}
		if (!('platform' in parsed) || typeof parsed.platform !== 'string') return undefined
		if (!('cwd' in parsed) || typeof parsed.cwd !== 'string') return undefined
		if (
			!('posted' in parsed) ||
			typeof parsed.posted !== 'number' ||
			!Number.isFinite(parsed.posted)
		) {
			return undefined
		}
		if (
			!('expiry' in parsed) ||
			typeof parsed.expiry !== 'number' ||
			!Number.isFinite(parsed.expiry)
		) {
			return undefined
		}
		if (
			'repository' in parsed &&
			parsed.repository !== undefined &&
			typeof parsed.repository !== 'string'
		) {
			return undefined
		}
		if (
			'category' in parsed &&
			parsed.category !== undefined &&
			!isBoardCategory(parsed.category)
		) {
			return undefined
		}
		if ('topic' in parsed && parsed.topic !== undefined && typeof parsed.topic !== 'string') {
			return undefined
		}
		if ('address' in parsed && parsed.address !== undefined && !isBoardAddress(parsed.address)) {
			return undefined
		}
		if ('text' in parsed && parsed.text !== undefined && typeof parsed.text !== 'string') {
			return undefined
		}
		if ('file' in parsed && parsed.file !== undefined && typeof parsed.file !== 'string') {
			return undefined
		}
		if (
			'retracts' in parsed &&
			parsed.retracts !== undefined &&
			!isBoardSequence(parsed.retracts)
		) {
			return undefined
		}
		if (
			'supersedes' in parsed &&
			parsed.supersedes !== undefined &&
			!isBoardSequenceList(parsed.supersedes)
		) {
			return undefined
		}
		const category =
			'category' in parsed && isBoardCategory(parsed.category) ? parsed.category : undefined
		const text = 'text' in parsed && typeof parsed.text === 'string' ? parsed.text : undefined
		const address =
			'address' in parsed && isBoardAddress(parsed.address) ? parsed.address : undefined
		const retracts =
			'retracts' in parsed && isBoardSequence(parsed.retracts) ? parsed.retracts : undefined
		const supersedes =
			'supersedes' in parsed && isBoardSequenceList(parsed.supersedes) ? parsed.supersedes : []
		return {
			sequence,
			sender: parsed.sender,
			...(category === undefined ? {} : { category }),
			...(text === undefined ? {} : { text }),
			expiry: parsed.expiry,
			...(address === undefined ? {} : { address }),
			...(retracts === undefined ? {} : { retracts }),
			supersedes,
		}
	} catch {
		return undefined
	}
}

/**
 * Reads active urgent board alerts matching a working directory, failing open to empty on any
 * fault.
 *
 * @remarks
 * The board root sits beside the lane root as `<dirname(root)>/board`. When its `messages`
 * directory is absent the read returns empty in one existence check; symlinked or unreadable
 * directories and malformed, foreign-host, wrong-protocol, expired, retracted, superseded, or
 * passive records are skipped without throwing.
 *
 * @param root - The lane queue root.
 * @param cwd - The working directory to match checkout and repository addresses against.
 * @param now - The current time in epoch milliseconds. Default: `Date.now()`.
 * @returns The matching active urgent alerts in ascending sequence order.
 */
export function readBoardAlerts(
	root: string,
	cwd: string,
	now: number = Date.now(),
): readonly BoardAlert[] {
	try {
		const boardRoot = join(dirname(root), BOARD_DIRECTORY)
		const messagesDir = join(boardRoot, BOARD_MESSAGES_DIRECTORY)
		if (!existsSync(messagesDir)) return []
		const parentStats = lstatSync(dirname(boardRoot))
		if (parentStats.isSymbolicLink() || !parentStats.isDirectory()) return []
		const boardStats = lstatSync(boardRoot)
		if (boardStats.isSymbolicLink() || !boardStats.isDirectory()) return []
		const messagesStats = lstatSync(messagesDir)
		if (messagesStats.isSymbolicLink() || !messagesStats.isDirectory()) return []
		const localHost = hostname()
		const entries = readdirSync(messagesDir)
			.flatMap((name) => {
				const match = BOARD_SEQUENCE_PATTERN.exec(name)
				return match?.[1] === undefined ? [] : [{ name, sequence: Number(match[1]) }]
			})
			.toSorted((left, right) => left.sequence - right.sequence)
		const records = entries.flatMap(({ name, sequence }) => {
			const record = readBoardRecord(join(messagesDir, name), sequence, localHost)
			return record === undefined ? [] : [record]
		})
		const dismissed = new Set<number>(
			records.flatMap((record) => [
				...(record.retracts === undefined ? [] : [record.retracts]),
				...record.supersedes,
			]),
		)
		const needsRepository = records.some(
			(record) =>
				!dismissed.has(record.sequence) &&
				record.retracts === undefined &&
				record.category !== undefined &&
				record.text !== undefined &&
				record.expiry > now &&
				record.address?.scope === 'repository',
		)
		const commonDir = needsRepository ? resolveBoardCommonDir(cwd) : undefined
		return records.flatMap((record): readonly BoardAlert[] => {
			if (dismissed.has(record.sequence)) return []
			if (record.retracts !== undefined) return []
			if (record.category === undefined || record.text === undefined) {
				return []
			}
			if (record.expiry <= now) return []
			if (record.address !== undefined) {
				if (record.address.scope === 'checkout' && !sharesDirectory(cwd, record.address.target)) {
					return []
				}
				if (
					record.address.scope === 'repository' &&
					(commonDir === undefined || commonDir !== normalizeDirectory(record.address.target))
				) {
					return []
				}
				if (record.address.scope === 'session') {
					return [
						{
							sequence: record.sequence,
							category: record.category,
							sender: record.sender,
							text: record.text,
							target: record.address.target,
						},
					]
				}
			}
			return [
				{
					sequence: record.sequence,
					category: record.category,
					sender: record.sender,
					text: record.text,
				},
			]
		})
	} catch {
		return []
	}
}

/**
 * Renders one urgent board alert as a sanitized single-line diagnostic for stderr.
 *
 * @param alert - The urgent board alert.
 * @returns The formatted stderr line.
 */
export function renderBoardAlert(alert: BoardAlert): string {
	const targetPart =
		alert.target === undefined ? '' : ` target=${quote(sanitizeBoardText(alert.target))}`
	return `lane: alert sequence=${String(alert.sequence)} category=${alert.category} sender=${quote(sanitizeBoardText(alert.sender))}${targetPart} text=${quote(sanitizeBoardText(alert.text))}`
}

/**
 * Prints matching urgent board alerts to stderr, failing open on any fault.
 *
 * @param root - The lane queue root.
 * @param cwd - The working directory to match against. Default: `process.cwd()`.
 * @param now - The current time in epoch milliseconds. Default: `Date.now()`.
 */
export function reportBoardAlerts(
	root: string,
	cwd: string = process.cwd(),
	now: number = Date.now(),
): void {
	try {
		for (const alert of readBoardAlerts(root, cwd, now)) {
			console.error(renderBoardAlert(alert))
		}
	} catch {
		// Board alerts are advisory and never interrupt lane operations.
	}
}

/**
 * Finds the checkout that captures a Vitest run's progress for a directory.
 *
 * @remarks
 * A checkout qualifies when its `.gitignore` ignores `tmp` at its root and its first Vite
 * configuration in {@link PROGRESS_PLUGIN_FILES} names `createProgressPlugin`, so an injected file
 * lands in an ignored directory and a plugin writes it. A checkout whose suites assert that no
 * progress instance runs, as `@orkestrel/test`'s do, names no plugin there and never qualifies.
 *
 * @param cwd - The working directory.
 * @returns The checkout's root; undefined when no checkout qualifies.
 */
export function findProgressRoot(cwd: string): string | undefined {
	const root = findGitRoot(cwd)
	if (root === undefined) return undefined
	const ignored = (readText(join(root, '.gitignore')) ?? '')
		.split(/\r\n|\n/u)
		.some((line) => /^\/?tmp\/?$/u.test(line.trim()))
	if (!ignored) return undefined
	const config = PROGRESS_PLUGIN_FILES.map((name) => join(root, name)).find((path) =>
		existsSync(path),
	)
	return config !== undefined && (readText(config) ?? '').includes('createProgressPlugin')
		? root
		: undefined
}

/**
 * Renders the name of an injected progress file.
 *
 * @param started - When the run started, in epoch milliseconds.
 * @param token - The run's token.
 * @returns The file name, opening with `lane-` and the start time at a fixed width.
 */
export function renderProgressName(started: number, token: string): string {
	return `lane-${String(started).padStart(ENDED_WIDTH, '0')}-${token}.jsonl`
}

/**
 * Resolves where a run's progress goes.
 *
 * @remarks
 * A variable the caller set, read by its name folded to lower case, wins and is never injected. Any
 * other run injects a file under the checkout {@link findProgressRoot} finds.
 *
 * @param cwd - The working directory.
 * @param env - The environment the launcher would inherit.
 * @param started - When the run started, in epoch milliseconds.
 * @param token - The run's token.
 * @returns The destination; undefined when the caller set no variable and no checkout qualifies.
 */
export function resolveProgressDestination(
	cwd: string,
	env: Readonly<Record<string, string | undefined>>,
	started: number,
	token: string,
): ProgressDestination | undefined {
	const provided = Object.entries(env).find(
		([name, value]) =>
			name.toLowerCase() === PROGRESS_VARIABLE.toLowerCase() && value !== undefined && value !== '',
	)?.[1]
	if (provided !== undefined) {
		return { path: resolvePath(cwd, provided), injected: false, directory: undefined }
	}
	const root = findProgressRoot(cwd)
	if (root === undefined) return undefined
	const directory = join(root, PROGRESS_DIRECTORY)
	return { path: join(directory, renderProgressName(started, token)), injected: true, directory }
}

/**
 * Prunes the injected progress files of a directory to those written inside
 * {@link HISTORY_AGE_MS}, at most the newest {@link PROGRESS_FILES}.
 *
 * @remarks
 * The prune reads only names {@link PROGRESS_FILE_PATTERN} matches, so a file the lane did not name
 * stays, and it throws nothing: a name the host refuses to list or remove stays and is reported as
 * skipped.
 *
 * @param directory - The directory that holds the progress files.
 * @param now - The current time in epoch milliseconds.
 * @returns The files removed, and the names skipped: the directory itself when it cannot be listed.
 */
export function pruneProgress(directory: string, now: number): Prune {
	const names = readHistoryNames(directory, '')
	if (names === undefined) return { removed: [], skipped: [directory] }
	const results = names
		.flatMap((name) => {
			const time = PROGRESS_FILE_PATTERN.exec(name)?.[1]
			return time === undefined ? [] : [{ name, time: Number(time) }]
		})
		.toSorted((left, right) => right.time - left.time || left.name.localeCompare(right.name))
		.filter((item, index) => index >= PROGRESS_FILES || item.time < now - HISTORY_AGE_MS)
		.map((item) => ({ name: item.name, removed: removeKey(directory, item.name, '') }))
	return {
		removed: results.flatMap((item) => (item.removed ? [item.name] : [])),
		skipped: results.flatMap((item) => (item.removed ? [] : [item.name])),
	}
}

/**
 * Writes the complete ticket to the stage file, which also marks this process as choosing.
 *
 * @param root - The queue root.
 * @param ticket - The ticket.
 */
export function writeStage(root: string, ticket: Ticket): void {
	writeFileSync(join(root, `${ticket.token}${STAGE_SUFFIX}`), JSON.stringify(ticket))
}

/**
 * Links a file to a name, reporting a name another process took.
 *
 * @param from - The existing file.
 * @param to - The name to take.
 * @returns True when this call took the name; false when the name exists. Thrown when the host
 * refuses the link for any other reason.
 */
export function tryLink(from: string, to: string): boolean {
	try {
		linkSync(from, to)
		return true
	} catch (error) {
		if (readCode(error) === 'EEXIST') return false
		throw error
	}
}

/**
 * Publishes a stage file as the next ticket in one step.
 *
 * @remarks
 * The sequence comes from a listing and the exclusive link, never from a clock, so tickets in one
 * millisecond cannot tie. A lost link lists again.
 *
 * @param root - The queue root.
 * @param token - The token that names the stage file.
 * @returns The sequence this process took.
 */
export function linkStage(root: string, token: string): number {
	const sequence = Math.max(0, ...readSequences(readNames(root))) + 1
	return tryLink(
		join(root, `${token}${STAGE_SUFFIX}`),
		join(root, renderName(sequence, TICKET_SUFFIX)),
	)
		? sequence
		: linkStage(root, token)
}

/**
 * Decides what a process with a ticket does next.
 *
 * @remarks
 * The two listings are separate, because one listing can miss both a ticket linked and a stage file
 * removed while it runs. A stage file absent from the first listing belongs to a process whose own
 * listing sees this ticket, or to a ticket the second listing sees. A ticket holds only when the
 * directory rule of {@link decideDirectory} names no ticket to wait on and its own lane's rule admits
 * it. Every rule names only an earlier ticket, and an earlier ticket can only leave, so no two tickets
 * wait on each other and no cycle of waits can form.
 *
 * @param root - The queue root.
 * @param sequence - This process's sequence.
 * @param token - This process's token.
 * @param limits - The limits this process read at arrival, which a light ticket's admission needs.
 * @returns The holder state, the stage file to wait on, the earlier ticket or tickets to wait on, or
 * a refusal.
 */
export function decideTurn(root: string, sequence: number, token: string, limits?: Limits): Turn {
	const stage = readNames(root).find(
		(name) => name.endsWith(STAGE_SUFFIX) && name !== `${token}${STAGE_SUFFIX}`,
	)
	if (stage !== undefined) return { state: 'staged', name: stage }
	const entries = readQueue(root)
	const position = entries.findIndex((entry) => entry.sequence === sequence)
	if (position === -1) {
		return { state: 'refused', reason: `ticket ${renderName(sequence, TICKET_SUFFIX)} is gone` }
	}
	const own = entries[position]?.ticket
	const earlier = entries.slice(0, position)
	const shared = own === undefined ? undefined : decideDirectory(earlier, own)
	if (shared !== undefined) return shared
	return own?.light === undefined || limits === undefined
		? decideHeavy(earlier, own?.solo === true)
		: decideLight(root, earlier, own.light, limits)
}

/**
 * Decides which earlier ticket the directory rule makes a ticket wait on, whatever its lane.
 *
 * @remarks
 * Every ticket waits on the nearest earlier ticket that carries `edits` and shares its working
 * directory, because a `mutate` run edits source that ticket reads. A ticket that carries `edits`
 * also waits on the nearest earlier ticket of its working directory in either lane, and on an
 * earlier ticket it cannot read, which might share the directory; that wait refuses. The rule names
 * only earlier tickets, which can only leave, so it adds no cycle of waits. {@link normalizeDirectory}
 * reads both sides of every comparison.
 *
 * @param earlier - The tickets before this one, in arrival order.
 * @param own - This process's ticket.
 * @returns The ticket to wait on; undefined when the rule names none.
 */
export function decideDirectory(earlier: readonly Entry[], own: Ticket): Turn | undefined {
	const entry = earlier.findLast((item) => {
		if (item.ticket === undefined) return own.edits === true
		return (
			(own.edits === true || item.ticket.edits === true) &&
			sharesDirectory(own.cwd, item.ticket.cwd)
		)
	})
	return entry === undefined ? undefined : { state: 'behind', entry }
}

/**
 * Decides what a heavy ticket does next.
 *
 * @remarks
 * A heavy ticket waits on the nearest earlier ticket that is not light, an unreadable one included. A
 * `--solo` ticket waits on the nearest earlier ticket of either lane, so it holds with no light
 * holder beside it. The rule names only an earlier ticket, so it adds no cycle of waits.
 *
 * @param earlier - The tickets before this one, in arrival order.
 * @param solo - If `true`, waits on light tickets too; if `false`, passes them.
 * @returns The holder state or the ticket to wait on.
 */
export function decideHeavy(earlier: readonly Entry[], solo: boolean): Turn {
	const lower = earlier.findLast((entry) => solo || entry.ticket?.light === undefined)
	return lower === undefined ? { state: 'holder' } : { state: 'behind', entry: lower }
}

/**
 * Decides what a light ticket does next.
 *
 * @remarks
 * A light ticket holds when every earlier light ticket holds, no earlier `--solo` ticket remains, and
 * the earlier light footprints with its own fit the limits; the earliest light ticket always fits.
 * The rule reads only earlier tickets, which can only leave, so an admission is never revoked. An
 * earlier ticket this process cannot read is waited on alone, which refuses.
 *
 * @param root - The queue root.
 * @param earlier - The tickets before this one, in arrival order.
 * @param light - This ticket's footprint.
 * @param limits - The limits.
 * @returns The holder state, the unreadable ticket to wait on, or every earlier light and `--solo`
 * ticket to wait on at once, with the light tickets that do not hold yet.
 */
export function decideLight(
	root: string,
	earlier: readonly Entry[],
	light: Usage,
	limits: Limits,
): Turn {
	const unread = earlier.find(
		(entry) => entry.ticket === undefined || describeForeign(entry.ticket) !== undefined,
	)
	if (unread !== undefined) return { state: 'behind', entry: unread }
	const lights = earlier.filter((entry) => entry.ticket?.light !== undefined)
	const solos = earlier.filter((entry) => entry.ticket?.solo === true)
	const pending = lights.flatMap((entry) => {
		const blocked =
			entry.ticket !== undefined &&
			decideDirectory(earlier.slice(0, earlier.indexOf(entry)), entry.ticket) !== undefined
		return !blocked && readRun(root, entry.sequence) === 'absent' ? [entry.sequence] : []
	})
	const usages = lights.flatMap((entry) =>
		entry.ticket?.light === undefined ? [] : [entry.ticket.light],
	)
	const fits = usages.length === 0 || fitsBudget([...usages, light], limits)
	return solos.length === 0 && pending.length === 0 && fits
		? { state: 'holder' }
		: { state: 'queued', entries: orderEntries([...lights, ...solos]), pending }
}

/**
 * Connects to an endpoint and parks until the connection closes.
 *
 * @param endpoint - The endpoint.
 * @param stage - If `true`, writes the one byte a published owner closes the connection on; if
 * `false`, writes nothing.
 * @param parked - Called when the connection is open and the wait starts.
 * @param signal - Ends the wait and the connection when it aborts.
 * @param hold - If `true`, writes the byte a ticket closes the connection on when it holds; if
 * `false`, waits only for the process to end.
 * @returns The connect failure's code, or undefined after a connection opened and closed or the
 * signal aborted.
 */
export function parkOn(
	endpoint: string,
	stage: boolean,
	parked: () => void,
	signal?: AbortSignal,
	hold = false,
): Promise<string | undefined> {
	return new Promise((resolve) => {
		const socket = connect(endpoint)
		signal?.addEventListener('abort', () => {
			socket.destroy()
			resolve(undefined)
		})
		socket.once('error', (error) => resolve(readCode(error)))
		socket.once('connect', () => {
			socket.removeAllListeners('error')
			socket.on('error', () => undefined)
			socket.once('close', () => resolve(undefined))
			socket.resume()
			if (stage) socket.write('s')
			if (hold) socket.write(HOLD_BYTE)
			parked()
		})
	})
}

/**
 * Checks whether a connect failure means the endpoint's owner is gone.
 *
 * @remarks
 * A token is unique and its endpoint listens before any file names it, so only a refused connect on
 * that name reads as gone. A busy endpoint or any other failure proves nothing.
 *
 * @param code - The connect failure's code.
 * @returns True for `ENOENT` and `ECONNREFUSED`; false otherwise.
 */
export function isGone(code: string): boolean {
	return code === 'ENOENT' || code === 'ECONNREFUSED'
}

/**
 * Names what makes a ticket unreadable to this process.
 *
 * @param ticket - The ticket.
 * @returns A description of the differing protocol, host, or platform; undefined when it matches.
 */
export function describeForeign(ticket: Ticket): string | undefined {
	if (ticket.protocol !== PROTOCOL) return `protocol ${String(ticket.protocol)}`
	if (ticket.host !== hostname()) return `host ${quote(ticket.host)}`
	return ticket.platform === process.platform ? undefined : `platform ${quote(ticket.platform)}`
}

/**
 * Parses the snapshot's text.
 *
 * @param text - The snapshot's standard output.
 * @returns One row per line that has the row's form.
 */
export function parseRows(text: string): readonly Row[] {
	return text.split(/\r\n|\n/u).flatMap((line) => {
		const match = ROW_PATTERN.exec(line.trim())
		return match === null
			? []
			: [{ pid: Number(match[1]), parent: Number(match[2]), created: Number(match[3]) }]
	})
}

/**
 * Reads one snapshot of the host's processes.
 *
 * @returns The rows, or undefined when the snapshot cannot be read.
 */
export function readSnapshot(): readonly Row[] | undefined {
	const result = spawnSync(
		'powershell.exe',
		['-NoProfile', '-NonInteractive', '-Command', SNAPSHOT_COMMAND],
		{ encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 },
	)
	const rows = result.status === 0 ? parseRows(result.stdout) : []
	return rows.length === 0 ? undefined : rows
}

/**
 * Selects the rows of one run's process tree from a snapshot.
 *
 * @remarks
 * A seed row inside the bounds is a member. A seed row outside them reused an exited seed's id and
 * is excluded with its children. An exited seed's child keeps the seed's id as its parent, so it
 * counts inside the bounds, and earlier than any row that reused the id. Below that, a row counts
 * when its creation date is no earlier than its parent's. A process whose parent exited and is no
 * seed is outside the reading.
 *
 * @param rows - The snapshot.
 * @param seeds - The launcher id and the command id.
 * @param floor - The earliest creation date a seed's tree can carry.
 * @param ceiling - The latest creation date a row of an exited seed can carry.
 * @returns The members.
 */
export function selectMembers<T extends Row>(
	rows: readonly T[],
	seeds: readonly number[],
	floor: number,
	ceiling: number,
): readonly T[] {
	const roots = seeds.flatMap((seed) => {
		const own = rows.find((row) => row.pid === seed)
		return own !== undefined && own.created >= floor && own.created <= ceiling
			? [own]
			: rows.filter(
					(row) =>
						row.parent === seed &&
						row.created >= floor &&
						row.created <= ceiling &&
						(own === undefined || row.created < own.created),
				)
	})
	const members = new Map(roots.map((row) => [row.pid, row]))
	for (const member of members.values()) {
		for (const row of rows) {
			if (row.parent === member.pid && row.created >= member.created && !members.has(row.pid)) {
				members.set(row.pid, row)
			}
		}
	}
	return [...members.values()]
}

/**
 * Parses one process-table `stat` line into its state and its process group.
 *
 * @remarks
 * The command name sits in parentheses and can hold spaces and parentheses itself, so the fields
 * are read after the last `)`: the state, the parent id, then the group id.
 *
 * @param text - The content of `/proc/<pid>/stat`.
 * @returns The state and the group, or undefined when the text does not have that form.
 */
export function parseStat(text: string): Stat | undefined {
	const close = text.lastIndexOf(')')
	if (close === -1) return undefined
	const [state, , group] = text.slice(close + 2).split(' ')
	return state === undefined || state === '' || group === undefined || !/^\d+$/u.test(group)
		? undefined
		: { state, group: Number(group) }
}

/**
 * Lists the entries of one process-table directory.
 *
 * @param path - The directory.
 * @returns The entry names, or undefined when the listing fails.
 */
export function readListing(path: string): readonly string[] | undefined {
	try {
		return readdirSync(path)
	} catch {
		return undefined
	}
}

/**
 * Reads one thread's state from its own process-table entry.
 *
 * @param pid - The process id, as its process-table entry names it.
 * @param tid - The thread id, as the process's `task` listing names it.
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 * @returns The task keyed `<pid>/<tid>`, or undefined when its `stat` cannot be read or parsed.
 */
export function readTask(pid: string, tid: string, table = PROCESS_TABLE): Task | undefined {
	try {
		const stat = parseStat(readFileSync(join(table, pid, 'task', tid, 'stat'), 'utf8'))
		return stat === undefined ? undefined : { id: `${pid}/${tid}`, state: stat.state }
	} catch {
		return undefined
	}
}

/**
 * Reads the state of every thread of one process from the process table.
 *
 * @param pid - The process id, as its process-table entry names it.
 * @returns One task per thread, keyed `<pid>/<tid>`, or undefined when the `task` listing fails,
 * lists no thread, or holds a thread whose `stat` cannot be read: what the reading cannot read
 * counts as present.
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 */
export function readThreads(pid: string, table = PROCESS_TABLE): readonly Task[] | undefined {
	const tids = readListing(join(table, pid, 'task'))
	if (tids === undefined || tids.length === 0) return undefined
	const tasks = tids.map((tid) => readTask(pid, tid, table))
	return tasks.includes(undefined)
		? undefined
		: tasks.flatMap((task) => (task === undefined ? [] : [task]))
}

/**
 * Reads the threads of one process-table entry when it belongs to a process group.
 *
 * @param name - The process id, as the process-table listing names it.
 * @param group - The group id.
 * @returns The entry's threads when it belongs to the group, none when it belongs to another group
 * or its `stat` is gone (`ENOENT`, a process that ended), or undefined when its `stat` cannot be
 * read for any other reason or cannot be parsed, or its threads cannot be read.
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 */
export function readMember(
	name: string,
	group: number,
	table = PROCESS_TABLE,
): readonly Task[] | undefined {
	try {
		const stat = parseStat(readFileSync(join(table, name, 'stat'), 'utf8'))
		if (stat === undefined) return undefined
		return stat.group === group ? readThreads(name, table) : []
	} catch (error) {
		return readCode(error) === 'ENOENT' ? [] : undefined
	}
}

/**
 * Reads every thread of every member of a process group from the process table.
 *
 * @param group - The group id.
 * @returns One task per thread of each member, or undefined when the host publishes no process
 * table, the table cannot be listed, or any entry cannot be read; a process whose `stat` is gone
 * is skipped.
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 */
export function readTasks(group: number, table = PROCESS_TABLE): readonly Task[] | undefined {
	if (!existsSync(join(table, 'self', 'stat'))) return undefined
	const names = readListing(table)
	if (names === undefined) return undefined
	const members = names
		.filter((name) => /^\d+$/u.test(name))
		.map((name) => readMember(name, group, table))
	return members.includes(undefined)
		? undefined
		: members.flatMap((member) => (member === undefined ? [] : member))
}

/**
 * Checks whether two readings of one group show the same threads, every one of them exited.
 *
 * @remarks
 * A thread read as exited cannot start another process or thread after that read, so every process
 * that joined the group and every thread created before the first reading finished exists when the
 * second listing starts. A second reading of the same tasks therefore leaves none of them out, and a
 * member that forked between its listing and its read shows up as a task the first reading lacks.
 * An empty reading reads as not ended, because the probe signal reached a member the table did not
 * show, as a table from another PID namespace does.
 *
 * @param first - The first reading.
 * @param second - The reading taken after the first finished.
 * @returns True if both readings hold at least one task, list the same task ids, and show every
 * task as {@link ENDED_STATES}; false otherwise.
 */
export function matchesEnded(first: readonly Task[], second: readonly Task[]): boolean {
	return (
		first.length > 0 &&
		first
			.map((task) => task.id)
			.toSorted()
			.join(' ') ===
			second
				.map((task) => task.id)
				.toSorted()
				.join(' ') &&
		[...first, ...second].every((task) => ENDED_STATES.includes(task.state))
	)
}

/**
 * Reads whether a process group still has a member that has not exited.
 *
 * @remarks
 * A signal reaches a zombie, so a group whose members have all exited still answers the probe
 * signal until their parent reaps them, which an init that does not reap as a child ends leaves
 * for later. Where the host publishes a process table, a group reads as ended when two readings
 * taken one after the other show the same threads of its members, every one {@link ENDED_STATES},
 * per {@link matchesEnded}. A zombie whose threads have all exited holds no CPU, memory, or file
 * handle; a process whose main thread exited while another thread runs shows `Z` for itself and
 * reads as present through that thread. A host without that table, and a reading that cannot read
 * part of it, read such a group as present.
 *
 * @param group - The group id.
 * @param read - Takes one reading of the group's threads; undefined means the reading could not
 * read the table. Default: {@link readTasks}.
 * @returns The group id while the host reports a member that has not exited or the reading
 * cannot read the table; empty when it reports none.
 */
export function readGroup(
	group: number,
	read: (group: number) => readonly Task[] | undefined = readTasks,
): readonly number[] {
	try {
		process.kill(-group, 0)
	} catch (error) {
		return readCode(error) === 'ESRCH' ? [] : [group]
	}
	const first = read(group)
	if (first === undefined) return [group]
	const second = read(group)
	return second !== undefined && matchesEnded(first, second) ? [] : [group]
}

/**
 * Parses one Linux process-table `stat` line into a census member with no memory read yet.
 *
 * @remarks
 * The fields are read after the last `)`, as {@link parseStat} reads them: the state, the parent,
 * and the group open them, `utime` and `stime` are the twelfth and thirteenth, and the start time is
 * the twentieth.
 *
 * @param text - The content of `/proc/<pid>/stat`.
 * @param boot - The boot time in epoch milliseconds, which the start ticks count from.
 * @returns The member with its memory at 0, or undefined when the text does not have that form.
 */
export function parseMember(text: string, boot: number): Member | undefined {
	const open = text.indexOf(' (')
	const close = text.lastIndexOf(')')
	if (open === -1 || close < open) return undefined
	const pid = text.slice(0, open)
	const fields = text.slice(close + 2).split(' ')
	const [state, parent, group] = fields
	const [user, system, start] = [fields[11], fields[12], fields[19]]
	const numbers = [pid, parent, group, user, system, start]
	if (state === undefined || state === '') return undefined
	if (!numbers.every((value) => value !== undefined && /^\d+$/u.test(value))) return undefined
	return {
		pid: Number(pid),
		parent: Number(parent),
		group: Number(group),
		state,
		created: boot + Number(start) * CLOCK_TICK_MS,
		cpu: (Number(user) + Number(system)) * CLOCK_TICK_MS,
		memory: 0,
		start: Number(start),
	}
}

/**
 * Parses the resident memory of one Linux `/proc/<pid>/status` text.
 *
 * @param text - The content of `/proc/<pid>/status`.
 * @returns The `VmRSS` value in bytes, or undefined when the text holds no such line, as a kernel
 * thread's does.
 */
export function parseResident(text: string): number | undefined {
	const match = text
		.split(/\r\n|\n/u)
		.map((line) => RESIDENT_PATTERN.exec(line.trim()))
		.find((item) => item !== null)
	return match?.[1] === undefined ? undefined : Number(match[1]) * 1024
}

/**
 * Reads the Linux boot time from the process table.
 *
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 * @returns The `btime` line of `stat` in epoch milliseconds, or undefined when the file cannot be
 * read or holds no such line.
 */
export function readBoot(table = PROCESS_TABLE): number | undefined {
	try {
		const match = readFileSync(join(table, 'stat'), 'utf8')
			.split(/\r\n|\n/u)
			.map((line) => BOOT_PATTERN.exec(line.trim()))
			.find((item) => item !== null)
		return match?.[1] === undefined ? undefined : Number(match[1]) * 1000
	} catch {
		return undefined
	}
}

/**
 * Reads every live process of the Linux process table.
 *
 * @remarks
 * An entry whose `stat` is gone, unreadable, or malformed, and an entry that has exited
 * ({@link ENDED_STATES}), is skipped: an exited member holds no CPU or memory.
 *
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 * @returns One member per live process with its memory at 0, or undefined when the boot time or the
 * listing cannot be read.
 */
export function readMembers(table = PROCESS_TABLE): readonly Member[] | undefined {
	const boot = readBoot(table)
	const names = readListing(table)
	if (boot === undefined || names === undefined) return undefined
	return names
		.filter((name) => /^\d+$/u.test(name))
		.flatMap((name) => {
			try {
				const member = parseMember(readFileSync(join(table, name, 'stat'), 'utf8'), boot)
				return member === undefined || ENDED_STATES.includes(member.state) ? [] : [member]
			} catch {
				return []
			}
		})
}

/**
 * Reads the resident memory of one Linux process.
 *
 * @param pid - The process id.
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 * @returns The `VmRSS` value in bytes; 0 when the entry is gone, unreadable, or holds no such line.
 */
export function readResident(pid: number, table = PROCESS_TABLE): number {
	try {
		return parseResident(readFileSync(join(table, String(pid), 'status'), 'utf8')) ?? 0
	} catch {
		return 0
	}
}

/**
 * Selects the members of one run's process tree from a Linux census.
 *
 * @remarks
 * A member of the launcher's process group counts, and so does a known member the census still
 * shows with its start ticks, and every process a parent link reaches from a counted one, such as a
 * browser a test runner starts in a group of its own. A group id cannot be reused while the group
 * has a member, so a member never names an unrelated process.
 *
 * @param members - The census.
 * @param group - The launcher's id, which is its group's id.
 * @param known - Members an earlier reading counted. Default: none.
 * @returns The members.
 */
export function selectGroup(
	members: readonly Member[],
	group: number,
	known: readonly Member[] = [],
): readonly Member[] {
	const starts = new Map(known.map((member) => [member.pid, member.start]))
	const reached = new Map(
		members
			.filter((member) => member.group === group || starts.get(member.pid) === member.start)
			.map((member) => [member.pid, member]),
	)
	for (const member of reached.values()) {
		for (const row of members) {
			if (row.parent === member.pid && !reached.has(row.pid)) reached.set(row.pid, row)
		}
	}
	return [...reached.values()]
}

/**
 * Checks whether a tally passes a light run's threshold.
 *
 * @param tally - What the samples read so far.
 * @param threshold - The light run's threshold.
 * @returns True when the peak memory or the peak process count is past its threshold; false
 * otherwise.
 */
export function exceedsThreshold(tally: Tally, threshold: Usage): boolean {
	return tally.memory > threshold.memory || tally.processes > threshold.processes
}

/**
 * Reads one Linux process from the process table, with no memory read.
 *
 * @param pid - The process id.
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 * @returns The member its `stat` shows, its creation date counted from 0, or undefined when the
 * entry is gone, unreadable, or malformed.
 */
export function readProcess(pid: number, table = PROCESS_TABLE): Member | undefined {
	try {
		return parseMember(readFileSync(join(table, String(pid), 'stat'), 'utf8'), 0)
	} catch {
		return undefined
	}
}

/**
 * Sends one signal to a process id, or to a group when the target is negative.
 *
 * @param target - The process id, or the negated group id.
 * @param signal - The signal.
 */
export function sendSignal(target: number, signal: NodeJS.Signals): void {
	try {
		process.kill(target, signal)
	} catch {}
}

/**
 * Takes one reading of the process table, and reads a thrown error as a failed reading.
 *
 * @param read - Takes the reading; undefined means it could not read the table.
 * @returns The members the reading listed, or undefined when it failed or threw.
 */
export function takeReading(
	read: () => readonly Member[] | undefined,
): readonly Member[] | undefined {
	try {
		return read()
	} catch {
		return undefined
	}
}

/**
 * Collects a breaching tree to a fixpoint: each reading selects the launcher's group, every member
 * of a group collected so far, the members collected so far that it still shows with their start
 * ticks, and every process a parent link reaches from those, and sends `SIGSTOP` to each selected
 * member's group that has received none.
 *
 * @remarks
 * A stopped parent keeps its children's parent field, so the next reading reaches what an earlier
 * one missed, and a group-directed signal reaches the child of a fork in flight. The collection
 * settles when a reading adds no group, and ends unsettled when a reading fails or the budget ends.
 *
 * @param read - Takes one reading of the process table; undefined means it could not read it.
 * @param signal - Sends a signal to a process id, or to a group when the target is negative.
 * @param collection - What the earlier readings collected.
 * @param budget - The readings left.
 * @returns What the readings collected.
 */
export function collectTree(
	read: () => readonly Member[] | undefined,
	signal: (target: number, signal: NodeJS.Signals) => void,
	collection: Collection,
	budget: number,
): Collection {
	const members = budget > 0 ? takeReading(read) : undefined
	if (members === undefined) return collection
	const known = new Set(collection.groups)
	const selected = selectGroup(members, collection.group, [
		...collection.members,
		...members.filter((member) => known.has(member.group)),
	])
	const added = [...new Set(selected.map((member) => member.group))].filter(
		(group) => !known.has(group),
	)
	for (const group of added) signal(-group, 'SIGSTOP')
	const next = { ...collection, groups: [...collection.groups, ...added], members: selected }
	return added.length === 0
		? { ...next, settled: true }
		: collectTree(read, signal, next, budget - 1)
}

/**
 * Kills what a breach collected: each collected group other than the launcher's, in reverse order
 * of collection; each collected member outside the launcher's group by its id; and the launcher's
 * group last.
 *
 * @remarks
 * A child group ends before the group of its parent, because the exit that orphans a group with
 * stopped members of the same session sends that group `SIGHUP` and `SIGCONT`. The by-id signal
 * reaches a member that left its group after the last reading. The launcher's group ends through
 * {@link killMembers}, which pauses after it. `SIGKILL` ends a stopped process, so nothing is left
 * stopped.
 *
 * @param collection - What the readings collected.
 * @param signal - Sends a signal, for a proof. Default: {@link sendSignal}.
 * @returns What the kill signalled, and whether the readings settled.
 */
export function killTree(
	collection: Collection,
	signal: (target: number, signal: NodeJS.Signals) => void = sendSignal,
): Kill {
	const { group } = collection
	const others = collection.groups.filter((id) => id !== group).toReversed()
	for (const id of others) signal(-id, 'SIGKILL')
	const outside = collection.members
		.filter((member) => member.group !== group)
		.map((member) => member.pid)
	for (const pid of outside) signal(pid, 'SIGKILL')
	killMembers([group], signal)
	return { settled: collection.settled, groups: [...others, group], members: outside }
}

/**
 * Ends the tree one Linux census sample breached: it stops the launcher's group and each counted
 * member's group, collects the tree to a fixpoint, and kills what it collected.
 *
 * @remarks
 * The launcher's group takes `SIGSTOP` first. A counted member outside it is a seed only while a
 * fresh read of its `stat` shows the start ticks the census sampled, and its group, as that read
 * shows it, takes `SIGSTOP` next. {@link collectTree} then reads up to {@link KILL_BUDGET} times,
 * and every path, a failed reading included, ends in {@link killTree}.
 *
 * @param group - The launcher's id, which is its group's id.
 * @param members - The members the breaching sample selected per {@link selectGroup}.
 * @param table - The process table's root, for a proof. Default: {@link PROCESS_TABLE}.
 * @param signal - Sends a signal, for a proof. Default: {@link sendSignal}.
 * @returns What the kill signalled, and whether its readings settled.
 */
export function killCensus(
	group: number,
	members: readonly Member[],
	table = PROCESS_TABLE,
	signal: (target: number, signal: NodeJS.Signals) => void = sendSignal,
): Kill {
	signal(-group, 'SIGSTOP')
	const seeds = members.flatMap((member) => {
		if (member.group === group) return []
		const fresh = readProcess(member.pid, table)
		return fresh?.start === member.start ? [fresh] : []
	})
	const groups = [...new Set(seeds.map((member) => member.group))].filter((id) => id !== group)
	for (const id of groups) signal(-id, 'SIGSTOP')
	const collection = collectTree(
		() => readMembers(table),
		signal,
		{ group, groups: [group, ...groups], members: seeds, settled: false },
		KILL_BUDGET,
	)
	return killTree(collection, signal)
}

/**
 * Reads the members of one run's process tree.
 *
 * @remarks
 * The reading is platform-defined: Windows has no process group a descendant inherits, so it reads
 * parent links, and any other host reads the launcher's group.
 *
 * @param run - The run record.
 * @param ceiling - The latest creation date a row of an exited seed can carry.
 * @returns The ids to kill, or undefined when the tree cannot be read.
 */
export function readTree(run: Run, ceiling: number): readonly number[] | undefined {
	if (run.launcher === undefined) return undefined
	if (process.platform !== 'win32') return readGroup(run.launcher)
	const rows = readSnapshot()
	return rows === undefined ? undefined : selectTree(rows, run, ceiling)
}

/**
 * Selects the members of one run's process tree from a Windows snapshot.
 *
 * @param rows - The snapshot.
 * @param run - The run record.
 * @param ceiling - The latest creation date a row of an exited seed can carry.
 * @returns The members' ids, or undefined when the record names no launcher.
 */
export function selectTree(
	rows: readonly Row[],
	run: Run,
	ceiling: number,
): readonly number[] | undefined {
	if (run.launcher === undefined) return undefined
	return selectMembers(
		rows,
		run.command === undefined ? [run.launcher] : [run.launcher, run.command],
		run.started - CLOCK_ALLOWANCE_MS,
		ceiling,
	).map((row) => row.pid)
}

/**
 * Kills each listed member.
 *
 * @remarks
 * The kill is platform-defined: Windows ends a process by id with `taskkill`, whose `/T` ends
 * nothing under a root that exited, so each member takes its own kill. Any other host signals the
 * group, and a pause follows, because no event reports the end of a foreign group.
 *
 * @param members - The ids a reading returned.
 * @param signal - Sends a signal on a host other than Windows, for a proof. Default:
 * {@link sendSignal}.
 */
export function killMembers(
	members: readonly number[],
	signal: (target: number, signal: NodeJS.Signals) => void = sendSignal,
): void {
	for (const member of members) {
		if (process.platform === 'win32') {
			spawnSync('taskkill', ['/pid', String(member), '/T', '/F'], {
				stdio: 'ignore',
				windowsHide: true,
			})
		} else {
			signal(-member, 'SIGKILL')
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, KILL_PAUSE_MS)
		}
	}
}

/**
 * Reads a tree, kills what it lists, and reads again, inside a bounded budget.
 *
 * @param read - Takes one reading; undefined means the tree cannot be read.
 * @param kill - Kills what a reading listed.
 * @param budget - The kills left.
 * @returns Gone only after a reading lists no member; otherwise the members the last reading listed.
 */
export function sweepTree(
	read: () => readonly number[] | undefined,
	kill: (members: readonly number[]) => void,
	budget: number,
): Sweep {
	const members = read()
	if (members === undefined) return { gone: false, members: [] }
	if (members.length === 0) return { gone: true, members }
	if (budget <= 0) return { gone: false, members }
	kill(members)
	return sweepTree(read, kill, budget - 1)
}

/**
 * Reclaims the ticket of an owner whose endpoint refused a connect.
 *
 * @remarks
 * A reclaimer never kills, because the parallel skill forbids ending another session's process.
 *
 * @param root - The queue root.
 * @param sequence - The dead ticket's sequence.
 * @param ticket - The dead ticket.
 * @returns The refusal when the owner's tree reads as present or cannot be identified; undefined
 * after the ticket and its files are removed.
 */
export function reclaimTicket(root: string, sequence: number, ticket: Ticket): string | undefined {
	const run = readRun(root, sequence)
	const files = `${renderName(sequence, TICKET_SUFFIX)} and ${renderName(sequence, RUN_SUFFIX)} under ${root}`
	if (run === 'unread' || (run !== 'absent' && run.launcher === undefined)) {
		return `the owner of ${quote(ticket.label)} (pid ${String(ticket.pid)}) ended before its tree could be identified; end its tree, then delete ${files}`
	}
	if (run !== 'absent') {
		const members = readTree(run, Date.now())
		if (members === undefined || members.length > 0) {
			return `the owner of ${quote(ticket.label)} (pid ${String(ticket.pid)}) is gone and its tree reads as ${members === undefined ? 'unread' : `present: ${members.join(', ')}`}; launcher ${String(run.launcher)}, command ${String(run.command)}, files ${files}`
		}
		removeFile(join(root, renderName(sequence, RUN_SUFFIX)))
	}
	removeFile(join(root, renderName(sequence, TICKET_SUFFIX)))
	removeFile(join(root, `${ticket.token}${SOCKET_SUFFIX}`))
	return undefined
}

/**
 * Waits on one stage file and removes it when its owner is gone.
 *
 * @param root - The queue root.
 * @param name - The stage file's name.
 * @returns The refusal, or undefined when the stage ended.
 */
export async function waitOnStage(root: string, name: string): Promise<string | undefined> {
	const token = name.slice(0, -STAGE_SUFFIX.length)
	if (!TOKEN_PATTERN.test(token)) return `stage file ${quote(name)} under ${root} names no token`
	const code = await parkOn(renderEndpoint(root, token), true, () =>
		console.error('lane: waiting behind an arrival'),
	)
	if (code === undefined) return undefined
	if (!isGone(code)) return `the endpoint of ${quote(name)} reported ${code}`
	removeFile(join(root, name))
	removeFile(join(root, `${token}${SOCKET_SUFFIX}`))
	return undefined
}

/**
 * Waits on the nearest earlier ticket and reclaims it when its owner is gone.
 *
 * @param root - The queue root.
 * @param entry - The earlier ticket.
 * @param announced - The token this process last printed a waiting line for.
 * @returns The refusal, or undefined when the wait ended.
 */
export async function waitOnTicket(
	root: string,
	entry: Entry,
	announced: string | undefined,
): Promise<string | undefined> {
	const name = renderName(entry.sequence, TICKET_SUFFIX)
	const ticket = entry.ticket
	if (ticket === undefined) return `ticket ${name} under ${root} cannot be read`
	const foreign = describeForeign(ticket)
	if (foreign !== undefined) return `ticket ${name} under ${root} carries ${foreign}`
	const code = await parkOn(renderEndpoint(root, ticket.token), false, () => {
		if (announced !== ticket.token) console.error(`lane: waiting behind ${quote(ticket.label)}`)
	})
	if (code === undefined) return undefined
	return isGone(code)
		? reclaimTicket(root, entry.sequence, ticket)
		: `the endpoint of ticket ${name} reported ${code}`
}

/**
 * Waits on several earlier tickets at once, until the first leaves or a pending one holds, and
 * reclaims a ticket whose owner is gone.
 *
 * @param root - The queue root.
 * @param entries - The earlier tickets, each readable and of this host.
 * @param pending - The sequences of the light tickets among them that did not hold yet, whose hold
 * also ends the wait.
 * @param announced - The tokens this process last printed a waiting line for, joined by commas.
 * @returns The refusal, or undefined when the wait ended.
 */
export async function waitOnTickets(
	root: string,
	entries: readonly Entry[],
	pending: readonly number[],
	announced: string | undefined,
): Promise<string | undefined> {
	const tickets = entries.flatMap((entry) =>
		entry.ticket === undefined ? [] : [{ sequence: entry.sequence, ticket: entry.ticket }],
	)
	const key = tickets.map((item) => item.ticket.token).join(',')
	const controller = new AbortController()
	const opened = tickets.map(() => Promise.withResolvers<void>())
	const waits = tickets.map((item, index) =>
		parkOn(
			renderEndpoint(root, item.ticket.token),
			false,
			() => opened[index]?.resolve(),
			controller.signal,
			pending.includes(item.sequence),
		).then((code) => ({ ...item, code })),
	)
	void Promise.all(opened.map((resolvers) => resolvers.promise)).then(() => {
		if (announced !== key && !controller.signal.aborted) {
			console.error(
				`lane: waiting behind ${tickets.map((item) => quote(item.ticket.label)).join(', ')}`,
			)
		}
	})
	const first = await Promise.race(waits)
	controller.abort()
	if (first.code === undefined) return undefined
	return isGone(first.code)
		? reclaimTicket(root, first.sequence, first.ticket)
		: `the endpoint of ticket ${renderName(first.sequence, TICKET_SUFFIX)} reported ${first.code}`
}

/**
 * Waits for this process's turn, parked on events with no timer.
 *
 * @param root - The queue root.
 * @param sequence - This process's sequence.
 * @param token - This process's token.
 * @param limits - The limits this process read at arrival.
 * @param announced - The token or tokens this process last printed a waiting line for.
 * @returns The refusal, or undefined when this process holds the lane.
 */
export async function waitForTurn(
	root: string,
	sequence: number,
	token: string,
	limits: Limits | undefined,
	announced?: string,
): Promise<string | undefined> {
	const turn = decideTurn(root, sequence, token, limits)
	if (turn.state === 'holder') return undefined
	if (turn.state === 'refused') return turn.reason
	if (turn.state === 'queued') {
		const refusal = await waitOnTickets(root, turn.entries, turn.pending, announced)
		if (refusal !== undefined) return refusal
		const key = turn.entries.map((entry) => entry.ticket?.token).join(',')
		return waitForTurn(root, sequence, token, limits, key)
	}
	const refusal =
		turn.state === 'staged'
			? await waitOnStage(root, turn.name)
			: await waitOnTicket(root, turn.entry, announced)
	if (refusal !== undefined) return refusal
	return waitForTurn(
		root,
		sequence,
		token,
		limits,
		turn.state === 'behind' ? turn.entry.ticket?.token : announced,
	)
}

/**
 * Reads the command id from a launcher line.
 *
 * @param line - One line of the launcher's stdout.
 * @returns The pid of the spawn line; undefined for any other line.
 */
export function readCommandId(line: string): number | undefined {
	const parsed = parseText(line)
	return typeof parsed === 'object' &&
		parsed !== null &&
		'pid' in parsed &&
		typeof parsed.pid === 'number' &&
		!('exit' in parsed)
		? parsed.pid
		: undefined
}

/**
 * Registers a handler on every stop signal, on a host that delivers them.
 *
 * @remarks
 * Windows runs no signal handler for a forced kill, so an ended lane process there is the reclaim
 * case.
 *
 * @param handler - The handler.
 * @returns The call that removes the handler.
 */
export function watchSignals(handler: () => void): () => void {
	if (process.platform === 'win32') return () => undefined
	for (const signal of STOP_SIGNALS) process.on(signal, handler)
	return () => {
		for (const signal of STOP_SIGNALS) process.removeListener(signal, handler)
	}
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
): Record<string, string | undefined> {
	const claimed = new Set(Object.keys(added).map((name) => name.toLowerCase()))
	return {
		...Object.fromEntries(
			Object.entries(base).filter(([name]) => !claimed.has(name.toLowerCase())),
		),
		...added,
	}
}

/**
 * Starts the sibling launcher with {@link LANE_VARIABLE} set to the run's label.
 *
 * @remarks
 * A host other than Windows starts it as a group leader, so the launcher's id is the group a
 * handover reads. The launcher and the command inherit the marker, which the launcher's `--detach`
 * refuses. A progress path, given when the lane injects one, reaches both in
 * {@link PROGRESS_VARIABLE}.
 *
 * @param launcher - The launcher's path.
 * @param options - The run.
 * @param progress - The progress file the lane injects, or undefined to add no variable.
 * @returns The started launcher.
 */
export function startLauncher(
	launcher: string,
	options: LaneOptions,
	progress?: string,
): ChildProcess {
	return spawn(
		process.execPath,
		[
			launcher,
			'--journal',
			options.journal,
			'--errors',
			options.errors,
			'--cap',
			String(options.cap),
			...(options.watch === undefined ? [] : ['--watch', options.watch]),
			'--',
			...options.command,
		],
		{
			stdio: ['ignore', 'pipe', 'inherit'],
			windowsHide: true,
			detached: process.platform !== 'win32',
			env: buildEnvironment(process.env, {
				[LANE_VARIABLE]: options.label,
				...(progress === undefined ? {} : { [PROGRESS_VARIABLE]: progress }),
			}),
		},
	)
}

/**
 * Waits for a started launcher to close.
 *
 * @param child - The started launcher.
 * @returns Its exit code, or undefined when a signal ended it or it could not start.
 */
export function waitForClose(child: ChildProcess): Promise<number | undefined> {
	return new Promise((resolve) => {
		child.once('error', () => resolve(undefined))
		child.once('close', (code) => resolve(code ?? undefined))
	})
}

/**
 * Waits for a started launcher to exit, which precedes the close of its streams.
 *
 * @param child - The started launcher.
 * @returns When it exited or failed, in epoch milliseconds.
 */
export function waitForExit(child: ChildProcess): Promise<number> {
	return new Promise((resolve) => {
		child.once('error', () => resolve(Date.now()))
		child.once('exit', () => resolve(Date.now()))
	})
}

/**
 * Writes a run record, leaving an unwritten id to the handover reading.
 *
 * @param root - The queue root.
 * @param sequence - The ticket's sequence.
 * @param run - The record.
 * @returns True when the record was written; false otherwise.
 */
export function tryWriteRun(root: string, sequence: number, run: Run): boolean {
	try {
		writeRun(root, sequence, run)
		return true
	} catch {
		return false
	}
}

/**
 * Removes a holder's run record and ticket.
 *
 * @param root - The queue root.
 * @param sequence - The ticket's sequence.
 * @returns The host's refusal when the removal budget ended; undefined after both are gone.
 */
export function releaseTicket(root: string, sequence: number): string | undefined {
	try {
		removeFile(join(root, renderName(sequence, RUN_SUFFIX)))
		removeFile(join(root, renderName(sequence, TICKET_SUFFIX)))
		return undefined
	} catch (error) {
		return readCode(error)
	}
}

/**
 * Parses one sampler line.
 *
 * @param line - One line of the sampler's stdout, its rows separated by semicolons.
 * @returns One gauge per row that has the row's form, its CPU time in milliseconds.
 */
export function parseGauges(line: string): readonly Gauge[] {
	return line.split(';').flatMap((item) => {
		const match = GAUGE_PATTERN.exec(item.trim())
		return match === null
			? []
			: [
					{
						pid: Number(match[1]),
						parent: Number(match[2]),
						created: Number(match[3]),
						cpu: Number(match[4]) / 10_000,
						memory: Number(match[5]),
					},
				]
	})
}

/**
 * Waits for a promise within a bound.
 *
 * @param promise - The promise.
 * @param budget - The longest wait in milliseconds.
 * @returns The promise's value; undefined when the budget runs out first.
 */
export async function waitForBound<T>(promise: Promise<T>, budget: number): Promise<T | undefined> {
	const timer = Promise.withResolvers<undefined>()
	const handle = setTimeout(() => timer.resolve(undefined), budget)
	try {
		return await Promise.race([promise, timer.promise])
	} finally {
		clearTimeout(handle)
	}
}

/**
 * Parses one sample line of a sampler.
 *
 * @param line - One line of the sampler's stdout: `1` or `0`, a `|`, and the rows.
 * @returns Whether a byte asked for the sample, with its gauges; undefined for a line without the
 * marker, such as {@link READY_LINE}.
 */
export function parseSample(line: string): Sample | undefined {
	const split = line.indexOf('|')
	if (split === -1) return undefined
	return { requested: line.slice(0, split) === '1', gauges: parseGauges(line.slice(split + 1)) }
}

/**
 * Folds one sample's members into a tally.
 *
 * @param tally - The tally so far.
 * @param members - The members one sample read.
 * @returns The tally with each member's latest CPU time, keyed by id and creation date, and the
 * larger of each peak.
 */
export function tallySample(tally: Tally, members: readonly Gauge[]): Tally {
	return {
		cpu: new Map([
			...tally.cpu,
			...members.map((member): [string, number] => {
				const key = `${String(member.pid)}:${String(member.created)}`
				return [key, Math.max(member.cpu, tally.cpu.get(key) ?? 0)]
			}),
		]),
		memory: Math.max(
			tally.memory,
			members.reduce((sum, member) => sum + member.memory, 0),
		),
		processes: Math.max(tally.processes, members.length),
	}
}

/**
 * Builds a run's record from its tally.
 *
 * @param tally - The sampler's tally.
 * @param duration - The run's duration in milliseconds.
 * @param code - The lane's exit code for the run.
 * @param context - What the record names about its run beside its measures. Default: nothing.
 * @returns The record, its CPU time summed across every member the samples read, carrying each
 * context field that is defined and no other.
 */
export function buildOutcome(
	tally: Tally,
	duration: number,
	code: number,
	context?: OutcomeContext,
): Outcome {
	return {
		duration,
		cpu: [...tally.cpu.values()].reduce((sum, value) => sum + value, 0),
		memory: tally.memory,
		processes: tally.processes,
		code,
		...(context?.waited === undefined ? {} : { waited: context.waited }),
		...(context?.command === undefined ? {} : { command: context.command }),
		...(context?.cwd === undefined ? {} : { cwd: context.cwd }),
		...(context?.family === undefined ? {} : { family: context.family }),
		...(context?.basis === undefined ? {} : { basis: context.basis }),
		...(context?.progress === undefined ? {} : { progress: context.progress }),
		...(context?.commit === undefined ? {} : { commit: context.commit }),
	}
}

/**
 * Sets a process to below-normal priority, which a Windows child inherits.
 *
 * @param pid - The process id.
 * @returns True when the host took the priority; false when it refused.
 */
export function lowerPriority(pid: number): boolean {
	try {
		setPriority(pid, constants.priority.PRIORITY_BELOW_NORMAL)
		return true
	} catch {
		return false
	}
}

/**
 * Writes a run's record, leaving a write the host refuses unrecorded.
 *
 * @param root - The queue root.
 * @param key - The command's key.
 * @param name - The record's name.
 * @param outcome - The record.
 * @param directory - The directory under the root that holds the key. Default: {@link HISTORY_DIRECTORY}.
 * @returns True when the write created the key's directory; false when the key existed or the host
 * refused the write.
 */
export function tryWriteOutcome(
	root: string,
	key: string,
	name: string,
	outcome: Outcome,
	directory: string = HISTORY_DIRECTORY,
): boolean {
	try {
		return writeOutcome(root, key, name, outcome, directory)
	} catch {
		return false
	}
}

/**
 * Samples one holder's process tree through one PowerShell child at below-normal priority.
 *
 * @remarks
 * The child starts at arrival and readies while the ticket waits, so a holder starts its command
 * only after the child can answer at once. A {@link Sampler.sample} call starts one sample at once;
 * after the first, the child also samples every {@link SAMPLE_MS}. The child exits when its stdin
 * closes, which {@link Sampler.stop} and the end of this process both do. A threshold, given for a
 * light run, calls the breach handler once with the launcher's id, on the first sample before
 * {@link Sampler.seal} whose memory or process count passes it.
 */
export class Sampler {
	readonly #child: ChildProcess
	readonly #closed: Promise<void>
	readonly #ready = Promise.withResolvers<boolean>()
	readonly #waiters = new Map<number, (gauges: readonly Gauge[] | undefined) => void>()
	readonly #threshold: Usage | undefined
	readonly #breach: (launcher: number) => void
	#seeds: readonly number[] = []
	#floor: number | undefined
	#ceiling: number | undefined
	#tally: Tally = { cpu: new Map(), memory: 0, processes: 0 }
	#breached = false
	#asked = 0
	#answered = 0

	/**
	 * Starts the sampler.
	 *
	 * @param threshold - The light run's threshold, or undefined for a heavy run.
	 * @param breach - Called once with the launcher's id when a sample passes the threshold. The
	 * launcher is the one seed the lane holds a live handle on until it exits, so ending its tree
	 * reaches the command and never a reused id.
	 * @param command - The PowerShell text the child runs, for a proof. Default: {@link SAMPLER_COMMAND}.
	 */
	constructor(
		threshold: Usage | undefined,
		breach: (launcher: number) => void,
		command = SAMPLER_COMMAND,
	) {
		this.#threshold = threshold
		this.#breach = breach
		this.#child = spawn(
			'powershell.exe',
			['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', command],
			{ stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true },
		)
		this.#closed = waitForClose(this.#child).then(() => {
			this.#ready.resolve(false)
			for (const resolve of this.#waiters.values()) resolve(undefined)
			this.#waiters.clear()
		})
		this.#child.stdin?.on('error', () => undefined)
		if (this.#child.pid !== undefined) lowerPriority(this.#child.pid)
		if (this.#child.stdout !== null) {
			const lines = createInterface({ input: this.#child.stdout, crlfDelay: Infinity })
			lines.on('error', () => undefined)
			lines.on('line', (line) => this.#read(line))
		}
	}

	/** Holds the sampler's process id, undefined when it could not start. */
	get pid(): number | undefined {
		return this.#child.pid
	}

	/** Holds what the samples read so far. */
	get tally(): Tally {
		return this.#tally
	}

	/** Holds whether a sample passed the threshold. */
	get breached(): boolean {
		return this.#breached
	}

	/**
	 * Waits until the child can sample at once, within a budget.
	 *
	 * @param budget - The longest wait in milliseconds.
	 * @returns A promise of true when the child readied; false when it ended first or the budget ran out.
	 */
	async ready(budget: number): Promise<boolean> {
		return (await waitForBound(this.#ready.promise, budget)) ?? false
	}

	/**
	 * Names the ids whose trees later samples read.
	 *
	 * @param seeds - The launcher id and, once known, the command id.
	 * @param floor - The earliest creation date the tree can carry.
	 */
	seed(seeds: readonly number[], floor: number): void {
		this.#seeds = seeds
		this.#floor = floor
	}

	/**
	 * Marks the launcher's exit: a later sample reads no member created after it and triggers no
	 * breach, so a reused id after the exit is never ended.
	 *
	 * @param ceiling - When the launcher exited, in epoch milliseconds.
	 */
	seal(ceiling: number): void {
		this.#ceiling = ceiling
	}

	/**
	 * Starts one sample at once.
	 *
	 * @param budget - The longest wait in milliseconds for the answer. Default: no bound.
	 * @returns A promise of every row the sample read, taken after this call; undefined when the
	 * child ends first, cannot take the request, or does not answer within the budget.
	 */
	sample(budget?: number): Promise<readonly Gauge[] | undefined> {
		const stdin = this.#child.stdin
		if (
			stdin === null ||
			stdin.writableEnded ||
			this.#child.pid === undefined ||
			this.#child.exitCode !== null ||
			this.#child.signalCode !== null
		) {
			return Promise.resolve(undefined)
		}
		this.#asked += 1
		const answer = Promise.withResolvers<readonly Gauge[] | undefined>()
		this.#waiters.set(this.#asked, answer.resolve)
		stdin.write(SAMPLE_BYTE)
		return budget === undefined ? answer.promise : waitForBound(answer.promise, budget)
	}

	/**
	 * Samples back to back until a time or an abort, one sample after the previous one answers.
	 *
	 * @param until - The epoch millisecond after which no further sample starts.
	 * @param signal - Ends the burst after the sample in flight.
	 * @returns A promise that resolves when the burst ends.
	 */
	async burst(until: number, signal: AbortSignal): Promise<void> {
		const rows = await this.sample()
		if (rows === undefined || signal.aborted || Date.now() >= until) return
		await this.burst(until, signal)
	}

	/**
	 * Closes the sampler's stdin, which ends it, and ends the child at once when it has not exited
	 * within {@link HANDOVER_MS}.
	 *
	 * @returns A promise that resolves when the sampler has exited.
	 */
	async stop(): Promise<void> {
		this.#child.stdin?.end()
		const exited = await waitForBound(
			this.#closed.then(() => true),
			HANDOVER_MS,
		)
		if (exited === undefined) await this.destroy()
	}

	/**
	 * Ends the child at once, for a sampler that did not ready and might not read its stdin.
	 *
	 * @returns A promise that resolves when the child has exited.
	 */
	destroy(): Promise<void> {
		this.#child.stdin?.end()
		this.#child.kill()
		return this.#closed
	}

	// A sample a byte asked for answers the oldest open request, because the child answers bytes in order.
	#read(line: string): void {
		if (line === READY_LINE) {
			this.#ready.resolve(true)
			return
		}
		const sample = parseSample(line)
		if (sample === undefined) return
		if (sample.requested) {
			this.#answered += 1
			this.#waiters.get(this.#answered)?.(sample.gauges)
			this.#waiters.delete(this.#answered)
		}
		if (this.#floor === undefined) return
		const members = selectMembers(
			sample.gauges,
			this.#seeds,
			this.#floor,
			this.#ceiling ?? Date.now(),
		)
		this.#tally = tallySample(this.#tally, members)
		const threshold = this.#threshold
		if (
			threshold === undefined ||
			this.#ceiling !== undefined ||
			this.#breached ||
			!exceedsThreshold(this.#tally, threshold)
		) {
			return
		}
		const [launcher] = this.#seeds
		if (launcher === undefined) return
		this.#breached = true
		this.#breach(launcher)
	}
}

/**
 * Samples one holder's process tree from the Linux process table, inside the lane process.
 *
 * @remarks
 * A sample reads each entry's `stat` for its parent, group, state, start, and CPU time, selects the
 * tree per {@link selectGroup}, and reads each member's `VmRSS` from its `status`. The census starts
 * no process and readies at once when the table reads. A {@link Census.sample} call reads after one
 * turn of the event loop; after the first, a timer also samples every {@link SAMPLE_MS} until
 * {@link Census.stop}. A threshold, given for a light run, calls the breach handler once with the
 * launcher's id and the members that sample selected, on the first sample before
 * {@link Census.seal} whose memory or process count passes it. The holder passes {@link killCensus},
 * which stops those members' groups and collects what they started after the sample before it
 * kills.
 */
export class Census {
	readonly #table: string
	readonly #threshold: Usage | undefined
	readonly #breach: (launcher: number, members: readonly Member[]) => void
	#group: number | undefined
	#sealed = false
	#tally: Tally = { cpu: new Map(), memory: 0, processes: 0 }
	#breached = false
	#timer: NodeJS.Timeout | undefined
	#stopped = false

	/**
	 * Creates the census.
	 *
	 * @param threshold - The light run's threshold, or undefined for a heavy run.
	 * @param breach - Called once with the launcher's id and the members the sample selected when a
	 * sample passes the threshold.
	 * @param table - The process table's root, for a proof. Default: {@link PROCESS_TABLE}.
	 */
	constructor(
		threshold: Usage | undefined,
		breach: (launcher: number, members: readonly Member[]) => void,
		table = PROCESS_TABLE,
	) {
		this.#threshold = threshold
		this.#breach = breach
		this.#table = table
	}

	/** Holds what the samples read so far. */
	get tally(): Tally {
		return this.#tally
	}

	/** Holds whether a sample passed the threshold. */
	get breached(): boolean {
		return this.#breached
	}

	/**
	 * Checks that the process table reads.
	 *
	 * @param _budget - Unused: the census starts no process to wait for.
	 * @returns A promise of true when the table reads and the census has not stopped; false otherwise.
	 */
	async ready(_budget: number): Promise<boolean> {
		return !this.#stopped && readMembers(this.#table) !== undefined
	}

	/**
	 * Names the launcher whose group later samples read.
	 *
	 * @param seeds - The launcher id and, when known, the command id; the launcher's id is its group's.
	 * @param _floor - Unused: a group needs no creation bound.
	 */
	seed(seeds: readonly number[], _floor: number): void {
		const [launcher] = seeds
		this.#group = launcher
	}

	/**
	 * Marks the launcher's exit: a later sample triggers no breach.
	 *
	 * @param _ceiling - Unused: a group id is not reused while the group has a member.
	 */
	seal(_ceiling: number): void {
		this.#sealed = true
	}

	/**
	 * Reads one sample after one turn of the event loop, and starts the timer on the first call.
	 *
	 * @param _budget - Unused: the read answers inside this process.
	 * @returns A promise of the members the sample selected, empty before a seed; undefined after a
	 * stop or when the table cannot be read.
	 */
	async sample(_budget?: number): Promise<readonly Gauge[] | undefined> {
		await yieldTurn()
		if (this.#stopped) return undefined
		this.#timer ??= setInterval(() => this.#read(), SAMPLE_MS).unref()
		return this.#read()
	}

	/**
	 * Samples every {@link BURST_MS} until a time or an abort.
	 *
	 * @param until - The epoch millisecond after which no further sample starts.
	 * @param signal - Ends the burst after the sample in flight.
	 * @returns A promise that resolves when the burst ends.
	 */
	async burst(until: number, signal: AbortSignal): Promise<void> {
		const rows = await this.sample()
		if (rows === undefined || signal.aborted || Date.now() >= until) return
		await wait(BURST_MS)
		await this.burst(until, signal)
	}

	/**
	 * Stops the timer; a later sample reads nothing.
	 *
	 * @returns A promise that resolves at once.
	 */
	async stop(): Promise<void> {
		this.#stopped = true
		clearInterval(this.#timer)
	}

	/**
	 * Stops the timer at once, as {@link Census.stop} does, for the holder's unmeasured path.
	 *
	 * @returns A promise that resolves at once.
	 */
	async destroy(): Promise<void> {
		this.#stopped = true
		clearInterval(this.#timer)
	}

	#read(): readonly Gauge[] | undefined {
		const members = readMembers(this.#table)
		const group = this.#group
		if (members === undefined) return undefined
		if (group === undefined) return []
		const selected = selectGroup(members, group).map((member) => ({
			...member,
			memory: readResident(member.pid, this.#table),
		}))
		this.#tally = tallySample(this.#tally, selected)
		const threshold = this.#threshold
		if (
			threshold === undefined ||
			this.#sealed ||
			this.#breached ||
			!exceedsThreshold(this.#tally, threshold)
		) {
			return selected
		}
		this.#breached = true
		this.#breach(group, selected)
		return selected
	}
}

/**
 * Runs the command as the holder, reads the tree at handover, and releases.
 *
 * @remarks
 * A measured holder starts its command after its sampler readies, samples the tree through the
 * command's first {@link SAMPLE_MS}, back to back on Windows and every {@link BURST_MS} on Linux, and
 * once every {@link SAMPLE_MS} after, reads the handover through one more sample, and writes the
 * run's record before it releases, so the command's next arrival reads it. On Windows, when that
 * sample lists a member, the handover reads, kills, and reads again through fresh snapshots, each a
 * second PowerShell; on Linux the handover reads the launcher's group, as an unmeasured run's does.
 * A sampler that does not ready within {@link READY_MS} is destroyed, and the command runs
 * unmeasured and records nothing. A record that opened a key prunes the history after the release. A
 * light holder lowers its own priority before the spawn, and ends its tree when a sample passes the
 * threshold.
 *
 * @param options - The run.
 * @param launcher - The launcher's path.
 * @param sequence - This process's sequence.
 * @param measure - What a measured holder needs, or undefined when no limits apply.
 * @param token - This process's endpoint, which holds after the run record exists and leaves before
 * the run record is removed.
 * @param sampler - The measured holder's sampler, a Windows {@link Sampler} started at arrival or a
 * Linux {@link Census}; the caller stops it.
 * @param waited - How long the ticket waited for its turn, in milliseconds, which its record names.
 * @returns The launcher's code; 1 when a signal ended it; 69 when a light run passed its threshold;
 * 70 when the tree still reads as present or the ticket could not be removed; 75 when the launcher
 * could not start, the priority could not be lowered, or the run record could not be written.
 */
export async function runHolder(
	options: LaneOptions,
	launcher: string,
	sequence: number,
	measure?: Measure,
	token?: Token,
	sampler?: Sampler | Census,
	waited?: number,
): Promise<number> {
	const { root } = options
	if (measure?.light !== undefined && !lowerPriority(process.pid)) {
		releaseTicket(root, sequence)
		console.error('lane: the host refused the light run its below-normal priority')
		return 75
	}
	const measured = sampler !== undefined && (await sampler.ready(READY_MS))
	if (sampler !== undefined && !measured) {
		await sampler.destroy()
		console.error(
			`lane: the sampler did not ready within ${String(READY_MS)} ms; ${quote(options.label)} runs unmeasured`,
		)
	}
	const active = measured ? sampler : undefined
	const started = Date.now()
	if (!tryWriteRun(root, sequence, { started, launcher: undefined, command: undefined })) {
		const refusal = releaseTicket(root, sequence)
		console.error(
			`lane: the run record ${renderName(sequence, RUN_SUFFIX)} under ${root} could not be written; ${refusal === undefined ? 'the ticket was removed' : `removing the ticket reported ${refusal}`}`,
		)
		return refusal === undefined ? 75 : HELD_CODE
	}
	token?.hold()
	const progress = resolveProgressDestination(
		measure?.cwd ?? process.cwd(),
		process.env,
		started,
		measure?.token ?? randomUUID(),
	)
	const child = startLauncher(
		launcher,
		options,
		progress?.injected === true ? progress.path : undefined,
	)
	const id = child.pid
	if (id === undefined) {
		token?.leave()
		releaseTicket(root, sequence)
		console.error(`lane: ${quote(launcher)} could not start`)
		return 75
	}
	tryWriteRun(root, sequence, { started, launcher: id, command: undefined })
	const floor = started - CLOCK_ALLOWANCE_MS
	const early = new AbortController()
	active?.seed([id], floor)
	const unwatch = watchSignals(() => killMembers([id]))
	const closed = waitForClose(child)
	const exited = waitForExit(child).then((at) => {
		active?.seal(at)
		return at
	})
	if (child.stdout !== null) {
		const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
		lines.on('error', () => undefined)
		lines.on('line', (line) => {
			console.log(line)
			const command = readCommandId(line)
			if (command === undefined) return
			tryWriteRun(root, sequence, { started, launcher: id, command })
			active?.seed([id, command], floor)
			void active?.burst(Date.now() + SAMPLE_MS, early.signal)
		})
	}
	const code = await closed
	const ended = await exited
	early.abort()
	unwatch()
	const run = readRun(root, sequence)
	const rows = typeof run === 'object' ? await active?.sample(HANDOVER_MS) : undefined
	const hung = active !== undefined && typeof run === 'object' && rows === undefined
	if (hung) {
		await active.destroy()
		console.error(
			`lane: the sampler did not answer the handover within ${String(HANDOVER_MS)} ms; ${quote(options.label)} records nothing`,
		)
	}
	// A Linux census row carries no creation date the Windows tree selection can bound.
	const quick =
		process.platform === 'win32' && rows !== undefined && typeof run === 'object'
			? selectTree(rows, run, ended)
			: undefined
	const sweep =
		typeof run !== 'object'
			? { gone: false, members: [] }
			: quick?.length === 0
				? { gone: true, members: [] }
				: sweepTree(() => readTree(run, ended), killMembers, KILL_BUDGET)
	const stopped = active?.stop()
	const breached = active?.breached === true
	const result = !sweep.gone ? HELD_CODE : breached ? BREACH_CODE : (code ?? 1)
	const recorded = progress !== undefined && existsSync(progress.path) ? progress.path : undefined
	const outcome =
		measure !== undefined && active !== undefined && !hung
			? buildOutcome(active.tally, ended - started, result, {
					waited,
					command: measure.command,
					cwd: measure.cwd,
					family: measure.family,
					basis: measure.basis,
					progress: recorded,
					commit: readCommit(measure.cwd),
				})
			: undefined
	const name = measure === undefined ? undefined : renderOutcomeName(ended, measure.token)
	const opened =
		measure !== undefined &&
		outcome !== undefined &&
		name !== undefined &&
		tryWriteOutcome(root, measure.key, name, outcome)
	const grouped =
		measure?.family !== undefined &&
		outcome !== undefined &&
		name !== undefined &&
		tryWriteOutcome(
			root,
			renderFamilyKey(measure.cwd, measure.family),
			name,
			outcome,
			FAMILIES_DIRECTORY,
		)
	if (!sweep.gone) {
		console.error(
			`lane: the tree of ${quote(options.label)} still reads as ${sweep.members.length === 0 ? 'unread' : `present: ${sweep.members.join(', ')}`}; the lane stays held by ${renderName(sequence, TICKET_SUFFIX)} and ${renderName(sequence, RUN_SUFFIX)} under ${root}`,
		)
		await stopped
		return HELD_CODE
	}
	token?.leave()
	const refusal = releaseTicket(root, sequence)
	const skipped = [
		...(opened ? pruneHistory(root, Date.now()).skipped : []),
		...(grouped ? pruneHistory(root, Date.now(), FAMILIES_DIRECTORY).skipped : []),
		...(progress?.injected === true && progress.directory !== undefined && recorded !== undefined
			? pruneProgress(progress.directory, Date.now()).skipped
			: []),
	]
	if (skipped.length > 0) {
		console.error(
			`lane: the history, family, and progress prunes after ${quote(options.label)} skipped ${String(skipped.length)} entries they could not list or remove, such as ${quote(skipped.join(', '))}`,
		)
	}
	await stopped
	if (refusal !== undefined) {
		console.error(`lane: removing ${renderName(sequence, TICKET_SUFFIX)} reported ${refusal}`)
		return HELD_CODE
	}
	if (breached) {
		console.error(
			`lane: ${quote(options.label)} passed the light threshold and was ended; its next arrival runs heavy`,
		)
	}
	console.error(
		`lane: released ${quote(options.label)} exit=${String(result)} durationMs=${String(Date.now() - started)}`,
	)
	reportBoardAlerts(root)
	return result
}

/**
 * Reads what a run measures at arrival: the limits, the command's key, and its light footprint.
 *
 * @remarks
 * The sampler is platform-defined: Windows has a PowerShell {@link Sampler} and Linux a
 * {@link Census} of its process table, and any other host has none, so it measures nothing and every
 * ticket there is heavy. {@link classifyTicket} reads the ticket from its key's and its family's
 * fresh records: a `--solo` run is heavy whatever its command reads, and a `mutate` run is keyed
 * without its edits file and reads heavy; {@link decideDirectory} keeps it apart from the tickets of
 * its working directory.
 *
 * @param options - The run.
 * @param token - This process's token.
 * @returns What the holder measures, or undefined when `limits.json` is absent or malformed or the
 * host has no sampler.
 */
export function readMeasure(options: LaneOptions, token: string): Measure | undefined {
	if (process.platform !== 'win32' && process.platform !== 'linux') return undefined
	const limits = readLimits(options.root)
	if (limits === 'unread') {
		const text = readText(join(options.root, LIMITS_FILE))
		const parsed = text === undefined ? undefined : parseText(text)
		const problems = parsed === undefined ? [] : scanLimitsProblems(parsed)
		console.error(
			problems.length > 0
				? `lane: ${LIMITS_FILE} under ${options.root} is invalid (${problems.join('; ')}); the ticket runs heavy`
				: `lane: ${LIMITS_FILE} under ${options.root} cannot be read as limits; the ticket runs heavy`,
		)
	}
	if (limits === 'absent' || limits === 'unread') return undefined
	const cwd = normalizeDirectory(process.cwd())
	const key = renderKey(cwd, normalizeCommand(options.command))
	const family = renderFamily(options.command)
	const now = Date.now()
	const outcomes = readOutcomes(options.root, key, now)
	const { light, basis } = classifyTicket({
		solo: options.solo,
		edits: matchesEdits(options.command),
		seed: readSeed(options.command),
		outcomes,
		familyOutcomes:
			family === undefined
				? []
				: readOutcomes(options.root, renderFamilyKey(cwd, family), now, FAMILIES_DIRECTORY),
		limits,
	})
	return {
		limits,
		key,
		token,
		light,
		basis,
		cwd,
		command: options.command,
		family,
		medianMs: readMedianDuration(outcomes),
	}
}

/**
 * Takes a ticket, waits for this process's turn, and runs the command.
 *
 * @param options - The run.
 * @param launcher - The launcher's path.
 * @param tokenId - This process's token.
 * @param token - This process's listening endpoint.
 * @returns The exit code.
 */
export async function enterLane(
	options: LaneOptions,
	launcher: string,
	tokenId: string,
	token: Token,
): Promise<number> {
	const { root } = options
	try {
		mkdirSync(root, { recursive: true })
		const measure = readMeasure(options, tokenId)
		const threshold = measure?.light === undefined ? undefined : measure.limits.threshold
		const sampler =
			measure === undefined
				? undefined
				: process.platform === 'win32'
					? new Sampler(threshold, (pid) => killMembers([pid]))
					: new Census(threshold, (group, members) => {
							const kill = killCensus(group, members)
							if (!kill.settled) {
								console.error(
									`lane: the breach readings of ${quote(options.label)} ended unsettled, at ${String(KILL_BUDGET)} readings or on a failed reading; the lane killed the groups ${kill.groups.join(', ')} and the members ${kill.members.join(', ') || 'none'} it collected`,
								)
							}
						})
		try {
			await token.listen(renderEndpoint(root, tokenId))
			const edits = matchesEdits(options.command)
			writeStage(root, buildTicket(tokenId, options.label, measure?.light, options.solo, edits))
			const sequence = linkStage(root, tokenId)
			removeFile(join(root, `${tokenId}${STAGE_SUFFIX}`))
			token.publish()
			const unwatch = watchSignals(() => {
				removeFile(join(root, renderName(sequence, TICKET_SUFFIX)))
				removeFile(renderEndpoint(root, tokenId))
				process.exit(75)
			})
			// Without limits the lane writes no record, so an unmeasured arrival names no median.
			const basis =
				measure?.basis ??
				(options.solo
					? 'solo'
					: edits
						? 'edits'
						: readSeed(options.command) === 'heavy'
							? 'heavy'
							: 'unproven')
			const lane = options.solo ? 'solo' : measure?.light === undefined ? 'heavy' : 'light'
			console.error(
				`lane: arrived ${quote(options.label)} lane=${lane} basis=${basis} medianMs=${measure?.medianMs === undefined ? 'none' : String(measure.medianMs)}`,
			)
			reportBoardAlerts(root)
			const arrivedAt = Date.now()
			const refusal = await waitForTurn(root, sequence, tokenId, measure?.limits)
			unwatch()
			if (refusal === undefined) {
				const waited = Date.now() - arrivedAt
				console.error(`lane: holding ${quote(options.label)} waitMs=${String(waited)}`)
				return await runHolder(options, launcher, sequence, measure, token, sampler, waited)
			}
			removeFile(join(root, renderName(sequence, TICKET_SUFFIX)))
			console.error(`lane: ${refusal}`)
			return 75
		} finally {
			await sampler?.stop()
		}
	} catch (error) {
		console.error(`lane: the queue under ${root} refused the run: ${String(error)}`)
		return 75
	}
}

/**
 * Runs one validated command on the lane.
 *
 * @param options - The run.
 * @returns The exit code.
 */
export async function runLane(options: LaneOptions): Promise<number> {
	const launcher = resolveLauncher()
	if (!existsSync(launcher)) {
		console.error(`lane: the launcher ${quote(launcher)} does not exist`)
		return 75
	}
	const token = new Token()
	const code = await enterLane(options, launcher, randomUUID(), token)
	await token.destroy()
	return code
}

/**
 * Reads one ticket's state for `--status`, connecting to its endpoint and writing nothing.
 *
 * @param root - The queue root.
 * @param entry - The ticket.
 * @returns The ticket's row.
 */
export async function readStatusRow(root: string, entry: Entry): Promise<StatusRow> {
	const ticket = entry.ticket
	const ticketStat = statSync(join(root, renderName(entry.sequence, TICKET_SUFFIX)), {
		throwIfNoEntry: false,
	})
	const ageMs =
		ticketStat === undefined ? undefined : Math.max(0, Math.round(Date.now() - ticketStat.mtimeMs))
	const fields = {
		sequence: entry.sequence,
		label: ticket?.label,
		pid: ticket?.pid,
		light: ticket?.light !== undefined,
		solo: ticket?.solo === true,
		edits: ticket?.edits === true,
		...(ageMs === undefined ? {} : { ageMs }),
	}
	if (ticket === undefined || describeForeign(ticket) !== undefined) {
		return { ...fields, state: 'unread', holding: false }
	}
	const probe = new AbortController()
	const code = await parkOn(
		renderEndpoint(root, ticket.token),
		false,
		() => probe.abort(),
		probe.signal,
	)
	if (code === undefined) {
		const runPath = join(root, renderName(entry.sequence, RUN_SUFFIX))
		const runStat = statSync(runPath, { throwIfNoEntry: false })
		const holding = runStat !== undefined
		const runAgeMs =
			runStat === undefined ? undefined : Math.max(0, Math.round(Date.now() - runStat.mtimeMs))
		return { ...fields, state: 'live', holding, ...(runAgeMs === undefined ? {} : { runAgeMs }) }
	}
	return { ...fields, state: isGone(code) ? 'dead' : 'unread', holding: false }
}

/**
 * Reads the queue for `--status`.
 *
 * @param root - The queue root.
 * @returns Every ticket in arrival order, and the earliest holding ticket that is not light.
 */
export async function readStatus(root: string): Promise<Status> {
	const raw = await Promise.all(readQueue(root).map((entry) => readStatusRow(root, entry)))
	const tickets = raw.map((row, index) => {
		if (row.holding || row.state !== 'live') return row
		const blockers = raw
			.slice(0, index)
			.filter((prior) => prior.state === 'live' && prior.holding && (!row.light || !prior.light))
			.map((prior) => prior.label ?? 'unread')
		return blockers.length === 0 ? row : { ...row, waitingOn: blockers }
	})
	return { tickets, holder: tickets.find((row) => row.holding && !row.light) }
}

/**
 * Renders the queue as text.
 *
 * @param status - What `--status` read.
 * @returns One line for the heavy holder, one naming every light holder, and one per ticket with its
 * lane, in arrival order.
 */
export function renderStatus(status: Status): string {
	const lights = status.tickets.filter((row) => row.holding && row.light)
	return [
		`holder: ${status.holder === undefined ? 'none' : quote(status.holder.label ?? 'unread')}`,
		`light: ${lights.length === 0 ? 'none' : lights.map((row) => quote(row.label ?? 'unread')).join(', ')}`,
		...status.tickets.map(
			(row) =>
				`${renderName(row.sequence, TICKET_SUFFIX)} ${row.state} ${renderLane(row)}${row.edits ? ' edits' : ''}${row.holding ? ' holding' : ''} ${quote(row.label ?? 'unread')} pid ${String(row.pid)}${row.ageMs === undefined ? '' : ` age=${String(row.ageMs)}ms`}${row.waitingOn === undefined || row.waitingOn.length === 0 ? '' : ` waitingOn=${row.waitingOn.map((name) => quote(name)).join(',')}`}`,
		),
	].join('\n')
}

/**
 * Names a ticket's lane for `--status`.
 *
 * @param row - The ticket's row.
 * @returns `solo`, `light`, or `heavy`.
 */
export function renderLane(row: StatusRow): string {
	if (row.solo) return 'solo'
	return row.light ? 'light' : 'heavy'
}

/**
 * Prints the queue, writing nothing under the root.
 *
 * @param root - The queue root.
 * @param json - If `true`, prints JSON; if `false`, prints text.
 * @returns 0 on a read; 75 when the root cannot be listed.
 */
export async function runStatus(root: string, json: boolean): Promise<number> {
	try {
		const status = await readStatus(root)
		console.log(json ? JSON.stringify(status) : renderStatus(status))
		reportBoardAlerts(root)
		return 0
	} catch (error) {
		console.error(`lane: the queue under ${root} cannot be read: ${readCode(error)}`)
		return 75
	}
}

/**
 * Reads one history key for `--history`, writing nothing.
 *
 * @remarks
 * The row takes its identity from the newest fresh record that names a working directory, its
 * measures from every fresh record, and its lane and basis from {@link classifyTicket} against the
 * live limits; without limits or a recorded command the lane reads heavy and the basis is the one the
 * newest record names, `heavy` when it names none.
 *
 * @param root - The queue root.
 * @param key - The history key.
 * @param limits - The live limits, or undefined when none apply.
 * @param now - The current time in epoch milliseconds.
 * @returns The row; `unidentified` when no fresh record names a working directory; undefined when the
 * key holds no fresh readable record or cannot be listed.
 */
export function readHistoryRow(
	root: string,
	key: string,
	limits: Limits | undefined,
	now: number,
): HistoryRow | 'unidentified' | undefined {
	try {
		const newest = readFreshNames(root, key, now).at(-1)
		const outcomes = readOutcomes(root, key, now)
		const records = outcomes.flatMap((outcome) => (outcome === undefined ? [] : [outcome]))
		const latest = records.at(-1)
		if (newest === undefined || latest === undefined) return undefined
		const identified = records.findLast((outcome) => outcome.cwd !== undefined)
		if (identified?.cwd === undefined) return 'unidentified'
		const { cwd, command, family } = identified
		const classification =
			limits === undefined || command === undefined
				? undefined
				: classifyTicket({
						solo: false,
						edits: matchesEdits(command),
						seed: readSeed(command),
						outcomes,
						familyOutcomes:
							family === undefined
								? []
								: readOutcomes(root, renderFamilyKey(cwd, family), now, FAMILIES_DIRECTORY),
						limits,
					})
		const peak = measurePeak(records)
		return {
			key,
			cwd,
			command,
			family,
			lane: classification?.light === undefined ? 'heavy' : 'light',
			basis: classification?.basis ?? latest.basis ?? 'heavy',
			runs: records.length,
			latestMs: latest.duration,
			medianMs: readMedianDuration(records),
			waitedMs: latest.waited,
			peakCores: peak.cores,
			peakMemory: peak.memory,
			peakProcesses: peak.processes,
			code: latest.code,
			ageMs: Math.max(0, now - (readOutcomeTime(newest) ?? now)),
			...(latest.commit === undefined ? {} : { commit: latest.commit }),
			...(latest.progress !== undefined && existsSync(latest.progress)
				? { progress: latest.progress }
				: {}),
		}
	} catch {
		return undefined
	}
}

/**
 * Reads the history for `--history`, writing nothing and creating no root.
 *
 * @param root - The queue root.
 * @param cwd - The working directory whose keys to keep. Default: the process's working directory.
 * @param all - If `true`, keeps every key; if `false`, keeps the keys whose newest identified record
 * names the working directory.
 * @param now - The current time in epoch milliseconds. Default: `Date.now()`.
 * @returns The kept rows, slowest median first and then by key, and the count of unidentified keys;
 * empty when the root or the history is absent.
 * @throws The listing error when an existing root or history cannot be listed.
 */
export function readHistory(
	root: string,
	cwd: string | undefined,
	all: boolean,
	now: number = Date.now(),
): HistorySummary {
	const limits = readLimits(root)
	const live = typeof limits === 'object' ? limits : undefined
	const target = normalizeDirectory(cwd ?? process.cwd())
	const rows = readNames(join(root, HISTORY_DIRECTORY)).map((key) =>
		readHistoryRow(root, key, live, now),
	)
	return {
		entries: rows
			.flatMap((row) => (typeof row === 'object' ? [row] : []))
			.filter((row) => all || normalizeDirectory(row.cwd) === target)
			.toSorted(
				(left, right) =>
					(right.medianMs ?? -1) - (left.medianMs ?? -1) ||
					(left.key < right.key ? -1 : left.key > right.key ? 1 : 0),
			),
		unidentified: rows.filter((row) => row === 'unidentified').length,
	}
}

/**
 * Renders the history as text.
 *
 * @param summary - What `--history` read.
 * @returns One line counting the keys and the unidentified keys, then one line per key with its lane,
 * basis, durations in milliseconds, latest wait, run count, exit code, peaks, age, family, commit,
 * command, working directory, and progress file.
 */
export function renderHistory(summary: HistorySummary): string {
	return [
		`history: ${String(summary.entries.length)} keys, ${String(summary.unidentified)} unidentified`,
		...summary.entries.map((row) =>
			[
				row.lane,
				row.basis,
				`medianMs=${row.medianMs === undefined ? 'none' : String(row.medianMs)}`,
				`latestMs=${String(row.latestMs)}`,
				`waitedMs=${row.waitedMs === undefined ? 'none' : String(row.waitedMs)}`,
				`runs=${String(row.runs)}`,
				`exit=${String(row.code)}`,
				`cores=${row.peakCores.toFixed(2)}`,
				`memory=${String(row.peakMemory)}`,
				`processes=${String(row.peakProcesses)}`,
				`ageMs=${String(row.ageMs)}`,
				`family=${row.family === undefined ? 'none' : quote(row.family)}`,
				`commit=${row.commit ?? 'none'}`,
				`command=${row.command === undefined ? 'none' : quote(row.command.join(' '))}`,
				`cwd=${quote(row.cwd)}`,
				...(row.progress === undefined ? [] : [`progress=${quote(row.progress)}`]),
			].join(' '),
		),
	].join('\n')
}

/**
 * Prints the history, writing nothing under the root.
 *
 * @param root - The queue root.
 * @param cwd - The working directory whose keys to print, or undefined for the process's own.
 * @param all - If `true`, prints every key; if `false`, prints the working directory's keys.
 * @param json - If `true`, prints JSON; if `false`, prints text.
 * @returns 0 on a read; 75 when the root or the history cannot be listed.
 */
export function runHistory(
	root: string,
	cwd: string | undefined,
	all: boolean,
	json: boolean,
): number {
	try {
		const summary = readHistory(root, cwd, all)
		console.log(json ? JSON.stringify(summary) : renderHistory(summary))
		reportBoardAlerts(root, cwd ?? process.cwd())
		return 0
	} catch (error) {
		console.error(`lane: the history under ${root} cannot be read: ${readCode(error)}`)
		return 75
	}
}

/**
 * Parses a cap given in seconds.
 *
 * @param text - The value after `--cap`.
 * @returns The cap, or undefined when the text is absent, not a finite number, not above 0, or past
 * the launcher's limit.
 */
export function parseCap(text: string | undefined): number | undefined {
	const cap = Number(text ?? Number.NaN)
	return Number.isFinite(cap) && cap > 0 && cap <= MAX_CAP_SECONDS ? cap : undefined
}

/**
 * Validates a run's arguments.
 *
 * @param values - The flag values `parseArgs` read before the bare `--`.
 * @param command - The arguments after the bare `--`.
 * @returns The run, or undefined when a flag or the command is missing or out of range.
 */
export function readLaneOptions(
	values: Arguments['values'],
	command: readonly string[],
): LaneOptions | undefined {
	const label = typeof values.label === 'string' ? values.label : undefined
	const journal = typeof values.journal === 'string' ? values.journal : undefined
	const errors = typeof values.errors === 'string' ? values.errors : undefined
	const cap = parseCap(typeof values.cap === 'string' ? values.cap : undefined)
	const watchMode = typeof values.watch === 'string' ? values.watch : undefined
	if (watchMode !== undefined && !WATCH_MODES.includes(watchMode)) return undefined
	if (
		label === undefined ||
		label === '' ||
		journal === undefined ||
		errors === undefined ||
		journal === errors ||
		cap === undefined ||
		command[0] === undefined ||
		command[0] === ''
	) {
		return undefined
	}
	return {
		root: resolveRoot(typeof values.root === 'string' ? values.root : undefined),
		label,
		journal,
		errors,
		cap,
		solo: values.solo === true,
		...(watchMode === undefined ? {} : { watch: watchMode }),
		command,
	}
}

/**
 * Runs the script on its arguments.
 *
 * @remarks
 * Every usage fault returns before a ticket exists, so none surfaces after a wait.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code the opening comment names.
 */
export async function main(argv: readonly string[]): Promise<number> {
	const end = argv.indexOf('--')
	const command = end === -1 ? [] : argv.slice(end + 1)
	const parsed = parseArguments(end === -1 ? argv : argv.slice(0, end))
	if (!parsed.success) {
		console.error(`lane: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const root = typeof values.root === 'string' ? values.root : undefined
	const cwd = typeof values.cwd === 'string' ? values.cwd : undefined
	const all = values.all === true
	const run = end !== -1 || RUN_OPTIONS.some((name) => values[name] !== undefined)
	if (values.status === true && values.history === true) {
		console.error(`lane: --status and --history are two modes; ${USAGE}`)
		return 64
	}
	if (values.status === true) {
		if (run) {
			console.error(`lane: --status and a run are two modes; ${USAGE}`)
			return 64
		}
		if (cwd !== undefined || all) {
			console.error(`lane: --cwd and --all belong to --history; ${USAGE}`)
			return 64
		}
		return runStatus(resolveRoot(root), values.json === true)
	}
	if (values.history === true) {
		if (run) {
			console.error(`lane: --history and a run are two modes; ${USAGE}`)
			return 64
		}
		if (cwd !== undefined && all) {
			console.error(`lane: --cwd and --all name two scopes; ${USAGE}`)
			return 64
		}
		return runHistory(resolveRoot(root), cwd, all, values.json === true)
	}
	if (cwd !== undefined || all) {
		console.error(`lane: --cwd and --all belong to --history; ${USAGE}`)
		return 64
	}
	const cap = typeof values.cap === 'string' ? values.cap : undefined
	if (cap !== undefined && parseCap(cap) === undefined) {
		console.error(
			`lane: --cap takes a number of seconds above 0 up to ${String(MAX_CAP_SECONDS)}, not ${quote(cap)}; ${USAGE}`,
		)
		return 64
	}
	const watchMode = typeof values.watch === 'string' ? values.watch : undefined
	if (watchMode !== undefined && !WATCH_MODES.includes(watchMode)) {
		console.error(
			`lane: --watch takes one of ${WATCH_MODES.join(', ')}, not ${quote(watchMode)}; ${USAGE}`,
		)
		return 64
	}
	const options = values.json === true ? undefined : readLaneOptions(values, command)
	if (options === undefined) {
		console.error(USAGE)
		return 64
	}
	return runLane(options)
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	main(process.argv.slice(2)).then((code) => {
		process.exitCode = code
	})
}
