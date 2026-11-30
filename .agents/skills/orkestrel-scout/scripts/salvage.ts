// Salvage prior decisions and discussions from T3 SQLite and Claude Code JSONL logs without
// loading raw tool payloads. Run from any directory:
//   node .agents/skills/orkestrel-scout/scripts/salvage.ts [--t3] [--claude] --query TEXT
//     [--t3-db PATH] [--claude-dir PATH] [--project PATTERN] [--role user|assistant|all]
//     [--include-delegated] [--limit N] [--max-chars N] [--json] [--out FILE]
// --t3 queries T3's `orchestration_v2_message_search` FTS5 index read-only through `node:sqlite`.
// --claude scans Claude Code project `.jsonl` logs and extracts `user` and `assistant` text blocks
// only, discarding `tool_use`, `tool_result`, and delegated-task echoes unless `--include-delegated`
// is set. Multiple whitespace-separated query terms require every term; `|` separates alternative
// branches. Exits 0 on success, 2 when a selected store path is missing, and 64 on usage error.
import type { ParseArgsOptionsConfig } from 'node:util'
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	realpathSync,
	statSync,
	writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { parseArgs } from 'node:util'

/** Holds the default limit on returned snippets. */
export const DEFAULT_LIMIT = 25

/** Holds the default character cap on each snippet's extracted text. */
export const DEFAULT_MAX_CHARS = 400

/** Lists the admitted role filters. */
export const ADMITTED_ROLES: readonly string[] = Object.freeze(['all', 'user', 'assistant'])

/** Lists opening prefixes belonging to delegated subagent echoes and command wrappers. */
export const NOISE_PREFIXES: readonly string[] = Object.freeze([
	'Delegated task node:',
	'<task-notification>',
	'<local-command',
	'<command-',
	'Act as the ',
])

/** Holds the usage summary printed on invalid invocations. */
export const USAGE =
	'usage: salvage.ts [--t3] [--claude] --query TEXT [--t3-db PATH] [--claude-dir PATH] [--project PATTERN] [--role user|assistant|all] [--include-delegated] [--limit N] [--max-chars N] [--json] [--out FILE]'

/** Declares every flag accepted by `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	t3: Object.freeze({ type: 'boolean' }),
	't3-db': Object.freeze({ type: 'string' }),
	claude: Object.freeze({ type: 'boolean' }),
	'claude-dir': Object.freeze({ type: 'string' }),
	query: Object.freeze({ type: 'string' }),
	project: Object.freeze({ type: 'string' }),
	role: Object.freeze({ type: 'string' }),
	'include-delegated': Object.freeze({ type: 'boolean' }),
	limit: Object.freeze({ type: 'string' }),
	'max-chars': Object.freeze({ type: 'string' }),
	json: Object.freeze({ type: 'boolean' }),
	out: Object.freeze({ type: 'string' }),
})

/** Describes the arguments read by `parseArgs`. */
export interface Arguments {
	readonly values: Readonly<
		Record<string, string | boolean | ReadonlyArray<string | boolean> | undefined>
	>
	readonly positionals: readonly string[]
}

/** Represents the outcome of parsing raw CLI flags. */
export type ArgumentsResult =
	| { readonly success: true; readonly value: Arguments }
	| { readonly success: false; readonly error: string }

/** Describes one recovered conversation message snippet. */
export interface SalvageHit {
	readonly harness: 't3' | 'claude'
	readonly project: string
	readonly thread: string
	readonly role: 'user' | 'assistant'
	readonly timestamp: string
	readonly text: string
}

/**
 * Parses CLI flags in strict mode against {@link OPTIONS}.
 *
 * @param argv - Arguments following the script path.
 * @returns Parsed flag values or the validation error message.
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
 * Checks whether an unknown value is a plain non-array object record.
 *
 * @param value - Value to inspect.
 * @returns True if `value` is a non-null non-array object.
 */
export function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Parses a positive safe integer option string.
 *
 * @param raw - Option string value, or `undefined` to take `fallback`.
 * @param fallback - Value used when `raw` is omitted.
 * @returns Parsed positive safe integer, or `undefined` when invalid.
 */
export function parsePositiveInt(raw: string | undefined, fallback: number): number | undefined {
	if (raw === undefined) return fallback
	if (!/^\d+$/u.test(raw.trim())) return undefined
	const value = Number(raw.trim())
	return Number.isSafeInteger(value) && value > 0 ? value : undefined
}

