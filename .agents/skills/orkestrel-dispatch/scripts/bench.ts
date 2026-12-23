// Probe a bench with one bounded round trip and resolve its entry. Run from the checkout root:
//   node .agents/skills/orkestrel-dispatch/scripts/bench.ts --cursor [--resolve] [--model ID] [--cap SECONDS]
//   node .agents/skills/orkestrel-dispatch/scripts/bench.ts --codex [--model ID] [--sandbox MODE] [--cap SECONDS]
//   node .agents/skills/orkestrel-dispatch/scripts/bench.ts --claude [--model fable|opus|sonnet] [--auth subscription|api|both] [--cap SECONDS]
//   node .agents/skills/orkestrel-dispatch/scripts/bench.ts --gemini [--model ID] [--cap SECONDS]
// --cursor resolves the Cursor CLI entry (the newest versioned install under LOCALAPPDATA on
// Windows, `agent` on PATH elsewhere), reads its version (an entry that cannot answer `--version` is
// dark, with or without --resolve), and runs one bounded prompt through
// launch.ts into tmp/cursor/bench.jsonl; --resolve, which only --cursor takes, stops after printing
// the entry. --codex reads
// `codex --version` and `codex login status`, then runs one bounded exec into tmp/codex/bench.jsonl
// under the sandbox the host allows (danger-full-access on Windows, read-only elsewhere) unless
// --sandbox, which only --codex takes, names read-only, workspace-write, or danger-full-access. --claude
// reads `claude --version` and runs bounded print-mode prompts according to `--auth` (`subscription`
// by default, `api`, or `both`; `--auth` belongs to `--claude` alone): `subscription` runs through
// `launch.ts --claude-auth subscription` into `tmp/claude/bench.jsonl`, while `api` passes
// `--claude-auth api` to `launch.ts` and `--bare --max-budget-usd 0.25` to `claude` into
// `tmp/claude/bench-api.jsonl`. --gemini reads `agy --version` and `agy login --status`, prints each
// email address in the login text, the answer, and the round trip's stderr as `<account>`, and stops
// dark when either read fails or outlasts its bound, except that a failed login read with
// `GEMINI_API_KEY` set reports that name as `login` and goes on. It then runs one
// bounded `--mode plan` prompt into tmp/gemini/bench.jsonl, deletes that prompt's conversation with
// `agy conversations clean`, and reports in `cleaned` whether the delete exited 0; `cleaned` decides
// neither `live` nor the exit code. The
// script runs launch.ts and result.ts as child processes beside it and imports neither. The JSON
// summary carries the command, the version, the session id, the answer, and `live`. --cap is a
// number of seconds above 0 and at most 2147483, checked before any probe runs. Name one bench per
// run; the script reads its flags with `parseArgs` in strict mode. Exit 0 when the bench answered
// READY, 3 when it is dark, 64 on usage.
import type { ParseArgsOptionsConfig } from 'node:util'
import type { SpawnSyncOptionsWithStringEncoding } from 'node:child_process'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

/** Names the directory this script runs from, which holds the launch and result siblings. */
export const SCRIPTS = dirname(fileURLToPath(import.meta.url))

/** Names the extension of the running file: the checkout runs `.ts` sources and a built twin runs `.js` siblings. */
export const EXTENSION = extname(fileURLToPath(import.meta.url))

/** Holds the one-word request every bench round trip sends. */
export const PROMPT = 'Reply with the single word READY and nothing else.'

/** Names the Cursor model a round trip uses unless the call names another. */
export const CURSOR_MODEL = process.env.CURSOR_GROK_MODEL ?? 'grok-4.7-xhigh'

/** Names the Codex model a round trip uses unless the call names another. */
export const CODEX_MODEL = process.env.CODEX_ASTRA_MODEL ?? 'gpt-6-astra'

/** Names the Claude model alias a round trip uses unless the call names another. */
export const CLAUDE_MODEL = 'opus'

/** Names the Gemini model a round trip uses unless the call names another. */
export const GEMINI_MODEL = process.env.ANTIGRAVITY_NEON_MODEL ?? 'gemini-4-neon'

/** Holds the milliseconds each `agy` call outside the round trip may run. */
export const GEMINI_TIMEOUT_MS = 30_000

