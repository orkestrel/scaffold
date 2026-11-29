// Keep one Vitest JSON report under the tree key of the checkout it ran in. Run from the checkout
// root:
//   node .agents/skills/orkestrel-harden/scripts/keep.ts --report FILE.json [--json]
// The script copies the bytes of one `vitest run --reporter=json` report to
// `tmp/reports/KEY/START.json` and writes its tree beside it, `tmp/reports/KEY/START.tree.json`,
// holding `{"commit":"<sha>","dirty":<boolean>}`. START is the report's integer `startTime`. KEY is
// the `HEAD` commit for a clean tree, and the commit, a `-`, and a SHA-256 digest of the
// uncommitted content for a dirty tree. The uncommitted content is each changed path: each path
// `git diff --name-only --no-renames HEAD` lists (a tracked path whose content differs from `HEAD`,
// staged or not) and each path `git ls-files --others --exclude-standard` lists (an untracked path
// git does not ignore). The digest reads each changed path's bytes, its link target, or its
// absence, so two trees with the same commit and the same changed content read one key, an ignored
// path never moves it, and a file whose modification time moved while its content did not leaves
// it alone. Every git read runs with `--no-optional-locks`, so the script never writes the index.
// It refuses a report, naming the report, the rule, and the time or path behind it:
//   - when the report started before the end of the second of the last `HEAD` move, read from this
//     checkout's `HEAD` reflog, never from a commit date, because a checkout of an old commit is a
//     move; the reflog records whole seconds, so a start inside that second is refused too;
//   - when the report started before the modification time of a changed path, or, for a deleted
//     path, of its nearest existing directory;
//   - when `tmp/reports/KEY/START.json` already exists; a kept report is never overwritten.
// A keep writes both files under unique `.part` names first, then renames the tree into place
// (its bytes follow from KEY, so a remnant tree is replaced) and hard-links the copy into place,
// which refuses an existing copy on Windows and POSIX, so a later concurrent keep exits 3. A copy
// therefore never exists without its tree, and a failed keep leaves the whole pair or neither file.
// Limits: an edit made after the run started and reverted before the keep leaves no changed path,
// so the report keeps under the clean key; a submodule's content does not enter the key.
// It refuses a report that does not parse as JSON or holds no integer `startTime` or no
// `testResults` array, and a checkout where git does not ignore the copy's path, because a kept
// copy git reads would move its own key. The script reads its flags with `parseArgs` in strict
// mode. `--json` prints the kept copy as one JSON line:
// `{"kept":"tmp/reports/KEY/START.json","tree":"tmp/reports/KEY/START.tree.json","key":"KEY","commit":"<sha>","dirty":<boolean>,"start":START}`.
// Exit 0 kept, 3 stale or already kept, 2 a git failure, an unreadable report, one outside Vitest's
// JSON shape, or a copy path git does not ignore, 64 usage.
import type { ParseArgsOptionsConfig } from 'node:util'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
	existsSync,
	linkSync,
	lstatSync,
	mkdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'

/** Holds the usage line printed on a usage refusal. */
export const USAGE = 'usage: keep.ts --report FILE.json [--json]'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	report: Object.freeze({ type: 'string' }),
	json: Object.freeze({ type: 'boolean' }),
})

/** Names the directory, relative to the working directory, that holds the kept reports. */
export const REPORTS = 'tmp/reports'

/** Holds the milliseconds of one reflog timestamp unit, which git records in whole seconds. */
export const REFLOG_RESOLUTION = 1000

/** Caps the characters of a name an error message echoes. */
export const NAME_LIMIT = 80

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

/** Describes one finished git command: its exit status, its standard output, and its standard error. */
export interface GitRun {
	readonly status: number | null
	readonly stdout: string
	readonly stderr: string
}

/** Describes the tree a report is kept under: the `HEAD` commit and each changed path, sorted. */
export interface Tree {
	readonly commit: string
	readonly paths: readonly string[]
}

/** Describes a read that returns a value or the message that refused it. */
export type ReadResult<T> =
	| { readonly success: true; readonly value: T }
	| { readonly success: false; readonly error: string }

/** Describes one rule a report breaks, with the time or path behind it. */
export type Refusal =
	| { readonly rule: 'move'; readonly moved: number }
	| { readonly rule: 'modified'; readonly path: string; readonly modified: number }
	| { readonly rule: 'kept'; readonly path: string }

