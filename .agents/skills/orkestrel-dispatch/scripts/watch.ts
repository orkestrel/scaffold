// Follow a running or finished bench journal and print ASCII milestone lines to stdout. Run from the checkout root:
//   node .agents/skills/orkestrel-dispatch/scripts/watch.ts --claude tmp/claude/UNIT.jsonl [--errors PATH] [--quiet SECONDS] [--interval MS]
//   node .agents/skills/orkestrel-dispatch/scripts/watch.ts --cursor tmp/cursor/UNIT.jsonl [--errors PATH] [--quiet SECONDS] [--interval MS]
//   node .agents/skills/orkestrel-dispatch/scripts/watch.ts --codex tmp/codex/UNIT.jsonl [--errors PATH] [--quiet SECONDS] [--interval MS]
//   node .agents/skills/orkestrel-dispatch/scripts/watch.ts --gemini tmp/gemini/UNIT.jsonl [--errors PATH] [--quiet SECONDS] [--interval MS]
//   node .agents/skills/orkestrel-dispatch/scripts/watch.ts --text tmp/units/RUN.log [--errors PATH] [--quiet SECONDS] [--interval MS]
// Reads the journal and sibling `.err` file incrementally from byte zero using fs.watch paired with
// a bounded stat/read timer because Windows NTFS misses fs.watch change events while the child's
// open file descriptor stays open. Prints one ASCII LF-terminated milestone line per significant
// event using allowlisted, redacted previews, emits a quiet pulse only after `--quiet` seconds
// without a milestone, and exits 0 when the terminal event or `.err` exit trailer arrives. Exits
// 64 on invalid usage or missing journal file.
import type { FSWatcher } from 'node:fs'
import type { ParseArgsOptionsConfig } from 'node:util'
import { closeSync, existsSync, openSync, readSync, realpathSync, statSync, watch } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { parseArgs, stripVTControlCharacters } from 'node:util'

/** Lists the mode flags recognized on the command line. */
export const MODES: readonly string[] = Object.freeze([
	'claude',
	'cursor',
	'codex',
	'gemini',
	'text',
])

/** Holds the default quiet pulse interval in seconds; zero disables quiet pulses. */
export const DEFAULT_QUIET_SECONDS = 15

/** Holds the default incremental read interval in milliseconds paired with fs.watch. */
export const DEFAULT_INTERVAL_MS = 750

/** Holds the minimum allowed read interval in milliseconds. */
export const MIN_INTERVAL_MS = 50

/** Holds the maximum allowed read interval in milliseconds. */
export const MAX_INTERVAL_MS = 10_000

/** Caps incomplete trailing partial-line bytes kept in memory between reads. */
export const MAX_PARTIAL_BYTES = 4_194_304

/** Caps the characters held and printed for the text of one Gemini response step. */
export const TEXT_PREVIEW_LIMIT = 120

/** Matches the trailer line `launch.ts` appends to `.err` files when a command ends. */
export const TRAILER_PATTERN =
	/(?:^|\n)exit=(\S+)\s+signal=(\S+)\s+capped=(true|false)\s+duration_ms=(\d+)\s*$/u

/** Lists tool input field names permitted in milestone target previews. */
export const ALLOWLISTED_KEYS: readonly string[] = Object.freeze([
	'file_path',
	'path',
	'pattern',
	'glob',
	'description',
	'query',
	'url',
	'Path',
])

/** Holds the usage line printed when arguments fail validation. */
export const USAGE =
	'usage: watch.ts (--claude | --cursor | --codex | --gemini | --text) JOURNAL [--errors PATH] [--quiet SECONDS] [--interval MS]'

