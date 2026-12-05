// Derive a release chain from the manifest's `prepublishOnly` script and run it, so a release names
// every step it leaves out. Run from the package root:
//   node .agents/skills/orkestrel-publish/scripts/steps.ts --journal DIR [--omit NAME=REASON ...] [--no-ci] [--receipts] [--dry-run] [--json]
// The script splits `prepublishOnly` on `&&` and reads each segment as `npm test`, `npm run NAME`, or
// `npm run NAME -- ARGS...`; any other segment or shell operator is refused by name, because the
// script can then state no complete step list. The plan opens with `ci` (`npm ci --ignore-scripts`)
// and `clean` (`npm run clean`), then the derived steps in script order, each named from its script
// with every character `chain.ts` refuses in a step name replaced by `-`. A name that repeats, or a
// reserved name (`ci`, `clean`, `omitted`, `reused`), whose journal would collide with journal files,
// is refused, case-folded because a journal file name folds on Windows. `--omit`, which repeats,
// leaves one derived step out for a non-empty one-line reason; `ci` and `clean` are not omittable
// through it. On Windows `ci` is left out when a `.node`, `.dll`, or `.exe` file under `node_modules`
// refuses a write-mode open at chain start, and `--no-ci` leaves `ci` out with the reason `--no-ci`.
// Default mode runs every step fresh as a direct npm command. With `--receipts`, eligible read-only
// derived steps (`format-check`, `lint-check`, `check`, `check-*`, `test`, `test-*` excluding
// `test-distribution` and `test-service-*`) run through the sibling `receipt` script with sidecar
// reports written under `DIR/.receipts/`, while `ci`, `clean`, `build`, `build-*`, `test-distribution`,
// and `test-service-*` stay unwrapped direct npm steps. The script writes the plan to `DIR/plan.json`
// and every omitted step to `DIR/omitted.txt`, prints each omitted step on its own line, and runs
// the sibling `chain.ts` with stdio inherited. The chain's environment leads `PATH` with the
// directory of the Node binary that runs this script, whatever the inherited `PATH` leads with, and
// sets `npm_config_prefer_online=true`, each merged by case-folded name. After the chain returns, in
// `--receipts` mode the script reads `.receipts/*.json` sidecars, writes single-segment or per-segment
// leaf hits to `DIR/reused.txt` (removed when empty), prints reused summaries (rendering
// `commit=dirty` when dirty), and includes `receipts` and `reused` in `DIR/result.json`. Otherwise `DIR/result.json` holds `{ exit, node, npm, binary, cli }`:
// the chain's code, `process.version`, the version `npm --version` reports through the plan's npm
// entry (absent when that command fails), `process.execPath`, and the npm entry the plan resolved. A
// missing `result.json` means the chain did not finish or its record could not be written. A run
// removes an earlier `result.json`, `reused.txt`, and `.receipts` directory from the journal before
// the chain starts. `--dry-run` prints the steps and omissions, writes nothing, and runs nothing;
// `--json`, which `--dry-run` must accompany, prints them as one JSON value. The script reads its
// flags with `parseArgs` in strict mode.
// Exit with the chain's code: 0 when every step exited 0, the failing step's code when one did not,
// 2 when a step or the chain cannot start. Exit 2 when the journal cannot be written, 64 on usage,
// and 65 when no complete step list can be derived or an `--omit` names no derived step. A step
// exiting 65 reads alike with that refusal.
import type { ParseArgsOptionsConfig } from 'node:util'
import { spawnSync } from 'node:child_process'
import {
	closeSync,
	existsSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { delimiter, dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

/** Holds the usage line printed when a call names no journal or gives a malformed flag. */
export const USAGE =
	'usage: steps.ts --journal DIR [--omit NAME=REASON ...] [--no-ci] [--receipts] [--dry-run] [--json]'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	journal: Object.freeze({ type: 'string' }),
	omit: Object.freeze({ type: 'string', multiple: true }),
	'no-ci': Object.freeze({ type: 'boolean' }),
	receipts: Object.freeze({ type: 'boolean' }),
	'dry-run': Object.freeze({ type: 'boolean' }),
	json: Object.freeze({ type: 'boolean' }),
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

/** Matches a step name `chain.ts` accepts. */
export const STEP_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u

/** Matches every character `chain.ts` refuses in a step name. */
export const REFUSED_CHARACTER = /[^A-Za-z0-9._-]/gu

/**
 * Matches one token of a segment.
 *
 * @remarks
 * The characters admitted carry no meaning to `sh` or `cmd.exe`, so a token reaches npm unchanged and
 * every shell operator, quote, and expansion falls outside the admitted language.
 */
export const SEGMENT_TOKEN = /^[A-Za-z0-9@+=:,./_-]+$/u

/** Matches a native file a process can hold loaded, by its extension. */
export const NATIVE_FILE = /\.(?:node|dll|exe)$/iu

/** Names the file extension of the running script, which the sibling chain shares. */
export const EXTENSION = extname(fileURLToPath(import.meta.url))

/** Holds the path of the sibling `chain` script of the `orkestrel-dispatch` skill. */
export const CHAIN = fileURLToPath(
	new URL(`../../orkestrel-dispatch/scripts/chain${EXTENSION}`, import.meta.url),
)

/** Holds the path of the sibling `receipt` script of the `orkestrel-dispatch` skill. */
export const RECEIPT = fileURLToPath(
	new URL(`../../orkestrel-dispatch/scripts/receipt${EXTENSION}`, import.meta.url),
)

/** Lists the steps every plan opens with, per the layer preparation `wave.md` fixes. */
export const OPENERS: readonly Segment[] = [
	{ name: 'ci', args: ['ci', '--ignore-scripts'] },
	{ name: 'clean', args: ['run', 'clean'] },
]

/** Lists the case-folded names no derived step can take. */
export const RESERVED: readonly string[] = ['ci', 'clean', 'omitted', 'reused']

/** Describes one step before npm is resolved: its name and npm's arguments. */
export interface Segment {
	readonly name: string
	readonly args: readonly string[]
}

/** Describes what a manifest yields: its derived steps, or every problem that stopped them. */
export interface Derivation {
	readonly segments: readonly Segment[]
	readonly problems: readonly string[]
}

/** Describes one step left out of a plan and why. */
export interface Omission {
	readonly name: string
	readonly reason: string
}

/** Describes a native file that refused a write-mode open and the code it refused with. */
export interface HeldFile {
	readonly path: string
	readonly code: string
}

/** Describes how to start npm without the `shell` spawn option. */
export interface NpmCommand {
	readonly file: string
	readonly prefix: readonly string[]
}

/** Describes one entry of the plan `chain.ts` reads. */
export interface Step {
	readonly name: string
	readonly command: string
	readonly args: readonly string[]
}

/** Describes one reused gate receipt entry recorded from `--receipts` execution. */
export interface ReusedReceipt {
	readonly step: string
	readonly key: string
	readonly commit: string | undefined
	readonly dirty?: boolean
	readonly recorded: number | undefined
}

/** Describes `result.json`: the chain's code and the toolchain that ran it. */
export interface ResultRecord {
	readonly exit: number
	readonly node: string
	readonly npm: string | undefined
	readonly binary: string
	readonly cli: string
	readonly receipts?: boolean
	readonly reused?: readonly ReusedReceipt[]
}

/** Describes a function that throws when a file refuses a write-mode open. */
export type OpenFunction = (path: string) => void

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
 * Quotes an untrusted text for a diagnostic, JSON-encoded and cut to a bounded length.
 *
 * @param text - The text to quote.
 * @returns The JSON string literal of the text, ending in an ellipsis inside the quotes when cut.
 */
export function quote(text: string): string {
	return JSON.stringify(text.length > 80 ? `${text.slice(0, 80)}…` : text)
}

/**
 * Parses a JSON text without throwing.
 *
 * @param text - The text to parse.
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
 * Parses one `--omit` value.
 *
 * @param text - The value, such as `test-distribution=the registry refuses this host`.
 * @returns The omission, or undefined when the name or the reason is empty, or the reason spans lines
 * and so cannot stay one line of `omitted.txt`.
 */
export function parseOmission(text: string): Omission | undefined {
	const at = text.indexOf('=')
	const reason = text.slice(at + 1).trim()
	if (at <= 0 || reason === '' || /[\r\n]/u.test(reason)) return undefined
	return { name: text.slice(0, at), reason }
}

/**
 * Reads the first usage problem in the flag values `parseArgs` read.
 *
 * @param values - The flag values.
 * @returns The refusal to print, or undefined when the values are well formed.
 */
export function readUsageProblem(values: Arguments['values']): string | undefined {
	if (typeof values.journal !== 'string') return USAGE
	if (values.json === true && values['dry-run'] !== true) {
		return `--json reads only with --dry-run, because the chain prints to standard output; ${USAGE}`
	}
	const omits = collectStrings(values.omit)
	const malformed = omits.filter((value) => parseOmission(value) === undefined)
	if (malformed.length > 0) {
		return `--omit takes NAME=REASON with a non-empty one-line reason, not ${malformed.map(quote).join(', ')}; ${USAGE}`
	}
	const names = omits.map((value) => value.slice(0, value.indexOf('=')))
	const repeated = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))]
	if (repeated.length > 0) {
		return `--omit names a step more than once: ${repeated.map(quote).join(', ')}`
	}
	return undefined
}

