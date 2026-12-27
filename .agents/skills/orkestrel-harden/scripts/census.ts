// Run from the checkout root:
//   node .agents/skills/orkestrel-harden/scripts/census.ts [--json] [--out FILE.txt|FILE.json] PATH...
// The script reads its flags with `parseArgs` in strict mode, so a flag it does not read exits 64.
// It writes a census plugin and a config that enables the plugin's one rule alone under a fresh
// directory below `tmp/`, runs the installed Oxlint with `--format json` over each PATH, a file or
// a directory, and removes the directory before it exits. Each diagnostic message carries one hit as
// JSON, with its line counted from 1 at the start of the node, so no label span is read. Readings:
//   census/implements  an exported class declaration with no implements clause;
//   census/arity       a class constructor that takes more than two parameters;
//   census/state       a string literal that is not one lowercase word, in a type alias whose name
//                      ends in Status, State, or Phase, or in an array a constant whose name ends in
//                      STATUSES, STATES, or PHASES holds;
//   census/compound    a class method or property, neither private nor protected nor computed,
//                      whose name opens with lowercase letters and then an uppercase one, other
//                      than getItem and setItem.
// Print one `reading=NAME hits=N files=N` line per reading, then one `NAME<TAB>path:line<TAB>symbol`
// row per hit, ordered by reading, path, and line. `--json` prints
// `{"readings":[{"reading","hits":[{"path","line","name"}]}]}` instead. `--out FILE` writes the
// report to FILE, `.json` with `--json` and `.txt` without, and prints the summary lines alone.
// Exit 0 after a census, whatever it counts; 2 when the linter is absent, fails, exits other than 0
// or 1, exits 1 with no hit, or reports a diagnostic other than a hit; 64 on usage, a PATH that does
// not exist, or an `--out` extension that does not match the form.
import type { ParseArgsOptionsConfig } from 'node:util'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

/** Holds the usage line printed on a usage refusal. */
export const USAGE = 'usage: census.ts [--json] [--out FILE.txt|FILE.json] PATH...'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	json: Object.freeze({ type: 'boolean' }),
	out: Object.freeze({ type: 'string' }),
})

/** Lists the readings the census reports, in report order. */
export const READINGS: readonly string[] = Object.freeze([
	'census/implements',
	'census/arity',
	'census/state',
	'census/compound',
])

/** Names the checkout-relative entry of the installed Oxlint. */
export const LINTER = 'node_modules/oxlint/bin/oxlint'

/** Names the code Oxlint prints for a census hit. */
export const CENSUS_CODE = 'census(readings)'

/**
 * Caps the parameters a constructor takes before the arity reading counts it: one primary input and
 * one options object, as `.claude/rules/patterns.md` § Options states.
 */
export const ARITY_LIMIT = 2

/** Matches a state value that is one lowercase word. */
export const STATE_VALUE_PATTERN = /^[a-z]+$/u

/** Matches the name of a type alias whose string literals the state reading reads. */
export const STATE_TYPE_PATTERN = /(?:Status|State|Phase)$/u

/** Matches the name of a constant whose array strings the state reading reads. */
export const STATE_LIST_PATTERN = /(?:^|_)(?:STATUSES|STATES|PHASES)$/u

/** Matches a member name that opens with lowercase letters and then an uppercase one. */
export const COMPOUND_PATTERN = /^[a-z]+[A-Z]/u

/** Lists the compound member names that mirror the Web Storage API and the Bootstrap plugins and keep their wording. */
export const MIRRORED_MEMBERS: readonly string[] = Object.freeze([
	'getItem',
	'setItem',
	'getInstance',
	'getOrCreateInstance',
	'handleUpdate',
	'nextWhenVisible',
	'setContent',
	'toggleEnabled',
])

/** Caps the characters of a name an error message echoes. */
export const NAME_LIMIT = 80

/** Describes the syntax-node fields the census rule reads. */
export interface CensusNode {
	readonly type: string
	readonly range: readonly [number, number]
	readonly parent?: CensusNode | null
	readonly id?: CensusNode | null
	readonly key?: CensusNode
	readonly name?: unknown
	readonly value?: unknown
	readonly kind?: string
	readonly computed?: boolean
	readonly declare?: boolean
	readonly accessibility?: string | null
	readonly implements?: readonly CensusNode[] | null
	readonly params?: readonly CensusNode[]
}