/** Describes a changed path with the modification time the staleness check reads for it. */
export interface Change {
	readonly path: string
	readonly modified: number
}

/** Describes the tree file kept beside a report copy. */
export interface Sidecar {
	readonly commit: string
	readonly dirty: boolean
}

/** Describes a write of a whole file, as `writeFileSync` makes it. */
export type WriteFunction = (path: string, bytes: Uint8Array) => void

/** Describes a hard link that refuses an existing target, as `linkSync` makes it. */
export type LinkFunction = (existing: string, target: string) => void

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

/**
 * Describes a name for an error message, JSON-encoded and length-capped.
 *
 * @param name - The untrusted name to echo.
 * @returns The encoded name, cut where it exceeds the cap.
 */
export function describeName(name: string): string {
	return JSON.stringify(name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT)}…` : name)
}

/**
 * Checks whether a value is a plain object.
 *
 * @param value - The value to inspect.
 * @returns True if it is a non-null object that is not an array; false otherwise.
 */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Parses a JSON text without throwing.
 *
 * @param text - The text to parse.
 * @returns The parsed value, or undefined when the text is not JSON.
 */
export function parseJson(text: string): unknown {
	try {
		return JSON.parse(text)
	} catch {
		return undefined
	}
}

/**
 * Renders a time in milliseconds since the epoch as an ISO 8601 text.
 *
 * @param time - The milliseconds since the epoch.
 * @returns The ISO 8601 text in UTC.
 */
export function renderTime(time: number): string {
	return new Date(time).toISOString()
}

/**
 * Splits a NUL-terminated git listing into its entries.
 *
 * @param text - The `-z` output of a git command.
 * @returns Each non-empty entry, in order.
 */
export function splitEntries(text: string): readonly string[] {
	return text.split('\0').filter((entry) => entry !== '')
}

/**
 * Runs one git command with no shell.
 *
 * @param cwd - The directory git runs in.
 * @param args - The arguments after `git`.
 * @returns The exit status, or null when git could not start, and both streams.
 */
export function runGit(cwd: string, args: readonly string[]): GitRun {
	const result = spawnSync('git', [...args], {
		cwd,
		encoding: 'utf8',
		windowsHide: true,
		maxBuffer: 256 * 1024 * 1024,
	})
	return {
		status: result.status,
		stdout: result.stdout ?? '',
		stderr: result.error === undefined ? (result.stderr ?? '') : result.error.message,
	}
}

/**
 * Describes a failed git command for an error message.
 *
 * @param args - The arguments after `git`.
 * @param run - The finished command.
 * @returns The command and the first line of its standard error.
 */
export function describeGit(args: readonly string[], run: GitRun): string {
	const line = run.stderr.split(/\r\n|\n/u).find((entry) => entry.trim() !== '') ?? ''
	return `git ${args.join(' ')} exited ${String(run.status)}: ${line.trim()}`
}

/**
 * Reads the checkout's top directory and its `HEAD` commit.
 *
 * @param cwd - The directory the script runs in.
 * @returns The top directory and the commit, or the refusal naming the failed git read.
 */
export function readHead(
	cwd: string,
): ReadResult<{ readonly top: string; readonly commit: string }> {
	const args = ['--no-optional-locks', 'rev-parse', '--show-toplevel', '--verify', 'HEAD']
	const run = runGit(cwd, args)
	const lines = run.stdout.split(/\r\n|\n/u).map((line) => line.trim())
	const top = lines[0] ?? ''
	const commit = lines[1] ?? ''
	if (run.status !== 0 || top === '' || !/^[0-9a-f]{40,64}$/u.test(commit)) {
		return {
			success: false,
			error: `${describeGit(args, run)}; run keep.ts inside a git checkout whose HEAD names a commit`,
		}
	}
	return { success: true, value: { top, commit } }
}

/**
 * Reads the tree a report is kept under: the `HEAD` commit and each changed path.
 *
 * @param top - The checkout's top directory.
 * @param commit - The `HEAD` commit.
 * @returns The tree with its changed paths sorted by code unit, or the refusal naming the failed
 * git read.
 */
export function readTree(top: string, commit: string): ReadResult<Tree> {
	const tracked = ['--no-optional-locks', 'diff', '--name-only', '--no-renames', '-z', 'HEAD']
	const diff = runGit(top, tracked)
	if (diff.status !== 0) return { success: false, error: describeGit(tracked, diff) }
	const untracked = ['--no-optional-locks', 'ls-files', '--others', '--exclude-standard', '-z']
	const others = runGit(top, untracked)
	if (others.status !== 0) return { success: false, error: describeGit(untracked, others) }
	const paths = [...new Set([...splitEntries(diff.stdout), ...splitEntries(others.stdout)])].sort(
		(left, right) => (left < right ? -1 : left > right ? 1 : 0),
	)
	return { success: true, value: { commit, paths } }
}

/**
 * Computes the SHA-256 digest of the changed content: each path with its bytes, its link target,
 * or its absence.
 *
 * @param top - The checkout's top directory.
 * @param paths - The changed paths, sorted.
 * @returns The digest in lowercase hexadecimal.
 */
export function computeDigest(top: string, paths: readonly string[]): string {
	const hash = createHash('sha256')
	for (const path of paths) {
		const full = join(top, path)
		const stat = lstatSync(full, { throwIfNoEntry: false })
		if (stat === undefined) {
			hash.update(`${JSON.stringify([path, 'deleted'])}\n`)
		} else if (stat.isSymbolicLink()) {
			hash.update(`${JSON.stringify([path, 'link', readlinkSync(full)])}\n`)
		} else if (stat.isFile()) {
			const bytes = readFileSync(full)
			hash.update(`${JSON.stringify([path, 'file', bytes.length])}\n`)
			hash.update(bytes)
		} else {
			hash.update(`${JSON.stringify([path, 'directory'])}\n`)
		}
	}
	return hash.digest('hex')
}

/**
 * Builds the tree key a report is kept under.
 *
 * @param commit - The `HEAD` commit.
 * @param digest - The digest of the changed content, or undefined for a clean tree.
 * @returns The commit for a clean tree; the commit, a `-`, and the digest otherwise.
 */
export function buildKey(commit: string, digest: string | undefined): string {
	return digest === undefined ? commit : `${commit}-${digest}`
}

/**
 * Reads the time of the last `HEAD` move from this checkout's `HEAD` reflog.
 *
 * @param top - The checkout's top directory.
 * @returns The start of the second the last reflog entry records, in milliseconds since the epoch,
 * or the refusal naming the failed read or the empty reflog.
 */
export function readMove(top: string): ReadResult<number> {
	const args = [
		'--no-optional-locks',
		'log',
		'--walk-reflogs',
		'-1',
		'--format=%gd',
		'--date=unix',
		'HEAD',
	]
	const run = runGit(top, args)
	if (run.status !== 0) return { success: false, error: describeGit(args, run) }
	const match = /@\{(\d+)\}\s*$/u.exec(run.stdout)
	const seconds = match?.[1]
	if (seconds === undefined) {
		return {
			success: false,
			error:
				'the HEAD reflog holds no entry, so the last HEAD move cannot be read; keep.ts needs core.logAllRefUpdates in this checkout',
		}
	}
	return { success: true, value: Number(seconds) * REFLOG_RESOLUTION }
}

/**
 * Reads the modification time the staleness check holds a changed path to.
 *
 * @param top - The checkout's top directory.
 * @param path - The changed path, relative to the top directory.
 * @returns The path's modification time in milliseconds; for a deleted path, its nearest existing
 * directory's.
 */
export function readModified(top: string, path: string): number {
	return readNearest(join(top, path))
}

/**
 * Reads the modification time of a path, or of its nearest existing ancestor when it is absent.
 *
 * @param path - The host path.
 * @returns The modification time in milliseconds, or 0 when no ancestor exists.
 */
export function readNearest(path: string): number {
	const stat = lstatSync(path, { throwIfNoEntry: false })
	if (stat !== undefined) return stat.mtimeMs
	const parent = dirname(path)
	return parent === path ? 0 : readNearest(parent)
}

/**
 * Reads the bytes of a report.
 *
 * @param path - The report's path as the caller gave it.
 * @returns The bytes, or the refusal naming the error code the read failed with.
 */
export function readBytes(path: string): ReadResult<Buffer> {
	try {
		return { success: true, value: readFileSync(path) }
	} catch (error) {
		const code = error instanceof Error && 'code' in error ? String(error.code) : String(error)
		return { success: false, error: `cannot be read: ${code}` }
	}
}

/**
 * Reads the start time of a Vitest JSON report.
 *
 * @param text - The report's text.
 * @returns The report's integer `startTime`, or the refusal naming each part the report lacks.
 */
export function readStart(text: string): ReadResult<number> {
	const value = parseJson(text)
	if (!isRecord(value)) {
		return {
			success: false,
			error: 'it does not parse as a JSON object; write it with vitest run --reporter=json',
		}
	}
	const start = value.startTime
	const missing = [
		...(typeof start === 'number' && Number.isSafeInteger(start) && start >= 0
			? []
			: ['an integer "startTime"']),
		...(Array.isArray(value.testResults) ? [] : ['a "testResults" array']),
	]
	if (missing.length > 0 || typeof start !== 'number') {
		return {
			success: false,
			error: `it holds no ${missing.join(' and no ')}; write it with vitest run --reporter=json`,
		}
	}
	return { success: true, value: start }
}

/**
 * Scans a report's start against the last `HEAD` move and each changed path.
 *
 * @param start - The report's `startTime`.
 * @param moved - The start of the second of the last `HEAD` move.
 * @param changes - Each changed path with its modification time.
 * @returns A `move` refusal when the start falls before the end of that second, then a `modified`
 * refusal for each changed path whose modification time passes the start, in path order.
 */
export function scanStale(
	start: number,
	moved: number,
	changes: readonly Change[],
): readonly Refusal[] {
	const move: readonly Refusal[] =
		start < moved + REFLOG_RESOLUTION ? [{ rule: 'move', moved }] : []
	const modified: readonly Refusal[] = changes
		.filter((change) => start < change.modified)
		.map((change) => ({ rule: 'modified', path: change.path, modified: change.modified }))
	return [...move, ...modified]
}

/**
 * Describes a refusal for a report.
 *
 * @param report - The report's path as the caller gave it.
 * @param start - The report's `startTime`.
 * @param refusal - The rule the report breaks.
 * @returns The refusal line, naming the report, the rule, and the time or path behind it; the caller's
 * report path is capped, and a path git listed or the script built is JSON-encoded whole.
 */
export function describeRefusal(report: string, start: number, refusal: Refusal): string {
	const head = `keep: refused ${describeName(report)} (started ${renderTime(start)})`
	switch (refusal.rule) {
		case 'move':
			return `${head}: HEAD moved at ${renderTime(refusal.moved)} by this checkout's reflog, and a kept report starts after the second of the last HEAD move ends, because the reflog records whole seconds`
		case 'modified':
			return `${head}: ${JSON.stringify(refusal.path)} changed at ${renderTime(refusal.modified)}, and a kept report starts at or after the modification time of every changed path`
		case 'kept':
			return `${head}: ${JSON.stringify(refusal.path)} already holds a report kept under this tree key and start, and a kept report is never overwritten`
	}
}

