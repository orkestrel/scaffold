// Let Vitest select each gate's tests, then compare its identities with each config/mode universe.
// Run from the checkout root:
//   node .agents/skills/orkestrel-harden/scripts/discovery.ts [--config vite.config.ts] [--projects a,b] [--cases [--report FILE.json [--bound MS]] [--history]] [--json] [--out FILE.json]
// The script reads its flags with `parseArgs` in strict mode, so a flag it does not read exits 64.
// Sections combine: `--cases` adds the case register to the census, `--json` prints the report as
// one JSON line, and `--out FILE.json` writes it with one case per line, so `rg` can search it; an
// `--out` path that does not end in `.json` exits 64.
// Roots are the package scripts no `npm run` invokes; `npm test` runs the root `test`, which stays a
// root. Follow root chains and forwarded arguments through `npm run [-s|--silent] NAME`,
// `npm run-script`, `npm test`, and `npm t`. Read a command past an environment prefix, `cross-env`,
// and a redirection. A gate is a Vitest run; list, bench, watch, dev, `--watch` without `=false`, and
// the mergeReports, listTags, and clearCache invocations are not gates. A test file counts as gated
// by a command only when `node` runs it as an argument (`node FILE`, `node --test FILE`).
// Collect an unfiltered full listing for each config/mode/root/dir, including the base config. Pass
// gate arguments verbatim except the reporter, output-file, coverage, color, cache, silent, UI,
// watch, run-mode, inspector, and standalone options; use filesOnly for file selection and full
// collection with --staticParse=false for name, tag, line, and shard selection, so runtime titles,
// setup modules, and the worker sequencer participate. Compare file/project/name/line/column
// identities without renaming projects. Preserve duplicate names within a listing and merge across
// units. Exit 2 naming the Vitest version when the option table lacks a required option.
// With --projects, list only the named projects: the universe, each gate listing, each project
// reading, the units enumerated, and the empty-project rescan carry the names, and a gate that
// reaches none of them is not listed. An exact name never lists a project outside the set, and the
// refusal for a name that matches none lists no other project either. A name holding `*` or opening
// with `!` is a Vitest pattern the script cannot match beforehand, so a gate that names projects
// keeps its own and a listing for such a name can reach projects beyond the names. Exit 64 for a
// name no project in the config matches, and skip the undiscovered scan.
// Flag ungated projects, empty chained projects, and undiscovered files under tests/ (the test
// and spec names, any extension). Report marker counts for the forms that need a ruling (`.todo`,
// `.skipIf`, `.runIf`, `.fails`, a `retry` option, a timeout option or a numeric last argument),
// read as call forms outside comments and strings; `vitest/no-focused-tests` and `vitest/no-disabled-tests` refuse `.only` and `.skip`. Report empty
// standalone workbenches without a flag: an empty project no chain containing " > " names.
// Retry when test files change during collection; refuse another change during that retry.
// The case register lists each case of every file the projects collect, without running a test.
// It writes a reader plugin (`READER_RULE`, imported by `plugin.mjs`) and a variant config that
// enables it beside `policy/no-malformed-title` under `tmp/probes/cases/`, runs the installed
// Oxlint with `--format json` over the collected files and their mirrored modules, and reads each
// place from the plugin's message, never from a label span, which counts UTF-8 bytes. A line counts
// line feeds and a column counts UTF-16 code units, both from 1, at the start of the registration
// call. Each file's projects come from Vitest's file collection, so a row stands for one case in
// one project. A row carries `project`, `file`, `line`, `column`, `path` (the describe titles),
// `title`, `form` (`literal`, `template`, `runtime`, or `each` when the case or a suite around it is
// a table; the least literal segment of the full name decides), `markers` (`.todo`, `.skipIf`,
// `.runIf`, `.fails`, `retry`, `timeout`, and `unread` for a callback passed by reference),
// `listed`, `reason` when Vitest's static list omits the case (`alias` for a binding it reads no case
// from, `title` for a title it cannot read, `skip` for a skip-mode case), `call` on a list-only row
// (a helper call the static list counts as a case, such as `tester.run`), and `flags`:
//   title       each `policy/no-malformed-title` diagnostic on the case, its suite, or its alias;
//   orphan      the top-level describe subject names no export of the mirrored module, and no
//               word of it is the module's file stem; a file with no mirror, or a mirror with an
//               `export *`, is never flagged;
//   duplicate   a literal full name another file of the same project registers, with its places;
//   unasserted  an inline callback holding no `expect*`, `assert*`, or `expectTypeOf` call;
//   delay       a `waitForDelay`, `setTimeout`, `setInterval`, or `waitForTimeout` call in the
//               inline callback, with its line, unless a comment line on the call's line or the
//               line before it reads `delay-control: REASON` with a reason; such a call is a
//               control, listed under the row's `controls` as `call`, `line`, and `reason`, printed
//               one line each, and never flagged;
//   drift       a file whose listed reader rows and static-list rows differ in count per project.
// The reader reads an import as the static list does: a renamed import by the name its module
// exports, and a namespace member (`vitest.it`) by its member name. A comma callee (`(0, it)(…)`)
// reads as no row, so the list's count of it reads as drift. No row is joined by position: the
// static list misplaces a case after an astral character or a U+2028 or U+2029. The register refuses a linter that exits other than 0 or 1, an exit 1 with no
// row, a diagnostic of another rule, a file the reader did not read, a title diagnostic outside
// every case, suite, and alias, and a file whose static-list rows the reader read none of.
// `--report FILE.json`, with `--cases`, joins a `vitest run --reporter=json` report onto the
// register. The report names no project, so every row of a file the report holds in more than one
// entry, or holds once while the register lists it under more than one project, reads
// `join: "ambiguous"` and joins nothing, as do the rows of one project that share a full name or an
// anchor. Elsewhere a report case joins the table, template, or
// runtime row whose `anchor` its location falls on, and otherwise each literal case row whose file,
// describe path, and title equal its own; a list-only row joins nothing. An `anchor` is the place a
// run with `--includeTaskLocation` locates the call at: the start of a bare callee, the property of
// a member callee (`skip` in `it.skip(…)`), and the end of a call or tagged-template callee (after
// `it.each(table)` or its closing backtick). The report locates a call whose arguments open a later
// line on a later line of the call, and a tagged-template table on the line after it, both at the
// anchor's column, so an anchor carries `last`: the call's last line, or the line after for a
// tagged-template table. A location falls on the anchor it equals, and otherwise on the latest
// anchor of its column whose lines after it, through `last`, hold the location's line. A joined
// row reads `join: "joined"` with `status` (failed
// when one case failed, passed when every case passed, and skipped otherwise), `duration` (the sum;
// a case with no duration adds 0), and `runs` (the cases it joined). Any other row reads
// `unreported`, and a table or runtime row carries a `note` naming `--includeTaskLocation` when the
// report holds no location. Each report case no row joins lists under
// `extras`, with reason `skip` when its status is `skipped` or `todo`. `--bound MS`, with
// `--report`, adds a case flag:
//   long        the file's report cases' summed duration passes MS milliseconds, with both; a
//               list-only row carries none.
// `--history`, with `--cases`, reads every report `keep.ts` kept, each `tmp/reports/KEY/START.json`
// with its `START.tree.json` (`{"commit","dirty"}`), and joins each onto the register through the
// same join: a literal row by file and full name, with no rename tracking, and a table, template,
// or runtime row by its anchor only while the file's text is the text the report ran on. For a
// clean key that holds while the key's commit holds the file and `git diff COMMIT` lists no change
// to it; for a dirty key, while the key equals the working tree's key, built as `keep.ts` builds
// it. A case of a register file whose anchors do not hold that joins no literal row is unjoined,
// counted per file.
// A report runs a row when one of the row's joined cases passed or failed in it, and then counts
// the row `failed` when one of them failed and `passed` when one passed and none failed; a report
// that joins the row with every case skipped counts it `skipped`. Each row other than a list-only
// row gains `history`: `ran` (the reports that ran it), `passed`, `failed`, `skipped`, and
// `commits` and `trees` (the distinct commits and tree keys among its runs); a row no kept report
// ran reads `ran: 0`, and the history line's `unran` count reads those rows. The
// never-failed set, the rows with a run and no failure, prints one line per row with its run and
// commit counts. It adds a case flag:
//   mixed       the row passed in one kept report and failed in another under one tree key, with
//               each such key.
// An absent or empty `tmp/reports/` reads every row as `ran: 0`. `--history` combines with
// `--report` and `--bound`; with `--json` and `--out` each row carries its `history`, and the report
// carries `history: {"reports":N,"unjoined":[{"file","cases"}]}`.
// Exit 0 with no flag, 3 with a census or case flag, 2 for missing Vitest, an option table without
// a required option, unsupported related commands, CLI/help/argument/listing/lint/output failures,
// repeated test-file changes, an absent report or one outside Vitest's JSON shape, a kept report
// that is no Vitest JSON report, one without its tree file, with a malformed tree file, or under a
// key its tree file does not name, a git failure reading a kept report's tree or the working
// tree's key (the refusal names the git command and, for a tree, each kept report on it), or
// filesystem/JSON errors; exit 64 on usage,
// `--report` or `--history` without `--cases`, and `--bound` without `--report` or with a value
// that is no number.
import type { ParseArgsOptionsConfig } from 'node:util'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual, parseArgs } from 'node:util'

/** Names the Vitest entry the census runs. */
export const VITEST = 'node_modules/vitest/vitest.mjs'

/** Lists the marker names the census counts, in report order. */
export const MARKERS: readonly string[] = [
	'.todo',
	'.skipIf',
	'.runIf',
	'.fails',
	'retry',
	'timeout',
]

/** Lists the options the scraped Vitest help table must hold before a listing runs. */
export const REQUIRED_OPTIONS: readonly string[] = [
	'--reporter',
	'--project',
	'--config',
	'--filesOnly',
	'--staticParse',
]

/** Holds the usage line printed on a usage refusal. */
export const USAGE =
	'usage: discovery.ts [--config vite.config.ts] [--projects a,b] [--cases [--report FILE.json [--bound MS]] [--history]] [--json] [--out FILE.json]'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	config: Object.freeze({ type: 'string' }),
	projects: Object.freeze({ type: 'string' }),
	cases: Object.freeze({ type: 'boolean' }),
	report: Object.freeze({ type: 'string' }),
	bound: Object.freeze({ type: 'string' }),
	history: Object.freeze({ type: 'boolean' }),
	json: Object.freeze({ type: 'boolean' }),
	out: Object.freeze({ type: 'string' }),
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

/** Names the options a gate listing drops, because they change the run and not the selection. */
export const OMITTED = new Set([
	'reporter',
	'outputFile',
	'coverage',
	'color',
	'cache',
	'silent',
	'ui',
	'watch',
	'run',
	'inspect',
	'inspectBrk',
	'standalone',
])

/** Bounds one listing, so an option that waits for input exits 2 naming its gate. */
export const LISTING_TIMEOUT = 600_000

/** Caps the characters of a name an error message echoes. */
export const NAME_LIMIT = 80

/** Names the directories a tree walk skips by default, so build output and notes stay unread. */
export const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
	'node_modules',
	'.git',
	'dist',
	'tmp',
	'.orkestrel',
	'.idea',
])

/** Names the only directories the undiscovered scan skips. */
export const UNDISCOVERED_SKIPS: ReadonlySet<string> = new Set(['node_modules', '.git'])

/** Matches the test file names the modification snapshot watches. */
export const TEST_FILE_PATTERN = /\.test\.[cm]?[jt]sx?$/u

/** Matches the test and spec file names the undiscovered scan reports. */
export const DISCOVERABLE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/u

/** Matches a test file path a `node` command can run as an argument. */
export const TEST_ARGUMENT_PATTERN = /^(?:tests|src|app)\/[A-Za-z0-9_./-]+\.test\.[cm]?ts$/u