/**
 * Reads the given `--omit` values as omissions.
 *
 * @param values - Flag values that `readUsageProblem` found no problem in.
 * @returns One omission per occurrence, in argument order.
 */
export function readOmissions(values: Arguments['values']): readonly Omission[] {
	return collectStrings(values.omit).flatMap((value) => {
		const omission = parseOmission(value)
		return omission === undefined ? [] : [omission]
	})
}

/**
 * Collects the strings a repeatable flag's value holds.
 *
 * @param value - The value `parseArgs` read for a flag declared with `multiple: true`.
 * @returns Each string in order, empty when the flag never appears.
 */
export function collectStrings(value: unknown): readonly string[] {
	return Array.isArray(value)
		? value.filter((member): member is string => typeof member === 'string')
		: []
}

/**
 * Parses one segment of `prepublishOnly`.
 *
 * @remarks
 * The admitted language is `npm test`, `npm run NAME`, and `npm run NAME -- ARGS...` with at least one
 * argument, in tokens that spaces or tabs separate. A line break is refused as a shell command
 * separator, and every token outside `SEGMENT_TOKEN` is refused as a shell operator.
 *
 * @param text - The segment's text.
 * @returns The named step, or undefined when the segment falls outside the admitted language.
 */
export function parseSegment(text: string): Segment | undefined {
	const tokens = text.trim().split(/[ \t]+/u)
	if (!tokens.every((token) => SEGMENT_TOKEN.test(token))) return undefined
	const [npm, verb, script, separator, ...rest] = tokens
	if (npm !== 'npm') return undefined
	if (verb === 'test') return tokens.length === 2 ? { name: 'test', args: ['test'] } : undefined
	if (verb !== 'run' || script === undefined) return undefined
	const name = script.replace(REFUSED_CHARACTER, '-')
	if (separator === undefined) return { name, args: ['run', script] }
	return separator === '--' && rest.length > 0
		? { name, args: ['run', script, '--', ...rest] }
		: undefined
}