/**
 * Checks whether git ignores a path in the working directory.
 *
 * @param cwd - The directory the script runs in.
 * @param path - The path, relative to `cwd`.
 * @returns The refusal naming the failed read, or whether git ignores the path.
 */
export function readIgnored(cwd: string, path: string): ReadResult<boolean> {
	const args = ['--no-optional-locks', 'check-ignore', '--quiet', '--no-index', path]
	const run = runGit(cwd, args)
	if (run.status === 0) return { success: true, value: true }
	if (run.status === 1) return { success: true, value: false }
	return { success: false, error: describeGit(args, run) }
}

/**
 * Reports whether a write failed because its file already exists.
 *
 * @param error - The thrown value.
 * @returns True if it is a Node error with code `EEXIST`; false otherwise.
 */
export function matchesExisting(error: unknown): boolean {
	return error instanceof Error && 'code' in error && error.code === 'EEXIST'
}

/**
 * Keeps a report copy and its tree in a key directory, as a whole pair or not at all.
 *
 * @param directory - The key directory, `tmp/reports/KEY` resolved against the working directory.
 * @param start - The report's `startTime`, which names both files.
 * @param bytes - The report's bytes.
 * @param record - The tree written beside the copy.
 * @param write - The write of each staged file. Default: `writeFileSync`.
 * @param link - The link that commits the copy and refuses an existing one. Default: `linkSync`.
 * @returns True if the pair was kept; false when the copy already exists.
 * @throws Thrown when a write, the rename, or the link fails other than on an existing copy; the
 * directory then holds the copy of an earlier keep with its tree, or neither file of this start.
 *
 * @remarks
 * Both files are written under unique `.part` names first, so a failed write leaves no final file.
 * The tree is renamed into place before the copy is linked, because its bytes follow from KEY and a
 * rename replaces a remnant on Windows and POSIX, so a copy never exists without its tree. The link
 * is the commit, and it refuses an existing copy, so two concurrent keeps never overwrite one
 * another. A link that fails on another error removes the tree again while no copy exists.
 */