/** Declares every flag `watch.ts` accepts for strict `parseArgs` validation. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	claude: Object.freeze({ type: 'string' }),
	cursor: Object.freeze({ type: 'string' }),
	codex: Object.freeze({ type: 'string' }),
	gemini: Object.freeze({ type: 'string' }),
	text: Object.freeze({ type: 'string' }),
	errors: Object.freeze({ type: 'string' }),
	quiet: Object.freeze({ type: 'string' }),
	interval: Object.freeze({ type: 'string' }),
})

/** Names one journal projection mode. */
export type WatchMode = 'claude' | 'cursor' | 'codex' | 'gemini' | 'text'

/** Describes parsed CLI flag values and positional tokens. */
export interface Arguments {
	readonly values: Readonly<
		Record<string, string | boolean | ReadonlyArray<string | boolean> | undefined>
	>
	readonly positionals: readonly string[]
}

/** Describes the outcome of `parseArguments`. */
export type ArgumentsResult =
	| { readonly success: true; readonly value: Arguments }
	| { readonly success: false; readonly error: string }

/** Tracks in-flight tool timings and counters across stream-json milestones. */
export interface ActiveTool {
	readonly name: string
	readonly startedAt: number
	readonly target: string | undefined
}

/**
 * Parses CLI arguments strictly against `OPTIONS`.
 *
 * @param argv - Command-line arguments following the script path.
 * @returns Parsed values or the refusal message.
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
 * Parses a non-negative finite number option, returning the default when omitted.
 *
 * @param text - Raw string option value.
 * @param fallback - Value used when `text` is undefined.
 * @param maximum - Upper bound allowed.
 * @returns Validated number or undefined when malformed.
 */
export function parseBound(
	text: string | undefined,
	fallback: number,
	maximum: number,
): number | undefined {
	if (text === undefined) return fallback
	const parsed = Number(text)
	return Number.isFinite(parsed) && parsed >= 0 && parsed <= maximum ? parsed : undefined
}

/**
 * Resolves the sibling `.err` path written alongside a journal file.
 *
 * @param journal - Journal file path.
 * @returns Sibling `.err` path matching `launch.ts` convention.
 */
export function resolveErrorsPath(journal: string): string {
	return journal.endsWith('.jsonl') ? journal.replace(/\.jsonl$/u, '.err') : `${journal}.err`
}

/**
 * Normalizes text into single-line plain ASCII with control sequences removed.
 *
 * @param text - Untrusted text fragment.
 * @returns Plain single-line ASCII string safe for harness logs.
 */
export function sanitizeLine(text: string): string {
	return stripVTControlCharacters(text)
		.replace(/[\r\n\t]+/gu, ' ')
		.replace(/[^\x20-\x7e]/gu, '?')
		.replace(/\s{2,}/gu, ' ')
		.trim()
}

/**
 * Redacts credentials and URL query tokens from an argument preview.
 *
 * @param text - Preview string extracted from tool input or output.
 * @returns Redacted string with bearer tokens and query secrets masked.
 */
export function redactPreview(text: string): string {
	return sanitizeLine(text)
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
}

/**
 * Truncates text to `limit` characters, appending an ellipsis indicator when shortened.
 *
 * @param text - Single-line text to bound.
 * @param limit - Maximum output length.
 * @returns Bounded text of at most `limit` characters.
 */
export function truncatePreview(text: string, limit: number): string {
	if (text.length <= limit) return text
	return `${text.slice(0, Math.max(0, limit - 3))}...`
}

/**
 * Renders the held start of a streamed text as a redacted preview.
 *
 * @param held - Text held up to `TEXT_PREVIEW_LIMIT` characters; a text at the limit might be cut.
 * @returns Preview of at most `TEXT_PREVIEW_LIMIT` characters, with URL credentials that the cut
 * separated from their closing `@` masked.
 */
export function renderHeldText(held: string): string {
	const closed =
		held.length < TEXT_PREVIEW_LIMIT
			? held
			: held.replace(/(:\/\/)[^/\s:@]+:[^@\s/]*$/u, '$1<redacted>')
	return truncatePreview(redactPreview(closed), TEXT_PREVIEW_LIMIT)
}

