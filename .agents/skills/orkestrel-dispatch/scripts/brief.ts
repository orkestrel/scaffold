// Write a unit brief from the template, or check that every path a brief names resolves. Run from
// the checkout root:
//   node .agents/skills/orkestrel-dispatch/scripts/brief.ts --unit UNIT --lane units|cursor|codex|claude|gemini [--subject TEXT]
//   node .agents/skills/orkestrel-dispatch/scripts/brief.ts --check tmp/codex/UNIT-brief.md
// The first form copies the brief template beside this skill (`../../../templates/brief.md`, so a
// target's installed copy finds it too) to tmp/<lane>/<unit>-brief.md with UNIT_ID and SHORT_SUBJECT
// filled, and writes <unit>-brief-<n>.md when a brief already exists, so a launched brief is never
// edited. The second form reads every backticked token carrying a slash (a backslash counts and is
// read as a slash), strips a `:line` or `:line-line` suffix, and prints the ones that do not exist;
// a bare filename is outside the check, and so is a lint rule id: a token of one namespace and a
// kebab-case rule name, where the namespace is a plugin the working directory's `.oxlintrc.json`
// names in `plugins`, `jsPlugins`, or a `rules` key, at its top level or in an override. A law path (one under `.agents/`, `.claude/agents/`,
// `.claude/rules/`, `.claude/skills/`, `.codex/agents/`, `.cursor/rules/`, `.gemini/agents/`,
// `.claude/AGENTS.md`, or `.gemini/GEMINI.md`)
// resolves against the canon: the checkout four levels above the source script, or the host tree
// beside the built twin (`dist/host`, where each segment drops its opening dot), so a target's
// pointer copy never satisfies it. When the brief names a law path and the canon root holds no
// `.agents/orchestration.md` (`agents/orchestration.md` in the host tree), the check refuses with
// exit 2 and names the root it looked for, because the script found no canon to check against.
// Every other path resolves from the working directory. An absent
// path the `## Output` section or the `## Scope` section's `**Owned.**` item names is a declared
// output the unit creates: it is listed under `declared`, never under `missing`. The Owned item
// ends at the next unindented list item of any marker or at the first unindented line after a blank
// line. It also names each
// template section the brief omits: the `## Role and engine` section, and the `## Execution`
// section with its spawn-nothing sentence; it names a `## Role and engine` section that does not
// name exactly one executor value as a whole word: NATIVE_SUBAGENT, CHILD_TASK, BENCH_ENGINE, or
// BRIDGE_DRIVER; and it names a CHILD_TASK brief whose `## Role and engine` section names no charter
// path, `.claude/agents/<role>.md`, `.codex/agents/<role>.toml`, or `.gemini/agents/<role>.md`.
// It names a brief with no `**Checkpoint.**` line and one whose line chooses none of `A`,
// `B after <ratification record>`, and `none`, the template's placeholder included. When a path the
// Owned item names is a TypeScript or Vue file under `src/` or `app/`, it names a brief that cites no
// `types.ts` contract, and it reads the proofs from the numbered items of the
// `## Acceptance criteria` section alone: under Checkpoint `A` it names a brief whose items name no
// type check (`scaffold surface`, `tsc`, or `npm run check`); under any other checkpoint it names a
// brief whose items name no scoped proof (`vitest run`, a `.test.ts` file, or `npm run test:`) or
// name a tree-wide gate (`npm test` or `npm run build`) before their first scoped proof. It prints
// one JSON line:
// `{"brief","checked","missing","declared","omitted","canon"}`.
// The two forms are two modes; name one. The script reads its flags with `parseArgs` in strict
// mode. Exit 3 when a path, a section, an executor value, a charter path, a checkpoint, a contract
// path, or a proof is missing or out of order, 2 when the canon root is absent, 64 on usage.
import type { ParseArgsOptionsConfig } from 'node:util'
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

/** Names the brief template, found from this script's own location. */
export const TEMPLATE = resolve(
	dirname(fileURLToPath(import.meta.url)),
	'..',
	'..',
	'..',
	'templates',
	'brief.md',
)