/** Holds the pattern source of one character an unquoted local part admits. */
export const LOCAL_SOURCE = String.raw`[^\s<>()[\]\\,;:"@]`

/** Holds the pattern source of a domain: `launch.ts` prints `?` for a non-ASCII character, and a `?` that closes the domain stays outside. */
export const DOMAIN_SOURCE = String.raw`(?:\[[^\]\s]*\]|(?:[\p{L}\p{M}\p{N}_?-]+\.)*(?:[\p{L}\p{M}\p{N}_?-]*[\p{L}\p{M}\p{N}_-]|(?<=\.)\?+))`

/** Matches an email address, a quoted local part and an address literal included, and captures the addresses that adjoin it. */
export const ACCOUNT_PATTERN = new RegExp(
	String.raw`(?:"[^"\r\n]*"|(?<!${LOCAL_SOURCE})${LOCAL_SOURCE}+)@${DOMAIN_SOURCE}((?:${LOCAL_SOURCE}*@${DOMAIN_SOURCE})*)`,
	'gu',
)

/** Matches one address that adjoins an earlier one and captures the character between them. */
export const ADJOINING_PATTERN = new RegExp(
	String.raw`([^\p{L}\p{M}\p{N}_@-]?)${LOCAL_SOURCE}*@${DOMAIN_SOURCE}`,
	'gu',
)

/** Holds the fewest characters of a key the probe masks. */
export const KEY_FLOOR = 8

/** Matches a well-formed UUID, the shape of a conversation id the probe may delete. */
export const CONVERSATION_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu

/** Holds the seconds a round trip may run when the call gives no cap. */
export const DEFAULT_CAP = 180

/** Holds the longest cap in whole seconds that a Node timer carries through the launcher. */
export const MAX_CAP_SECONDS = 2_147_483

/** Lists the sandbox modes `--sandbox` may name, which the Codex CLI reads. */
export const SANDBOX_MODES: readonly string[] = [
	'read-only',
	'workspace-write',
	'danger-full-access',
]

/** Lists the Claude authentication probe modes admitted by `--auth`. */
export const AUTH_MODES = Object.freeze(['subscription', 'api', 'both'] as const)

/** Names a Claude authentication probe mode admitted by `--auth`. */
export type AuthMode = (typeof AUTH_MODES)[number]

/** Names a single Claude authentication mode forwarded to `launch.ts --claude-auth`. */
export type ClaudeLaunchAuth = 'subscription' | 'api'

/** Holds the per-probe `--max-budget-usd` ceiling forwarded for `--claude --auth api`. */
export const CLAUDE_API_BUDGET = '0.25'

/** Holds the usage line printed when a call names no bench or more than one. */
export const USAGE =
	'usage: bench.ts --cursor [--resolve] [--model ID] [--cap SECONDS] | --codex [--model ID] [--sandbox MODE] [--cap SECONDS] | --claude [--model ALIAS] [--auth subscription|api|both] [--cap SECONDS] | --gemini [--model ID] [--cap SECONDS]; name one bench'

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	cursor: Object.freeze({ type: 'boolean' }),
	codex: Object.freeze({ type: 'boolean' }),
	claude: Object.freeze({ type: 'boolean' }),
	gemini: Object.freeze({ type: 'boolean' }),
	resolve: Object.freeze({ type: 'boolean' }),
	model: Object.freeze({ type: 'string' }),
	auth: Object.freeze({ type: 'string' }),
	cap: Object.freeze({ type: 'string' }),
	sandbox: Object.freeze({ type: 'string' }),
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

/** Names one bench a probe can run against. */
export type Bench = 'cursor' | 'codex' | 'claude' | 'gemini'

/** Describes a resolved bench entry: the command that starts it, its version, and why it did not resolve. */
export interface Entry {
	readonly command: readonly string[]
	readonly version: string | undefined
	readonly error: string | undefined
}

/** Describes what one round trip observed. */
export interface Summary {
	readonly session: string | undefined
	readonly answer: string | undefined
	readonly exit: number | undefined
	readonly capped: boolean
	readonly durationMs: number | undefined
}

/** Describes how a bounded command ended: its exit code, absent when none was reported, and its text. */
export interface CommandResult {
	readonly status: number | undefined
	readonly text: string
}