/**
 * Derives the named steps of a `prepublishOnly` script.
 *
 * @param script - The script's text.
 * @returns The steps in script order, or every problem in the script: a segment outside the admitted
 * language, a name `chain.ts` would refuse, and a name that repeats or is reserved.
 */
export function deriveSegments(script: string): Derivation {
	const parts = script.split('&&').map((text) => ({ text, segment: parseSegment(text) }))
	const segments = parts.flatMap((part) => (part.segment === undefined ? [] : [part.segment]))
	const names = [...RESERVED, ...segments.map((segment) => segment.name.toLowerCase())]
	const repeated = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))]
	const problems = [
		...parts
			.filter((part) => part.segment === undefined)
			.map(
				(part) =>
					`prepublishOnly segment ${quote(part.text.trim())} is not \`npm test\`, \`npm run NAME\`, or \`npm run NAME -- ARGS...\`, so no complete step list can be derived`,
			),
		...segments
			.filter((segment) => !STEP_NAME.test(segment.name))
			.map(
				(segment) =>
					`prepublishOnly script ${quote(segment.args[1] ?? segment.name)} gives the step name ${quote(segment.name)}, which does not open with a letter or digit`,
			),
		...repeated.map(
			(name) =>
				`the step name ${quote(name)} repeats or is reserved: ${RESERVED.join(', ')} and every derived name are one use each`,
		),
	]
	return problems.length > 0 ? { segments: [], problems } : { segments, problems: [] }
}

/**
 * Derives the named steps of the manifest in a directory.
 *
 * @param root - The package root.
 * @returns The derived steps, or the problems, a missing manifest and a missing script among them.
 */