/** Maps each lane name to the directory its briefs are written under. */
export const LANES: Readonly<Record<string, string>> = Object.freeze({
	units: 'tmp/units',
	cursor: 'tmp/cursor',
	codex: 'tmp/codex',
	claude: 'tmp/claude',
	gemini: 'tmp/gemini',
})

/** Describes a template section a brief must keep: its heading and the sentence it must carry. */
export interface Requirement {
	readonly heading: string
	readonly sentence: string | undefined
}

/** Lists the template sections every brief must keep, in template order. */
export const REQUIREMENTS: readonly Requirement[] = [
	{ heading: '## Role and engine', sentence: undefined },
	{ heading: '## Execution', sentence: 'Perform the assignment yourself and spawn nothing.' },
]

/** Lists the executor values a brief's `## Role and engine` section names one of, in template order. */
export const EXECUTORS: readonly string[] = Object.freeze([
	'NATIVE_SUBAGENT',
	'CHILD_TASK',
	'BENCH_ENGINE',
	'BRIDGE_DRIVER',
])

/** Lists the prefixes of a law path, which resolves against the canon rather than the working directory. */
export const LAW: readonly string[] = Object.freeze([
	'.agents/',
	'.claude/AGENTS.md',
	'.claude/agents/',
	'.claude/rules/',
	'.claude/skills/',
	'.codex/agents/',
	'.cursor/rules/',
	'.gemini/GEMINI.md',
	'.gemini/agents/',
])

/** Names the lint configuration, read from the working directory, whose plugin namespaces mark a rule id. */
export const LINT = '.oxlintrc.json'

/** Matches a charter path: a role file directly under `.claude/agents/`, `.codex/agents/`, or `.gemini/agents/`. */
export const CHARTER =
	/^\.(?:claude\/agents\/[^/]+\.md|codex\/agents\/[^/]+\.toml|gemini\/agents\/[^/]+\.md)$/u

/** Describes where law paths resolve: the canon root, and whether its segments keep their opening dot. */
export interface Canon {
	readonly root: string
	readonly dotted: boolean
}

/**
 * Reads the canon a script file resolves law paths against.
 *
 * @param file - The absolute path of the running script.
 * @returns The checkout four levels above a `.ts` source script, whose segments keep their dot, or
 * the `host` tree beside the `dist/agents` tree that holds a built `.js` twin, whose segments drop it.
 */
export function readCanon(file: string): Canon {
	const root = resolve(dirname(file), '..', '..', '..', '..')
	return extname(file) === '.js'
		? { root: join(root, 'host'), dotted: false }
		: { root, dotted: true }
}

/** Names the canon this script resolves law paths against. */
export const CANON: Canon = Object.freeze(readCanon(import.meta.filename))

/**
 * Resolves a law path against the canon.
 *
 * @param path - A slash-separated path a brief names.
 * @param canon - The canon to resolve against.
 * @returns The host path under the canon root, each segment's opening dot dropped when the canon
 * drops it, or undefined when the path opens with no `LAW` prefix.
 */
export function resolveLaw(path: string, canon: Canon): string | undefined {
	if (!LAW.some((prefix) => path.startsWith(prefix))) return undefined
	const segments = path.split('/')
	return join(
		canon.root,
		...(canon.dotted ? segments : segments.map((segment) => segment.replace(/^\.(?=[^.])/u, ''))),
	)
}

/** Names the law path every canon holds, which marks its root as a canon. */
export const MARKER = '.agents/orchestration.md'

/**
 * Checks whether a canon root holds the canon.
 *
 * @param canon - The canon to read.
 * @returns True if the `MARKER` law path resolves to a file under the canon root; false otherwise.
 */
export function matchesCanon(canon: Canon): boolean {
	const marker = resolveLaw(MARKER, canon)
	return marker !== undefined && statSync(marker, { throwIfNoEntry: false })?.isFile() === true
}

/** Holds the usage line printed when a call names no mode. */
export const USAGE =
	'usage: brief.ts --unit UNIT --lane units|cursor|codex|claude|gemini [--subject TEXT] | --check PATH'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	unit: Object.freeze({ type: 'string' }),
	lane: Object.freeze({ type: 'string' }),
	subject: Object.freeze({ type: 'string' }),
	check: Object.freeze({ type: 'string' }),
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