/**
 * Formats an elapsed millisecond count as seconds with one decimal place.
 *
 * @param elapsedMs - Elapsed milliseconds.
 * @returns Formatted `+<s>s` token.
 */
export function formatElapsed(elapsedMs: number): string {
	return `+${(Math.max(0, elapsedMs) / 1000).toFixed(1)}s`
}

/**
 * Parses one complete NDJSON line into a plain object record.
 *
 * @param line - Trimmed line from a journal.
 * @returns Parsed record, or undefined for empty or non-object lines.
 */
export function parseJSONObject(line: string): Record<string, unknown> | undefined {
	const trimmed = line.trim()
	if (trimmed === '') return undefined
	try {
		const parsed: unknown = JSON.parse(trimmed)
		if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
			return Object.fromEntries(Object.entries(parsed))
		}
	} catch {}
	return undefined
}

/**
 * Reads a string property from a record if present.
 *
 * @param record - Record to inspect.
 * @param key - Field name.
 * @returns String value or undefined.
 */
export function readString(
	record: Readonly<Record<string, unknown>> | undefined,
	key: string,
): string | undefined {
	const value = record?.[key]
	return typeof value === 'string' ? value : undefined
}

/**
 * Reads a finite numeric property from a record if present.
 *
 * @param record - Record to inspect.
 * @param key - Field name.
 * @returns Finite number value or undefined.
 */
