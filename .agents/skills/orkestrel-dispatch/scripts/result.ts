// Read a bench lane's answer, session id, and liveness from its journal. Run from the checkout root:
//   node .agents/skills/orkestrel-dispatch/scripts/result.ts --cursor tmp/cursor/UNIT.jsonl [--out tmp/cursor/UNIT-result.md]
//   node .agents/skills/orkestrel-dispatch/scripts/result.ts --claude tmp/claude/UNIT.jsonl [--out tmp/claude/UNIT-result.md]
//   node .agents/skills/orkestrel-dispatch/scripts/result.ts --codex tmp/codex/UNIT.jsonl [--out tmp/codex/UNIT-result.md]
//   node .agents/skills/orkestrel-dispatch/scripts/result.ts --gemini tmp/gemini/UNIT.jsonl [--out tmp/gemini/UNIT-result.md]
// A Cursor or Claude journal is the `--output-format stream-json` stream: the `init` event carries
// the session id and the `result` event carries the answer. A Codex journal is the `--json` stream:
// the `thread.started` event carries the thread id and the answer sits in the sibling `UNIT-last.md`
// file that `--output-last-message` wrote. A Gemini journal is the `agy --output-format stream-json`
// stream: the `init` event carries the conversation id and the `result` event carries the answer,
// which counts only when the run succeeded with no denied action. The summary also reads the
// sibling `UNIT.err` file that launch.ts wrote (`exit`, `capped`, `durationMs`) and the journal's
// `bytes`, `ageMs`, and last event, which is the liveness reading for a run still going. The answer
// is written to --out when given, and a journal with no session or answer exits 3 so a driver
// cannot pass off an empty lane.
// Name one mode per run; the script reads its flags with `parseArgs` in strict mode. Exit 0 when
// the lane answered, 3 when it carries no session or answer, 64 on usage.
import type { ParseArgsOptionsConfig } from 'node:util'
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs, stripVTControlCharacters } from 'node:util'

/** Lists the flags that each select one journal reader, by the name `parseArgs` reads them under. */
export const MODES: readonly string[] = ['cursor', 'claude', 'codex', 'gemini']

/** Holds the usage line printed when a call names no journal or two modes. */
export const USAGE =
	'usage: result.ts (--cursor JOURNAL | --claude JOURNAL | --codex JOURNAL | --gemini JOURNAL) [--out PATH] [--summary]; name one mode'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	cursor: Object.freeze({ type: 'string' }),
	claude: Object.freeze({ type: 'string' }),
	codex: Object.freeze({ type: 'string' }),
	gemini: Object.freeze({ type: 'string' }),
	out: Object.freeze({ type: 'string' }),
	summary: Object.freeze({ type: 'boolean' }),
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

/** Describes what a journal's events say: the session, the answer, and the run's duration. */
export interface SessionResult {
	readonly session: string | undefined
	readonly answer: string | undefined
	readonly durationMs: number | undefined
}

/** Describes what the sibling errors file says about the run that wrote the journal. */
export interface Errors {
	readonly exit: number | undefined
	readonly capped: boolean | undefined
	readonly durationMs: number | undefined
}

/**
 * Reads the last non-empty line of a text as a JSON object.
 *
 * @param text - Text whose last line is JSON, such as one journal line.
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
 * Reads a string member of a record.
 *
 * @param record - The record, or undefined.
 * @param key - The member name.
 * @returns The string, or undefined when the member is absent or not a string.
 */
export function readString(
	record: Record<string, unknown> | undefined,
	key: string,
): string | undefined {
	const value = record?.[key]
	return typeof value === 'string' ? value : undefined
}

/**
 * Reads a finite number member of a record.
 *
 * @param record - The record, or undefined.
 * @param key - The member name.
 * @returns The number, or undefined when the member is absent, not a number, or not finite.
 */