/**
 * Parses a query string into OR-branches of lowercase AND-terms.
 *
 * @param query - User search string, optionally using `|` between alternative branches.
 * @returns Normalized term groups; empty if no printable token exists.
 */
export function parseQueryBranches(query: string): ReadonlyArray<readonly string[]> {
	return query
		.split('|')
		.map((branch) =>
			branch
				.trim()
				.split(/\s+/u)
				.map((term) => term.trim().toLowerCase())
				.filter((term) => term !== ''),
		)
		.filter((terms) => terms.length > 0)
}

/**
 * Builds a quoted SQLite FTS5 match expression from query branches.
 *
 * @param query - Raw query string.
 * @returns FTS5 `MATCH` expression with literals double-quote escaped.
 */
export function buildFtsQuery(query: string): string {
	return parseQueryBranches(query)
		.map((terms) => terms.map((term) => `"${term.replaceAll('"', '""')}"`).join(' AND '))
		.map((branch) => `(${branch})`)
		.join(' OR ')
}

/**
 * Checks whether a candidate string matches any branch of the query.
 *
 * @param text - Candidate message text.
 * @param branches - Lowercase OR-of-AND query branches.
 * @returns True when at least one branch has all its terms in `text`.
 */
export function matchesBranches(text: string, branches: ReadonlyArray<readonly string[]>): boolean {
	const lowered = text.toLowerCase()
	return branches.some((terms) => terms.every((term) => lowered.includes(term)))
}

/**
 * Reports whether extracted message text matches known delegated or wrapper noise prefixes.
 *
 * @param text - Extracted message text.
 * @returns True when `text` starts with an ignored wrapper prefix.
 */
export function isDelegatedNoise(text: string): boolean {
	return NOISE_PREFIXES.some((prefix) => text.startsWith(prefix))
}

/**
 * Normalizes whitespace in a snippet and truncates it cleanly at `maxChars`.
 *
 * @param text - Extracted raw message text.
 * @param maxChars - Maximum retained character length.
 * @returns Collapsed snippet bounded by `maxChars`.
 */
export function clampSnippet(text: string, maxChars: number): string {
	const compact = text.replace(/\s+/gu, ' ').trim()
	return compact.length <= maxChars ? compact : `${compact.slice(0, maxChars - 1)}…`
}

/**
 * Extracts human-authored text from a Claude Code JSONL record, ignoring tool and thinking blocks.
 *
 * @param entry - Parsed JSONL line value.
 * @returns The role and plain text if the record is a `user` or `assistant` text entry, else
 * `undefined`.
 */
export function extractClaudeText(
	entry: unknown,
): { readonly role: 'user' | 'assistant'; readonly text: string } | undefined {
	if (!isPlainRecord(entry)) return undefined
	const role = entry.type
	if (role !== 'user' && role !== 'assistant') return undefined
	const message = entry.message
	if (!isPlainRecord(message)) return undefined
	const content = message.content
	if (typeof content === 'string') {
		const trimmed = content.trim()
		return trimmed === '' ? undefined : { role, text: trimmed }
	}
	if (!Array.isArray(content)) return undefined
	const blocks = content.flatMap((block): readonly string[] => {
		if (!isPlainRecord(block) || block.type !== 'text') return []
		return typeof block.text === 'string' && block.text.trim() !== '' ? [block.text] : []
	})
	const joined = blocks.join('\n').trim()
	return joined === '' ? undefined : { role, text: joined }
}

/**
 * Extracts readable text from a T3 message payload JSON string.
 *
 * @param payloadJson - Serialized JSON string or raw text stored in `payload_json`.
 * @returns Plain text extracted from `text`, `content`, or text block arrays.
 */
export function extractT3PayloadText(payloadJson: string): string {
	try {
		const parsed: unknown = JSON.parse(payloadJson)
		if (typeof parsed === 'string') return parsed.trim()
		if (!isPlainRecord(parsed)) return payloadJson.trim()
		const direct = typeof parsed.text === 'string' ? parsed.text : parsed.content
		if (typeof direct === 'string') return direct.trim()
		if (Array.isArray(direct)) {
			return direct
				.flatMap((block): readonly string[] =>
					isPlainRecord(block) && block.type === 'text' && typeof block.text === 'string'
						? [block.text]
						: [],
				)
				.join('\n')
				.trim()
		}
		return ''
	} catch {
		return payloadJson.trim()
	}
}

