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
import { createHash } from 'node:crypto'
import {
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	realpathSync,
	statSync,
	writeFileSync,
} from 'node:fs'
import { hostname, userInfo } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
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
	'usage: brief.ts --unit UNIT --lane units|cursor|codex|claude|gemini [--subject TEXT] | --check PATH [--deferrals PATH]'

/** Lists the admitted agent roles in the orchestration hierarchy, frozen. */
export const ROLES = Object.freeze([
	'orchestrator',
	'grok',
	'analyst',
	'astra',
	'planner',
	'reviewer',
	'opus',
	'neon',
	'builder',
	'checker',
	'verifier',
	'scout',
	'distiller',
	'researcher',
	'orkestrel',
] as const)

/** Names an admitted agent role in the orchestration hierarchy. */
export type Role = (typeof ROLES)[number]

/** Lists the roles permitted to run wide verification gates, frozen. */
export const RUNNER_ROLES = Object.freeze(['orchestrator', 'verifier'] as const)

/**
 * Matches wide build, check, or test gates forbidden in non-runner unit briefs.
 *
 * @remarks
 * `npm test`, `npm t`, `npm run test`, and `node --run test` always match because the `test` script
 * chains every project; `npm run test:guides` is admitted at `T1`, and `npm run test:<suite>` or
 * `vitest run` matches unless followed by a `.test` or `.spec` file.
 */