export function readNumber(
	record: Readonly<Record<string, unknown>> | undefined,
	key: string,
): number | undefined {
	const value = record?.[key]
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/**
 * Reads a non-empty string property from a record if present.
 *
 * @param record - Record to inspect.
 * @param key - Field name.
 * @returns String value, or undefined when absent, not a string, or empty.
 */
export function readText(
	record: Readonly<Record<string, unknown>> | undefined,
	key: string,
): string | undefined {
	const text = readString(record, key)
	return text === '' ? undefined : text
}

/**
 * Reads an object property from a record if present.
 *
 * @param record - Record to inspect.
 * @param key - Field name.
 * @returns Copy of the object's own members, or undefined when absent or not an object.
 */
export function readRecord(
	record: Readonly<Record<string, unknown>> | undefined,
	key: string,
): Record<string, unknown> | undefined {
	const value = record?.[key]
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? Object.fromEntries(Object.entries(value))
		: undefined
}

/** Counts the denied actions of a Gemini `result` body, reading any other present shape as 1. */
export function countDeniedActions(result: Readonly<Record<string, unknown>> | undefined): number {
	const denied = result?.denied_actions
	if (denied === undefined || denied === null) return 0
	return Array.isArray(denied) ? denied.length : 1
}

/**
 * Extracts a single redacted allowlisted target preview from a tool invocation input object.
 *
 * @param input - Tool input payload.
 * @returns Bounded target string or undefined when no allowlisted field is present.
 */
export function extractToolTarget(input: unknown): string | undefined {
	if (typeof input !== 'object' || input === null || Array.isArray(input)) return undefined
	const record = Object.fromEntries(Object.entries(input))
	for (const key of ALLOWLISTED_KEYS) {
		const raw = record[key]
		if (typeof raw === 'string' && raw.trim() !== '') {
			return truncatePreview(redactPreview(raw), 100)
		}
	}
	return undefined
}

/**
 * Reads at most `length` bytes from a file at `offset` without retaining an open descriptor.
 *
 * @param path - Source file path.
 * @param offset - Byte offset to read from.
 * @param length - Maximum bytes to read.
 * @returns Slice containing the bytes read.
 */
export function readFileChunk(path: string, offset: number, length: number): Buffer {
	const descriptor = openSync(path, 'r')
	const buffer = Buffer.allocUnsafe(length)
	try {
		const bytesRead = readSync(descriptor, buffer, 0, length, offset)
		return buffer.subarray(0, bytesRead)
	} finally {
		closeSync(descriptor)
	}
}

/** Follows a journal file and its sibling `.err` file incrementally and emits milestones. */
export class JournalWatcher {
	readonly #mode: WatchMode
	readonly #journal: string
	readonly #errors: string
	readonly #quietMs: number
	readonly #intervalMs: number
	readonly #startedAt = Date.now()
	readonly #decoder = new StringDecoder('utf8')
	readonly #errDecoder = new StringDecoder('utf8')
	readonly #tools = new Map<string, ActiveTool>()
	readonly #responseSteps = new Set<number>()
	readonly #heldTexts = new Map<number, string>()
	readonly #toolSteps = new Map<number, string>()
	readonly #failedSteps = new Set<number>()
	#buffer = ''
	#errBuffer = ''
	#offset = 0
	#errOffset = 0
	#lastMilestoneAt = Date.now()
	#lastQuietAt = Date.now()
	#lastLabel = 'starting'
	#turns = 0
	#toolCount = 0
	#sawResult = false
	#sawTrailer = false
	#exitLine = ''
	#timer: ReturnType<typeof setInterval> | undefined
	#journalWatcher: FSWatcher | undefined
	#errorWatcher: FSWatcher | undefined
	#closed = false
	#resolveDone: ((code: number) => void) | undefined

	constructor(
		mode: WatchMode,
		journal: string,
		quietSeconds: number,
		intervalMs: number,
		errors?: string,
	) {
		this.#mode = mode
		this.#journal = resolve(journal)
		this.#errors = errors === undefined ? resolveErrorsPath(this.#journal) : resolve(errors)
		this.#quietMs = Math.round(quietSeconds * 1000)
		this.#intervalMs = intervalMs
	}

	/** Follows or replays the journal until terminal completion and returns the exit code. */
	run(): Promise<number> {
		if (!existsSync(this.#journal)) {
			console.error(`watch: journal ${JSON.stringify(this.#journal)} does not exist`)
			return Promise.resolve(64)
		}
		return new Promise((resolvePromise) => {
			this.#resolveDone = resolvePromise
			this.#armWatchers()
			this.#poll()
		})
	}

	#armWatchers(): void {
		const journalName = basename(this.#journal)
		const errorName = basename(this.#errors)
		try {
			this.#journalWatcher = watch(dirname(this.#journal), (_event, filename) => {
				if (filename === null || filename === journalName) this.#poll()
			})
			this.#journalWatcher.on('error', () => undefined)
		} catch {}
		if (dirname(this.#errors) !== dirname(this.#journal) || errorName !== journalName) {
			try {
				this.#errorWatcher = watch(dirname(this.#errors), (_event, filename) => {
					if (filename === null || filename === errorName) this.#poll()
				})
				this.#errorWatcher.on('error', () => undefined)
			} catch {}
		}
		// Windows NTFS misses fs.watch change events while a child holds an open FD, so a bounded poll
		// timer pairs with fs.watch to read appended bytes without delaying milestones.
		this.#timer = setInterval(() => this.#poll(), this.#intervalMs)
	}

	#poll(): void {
		if (this.#closed) return
		this.#readJournal()
		this.#readErrors()
		const now = Date.now()
		if (this.#sawResult || this.#sawTrailer) {
			this.#readJournal()
			this.#flushBuffers()
			if (this.#exitLine !== '') this.#emit(this.#exitLine)
			this.#finish(0)
			return
		}
		if (
			this.#quietMs > 0 &&
			now - this.#lastMilestoneAt >= this.#quietMs &&
			now - this.#lastQuietAt >= this.#quietMs
		) {
			this.#lastQuietAt = now
			this.#emit(
				`watch: ${formatElapsed(now - this.#startedAt)} quiet bytes=${String(this.#offset)} last=${JSON.stringify(this.#lastLabel)}`,
			)
		}
	}

	#readJournal(): void {
		const stats = statSync(this.#journal, { throwIfNoEntry: false })
		if (stats === undefined) return
		while (this.#offset < stats.size) {
			const chunk = readFileChunk(
				this.#journal,
				this.#offset,
				Math.min(65_536, stats.size - this.#offset),
			)
			if (chunk.length <= 0) break
			this.#offset += chunk.length
			const decoded = this.#decoder.write(chunk)
			this.#consumeJournalText(decoded, false)
		}
	}

	#readErrors(): void {
		const stats = statSync(this.#errors, { throwIfNoEntry: false })
		if (stats === undefined) return
		while (this.#errOffset < stats.size) {
			const chunk = readFileChunk(
				this.#errors,
				this.#errOffset,
				Math.min(65_536, stats.size - this.#errOffset),
			)
			if (chunk.length <= 0) break
			this.#errOffset += chunk.length
			this.#errBuffer = `${this.#errBuffer}${this.#errDecoder.write(chunk)}`
			if (this.#errBuffer.length > MAX_PARTIAL_BYTES) {
				this.#errBuffer = this.#errBuffer.slice(-MAX_PARTIAL_BYTES)
			}
			const trailer = TRAILER_PATTERN.exec(this.#errBuffer)
			if (trailer !== null) {
				this.#sawTrailer = true
				this.#exitLine = `watch: ${formatElapsed(Date.now() - this.#startedAt)} process exit=${trailer[1]} signal=${trailer[2]} capped=${trailer[3]} durationMs=${trailer[4]}`
			}
		}
	}

	#flushBuffers(): void {
		const tail = this.#decoder.end()
		this.#consumeJournalText(tail, true)
	}

	#consumeJournalText(text: string, final: boolean): void {
		const combined = `${this.#buffer}${text}`
		const bounded =
			combined.length > MAX_PARTIAL_BYTES && !final ? combined.slice(-MAX_PARTIAL_BYTES) : combined
		const parts = bounded.split(/\r\n|\n/u)
		this.#buffer = final ? '' : (parts.pop() ?? '')
		for (const line of parts) {
			this.#handleLine(line)
		}
	}

	#handleLine(line: string): void {
		if (this.#mode === 'text') {
			const clean = truncatePreview(redactPreview(line), 160)
			if (clean !== '') {
				this.#recordMilestone(
					`text`,
					`watch: ${formatElapsed(Date.now() - this.#startedAt)} ${clean}`,
				)
			}
			return
		}
		const record = parseJSONObject(line)
		if (record === undefined) return
		if (this.#mode === 'codex') {
			this.#handleCodexRecord(record)
			return
		}
		if (this.#mode === 'gemini') {
			this.#handleGeminiRecord(record)
			return
		}
		this.#handleStreamRecord(record)
	}

	#handleCodexRecord(record: Readonly<Record<string, unknown>>): void {
		const elapsed = formatElapsed(Date.now() - this.#startedAt)
		const type = readString(record, 'type')
		if (type === 'thread.started') {
			const id = readString(record, 'thread_id') ?? 'unknown'
			this.#recordMilestone('init', `watch: ${elapsed} init thread=${id}`)
			return
		}
		if (type === 'turn.completed') {
			this.#turns += 1
			this.#sawResult = true
			this.#recordMilestone('result', `watch: ${elapsed} done turns=${String(this.#turns)}`)
			return
		}
		if (type === 'item.completed') {
			const rawItem = record.item
			const entry =
				typeof rawItem === 'object' && rawItem !== null && !Array.isArray(rawItem)
					? Object.fromEntries(Object.entries(rawItem))
					: undefined
			const category = readString(entry, 'type') ?? 'event'
			const text = readString(entry, 'text')
			const preview = text === undefined ? '' : ` ${truncatePreview(redactPreview(text), 120)}`
			this.#recordMilestone(`codex:${category}`, `watch: ${elapsed} ${category}${preview}`)
		}
	}

	#handleGeminiRecord(record: Readonly<Record<string, unknown>>): void {
		const elapsed = formatElapsed(Date.now() - this.#startedAt)
		const event = readString(record, 'event')
		if (event === 'init') {
			const init = readRecord(record, 'init')
			const session = readText(record, 'conversation_id') ?? 'unknown'
			const model = readString(init, 'model') ?? 'default'
			const tools = Array.isArray(init?.tools) ? init.tools.length : 0
			this.#recordMilestone(
				'init',
				`watch: ${elapsed} init session=${session} model=${model} tools=${String(tools)}`,
			)
			return
		}
		if (event === 'step_update') {
			const step = readRecord(record, 'step_update')
			const index = readNumber(step, 'step_index')
			if (step === undefined || index === undefined) return
			if (step.step_type === 'agent_response') this.#handleGeminiResponse(step, index, elapsed)
			if (step.step_type === 'tool') this.#handleGeminiTool(step, index, elapsed)
			return
		}
		if (event === 'result') {
			this.#sawResult = true
			const result = readRecord(record, 'result')
			const outcome = readText(result, 'finished_reason') ?? readText(result, 'status') ?? 'done'
			const denials = countDeniedActions(result)
			const suffix = denials > 0 ? ` denials=${String(denials)}` : ''
			this.#recordMilestone(
				'result',
				`watch: ${elapsed} result=${outcome} turns=${String(this.#turns)} tools=${String(this.#toolCount)}${suffix}`,
			)
		}
	}

	#handleGeminiResponse(
		step: Readonly<Record<string, unknown>>,
		index: number,
		elapsed: string,
	): void {
		if (!this.#responseSteps.has(index)) {
			this.#responseSteps.add(index)
			this.#heldTexts.set(index, '')
			this.#turns += 1
			this.#recordMilestone(
				`turn:${String(this.#turns)}`,
				`watch: ${elapsed} turn=${String(this.#turns)} start`,
			)
		}
		const held = this.#heldTexts.get(index)
		// A released step holds no text, so a line after its `DONE` line prints nothing.
		if (held === undefined) return
		const text = `${held}${readString(step, 'text_delta') ?? ''}`.slice(0, TEXT_PREVIEW_LIMIT)
		if (step.state !== 'DONE') {
			this.#heldTexts.set(index, text)
			return
		}
		this.#heldTexts.delete(index)
		if (text.trim() !== '') {
			this.#recordMilestone(
				'text',
				`watch: ${elapsed} text=${JSON.stringify(renderHeldText(text))}`,
			)
		}
	}

	#handleGeminiTool(step: Readonly<Record<string, unknown>>, index: number, elapsed: string): void {
		const info = readRecord(step, 'tool_info')
		const name =
			this.#toolSteps.get(index) ??
			readString(step, 'tool_name') ??
			readString(info, 'name') ??
			'tool'
		if (!this.#toolSteps.has(index)) {
			this.#toolSteps.set(index, name)
			this.#toolCount += 1
			const target = extractToolTarget(info?.parameters)
			const suffix = target === undefined ? '' : ` target=${JSON.stringify(target)}`
			this.#recordMilestone(`tool:${name}`, `watch: ${elapsed} tool=${name}${suffix}`)
		}
		if (step.state === 'ERROR' && !this.#failedSteps.has(index)) {
			this.#failedSteps.add(index)
			this.#recordMilestone(`error:${name}`, `watch: ${elapsed} tool_error=${name}`)
		}
	}

	#handleStreamRecord(record: Readonly<Record<string, unknown>>): void {
		const elapsed = formatElapsed(Date.now() - this.#startedAt)
		const type = readString(record, 'type')
		const subtype = readString(record, 'subtype')
		if (type === 'system' && subtype === 'init') {
			const session = readString(record, 'session_id') ?? 'unknown'
			const model = readString(record, 'model') ?? 'default'
			const toolCount = Array.isArray(record.tools) ? record.tools.length : 0
			const mcpCount = Array.isArray(record.mcp_servers) ? record.mcp_servers.length : 0
			this.#recordMilestone(
				'init',
				`watch: ${elapsed} init session=${session} model=${model} tools=${String(toolCount)} mcp=${String(mcpCount)}`,
			)
			return
		}
		if (type === 'system' && subtype === 'hook_response') {
			const hookName = readString(record, 'hook_name') ?? 'hook'
			const exit = readNumber(record, 'exit_code')
			this.#recordMilestone(
				`hook:${hookName}`,
				`watch: ${elapsed} hook=${hookName} exit=${exit === undefined ? 'unknown' : String(exit)}`,
			)
			return
		}
		if (type === 'stream_event') {
			const event =
				typeof record.event === 'object' && record.event !== null && !Array.isArray(record.event)
					? Object.fromEntries(Object.entries(record.event))
					: undefined
			if (readString(event, 'type') === 'message_start') {
				this.#turns += 1
				this.#recordMilestone(
					`turn:${String(this.#turns)}`,
					`watch: ${elapsed} turn=${String(this.#turns)} start`,
				)
			}
			return
		}
		if (type === 'rate_limit_event') {
			const rate =
				typeof record.rate_limit_info === 'object' &&
				record.rate_limit_info !== null &&
				!Array.isArray(record.rate_limit_info)
					? Object.fromEntries(Object.entries(record.rate_limit_info))
					: undefined
			const status = readString(rate, 'status') ?? 'unknown'
			if (status !== 'allowed') {
				const kind = readString(rate, 'rateLimitType') ?? 'limit'
				this.#recordMilestone(
					`limit:${kind}`,
					`watch: ${elapsed} rate_limit status=${status} window=${kind}`,
				)
			}
			return
		}
		if (type === 'assistant') {
			const parentId = readString(record, 'parent_tool_use_id')
			const prefix = parentId === undefined ? '' : `[sub:${truncatePreview(parentId, 16)}] `
			const message =
				typeof record.message === 'object' &&
				record.message !== null &&
				!Array.isArray(record.message)
					? Object.fromEntries(Object.entries(record.message))
					: undefined
			const content = message !== undefined && Array.isArray(message.content) ? message.content : []
			for (const block of content) {
				if (typeof block !== 'object' || block === null || Array.isArray(block)) continue
				const blockRecord = Object.fromEntries(Object.entries(block))
				const blockType = readString(blockRecord, 'type')
				if (blockType === 'tool_use') {
					this.#toolCount += 1
					const id = readString(blockRecord, 'id') ?? String(this.#toolCount)
					const name = readString(blockRecord, 'name') ?? 'tool'
					const target = extractToolTarget(blockRecord.input)
					this.#tools.set(id, { name, startedAt: Date.now(), target })
					const targetPart = target === undefined ? '' : ` target=${JSON.stringify(target)}`
					this.#recordMilestone(
						`tool:${name}`,
						`watch: ${elapsed} ${prefix}tool=${name}${targetPart}`,
					)
				} else if (blockType === 'text') {
					const text = readString(blockRecord, 'text')
					if (text !== undefined && text.trim() !== '') {
						const linePreview = truncatePreview(redactPreview(text), 120)
						this.#recordMilestone(
							'text',
							`watch: ${elapsed} ${prefix}text=${JSON.stringify(linePreview)}`,
						)
					}
				}
			}
			return
		}
		if (type === 'user') {
			const message =
				typeof record.message === 'object' &&
				record.message !== null &&
				!Array.isArray(record.message)
					? Object.fromEntries(Object.entries(record.message))
					: undefined
			const content = message !== undefined && Array.isArray(message.content) ? message.content : []
			for (const block of content) {
				if (typeof block !== 'object' || block === null || Array.isArray(block)) continue
				const blockRecord = Object.fromEntries(Object.entries(block))
				if (readString(blockRecord, 'type') === 'tool_result' && blockRecord.is_error === true) {
					const toolId = readString(blockRecord, 'tool_use_id') ?? ''
					const active = this.#tools.get(toolId)
					const name = active?.name ?? 'tool'
					const rawContent = blockRecord.content
					const preview =
						typeof rawContent === 'string'
							? truncatePreview(redactPreview(rawContent), 120)
							: 'tool error'
					this.#recordMilestone(
						`error:${name}`,
						`watch: ${elapsed} tool_error=${name} detail=${JSON.stringify(preview)}`,
					)
				}
			}
			return
		}
		if (type === 'result') {
			this.#sawResult = true
			const outcome = readString(record, 'subtype') ?? 'done'
			const turns = readNumber(record, 'num_turns') ?? this.#turns
			const durationMs = readNumber(record, 'duration_ms')
			const cost = readNumber(record, 'total_cost_usd')
			const denials = Array.isArray(record.permission_denials)
				? record.permission_denials.length
				: 0
			const parts = [
				`watch: ${elapsed}`,
				`result=${outcome}`,
				`turns=${String(turns)}`,
				`tools=${String(this.#toolCount)}`,
				...(durationMs === undefined ? [] : [`durationMs=${String(Math.round(durationMs))}`]),
				...(cost === undefined ? [] : [`cost=$${cost.toFixed(4)}`]),
				...(denials > 0 ? [`denials=${String(denials)}`] : []),
			]
			this.#recordMilestone('result', parts.join(' '))
		}
	}

	#recordMilestone(label: string, line: string): void {
		this.#lastLabel = label
		this.#lastMilestoneAt = Date.now()
		this.#lastQuietAt = this.#lastMilestoneAt
		this.#emit(line)
	}

	#emit(line: string): void {
		process.stdout.write(`${sanitizeLine(line)}\n`)
	}

	#finish(code: number): void {
		if (this.#closed) return
		this.#closed = true
		if (this.#timer !== undefined) clearInterval(this.#timer)
		this.#journalWatcher?.close()
		this.#errorWatcher?.close()
		this.#resolveDone?.(code)
	}
}

