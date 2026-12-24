// Prove a test catches a mutation: apply an edit file, run a command, restore the files, run the
// command again. Run from the checkout root:
//   node .agents/skills/orkestrel-falsify/scripts/mutate.ts --edits EDITS.md -- COMMAND [ARGS...]
// The edit file has the shape `patch.ts` of the `orkestrel-dispatch` skill reads: blocks of a
// `### <path>` heading (relative to the working directory), a `reason:` line, and fenced `old:` and
// `new:` texts, where each `old` text must occur exactly once in its file after the earlier edits to
// that file. The script resolves every edit before it touches a file, saves each file's original
// bytes under `tmp/probes/mutate/`, writes the mutated files, runs the command with no shell and
// its standard output and standard error written together, in order, to `<edits>.mutated.log`
// beside the edit file, prints the last 40 lines of that log to standard error, restores the
// original bytes and proves each file's SHA-256 digest equals the original, deletes the saved bytes,
// runs the command again with its output in `<edits>.restored.log`, and prints one JSON line:
// `{"edits":N,"files":[{"path":"...","digest":"..."}],"mutatedExit":N,"restoredExit":N,"mutatedLog":"<edits>.mutated.log","restoredLog":"<edits>.restored.log","restored":true}`.
// Each log path is the edit file's path as the caller gave it plus the suffix; a later run over the
// same edit file overwrites both logs, and the script deletes neither. Edits that spell one file two
// ways (`a.ts` and `./a.ts`, or a case-only difference on a host that folds case) apply to it in
// order, each against the text the earlier ones left. A mutation that leaves the suite uncollected
// also reads as a failing run, so read the command's own test count on standard error.
// Restore: the script writes a file's original bytes back only while the file still holds the
// mutated bytes. A file that already holds its original bytes is left as it is; a file that holds
// neither, because another writer changed or removed it during the run, is never overwritten: the
// restore refuses it, names it and its saved original, keeps the run directory, and exits 2. Each
// write that the host refuses with `UNKNOWN`, `EBUSY`, or `EPERM` is retried, up to
// `RESTORE_ATTEMPTS` attempts `RESTORE_DELAY_MS` apart, and each retry first reads the file again
// and writes only while it still holds the mutated bytes; any other refusal ends the write at once.
// Every exit-2 restore refusal prints the `--restore` line for the run directory. The mutated write
// runs only while every file still holds the bytes the edits resolved against; otherwise the run
// names each changed file, writes nothing, runs nothing, and exits 64. The one remaining race: each
// of those checks reads a file and then writes it, so a write another writer lands between that read
// and the script's next write is overwritten, by the mutated bytes or by the original.
// Guard: from the save until its own restore, each mode restores synchronously when its process
// emits `exit` and when it receives `SIGINT`, `SIGTERM`, and `SIGBREAK` on Windows or `SIGHUP` on
// other hosts, then exits 128 plus the signal's number, or 2 when that restore is refused. Limits:
// Windows raises `SIGBREAK` from a console Ctrl+Break, and `SIGINT` from a console Ctrl+C only in a
// process tree that has not disabled Ctrl+C; it raises `SIGHUP` only as the console closes, which
// the guard does not read. A forced kill there (`taskkill /F`, Node's `process.kill`, the end of a
// job) and `SIGKILL` on any host run no handler and leave the tree mutated. A run refuses to start
// while a run directory remains and names the line that restores it, and
//   node .agents/skills/orkestrel-falsify/scripts/mutate.ts --restore tmp/probes/mutate/run-NAME
// writes each saved original back under the same rule, proves each file's SHA-256 digest against
// the run's manifest, deletes the run directory, and prints
// `{"files":[{"path":"...","digest":"..."}],"restored":true}`.
// List: node .agents/skills/orkestrel-falsify/scripts/mutate.ts --sweep PATH [--sweep PATH ...] --list
// lists each function body the sweep empties, writes no source file, and runs no command. `--sweep`
// repeats, one module path each. The script writes a locator plugin (`BODY_RULE`, imported by
// `locator.mjs`) and its config into a fresh `locate-` directory under `tmp/probes/mutate/`, runs
// the installed Oxlint with `--format json` over the paths, deletes that directory, and prints one
// JSON line per body, ordered by path argument and offset:
// `{"path":"...","name":"...","line":N,"column":N,"range":[START,END],"form":"block","skip":"super"}`.
// `range` holds UTF-16 offsets into the file's text, a byte-order mark included; `line` and `column`
// count from 1, a line ends at a line feed, and a column counts UTF-16 code units, at the start of
// the declaration, member, property, or binding that names the function. `form` is `block` (the
// sweep writes `{}`) or `expression` (it writes `undefined`, inside any parentheses around the
// expression, which the range leaves out). `skip` is present where the sweep must not empty the
// body: `super` for a constructor whose body calls `super(`, and `empty` for a block with no
// statement or an expression that is `undefined`. The locator reads function declarations,
// methods, accessors, constructors, class-field, variable-bound, and assigned functions, object
// methods and function-valued properties, and returned and invoked functions; it leaves out a
// function passed as an argument to a call or a `new`, which emptying the function around it covers.
// Each offset is read from the plugin's message, never from a label span, which counts UTF-8 bytes.
// A `.vue` path, a declaration file (`.d.ts`, `.d.mts`, `.d.cts`), a path that is no TypeScript or
// JavaScript module, a missing file, a path outside the working directory, and a file named twice
// exit 64 with nothing written. A missing Oxlint, a locator directory or file under
// `tmp/probes/mutate/` that cannot be written or removed, an Oxlint run with no JSON report or an exit
// other than 0 or 1, a diagnostic of another rule (a parse error included), a malformed record, a
// file the locator read no record of, a text whose length differs from the one the locator read,
// and a block span that does not begin with `{` and end with `}` exit 2.
// Sweep: node .agents/skills/orkestrel-falsify/scripts/mutate.ts --sweep PATH [--sweep PATH ...] [--budget MS] -- COMMAND [ARGS...]
// locates the bodies as `--list` does and refuses as it refuses, refuses while a run directory
// remains, then makes a fresh `sweep-` directory under `tmp/probes/mutate/` for its logs and runs the
// command once on the unmutated tree, its output in `baseline.log` there. A baseline that does not
// exit 0, or that runs past `--budget`, refuses the sweep with exit 2 before any write, because a
// red baseline reads every mutant killed. The script then prints on standard error the count of
// bodies it empties and an estimate, that count times the baseline's duration, and empties each
// body without `skip` in turn, in file and offset order: it saves the file's original bytes in a run
// directory, writes the body as `{}` (`block`) or `undefined` (`expression`) under the `--edits`
// guard and write rule, runs the command with its output in `<index>.log`, where `index` counts the
// rows from 0, ends the command's whole process tree when the budget runs out (`taskkill /T /F` on
// Windows; elsewhere `SIGKILL` to the command and each descendant `ps -A -o pid= -o ppid=` lists; when
// `/proc` on Linux belongs to another PID namespace, or `ps` fails, outlasts `LISTING_MS`, ends its
// listing inside a row, or does not list this script under its own id and parent id with the command
// as its child, the command alone, with a line on standard error that says so; a process that still
// holds the command's standard error `ERRORS_DRAIN_MS` after the kill is reported there, and the
// sweep goes on without it),
// and restores and proves the file's digest under the `--edits` restore rule before the next body.
// A restore that is not proven stops the sweep at once with exit 2 and the `--restore` line; a file
// that no longer holds the bytes the locate read, a mutated write the host refuses, and a command
// that cannot start stop it with exit 2 too. Each row prints when its body is done, the `--list`
// row plus `outcome` (`killed` when the command exited other than 0 or a signal ended it,
// `survived` when it exited 0, `timeout` when the budget ended it, `skipped` for a `skip` row),
// `duration` in milliseconds (0 on a `skipped` row), `note` on a survivor, and `log` on every row but
// a `skipped` one, which ran no command:
// `{...,"outcome":"survived","duration":N,"note":"...","log":"tmp/probes/mutate/sweep-NAME/0.log"}`;
// then one summary line:
// `{"bodies":N,"killed":N,"survived":N,"timeout":N,"skipped":N,"baseline":MS,"budget":MS,"derived":true,"duration":MS,"logs":"tmp/probes/mutate/sweep-NAME"}`.
// A sweep where no mutant ran the command to an exit, because every row is `skipped`, no body was
// located, or every emptied body read `timeout`, read no test verdict: after the summary it says so
// with the counts by outcome and exits 2.
// `--budget MS` bounds the baseline and each mutant's run, 1 to 2147483647 ms, the most a Node timer
// holds. Without it the baseline runs unbounded, and each mutant's budget is 3 times the baseline's
// duration plus 30000 ms (`derived` is true): the factor admits
// a mutant slowed by the peers the lane runs beside it, the margin covers a short baseline whose
// process start and failure report take longer under that load, and a mutant that hangs, such as an
// emptied loop guard, still ends.
// The script reads its flags before the first bare `--` with `parseArgs` in strict mode, and passes
// every argument after it to the command.
// Exit 0 when the mutated run failed and the restored run passed (or a `--restore` is proven, or a
// `--list` printed its rows, or a sweep read a verdict and left no survivor), 3 when either did not
// (or a sweep row survived), 2 when a restore is not proven or the command cannot start or a log
// cannot be opened or the locator fails, or a sweep's baseline is red, a file changed after its
// locate, or the sweep read no test verdict, 64 on usage,
// an edit that does not resolve, a file that changed after the edits resolved, a run directory an
// earlier run left, or a `--sweep` path the locator does not read, 128 plus the number of a signal
// that ended the run after a proven restore.
import type { ChildProcess, SpawnSyncReturns } from 'node:child_process'
import type { Readable } from 'node:stream'
import type { ParseArgsOptionsConfig } from 'node:util'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
	closeSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync,
	writeSync,
} from 'node:fs'
import { constants } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { pathToFileURL } from 'node:url'
import { parseArgs, stripVTControlCharacters } from 'node:util'

/** Holds the default quiet heartbeat interval in milliseconds for a running mutation command. */
export const QUIET_HEARTBEAT_MS = 15_000

/** Holds the longest wait in milliseconds for `ps` to list the processes at a budget kill. */
export const LISTING_MS = 5_000

/** Holds the wait in milliseconds between a budget kill and the close of the command's stderr. */
export const ERRORS_DRAIN_MS = 2_000

/** Holds the directory a Linux host publishes its process table under, which `ps` reads there. */
export const PROCESS_TABLE = '/proc'

/** Holds the usage line printed when a call names no edit file or no command. */
export const USAGE =
	'usage: mutate.ts --edits EDITS.md -- COMMAND [ARGS...] | mutate.ts --restore tmp/probes/mutate/run-NAME | mutate.ts --sweep PATH [--sweep PATH ...] --list | mutate.ts --sweep PATH [--sweep PATH ...] [--budget MS] -- COMMAND [ARGS...]'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	edits: Object.freeze({ type: 'string' }),
	restore: Object.freeze({ type: 'string' }),
	sweep: Object.freeze({ type: 'string', multiple: true }),
	list: Object.freeze({ type: 'boolean' }),
	budget: Object.freeze({ type: 'string' }),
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

/** Holds the directory, under the working directory, that keeps the original bytes of a run. */
export const BACKUP_ROOT = 'tmp/probes/mutate'

/** Holds the name every run directory opens with. */
export const RUN_PREFIX = 'run-'

/** Holds the name of the manifest file a run directory keeps beside its saved bytes. */
export const MANIFEST = 'manifest.json'

/** Holds how many of the last lines of the mutated run's log the script prints to standard error. */
export const TAIL_LINES = 40

/** Holds the suffix that names the mutated run's log beside the edit file. */
export const MUTATED_SUFFIX = '.mutated.log'

/** Holds the suffix that names the restored run's log beside the edit file. */
export const RESTORED_SUFFIX = '.restored.log'

/** Lists the error codes a refused restore write retries: a transient open refusal on Windows. */
export const RESTORE_CODES: readonly string[] = Object.freeze(['UNKNOWN', 'EBUSY', 'EPERM'])

