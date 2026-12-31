// Run one repository's release visit, or print the fleet's layer order. Run from the checkout root:
//   node .agents/skills/orkestrel-publish/scripts/wave.ts --visit [--target DIR] [--offline] [--regenerate] [--fresh] [--from STEP] [--to STEP] [--prior VERSION] [--dry-run] [--json] [--out FILE]
//   node .agents/skills/orkestrel-publish/scripts/wave.ts --plan [--catalog PATH] [--json]
// --visit runs the visit `wave.md` § Visit a repository fixes, in order, stopping at the first step
// that fails: pin (read `scaffold audit --json`, whose drift exit is the reading the pin closes, then
// re-pin every `dependencies` and `devDependencies` range the audit release readings name to the registry caret,
// look up each peer-only dependency with `npm view` as the audit bounds a dependency, stopping when a lookup
// exits non-zero, raise a `peerDependencies` range from its reading, never a dependency range from a peer-only
// reading, to the caret of its served version only when the declared exact, caret, tilde, or `||` range excludes
// that version, moving the one arm in the release's major, keep every other peer as declared, including one with
// several arms in that major, no eligible release, or no reading offline, and one spanning several majors whose
// lookup bound is its own range and never rises, name each peer raised or kept in the rewrite row, and install),
// commit (`git commit --only` of
// the manifest and lockfile as the preparation commit), overwrite (`scaffold overwrite --json`, then
// `scaffold audit` exiting 0; offline, an exit of 1 whose note names the skipped catalog step is
// accepted; on @orkestrel/scaffold itself both are skipped with a note, because the vendored host
// is staged from that checkout), verify (`scaffold audit --json` prints the releases envelope and
// the audit's writable dependency population matches its lookup bounds; on @orkestrel/scaffold itself an audit exit of 1 is
// read as the expected foreign-path findings of its own canonical sources), install,
// pins (the self-pin sweep with --prior or the manifest version and every range that moved since
// that version's `Release <version>` commit or during the visit; hits are reported, not fatal),
// format, record (commit the overwrite paths, then this run's formatter rewrites), gates
// (format:check, lint:check, check, build, test; when journaling under `tmp/units/wave/` and
// npm needs no shell, non-`build` gates run through the sibling `receipt` script unless `--fresh`
// disables receipt lookup, while `build` and shell-fallback npm always run directly and fresh), and compare (the rebuilt
// dist against the published tarball, and the final runtime dependency set against the published
// manifest `npm view NAME --json` serves; both readings are reported, not fatal). The summary
// carries each step's exit and duration, a failed step's refusal (the `code: message` envelope or
// the `note` a JSON verb prints on stdout, else the last stderr lines), the bump ruling, and a
// Markdown row for `.orkestrel/release.md`. --dry-run prints the commands and runs nothing, so its
// ruling is unanswered. --plan reads the marker-bounded catalog table in
// `.claude/agents/orkestrel.md` and prints the packages by layer. The pins and compare steps run
// `pins.ts` and `compare.ts` as child commands. Exit 0 when every step passed, 1 when a step
// failed, 2 when a reading failed, 64 on usage, including `--plan --regenerate` and `--plan --fresh`.
// The script reads its flags with `parseArgs` in strict mode.
import type { ParseArgsOptionsConfig } from 'node:util'
import type { SpawnSyncReturns } from 'node:child_process'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
	copyFileSync,
	existsSync,
	lstatSync,
	readFileSync,
	mkdirSync,
	realpathSync,
	renameSync,
	rmSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { fileURLToPath } from 'node:url'
import { parseArgs, stripVTControlCharacters } from 'node:util'

/** Lists the steps of a visit in the order they run. */
export const STEPS: readonly string[] = Object.freeze([
	'pin',
	'commit',
	'overwrite',
	'verify',
	'install',
	'pins',
	'format',
	'record',
	'gates',
	'compare',
])

/** Lists the package scripts the gates step runs, in order. */
export const GATES: readonly string[] = ['format:check', 'lint:check', 'check', 'build', 'test']

/** Lists the manifest fields whose ranges ship to a consumer. */
export const RUNTIME_FIELDS: readonly string[] = ['dependencies', 'peerDependencies']

/** Lists the manifest fields whose ranges a visit re-pins. */
export const RANGE_FIELDS: readonly string[] = [...RUNTIME_FIELDS, 'devDependencies']

/** Names the agent file that carries the catalog table. */
export const CATALOG = '.claude/agents/orkestrel.md'

/**
 * Lists the texts that name the catalog step an offline overwrite skips.
 *
 * @remarks
 * The executable is the target's installed release, so a checkout's script also reads the wording an
 * earlier release prints.
 */
export const OFFLINE_NOTES: readonly string[] = [
	'the catalog reads upstream and --offline reads none',
	"'catalog' does not take --offline",
]

/** Lists the codes a host reports when a process holds a file a move or a removal reaches. */
export const HELD_CODES: readonly string[] = ['EBUSY', 'EPERM']

/**
 * Names the package whose checkout the vendored host is staged from.
 *
 * @remarks
 * The vendored host is staged from this package's checkout, so overwriting it from the host deletes
 * and replaces its own canon.
 */
export const SCAFFOLD = '@orkestrel/scaffold'

/** Matches a plain version, optionally with a prerelease. */
export const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u

/**
 * Names the extension of the running file.
 *
 * @remarks
 * The checkout runs the `.ts` sources and a built twin under `dist/agents` runs `.js` siblings.
 */
export const EXTENSION = extname(fileURLToPath(import.meta.url))

/** Holds the path of the sibling `compare` script. */
export const COMPARE = fileURLToPath(new URL(`./compare${EXTENSION}`, import.meta.url))

/** Holds the path of the sibling `pins` script. */
export const PINS = fileURLToPath(new URL(`./pins${EXTENSION}`, import.meta.url))

/** Holds the path of the sibling `receipt` script of the `orkestrel-dispatch` skill. */
export const RECEIPT = fileURLToPath(
	new URL(`../../orkestrel-dispatch/scripts/receipt${EXTENSION}`, import.meta.url),
)

/** Holds the default quiet heartbeat interval in milliseconds for a running wave step. */
export const HEARTBEAT_MS = 15_000

/** Caps captured stdout and stderr per child invocation to 64 MiB. */
export const MAX_BUFFER = 64 * 1024 * 1024

/**
 * Matches one entry of `git status --porcelain=v1 -z` output.
 *
 * @remarks
 * A rename or copy entry carries its original path as a second NUL-terminated field. The first
 * group holds a rename's new path, the second its original, and the third any other entry's path.
 */
export const DIRTY_ENTRY =
	/(?=[RC][^\0]|[^\0][RC])[^\0]{2} ([^\0]*)\0([^\0]*)(?:\0|$)|[^\0]{2} ([^\0]*)(?:\0|$)/gu

/** Holds the usage line the script prints when no mode was given. */
export const USAGE =
	'usage: wave.ts --visit [--target DIR] [--offline] [--regenerate] [--fresh] [--from STEP] [--to STEP] [--prior VERSION] [--dry-run] [--json] [--out FILE] | --plan [--catalog PATH] [--json]'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	visit: Object.freeze({ type: 'boolean' }),
	plan: Object.freeze({ type: 'boolean' }),
	target: Object.freeze({ type: 'string' }),
	offline: Object.freeze({ type: 'boolean' }),
	regenerate: Object.freeze({ type: 'boolean' }),
	fresh: Object.freeze({ type: 'boolean' }),
	from: Object.freeze({ type: 'string' }),
	to: Object.freeze({ type: 'string' }),
	prior: Object.freeze({ type: 'string' }),
	'dry-run': Object.freeze({ type: 'boolean' }),
	json: Object.freeze({ type: 'boolean' }),
	out: Object.freeze({ type: 'string' }),
	catalog: Object.freeze({ type: 'string' }),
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

/** Names the manifest fields that hold specs, including nested overrides. */
export const SPEC_FIELDS: readonly string[] = Object.freeze([
	'dependencies',
	'devDependencies',
	'peerDependencies',
	'optionalDependencies',
	'overrides',
])

/** Matches npm local prefixes and path starts, including drive-relative paths. */
export const LOCAL_SPEC_PATTERN = /^(?:file:|link:|\.|~[\\/]|[\\/]|[A-Za-z]:)/iu

/** Matches archive specs with no protocol and a tgz, tar.gz, or tar extension. */
export const ARCHIVE_SPEC_PATTERN = /^[^:]+\.(?:tgz|tar\.gz|tar)$/iu

/** Matches hosted user/repository shorthand even when its name ends in an archive extension. */
export const SHORTHAND_SPEC_PATTERN = /^[^:@%/\s.-][^:@%/\s]*\/[^:@\s/%]+$/u

/** Describes one dependency the audit read a release for. */
export interface Release {
	readonly name: string
	readonly range: string
	readonly latest: string | undefined
}

/** Describes one row of a visit's log. */
export interface StepResult {
	readonly step: string
	readonly command: string
	readonly exit: number | undefined
	readonly durationMs: number
	readonly note: string | undefined
	readonly journal?: string
	readonly superseded?: true
	readonly reused?: true
	readonly keys?: readonly string[]
}

/** Describes the exit and note a judge reads from a finished command. */
export interface Verdict {
	readonly exit: number | undefined
	readonly note: string | undefined
	readonly superseded?: true
	readonly reused?: true
	readonly keys?: readonly string[]
}

/** Describes the ranges after a re-pin and the moves that made them. */
export interface RangeMove {
	readonly ranges: Record<string, unknown>
	readonly moved: readonly string[]
}

/** Describes a manifest re-pin: the ranges it moved, raised peers included, and the peers it kept. */
export interface Rewrite {
	readonly moved: readonly string[]
	readonly kept: readonly string[]
}

/** Describes one manifest field after a re-pin: its moves and the peer messages it kept. */
export interface FieldMove {
	readonly field: string
	readonly moves: RangeMove
	readonly kept: readonly string[]
}

/** Describes the versions one `||` arm of a range admits, from `floor` up to but excluding `ceiling`. */
export interface RangeArm {
	readonly floor: readonly [number, number, number]
	readonly ceiling: readonly [number, number, number]
}

/** Describes the decision on one peer range: the range after it, its rewrite message, and whether it rose. */
export interface PeerMove {
	readonly range: string
	readonly message: string
	readonly raised: boolean
}

/** Describes the registry lookup a peer-only dependency needs: its name and the lookup bound. */
export interface PeerLookup {
	readonly name: string
	readonly bound: string
}

/** Describes the bump ruling a visit reaches. */
export interface Ruling {
	readonly distMoved: boolean | undefined
	readonly rangesMoved: boolean | undefined
	readonly ranges: readonly string[] | undefined
	readonly hits: number | undefined
}

/** Describes a finished visit. */
export interface Visit {
	readonly target: string
	readonly name: string | undefined
	readonly version: string | undefined
	readonly steps: readonly StepResult[]
	readonly ruling: Ruling
	readonly row: string
}

/** Describes the state one visit runs with. */
export interface Runner {
	readonly target: string
	readonly dry: boolean
	readonly offline: boolean
	readonly regenerate: boolean
	readonly fresh?: boolean
	readonly npm?: NpmCommand
	readonly directory: string | undefined
	readonly steps: StepResult[]
}

/** Describes the receipt the overwrite step leaves for the record step. */
export interface OverwriteReceipt {
	readonly head: string
	readonly version: string
	readonly offline: boolean
	readonly written: readonly string[]
	readonly removed: readonly string[]
}

/** Describes the paths dirtied by this visit's format step and its installed formatter version. */
export interface FormatReceipt {
	readonly paths: readonly string[]
	readonly version: string | undefined
}

/** Describes the outcome of writing a journal file. */
export interface Journal {
	readonly path?: string
	readonly failure?: string
}

/** Describes the outcome of regenerating a lock and its tree. */
export interface Regeneration {
	readonly exit: number
	readonly note: string
	readonly installed?: SpawnSyncReturns<string>
	readonly listed?: SpawnSyncReturns<string>
	readonly duration?: number
}

/** Describes how to spawn npm on this host without a shell where the CLI entry is present. */
export interface NpmCommand {
	readonly file: string
	readonly prefix: readonly string[]
	readonly shell: boolean
}

/**
 * Checks whether a value is a non-null, non-array object.
 *
 * @param value - The value to inspect.
 * @returns True if the value is an object other than null or an array; false otherwise.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Checks whether npm resolves a spec from the local host.
 *
 * @param spec - The package spec, with leading whitespace ignored.
 * @returns True if the spec names a local path or archive; false otherwise.
 */
export function matchesLocalSpec(spec: string): boolean {
	const text = spec.trimStart()
	return (
		LOCAL_SPEC_PATTERN.test(text) ||
		(ARCHIVE_SPEC_PATTERN.test(text) && !SHORTHAND_SPEC_PATTERN.test(text))
	)
}