export function readDerivation(root: string): Derivation {
	const path = join(root, 'package.json')
	if (!existsSync(path)) return { segments: [], problems: [`no package.json in ${quote(root)}`] }
	const manifest = parseJSON(readFileSync(path, 'utf8'))
	const scripts = isRecord(manifest) ? manifest.scripts : undefined
	const script = isRecord(scripts) ? scripts.prepublishOnly : undefined
	return typeof script === 'string'
		? deriveSegments(script)
		: { segments: [], problems: ['package.json holds no string at scripts.prepublishOnly'] }
}

/**
 * Lists the problems of omissions against the steps a manifest derives.
 *
 * @param omissions - The omissions the caller gave.
 * @param segments - The derived steps; `ci` and `clean` are not among them.
 * @returns One refusal per omission that matches no derived step, listing the valid names.
 */
export function readOmissionProblems(
	omissions: readonly Omission[],
	segments: readonly Segment[],
): readonly string[] {
	const valid = segments.map((segment) => segment.name)
	return omissions
		.filter((omission) => !valid.includes(omission.name))
		.map(
			(omission) =>
				`--omit ${quote(omission.name)} matches no derived step; the valid names are ${valid.join(', ')}`,
		)
}

/**
 * Opens a file in write mode and closes it, writing no byte.
 *
 * @param path - The file to open.
 * @throws A system error when the file refuses the open.
 */
export function openWritable(path: string): void {
	closeSync(openSync(path, 'r+'))
}

/**
 * Lists the native files under a tree.
 *
 * @param root - The directory to walk, where a missing directory holds no file.
 * @returns The path of each regular file with a `.node`, `.dll`, or `.exe` extension; a link is not followed.
 */
export function collectNative(root: string): readonly string[] {
	if (!existsSync(root)) return []
	return readdirSync(root, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile() && NATIVE_FILE.test(entry.name))
		.map((entry) => join(entry.parentPath, entry.name))
}

/**
 * Lists the native files under a tree that refuse a write-mode open at this moment.
 *
 * @remarks
 * The check branches on `process.platform` because the behavior is platform-defined. Windows refuses
 * to delete a loaded image, so `npm ci` stops at `EPERM` on a held file and leaves a partial tree, and
 * a loaded image refuses a write-mode open with `EBUSY`. A host outside Windows unlinks a mapped
 * file, so the check does not run there. Any refused open counts as held, whatever its code, and the
 * omission names the code. A process whose working directory sits under the tree also stops `npm ci`,
 * and this read cannot see it.
 *
 * @param root - The directory to walk.
 * @param open - The opener. Default: `openWritable`.
 * @param platform - The host platform. Default: `process.platform`.
 * @returns Each file that refused, with the code it refused with; empty off `win32`.
 */
export function readHolders(
	root: string,
	open: OpenFunction = openWritable,
	platform: string = process.platform,
): readonly HeldFile[] {
	if (platform !== 'win32') return []
	return collectNative(root).flatMap((path) => {
		try {
			open(path)
			return []
		} catch (error) {
			const code = isRecord(error) && typeof error.code === 'string' ? error.code : 'unknown'
			return [{ path, code }]
		}
	})
}

/**
 * Reads whether this chain leaves `ci` out.
 *
 * @remarks
 * `--no-ci` wins and reads no holder.
 *
 * @param disabled - If `true`, the caller gave `--no-ci`; if `false`, the holders decide.
 * @param read - The holder reading, taken when `disabled` is false.
 * @returns The omission of `ci` as a one-member list, or an empty list when `ci` runs.
 */
export function readCiOmissions(
	disabled: boolean,
	read: () => readonly HeldFile[],
): readonly Omission[] {
	if (disabled) return [{ name: 'ci', reason: '--no-ci' }]
	const held = read()
	if (held.length === 0) return []
	const paths = held.map((file) => `${file.path} (${file.code})`).join(', ')
	return [{ name: 'ci', reason: `held by a running process: ${paths}` }]
}

/**
 * Lists the steps a chain runs.
 *
 * @param segments - The derived steps.
 * @param omitted - The steps to leave out.
 * @returns The openers then the derived steps, in order, without the omitted ones.
 */
