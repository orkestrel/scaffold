import type { ParseArgsOptionsConfig } from 'node:util'
import type { Baseline, Verb } from './types.js'
import manifest from '../../package.json' with { type: 'json' }

/**
 * Names the command the executable installs as.
 *
 * @remarks
 * `package.json`'s `bin` field is the authority for what the command is called;
 * this is the same word, so every usage line the executable prints is a command
 * a reader can paste back.
 */
export const EXECUTABLE_NAME = 'scaffold'

/**
 * Names the package this executable ships in, as its manifest declares it.
 *
 * @remarks
 * A target declaring this name is the checkout the vendored host is staged
 * from, so `repair` and `overwrite` refuse it: a write from the host would
 * replace that checkout's canon with the copy staged from it.
 */
export const PACKAGE_NAME = manifest.name

/**
 * Lists the {@link Verb} values in usage order, frozen.
 *
 * @remarks
 * The order the type declares them in, which is also the order usage lists them:
 * the verb that creates a workspace, then the verbs that only read, then the
 * ones that write to one that already exists, widest last.
 */
export const VERBS: readonly Verb[] = Object.freeze([
	'new',
	'audit',
	'surface',
	'repair',
	'catalog',
	'overwrite',
])

/**
 * Lists the {@link Baseline} values an upstream-backed surface may report, frozen.
 */
export const BASELINES: readonly Baseline[] = Object.freeze(['live', 'floor'])

/**
 * Lists the lifecycle phases of a git query, frozen.
 */
export const GIT_QUERY_PHASES = Object.freeze(['idle', 'running', 'completed', 'failed'] as const)

/**
 * Lists the events accepted by a git query lifecycle, frozen.
 */
export const GIT_QUERY_EVENTS = Object.freeze(['read', 'chunk', 'refuse', 'exit'] as const)

/** Names the exit code reporting that the target matched its plan and every step completed. */
export const EXIT_CLEAN = 0

/** Names the exit code reporting that the target drifted, or that a step failed. */
export const EXIT_DRIFT = 1

/** Names the exit code reporting that the command line was not a command. */
export const EXIT_USAGE = 2

/**
 * Describes what each exit code means, frozen.
 *
 * @remarks
 * Keyed by the code constants rather than by literals, so the usage block
 * cannot document a code the executable does not return.
 */
export const EXIT_SUMMARY: Readonly<Record<number, string>> = Object.freeze({
	[EXIT_CLEAN]: 'clean',
	[EXIT_DRIFT]: 'drift or failure',
	[EXIT_USAGE]: 'usage error',
})

/**
 * Names the machine-readable code a malformed command line reports.
 *
 * @remarks
 * The executable contributes its own codes to the failure envelope, which is why
 * that envelope's `code` is a plain string rather than a `ScaffoldErrorCode`: a
 * command line that never became a command failed before any coded package
 * operation could.
 */
export const USAGE_CODE = 'USAGE'

/** Names the machine-readable code a failure carrying no code of its own reports. */
export const FAILED_CODE = 'FAILED'

/** Holds what the failure envelope says when the raised value carried no message. */
export const FAILED_MESSAGE = 'The command failed for an unrecognized reason'

/** Names the gate chains and aggregates a writing verb lands over a generated predecessor. */
export const CHAIN_SCRIPTS: readonly string[] = Object.freeze([
	'test',
	'test:src',
	'check:src',
	'build:src',
	'build:app',
])

/**
 * Names the workspace argument the creation verb takes, as usage writes it.
 *
 * @remarks
 * The surface verb's positional arguments name candidate checkouts instead.
 */
export const NAME_ARGUMENT = '<name>'

/** Names the surface command's optional positional checkout list. */
export const CHECKOUT_ARGUMENT = '[<checkout>...]'

/**
 * Declares every option the executable accepts, as `node:util` parses them, frozen.
 *
 * @remarks
 * One table for every verb rather than one per verb, because the verb an option
 * belongs to is a domain fact the command union already fixes: parsing decides
 * only whether the word is an option at all, and {@link VERB_OPTIONS} decides
 * whether this verb takes it. No option declares a default, so the parsed keys
 * are exactly the options the caller supplied, which is what makes an option
 * offered to the wrong verb visible rather than silently absorbed. `from`
 * collects repeats because `catalog` may draw on more than one local source; a
 * verb that takes it once refuses the second.
 */
export const COMMAND_OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	src: Object.freeze({ type: 'string' }),
	app: Object.freeze({ type: 'string' }),
	bin: Object.freeze({ type: 'boolean' }),
	styles: Object.freeze({ type: 'boolean' }),
	themes: Object.freeze({ type: 'boolean' }),
	showcase: Object.freeze({ type: 'boolean' }),
	extend: Object.freeze({ type: 'string', multiple: true }),
	deps: Object.freeze({ type: 'string' }),
	groups: Object.freeze({ type: 'string' }),
	all: Object.freeze({ type: 'boolean' }),
	dirty: Object.freeze({ type: 'boolean' }),
	offline: Object.freeze({ type: 'boolean' }),
	from: Object.freeze({ type: 'string', multiple: true }),
	target: Object.freeze({ type: 'string' }),
	json: Object.freeze({ type: 'boolean' }),
})