/** Holds how many times a restore write is attempted before its refusal ends the write. */
export const RESTORE_ATTEMPTS = 5

/** Holds how many milliseconds a restore waits between two attempts at one write. */
export const RESTORE_DELAY_MS = 200

/** Holds how many times removing a proven run directory retries a refusal, for `rmSync`. */
export const REMOVE_RETRIES = 5

/** Describes a write the restore performs: the path and the bytes to write there. */
export type Writer = (path: string, bytes: Uint8Array) => void

/**
 * Names what a restore did with one file: wrote its original bytes back, found them already there,
 * found bytes another writer left and kept them, or met a write the host refused.
 */
export type RestoreState = 'written' | 'original' | 'changed' | 'refused'

/** Describes what a restore did with one file, and the host's refusal message for a refused write. */
export interface Restore {
	readonly path: string
	readonly state: RestoreState
	readonly error: string | undefined
}

/** Describes what restoring a run directory found: each file's restore, damaged backups, and drift. */
export interface Settlement {
	readonly restores: readonly Restore[]
	readonly damaged: readonly string[]
	readonly drift: readonly string[]
}

/**
 * Describes the mutated write: each file that changed after the edits resolved, which writes
 * nothing, and the host's message when a write refused partway.
 */
export interface Written {
	readonly stale: readonly string[]
	readonly error: string | undefined
}

/** Describes a saved run: its directory and the manifest entries written there. */
export interface Saved {
	readonly directory: string
	readonly entries: readonly ManifestEntry[]
}

/** Matches one edit block with its path, reason, and fenced old and new texts. */
export const EDIT_BLOCK =
	/^### (.+?)[ \t]*\n+reason:[ \t]*(.*?)[ \t]*\n+old:\n+(`{3,})[^\n`]*\n([\s\S]*?)\n\3[ \t]*\n+new:\n+(`{3,})[^\n`]*\n([\s\S]*?)\n?\5[ \t]*$/gmu