/**
 * Collects string specs with the dotted path of each nested record member.
 *
 * @param path - The field path that prefixes each finding.
 * @param value - A string or finite, acyclic manifest record; other values contribute no specs.
 * @returns The path and spec pairs in record order.
 */
export function collectSpecs(
	path: string,
	value: unknown,
): ReadonlyArray<readonly [string, string]> {
	if (typeof value === 'string') return [[path, value]]
	if (!isRecord(value)) return []
	return Object.entries(value).flatMap(([key, child]) => collectSpecs(`${path}.${key}`, child))
}

/**
 * Finds local specs in the manifest's spec fields, including nested overrides.
 *
 * @param manifest - A finite, acyclic package manifest record.
 * @returns Each local spec's dotted field path and spec, in field and record order.
 */
export function scanLocalSpecs(
	manifest: Readonly<Record<string, unknown>>,
): ReadonlyArray<readonly [string, string]> {
	return SPEC_FIELDS.flatMap((field) =>
		collectSpecs(field, manifest[field]).filter(([, spec]) => matchesLocalSpec(spec)),
	)
}

/**
 * Removes a tree with bounded retries for transient host removal errors.
 *
 * @param path - The directory to remove; a missing path succeeds.
 * @returns Nothing after the removal succeeds.
 * @throws Thrown when removal fails after the bounded retries or the host refuses the path.
 */
export function removeTree(path: string): void {
	rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}

/**
 * Normalizes a host path to forward slashes.
 *
 * @param path - A host path.
 * @returns The same path with every backslash replaced by a slash.
 */
export function normalizeSlashes(path: string): string {
	return path.replaceAll('\\', '/')
}

/**
 * Resolves a target path and uppercases a Windows drive letter so Vitest suite lookups stay canonical.
 *
 * @param target - Directory path supplied on the CLI.
 * @returns The resolved directory path with an uppercase Windows drive letter when present.
 */
export function normalizeTargetPath(target: string): string {
	return resolve(target).replace(/^[a-z]:/u, (drive) => drive.toUpperCase())
}

/**
 * Reads the last non-empty line of a text as a JSON object.
 *
 * @param text - Text whose last line a script printed as JSON.
 * @returns The parsed object, or undefined when the last line is not a JSON object.
 */
export function parseJSONLine(text: string): Record<string, unknown> | undefined {
	const line = text
		.split(/\r\n|\n/)
		.filter((candidate) => candidate.trim() !== '')
		.at(-1)
	if (line === undefined) return undefined
	try {
		const parsed: unknown = JSON.parse(line)
		if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
			return Object.fromEntries(Object.entries(parsed))
		}
	} catch {}
	return undefined
}

/**
 * Parses a whole text as one JSON object.
 *
 * @param text - A JSON document, formatted or not, such as a manifest or `npm view --json` output.
 * @returns The parsed object, or undefined when the text is not a JSON object.
 */
export function parseJSONRecord(text: string): Record<string, unknown> | undefined {
	try {
		const parsed: unknown = JSON.parse(text)
		if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
			return Object.fromEntries(Object.entries(parsed))
		}
	} catch {}
	return undefined
}

/**
 * Reads a string member of a record.
 *
 * @param record - The record, or undefined.
 * @param key - The member name.
 * @returns The string, or undefined when the member is absent or not a string.
 */
export function readString(
	record: Readonly<Record<string, unknown>> | undefined,
	key: string,
): string | undefined {
	const value = record?.[key]
	return typeof value === 'string' ? value : undefined
}

/**
 * Resolves the npm command for this host.
 *
 * @remarks
 * The `npm-cli.js` entry beside the running Node binary spawns without a shell on every host; the
 * `npm` shim on Windows is a `.cmd` file that needs one, so that path is the fallback alone.
 *
 * @returns The file to spawn, the arguments that precede npm's own, and whether a shell is needed.
 */
export function resolveNpm(): NpmCommand {
	const cli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
	if (existsSync(cli)) return { file: process.execPath, prefix: [cli], shell: false }
	return { file: 'npm', prefix: [], shell: process.platform === 'win32' }
}

/**
 * Runs npm with the given arguments and returns the finished child.
 *
 * @param args - The npm arguments, such as `['install']`.
 * @param cwd - The working directory. Default: the current directory.
 * @returns The spawn result with `utf8` stdout and stderr.
 */
export function runNpm(args: readonly string[], cwd?: string): SpawnSyncReturns<string> {
	const npm = resolveNpm()
	return spawnSync(npm.file, [...npm.prefix, ...args], {
		encoding: 'utf8',
		windowsHide: true,
		shell: npm.shell,
		maxBuffer: 64 * 1024 * 1024,
		...(cwd === undefined ? {} : { cwd }),
	})
}

/**
 * Reads a target's package manifest.
 *
 * @param target - The target directory.
 * @returns The manifest record, or undefined when it is absent, unreadable, or not a JSON object.
 */
export function readManifest(target: string): Record<string, unknown> | undefined {
	try {
		return parseJSONRecord(readFileSync(join(target, 'package.json'), 'utf8'))
	} catch {
		return undefined
	}
}

/**
 * Reads the ranges a manifest declares in the named fields.
 *
 * @param manifest - The manifest record.
 * @param fields - The fields to read.
 * @returns Each string range keyed by `field name`.
 */
export function readRanges(
	manifest: Record<string, unknown>,
	fields: readonly string[],
): ReadonlyMap<string, string> {
	return new Map(
		fields.flatMap((field) => {
			const block = manifest[field]
			if (typeof block !== 'object' || block === null) return []
			return Object.entries(block).flatMap(([name, range]) =>
				typeof range === 'string' ? [[`${field} ${name}`, range] as const] : [],
			)
		}),
	)
}

/**
 * Lists how the final ranges differ from the published ones.
 *
 * @param published - The ranges the published manifest declares.
 * @param final - The ranges the target declares now.
 * @returns One message per range added, removed, or changed, sorted by key.
 */
export function compareRanges(
	published: ReadonlyMap<string, string>,
	final: ReadonlyMap<string, string>,
): readonly string[] {
	const names = [...new Set([...published.keys(), ...final.keys()])].sort()
	return names.flatMap((name) => {
		const before = published.get(name)
		const after = final.get(name)
		if (before === after) return []
		if (before === undefined) return [`${name} ${String(after)} added`]
		if (after === undefined) return [`${name} ${before} removed`]
		return [`${name} ${before} -> ${after}`]
	})
}

/**
 * Resolves the scaffold executable a target runs.
 *
 * @param target - The target directory.
 * @returns Node and the installed scaffold entry, else Node and the target's own built entry when
 * its manifest names @orkestrel/scaffold, else none.
 */
export function resolveScaffold(target: string): readonly string[] {
	const installed = join(target, 'node_modules', '@orkestrel', 'scaffold', 'dist', 'bin', 'main.js')
	if (existsSync(installed)) return [process.execPath, installed]
	const own = join(target, 'dist', 'bin', 'main.js')
	if (readString(readManifest(target), 'name') === SCAFFOLD && existsSync(own))
		return [process.execPath, own]
	return []
}

/**
 * Reads the release readings out of an audit's standard output.
 *
 * @param text - The audit's standard output, whose last line is the JSON envelope.
 * @returns One release per reading that names a dependency and its range, or undefined when the
 * envelope carries no `releases` list.
 */
export function readReleases(text: string): readonly Release[] | undefined {
	const releases = parseJSONLine(text)?.releases
	if (!Array.isArray(releases)) return undefined
	return releases.flatMap((entry) => {
		if (typeof entry !== 'object' || entry === null) return []
		const record = Object.fromEntries(Object.entries(entry))
		const name = readString(record, 'name')
		const range = readString(record, 'range')
		if (name === undefined || range === undefined) return []
		return [{ name, range, latest: readString(record, 'latest') }]
	})
}

/**
 * Renders a command as the line a step row carries.
 *
 * @param file - The executable.
 * @param args - Its arguments.
 * @returns The command line, naming the running Node binary as `node`.
 */
export function renderCommand(file: string, args: readonly string[]): string {
	return [file === process.execPath ? 'node' : file, ...args].join(' ')
}

/**
 * Names why a finished command failed.
 *
 * @remarks
 * A JSON verb writes its refusal envelope or its partial-run note on stdout, so the stderr tail
 * alone reads empty for exactly the failures the operator needs named.
 *
 * @param result - The finished command.
 * @returns Nothing for exit 0; else the `code: message` envelope, the `note`, or the last stderr lines.
 */
export function describeFailure(result: SpawnSyncReturns<string>): string | undefined {
	if (result.status === 0) return undefined
	const value = parseJSONLine(result.stdout)
	const error = value?.error
	if (typeof error === 'object' && error !== null && !Array.isArray(error)) {
		const envelope = Object.fromEntries(Object.entries(error))
		const code = readString(envelope, 'code')
		const message = readString(envelope, 'message')
		if (code !== undefined && message !== undefined) return `${code}: ${message}`
	}
	const note = readString(value, 'note')
	if (note !== undefined) return note
	return result.stderr
		.split(/\r\n|\n/)
		.filter((line) => line.trim() !== '')
		.slice(-3)
		.join(' | ')
}

/**
 * Reads the verdict of a finished command by its exit alone.
 *
 * @param result - The finished command.
 * @returns The exit and the failure note.
 */