/** Matches one command token, keeping a quoted run, an `&`-form redirection, or a separator whole. */
export const COMMAND_TOKEN_PATTERN = /\d*[<>]&[\d-]+|&>>?|(?:[^\s"';&|]+|"[^"]*"|'[^']*')+|[;&|]+/gu

/** Matches a redirection operator that takes the next token as its target. */
export const REDIRECT_OPERATOR_PATTERN = /^(?:\d*>>?|\d*<|&>>?)$/u

/** Matches a redirection that carries its target or duplicates a descriptor. */
export const REDIRECT_TARGET_PATTERN = /^(?:(?:\d*>>?|\d*<|&>>?)[^\s<>&]\S*|\d*[<>]&[\d-]+)$/u

/** Matches a leading `NAME=value` environment assignment. */
export const ENVIRONMENT_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*=/u

/** Matches a `--watch` switch that is not turned off in its own token. */
export const WATCH_PATTERN = /^(?:--watch|--watch=(?!false$).*|-w)$/u

/** Matches the reporting and cache-maintenance switches that make an invocation no gate. */
export const MAINTENANCE_PATTERN =
	/^(?:--mergeReports|--merge-reports|--listTags|--list-tags|--clearCache|--clear-cache)(?:=|$)/u

/** Matches the options and filters that make a gate select tests by name, tag, line, or shard. */
export const FULL_PATTERN =
	/^(?:-t|--testNamePattern|--test-name-pattern|--tagsFilter|--tags-filter|--shard|--(?:no-)?allowOnly|--(?:no-)?allow-only|--(?:no-)?strictTags|--(?:no-)?strict-tags)(?:=|$)/u

/** Matches a numeric literal token such as a timeout argument. */
export const NUMBER_PATTERN = /^\d[\d_]*(?:\.\d+)?(?:e\d+)?$/iu

/** Matches the quoted string literals the scanner keeps whole. */
export const STRING_PATTERN = /^(?:'(?:\\[\s\S]|[^'\\\r\n])*'|"(?:\\[\s\S]|[^"\\\r\n])*")/u

/** Matches a regular expression literal opening at a slash. */
export const REGEX_PATTERN = /^\/(?:\\.|\[(?:\\.|[^\]\\\r\n])*\]|[^/\\[\r\n])+\/[a-z]*/u

/** Matches an identifier or a number as one scanner word. */
export const WORD_PATTERN = /^(?:[\p{ID_Start}_$][\p{ID_Continue}$]*|\d[\w.]*)/u

/** Names the keywords after which a slash opens a regular expression. */
export const REGEX_KEYWORDS: ReadonlySet<string> = new Set([
	'return',
	'typeof',
	'case',
	'throw',
	'in',
	'of',
	'void',
	'delete',
	'yield',
	'await',
	'else',
	'do',
	'instanceof',
	'new',
])

/** Lists the tokens that open a bracket group. */
export const OPENERS: readonly string[] = ['(', '[', '{']

/** Lists the tokens that close a bracket group. */
export const CLOSERS: readonly string[] = [')', ']', '}']

/** Names the calls whose first argument list precedes the registration call. */
export const ARGUMENT_MODIFIERS: ReadonlySet<string> = new Set(['each', 'skipIf', 'runIf', 'for'])

/** Names the registration modifiers that need a ruling when a test file carries them. */
export const CHAIN_MARKERS: ReadonlySet<string> = new Set(['todo', 'skipIf', 'runIf', 'fails'])

/** Names the identifiers that open a test registration. */
export const REGISTRARS: ReadonlySet<string> = new Set(['it', 'test', 'describe', 'suite'])

/** Describes one Vitest command-line option read from the help table. */
export interface Option {
	readonly name: string
	readonly argument: string | undefined
}

/** Describes one test a listing collected, with the gate that names it. */
export interface Collected {
	readonly file: string
	readonly projectName: string
	readonly name: string | undefined
	readonly line: number | undefined
	readonly column: number | undefined
	readonly gate?: string | undefined
}

/** Holds one listing's tests and whether Vitest matched the project filter it was given. */
export interface Listed {
	readonly entries: readonly Collected[]
	readonly matched: boolean
}

/** Holds the tokens a gate command keeps and the position the option reader has reached. */
export interface Selection {
	readonly selected: readonly string[]
	readonly skip: number
	readonly closed: boolean
}

/** Holds the gates the root scripts reach and the files `node` commands run. */
export interface Gates {
	readonly units: readonly Gate[]
	readonly files: ReadonlyMap<string, string>
}

/** Names one config, mode, root, and dir combination a listing runs under. */
export interface Unit {
	readonly config: string | undefined
	readonly mode: string | undefined
	readonly root?: string | undefined
	readonly dir?: string | undefined
}

/** Describes one Vitest run a root script chain reaches. */
export interface Gate extends Unit {
	readonly projects: readonly string[]
	readonly chain: string
	readonly args: readonly string[]
	readonly full: boolean
}

/** Holds one unit's tests with the gate that names each and the projects it lists empty. */
export interface Listing extends Unit {
	readonly collected: readonly Collected[]
	readonly empty: readonly string[]
}

/** Pairs one unit's listing with the projects that collected a test in it. */
export interface UnitResult {
	readonly listing: Listing
	readonly populated: readonly string[]
}

/** States whether one project collected a test and whether the report calls it empty. */
export interface ProjectResult {
	readonly project: string
	readonly populated: boolean
	readonly empty: boolean
}

/** Describes one `npm` script call a command makes. */
export interface Invocation {
	readonly name: string
	readonly args: readonly string[]
	readonly ancestors: readonly string[]
	readonly shorthand: boolean
}

/** Describes one script a root chain visits, with the commands its forwarded arguments extend. */
export interface Visit {
	readonly chain: string
	readonly commands: ReadonlyArray<readonly string[]>
}

/** Describes one project row the report prints. */
export interface Project {
	readonly name: string
	readonly gate: string | undefined
	readonly files: number
	readonly tests: number
	readonly units?: readonly Unit[]
}

/** Holds one collected file with its projects and marker counts. */
export interface Census {
	readonly file: string
	readonly projects: readonly string[]
	readonly markers: Readonly<Record<string, number>>
}

/** Describes one scanner token: a word, a punctuation mark, or a whole literal. */
export interface CodeToken {
	readonly kind: 'word' | 'punct' | 'string' | 'template' | 'regex'
	readonly text: string
}

/** Holds the tokens of one source text and the index each opening bracket closes at. */
export interface CodeScan {
	readonly tokens: readonly CodeToken[]
	readonly closes: ReadonlyMap<number, number>
}

/** Holds the modifier names of a registration chain and the index of its registration call. */
export interface Chain {
	readonly names: readonly string[]
	readonly call: number
}

/** Names a run of tokens from a start index up to, and excluding, an end index. */
export interface Span {
	readonly start: number
	readonly end: number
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

/** Describes one file a tree walk found, with the modification time the snapshot reads. */
export interface WalkedFile {
	readonly path: string
	readonly modified: number
}

/**
 * Lists every regular file beneath a directory, skipping the named directories at any depth.
 *
 * @param directory - The directory to walk.
 * @param skipped - The directory names to skip. Default: {@link SKIPPED_DIRECTORIES}.
 * @returns Each file's forward-slash path and modification time, in walk order.
 * @throws Thrown when `directory` does not exist or cannot be read; check `existsSync` first.
 */
export function listFiles(
	directory: string,
	skipped: ReadonlySet<string> = SKIPPED_DIRECTORIES,
): readonly WalkedFile[] {
	const files: WalkedFile[] = []
	const pending = [directory]
	while (pending.length > 0) {
		const current = pending.pop()
		if (current === undefined) break
		for (const entry of readdirSync(current, { withFileTypes: true })) {
			if (skipped.has(entry.name)) continue
			const path = join(current, entry.name)
			if (entry.isDirectory()) pending.push(path)
			else if (entry.isFile()) {
				files.push({ path: normalizeSlashes(path), modified: statSync(path).mtimeMs })
			}
		}
	}
	return files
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
 * Reads the Vitest option table the installed CLI prints for its list command.
 *
 * @returns Each option keyed by its long, kebab, negated, and short spellings.
 * @throws Thrown when the help command fails.
 */
export function readCLIOptions(): ReadonlyMap<string, Option> {
	const help = spawnSync(process.execPath, [VITEST, 'list', '--help', '--expand-help'], {
		encoding: 'utf8',
		windowsHide: true,
	})
	if (help.status !== 0) throw new Error(help.stderr || 'Cannot read Vitest CLI options')
	// A later line that names the same flag replaces the earlier option at the earlier position.
	return new Map(
		help.stdout.split(/\r\n|\n/u).flatMap((line): Array<readonly [string, Option]> => {
			const match = /^\s+(?:(-\w), )?--([\w.-]+)(?: ([<[][^\n]*?[>\]]))?\s{2}/u.exec(line)
			const name = match?.[2]
			if (name === undefined) return []
			const option = { name: name.replace(/^no-/u, ''), argument: match?.[3] }
			return [
				[`--${name}`, option],
				...(name.startsWith('no-') ? [[`--${name.slice(3)}`, option] as const] : []),
				[`--${name.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`)}`, option],
				...(match?.[1] === undefined ? [] : [[match[1], option] as const]),
			]
		}),
	)
}

/**
 * Names the required options an option table lacks.
 *
 * @param options - The table `readCLIOptions` returned.
 * @returns Each required option the table does not hold, in required order.
 */
export function readMissingOptions(options: ReadonlyMap<string, Option>): readonly string[] {
	return REQUIRED_OPTIONS.filter((name) => !options.has(name))
}

/**
 * Reads the installed Vitest version.
 *
 * @returns The version string, or `unknown` when the manifest names none.
 */
export function readVitestVersion(): string {
	const parsed: unknown = JSON.parse(readFileSync('node_modules/vitest/package.json', 'utf8'))
	return typeof parsed === 'object' &&
		parsed !== null &&
		'version' in parsed &&
		typeof parsed.version === 'string'
		? parsed.version
		: 'unknown'
}

/**
 * Skips the options of a `node` command so the first non-option token is the runner.
 *
 * @remarks
 * An option that takes a value consumes the token after it, so that token is never read as a runner.
 *
 * @param command - The command tokens.
 * @param index - The index to start reading options at.
 * @returns The index of the first non-option token, or -1 for an eval, print, or check command.
 */
export function skipRunnerOptions(command: readonly string[], index: number): number {
	const skipped = [...command.entries()].reduce<{
		readonly next: number
		readonly found: number | undefined
	}>(
		(state, [position, option]) => {
			if (state.found !== undefined || position < state.next) return state
			if (!option.startsWith('-')) return { ...state, found: position }
			if (['-e', '--eval', '-p', '--print', '-c', '--check'].includes(option)) {
				return { ...state, found: -1 }
			}
			return {
				...state,
				next:
					position +
					([
						'-r',
						'--require',
						'--import',
						'--loader',
						'--experimental-loader',
						'--max-old-space-size',
						'--max_old_space_size',
						'-p',
						'--package',
					].includes(option)
						? 2
						: 1),
			}
		},
		{ next: index, found: undefined },
	)
	return skipped.found ?? skipped.next
}

/**
 * Finds the Vitest runner in a command.
 *
 * @param command - The command tokens, past any environment prefix.
 * @returns The runner's index, or -1 when the command does not run Vitest.
 */
export function findRunner(command: readonly string[]): number {
	const executable = basename(command[0] ?? '').replace(/\.(?:exe|cmd)$/u, '')
	const start =
		executable === 'npm'
			? command[1] === 'exec'
				? 2
				: -1
			: executable === 'node' || executable === 'npx'
				? 1
				: 0
	const index = start > 0 ? skipRunnerOptions(command, start) : start
	if (index < 0) return -1
	return ['vitest', 'vitest.mjs', 'vitest.js'].includes(
		basename(command[index] ?? '').replace(/\.cmd$/u, ''),
	)
		? index
		: -1
}

/**
 * Keeps the tokens of a gate command that select tests and drops the run-mode options.
 *
 * @remarks
 * The first `--` ends the options, so the rest of the arguments pass verbatim. A runner option that
 * takes a value consumes the argument after it, so a step below `skip` reads nothing.
 *
 * @param argv - The tokens after the Vitest runner and verb.
 * @param options - The option table `readCLIOptions` returned.
 * @returns The tokens to pass to a listing.
 */
export function readSelection(
	argv: readonly string[],
	options: ReadonlyMap<string, Option>,
): readonly string[] {
	return argv.reduce<Selection>(
		(state, token, index) => {
			if (state.closed || index < state.skip) return state
			if (token === '--') {
				return { ...state, selected: state.selected.concat(argv.slice(index)), closed: true }
			}
			if (!token.startsWith('-')) return { ...state, selected: [...state.selected, token] }
			const equals = token.indexOf('=')
			const flag = equals < 0 ? token : token.slice(0, equals)
			const positive = flag.replace(/^--no-/u, '--')
			const option = options.get(positive) ?? options.get(positive.split('.').slice(0, 1).join('.'))
			if (option === undefined || !OMITTED.has(option.name.split('.')[0] ?? '')) {
				return { ...state, selected: [...state.selected, token] }
			}
			const next = argv[index + 1]
			const valued =
				!flag.startsWith('--no-') &&
				equals < 0 &&
				next !== undefined &&
				!next.startsWith('-') &&
				(option.argument !== undefined || next === 'true' || next === 'false')
			return { ...state, skip: index + (valued ? 2 : 1) }
		},
		{ selected: [], skip: 0, closed: false },
	).selected
}

/**
 * Reads every value a named flag carries before the first `--`.
 *
 * @param argv - The tokens to read.
 * @param names - The flag spellings to read.
 * @returns Each value of the flag in either the `--flag value` or the `--flag=value` form.
 */
export function readArguments(
	argv: readonly string[],
	names: readonly string[],
): readonly string[] {
	const end = argv.indexOf('--')
	return (end < 0 ? argv : argv.slice(0, end)).flatMap((token, index) => {
		const equals = token.indexOf('=')
		if (!names.includes(equals < 0 ? token : token.slice(0, equals))) return []
		const value = equals < 0 ? argv[index + 1] : token.slice(equals + 1)
		return value !== undefined && !value.startsWith('-') ? [value] : []
	})
}

/**
 * Reads the script table of the package manifest in the working directory.
 *
 * @returns Each script name with its command text.
 */
export function readScripts(): Readonly<Record<string, string>> {
	const parsed: unknown = JSON.parse(readFileSync('package.json', 'utf8'))
	if (typeof parsed !== 'object' || parsed === null) return {}
	const scripts = Object.fromEntries(Object.entries(parsed)).scripts
	if (typeof scripts !== 'object' || scripts === null) return {}
	return Object.fromEntries(
		Object.entries(scripts).flatMap(([key, value]) =>
			typeof value === 'string' ? [[key, value] as const] : [],
		),
	)
}

/**
 * Drops the redirections from a command's tokens.
 *
 * @param tokens - The raw command tokens, quotes still attached.
 * @returns The tokens without a redirection operator, its target, or a descriptor duplication.
 */
export function stripRedirections(tokens: readonly string[]): readonly string[] {
	return tokens.filter((token, index) => {
		const previous = tokens[index - 1]
		return (
			!(previous !== undefined && REDIRECT_OPERATOR_PATTERN.test(previous)) &&
			!REDIRECT_OPERATOR_PATTERN.test(token) &&
			!REDIRECT_TARGET_PATTERN.test(token)
		)
	})
}

/**
 * Drops the leading `cross-env` word and `NAME=value` assignments from a command's tokens.
 *
 * @param tokens - The command tokens.
 * @returns The tokens from the first word that is neither, empty when the command is only a prefix.
 */
export function stripEnvironment(tokens: readonly string[]): readonly string[] {
	const start = tokens.findIndex(
		(token) => token !== 'cross-env' && !ENVIRONMENT_PATTERN.test(token),
	)
	return start < 0 ? [] : tokens.slice(start)
}

/**
 * Splits a script's text into its commands.
 *
 * @param text - The script text, with `;`, `&`, and `|` separating commands.
 * @returns The commands as tokens, past redirections and environment prefixes, quotes removed.
 */
export function readCommands(text: string): ReadonlyArray<readonly string[]> {
	const tokens = [...text.matchAll(COMMAND_TOKEN_PATTERN)].map((match) => match[0])
	// A separator token ends a command, so the commands are the runs of tokens between the cuts.
	const cuts = tokens.flatMap((token, index) => (/^[;&|]+$/u.test(token) ? [index] : []))
	return [-1, ...cuts].map((cut, at) =>
		stripEnvironment(stripRedirections(tokens.slice(cut + 1, cuts[at] ?? tokens.length))).map(
			(token) => token.replace(/["']/gu, ''),
		),
	)
}

/**
 * Lists the script calls the commands make.
 *
 * @remarks
 * Reads `npm run [-s|--silent] NAME`, `npm run-script NAME`, `npm test`, and `npm t`; the last two
 * are shorthand, which runs a script a person also starts directly. Arguments after `--` forward.
 *
 * @param commands - The commands to read.
 * @returns One invocation per script call.
 */
export function listInvocations(commands: ReadonlyArray<readonly string[]>): readonly Invocation[] {
	return commands.flatMap((command): Invocation[] => {
		const index = command.indexOf('npm')
		if (index < 0) return []
		const verb = command[index + 1]
		const separator = command.indexOf('--', index + 2)
		const args = separator < 0 ? [] : command.slice(separator + 1)
		if (verb === 'test' || verb === 't') {
			return [{ name: 'test', args, ancestors: [], shorthand: true }]
		}
		if (verb !== 'run' && verb !== 'run-script') return []
		const name = (
			separator < 0 ? command.slice(index + 2) : command.slice(index + 2, separator)
		).find((token) => !token.startsWith('-'))
		return name === undefined ? [] : [{ name, args, ancestors: [], shorthand: false }]
	})
}

/**
 * Walks the scripts a root reaches, last-pushed first, each script once per forwarded arguments.
 *
 * @param commands - The commands of every script, by name.
 * @param root - The root script the chain starts at.
 * @param pending - The invocations left to visit.
 * @param visited - The name and argument keys already visited.
 * @returns One visit per script reached, in visit order.
 */
export function walkInvocations(
	commands: Readonly<Record<string, ReadonlyArray<readonly string[]>>>,
	root: string,
	pending: readonly Invocation[],
	visited: ReadonlySet<string>,
): readonly Visit[] {
	const invocation = pending.at(-1)
	if (invocation === undefined) return []
	const rest = pending.slice(0, -1)
	const { name, args, ancestors } = invocation
	const key = JSON.stringify([name, args])
	if (visited.has(key) || ancestors.includes(name)) {
		return walkInvocations(commands, root, rest, visited)
	}
	const seen = new Set([...visited, key])
	const script = commands[name]
	if (script === undefined) return walkInvocations(commands, root, rest, seen)
	const expanded = script.map((command, index) =>
		index === script.length - 1 ? [...command, ...args] : command,
	)
	const children = listInvocations(expanded).map((entry) => ({
		...entry,
		ancestors: [...ancestors, name],
	}))
	return [
		{ chain: root === name ? name : `${root} > ${name}`, commands: expanded },
		...walkInvocations(commands, root, [...rest, ...children], seen),
	]
}

/**
 * Checks whether a command's options name a reporting or cache-maintenance invocation.
 *
 * @param before - The tokens before the first `--`.
 * @returns True if a maintenance switch is present and not turned off.
 */
export function isMaintenance(before: readonly string[]): boolean {
	return before.some(
		(token, position) =>
			MAINTENANCE_PATTERN.test(token) &&
			!token.endsWith('=false') &&
			before[position + 1] !== 'false',
	)
}

/**
 * Checks whether a command's options start watch mode.
 *
 * @param before - The tokens before the first `--`.
 * @returns True if `--watch` or `-w` is present and not turned off.
 */
export function isWatching(before: readonly string[]): boolean {
	return before.some(
		(token, position) => WATCH_PATTERN.test(token) && before[position + 1] !== 'false',
	)
}

/**
 * Reads the gate a command makes, or none when the command does not run a test selection.
 *
 * @param command - The command tokens.
 * @param chain - The root chain label.
 * @param config - The base config path, forward-slashed and relative.
 * @param options - The option table `readCLIOptions` returned.
 * @returns The gate, or undefined for a command that is no Vitest run or no gate.
 * @throws Thrown for a `related` command, which `vitest list` cannot select.
 */
export function readGate(
	command: readonly string[],
	chain: string,
	config: string,
	options: ReadonlyMap<string, Option>,
): Gate | undefined {
	const index = findRunner(command)
	if (index < 0) return undefined
	const verb = command[index + 1]
	if (verb === 'list' || verb === 'bench' || verb === 'watch' || verb === 'dev') return undefined
	const tokens = command.slice(index + (verb === 'run' ? 2 : 1))
	const separator = tokens.indexOf('--')
	const before = separator < 0 ? tokens : tokens.slice(0, separator)
	if (isMaintenance(before) || isWatching(before)) return undefined
	if (verb === 'related') {
		throw new Error(`${chain}: Vitest list exposes no related command or --related option`)
	}
	const flags = readSelection(tokens, options)
	const mode = readArguments(flags, ['--mode'])[0]
	const directory = readArguments(flags, ['--root', '-r'])[0]
	const dir = readArguments(flags, ['--dir'])[0]
	const configured = readArguments(flags, ['--config', '-c'])[0]
	const path = configured ?? (directory === undefined && dir === undefined ? config : undefined)
	return {
		config:
			path === undefined ? undefined : normalizeSlashes(relative(process.cwd(), resolve(path))),
		mode: mode === 'test' ? undefined : mode,
		...(directory === undefined ? {} : { root: directory }),
		...(dir === undefined ? {} : { dir }),
		projects: readArguments(flags, ['--project']),
		chain,
		args: configured === undefined && path !== undefined ? ['--config', path, ...flags] : flags,
		full: before.some((flag) => FULL_PATTERN.test(flag) || /:\d+(?:-\d+)?$/u.test(flag)),
	}
}

/**
 * Reads the test files a `node` command runs as its arguments.
 *
 * @param command - The command tokens.
 * @returns The test file arguments of `node FILE` or `node --test FILE...`; none for any other runner.
 */
export function readFileCredits(command: readonly string[]): readonly string[] {
	if (basename(command[0] ?? '').replace(/\.exe$/u, '') !== 'node') return []
	const first = skipRunnerOptions(command, 1)
	if (first < 0) return []
	const candidates = command.includes('--test')
		? command.slice(first)
		: command.slice(first, first + 1)
	return candidates.filter((argument) => TEST_ARGUMENT_PATTERN.test(argument))
}

/**
 * Reads the gates and node-run test files every root script chain reaches.
 *
 * @param scripts - The package scripts by name.
 * @param config - The base config path, forward-slashed and relative.
 * @param options - The option table `readCLIOptions` returned.
 * @returns The gates in visit order, and the earliest chain that runs each test file with `node`.
 */
export function readGates(
	scripts: Readonly<Record<string, string>>,
	config: string,
	options: ReadonlyMap<string, Option>,
): Gates {
	const commands = Object.fromEntries(
		Object.entries(scripts).map(([name, text]) => [name, readCommands(text)]),
	)
	// A shorthand call (`npm test`) runs a script a person also starts directly, so it stays a root.
	const invoked = new Set(
		Object.values(commands)
			.flatMap(listInvocations)
			.filter((entry) => !entry.shorthand)
			.map((entry) => entry.name),
	)
	const visits = Object.keys(scripts)
		.filter((name) => !invoked.has(name))
		.flatMap((root) =>
			walkInvocations(
				commands,
				root,
				[{ name: root, args: [], ancestors: [], shorthand: false }],
				new Set(),
			),
		)
	const units = visits.flatMap((visit) =>
		visit.commands.flatMap((command) => {
			const gate = readGate(command, visit.chain, config, options)
			return gate === undefined ? [] : [gate]
		}),
	)
	// A Map keeps the last entry of a key, so the reversed credits leave the earliest chain.
	const files = new Map(
		visits
			.flatMap((visit) =>
				visit.commands.flatMap((command) =>
					findRunner(command) >= 0
						? []
						: readFileCredits(command).map((file): [string, string] => [file, visit.chain]),
				),
			)
			.toReversed(),
	)
	return { units, files }
}

/**
 * Checks whether a project name is a literal name and not a Vitest pattern.
 *
 * @param name - The project name or pattern.
 * @returns True if the name holds no `*` and does not open with `!`.
 */
export function isConcreteName(name: string): boolean {
	return !name.includes('*') && !name.startsWith('!')
}

/**
 * Checks whether a name matches a wildcard pattern the way Vitest matches a project filter.
 *
 * @param pattern - The pattern, where `*` matches any run of characters.
 * @param name - The name to test.
 * @returns True if the whole name matches, ignoring case.
 */
export function matchesWildcard(pattern: string, name: string): boolean {
	const body = pattern
		.split('*')
		.map((part) => part.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'))
		.join('.*')
	return new RegExp(`^${body}$`, 'iu').test(name)
}

/**
 * Checks whether a gate's project filters reach a project name.
 *
 * @remarks
 * A browser instance name such as `web (chromium)` is also tested by its base name, because Vitest
 * keeps every instance of a project whose base name a positive filter matches and drops them all
 * when a negative filter matches it.
 *
 * @param filters - The gate's `--project` values, where a leading `!` negates.
 * @param name - The concrete project name.
 * @returns True if no negative filter matches and some positive filter does, or none is positive.
 */
export function matchesProjectFilter(filters: readonly string[], name: string): boolean {
	const names = [name, name.replace(/ \([^)]*\)$/u, '')]
	const negative = filters
		.filter((filter) => filter.startsWith('!'))
		.map((filter) => filter.slice(1))
	const positive = filters.filter((filter) => !filter.startsWith('!'))
	if (negative.some((pattern) => names.some((candidate) => matchesWildcard(pattern, candidate)))) {
		return false
	}
	return (
		positive.length === 0 ||
		positive.some((pattern) => names.some((candidate) => matchesWildcard(pattern, candidate)))
	)
}

/**
 * Replaces the `--project` flags of a gate's arguments.
 *
 * @param args - The gate arguments.
 * @param projects - The project names to pass in place of the existing flags.
 * @returns The arguments with one `--project NAME` pair per name, before any bare `--`.
 */
export function replaceProjects(
	args: readonly string[],
	projects: readonly string[],
): readonly string[] {
	const end = args.indexOf('--')
	const head = end < 0 ? args : args.slice(0, end)
	const tail = end < 0 ? [] : args.slice(end)
	const kept = head.filter(
		(token, index) =>
			token !== '--project' && !token.startsWith('--project=') && head[index - 1] !== '--project',
	)
	return [...kept, ...projects.flatMap((project) => ['--project', project]), ...tail]
}

/**
 * Narrows the gates to the named projects, so no listing runs for a project outside the names.
 *
 * @remarks
 * A gate with no project filter lists the named projects alone. A gate that names projects lists the
 * named ones its filters reach and is dropped when it reaches none. A pattern among the names
 * (`*`, or a leading `!`) cannot be matched beforehand, so a gate that names projects keeps them.
 *
 * @param gates - The gates the root chains reach.
 * @param named - The `--projects` names, empty for no narrowing.
 * @returns The gates to list, each with its narrowed arguments.
 */
export function narrowGates(gates: readonly Gate[], named: readonly string[]): readonly Gate[] {
	if (named.length === 0) return gates
	const concrete = named.filter(isConcreteName)
	const patterned = concrete.length < named.length
	return gates.flatMap((gate): Gate[] => {
		if (gate.projects.length === 0) return [{ ...gate, args: replaceProjects(gate.args, named) }]
		if (patterned) return [gate]
		const reached = concrete.filter((name) => matchesProjectFilter(gate.projects, name))
		return reached.length === 0 ? [] : [{ ...gate, args: replaceProjects(gate.args, reached) }]
	})
}

/**
 * Lists the tests one Vitest listing collects.
 *
 * @param args - The arguments to pass after `vitest list`.
 * @param full - True to collect each test with its name and location; false for files only.
 * @param cache - The listings already read, keyed by their arguments.
 * @returns The tests and whether the project filter matched, or undefined when Vitest refuses.
 */
export function listCollected(
	args: readonly string[],
	full: boolean,
	cache: Map<string, Listed>,
): Listed | undefined {
	const parameters = [
		...(full ? ['--includeTaskLocation', '--staticParse=false'] : ['--filesOnly']),
		...args,
	]
	const key = JSON.stringify(parameters)
	const cached = cache.get(key)
	if (cached !== undefined) return cached
	const run = readListing(parameters)
	if (isUnmatched(args, run)) {
		const unmatched = { entries: [], matched: false }
		cache.set(key, unmatched)
		return unmatched
	}
	if (run.rows === undefined) {
		console.error(trimDiagnostic(run.diagnostic))
		return undefined
	}
	const collected = run.rows.flatMap((entry): Collected[] => {
		if (typeof entry !== 'object' || entry === null) return []
		const record = Object.fromEntries(Object.entries(entry))
		const location =
			typeof record.location === 'object' && record.location !== null
				? Object.fromEntries(Object.entries(record.location))
				: {}
		if (
			typeof record.file !== 'string' ||
			(record.projectName !== undefined && typeof record.projectName !== 'string') ||
			(full && typeof record.name !== 'string')
		) {
			return []
		}
		return [
			{
				file: normalizeSlashes(relative(process.cwd(), record.file)),
				projectName: record.projectName ?? '',
				name: typeof record.name === 'string' ? record.name : undefined,
				line: typeof location.line === 'number' ? location.line : undefined,
				column: typeof location.column === 'number' ? location.column : undefined,
			},
		]
	})
	const listed = { entries: collected, matched: true }
	cache.set(key, listed)
	return listed
}

/** Describes one `vitest list` run: its exit, its standard error, its failure text, and its rows. */
export interface ListingRun {
	readonly status: number | null
	readonly stderr: string
	readonly diagnostic: string
	readonly rows: readonly unknown[] | undefined
}

/**
 * Runs `vitest list` with a JSON listing written to a temporary directory, and removes the directory.
 *
 * @param parameters - The arguments after `vitest list` and its `--json` option.
 * @returns The run, with its rows when Vitest exited 0 and wrote a JSON array; otherwise no rows and
 * the text that names the failure.
 */
export function readListing(parameters: readonly string[]): ListingRun {
	const directory = mkdtempSync(join(tmpdir(), 'discovery-'))
	const listing = join(directory, 'listing.json')
	try {
		const result = spawnSync(
			process.execPath,
			[VITEST, 'list', `--json=${listing}`, ...parameters],
			{
				encoding: 'utf8',
				maxBuffer: 64 * 1024 * 1024,
				timeout: LISTING_TIMEOUT,
				windowsHide: true,
			},
		)
		const failure = { status: result.status, stderr: result.stderr, rows: undefined }
		if (result.status !== 0 || !existsSync(listing)) {
			return {
				...failure,
				diagnostic: result.stderr || result.error?.message || result.stdout || '',
			}
		}
		const parsed: unknown = JSON.parse(readFileSync(listing, 'utf8'))
		return Array.isArray(parsed)
			? { ...failure, diagnostic: '', rows: parsed }
			: { ...failure, diagnostic: `${listing} holds no JSON array` }
	} catch (error) {
		return {
			status: null,
			stderr: '',
			diagnostic: error instanceof Error ? error.message : String(error),
			rows: undefined,
		}
	} finally {
		rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
	}
}

/**
 * Checks whether a listing refused because its project filter matched no project of its config.
 *
 * @param args - The listing's arguments.
 * @param run - The listing's run.
 * @returns True if the arguments name a project and Vitest exited 1 naming the unmatched filter.
 */
export function isUnmatched(args: readonly string[], run: ListingRun): boolean {
	return (
		args.includes('--project') &&
		run.status === 1 &&
		(run.stderr.includes('No projects matched the filter "') ||
			run.stderr.includes('The filter matched no projects:'))
	)
}

/**
 * Counts the rows Vitest's static list reads per project and file.
 *
 * @param args - The arguments that select the unit and the projects.
 * @returns Each `[project, file]` key, JSON-encoded, with its row count, none for a project filter
 * the unit's config matches no project of; undefined when Vitest refuses.
 */
export function countStaticRows(args: readonly string[]): ReadonlyMap<string, number> | undefined {
	const run = readListing(['--staticParse', ...args])
	if (isUnmatched(args, run)) return new Map()
	if (run.rows === undefined) {
		console.error(`discovery: the static list refused:\n${trimDiagnostic(run.diagnostic)}`)
		return undefined
	}
	const keys = run.rows.flatMap((entry): readonly string[] =>
		isRecord(entry) &&
		typeof entry.file === 'string' &&
		(entry.projectName === undefined || typeof entry.projectName === 'string')
			? [JSON.stringify([entry.projectName ?? '', normalizePath(entry.file)])]
			: [],
	)
	return new Map(
		[...Map.groupBy(keys, (key) => key)].map(([key, group]) => [key, group.length] as const),
	)
}

/**
 * Lists the test and spec files beneath a directory.
 *
 * @param directory - The directory to walk; a missing directory holds none.
 * @returns The forward-slash paths of every test or spec file, skipping only `node_modules` and `.git`.
 */
export function listTestFiles(directory: string): readonly string[] {
	if (!existsSync(directory)) return []
	return listFiles(directory, UNDISCOVERED_SKIPS)
		.map((file) => file.path)
		.filter((path) => DISCOVERABLE_PATTERN.test(path))
}

/**
 * Scans source text into tokens that tell code from comments and strings.
 *
 * @remarks
 * Comments are dropped. A string, a template (whole, with its expressions), and a regular expression
 * literal each become one token. A slash opens a regular expression after an operator, an opening
 * bracket, or a keyword, and divides after a word, a literal, or a closing bracket. The scanner
 * pairs each opening bracket with its closing bracket as it reads.
 */
export class CodeScanner {
	readonly #text: string
	readonly #tokens: CodeToken[] = []
	readonly #closes = new Map<number, number>()
	readonly #opened: number[] = []
	#position = 0
	#last: CodeToken | undefined = undefined

	constructor(text: string) {
		this.#text = text
	}

	scan(): CodeScan {
		while (this.#position < this.#text.length) {
			const token = this.#read()
			if (token === undefined) continue
			if (token.kind === 'punct' && OPENERS.includes(token.text)) {
				this.#opened.push(this.#tokens.length)
			}
			if (token.kind === 'punct' && CLOSERS.includes(token.text)) {
				const open = this.#opened.pop()
				if (open !== undefined) this.#closes.set(open, this.#tokens.length)
			}
			this.#tokens.push(token)
		}
		return { tokens: this.#tokens, closes: this.#closes }
	}

	#read(): CodeToken | undefined {
		const rest = this.#text.slice(this.#position)
		const skipped = /^(?:\s+|\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$))/u.exec(rest)
		if (skipped !== null) {
			this.#position += skipped[0].length
			return undefined
		}
		if (rest.startsWith('`')) return this.#take('template', this.#readTemplate())
		const quoted = STRING_PATTERN.exec(rest)
		if (quoted !== null) return this.#take('string', quoted[0])
		if (rest.startsWith('/') && this.#expectsRegex()) {
			const regex = REGEX_PATTERN.exec(rest)
			if (regex !== null) return this.#take('regex', regex[0])
		}
		const word = WORD_PATTERN.exec(rest)
		if (word !== null) return this.#take('word', word[0])
		return this.#take('punct', rest.slice(0, 1))
	}

	#take(kind: CodeToken['kind'], text: string): CodeToken {
		if (kind !== 'template') this.#position += text.length
		const token = { kind, text }
		this.#last = token
		return token
	}

	#expectsRegex(): boolean {
		const last = this.#last
		if (last === undefined) return true
		if (last.kind === 'punct') return !CLOSERS.includes(last.text)
		if (last.kind === 'word') return REGEX_KEYWORDS.has(last.text)
		return false
	}

	#readTemplate(): string {
		const start = this.#position
		this.#position += 1
		while (this.#position < this.#text.length) {
			const character = this.#text[this.#position]
			if (character === '\\') {
				this.#position += 2
			} else if (character === '`') {
				this.#position += 1
				return this.#text.slice(start, this.#position)
			} else if (this.#text.startsWith('${', this.#position)) {
				this.#position += 2
				this.#skipExpression()
			} else {
				this.#position += 1
			}
		}
		return this.#text.slice(start, this.#position)
	}

	#skipExpression(): void {
		while (this.#position < this.#text.length) {
			const token = this.#read()
			if (token?.kind !== 'punct') continue
			if (token.text === '}') return
			if (token.text === '{') this.#skipExpression()
		}
	}
}

/**
 * Checks whether a token is a punctuation mark with the given text.
 *
 * @param token - The token, or undefined past the end.
 * @param text - The punctuation text.
 * @returns True if the token is that punctuation mark.
 */
export function isPunct(token: CodeToken | undefined, text: string): boolean {
	return token?.kind === 'punct' && token.text === text
}

/**
 * Reads the modifier chain after a registrar, up to its registration call.
 *
 * @param scan - The scanned source.
 * @param at - The index after the registrar or the last chain element.
 * @param names - The modifier names read so far; an empty name marks a consumed argument group.
 * @returns The names and the index of the registration call's opening parenthesis, or undefined when
 * the tokens are no registration call.
 */
export function readChain(scan: CodeScan, at: number, names: readonly string[]): Chain | undefined {
	const token = scan.tokens[at]
	if (token === undefined) return undefined
	const last = names.at(-1) ?? ''
	if (isPunct(token, '.')) {
		const name = scan.tokens[at + 1]
		return name?.kind === 'word' ? readChain(scan, at + 2, [...names, name.text]) : undefined
	}
	if (token.kind === 'template' && ARGUMENT_MODIFIERS.has(last)) {
		return readChain(scan, at + 1, [...names, ''])
	}
	if (!isPunct(token, '(')) return undefined
	if (!ARGUMENT_MODIFIERS.has(last)) return { names, call: at }
	const close = scan.closes.get(at)
	return close === undefined ? undefined : readChain(scan, close + 1, [...names, ''])
}

/**
 * Splits a token range into its top-level arguments, jumping over bracket groups.
 *
 * @param scan - The scanned source.
 * @param start - The index the current argument starts at.
 * @param at - The index being read.
 * @param end - The index the range ends at, excluded.
 * @returns One span per non-empty argument.
 */
export function splitArguments(
	scan: CodeScan,
	start: number,
	at: number,
	end: number,
): readonly Span[] {
	if (at >= end) return start < end ? [{ start, end }] : []
	const token = scan.tokens[at]
	if (token?.kind === 'punct' && OPENERS.includes(token.text)) {
		return splitArguments(scan, start, (scan.closes.get(at) ?? at) + 1, end)
	}
	if (isPunct(token, ',')) {
		return [{ start, end: at }, ...splitArguments(scan, at + 1, at + 1, end)]
	}
	return splitArguments(scan, start, at + 1, end)
}

/**
 * Reads the property keys at the top level of an object literal's token range.
 *
 * @param scan - The scanned source.
 * @param at - The index being read.
 * @param end - The index the range ends at, excluded.
 * @returns Each key that follows `{` or `,` and precedes `:`, `,`, or `}`, quotes removed.
 */
export function readKeys(scan: CodeScan, at: number, end: number): readonly string[] {
	const token = scan.tokens[at]
	if (token === undefined || at >= end) return []
	if (token.kind === 'punct' && OPENERS.includes(token.text)) {
		return readKeys(scan, (scan.closes.get(at) ?? at) + 1, end)
	}
	const previous = scan.tokens[at - 1]
	const following = scan.tokens[at + 1]
	const spelled =
		token.kind === 'word'
			? token.text
			: token.kind === 'string'
				? token.text.slice(1, -1)
				: undefined
	const isKey =
		spelled !== undefined &&
		(isPunct(previous, '{') || isPunct(previous, ',')) &&
		(isPunct(following, ':') || isPunct(following, ',') || isPunct(following, '}'))
	return [...(isKey ? [spelled] : []), ...readKeys(scan, at + 1, end)]
}

/**
 * Reads the retry and timeout markers a registration's arguments carry.
 *
 * @param scan - The scanned source.
 * @param spans - The registration call's top-level arguments.
 * @returns A `timeout` entry for a numeric last argument after the title, and an entry for each
 * `retry` or `timeout` key of an object-literal argument.
 */
export function readArgumentMarkers(scan: CodeScan, spans: readonly Span[]): readonly string[] {
	const last = spans.at(-1)
	const lastToken = last === undefined ? undefined : scan.tokens[last.start]
	const numeric =
		spans.length >= 2 &&
		last !== undefined &&
		last.end - last.start === 1 &&
		lastToken?.kind === 'word' &&
		NUMBER_PATTERN.test(lastToken.text)
	const keys = spans.flatMap((span) =>
		isPunct(scan.tokens[span.start], '{') && scan.closes.get(span.start) === span.end - 1
			? readKeys(scan, span.start + 1, span.end - 1)
			: [],
	)
	return [
		...(numeric ? ['timeout'] : []),
		...keys.filter((key) => key === 'retry' || key === 'timeout'),
	]
}

/**
 * Reads the markers one registration carries.
 *
 * @param scan - The scanned source.
 * @param index - The index of the registrar identifier.
 * @returns The chain markers (`.todo`, `.skipIf`, `.runIf`, `.fails`) and the argument markers.
 */
export function readHits(scan: CodeScan, index: number): readonly string[] {
	const chain = readChain(scan, index + 1, [])
	if (chain === undefined) return []
	const close = scan.closes.get(chain.call)
	const spans =
		close === undefined ? [] : splitArguments(scan, chain.call + 1, chain.call + 1, close)
	return [
		...chain.names.filter((name) => CHAIN_MARKERS.has(name)).map((name) => `.${name}`),
		...readArgumentMarkers(scan, spans),
	]
}

/**
 * Counts the markers a scanned test file carries, as call forms outside comments and strings.
 *
 * @param scan - The scanned source.
 * @returns Each marker with a nonzero count, in marker order.
 */
export function readMarkers(scan: CodeScan): Readonly<Record<string, number>> {
	const hits = scan.tokens.flatMap((token, index) =>
		token.kind === 'word' && REGISTRARS.has(token.text) && !isPunct(scan.tokens[index - 1], '.')
			? readHits(scan, index)
			: [],
	)
	return Object.fromEntries(
		MARKERS.map((marker) => [marker, hits.filter((hit) => hit === marker).length] as const).filter(
			([, count]) => count > 0,
		),
	)
}

/**
 * Counts the markers of a test file on disk.
 *
 * @param file - The test file path.
 * @returns Each marker with a nonzero count.
 */
export function countMarkers(file: string): Readonly<Record<string, number>> {
	return readMarkers(new CodeScanner(readFileSync(file, 'utf8')).scan())
}

/**
 * Runs one read per item in order and stops at the first refusal, so no later read spawns.
 *
 * @param items - The items to read.
 * @param read - The read for one item; undefined refuses.
 * @returns The readings in order, or undefined once any read refuses.
 */
export function collectResults<Item, Value>(
	items: readonly Item[],
	read: (item: Item) => Value | undefined,
): readonly Value[] | undefined {
	return items.reduce<readonly Value[] | undefined>((results, item) => {
		if (results === undefined) return undefined
		const result = read(item)
		return result === undefined ? undefined : [...results, result]
	}, [])
}

/**
 * Checks whether two units run under the same config, mode, root, and dir.
 *
 * @param left - The first unit.
 * @param right - The second unit.
 * @returns True if every field is equal.
 */
export function isSameUnit(left: Unit, right: Unit): boolean {
	return (
		left.config === right.config &&
		left.mode === right.mode &&
		left.root === right.root &&
		left.dir === right.dir
	)
}

/**
 * Builds the arguments that select a unit's config, mode, root, and dir.
 *
 * @param unit - The unit.
 * @returns The arguments to pass to `vitest list`.
 */
export function readUnitArguments(unit: Unit): readonly string[] {
	return [
		...(unit.config === undefined ? [] : ['--config', unit.config]),
		...(unit.mode === undefined ? [] : ['--mode', unit.mode]),
		...(unit.root === undefined ? [] : ['--root', unit.root]),
		...(unit.dir === undefined ? [] : ['--dir', unit.dir]),
	]
}

/**
 * Reads one unit's universe, gate selections, and project readings.
 *
 * @param unit - The unit to read.
 * @param named - The `--projects` names; the universe and every listing carry them when present.
 * @param gates - The narrowed gates.
 * @param cache - The listings already read.
 * @returns The unit's reading, or undefined when a listing refuses.
 */
export function readUnit(
	unit: Unit,
	named: readonly string[],
	gates: Gates,
	cache: Map<string, Listed>,
): UnitResult | undefined {
	const reached = gates.units.filter((gate) => isSameUnit(gate, unit))
	const parameters = readUnitArguments(unit)
	const universeArguments = [...parameters, ...named.flatMap((name) => ['--project', name])]
	const universe = listCollected(universeArguments, true, cache)
	if (universe === undefined) return undefined
	const collected = universe.entries
	const selected = collectResults(reached, (gate) => {
		const selection = isDeepStrictEqual(gate.args, universeArguments)
			? collected
			: listCollected(gate.args, gate.full, cache)?.entries
		if (selection === undefined) {
			console.error(`discovery: gate ${gate.chain}: vitest list refused ${gate.args.join(' ')}`)
			return undefined
		}
		return {
			gate,
			identities: new Set(
				selection.map((entry) =>
					JSON.stringify([
						entry.file,
						entry.projectName,
						...(gate.full ? [entry.name, entry.line, entry.column] : []),
					]),
				),
			),
		}
	})
	if (selected === undefined) return undefined
	const candidates = named.length === 0 ? reached.flatMap((gate) => gate.projects) : named
	const projects = collectResults(
		[...new Set(candidates)].filter(isConcreteName),
		(project): ProjectResult | undefined => {
			if (
				selected.some(
					({ gate, identities }) =>
						gate.projects.length === 1 && gate.projects[0] === project && identities.size > 0,
				)
			) {
				return { project, populated: true, empty: false }
			}
			const selection = listCollected([...parameters, '--project', project], false, cache)
			if (selection === undefined) return undefined
			return {
				project,
				populated: selection.entries.length > 0,
				empty:
					selection.entries.length === 0 &&
					(reached.some((gate) => gate.projects.includes(project)) || named.includes(project)) &&
					(named.length === 0 || named.includes(project)),
			}
		},
	)
	if (projects === undefined) return undefined
	return {
		listing: {
			...unit,
			collected: collected.map((entry) => ({
				...entry,
				gate: selected.find(({ gate, identities }) =>
					identities.has(
						JSON.stringify([
							entry.file,
							entry.projectName,
							...(gate.full ? [entry.name, entry.line, entry.column] : []),
						]),
					),
				)?.gate.chain,
			})),
			empty: projects.filter(({ empty }) => empty).map(({ project }) => project),
		},
		populated: projects.filter(({ populated }) => populated).map(({ project }) => project),
	}
}

/**
 * Reads the listing of every unit the narrowed gates reach.
 *
 * @param config - The base config path.
 * @param named - The `--projects` names.
 * @param gates - The narrowed gates.
 * @returns One listing per unit, or undefined when a listing refuses.
 */
export function collectListings(
	config: string,
	named: readonly string[],
	gates: Gates,
): readonly Listing[] | undefined {
	const base: Unit = { config, mode: undefined }
	// A gate joins the units unless the base unit or an earlier gate already names the same unit.
	const units: readonly Unit[] = [
		base,
		...gates.units
			.filter(
				(gate, index) =>
					![base, ...gates.units.slice(0, index)].some((unit) => isSameUnit(unit, gate)),
			)
			.map((gate) => ({
				config: gate.config,
				mode: gate.mode,
				...(gate.root === undefined ? {} : { root: gate.root }),
				...(gate.dir === undefined ? {} : { dir: gate.dir }),
			})),
	]
	// A listing is a memo keyed by its arguments: each key is written once, on its first miss.
	const cache = new Map<string, Listed>()
	const results = collectResults(units, (unit) => readUnit(unit, named, gates, cache))
	if (results === undefined) return undefined
	const listings = results.map(({ listing }) => listing)
	const populated = new Set(results.flatMap((result) => result.populated))
	// A project empty under one unit may still list tests under another, so each unit is asked for it.
	const rescans = collectResults(
		[...new Set(listings.flatMap((listing) => listing.empty))]
			.filter((name) => !populated.has(name))
			.flatMap((name) => units.map((unit) => ({ name, unit }))),
		({ name, unit }) => {
			const selection = listCollected([...readUnitArguments(unit), '--project', name], false, cache)
			return selection === undefined ? undefined : { name, listed: selection.entries.length > 0 }
		},
	)
	if (rescans === undefined) return undefined
	const resolved = new Set([
		...populated,
		...rescans.filter(({ listed }) => listed).map(({ name }) => name),
	])
	return listings.map((listing) => ({
		...listing,
		empty: listing.empty.filter((name) => !resolved.has(name)),
	}))
}

/**
 * Names the `--projects` entries the base config's projects do not match.
 *
 * @param unit - The base unit.
 * @param named - The `--projects` names.
 * @param cache - The listings already read.
 * @returns The names Vitest matched to no project, or undefined when a listing refuses.
 */
export function readUnmatched(
	unit: Unit,
	named: readonly string[],
	cache: Map<string, Listed>,
): readonly string[] | undefined {
	const matches = collectResults(named, (name) => {
		const listed = listCollected([...readUnitArguments(unit), '--project', name], false, cache)
		return listed === undefined ? undefined : { name, matched: listed.matched }
	})
	return matches?.filter(({ matched }) => !matched).map(({ name }) => name)
}

/**
 * Identifies a collected test by its file, project, name, and location.
 *
 * @param entry - The collected test.
 * @returns A key two listings share for the same test.
 */
export function identifyCollected(entry: Collected): string {
	return JSON.stringify([entry.file, entry.projectName, entry.name, entry.line, entry.column])
}

/**
 * Merges the tests of several listings into one list.
 *
 * @remarks
 * The same test listed twice in one listing is two occurrences, and the same occurrence listed by
 * two listings is one test: the last listing's fields win, and the gate is the last one any named.
 *
 * @param listings - The listings to merge.
 * @returns The merged tests.
 */
export function mergeCollected(listings: readonly Listing[]): readonly Collected[] {
	const keyed = listings.flatMap((listing) => {
		const positions = new Map(
			[...Map.groupBy(listing.collected, identifyCollected).values()].flatMap((group) =>
				group.map((entry, position) => [entry, position + 1] as const),
			),
		)
		return listing.collected.map((entry) => ({
			entry,
			key: JSON.stringify([identifyCollected(entry), positions.get(entry)]),
		}))
	})
	return [...Map.groupBy(keyed, ({ key }) => key).values()].flatMap((group) => {
		const last = group.at(-1)
		return last === undefined
			? []
			: [
					{
						...last.entry,
						gate: group.findLast(({ entry }) => entry.gate !== undefined)?.entry.gate,
					},
				]
	})
}

/**
 * Reads the modification times of every test file the census can collect.
 *
 * @param gates - The narrowed gates, whose roots and dirs add watched directories.
 * @returns A JSON text two reads share when no test file changed.
 */
export function readSnapshot(gates: Gates): string {
	const bases = [
		process.cwd(),
		...gates.units.flatMap((gate) =>
			[gate.root, gate.dir].filter((path) => path !== undefined).map((path) => resolve(path)),
		),
	]
	const roots = new Set(bases.flatMap((base) => [base, join(base, 'tmp/probes')]))
	// A later listing of the same path replaces the earlier modification time at the earlier position.
	const files = new Map(
		[...roots].flatMap((root) =>
			existsSync(root)
				? listFiles(root)
						.filter((file) => TEST_FILE_PATTERN.test(file.path))
						.map((file) => [file.path, file.modified] as const)
				: [],
		),
	)
	return JSON.stringify([...files].sort(([left], [right]) => left.localeCompare(right)))
}

/**
 * Reads the listings, repeating once when a test file changed during the first read.
 *
 * @param config - The base config path.
 * @param named - The `--projects` names.
 * @param gates - The narrowed gates.
 * @param attempt - The attempt number, zero for the first.
 * @returns One listing per unit, or undefined when a listing refuses.
 * @throws Thrown when test files changed during both attempts.
 */
export function collectStableListings(
	config: string,
	named: readonly string[],
	gates: Gates,
	attempt = 0,
): readonly Listing[] | undefined {
	const before = readSnapshot(gates)
	const listings = collectListings(config, named, gates)
	if (before === readSnapshot(gates)) return listings
	if (attempt === 1) throw new Error('Test files changed during both census attempts')
	return collectStableListings(config, named, gates, attempt + 1)
}

/** Names the linter entry, under the working directory, that the case register runs. */
export const LINTER = 'node_modules/oxlint/bin/oxlint'

/** Names the directory, under the working directory, that keeps the register's plugin and config. */
export const CASES_ROOT = 'tmp/probes/cases'

/** Names the rule id of the title grammar the register reads its title flags from. */
export const TITLE_RULE = 'policy/no-malformed-title'

/** Names the code Oxlint prints for a title rule diagnostic. */
export const TITLE_CODE = 'policy(no-malformed-title)'

/** Names the code Oxlint prints for a reader record. */
export const READER_CODE = 'register(cases)'

/** Caps the characters of the paths one linter run takes, inside the Windows command-line limit. */
export const PATH_BUDGET = 8000

/** Names the binding names whose call registers a suite. */
export const SUITE_NAMES: ReadonlySet<string> = new Set(['describe', 'suite'])

/** Names the wrapper nodes the reader reads through to the expression each holds. */
export const WRAPPERS: ReadonlySet<string> = new Set([
	'TSAsExpression',
	'TSNonNullExpression',
	'TSSatisfiesExpression',
	'TSTypeAssertion',
	'ParenthesizedExpression',
])

/** Names the callee properties whose call returns a registration function instead of registering. */
export const FACTORIES: ReadonlySet<string> = new Set([
	'each',
	'for',
	'skipIf',
	'runIf',
	'extend',
	'scoped',
	'override',
])

/** Names every Vitest modifier a registration chain can carry between its binding and its call. */
export const MODIFIERS: ReadonlySet<string> = new Set([
	'concurrent',
	'each',
	'extend',
	'fails',
	'for',
	'only',
	'override',
	'runIf',
	'scoped',
	'sequential',
	'shuffle',
	'skip',
	'skipIf',
	'todo',
])

/** Names the modifiers that register one case per table row. */
export const TABLES: ReadonlySet<string> = new Set(['each', 'for'])

/** Names the calls through which a case body waits a fixed time. */
export const DELAYS: ReadonlySet<string> = new Set([
	'waitForDelay',
	'setTimeout',
	'setInterval',
	'waitForTimeout',
])

/** Matches one trimmed comment line that admits a fixed delay as a control and captures its reason. */
export const DELAY_CONTROL_PATTERN = /^delay-control:\s*(\S[\s\S]*)$/u

/** Matches the name of a call the register reads as an assertion. */
export const ASSERTION_PATTERN = /^(?:expect|assert)/u

/** Lists the extensions a mirrored module resolves through, in resolution order. */
export const MODULE_EXTENSIONS: readonly string[] = ['.ts', '.tsx', '.mts', '.cts']

/** Matches each identifier word of a describe subject. */
export const SUBJECT_PATTERN = /[\p{ID_Start}$_][\p{ID_Continue}$]*/gu

/** Lists the case flags in report order. */
export const FLAG_ORDER: readonly string[] = [
	'title',
	'orphan',
	'duplicate',
	'unasserted',
	'delay',
	'drift',
	'long',
	'mixed',
]

/** Lists the join readings in report order. */
export const JOIN_ORDER: readonly CaseJoin[] = ['joined', 'unreported', 'ambiguous']

/** Matches a `--bound` value: a number of milliseconds. */
export const BOUND_PATTERN = /^\d+(?:\.\d+)?$/u

/** Names the directory, relative to the working directory, where `keep.ts` keeps reports. */
export const REPORTS = 'tmp/reports'

/** Matches the name of a report `keep.ts` kept, `START.json`, and never its `START.tree.json`. */
export const KEPT_PATTERN = /^(\d+)\.json$/u

/** Matches a tree key: a commit, then `-` and a SHA-256 digest for a dirty tree. */
export const KEY_PATTERN = /^([0-9a-f]{40,64})(?:-([0-9a-f]{64}))?$/u

/** Holds the note on a row a report without locations cannot join by place. */
export const LOCATION_NOTE =
	'the report carries no location; rerun Vitest with --includeTaskLocation to join this row by place'

/** Names how a title is spelled: a literal, a template with substitutions, or another expression. */
export type TitleForm = 'literal' | 'template' | 'runtime'

/** Names how a case's full name is spelled; `each` marks a table at the case or a suite around it. */
export type CaseForm = TitleForm | 'each'

/** Names the mode a registration chain or its options select. */
export type CaseMode = 'run' | 'skip' | 'todo' | 'only'

/** Names why Vitest's static list omits a case. */
export type CaseReason = 'alias' | 'title' | 'skip'

/** Names how a registration passes its callback. */
export type CaseCallback = 'inline' | 'reference' | 'none'

/** Names the part a recorded call plays: a case, a suite, or a helper call the static list counts. */
export type CallRole = 'case' | 'suite' | 'helper'

/** Names how a row reads against a test report: joined, absent from it, or in a file it cannot place. */
export type CaseJoin = 'joined' | 'unreported' | 'ambiguous'

/** Names a joined row's status: the worst of its report rows, failed before skipped before passed. */
export type CaseStatus = 'failed' | 'skipped' | 'passed'

/** Describes the syntax-node fields the reader rule inspects. */
export interface ReaderNode {
	readonly type: string
	readonly range: readonly [number, number]
	readonly name?: unknown
	readonly value?: unknown
	readonly computed?: boolean
	readonly operator?: unknown
	readonly expression?: unknown
	readonly object?: ReaderNode
	readonly property?: ReaderNode
	readonly callee?: ReaderNode
	readonly tag?: ReaderNode
	readonly left?: ReaderNode
	readonly right?: ReaderNode
	readonly consequent?: ReaderNode
	readonly alternate?: ReaderNode | null
	readonly argument?: ReaderNode | null
	readonly arguments?: readonly ReaderNode[]
	readonly expressions?: readonly ReaderNode[]
	readonly quasis?: readonly ReaderNode[]
	readonly properties?: readonly ReaderNode[]
	readonly key?: ReaderNode
	readonly id?: ReaderNode | null
	readonly init?: ReaderNode | null
	readonly declaration?: ReaderNode | null
	readonly declarations?: readonly ReaderNode[]
	readonly specifiers?: readonly ReaderNode[]
	readonly exported?: ReaderNode | null
	readonly local?: ReaderNode
	readonly imported?: ReaderNode
	readonly source?: ReaderNode | null
}

/** Describes one diagnostic the reader rule reports: the node it marks and its message. */
export interface ReaderReport {
	readonly node: ReaderNode
	readonly message: string
}

/** Describes one comment Oxlint reads out of a file: its text without delimiters and its range. */
export interface ReaderComment {
	readonly value: string
	readonly range: readonly [number, number]
}

/** Describes the parts of an Oxlint rule context the reader rule reads. */
export interface ReaderContext {
	readonly sourceCode: {
		readonly text: string
		getAllComments(): readonly ReaderComment[]
	}
	report(diagnostic: ReaderReport): void
}

/** Maps each node selector the reader rule visits to its handler. */
export type ReaderVisitor = Readonly<Record<string, (node: ReaderNode) => void>>

/** Describes an Oxlint rule: its metadata and the visitor it creates for one file. */
export interface ReaderRule {
	readonly meta: { readonly type: string }
	create(context: ReaderContext): ReaderVisitor
}

/** Describes a title as the reader reads it: its text and its form. */
export interface ReaderTitle {
	readonly title: string
	readonly form: TitleForm
}

/** Describes how a call passes its callback, with the inline callback's range. */
export interface ReaderCallback {
	readonly callback: CaseCallback
	readonly body?: readonly [number, number]
}

/** Describes a call the reader records before it counts the calls inside its callback. */
export interface ReaderCandidate extends ReaderTitle, ReaderCallback {
	readonly record: 'call'
	readonly start: number
	readonly end: number
	readonly anchor?: number
	readonly tagged?: boolean
	readonly root: string
	readonly properties: readonly string[]
	readonly chained: boolean
	readonly task: boolean
	readonly mode: CaseMode
	readonly markers: readonly string[]
}

/**
 * Describes a fixed-delay call: its name, its offset, and the reason a `delay-control:` comment
 * admits it under, when one does.
 */
export interface ReaderDelay {
	readonly call: string
	readonly start: number
	readonly control?: string
}

/** Describes a recorded call with the assertion count and the delay calls of its inline callback. */
export interface ReaderCall extends ReaderCandidate {
	readonly assertions: number
	readonly delays: readonly ReaderDelay[]
}

/** Describes a binding of a registration function under a name of the file's own. */
export interface ReaderAlias {
	readonly record: 'alias'
	readonly name: string
	readonly suite: boolean
	readonly start: number
	readonly end: number
}

/** Describes one name a module exports. */
export interface ReaderExport {
	readonly record: 'export'
	readonly name: string
}

/** Marks a module that re-exports every name of another, so its exports cannot be listed. */
export interface ReaderStar {
	readonly record: 'star'
}

/** Marks a file the reader read. */
export interface ReaderFile {
	readonly record: 'file'
}

/** Describes a binding a file imports under a name other than the one its module exports. */
export interface ReaderRename {
	readonly record: 'rename'
	readonly name: string
	readonly imported: string
}

/** Describes a namespace binding a file imports, `import * as NAME`. */
export interface ReaderNamespace {
	readonly record: 'namespace'
	readonly name: string
}

/** Describes one record the reader rule reports, discriminated by `record`. */
export type ReaderRecord =
	| ReaderFile
	| ReaderExport
	| ReaderStar
	| ReaderAlias
	| ReaderRename
	| ReaderNamespace
	| ReaderCall

/** Describes the name a call registers through: its binding and its modifier chain. */
export interface CallName {
	readonly root: string
	readonly properties: readonly string[]
}

/** Describes one recorded case or list-only call with what the register derives from its suites. */
export interface ReadCase {
	readonly call: ReaderCall
	readonly role: 'case' | 'helper'
	readonly suites: readonly ReaderCall[]
	readonly form: CaseForm
	readonly listed: boolean
	readonly reason: CaseReason | undefined
}

/** Describes one case flag and its evidence, discriminated by `flag`. */
export type CaseFlag =
	| { readonly flag: 'title'; readonly line: number; readonly message: string }
	| { readonly flag: 'orphan'; readonly subject: string; readonly module: string }
	| { readonly flag: 'duplicate'; readonly places: readonly string[] }
	| { readonly flag: 'unasserted'; readonly lines: readonly [number, number] }
	| { readonly flag: 'delay'; readonly call: string; readonly line: number }
	| { readonly flag: 'drift'; readonly reader: number; readonly list: number }
	| { readonly flag: 'long'; readonly duration: number; readonly bound: number }
	| { readonly flag: 'mixed'; readonly keys: readonly string[] }

/** Describes a fixed-delay call a `delay-control:` comment admits: its name, its line, and its reason. */
export interface DelayControl {
	readonly call: string
	readonly line: number
	readonly reason: string
}

/** Describes one row of the case register. */
export interface CaseRow {
	readonly project: string
	readonly file: string
	readonly line: number
	readonly column: number
	readonly path: readonly string[]
	readonly title: string
	readonly form: CaseForm
	readonly markers: readonly string[]
	readonly listed: boolean
	readonly reason?: CaseReason
	readonly call?: string
	readonly anchor?: Anchor
	readonly join?: CaseJoin
	readonly status?: CaseStatus
	readonly duration?: number
	readonly runs?: number
	readonly note?: string
	readonly history?: RowHistory
	readonly controls?: readonly DelayControl[]
	readonly flags: readonly CaseFlag[]
}

/**
 * Describes a row's runs across the kept reports: the reports that ran it, passed it, failed it,
 * and joined it with every case skipped, and the distinct commits and tree keys among its runs.
 */
export interface RowHistory {
	readonly ran: number
	readonly passed: number
	readonly failed: number
	readonly skipped: number
	readonly commits: number
	readonly trees: number
}

/** Describes how one kept report read a row: the report's tree key and commit, and the row's status. */
export interface RowOutcome {
	readonly key: string
	readonly commit: string
	readonly status: CaseStatus
}

/** Describes the tree file `keep.ts` writes beside a kept report. */
export interface Sidecar {
	readonly commit: string
	readonly dirty: boolean
}

/** Describes one kept report: its path, its tree key, the tree its sidecar records, and the report. */
export interface KeptReport extends Sidecar {
	readonly path: string
	readonly key: string
	readonly report: TestReport
}

/** Describes a kept report with each of its files whose text is the text the report ran on. */
export interface KeptRun extends KeptReport {
	readonly held: ReadonlySet<string>
}

/** Describes a register file and the count of its report cases the anchor rule left unjoined. */
export interface UnjoinedFile {
	readonly file: string
	readonly cases: number
}

/** Describes the rows with their history and each file's anchored cases left unjoined. */
export interface HistoryResult {
	readonly rows: readonly CaseRow[]
	readonly unjoined: readonly UnjoinedFile[]
}

/** Describes the files a commit holds that the working tree holds unchanged. */
export interface Unchanged {
	readonly commit: string
	readonly files: ReadonlySet<string>
}

/** Describes one finished git command: its exit status, its standard output, and its standard error. */
export interface GitRun {
	readonly status: number | null
	readonly stdout: string
	readonly stderr: string
}

/** Describes the checkout a git read runs in: its top directory and its `HEAD` commit. */
export interface Head {
	readonly top: string
	readonly commit: string
}

/**
 * Describes where a report locates a table, template, or runtime row: its place, and the last line a
 * location of it falls on, which is its call's last line, or the line after for a tagged-template
 * table.
 */
export interface Anchor extends Place {
	readonly last: number
}

/** Describes one case a Vitest JSON report holds, with its file relative to the working directory. */
export interface ReportCase {
	readonly file: string
	readonly path: readonly string[]
	readonly title: string
	readonly status: string
	readonly duration: number | undefined
	readonly location: Place | undefined
}

/** Describes one `testResults` entry of a Vitest JSON report: its file and its assertion results. */
export interface ReportSuite {
	readonly name: string
	readonly assertionResults: readonly unknown[]
}

/** Describes a Vitest JSON report: its cases, and how many `testResults` entries hold each file. */
export interface TestReport {
	readonly cases: readonly ReportCase[]
	readonly files: ReadonlyMap<string, number>
}

/** Describes how a report value read: the report, or the refusal naming its first malformed entry. */
export type ReportResult =
	| { readonly success: true; readonly value: TestReport }
	| { readonly success: false; readonly error: string }

/** Describes a report case that no register row joins, with `skip` when it did not run. */
export interface ExtraRow {
	readonly file: string
	readonly path: readonly string[]
	readonly title: string
	readonly status: string
	readonly duration?: number
	readonly line?: number
	readonly column?: number
	readonly reason?: 'skip'
}

/** Describes the register's rows after a report join, and each report case no row joined. */
export interface JoinResult {
	readonly rows: readonly CaseRow[]
	readonly extras: readonly ExtraRow[]
}

/** Describes one row of a file before the register assigns its projects. */
export type FileCase = Omit<CaseRow, 'project'>

/** Describes one place in a source text: a line and a column, both from 1. */
export interface Place {
	readonly line: number
	readonly column: number
}

/** Describes one diagnostic Oxlint printed: its code, file, message, and label byte offset. */
export interface LintDiagnostic {
	readonly code: string
	readonly file: string
	readonly message: string
	readonly offset: number | undefined
}

/** Describes a title diagnostic that lands outside every case, suite, and alias of its file. */
export interface TitleStray {
	readonly file: string
	readonly line: number
	readonly message: string
}

/** Describes the module a test file mirrors and the names its subject can take. */
export interface Mirror {
	readonly module: string
	readonly names: ReadonlySet<string> | undefined
}

/** Describes what the register reads of one test file. */
export interface FileInput {
	readonly file: string
	readonly text: string
	readonly records: readonly ReaderRecord[]
	readonly titles: readonly LintDiagnostic[]
	readonly mirror: Mirror | undefined
}

/** Describes one file's rows and the title diagnostics no row of it carries. */
export interface FileRows {
	readonly rows: readonly FileCase[]
	readonly strays: readonly TitleStray[]
}

/** Describes the reader's records and the title diagnostics, each by file. */
export interface LintReading {
	readonly records: ReadonlyMap<string, readonly ReaderRecord[]>
	readonly titles: ReadonlyMap<string, readonly LintDiagnostic[]>
}

/** Describes the case register: its rows and the title diagnostics no row carries. */
export interface CaseRegister {
	readonly rows: readonly CaseRow[]
	readonly titles: readonly TitleStray[]
}

/** Describes the rows after the drift count, and each static-list key the reader read no row of. */
export interface DriftResult {
	readonly rows: readonly CaseRow[]
	readonly missing: readonly string[]
}

/**
 * Keeps the first lines of a failing tool's output that carry text.
 *
 * @param text - The output.
 * @returns At most 12 non-empty lines, joined by line feeds.
 */
export function trimDiagnostic(text: string): string {
	return text
		.split(/\r\n|\n/u)
		.filter((line) => line.trim() !== '')
		.slice(0, 12)
		.join('\n')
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
 * Turns a path into its forward-slash form relative to the working directory.
 *
 * @param path - A host path, absolute or relative.
 * @returns The relative path with forward slashes.
 */
export function normalizePath(path: string): string {
	return normalizeSlashes(relative(process.cwd(), resolve(path)))
}

/**
 * Checks whether a value is a syntax node the reader can read.
 *
 * @param value - The value to inspect.
 * @returns True if the value is an object with a string `type` and a `range` array; false otherwise.
 */
export function isReaderNode(value: unknown): value is ReaderNode {
	return isRecord(value) && typeof value.type === 'string' && Array.isArray(value.range)
}

/**
 * Reads through type assertions, non-null assertions, and parentheses to the expression inside.
 *
 * @param node - The node to read.
 * @returns The innermost expression the wrappers hold, or the node itself.
 */
export function unwrapNode(node: ReaderNode): ReaderNode {
	return WRAPPERS.has(node.type) && isReaderNode(node.expression)
		? unwrapNode(node.expression)
		: node
}

/**
 * Reads the name an identifier or a string literal spells.
 *
 * @param node - The node, or undefined.
 * @returns The identifier's name or the literal's text, or undefined for any other node.
 */
export function readName(node: ReaderNode | null | undefined): string | undefined {
	if (node === undefined || node === null) return undefined
	if (node.type === 'Identifier' && typeof node.name === 'string') return node.name
	return node.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined
}

/**
 * Reads the binding name a callee chain starts from, through member reads, calls, and tags.
 *
 * @param node - The callee, or a link of its chain.
 * @returns The binding name, or undefined where a computed member or another expression breaks it.
 */
export function readRoot(node: ReaderNode | undefined): string | undefined {
	if (node === undefined) return undefined
	const inner = unwrapNode(node)
	if (inner.type === 'Identifier') return readName(inner)
	if (inner.type === 'CallExpression') return readRoot(inner.callee)
	if (inner.type === 'TaggedTemplateExpression') return readRoot(inner.tag)
	return inner.type === 'MemberExpression' && inner.computed !== true
		? readRoot(inner.object)
		: undefined
}

/**
 * Reads the property names of a callee chain, from its binding outward.
 *
 * @param node - The callee, or a link of its chain.
 * @returns Each non-computed member name, through calls and tagged-template tags.
 */
export function readProperties(node: ReaderNode | undefined): readonly string[] {
	if (node === undefined) return []
	const inner = unwrapNode(node)
	if (inner.type === 'CallExpression') return readProperties(inner.callee)
	if (inner.type === 'TaggedTemplateExpression') return readProperties(inner.tag)
	if (inner.type !== 'MemberExpression') return []
	const name = inner.computed === true ? undefined : readName(inner.property)
	return [...readProperties(inner.object), ...(name === undefined ? [] : [name])]
}

/**
 * Reads the name a call invokes: an identifier, or the last property of a member read.
 *
 * @param node - The callee.
 * @returns The name, or undefined for a computed member or another expression.
 */
export function readCallName(node: ReaderNode | undefined): string | undefined {
	if (node === undefined) return undefined
	const inner = unwrapNode(node)
	if (inner.type === 'Identifier') return readName(inner)
	return inner.type === 'MemberExpression' && inner.computed !== true
		? readName(inner.property)
		: undefined
}

/**
 * Reads the binding a registration-function expression starts from.
 *
 * @remarks
 * The expression is a binding, a modifier read on one, or a factory call on one (`test.extend(…)`,
 * `it.each(…)`); a registration call's result registers nothing further, so it reads as none.
 *
 * @param node - The expression.
 * @returns The binding name, or undefined where the expression is no registration function.
 */
export function readRegistrar(node: ReaderNode): string | undefined {
	const inner = unwrapNode(node)
	if (inner.type === 'Identifier') return readName(inner)
	if (inner.type === 'MemberExpression') {
		const name = inner.computed === true ? undefined : readName(inner.property)
		return name !== undefined && MODIFIERS.has(name) && inner.object !== undefined
			? readRegistrar(inner.object)
			: undefined
	}
	const link =
		inner.type === 'CallExpression'
			? inner.callee
			: inner.type === 'TaggedTemplateExpression'
				? inner.tag
				: undefined
	const callee = link === undefined ? undefined : unwrapNode(link)
	const factory =
		callee?.type === 'MemberExpression' && callee.computed !== true
			? readName(callee.property)
			: undefined
	return factory !== undefined && FACTORIES.has(factory) && callee?.object !== undefined
		? readRegistrar(callee.object)
		: undefined
}

/**
 * Checks whether a node is a string literal, a template, or a concatenation holding one.
 *
 * @param node - The node to inspect.
 * @returns True if Vitest's static list reads the node as string text; false otherwise.
 */
export function isStringNode(node: ReaderNode): boolean {
	if (node.type === 'Literal') return typeof node.value === 'string'
	if (node.type === 'TemplateLiteral') return true
	return (
		node.type === 'BinaryExpression' &&
		node.operator === '+' &&
		((node.left !== undefined && isStringNode(node.left)) ||
			(node.right !== undefined && isStringNode(node.right)))
	)
}

/**
 * Checks whether a node is a number literal or its negation.
 *
 * @param node - The node to inspect.
 * @returns True for a number literal, signed or not; false otherwise.
 */
export function isNumberNode(node: ReaderNode): boolean {
	if (node.type === 'Literal') return typeof node.value === 'number'
	return (
		node.type === 'UnaryExpression' &&
		node.operator === '-' &&
		node.argument !== undefined &&
		node.argument !== null &&
		isNumberNode(node.argument)
	)
}

/**
 * Checks whether a title argument is one Vitest's static list reads a case name from.
 *
 * @param node - The title argument.
 * @returns True for a name, a member read, a string, a number, and a conditional or a non-`&&`
 * logical expression of those; false otherwise.
 */
export function isTaskName(node: ReaderNode): boolean {
	const inner = unwrapNode(node)
	if (inner.type === 'Identifier' || inner.type === 'MemberExpression') return true
	if (inner.type === 'ConditionalExpression') {
		return (
			inner.consequent !== undefined &&
			isTaskName(inner.consequent) &&
			inner.alternate !== undefined &&
			inner.alternate !== null &&
			isTaskName(inner.alternate)
		)
	}
	if (inner.type === 'LogicalExpression') {
		return (
			inner.operator !== '&&' &&
			inner.left !== undefined &&
			isTaskName(inner.left) &&
			inner.right !== undefined &&
			isTaskName(inner.right)
		)
	}
	return isStringNode(inner) || isNumberNode(inner)
}

/**
 * Reads a registration's title as the register reports it.
 *
 * @param text - The file's source text.
 * @param node - The title argument.
 * @returns A literal's value, a template's source between its backticks, or another expression's
 * source, with the form each reads as.
 */
export function readTitle(text: string, node: ReaderNode): ReaderTitle {
	const inner = unwrapNode(node)
	if (
		inner.type === 'Literal' &&
		(typeof inner.value === 'string' || typeof inner.value === 'number')
	)
		return { title: String(inner.value), form: 'literal' }
	if (inner.type === 'TemplateLiteral') {
		const value = inner.quasis?.[0]?.value
		const cooked = isRecord(value) && typeof value.cooked === 'string' ? value.cooked : undefined
		return inner.expressions?.length === 0 && cooked !== undefined
			? { title: cooked, form: 'literal' }
			: { title: text.slice(inner.range[0] + 1, inner.range[1] - 1), form: 'template' }
	}
	return { title: text.slice(inner.range[0], inner.range[1]), form: 'runtime' }
}

/**
 * Reads the mode a registration's chain and its options object select.
 *
 * @param properties - The chain's property names.
 * @param args - The registration call's arguments.
 * @returns `skip` for `.skip`, `.skipIf`, `.runIf`, or `{ skip: true }`, `todo` and `only` for theirs,
 * and `run` otherwise; a later chain link or an option wins over an earlier one.
 */
export function readMode(properties: readonly string[], args: readonly ReaderNode[]): CaseMode {
	const chain = properties.reduce<CaseMode>(
		(mode, property) =>
			property === 'skip' || property === 'only' || property === 'todo'
				? property
				: property === 'skipIf' || property === 'runIf'
					? 'skip'
					: mode,
		'run',
	)
	const options = args[1]
	if (options?.type !== 'ObjectExpression') return chain
	return (options.properties ?? []).reduce<CaseMode>((mode, property) => {
		const key = property.type === 'Property' ? readName(property.key) : undefined
		const value = property.value
		return isReaderNode(value) &&
			value.type === 'Literal' &&
			value.value === true &&
			(key === 'skip' || key === 'only' || key === 'todo')
			? key
			: mode
	}, chain)
}

/**
 * Reads the markers a registration carries: its chain modifiers and its retry and timeout options.
 *
 * @param properties - The chain's property names.
 * @param args - The registration call's arguments.
 * @returns `.todo`, `.skipIf`, `.runIf`, and `.fails` for the chain, `timeout` for a numeric last
 * argument after the title, and `retry` and `timeout` for each such key of an object argument.
 */
export function readCallMarkers(
	properties: readonly string[],
	args: readonly ReaderNode[],
): readonly string[] {
	const last = args.at(-1)
	const keys = args.flatMap((arg) =>
		arg.type === 'ObjectExpression'
			? (arg.properties ?? []).flatMap((property) => {
					const key = property.type === 'Property' ? readName(property.key) : undefined
					return key === 'retry' || key === 'timeout' ? [key] : []
				})
			: [],
	)
	return [
		...properties.filter((property) => CHAIN_MARKERS.has(property)).map((name) => `.${name}`),
		...(args.length >= 2 && last !== undefined && isNumberNode(last) ? ['timeout'] : []),
		...keys,
	]
}

/**
 * Checks whether a node is a function literal.
 *
 * @param node - The node to inspect.
 * @returns True for an arrow function or a function expression; false otherwise.
 */
export function isFunctionNode(node: ReaderNode): boolean {
	return node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression'
}

/**
 * Reads how a registration passes its callback.
 *
 * @param args - The registration call's arguments.
 * @returns `inline` with the range of the last function literal after the title, `reference` for a
 * name, member read, or call in its place, and `none` otherwise.
 */
export function readCallback(args: readonly ReaderNode[]): ReaderCallback {
	const rest = args.slice(1)
	const inline = rest.findLast((arg) => isFunctionNode(arg))
	if (inline !== undefined) return { callback: 'inline', body: [inline.range[0], inline.range[1]] }
	return rest.some(
		(arg) =>
			arg.type === 'Identifier' || arg.type === 'MemberExpression' || arg.type === 'CallExpression',
	)
		? { callback: 'reference' }
		: { callback: 'none' }
}

/**
 * Reads the offset at which a Vitest report run with `--includeTaskLocation` locates a call.
 *
 * @remarks
 * Vitest takes the location from the call's stack frame: the start of a bare callee, the property of
 * a member callee (`skip` in `it.skip(…)`), and the end of a call or tagged-template callee (after
 * `it.each(table)` or its closing backtick).
 *
 * @param node - The call expression.
 * @returns The UTF-16 offset, or undefined for another callee.
 */
export function readAnchor(node: ReaderNode): number | undefined {
	const callee = node.callee === undefined ? undefined : unwrapNode(node.callee)
	if (callee?.type === 'Identifier') return callee.range[0]
	if (callee?.type === 'CallExpression' || callee?.type === 'TaggedTemplateExpression')
		return callee.range[1]
	return callee?.type === 'MemberExpression' && callee.computed !== true
		? callee.property?.range[0]
		: undefined
}

/**
 * Reads the record of a call shaped as a registration, before its binding is resolved.
 *
 * @remarks
 * A factory call (`it.each(table)`, `test.extend(fixtures)`) returns a registration function and
 * registers nothing, so it reads as no record; the call it returns does.
 *
 * @param text - The file's source text.
 * @param node - The call expression.
 * @returns The candidate, or undefined for a call with no binding chain, no title, or a spread title.
 */
export function readCandidate(text: string, node: ReaderNode): ReaderCandidate | undefined {
	const callee = node.callee === undefined ? undefined : unwrapNode(node.callee)
	const root = readRoot(callee)
	const args = node.arguments ?? []
	const first = args[0]
	if (callee === undefined || root === undefined || first === undefined) return undefined
	const property = callee.type === 'MemberExpression' ? readCallName(callee) : undefined
	if (first.type === 'SpreadElement' || FACTORIES.has(property ?? '')) return undefined
	const properties = readProperties(callee)
	const anchor = readAnchor(node)
	return {
		record: 'call',
		start: node.range[0],
		end: node.range[1],
		...(anchor === undefined ? {} : { anchor }),
		...(callee.type === 'TaggedTemplateExpression' ? { tagged: true } : {}),
		root,
		properties,
		chained:
			callee.type === 'MemberExpression' &&
			callee.object !== undefined &&
			unwrapNode(callee.object).type === 'CallExpression',
		task: isTaskName(first),
		...readTitle(text, first),
		mode: readMode(properties, args),
		markers: readCallMarkers(properties, args),
		...readCallback(args),
	}
}

/**
 * Completes a candidate with the assertion and delay calls its inline callback holds.
 *
 * @param candidate - The recorded call.
 * @param assertions - The offsets of every assertion call in the file.
 * @param delays - Every fixed-delay call in the file.
 * @returns The call with the count of assertions and the delays inside its callback's range.
 */
export function completeCall(
	candidate: ReaderCandidate,
	assertions: readonly number[],
	delays: readonly ReaderDelay[],
): ReaderCall {
	const body = candidate.body
	if (body === undefined) return { ...candidate, assertions: 0, delays: [] }
	return {
		...candidate,
		assertions: assertions.filter((at) => at >= body[0] && at < body[1]).length,
		delays: delays.filter((delay) => delay.start >= body[0] && delay.start < body[1]),
	}
}

/**
 * Reads the reason a `delay-control:` comment admits a fixed-delay call under.
 *
 * @remarks
 * A comment line counts on the call's line, or on the immediately preceding line when nothing other
 * than whitespace precedes that comment on its line, and its trimmed text matches
 * `DELAY_CONTROL_PATTERN` with a non-empty reason. A trailing comment on a statement cannot admit
 * an uncommented delay on the next line, and a string literal is no comment.
 *
 * @param lines - The offsets each line of the file starts at.
 * @param comments - Every comment in the file.
 * @param text - The file's full source text.
 * @param start - The call's offset.
 * @returns The reason of the first such comment line, or undefined when none admits the call.
 */
export function readDelayControl(
	lines: readonly number[],
	comments: readonly ReaderComment[],
	text: string,
	start: number,
): string | undefined {
	const line = readPlace(lines, start).line
	return comments
		.flatMap((comment) => {
			const first = readPlace(lines, comment.range[0]).line
			return comment.value.split(/\r\n|\n/u).flatMap((part, index) => {
				const reason = DELAY_CONTROL_PATTERN.exec(part.trim())?.[1]
				const at = first + index
				const standalone =
					index > 0 || text.slice(lines[at - 1] ?? 0, comment.range[0]).trim() === ''
				return reason !== undefined && (at === line || (at === line - 1 && standalone))
					? [reason]
					: []
			})
		})
		.at(0)
}

/**
 * Reads the names a declaration that an export statement carries declares.
 *
 * @param node - The declaration.
 * @returns The declared identifier of a function, class, type, interface, enum, or namespace, or
 * each identifier a variable declaration binds.
 */
export function readDeclaredNames(node: ReaderNode): readonly string[] {
	if (node.declarations !== undefined) {
		return node.declarations.flatMap((declarator) => {
			const name = readName(declarator.id)
			return name === undefined ? [] : [name]
		})
	}
	const name = readName(node.id)
	return name === undefined ? [] : [name]
}

/**
 * Records one file's registrations, aliases, imports, exports, assertions, and delays for the reader
 * rule.
 *
 * @remarks
 * Oxlint visits a file's nodes in order, and the reader reports every record at `Program:exit`, when
 * each alias and import is bound and each assertion and delay call is placed.
 */
export class CaseReader {
	readonly #context: ReaderContext
	readonly #calls: ReaderCandidate[] = []
	readonly #imports: Array<ReaderRename | ReaderNamespace> = []
	readonly #aliases: ReaderAlias[] = []
	readonly #exports: Array<ReaderExport | ReaderStar> = []
	readonly #assertions: number[] = []
	readonly #delays: ReaderDelay[] = []

	constructor(context: ReaderContext) {
		this.#context = context
	}

	call(node: ReaderNode): void {
		const name = readCallName(node.callee)
		const root = readRoot(node.callee)
		if (name !== undefined && DELAYS.has(name)) {
			this.#delays.push({ call: name, start: node.range[0] })
		}
		if ([name, root].some((word) => word !== undefined && ASSERTION_PATTERN.test(word))) {
			this.#assertions.push(node.range[0])
		}
		const candidate = readCandidate(this.#context.sourceCode.text, node)
		if (candidate !== undefined) this.#calls.push(candidate)
	}

	declare(node: ReaderNode): void {
		const name = readName(node.id)
		const root =
			node.init === undefined || node.init === null ? undefined : readRegistrar(node.init)
		const known = this.#aliases.find((alias) => alias.name === root)
		if (name === undefined || root === undefined) return
		if (!REGISTRARS.has(root) && known === undefined) return
		this.#aliases.push({
			record: 'alias',
			name,
			suite: SUITE_NAMES.has(root) || known?.suite === true,
			start: node.range[0],
			end: node.range[1],
		})
	}

	bind(node: ReaderNode): void {
		const vitest = readName(node.source) === 'vitest'
		for (const specifier of node.specifiers ?? []) {
			const local = readName(specifier.local)
			if (local === undefined) continue
			if (specifier.type === 'ImportNamespaceSpecifier') {
				this.#imports.push({ record: 'namespace', name: local })
				continue
			}
			const imported = readName(specifier.imported)
			if (imported === undefined || local === imported) continue
			this.#imports.push({ record: 'rename', name: local, imported })
			if (!vitest || !REGISTRARS.has(imported)) continue
			this.#aliases.push({
				record: 'alias',
				name: local,
				suite: SUITE_NAMES.has(imported),
				start: specifier.range[0],
				end: specifier.range[1],
			})
		}
	}

	publish(node: ReaderNode): void {
		if (node.type === 'ExportAllDeclaration') {
			const name = readName(node.exported)
			this.#exports.push(name === undefined ? { record: 'star' } : { record: 'export', name })
			return
		}
		if (node.type === 'ExportDefaultDeclaration') {
			this.#exports.push({ record: 'export', name: 'default' })
			return
		}
		const declared =
			node.declaration === undefined || node.declaration === null
				? []
				: readDeclaredNames(node.declaration)
		const specified = (node.specifiers ?? []).flatMap((specifier) => {
			const name = readName(specifier.exported)
			return name === undefined ? [] : [name]
		})
		for (const name of [...declared, ...specified]) this.#exports.push({ record: 'export', name })
	}

	finish(node: ReaderNode): void {
		const names = new Set([...this.#aliases, ...this.#imports].map((binding) => binding.name))
		const sourceCode = this.#context.sourceCode
		const lines = indexLines(sourceCode.text)
		const comments = sourceCode.getAllComments()
		const delays = this.#delays.map((delay) => {
			const control = readDelayControl(lines, comments, sourceCode.text, delay.start)
			return control === undefined ? delay : { ...delay, control }
		})
		const calls = this.#calls
			.filter((call) => isStaticName(call.root) || names.has(call.root))
			.map((call) => completeCall(call, this.#assertions, delays))
		const records: readonly ReaderRecord[] = [
			{ record: 'file' },
			...this.#exports,
			...this.#aliases,
			...this.#imports,
			...calls,
		]
		for (const record of records) {
			this.#context.report({ node, message: JSON.stringify(record) })
		}
	}
}

/** Declares the reader rule the register's plugin runs: one JSON record per diagnostic message. */
export const READER_RULE: ReaderRule = {
	meta: { type: 'problem' },
	create(context) {
		const reader = new CaseReader(context)
		return {
			CallExpression: (node) => reader.call(node),
			VariableDeclarator: (node) => reader.declare(node),
			ImportDeclaration: (node) => reader.bind(node),
			ExportNamedDeclaration: (node) => reader.publish(node),
			ExportDefaultDeclaration: (node) => reader.publish(node),
			ExportAllDeclaration: (node) => reader.publish(node),
			'Program:exit': (node) => reader.finish(node),
		}
	},
}

/**
 * Checks whether Vitest's static list reads a case from a call of a binding name.
 *
 * @param name - The binding name.
 * @returns True if the name is `it` or `test`, starts with `test`, or ends in `Test`; false otherwise.
 */
export function isStaticTester(name: string): boolean {
	return name === 'it' || name === 'test' || name.startsWith('test') || name.endsWith('Test')
}

/**
 * Checks whether Vitest's static list reads a case or a suite from a call of a binding name.
 *
 * @param name - The binding name.
 * @returns True for `describe`, `suite`, and every name `isStaticTester` reads; false otherwise.
 */
export function isStaticName(name: string): boolean {
	return SUITE_NAMES.has(name) || isStaticTester(name)
}

/**
 * Resolves the name a call registers through, the way Vitest's static list reads an import.
 *
 * @remarks
 * The static list reads a module's imports after Vite rewrites them, so a renamed import reads by
 * the name its module exports, and a namespace member (`vitest.it`, `testing.describe`) reads by its
 * member name, whatever module the import names.
 *
 * @param call - The recorded call.
 * @param imports - The file's renamed and namespace imports by local name.
 * @returns The binding and modifier chain the call registers through.
 */
export function resolveName(
	call: ReaderCall,
	imports: ReadonlyMap<string, ReaderRename | ReaderNamespace>,
): CallName {
	const binding = imports.get(call.root)
	const [member, ...rest] = call.properties
	if (binding?.record === 'namespace' && member !== undefined) {
		return { root: member, properties: rest }
	}
	return {
		root: binding?.record === 'rename' ? binding.imported : call.root,
		properties: call.properties,
	}
}

/**
 * Checks whether Vitest's static list reads a row from a recorded call.
 *
 * @param call - The recorded call.
 * @param name - The name the call registers through, as `resolveName` reads it.
 * @returns True when that name is one the list reads, its title is one the list reads, and its
 * callee is no member read on a call's result; false otherwise.
 */
export function isListedCall(call: ReaderCall, name: CallName): boolean {
	return isStaticName(name.root) && call.task && !call.chained
}

/**
 * Reads the part a recorded call plays.
 *
 * @remarks
 * A registration runs through modifiers alone from `it`, `test`, `describe`, `suite`, or an alias the
 * file binds; a name that only starts with `test` or ends in `Test` registers where it passes an
 * inline callback. Any other call the static list reads is a helper the list counts as a case, such
 * as `tester.run(…)` or `testToStem('…')`.
 *
 * @param call - The recorded call.
 * @param name - The name the call registers through, as `resolveName` reads it.
 * @param aliases - The file's aliases by local name.
 * @returns The role, or undefined for a call that registers nothing and that the list does not read.
 */
export function classifyCall(
	call: ReaderCall,
	name: CallName,
	aliases: ReadonlyMap<string, ReaderAlias>,
): CallRole | undefined {
	const alias = aliases.get(call.root)
	const grouped = name.properties.includes('describe') || name.properties.includes('suite')
	const registration =
		name.properties.every((property) => MODIFIERS.has(property)) &&
		(REGISTRARS.has(name.root) ||
			alias !== undefined ||
			(isStaticTester(name.root) && call.callback === 'inline'))
	if (registration) {
		return SUITE_NAMES.has(name.root) || alias?.suite === true || grouped ? 'suite' : 'case'
	}
	if (!isListedCall(call, name)) return undefined
	return grouped || !isStaticTester(name.root) ? 'suite' : 'helper'
}

/**
 * Reads how a case's full name is spelled, from its own call and the suites around it.
 *
 * @param chain - The suites around the case, outermost first, then the case's own call.
 * @returns `each` when a link is a table, else `runtime`, `template`, or `literal` for the least
 * literal title.
 */
export function readCaseForm(chain: readonly ReaderCall[]): CaseForm {
	if (chain.some((link) => link.properties.some((property) => TABLES.has(property)))) return 'each'
	if (chain.some((link) => link.form === 'runtime')) return 'runtime'
	return chain.some((link) => link.form === 'template') ? 'template' : 'literal'
}

/**
 * Checks whether an offset lies inside a range.
 *
 * @param offset - The offset.
 * @param start - The range's first offset.
 * @param end - The offset after the range.
 * @returns True if `start <= offset < end`; false otherwise.
 */
export function isWithin(offset: number, start: number, end: number): boolean {
	return start <= offset && offset < end
}

/**
 * Reads the cases and list-only calls of one file's records.
 *
 * @remarks
 * A case's suites are the suites whose range holds its call, outermost first, and a skip-mode or
 * todo link anywhere in that chain puts the case in skip mode. A list-only call in skip mode is one
 * the static list omits too, so it reads as no row.
 *
 * @param records - The reader's records for the file.
 * @returns One entry per case and per list-only call, in source order.
 */
export function readCases(records: readonly ReaderRecord[]): readonly ReadCase[] {
	const calls = records.flatMap((record) => (record.record === 'call' ? [record] : []))
	const aliases = new Map(
		records.flatMap((record) =>
			record.record === 'alias' ? [[record.name, record] as const] : [],
		),
	)
	const imports = new Map(
		records.flatMap((record) =>
			record.record === 'rename' || record.record === 'namespace'
				? [[record.name, record] as const]
				: [],
		),
	)
	const roles = calls.map((call) => {
		const name = resolveName(call, imports)
		return { call, name, role: classifyCall(call, name, aliases) }
	})
	const suites = roles.flatMap(({ call, role }) => (role === 'suite' ? [call] : []))
	return roles.flatMap(({ call, name, role }): readonly ReadCase[] => {
		if (role !== 'case' && role !== 'helper') return []
		const around = suites
			.filter((suite) => suite !== call && suite.start <= call.start && call.end <= suite.end)
			.toSorted((left, right) => left.start - right.start)
		const chain = [...around, call]
		const skipped = chain.some((link) => link.mode === 'skip' || link.mode === 'todo')
		const listed = isListedCall(call, name) && !skipped
		if (role === 'helper' && !listed) return []
		const reason: CaseReason | undefined = listed
			? undefined
			: !isStaticName(name.root) || call.chained
				? 'alias'
				: call.task
					? 'skip'
					: 'title'
		return [{ call, role, suites: around, form: readCaseForm(chain), listed, reason }]
	})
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
 * Finds the line that holds an offset by binary search over the line starts.
 *
 * @param lines - The line starts `indexLines` returned.
 * @param offset - The offset.
 * @param low - The lowest line index the search can return.
 * @param high - The highest line index the search can return.
 * @returns The index of the last line that starts at or before the offset.
 */
export function searchLine(
	lines: readonly number[],
	offset: number,
	low: number,
	high: number,
): number {
	if (low >= high) return low
	const middle = Math.ceil((low + high) / 2)
	return (lines[middle] ?? 0) <= offset
		? searchLine(lines, offset, middle, high)
		: searchLine(lines, offset, low, middle - 1)
}

/**
 * Reads the place of a UTF-16 offset: lines count line feeds, columns count UTF-16 code units.
 *
 * @param lines - The line starts `indexLines` returned.
 * @param offset - The offset.
 * @returns The line and column, both from 1.
 */
export function readPlace(lines: readonly number[], offset: number): Place {
	const index = searchLine(lines, offset, 0, lines.length - 1)
	return { line: index + 1, column: offset - (lines[index] ?? 0) + 1 }
}

/**
 * Converts a UTF-8 byte offset, as an Oxlint label counts it, to a UTF-16 offset.
 *
 * @param bytes - The file's UTF-8 bytes.
 * @param offset - The byte offset.
 * @returns The count of UTF-16 code units the bytes before the offset decode to.
 */
export function readTextOffset(bytes: Buffer, offset: number): number {
	return bytes.subarray(0, offset).toString('utf8').length
}

/**
 * Reads the calls a title diagnostic lands on.
 *
 * @param offset - The diagnostic's UTF-16 offset.
 * @param cases - The file's cases.
 * @param records - The file's records.
 * @returns The innermost case or list-only call whose range holds the offset; else each case of the
 * innermost suite that holds it; else each case registered through the alias that holds it; else none.
 */
export function placeTitle(
	offset: number,
	cases: readonly ReadCase[],
	records: readonly ReaderRecord[],
): readonly ReaderCall[] {
	const own = cases
		.filter((entry) => isWithin(offset, entry.call.start, entry.call.end))
		.toSorted((left, right) => right.call.start - left.call.start)[0]
	if (own !== undefined) return [own.call]
	const suite = cases
		.flatMap((entry) => entry.suites)
		.filter((link) => isWithin(offset, link.start, link.end))
		.toSorted((left, right) => right.start - left.start)[0]
	if (suite !== undefined) {
		return cases.filter((entry) => entry.suites.includes(suite)).map((entry) => entry.call)
	}
	const alias = records.find(
		(record) => record.record === 'alias' && isWithin(offset, record.start, record.end),
	)
	return alias?.record === 'alias'
		? cases.filter((entry) => entry.call.root === alias.name).map((entry) => entry.call)
		: []
}

/**
 * Checks whether a describe subject names an export of its mirrored module.
 *
 * @param subject - The top-level describe title.
 * @param names - The module's export names and its file stem.
 * @returns True if a word of the subject is one of the names; false otherwise.
 */
export function matchesSubject(subject: string, names: ReadonlySet<string>): boolean {
	return (subject.match(SUBJECT_PATTERN) ?? []).some((word) => names.has(word))
}

/**
 * Lists the modules a test file can mirror, per the test contract's mirror law.
 *
 * @param file - The test file, relative with forward slashes.
 * @returns The candidate module paths in resolution order; none for an `integration.test.*` file or a
 * file outside `tests/src`, `tests/app`, a skill script's proof, and a root setup proof.
 */
export function listMirrors(file: string): readonly string[] {
	if (/(?:^|\/)integration\.test\.[cm]?[jt]sx?$/u.test(file)) return []
	const stem = file.replace(TEST_FILE_PATTERN, '')
	const script = /^tests\/agents\/skills\/([^/]+)\/scripts\/([^/]+)$/u.exec(stem)
	if (script !== null) return [`.agents/skills/${script[1] ?? ''}/scripts/${script[2] ?? ''}.ts`]
	const source = /^tests\/((?:src|app)\/.+)$/u.exec(stem)
	if (source !== null) return MODULE_EXTENSIONS.map((extension) => `${source[1] ?? ''}${extension}`)
	const setup = /^tests\/(setup[^/]*)$/u.exec(stem)
	return setup === null ? [] : [`tests/${setup[1] ?? ''}.ts`]
}

/**
 * Reads the names a mirrored module's subject can take.
 *
 * @param module - The module path, or undefined for a test file with no mirror.
 * @param records - The reader's records by file.
 * @returns The module with its export names and file stem, no names for a module with an
 * `export *`, or undefined with no module.
 */
export function readMirror(
	module: string | undefined,
	records: ReadonlyMap<string, readonly ReaderRecord[]>,
): Mirror | undefined {
	if (module === undefined) return undefined
	const read = records.get(module) ?? []
	if (read.some((record) => record.record === 'star')) return { module, names: undefined }
	const exported = read.flatMap((record) => (record.record === 'export' ? [record.name] : []))
	return { module, names: new Set([...exported, basename(module, extname(module))]) }
}

/**
 * Sorts flags into report order, keeping the order within one flag.
 *
 * @param flags - The flags.
 * @returns The flags in `FLAG_ORDER`.
 */
export function sortFlags(flags: readonly CaseFlag[]): readonly CaseFlag[] {
	return flags.toSorted(
		(left, right) => FLAG_ORDER.indexOf(left.flag) - FLAG_ORDER.indexOf(right.flag),
	)
}

/**
 * Reads one test file's rows with the flags the file alone decides.
 *
 * @param input - The file, its text, its records and title diagnostics, and its mirror.
 * @returns The rows in source order, and each title diagnostic no row carries.
 */
export function readFileRows(input: FileInput): FileRows {
	const { file, text, records, titles, mirror } = input
	const cases = readCases(records)
	const lines = indexLines(text)
	const bytes = Buffer.from(text, 'utf8')
	const placed = titles.map((diagnostic) => {
		const offset = diagnostic.offset === undefined ? -1 : readTextOffset(bytes, diagnostic.offset)
		return {
			line: readPlace(lines, Math.max(offset, 0)).line,
			message: diagnostic.message,
			calls: offset < 0 ? [] : placeTitle(offset, cases, records),
		}
	})
	const rows = cases.map(({ call, role, suites, form, listed, reason }): FileCase => {
		const subject = suites[0]
		const orphan =
			role === 'case' &&
			subject !== undefined &&
			subject.form === 'literal' &&
			mirror?.names !== undefined &&
			!matchesSubject(subject.title, mirror.names)
		const inline = role === 'case' && call.callback === 'inline' ? call.body : undefined
		const delays = inline === undefined ? [] : call.delays
		const controls = delays.flatMap((delay): readonly DelayControl[] =>
			delay.control === undefined
				? []
				: [{ call: delay.call, line: readPlace(lines, delay.start).line, reason: delay.control }],
		)
		const flags: readonly CaseFlag[] = [
			...placed.flatMap((entry): readonly CaseFlag[] =>
				entry.calls.includes(call)
					? [{ flag: 'title', line: entry.line, message: entry.message }]
					: [],
			),
			...(orphan && subject !== undefined && mirror !== undefined
				? [{ flag: 'orphan', subject: subject.title, module: mirror.module } as const]
				: []),
			...(inline !== undefined && call.assertions === 0
				? [
						{
							flag: 'unasserted',
							lines: [readPlace(lines, inline[0]).line, readPlace(lines, inline[1]).line],
						} as const,
					]
				: []),
			...delays
				.filter((delay) => delay.control === undefined)
				.map(
					(delay) =>
						({
							flag: 'delay',
							call: delay.call,
							line: readPlace(lines, delay.start).line,
						}) as const,
				),
		]
		const place = readPlace(lines, call.start)
		const anchor =
			role === 'case' && form !== 'literal' && call.anchor !== undefined
				? {
						...readPlace(lines, call.anchor),
						last: readPlace(lines, call.end).line + (call.tagged === true ? 1 : 0),
					}
				: undefined
		return {
			file,
			line: place.line,
			column: place.column,
			path: suites.map((suite) => suite.title),
			title: call.title,
			form,
			markers: [
				...call.markers,
				...(role === 'case' && call.callback === 'reference' ? ['unread'] : []),
			],
			listed,
			...(reason === undefined ? {} : { reason }),
			...(role === 'helper' ? { call: [call.root, ...call.properties].join('.') } : {}),
			...(anchor === undefined ? {} : { anchor }),
			...(controls.length === 0 ? {} : { controls }),
			flags: sortFlags(flags),
		}
	})
	const strays = placed
		.filter((entry) => entry.calls.length === 0)
		.map((entry) => ({ file, line: entry.line, message: entry.message }))
	return { rows, strays }
}

/**
 * Names a row by its project and literal full name, the key the duplicate flag compares.
 *
 * @param row - The row.
 * @returns The JSON key for a case whose full name is literal, or undefined for any other row.
 */
export function nameCase(row: CaseRow): string | undefined {
	return row.call === undefined && row.form === 'literal'
		? JSON.stringify([row.project, ...row.path, row.title])
		: undefined
}

/**
 * Flags each case whose literal full name another file of the same project registers.
 *
 * @param rows - The register's rows.
 * @returns The rows, each duplicate carrying the other files' places as `file:line`.
 */
export function flagDuplicates(rows: readonly CaseRow[]): readonly CaseRow[] {
	const named = rows.flatMap((row) => {
		const key = nameCase(row)
		return key === undefined ? [] : [{ key, row }]
	})
	const groups = Map.groupBy(named, (entry) => entry.key)
	return rows.map((row) => {
		const key = nameCase(row)
		const others = (key === undefined ? [] : (groups.get(key) ?? []))
			.map((entry) => entry.row)
			.filter((other) => other.file !== row.file)
		if (others.length === 0) return row
		const places = [...new Set(others.map((other) => `${other.file}:${String(other.line)}`))]
		return { ...row, flags: sortFlags([...row.flags, { flag: 'duplicate', places }]) }
	})
}

/**
 * Flags each row of a project's file whose listed rows and static-list rows differ in count.
 *
 * @param rows - The register's rows.
 * @param counts - The static list's row count by `[project, file]` key, JSON-encoded.
 * @returns The rows, each of a drifting file carrying both counts, and each key with static-list
 * rows that no reader row shares.
 */
export function flagDrift(
	rows: readonly CaseRow[],
	counts: ReadonlyMap<string, number>,
): DriftResult {
	const keyed = Map.groupBy(rows, (row) => JSON.stringify([row.project, row.file]))
	const missing = [...counts]
		.filter(([key, count]) => count > 0 && !keyed.has(key))
		.map(([key]) => key)
	const flagged = rows.map((row) => {
		const key = JSON.stringify([row.project, row.file])
		const reader = (keyed.get(key) ?? []).filter((entry) => entry.listed).length
		const list = counts.get(key) ?? 0
		return reader === list
			? row
			: { ...row, flags: sortFlags([...row.flags, { flag: 'drift', reader, list }]) }
	})
	return { rows: flagged, missing }
}

/**
 * Checks whether a value is a report location.
 *
 * @param value - The value to inspect.
 * @returns True if it is an object whose `line` and `column` are numbers; false otherwise.
 */
export function isLocation(value: unknown): value is Place {
	return isRecord(value) && typeof value.line === 'number' && typeof value.column === 'number'
}

/**
 * Checks whether a value is one `testResults` entry of a Vitest JSON report.
 *
 * @param value - The value to inspect.
 * @returns True if it holds a `name` string and an `assertionResults` array; false otherwise.
 */
export function isReportSuite(value: unknown): value is ReportSuite {
	return isRecord(value) && typeof value.name === 'string' && Array.isArray(value.assertionResults)
}

/**
 * Reads one assertion result of a Vitest JSON report.
 *
 * @param file - The result's test file, relative to the working directory with forward slashes.
 * @param value - The parsed assertion result.
 * @returns The case, or undefined when the result lacks a `title` or `status` string or an
 * `ancestorTitles` string array, or holds a `duration` or `location` of another shape.
 */
export function readReportCase(file: string, value: unknown): ReportCase | undefined {
	if (
		!isRecord(value) ||
		typeof value.title !== 'string' ||
		typeof value.status !== 'string' ||
		!isStringArray(value.ancestorTitles)
	)
		return undefined
	const { duration, location } = value
	if (duration !== undefined && duration !== null && typeof duration !== 'number') return undefined
	if (location !== undefined && location !== null && !isLocation(location)) return undefined
	return {
		file,
		path: value.ancestorTitles,
		title: value.title,
		status: value.status,
		duration: typeof duration === 'number' ? duration : undefined,
		location: isLocation(location) ? { line: location.line, column: location.column } : undefined,
	}
}

/**
 * Reads a parsed Vitest JSON report.
 *
 * @param value - The parsed report.
 * @returns The cases with each file relative to the working directory and the count of entries that
 * hold each file, or the refusal naming the first entry outside the report's shape.
 */
export function readReport(value: unknown): ReportResult {
	if (!isRecord(value) || !Array.isArray(value.testResults)) {
		return {
			success: false,
			error: 'it holds no "testResults" array; write it with vitest run --reporter=json',
		}
	}
	const entries: readonly unknown[] = value.testResults
	const stray = entries.findIndex((entry) => !isReportSuite(entry))
	if (stray >= 0) {
		return {
			success: false,
			error: `testResults[${String(stray)}] needs a "name" string and an "assertionResults" array`,
		}
	}
	const suites = entries.filter(isReportSuite).map((suite, index) => ({
		index,
		file: normalizePath(suite.name),
		cases: suite.assertionResults.map((result) =>
			readReportCase(normalizePath(suite.name), result),
		),
	}))
	const broken = suites.find((suite) => suite.cases.includes(undefined))
	if (broken !== undefined) {
		return {
			success: false,
			error: `testResults[${String(broken.index)}].assertionResults[${String(broken.cases.indexOf(undefined))}] needs a "title" string, a "status" string, an "ancestorTitles" string array, a number or null "duration", and a null "location" or one of numbers`,
		}
	}
	return {
		success: true,
		value: {
			cases: suites.flatMap((suite) =>
				suite.cases.filter((entry): entry is ReportCase => entry !== undefined),
			),
			files: new Map(
				[...Map.groupBy(suites, (suite) => suite.file)].map(([file, group]) => [
					file,
					group.length,
				]),
			),
		},
	}
}

/**
 * Computes the status of a joined row from the statuses of its report cases.
 *
 * @param statuses - The report cases' statuses, such as `passed`, `failed`, `skipped`, or `todo`.
 * @returns `failed` when one failed, `passed` when every one passed, and `skipped` otherwise.
 */
export function computeStatus(statuses: readonly string[]): CaseStatus {
	if (statuses.includes('failed')) return 'failed'
	return statuses.every((status) => status === 'passed') ? 'passed' : 'skipped'
}

/**
 * Names the key a register row joins report cases by.
 *
 * @param row - The row.
 * @returns A literal case's file and full name, a non-literal case's file and anchor, or undefined
 * for a list-only call and a case with no anchor.
 */
export function readJoinKey(row: CaseRow): string | undefined {
	if (row.call !== undefined) return undefined
	if (row.form === 'literal') return JSON.stringify(['name', row.file, row.path, row.title])
	return row.anchor === undefined
		? undefined
		: JSON.stringify(['place', row.file, row.anchor.line, row.anchor.column])
}

/**
 * Finds the table, template, or runtime row a report location stands for.
 *
 * @remarks
 * A report locates a call whose arguments open a later line, and a tagged-template table, at its
 * anchor's column on a later line, up to the anchor's `last` line.
 *
 * @param rows - The file's table, template, and runtime rows.
 * @param location - The report case's location.
 * @returns The row whose anchor equals the location; otherwise the row with the latest anchor line
 * whose anchor column equals the location's and whose lines after the anchor, through `last`, hold
 * it; undefined when no row does.
 */
export function findAnchored(rows: readonly CaseRow[], location: Place): CaseRow | undefined {
	const exact = rows.find(
		(row) => row.anchor?.line === location.line && row.anchor.column === location.column,
	)
	if (exact !== undefined) return exact
	return rows.reduce<CaseRow | undefined>((best, row) => {
		const anchor = row.anchor
		const holds =
			anchor !== undefined &&
			anchor.column === location.column &&
			anchor.line < location.line &&
			location.line <= anchor.last
		return holds && (best?.anchor === undefined || best.anchor.line < anchor.line) ? row : best
	}, undefined)
}

/**
 * Joins a Vitest JSON report onto the register's rows.
 *
 * @remarks
 * A report case joins the row `findAnchored` finds for its location, and otherwise the literal row
 * whose file, describe path, and title equal its own. A file the report holds in more than one entry, or
 * holds once while the register lists it under more than one project, reads `ambiguous` and joins
 * nothing, because the report names no project. Rows of one project that share a join key read
 * `ambiguous` too, because the report cannot tell their cases apart.
 *
 * @param rows - The register's rows.
 * @param report - The report.
 * @returns Each row with its `join`, a joined row with its status, summed duration, and run count,
 * and each report case that no row's key and no ambiguous file holds.
 */
export function joinReport(rows: readonly CaseRow[], report: TestReport): JoinResult {
	const located = report.cases.some((entry) => entry.location !== undefined)
	const projects = new Map(
		[...Map.groupBy(rows, (row) => row.file)].map(([file, group]) => [
			file,
			new Set(group.map((row) => row.project)).size,
		]),
	)
	const ambiguous = new Set(
		[...report.files]
			.filter(([file, held]) => projects.has(file) && (held > 1 || (projects.get(file) ?? 0) > 1))
			.map(([file]) => file),
	)
	const keys = new Set(rows.flatMap((row) => readJoinKey(row) ?? []))
	const held = rows.flatMap((row) => {
		const key = readJoinKey(row)
		return key === undefined ? [] : [JSON.stringify([row.project, key])]
	})
	const twins = new Set(
		[...Map.groupBy(held, (entry) => entry)]
			.filter(([, group]) => group.length > 1)
			.map(([entry]) => entry),
	)
	const anchored = Map.groupBy(
		rows.filter((row) => row.call === undefined && row.form !== 'literal'),
		(row) => row.file,
	)
	const entries = report.cases
		.filter((entry) => !ambiguous.has(entry.file))
		.map((entry) => {
			const row =
				entry.location === undefined
					? undefined
					: findAnchored(anchored.get(entry.file) ?? [], entry.location)
			const key =
				(row === undefined ? undefined : readJoinKey(row)) ??
				JSON.stringify(['name', entry.file, entry.path, entry.title])
			return { entry, key }
		})
	const joined = Map.groupBy(
		entries.filter(({ key }) => keys.has(key)),
		({ key }) => key,
	)
	const joinedRows = rows.map((row): CaseRow => {
		const key = readJoinKey(row)
		const twin = key !== undefined && twins.has(JSON.stringify([row.project, key]))
		if (ambiguous.has(row.file) || twin) return { ...row, join: 'ambiguous' }
		const group = (key === undefined ? undefined : joined.get(key)) ?? []
		if (group.length > 0) {
			return {
				...row,
				join: 'joined',
				status: computeStatus(group.map(({ entry }) => entry.status)),
				duration: group.reduce((sum, { entry }) => sum + (entry.duration ?? 0), 0),
				runs: group.length,
			}
		}
		return {
			...row,
			join: 'unreported',
			...(row.call === undefined && row.form !== 'literal' && !located
				? { note: LOCATION_NOTE }
				: {}),
		}
	})
	const extras = entries
		.filter(({ key }) => !keys.has(key))
		.map(({ entry }): ExtraRow => {
			const { file, path, title, status, duration, location } = entry
			return {
				file,
				path,
				title,
				status,
				...(duration === undefined ? {} : { duration }),
				...(location === undefined ? {} : { line: location.line, column: location.column }),
				...(status === 'skipped' || status === 'todo' ? { reason: 'skip' } : {}),
			}
		})
	return { rows: joinedRows, extras }
}

/**
 * Flags each row of a file whose report cases' summed duration passes a bound.
 *
 * @param rows - The register's rows.
 * @param report - The report; a case with no duration adds 0.
 * @param bound - The bound in milliseconds; a file whose sum equals it is not flagged.
 * @returns The rows, each case row of a long file carrying its summed duration and the bound; a
 * list-only row is returned unflagged.
 */
export function flagLong(
	rows: readonly CaseRow[],
	report: TestReport,
	bound: number,
): readonly CaseRow[] {
	const durations = new Map(
		[...Map.groupBy(report.cases, (entry) => entry.file)].map(([file, group]) => [
			file,
			group.reduce((sum, entry) => sum + (entry.duration ?? 0), 0),
		]),
	)
	return rows.map((row) => {
		const duration = durations.get(row.file)
		return duration !== undefined && duration > bound && row.call === undefined
			? { ...row, flags: sortFlags([...row.flags, { flag: 'long', duration, bound }]) }
			: row
	})
}

/**
 * Reads the Vitest JSON report `--report` names.
 *
 * @param path - The report's path.
 * @returns The report, or undefined, with the refusal printed, when the file is absent or is no
 * Vitest JSON report.
 */
export function readReportFile(path: string): TestReport | undefined {
	if (!existsSync(path)) {
		console.error(`discovery: --report ${describeName(path)} does not exist`)
		return undefined
	}
	const result = readReport(parseJson(readFileSync(path, 'utf8')))
	if (!result.success) {
		console.error(
			`discovery: --report ${describeName(path)} is no Vitest JSON report: ${result.error}`,
		)
		return undefined
	}
	return result.value
}

/**
 * Reads the tree file `keep.ts` writes beside a kept report.
 *
 * @param text - The tree file's text.
 * @returns The commit and the dirty flag, or undefined when the text holds no `commit` string and
 * no `dirty` boolean.
 */
export function readSidecar(text: string): Sidecar | undefined {
	const value = parseJson(text)
	return isRecord(value) && typeof value.commit === 'string' && typeof value.dirty === 'boolean'
		? { commit: value.commit, dirty: value.dirty }
		: undefined
}

/**
 * Checks whether a tree key names the tree a sidecar records.
 *
 * @param key - The name of the directory the report sits in.
 * @param sidecar - The tree file beside the report.
 * @returns True if the key is the sidecar's commit for a clean tree, or that commit, a `-`, and a
 * digest for a dirty one; false otherwise.
 */
export function matchesKey(key: string, sidecar: Sidecar): boolean {
	const match = KEY_PATTERN.exec(key)
	return match?.[1] === sidecar.commit && (match[2] !== undefined) === sidecar.dirty
}

/**
 * Lists the reports `keep.ts` kept under a store directory.
 *
 * @param root - The store directory, relative to the working directory.
 * @returns Each `KEY/START.json` path under the root as a host path, sorted; none when the root is
 * absent. A tree file, a staged `.part` file, and any other name are never listed.
 */
export function listKept(root: string): readonly string[] {
	if (!existsSync(root)) return []
	return readdirSync(root, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.flatMap((entry) =>
			readdirSync(join(root, entry.name), { withFileTypes: true })
				.filter((file) => file.isFile() && KEPT_PATTERN.test(file.name))
				.map((file) => join(root, entry.name, file.name)),
		)
		.sort()
}

/**
 * Reads one kept report and the tree file beside it.
 *
 * @param path - The kept report's host path, `ROOT/KEY/START.json`.
 * @returns The report with its key and tree, or undefined, with the refusal printed, when the report
 * is no Vitest JSON report, its tree file is absent or malformed, or its key does not name that tree.
 * A refusal prints each path with forward slashes.
 */
export function readKeptFile(path: string): KeptReport | undefined {
	const tree = join(dirname(path), `${basename(path, '.json')}.tree.json`)
	const key = basename(dirname(path))
	const named = JSON.stringify(normalizeSlashes(path))
	const read = readReport(parseJson(readFileSync(path, 'utf8')))
	if (!read.success) {
		console.error(
			`discovery: --history kept report ${named} is no Vitest JSON report: ${read.error}`,
		)
		return undefined
	}
	if (!existsSync(tree)) {
		console.error(
			`discovery: --history kept report ${named} has no tree file ${JSON.stringify(normalizeSlashes(tree))} beside it, so it cannot be tied to the tree it ran on; keep each report with keep.ts, which writes both`,
		)
		return undefined
	}
	const sidecar = readSidecar(readFileSync(tree, 'utf8'))
	if (sidecar === undefined) {
		console.error(
			`discovery: --history tree file ${JSON.stringify(normalizeSlashes(tree))} holds no {"commit":"<sha>","dirty":<boolean>}`,
		)
		return undefined
	}
	if (!matchesKey(key, sidecar)) {
		console.error(
			`discovery: --history kept report ${named} sits under key ${JSON.stringify(key)}, which does not name the ${sidecar.dirty ? 'dirty' : 'clean'} tree of commit ${JSON.stringify(sidecar.commit)} its tree file records, so it cannot be tied to the tree it ran on`,
		)
		return undefined
	}
	return { path, key, commit: sidecar.commit, dirty: sidecar.dirty, report: read.value }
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
 * Describes a failed git command for a refusal.
 *
 * @param args - The arguments after `git`.
 * @param run - The finished command.
 * @returns The command and the first line of its standard error.
 */
export function describeGit(args: readonly string[], run: GitRun): string {
	const line = run.stderr.split(/\r\n|\n/u).find((entry) => entry.trim() !== '') ?? ''
	return `discovery: --history needs git: git ${args.join(' ')} exited ${String(run.status)}: ${line.trim()}`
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
 * Reads the checkout's top directory and its `HEAD` commit.
 *
 * @param cwd - The directory the script runs in.
 * @returns The top directory and the commit, or undefined, with the refusal printed, when git
 * cannot read them.
 */
export function readHead(cwd: string): Head | undefined {
	const args = ['--no-optional-locks', 'rev-parse', '--show-toplevel', '--verify', 'HEAD']
	const run = runGit(cwd, args)
	const lines = run.stdout.split(/\r\n|\n/u).map((line) => line.trim())
	const top = lines[0] ?? ''
	const commit = lines[1] ?? ''
	if (run.status !== 0 || top === '' || !/^[0-9a-f]{40,64}$/u.test(commit)) {
		console.error(describeGit(args, run))
		return undefined
	}
	return { top, commit }
}

/**
 * Computes the SHA-256 digest of the changed content the way `keep.ts` keys a dirty tree: each path
 * with its bytes, its link target, or its absence.
 *
 * @param top - The checkout's top directory.
 * @param paths - The changed paths, sorted by code unit.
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
 * Reads the tree key of the working tree the way `keep.ts` builds it.
 *
 * @param head - The checkout's top directory and `HEAD` commit.
 * @returns The commit for a clean tree; the commit, a `-`, and the digest of each tracked path that
 * differs from `HEAD` and each untracked path git does not ignore otherwise; or undefined, with the
 * refusal printed, when git cannot list them.
 */
export function readCurrentKey(head: Head): string | undefined {
	const tracked = ['--no-optional-locks', 'diff', '--name-only', '--no-renames', '-z', 'HEAD']
	const diff = runGit(head.top, tracked)
	if (diff.status !== 0) {
		console.error(describeGit(tracked, diff))
		return undefined
	}
	const untracked = ['--no-optional-locks', 'ls-files', '--others', '--exclude-standard', '-z']
	const others = runGit(head.top, untracked)
	if (others.status !== 0) {
		console.error(describeGit(untracked, others))
		return undefined
	}
	const paths = [...new Set([...splitEntries(diff.stdout), ...splitEntries(others.stdout)])].sort(
		(left, right) => (left < right ? -1 : left > right ? 1 : 0),
	)
	return paths.length === 0 ? head.commit : `${head.commit}-${computeDigest(head.top, paths)}`
}

/**
 * Reads the files a commit holds that the working tree holds unchanged, the reading
 * `git diff --quiet COMMIT -- FILE` gives one file at a time.
 *
 * @param top - The checkout's top directory.
 * @param commit - The commit a clean-keyed report ran on.
 * @param reports - The host paths of the kept reports that ran on the commit, which a refusal names.
 * @returns The commit and each path, relative to the top with forward slashes, that the commit's
 * tree holds and `git diff COMMIT` does not list, or undefined, with the refusal printed, when git
 * cannot read the commit.
 */
export function readUnchanged(
	top: string,
	commit: string,
	reports: readonly string[],
): Unchanged | undefined {
	const named = `; the kept report ${reports.map((report) => JSON.stringify(normalizeSlashes(report))).join(', ')} ran on commit ${JSON.stringify(commit)}`
	const tree = ['--no-optional-locks', 'ls-tree', '-r', '--name-only', '-z', commit]
	const held = runGit(top, tree)
	if (held.status !== 0) {
		console.error(`${describeGit(tree, held)}${named}`)
		return undefined
	}
	const changes = ['--no-optional-locks', 'diff', '--name-only', '--no-renames', '-z', commit, '--']
	const diff = runGit(top, changes)
	if (diff.status !== 0) {
		console.error(`${describeGit(changes, diff)}${named}`)
		return undefined
	}
	const changed = new Set(splitEntries(diff.stdout))
	return {
		commit,
		files: new Set(splitEntries(held.stdout).filter((file) => !changed.has(file))),
	}
}

/**
 * Reads every report `keep.ts` kept under a store directory, with the files whose anchors hold.
 *
 * @remarks
 * A file's anchors hold while its text is the text the report ran on: for a clean key, while
 * `git diff COMMIT` lists no change to the file the commit holds; for a dirty key, while the key
 * equals the working tree's key.
 *
 * @param root - The store directory, relative to the working directory.
 * @returns The runs in path order, none when the store is absent or empty, or undefined, with the
 * refusal printed, when a kept report or its tree file is malformed or git cannot read a tree.
 */
export function readHistory(root: string): readonly KeptRun[] | undefined {
	const kept = collectResults(listKept(root), readKeptFile)
	if (kept === undefined) return undefined
	if (kept.length === 0) return []
	const head = readHead(process.cwd())
	if (head === undefined) return undefined
	const current = kept.some((entry) => entry.dirty) ? readCurrentKey(head) : head.commit
	if (current === undefined) return undefined
	const commits = [
		...Map.groupBy(
			kept.filter((entry) => !entry.dirty),
			(entry) => entry.commit,
		),
	]
	const read = collectResults(commits, ([commit, group]) =>
		readUnchanged(
			head.top,
			commit,
			group.map((entry) => entry.path),
		),
	)
	if (read === undefined) return undefined
	const unchanged = new Map(read.map((entry) => [entry.commit, entry.files]))
	return kept.map((entry) => ({
		...entry,
		held: new Set(
			[...entry.report.files.keys()].filter((file) =>
				entry.dirty
					? entry.key === current
					: unchanged
							.get(entry.commit)
							?.has(normalizeSlashes(relative(head.top, resolve(file)))) === true,
			),
		),
	}))
}

/**
 * Drops the location of each report case whose file's anchors do not hold.
 *
 * @param report - The kept report.
 * @param held - The files whose text is the text the report ran on.
 * @returns The report with each case of another file unlocated, so it joins a literal row by name
 * and never a table, template, or runtime row by place.
 */
export function stripLocations(report: TestReport, held: ReadonlySet<string>): TestReport {
	return {
		...report,
		cases: report.cases.map((entry) =>
			held.has(entry.file) || entry.location === undefined
				? entry
				: { ...entry, location: undefined },
		),
	}
}

/**
 * Keeps the report cases that ran: each case that passed or failed.
 *
 * @param report - The kept report.
 * @returns The report with every skipped, todo, or other unrun case left out, and its file counts
 * unchanged, so a join over it reads the same ambiguity as a join over the whole report.
 */
export function filterRun(report: TestReport): TestReport {
	return {
		...report,
		cases: report.cases.filter((entry) => entry.status === 'passed' || entry.status === 'failed'),
	}
}

/**
 * Computes a row's history from how each kept report read it.
 *
 * @param outcomes - How each report that joined the row read it, with that report's tree: `failed`
 * when one of its cases failed, `passed` when one passed and none failed, and `skipped` when every
 * case skipped.
 * @returns The runs (reports that passed or failed it), the passes, the failures, the reports that
 * joined it with every case skipped, and the distinct commits and tree keys among its runs.
 */
export function computeHistory(outcomes: readonly RowOutcome[]): RowHistory {
	const runs = outcomes.filter((outcome) => outcome.status !== 'skipped')
	return {
		ran: runs.length,
		passed: runs.filter((outcome) => outcome.status === 'passed').length,
		failed: runs.filter((outcome) => outcome.status === 'failed').length,
		skipped: outcomes.length - runs.length,
		commits: new Set(runs.map((outcome) => outcome.commit)).size,
		trees: new Set(runs.map((outcome) => outcome.key)).size,
	}
}

/**
 * Finds each tree key under which a row both passed and failed.
 *
 * @param outcomes - The status each report that joined the row gave it, with that report's tree.
 * @returns The keys, sorted; none when no key holds both a pass and a failure.
 */
export function findMixed(outcomes: readonly RowOutcome[]): readonly string[] {
	return [...Map.groupBy(outcomes, (outcome) => outcome.key)]
		.filter(
			([, group]) =>
				group.some((outcome) => outcome.status === 'passed') &&
				group.some((outcome) => outcome.status === 'failed'),
		)
		.map(([key]) => key)
		.sort()
}

/**
 * Joins every kept report onto the register's rows and gives each row its history.
 *
 * @remarks
 * Each run joins through `joinReport` after `stripLocations`, so a literal row joins by file and
 * full name in every run, and a table, template, or runtime row joins by its anchor only in a run
 * whose file text is the text it ran on. Each case of a register file whose anchors do not hold that
 * joins no literal row counts as unjoined for that file. A report runs a row when one of the row's
 * joined cases passed or failed in it, read from a second join over `filterRun`; the row then counts
 * as failed when one of those cases failed and as passed otherwise, and as skipped only when the
 * whole report joins it and every case skipped. U5's `status` for `--report` is unchanged.
 *
 * @param rows - The register's rows.
 * @param runs - The kept reports with their held files.
 * @returns Each case row with its `history` and, where it both passed and failed under one tree key,
 * a `mixed` flag naming each such key, each list-only row as it was; and each file with a count of
 * unjoined cases, sorted by file.
 */
export function joinHistory(rows: readonly CaseRow[], runs: readonly KeptRun[]): HistoryResult {
	const files = new Set(rows.map((row) => row.file))
	const joins = runs.map((run) => {
		const report = stripLocations(run.report, run.held)
		return { run, joined: joinReport(rows, report), ran: joinReport(rows, filterRun(report)) }
	})
	const unjoined = joins.flatMap(({ run, joined }) =>
		joined.extras
			.filter((extra) => files.has(extra.file) && !run.held.has(extra.file))
			.map((extra) => extra.file),
	)
	const counts = [...Map.groupBy(unjoined, (file) => file)]
		.map(([file, group]) => ({ file, cases: group.length }))
		.sort((left, right) => (left.file < right.file ? -1 : left.file > right.file ? 1 : 0))
	return {
		rows: rows.map((row, index) => {
			if (row.call !== undefined) return row
			const outcomes = joins.flatMap(({ run, joined, ran }): readonly RowOutcome[] => {
				const executed = ran.rows[index]
				const status =
					executed?.join === 'joined'
						? executed.status
						: joined.rows[index]?.join === 'joined'
							? 'skipped'
							: undefined
				return status === undefined ? [] : [{ key: run.key, commit: run.commit, status }]
			})
			const keys = findMixed(outcomes)
			return {
				...row,
				history: computeHistory(outcomes),
				flags: keys.length === 0 ? row.flags : sortFlags([...row.flags, { flag: 'mixed', keys }]),
			}
		}),
		unjoined: counts,
	}
}

/**
 * Renders the counts of the history join as one report line.
 *
 * @param rows - The register's rows after the history join.
 * @param unjoined - Each file's count of unjoined cases.
 * @param reports - The count of kept reports read.
 * @returns The line, counting the reports, the rows with a run, the `mixed` rows, the never-failed
 * rows, the rows whose history reads `ran: 0`, and the unjoined cases.
 */
export function renderHistory(
	rows: readonly CaseRow[],
	unjoined: readonly UnjoinedFile[],
	reports: number,
): string {
	const ran = rows.filter((row) => (row.history?.ran ?? 0) > 0)
	const mixed = rows.filter((row) => row.flags.some((flag) => flag.flag === 'mixed'))
	const never = ran.filter((row) => row.history?.failed === 0)
	const unran = rows.filter((row) => row.history?.ran === 0)
	const cases = unjoined.reduce((sum, entry) => sum + entry.cases, 0)
	return `discovery: history reports=${String(reports)} ran=${String(ran.length)} mixed=${String(mixed.length)} never=${String(never.length)} unran=${String(unran.length)} unjoined=${String(cases)}`
}

/**
 * Renders one never-failed row as a report line.
 *
 * @param row - A row with runs and no failure.
 * @returns The line, naming the place, project, full name, and the row's run and commit counts.
 */
export function renderNever(row: CaseRow): string {
	return `discovery: never-failed ${row.file}:${String(row.line)}:${String(row.column)} [${row.project}] ${[...row.path, row.title].join(' > ')} ran=${String(row.history?.ran ?? 0)} commits=${String(row.history?.commits ?? 0)}`
}

/**
 * Turns a plugin specifier of the workspace config into one that loads from any directory.
 *
 * @param root - The checkout root the config's relative specifiers resolve against.
 * @param entry - A `jsPlugins` entry: a specifier, or an object with a `specifier`.
 * @returns The entry with a relative specifier made absolute with forward slashes; any other entry
 * unchanged.
 */
export function anchorPlugin(root: string, entry: unknown): unknown {
	if (typeof entry === 'string') return anchorSpecifier(root, entry)
	if (isRecord(entry) && typeof entry.specifier === 'string') {
		return { ...entry, specifier: anchorSpecifier(root, entry.specifier) }
	}
	return entry
}

/**
 * Makes a relative plugin specifier absolute.
 *
 * @param root - The checkout root.
 * @param specifier - A plugin specifier.
 * @returns The absolute forward-slash path when the specifier opens with a dot; otherwise the
 * specifier unchanged.
 */
export function anchorSpecifier(root: string, specifier: string): string {
	return specifier.startsWith('.') && !isAbsolute(specifier)
		? normalizeSlashes(resolve(root, specifier))
		: specifier
}

/**
 * Builds the variant config that enables the reader rule and the title rule alone.
 *
 * @param root - The checkout root.
 * @param workspace - The parsed workspace `.oxlintrc.json`.
 * @param plugin - The path of the reader plugin.
 * @returns The config object to write as JSON.
 */
export function buildVariant(
	root: string,
	workspace: Readonly<Record<string, unknown>>,
	plugin: string,
): Readonly<Record<string, unknown>> {
	const jsPlugins = Array.isArray(workspace.jsPlugins)
		? workspace.jsPlugins.map((entry) => anchorPlugin(root, entry))
		: []
	return {
		...(Array.isArray(workspace.plugins) ? { plugins: workspace.plugins } : {}),
		jsPlugins: [...jsPlugins, { name: 'register', specifier: normalizeSlashes(plugin) }],
		categories: { correctness: 'off', suspicious: 'off' },
		rules: { 'register/cases': 'error', [TITLE_RULE]: 'error' },
	}
}

/**
 * Renders the reader plugin, which loads the reader rule from this script.
 *
 * @param entry - The `file:` URL of this script or its built twin.
 * @returns The plugin module's text.
 */
export function renderPlugin(entry: string): string {
	return [
		`import { READER_RULE } from ${JSON.stringify(entry)}`,
		"export default { meta: { name: 'register' }, rules: { cases: READER_RULE } }",
		'',
	].join('\n')
}

/**
 * Splits paths into runs whose joined length stays inside a budget.
 *
 * @param paths - The paths, in order.
 * @param budget - The most characters one run's paths and separators take; a longer path runs alone.
 * @returns The runs, in order.
 */
export function chunkPaths(
	paths: readonly string[],
	budget: number,
): ReadonlyArray<readonly string[]> {
	return paths.reduce<ReadonlyArray<readonly string[]>>((chunks, path) => {
		const last = chunks.at(-1)
		const size = last === undefined ? 0 : last.reduce((sum, entry) => sum + entry.length + 1, 0)
		return last !== undefined && size + path.length + 1 <= budget
			? [...chunks.slice(0, -1), [...last, path]]
			: [...chunks, [path]]
	}, [])
}

/**
 * Reads the diagnostics of Oxlint's JSON output.
 *
 * @param output - The text Oxlint printed.
 * @returns Each diagnostic with its code, normalized file, message, and first label's byte offset;
 * undefined when the output is no report with a `diagnostics` array.
 */
export function readDiagnostics(output: string): readonly LintDiagnostic[] | undefined {
	const report = parseJson(output)
	if (!isRecord(report) || !Array.isArray(report.diagnostics)) return undefined
	return report.diagnostics.filter(isRecord).map((diagnostic) => {
		const label: unknown = Array.isArray(diagnostic.labels) ? diagnostic.labels[0] : undefined
		const span = isRecord(label) ? label.span : undefined
		return {
			code: typeof diagnostic.code === 'string' ? diagnostic.code : '',
			file: typeof diagnostic.filename === 'string' ? normalizePath(diagnostic.filename) : '',
			message: typeof diagnostic.message === 'string' ? diagnostic.message : '',
			offset: isRecord(span) && typeof span.offset === 'number' ? span.offset : undefined,
		}
	})
}

/**
 * Checks whether a value is an array of strings.
 *
 * @param value - The value to inspect.
 * @returns True if every member is a string; false otherwise.
 */
export function isStringArray(value: unknown): value is readonly string[] {
	return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}

/**
 * Checks whether a value is a reader call record.
 *
 * @param value - The parsed message.
 * @returns True if it is a call record whose every field holds its declared type; false otherwise.
 */
export function isReaderCall(value: unknown): value is ReaderCall {
	if (!isRecord(value)) return false
	const body = value.body
	return (
		value.record === 'call' &&
		typeof value.start === 'number' &&
		typeof value.end === 'number' &&
		(value.anchor === undefined || typeof value.anchor === 'number') &&
		(value.tagged === undefined || typeof value.tagged === 'boolean') &&
		typeof value.root === 'string' &&
		isStringArray(value.properties) &&
		typeof value.chained === 'boolean' &&
		typeof value.task === 'boolean' &&
		typeof value.title === 'string' &&
		(value.form === 'literal' || value.form === 'template' || value.form === 'runtime') &&
		(value.mode === 'run' ||
			value.mode === 'skip' ||
			value.mode === 'todo' ||
			value.mode === 'only') &&
		isStringArray(value.markers) &&
		(value.callback === 'inline' || value.callback === 'reference' || value.callback === 'none') &&
		(body === undefined ||
			(Array.isArray(body) &&
				body.length === 2 &&
				body.every((entry) => typeof entry === 'number'))) &&
		typeof value.assertions === 'number' &&
		Array.isArray(value.delays) &&
		value.delays.every(
			(delay) =>
				isRecord(delay) &&
				typeof delay.call === 'string' &&
				typeof delay.start === 'number' &&
				(delay.control === undefined || typeof delay.control === 'string'),
		)
	)
}

/**
 * Checks whether a value is a record the reader rule reports.
 *
 * @param value - The parsed message.
 * @returns True for a file, export, star, alias, rename, namespace, or call record with its
 * declared fields; false otherwise.
 */
export function isReaderRecord(value: unknown): value is ReaderRecord {
	if (!isRecord(value)) return false
	if (value.record === 'file' || value.record === 'star') return true
	if (value.record === 'namespace') return typeof value.name === 'string'
	if (value.record === 'rename') {
		return typeof value.name === 'string' && typeof value.imported === 'string'
	}
	if (value.record === 'export') return typeof value.name === 'string'
	if (value.record === 'alias') {
		return (
			typeof value.name === 'string' &&
			typeof value.suite === 'boolean' &&
			typeof value.start === 'number' &&
			typeof value.end === 'number'
		)
	}
	return isReaderCall(value)
}

/**
 * Runs the installed Oxlint over one run of paths with the variant config.
 *
 * @param linter - The linter entry.
 * @param variant - The variant config path.
 * @param paths - The paths to lint.
 * @returns The diagnostics, or undefined, with the refusal printed, when the linter fails, exits
 * other than 0 or 1, or exits 1 with no diagnostic.
 */
export function runLinter(
	linter: string,
	variant: string,
	paths: readonly string[],
): readonly LintDiagnostic[] | undefined {
	const run = spawnSync(
		process.execPath,
		[linter, '--config', variant, '--format', 'json', ...paths],
		{ encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true },
	)
	const diagnostics = run.error === undefined ? readDiagnostics(run.stdout) : undefined
	// Oxlint prints a config refusal, such as a rule its plugin lacks, on standard output.
	const cause = trimDiagnostic(run.error?.message ?? (run.stderr || run.stdout))
	if (diagnostics === undefined || (run.status !== 0 && run.status !== 1)) {
		console.error(
			`discovery: the linter exited ${String(run.status ?? 'by a signal')} without a JSON report:\n${cause}`,
		)
		return undefined
	}
	if (run.status === 1 && diagnostics.length === 0) {
		console.error(`discovery: the linter exited 1 with no row:\n${cause}`)
		return undefined
	}
	return diagnostics
}

/**
 * Runs the reader rule and the title rule over the named files.
 *
 * @param paths - The files to read, relative with forward slashes.
 * @returns The records and title diagnostics by file, or undefined, with the refusal printed, when the
 * workspace has no lint config or linter, a run fails, another rule reports, a record is malformed,
 * or the reader read no record of a file.
 */
export function lintCases(paths: readonly string[]): LintReading | undefined {
	const root = process.cwd()
	const configPath = join(root, '.oxlintrc.json')
	const linter = join(root, LINTER)
	const workspace = existsSync(configPath) ? parseJson(readFileSync(configPath, 'utf8')) : undefined
	if (!isRecord(workspace) || !existsSync(linter)) {
		console.error(
			`discovery: --cases needs ${describeName('.oxlintrc.json')} as JSON and ${describeName(LINTER)} in the working directory; run from the checkout root after npm ci`,
		)
		return undefined
	}
	const directory = join(root, CASES_ROOT)
	mkdirSync(directory, { recursive: true })
	const plugin = join(directory, 'plugin.mjs')
	writeFileSync(plugin, renderPlugin(pathToFileURL(import.meta.filename).href))
	const variant = join(directory, '.oxlintrc.json')
	writeFileSync(variant, `${JSON.stringify(buildVariant(root, workspace, plugin), null, '\t')}\n`)
	const runs = collectResults(chunkPaths(paths, PATH_BUDGET), (chunk) =>
		runLinter(linter, variant, chunk),
	)
	if (runs === undefined) return undefined
	const diagnostics = runs.flat()
	const foreign = diagnostics.filter(
		(diagnostic) => diagnostic.code !== READER_CODE && diagnostic.code !== TITLE_CODE,
	)
	if (foreign.length > 0) {
		console.error(
			`discovery: the linter reported a diagnostic outside ${READER_CODE} and ${TITLE_CODE}, so a file it could not read has no rows: ${foreign
				.slice(0, 5)
				.map((diagnostic) =>
					describeName(`${diagnostic.file} ${diagnostic.code} ${diagnostic.message}`),
				)
				.join(', ')}`,
		)
		return undefined
	}
	const parsed = diagnostics
		.filter((diagnostic) => diagnostic.code === READER_CODE)
		.map((diagnostic) => ({ file: diagnostic.file, record: parseJson(diagnostic.message) }))
	const malformed = parsed.find((entry) => !isReaderRecord(entry.record))
	if (malformed !== undefined) {
		console.error(
			`discovery: the reader reported a malformed record for ${describeName(malformed.file)}`,
		)
		return undefined
	}
	const records = new Map(
		[...Map.groupBy(parsed, (entry) => entry.file)].map(([file, group]) => [
			file,
			group.flatMap((entry) => (isReaderRecord(entry.record) ? [entry.record] : [])),
		]),
	)
	const unread = paths.filter((path) => !records.has(path))
	if (unread.length > 0) {
		console.error(
			`discovery: the linter read no record of ${unread.slice(0, 5).map(describeName).join(', ')}`,
		)
		return undefined
	}
	const titles = Map.groupBy(
		diagnostics.filter((diagnostic) => diagnostic.code === TITLE_CODE),
		(diagnostic) => diagnostic.file,
	)
	return { records, titles }
}

/**
 * Reads the case register of every file the units' projects collect.
 *
 * @param units - The census units.
 * @param named - The `--projects` names, empty for every project.
 * @returns The rows and the title diagnostics no row carries, or undefined, with the refusal
 * printed, when a listing, the linter, or the drift count refuses.
 */
export function collectCases(
	units: readonly Unit[],
	named: readonly string[],
): CaseRegister | undefined {
	const selection = named.flatMap((name) => ['--project', name])
	const cache = new Map<string, Listed>()
	const listed = collectResults(units, (unit) =>
		listCollected([...readUnitArguments(unit), ...selection], false, cache),
	)
	if (listed === undefined) return undefined
	const counted = collectResults(units, (unit) =>
		countStaticRows([...readUnitArguments(unit), ...selection]),
	)
	if (counted === undefined) return undefined
	const counts = new Map(counted.flatMap((count) => [...count]))
	const entries = listed.flatMap((listing) => listing.entries)
	const projects = new Map(
		[...Map.groupBy(entries, (entry) => entry.file)].map(([file, group]) => [
			file,
			[...new Set(group.map((entry) => entry.projectName))].sort(),
		]),
	)
	const files = [...projects.keys()].sort()
	const mirrors = new Map(
		files.flatMap((file) => {
			const module = listMirrors(file).find((candidate) => existsSync(candidate))
			return module === undefined ? [] : [[file, module] as const]
		}),
	)
	const reading = lintCases([...new Set([...files, ...mirrors.values()])])
	if (reading === undefined) return undefined
	const read = files.map((file) => ({
		file,
		...readFileRows({
			file,
			text: readFileSync(file, 'utf8'),
			records: reading.records.get(file) ?? [],
			titles: reading.titles.get(file) ?? [],
			mirror: readMirror(mirrors.get(file), reading.records),
		}),
	}))
	const expanded = read.flatMap(({ file, rows }) =>
		(projects.get(file) ?? []).flatMap((project) => rows.map((row) => ({ project, ...row }))),
	)
	const drift = flagDrift(flagDuplicates(expanded), counts)
	if (drift.missing.length > 0) {
		console.error(
			`discovery: the static list reads cases from ${drift.missing.slice(0, 5).map(describeName).join(', ')}, which the reader read no row of`,
		)
		return undefined
	}
	return { rows: drift.rows, titles: read.flatMap((entry) => entry.strays) }
}

/**
 * Renders one flagged row as a report line.
 *
 * @param row - The row.
 * @returns The line, naming the place, project, full name, and each flag as JSON.
 */
export function renderCase(row: CaseRow): string {
	return `discovery: ${row.file}:${String(row.line)}:${String(row.column)} [${row.project}] ${[...row.path, row.title].join(' > ')} ${row.flags.map((flag) => JSON.stringify(flag)).join(' ')}`
}

/**
 * Renders each fixed delay a `delay-control:` comment admits in a row as one report line.
 *
 * @param row - The row.
 * @returns One line per control, naming the call's place, the project, the full name, the call,
 * and the reason; none for a row without controls.
 */
export function renderControls(row: CaseRow): readonly string[] {
	return (row.controls ?? []).map(
		(control) =>
			`discovery: ${row.file}:${String(control.line)} [${row.project}] ${[...row.path, row.title].join(' > ')} delay-control ${control.call}: ${control.reason}`,
	)
}

/**
 * Renders the counts of a report join as one report line.
 *
 * @param rows - The register's rows after the join.
 * @param extras - The report cases no row joined.
 * @returns The line, counting rows by `join`, the extra cases, and the files flagged `long`.
 */
export function renderJoin(rows: readonly CaseRow[], extras: readonly ExtraRow[]): string {
	const joins = Map.groupBy(rows, (row) => row.join)
	const long = new Set(
		rows.filter((row) => row.flags.some((flag) => flag.flag === 'long')).map((row) => row.file),
	)
	return `discovery: report ${JOIN_ORDER.map((reading) => `${reading}=${String(joins.get(reading)?.length ?? 0)}`).join(' ')} extra=${String(extras.length)} long=${String(long.size)}`
}

/**
 * Renders the report as the JSON text `--out` writes, with one case per line.
 *
 * @param report - The report's other sections.
 * @param cases - The register's rows, or undefined without `--cases`.
 * @returns The JSON text, ending in a line feed.
 */
export function renderReport(
	report: Readonly<Record<string, unknown>>,
	cases: readonly CaseRow[] | undefined,
): string {
	const head = JSON.stringify(report)
	if (cases === undefined) return `${head}\n`
	const rows = cases.map((row) => JSON.stringify(row)).join(',\n')
	return `${head.slice(0, -1)},"cases":[${cases.length === 0 ? '' : `\n${rows}\n`}]}\n`
}

/**
 * Runs the census and prints its report.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 no flag, 3 a flag, 2 a tool failure, 64 usage.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`discovery: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const out = typeof values.out === 'string' ? values.out : undefined
	if (out !== undefined && !out.endsWith('.json')) {
		console.error(`discovery: --out takes FILE.json, not ${describeName(out)}; ${USAGE}`)
		return 64
	}
	const source = typeof values.report === 'string' ? values.report : undefined
	if (source !== undefined && values.cases !== true) {
		console.error(`discovery: --report joins the case register, so it needs --cases; ${USAGE}`)
		return 64
	}
	const history = values.history === true
	if (history && values.cases !== true) {
		console.error(
			`discovery: --history joins the kept reports onto the case register, so it needs --cases; ${USAGE}`,
		)
		return 64
	}
	const limit = typeof values.bound === 'string' ? values.bound : undefined
	if (limit !== undefined && source === undefined) {
		console.error(`discovery: --bound reads the report's durations, so it needs --report; ${USAGE}`)
		return 64
	}
	if (limit !== undefined && !BOUND_PATTERN.test(limit)) {
		console.error(
			`discovery: --bound takes MS, a number of milliseconds, not ${describeName(limit)}; ${USAGE}`,
		)
		return 64
	}
	const config = typeof values.config === 'string' ? values.config : 'vite.config.ts'
	if (!existsSync(config) || !existsSync('package.json')) {
		console.error(USAGE)
		return 64
	}
	const results = source === undefined ? undefined : readReportFile(source)
	if (source !== undefined && results === undefined) return 2
	const runs = history ? readHistory(REPORTS) : undefined
	if (history && runs === undefined) return 2
	if (!existsSync(VITEST)) {
		console.error(`discovery: ${VITEST} is missing; run npm ci first`)
		return 2
	}
	const canonical = normalizeSlashes(relative(process.cwd(), resolve(config)))
	const options = readCLIOptions()
	const absent = readMissingOptions(options)
	if (absent.length > 0) {
		console.error(
			`discovery: Vitest ${readVitestVersion()} lists no ${absent.join(', ')} option; the help layout this script reads has changed`,
		)
		return 2
	}
	const named = [
		...new Set(
			(typeof values.projects === 'string' ? values.projects : '')
				.split(',')
				.filter((name) => name !== ''),
		),
	]
	const read = readGates(readScripts(), canonical, options)
	if (named.length > 0) {
		const base: Unit = { config: canonical, mode: undefined }
		const cache = new Map<string, Listed>()
		const unmatched = readUnmatched(base, named, cache)
		if (unmatched === undefined) {
			console.error('discovery: vitest list failed')
			return 2
		}
		if (unmatched.length > 0) {
			console.error(
				`discovery: --projects ${unmatched.map(describeName).join(', ')} matches no project in ${describeName(canonical)}; run without --projects to list every project that collects tests, since naming them here would collect the projects outside the set`,
			)
			return 64
		}
	}
	const gates: Gates = { ...read, units: narrowGates(read.units, named) }
	const listings = collectStableListings(canonical, named, gates)
	if (listings === undefined) {
		console.error('discovery: vitest list failed')
		return 2
	}
	const collected = mergeCollected(listings)
	const known = listings.flatMap((listing) => listing.empty)
	const names = new Set<string>([...known, ...collected.map((entry) => entry.projectName)])
	const projects: Project[] = [...names].sort().map((name) => {
		const mine = collected.filter((entry) => entry.projectName === name)
		const units = listings.filter((listing) =>
			listing.collected.some((entry) => entry.projectName === name),
		)
		const chains = mine.map((entry) => entry.gate ?? gates.files.get(entry.file))
		const gate =
			mine.length === 0
				? (
						gates.units.find(
							(unit) => unit.projects.includes(name) && unit.chain.includes(' > '),
						) ?? gates.units.find((unit) => unit.projects.includes(name))
					)?.chain
				: chains.every((chain) => chain !== undefined)
					? chains[0]
					: undefined
		return {
			name,
			gate,
			files: new Set(mine.map((entry) => entry.file)).size,
			tests: mine.length,
			...(units.some(
				(unit) =>
					unit.config !== canonical ||
					unit.mode !== undefined ||
					unit.root !== undefined ||
					unit.dir !== undefined,
			)
				? {
						units: units.map((unit) => ({
							config: unit.config,
							mode: unit.mode,
							...(unit.root === undefined ? {} : { root: unit.root }),
							...(unit.dir === undefined ? {} : { dir: unit.dir }),
						})),
					}
				: {}),
		}
	})
	const collectedFiles = new Set(collected.map((entry) => entry.file))
	const undiscovered = (named.length === 0 ? listTestFiles('tests') : [])
		.filter((file) => !collectedFiles.has(file) && !gates.files.has(file))
		.sort()
	const ungated = projects
		.filter((project) => project.gate === undefined && project.tests > 0)
		.map((project) => project.name)
	// An empty project no chain containing ` > ` names is a workbench, reported without a flag.
	const empty = projects
		.filter((project) => project.tests === 0 && project.gate?.includes(' > ') === true)
		.map((project) => project.name)
	const workbenches = projects
		.filter((project) => project.tests === 0 && project.gate?.includes(' > ') !== true)
		.map((project) => project.name)
	const census: Census[] = [...collectedFiles].sort().map((file) => ({
		file,
		projects: [
			...new Set(
				collected.filter((entry) => entry.file === file).map((entry) => entry.projectName),
			),
		],
		markers: countMarkers(resolve(file)),
	}))
	const registered = values.cases === true ? collectCases(listings, named) : undefined
	if (values.cases === true && registered === undefined) {
		console.error('discovery: the case register failed')
		return 2
	}
	const joined =
		registered === undefined || results === undefined
			? undefined
			: joinReport(registered.rows, results)
	const reported =
		registered === undefined || joined === undefined || results === undefined
			? registered
			: {
					...registered,
					rows: limit === undefined ? joined.rows : flagLong(joined.rows, results, Number(limit)),
				}
	const kept =
		reported === undefined || runs === undefined ? undefined : joinHistory(reported.rows, runs)
	const register =
		reported === undefined || kept === undefined ? reported : { ...reported, rows: kept.rows }
	const caseFlagged =
		register !== undefined &&
		(register.titles.length > 0 || register.rows.some((row) => row.flags.length > 0))
	const flagged = undiscovered.length + ungated.length + empty.length > 0 || caseFlagged
	const report = {
		config,
		projects,
		ungated,
		empty,
		workbenches,
		undiscovered,
		census,
		...(register === undefined ? {} : { titles: register.titles }),
		...(joined === undefined ? {} : { extras: joined.extras }),
		...(kept === undefined || runs === undefined
			? {}
			: { history: { reports: runs.length, unjoined: kept.unjoined } }),
	}
	if (out !== undefined) {
		mkdirSync(dirname(resolve(out)), { recursive: true })
		writeFileSync(out, renderReport(report, register?.rows))
	}
	if (values.json === true) {
		console.log(
			JSON.stringify(register === undefined ? report : { ...report, cases: register.rows }),
		)
	} else {
		for (const project of projects) {
			console.log(
				`discovery: ${project.name.padEnd(14)} ${String(project.files).padStart(3)} file(s) ${String(project.tests).padStart(5)} test(s) gate=${project.gate ?? 'none'}`,
			)
		}
		for (const name of ungated)
			console.log(`discovery: ${name} collects tests but no root script chain reaches it`)
		for (const name of empty) console.log(`discovery: ${name} collects nothing`)
		for (const name of workbenches)
			console.log(`discovery: ${name} is an empty workbench; no chain containing " > " names it`)
		for (const file of undiscovered) console.log(`discovery: ${file} is collected by no project`)
		for (const entry of census) {
			const marks = Object.entries(entry.markers)
			if (marks.length > 0) {
				console.log(
					`discovery: ${entry.file} ${marks.map(([marker, count]) => `${marker}×${count}`).join(' ')}`,
				)
			}
		}
		if (register !== undefined) {
			const rows = register.rows
			console.log(
				`discovery: cases rows=${String(rows.length)} listed=${String(rows.filter((row) => row.listed).length)} unlisted=${String(rows.filter((row) => !row.listed).length)} helpers=${String(rows.filter((row) => row.call !== undefined).length)} flagged=${String(rows.filter((row) => row.flags.length > 0).length)}`,
			)
			if (joined !== undefined) console.log(renderJoin(rows, joined.extras))
			if (kept !== undefined && runs !== undefined) {
				console.log(renderHistory(rows, kept.unjoined, runs.length))
				for (const entry of kept.unjoined)
					console.log(
						`discovery: ${entry.file} unjoined=${String(entry.cases)}: its text differs from the text a kept report ran on, so those cases join no table, template, or runtime row`,
					)
				for (const row of rows.filter(
					(entry) => (entry.history?.ran ?? 0) > 0 && entry.history?.failed === 0,
				))
					console.log(renderNever(row))
			}
			for (const row of rows.filter((entry) => entry.flags.length > 0)) console.log(renderCase(row))
			for (const line of rows.flatMap(renderControls)) console.log(line)
			for (const stray of register.titles)
				console.log(
					`discovery: ${stray.file}:${String(stray.line)} title diagnostic outside every case: ${stray.message}`,
				)
		}
	}
	return flagged ? 3 : 0
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	try {
		process.exitCode = main(process.argv.slice(2))
	} catch (error) {
		console.error(`discovery: ${error instanceof Error ? error.message : String(error)}`)
		process.exitCode = 2
	}
}