/**
 * Queries T3's `statev2.sqlite` FTS5 index read-only for matching message snippets.
 *
 * @param dbPath - Path to T3's SQLite file.
 * @param query - Query text.
 * @param projectFilter - Optional case-insensitive substring/pipe filter on project title or path.
 * @param roleFilter - Selected role filter (`user`, `assistant`, or `all`).
 * @param includeDelegated - Whether to keep delegated-task and notification noise.
 * @param limit - Maximum results to return.
 * @param maxChars - Snippet length limit.
 * @returns Matching {@link SalvageHit} records ordered newest first.
 */
export function queryT3Store(
	dbPath: string,
	query: string,
	projectFilter: string | undefined,
	roleFilter: string,
	includeDelegated: boolean,
	limit: number,
	maxChars: number,
): readonly SalvageHit[] {
	const fts = buildFtsQuery(query)
	const branches = parseQueryBranches(query)
	const projectBranches = projectFilter === undefined ? [] : parseQueryBranches(projectFilter)
	const db = new DatabaseSync(dbPath, { readOnly: true })
	try {
		const statement = db.prepare(
			`SELECT m.role AS role, m.created_at AS createdAt, m.payload_json AS payloadJson,
			        COALESCE(t.title, m.thread_id) AS threadTitle,
			        COALESCE(p.title, p.workspace_root, '') AS projectTitle
			 FROM orchestration_v2_message_search s
			 JOIN orchestration_v2_projection_messages m ON m.rowid = s.rowid
			 LEFT JOIN orchestration_v2_projection_threads t ON t.thread_id = m.thread_id
			 LEFT JOIN projection_projects p ON p.project_id = t.project_id
			 WHERE orchestration_v2_message_search MATCH ?
			   AND m.role IN ('user', 'assistant')
			 ORDER BY m.created_at DESC`,
		)
		const rows = statement.all(fts)
		const hits: SalvageHit[] = []
		for (const row of rows) {
			if (!isPlainRecord(row)) continue
			const role = row.role
			if (role !== 'user' && role !== 'assistant') continue
			if (roleFilter !== 'all' && role !== roleFilter) continue
			const project = typeof row.projectTitle === 'string' ? row.projectTitle : ''
			if (projectBranches.length > 0 && !matchesBranches(project, projectBranches)) continue
			const rawPayload = typeof row.payloadJson === 'string' ? row.payloadJson : ''
			const extracted = extractT3PayloadText(rawPayload)
			if (extracted === '') continue
			if (!includeDelegated && isDelegatedNoise(extracted)) continue
			if (!matchesBranches(extracted, branches)) continue
			hits.push({
				harness: 't3',
				project: project === '' ? '(unknown)' : project,
				thread: typeof row.threadTitle === 'string' ? row.threadTitle : '',
				role,
				timestamp: typeof row.createdAt === 'string' ? row.createdAt : '',
				text: clampSnippet(extracted, maxChars),
			})
			if (hits.length >= limit) break
		}
		return hits
	} finally {
		db.close()
	}
}

/**
 * Reads matching `user` and `assistant` text snippets from Claude Code `.jsonl` logs.
 *
 * @param claudeDir - Root `.claude/projects` directory.
 * @param query - Query text.
 * @param projectFilter - Optional filter on project directory names.
 * @param roleFilter - Selected role filter (`user`, `assistant`, or `all`).
 * @param includeDelegated - Whether to keep delegated-task and notification noise.
 * @param maxChars - Snippet length limit.
 * @returns Unbounded matching {@link SalvageHit} records prior to sorting/slicing.
 */
export function queryClaudeStore(
	claudeDir: string,
	query: string,
	projectFilter: string | undefined,
	roleFilter: string,
	includeDelegated: boolean,
	maxChars: number,
): readonly SalvageHit[] {
	const branches = parseQueryBranches(query)
	const projectBranches = projectFilter === undefined ? [] : parseQueryBranches(projectFilter)
	const hits: SalvageHit[] = []
	for (const entry of readdirSync(claudeDir, { withFileTypes: true })) {
		if (!entry.isDirectory()) continue
		if (projectBranches.length > 0 && !matchesBranches(entry.name, projectBranches)) continue
		const projectDir = join(claudeDir, entry.name)
		for (const file of readdirSync(projectDir)) {
			if (!file.endsWith('.jsonl')) continue
			const filePath = join(projectDir, file)
			if (!statSync(filePath).isFile()) continue
			const raw = readFileSync(filePath, 'utf8')
			const thread = basename(file, '.jsonl')
			for (const line of raw.split('\n')) {
				if (line.trim() === '') continue
				const lowered = line.toLowerCase()
				if (!branches.some((terms) => terms.every((term) => lowered.includes(term)))) continue
				const parsed = parseJsonSafe(line)
				const extracted = extractClaudeText(parsed)
				if (extracted === undefined) continue
				if (roleFilter !== 'all' && extracted.role !== roleFilter) continue
				if (!includeDelegated && isDelegatedNoise(extracted.text)) continue
				if (!matchesBranches(extracted.text, branches)) continue
				const timestamp =
					isPlainRecord(parsed) && typeof parsed.timestamp === 'string' ? parsed.timestamp : ''
				hits.push({
					harness: 'claude',
					project: entry.name,
					thread,
					role: extracted.role,
					timestamp,
					text: clampSnippet(extracted.text, maxChars),
				})
			}
		}
	}
	return hits
}