export function readNumber(
	record: Record<string, unknown> | undefined,
	key: string,
): number | undefined {
	const value = record?.[key]
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/**
 * Reads a non-empty string member of a record.
 *
 * @param record - The record, or undefined.
 * @param key - The member name.
 * @returns The string, or undefined when the member is absent, not a string, or empty.
 */
export function readText(
	record: Record<string, unknown> | undefined,
	key: string,
): string | undefined {
	const text = readString(record, key)
	return text === '' ? undefined : text
}

/**
 * Reads an object member of a record.
 *
 * @param record - The record, or undefined.
 * @param key - The member name.
 * @returns A copy of the object's own members, or undefined when the member is absent or not an object.
 */
export function readRecord(
	record: Record<string, unknown> | undefined,
	key: string,
): Record<string, unknown> | undefined {
	const value = record?.[key]
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? Object.fromEntries(Object.entries(value))
		: undefined
}

/**
 * Reads every JSON object line of a journal.
 *
 * @param path - The journal file.
 * @returns Each line that parses as a JSON object, in order; a blank or malformed line is skipped.
 */
export function readEvents(path: string): ReadonlyArray<Record<string, unknown>> {
	return readFileSync(path, 'utf8')
		.split(/\r\n|\n/)
		.flatMap((line) => {
			const event = parseJSONLine(line)
			return event === undefined ? [] : [event]
		})
}

/**
 * Reads an answer text as present only when it carries something besides whitespace.
 *
 * @param text - The answer text, or undefined.
 * @returns The text unchanged, or undefined when it is absent or blank.
 */
export function readAnswer(text: string | undefined): string | undefined {
	return text === undefined || text.trim() === '' ? undefined : text
}

/**
 * Reads a Cursor or Claude stream journal's events.
 *
 * @param events - The journal's events.
 * @returns The session from the `init` event and the answer and duration from the `result` event.
 */
export function readStream(events: ReadonlyArray<Record<string, unknown>>): SessionResult {
	const init = events.find((event) => event.type === 'system' && event.subtype === 'init')
	const result = events.find((event) => event.type === 'result')
	return {
		session: init === undefined ? undefined : readString(init, 'session_id'),
		answer: result === undefined ? undefined : readAnswer(readString(result, 'result')),
		durationMs: result === undefined ? undefined : readNumber(result, 'duration_ms'),
	}
}

/**
 * Reads a Codex journal's events and its sibling last-message file.
 *
 * @param path - The journal path; the answer sits beside it in `<name>-last.md`.
 * @param events - The journal's events.
 * @returns The thread id from the `thread.started` event and the answer from the last-message file.
 */
export function readCodex(
	path: string,
	events: ReadonlyArray<Record<string, unknown>>,
): SessionResult {
	const started = events.find((event) => event.type === 'thread.started')
	const last = path.replace(/\.jsonl$/u, '-last.md')
	return {
		session: started === undefined ? undefined : readString(started, 'thread_id'),
		answer: existsSync(last) ? readAnswer(readFileSync(last, 'utf8')) : undefined,
		durationMs: undefined,
	}
}

/**
 * Finds the body of the last `result` event in a Gemini journal.
 *
 * @param events - The journal's events.
 * @returns The body, or undefined when the journal holds no `result` event or its body is no object.
 */
export function findGeminiResult(
	events: ReadonlyArray<Record<string, unknown>>,
): Record<string, unknown> | undefined {
	return readRecord(
		events.findLast((event) => event.event === 'result'),
		'result',
	)
}

/** Counts the denied actions of a Gemini `result` body, reading any other present shape as 1. */
export function countDeniedActions(result: Record<string, unknown> | undefined): number {
	const denied = result?.denied_actions
	if (denied === undefined || denied === null) return 0
	return Array.isArray(denied) ? denied.length : 1
}

/**
 * Reads a Gemini journal's events.
 *
 * @param events - The journal's events.
 * @returns The conversation id, and the answer of a run that succeeded with no denied action. The
 * duration is undefined, because the stream measures the conversation and not the run.
 */
export function readGemini(events: ReadonlyArray<Record<string, unknown>>): SessionResult {
	const init = events.find((event) => event.event === 'init')
	const result = findGeminiResult(events)
	return {
		session: readText(init, 'conversation_id') ?? readText(result, 'conversation_id'),
		answer:
			result?.status === 'SUCCESS' && countDeniedActions(result) === 0
				? readAnswer(readString(result, 'response'))
				: undefined,
		durationMs: undefined,
	}
}

/**
 * Reads the exit trailer launch.ts wrote to the errors file beside a journal.
 *
 * @param path - The journal path; the trailer sits beside it in `<name>.err`.
 * @returns The exit code, whether the run was capped, and its duration; each is undefined when the
 * file is absent or carries no trailer.
 */
export function readErrors(path: string): Errors {
	const errors = path.replace(/\.jsonl$/u, '.err')
	if (!existsSync(errors)) return { exit: undefined, capped: undefined, durationMs: undefined }
	const match = readFileSync(errors, 'utf8').match(
		/exit=(\S+) signal=\S+ capped=(true|false) duration_ms=(\d+)\s*$/u,
	)
	if (match === null) return { exit: undefined, capped: undefined, durationMs: undefined }
	const exit = Number(match[1])
	return {
		exit: Number.isFinite(exit) ? exit : undefined,
		capped: match[2] === 'true',
		durationMs: Number(match[3]),
	}
}

/**
 * Describes an event by its type and subtype.
 *
 * @param event - The event, or undefined.
 * @returns `type` or `type/subtype`, or undefined when there is no event.
 */
export function describeEvent(event: Record<string, unknown> | undefined): string | undefined {
	if (event === undefined) return undefined
	const type = readString(event, 'type')
	const subtype = readString(event, 'subtype')
	return subtype === undefined ? type : `${type}/${subtype}`
}

/**
 * Describes a Gemini event by its name, and a step by its category and state.
 *
 * @param event - The event, or undefined.
 * @returns The event name, `step_update/<step_type>/<state>` without the parts a step line lacks, or
 * undefined when there is no event or it carries no name.
 */
export function describeGeminiEvent(
	event: Record<string, unknown> | undefined,
): string | undefined {
	const name = readString(event, 'event')
	if (name !== 'step_update') return name
	const step = readRecord(event, 'step_update')
	return [name, readString(step, 'step_type'), readString(step, 'state')]
		.filter((part) => part !== undefined)
		.join('/')
}

/** Lists allowlisted tool argument keys safe to echo in summary timelines. */
export const SUMMARY_KEYS: readonly string[] = Object.freeze([
	'file_path',
	'path',
	'pattern',
	'glob',
	'description',
	'query',
	'url',
	'Path',
])

/** Describes one tool invocation observed in a stream-json journal. */
export interface ToolTimelineEntry {
	readonly id: string
	readonly parentId?: string | undefined
	readonly name: string
	readonly target?: string | undefined
	readonly isError: boolean
}

/** Describes one redacted permission denial entry observed in a stream-json result event. */
export interface PermissionDenialSummary {
	readonly tool?: string | undefined
	readonly id?: string | undefined
	readonly target?: string | undefined
	readonly action?: string | undefined
}

/** Describes extended execution metrics and tool timeline extracted from stream events. */
export interface StreamMetrics {
	readonly model?: string | undefined
	readonly turns: number
	readonly tools: number
	readonly toolErrors: number
	readonly subagents?: number | undefined
	readonly apiDurationMs?: number | undefined
	readonly costUsd?: number | undefined
	readonly denials: number
	readonly terminalReason?: string | undefined
	readonly usage?: unknown
	readonly modelUsage?: unknown
	readonly permissionDenials: readonly PermissionDenialSummary[]
	readonly timeline: readonly ToolTimelineEntry[]
	readonly errorPreview?: string | undefined
}

/**
 * Scrubs VT control sequences, line breaks, and credential tokens from a summary text fragment.
 *
 * @param text - Raw string value from a stream journal.
 * @returns Sanitized, single-line ASCII redacted string.
 */
export function redactSummaryText(text: string): string {
	return stripVTControlCharacters(text)
		.replace(/[\r\n\t]+/gu, ' ')
		.replace(/[^\x20-\x7e]/gu, '?')
		.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/giu, 'Bearer <redacted>')
		.replace(/(:\/\/)[^/\s:@]+:[^@\s/]+@/gu, '$1<redacted>@')
		.replace(
			/([?&][A-Za-z0-9_.-]*(?:token|key|secret|auth|password|signature|credential)=)[^&\s]+/giu,
			'$1<redacted>',
		)
		.replace(
			/\b(?:sk-ant-[A-Za-z0-9_-]+|npm_[A-Za-z0-9]+|gh[pousr]_[A-Za-z0-9_]+)\b/gu,
			'<redacted>',
		)
		.replace(/\s{2,}/gu, ' ')
		.trim()
}