export function selectSegments(
	segments: readonly Segment[],
	omitted: readonly Omission[],
): readonly Segment[] {
	const names = new Set(omitted.map((omission) => omission.name))
	return [...OPENERS, ...segments].filter((segment) => !names.has(segment.name))
}

/**
 * Resolves how a plan starts npm.
 *
 * @remarks
 * The `npm-cli.js` entry beside the Node binary starts with no shell on every host. Where it is
 * absent, Windows starts the `npm` shim, a `.cmd` file, through the interpreter it needs, because
 * `chain.ts` spawns with no shell; `cmd.exe` is platform-defined, and every token that reaches it
 * matched `SEGMENT_TOKEN`. Another host starts `npm` by name.
 *
 * @param binary - The Node binary. Default: `process.execPath`.
 * @param platform - The host platform. Default: `process.platform`.
 * @returns The file to spawn and the arguments that precede npm's own.
 */
export function resolveNpm(
	binary: string = process.execPath,
	platform: string = process.platform,
): NpmCommand {
	const cli = join(dirname(binary), 'node_modules', 'npm', 'bin', 'npm-cli.js')
	if (existsSync(cli)) return { file: binary, prefix: [cli] }
	return platform === 'win32'
		? { file: 'cmd.exe', prefix: ['/d', '/s', '/c', 'npm'] }
		: { file: 'npm', prefix: [] }
}

/**
 * Checks whether a step name is eligible for `--receipts` wrapping.
 *
 * @param name - The step name.
 * @returns True if the step is a read-only derived check or test step other than `test-distribution` or `test-service-*`; false otherwise.
 */
export function matchesReceiptStep(name: string): boolean {
	if (name === 'ci' || name === 'clean') return false
	if (name === 'build' || name.startsWith('build-')) return false
	if (name === 'test-distribution' || name.startsWith('test-service-')) return false
	return (
		name === 'format-check' ||
		name === 'lint-check' ||
		name === 'check' ||
		name.startsWith('check-') ||
		name === 'test' ||
		name.startsWith('test-')
	)
}

/**
 * Builds the plan `chain.ts` reads.
 *
 * @param segments - The steps to run, in order.
 * @param npm - How the plan starts npm.
 * @param journal - The journal directory whose `.receipts` subdirectory holds sidecar reports.
 * @param receipts - If `true`, wrap eligible read-only derived steps through the sibling `receipt` script; if `false`, run every step directly through npm.
 * @returns One plan entry per step.
 */
export function buildPlan(
	segments: readonly Segment[],
	npm: NpmCommand,
	journal?: string,
	receipts = false,
): readonly Step[] {
	return segments.map((segment) =>
		receipts && journal !== undefined && matchesReceiptStep(segment.name)
			? {
					name: segment.name,
					command: process.execPath,
					args: [
						RECEIPT,
						'--out',
						join(journal, '.receipts', `${segment.name}.json`),
						'--',
						npm.file,
						...npm.prefix,
						...segment.args,
					],
				}
			: {
					name: segment.name,
					command: npm.file,
					args: [...npm.prefix, ...segment.args],
				},
	)
}

/**
 * Formats the line printed and written for one omitted step.
 *
 * @param omission - The omitted step.
 * @returns `omitted NAME: REASON`.
 */
export function formatOmission(omission: Omission): string {
	return `omitted ${omission.name}: ${omission.reason}`
}

/**
 * Formats the line a dry run prints for one step.
 *
 * @param segment - The step.
 * @param receipts - If `true`, show receipt wrapping for eligible read-only derived steps; if `false`, show direct npm arguments.
 * @returns `step NAME: npm ARGS` or `step NAME: receipt -- npm ARGS`.
 */
export function formatSegment(segment: Segment, receipts = false): string {
	return receipts && matchesReceiptStep(segment.name)
		? `step ${segment.name}: receipt -- npm ${segment.args.join(' ')}`
		: `step ${segment.name}: npm ${segment.args.join(' ')}`
}

/**
 * Writes the plan and the omissions into the journal directory and removes stale run outputs.
 *
 * @param journal - The journal directory, created when absent.
 * @param plan - The plan entries.
 * @param omitted - The omitted steps; an empty list writes an empty file, so no earlier run's list
 * stays behind.
 * @param receipts - If `true`, creates the `.receipts` subdirectory for receipt sidecar reports; if
 * `false`, leaves it absent. Default: `false`.
 * @returns The reason the write failed, or undefined when it succeeded.
 */