/**
 * Parses one JSON line, returning `undefined` on malformed input.
 *
 * @param line - Raw JSONL line.
 * @returns Parsed JSON value or `undefined`.
 */
export function parseJsonSafe(line: string): unknown {
	try {
		return JSON.parse(line)
	} catch {
		return undefined
	}
}

/**
 * Formats recovered {@link SalvageHit} records as readable plain text lines.
 *
 * @param hits - Ordered result snippets.
 * @returns Rendered text output.
 */
export function renderTextReport(hits: readonly SalvageHit[]): string {
	if (hits.length === 0) return 'salvage: 0 matching entries'
	return hits
		.map(
			(hit) =>
				`[${hit.timestamp}] (${hit.harness}/${hit.role}) ${hit.project} | ${hit.thread}\n${hit.text}`,
		)
		.join('\n\n')
}

/**
 * Runs the cross-harness salvage command over the selected T3 and Claude Code stores.
 *
 * @param argv - Arguments following the script path.
 * @returns Exit code `0` on success, `2` on missing store path, or `64` on usage error.
 */
export async function main(argv: readonly string[]): Promise<number> {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`salvage: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const useT3 = values.t3 === true || typeof values['t3-db'] === 'string'
	const useClaude = values.claude === true || typeof values['claude-dir'] === 'string'
	const query = typeof values.query === 'string' ? values.query.trim() : ''
	const role = typeof values.role === 'string' ? values.role : 'all'
	const limit = parsePositiveInt(
		typeof values.limit === 'string' ? values.limit : undefined,
		DEFAULT_LIMIT,
	)
	const maxChars = parsePositiveInt(
		typeof values['max-chars'] === 'string' ? values['max-chars'] : undefined,
		DEFAULT_MAX_CHARS,
	)
	if (
		(!useT3 && !useClaude) ||
		parseQueryBranches(query).length === 0 ||
		!ADMITTED_ROLES.includes(role) ||
		limit === undefined ||
		maxChars === undefined
	) {
		console.error(`salvage: invalid or incomplete arguments; ${USAGE}`)
		return 64
	}
	const t3Path =
		typeof values['t3-db'] === 'string'
			? values['t3-db']
			: join(homedir(), 'scoop', 'persist', 't3code', 'user', 'userdata', 'statev2.sqlite')
	const claudePath =
		typeof values['claude-dir'] === 'string'
			? values['claude-dir']
			: join(homedir(), '.claude', 'projects')
	if (useT3 && !existsSync(t3Path)) {
		console.error(`salvage: T3 SQLite database does not exist: ${t3Path}`)
		return 2
	}
	if (useClaude && !existsSync(claudePath)) {
		console.error(`salvage: Claude projects directory does not exist: ${claudePath}`)
		return 2
	}
	const project = typeof values.project === 'string' ? values.project.trim() : undefined
	const includeDelegated = values['include-delegated'] === true
	const collected: readonly SalvageHit[] = [
		...(useT3 ? queryT3Store(t3Path, query, project, role, includeDelegated, limit, maxChars) : []),
		...(useClaude
			? queryClaudeStore(claudePath, query, project, role, includeDelegated, maxChars)
			: []),
	]
	const hits = collected
		.toSorted((left, right) => right.timestamp.localeCompare(left.timestamp, 'en'))
		.slice(0, limit)
	const output =
		values.json === true
			? JSON.stringify({ query, project, role, limit, hits })
			: renderTextReport(hits)
	const destination = typeof values.out === 'string' ? values.out : undefined
	if (destination !== undefined) {
		mkdirSync(dirname(destination), { recursive: true })
		writeFileSync(destination, `${output}\n`, 'utf8')
		console.log(`salvage: wrote ${destination} (${String(hits.length)} hits)`)
		return 0
	}
	console.log(output)
	return 0
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	main(process.argv.slice(2)).then((code) => {
		process.exitCode = code
	})
}