/**
 * Extracts an allowlisted argument preview from a tool input object without exposing code or commands.
 *
 * @param input - Tool invocation input record.
 * @returns Single redacted preview string or undefined.
 */
export function extractSummaryTarget(input: unknown): string | undefined {
	if (typeof input !== 'object' || input === null || Array.isArray(input)) return undefined
	const record = Object.fromEntries(Object.entries(input))
	for (const key of SUMMARY_KEYS) {
		const raw = record[key]
		if (typeof raw === 'string' && raw.trim() !== '') {
			const cleaned = redactSummaryText(raw)
			if (cleaned === '') continue
			return cleaned.length > 100 ? `${cleaned.slice(0, 97)}...` : cleaned
		}
	}
	return undefined
}

/**
 * Projects a raw permission denial record to allowlisted, redacted summary fields.
 *
 * @param denial - Unknown denial record from a Claude stream-json result event.
 * @returns Redacted permission denial summary, or undefined when not an object.
 */
export function projectPermissionDenial(denial: unknown): PermissionDenialSummary | undefined {
	if (typeof denial !== 'object' || denial === null || Array.isArray(denial)) return undefined
	const record = Object.fromEntries(Object.entries(denial))
	const tool = readString(record, 'tool_name') ?? readString(record, 'name')
	const id = readString(record, 'tool_use_id') ?? readString(record, 'id')
	const target = extractSummaryTarget(record.tool_input ?? record.input)
	return {
		...(tool === undefined ? {} : { tool: redactSummaryText(tool) }),
		...(id === undefined ? {} : { id: redactSummaryText(id) }),
		...(target === undefined ? {} : { target }),
	}
}