/** Matches a line that belongs to an edit block and so must not remain outside one. */
export const STRAY_LINE = /^(?:### |reason:|old:|new:)/u

/** Describes one edit: the file it changes, why, and the text it swaps. */
export interface Edit {
	readonly number: number
	readonly path: string
	readonly before: string
	readonly after: string
}

/** Describes one file a mutation touches: its original bytes and the text to write. */
export interface Mutation {
	readonly path: string
	readonly original: Buffer
	readonly mutated: string
}

/**
 * Describes one file a run directory saved: its path, the saved bytes' file, their digest, and the
 * digest of the mutated bytes the run wrote there.
 */
export interface ManifestEntry {
	readonly path: string
	readonly backup: string
	readonly digest: string
	readonly mutated: string
}

/** Describes what resolving the edits against the files found. */
export interface Resolution {
	readonly mutations: readonly Mutation[]
	readonly problems: readonly string[]
}

/** Describes one finished command: its exit code, or why it never exited. */
export interface Finish {
	readonly exit: number | undefined
	readonly error: string | undefined
}

/**
 * Describes one bounded command run: how it finished, whether it started, whether the budget ended
 * its process tree, and how many milliseconds it took.
 */
export interface Run extends Finish {
	readonly started: boolean
	readonly timeout: boolean
	readonly duration: number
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
 * Reads the edit blocks of an edit file in order.
 *
 * @param text - The edit file's text; a carriage return before a line break is ignored.
 * @returns Each complete block as an edit numbered from 1.
 */
export function parseEdits(text: string): readonly Edit[] {
	return [...text.replace(/\r\n/gu, '\n').matchAll(EDIT_BLOCK)].map((match, index) => ({
		number: index + 1,
		path: match[1] ?? '',
		before: match[4] ?? '',
		after: match[6] ?? '',
	}))
}

/**
 * Finds the lines of an edit file that open or continue a block no complete block holds.
 *
 * @param text - The edit file's text.
 * @returns Each stray `###`, `reason:`, `old:`, or `new:` line, in order.
 */
export function readStrays(text: string): readonly string[] {
	return text
		.replace(/\r\n/gu, '\n')
		.replace(EDIT_BLOCK, '')
		.split(/\r\n|\n/u)
		.filter((line) => STRAY_LINE.test(line))
}

/**
 * Counts how many places a text occurs in another, overlapping places included.
 *
 * @param text - The text to search.
 * @param part - The text to find; an empty text occurs nowhere.
 * @returns The number of start positions at which `part` occurs.
 */
export function countOccurrences(text: string, part: string): number {
	if (part === '') return 0
	let count = 0
	for (let start = text.indexOf(part); start !== -1; start = text.indexOf(part, start + 1))
		count += 1
	return count
}

/**
 * Checks whether a path sits strictly inside a directory.
 *
 * @param root - The directory.
 * @param target - The path to check.
 * @returns True when `target` is below `root`; false for `root` itself and for any path outside.
 */
export function isInside(root: string, target: string): boolean {
	const path = relative(root, target)
	return path !== '' && path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path)
}

/**
 * Hashes bytes with SHA-256.
 *
 * @param bytes - The bytes to hash.
 * @returns The digest as lowercase hexadecimal.
 */
export function digestBytes(bytes: Uint8Array): string {
	return createHash('sha256').update(bytes).digest('hex')
}

/**
 * Applies one file's edits in order, each against the text the earlier edits left.
 *
 * @param text - The file's text before any edit.
 * @param edits - The file's edits in file order.
 * @returns The text after the edits, and one problem per edit whose `old` text does not occur
 * exactly once; such an edit changes nothing.
 */
export function applyEdits(
	text: string,
	edits: readonly Edit[],
): { readonly text: string; readonly problems: readonly string[] } {
	return edits.reduce<{ readonly text: string; readonly problems: readonly string[] }>(
		(state, edit) => {
			const count = countOccurrences(state.text, edit.before)
			return count === 1
				? { text: state.text.replace(edit.before, () => edit.after), problems: state.problems }
				: {
						text: state.text,
						problems: [
							...state.problems,
							`#${String(edit.number)} ${edit.path}: old text occurs ${String(count)} times`,
						],
					}
		},
		{ text, problems: [] },
	)
}

/**
 * Folds a path's case on a host whose file names ignore case.
 *
 * @param path - The path to fold.
 * @param platform - The host platform, as `process.platform` names it.
 * @returns The path in lowercase on `win32` and `darwin`; the path unchanged elsewhere.
 */
export function foldPath(path: string, platform: string): string {
	return platform === 'win32' || platform === 'darwin' ? path.toLowerCase() : path
}

/**
 * Names the file an edit changes, so two spellings of one path share a name.
 *
 * @param root - The working directory the edit paths resolve against.
 * @param edit - The edit.
 * @returns The edit's resolved path, case-folded where the host folds case.
 */
export function keyEdit(root: string, edit: Edit): string {
	return foldPath(resolve(root, edit.path), process.platform)
}

/**
 * Names why a path is not a file this script can read.
 *
 * @remarks
 * A stat that throws, such as one refused with `EACCES` or given a path that holds a NUL byte, is a
 * problem named by its error code, never an uncaught error.
 *
 * @param path - The path to read.
 * @returns The problem, or undefined when the path is a file.
 */
export function readFileProblem(path: string): string | undefined {
	try {
		return statSync(path, { throwIfNoEntry: false })?.isFile() === true ? undefined : 'no such file'
	} catch (error) {
		const code =
			error instanceof Error && 'code' in error && typeof error.code === 'string'
				? error.code
				: String(error)
		return `cannot be read: ${code}`
	}
}

/**
 * Resolves every edit against the files under a root, writing nothing.
 *
 * @remarks
 * Edits that name one file under two spellings are one file's edits, applied in file order.
 *
 * @param root - The working directory the edit paths resolve against.
 * @param edits - The edits in file order.
 * @returns One mutation per file whose edits all resolved, and each problem found in any file.
 */
export function resolveMutations(root: string, edits: readonly Edit[]): Resolution {
	const results = [...new Set(edits.map((edit) => keyEdit(root, edit)))].map((key) => {
		const own = edits.filter((edit) => keyEdit(root, edit) === key)
		const path = own[0]?.path ?? ''
		const target = resolve(root, path)
		if (!isInside(root, target)) {
			return { mutation: undefined, problems: [`${path}: path leaves the working directory`] }
		}
		const problem = readFileProblem(target)
		if (problem !== undefined) return { mutation: undefined, problems: [`${path}: ${problem}`] }
		const original = readFileSync(target)
		const applied = applyEdits(original.toString('utf8'), own)
		return {
			mutation:
				applied.problems.length === 0 ? { path, original, mutated: applied.text } : undefined,
			problems: applied.problems,
		}
	})
	return {
		mutations: results.flatMap((result) =>
			result.mutation === undefined ? [] : [result.mutation],
		),
		problems: results.flatMap((result) => result.problems),
	}
}

/**
 * Opens a log file for writing, creating or emptying it.
 *
 * @param log - The path of the log file.
 * @returns The file descriptor, or the host's refusal message when the file cannot be opened.
 */
export function openLog(log: string): number | string {
	try {
		return openSync(log, 'w')
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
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

/** Mirrors piped child stderr raw bytes to a log descriptor while streaming sanitized lines to `stderr`. */
export class MutateErrorsMirror {
	readonly #descriptor: number
	readonly #started = Date.now()
	readonly #decoder = new StringDecoder('utf8')
	#partial = ''
	#bytes = 0
	#lastActivityAt = Date.now()
	#timer: ReturnType<typeof setInterval> | undefined
	#finished = false

	constructor(stderr: Readable | null, descriptor: number) {
		this.#descriptor = descriptor
		if (stderr !== null) {
			stderr.on('data', (chunk: Buffer) => {
				this.#onData(chunk)
			})
		}
		const timer = setInterval(() => {
			this.#pulse()
		}, QUIET_HEARTBEAT_MS)
		timer.unref()
		this.#timer = timer
	}

	/** Stops the quiet heartbeat timer and flushes remaining decoded bytes to `stderr`. */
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
		writeSync(this.#descriptor, chunk)
		this.#bytes += chunk.length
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
			if (clean !== '') process.stderr.write(`mutate: ${clean}\n`)
		}
	}

	#pulse(): void {
		if (this.#finished) return
		const now = Date.now()
		if (now - this.#lastActivityAt < QUIET_HEARTBEAT_MS) return
		this.#lastActivityAt = now
		const seconds = Math.round((now - this.#started) / 1000)
		process.stderr.write(`mutate: quiet ${String(seconds)}s bytes=${String(this.#bytes)}\n`)
	}
}

/**
 * Runs the command with no shell, its standard output and standard error written together, in
 * order, to a log file that the run creates or overwrites.
 *
 * @param command - The executable to run.
 * @param args - The arguments after the executable.
 * @param log - The path of the log file.
 * @param budget - The milliseconds after which {@link endTree} ends the command's process tree.
 * Default: no bound.
 * @remarks
 * The command runs without blocking the event loop, so the guard's signal listeners run while it
 * does.
 *
 * @returns The exit code, or undefined with the reason when the log cannot be opened, the command
 * cannot start, or a signal ended it; whether it started, whether the budget ended it, and its
 * duration in whole milliseconds.
 */
export async function runCommand(
	command: string,
	args: readonly string[],
	log: string,
	budget?: number,
): Promise<Run> {
	const descriptor = openLog(log)
	if (typeof descriptor === 'string') {
		return { exit: undefined, error: descriptor, started: false, timeout: false, duration: 0 }
	}
	const ended = new AbortController()
	const start = performance.now()
	try {
		const child = spawn(command, args, {
			stdio: ['ignore', descriptor, 'pipe'],
			windowsHide: true,
			shell: false,
		})
		const mirror = new MutateErrorsMirror(child.stderr, descriptor)
		const timer = budget === undefined ? undefined : setTimeout(() => endTree(child, ended), budget)
		try {
			const finish = await waitForChild(child)
			return {
				...finish,
				started: child.pid !== undefined,
				timeout: ended.signal.aborted,
				duration: Math.round(performance.now() - start),
			}
		} finally {
			clearTimeout(timer)
			mirror.finish()
		}
	} finally {
		closeSync(descriptor)
	}
}

/**
 * Ends a command that is still running, with every process it started, and aborts the controller
 * to say the budget ended it.
 *
 * @remarks
 * The budget's timer is cleared when the command closes, so a command that exited on its own and
 * has not closed yet is left alone: the controller aborts only while it still runs. A process the
 * kill did not reach can hold the piped stderr open, whether or not the tree was walked, so
 * {@link closeErrors} closes the pipe {@link ERRORS_DRAIN_MS} later and the command's run still ends.
 *
 * @param child - The running command.
 * @param ended - The controller that aborts when the budget ended the command.
 */
export function endTree(child: ChildProcess, ended: AbortController): void {
	if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
		ended.abort()
		const problem = killTree(child.pid, process.platform)
		if (problem !== undefined) {
			process.stderr.write(
				`mutate: the budget killed the command ${String(child.pid)} alone and its process tree was not walked, because ${problem}; a process it started might still run\n`,
			)
		}
		setTimeout(() => closeErrors(child), ERRORS_DRAIN_MS).unref()
	}
}

/**
 * Closes a killed command's stderr when a process still holds it open, and says so.
 *
 * @param child - The killed command.
 */
export function closeErrors(child: ChildProcess): void {
	if (child.stderr === null || child.stderr.destroyed) return
	process.stderr.write(
		`mutate: a process that outlived the budget kill still held the standard error of the command ${String(child.pid)} ${String(ERRORS_DRAIN_MS)} ms later, so the run ended without it\n`,
	)
	child.stderr.destroy()
}

/**
 * Kills a process this script started and every process that one started, at once and without a
 * chance to clean up.
 *
 * @remarks
 * Platform-defined: Windows ends a tree with `taskkill /T /F`; another host has no tree kill, so
 * the script lists the table with `ps -A -o pid= -o ppid=`, collects the process and each
 * descendant before it kills any, and sends each `SIGKILL`. A Linux process table
 * {@link matchesTable} refuses, because PID namespaces exist there alone, a `ps` that does not exit 0
 * within {@link LISTING_MS}, or a listing {@link describeListing} refuses leaves the process killed
 * alone.
 * An id {@link isKillable} refuses is never signalled and its children are not collected through it.
 * A process that is already gone is not an error.
 *
 * @param pid - The process to kill, a child of this one.
 * @param platform - The host platform, as `process.platform` names it.
 * @returns Why the tree was not walked, or undefined when it was.
 */
export function killTree(pid: number, platform: string): string | undefined {
	if (!isKillable(pid)) return `${String(pid)} is not the id of another process`
	if (platform === 'win32') {
		spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
		return undefined
	}
	const listing = spawnSync('ps', ['-A', '-o', 'pid=', '-o', 'ppid='], {
		encoding: 'utf8',
		timeout: LISTING_MS,
		killSignal: 'SIGKILL',
	})
	const problem =
		platform === 'linux' && !matchesTable()
			? `${PROCESS_TABLE} does not name this process by its own id alone, as in the table of another PID namespace`
			: describeListing(pid, listing)
	const members =
		problem === undefined
			? collectTree(
					pid,
					extractProcessPairs(listing.stdout).filter(([member]) => isKillable(member)),
				)
			: [pid]
	for (const member of members) {
		try {
			process.kill(member, 'SIGKILL')
		} catch {}
	}
	return problem
}

/**
 * Checks whether an id names one process other than this one, which a kill can target.
 *
 * @remarks
 * A signal to 0 or to a negative id reaches a process group or every process, and 1 is the host's
 * first process.
 *
 * @param pid - The process id.
 * @returns True when the id is a whole number over 1 and not this process's own; false otherwise.
 */
export function isKillable(pid: number): boolean {
	return Number.isSafeInteger(pid) && pid > 1 && pid !== process.pid
}

/**
 * Checks whether a process table numbers processes as this process does.
 *
 * @remarks
 * A container that keeps an outer `/proc` mounted makes `ps` list that namespace's ids, which name
 * other processes here. The `NSpid` line of `self/status` lists this process's id in each PID
 * namespace from the table's own inward, so the table is this process's when the line holds its id
 * alone. A kernel that writes no such line is read through `Pid`.
 *
 * @param table - The process table's root. Default: {@link PROCESS_TABLE}.
 * @returns True when the table names this process by its own id alone; false otherwise, and when
 * the entry cannot be read.
 */
export function matchesTable(table = PROCESS_TABLE): boolean {
	try {
		const lines = readFileSync(join(table, 'self', 'status'), 'utf8').split(/\r\n|\n/u)
		const line =
			lines.find((text) => text.startsWith('NSpid:')) ??
			lines.find((text) => text.startsWith('Pid:'))
		return line?.split(':')[1]?.trim() === String(process.pid)
	} catch {
		return false
	}
}

/**
 * Describes why a finished `ps -A -o pid= -o ppid=` run cannot be trusted to walk a tree.
 *
 * @remarks
 * `spawnSync` can report exit 0 beside an `error` for an output it cut at its buffer limit. A cut
 * inside the last row can name a wrong parent, so a listing with no closing line break is refused.
 * A listing cut between two rows reads as whole.
 *
 * @param pid - A process this one started and has not reaped.
 * @param listing - The finished `ps` run.
 * @returns The reason, or undefined when `ps` exited 0 with a whole last row and
 * {@link matchesListing} admits its rows.
 */
export function describeListing(
	pid: number,
	listing: SpawnSyncReturns<string>,
): string | undefined {
	if (listing.error !== undefined || listing.status !== 0) {
		return `ps did not list the processes (${listing.error?.message ?? `exit ${String(listing.status)}, signal ${String(listing.signal)}`})`
	}
	if (listing.stdout !== '' && !listing.stdout.endsWith('\n')) {
		return 'the ps listing ends inside a row'
	}
	return matchesListing(pid, extractProcessPairs(listing.stdout))
		? undefined
		: 'the ps listing does not show this process and the command as its child'
}

/**
 * Checks whether a process listing shows this process and one it started.
 *
 * @param pid - A process this one started and has not reaped.
 * @param pairs - The listing's `[pid, ppid]` pairs.
 * @returns True when the listing shows this process under its own id and parent id, and `pid` as its
 * child; false otherwise.
 */
export function matchesListing(
	pid: number,
	pairs: ReadonlyArray<readonly [number, number]>,
): boolean {
	return (
		pairs.some(([member, parent]) => member === process.pid && parent === process.ppid) &&
		pairs.some(([member, parent]) => member === pid && parent === process.pid)
	)
}

/**
 * Reads the process id and parent id of each line `ps -A -o pid= -o ppid=` prints.
 *
 * @param text - The listing.
 * @returns Each `[pid, ppid]` pair of a line holding two whole numbers, in listing order.
 */
export function extractProcessPairs(text: string): ReadonlyArray<readonly [number, number]> {
	return text.split(/\r\n|\n/u).flatMap((line) => {
		const match = /^\s*(\d+)\s+(\d+)\s*$/u.exec(line)
		return match === null ? [] : [[Number(match[1]), Number(match[2])] as const]
	})
}

/**
 * Collects a process and each of its descendants from a process table.
 *
 * @param pid - The process the tree starts at.
 * @param pairs - The table's `[pid, ppid]` pairs.
 * @returns The process, then its children in table order, then theirs, each once; a pair that names
 * a process already collected, as in a parent cycle, adds nothing.
 */
export function collectTree(
	pid: number,
	pairs: ReadonlyArray<readonly [number, number]>,
): readonly number[] {
	const members = new Set([pid])
	// A `Set` iterates the members added during its own walk, and each one once.
	for (const member of members) {
		for (const [child, parent] of pairs) if (parent === member) members.add(child)
	}
	return [...members]
}

/**
 * Waits for a child process to end.
 *
 * @param child - The spawned child.
 * @returns The exit code, or undefined with the reason when the child could not start or a signal
 * ended it.
 */
export function waitForChild(child: ChildProcess): Promise<Finish> {
	return new Promise((settle) => {
		child.once('error', (error) => settle({ exit: undefined, error: error.message }))
		child.once('close', (code, signal) =>
			settle(
				signal === null
					? { exit: code ?? undefined, error: undefined }
					: { exit: undefined, error: `ended by ${signal}` },
			),
		)
	})
}

/**
 * Reads the last lines of a log file.
 *
 * @param log - The path of the log file.
 * @param count - How many trailing lines to keep.
 * @returns The last `count` lines, each ending in a line break, or an empty text when the file
 * cannot be read.
 */
export function readTail(log: string, count: number): string {
	try {
		const lines = readFileSync(log, 'utf8').split(/\r\n|\n/u)
		if (lines.at(-1) === '') lines.pop()
		return lines
			.slice(-count)
			.map((line) => `${line}\n`)
			.join('')
	} catch {
		return ''
	}
}

/**
 * Checks whether a refused write is one the restore retries.
 *
 * @param error - The value the write threw.
 * @returns True when the error carries a code {@link RESTORE_CODES} lists; false otherwise.
 */
export function matchesRetry(error: unknown): boolean {
	return (
		error instanceof Error &&
		'code' in error &&
		typeof error.code === 'string' &&
		RESTORE_CODES.includes(error.code)
	)
}

/**
 * Blocks the thread for a number of milliseconds, so a synchronous restore can wait between two
 * attempts inside an `exit` listener.
 *
 * @param ms - The milliseconds to wait.
 */
export function waitDelay(ms: number): void {
	Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/**
 * Writes bytes to a path, retrying a refusal {@link matchesRetry} admits after
 * {@link RESTORE_DELAY_MS} until {@link RESTORE_ATTEMPTS} attempts have run, and re-reading the
 * file before each retry.
 *
 * @remarks
 * The caller checks the file before the first attempt. A retry runs only while the file still holds
 * the expected digest, so a write another writer lands during the wait is kept.
 *
 * @param path - The file to write.
 * @param bytes - The bytes to write.
 * @param expected - The digest the file must hold for a retry to write.
 * @param writer - The write to attempt.
 * @param attempt - The number of this attempt, from 1.
 * @returns True after a write lands; false when, before a retry, the file no longer holds
 * `expected`, which writes nothing more.
 * @throws The writer's error when it is not retried or the last attempt refuses.
 */
export function retryWrite(
	path: string,
	bytes: Uint8Array,
	expected: string,
	writer: Writer,
	attempt = 1,
): boolean {
	try {
		writer(path, bytes)
		return true
	} catch (error) {
		if (attempt >= RESTORE_ATTEMPTS || !matchesRetry(error)) throw error
	}
	waitDelay(RESTORE_DELAY_MS)
	if (digestFile(path) !== expected) return false
	return retryWrite(path, bytes, expected, writer, attempt + 1)
}

/**
 * Writes one saved original back to its file while the file still holds the mutated bytes.
 *
 * @param root - The working directory the entry's path resolves against.
 * @param entry - The manifest entry of the file.
 * @param original - The saved original bytes.
 * @param writer - The write to attempt.
 * @returns `original` when the file already holds its original bytes, `changed` when, before any
 * attempt, it holds neither those nor the mutated bytes or cannot be read, which writes nothing,
 * `written` after the write, and `refused` with the host's message when every attempt refused.
 */
export function restoreFile(
	root: string,
	entry: ManifestEntry,
	original: Uint8Array,
	writer: Writer,
): Restore {
	const target = resolve(root, entry.path)
	const found = digestFile(target)
	if (found === entry.digest) return { path: entry.path, state: 'original', error: undefined }
	if (found !== entry.mutated) return { path: entry.path, state: 'changed', error: undefined }
	try {
		return {
			path: entry.path,
			state: retryWrite(target, original, entry.mutated, writer) ? 'written' : 'changed',
			error: undefined,
		}
	} catch (error) {
		return {
			path: entry.path,
			state: 'refused',
			error: error instanceof Error ? error.message : String(error),
		}
	}
}

/**
 * Restores the files a run directory saved and proves each restored file's digest.
 *
 * @remarks
 * A saved file whose bytes no longer match its manifest digest stops the restore before any write.
 *
 * @param root - The working directory the entry paths resolve against.
 * @param directory - The run directory that holds the saved bytes.
 * @param entries - The run's manifest entries.
 * @param writer - The write to attempt. Default: `writeFileSync`.
 * @returns Each file's restore, each damaged saved file, and each file whose restore wrote or found
 * the original yet whose digest differs from it.
 */
export function restoreSaved(
	root: string,
	directory: string,
	entries: readonly ManifestEntry[],
	writer: Writer = writeFileSync,
): Settlement {
	const damaged = entries.flatMap((entry) =>
		digestFile(join(directory, entry.backup)) === entry.digest ? [] : [entry.path],
	)
	if (damaged.length > 0) return { restores: [], damaged, drift: [] }
	const restores = entries.map((entry) =>
		restoreFile(root, entry, readFileSync(join(directory, entry.backup)), writer),
	)
	const drift = entries.flatMap((entry, index) =>
		restores[index]?.state === 'written' || restores[index]?.state === 'original'
			? digestFile(resolve(root, entry.path)) === entry.digest
				? []
				: [entry.path]
			: [],
	)
	return { restores, damaged, drift }
}

/**
 * Renders the refusal a settlement carries, naming every file the restore did not prove.
 *
 * @param root - The working directory the run directory sits under.
 * @param directory - The run directory.
 * @param entries - The run's manifest entries, which name each saved original.
 * @param settlement - What the restore found.
 * @returns The refusal with the `--restore` line for the run directory, or undefined when every
 * file is proven.
 */
export function renderRefusal(
	root: string,
	directory: string,
	entries: readonly ManifestEntry[],
	settlement: Settlement,
): string | undefined {
	const changed = settlement.restores.filter((restore) => restore.state === 'changed')
	const refused = settlement.restores.filter((restore) => restore.state === 'refused')
	const parts = [
		...(settlement.damaged.length > 0
			? [
					`the saved bytes of ${settlement.damaged.join(', ')} no longer match ${MANIFEST}, so nothing was written`,
				]
			: []),
		...changed.map(
			(restore) =>
				`${restore.path} no longer holds the mutated bytes, because another writer changed or removed it during the run, so the restore left it as found; its original is ${join(directory, entries.find((entry) => entry.path === restore.path)?.backup ?? '')}`,
		),
		...refused.map(
			(restore) =>
				`the host refused the write of ${restore.path} ${String(RESTORE_ATTEMPTS)} times or with a code it does not retry (${restore.error ?? 'unknown'})`,
		),
		...(settlement.drift.length > 0
			? [`the digest of ${settlement.drift.join(', ')} differs from the original`]
			: []),
	]
	if (parts.length === 0) return undefined
	return `mutate: restore not proven: ${parts.join('; ')}. The originals stay under ${directory}; restore with: node .agents/skills/orkestrel-falsify/scripts/mutate.ts --restore ${renderRelative(root, directory)}`
}

/**
 * Restores a run directory and deletes it once every file is proven.
 *
 * @param root - The working directory the run directory sits under.
 * @param directory - The run directory.
 * @param entries - The run's manifest entries.
 * @param writer - The write to attempt. Default: `writeFileSync`.
 * @returns The refusal, or undefined when every file is proven and the directory is deleted.
 */
export function closeRun(
	root: string,
	directory: string,
	entries: readonly ManifestEntry[],
	writer: Writer = writeFileSync,
): string | undefined {
	const refusal = renderRefusal(
		root,
		directory,
		entries,
		restoreSaved(root, directory, entries, writer),
	)
	if (refusal === undefined) {
		rmSync(directory, { recursive: true, force: true, maxRetries: REMOVE_RETRIES })
	}
	return refusal
}

/**
 * Lists the signals the guard listens for on a host.
 *
 * @remarks
 * Platform-defined: Node raises `SIGBREAK` on Windows alone, from a console Ctrl+Break, and
 * `SIGHUP` there only as the console closes, so the Windows list carries `SIGBREAK` and every other
 * host's carries `SIGHUP`.
 *
 * @param platform - The host platform, as `process.platform` names it.
 * @returns `SIGINT`, `SIGTERM`, and `SIGBREAK` on `win32`; `SIGINT`, `SIGTERM`, and `SIGHUP`
 * elsewhere.
 */
export function readSignals(platform: string): readonly NodeJS.Signals[] {
	return ['SIGINT', 'SIGTERM', platform === 'win32' ? 'SIGBREAK' : 'SIGHUP']
}

/**
 * Restores a guarded run once, when the guard has not yet been released, and prints the outcome.
 *
 * @param root - The working directory the run directory sits under.
 * @param directory - The run directory.
 * @param entries - The run's manifest entries.
 * @param guard - The run's guard; aborting it releases the guard.
 * @param event - The event that ended the run, for the message.
 * @returns 0 after a proven restore, 2 after a refused one, and undefined when the guard was
 * released.
 */
export function settleGuard(
	root: string,
	directory: string,
	entries: readonly ManifestEntry[],
	guard: AbortController,
	event: string,
): number | undefined {
	if (guard.signal.aborted) return undefined
	guard.abort()
	const refusal = closeRun(root, directory, entries)
	console.error(
		refusal ??
			`mutate: ${event} ended the run before its restore; the guard restored ${entries.map((entry) => entry.path).join(', ')} and proved each digest`,
	)
	return refusal === undefined ? 0 : 2
}

/**
 * Adds a process listener that the signal removes when it aborts.
 *
 * @param event - The process event: `exit` or a signal's name.
 * @param listener - The listener.
 * @param signal - The signal whose abort removes the listener.
 */
export function listenUntil(
	event: string,
	listener: (code: number) => void,
	signal: AbortSignal,
): void {
	process.on(event, listener)
	signal.addEventListener('abort', () => process.off(event, listener), { once: true })
}

/**
 * Guards a run directory: until the guard is aborted, the process's `exit` and each signal
 * {@link readSignals} lists restore the run synchronously.
 *
 * @remarks
 * A signal listener exits 128 plus the signal's number after a proven restore, and 2 after a refused
 * one. The `exit` listener sets the exit code to 2 after a refused restore. Aborting the guard
 * removes every listener it added, so a signal after the release takes its default action, and a
 * sweep that guards each mutant in turn holds one guard's listeners at a time.
 *
 * @param root - The working directory the run directory sits under.
 * @param directory - The run directory.
 * @param entries - The run's manifest entries.
 * @param guard - The guard; the run aborts it at its own restore.
 */
export function guardRun(
	root: string,
	directory: string,
	entries: readonly ManifestEntry[],
	guard: AbortController,
): void {
	listenUntil(
		'exit',
		(code) => {
			if (settleGuard(root, directory, entries, guard, `exit ${String(code)}`) === 2) {
				process.exitCode = 2
			}
		},
		guard.signal,
	)
	for (const signal of readSignals(process.platform)) {
		listenUntil(
			signal,
			() => {
				const code = settleGuard(root, directory, entries, guard, signal)
				process.exit(code === 2 ? 2 : 128 + constants.signals[signal])
			},
			guard.signal,
		)
	}
}

/**
 * Hashes a file's bytes with SHA-256.
 *
 * @param path - The file to hash.
 * @returns The digest as lowercase hexadecimal, or undefined when the path cannot be read as a file.
 */
export function digestFile(path: string): string | undefined {
	try {
		return digestBytes(readFileSync(path))
	} catch {
		return undefined
	}
}

/**
 * Writes the mutated files while each still holds the original bytes the edits resolved against.
 *
 * @remarks
 * Every file is read before the first write, so a file another writer changed after the edits
 * resolved stops the run with no file written.
 *
 * @param root - The working directory the paths resolve against.
 * @param mutations - The mutations to apply.
 * @param writer - The write to attempt. Default: `writeFileSync`.
 * @returns Each file that no longer holds its original bytes, in mutation order, with nothing
 * written; otherwise no file, and the host's message when a write refused partway.
 */
export function writeMutations(
	root: string,
	mutations: readonly Mutation[],
	writer: Writer = writeFileSync,
): Written {
	const stale = mutations.flatMap((mutation) =>
		digestFile(resolve(root, mutation.path)) === digestBytes(mutation.original)
			? []
			: [mutation.path],
	)
	if (stale.length > 0) return { stale, error: undefined }
	try {
		for (const mutation of mutations) {
			writer(resolve(root, mutation.path), Buffer.from(mutation.mutated, 'utf8'))
		}
		return { stale, error: undefined }
	} catch (error) {
		return { stale, error: error instanceof Error ? error.message : String(error) }
	}
}

/**
 * Saves each file's original bytes and a manifest of their digests and their mutated digests in a
 * new directory.
 *
 * @param root - The working directory the backup root sits under.
 * @param mutations - The mutations whose originals to save.
 * @returns The directory that holds the saved bytes, and the manifest entries written there.
 */
export function saveOriginals(root: string, mutations: readonly Mutation[]): Saved {
	const base = resolve(root, BACKUP_ROOT)
	mkdirSync(base, { recursive: true })
	const directory = mkdtempSync(join(base, RUN_PREFIX))
	const entries = mutations.map((mutation, index) => ({
		path: mutation.path,
		backup: `${String(index)}.bak`,
		digest: digestBytes(mutation.original),
		mutated: digestBytes(Buffer.from(mutation.mutated, 'utf8')),
	}))
	for (const [index, mutation] of mutations.entries()) {
		writeFileSync(join(directory, entries[index]?.backup ?? ''), mutation.original)
	}
	writeFileSync(join(directory, MANIFEST), JSON.stringify(entries))
	return { directory, entries }
}

/**
 * Lists the run directories an earlier run left under the backup root.
 *
 * @param root - The working directory the backup root sits under.
 * @returns The name of each run directory, sorted; empty when none remains.
 */
export function readLeftovers(root: string): readonly string[] {
	const base = resolve(root, BACKUP_ROOT)
	return existsSync(base)
		? readdirSync(base)
				.filter((name) => name.startsWith(RUN_PREFIX))
				.sort()
		: []
}

/**
 * Checks whether a value is one entry of a run directory's manifest.
 *
 * @param value - The parsed JSON value.
 * @returns True when the value names a path, a backup file with no directory part, the original
 * digest, and the mutated digest; false otherwise.
 */
export function isManifestEntry(value: unknown): value is ManifestEntry {
	return (
		typeof value === 'object' &&
		value !== null &&
		'path' in value &&
		typeof value.path === 'string' &&
		'backup' in value &&
		typeof value.backup === 'string' &&
		value.backup !== '' &&
		basename(value.backup) === value.backup &&
		'digest' in value &&
		typeof value.digest === 'string' &&
		'mutated' in value &&
		typeof value.mutated === 'string'
	)
}

/**
 * Reads the manifest of a run directory.
 *
 * @param directory - The run directory.
 * @returns Each saved file in order, or undefined when the manifest is missing, is not JSON, or
 * holds anything but entries.
 */
export function readManifest(directory: string): readonly ManifestEntry[] | undefined {
	try {
		const parsed: unknown = JSON.parse(readFileSync(join(directory, MANIFEST), 'utf8'))
		return Array.isArray(parsed) && parsed.every(isManifestEntry) ? parsed : undefined
	} catch {
		return undefined
	}
}

/**
 * Restores the files a run directory saved and proves each digest from its manifest.
 *
 * @remarks
 * The restore is guarded from its first write, so a signal waits for it and a throw restores again
 * on `exit`.
 *
 * @param root - The working directory the manifest paths resolve against.
 * @param argument - The run directory as the caller gave it.
 * @param writer - The write the restore attempts; the guard's own restore writes with
 * `writeFileSync`. Default: `writeFileSync`.
 * @returns The exit code: 0 when every file is back and proven and the run directory is deleted, 2
 * when a saved file no longer matches its digest or a restore is not proven, 64 when the argument
 * is no run directory of this script or its manifest cannot be trusted.
 */
export function restoreRun(root: string, argument: string, writer: Writer = writeFileSync): number {
	const base = resolve(root, BACKUP_ROOT)
	const directory = resolve(root, argument)
	if (
		foldPath(dirname(directory), process.platform) !== foldPath(base, process.platform) ||
		!basename(directory).startsWith(RUN_PREFIX)
	) {
		console.error(
			`mutate: ${quote(argument)} is not a run directory under ${BACKUP_ROOT}; ${USAGE}`,
		)
		return 64
	}
	const entries = readManifest(directory)
	if (entries === undefined) {
		console.error(`mutate: ${quote(argument)} holds no readable ${MANIFEST}; ${USAGE}`)
		return 64
	}
	const outside = entries.filter((entry) => !isInside(root, resolve(root, entry.path)))
	if (outside.length > 0) {
		console.error(
			`mutate: ${MANIFEST} names a path outside the working directory: ${outside.map((entry) => quote(entry.path)).join(', ')}; nothing was written`,
		)
		return 64
	}
	const guard = new AbortController()
	guardRun(root, directory, entries, guard)
	const refusal = closeRun(root, directory, entries, writer)
	guard.abort()
	if (refusal !== undefined) {
		console.error(refusal)
		return 2
	}
	console.log(
		JSON.stringify({
			files: entries.map((entry) => ({ path: entry.path, digest: entry.digest })),
			restored: true,
		}),
	)
	return 0
}

/** Holds the installed Oxlint entry, relative to the working directory. */
export const LINTER = 'node_modules/oxlint/bin/oxlint'

/** Holds the name each locator directory under {@link BACKUP_ROOT} opens with. */
export const LOCATOR_PREFIX = 'locate-'

/** Holds the diagnostic code Oxlint gives each record of the locator rule. */
export const LOCATOR_CODE = 'mutate(bodies)'

/** Lists the extensions of the modules the locator reads. */
export const MODULE_EXTENSIONS: readonly string[] = Object.freeze([
	'.ts',
	'.tsx',
	'.mts',
	'.cts',
	'.js',
	'.jsx',
	'.mjs',
	'.cjs',
])

/** Matches the path of an ambient declaration file, which holds no function body. */
export const AMBIENT_PATTERN = /\.d\.[cm]?ts$/u

/**
 * Lists the node types that wrap an expression without changing where it sits.
 *
 * @remarks
 * Oxlint's tree holds no node for parentheses, so a parenthesized callback's parent is the call.
 */
export const WRAPPER_TYPES: ReadonlySet<string> = new Set([
	'TSAsExpression',
	'TSSatisfiesExpression',
	'TSNonNullExpression',
	'TSTypeAssertion',
])

/** Lists the node types of a class member whose value can be a function. */
export const MEMBER_TYPES: ReadonlySet<string> = new Set(['MethodDefinition', 'PropertyDefinition'])

/** Names how the sweep empties a body: `block` writes `{}`, `expression` writes `undefined`. */
export type BodyForm = 'block' | 'expression'

/**
 * Names why the sweep leaves a body as it is: `super` for a constructor whose body calls `super(`,
 * `empty` for a body that already holds nothing.
 */
export type SkipReason = 'super' | 'empty'

/** Describes the parts of an ESTree node, as Oxlint's JS plugins receive it, the locator reads. */
export interface LocatorNode {
	readonly type: string
	readonly range: readonly [number, number]
	readonly parent?: LocatorNode | null
	readonly body?: LocatorNode | readonly LocatorNode[] | null
	readonly id?: LocatorNode | null
	readonly key?: LocatorNode
	readonly computed?: boolean
	readonly kind?: string
	readonly name?: unknown
	readonly value?: unknown
	readonly callee?: LocatorNode
	readonly arguments?: readonly LocatorNode[]
	readonly left?: LocatorNode
	readonly right?: LocatorNode
	readonly init?: LocatorNode | null
}

/** Describes one diagnostic the locator rule reports: the node it marks and its message. */
export interface LocatorReport {
	readonly node: LocatorNode
	readonly message: string
}

/** Describes the parts of an Oxlint rule context the locator rule reads. */
export interface LocatorContext {
	readonly sourceCode: { readonly text: string }
	report(diagnostic: LocatorReport): void
}

/** Maps each node selector the locator rule visits to its handler. */
export type LocatorVisitor = Readonly<Record<string, (node: LocatorNode) => void>>

/** Describes an Oxlint rule: its metadata and the visitor it creates for one file. */
export interface LocatorRule {
	readonly meta: { readonly type: string }
	create(context: LocatorContext): LocatorVisitor
}

/** Describes the record the locator reports once per file: the length of the text it read. */
export interface FileRecord {
	readonly record: 'file'
	readonly length: number
}

/**
 * Describes the record the locator reports per body: the function's name, the offset of the node
 * that names it, the body's range, its form, and the reason to skip it, all in the text Oxlint read.
 */
export interface BodyRecord {
	readonly record: 'body'
	readonly name: string
	readonly start: number
	readonly range: readonly [number, number]
	readonly form: BodyForm
	readonly skip?: SkipReason
}

/** Describes one record the locator rule reports. */
export type LocatorRecord = FileRecord | BodyRecord

/** Describes one row the list prints: a body the sweep empties, or skips with its reason. */
export interface BodyRow {
	readonly path: string
	readonly name: string
	readonly line: number
	readonly column: number
	readonly range: readonly [number, number]
	readonly form: BodyForm
	readonly skip?: SkipReason
}

/** Describes one file's rows, or each problem that keeps them from being trusted. */
export interface FileRows {
	readonly rows: readonly BodyRow[]
	readonly problems: readonly string[]
}

/** Describes one diagnostic of Oxlint's JSON output: its code, its file, and its message. */
export interface LintDiagnostic {
	readonly code: string
	readonly file: string
	readonly message: string
}

/** Describes what the locator read: each path's records, or the reason the run is refused. */
export type LocatorResult =
	| { readonly success: true; readonly value: ReadonlyMap<string, readonly LocatorRecord[]> }
	| { readonly success: false; readonly error: string }

/**
 * Describes the run that reads the paths with the locator config: the working directory, the
 * Oxlint entry, the config's path, and the paths.
 */
export type Locate = (
	root: string,
	linter: string,
	config: string,
	paths: readonly string[],
) => LocatorResult

/**
 * Checks whether a value is an ESTree node the locator can read.
 *
 * @param value - The value to inspect.
 * @returns True when the value is an object with a string `type` and an array `range`; false
 * otherwise.
 */
export function isLocatorNode(value: unknown): value is LocatorNode {
	return (
		typeof value === 'object' &&
		value !== null &&
		'type' in value &&
		typeof value.type === 'string' &&
		'range' in value &&
		Array.isArray(value.range)
	)
}

/**
 * Climbs from an expression through the wrappers around it.
 *
 * @param node - The expression.
 * @returns The outermost wrapper {@link WRAPPER_TYPES} lists around the expression, or the
 * expression itself.
 */
export function readOuter(node: LocatorNode): LocatorNode {
	const parent = node.parent
	return parent !== undefined && parent !== null && WRAPPER_TYPES.has(parent.type)
		? readOuter(parent)
		: node
}

/**
 * Checks whether a function is passed as an argument to a call or a `new`.
 *
 * @param node - The function node.
 * @returns True when the function, through any wrapper, is an argument of a `CallExpression` or a
 * `NewExpression`; false for a callee, a returned or bound function, and every other position.
 */
export function isCallback(node: LocatorNode): boolean {
	const outer = readOuter(node)
	const parent = outer.parent
	return (
		(parent?.type === 'CallExpression' || parent?.type === 'NewExpression') &&
		(parent.arguments ?? []).includes(outer)
	)
}

/**
 * Checks whether the sweep empties a function's body.
 *
 * @param node - The function node.
 * @returns True when the function has a body and is no callback; false otherwise.
 */
export function isLocated(node: LocatorNode): boolean {
	return isLocatorNode(node.body) && !isCallback(node)
}

/**
 * Finds the function a node sits in, reading past arrow functions, which share their enclosing
 * function's `super`.
 *
 * @param node - The node to start from.
 * @returns The nearest enclosing function declaration or function expression, or undefined at the
 * program.
 */
export function findFunction(node: LocatorNode): LocatorNode | undefined {
	const parent = node.parent
	if (parent === undefined || parent === null) return undefined
	return parent.type === 'FunctionDeclaration' || parent.type === 'FunctionExpression'
		? parent
		: findFunction(parent)
}

/**
 * Finds the constructor a `super` node calls the parent constructor from.
 *
 * @param node - The `Super` node.
 * @returns The constructor's function node when the node is the callee of a call inside a
 * constructor; undefined for a `super` member access and outside a constructor.
 */
export function findSuperCaller(node: LocatorNode): LocatorNode | undefined {
	const call = node.parent
	if (call?.type !== 'CallExpression' || call.callee !== node) return undefined
	const owner = findFunction(call)
	const member = owner?.parent
	return member?.type === 'MethodDefinition' && member.kind === 'constructor' ? owner : undefined
}

/**
 * Checks whether a body already holds nothing the sweep could empty.
 *
 * @param body - The body node.
 * @returns True for a block with no statement and for the identifier `undefined`; false otherwise.
 */
export function isEmptyBody(body: LocatorNode): boolean {
	return body.type === 'BlockStatement'
		? Array.isArray(body.body) && body.body.length === 0
		: body.type === 'Identifier' && body.name === 'undefined'
}

/**
 * Reads why the sweep must leave a function's body as it is.
 *
 * @param node - The function node.
 * @param body - The function's body.
 * @param callers - The constructors whose body calls `super(`.
 * @returns `super` for such a constructor, `empty` for an empty body, and undefined otherwise.
 */
export function readSkip(
	node: LocatorNode,
	body: LocatorNode,
	callers: ReadonlySet<LocatorNode>,
): SkipReason | undefined {
	if (callers.has(node)) return 'super'
	return isEmptyBody(body) ? 'empty' : undefined
}

/**
 * Reads the name a property key spells.
 *
 * @param text - The text Oxlint read.
 * @param key - The key node.
 * @param computed - If `true`, the key is computed and reads as its source in brackets; if `false`,
 * it reads as its identifier or literal.
 * @returns The key's name, `#name` for a private name.
 */
export function readKey(text: string, key: LocatorNode, computed: boolean): string {
	if (computed) return `[${text.slice(key.range[0], key.range[1])}]`
	if (key.type === 'PrivateIdentifier') return `#${String(key.name)}`
	if (key.type === 'Identifier') return String(key.name)
	return String(key.value)
}

/**
 * Reads the name a binding target spells.
 *
 * @param text - The text Oxlint read.
 * @param node - The binding target, such as a declarator's id or an assignment's left side.
 * @returns The identifier's name, or the target's source for a pattern or a member.
 */
export function readBinding(text: string, node: LocatorNode): string {
	return node.type === 'Identifier' ? String(node.name) : text.slice(node.range[0], node.range[1])
}

/**
 * Reads the name of the binding a class or an object literal is declared under.
 *
 * @param text - The text Oxlint read.
 * @param node - The class or object node.
 * @returns The class's own name, else the variable or assignment it is bound to, else undefined.
 */
export function readQualifier(
	text: string,
	node: LocatorNode | null | undefined,
): string | undefined {
	if (node === undefined || node === null) return undefined
	if (isLocatorNode(node.id)) return readBinding(text, node.id)
	const outer = readOuter(node)
	const parent = outer.parent
	if (parent?.type === 'VariableDeclarator' && isLocatorNode(parent.id)) {
		return readBinding(text, parent.id)
	}
	if (
		parent?.type === 'AssignmentExpression' &&
		parent.right === outer &&
		parent.left !== undefined
	) {
		return readBinding(text, parent.left)
	}
	return undefined
}

/**
 * Joins a qualifier and a member name.
 *
 * @param qualifier - The class or object name, or undefined.
 * @param member - The member name.
 * @returns `qualifier.member`, or the member alone without a qualifier.
 */
export function joinName(qualifier: string | undefined, member: string): string {
	return qualifier === undefined ? member : `${qualifier}.${member}`
}

/**
 * Reads the node that names a function, where a reader finds it.
 *
 * @param node - The function node.
 * @returns The class member, object property, declarator, or assignment that holds the function,
 * or the function itself.
 */
export function readOwner(node: LocatorNode): LocatorNode {
	if (node.type === 'FunctionDeclaration') return node
	const parent = readOuter(node).parent
	if (parent === undefined || parent === null) return node
	return MEMBER_TYPES.has(parent.type) ||
		parent.type === 'Property' ||
		parent.type === 'VariableDeclarator' ||
		parent.type === 'AssignmentExpression'
		? parent
		: node
}

/**
 * Reads a function's name.
 *
 * @param text - The text Oxlint read.
 * @param node - The function node.
 * @returns The declared name (`default` for an anonymous default export), `Class.member` for a
 * class member, `object.key` for an object member, the bound or assigned name, the function
 * expression's own name, or `anonymous`.
 */
export function readFunctionName(text: string, node: LocatorNode): string {
	const own = isLocatorNode(node.id) ? readBinding(text, node.id) : undefined
	if (node.type === 'FunctionDeclaration') return own ?? 'default'
	const owner = readOwner(node)
	if (MEMBER_TYPES.has(owner.type) || owner.type === 'Property') {
		const container = owner.type === 'Property' ? owner.parent : owner.parent?.parent
		const member =
			owner.key === undefined ? 'anonymous' : readKey(text, owner.key, owner.computed === true)
		return joinName(readQualifier(text, container), member)
	}
	if (owner.type === 'VariableDeclarator' && isLocatorNode(owner.id)) {
		return readBinding(text, owner.id)
	}
	if (owner.type === 'AssignmentExpression' && owner.left !== undefined) {
		return readBinding(text, owner.left)
	}
	return own ?? 'anonymous'
}

/**
 * Collects one file's function bodies for the locator rule and reports them when the file ends.
 *
 * @remarks
 * Oxlint visits a constructor before the `super` calls inside it, so the skip reasons are read at
 * `Program:exit`, after every call is marked.
 */
export class BodyLocator {
	readonly #context: LocatorContext
	readonly #functions: LocatorNode[] = []
	readonly #callers = new Set<LocatorNode>()

	constructor(context: LocatorContext) {
		this.#context = context
	}

	visit(node: LocatorNode): void {
		if (isLocated(node)) this.#functions.push(node)
	}

	mark(node: LocatorNode): void {
		const caller = findSuperCaller(node)
		if (caller !== undefined) this.#callers.add(caller)
	}

	finish(node: LocatorNode): void {
		const text = this.#context.sourceCode.text
		const file: FileRecord = { record: 'file', length: text.length }
		this.#context.report({ node, message: JSON.stringify(file) })
		for (const located of this.#functions) {
			const body = located.body
			if (!isLocatorNode(body)) continue
			const skip = readSkip(located, body, this.#callers)
			const record: BodyRecord = {
				record: 'body',
				name: readFunctionName(text, located),
				start: readOwner(located).range[0],
				range: [body.range[0], body.range[1]],
				form: body.type === 'BlockStatement' ? 'block' : 'expression',
				...(skip === undefined ? {} : { skip }),
			}
			this.#context.report({ node: body, message: JSON.stringify(record) })
		}
	}
}

/** Declares the locator rule: one JSON record per diagnostic message. */
export const BODY_RULE: LocatorRule = {
	meta: { type: 'problem' },
	create(context) {
		const locator = new BodyLocator(context)
		return {
			FunctionDeclaration: (node) => locator.visit(node),
			FunctionExpression: (node) => locator.visit(node),
			ArrowFunctionExpression: (node) => locator.visit(node),
			Super: (node) => locator.mark(node),
			'Program:exit': (node) => locator.finish(node),
		}
	},
}

/**
 * Renders the locator plugin, which loads the locator rule from this script.
 *
 * @param entry - The `file:` URL of this script or its built twin.
 * @returns The plugin module's text.
 */
export function renderLocator(entry: string): string {
	return [
		`import { BODY_RULE } from ${JSON.stringify(entry)}`,
		"export default { meta: { name: 'mutate' }, rules: { bodies: BODY_RULE } }",
		'',
	].join('\n')
}

/**
 * Renders the config that enables the locator rule alone.
 *
 * @param plugin - The plugin's file name, beside the config.
 * @returns The config's JSON text.
 */
export function renderLocatorConfig(plugin: string): string {
	return `${JSON.stringify(
		{
			jsPlugins: [{ name: 'mutate', specifier: `./${plugin}` }],
			categories: { correctness: 'off', suspicious: 'off' },
			rules: { 'mutate/bodies': 'error' },
		},
		null,
		'\t',
	)}\n`
}

/**
 * Names each `--sweep` path the locator does not read, before anything is written.
 *
 * @param root - The working directory the paths resolve against.
 * @param paths - The paths as the caller gave them.
 * @returns One problem per path that is a `.vue` file, a declaration file, no module, outside the
 * working directory, missing, or a file an earlier path names; empty when every path is readable.
 */
export function readSweepProblems(root: string, paths: readonly string[]): readonly string[] {
	return paths.flatMap((path, index) => {
		const target = resolve(root, path)
		const key = foldPath(target, process.platform)
		const lower = path.toLowerCase()
		if (lower.endsWith('.vue')) {
			return [`${quote(path)}: a .vue file is not swept; name the TypeScript module it imports`]
		}
		if (AMBIENT_PATTERN.test(lower)) {
			return [`${quote(path)}: a declaration file holds no function body`]
		}
		if (!MODULE_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
			return [
				`${quote(path)}: not a TypeScript or JavaScript module (${MODULE_EXTENSIONS.join(', ')})`,
			]
		}
		if (!isInside(root, target)) return [`${quote(path)}: path leaves the working directory`]
		const problem = readFileProblem(target)
		if (problem !== undefined) return [`${quote(path)}: ${problem}`]
		const earlier = paths
			.slice(0, index)
			.some((other) => foldPath(resolve(root, other), process.platform) === key)
		return earlier ? [`${quote(path)}: names a file an earlier --sweep names`] : []
	})
}

/**
 * Reads the diagnostics of Oxlint's JSON output.
 *
 * @param output - The text Oxlint printed.
 * @returns Each diagnostic with its code (empty for a parse error), its file, and its message;
 * undefined when the output is no report with a `diagnostics` array.
 */
export function readDiagnostics(output: string): readonly LintDiagnostic[] | undefined {
	const report = parseJSON(output)
	if (
		typeof report !== 'object' ||
		report === null ||
		!('diagnostics' in report) ||
		!Array.isArray(report.diagnostics)
	) {
		return undefined
	}
	return report.diagnostics.flatMap((diagnostic: unknown) =>
		typeof diagnostic === 'object' && diagnostic !== null
			? [
					{
						code:
							'code' in diagnostic && typeof diagnostic.code === 'string' ? diagnostic.code : '',
						file:
							'filename' in diagnostic && typeof diagnostic.filename === 'string'
								? diagnostic.filename
								: '',
						message:
							'message' in diagnostic && typeof diagnostic.message === 'string'
								? diagnostic.message
								: '',
					},
				]
			: [],
	)
}

/**
 * Parses JSON text.
 *
 * @param text - The text.
 * @returns The parsed value, or undefined when the text is not JSON.
 */
export function parseJSON(text: string): unknown {
	try {
		return JSON.parse(text)
	} catch {
		return undefined
	}
}

/**
 * Checks whether a value is a pair of offsets.
 *
 * @param value - The value to inspect.
 * @returns True for an array of two integers, the first no greater than the second; false otherwise.
 */
export function isRange(value: unknown): value is readonly [number, number] {
	return (
		Array.isArray(value) &&
		value.length === 2 &&
		Number.isInteger(value[0]) &&
		Number.isInteger(value[1]) &&
		value[0] <= value[1]
	)
}

/**
 * Checks whether a value is a record the locator rule reports.
 *
 * @param value - The parsed message.
 * @returns True for a file record with its length and for a body record with every declared field;
 * false otherwise.
 */
export function isLocatorRecord(value: unknown): value is LocatorRecord {
	if (typeof value !== 'object' || value === null || !('record' in value)) return false
	if (value.record === 'file') {
		return 'length' in value && Number.isInteger(value.length)
	}
	return (
		value.record === 'body' &&
		'name' in value &&
		typeof value.name === 'string' &&
		'start' in value &&
		Number.isInteger(value.start) &&
		'range' in value &&
		isRange(value.range) &&
		'form' in value &&
		(value.form === 'block' || value.form === 'expression') &&
		(!('skip' in value) || value.skip === 'super' || value.skip === 'empty')
	)
}

/**
 * Runs the installed Oxlint with the locator config over the paths.
 *
 * @param root - The working directory the paths resolve against.
 * @param linter - The Oxlint entry.
 * @param config - The locator config's path.
 * @param paths - The paths, each readable.
 * @returns Each path's records by its resolved path, or the reason the locator's output cannot be
 * trusted.
 */
export function runLocator(
	root: string,
	linter: string,
	config: string,
	paths: readonly string[],
): LocatorResult {
	const run = spawnSync(
		process.execPath,
		[linter, '--config', config, '--format', 'json', '--no-ignore', '--', ...paths],
		{ cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true },
	)
	const diagnostics = run.error === undefined ? readDiagnostics(run.stdout) : undefined
	if (diagnostics === undefined || (run.status !== 0 && run.status !== 1)) {
		const cause = (run.error?.message ?? (run.stderr || run.stdout)).trim().slice(0, 2000)
		return {
			success: false,
			error: `the linter exited ${String(run.status ?? 'by a signal')} without a JSON report: ${cause}`,
		}
	}
	const foreign = diagnostics.filter((diagnostic) => diagnostic.code !== LOCATOR_CODE)
	if (foreign.length > 0) {
		return {
			success: false,
			error: `the linter reported a diagnostic outside ${LOCATOR_CODE}, so a file it could not read has no rows: ${foreign
				.slice(0, 5)
				.map((diagnostic) => quote(`${diagnostic.file} ${diagnostic.code} ${diagnostic.message}`))
				.join(', ')}`,
		}
	}
	const parsed = diagnostics.map((diagnostic) => ({
		file: resolve(root, diagnostic.file),
		record: parseJSON(diagnostic.message),
	}))
	const malformed = parsed.find((entry) => !isLocatorRecord(entry.record))
	if (malformed !== undefined) {
		return {
			success: false,
			error: `the locator reported a malformed record for ${quote(malformed.file)}`,
		}
	}
	const records = new Map(
		[...Map.groupBy(parsed, (entry) => entry.file)].map(([file, group]) => [
			file,
			group.flatMap((entry) => (isLocatorRecord(entry.record) ? [entry.record] : [])),
		]),
	)
	const unread = paths.filter(
		(path) => !(records.get(resolve(root, path)) ?? []).some((record) => record.record === 'file'),
	)
	if (unread.length > 0) {
		return {
			success: false,
			error: `the linter read no record of ${unread.slice(0, 5).map(quote).join(', ')}`,
		}
	}
	return { success: true, value: records }
}

/**
 * Lists the offset each line of a text starts at.
 *
 * @param text - The text.
 * @returns Offset 0, then the offset after each line feed.
 */
export function indexLines(text: string): readonly number[] {
	return [0, ...[...text.matchAll(/\n/gu)].map((match) => match.index + 1)]
}

/**
 * Reads the line and column of a UTF-16 offset.
 *
 * @param lines - The line starts `indexLines` returned.
 * @param offset - The offset.
 * @returns The line and column, both from 1; a column counts UTF-16 code units.
 */
export function readPlace(
	lines: readonly number[],
	offset: number,
): { readonly line: number; readonly column: number } {
	const index = lines.findLastIndex((start) => start <= offset)
	return { line: index + 1, column: offset - (lines[index] ?? 0) + 1 }
}

/**
 * Checks whether a range of a text spans a body of its form.
 *
 * @param text - The file's text.
 * @param form - The body's form.
 * @param range - The body's offsets.
 * @returns True when the range lies inside the text, a block span begins with `{` and ends with
 * `}`, and an expression span is not empty; false otherwise.
 */
export function matchesSpan(
	text: string,
	form: BodyForm,
	range: readonly [number, number],
): boolean {
	if (range[0] < 0 || range[1] > text.length) return false
	const slice = text.slice(range[0], range[1])
	if (form === 'block') return slice.startsWith('{') && slice.endsWith('}')
	return slice.length > 0
}

/**
 * Builds one file's rows from the locator's records and the file's own text.
 *
 * @remarks
 * Oxlint reads a file's text without its byte-order mark, so each offset moves past the mark into
 * the text the file holds.
 *
 * @param path - The path as the caller gave it.
 * @param root - The working directory the path resolves against.
 * @param text - The file's text, read as UTF-8 with any byte-order mark kept.
 * @param records - The locator's records of the file.
 * @returns The rows in offset order, and one problem when the locator read a text of another
 * length or a span does not match its form.
 */
export function buildRows(
	path: string,
	root: string,
	text: string,
	records: readonly LocatorRecord[],
): FileRows {
	const shift = text.startsWith('\uFEFF') ? 1 : 0
	const shown = renderRelative(root, resolve(root, path))
	const lengths = records.flatMap((record) => (record.record === 'file' ? [record.length] : []))
	if (lengths.some((length) => length !== text.length - shift)) {
		return {
			rows: [],
			problems: [
				`the locator read ${lengths.join(', ')} characters of ${quote(shown)}, which holds ${String(text.length - shift)} after any byte-order mark`,
			],
		}
	}
	const lines = indexLines(text)
	const rows = records
		.flatMap((record) => (record.record === 'body' ? [record] : []))
		.map((record): BodyRow => {
			const place = readPlace(lines, record.start + shift)
			return {
				path: shown,
				name: record.name,
				line: place.line,
				column: place.column,
				range: [record.range[0] + shift, record.range[1] + shift],
				form: record.form,
				...(record.skip === undefined ? {} : { skip: record.skip }),
			}
		})
		.sort((left, right) => left.range[0] - right.range[0])
	const problems = rows.flatMap((row) =>
		matchesSpan(text, row.form, row.range)
			? []
			: [
					`the ${row.form} span ${JSON.stringify(row.range)} of ${row.name} in ${quote(shown)} reads ${quote(text.slice(row.range[0], row.range[1]))}, which is no ${row.form} body`,
				],
	)
	return { rows, problems }
}

/**
 * Writes the locator plugin and its config into a fresh directory, runs the locator, and deletes
 * the directory.
 *
 * @param root - The working directory the backup root sits under.
 * @param linter - The Oxlint entry.
 * @param paths - The paths, each readable.
 * @param locate - The run that reads the paths with the written config. Default: {@link runLocator}.
 * @returns What `locate` read, or a failure naming {@link BACKUP_ROOT} and the host's message when
 * a directory or a file of the locator cannot be written or removed.
 */
export function locateBodies(
	root: string,
	linter: string,
	paths: readonly string[],
	locate: Locate = runLocator,
): LocatorResult {
	try {
		const base = resolve(root, BACKUP_ROOT)
		mkdirSync(base, { recursive: true })
		const directory = mkdtempSync(join(base, LOCATOR_PREFIX))
		try {
			writeFileSync(
				join(directory, 'locator.mjs'),
				renderLocator(pathToFileURL(import.meta.filename).href),
			)
			const config = join(directory, 'locator.json')
			writeFileSync(config, renderLocatorConfig('locator.mjs'))
			return locate(root, linter, config, paths)
		} finally {
			rmSync(directory, { recursive: true, force: true, maxRetries: REMOVE_RETRIES })
		}
	} catch (error) {
		return {
			success: false,
			error: `the locator's files under ${BACKUP_ROOT} cannot be written or removed: ${error instanceof Error ? error.message : String(error)}`,
		}
	}
}

/** Describes one swept file: the bytes the locate read and the rows built from them. */
export interface SweptFile {
	readonly original: Buffer
	readonly rows: readonly BodyRow[]
}

/** Describes what locating the `--sweep` paths found: each file's rows, or the exit code to return. */
export type FilesResult =
	| { readonly success: true; readonly value: readonly SweptFile[] }
	| { readonly success: false; readonly error: number }

/**
 * Locates each function body in the named files and builds their rows, writing no source file and
 * printing each refusal.
 *
 * @param root - The working directory the paths resolve against.
 * @param paths - The `--sweep` paths as the caller gave them.
 * @param locate - The run that reads the paths with the written config. Default: {@link runLocator}.
 * @returns Each file's bytes and rows in path order, or exit 2 when the locator fails or a span does
 * not match its form, and 64 when a path is one the locator does not read.
 */
export function collectFiles(
	root: string,
	paths: readonly string[],
	locate: Locate = runLocator,
): FilesResult {
	const problems = readSweepProblems(root, paths)
	if (problems.length > 0) {
		console.error(`mutate: no body was listed and nothing was written: ${problems.join('; ')}`)
		return { success: false, error: 64 }
	}
	const linter = join(root, LINTER)
	if (!existsSync(linter)) {
		console.error(
			`mutate: --sweep needs ${quote(LINTER)} in the working directory; run from the checkout root after npm ci`,
		)
		return { success: false, error: 2 }
	}
	const located = locateBodies(root, linter, paths, locate)
	if (!located.success) {
		console.error(`mutate: the locator failed, so no body was listed: ${located.error}`)
		return { success: false, error: 2 }
	}
	const files = paths.map((path) => {
		const original = readFileSync(resolve(root, path))
		return {
			original,
			...buildRows(
				path,
				root,
				original.toString('utf8'),
				located.value.get(resolve(root, path)) ?? [],
			),
		}
	})
	const refused = files.flatMap((file) => file.problems)
	if (refused.length > 0) {
		console.error(`mutate: the locator's ranges disagree with the text: ${refused.join('; ')}`)
		return { success: false, error: 2 }
	}
	return {
		success: true,
		value: files.map((file) => ({ original: file.original, rows: file.rows })),
	}
}

/**
 * Lists each function body the sweep empties in the named files, writing no source file and running
 * no command.
 *
 * @param root - The working directory the paths resolve against.
 * @param paths - The `--sweep` paths as the caller gave them.
 * @param locate - The run that reads the paths with the written config. Default: {@link runLocator}.
 * @returns The exit code: 0 after the rows print, 2 when the locator fails or a span does not
 * match its form, 64 when a path is one the locator does not read.
 */
export function listSweep(
	root: string,
	paths: readonly string[],
	locate: Locate = runLocator,
): number {
	const collected = collectFiles(root, paths, locate)
	if (!collected.success) return collected.error
	const rows = collected.value.flatMap((file) => file.rows)
	for (const row of rows) console.log(JSON.stringify(row))
	const skipped = rows.filter((row) => row.skip !== undefined).length
	console.error(
		`mutate: listed ${String(rows.length)} bodies in ${String(paths.length)} files; the sweep empties ${String(rows.length - skipped)} and skips ${String(skipped)}`,
	)
	return 0
}

/** Holds the name each sweep's log directory under {@link BACKUP_ROOT} opens with. */
export const SWEEP_PREFIX = 'sweep-'

/** Holds the factor the derived budget multiplies the baseline's duration by. */
export const BUDGET_FACTOR = 3

/** Holds the milliseconds the derived budget adds to the scaled baseline. */
export const BUDGET_MARGIN_MS = 30_000

/** Holds the most milliseconds a budget can hold: the longest delay a Node timer keeps. */
export const BUDGET_LIMIT_MS = 2_147_483_647

/** Holds the note a survivor's row carries. */
export const SURVIVOR_NOTE =
	'the emptied body failed no test: the body is uncovered, or its tests run it and assert nothing its emptying changes (pseudo-tested); the sweep cannot tell which'

/** Names what one emptied body did to the command. */
export type SweepOutcome = 'killed' | 'survived' | 'timeout' | 'skipped'

/** Describes one row the sweep prints: the listed body, its outcome, and where its run logged. */
export interface SweepRow extends BodyRow {
	readonly outcome: SweepOutcome
	readonly duration: number
	readonly note?: string
	readonly log?: string
}

/** Describes one body the sweep finished, or the exit code that stops the sweep. */
export type SweepStep =
	| { readonly success: true; readonly value: SweepRow }
	| { readonly success: false; readonly error: number }

/**
 * Parses a `--budget` value.
 *
 * @param text - The value as the caller gave it.
 * @returns The milliseconds, a whole number from 1 to {@link BUDGET_LIMIT_MS}, or undefined for any
 * other text.
 */
export function parseBudget(text: string): number | undefined {
	if (!/^[1-9]\d*$/u.test(text)) return undefined
	const value = Number(text)
	return value <= BUDGET_LIMIT_MS ? value : undefined
}

/**
 * Derives a mutant's budget from the baseline's duration.
 *
 * @param baseline - The baseline run's duration in milliseconds.
 * @returns {@link BUDGET_FACTOR} times the baseline plus {@link BUDGET_MARGIN_MS}, rounded up and at
 * most {@link BUDGET_LIMIT_MS}.
 */
export function inferBudget(baseline: number): number {
	return Math.min(BUDGET_LIMIT_MS, Math.ceil(baseline * BUDGET_FACTOR) + BUDGET_MARGIN_MS)
}

/**
 * Describes the run directories an earlier run left, with the line that restores each.
 *
 * @param leftovers - The run directories' names.
 * @returns The refusal.
 */
export function describeLeftovers(leftovers: readonly string[]): string {
	return `mutate: an earlier run left its saved originals, so the tree may still be mutated; no file was touched and no command ran. Restore it first: ${leftovers.map((name) => `mutate.ts --restore ${BACKUP_ROOT}/${name}`).join('; ')}`
}

/**
 * Describes why a baseline run refuses the sweep.
 *
 * @param baseline - The baseline run.
 * @param budget - The `--budget` the baseline ran under, or undefined.
 * @returns The reason, or undefined when the baseline exited 0 inside its budget.
 */
export function describeBaseline(baseline: Run, budget: number | undefined): string | undefined {
	if (!baseline.started) return `could not start: ${baseline.error ?? 'unknown'}`
	if (baseline.timeout) return `ran past the --budget of ${String(budget)} ms`
	if (baseline.exit === undefined) return `did not exit: ${baseline.error ?? 'unknown'}`
	return baseline.exit === 0 ? undefined : `exited ${String(baseline.exit)}`
}

/**
 * Writes one body's emptied text into a slice of its file's original text.
 *
 * @param text - The file's original text.
 * @param row - The body's row.
 * @returns The text with the body's range replaced by `{}` for a `block` and `undefined` for an
 * `expression`.
 */
export function renderMutant(text: string, row: BodyRow): string {
	return `${text.slice(0, row.range[0])}${row.form === 'block' ? '{}' : 'undefined'}${text.slice(row.range[1])}`
}

/**
 * Names a path under the working directory with forward slashes.
 *
 * @param root - The working directory.
 * @param path - The path.
 * @returns The path relative to the working directory, slash-separated.
 */
export function renderRelative(root: string, path: string): string {
	return relative(root, path).split(sep).join('/')
}

/**
 * Empties one body under the guard, runs the command under the budget, and restores and proves the
 * file before it returns.
 *
 * @param root - The working directory the row's path resolves against.
 * @param row - The body's row, without `skip`.
 * @param original - The bytes the locate read from the body's file.
 * @param command - The executable and its arguments.
 * @param budget - The milliseconds the command may run.
 * @param log - The path of the run's log.
 * @param writer - The mutated write to attempt; the restore writes with `writeFileSync`. Default:
 * `writeFileSync`.
 * @returns The finished row, or exit 2 after printing why the sweep stops: a file that changed after
 * the locate, a refused write, a restore not proven, or a command that cannot start.
 */
export async function sweepBody(
	root: string,
	row: BodyRow,
	original: Buffer,
	command: readonly string[],
	budget: number,
	log: string,
	writer: Writer = writeFileSync,
): Promise<SweepStep> {
	const [executable = '', ...args] = command
	const mutation = {
		path: row.path,
		original,
		mutated: renderMutant(original.toString('utf8'), row),
	}
	const saved = saveOriginals(root, [mutation])
	const guard = new AbortController()
	guardRun(root, saved.directory, saved.entries, guard)
	const written = writeMutations(root, [mutation], writer)
	if (written.stale.length > 0) {
		guard.abort()
		rmSync(saved.directory, { recursive: true, force: true, maxRetries: REMOVE_RETRIES })
		console.error(
			`mutate: ${row.path} no longer holds the bytes the locate read, so ${row.name} was not emptied and the sweep stopped; rerun when no other writer edits it`,
		)
		return { success: false, error: 2 }
	}
	const run =
		written.error === undefined ? await runCommand(executable, args, log, budget) : undefined
	const refusal = closeRun(root, saved.directory, saved.entries)
	guard.abort()
	if (refusal !== undefined) {
		console.error(`mutate: the sweep stopped at ${row.name} in ${row.path}`)
		console.error(refusal)
		return { success: false, error: 2 }
	}
	if (run === undefined || !run.started) {
		console.error(
			`mutate: ${run === undefined ? `the host refused the mutated write of ${row.path} (${written.error ?? 'unknown'})` : `the command could not start (${run.error ?? 'unknown'})`}; the file is restored and proven, and the sweep stopped at ${row.name}`,
		)
		return { success: false, error: 2 }
	}
	const outcome = run.timeout ? 'timeout' : run.exit === 0 ? 'survived' : 'killed'
	return {
		success: true,
		value: {
			...row,
			outcome,
			duration: run.duration,
			...(outcome === 'survived' ? { note: SURVIVOR_NOTE } : {}),
			log: renderRelative(root, log),
		},
	}
}

/**
 * Empties each function body the named files hold, one at a time, and reports which emptied body
 * fails no test of the command.
 *
 * @param root - The working directory the paths resolve against.
 * @param paths - The `--sweep` paths as the caller gave them.
 * @param budget - The `--budget` milliseconds, or undefined to derive the budget from the baseline.
 * @param command - The executable and its arguments, at least the executable.
 * @param locate - The run that reads the paths with the written config. Default: {@link runLocator}.
 * @returns The exit code: 0 when a mutant read `killed` and no row survived, 3 when one survived, 2
 * when the locator fails, the baseline is red, a body stops the sweep, or no mutant ran the command
 * to an exit, 64 when a path is one the locator does not read or a run directory an earlier run left
 * remains.
 */
export async function runSweep(
	root: string,
	paths: readonly string[],
	budget: number | undefined,
	command: readonly string[],
	locate: Locate = runLocator,
): Promise<number> {
	const [executable = '', ...args] = command
	const leftovers = readLeftovers(root)
	if (leftovers.length > 0) {
		console.error(describeLeftovers(leftovers))
		return 64
	}
	const collected = collectFiles(root, paths, locate)
	if (!collected.success) return collected.error
	const base = resolve(root, BACKUP_ROOT)
	mkdirSync(base, { recursive: true })
	const logs = mkdtempSync(join(base, SWEEP_PREFIX))
	const started = performance.now()
	const baseline = await runCommand(executable, args, join(logs, 'baseline.log'), budget)
	const red = describeBaseline(baseline, budget)
	if (red !== undefined) {
		console.error(
			`mutate: the baseline run on the unmutated tree ${red}, so every mutant would read killed; no body was emptied. Read ${renderRelative(root, join(logs, 'baseline.log'))}`,
		)
		return 2
	}
	const bound = budget ?? inferBudget(baseline.duration)
	const bodies = collected.value.flatMap((file) =>
		file.rows.map((row) => ({ row, original: file.original })),
	)
	const count = bodies.filter((body) => body.row.skip === undefined).length
	console.error(
		`mutate: the baseline passed in ${String(baseline.duration)} ms; the sweep empties ${String(count)} of ${String(bodies.length)} bodies, about ${String(count * baseline.duration)} ms at the baseline's pace, each bounded at ${String(bound)} ms (${budget === undefined ? `${String(BUDGET_FACTOR)} times the baseline plus ${String(BUDGET_MARGIN_MS)} ms` : '--budget'}); logs in ${renderRelative(root, logs)}`,
	)
	const rows: SweepRow[] = []
	for (const [index, body] of bodies.entries()) {
		const step: SweepStep =
			body.row.skip === undefined
				? await sweepBody(
						root,
						body.row,
						body.original,
						command,
						bound,
						join(logs, `${String(index)}.log`),
					)
				: { success: true, value: { ...body.row, outcome: 'skipped', duration: 0 } }
		if (!step.success) return step.error
		rows.push(step.value)
		console.error(
			`mutate: [${String(index + 1)}/${String(bodies.length)}] ${body.row.path}:${String(body.row.line)} ${body.row.name} -> ${step.value.outcome} (${String(step.value.duration)} ms)`,
		)
		console.log(JSON.stringify(step.value))
	}
	console.log(
		JSON.stringify({
			bodies: rows.length,
			killed: countOutcome(rows, 'killed'),
			survived: countOutcome(rows, 'survived'),
			timeout: countOutcome(rows, 'timeout'),
			skipped: countOutcome(rows, 'skipped'),
			baseline: baseline.duration,
			budget: bound,
			derived: budget === undefined,
			duration: Math.round(performance.now() - started),
			logs: renderRelative(root, logs),
		}),
	)
	if (countOutcome(rows, 'killed') + countOutcome(rows, 'survived') === 0) {
		console.error(
			`mutate: the sweep read no test verdict: no emptied body ran the command to an exit (killed 0, survived 0, timeout ${String(countOutcome(rows, 'timeout'))}, skipped ${String(countOutcome(rows, 'skipped'))}), so no row rules a body tested or untested`,
		)
		return 2
	}
	return countOutcome(rows, 'survived') > 0 ? 3 : 0
}

/**
 * Counts the rows of one outcome.
 *
 * @param rows - The sweep's rows.
 * @param outcome - The outcome to count.
 * @returns How many rows carry the outcome.
 */
export function countOutcome(rows: readonly SweepRow[], outcome: SweepOutcome): number {
	return rows.filter((row) => row.outcome === outcome).length
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 when the mutated run failed and the restored run passed, a `--restore`
 * is proven, a `--list` printed its rows, or a sweep read a verdict and left no survivor, 3 when
 * either run did not or a sweep row survived, 2 when a restore is not proven, the command cannot
 * start, the locator fails, a sweep's baseline is red, a swept file changed after its locate, or a
 * sweep read no test verdict, 64 on usage, an edit that
 * does not resolve, a file that changed after the edits resolved, a run directory an earlier run
 * left, or a `--sweep` path the locator does not read.
 */
export async function main(argv: readonly string[]): Promise<number> {
	const end = argv.indexOf('--')
	const own = end === -1 ? argv : argv.slice(0, end)
	const command = end === -1 ? [] : argv.slice(end + 1)
	const parsed = parseArguments(own)
	if (!parsed.success) {
		console.error(`mutate: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const source = typeof values.edits === 'string' ? values.edits : undefined
	const restore = typeof values.restore === 'string' ? values.restore : undefined
	const sweep = Array.isArray(values.sweep)
		? values.sweep.filter((path) => typeof path === 'string')
		: []
	const budget = typeof values.budget === 'string' ? values.budget : undefined
	if (sweep.length > 0 || values.list === true || budget !== undefined) {
		if (source !== undefined || restore !== undefined) {
			console.error(
				`mutate: --sweep is one mode and ${source === undefined ? '--restore' : '--edits'} is another; name one; ${USAGE}`,
			)
			return 64
		}
		if (sweep.length === 0) {
			console.error(
				`mutate: ${values.list === true ? '--list' : '--budget'} needs at least one --sweep PATH; ${USAGE}`,
			)
			return 64
		}
		if (values.list === true) {
			if (end !== -1 || budget !== undefined) {
				console.error(
					`mutate: --list runs no command; drop ${budget === undefined ? 'the -- and what follows it' : '--budget'}; ${USAGE}`,
				)
				return 64
			}
			return listSweep(process.cwd(), sweep)
		}
		if (command.length === 0) {
			console.error(
				`mutate: --sweep needs --list, or a command after -- that runs on each emptied body; ${USAGE}`,
			)
			return 64
		}
		const bound = budget === undefined ? undefined : parseBudget(budget)
		if (budget !== undefined && bound === undefined) {
			console.error(
				`mutate: --budget MS takes a whole number of milliseconds from 1 to ${String(BUDGET_LIMIT_MS)}, not ${quote(budget)}; ${USAGE}`,
			)
			return 64
		}
		return runSweep(process.cwd(), sweep, bound, command)
	}
	if (restore !== undefined) {
		if (end !== -1 || source !== undefined) {
			console.error(
				`mutate: --restore and --edits with a command are two modes; name one; ${USAGE}`,
			)
			return 64
		}
		return restoreRun(process.cwd(), restore)
	}
	const executable = command[0]
	if (source === undefined || executable === undefined) {
		console.error(USAGE)
		return 64
	}
	if (readFileProblem(source) !== undefined) {
		console.error(`mutate: ${quote(source)} is not a readable edit file; ${USAGE}`)
		return 64
	}
	const text = readFileSync(source, 'utf8')
	const edits = parseEdits(text)
	const strays = readStrays(text)
	if (edits.length === 0 || strays.length > 0) {
		console.error(
			`mutate: ${quote(source)} ${edits.length === 0 ? 'holds no complete edit block' : `has a line that opens no complete block: ${strays.map(quote).join(', ')}`}; a block is a "### path" line, a "reason:" line, and fenced "old:" and "new:" texts`,
		)
		return 64
	}
	return runEdits(process.cwd(), source, edits, command)
}

/**
 * Runs the edits: resolves them, saves the originals, writes the mutated files under the guard,
 * runs the command, restores, and runs the command again.
 *
 * @param root - The working directory the edit paths resolve against.
 * @param source - The edit file's path as the caller gave it, which names both logs.
 * @param edits - The parsed edits, at least one.
 * @param command - The executable and its arguments, at least the executable.
 * @returns The exit code `main` returns for the run mode.
 */
export async function runEdits(
	root: string,
	source: string,
	edits: readonly Edit[],
	command: readonly string[],
): Promise<number> {
	const [executable = '', ...args] = command
	const leftovers = readLeftovers(root)
	if (leftovers.length > 0) {
		console.error(describeLeftovers(leftovers))
		return 64
	}
	const resolution = resolveMutations(root, edits)
	if (resolution.problems.length > 0) {
		console.error(
			`mutate: no file was touched and no command ran: ${resolution.problems.join('; ')}`,
		)
		return 64
	}
	const saved = saveOriginals(root, resolution.mutations)
	console.error(`mutate: originals saved under ${saved.directory}`)
	const guard = new AbortController()
	guardRun(root, saved.directory, saved.entries, guard)
	const mutatedLog = `${source}${MUTATED_SUFFIX}`
	const restoredLog = `${source}${RESTORED_SUFFIX}`
	const written = writeMutations(root, resolution.mutations)
	if (written.stale.length > 0) {
		guard.abort()
		rmSync(saved.directory, { recursive: true, force: true, maxRetries: REMOVE_RETRIES })
		console.error(
			`mutate: no file was touched and no command ran: ${written.stale.join(', ')} changed after the edits resolved; rerun when no other writer edits ${written.stale.length === 1 ? 'it' : 'them'}`,
		)
		return 64
	}
	const mutated =
		written.error === undefined
			? await runCommand(executable, args, mutatedLog)
			: { exit: undefined, error: written.error }
	console.error(
		`mutate: last ${String(TAIL_LINES)} lines of ${mutatedLog}:\n${readTail(mutatedLog, TAIL_LINES)}`,
	)
	const refusal = closeRun(root, saved.directory, saved.entries)
	guard.abort()
	if (refusal !== undefined) {
		console.error(refusal)
		return 2
	}
	if (mutated.exit === undefined) {
		console.error(`mutate: the command did not exit: ${mutated.error ?? 'unknown'}`)
		return 2
	}
	const restored = await runCommand(executable, args, restoredLog)
	if (restored.exit === undefined) {
		console.error(`mutate: the restored run did not exit: ${restored.error ?? 'unknown'}`)
		return 2
	}
	console.log(
		JSON.stringify({
			edits: edits.length,
			files: resolution.mutations.map((mutation) => ({
				path: mutation.path,
				digest: digestBytes(mutation.original),
			})),
			mutatedExit: mutated.exit,
			restoredExit: restored.exit,
			mutatedLog,
			restoredLog,
			restored: true,
		}),
	)
	return mutated.exit !== 0 && restored.exit === 0 ? 0 : 3
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	main(process.argv.slice(2)).then((code) => {
		process.exitCode = code
	})
}