/**
 * Checks whether a backticked token reads as a repository path.
 *
 * @param token - The text between two backticks, with its line suffix already removed.
 * @returns True if the token carries a slash and no URL, placeholder, glob, or flag form; false otherwise.
 */
export function readsAsPath(token: string): boolean {
	if (token.includes('://') || /[<>*{}\s]/u.test(token)) return false
	if (/[A-Z]{2,}_[A-Z]/u.test(token)) return false
	if (token.startsWith('@') || token.startsWith('-') || token.startsWith('$')) return false
	if (!/^[A-Za-z0-9_.~/-]+$/u.test(token)) return false
	return token.includes('/')
}

/**
 * Checks whether a value is a non-array object.
 *
 * @param value - Any value.
 * @returns True if the value is an object other than an array or null; false otherwise.
 */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Reads the plugin namespaces an Oxlint configuration names.
 *
 * @param text - The configuration's JSON text, or undefined when the file is absent.
 * @returns Each name in a `plugins` list, each named `jsPlugins` entry, and each prefix of a
 * slash-bearing `rules` key, at the top level and in every `overrides` entry; empty when the text is
 * absent or does not parse as a JSON object.
 */
export function readNamespaces(text: string | undefined): ReadonlySet<string> {
	const config = parseConfig(text)
	if (config === undefined) return new Set()
	const overrides = Array.isArray(config.overrides) ? config.overrides.filter(isRecord) : []
	return new Set(
		[config, ...overrides].flatMap((section) => [
			...(Array.isArray(section.plugins)
				? section.plugins.filter((plugin) => typeof plugin === 'string')
				: []),
			...(Array.isArray(section.jsPlugins)
				? section.jsPlugins.flatMap((plugin) =>
						isRecord(plugin) && typeof plugin.name === 'string' ? [plugin.name] : [],
					)
				: []),
			...(isRecord(section.rules)
				? Object.keys(section.rules)
						.filter((rule) => rule.includes('/'))
						.map((rule) => rule.slice(0, rule.lastIndexOf('/')))
				: []),
		]),
	)
}

/**
 * Parses a lint configuration's text as a JSON object.
 *
 * @param text - The configuration's text, or undefined when the file is absent.
 * @returns The parsed object, or undefined when the text is absent, is not JSON, or is not an object.
 */
export function parseConfig(
	text: string | undefined,
): Readonly<Record<string, unknown>> | undefined {
	if (text === undefined) return undefined
	try {
		const parsed: unknown = JSON.parse(text)
		return isRecord(parsed) ? parsed : undefined
	} catch {
		return undefined
	}
}

/**
 * Checks whether a slash-bearing token reads as a lint rule id rather than a path.
 *
 * @param token - A token `readsAsPath` accepted.
 * @param namespaces - The plugin namespaces the working directory's lint configuration names.
 * @returns True if the token is one namespace, a slash, and a kebab-case rule name; false otherwise.
 */
export function readsAsRule(token: string, namespaces: ReadonlySet<string>): boolean {
	const [namespace = '', rule = '', ...rest] = token.split('/')
	return rest.length === 0 && namespaces.has(namespace) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(rule)
}

/**
 * Extracts the slash-bearing paths a brief names.
 *
 * @param content - The brief text.
 * @returns Each distinct path in sorted order, a backslash read as a slash and a line suffix removed.
 */