/**
 * Aggregates additive metrics and allowlisted tool timeline entries from stream journal events.
 *
 * @param events - Parsed journal records.
 * @returns Aggregated stream execution metrics.
 */
export function readStreamMetrics(events: ReadonlyArray<Record<string, unknown>>): StreamMetrics {
	const init = events.find((event) => event.type === 'system' && event.subtype === 'init')
	const result = events.find((event) => event.type === 'result')
	const timeline: ToolTimelineEntry[] = []
	const errors = new Set<string>()
	const subagentIds = new Set<string>()
	for (const event of events) {
		if (event.type === 'assistant') {
			const parentId = readString(event, 'parent_tool_use_id')
			if (parentId !== undefined) subagentIds.add(parentId)
			const msg =
				typeof event.message === 'object' && event.message !== null && !Array.isArray(event.message)
					? Object.fromEntries(Object.entries(event.message))
					: undefined
			const content = msg !== undefined && Array.isArray(msg.content) ? msg.content : []
			for (const block of content) {
				if (typeof block !== 'object' || block === null || Array.isArray(block)) continue
				const blockRecord = Object.fromEntries(Object.entries(block))
				if (readString(blockRecord, 'type') === 'tool_use') {
					const id = readString(blockRecord, 'id') ?? String(timeline.length + 1)
					timeline.push({
						id,
						...(parentId === undefined ? {} : { parentId }),
						name: readString(blockRecord, 'name') ?? 'tool',
						...(extractSummaryTarget(blockRecord.input) === undefined
							? {}
							: { target: extractSummaryTarget(blockRecord.input) }),
						isError: false,
					})
				}
			}
		} else if (event.type === 'user') {
			const msg =
				typeof event.message === 'object' && event.message !== null && !Array.isArray(event.message)
					? Object.fromEntries(Object.entries(event.message))
					: undefined
			const content = msg !== undefined && Array.isArray(msg.content) ? msg.content : []
			for (const block of content) {
				if (typeof block !== 'object' || block === null || Array.isArray(block)) continue
				const blockRecord = Object.fromEntries(Object.entries(block))
				if (readString(blockRecord, 'type') === 'tool_result' && blockRecord.is_error === true) {
					const toolId = readString(blockRecord, 'tool_use_id')
					if (toolId !== undefined) errors.add(toolId)
				}
			}
		}
	}
	const resolvedTimeline = timeline.map((entry) =>
		errors.has(entry.id) ? { ...entry, isError: true } : entry,
	)
	const rawDenials =
		result !== undefined && Array.isArray(result.permission_denials)
			? result.permission_denials
			: []
	const denials = rawDenials.flatMap((entry) => {
		const projected = projectPermissionDenial(entry)
		return projected === undefined ? [] : [projected]
	})
	const assistantTurns = events.filter((event) => event.type === 'assistant').length
	const rawResultText = result === undefined ? undefined : readString(result, 'result')
	const redactedError =
		result?.is_error === true && rawResultText !== undefined
			? redactSummaryText(rawResultText).slice(0, 240)
			: undefined
	return {
		model: init === undefined ? undefined : readString(init, 'model'),
		turns: (result === undefined ? undefined : readNumber(result, 'num_turns')) ?? assistantTurns,
		tools: resolvedTimeline.length,
		toolErrors: errors.size,
		subagents: subagentIds.size,
		apiDurationMs: result === undefined ? undefined : readNumber(result, 'duration_api_ms'),
		costUsd: result === undefined ? undefined : readNumber(result, 'total_cost_usd'),
		denials: rawDenials.length,
		terminalReason: result === undefined ? undefined : readString(result, 'subtype'),
		usage: result?.usage,
		modelUsage: result?.modelUsage,
		permissionDenials: denials,
		timeline: resolvedTimeline,
		errorPreview: redactedError,
	}
}