export function writeJournal(
	journal: string,
	plan: readonly Step[],
	omitted: readonly Omission[],
	receipts = false,
): string | undefined {
	try {
		mkdirSync(journal, { recursive: true })
		rmSync(join(journal, 'result.json'), { force: true })
		rmSync(join(journal, 'reused.txt'), { force: true })
		rmSync(join(journal, '.receipts'), {
			recursive: true,
			force: true,
			maxRetries: 5,
			retryDelay: 100,
		})
		if (receipts) mkdirSync(join(journal, '.receipts'), { recursive: true })
		writeFileSync(join(journal, 'plan.json'), `${JSON.stringify(plan, null, '\t')}\n`)
		writeFileSync(
			join(journal, 'omitted.txt'),
			omitted.map((omission) => `${formatOmission(omission)}\n`).join(''),
		)
		return undefined
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
	}
}

/**
 * Lays added variables over an inherited environment by case-folded name.
 *
 * @remarks
 * A Windows environment block folds names by case, so an inherited `NPM_CONFIG_PREFER_ONLINE` would
 * outrank an added `npm_config_prefer_online`; every inherited variable whose lower-cased name an
 * added variable claims is dropped first.
 *
 * @param inherited - The environment the child would inherit.
 * @param added - The variables to set.
 * @returns The inherited variables no added name claims, followed by the added variables.
 */
export function mergeEnv(
	inherited: Readonly<Record<string, string | undefined>>,
	added: Readonly<Record<string, string>>,
): Record<string, string | undefined> {
	const claimed = new Set(Object.keys(added).map((name) => name.toLowerCase()))
	return {
		...Object.fromEntries(
			Object.entries(inherited).filter(([name]) => !claimed.has(name.toLowerCase())),
		),
		...added,
	}
}

/**
 * Builds the environment every chain step runs in.
 *
 * @remarks
 * `PATH` leads with the directory of the Node binary, so a step that names `node` reaches that
 * binary whatever the inherited `PATH` leads with. The inherited value is read by case-folded name
 * before it is dropped, because a Windows environment names it `Path`.
 *
 * @param inherited - The environment the chain would inherit. Default: `process.env`.
 * @param binary - The Node binary. Default: `process.execPath`.
 * @returns The inherited variables no added name claims, followed by `PATH` and `npm_config_prefer_online`.
 */
export function buildEnvironment(
	inherited: Readonly<Record<string, string | undefined>> = process.env,
	binary: string = process.execPath,
): Record<string, string | undefined> {
	const found = Object.entries(inherited).filter(([name]) => name.toLowerCase() === 'path')
	const path = inherited.PATH ?? found.find(([, value]) => value !== undefined)?.[1]
	return mergeEnv(inherited, {
		PATH:
			path === undefined || path === '' ? dirname(binary) : `${dirname(binary)}${delimiter}${path}`,
		npm_config_prefer_online: 'true',
	})
}

/**
 * Reads the npm entry a plan resolved.
 *
 * @param npm - How the plan starts npm.
 * @returns The `npm-cli.js` path, or the shim or command name where no entry sits beside the binary.
 */
export function readEntry(npm: NpmCommand): string {
	return npm.prefix.at(-1) ?? npm.file
}

/**
 * Reads the version npm reports through the entry the plan resolved.
 *
 * @param npm - How the plan starts npm.
 * @param env - The environment to run it in.
 * @returns The trimmed version, or undefined when the command cannot start or exits nonzero.
 */
export function readNpmVersion(
	npm: NpmCommand,
	env: Readonly<Record<string, string | undefined>>,
): string | undefined {
	const result = spawnSync(npm.file, [...npm.prefix, '--version'], {
		encoding: 'utf8',
		env,
		windowsHide: true,
		shell: false,
	})
	if (result.status !== 0) return undefined
	const [line] = result.stdout.split(/\r?\n/u)
	return line === undefined || line.trim() === '' ? undefined : line.trim()
}

/**
 * Extracts reused receipt records from one parsed `ReceiptReport` sidecar value.
 *
 * @param step - The chain step name owning the sidecar.
 * @param value - The parsed JSON value read from the sidecar file.
 * @returns Zero, one single-segment hit, or per-segment leaf hits matching the `ReceiptReport` contract.
 */