export function readVerdict(result: SpawnSyncReturns<string>): Verdict {
	return { exit: result.status ?? undefined, note: describeFailure(result) }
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

/** Runs one step child asynchronously while streaming sanitized stderr lines live to `stderr`. */
export class WaveStepProcess {
	readonly #step: string
	readonly #file: string
	readonly #args: readonly string[]
	readonly #cwd: string
	readonly #shell: boolean
	readonly #input: string | undefined
	readonly #started = Date.now()
	readonly #stderrDecoder = new StringDecoder('utf8')
	readonly #stdoutChunks: Buffer[] = []
	readonly #stderrChunks: Buffer[] = []
	#stdoutBytes = 0
	#stderrBytes = 0
	#bytes = 0
	#partial = ''
	#overflow = false
	#lastActivityAt = Date.now()
	#timer: ReturnType<typeof setInterval> | undefined
	#finalized = false

	constructor(
		step: string,
		file: string,
		args: readonly string[],
		cwd: string,
		shell: boolean,
		input?: string,
	) {
		this.#step = step
		this.#file = file
		this.#args = args
		this.#cwd = cwd
		this.#shell = shell
		this.#input = input
	}

	/** Executes the child command and returns a `SpawnSyncReturns<string>`-compatible outcome. */
	run(): Promise<SpawnSyncReturns<string>> {
		return new Promise((resolveRun) => {
			try {
				const child = spawn(this.#file, [...this.#args], {
					cwd: this.#cwd,
					windowsHide: true,
					shell: this.#shell,
					stdio: [this.#input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
				})
				if (this.#input !== undefined && child.stdin !== null) {
					child.stdin.on('error', () => undefined)
					child.stdin.end(this.#input)
				}
				const timer = setInterval(() => {
					this.#pulse()
				}, HEARTBEAT_MS)
				timer.unref()
				this.#timer = timer
				child.stdout?.on('data', (chunk: Buffer) => {
					this.#bytes += chunk.length
					this.#lastActivityAt = Date.now()
					if (this.#stdoutBytes + chunk.length > MAX_BUFFER) {
						this.#overflow = true
						child.kill()
						return
					}
					this.#stdoutBytes += chunk.length
					this.#stdoutChunks.push(chunk)
				})
				child.stderr?.on('data', (chunk: Buffer) => {
					this.#bytes += chunk.length
					this.#lastActivityAt = Date.now()
					if (this.#stderrBytes + chunk.length > MAX_BUFFER) {
						this.#overflow = true
						child.kill()
						return
					}
					this.#stderrBytes += chunk.length
					this.#stderrChunks.push(chunk)
					this.#forwardStderr(this.#stderrDecoder.write(chunk), false)
				})
				child.once('error', (error) => {
					this.#finalize(child.pid ?? 0, null, null, error, resolveRun)
				})
				child.once('close', (code, signal) => {
					this.#finalize(
						child.pid ?? 0,
						code,
						signal,
						this.#overflow ? new Error('spawn ENOBUFS') : undefined,
						resolveRun,
					)
				})
			} catch (error) {
				const normalized = error instanceof Error ? error : new Error(String(error))
				this.#finalize(0, null, null, normalized, resolveRun)
			}
		})
	}

	#forwardStderr(text: string, final: boolean): void {
		const combined = `${this.#partial}${text}`
		const parts = combined.split(/\r\n|\n|\r/u)
		const tail = final ? '' : (parts.pop() ?? '')
		this.#partial = tail.length > 65_536 ? tail.slice(-65_536) : tail
		for (const raw of parts) {
			const clean = sanitizeStreamLine(raw)
			if (clean !== '') process.stderr.write(`wave: [${this.#step}] ${clean}\n`)
		}
	}

	#pulse(): void {
		if (this.#finalized) return
		const now = Date.now()
		if (now - this.#lastActivityAt < HEARTBEAT_MS) return
		this.#lastActivityAt = now
		const seconds = Math.round((now - this.#started) / 1000)
		process.stderr.write(
			`wave: [${this.#step}] quiet ${String(seconds)}s bytes=${String(this.#bytes)}\n`,
		)
	}

	#finalize(
		pid: number,
		status: number | null,
		signal: NodeJS.Signals | null,
		error: Error | undefined,
		resolveRun: (result: SpawnSyncReturns<string>) => void,
	): void {
		if (this.#finalized) return
		this.#finalized = true
		if (this.#timer !== undefined) {
			clearInterval(this.#timer)
			this.#timer = undefined
		}
		this.#forwardStderr(this.#stderrDecoder.end(), true)
		const stdout = Buffer.concat(this.#stdoutChunks).toString('utf8')
		const stderr = Buffer.concat(this.#stderrChunks).toString('utf8')
		resolveRun({
			pid,
			output: [null, stdout, stderr],
			stdout,
			stderr,
			status,
			signal,
			...(error === undefined ? {} : { error }),
		})
	}
}

/**
 * Runs a command as one step of the visit and logs its row.
 *
 * @remarks
 * A judge reads the finished command and answers the exit and note its one log entry carries, so no
 * entry is amended after it is appended.
 *
 * @param runner - The visit's state.
 * @param step - The step's name.
 * @param file - The executable.
 * @param args - Its arguments.
 * @param cwd - The working directory.
 * @param judge - Reads the exit and note from the result. Default: {@link readVerdict}.
 * @param input - Standard input for the command. Default: none.
 * @returns The finished command, or undefined under --dry-run.
 */
export async function runStep(
	runner: Runner,
	step: string,
	file: string,
	args: readonly string[],
	cwd: string,
	judge: (result: SpawnSyncReturns<string>) => Verdict = readVerdict,
	input?: string,
): Promise<SpawnSyncReturns<string> | undefined> {
	const command = renderCommand(file, args)
	if (runner.dry) {
		runner.steps.push({ step, command, exit: undefined, durationMs: 0, note: 'dry run' })
		return undefined
	}
	console.error(`wave: [${step}] start ${command}`)
	const started = Date.now()
	const result = await new WaveStepProcess(step, file, args, cwd, false, input).run()
	const durationMs = Date.now() - started
	const verdict = judge(result)
	console.error(
		`wave: [${step}] exit=${verdict.exit === undefined ? 'none' : String(verdict.exit)} durationMs=${String(durationMs)}`,
	)
	if (verdict.exit !== undefined && verdict.exit !== 0 && result.stderr.trim() === '') {
		const raw = result.stdout
			.split(/\r\n|\n/u)
			.map((line) => sanitizeStreamLine(line))
			.filter((line) => line !== '')
			.slice(-20)
		for (const line of raw) console.error(`wave: [${step}]   ${line}`)
	}
	appendResult(runner, step, command, result, durationMs, verdict)
	return result
}

/**
 * Judges the pin step's audit.
 *
 * @remarks
 * The audit exits 1 on the drift the pin step exists to close, so its exit is a reading here.
 *
 * @param result - The audit.
 * @returns Exit 0 with the reading count when the audit printed releases and exited 0 or 1; else a
 * failing exit with the reason.
 */
export function judgePin(result: SpawnSyncReturns<string>): Verdict {
	const releases = readReleases(result.stdout)
	if (releases === undefined || (result.status !== 0 && result.status !== 1)) {
		return {
			exit: result.status === null || result.status === 0 ? 2 : result.status,
			note:
				releases === undefined ? 'the audit printed no releases envelope' : describeFailure(result),
		}
	}
	return { exit: 0, note: `${releases.length} release reading(s)` }
}

/**
 * Judges the overwrite command.
 *
 * @param result - The overwrite.
 * @param offline - If `true`, an exit of 1 whose note names the skipped catalog step passes; if
 * `false`, the exit alone decides.
 * @returns The verdict.
 */
export function judgeOverwrite(result: SpawnSyncReturns<string>, offline: boolean): Verdict {
	if (!offline || result.status !== 1) return readVerdict(result)
	const note = readString(parseJSONLine(result.stdout), 'note')
	return note !== undefined && OFFLINE_NOTES.some((text) => note.includes(text))
		? { exit: 0, note: 'offline overwrite skipped the catalog step by design' }
		: { exit: 1, note: describeFailure(result) }
}

/**
 * Judges the verify step's audit.
 *
 * @remarks
 * The audit reads the canonical sources of scaffold's own checkout as foreign paths and exits 1.
 *
 * @param result - The audit.
 * @param own - If `true`, the target is scaffold's own checkout and an exit of 1 passes; if `false`,
 * the exit alone decides.
 * @returns The verdict; an audit that printed no releases envelope fails.
 */
export function judgeVerify(result: SpawnSyncReturns<string>, own: boolean): Verdict {
	if (readReleases(result.stdout) === undefined) {
		return {
			exit: result.status === null || result.status === 0 ? 2 : result.status,
			note: 'the audit printed no releases envelope',
		}
	}
	return own && result.status === 1
		? { exit: 0, note: 'foreign-path findings are expected on the scaffold checkout' }
		: readVerdict(result)
}

/**
 * Runs npm as one step of the visit and logs its row.
 *
 * @param runner - The visit's state.
 * @param step - The step's name.
 * @param args - The npm arguments.
 * @param judge - Reads the exit and note from the result. Default: {@link readVerdict}.
 * @returns The finished command, or undefined under --dry-run.
 */
export async function runNpmStep(
	runner: Runner,
	step: string,
	args: readonly string[],
	judge: (result: SpawnSyncReturns<string>) => Verdict = readVerdict,
): Promise<SpawnSyncReturns<string> | undefined> {
	const command = `npm ${args.join(' ')}`
	if (runner.dry) {
		runner.steps.push({
			step,
			command,
			exit: undefined,
			durationMs: 0,
			note:
				runner.regenerate && args[0] === 'install'
					? 'dry run (regenerates on ERESOLVE)'
					: runner.fresh === true && step === 'gates' && args[1] !== 'build'
						? 'dry run (fresh)'
						: 'dry run',
		})
		return undefined
	}
	console.error(`wave: [${step}] start ${command}`)
	const started = Date.now()
	const npm = runner.npm ?? resolveNpm()
	const result = await new WaveStepProcess(
		step,
		npm.file,
		[...npm.prefix, ...args],
		runner.target,
		npm.shell,
	).run()
	const durationMs = Date.now() - started
	const verdict = judge(result)
	console.error(
		`wave: [${step}] exit=${verdict.exit === undefined ? 'none' : String(verdict.exit)} durationMs=${String(durationMs)}`,
	)
	if (verdict.exit !== undefined && verdict.exit !== 0 && result.stderr.trim() === '') {
		const raw = result.stdout
			.split(/\r\n|\n/u)
			.map((line) => sanitizeStreamLine(line))
			.filter((line) => line !== '')
			.slice(-20)
		for (const line of raw) console.error(`wave: [${step}]   ${line}`)
	}
	appendResult(runner, step, command, result, durationMs, verdict)
	return result
}

/**
 * Reads a `--out` JSON sidecar report from `receipt` after validating path containment.
 *
 * @param sidecarPath - The sidecar JSON file path.
 * @param target - Optional target root directory to validate physical containment against.
 * @returns The parsed report record, or a refusal error message when containment or reading failed.
 */
export function readGateReport(
	sidecarPath: string,
	target?: string,
): { readonly report?: Readonly<Record<string, unknown>>; readonly error?: string } {
	try {
		if (target !== undefined) validateWavePath(target, sidecarPath)
		if (!existsSync(sidecarPath)) return {}
		const report = parseJSONRecord(readFileSync(sidecarPath, 'utf8'))
		return report === undefined ? {} : { report }
	} catch (error) {
		return { error: String(error) }
	}
}

/**
 * Reads the verdict and receipt metadata from a finished `receipt` child and its sidecar report.
 *
 * @param result - The finished `receipt` child command.
 * @param sidecarPath - The `--out` JSON sidecar path written by `receipt`.
 * @param target - Optional target directory root to re-verify physical containment before reading.
 * @returns The verdict carrying `reused`, stored leaf `keys`, and provenance `note` when a full receipt hit occurred.
 */
export function readGateVerdict(
	result: SpawnSyncReturns<string>,
	sidecarPath: string,
	target?: string,
): Verdict {
	const base = readVerdict(result)
	const { report, error } = readGateReport(sidecarPath, target)
	if (error !== undefined) return { exit: 1, note: error }
	if (report === undefined) return base
	const segments = Array.isArray(report.segments) ? report.segments : []
	if (result.status === 0 && report.reused === true) {
		const topKey = readString(report, 'key')
		const topCommit = readString(report, 'commit')
		const topDirty = report.dirty === true
		const rawLeaves =
			segments.length === 0
				? topKey === undefined
					? []
					: [{ key: topKey, commit: topCommit, dirty: topDirty }]
				: segments.flatMap((entry) => {
						if (!isRecord(entry) || entry.outcome !== 'hit') return []
						const key = readString(entry, 'key')
						if (key === undefined) return []
						const receipt = isRecord(entry.receipt) ? entry.receipt : undefined
						return [
							{
								key,
								commit: receipt === undefined ? topCommit : readString(receipt, 'commit'),
								dirty: receipt === undefined ? topDirty : receipt.dirty === true,
							},
						]
					})
		const leaves = rawLeaves.map((leaf) => ({
			key: leaf.key,
			label: leaf.dirty ? 'dirty' : leaf.commit === undefined ? 'none' : leaf.commit.slice(0, 12),
		}))
		const [first] = leaves
		if (first !== undefined) {
			const keys = leaves.map((leaf) => leaf.key)
			const labels = [...new Set(leaves.map((leaf) => leaf.label))]
			const note =
				keys.length === 1
					? `reused receipt ${first.key.slice(0, 12)} (commit ${first.label})`
					: labels.length === 1
						? `reused ${String(keys.length)} receipts (commit ${labels[0] ?? 'none'})`
						: `reused ${String(keys.length)} receipts (commits ${labels.join(', ')})`
			return { exit: 0, note, reused: true, keys }
		}
	}
	if (segments.length > 1) {
		const hits = segments.filter((entry) => isRecord(entry) && entry.outcome === 'hit').length
		if (hits > 0) {
			const partial = `reused ${String(hits)}/${String(segments.length)} segments`
			if (result.status === 0) return { exit: 0, note: partial }
			const note = [base.note, partial]
				.filter((part) => part !== undefined && part !== '')
				.join('; ')
			return { exit: base.exit, note }
		}
	}
	return base
}

/**
 * Runs one quality gate directly or through the sibling `receipt` script.
 *
 * @param runner - The visit's state.
 * @param gate - The package script name from {@link GATES}.
 * @returns The finished command, or undefined under `--dry-run` or path validation refusal.
 */
export async function runGate(
	runner: Runner,
	gate: string,
): Promise<SpawnSyncReturns<string> | undefined> {
	if (gate === 'build' || runner.dry || runner.directory === undefined) {
		return runNpmStep(runner, 'gates', ['run', gate])
	}
	const npm = runner.npm ?? resolveNpm()
	if (npm.shell === true) {
		return runNpmStep(runner, 'gates', ['run', gate])
	}
	const command = `npm run ${gate}`
	const safeGate = gate.replace(/[^A-Za-z0-9._-]/gu, '-')
	const receiptsDirectory = join(runner.directory, '.receipts')
	const sidecarPath = join(receiptsDirectory, `${safeGate}.json`)
	try {
		validateWavePath(runner.target, sidecarPath)
		mkdirSync(receiptsDirectory, { recursive: true })
		validateWavePath(runner.target, sidecarPath)
		rmSync(sidecarPath, { force: true })
	} catch (error) {
		appendStep(runner, 'gates', command, String(error), 1)
		return undefined
	}
	const args = [
		RECEIPT,
		...(runner.fresh === true ? ['--fresh'] : []),
		'--out',
		sidecarPath,
		'--',
		npm.file,
		...npm.prefix,
		'run',
		gate,
	]
	console.error(`wave: [gates] start ${command}`)
	const started = Date.now()
	const result = await new WaveStepProcess(
		'gates',
		process.execPath,
		args,
		runner.target,
		false,
	).run()
	const durationMs = Date.now() - started
	const verdict = readGateVerdict(result, sidecarPath, runner.target)
	console.error(
		`wave: [gates] exit=${verdict.exit === undefined ? 'none' : String(verdict.exit)} durationMs=${String(durationMs)}`,
	)
	if (verdict.exit !== undefined && verdict.exit !== 0 && result.stderr.trim() === '') {
		const raw = result.stdout
			.split(/\r\n|\n/u)
			.map((line) => sanitizeStreamLine(line))
			.filter((line) => line !== '')
			.slice(-20)
		for (const line of raw) console.error(`wave: [gates]   ${line}`)
	}
	appendResult(runner, 'gates', command, result, durationMs, verdict)
	return result
}

/**
 * Writes one step's full output to the visit's journal directory.
 *
 * @param runner - The visit's state.
 * @param step - The step's name.
 * @param command - The command line.
 * @param exit - The exit code.
 * @param stdout - The standard output.
 * @param stderr - The standard error.
 * @returns The journal path, the failure that stopped the write, or neither when the visit keeps no
 * journal.
 */
export function writeJournal(
	runner: Runner,
	step: string,
	command: string,
	exit: number | undefined,
	stdout: string,
	stderr: string,
): Journal {
	if (runner.directory === undefined) return {}
	const path = join(
		runner.directory,
		`${String(runner.steps.length + 1).padStart(2, '0')}-${step}.log`,
	)
	try {
		validateWavePath(runner.target, path)
		mkdirSync(runner.directory, { recursive: true })
		validateWavePath(runner.target, path)
		writeFileSync(
			path,
			`command: ${command}\nexit: ${String(exit)}\nstdout:\n${stdout}\nstderr:\n${stderr}\n`,
		)
		return { path }
	} catch (error) {
		return { failure: `journal failed: ${path}: ${String(error)}` }
	}
}

/**
 * Appends a finished command's row to the visit's log.
 *
 * @param runner - The visit's state.
 * @param step - The step's name.
 * @param command - The command line.
 * @param result - The finished command.
 * @param durationMs - How long it ran.
 * @param verdict - The exit and note to record; a journal failure turns the exit into 1.
 * @returns Nothing after the row is appended.
 */
export function appendResult(
	runner: Runner,
	step: string,
	command: string,
	result: SpawnSyncReturns<string>,
	durationMs: number,
	verdict: Verdict,
): void {
	const journal = writeJournal(
		runner,
		step,
		command,
		result.status ?? undefined,
		result.stdout ?? '',
		result.stderr ?? '',
	)
	runner.steps.push({
		step,
		command,
		durationMs,
		...(journal.path === undefined ? {} : { journal: journal.path }),
		...(journal.failure === undefined
			? verdict
			: {
					exit: 1,
					note: [verdict.note, journal.failure].filter((value) => value !== undefined).join('; '),
				}),
	})
}

/**
 * Appends a row for a step the script ran itself.
 *
 * @param runner - The visit's state.
 * @param step - The step's name.
 * @param command - The label the row carries as its command.
 * @param note - What the step found or did.
 * @param exit - The exit the row records. Default: 0.
 * @returns Nothing after the row is appended.
 */
export function appendStep(
	runner: Runner,
	step: string,
	command: string,
	note: string,
	exit = 0,
): void {
	const journal = runner.dry ? {} : writeJournal(runner, step, command, exit, note, '')
	runner.steps.push({
		step,
		command,
		exit: runner.dry ? undefined : journal.failure === undefined ? exit : 1,
		durationMs: 0,
		note: journal.failure === undefined ? note : `${note}; ${journal.failure}`,
		...(journal.path === undefined ? {} : { journal: journal.path }),
	})
}

/**
 * Checks whether a visit's log holds a failure.
 *
 * @remarks
 * The one predicate the visit's steps and the script's exit code share. A superseded row, a row with
 * no exit (a dry run), a compare row, and a pins row that exited 0 or 3 are readings, not failures; a
 * pins row that exited otherwise (a refused sweep) is a failure.
 *
 * @param steps - The rows logged so far.
 * @returns True if a row exited nonzero, was not superseded, and is not a compare row or a pins row
 * that exited 3; false otherwise.
 */
export function failed(steps: readonly StepResult[]): boolean {
	return steps.some(
		(entry) =>
			entry.superseded !== true &&
			entry.exit !== undefined &&
			entry.exit !== 0 &&
			entry.step !== 'compare' &&
			!(entry.step === 'pins' && entry.exit === 3),
	)
}

/**
 * Reads the resolution conflict an install reported.
 *
 * @param result - The finished install.
 * @returns The conflict line npm printed, a generic reason when it printed none, or undefined when
 * the install did not fail with ERESOLVE.
 */
export function extractConflict(result: SpawnSyncReturns<string>): string | undefined {
	const output = `${result.stdout}\n${result.stderr}`
	if (!/\bcode ERESOLVE\b/u.test(output)) return undefined
	const lines = output.split(/\r\n|\n/)
	return (
		(
			lines.find((line) => line.includes('Conflicting peer dependency:')) ??
			lines.find((line) => line.includes('Could not resolve dependency:'))
		)?.replace(/^npm (?:error|ERR!)\s*/u, '') ?? 'the install could not move a locked peer'
	)
}

/**
 * Runs the install and regenerates the lock when asked and the install cannot resolve.
 *
 * @param runner - The visit's state.
 * @param step - The step the rows belong to.
 * @returns Nothing after the rows are appended.
 */
export async function runInstall(runner: Runner, step: string): Promise<void> {
	// npm can unlink a node_modules junction before reporting its resolution failure.
	if (
		!runner.dry &&
		runner.regenerate &&
		existsSync(join(runner.target, 'node_modules')) &&
		lstatSync(join(runner.target, 'node_modules')).isSymbolicLink()
	) {
		appendStep(
			runner,
			step,
			'regenerate lock and modules',
			'ERESOLVE; regeneration refused: node_modules is a link',
			1,
		)
		return
	}
	const installed = await runNpmStep(runner, step, ['install'], (result) => {
		const conflict = extractConflict(result)
		return conflict === undefined || result.status === 0
			? readVerdict(result)
			: {
					exit: result.status ?? 1,
					note: `ERESOLVE (${conflict}): pass --regenerate and resume with --from ${step} to replace package-lock.json and node_modules from the manifest`,
					...(runner.regenerate ? { superseded: true } : {}),
				}
	})
	if (
		installed !== undefined &&
		installed.status !== 0 &&
		extractConflict(installed) !== undefined &&
		runner.regenerate
	)
		await regenerateLock(runner, step, installed)
}

/**
 * Refuses a manifest that holds local dependency specs.
 *
 * @param runner - The visit's state.
 * @param step - The step that refuses.
 * @returns True if a failing row was appended; false when the manifest holds none.
 */
export function refuseLocalSpecs(runner: Runner, step: string): boolean {
	const specs = scanLocalSpecs(readManifest(runner.target) ?? {})
	if (specs.length === 0) return false
	appendStep(
		runner,
		step,
		'scan manifest specs',
		`local dependency specs: ${specs.map(([path, spec]) => `${path}: ${spec}`).join(', ')}; restore the pins first`,
		1,
	)
	return true
}

/**
 * Names why the lock must not be regenerated.
 *
 * @param runner - The visit's state.
 * @returns The first refusal, or undefined when the lock is tracked and clean, the manifest holds no
 * local spec or workspace, `tmp/units/wave` crosses no link inside the target, `tmp/` is ignored,
 * and the target is its work tree's root.
 */
export async function readRegenerationRefusal(runner: Runner): Promise<string | undefined> {
	if (
		(
			await runStep(
				runner,
				'regenerate',
				'git',
				['ls-files', '--error-unmatch', 'package-lock.json'],
				runner.target,
			)
		)?.status !== 0
	)
		return 'package-lock.json is untracked'
	const status = await runStep(
		runner,
		'regenerate',
		'git',
		['status', '--porcelain', '--', 'package-lock.json'],
		runner.target,
	)
	if (status?.status !== 0 || status.stdout.trim() !== '')
		return 'package-lock.json carries uncommitted changes'
	const manifest = readManifest(runner.target)
	const specs = scanLocalSpecs(manifest ?? {})
	if (specs.length > 0)
		return `local dependency specs: ${specs.map(([path, spec]) => `${path}: ${spec}`).join(', ')}`
	if (manifest !== undefined && 'workspaces' in manifest) return 'the manifest declares workspaces'
	// Git refuses a pathspec beyond a link with exit 128, which reads as an unignored `tmp/`.
	try {
		validateWavePath(runner.target, join(runner.target, 'tmp', 'units', 'wave'))
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
	}
	if (
		(
			await runStep(
				runner,
				'regenerate',
				'git',
				['check-ignore', '-q', 'tmp/units/wave/probe'],
				runner.target,
			)
		)?.status !== 0
	)
		return 'tmp/ is not git-ignored'
	const root = await runStep(
		runner,
		'regenerate',
		'git',
		['rev-parse', '--show-toplevel'],
		runner.target,
	)
	if (
		root?.status !== 0 ||
		normalizeSlashes(resolve(root.stdout.trim())) !== normalizeSlashes(resolve(runner.target))
	)
		return 'the target is not the root of its work tree'
	return undefined
}

/**
 * Extracts the code that names a held file from a thrown value.
 *
 * @param error - The thrown value.
 * @returns The code when {@link HELD_CODES} lists it, else undefined.
 */
export function extractHeldCode(error: unknown): string | undefined {
	return isRecord(error) && typeof error.code === 'string' && HELD_CODES.includes(error.code)
		? error.code
		: undefined
}

/**
 * Renames a directory, retrying while the host holds it.
 *
 * @param source - The directory to move.
 * @param target - Its new path.
 * @param attempt - The retries spent so far. Default: 0.
 * @returns Nothing after the rename.
 * @throws Thrown when the rename fails for another reason or after the retries.
 */
export function moveModules(source: string, target: string, attempt = 0): void {
	try {
		renameSync(source, target)
	} catch (error) {
		if (extractHeldCode(error) === undefined || attempt >= 9) throw error
		Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
		moveModules(source, target, attempt + 1)
	}
}

/**
 * Regenerates the lock and the installed tree from the manifest.
 *
 * @param runner - The visit's state.
 * @param step - The step the rows belong to.
 * @param conflict - The install that failed with ERESOLVE.
 * @returns Nothing after the rows are appended; a failed regeneration restores the tree and lock.
 */
export async function regenerateLock(
	runner: Runner,
	step: string,
	conflict: SpawnSyncReturns<string>,
): Promise<void> {
	const refusal = await readRegenerationRefusal(runner)
	if (refusal !== undefined || runner.directory === undefined) {
		appendStep(
			runner,
			step,
			'regenerate lock and modules',
			`ERESOLVE; regeneration refused: ${refusal ?? 'tmp/ is not git-ignored'}`,
			1,
		)
		return
	}
	const lock = join(runner.target, 'package-lock.json')
	const modules = join(runner.target, 'node_modules')
	const backup = join(runner.directory, 'package-lock.before.json')
	const moved = join(runner.directory, 'node_modules.before')
	const manifest = readFileSync(join(runner.target, 'package.json'))
	const before = createHash('sha256').update(readFileSync(lock)).digest('hex')
	try {
		for (const path of [backup, moved, lock, modules]) validateWavePath(runner.target, path)
		mkdirSync(runner.directory, { recursive: true })
		for (const path of [backup, moved, lock, modules]) validateWavePath(runner.target, path)
		copyFileSync(lock, backup)
		moveModules(modules, moved)
	} catch (error) {
		appendStep(
			runner,
			step,
			'regenerate lock and modules',
			`ERESOLVE; regeneration refused: ${isRecord(error) ? String(error.code) : ''} in use; stop the processes that hold it; ${String(error)}`,
			1,
		)
		return
	}
	const result = regenerateTree(runner.target, manifest, before)
	const restored = result.exit === 0 ? undefined : restoreLock(runner.target, moved, backup, before)
	const cleanup = result.exit === 0 ? discardBackup(runner.target, moved, backup) : undefined
	const names = [
		...new Set(
			[
				...`${conflict.stdout}\n${conflict.stderr}`.matchAll(
					/(?:node_modules\/)((?:@[^/\s]+\/)?[^/\s]+)/gu,
				),
			].flatMap((match) => (match[1] === undefined ? [] : [match[1]])),
		),
	]
	const versions =
		result.exit === 0
			? names
					.map(
						(name) =>
							`${name}@${readString(readManifest(join(modules, name)), 'version') ?? 'absent'}`,
					)
					.join(', ')
			: undefined
	appendStep(
		runner,
		step,
		'regenerate lock and modules',
		[
			result.note,
			restored,
			versions === undefined ? undefined : `installed ${versions}`,
			cleanup?.note,
		]
			.filter((value) => value !== undefined)
			.join('; '),
		cleanup?.exit ?? result.exit,
	)
	if (result.installed !== undefined)
		appendResult(
			runner,
			step,
			'npm install (regenerated)',
			result.installed,
			result.duration ?? 0,
			readVerdict(result.installed),
		)
	if (result.listed !== undefined)
		appendResult(runner, step, 'npm ls --all --json', result.listed, 0, readVerdict(result.listed))
}

/**
 * Installs from a manifest with no lock and proves the tree.
 *
 * @remarks
 * Journal writes and backup disposal cannot enter the transaction's rollback boundary.
 *
 * @param target - The target directory.
 * @param manifest - The manifest bytes before the install.
 * @param before - The SHA-256 of the lock before.
 * @returns Exit 0 when the install, the tree listing, and the unchanged manifest prove it; else exit 1.
 */
export function regenerateTree(target: string, manifest: Buffer, before: string): Regeneration {
	const lock = join(target, 'package-lock.json')
	try {
		unlinkSync(lock)
		const started = Date.now()
		const installed = runNpm(['install'], target)
		const duration = Date.now() - started
		const listed = installed.status === 0 ? runNpm(['ls', '--all', '--json'], target) : undefined
		const unchanged = manifest.equals(readFileSync(join(target, 'package.json')))
		const proved = installed.status === 0 && existsSync(lock) && listed?.status === 0 && unchanged
		const after = existsSync(lock)
			? createHash('sha256').update(readFileSync(lock)).digest('hex')
			: 'absent'
		return {
			exit: proved ? 0 : 1,
			note: `${proved ? '' : 'ERESOLVE; '}lock SHA-256 ${before} -> ${after}${unchanged ? '' : '; manifest bytes changed'}`,
			installed,
			...(listed === undefined ? {} : { listed }),
			duration,
		}
	} catch (error) {
		return { exit: 1, note: `ERESOLVE; ${String(error)}` }
	}
}

/**
 * Discards the backups after a proved regeneration.
 *
 * @param target - The target directory.
 * @param moved - The moved previous tree.
 * @param backup - The saved lock.
 * @returns Exit 0 and no note on success, else the verdict {@link judgeCleanup} reaches.
 */
export function discardBackup(target: string, moved: string, backup: string): Verdict {
	try {
		for (const path of [moved, backup, join(target, 'node_modules')]) validateWavePath(target, path)
	} catch (error) {
		return judgeCleanup(error, false, backup, moved)
	}
	try {
		removeTree(moved)
		return { exit: 0, note: undefined }
	} catch (error) {
		return judgeCleanup(error, true, backup, moved)
	}
}

/**
 * Judges a cleanup that failed after a proved regeneration.
 *
 * @remarks
 * The proved installation reads nothing from the moved tree, so a file a process holds there stops
 * neither the step nor the visit.
 *
 * @param failure - The thrown value.
 * @param removing - If `true`, the removal threw and a held file's code passes; if `false`, the path
 * validation threw and every value fails.
 * @param backup - The saved lock.
 * @param moved - The moved previous tree.
 * @returns Exit 0 with a note that names the code for a held file, else exit 1; each note names both
 * backup paths.
 */
export function judgeCleanup(
	failure: unknown,
	removing: boolean,
	backup: string,
	moved: string,
): Verdict {
	const code = removing ? extractHeldCode(failure) : undefined
	return code === undefined
		? {
				exit: 1,
				note: `backup cleanup failed: ${String(failure)}; proved installation retained; backups: ${backup}; ${moved}`,
			}
		: {
				exit: 0,
				note: `proved installation retained; a held file stopped backup cleanup (${code}): ${String(failure)}; backups: ${backup}; ${moved}`,
			}
}

/**
 * Restores the previous tree and lock after a failed regeneration.
 *
 * @param target - The target directory.
 * @param moved - The moved previous tree.
 * @param backup - The saved lock.
 * @param before - The SHA-256 the saved lock must still have.
 * @returns `tree and lock restored`, else the failure with the backup paths kept.
 */
export function restoreLock(target: string, moved: string, backup: string, before: string): string {
	try {
		for (const path of [
			moved,
			backup,
			join(target, 'node_modules'),
			join(target, 'package-lock.json'),
		])
			validateWavePath(target, path)
		if (!lstatSync(moved).isDirectory() || !lstatSync(backup).isFile())
			throw new Error('no recoverable backup')
		const saved = readFileSync(backup)
		if (createHash('sha256').update(saved).digest('hex') !== before)
			throw new Error('backup lock digest changed')
		removeTree(join(target, 'node_modules'))
		moveModules(moved, join(target, 'node_modules'))
		writeFileSync(join(target, 'package-lock.json'), saved)
		return 'tree and lock restored'
	} catch (error) {
		return `rollback failed: ${String(error)}; backups: ${backup}; ${moved}`
	}
}

/**
 * Checks that a destination stays inside the target and crosses no link.
 *
 * @param target - The target directory.
 * @param destination - The path to write or remove.
 * @returns Nothing when the path is safe.
 * @throws Thrown when the path resolves outside the target, an ancestor is a link or not a
 * directory, or an ancestor's real location leaves the target's.
 */
export function validateWavePath(target: string, destination: string): void {
	const root = resolve(target)
	const path = resolve(destination)
	const location = relative(root, path)
	if (location === '..' || location.startsWith(`..${sep}`) || isAbsolute(location))
		throw new Error(`unsafe wave path: ${path} resolves outside ${root}`)
	const physical = realpathSync(root)
	const segments = location === '' ? [] : location.split(sep)
	for (const entry of [
		root,
		...segments.map((_, index) => join(root, ...segments.slice(0, index + 1))),
	]) {
		const status = lstatSync(entry, { throwIfNoEntry: false })
		if (status === undefined) continue
		if (status.isSymbolicLink()) throw new Error(`unsafe wave path: ${entry} is a link`)
		if (entry !== path && !status.isDirectory())
			throw new Error(`unsafe wave path: ${entry} is not a directory`)
		const actual = relative(physical, realpathSync(entry))
		if (actual === '..' || actual.startsWith(`..${sep}`) || isAbsolute(actual))
			throw new Error(`unsafe wave path: ${entry} resolves outside ${physical}`)
	}
}

/**
 * Reads the dirty paths out of `git status --porcelain=v1 -z` output.
 *
 * @remarks
 * One pass over the entries with {@link DIRTY_ENTRY}, so the cost grows with the text and no entry
 * recurses.
 *
 * @param text - The command's standard output.
 * @returns Each entry's path; a rename or copy also lists its original path.
 */
export function readDirtyPaths(text: string): readonly string[] {
	return [...text.matchAll(DIRTY_ENTRY)].flatMap((match) =>
		match[1] === undefined ? [match[3] ?? ''] : [match[1], match[2] ?? ''],
	)
}

/**
 * Reads the receipt the overwrite step left.
 *
 * @param target - The target directory.
 * @returns The receipt, or undefined when it is absent, unreadable, or lacks a field in its type.
 */
export function readReceipt(target: string): OverwriteReceipt | undefined {
	try {
		const value = parseJSONRecord(
			readFileSync(join(target, 'tmp', 'units', 'wave', 'overwrite.json'), 'utf8'),
		)
		if (
			value === undefined ||
			typeof value.head !== 'string' ||
			typeof value.version !== 'string' ||
			typeof value.offline !== 'boolean' ||
			!Array.isArray(value.written) ||
			!value.written.every((path) => typeof path === 'string') ||
			!Array.isArray(value.removed) ||
			!value.removed.every((path) => typeof path === 'string')
		)
			return undefined
		return {
			head: value.head,
			version: value.version,
			offline: value.offline,
			written: value.written,
			removed: value.removed,
		}
	} catch {
		return undefined
	}
}

/**
 * Runs the record step.
 *
 * @param runner - The visit's state.
 * @param name - The package name the manifest declares.
 * @param format - The evidence collected by this invocation's format step. Without it, paths outside
 * the overwrite receipt and manifest pair are refused.
 * @returns Nothing after the rows are appended; each attributed group is committed separately when
 * every dirty path belongs to the overwrite or this invocation's formatter rewrites.
 */
export async function runRecord(
	runner: Runner,
	name: string | undefined,
	format?: FormatReceipt,
): Promise<void> {
	if (name === SCAFFOLD) {
		appendStep(runner, 'record', 'git commit', `skipped: ${SCAFFOLD}`)
		return
	}
	if (refuseLocalSpecs(runner, 'record')) return
	if (runner.dry) {
		for (const message of ['Overwrite with scaffold <version>', 'Format with oxfmt <version>']) {
			await runStep(
				runner,
				'record',
				'git',
				['--literal-pathspecs', 'add', '-A', '--pathspec-from-file=-', '--pathspec-file-nul'],
				runner.target,
			)
			await runStep(
				runner,
				'record',
				'git',
				[
					'--literal-pathspecs',
					'commit',
					'--only',
					'-m',
					message,
					'--pathspec-from-file=-',
					'--pathspec-file-nul',
				],
				runner.target,
			)
		}
		return
	}
	if (format === undefined)
		appendStep(
			runner,
			'record',
			'attribute format paths',
			'format evidence is absent in this run; only overwrite receipt paths and the manifest pair can be committed',
		)
	const status = await runStep(
		runner,
		'record',
		'git',
		['status', '--porcelain=v1', '-z', '--untracked-files=all'],
		runner.target,
	)
	if (status?.status !== 0) return
	const dirty = [...new Set(readDirtyPaths(status.stdout))]
	if (dirty.length === 0) {
		appendStep(runner, 'record', 'git commit', 'nothing to commit')
		return
	}
	const receipt = readReceipt(runner.target)
	const head = await runStep(runner, 'record', 'git', ['rev-parse', 'HEAD'], runner.target)
	if (receipt === undefined || head?.status !== 0 || receipt.head !== head.stdout.trim()) {
		appendStep(
			runner,
			'record',
			'attribute overwrite paths',
			`uncommitted changes the visit cannot attribute to an overwrite at HEAD: ${dirty.join(', ')}`,
			1,
		)
		return
	}
	if (receipt.offline) {
		appendStep(
			runner,
			'record',
			'git commit',
			'an offline overwrite stays uncommitted until scaffold publishes',
		)
		return
	}
	const allowed = [...receipt.written, ...receipt.removed, 'package.json', 'package-lock.json'].map(
		(path) => normalizeSlashes(relative(runner.target, resolve(runner.target, path))),
	)
	const overwritten = dirty.filter((path) =>
		allowed.some(
			(entry) =>
				entry !== '' &&
				entry !== '..' &&
				!entry.startsWith('../') &&
				!isAbsolute(entry) &&
				path === entry,
		),
	)
	const formatted = dirty.filter(
		(path) => !overwritten.includes(path) && format?.paths.includes(path),
	)
	const outside = dirty.filter((path) => !overwritten.includes(path) && !formatted.includes(path))
	if (outside.length > 0) {
		appendStep(
			runner,
			'record',
			'contain overwrite paths',
			`dirty paths outside the overwrite: ${outside.join(', ')}`,
			1,
		)
		return
	}
	if (formatted.length > 0 && (format?.version === undefined || !VERSION.test(format.version))) {
		appendStep(
			runner,
			'record',
			'read formatter version',
			'cannot read the installed formatter version from node_modules/oxfmt/package.json; restore the oxfmt install before recording',
			1,
		)
		return
	}
	for (const group of [
		{ paths: overwritten, message: `Overwrite with scaffold ${receipt.version}` },
		{ paths: formatted, message: `Format with oxfmt ${format?.version}` },
	]) {
		if (group.paths.length === 0) continue
		const input = `${group.paths.join('\0')}\0`
		await runStep(
			runner,
			'record',
			'git',
			['--literal-pathspecs', 'add', '-A', '--pathspec-from-file=-', '--pathspec-file-nul'],
			runner.target,
			readVerdict,
			input,
		)
		if (failed(runner.steps)) return
		await runStep(
			runner,
			'record',
			'git',
			[
				'--literal-pathspecs',
				'commit',
				'--only',
				'-m',
				group.message,
				'--pathspec-from-file=-',
				'--pathspec-file-nul',
			],
			runner.target,
			readVerdict,
			input,
		)
		if (failed(runner.steps)) return
	}
	if (failed(runner.steps)) return
	await runStep(runner, 'record', 'git', ['status', '--porcelain'], runner.target, (result) =>
		result.status === 0 && result.stdout.trim() !== ''
			? { exit: 1, note: `tree remains dirty: ${result.stdout}` }
			: readVerdict(result),
	)
}

/**
 * Runs the formatter and attributes paths from the dirty sets read immediately before and after it.
 *
 * @param runner - The visit's state.
 * @returns This invocation's evidence, or undefined for a dry run or a failed step.
 */
export async function runFormat(runner: Runner): Promise<FormatReceipt | undefined> {
	if (runner.dry) {
		await runNpmStep(runner, 'format', ['run', 'format'])
		return undefined
	}
	const version = readString(readManifest(join(runner.target, 'node_modules', 'oxfmt')), 'version')
	const before = await runStep(
		runner,
		'format',
		'git',
		['status', '--porcelain=v1', '-z', '--untracked-files=all'],
		runner.target,
	)
	if (before?.status !== 0 || failed(runner.steps)) return undefined
	await runNpmStep(runner, 'format', ['run', 'format'])
	if (failed(runner.steps)) return undefined
	const after = await runStep(
		runner,
		'format',
		'git',
		['status', '--porcelain=v1', '-z', '--untracked-files=all'],
		runner.target,
	)
	if (after?.status !== 0 || failed(runner.steps)) return undefined
	const prior = new Set(readDirtyPaths(before.stdout))
	return {
		paths: [...new Set(readDirtyPaths(after.stdout))].filter((path) => !prior.has(path)),
		version,
	}
}

/**
 * Parses a whole text as one JSON object or a list of JSON objects.
 *
 * @param text - A JSON document, such as `npm view NAME@RANGE FIELD --json` output, which prints one
 * record for one match and a list for several.
 * @returns Each object the document carries, or none when the text is not JSON.
 */
export function parseJSONRecords(text: string): ReadonlyArray<Record<string, unknown>> {
	try {
		const parsed: unknown = JSON.parse(text)
		return (Array.isArray(parsed) ? parsed : [parsed])
			.filter(isRecord)
			.map((entry) => Object.fromEntries(Object.entries(entry)))
	} catch {
		return []
	}
}

/**
 * Parses the major, minor, and patch numbers of a plain `major.minor.patch` version.
 *
 * @param text - The version text.
 * @returns The three numbers, or undefined when the text carries a prefix, a prerelease, or any
 * other form.
 * @example
 * ```ts
 * parseVersion('8.3.8') // [8, 3, 8]
 * parseVersion('8.3.8-beta.1') // undefined
 * ```
 */
export function parseVersion(text: string): readonly [number, number, number] | undefined {
	const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u.exec(text)
	if (match === null) return undefined
	return [Number(match[1]), Number(match[2]), Number(match[3])]
}

/**
 * Compares two plain versions by their major, minor, and patch numbers.
 *
 * @param left - The version ordered first when it compares lower.
 * @param right - The version it is compared with.
 * @returns A negative number when `left` is lower, zero when equal, and a positive number when higher.
 * @example
 * ```ts
 * compareVersions([0, 0, 23], [0, 0, 24]) // -1
 * ```
 */
export function compareVersions(
	left: readonly [number, number, number],
	right: readonly [number, number, number],
): number {
	return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

/**
 * Parses a declared range as the half-open version intervals its `||` arms admit.
 *
 * @remarks
 * An arm is an exact `major.minor.patch` version, a caret, or a tilde over one. A caret admits up to
 * the next major, the next minor under major 0, and the next patch under `0.0`; a tilde admits up to
 * the next minor. Any other form, an empty arm included, makes the whole range unreadable.
 *
 * @param range - The declared range.
 * @returns One interval per arm, with an inclusive `floor` and an exclusive `ceiling`, or undefined
 * when an arm is outside those forms.
 * @example
 * ```ts
 * parseRange('^0.0.23') // [{ floor: [0, 0, 23], ceiling: [0, 0, 24] }]
 * parseRange('>=8') // undefined
 * ```
 */
export function parseRange(range: string): readonly RangeArm[] | undefined {
	const arms = range.trim().split(/\s*\|\|\s*/u)
	const parsed = arms.flatMap((arm): readonly RangeArm[] => {
		const match = /^([\^~]?)(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u.exec(arm)
		if (match === null) return []
		const major = Number(match[2])
		const minor = Number(match[3])
		const patch = Number(match[4])
		const ceiling: readonly [number, number, number] =
			match[1] === '~'
				? [major, minor + 1, 0]
				: match[1] === ''
					? [major, minor, patch + 1]
					: major > 0
						? [major + 1, 0, 0]
						: minor > 0
							? [0, minor + 1, 0]
							: [0, 0, patch + 1]
		return [{ floor: [major, minor, patch], ceiling }]
	})
	return parsed.length === arms.length ? parsed : undefined
}

/**
 * Computes whether a declared range admits a plain version.
 *
 * @param range - The declared range, in a form {@link parseRange} reads.
 * @param version - The plain version.
 * @returns True if an arm admits the version, false if none does, and undefined when the range or
 * the version is unreadable.
 * @example
 * ```ts
 * computeSatisfaction('^8.3.7', '8.3.8') // true
 * computeSatisfaction('^0.0.23', '0.0.24') // false
 * computeSatisfaction('*', '1.0.0') // undefined
 * ```
 */
export function computeSatisfaction(range: string, version: string): boolean | undefined {
	const arms = parseRange(range)
	const parsed = parseVersion(version)
	if (arms === undefined || parsed === undefined) return undefined
	return arms.some(
		(arm) => compareVersions(arm.floor, parsed) <= 0 && compareVersions(parsed, arm.ceiling) < 0,
	)
}

/**
 * Raises one declared peer range whose floor fails the served release, and words the decision.
 *
 * @remarks
 * A range the served version satisfies stays as declared. A failing range moves per
 * {@link moveRange}: the one arm in the release's major becomes the caret of the release. A range
 * that is unreadable, carries no arm or several arms in that major, or whose arm in that major opens
 * above the release stays as declared, and the message names why. A reading that names the peer and
 * carries no release keeps it as `no eligible release`; no reading keeps it as `no release reading`.
 *
 * @param name - The peer's package name.
 * @param range - The declared peer range.
 * @param reading - The release reading that names the peer, or undefined when none does.
 * @returns The range after the decision and the rewrite row message: `peer NAME OLD -> NEW` when it
 * rose, `peer NAME OLD kept, REASON` otherwise.
 * @example
 * ```ts
 * raisePeer('@orkestrel/database', '^0.0.23', { name: '@orkestrel/database', range: '*', latest: '0.0.24' })
 * // { range: '^0.0.24', message: 'peer @orkestrel/database ^0.0.23 -> ^0.0.24', raised: true }
 * ```
 */
export function raisePeer(name: string, range: string, reading: Release | undefined): PeerMove {
	const arms = parseRange(range)
	const latest = reading?.latest
	const version = latest === undefined ? undefined : parseVersion(latest)
	const matched =
		version === undefined ? [] : (arms ?? []).filter((entry) => entry.floor[0] === version[0])
	const reason =
		arms === undefined
			? 'unreadable range'
			: reading === undefined
				? 'no release reading'
				: latest === undefined
					? 'no eligible release'
					: version === undefined
						? `unreadable release ${latest}`
						: computeSatisfaction(range, latest) === true
							? `admits ${latest}`
							: matched.length === 0
								? `no arm in the major of ${latest}`
								: matched.length > 1
									? `several arms in the major of ${latest}`
									: matched.some((arm) => compareVersions(arm.floor, version) > 0)
										? `its floor is above ${latest}`
										: undefined
	if (reason !== undefined || latest === undefined)
		return { range, message: `peer ${name} ${range} kept, ${String(reason)}`, raised: false }
	const next = String(moveRange(range, latest))
	return { range: next, message: `peer ${name} ${range} -> ${next}`, raised: true }
}

/**
 * Collects the registry lookup each peer-only dependency needs for its release reading.
 *
 * @remarks
 * A peer a release reading already names, such as one also declared under `devDependencies`, takes
 * that reading. A peer whose range {@link parseRange} cannot read needs no reading. A fleet package
 * is looked up with `*`, and a foreign tool with a caret over its declared major, or with the
 * declared range when its arms span several majors, as the audit bounds a dependency. A range bound
 * by itself admits every release its lookup serves, so such a peer never rises.
 *
 * @param manifest - The manifest record.
 * @param releases - The audit's release readings.
 * @returns One lookup per peer-only dependency, in declaration order.
 * @example
 * ```ts
 * collectPeerLookups({ peerDependencies: { vite: '^8.3.7' } }, [])
 * // [{ name: 'vite', bound: '^8' }]
 * ```
 */
export function collectPeerLookups(
	manifest: Record<string, unknown>,
	releases: readonly Release[],
): readonly PeerLookup[] {
	const named = new Set(releases.map((release) => release.name))
	const block = manifest.peerDependencies
	if (typeof block !== 'object' || block === null) return []
	return Object.entries(block).flatMap(([name, range]): readonly PeerLookup[] => {
		if (typeof range !== 'string' || named.has(name)) return []
		const majors = [...new Set(parseRange(range)?.map((arm) => arm.floor[0]))]
		if (majors.length === 0) return []
		const bound = name.startsWith('@orkestrel/')
			? '*'
			: majors.length === 1
				? `^${String(majors[0])}`
				: range
		return [{ name, bound }]
	})
}

/**
 * Reads the release a registry lookup serves out of the output of
 * `npm view NAME@BOUND version deprecated dist-tags.latest --json`.
 *
 * @remarks
 * The reading skips a deprecated version, a version outside the plain `major.minor.patch` form, and
 * a version above `latest` when the bound is `*` or the caret of `latest`'s major, then takes the
 * highest, as the audit's lookup does.
 *
 * @param text - The command's standard output.
 * @param bound - The lookup bound.
 * @returns The served version, or undefined when no version is eligible or the output is unreadable.
 * @example
 * ```ts
 * readServedVersion('{"version":"0.0.24","dist-tags.latest":"0.0.24"}', '*') // '0.0.24'
 * ```
 */
export function readServedVersion(text: string, bound: string): string | undefined {
	const eligible = parseJSONRecords(text).flatMap((entry) => {
		const version = readString(entry, 'version') ?? ''
		const plain = parseVersion(version)
		const deprecated = readString(entry, 'deprecated') ?? ''
		const latest = parseVersion(readString(entry, 'dist-tags.latest') ?? '')
		if (plain === undefined || deprecated.length > 0) return []
		const capped =
			latest !== undefined && (bound === '*' || bound === `^${String(latest[0])}`)
				? compareVersions(plain, latest) <= 0
				: true
		return capped ? [{ version, plain }] : []
	})
	return eligible.toSorted((left, right) => compareVersions(right.plain, left.plain))[0]?.version
}

/**
 * Moves one declared range to the registry caret of a release, keeping every other major a
 * disjunctive range admits.
 *
 * @remarks
 * A range of one comparator set becomes the caret. A range joined by `||` names one supported major
 * per arm, so only the arm in the release's major becomes the caret; a range with no arm in that
 * major stays as declared, which keeps the wave inside each declared major.
 *
 * @param current - The declared range.
 * @param latest - The release's version.
 * @returns The moved range.
 * @example
 * ```ts
 * moveRange('^4.1.11 || ^5.0.4', '5.0.5') // '^4.1.11 || ^5.0.5'
 * ```
 */
export function moveRange(current: unknown, latest: string): unknown {
	const caret = `^${latest}`
	if (typeof current !== 'string' || !current.includes('||')) return caret
	const major = /^(\d+)\./u.exec(latest)?.[1]
	return current
		.split(/\s*\|\|\s*/u)
		.map((arm) => (/^[\^~=v\s]*(\d+)/u.exec(arm)?.[1] === major ? caret : arm))
		.join(' || ')
}

/**
 * Moves each named dependency to the registry caret of its latest release.
 *
 * @remarks
 * A later release of the same name reads the range the earlier reading wrote. A disjunctive range
 * moves only its arm in the release's major, per {@link moveRange}.
 *
 * @param ranges - The block's ranges by name.
 * @param releases - The audit's release readings.
 * @returns The ranges after the moves and one message per move.
 */
export function computeRanges(
	ranges: Record<string, unknown>,
	releases: readonly Release[],
): RangeMove {
	return releases.reduce<RangeMove>(
		(state, release) => {
			if (release.latest === undefined || !(release.name in state.ranges)) return state
			const current = state.ranges[release.name]
			const next = moveRange(current, release.latest)
			return current === next
				? state
				: {
						ranges: { ...state.ranges, [release.name]: next },
						moved: [
							...state.moved,
							`${release.name} ${typeof current === 'string' ? current : String(release.range)} -> ${String(next)}`,
						],
					}
		},
		{ ranges, moved: [] },
	)
}

/**
 * Writes the re-pinned ranges into the target's manifest, raising each peer range whose floor fails
 * its release.
 *
 * @remarks
 * A `dependencies` or `devDependencies` range moves per {@link computeRanges} over the audit's
 * readings alone. A `peerDependencies` range takes the last audit reading that names it with a
 * release, else its peer-only reading, and moves per {@link raisePeer}: it rises to the caret of the
 * served version only when the declared range excludes that version, and otherwise stays as
 * declared. Every raised peer joins the moved list and every other peer is reported as kept.
 *
 * @param target - The target directory.
 * @param releases - The audit's release readings.
 * @param peers - The peer-only readings, which move `peerDependencies` ranges alone. Default: none.
 * @returns One message per range moved and one per peer range kept; the manifest is rewritten only
 * when a range moved.
 * @example
 * ```ts
 * writeRanges('.', [{ name: 'vite', range: '^8', latest: '8.3.8' }])
 * // { moved: ['vite ^8.3.7 -> ^8.3.8'], kept: ['peer vite ^8.3.7 kept, admits 8.3.8'] }
 * ```
 */
export function writeRanges(
	target: string,
	releases: readonly Release[],
	peers: readonly Release[] = [],
): Rewrite {
	const manifest = readManifest(target)
	if (manifest === undefined) return { moved: [], kept: [] }
	const fields = RANGE_FIELDS.flatMap((field): readonly FieldMove[] => {
		const block = manifest[field]
		if (typeof block !== 'object' || block === null) return []
		const ranges = Object.fromEntries(Object.entries(block))
		if (field !== 'peerDependencies')
			return [{ field, moves: computeRanges(ranges, releases), kept: [] }]
		const decisions = Object.entries(ranges).flatMap(([name, range]) =>
			typeof range === 'string'
				? [
						[
							name,
							raisePeer(
								name,
								range,
								releases.findLast(
									(release) => release.name === name && release.latest !== undefined,
								) ?? peers.findLast((release) => release.name === name),
							),
						] as const,
					]
				: [],
		)
		return [
			{
				field,
				moves: {
					ranges: {
						...ranges,
						...Object.fromEntries(decisions.map(([name, peer]) => [name, peer.range])),
					},
					moved: decisions.flatMap(([, peer]) => (peer.raised ? [peer.message] : [])),
				},
				kept: decisions.flatMap(([, peer]) => (peer.raised ? [] : [peer.message])),
			},
		]
	})
	const moved = fields.flatMap((entry) => entry.moves.moved)
	if (moved.length > 0) {
		const written = {
			...manifest,
			...Object.fromEntries(fields.map((entry) => [entry.field, entry.moves.ranges])),
		}
		writeFileSync(join(target, 'package.json'), `${JSON.stringify(written, null, '\t')}\n`)
	}
	return { moved, kept: fields.flatMap((entry) => entry.kept) }
}

/**
 * Judges one peer-only release lookup.
 *
 * @param result - The `npm view NAME@BOUND version deprecated dist-tags.latest --json` command.
 * @param bound - The lookup bound.
 * @returns Exit 0 naming the served version, or naming that no release within the bound is
 * eligible, when the lookup exited 0; else the lookup's failing exit and its reason.
 */
export function judgeLookup(result: SpawnSyncReturns<string>, bound: string): Verdict {
	if (result.status !== 0) return readVerdict(result)
	const served = readServedVersion(result.stdout, bound)
	return {
		exit: 0,
		note: served === undefined ? `no eligible release within ${bound}` : `serves ${served}`,
	}
}

/**
 * Runs the pin step.
 *
 * @remarks
 * A peer-only dependency produces no audit release reading, so the step looks each one up with
 * `npm view`, per {@link collectPeerLookups}, before the rewrite, and stops before the rewrite and
 * the install when a lookup exits non-zero. A lookup that exits 0 with no eligible release keeps
 * its peer. Offline, it looks up none and the rewrite keeps those peers as declared.
 *
 * @param runner - The visit's state.
 * @param scaffoldFile - The scaffold executable.
 * @param scaffoldPrefix - The arguments that precede scaffold's own.
 * @param offline - The `--offline` argument, or none.
 * @returns Nothing after the rows are appended.
 */
export async function runPin(
	runner: Runner,
	scaffoldFile: string,
	scaffoldPrefix: readonly string[],
	offline: readonly string[],
): Promise<void> {
	const audit = await runStep(
		runner,
		'pin',
		scaffoldFile,
		[...scaffoldPrefix, 'audit', '--json', ...offline],
		runner.target,
		judgePin,
	)
	if (audit !== undefined) {
		const releases = readReleases(audit.stdout)
		if (releases === undefined || (audit.status !== 0 && audit.status !== 1)) return
		const lookups = collectPeerLookups(readManifest(runner.target) ?? {}, releases)
		if (runner.offline && lookups.length > 0)
			appendStep(
				runner,
				'pin',
				'npm view',
				`offline: no peer-only lookup for ${lookups.map((lookup) => lookup.name).join(', ')}`,
			)
		const readings: Array<Release | undefined> = []
		for (const lookup of runner.offline ? [] : lookups) {
			const view = await runNpmStep(
				runner,
				'pin',
				[
					'view',
					`${lookup.name}@${lookup.bound}`,
					'version',
					'deprecated',
					'dist-tags.latest',
					'--json',
				],
				(result) => judgeLookup(result, lookup.bound),
			)
			if (view?.status !== 0) {
				readings.push(undefined)
				continue
			}
			const latest = readServedVersion(view.stdout, lookup.bound)
			readings.push({ name: lookup.name, range: lookup.bound, latest })
		}
		if (readings.includes(undefined)) return
		const { moved, kept } = writeRanges(
			runner.target,
			releases,
			readings.filter((reading) => reading !== undefined),
		)
		appendStep(
			runner,
			'pin',
			'rewrite audit release ranges to the registry caret',
			[moved.length === 0 ? 'no range moved' : moved.join(', '), ...kept].join('; '),
		)
	} else {
		appendStep(runner, 'pin', 'rewrite audit release ranges to the registry caret', 'dry run')
	}
	await runInstall(runner, 'pin')
}

/**
 * Runs the commit step.
 *
 * @param runner - The visit's state.
 * @returns Nothing after the rows are appended.
 */
export async function runCommit(runner: Runner): Promise<void> {
	if (refuseLocalSpecs(runner, 'commit')) return
	const status = await runStep(
		runner,
		'commit',
		'git',
		['status', '--porcelain', '--', 'package.json', 'package-lock.json'],
		runner.target,
	)
	if (status === undefined || status.stdout.trim() !== '') {
		await runStep(
			runner,
			'commit',
			'git',
			[
				'commit',
				'--only',
				'-m',
				'Re-pin the @orkestrel ranges for the release visit',
				'--',
				'package.json',
				'package-lock.json',
			],
			runner.target,
		)
	} else {
		appendStep(runner, 'commit', 'git commit', 'manifest and lockfile already committed')
	}
}

/**
 * Runs the overwrite step.
 *
 * @param runner - The visit's state.
 * @param scaffoldFile - The scaffold executable.
 * @param scaffoldPrefix - The arguments that precede scaffold's own.
 * @param offline - The `--offline` argument, or none.
 * @returns Nothing after the rows are appended and the receipt is written.
 */
export async function runOverwrite(
	runner: Runner,
	scaffoldFile: string,
	scaffoldPrefix: readonly string[],
	offline: readonly string[],
): Promise<void> {
	const overwrite = await runStep(
		runner,
		'overwrite',
		scaffoldFile,
		[...scaffoldPrefix, 'overwrite', '--json', ...offline],
		runner.target,
		(result) => judgeOverwrite(result, runner.offline),
	)
	if (overwrite !== undefined && !failed(runner.steps) && runner.directory !== undefined) {
		const receipt = parseJSONLine(overwrite.stdout)
		const head = await runStep(runner, 'overwrite', 'git', ['rev-parse', 'HEAD'], runner.target)
		const installed = readManifest(join(runner.target, 'node_modules', '@orkestrel', 'scaffold'))
		const version = readString(installed, 'version')
		if (
			head?.status === 0 &&
			version !== undefined &&
			Array.isArray(receipt?.written) &&
			receipt.written.every((path) => typeof path === 'string') &&
			Array.isArray(receipt.removed) &&
			receipt.removed.every((path) => typeof path === 'string')
		) {
			const path = join(runner.target, 'tmp', 'units', 'wave', 'overwrite.json')
			try {
				validateWavePath(runner.target, path)
				mkdirSync(dirname(path), { recursive: true })
				validateWavePath(runner.target, path)
				writeFileSync(
					path,
					`${JSON.stringify({ head: head.stdout.trim(), version, offline: runner.offline, written: receipt.written, removed: receipt.removed })}\n`,
				)
			} catch (error) {
				appendStep(runner, 'overwrite', 'write overwrite receipt', String(error), 1)
			}
		}
	}
	if (!failed(runner.steps)) {
		await runStep(
			runner,
			'overwrite',
			scaffoldFile,
			[...scaffoldPrefix, 'audit', ...offline],
			runner.target,
		)
	}
}

/**
 * Runs the verify step.
 *
 * @param runner - The visit's state.
 * @param scaffoldFile - The scaffold executable.
 * @param scaffoldPrefix - The arguments that precede scaffold's own.
 * @param offline - The `--offline` argument, or none.
 * @param own - If `true`, the target is scaffold's own checkout; if `false`, it is another package.
 * @returns Nothing after the rows are appended.
 */
export async function runVerify(
	runner: Runner,
	scaffoldFile: string,
	scaffoldPrefix: readonly string[],
	offline: readonly string[],
	own: boolean,
): Promise<void> {
	const audit = await runStep(
		runner,
		'verify',
		scaffoldFile,
		[...scaffoldPrefix, 'audit', '--json', ...offline],
		runner.target,
		(result) => judgeVerify(result, own),
	)
	if (audit === undefined) return
	const releases = readReleases(audit.stdout)
	if (releases === undefined) return
	const drift = releases.filter(
		(release) => release.latest !== undefined && release.range !== `^${release.latest}`,
	)
	appendStep(
		runner,
		'verify',
		'compare every declared range with the registry',
		drift.length === 0
			? 'all declared ranges match'
			: drift
					.map((release) => `${release.name} ${release.range} vs ${String(release.latest)}`)
					.join(', '),
		drift.length === 0 ? 0 : 1,
	)
}

/**
 * Reads the ranges the manifest declared in the commit that released a version.
 *
 * @remarks
 * The fleet's release commit carries the subject `Release <version>` and touches the manifest, and
 * the upload is exported from it, so its manifest holds the ranges the version shipped. A re-pin
 * made after it, committed or not, differs from those ranges, which `HEAD` alone cannot show.
 *
 * @param target - The target directory.
 * @param version - The released version.
 * @returns The ranges keyed by `field name` from the newest commit whose subject is exactly
 * `Release <version>`, or undefined when the target is no work tree, no such commit touched its
 * manifest, or that manifest is unreadable.
 */
export function readReleasedRanges(
	target: string,
	version: string,
): ReadonlyMap<string, string> | undefined {
	const subject = `Release ${version}`
	const log = spawnSync(
		'git',
		['log', '--format=%H %s', '--fixed-strings', `--grep=${subject}`, '--', 'package.json'],
		{ cwd: target, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 },
	)
	if (log.status !== 0) return undefined
	const commit = log.stdout
		.split(/\r\n|\n/u)
		.map((line) => /^([0-9a-f]+) (.*)$/u.exec(line))
		.find((match) => match?.[2] === subject)?.[1]
	if (commit === undefined) return undefined
	const shown = spawnSync('git', ['show', `${commit}:./package.json`], {
		cwd: target,
		encoding: 'utf8',
		windowsHide: true,
		maxBuffer: 64 * 1024 * 1024,
	})
	const manifest = shown.status === 0 ? parseJSONRecord(shown.stdout) : undefined
	return manifest === undefined ? undefined : readRanges(manifest, RANGE_FIELDS)
}

/**
 * Collects every prior range that no longer stands in the final ranges.
 *
 * @param after - The ranges the manifest declares after the visit.
 * @param priors - Each earlier reading of the ranges, such as the release commit's and the visit's
 * starting ones.
 * @returns Each distinct range an earlier reading declared under a key whose final range differs,
 * in reading order.
 */
export function collectPriorRanges(
	after: ReadonlyMap<string, string>,
	priors: ReadonlyArray<ReadonlyMap<string, string>>,
): readonly string[] {
	return [
		...new Set(
			priors.flatMap((prior) =>
				[...prior].filter(([key, range]) => after.get(key) !== range).map(([, range]) => range),
			),
		),
	]
}

/**
 * Runs the pins step.
 *
 * @remarks
 * The sweep takes every range that moved since the prior version's release commit as well as every
 * range the visit moved, so a re-pin made before the visit is swept too. Without that commit, or
 * under --dry-run, it takes the visit's moves alone; a run that executes the sweep names its source
 * in the row's note.
 *
 * @param runner - The visit's state.
 * @param before - The ranges the manifest declared before the visit.
 * @param version - The version to sweep for, or undefined when none is known.
 * @returns The number of hit lines, or undefined when the sweep did not run or exited other than 0 or 3.
 */
export async function runPins(
	runner: Runner,
	before: ReadonlyMap<string, string>,
	version: string | undefined,
): Promise<number | undefined> {
	if (version === undefined) {
		appendStep(runner, 'pins', basename(PINS), 'no prior version to sweep for; pass --prior')
		return undefined
	}
	const after = readRanges(readManifest(runner.target) ?? {}, RANGE_FIELDS)
	const released = runner.dry ? undefined : readReleasedRanges(runner.target, version)
	const prior = collectPriorRanges(after, released === undefined ? [before] : [released, before])
	const source =
		released === undefined
			? `no "Release ${version}" commit touched package.json; swept the ranges this visit moved`
			: `swept the ranges moved since the "Release ${version}" commit and by this visit`
	const swept = await runStep(
		runner,
		'pins',
		process.execPath,
		[PINS, '--version', version, ...prior.flatMap((range) => ['--range', range])],
		runner.target,
		(result) => {
			const verdict = readVerdict(result)
			return {
				...verdict,
				note: [verdict.note, source].filter((part) => part !== undefined).join('; '),
			}
		},
	)
	return swept === undefined || (swept.status !== 0 && swept.status !== 3)
		? undefined
		: swept.stdout.split(/\r\n|\n/).filter((line) => /^\S+:\d+: /u.test(line)).length
}

/**
 * Runs the compare step.
 *
 * @param runner - The visit's state.
 * @param name - The package name the manifest declares.
 * @returns The bump ruling the two readings reach.
 */
export async function runCompare(runner: Runner, name: string | undefined): Promise<Ruling> {
	const compared = await runStep(
		runner,
		'compare',
		process.execPath,
		[COMPARE, '--json'],
		runner.target,
	)
	const distMoved =
		compared === undefined
			? undefined
			: compared.status === 3
				? true
				: compared.status === 0
					? false
					: undefined
	if (name === undefined) {
		appendStep(runner, 'compare', 'npm view', 'the manifest names no package to read')
		return { distMoved, rangesMoved: undefined, ranges: undefined, hits: undefined }
	}
	const view = await runNpmStep(runner, 'compare', ['view', name, '--json'])
	const published =
		view === undefined || view.status !== 0 ? undefined : parseJSONRecord(view.stdout)
	if (published === undefined) {
		return { distMoved, rangesMoved: undefined, ranges: undefined, hits: undefined }
	}
	const ranges = compareRanges(
		readRanges(published, RUNTIME_FIELDS),
		readRanges(readManifest(runner.target) ?? {}, RUNTIME_FIELDS),
	)
	return { distMoved, rangesMoved: ranges.length > 0, ranges, hits: undefined }
}

/**
 * Words one reading of the ruling.
 *
 * @param moved - The reading, or undefined when unanswered.
 * @param movedWord - The word for a moved reading.
 * @param sameWord - The word for an unmoved reading.
 * @returns `unanswered`, the moved word, or the same word.
 */
export function describeChange(
	moved: boolean | undefined,
	movedWord: string,
	sameWord: string,
): string {
	return moved === undefined ? 'unanswered' : moved ? movedWord : sameWord
}

/**
 * Runs one repository's visit.
 *
 * @param values - The flag values `parseArgs` read.
 * @returns The finished visit, or undefined when the target carries no readable manifest or no
 * scaffold executable.
 */
export async function runVisit(values: Arguments['values']): Promise<Visit | undefined> {
	const target = typeof values.target === 'string' ? values.target : process.cwd()
	if (!existsSync(join(target, 'package.json'))) {
		console.error(`wave: ${target} carries no package.json`)
		return undefined
	}
	const scaffold = resolveScaffold(target)
	if (scaffold.length === 0) {
		const declared = [...readRanges(readManifest(target) ?? {}, RANGE_FIELDS).keys()].some((key) =>
			key.endsWith(` ${SCAFFOLD}`),
		)
		console.error(
			declared
				? `wave: no @orkestrel/scaffold executable under ${target}; run npm install to install its declared @orkestrel/scaffold dependency first`
				: `wave: no @orkestrel/scaffold executable under ${target}, and its manifest declares none; run npm install --save-dev @orkestrel/scaffold first`,
		)
		return undefined
	}
	const [scaffoldFile, ...scaffoldPrefix] = scaffold
	if (scaffoldFile === undefined) return undefined
	const from = STEPS.indexOf(typeof values.from === 'string' ? values.from : 'pin')
	const to = STEPS.indexOf(typeof values.to === 'string' ? values.to : 'compare')
	const selected = new Set(STEPS.slice(from, to + 1))
	const manifest = readManifest(target)
	if (manifest === undefined) {
		console.error(`wave: ${target} carries an unreadable package.json`)
		return undefined
	}
	const name = readString(manifest, 'name')
	const version = readString(manifest, 'version')
	const normalizedTarget = normalizeTargetPath(target)
	const runner: Runner = {
		target: normalizedTarget,
		dry: values['dry-run'] === true,
		offline: values.offline === true,
		regenerate: values.regenerate === true,
		fresh: values.fresh === true,
		npm: resolveNpm(),
		directory:
			values['dry-run'] === true ||
			(name === SCAFFOLD && from === STEPS.indexOf('record') && to === from)
				? undefined
				: readJournalDirectory(normalizedTarget),
		steps: [],
	}
	if (runner.directory !== undefined) {
		try {
			validateWavePath(runner.target, runner.directory)
		} catch (error) {
			appendStep(runner, 'journal', 'validate wave destination', String(error), 1)
		}
	}
	const before = readRanges(manifest, RANGE_FIELDS)
	const offline = runner.offline ? ['--offline'] : []
	if (selected.has('pin') && !failed(runner.steps))
		await runPin(runner, scaffoldFile, scaffoldPrefix, offline)
	if (selected.has('commit') && !failed(runner.steps)) await runCommit(runner)
	if (selected.has('overwrite') && !failed(runner.steps)) {
		if (name === SCAFFOLD) {
			appendStep(
				runner,
				'overwrite',
				renderCommand(scaffoldFile, [...scaffoldPrefix, 'overwrite', '--json', ...offline]),
				`skipped with its audit: ${SCAFFOLD} is the package whose checkout the vendored host is staged from`,
			)
		} else await runOverwrite(runner, scaffoldFile, scaffoldPrefix, offline)
	}
	if (selected.has('verify') && !failed(runner.steps)) {
		await runVerify(runner, scaffoldFile, scaffoldPrefix, offline, name === SCAFFOLD)
	}
	if (selected.has('install') && !failed(runner.steps)) await runInstall(runner, 'install')
	const hits =
		selected.has('pins') && !failed(runner.steps)
			? await runPins(runner, before, typeof values.prior === 'string' ? values.prior : version)
			: undefined
	const format =
		selected.has('format') && !failed(runner.steps) ? await runFormat(runner) : undefined
	if (selected.has('record') && !failed(runner.steps)) await runRecord(runner, name, format)
	if (selected.has('gates') && !failed(runner.steps)) {
		for (const gate of GATES) {
			if (failed(runner.steps)) break
			await runGate(runner, gate)
		}
	}
	const compared: Ruling =
		selected.has('compare') && !failed(runner.steps)
			? await runCompare(runner, name)
			: { distMoved: undefined, rangesMoved: undefined, ranges: undefined, hits: undefined }
	const ruling: Ruling = { ...compared, hits }
	const bump =
		ruling.distMoved === true || ruling.rangesMoved === true
			? 'bump'
			: ruling.distMoved === undefined || ruling.rangesMoved === undefined
				? 'unanswered'
				: 'no bump'
	const changes = `dist ${describeChange(ruling.distMoved, 'moved', 'same')}, ranges ${describeChange(ruling.rangesMoved, 'moved', 'same')}${hits === undefined ? '' : `, ${hits} self-pin hit(s)`}`
	return {
		target,
		name,
		version,
		steps: runner.steps,
		ruling,
		row: `| ${name ?? target} | ${version ?? '?'} | ${bump} | ${changes} | round |`,
	}
}

/**
 * Chooses the directory a visit journals its steps in.
 *
 * @param target - The target directory.
 * @returns A new stamped directory under the target's `tmp/units/wave/` when the target is inside a
 * work tree that ignores `tmp/`, or when that path crosses a link, which the caller's link check
 * refuses; else undefined.
 */
export function readJournalDirectory(target: string): string | undefined {
	const inside = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], {
		cwd: target,
		encoding: 'utf8',
		windowsHide: true,
	})
	if (inside.status !== 0 || inside.stdout.trim() !== 'true') return undefined
	const directory = join(
		target,
		'tmp',
		'units',
		'wave',
		new Date().toISOString().replace(/[:.]/gu, '-'),
	)
	// Git refuses a pathspec beyond a link with exit 128, which reads as an unignored `tmp/`.
	try {
		validateWavePath(target, join(target, 'tmp', 'units', 'wave'))
	} catch {
		return directory
	}
	const ignored = spawnSync('git', ['check-ignore', '-q', 'tmp/units/wave/probe'], {
		cwd: target,
		encoding: 'utf8',
		windowsHide: true,
	})
	return ignored.status === 0 ? directory : undefined
}

/**
 * Reads the packages by layer out of the catalog table.
 *
 * @param catalogPath - The agent file that carries the marker-bounded table.
 * @returns Each layer's `name range` members, layers in numeric order, or undefined when the file or
 * its markers are absent.
 */
export function readLayers(
	catalogPath: string,
): ReadonlyMap<string, readonly string[]> | undefined {
	if (!existsSync(catalogPath)) return undefined
	const text = readFileSync(catalogPath, 'utf8')
	const start = text.indexOf('<!-- orkestrel:catalog -->')
	const end = text.indexOf('<!-- /orkestrel:catalog -->')
	if (start === -1 || end === -1) return undefined
	const rows = text
		.slice(start, end)
		.split(/\r\n|\n/)
		.flatMap((line) => {
			const match = line.match(
				/^\|\s*`(@orkestrel\/[a-z0-9-]+)`\s*\|\s*`([^`]+)`\s*\|\s*(L\d+)\s*\|/u,
			)
			return match?.[1] === undefined || match[3] === undefined
				? []
				: [{ layer: match[3], member: `${match[1]} ${match[2] ?? ''}`.trim() }]
		})
	return new Map(
		[...Map.groupBy(rows, ({ layer }) => layer)]
			.map(([layer, members]) => [layer, members.map(({ member }) => member)] as const)
			.sort(([left], [right]) => Number(left.slice(1)) - Number(right.slice(1))),
	)
}

/**
 * Renders a visit as text lines.
 *
 * @param visit - The finished visit.
 * @returns One line per step, the ruling, each moved range, and the release row.
 */
export function renderVisit(visit: Visit): string {
	const lines = [
		...visit.steps.map(
			(entry) =>
				`wave: ${entry.step.padEnd(9)} exit=${entry.exit === undefined ? 'dry' : String(entry.exit)} ${String(entry.durationMs).padStart(7)} ms  ${entry.command}${entry.note === undefined ? '' : `  (${entry.note})`}${entry.journal === undefined ? '' : `  journal=${entry.journal}`}`,
		),
		`wave: ruling dist ${describeChange(visit.ruling.distMoved, 'moved', 'same')}, ranges ${describeChange(visit.ruling.rangesMoved, 'moved', 'same')}${visit.ruling.hits === undefined ? '' : `, ${visit.ruling.hits} self-pin hit(s)`}`,
		...(visit.ruling.ranges ?? []).map((range) => `wave: range ${range}`),
		visit.row,
	]
	return `${lines.join('\n')}\n`
}

/**
 * Runs the mode the arguments name.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 when every step passed, 1 when one failed, 2 when a reading failed, 64
 * on usage.
 */
export async function main(argv: readonly string[]): Promise<number> {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`wave: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	if (values.plan === true && values.visit === true) {
		console.error(`wave: --plan and --visit are two modes; name one; ${USAGE}`)
		return 64
	}
	if (values.plan === true) {
		if (values.regenerate === true) {
			console.error(`wave: --regenerate requires --visit, not --plan; ${USAGE}`)
			return 64
		}
		if (values.fresh === true) {
			console.error(`wave: --fresh requires --visit, not --plan; ${USAGE}`)
			return 64
		}
		const layers = readLayers(typeof values.catalog === 'string' ? values.catalog : CATALOG)
		if (layers === undefined) {
			console.error('wave: no marker-bounded catalog table; run scaffold catalog first')
			return 2
		}
		if (values.json === true) console.log(JSON.stringify(Object.fromEntries(layers)))
		else for (const [layer, members] of layers) console.log(`${layer}\t${members.join(', ')}`)
		return 0
	}
	if (values.visit !== true) {
		console.error(USAGE)
		return 64
	}
	const first = typeof values.from === 'string' ? values.from : 'pin'
	const last = typeof values.to === 'string' ? values.to : 'compare'
	const from = STEPS.indexOf(first)
	const to = STEPS.indexOf(last)
	if (from === -1 || to === -1 || to < from) {
		console.error(
			`wave: --from and --to take steps in order from: ${STEPS.join(', ')}, not ${JSON.stringify(first)} and ${JSON.stringify(last)}; ${USAGE}`,
		)
		return 64
	}
	const prior = typeof values.prior === 'string' ? values.prior : undefined
	if (prior !== undefined && !VERSION.test(prior)) {
		console.error(
			`wave: --prior takes the version the package carried before its bump, MAJOR.MINOR.PATCH, not ${JSON.stringify(prior)}; ${USAGE}`,
		)
		return 64
	}
	const visit = await runVisit(values)
	if (visit === undefined) return 2
	const output = values.json === true ? `${JSON.stringify(visit)}\n` : renderVisit(visit)
	const out = typeof values.out === 'string' ? values.out : undefined
	if (out === undefined) process.stdout.write(output)
	else {
		mkdirSync(dirname(out), { recursive: true })
		writeFileSync(out, output)
		console.log(`wave: wrote ${out}`)
	}
	return failed(visit.steps) ? 1 : 0
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	main(process.argv.slice(2)).then((code) => {
		process.exitCode = code
	})
}