/**
 * Collects the step bodies of one category from a Gemini journal's `step_update` events.
 *
 * @param events - The journal's events.
 * @param category - The `step_type` to keep.
 * @returns Each matching body, in line order; one step spans every line that shares its `step_index`.
 */
export function collectGeminiSteps(
	events: ReadonlyArray<Record<string, unknown>>,
	category: string,
): ReadonlyArray<Record<string, unknown>> {
	return events.flatMap((event) => {
		const step = event.event === 'step_update' ? readRecord(event, 'step_update') : undefined
		return step?.step_type === category ? [step] : []
	})
}

/**
 * Projects the lines of one Gemini tool step to a timeline entry.
 *
 * @param index - The `step_index` the lines share.
 * @param steps - The step's bodies, in line order.
 * @returns The entry, named by the step's first line and marked an error when any line reads `ERROR`.
 */
export function projectGeminiTool(
	index: number,
	steps: ReadonlyArray<Record<string, unknown>>,
): ToolTimelineEntry {
	const [first] = steps
	const target = steps
		.map((step) => extractSummaryTarget(readRecord(step, 'tool_info')?.parameters))
		.find((preview) => preview !== undefined)
	return {
		id: String(index),
		name:
			readString(first, 'tool_name') ??
			readString(readRecord(first, 'tool_info'), 'name') ??
			'tool',
		...(target === undefined ? {} : { target }),
		isError: steps.some((step) => step.state === 'ERROR'),
	}
}

/**
 * Projects a raw Gemini denied action to its redacted action name.
 *
 * @param denial - Unknown entry of a `result` body's `denied_actions`.
 * @returns The summary, or undefined when the entry is not an object.
 */
export function projectGeminiDenial(denial: unknown): PermissionDenialSummary | undefined {
	if (typeof denial !== 'object' || denial === null || Array.isArray(denial)) return undefined
	const action = readString(Object.fromEntries(Object.entries(denial)), 'action')
	return action === undefined ? {} : { action: redactSummaryText(action) }
}

/**
 * Sums usage records key by key over their finite numeric members.
 *
 * @param records - The usage records of a run's response steps.
 * @returns The sum under each key that holds a finite number, or undefined when there is no record.
 */
export function sumGeminiUsage(
	records: ReadonlyArray<Record<string, unknown>>,
): Readonly<Record<string, number>> | undefined {
	if (records.length === 0) return undefined
	const keys = new Set(
		records.flatMap((record) =>
			Object.keys(record).filter((key) => readNumber(record, key) !== undefined),
		),
	)
	return Object.fromEntries(
		[...keys].map((key) => [
			key,
			records.reduce((sum, record) => sum + (readNumber(record, key) ?? 0), 0),
		]),
	)
}