/** Describes one diagnostic the census rule reports: the node it marks and its message. */
export interface CensusReport {
	readonly node: CensusNode
	readonly message: string
}

/** Describes the parts of an Oxlint rule context the census rule reads. */
export interface CensusContext {
	readonly sourceCode: { readonly text: string }
	report(diagnostic: CensusReport): void
}

/** Maps each node selector the census rule visits to its handler. */
export type CensusVisitor = Readonly<Record<string, (node: CensusNode) => void>>

/** Describes an Oxlint rule: its metadata and the visitor it creates for one file. */
export interface CensusRule {
	readonly meta: { readonly type: string }
	create(context: CensusContext): CensusVisitor
}

/** Describes one diagnostic of Oxlint's JSON output: its code, its file, and its message. */
export interface CensusDiagnostic {
	readonly code: string
	readonly file: string
	readonly message: string
}

/** Describes one row of a reading: the file, the one-based line, and the symbol it names. */
export interface CensusRow {
	readonly path: string
	readonly line: number
	readonly name: string
}

/** Describes one hit: a row with the reading it belongs to. */
export interface CensusHit extends CensusRow {
	readonly reading: string
}

/** Describes one reading with its rows, in path and line order. */
export interface CensusReading {
	readonly reading: string
	readonly hits: readonly CensusRow[]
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
 * Parses the arguments in strict mode against `OPTIONS`, with the paths as positionals.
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
			allowPositionals: true,
		})
		return { success: true, value: { values, positionals } }
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : String(error) }
	}
}

/**
 * Checks whether a value is a non-null, non-array object.
 *
 * @param value - The value to inspect.
 * @returns True if the value is an object other than null or an array; false otherwise.
 */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Checks whether a value is a syntax node the census rule can read.
 *
 * @param value - The value to inspect.
 * @returns True if the value is an object with a string `type` and a `range` array; false otherwise.
 */