export function extractPaths(content: string): readonly string[] {
	const found = new Set(
		[...content.matchAll(/`([^`\n]+)`/gu)]
			.map((match) => (match[1] ?? '').replace(/\\/gu, '/').replace(/:\d+(?:[-–]\d+)?$/u, ''))
			.filter(readsAsPath),
	)
	return [...found].sort()
}

/**
 * Reads the body of a level-two section.
 *
 * @param content - The brief text.
 * @param heading - The heading line, such as `## Execution`.
 * @returns The text between the heading line and the next level-two heading or the end, or
 * undefined when no line equals the heading.
 */
export function extractSection(content: string, heading: string): string | undefined {
	const lines = content.split(/\r\n|\n/u)
	const start = lines.findIndex((line) => line.trimEnd() === heading)
	if (start === -1) return undefined
	const rest = lines.slice(start + 1)
	const end = rest.findIndex((line) => line.startsWith('## '))
	return (end === -1 ? rest : rest.slice(0, end)).join('\n')
}

/**
 * Names each required template section a brief omits.
 *
 * @param content - The brief text.
 * @param requirements - The sections the brief must keep.
 * @returns One description per omission, in requirement order: the heading when its section is
 * absent, and the sentence with its heading when the section is present without it.
 */
export function scanOmissions(
	content: string,
	requirements: readonly Requirement[],
): readonly string[] {
	return requirements.flatMap(({ heading, sentence }) => {
		const body = extractSection(content, heading)
		const named = sentence === undefined ? '' : ` with the sentence ${JSON.stringify(sentence)}`
		if (body === undefined) return [`the ${JSON.stringify(heading)} section${named}`]
		if (sentence === undefined || body.replace(/\s+/gu, ' ').includes(sentence)) return []
		return [`the sentence ${JSON.stringify(sentence)} under ${JSON.stringify(heading)}`]
	})
}

/**
 * Names the executor value a brief's `## Role and engine` section omits, or the values it names past one.
 *
 * @param content - The brief text.
 * @param executors - The executor values the section must name exactly one of.
 * @returns One description when the section is present and names none of the values, or more than
 * one, as a whole word; none when it names exactly one, when the values are empty, or when the
 * section is absent, which `scanOmissions` reports.
 */
export function scanExecutor(content: string, executors: readonly string[]): readonly string[] {
	const body = extractSection(content, '## Role and engine')
	if (body === undefined || executors.length === 0) return []
	const words = new Set(body.split(/[^A-Za-z0-9_]+/u))
	const named = executors.filter((executor) => words.has(executor))
	if (named.length === 1) return []
	return [
		named.length === 0
			? `an executor under "## Role and engine": one of ${executors.join(', ')}`
			: `one executor under "## Role and engine", not ${named.join(', ')}`,
	]
}

/**
 * Names the charter path a child-task brief's `## Role and engine` section omits.
 *
 * @param content - The brief text.
 * @returns One description when the section names CHILD_TASK as a whole word and no backticked path
 * `CHARTER` matches; none otherwise, the absent section included, which `scanOmissions` reports.
 */
export function scanCharter(content: string): readonly string[] {
	const body = extractSection(content, '## Role and engine')
	if (body === undefined || !body.split(/[^A-Za-z0-9_]+/u).includes('CHILD_TASK')) return []
	if (extractPaths(body).some((path) => CHARTER.test(path))) return []
	return [
		'a charter path under "## Role and engine" for CHILD_TASK: .claude/agents/<role>.md, .codex/agents/<role>.toml, or .gemini/agents/<role>.md',
	]
}

/**
 * Reads one top-level list item of a section body by its label.
 *
 * @param body - The section body.
 * @param label - The text the item opens with after its `- ` marker, such as `**Owned.**`.
 * @returns The item's line and every line after it up to the next unindented list item of any
 * marker (`- `, `* `, `+ `, or `N. `), the first unindented line after a blank line, or the end; the
 * empty string when no item opens with the label.
 */
export function extractItem(body: string, label: string): string {
	const lines = body.split(/\r\n|\n/u)
	const start = lines.findIndex((line) => line.startsWith(`- ${label}`))
	if (start === -1) return ''
	const rest = lines.slice(start + 1)
	const end = rest.findIndex(
		(line, index) =>
			/^(?:[-*+]|\d+\.)\s/u.test(line) ||
			(index > 0 && rest[index - 1]?.trim() === '' && /^\S/u.test(line)),
	)
	return [lines[start], ...(end === -1 ? rest : rest.slice(0, end))].join('\n')
}

/** Names the label that opens a brief's checkpoint line. */
export const CHECKPOINT_LABEL = '**Checkpoint.**'

/** Matches an implementation source path: a TypeScript or Vue file under `src/` or `app/`. */
export const SOURCE_PATTERN = /^(?:src|app)\/.+\.(?:ts|tsx|mts|cts|vue)$/u

/** Matches a bare `types.ts` token a brief names in backticks, with an optional line suffix. */
export const CONTRACT_TOKEN = /`types\.ts(?::\d+(?:[-–]\d+)?)?`/u

/** Matches a type check a brief names: the fleet surface command, the compiler, or the check script. */
export const TYPECHECK_PROOF = /\bscaffold surface\b|\btsc\b|\bnpm run check\b/u

/** Matches a scoped proof a brief names: a Vitest run, a test file, or a project test script. */
export const SCOPED_PROOF = /vitest run|\.test\.ts|npm run test:/u

/** Matches a tree-wide gate a brief names: the whole test script or the whole build script. */
export const WIDE_GATE = /\bnpm (?:test|run build)(?![\w:-])/u

/**
 * Extracts the checkpoint a brief chooses.
 *
 * @param content - The brief text.
 * @returns The first sentence after `CHECKPOINT_LABEL` on the first line that opens with it,
 * trimmed, or undefined when no line opens with the label.
 */
export function extractCheckpoint(content: string): string | undefined {
	const line = content
		.split(/\r\n|\n/u)
		.map((entry) => entry.trim())
		.find((entry) => entry.startsWith(CHECKPOINT_LABEL))
	if (line === undefined) return undefined
	return (line.slice(CHECKPOINT_LABEL.length).split(/\.(?=\s|$)/u)[0] ?? '').trim()
}

/**
 * Names the checkpoint a brief omits or leaves unchosen.
 *
 * @param content - The brief text.
 * @returns One description when no line opens with `CHECKPOINT_LABEL`, or when its choice is
 * none of `A`, `none`, and `B after` a ratification record that carries no `RATIFICATION`
 * placeholder and no `|`; none otherwise.
 */
export function scanCheckpoint(content: string): readonly string[] {
	const choice = extractCheckpoint(content)
	if (choice === undefined) {
		return [`a ${JSON.stringify(CHECKPOINT_LABEL)} line: A, B after <ratification record>, or none`]
	}
	if (choice === 'A' || choice === 'none') return []
	const record = /^B after (.+)$/u.exec(choice)?.[1]?.trim() ?? ''
	if (record !== '' && !/\bRATIFICATION\b/u.test(record) && !record.includes('|')) return []
	return [
		`one checkpoint after ${JSON.stringify(CHECKPOINT_LABEL)}: A, B after <ratification record>, or none, not ${JSON.stringify(choice.slice(0, 80))}`,
	]
}

/**
 * Checks whether a brief's unit owns implementation source.
 *
 * @param content - The brief text.
 * @returns True if a path the `## Scope` section's `**Owned.**` item names matches
 * `SOURCE_PATTERN`; false otherwise.
 */
export function matchesSource(content: string): boolean {
	const owned = extractItem(extractSection(content, '## Scope') ?? '', '**Owned.**')
	return extractPaths(owned).some((path) => SOURCE_PATTERN.test(path))
}

/**
 * Extracts the numbered items of a brief's `## Acceptance criteria` section.
 *
 * @param content - The brief text.
 * @returns The lines from the first numbered item (`1. `) through each later numbered item and
 * every indented or lazy continuation line, up to the first unindented line after a blank line that
 * opens no numbered item, such as the `**Checkpoint.**` line; the empty string when the section is
 * absent or holds no numbered item.
 */
export function extractAcceptanceItems(content: string): string {
	const lines = (extractSection(content, '## Acceptance criteria') ?? '').split(/\r\n|\n/u)
	const start = lines.findIndex((line) => /^\d+\.\s/u.test(line))
	if (start === -1) return ''
	const rest = lines.slice(start + 1)
	const end = rest.findIndex(
		(line, index) =>
			index > 0 && rest[index - 1]?.trim() === '' && /^\S/u.test(line) && !/^\d+\.\s/u.test(line),
	)
	return [lines[start], ...(end === -1 ? rest : rest.slice(0, end))].join('\n').trimEnd()
}

/**
 * Names the contract path an implementation brief omits.
 *
 * @param content - The brief text.
 * @param paths - The paths the brief names, as `extractPaths` reads them.
 * @returns One description when the brief owns implementation source per `matchesSource` and
 * names neither a path ending in `/types.ts` nor a bare `types.ts` token; none otherwise.
 */
export function scanContract(content: string, paths: readonly string[]): readonly string[] {
	if (!matchesSource(content)) return []
	if (paths.some((path) => path.endsWith('/types.ts')) || CONTRACT_TOKEN.test(content)) return []
	return ['a types.ts contract path for a brief whose Owned item names src/ or app/ source']
}

/**
 * Names the proof an implementation brief omits or orders after a tree-wide gate.
 *
 * @param content - The brief text.
 * @param checkpoint - The checkpoint the brief chooses, as `extractCheckpoint` reads it.
 * @returns Nothing when the brief owns no implementation source per `matchesSource`. Otherwise it
 * reads the numbered items `extractAcceptanceItems` returns and no other text. Under checkpoint `A`,
 * one description when those items match no `TYPECHECK_PROOF`. Under any other checkpoint, one
 * description when those items match no `SCOPED_PROOF`, or when their first `WIDE_GATE` precedes
 * their first `SCOPED_PROOF`; none otherwise.
 */
export function scanLadder(content: string, checkpoint: string | undefined): readonly string[] {
	if (!matchesSource(content)) return []
	const items = extractAcceptanceItems(content)
	if (checkpoint === 'A') {
		if (TYPECHECK_PROOF.test(items)) return []
		return [
			'a type check in the numbered "## Acceptance criteria" items of a Checkpoint A brief whose Owned item names src/ or app/ source: scaffold surface, tsc, or npm run check',
		]
	}
	const scoped = SCOPED_PROOF.exec(items)
	if (scoped === null) {
		return [
			'a scoped proof in the numbered "## Acceptance criteria" items of a brief whose Owned item names src/ or app/ source: vitest run, a .test.ts file, or npm run test:<project>',
		]
	}
	const wide = WIDE_GATE.exec(items)
	return wide !== null && wide.index < scoped.index
		? [`a scoped proof before the tree-wide gate ${JSON.stringify(wide[0])}`]
		: []
}

/**
 * Extracts the declared outputs a brief names: the files its unit creates.
 *
 * @param content - The brief text.
 * @returns Each distinct path the `## Output` section or the `## Scope` section's `**Owned.**` item
 * names, in sorted order.
 */
export function extractDeclared(content: string): readonly string[] {
	const output = extractSection(content, '## Output') ?? ''
	const owned = extractItem(extractSection(content, '## Scope') ?? '', '**Owned.**')
	return extractPaths(`${output}\n${owned}`)
}

/**
 * Resolves the first brief path for a unit that no file occupies.
 *
 * @param directory - The lane directory.
 * @param unit - The unit name.
 * @param count - The brief number to try first. Default: 1.
 * @returns `<unit>-brief.md` for the first brief and `<unit>-brief-<n>.md` for a successor.
 */
export function resolveBriefPath(directory: string, unit: string, count = 1): string {
	const path = join(directory, count === 1 ? `${unit}-brief.md` : `${unit}-brief-${count}.md`)
	return existsSync(path) ? resolveBriefPath(directory, unit, count + 1) : path
}

/**
 * Writes a brief from the template.
 *
 * @param values - The flag values `parseArgs` read.
 * @returns The exit code: 0 on success, 64 on usage or a missing template.
 */
export function writeBrief(values: Arguments['values']): number {
	const unit = typeof values.unit === 'string' ? values.unit : undefined
	const lane = typeof values.lane === 'string' ? values.lane : undefined
	if (unit === undefined || lane === undefined) {
		console.error(
			'usage: brief.ts --unit UNIT --lane units|cursor|codex|claude|gemini [--subject TEXT]',
		)
		return 64
	}
	if (!/^[A-Za-z0-9._-]+$/u.test(unit)) {
		console.error(
			`brief: --unit takes letters, digits, dots, underscores, and hyphens, not ${JSON.stringify(unit)}`,
		)
		return 64
	}
	const directory = LANES[lane]
	if (directory === undefined) {
		console.error(
			`brief: --lane takes units, cursor, codex, claude, or gemini, not ${JSON.stringify(lane)}`,
		)
		return 64
	}
	if (!existsSync(TEMPLATE)) {
		console.error(`brief: the template is missing at ${TEMPLATE}`)
		return 64
	}
	mkdirSync(directory, { recursive: true })
	const path = resolveBriefPath(directory, unit)
	const subject = typeof values.subject === 'string' ? values.subject : 'SHORT_SUBJECT'
	const content = readFileSync(TEMPLATE, 'utf8')
		.replace(/UNIT_ID/gu, unit)
		.replace(/SHORT_SUBJECT/gu, subject)
	writeFileSync(path, content)
	console.log(JSON.stringify({ brief: path, template: TEMPLATE }))
	return 0
}

/**
 * Checks that every path a brief names exists or is a declared output, and that the brief keeps every required section, an executor value, a child task's charter path, a chosen checkpoint, and, for a unit that owns implementation source, a contract path and its proof in narrow-to-wide order.
 *
 * @param path - The brief file.
 * @returns The exit code: 0 when every path exists or is declared and nothing is omitted, 3 when a
 * path is missing or a section, an executor value, a charter path, a checkpoint, a contract path,
 * or a proof is omitted or out of order, 2 when the brief names a law path and the canon root holds
 * no `MARKER` file, 64 when the brief is not a file.
 */
export function checkBrief(path: string): number {
	if (statSync(path, { throwIfNoEntry: false })?.isFile() !== true) {
		console.error(`brief: ${path} is not a file`)
		return 64
	}
	const content = readFileSync(path, 'utf8')
	const lint = statSync(LINT, { throwIfNoEntry: false })?.isFile() === true
	const namespaces = readNamespaces(lint ? readFileSync(LINT, 'utf8') : undefined)
	const paths = extractPaths(content).filter((candidate) => !readsAsRule(candidate, namespaces))
	if (
		paths.some((candidate) => resolveLaw(candidate, CANON) !== undefined) &&
		!matchesCanon(CANON)
	) {
		console.error(
			`brief: no canon at ${CANON.root}: ${String(resolveLaw(MARKER, CANON))} is absent; run the source script from its skill directory in a scaffold checkout, or build the host tree beside the built twin`,
		)
		return 2
	}
	const outputs = new Set(extractDeclared(content))
	const absent = paths.filter(
		(candidate) => !existsSync(resolveLaw(candidate, CANON) ?? resolve(candidate)),
	)
	const missing = absent.filter((candidate) => !outputs.has(candidate))
	const declared = absent.filter((candidate) => outputs.has(candidate))
	const omitted = [
		...scanOmissions(content, REQUIREMENTS),
		...scanExecutor(content, EXECUTORS),
		...scanCharter(content),
		...scanCheckpoint(content),
		...scanContract(content, paths),
		...scanLadder(content, extractCheckpoint(content)),
	]
	console.log(
		JSON.stringify({
			brief: path,
			checked: paths.length,
			missing,
			declared,
			omitted,
			canon: CANON.root,
		}),
	)
	if (omitted.length > 0) console.error(`brief: ${path} omits ${omitted.join('; ')}`)
	return missing.length === 0 && omitted.length === 0 ? 0 : 3
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 on success, 3 when a named path, a required section, an executor value,
 * a child task's charter path, a checkpoint, a contract path, or a proof is missing or out of
 * order, 2 when a checked brief names a law path and no canon sits at the canon root, 64 on usage.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`brief: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const check = typeof values.check === 'string' ? values.check : undefined
	if (check !== undefined && values.unit !== undefined) {
		console.error(`brief: --check and --unit are two modes; name one; ${USAGE}`)
		return 64
	}
	if (check !== undefined) return checkBrief(check)
	if (values.unit !== undefined) return writeBrief(values)
	console.error(USAGE)
	return 64
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