export const FORBIDDEN_WRITER_GATE_PATTERN: RegExp =
	/\b(?:npm\s+(?:test(?![\w:-])|t(?![\w:-])|run\s+(?:test(?![\w:-])|build(?![\w:-])|prepublishOnly\b|check(?![\w:-])|lint:check(?![\w:-])|format:check(?![\w:-])|test:(?!guides(?![\w:-]))[A-Za-z0-9:_-]+(?![\w:-])(?!\s+--\s+\S+\.(?:test|spec)\.[cm]?[jt]sx?\b)))|node\s+--run(?:\s+|=)test(?![\w:-])|vitest\s+run\s+--project\s+(?:browser|distribution|studies)\b|vitest\s+run\b(?![^\n`]*\.(?:test|spec)\.[cm]?[jt]sx?\b)|prepublishOnly\b|test:(?:distribution|tree|policy|studies|browser|sheet)(?![\w:-])(?!\s+--\s+\S+\.(?:test|spec)\.[cm]?[jt]sx?\b)|(?:journey|journeys|study|studies|capture|captures)\b)/iu

/** Holds the wire schema version read from peer-board messages. */
export const BOARD_PROTOCOL = 2

/** Lists the admitted urgency tiers on peer-board messages, frozen. */
export const BOARD_PRIORITIES = Object.freeze(['critical', 'active', 'passive'] as const)

/** Names an urgency tier on a peer-board message. */
export type BoardPriority = (typeof BOARD_PRIORITIES)[number]

/** Lists the admitted categories on peer-board messages, frozen. */
export const BOARD_CATEGORIES = Object.freeze([
	'stop',
	'hold',
	'directive',
	'solo',
	'window',
	'withdraw',
	'handoff',
	'request',
	'alert',
] as const)

/** Names a category on a peer-board message. */
export type BoardCategory = (typeof BOARD_CATEGORIES)[number]

/** Describes one targeting scope on a peer-board message: a session, checkout, or repository. */
export interface BoardAddress {
	readonly session?: string
	readonly checkout?: string
	readonly repository?: string
}

/** Describes the reader identity, working directory, and optional repository root for peer-board scans. */
export interface BoardReader {
	readonly session?: string
	readonly cwd: string
	readonly repository?: string
}

/** Describes one active peer-board alert surfaced to a reader. */
export interface BoardAlert {
	readonly sequence: number
	readonly sender: string
	readonly priority: BoardPriority
	readonly category?: BoardCategory
	readonly topic?: string
	readonly text?: string
	readonly file?: string
	readonly posted: number
	readonly expiry: number
}

/** Describes the active alerts and matching stop directive found on the peer board. */
export interface BoardAlertResult {
	readonly alerts: readonly BoardAlert[]
	readonly stop?: BoardAlert
}

/**
 * Reads active peer-board alerts matching a reader context, failing open when the store is absent or unreadable.
 *
 * @param root - The board root or sibling lane root directory.
 * @param reader - The reader identity, working directory, and optional repository root.
 * @param now - The current timestamp in epoch milliseconds. Default: `Date.now()`.
 * @returns The matching active alerts sorted ascending by sequence and the latest matching stop directive.
 */
export function readBoardAlerts(
	root: string,
	reader: BoardReader,
	now: number = Date.now(),
): BoardAlertResult {
	try {
		if (root === '' || reader.cwd === '' || !Number.isFinite(now)) return { alerts: [] }
		const directMessages = join(root, 'messages')
		const siblingMessages = join(dirname(root), 'board', 'messages')
		const messagesDir = existsSync(directMessages)
			? directMessages
			: existsSync(siblingMessages)
				? siblingMessages
				: undefined
		if (messagesDir === undefined) return { alerts: [] }
		if (messagesDir === siblingMessages) {
			const parentStat = lstatSync(dirname(root))
			if (parentStat.isSymbolicLink() || !parentStat.isDirectory()) return { alerts: [] }
		}
		const boardRoot = dirname(messagesDir)
		const rootStat = lstatSync(boardRoot)
		if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) return { alerts: [] }
		const messagesStat = lstatSync(messagesDir)
		if (messagesStat.isSymbolicLink() || !messagesStat.isDirectory()) return { alerts: [] }
		const localHost = hostname()
		const sequencePattern = /^(\d{12})\.json$/u
		const acked = new Set<number>()
		const seen = new Set<number>()
		if (reader.session !== undefined && reader.session !== '') {
			const sessionHash = createHash('sha256').update(reader.session).digest('hex')
			const sessionDir = join(boardRoot, 'sessions', sessionHash)
			if (existsSync(sessionDir)) {
				const sessionStat = lstatSync(sessionDir)
				if (!sessionStat.isSymbolicLink() && sessionStat.isDirectory()) {
					const cursorDirs: ReadonlyArray<readonly [string, Set<number>]> = [
						['acked', acked],
						['seen', seen],
					]
					for (const [sub, target] of cursorDirs) {
						const dir = join(sessionDir, sub)
						if (!existsSync(dir)) continue
						const dirStat = lstatSync(dir)
						if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) continue
						for (const name of readdirSync(dir)) {
							const match = sequencePattern.exec(name)
							if (match?.[1] === undefined) continue
							const filePath = join(dir, name)
							const fileStat = lstatSync(filePath)
							if (!fileStat.isSymbolicLink() && fileStat.isFile()) {
								target.add(Number(match[1]))
							}
						}
					}
				}
			}
		}
		const entries: Array<{
			readonly sequence: number
			readonly sender: string
			readonly priority: BoardPriority
			readonly category?: BoardCategory
			readonly topic?: string
			readonly text?: string
			readonly file?: string
			readonly posted: number
			readonly expiry: number
			readonly targets?: readonly BoardAddress[]
			readonly mentions?: readonly string[]
			readonly supersedes: readonly number[]
			readonly retracts?: number
		}> = []
		const retracted = new Set<number>()
		const superseded = new Set<number>()
		for (const name of readdirSync(messagesDir)) {
			const match = sequencePattern.exec(name)
			if (match?.[1] === undefined) continue
			const sequence = Number(match[1])
			const filePath = join(messagesDir, name)
			try {
				const stats = lstatSync(filePath)
				if (stats.isSymbolicLink() || !stats.isFile()) continue
				const raw: unknown = JSON.parse(readFileSync(filePath, 'utf8'))
				if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) continue
				if (!('protocol' in raw) || raw.protocol !== BOARD_PROTOCOL) continue
				if (!('host' in raw) || raw.host !== localHost) continue
				if (!('platform' in raw) || typeof raw.platform !== 'string') continue
				if (!('cwd' in raw) || typeof raw.cwd !== 'string') continue
				if (!('sender' in raw) || typeof raw.sender !== 'string' || raw.sender === '') continue
				if (!('posted' in raw) || typeof raw.posted !== 'number' || !Number.isFinite(raw.posted)) {
					continue
				}
				if (!('expiry' in raw) || typeof raw.expiry !== 'number' || !Number.isFinite(raw.expiry)) {
					continue
				}
				if (
					!('priority' in raw) ||
					typeof raw.priority !== 'string' ||
					!BOARD_PRIORITIES.some((value) => value === raw.priority)
				) {
					continue
				}
				const category =
					'category' in raw && typeof raw.category === 'string'
						? BOARD_CATEGORIES.find((value) => value === raw.category)
						: undefined
				if ('category' in raw && raw.category !== undefined && category === undefined) continue
				if ('topic' in raw && raw.topic !== undefined && typeof raw.topic !== 'string') continue
				if ('text' in raw && raw.text !== undefined && typeof raw.text !== 'string') continue
				if ('file' in raw && raw.file !== undefined && typeof raw.file !== 'string') continue
				if (
					'supersedes' in raw &&
					raw.supersedes !== undefined &&
					(!Array.isArray(raw.supersedes) ||
						!raw.supersedes.every(
							(item): item is number =>
								typeof item === 'number' && Number.isSafeInteger(item) && item > 0,
						))
				) {
					continue
				}
				const supersedes =
					'supersedes' in raw && Array.isArray(raw.supersedes)
						? raw.supersedes.filter(
								(item): item is number =>
									typeof item === 'number' && Number.isSafeInteger(item) && item > 0,
							)
						: []
				if (
					'retracts' in raw &&
					raw.retracts !== undefined &&
					!(
						typeof raw.retracts === 'number' &&
						Number.isSafeInteger(raw.retracts) &&
						raw.retracts > 0
					)
				) {
					continue
				}
				const retracts =
					'retracts' in raw &&
					typeof raw.retracts === 'number' &&
					Number.isSafeInteger(raw.retracts) &&
					raw.retracts > 0
						? raw.retracts
						: undefined
				if ('targets' in raw && raw.targets !== undefined && !Array.isArray(raw.targets)) continue
				const rawTargets = 'targets' in raw && Array.isArray(raw.targets) ? raw.targets : undefined
				const parsedTargets =
					rawTargets === undefined
						? []
						: rawTargets.map((candidate): BoardAddress | undefined => {
								if (
									typeof candidate !== 'object' ||
									candidate === null ||
									Array.isArray(candidate)
								) {
									return undefined
								}
								const targetSession =
									'session' in candidate && typeof candidate.session === 'string'
										? candidate.session
										: undefined
								const targetCheckout =
									'checkout' in candidate && typeof candidate.checkout === 'string'
										? candidate.checkout
										: undefined
								const targetRepo =
									'repository' in candidate && typeof candidate.repository === 'string'
										? candidate.repository
										: undefined
								if (
									targetSession === undefined &&
									targetCheckout === undefined &&
									targetRepo === undefined
								) {
									return undefined
								}
								return {
									...(targetSession === undefined ? {} : { session: targetSession }),
									...(targetCheckout === undefined ? {} : { checkout: targetCheckout }),
									...(targetRepo === undefined ? {} : { repository: targetRepo }),
								}
							})
				if (parsedTargets.some((target) => target === undefined)) continue
				const targets = parsedTargets.filter(
					(target): target is BoardAddress => target !== undefined,
				)
				const mentions =
					'mentions' in raw &&
					Array.isArray(raw.mentions) &&
					raw.mentions.every((item): item is string => typeof item === 'string')
						? raw.mentions
						: undefined
				for (const item of supersedes) superseded.add(item)
				if (retracts !== undefined) retracted.add(retracts)
				const priority: BoardPriority =
					raw.priority === 'critical'
						? 'critical'
						: raw.priority === 'active'
							? 'active'
							: 'passive'
				entries.push({
					sequence,
					sender: raw.sender,
					priority,
					...(category === undefined ? {} : { category }),
					...('topic' in raw && typeof raw.topic === 'string' ? { topic: raw.topic } : {}),
					...('text' in raw && typeof raw.text === 'string' ? { text: raw.text } : {}),
					...('file' in raw && typeof raw.file === 'string' ? { file: raw.file } : {}),
					posted: raw.posted,
					expiry: raw.expiry,
					...(targets.length === 0 ? {} : { targets }),
					...(mentions === undefined ? {} : { mentions }),
					supersedes,
					...(retracts === undefined ? {} : { retracts }),
				})
			} catch {
				// Ignore individual malformed or unreadable message files.
			}
		}
		const normalizedCwd =
			[reader.cwd].map((target) => {
				try {
					return realpathSync.native(target)
				} catch {
					return resolve(target)
				}
			})[0] ?? resolve(reader.cwd)
		const normalizedRepo =
			reader.repository === undefined || reader.repository === ''
				? undefined
				: [reader.repository].map((target) => {
						try {
							return realpathSync.native(target)
						} catch {
							return resolve(target)
						}
					})[0]
		const alerts: BoardAlert[] = []
		for (const entry of entries) {
			if (entry.retracts !== undefined) continue
			if (retracted.has(entry.sequence) || superseded.has(entry.sequence)) continue
			if (entry.expiry <= now) continue
			if (entry.priority === 'passive') continue
			if (entry.priority === 'critical' && acked.has(entry.sequence)) continue
			if (entry.priority === 'active' && (seen.has(entry.sequence) || acked.has(entry.sequence))) {
				continue
			}
			const matchesTarget =
				entry.targets === undefined ||
				entry.targets.length === 0 ||
				entry.targets.some((target) => {
					if (
						target.session !== undefined &&
						reader.session !== undefined &&
						target.session === reader.session
					) {
						return true
					}
					if (target.checkout !== undefined) {
						const normalizedTarget =
							[target.checkout].map((candidate) => {
								try {
									return realpathSync.native(candidate)
								} catch {
									return resolve(candidate)
								}
							})[0] ?? resolve(target.checkout)
						if (
							normalizedCwd === normalizedTarget ||
							normalizedCwd.startsWith(`${normalizedTarget}${sep}`) ||
							normalizedTarget.startsWith(`${normalizedCwd}${sep}`)
						) {
							return true
						}
					}
					if (target.repository !== undefined && normalizedRepo !== undefined) {
						const targetRepo =
							[target.repository].map((candidate) => {
								try {
									return realpathSync.native(candidate)
								} catch {
									return resolve(candidate)
								}
							})[0] ?? resolve(target.repository)
						if (targetRepo === normalizedRepo) return true
					}
					return false
				})
			const matchesMention =
				reader.session !== undefined &&
				entry.mentions !== undefined &&
				entry.mentions.includes(reader.session)
			if (!matchesTarget && !matchesMention) continue
			alerts.push({
				sequence: entry.sequence,
				sender: entry.sender,
				priority: entry.priority,
				...(entry.category === undefined ? {} : { category: entry.category }),
				...(entry.topic === undefined ? {} : { topic: entry.topic }),
				...(entry.text === undefined ? {} : { text: entry.text }),
				...(entry.file === undefined ? {} : { file: entry.file }),
				posted: entry.posted,
				expiry: entry.expiry,
			})
		}
		alerts.sort((left, right) => left.sequence - right.sequence)
		const stop = alerts.filter((alert) => alert.category === 'stop').at(-1)
		return stop === undefined ? { alerts } : { alerts, stop }
	} catch {
		return { alerts: [] }
	}
}

/**
 * Resolves the peer-board root directory from `ORKESTREL_BOARD_ROOT` or the user's home directory.
 *
 * @param env - Environment mapping. Default: `process.env`.
 * @returns Resolved peer-board root path.
 */
export function resolveBoardRoot(
	env: Readonly<Record<string, string | undefined>> = process.env,
): string {
	const override = env.ORKESTREL_BOARD_ROOT
	return override !== undefined && override !== ''
		? resolve(override)
		: join(userInfo().homedir, '.orkestrel', 'board')
}

/**
 * Renders one peer-board alert as a single-line stderr message.
 *
 * @param alert - Active peer-board alert.
 * @returns Formatted stderr line.
 */
export function renderBoardAlert(alert: BoardAlert): string {
	return `brief: alert sequence=${String(alert.sequence)} priority=${alert.priority} category=${alert.category ?? alert.priority} sender=${JSON.stringify(alert.sender)} text=${JSON.stringify(alert.text ?? '')}`
}

/** Lists the admitted deferral dispositions, frozen. */
export const DEFERRAL_DISPOSITIONS = Object.freeze(['PROMOTE', 'HOLD', 'KILL'] as const)

/** Names an admitted deferral disposition. */
export type DeferralDisposition = (typeof DEFERRAL_DISPOSITIONS)[number]

/**
 * Describes one parsed row from a Markdown deferrals table.
 *
 * @remarks
 * `disposition` is undefined when the cell names no admitted disposition, and `raw` then holds the
 * cell text.
 */
export interface DeferralRow {
	readonly id: string
	readonly subject: string
	readonly opened: string
	readonly trigger: string
	readonly reviewed: string
	readonly disposition?: DeferralDisposition
	readonly raw?: string
	readonly count?: number
	readonly evidence: string
	readonly line?: number
}

/** Describes one validation problem found in a deferrals table. */
export interface DeferralProblem {
	readonly id: string
	readonly message: string
	readonly line?: number
}

/** Describes the outcome of checking a Markdown deferrals file. */
export interface DeferralResult {
	readonly path: string
	readonly rows: readonly DeferralRow[]
	readonly problems: readonly DeferralProblem[]
}

/**
 * Extracts deferral rows from Markdown text containing a `## Deferrals` table.
 *
 * @param content - The Markdown document text.
 * @returns The parsed deferral rows in document order, empty when the section or table is absent.
 */
export function extractDeferralRows(content: string): readonly DeferralRow[] {
	const lines = content.split(/\r\n|\n/u)
	const headingIndex = lines.findIndex((line) => line.trim() === '## Deferrals')
	if (headingIndex === -1) return []
	const rows: DeferralRow[] = []
	let seenHeader = false
	let seenSeparator = false
	for (let index = headingIndex + 1; index < lines.length; index++) {
		const line = lines[index] ?? ''
		const trimmed = line.trim()
		if (/^##\s/u.test(trimmed)) break
		if (!trimmed.startsWith('|')) {
			if (seenHeader) break
			continue
		}
		const cells = trimmed
			.replace(/^\|/u, '')
			.replace(/\|$/u, '')
			.split('|')
			.map((cell) => cell.trim())
		if (!seenHeader) {
			if (cells.length >= 7 && cells[0]?.toLowerCase() === 'id') seenHeader = true
			continue
		}
		if (!seenSeparator) {
			if (cells.every((cell) => /^:?-{3,}:?$/u.test(cell))) {
				seenSeparator = true
				continue
			}
			break
		}
		const [
			id = '',
			subject = '',
			opened = '',
			trigger = '',
			reviewed = '',
			rawDisposition = '',
			evidence = '',
		] = cells
		const dispositionUpper = rawDisposition.trim().toUpperCase()
		const disposition =
			dispositionUpper === 'PROMOTE'
				? 'PROMOTE'
				: dispositionUpper === 'KILL'
					? 'KILL'
					: /^HOLD(?:\s*\([^)]*\))?$/u.test(dispositionUpper)
						? 'HOLD'
						: undefined
		const countMatch = disposition === 'HOLD' ? /\bcount\s*=\s*(\d+)/iu.exec(rawDisposition) : null
		const count = countMatch?.[1] === undefined ? undefined : Number(countMatch[1])
		rows.push({
			id,
			subject,
			opened,
			trigger,
			reviewed,
			...(disposition === undefined ? { raw: rawDisposition } : { disposition }),
			...(count === undefined ? {} : { count }),
			evidence,
			line: index + 1,
		})
	}
	return rows
}

/** Describes optional enforcement switches passed when scanning deferral rows. */
export interface DeferralOptions {
	readonly final?: boolean
}

/**
 * Scans extracted deferral rows for invalid dispositions, vague triggers, exceeded hold counts, unscheduled promotions, and closeout violations.
 *
 * @remarks
 * Under `final`, every open `PROMOTE`, `HOLD`, or `KILL` row is a problem.
 *
 * @param rows - The parsed deferral rows to inspect.
 * @param options - Optional check switches, including closeout enforcement.
 * @returns The validation problems found, in row order.
 */
export function scanDeferralProblems(
	rows: readonly DeferralRow[],
	options?: DeferralOptions,
): readonly DeferralProblem[] {
	const vagueTrigger = /\b(?:later|soon|tbd|eventually|someday|pending)\b/iu
	const isFinal = options?.final === true
	return rows.flatMap((row) => {
		const id = row.id === '' ? '(missing id)' : row.id
		const position = row.line === undefined ? {} : { line: row.line }
		const messages = [
			row.id === '' ? 'missing deferral id' : undefined,
			row.subject === '' ? 'missing deferral subject' : undefined,
			row.opened === '' ? 'missing opened date' : undefined,
			row.disposition === undefined
				? `invalid disposition ${JSON.stringify(row.raw ?? '')}; expected PROMOTE, HOLD (count=N), or KILL`
				: undefined,
			row.disposition === 'HOLD' && (row.trigger === '' || vagueTrigger.test(row.trigger))
				? `HOLD trigger is empty or vague: ${JSON.stringify(row.trigger)}`
				: undefined,
			row.disposition !== 'HOLD'
				? undefined
				: row.count === undefined || !Number.isInteger(row.count) || row.count < 1
					? 'HOLD disposition must include HOLD (count=N) with N >= 1'
					: row.count >= 3
						? `HOLD count=${String(row.count)} reached 3; rule PROMOTE or KILL`
						: undefined,
			row.disposition === 'HOLD' && isFinal
				? 'open HOLD row remains in final closeout check; execute, refute, or move to ROADMAP.md'
				: undefined,
			row.disposition === 'PROMOTE' && row.evidence === ''
				? 'PROMOTE row must cite its target step or unit in Evidence'
				: undefined,
			row.disposition === 'PROMOTE' && isFinal
				? 'unexecuted PROMOTE row remains in final closeout check'
				: undefined,
			row.disposition === 'KILL' && row.evidence === ''
				? 'KILL row must record empirical refutation in Evidence'
				: undefined,
			row.disposition === 'KILL' && isFinal
				? 'KILL row must be removed after recording refutation before final closeout'
				: undefined,
		]
		return messages.flatMap((message) =>
			message === undefined ? [] : [{ id, message, ...position }],
		)
	})
}

/**
 * Checks whether Markdown text carries a `## Deferrals` heading with a 7-column header and separator.
 *
 * @param content - The Markdown document text.
 * @returns `'ok'` when the heading and table exist, `'section'` when the heading is absent, or `'table'` when malformed.
 */
export function scanDeferralStructure(content: string): 'ok' | 'section' | 'table' {
	const lines = content.split(/\r\n|\n/u)
	const headingIndex = lines.findIndex((line) => line.trim() === '## Deferrals')
	if (headingIndex === -1) return 'section'
	let seenHeader = false
	for (let index = headingIndex + 1; index < lines.length; index++) {
		const trimmed = (lines[index] ?? '').trim()
		if (/^##\s/u.test(trimmed)) break
		if (!trimmed.startsWith('|')) {
			if (seenHeader) break
			continue
		}
		const cells = trimmed
			.replace(/^\|/u, '')
			.replace(/\|$/u, '')
			.split('|')
			.map((cell) => cell.trim())
		if (!seenHeader) {
			if (cells.length >= 7 && cells[0]?.toLowerCase() === 'id') seenHeader = true
			continue
		}
		return cells.every((cell) => /^:?-{3,}:?$/u.test(cell)) ? 'ok' : 'table'
	}
	return 'table'
}

/** Declares every flag the script reads, for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	unit: Object.freeze({ type: 'string' }),
	lane: Object.freeze({ type: 'string' }),
	subject: Object.freeze({ type: 'string' }),
	check: Object.freeze({ type: 'string' }),
	deferrals: Object.freeze({ type: 'string' }),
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

/** Describes the admitted roles and role errors found in a unit brief. */
export interface RoleScanResult {
	readonly roles: readonly Role[]
	readonly errors: readonly string[]
}

/**
 * Extracts the acceptance criteria text scanned for writer gates and verifier chunking.
 *
 * @param content - The brief text.
 * @returns The numbered acceptance items when present, else the criteria body before boilerplate labels, or the whole text when no criteria heading exists.
 */
export function extractCriteriaText(content: string): string {
	const section = extractSection(content, '## Acceptance criteria')
	if (section === undefined) return content
	const items = extractAcceptanceItems(content)
	if (items !== '') return items
	const lines = section.split(/\r\n|\n/u)
	const stop = lines.findIndex((line) => /^\*\*[A-Z][^*]*\*\*/u.test(line.trim()))
	return (stop === -1 ? lines : lines.slice(0, stop)).join('\n').trim()
}

/**
 * Scans the role line of the `## Role and engine` section for exactly one admitted role name.
 *
 * @remarks
 * The role line is the `**Role.**` line, else the section's first non-empty line unless that line
 * opens another bold label such as `**Charter.**`. Backticked role names on that line decide; bare
 * words decide only when no backticked role appears. Prose elsewhere in the section never names the
 * role.
 *
 * @param content - The brief text.
 * @param roles - The admitted roles to match.
 * @returns The one matched role, or no role and one error when the line names none or several.
 */
export function scanRole(content: string, roles: readonly Role[]): RoleScanResult {
	const body = extractSection(content, '## Role and engine')
	if (body === undefined || roles.length === 0) return { roles: [], errors: [] }
	const lines = body
		.split(/\r\n|\n/u)
		.map((line) => line.trim())
		.filter((line) => line !== '')
	const labeled = lines.find((line) => line.startsWith('**Role.**'))
	const first = lines[0] ?? ''
	const text = labeled ?? (first.startsWith('**') ? '' : first)
	const quoted = new Set([...text.matchAll(/`([^`]+)`/gu)].map((match) => match[1] ?? ''))
	const words = new Set(text.split(/[^A-Za-z0-9_]+/u))
	const backticked = roles.filter((role) => quoted.has(role))
	const matched = backticked.length > 0 ? backticked : roles.filter((role) => words.has(role))
	if (matched.length === 1) return { roles: matched, errors: [] }
	return {
		roles: [],
		errors: [
			matched.length === 0
				? `an admitted role under "## Role and engine": one of ${roles.join(', ')}`
				: `one role under "## Role and engine", not ${matched.join(', ')}`,
		],
	}
}

/**
 * Scans a non-runner brief for forbidden wide verification gates.
 *
 * @param content - The brief text.
 * @param roles - The roles declared by the brief.
 * @returns One description per forbidden gate found.
 */
export function scanWriterGate(content: string, roles: readonly Role[]): readonly string[] {
	if (roles.some((role) => RUNNER_ROLES.some((runner) => runner === role))) return []
	const target = extractCriteriaText(content)
	if (target === '') return []
	const matches = [
		...new Set(
			[...target.matchAll(new RegExp(FORBIDDEN_WRITER_GATE_PATTERN.source, 'giu'))].map(
				(match) => match[0],
			),
		),
	]
	const label = roles.length === 0 ? 'non-runner' : roles.join(', ')
	return matches.map(
		(gate) => `a non-runner (${label}) brief forbids wide gate ${JSON.stringify(gate)}`,
	)
}

/**
 * Scans a verifier brief for unchunked monolithic suites lacking sharding or window bounds.
 *
 * @param content - The brief text.
 * @param roles - The roles declared by the brief.
 * @returns One description per chunking violation found.
 */
export function scanVerifierChunk(content: string, roles: readonly Role[]): readonly string[] {
	if (!roles.includes('verifier')) return []
	const target = extractCriteriaText(content)
	if (target === '') return []
	const monolithPattern =
		/\b(?:journey|journeys|study|studies|capture|captures|browser|prepublishOnly)\b/giu
	const found = [...new Set([...target.matchAll(monolithPattern)].map((match) => match[0]))]
	if (found.length === 0) return []
	if (/(?:--shard\b|\bsubset\b|\bwindow\b|--window\b)/iu.test(content)) return []
	return [
		`a chunking bound (--shard, subset, or window) for verifier brief naming ${found.map((item) => JSON.stringify(item)).join(', ')}`,
	]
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
 * Checks that every path a brief names exists or is a declared output, and that the brief keeps every required section, an admitted role, an executor value, a child task's charter path, a chosen checkpoint, role-scoped verification gates, optional deferrals, and board alerts.
 *
 * @param path - The brief file.
 * @param deferralsPath - Optional deferrals Markdown file path to validate alongside the brief.
 * @returns The exit code: 0 when valid, 3 when paths, sections, roles, scoping, or deferrals fail, 4 on a matching board `stop`, 2 when the canon root is absent, 64 when the brief is not a file.
 */
export function checkBrief(path: string, deferralsPath?: string): number {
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
	const roleScan = scanRole(content, ROLES)
	const omitted = [
		...scanOmissions(content, REQUIREMENTS),
		...scanExecutor(content, EXECUTORS),
		...roleScan.errors,
		...scanCharter(content),
		...scanCheckpoint(content),
		...scanContract(content, paths),
		...scanLadder(content, extractCheckpoint(content)),
		...scanWriterGate(content, roleScan.roles),
		...scanVerifierChunk(content, roleScan.roles),
	]
	const deferralProblems: readonly DeferralProblem[] =
		deferralsPath === undefined
			? []
			: [deferralsPath].flatMap((file) => {
					if (statSync(file, { throwIfNoEntry: false })?.isFile() !== true) {
						return [{ id: '(file)', message: `cannot read deferrals file ${JSON.stringify(file)}` }]
					}
					const text = readFileSync(file, 'utf8')
					const structure = scanDeferralStructure(text)
					if (structure === 'section') {
						return [{ id: '(section)', message: 'missing "## Deferrals" section' }]
					}
					if (structure === 'table') {
						return [{ id: '(table)', message: 'missing or malformed "## Deferrals" table' }]
					}
					return scanDeferralProblems(extractDeferralRows(text))
				})
	const session =
		process.env.ORKESTREL_SESSION !== undefined && process.env.ORKESTREL_SESSION !== ''
			? process.env.ORKESTREL_SESSION
			: undefined
	const board = readBoardAlerts(resolveBoardRoot(process.env), {
		...(session === undefined ? {} : { session }),
		cwd: process.cwd(),
	})
	const criticalAlerts = board.alerts.filter((alert) => alert.priority === 'critical')
	for (const alert of criticalAlerts) {
		console.error(renderBoardAlert(alert))
	}
	console.log(
		JSON.stringify({
			brief: path,
			checked: paths.length,
			missing,
			declared,
			omitted,
			alerts: criticalAlerts,
			...(board.stop === undefined ? {} : { stop: board.stop }),
			...(deferralsPath === undefined ? {} : { deferrals: deferralProblems }),
			canon: CANON.root,
		}),
	)
	if (board.stop !== undefined) {
		console.error(
			`brief: refused by active board stop sequence=${String(board.stop.sequence)} sender=${JSON.stringify(board.stop.sender)} text=${JSON.stringify(board.stop.text ?? '')}`,
		)
		return 4
	}
	if (omitted.length > 0) console.error(`brief: ${path} omits ${omitted.join('; ')}`)
	if (deferralProblems.length > 0) {
		console.error(
			`brief: deferrals ${deferralsPath ?? ''} failed: ${deferralProblems.map((problem) => `[${problem.id}] ${problem.message}`).join('; ')}`,
		)
	}
	return missing.length === 0 && omitted.length === 0 && deferralProblems.length === 0 ? 0 : 3
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 on success, 3 when a named path, a required section, a role, scoping, or deferrals fail, 4 on an active matching board `stop`, 2 when a checked brief names a law path and no canon sits at the canon root, 64 on usage.
 */
export function main(argv: readonly string[]): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`brief: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const check = typeof values.check === 'string' ? values.check : undefined
	const deferrals = typeof values.deferrals === 'string' ? values.deferrals : undefined
	if (check !== undefined && values.unit !== undefined) {
		console.error(`brief: --check and --unit are two modes; name one; ${USAGE}`)
		return 64
	}
	if (deferrals !== undefined && check === undefined) {
		console.error(`brief: --deferrals requires --check; ${USAGE}`)
		return 64
	}
	if (check !== undefined) return checkBrief(check, deferrals)
	if (values.unit !== undefined) return writeBrief(values)
	console.error(USAGE)
	return 64
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