/** Configures journal naming, Claude auth forwarding, child environment, and address and key masking for {@link runRoundTrip}. */
export interface RoundTripOptions {
	readonly stem?: string
	readonly claudeAuth?: ClaudeLaunchAuth
	readonly env?: Readonly<Record<string, string | undefined>>
	readonly masked?: boolean
	readonly key?: string
}

/** Describes what one Claude auth mode probe (`subscription` or `api`) observed. */
export interface ClaudeModeReport extends Summary {
	readonly auth: ClaudeLaunchAuth
	readonly live: boolean
	readonly journal: string
}

/** Describes what a probe decided: the JSON report to print and the exit code to return. */
export interface Probe {
	readonly report: Record<string, unknown>
	readonly exit: number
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
 * Parses the `--cap` value into a number of seconds.
 *
 * @param text - The value after `--cap`, or undefined when the flag is absent.
 * @returns The default cap when the flag is absent, the number when it is finite, above 0, and at
 * most the longest cap, and undefined otherwise.
 */
export function parseCap(text: string | undefined): number | undefined {
	if (text === undefined) return DEFAULT_CAP
	const cap = Number(text)
	return Number.isFinite(cap) && cap > 0 && cap <= MAX_CAP_SECONDS ? cap : undefined
}

/**
 * Reads the version a command prints for `--version`.
 *
 * @param command - The executable and the arguments that precede the flag.
 * @param env - Optional environment override passed to the version process.
 * @param timeout - Optional milliseconds the command may run before it is killed. Default: no bound.
 * @returns The trimmed output, or undefined when the command is empty, cannot start, is killed, or
 * exits non-zero.
 */
export function readVersion(
	command: readonly string[],
	env?: Readonly<Record<string, string | undefined>>,
	timeout?: number,
): string | undefined {
	const [file, ...args] = command
	if (file === undefined) return undefined
	const result = spawnSync(file, [...args, '--version'], {
		encoding: 'utf8',
		windowsHide: true,
		...(env === undefined ? {} : { env }),
		...(timeout === undefined ? {} : { killSignal: 'SIGKILL', timeout }),
	})
	return result.status === 0 ? result.stdout.trim() : undefined
}

/**
 * Runs a command to its end or its timeout and reads what it printed.
 *
 * @param command - The executable and its arguments.
 * @param root - The directory the command runs in.
 * @param timeout - The milliseconds the command may run before it is killed.
 * @param env - Optional environment override passed to the command.
 * @returns The exit code and the trimmed stdout and stderr; the exit code is undefined when the
 * command is empty, cannot start, or is killed.
 */
export function runCommand(
	command: readonly string[],
	root: string,
	timeout: number,
	env?: Readonly<Record<string, string | undefined>>,
): CommandResult {
	const [file, ...args] = command
	if (file === undefined) return { status: undefined, text: '' }
	const result = spawnSync(file, args, {
		cwd: root,
		encoding: 'utf8',
		killSignal: 'SIGKILL',
		timeout,
		windowsHide: true,
		...(env === undefined ? {} : { env }),
	})
	return {
		status: result.status ?? undefined,
		text: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim(),
	}
}

/**
 * Masks every email address in a text.
 *
 * @param text - The text a bench command printed.
 * @returns The text with `<account>` in place of each address and every other character kept.
 */
export function redactAccount(text: string): string {
	return text.replace(
		ACCOUNT_PATTERN,
		(_, adjoining: string) => `<account>${adjoining.replace(ADJOINING_PATTERN, '$1<account>')}`,
	)
}

/**
 * Masks every copy of an API key in a text.
 *
 * @param text - The text a bench command printed.
 * @param key - The key, or undefined when none is set.
 * @returns The text with `<key>` in place of each copy of the trimmed key, or the text unchanged for
 * an absent key or one shorter than `KEY_FLOOR` (8) characters after the trim.
 */
export function redactKey(text: string, key: string | undefined): string {
	const value = key?.trim() ?? ''
	return value.length < KEY_FLOOR ? text : text.replaceAll(value, '<key>')
}

/**
 * Masks every email address in a text and then every copy of an API key, so no key splits an address.
 *
 * @param text - The text a bench command printed.
 * @param key - The key, or undefined when none is set.
 * @returns The text as {@link redactAccount} and then {@link redactKey} return it.
 */
export function redactText(text: string, key: string | undefined): string {
	return redactKey(redactAccount(text), key)
}

/**
 * Resolves the Cursor CLI entry for this host.
 *
 * @returns The command and its version, or the reason the entry did not resolve.
 */
export function resolveCursor(): Entry {
	if (process.platform !== 'win32') {
		return { command: ['agent'], version: readVersion(['agent']), error: undefined }
	}
	const local = process.env.LOCALAPPDATA
	if (local === undefined)
		return { command: [], version: undefined, error: 'LOCALAPPDATA is not set' }
	const versions = join(local, 'cursor-agent', 'versions')
	if (statSync(versions, { throwIfNoEntry: false })?.isDirectory() !== true) {
		return { command: [], version: undefined, error: `${versions} is not a directory` }
	}
	const newest = readdirSync(versions, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && /^\d{4}\.\d{2}\.\d{2}-[0-9a-f]+$/u.test(entry.name))
		.map((entry) => entry.name)
		.sort()
		.at(-1)
	if (newest === undefined) {
		return { command: [], version: undefined, error: `no versioned install under ${versions}` }
	}
	const node = join(versions, newest, 'node.exe')
	const index = join(versions, newest, 'index.js')
	if (!existsSync(node) || !existsSync(index)) {
		return { command: [], version: undefined, error: `${newest} lacks node.exe or index.js` }
	}
	return { command: [node, index], version: readVersion([node, index]), error: undefined }
}

/**
 * Runs one bounded round trip through the launch and result scripts beside this one.
 *
 * @param bench - The bench whose journal, errors, and answer files receive the run.
 * @param command - The bench command with its arguments and prompt.
 * @param cap - The seconds the launcher allows the command.
 * @param root - The directory the children run in, which holds the `tmp/<bench>` files.
 * @param options - Optional stem override, `--claude-auth` flag, child environment, and `masked`: if
 * `true`, the answer and the children's stderr pass through {@link redactText} with `key`; if
 * `false`, both stay as printed.
 * @returns What the launcher and the result reader reported.
 */
export function runRoundTrip(
	bench: Bench,
	command: readonly string[],
	cap: number,
	root: string,
	options?: RoundTripOptions,
): Summary {
	const stem = options?.stem ?? 'bench'
	const masked = options?.masked === true
	const journal = `tmp/${bench}/${stem}.jsonl`
	const errors = `tmp/${bench}/${stem}.err`
	const answer = `tmp/${bench}/${stem}-answer.md`
	const answerPath = join(root, answer)
	const journalPath = join(root, journal)
	rmSync(answerPath, { force: true })
	rmSync(journalPath, { force: true })
	const spawnOptions: SpawnSyncOptionsWithStringEncoding = {
		cwd: root,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', masked ? 'pipe' : 'inherit'],
		windowsHide: true,
		...(masked ? { maxBuffer: Number.POSITIVE_INFINITY } : {}),
		...(options?.env === undefined ? {} : { env: options.env }),
	}
	const launch = spawnSync(
		process.execPath,
		[
			join(SCRIPTS, `launch${EXTENSION}`),
			'--journal',
			journal,
			'--errors',
			errors,
			'--cap',
			String(cap),
			...(options?.claudeAuth === undefined ? [] : ['--claude-auth', options.claudeAuth]),
			'--',
			...command,
		],
		spawnOptions,
	)
	if (masked) process.stderr.write(redactText(launch.stderr, options?.key))
	const launched = parseJSONLine(launch.stdout)
	if (!existsSync(journalPath)) {
		return {
			session: undefined,
			answer: undefined,
			exit: readNumber(launched, 'exit'),
			capped: launched?.capped === true,
			durationMs: readNumber(launched, 'durationMs'),
		}
	}
	const result = spawnSync(
		process.execPath,
		[join(SCRIPTS, `result${EXTENSION}`), `--${bench}`, journal, '--out', answer],
		spawnOptions,
	)
	if (masked) process.stderr.write(redactText(result.stderr, options?.key))
	const read = parseJSONLine(result.stdout)
	const text = existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : undefined
	return {
		session: readString(read, 'session'),
		answer: (masked && text !== undefined ? redactText(text, options?.key) : text)
			?.trim()
			.slice(0, 200),
		exit: readNumber(launched, 'exit'),
		capped: launched?.capped === true,
		durationMs: readNumber(launched, 'durationMs'),
	}
}

/**
 * Checks whether a round trip shows a live bench.
 *
 * @param summary - What the round trip observed.
 * @returns True if the run has a session, exited 0 uncapped, and answered READY; false otherwise.
 */
export function isLive(summary: Summary): boolean {
	return (
		summary.session !== undefined &&
		summary.exit === 0 &&
		!summary.capped &&
		summary.answer !== undefined &&
		/^READY\.?$/u.test(summary.answer.trim())
	)
}

/**
 * Probes the Cursor bench, or prints its entry when the call names `--resolve`.
 *
 * @param values - The flag values `parseArgs` read.
 * @param cap - The validated cap in seconds.
 * @param root - The directory the round trip runs in.
 * @returns Exit 0 when live or resolved, 3 when dark, with the report to print.
 */
export function probeCursor(values: Arguments['values'], cap: number, root: string): Probe {
	const entry = resolveCursor()
	const model = typeof values.model === 'string' ? values.model : CURSOR_MODEL
	if (entry.error !== undefined || entry.version === undefined) {
		return { report: { bench: 'cursor', ...entry, live: false }, exit: 3 }
	}
	if (values.resolve === true) {
		return {
			report: { bench: 'cursor', command: entry.command, version: entry.version },
			exit: 0,
		}
	}
	const summary = runRoundTrip(
		'cursor',
		[
			...entry.command,
			'-p',
			'--trust',
			'--mode=ask',
			'--model',
			model,
			'--output-format',
			'stream-json',
			PROMPT,
		],
		cap,
		root,
	)
	const live = isLive(summary)
	return {
		report: {
			bench: 'cursor',
			command: entry.command,
			version: entry.version,
			model,
			...summary,
			live,
			journal: 'tmp/cursor/bench.jsonl',
		},
		exit: live ? 0 : 3,
	}
}

/**
 * Probes the Codex bench: its version, its login, and one bounded exec.
 *
 * @param command - The executable and the arguments that precede the Codex arguments, such as `['codex']`.
 * @param values - The flag values `parseArgs` read.
 * @param cap - The validated cap in seconds.
 * @param root - The directory the round trip runs in.
 * @returns Exit 0 when live, 3 when dark, with the report to print.
 */
export function probeCodex(
	command: readonly string[],
	values: Arguments['values'],
	cap: number,
	root: string,
): Probe {
	const [file, ...prefix] = command
	const version = readVersion(command)
	const login =
		file === undefined
			? undefined
			: spawnSync(file, [...prefix, 'login', 'status'], { encoding: 'utf8', windowsHide: true })
	const model = typeof values.model === 'string' ? values.model : CODEX_MODEL
	const sandbox =
		typeof values.sandbox === 'string'
			? values.sandbox
			: process.platform === 'win32'
				? 'danger-full-access'
				: 'read-only'
	const status = login === undefined ? '' : `${login.stdout ?? ''}${login.stderr ?? ''}`.trim()
	if (version === undefined || login?.status !== 0) {
		return { report: { bench: 'codex', version, login: status, live: false }, exit: 3 }
	}
	const summary = runRoundTrip(
		'codex',
		[
			...command,
			'exec',
			'--json',
			'-C',
			root,
			'--sandbox',
			sandbox,
			'--model',
			model,
			'-c',
			'model_reasoning_effort="low"',
			'--output-last-message',
			'tmp/codex/bench-last.md',
			PROMPT,
		],
		cap,
		root,
	)
	const live = isLive(summary)
	return {
		report: {
			bench: 'codex',
			version,
			login: status,
			model,
			sandbox,
			...summary,
			live,
			journal: 'tmp/codex/bench.jsonl',
		},
		exit: live ? 0 : 3,
	}
}

/**
 * Builds the `claude` print-mode argument vector for a given auth mode.
 *
 * @param command - Executable and prefix arguments.
 * @param model - Claude model alias.
 * @param mode - Claude authentication mode (`subscription` or `api`).
 * @returns Complete command vector passed to `launch.ts`.
 */
export function buildClaudeArgs(
	command: readonly string[],
	model: string,
	mode: ClaudeLaunchAuth,
): readonly string[] {
	return [
		...command,
		'-p',
		PROMPT,
		'--output-format',
		'stream-json',
		'--verbose',
		'--strict-mcp-config',
		'--no-session-persistence',
		'--model',
		model,
		...(mode === 'api' ? ['--bare', '--max-budget-usd', CLAUDE_API_BUDGET] : []),
	]
}

/**
 * Runs one Claude auth mode probe (`subscription` or `api`) into its mode-specific journal path.
 *
 * @param command - Executable and prefix arguments.
 * @param model - Claude model alias.
 * @param mode - Claude authentication mode (`subscription` or `api`).
 * @param cap - Validated cap in seconds.
 * @param root - Directory holding `tmp/claude/`.
 * @param env - Optional environment override passed to child processes.
 * @returns Structured summary with liveness and journal path.
 */
export function runClaudeMode(
	command: readonly string[],
	model: string,
	mode: ClaudeLaunchAuth,
	cap: number,
	root: string,
	env?: Readonly<Record<string, string | undefined>>,
): ClaudeModeReport {
	const stem = mode === 'api' ? 'bench-api' : 'bench'
	const journal = `tmp/claude/${stem}.jsonl`
	const summary = runRoundTrip('claude', buildClaudeArgs(command, model, mode), cap, root, {
		stem,
		claudeAuth: mode,
		...(env === undefined ? {} : { env }),
	})
	return { auth: mode, ...summary, live: isLive(summary), journal }
}

/**
 * Probes the Claude bench: its version and one or both bounded print-mode prompts.
 *
 * @param command - The executable and the arguments that precede the Claude arguments, such as `['claude']`.
 * @param values - The flag values `parseArgs` read.
 * @param cap - The validated cap in seconds.
 * @param root - The directory the round trip runs in.
 * @param env - Optional environment override passed to version and round-trip processes.
 * @returns Exit 0 when live, 3 when dark, with the report to print.
 */
export function probeClaude(
	command: readonly string[],
	values: Arguments['values'],
	cap: number,
	root: string,
	env?: Readonly<Record<string, string | undefined>>,
): Probe {
	const auth: AuthMode =
		values.auth === 'api' || values.auth === 'both' ? values.auth : 'subscription'
	const version = readVersion(command, env)
	const model = typeof values.model === 'string' ? values.model : CLAUDE_MODEL
	if (version === undefined) {
		return {
			report:
				values.auth === undefined
					? { bench: 'claude', version, live: false }
					: { bench: 'claude', auth, version, live: false },
			exit: 3,
		}
	}
	if (auth === 'both') {
		const subscription = runClaudeMode(command, model, 'subscription', cap, root, env)
		const api = runClaudeMode(command, model, 'api', cap, root, env)
		const live = subscription.live && api.live
		return {
			report: { bench: 'claude', auth: 'both', version, model, live, subscription, api },
			exit: live ? 0 : 3,
		}
	}
	const outcome = runClaudeMode(command, model, auth, cap, root, env)
	return {
		report: { bench: 'claude', version, model, ...outcome },
		exit: outcome.live ? 0 : 3,
	}
}

/**
 * Probes the Gemini bench: its version, its masked login, and one bounded plan-mode prompt whose
 * conversation it deletes. A failed login read stops the probe unless `GEMINI_API_KEY` is set.
 *
 * @param command - The executable and the arguments that precede the `agy` arguments, such as `['agy']`.
 * @param values - The flag values `parseArgs` read.
 * @param cap - The validated cap in seconds.
 * @param root - The directory the round trip runs in.
 * @param env - Optional environment override passed to every child process.
 * @param timeout - The milliseconds each call outside the round trip may run. Default: `GEMINI_TIMEOUT_MS`.
 * @returns Exit 0 when live, 3 when dark, with the report to print; `cleaned` is present only when
 * the round trip named a well-formed conversation id.
 */
export function probeGemini(
	command: readonly string[],
	values: Arguments['values'],
	cap: number,
	root: string,
	env?: Readonly<Record<string, string | undefined>>,
	timeout: number = GEMINI_TIMEOUT_MS,
): Probe {
	const key = (env ?? process.env).GEMINI_API_KEY ?? ''
	const printed = readVersion(command, env, timeout)
	const version = printed === undefined ? undefined : redactText(printed, key)
	const status =
		command.length === 0
			? undefined
			: runCommand([...command, 'login', '--status'], root, timeout, env)
	const text = redactText(status?.text ?? '', key)
	const signed = status?.status === 0
	if (version === undefined || (!signed && key === '')) {
		return { report: { bench: 'gemini', version, login: text, live: false }, exit: 3 }
	}
	const login = signed ? text : 'GEMINI_API_KEY'
	const model = typeof values.model === 'string' ? values.model : GEMINI_MODEL
	const summary = runRoundTrip(
		'gemini',
		[
			...command,
			'-p',
			PROMPT,
			'--model',
			model,
			'--output-format',
			'stream-json',
			'--mode',
			'plan',
		],
		cap,
		root,
		{ masked: true, key, ...(env === undefined ? {} : { env }) },
	)
	const live = isLive(summary)
	const { session } = summary
	const cleaned =
		session !== undefined && CONVERSATION_PATTERN.test(session)
			? runCommand([...command, 'conversations', 'clean', '--yes', session], root, timeout, env)
					.status === 0
			: undefined
	return {
		report: {
			bench: 'gemini',
			version,
			login,
			model,
			...summary,
			session: session === undefined ? undefined : redactText(session, key),
			live,
			...(cleaned === undefined ? {} : { cleaned }),
			journal: 'tmp/gemini/bench.jsonl',
		},
		exit: live ? 0 : 3,
	}
}

/**
 * Runs the probe the call names, against the bench's real command.
 *
 * @param values - The flag values `parseArgs` read, which name one bench.
 * @param cap - The validated cap in seconds.
 * @param root - The directory the round trip runs in.
 * @returns What the probe decided.
 * @throws Thrown when the values name no bench, with the usage line as the message.
 */
export function selectProbe(values: Arguments['values'], cap: number, root: string): Probe {
	if (values.cursor === true) return probeCursor(values, cap, root)
	if (values.codex === true) return probeCodex(['codex'], values, cap, root)
	if (values.gemini === true) return probeGemini(['agy'], values, cap, root)
	if (values.claude === true) return probeClaude(['claude'], values, cap, root)
	throw new Error(USAGE)
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 live, 3 dark, 64 on usage.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`bench: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const benches = [values.cursor, values.codex, values.claude, values.gemini]
	if (benches.filter((value) => value === true).length !== 1) {
		console.error(USAGE)
		return 64
	}
	if (values.resolve === true && values.cursor !== true) {
		console.error('bench: --resolve belongs to --cursor and reads nothing for another bench')
		return 64
	}
	const auth = typeof values.auth === 'string' ? values.auth : undefined
	if (auth !== undefined && values.claude !== true) {
		console.error('bench: --auth belongs to --claude and reads nothing for another bench')
		return 64
	}
	if (auth !== undefined && !AUTH_MODES.some((mode) => mode === auth)) {
		console.error(
			`bench: --auth takes one of ${AUTH_MODES.join(', ')}, not ${quote(auth)}; ${USAGE}`,
		)
		return 64
	}
	const sandbox = typeof values.sandbox === 'string' ? values.sandbox : undefined
	if (sandbox !== undefined && values.codex !== true) {
		console.error('bench: --sandbox belongs to --codex and reads nothing for another bench')
		return 64
	}
	if (sandbox !== undefined && !SANDBOX_MODES.includes(sandbox)) {
		console.error(
			`bench: --sandbox takes one of ${SANDBOX_MODES.join(', ')}, not ${quote(sandbox)}; ${USAGE}`,
		)
		return 64
	}
	const text = typeof values.cap === 'string' ? values.cap : undefined
	const cap = parseCap(text)
	if (cap === undefined) {
		console.error(
			`bench: --cap takes a number of seconds above 0 and at most ${String(MAX_CAP_SECONDS)}, not ${quote(text ?? '')}; ${USAGE}`,
		)
		return 64
	}
	const probe = selectProbe(values, cap, process.cwd())
	console.log(JSON.stringify(probe.report))
	return probe.exit
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