/**
 * Runs the journal watcher from parsed CLI arguments.
 *
 * @param argv - Command-line arguments following the script path.
 * @returns Exit code 0 when completed cleanly, 64 on invalid usage or missing file.
 */
export async function main(argv: readonly string[]): Promise<number> {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`watch: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const chosen = MODES.filter((mode) => values[mode] !== undefined)
	const [mode] = chosen
	const journal = mode === undefined ? undefined : values[mode]
	if (chosen.length !== 1 || typeof journal !== 'string' || journal === '') {
		console.error(USAGE)
		return 64
	}
	const quiet = parseBound(
		typeof values.quiet === 'string' ? values.quiet : undefined,
		DEFAULT_QUIET_SECONDS,
		86_400,
	)
	const interval = parseBound(
		typeof values.interval === 'string' ? values.interval : undefined,
		DEFAULT_INTERVAL_MS,
		MAX_INTERVAL_MS,
	)
	if (quiet === undefined || interval === undefined || interval < MIN_INTERVAL_MS) {
		console.error(`watch: --quiet or --interval is out of range; ${USAGE}`)
		return 64
	}
	const errorsPath =
		typeof values.errors === 'string' && values.errors !== '' ? values.errors : undefined
	const typedMode: WatchMode =
		mode === 'cursor' || mode === 'codex' || mode === 'gemini' || mode === 'text' ? mode : 'claude'
	const watcher = new JournalWatcher(typedMode, journal, quiet, interval, errorsPath)
	return watcher.run()
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	main(process.argv.slice(2)).then((code) => {
		process.exitCode = code
	})
}