export function extractReusedFromReport(step: string, value: unknown): readonly ReusedReceipt[] {
	if (!isRecord(value)) return []
	const topCommit = typeof value.commit === 'string' ? value.commit : undefined
	const topDirty = typeof value.dirty === 'boolean' ? value.dirty : undefined
	const topRecorded =
		typeof value.recorded === 'number' && Number.isFinite(value.recorded)
			? value.recorded
			: undefined
	const segments = Array.isArray(value.segments) ? value.segments : []
	if (segments.length <= 1) {
		if (value.reused === true && typeof value.key === 'string') {
			return [
				{
					step,
					key: value.key,
					commit: topCommit,
					...(topDirty === undefined ? {} : { dirty: topDirty }),
					recorded: topRecorded,
				},
			]
		}
		return []
	}
	return segments.flatMap((segment): readonly ReusedReceipt[] => {
		if (!isRecord(segment) || segment.outcome !== 'hit' || typeof segment.key !== 'string') {
			return []
		}
		const receipt = isRecord(segment.receipt) ? segment.receipt : undefined
		const commit =
			receipt !== undefined
				? typeof receipt.commit === 'string'
					? receipt.commit
					: undefined
				: topCommit
		const dirty =
			receipt !== undefined
				? typeof receipt.dirty === 'boolean'
					? receipt.dirty
					: undefined
				: topDirty
		const recorded =
			receipt !== undefined
				? typeof receipt.recorded === 'number' && Number.isFinite(receipt.recorded)
					? receipt.recorded
					: undefined
				: topRecorded
		const gate = typeof segment.gate === 'string' && segment.gate !== '' ? segment.gate : undefined
		const name = gate === undefined || gate === step ? step : `${step}:${gate}`
		return [
			{
				step: name,
				key: segment.key,
				commit,
				...(dirty === undefined ? {} : { dirty }),
				recorded,
			},
		]
	})
}

/**
 * Reads reused receipt entries from `.receipts/*.json` sidecars inside a journal directory.
 *
 * @param journal - The journal directory.
 * @param steps - Optional ordered step names to inspect; when omitted, inspects all sorted `.json`
 * files inside `.receipts`.
 * @returns Each reused entry in step order.
 */
export function readReusedReceipts(
	journal: string,
	steps?: readonly string[],
): readonly ReusedReceipt[] {
	const directory = join(journal, '.receipts')
	if (!existsSync(directory)) return []
	const names =
		steps !== undefined
			? steps
			: readdirSync(directory, { withFileTypes: true })
					.filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
					.map((entry) => entry.name.slice(0, -'.json'.length))
					.toSorted()
	return names.flatMap((step) => {
		const path = join(directory, `${step}.json`)
		if (!existsSync(path)) return []
		try {
			return extractReusedFromReport(step, parseJSON(readFileSync(path, 'utf8')))
		} catch {
			return []
		}
	})
}

/**
 * Formats one line written to `reused.txt`.
 *
 * @param entry - The reused receipt entry.
 * @returns `<step>\t<key>\t<commit label ('dirty', commit, or 'none')>\t<recorded ?? ''>`.
 */
export function formatReusedLine(entry: ReusedReceipt): string {
	const commit = entry.dirty === true ? 'dirty' : (entry.commit ?? 'none')
	return `${entry.step}\t${entry.key}\t${commit}\t${entry.recorded === undefined ? '' : String(entry.recorded)}`
}

/**
 * Formats the summary line printed when a step reuses a receipt.
 *
 * @param entry - The reused receipt entry.
 * @returns `reused STEP: key=KEY12 commit=LABEL`, where `LABEL` is `dirty`, `COMMIT12`, or `none`.
 */
export function formatReusedSummary(entry: ReusedReceipt): string {
	const commit =
		entry.dirty === true ? 'dirty' : entry.commit === undefined ? 'none' : entry.commit.slice(0, 12)
	return `reused ${entry.step}: key=${entry.key.slice(0, 12)} commit=${commit}`
}

/**
 * Writes `reused.txt` in the journal directory, or removes it when no receipt was reused.
 *
 * @param journal - The journal directory.
 * @param reused - The reused entries recorded from `.receipts` sidecars.
 * @returns The reason the write or removal failed, or undefined when it succeeded.
 */