/**
 * Describes what each option does, keyed by the token usage prints, frozen.
 *
 * @remarks
 * The key order is the glossary order. A key is the whole displayed token,
 * value placeholder included, because that token is what a reader copies and
 * what {@link VERB_OPTIONS} lists.
 */
export const OPTION_SUMMARY: Readonly<Record<string, string>> = Object.freeze({
	'--src <list>': 'the published library environments to build: core, browser, server',
	'--app <list>': 'the private application environments to build: core, browser, server',
	'--bin': 'scaffold a command-line executable at src/bin/main.ts',
	'--styles': 'select the base styles surface',
	'--themes': 'select themes; requires --styles',
	'--showcase': 'select the showcase; requires --app browser',
	'--extend <list>': 'select surface:name extensions on the selected surfaces',
	'--deps <list>': 'the @orkestrel/* packages the workspace depends on',
	'--groups <list>': 'the artifact groups to cover; every group when absent',
	'--all':
		'fetch a guide for every package the organization publishes, not the declared ones alone',
	'--dirty': 'delete from a tree carrying uncommitted changes',
	'--offline': 'use the distributed dependency and vendored-host floors without reading upstream',
	'--from <path>':
		'read the data root from a local path instead of the bundled one; catalog alone accepts it more than once',
	'--target <path>': 'the directory the verb operates on; the working directory when absent',
	'--json': 'emit one machine-readable value instead of a report',
	ORKESTREL_SCAFFOLD_REGISTRY: 'the registry base mapped to upstream.registry.base',
	ORKESTREL_SCAFFOLD_REPOSITORY: 'the repository base mapped to upstream.repository.base',
})

/**
 * Lists the options each verb takes, in usage order, frozen.
 *
 * @remarks
 * The executable's half of the frozen command union: every option a branch
 * declares is listed against its verb, and every option a branch excludes is
 * absent from it. An option a verb does not list is refused by name rather than
 * parsed and ignored.
 */
export const VERB_OPTIONS: Readonly<Record<Verb, readonly string[]>> = Object.freeze({
	new: Object.freeze([
		'--src <list>',
		'--app <list>',
		'--bin',
		'--styles',
		'--themes',
		'--showcase',
		'--extend <list>',
		'--deps <list>',
		'--offline',
		'--from <path>',
		'--target <path>',
		'--json',
	]),
	audit: Object.freeze([
		'--groups <list>',
		'--offline',
		'--from <path>',
		'--target <path>',
		'--json',
	]),
	surface: Object.freeze(['--offline', '--from <path>', '--target <path>', '--json']),
	repair: Object.freeze([
		'--groups <list>',
		'--offline',
		'--from <path>',
		'--target <path>',
		'--json',
	]),
	catalog: Object.freeze(['--all', '--from <path>', '--target <path>', '--json']),
	overwrite: Object.freeze([
		'--groups <list>',
		'--dirty',
		'--offline',
		'--from <path>',
		'--target <path>',
		'--json',
	]),
})

/**
 * Describes what each verb does, in one line, frozen.
 *
 * @remarks
 * Each line names what the verb writes, because authority is the verb's: a
 * reader deciding which one to run is deciding what they are authorizing.
 */
export const VERB_SUMMARY: Readonly<Record<Verb, string>> = Object.freeze({
	new: 'scaffold a workspace',
	audit: 'report how the target compares to its plan, writing nothing',
	surface: 'report fleet name collisions against the recorded baseline, writing nothing',
	repair: 'write each planned path the target is missing or has let drift',
	catalog: 'regenerate the package table and refresh the guide mirrors',
	overwrite:
		'do everything repair and catalog do, then delete what the plan does not own, re-declare the dependency ranges, and declare each planned dependency the manifest lacks',
})

/**
 * Matches a module specifier that names a built sheet's CSS as raw text.
 *
 * @remarks
 * The planned sheet test is the one birth-owned test whose text imports a built
 * sheet, so this is what tells it apart from a face's entry test at the same
 * `tests/src/<face>/index.test.ts` shape.
 */
export const SHEET_IMPORT_PATTERN = /from\s+(['"])[^'"]*dist\/src\/[^'"]+\.css\?raw\1/u

/**
 * Matches each import declaration whose module specifier is root-relative, capturing the specifier.
 *
 * @remarks
 * A root-relative specifier opens with one `/`. Oxlint's `import/no-absolute-path` rule
 * refuses it, while a protocol-relative `//` specifier is outside this pattern.
 */
export const ROOT_IMPORT_PATTERN = /^\s*import\s[^'"]*?(['"])(\/(?!\/)[^'"]*)\1/gmu