/**
 * Aggregates a Gemini run's metrics and tool timeline from its journal events.
 *
 * @param events - The journal's events.
 * @returns The metrics of the run alone: turns and usage come from its own response steps, because
 * the `result` body counts the whole conversation.
 */
export function readGeminiMetrics(events: ReadonlyArray<Record<string, unknown>>): StreamMetrics {
	const init = events.find((event) => event.event === 'init')
	const result = findGeminiResult(events)
	const responses = collectGeminiSteps(events, 'agent_response')
	const turns = new Set(responses.flatMap((step) => readNumber(step, 'step_index') ?? []))
	const timeline = [
		...Map.groupBy(collectGeminiSteps(events, 'tool'), (step) => readNumber(step, 'step_index')),
	].flatMap(([index, steps]) => (index === undefined ? [] : [projectGeminiTool(index, steps)]))
	const denials = Array.isArray(result?.denied_actions) ? result.denied_actions : []
	const error = result?.status === 'SUCCESS' ? undefined : readString(result, 'error')
	return {
		model: readString(readRecord(init, 'init'), 'model'),
		turns: turns.size,
		tools: timeline.length,
		toolErrors: timeline.filter((entry) => entry.isError).length,
		denials: countDeniedActions(result),
		terminalReason: readText(result, 'finished_reason') ?? readString(result, 'status'),
		usage: sumGeminiUsage(
			responses
				.filter((step) => step.state === 'DONE')
				.map((step) => readRecord(step, 'usage'))
				.filter((usage) => usage !== undefined),
		),
		permissionDenials: denials.flatMap((entry) => projectGeminiDenial(entry) ?? []),
		timeline,
		errorPreview: error === undefined ? undefined : redactSummaryText(error).slice(0, 240),
	}
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 when the lane answered, 3 when it carries no session or answer, 64 on usage.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`result: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const modes = MODES.filter((name) => values[name] !== undefined)
	const [mode] = modes
	const chosen = mode === undefined ? undefined : values[mode]
	const path = typeof chosen === 'string' ? chosen : undefined
	const out = typeof values.out === 'string' ? values.out : undefined
	if (modes.length !== 1 || mode === undefined || path === undefined || !existsSync(path)) {
		console.error(USAGE)
		return 64
	}
	const events = readEvents(path)
	const result =
		mode === 'codex'
			? readCodex(path, events)
			: mode === 'gemini'
				? readGemini(events)
				: readStream(events)
	const errors = readErrors(path)
	const stat = statSync(path)
	const metrics =
		mode === 'codex'
			? undefined
			: mode === 'gemini'
				? readGeminiMetrics(events)
				: readStreamMetrics(events)
	const last = events.at(-1)
	if (result.answer !== undefined && out !== undefined) {
		mkdirSync(dirname(out), { recursive: true })
		writeFileSync(out, result.answer)
	}
	const report = {
		journal: path,
		session: result.session,
		durationMs: result.durationMs ?? errors.durationMs,
		exit: errors.exit,
		capped: errors.capped,
		bytes: stat.size,
		ageMs: Math.max(0, Math.round(Date.now() - stat.mtimeMs)),
		lastEvent: mode === 'gemini' ? describeGeminiEvent(last) : describeEvent(last),
		answerLength: result.answer?.length ?? 0,
		out: result.answer === undefined ? undefined : out,
		...(metrics === undefined
			? {}
			: {
					model: metrics.model,
					turns: metrics.turns,
					tools: metrics.tools,
					toolErrors: metrics.toolErrors,
					subagents: metrics.subagents,
					apiDurationMs: metrics.apiDurationMs,
					costUsd: metrics.costUsd,
					denials: metrics.denials,
					terminalReason: metrics.terminalReason,
					...(values.summary === true
						? {
								usage: metrics.usage,
								modelUsage: metrics.modelUsage,
								permissionDenials: metrics.permissionDenials,
								timeline: metrics.timeline,
								errorPreview: metrics.errorPreview,
							}
						: {}),
				}),
	}
	console.log(JSON.stringify(report))
	return result.session === undefined || result.answer === undefined ? 3 : 0
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