export function writeReused(journal: string, reused: readonly ReusedReceipt[]): string | undefined {
	const path = join(journal, 'reused.txt')
	try {
		if (reused.length === 0) {
			if (existsSync(path)) rmSync(path, { force: true })
			return undefined
		}
		writeFileSync(path, reused.map((entry) => `${formatReusedLine(entry)}\n`).join(''))
		return undefined
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
	}
}

/**
 * Writes the outcome of a chain into the journal directory.
 *
 * @param journal - The journal directory.
 * @param record - The outcome to write as `result.json`.
 * @returns The reason the write failed, or undefined when it succeeded.
 */
export function writeResult(journal: string, record: ResultRecord): string | undefined {
	try {
		writeFileSync(join(journal, 'result.json'), `${JSON.stringify(record, null, '\t')}\n`)
		return undefined
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
	}
}

/**
 * Runs the sibling chain over the plan in a journal directory, its stdio inherited.
 *
 * @param journal - The journal directory that holds `plan.json`.
 * @param env - The environment the chain runs in. Default: `buildEnvironment()`.
 * @returns The chain's exit code, or 2 when it cannot start or a signal ended it.
 */
export function runChain(
	journal: string,
	env: Record<string, string | undefined> = buildEnvironment(),
): number {
	const result = spawnSync(
		process.execPath,
		[CHAIN, '--plan', join(journal, 'plan.json'), '--journal', journal],
		{
			stdio: 'inherit',
			env,
			windowsHide: true,
			shell: false,
		},
	)
	if (result.status !== null) return result.status
	console.error(
		`steps: the chain did not finish: ${result.error?.message ?? String(result.signal)}`,
	)
	return 2
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: the chain's on a run, 0 on a dry run, 2 when the journal cannot be written
 * or the chain cannot start, 64 on usage, 65 when no complete step list can be derived or an `--omit`
 * names no derived step.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`steps: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const usage = readUsageProblem(values)
	const journal = typeof values.journal === 'string' ? values.journal : undefined
	if (usage !== undefined || journal === undefined) {
		console.error(`steps: ${usage ?? USAGE}`)
		return 64
	}
	const derivation = readDerivation(process.cwd())
	const omissions = readOmissions(values)
	const problems = [
		...derivation.problems,
		...(derivation.problems.length > 0 ? [] : readOmissionProblems(omissions, derivation.segments)),
	]
	if (problems.length > 0) {
		console.error(`steps: ${problems.join('; ')}`)
		return 65
	}
	const omitted = [
		...readCiOmissions(values['no-ci'] === true, () => readHolders('node_modules')),
		...omissions,
	]
	const receipts = values.receipts === true
	const selected = selectSegments(derivation.segments, omitted)
	const npm = resolveNpm()
	const plan = buildPlan(selected, npm, journal, receipts)
	if (values.json === true) {
		console.log(JSON.stringify({ steps: plan, omitted }))
		return 0
	}
	const lines = omitted.map((omission) => formatOmission(omission))
	if (values['dry-run'] === true) {
		console.log(
			[...selected.map((segment) => formatSegment(segment, receipts)), ...lines].join('\n'),
		)
		return 0
	}
	const failure = writeJournal(journal, plan, omitted, receipts)
	if (failure !== undefined) {
		console.error(`steps: cannot write the journal ${quote(journal)}: ${failure}`)
		return 2
	}
	for (const line of lines) console.log(line)
	console.error(`steps: plan (${String(plan.length)}): ${plan.map((step) => step.name).join(', ')}`)
	const env = buildEnvironment()
	const exit = runChain(journal, env)
	const reused = receipts
		? readReusedReceipts(
				journal,
				selected
					.filter((segment) => matchesReceiptStep(segment.name))
					.map((segment) => segment.name),
			)
		: []
	if (receipts) {
		const reusedFailure = writeReused(journal, reused)
		if (reusedFailure !== undefined) {
			console.error(`steps: cannot write reused.txt in ${quote(journal)}: ${reusedFailure}`)
			return 2
		}
		for (const entry of reused) console.log(formatReusedSummary(entry))
	}
	const record: ResultRecord = {
		exit,
		node: process.version,
		npm: readNpmVersion(npm, env),
		binary: process.execPath,
		cli: readEntry(npm),
		...(receipts ? { receipts: true, reused } : {}),
	}
	const unwritten = writeResult(journal, record)
	if (unwritten === undefined) return exit
	console.error(`steps: cannot write result.json in ${quote(journal)}: ${unwritten}`)
	return 2
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