export function isCensusNode(value: unknown): value is CensusNode {
	return isRecord(value) && typeof value.type === 'string' && Array.isArray(value.range)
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
 * Describes a name for an error message, JSON-encoded and length-capped.
 *
 * @param name - The untrusted name to echo.
 * @returns The encoded name, cut where it exceeds the cap.
 */
export function describeName(name: string): string {
	return JSON.stringify(name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT)}…` : name)
}

/**
 * Turns a path into its forward-slash form relative to the working directory.
 *
 * @param path - A host path, absolute or relative.
 * @returns The relative path with forward slashes.
 */
export function normalizePath(path: string): string {
	return relative(process.cwd(), resolve(path)).replaceAll('\\', '/')
}

/**
 * Reads the name an identifier node carries.
 *
 * @param node - The node, or nothing.
 * @returns The identifier's name, or `(anonymous)` where the node carries none.
 */
export function readName(node: CensusNode | null | undefined): string {
	return typeof node?.name === 'string' ? node.name : '(anonymous)'
}

/**
 * Reads the name of the class a member node belongs to.
 *
 * @param node - A method or property node, whose parent is the class body.
 * @returns The class name, or `(anonymous)` for a class expression with no name.
 */
export function readClassName(node: CensusNode): string {
	return readName(node.parent?.parent?.id)
}

/**
 * Finds the declaration that owns a node: the nearest type alias or variable declarator above it.
 *
 * @param node - The node to climb from.
 * @returns The owning declaration, or undefined where the climb reaches the program first.
 */
export function findOwner(node: CensusNode): CensusNode | undefined {
	const parent = node.parent
	if (parent === undefined || parent === null || parent.type === 'Program') return undefined
	if (parent.type === 'TSTypeAliasDeclaration' || parent.type === 'VariableDeclarator') {
		return parent
	}
	return findOwner(parent)
}

/**
 * Reports one hit as a diagnostic whose message is the hit's JSON.
 *
 * @param context - The rule context.
 * @param node - The node the hit marks; its start decides the line.
 * @param reading - The reading the hit belongs to.
 * @param name - The symbol the hit names.
 */
export function reportHit(
	context: CensusContext,
	node: CensusNode,
	reading: string,
	name: string,
): void {
	const line = context.sourceCode.text.slice(0, node.range[0]).split(/\r\n|\n/u).length
	context.report({ node, message: JSON.stringify({ reading, line, name }) })
}

/** Reports an exported class declaration that carries no implements clause. */
export function reportImplements(context: CensusContext, node: CensusNode): void {
	const parent = node.parent?.type
	if (parent !== 'ExportNamedDeclaration' && parent !== 'ExportDefaultDeclaration') return
	if (node.declare === true || (node.implements?.length ?? 0) > 0) return
	reportHit(context, node, 'census/implements', readName(node.id))
}

/** Reports a class constructor that takes more parameters than the arity limit. */
export function reportArity(context: CensusContext, node: CensusNode): void {
	if (node.kind !== 'constructor' || !isCensusNode(node.value)) return
	if ((node.value.params?.length ?? 0) <= ARITY_LIMIT) return
	reportHit(context, node, 'census/arity', `${readClassName(node)}.constructor`)
}

/** Reports a public, non-computed class method or property whose name compounds two words. */
export function reportCompound(context: CensusContext, node: CensusNode): void {
	if (node.type === 'MethodDefinition' && node.kind !== 'method') return
	if (node.computed === true || node.key?.type !== 'Identifier') return
	if (node.accessibility === 'private' || node.accessibility === 'protected') return
	const name = readName(node.key)
	if (!COMPOUND_PATTERN.test(name) || MIRRORED_MEMBERS.includes(name)) return
	reportHit(context, node, 'census/compound', `${readClassName(node)}.${name}`)
}

/** Reports both readings a class method takes: its constructor arity and its compound name. */
export function reportMethod(context: CensusContext, node: CensusNode): void {
	reportArity(context, node)
	reportCompound(context, node)
}

/** Reports a state string that is not one lowercase word, in a state type alias or state list. */
export function reportState(context: CensusContext, node: CensusNode): void {
	const value = node.value
	if (typeof value !== 'string' || STATE_VALUE_PATTERN.test(value)) return
	const owner = findOwner(node)
	if (owner === undefined) return
	const name = readName(owner.id)
	const parent = node.parent?.type
	const typed =
		owner.type === 'TSTypeAliasDeclaration' &&
		parent === 'TSLiteralType' &&
		STATE_TYPE_PATTERN.test(name)
	const listed =
		owner.type === 'VariableDeclarator' &&
		parent === 'ArrayExpression' &&
		STATE_LIST_PATTERN.test(name)
	if (!typed && !listed) return
	reportHit(context, node, 'census/state', `${name} ${JSON.stringify(value)}`)
}

/** Declares the census rule the plugin runs: one JSON hit per diagnostic message. */
export const CENSUS_RULE: CensusRule = {
	meta: { type: 'problem' },
	create(context) {
		return {
			ClassDeclaration: (node) => reportImplements(context, node),
			MethodDefinition: (node) => reportMethod(context, node),
			PropertyDefinition: (node) => reportCompound(context, node),
			Literal: (node) => reportState(context, node),
		}
	},
}

/**
 * Renders the census plugin, which loads the census rule from this script.
 *
 * @param entry - The `file:` URL of this script or its built twin.
 * @returns The plugin module's text.
 */
export function renderPlugin(entry: string): string {
	return [
		`import { CENSUS_RULE } from ${JSON.stringify(entry)}`,
		"export default { meta: { name: 'census' }, rules: { readings: CENSUS_RULE } }",
		'',
	].join('\n')
}

/**
 * Builds the config that enables the census rule and no other rule.
 *
 * @param plugin - The path of the census plugin.
 * @returns The config object to write as JSON.
 */
export function buildConfig(plugin: string): Readonly<Record<string, unknown>> {
	return {
		plugins: ['typescript'],
		jsPlugins: [{ name: 'census', specifier: plugin.replaceAll('\\', '/') }],
		categories: { correctness: 'off', suspicious: 'off' },
		rules: { 'census/readings': 'error' },
	}
}

/**
 * Resolves the installed Oxlint entry: the working directory's copy first, then the copy this
 * script's own location resolves.
 *
 * @param root - The working directory.
 * @returns The entry's absolute path, or undefined where neither copy exists.
 */
export function resolveLinter(root: string): string | undefined {
	const local = join(root, LINTER)
	if (existsSync(local)) return local
	try {
		const manifest = createRequire(import.meta.filename).resolve('oxlint/package.json')
		const entry = join(dirname(manifest), 'bin', 'oxlint')
		return existsSync(entry) ? entry : undefined
	} catch {
		return undefined
	}
}

/**
 * Reads the diagnostics of Oxlint's JSON output.
 *
 * @param output - The text Oxlint printed.
 * @returns Each diagnostic with its code, normalized file, and message; undefined when the output is
 * no report with a `diagnostics` array.
 */
export function readDiagnostics(output: string): readonly CensusDiagnostic[] | undefined {
	const report = parseJSON(output)
	if (!isRecord(report) || !Array.isArray(report.diagnostics)) return undefined
	return report.diagnostics.filter(isRecord).map((diagnostic) => ({
		code: typeof diagnostic.code === 'string' ? diagnostic.code : '',
		file: typeof diagnostic.filename === 'string' ? normalizePath(diagnostic.filename) : '',
		message: typeof diagnostic.message === 'string' ? diagnostic.message : '',
	}))
}

/**
 * Reads one hit out of a census diagnostic.
 *
 * @param diagnostic - A diagnostic of the linter's report.
 * @returns The hit, or undefined when the code is not the census code or the message is no hit of
 * a known reading.
 */
export function parseHit(diagnostic: CensusDiagnostic): CensusHit | undefined {
	if (diagnostic.code !== CENSUS_CODE) return undefined
	const record = parseJSON(diagnostic.message)
	if (!isRecord(record)) return undefined
	const { reading, line, name } = record
	if (typeof reading !== 'string' || !READINGS.includes(reading)) return undefined
	if (typeof line !== 'number' || !Number.isInteger(line) || line < 1) return undefined
	if (typeof name !== 'string') return undefined
	return { reading, path: diagnostic.file, line, name }
}

/**
 * Orders two hits by path, then line, then symbol.
 *
 * @param left - The first hit.
 * @param right - The second hit.
 * @returns A negative number when the first hit sorts first, a positive one when the second does,
 * and zero when they tie.
 */
export function compareHits(left: CensusHit, right: CensusHit): number {
	return (
		left.path.localeCompare(right.path) ||
		left.line - right.line ||
		left.name.localeCompare(right.name)
	)
}

/**
 * Projects a hit onto the row its reading lists.
 *
 * @param hit - The hit.
 * @returns The hit's path, line, and symbol.
 */
export function hitToRow(hit: CensusHit): CensusRow {
	return { path: hit.path, line: hit.line, name: hit.name }
}

/**
 * Groups hits by reading, in report order, each reading's rows ordered by path, line, and name.
 *
 * @param hits - The hits, in any order.
 * @returns One reading per census reading, an empty one included.
 */
export function collectReadings(hits: readonly CensusHit[]): readonly CensusReading[] {
	const sorted = hits.toSorted(compareHits)
	return READINGS.map((reading) => ({
		reading,
		hits: sorted.filter((hit) => hit.reading === reading).map(hitToRow),
	}))
}

/**
 * Renders one summary line per reading: its name, its hits, and the files they fall in.
 *
 * @param readings - The grouped readings.
 * @returns One `reading=NAME hits=N files=N` line per reading.
 */
export function renderSummary(readings: readonly CensusReading[]): readonly string[] {
	return readings.map(({ reading, hits }) => {
		const files = new Set(hits.map(({ path }) => path)).size
		return `reading=${reading} hits=${String(hits.length)} files=${String(files)}`
	})
}

/**
 * Renders the census as its summary lines, then one tab-separated row per hit.
 *
 * @param readings - The grouped readings.
 * @returns The text, without a trailing line feed.
 */
export function renderCensus(readings: readonly CensusReading[]): string {
	return [
		...renderSummary(readings),
		...readings.flatMap(({ reading, hits }) =>
			hits.map(({ path, line, name }) => `${reading}\t${path}:${String(line)}\t${name}`),
		),
	].join('\n')
}

/**
 * Runs the installed Oxlint over the paths with the census config.
 *
 * @param linter - The linter entry.
 * @param config - The census config path.
 * @param paths - The paths to lint.
 * @returns The diagnostics, or undefined, with the refusal printed, when the linter fails, exits
 * other than 0 or 1, or exits 1 with no diagnostic.
 */
export function runLinter(
	linter: string,
	config: string,
	paths: readonly string[],
): readonly CensusDiagnostic[] | undefined {
	const run = spawnSync(
		process.execPath,
		[linter, '--config', config, '--format', 'json', ...paths],
		{ encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true },
	)
	const diagnostics = run.error === undefined ? readDiagnostics(run.stdout) : undefined
	// Oxlint prints a config refusal, such as a rule its plugin lacks, on standard output.
	const cause = (run.error?.message ?? (run.stderr || run.stdout)).slice(0, 2000)
	if (diagnostics === undefined || (run.status !== 0 && run.status !== 1)) {
		console.error(
			`census: the linter exited ${String(run.status ?? 'by a signal')} without a JSON report:\n${cause}`,
		)
		return undefined
	}
	if (run.status === 1 && diagnostics.length === 0) {
		console.error(`census: the linter exited 1 with no hit:\n${cause}`)
		return undefined
	}
	return diagnostics
}

/**
 * Reads the census over the paths through a plugin and config written below `tmp/`.
 *
 * @param paths - The files and directories to read, relative to the working directory.
 * @returns The grouped readings, or undefined, with the refusal printed, when the linter is absent
 * or fails, or reports a diagnostic other than a hit.
 */
export function readCensus(paths: readonly string[]): readonly CensusReading[] | undefined {
	const root = process.cwd()
	const linter = resolveLinter(root)
	if (linter === undefined) {
		console.error(`census: no installed Oxlint at ${describeName(LINTER)}; run npm ci first`)
		return undefined
	}
	mkdirSync(join(root, 'tmp'), { recursive: true })
	const directory = mkdtempSync(join(root, 'tmp', 'census-'))
	try {
		const plugin = join(directory, 'plugin.mjs')
		writeFileSync(plugin, renderPlugin(pathToFileURL(import.meta.filename).href))
		const config = join(directory, '.oxlintrc.json')
		writeFileSync(config, `${JSON.stringify(buildConfig(plugin), null, '\t')}\n`)
		const diagnostics = runLinter(linter, config, paths)
		if (diagnostics === undefined) return undefined
		const hits = diagnostics.map(parseHit)
		const foreign = diagnostics.find((_diagnostic, index) => hits[index] === undefined)
		if (foreign !== undefined) {
			console.error(
				`census: the linter reported a diagnostic that is no census hit: ${describeName(`${foreign.file} ${foreign.code} ${foreign.message}`)}`,
			)
			return undefined
		}
		return collectReadings(hits.flatMap((hit) => (hit === undefined ? [] : [hit])))
	} finally {
		rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
	}
}

/**
 * Runs the census and prints its report.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 after a census, 2 a linter failure, 64 usage.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`census: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values, positionals } = parsed.value
	if (positionals.length === 0) {
		console.error(USAGE)
		return 64
	}
	const json = values.json === true
	const out = typeof values.out === 'string' ? values.out : undefined
	const extension = json ? '.json' : '.txt'
	if (out !== undefined && extname(out) !== extension) {
		console.error(`census: --out takes FILE${extension} here, not ${describeName(out)}; ${USAGE}`)
		return 64
	}
	const missing = positionals.find((path) => !existsSync(resolve(path)))
	if (missing !== undefined) {
		console.error(`census: no file or directory at ${describeName(missing)}; ${USAGE}`)
		return 64
	}
	try {
		const readings = readCensus(positionals)
		if (readings === undefined) return 2
		const text = json ? JSON.stringify({ readings }) : renderCensus(readings)
		if (out === undefined) {
			console.log(text)
			return 0
		}
		const target = resolve(out)
		mkdirSync(dirname(target), { recursive: true })
		writeFileSync(target, `${text}\n`)
		console.log(renderSummary(readings).join('\n'))
		return 0
	} catch (error) {
		console.error(`census: ${error instanceof Error ? error.message : String(error)}`)
		return 2
	}
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