export function keepPair(
	directory: string,
	start: number,
	bytes: Uint8Array,
	record: Sidecar,
	write: WriteFunction = writeFileSync,
	link: LinkFunction = linkSync,
): boolean {
	const copy = join(directory, `${String(start)}.json`)
	const tree = join(directory, `${String(start)}.tree.json`)
	const stage = `${String(process.pid)}-${randomUUID()}.part`
	const stagedCopy = join(directory, `.${String(start)}.json.${stage}`)
	const stagedTree = join(directory, `.${String(start)}.tree.json.${stage}`)
	mkdirSync(directory, { recursive: true })
	try {
		write(stagedTree, Buffer.from(`${JSON.stringify(record)}\n`, 'utf8'))
		write(stagedCopy, bytes)
		if (existsSync(copy)) return false
		renameSync(stagedTree, tree)
		try {
			link(stagedCopy, copy)
		} catch (error) {
			if (matchesExisting(error)) return false
			if (!existsSync(copy)) rmSync(tree, { force: true })
			throw error
		}
		return true
	} finally {
		rmSync(stagedTree, { force: true })
		rmSync(stagedCopy, { force: true })
	}
}

/**
 * Keeps one Vitest JSON report under the tree key of the working directory's checkout.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 kept, 3 stale or already kept, 2 a git failure or an unreadable or
 * malformed report, 64 usage.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`keep: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const report = typeof values.report === 'string' ? values.report : undefined
	if (report === undefined) {
		console.error(`keep: --report names the report to keep; ${USAGE}`)
		return 64
	}
	const read = readBytes(report)
	if (!read.success) {
		console.error(`keep: --report ${describeName(report)} ${read.error}`)
		return 2
	}
	const bytes = read.value
	const start = readStart(bytes.toString('utf8'))
	if (!start.success) {
		console.error(`keep: --report ${describeName(report)} is no Vitest JSON report: ${start.error}`)
		return 2
	}
	const cwd = process.cwd()
	const head = readHead(cwd)
	if (!head.success) {
		console.error(`keep: ${head.error}`)
		return 2
	}
	const { top, commit } = head.value
	const tree = readTree(top, commit)
	if (!tree.success) {
		console.error(`keep: ${tree.error}`)
		return 2
	}
	const moved = readMove(top)
	if (!moved.success) {
		console.error(`keep: ${moved.error}`)
		return 2
	}
	const { paths } = tree.value
	const dirty = paths.length > 0
	const key = buildKey(commit, dirty ? computeDigest(top, paths) : undefined)
	const kept = `${REPORTS}/${key}/${String(start.value)}.json`
	const sidecar = `${REPORTS}/${key}/${String(start.value)}.tree.json`
	const ignored = readIgnored(cwd, kept)
	if (!ignored.success) {
		console.error(`keep: ${ignored.error}`)
		return 2
	}
	if (!ignored.value) {
		console.error(
			`keep: git does not ignore ${describeName(kept)}, so a kept copy would move its own tree key; ignore ${REPORTS}/ in this checkout`,
		)
		return 2
	}
	const changes = paths.map((path) => ({ path, modified: readModified(top, path) }))
	const existing: readonly Refusal[] = existsSync(join(cwd, kept))
		? [{ rule: 'kept', path: kept }]
		: []
	const refusals = [...scanStale(start.value, moved.value, changes), ...existing]
	if (refusals.length > 0) {
		for (const refusal of refusals) console.error(describeRefusal(report, start.value, refusal))
		return 3
	}
	if (!keepPair(join(cwd, REPORTS, key), start.value, bytes, { commit, dirty })) {
		console.error(describeRefusal(report, start.value, { rule: 'kept', path: kept }))
		return 3
	}
	if (values.json === true) {
		console.log(JSON.stringify({ kept, tree: sidecar, key, commit, dirty, start: start.value }))
	} else {
		console.log(
			`keep: kept ${kept} (commit ${commit}, ${dirty ? 'dirty' : 'clean'}) with ${sidecar}`,
		)
	}
	return 0
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	try {
		process.exitCode = main(process.argv.slice(2))
	} catch (error) {
		console.error(`keep: ${error instanceof Error ? error.message : String(error)}`)
		process.exitCode = 2
	}
}
