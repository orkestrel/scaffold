// Run or explain a command using a content-addressed gate receipt cache under `<checkout>/tmp/receipts`.
// Run from the checkout root with Node's type stripping:
//   node .agents/skills/orkestrel-dispatch/scripts/receipt.ts [--fresh] [--root DIR] [--json] [--out FILE] -- COMMAND [ARGS...]
//   node .agents/skills/orkestrel-dispatch/scripts/receipt.ts --explain [--root DIR] [--json] [--out FILE] -- COMMAND [ARGS...]
//   node .agents/skills/orkestrel-dispatch/scripts/receipt.ts --status [--root DIR] [--json] [--out FILE]
//   node .agents/skills/orkestrel-dispatch/scripts/receipt.ts --prune [--root DIR] [--json]
// Cacheable verification gates share receipts across composite `&&` scripts and individual leaves.
// Every ambiguity (nested cwd, symlinks, NTFS junctions, gitlink submodules, linked or `file:`
// dependencies, missing `node_modules/.package-lock.json`, git-ignored or JSONC configs, browser
// /sheet/service/distribution/study/probe/bench suites, partial filter flags, mutating scripts, or
// mid-run TOCTOU edits) fails closed as uncacheable and runs fresh without storing a receipt.
// `ORKESTREL_RECEIPT_CACHE` controls runtime mode (`on`, `fresh`, `off`; unset or `''` reads as
// `on`; any other value fails closed with exit 64).
// Exit: command's own exit code in execute mode (0 on hit; 127 when command cannot start); 0 on
// `--explain`, `--status`, or `--prune`; 64 on usage or invalid `ORKESTREL_RECEIPT_CACHE`; 75 when
// `--root` or default storage inside a git repository is unignored, crosses a symlink, or fails
// read/write checks.
import type { ParseArgsOptionsConfig } from 'node:util'
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
	existsSync,
	linkSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { hostname, userInfo } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { parseArgs } from 'node:util'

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
 * Renders one peer-board alert as a sanitized single-line stderr message.
 *
 * @param alert - Active peer-board alert.
 * @returns Formatted stderr line.
 */
export function renderBoardAlert(alert: BoardAlert): string {
	return `receipt: alert sequence=${String(alert.sequence)} priority=${alert.priority} category=${alert.category ?? alert.priority} sender=${quoteText(alert.sender)} text=${quoteText(alert.text ?? '')}`
}

/** Holds the current receipt schema version. */
export const RECEIPT_VERSION = 1

/** Holds the maximum number of receipt files retained under `<root>/v1`. */
export const RECEIPT_MAX_COUNT = 2048

/** Holds the maximum age in milliseconds before a stored receipt expires. */
export const RECEIPT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

/** Holds the age threshold in milliseconds after which a `.part` staging file counts as stale during opportunistic pruning. */
export const PART_STALE_MS = 60_000

/** Holds the maximum number of retry attempts when removing locked files on Windows. */
export const STORAGE_RETRIES = 10

/** Holds the delay in milliseconds between transient file-removal retries. */
export const STORAGE_RETRY_DELAY_MS = 100

/** Holds the maximum stdout buffer size in bytes for git discovery commands. */
export const GIT_BUFFER = 64 * 1024 * 1024

/** Holds the maximum recursive script expansion depth to bound nested composite lookups. */
export const MAX_SCRIPT_DEPTH = 16

/** Holds the maximum upward path traversal depth for bounded ancestor recursions. */
export const MAX_PATH_DEPTH = 4096

/** Holds the maximum directory recursion depth when hashing package or output trees. */
export const MAX_DIRECTORY_DEPTH = 512

/** Matches a lowercase 64-digit SHA-256 hex digest. */
export const HEX_DIGEST_PATTERN = /^[0-9a-f]{64}$/u

/** Matches a lowercase 40-digit git commit hash. */
export const COMMIT_PATTERN = /^[0-9a-f]{40}$/u

/** Matches one safe manifest script token carrying no shell metacharacters. */
export const SEGMENT_TOKEN = /^[A-Za-z0-9@+=:,./_-]+$/u

/** Matches a `.part` staging filename and captures its owning process identifier. */
export const PART_FILE_PATTERN = /^\.[0-9a-f]{64}\.(\d+)-[0-9a-f-]+\.part$/u

/** Lists the admitted `ORKESTREL_RECEIPT_CACHE` values, frozen. */
export const RECEIPT_CACHE_VALUES = Object.freeze(['on', 'fresh', 'off'] as const)

/** Lists the admitted content-addressed tree partition names, frozen. */
export const GATE_SCOPES = Object.freeze(['whole', 'code', 'skills'] as const)

/** Lists the admitted receipt evaluation outcomes, frozen. */
export const GATE_OUTCOMES = Object.freeze(['hit', 'miss', 'fresh', 'uncacheable'] as const)

/** Lists the error codes retried during Windows file removal. */
export const TRANSIENT_FS_CODES: ReadonlySet<string> = new Set(['EBUSY', 'EPERM', 'ENOTEMPTY'])

/** Matches valid colon-delimited Vitest project segments without globs or instance labels. */
export const SAFE_VITEST_PROJECT_PATTERN = /^[a-z0-9_-]+(?::[a-z0-9_-]+)*$/iu

/** Lists manifest script names unconditionally excluded from caching. */
export const EXCLUDED_SCRIPT_NAMES: ReadonlySet<string> = new Set([
	'ci',
	'install',
	'i',
	'clean',
	'format',
	'lint',
	'prepack',
	'prepublishOnly',
	'publish',
	'mutate',
])

/** Lists colon-delimited Vitest project and manifest script segments excluded from caching. */
export const EXCLUDED_SEGMENTS: ReadonlySet<string> = new Set([
	'browser',
	'vue',
	'styles',
	'sheet',
	'sheets',
	'distribution',
	'studies',
	'study',
	'probe',
	'bench',
	'journey',
	'journeys',
	'capture',
	'captures',
	'service',
	'services',
	'templates',
	'integration',
])

/** Lists Vitest filter and mode flags whose presence fails closed as uncacheable. */
export const VITEST_PARTIAL_FLAGS: ReadonlySet<string> = new Set([
	'-t',
	'--testNamePattern',
	'--tags-filter',
	'--shard',
	'--bail',
	'--mode',
	'--changed',
	'--related',
])

/** Lists exact environment variable names included in `digests.environment`. */
export const BEHAVIOR_ENV_KEYS: ReadonlySet<string> = new Set([
	'NODE_OPTIONS',
	'NODE_ENV',
	'CI',
	'TZ',
	'LANG',
	'LC_ALL',
	'LC_CTYPE',
	'FORCE_COLOR',
	'NO_COLOR',
])

/** Maps canonical tool names to the package supplying their Node entry binary. */
export const TOOL_PACKAGES: Readonly<Record<string, string>> = Object.freeze({
	oxfmt: 'oxfmt',
	oxlint: 'oxlint',
	tsc: 'typescript',
	'vue-tsc': 'vue-tsc',
	vitest: 'vitest',
})

/** Holds the usage block printed on usage refusals. */
export const USAGE =
	'usage: receipt.ts [--fresh] [--root DIR] [--json] [--out FILE] -- COMMAND [ARGS...] | receipt.ts --explain [--root DIR] [--json] [--out FILE] -- COMMAND [ARGS...] | receipt.ts --status [--root DIR] [--json] [--out FILE] | receipt.ts --prune [--root DIR] [--json]'

/** Declares every flag accepted before the first bare `--` for `parseArgs`. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	fresh: Object.freeze({ type: 'boolean' }),
	explain: Object.freeze({ type: 'boolean' }),
	status: Object.freeze({ type: 'boolean' }),
	prune: Object.freeze({ type: 'boolean' }),
	root: Object.freeze({ type: 'string' }),
	json: Object.freeze({ type: 'boolean' }),
	out: Object.freeze({ type: 'string' }),
})

/** Names the content-addressed tree partition a cacheable gate covers. */
export type GateScope = (typeof GATE_SCOPES)[number]

/** Names the cache evaluation outcome for one command or segment. */
export type GateOutcome = (typeof GATE_OUTCOMES)[number]

/** Names the resolved runtime cache policy. */
export type CachePolicy = (typeof RECEIPT_CACHE_VALUES)[number]

/** Names the CLI operation mode selected for one invocation. */
export type ReceiptMode = 'execute' | 'explain' | 'status' | 'prune'

/** Names the build-output closure requirement of one gate. */
export type OutputClosure = 'dist' | 'unused'

/** Names the Node runtime tuple stamped into every receipt key. */
export interface GateRuntime {
	readonly node: string
	readonly platform: string
	readonly arch: string
}

/** Holds the five SHA-256 component digests that compose one receipt key. */
export interface GateDigestSet {
	readonly command: string
	readonly environment: string
	readonly dependencies: string
	readonly tree: string
	readonly output: string
}

/** Holds the hashed entry counts across tree, dependency, and output closures. */
export interface GateCountSet {
	readonly tree: number
	readonly dependencies: number
	readonly output: number
}

/** Describes one persisted passing gate receipt stored under `<root>/v1/<key>.json`. */
export interface GateReceipt {
	readonly version: 1
	readonly key: string
	readonly gate: string
	readonly scope: GateScope
	readonly command: readonly string[]
	readonly script: string | undefined
	readonly root: string
	readonly commit: string | undefined
	readonly dirty: boolean
	readonly exit: 0
	readonly duration: number
	readonly recorded: number
	readonly runtime: GateRuntime
	readonly digests: GateDigestSet
	readonly counts: GateCountSet
}

/** Describes the evaluation or execution result of one leaf command or expanded segment. */
export interface SegmentResult {
	readonly gate: string
	readonly command: readonly string[]
	readonly script: string | undefined
	readonly outcome: GateOutcome
	readonly cacheable: boolean
	readonly scope: GateScope | undefined
	readonly key: string | undefined
	readonly reason: string
	readonly exit: number | undefined
	readonly duration: number
	readonly stored: boolean
	readonly receipt: GateReceipt | undefined
	readonly digests: GateDigestSet | undefined
	readonly counts: GateCountSet | undefined
}

/** Describes the complete JSON report emitted by execute or explain runs. */
export interface ReceiptReport {
	readonly version: 1
	readonly mode: 'execute' | 'explain'
	readonly cache: CachePolicy
	readonly root: string
	readonly storage: string
	readonly command: readonly string[]
	readonly gate: string
	readonly outcome: GateOutcome
	readonly reused: boolean
	readonly key: string | undefined
	readonly commit: string | undefined
	readonly dirty: boolean | undefined
	readonly recorded: number | undefined
	readonly exit: number | undefined
	readonly duration: number
	readonly reason: string
	readonly receipt: GateReceipt | undefined
	readonly segments: readonly SegmentResult[]
}

/** Describes the read-only cache inventory summary reported by `--status`. */
export interface ReceiptStatus {
	readonly version: 1
	readonly root: string
	readonly storage: string
	readonly exists: boolean
	readonly count: number
	readonly valid: number
	readonly corrupt: number
	readonly staged: number
	readonly bytes: number
	readonly oldest: number | undefined
	readonly newest: number | undefined
}

/** Describes the removal and retention counts reported by `--prune`. */
export interface ReceiptPrune {
	readonly version: 1
	readonly root: string
	readonly storage: string
	readonly kept: number
	readonly removed: number
	readonly expired: number
	readonly overflow: number
	readonly corrupt: number
	readonly staged: number
	readonly skipped: number
}

/** Describes parsed CLI flag values alongside post-separator command arguments. */
export interface Arguments {
	readonly values: Readonly<
		Record<string, string | boolean | ReadonlyArray<string | boolean> | undefined>
	>
	readonly positionals: readonly string[]
	readonly command: readonly string[]
	readonly hasSeparator: boolean
}

/** Describes the result of parsing CLI arguments before `--`. */
export type ArgumentsResult =
	| { readonly success: true; readonly value: Arguments }
	| { readonly success: false; readonly error: string }

/** Describes a generic success-or-error operation outcome. */
export type Outcome<T> =
	| { readonly success: true; readonly value: T }
	| { readonly success: false; readonly error: string }

/** Describes validated CLI flags, mode, environment cache policy, and trailing command. */
export interface CLIConfig {
	readonly mode: ReceiptMode
	readonly fresh: boolean
	readonly cache: CachePolicy
	readonly rootFlag: string | undefined
	readonly json: boolean
	readonly out: string | undefined
	readonly command: readonly string[]
}

/** Describes verified git checkout state at `cwd`. */
export interface GitState {
	readonly top: string
	readonly commit: string | undefined
	readonly dirty: boolean
}

/** Describes git-known entries, untracked directories, and staged index modes in a checkout. */
export interface GitIndex {
	readonly entries: readonly string[]
	readonly untrackedDirectories: readonly string[]
	readonly modes: ReadonlyMap<string, string>
}

/** Describes one expanded leaf command ready for allowlist classification. */
export interface LeafSegment {
	readonly gate: string
	readonly canonical: readonly string[]
	readonly exec: readonly string[]
	readonly script: string | undefined
	readonly preexcluded: string | undefined
}

/** Describes whether a leaf segment is cacheable under a declared gate closure. */
export type SegmentClassification =
	| {
			readonly cacheable: true
			readonly gate: string
			readonly scope: GateScope
			readonly output: OutputClosure
			readonly canonical: readonly string[]
			readonly exec: readonly string[]
			readonly script: string | undefined
			readonly configs: readonly string[]
	  }
	| {
			readonly cacheable: false
			readonly gate: string
			readonly reason: string
			readonly exec: readonly string[]
			readonly script: string | undefined
	  }

/** Describes a computed hash digest alongside its hashed entry count. */
export interface DigestResult {
	readonly digest: string
	readonly count: number
}

/** Caches pre-run closure digests across segments within one gate evaluation phase. */
export class ClosureCache {
	readonly #root: string
	#gitIndex: Outcome<GitIndex> | undefined
	#dependencies: Outcome<DigestResult> | undefined
	readonly #trees = new Map<GateScope, Outcome<DigestResult>>()
	readonly #outputs = new Map<OutputClosure, Outcome<DigestResult>>()

	constructor(root: string) {
		this.#root = root
	}

	/** Returns the cached git index reading for the checkout, computing it on first request. */
	index(): Outcome<GitIndex> {
		if (this.#gitIndex === undefined) {
			this.#gitIndex = readGitIndex(this.#root)
		}
		return this.#gitIndex
	}

	/**
	 * Returns the cached tree digest for `scope`, computing it on first request.
	 *
	 * @param scope - Target partition scope.
	 * @param gitIndex - Verified git index entries and modes.
	 * @returns Tree digest and hashed entry count, or fail-closed error reason.
	 */
	tree(scope: GateScope, gitIndex: GitIndex): Outcome<DigestResult> {
		const cached = this.#trees.get(scope)
		if (cached !== undefined) return cached
		const computed = computeTreeDigest(this.#root, scope, gitIndex)
		this.#trees.set(scope, computed)
		return computed
	}

	/** Returns the cached dependency digest for the checkout, computing it on first request. */
	dependencies(): Outcome<DigestResult> {
		if (this.#dependencies === undefined) {
			this.#dependencies = computeDependencyDigest(this.#root)
		}
		return this.#dependencies
	}

	/**
	 * Returns the cached build-output digest for `mode`, computing it on first request.
	 *
	 * @param mode - Required output closure (`'dist'` or `'unused'`).
	 * @returns Output digest result or fail-closed error reason.
	 */
	output(mode: OutputClosure): Outcome<DigestResult> {
		const cached = this.#outputs.get(mode)
		if (cached !== undefined) return cached
		const computed = computeOutputDigest(this.#root, mode)
		this.#outputs.set(mode, computed)
		return computed
	}
}

/** Describes the complete pre-run or post-run key material for one cacheable leaf segment. */
export interface ComputedKey {
	readonly key: string
	readonly gate: string
	readonly scope: GateScope
	readonly command: readonly string[]
	readonly script: string | undefined
	readonly root: string
	readonly commit: string | undefined
	readonly dirty: boolean
	readonly runtime: GateRuntime
	readonly digests: GateDigestSet
	readonly counts: GateCountSet
}

/** Describes the resolved storage directory path and whether git-ignore verification passed. */
export interface StorageLocation {
	readonly storage: string
	readonly explicit: boolean
	readonly checkoutTop: string | undefined
	readonly insideGitRepository: boolean
	readonly ignored: boolean | undefined
	readonly symlinked: boolean
}

/** Names one pruning disposition recorded per entry during cache pruning. */
export type PruneAction = 'expired' | 'overflow' | 'corrupt' | 'staged' | 'skipped'

/** Describes immutable scanner state accumulated while validating allowlisted tool arguments. */
export interface ToolFlagScan {
	readonly switches: ReadonlySet<string>
	readonly values: ReadonlyMap<string, string>
	readonly dotCount: number
	readonly skipIndex: number
	readonly problem: string | undefined
}

/** Declares allowlisted switches, value flags, and target rules for one tool's flag scan. */
export interface ToolFlagSpec {
	readonly switches: ReadonlySet<string>
	readonly valueFlags: Readonly<Record<string, string>>
	readonly allowDot: boolean
	readonly partialFlags?: ReadonlySet<string>
}

/** Describes validated tsconfig containment results including resolved config files and `baseUrl`. */
export interface TsconfigContainment {
	readonly configs: readonly string[]
	readonly baseUrl: string | undefined
}

/** Describes the outcome of reading `<root>/v1/<key>.json`. */
export type ReceiptLookup =
	| { readonly status: 'hit'; readonly receipt: GateReceipt }
	| { readonly status: 'miss' }
	| { readonly status: 'expired' }
	| { readonly status: 'corrupt'; readonly reason: string }
	| { readonly status: 'symlink'; readonly reason: string }

/** Describes optional bounds passed to cache pruning. */
export interface PruneOptions {
	readonly maxCount?: number
	readonly maxAgeMs?: number
	readonly opportunistic?: boolean
	readonly now?: number
}

/** Describes the outcome of spawning one child command. */
export interface ChildFinish {
	readonly exit: number
	readonly error: string | undefined
	readonly duration: number
}

/** Describes a resolved Node executable and argument prefix for `spawn`. */
export interface SpawnTarget {
	readonly file: string
	readonly args: readonly string[]
}

/**
 * Checks whether an unknown value is a non-null, non-array plain object record.
 *
 * @param value - The value to inspect.
 * @returns True if the value is an object other than null or an array; false otherwise.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Checks whether an unknown value is an array whose every element is a string.
 *
 * @param value - The value to inspect.
 * @returns True if every member is a string; false otherwise.
 */
export function isStringArray(value: unknown): value is readonly string[] {
	return Array.isArray(value) && value.every((member) => typeof member === 'string')
}

/**
 * Parses a JSON text without throwing.
 *
 * @param text - The raw JSON text.
 * @returns The parsed value, or undefined when parsing fails.
 */
export function parseJSON(text: string): unknown {
	try {
		return JSON.parse(text)
	} catch {
		return undefined
	}
}

/**
 * Formats an untrusted text for diagnostics as a length-capped JSON string literal.
 *
 * @param text - The untrusted value to quote.
 * @returns The JSON string literal capped at 80 characters.
 */
export function quoteText(text: string): string {
	return JSON.stringify(text.length > 80 ? `${text.slice(0, 80)}…` : text)
}

/**
 * Checks whether a value is a non-negative integer.
 *
 * @param value - The value to inspect.
 * @returns True if `value` is a finite integer `>= 0`; false otherwise.
 */
export function isNonNegativeInteger(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

/**
 * Checks whether a value is a valid {@link GateScope}.
 *
 * @param value - The value to inspect.
 * @returns True if `value` is `'whole'`, `'code'`, or `'skills'`; false otherwise.
 */
export function isGateScope(value: unknown): value is GateScope {
	return value === 'whole' || value === 'code' || value === 'skills'
}

/**
 * Checks whether a value is a valid {@link GateOutcome}.
 *
 * @param value - The value to inspect.
 * @returns True if `value` is `'hit'`, `'miss'`, `'fresh'`, or `'uncacheable'`; false otherwise.
 */
export function isGateOutcome(value: unknown): value is GateOutcome {
	return value === 'hit' || value === 'miss' || value === 'fresh' || value === 'uncacheable'
}

/**
 * Checks whether a value conforms strictly to the {@link GateRuntime} shape.
 *
 * @param value - The value to inspect.
 * @returns True if `value` has exact string `node`, `platform`, `arch` keys; false otherwise.
 */
export function isGateRuntime(value: unknown): value is GateRuntime {
	if (!isRecord(value)) return false
	const keys = Object.keys(value).toSorted()
	if (keys.join(',') !== 'arch,node,platform') return false
	return (
		typeof value.node === 'string' &&
		value.node !== '' &&
		typeof value.platform === 'string' &&
		value.platform !== '' &&
		typeof value.arch === 'string' &&
		value.arch !== ''
	)
}

/**
 * Checks whether a value conforms strictly to the {@link GateDigestSet} shape.
 *
 * @param value - The value to inspect.
 * @returns True if `value` holds valid digest strings across all five exact keys; false otherwise.
 */
export function isGateDigestSet(value: unknown): value is GateDigestSet {
	if (!isRecord(value)) return false
	const keys = Object.keys(value).toSorted()
	if (keys.join(',') !== 'command,dependencies,environment,output,tree') return false
	return (
		typeof value.command === 'string' &&
		HEX_DIGEST_PATTERN.test(value.command) &&
		typeof value.environment === 'string' &&
		HEX_DIGEST_PATTERN.test(value.environment) &&
		typeof value.dependencies === 'string' &&
		HEX_DIGEST_PATTERN.test(value.dependencies) &&
		typeof value.tree === 'string' &&
		HEX_DIGEST_PATTERN.test(value.tree) &&
		typeof value.output === 'string' &&
		(value.output === 'unused' ||
			value.output === 'absent' ||
			HEX_DIGEST_PATTERN.test(value.output))
	)
}

/**
 * Checks whether a value conforms strictly to the {@link GateCountSet} shape.
 *
 * @param value - The value to inspect.
 * @returns True if `value` holds non-negative integer counts for exact keys; false otherwise.
 */
export function isGateCountSet(value: unknown): value is GateCountSet {
	if (!isRecord(value)) return false
	const keys = Object.keys(value).toSorted()
	if (keys.join(',') !== 'dependencies,output,tree') return false
	return (
		isNonNegativeInteger(value.tree) &&
		isNonNegativeInteger(value.dependencies) &&
		isNonNegativeInteger(value.output)
	)
}

/**
 * Checks whether a parsed JSON value conforms strictly to the {@link GateReceipt} schema.
 *
 * @param value - The value read from disk.
 * @returns True if `value` carries exact schema keys and valid field types with `version === 1` and `exit === 0`; false otherwise.
 */
export function isGateReceipt(value: unknown): value is GateReceipt {
	try {
		if (!isRecord(value)) return false
		const allowed = new Set([
			'version',
			'key',
			'gate',
			'scope',
			'command',
			'script',
			'root',
			'commit',
			'dirty',
			'exit',
			'duration',
			'recorded',
			'runtime',
			'digests',
			'counts',
		])
		const required = [
			'version',
			'key',
			'gate',
			'scope',
			'command',
			'root',
			'dirty',
			'exit',
			'duration',
			'recorded',
			'runtime',
			'digests',
			'counts',
		]
		const ownKeys = Object.keys(value)
		if (!ownKeys.every((key) => allowed.has(key))) return false
		if (!required.every((key) => Object.hasOwn(value, key))) return false
		if (value.version !== RECEIPT_VERSION) return false
		if (typeof value.key !== 'string' || !HEX_DIGEST_PATTERN.test(value.key)) return false
		if (typeof value.gate !== 'string' || value.gate === '') return false
		if (!isGateScope(value.scope)) return false
		if (!isStringArray(value.command) || value.command.length === 0) return false
		if (value.script !== undefined && typeof value.script !== 'string') return false
		if (typeof value.root !== 'string' || value.root === '') return false
		if (
			value.commit !== undefined &&
			(typeof value.commit !== 'string' || !COMMIT_PATTERN.test(value.commit))
		) {
			return false
		}
		if (typeof value.dirty !== 'boolean') return false
		if (value.exit !== 0) return false
		if (
			typeof value.duration !== 'number' ||
			!Number.isFinite(value.duration) ||
			value.duration < 0
		)
			return false
		if (!isNonNegativeInteger(value.recorded)) return false
		if (!isGateRuntime(value.runtime)) return false
		if (!isGateDigestSet(value.digests)) return false
		if (!isGateCountSet(value.counts)) return false
		return true
	} catch {
		return false
	}
}

/**
 * Parses CLI flags strictly from arguments preceding the first bare `--`.
 *
 * @param argv - Raw command-line arguments after the script path.
 * @returns Parsed flag values and post-separator command arguments, or the refusal message.
 */
export function parseArguments(argv: readonly string[]): ArgumentsResult {
	const separator = argv.indexOf('--')
	const flagArgs = separator === -1 ? [...argv] : argv.slice(0, separator)
	const command = separator === -1 ? [] : argv.slice(separator + 1)
	try {
		const { values, positionals } = parseArgs({
			args: flagArgs,
			options: OPTIONS,
			strict: true,
			allowPositionals: false,
		})
		return {
			success: true,
			value: {
				values,
				positionals,
				command,
				hasSeparator: separator !== -1,
			},
		}
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : String(error) }
	}
}

/**
 * Reads `ORKESTREL_RECEIPT_CACHE` case-insensitively with exact-case precedence.
 *
 * @param env - Environment record to inspect. Default: `process.env`.
 * @returns Effective cache policy (`'on'`, `'fresh'`, or `'off'`), or a refusal naming invalid input and candidates.
 */
export function readCachePolicy(
	env: Readonly<Record<string, string | undefined>> = process.env,
): Outcome<CachePolicy> {
	const exact = Object.hasOwn(env, 'ORKESTREL_RECEIPT_CACHE')
		? env.ORKESTREL_RECEIPT_CACHE
		: undefined
	const matched =
		exact !== undefined
			? exact
			: Object.entries(env).find(
					([key, value]) => key.toLowerCase() === 'orkestrel_receipt_cache' && value !== undefined,
				)?.[1]
	if (matched === undefined || matched === '' || matched === 'on') {
		return { success: true, value: 'on' }
	}
	if (matched === 'fresh' || matched === 'off') {
		return { success: true, value: matched }
	}
	return {
		success: false,
		error: `ORKESTREL_RECEIPT_CACHE value ${quoteText(matched)} is invalid; expected one of ${RECEIPT_CACHE_VALUES.join(', ')}`,
	}
}

/**
 * Validates parsed flags, mode exclusivity, `--out` extensions, and `ORKESTREL_RECEIPT_CACHE`.
 *
 * @param argv - Raw command-line arguments after the script path.
 * @param env - Environment record to inspect. Default: `process.env`.
 * @returns Validated CLI configuration or a usage refusal message.
 */
export function resolveCLIConfig(
	argv: readonly string[],
	env: Readonly<Record<string, string | undefined>> = process.env,
): Outcome<CLIConfig> {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		return { success: false, error: `${parsed.error}; ${USAGE}` }
	}
	const { values, command, hasSeparator } = parsed.value
	const cache = readCachePolicy(env)
	if (!cache.success) {
		return { success: false, error: `${cache.error}; ${USAGE}` }
	}
	const activeModes: ReadonlyArray<'explain' | 'status' | 'prune'> = [
		...(values.explain === true ? (['explain'] as const) : []),
		...(values.status === true ? (['status'] as const) : []),
		...(values.prune === true ? (['prune'] as const) : []),
	]
	if (activeModes.length > 1) {
		return {
			success: false,
			error: `--explain, --status, and --prune select mutually exclusive modes; got ${activeModes.map((m) => `--${m}`).join(', ')}; ${USAGE}`,
		}
	}
	const mode: ReceiptMode = activeModes[0] ?? 'execute'
	const fresh = values.fresh === true
	if (fresh && mode !== 'execute') {
		return {
			success: false,
			error: `--fresh applies only to execute mode and cannot be combined with --${mode}; ${USAGE}`,
		}
	}
	const rootFlag = typeof values.root === 'string' ? values.root : undefined
	if (rootFlag !== undefined && rootFlag.trim() === '') {
		return { success: false, error: `--root requires a non-empty directory path; ${USAGE}` }
	}
	const json = values.json === true
	const out = typeof values.out === 'string' ? values.out : undefined
	if (mode === 'prune' && out !== undefined) {
		return { success: false, error: `--out is not supported with --prune; ${USAGE}` }
	}
	if (out !== undefined) {
		const trimmedOut = out.trim()
		const ext = extname(trimmedOut)
		if (
			trimmedOut === '' ||
			trimmedOut.endsWith('/') ||
			trimmedOut.endsWith('\\') ||
			!['.json', '.txt'].includes(ext)
		) {
			return {
				success: false,
				error: `--out takes a .json or .txt file path, not ${quoteText(out)}; ${USAGE}`,
			}
		}
		if (json && ext !== '.json') {
			return {
				success: false,
				error: `--json with --out requires a .json file path, not ${quoteText(out)}; ${USAGE}`,
			}
		}
	}
	if ((mode === 'status' || mode === 'prune') && hasSeparator) {
		return {
			success: false,
			error: `--${mode} takes no -- COMMAND; ${USAGE}`,
		}
	}
	if ((mode === 'execute' || mode === 'explain') && (!hasSeparator || command.length === 0)) {
		return {
			success: false,
			error: `${mode} mode requires -- COMMAND [ARGS...]; ${USAGE}`,
		}
	}
	if ((mode === 'execute' || mode === 'explain') && command[0] === '') {
		return {
			success: false,
			error: `command executable cannot be empty; ${USAGE}`,
		}
	}
	const effectiveCache: CachePolicy =
		cache.value === 'off' ? 'off' : fresh || cache.value === 'fresh' ? 'fresh' : 'on'
	return {
		success: true,
		value: {
			mode,
			fresh,
			cache: effectiveCache,
			rootFlag,
			json,
			out,
			command,
		},
	}
}

/**
 * Normalizes path separators to forward slashes.
 *
 * @param path - Input path string.
 * @returns Path string with all backslashes replaced by forward slashes.
 */
export function normalizeSlashes(path: string): string {
	return path.replaceAll('\\', '/')
}

/**
 * Compares two strings strictly by UTF-16 code-unit order rather than host locale.
 *
 * @param left - First string.
 * @param right - Second string.
 * @returns `-1`, `0`, or `1`.
 */
export function compareByteOrder(left: string, right: string): number {
	return left < right ? -1 : left > right ? 1 : 0
}

/**
 * Checks whether `target` resolves inside or equal to `parent`.
 *
 * @param parent - Canonical container directory path.
 * @param target - Canonical target path.
 * @returns True if `target` sits at or beneath `parent`; false otherwise.
 */
export function matchesContainedPath(parent: string, target: string): boolean {
	const rel = relative(parent, target)
	return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

/**
 * Resolves the native canonical path for an existing entry without throwing on dangling links.
 *
 * @param target - Existing path to canonicalize.
 * @returns Canonical path string or undefined when canonicalization fails.
 */
export function readRealPath(target: string): string | undefined {
	try {
		return realpathSync.native(target)
	} catch {
		return undefined
	}
}

/**
 * Resolves a potentially non-existent path through its nearest existing canonical ancestor.
 *
 * @param target - Path to canonicalize.
 * @param tail - Accumulated non-existent path segments beneath `target`. Default: `[]`.
 * @param depth - Recursion depth counter bounded by {@link MAX_PATH_DEPTH}. Default: `0`.
 * @returns Canonical path string alongside whether any existing ancestor on the tail is a symlink.
 */
export function resolveCanonicalAncestor(
	target: string,
	tail: readonly string[] = [],
	depth = 0,
): {
	readonly canonical: string
	readonly symlinked: boolean
} {
	const current = resolve(target)
	if (depth >= MAX_PATH_DEPTH) {
		return { canonical: tail.length === 0 ? current : join(current, ...tail), symlinked: false }
	}
	const stat = lstatSync(current, { throwIfNoEntry: false })
	if (stat !== undefined) {
		const real = readRealPath(current)
		const linked = stat.isSymbolicLink() || hasAncestorSymlink(current) || real === undefined
		const base = real ?? current
		return {
			canonical: tail.length === 0 ? base : join(base, ...tail),
			symlinked: linked,
		}
	}
	const parent = dirname(current)
	if (parent === current) {
		return { canonical: tail.length === 0 ? current : join(current, ...tail), symlinked: false }
	}
	return resolveCanonicalAncestor(parent, [basename(current), ...tail], depth + 1)
}

/**
 * Checks whether any existing directory component from a path's nearest git or drive ancestor is a symlink.
 *
 * @param target - Existing path on disk.
 * @param depth - Recursion depth counter bounded by {@link MAX_PATH_DEPTH}. Default: `0`.
 * @returns True if `target` or any ancestor is a symlink; false otherwise.
 */
export function hasAncestorSymlink(target: string, depth = 0): boolean {
	if (depth >= MAX_PATH_DEPTH) return false
	const current = resolve(target)
	const stat = lstatSync(current, { throwIfNoEntry: false })
	if (stat !== undefined && stat.isSymbolicLink()) return true
	const parent = dirname(current)
	return parent !== current ? hasAncestorSymlink(parent, depth + 1) : false
}

/**
 * Checks whether any path component between `ancestor` and `target` is a symlink or junction.
 *
 * @param ancestor - Known clean canonical ancestor directory.
 * @param target - Descendant path inside `ancestor`.
 * @returns True if any existing segment below `ancestor` is a symlink or junction; false otherwise.
 */
export function hasDescendantSymlink(ancestor: string, target: string): boolean {
	const rel = relative(ancestor, target)
	if (rel === '' || rel === '.') return false
	if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return true
	const segments = rel.split(sep).filter((segment) => segment !== '' && segment !== '.')
	for (let index = 0; index < segments.length; index += 1) {
		const current = join(ancestor, ...segments.slice(0, index + 1))
		const stat = lstatSync(current, { throwIfNoEntry: false })
		if (stat === undefined) return false
		if (stat.isSymbolicLink()) return true
	}
	return false
}

/**
 * Runs read-only git with `--no-optional-locks` and UTF-8 capture.
 *
 * @param cwd - Working directory for git.
 * @param args - Git arguments after `--no-optional-locks`.
 * @returns Exit status and decoded stdout/stderr strings.
 */
export function runGit(
	cwd: string,
	args: readonly string[],
): { readonly status: number | null; readonly stdout: string; readonly stderr: string } {
	const result = spawnSync('git', ['--no-optional-locks', ...args], {
		cwd,
		encoding: 'utf8',
		windowsHide: true,
		maxBuffer: GIT_BUFFER,
		shell: false,
	})
	return {
		status: result.status,
		stdout: result.stdout ?? '',
		stderr: result.stderr ?? '',
	}
}

/**
 * Verifies that `cwd` is the exact canonical top level of a git repository and reads `HEAD` plus dirty status.
 *
 * @param cwd - Directory to inspect.
 * @returns Verified git checkout state or the fail-closed reason.
 */
export function readGitState(cwd: string): Outcome<GitState> {
	const cwdStat = lstatSync(cwd, { throwIfNoEntry: false })
	if (cwdStat === undefined || cwdStat.isSymbolicLink() || !cwdStat.isDirectory()) {
		return { success: false, error: 'working directory does not exist or is a symlink' }
	}
	const cwdReal = realpathSync.native(cwd)
	const topRun = runGit(cwdReal, ['rev-parse', '--show-toplevel'])
	if (topRun.status !== 0) {
		return { success: false, error: 'working directory is outside a git repository' }
	}
	const topText = topRun.stdout.split(/\r\n|\n/u)[0]?.trim() ?? ''
	if (topText === '' || !existsSync(topText)) {
		return { success: false, error: 'git top-level directory could not be resolved' }
	}
	const topReal = realpathSync.native(topText)
	if (cwdReal !== topReal) {
		return {
			success: false,
			error: `working directory ${quoteText(cwdReal)} differs from git top-level ${quoteText(topReal)}`,
		}
	}
	const headRun = runGit(topReal, ['rev-parse', '--verify', 'HEAD'])
	const headRaw = headRun.status === 0 ? (headRun.stdout.split(/\r\n|\n/u)[0]?.trim() ?? '') : ''
	const commit = COMMIT_PATTERN.test(headRaw) ? headRaw.toLowerCase() : undefined
	const statusRun = runGit(topReal, ['status', '--porcelain', '-z'])
	if (statusRun.status !== 0) {
		return { success: false, error: 'git status failed' }
	}
	const dirty = statusRun.stdout.length > 0
	return { success: true, value: { top: topReal, commit, dirty } }
}

/**
 * Checks whether git ignores a relative path inside a repository checkout.
 *
 * @param repositoryTop - Canonical repository top-level path.
 * @param relPath - Forward-slash repository-relative path.
 * @returns True if ignored, false if unignored, or error on git failure.
 */
export function readIgnoredPath(repositoryTop: string, relPath: string): Outcome<boolean> {
	const run = runGit(repositoryTop, ['check-ignore', '--quiet', '--no-index', relPath])
	if (run.status === 0) return { success: true, value: true }
	if (run.status === 1) return { success: true, value: false }
	return { success: false, error: `git check-ignore failed: ${run.stderr.trim()}` }
}

/**
 * Resolves the canonical git repository top-level directory containing `directory`, if any.
 *
 * @param directory - Existing non-symlink directory path to inspect.
 * @returns Canonical repository top-level directory or undefined when outside git.
 */
export function resolveRepositoryTopForDirectory(
	directory: string | undefined,
): string | undefined {
	if (directory === undefined) return undefined
	const topCheck = runGit(directory, ['rev-parse', '--show-toplevel'])
	if (topCheck.status !== 0) return undefined
	const repositoryTopRaw = topCheck.stdout.split(/\r\n|\n/u)[0]?.trim() ?? ''
	if (repositoryTopRaw === '' || !existsSync(repositoryTopRaw)) return undefined
	return readRealPath(repositoryTopRaw)
}

/**
 * Resolves the storage root directory and validates git-ignore status inside any tracked git repository.
 *
 * @param cwd - Current working directory.
 * @param explicitRoot - Caller-supplied `--root` path, if any.
 * @returns Resolved storage location and git-ignore status.
 */
export function resolveStorageLocation(
	cwd: string,
	explicitRoot: string | undefined,
): StorageLocation {
	const gitState = readGitState(cwd)
	const checkoutTop = gitState.success ? gitState.value.top : undefined
	const defaultPath = join(checkoutTop ?? resolve(cwd), 'tmp', 'receipts')
	const rawTarget = explicitRoot === undefined ? defaultPath : resolve(cwd, explicitRoot)
	const { canonical } = resolveCanonicalAncestor(rawTarget)
	if (checkoutTop !== undefined && matchesContainedPath(checkoutTop, rawTarget)) {
		const escapedOrLinked =
			hasDescendantSymlink(checkoutTop, rawTarget) || !matchesContainedPath(checkoutTop, canonical)
		if (escapedOrLinked) {
			return {
				storage: rawTarget,
				explicit: explicitRoot !== undefined,
				checkoutTop,
				insideGitRepository: true,
				ignored: undefined,
				symlinked: true,
			}
		}
		const rel = normalizeSlashes(relative(checkoutTop, canonical))
		const probe = rel === '' ? 'v1/probe.json' : `${rel}/v1/probe.json`
		const ignored = readIgnoredPath(checkoutTop, probe)
		return {
			storage: rawTarget,
			explicit: explicitRoot !== undefined,
			checkoutTop,
			insideGitRepository: true,
			ignored: ignored.success ? ignored.value : undefined,
			symlinked: false,
		}
	}
	const nearestRaw = findNearestExistingDirectory(rawTarget)
	const nearestCanonical = findNearestExistingDirectory(canonical)
	const rawRepositoryTop = resolveRepositoryTopForDirectory(nearestRaw)
	const canonicalRepositoryTop = resolveRepositoryTopForDirectory(nearestCanonical)
	if (
		rawRepositoryTop !== undefined &&
		(hasDescendantSymlink(rawRepositoryTop, rawTarget) ||
			!matchesContainedPath(rawRepositoryTop, canonical))
	) {
		return {
			storage: rawTarget,
			explicit: explicitRoot !== undefined,
			checkoutTop,
			insideGitRepository: true,
			ignored: undefined,
			symlinked: true,
		}
	}
	if (rawRepositoryTop === undefined && canonicalRepositoryTop !== undefined) {
		return {
			storage: rawTarget,
			explicit: explicitRoot !== undefined,
			checkoutTop,
			insideGitRepository: true,
			ignored: undefined,
			symlinked: true,
		}
	}
	const activeRepositoryTop =
		canonicalRepositoryTop !== undefined && matchesContainedPath(canonicalRepositoryTop, canonical)
			? canonicalRepositoryTop
			: rawRepositoryTop !== undefined && matchesContainedPath(rawRepositoryTop, canonical)
				? rawRepositoryTop
				: undefined
	if (activeRepositoryTop !== undefined) {
		const symlinked =
			(matchesContainedPath(activeRepositoryTop, rawTarget) &&
				hasDescendantSymlink(activeRepositoryTop, rawTarget)) ||
			hasDescendantSymlink(activeRepositoryTop, canonical)
		const rel = normalizeSlashes(relative(activeRepositoryTop, canonical))
		const probe = rel === '' ? 'v1/probe.json' : `${rel}/v1/probe.json`
		const ignored = readIgnoredPath(activeRepositoryTop, probe)
		return {
			storage: rawTarget,
			explicit: explicitRoot !== undefined,
			checkoutTop,
			insideGitRepository: true,
			ignored: ignored.success ? ignored.value : undefined,
			symlinked,
		}
	}
	return {
		storage: rawTarget,
		explicit: explicitRoot !== undefined,
		checkoutTop,
		insideGitRepository: false,
		ignored: undefined,
		symlinked: false,
	}
}

/**
 * Finds the nearest existing directory walking upward from `target`.
 *
 * @param target - Starting path.
 * @param depth - Recursion depth counter bounded by {@link MAX_PATH_DEPTH}. Default: `0`.
 * @returns Nearest existing directory path, or undefined if none exists.
 */
export function findNearestExistingDirectory(target: string, depth = 0): string | undefined {
	if (depth >= MAX_PATH_DEPTH) return undefined
	const current = resolve(target)
	const stat = lstatSync(current, { throwIfNoEntry: false })
	if (stat !== undefined && stat.isDirectory() && !stat.isSymbolicLink()) return current
	const parent = dirname(current)
	return parent !== current ? findNearestExistingDirectory(parent, depth + 1) : undefined
}

/**
 * Validates that an explicit or active storage location is safe to read/write without dirtying git.
 *
 * @param location - Storage location produced by {@link resolveStorageLocation}.
 * @param requireWritable - If `true`, validates writability by creating `v1` when absent; if `false`, validates location and directory types without creating directories.
 * @returns Error message when storage must be refused with exit 75, or undefined when valid.
 */
export function validateStorageLocation(
	location: StorageLocation,
	requireWritable: boolean,
): string | undefined {
	if (location.symlinked) {
		return `storage root ${quoteText(location.storage)} crosses a symlink inside a git repository`
	}
	if (location.insideGitRepository) {
		if (location.ignored === undefined) {
			return `failed to check git ignore status for storage root ${quoteText(location.storage)}`
		}
		if (!location.ignored) {
			return `storage root ${quoteText(location.storage)} is inside a git repository and is not git-ignored`
		}
	}
	const existing = lstatSync(location.storage, { throwIfNoEntry: false })
	if (existing !== undefined && (!existing.isDirectory() || existing.isSymbolicLink())) {
		return `storage root ${quoteText(location.storage)} exists and is not a directory`
	}
	const v1Path = join(location.storage, 'v1')
	const existingV1 = lstatSync(v1Path, { throwIfNoEntry: false })
	if (existingV1 !== undefined && (!existingV1.isDirectory() || existingV1.isSymbolicLink())) {
		return `storage directory ${quoteText(v1Path)} exists and is not a directory`
	}
	if (requireWritable) {
		try {
			mkdirSync(v1Path, { recursive: true })
			readdirSync(v1Path)
		} catch (error) {
			return `storage directory ${quoteText(v1Path)} failed read/write check: ${error instanceof Error ? error.message : String(error)}`
		}
	}
	return undefined
}

/**
 * Checks whether an error carries one of the provided Node error codes.
 *
 * @param error - Unknown thrown value.
 * @param codes - Set of matching POSIX/Windows errno codes.
 * @returns True if `error` is an Error carrying a matching `code` property; false otherwise.
 */
export function matchesErrorCode(error: unknown, codes: ReadonlySet<string>): boolean {
	return (
		error instanceof Error &&
		'code' in error &&
		typeof error.code === 'string' &&
		codes.has(error.code)
	)
}

/**
 * Removes a file with bounded retries on Windows transient lock refusals (`EBUSY`, `EPERM`, `ENOTEMPTY`).
 *
 * @param path - File path to remove.
 * @param retries - Maximum attempts. Default: {@link STORAGE_RETRIES}.
 * @param delayMs - Delay per retry in milliseconds. Default: {@link STORAGE_RETRY_DELAY_MS}.
 * @returns True if removed or absent, or an error string when retries exhausted or non-transient error occurred.
 */
export async function removeWithRetry(
	path: string,
	retries = STORAGE_RETRIES,
	delayMs = STORAGE_RETRY_DELAY_MS,
): Promise<Outcome<true>> {
	for (let attempt = 0; attempt < retries; attempt += 1) {
		try {
			rmSync(path, { force: true })
			return { success: true, value: true }
		} catch (error) {
			if (matchesErrorCode(error, new Set(['ENOENT']))) {
				return { success: true, value: true }
			}
			if (!matchesErrorCode(error, TRANSIENT_FS_CODES) || attempt + 1 >= retries) {
				return {
					success: false,
					error: error instanceof Error ? error.message : String(error),
				}
			}
			await wait(delayMs)
		}
	}
	return { success: false, error: `exhausted retries removing ${quoteText(path)}` }
}

/**
 * Checks whether a process identifier is alive on this host.
 *
 * @param pid - Process identifier.
 * @returns True if the kernel reports the process alive; false otherwise.
 */
export function isProcessAlive(pid: number): boolean {
	if (!Number.isInteger(pid) || pid <= 0) return false
	try {
		process.kill(pid, 0)
		return true
	} catch (error) {
		return error instanceof Error && 'code' in error && error.code === 'EPERM'
	}
}

/**
 * Looks up and validates `<storage>/v1/<key>.json` without modifying the filesystem.
 *
 * @param storage - Storage root directory.
 * @param expectedKey - Expected 64-hex SHA-256 key.
 * @param expectedRoot - Expected canonical checkout root.
 * @param now - Current epoch timestamp in milliseconds. Default: `Date.now()`.
 * @param maxAgeMs - Receipt expiry threshold in milliseconds. Default: {@link RECEIPT_MAX_AGE_MS}.
 * @returns Lookup verdict (`hit`, `miss`, `expired`, `corrupt`, or `symlink`).
 */
export function readReceipt(
	storage: string,
	expectedKey: string,
	expectedRoot: string,
	now = Date.now(),
	maxAgeMs = RECEIPT_MAX_AGE_MS,
): ReceiptLookup {
	const target = join(storage, 'v1', `${expectedKey}.json`)
	const stat = lstatSync(target, { throwIfNoEntry: false })
	if (stat === undefined) return { status: 'miss' }
	if (stat.isSymbolicLink() || !stat.isFile()) {
		return { status: 'symlink', reason: `receipt path ${quoteText(target)} is not a regular file` }
	}
	try {
		const raw = readFileSync(target, 'utf8')
		const parsed = parseJSON(raw)
		if (!isGateReceipt(parsed)) {
			return { status: 'corrupt', reason: `corrupt receipt schema at ${quoteText(target)}` }
		}
		if (parsed.key !== expectedKey || parsed.root !== expectedRoot) {
			return {
				status: 'corrupt',
				reason: `receipt key or root mismatch at ${quoteText(target)}`,
			}
		}
		if (now - parsed.recorded > maxAgeMs) {
			return { status: 'expired' }
		}
		return { status: 'hit', receipt: parsed }
	} catch (error) {
		return {
			status: 'corrupt',
			reason: `unreadable receipt at ${quoteText(target)}: ${error instanceof Error ? error.message : String(error)}`,
		}
	}
}

/**
 * Stages and publishes a validated receipt atomically through exclusive `.part` creation and `linkSync`.
 *
 * @param storage - Storage root directory.
 * @param receipt - Passing receipt record to persist.
 * @param overwrite - If `true`, removes any prior receipt for `receipt.key` before linking; if `false`, keeps any existing receipt when linking.
 * @returns True if published or matched an existing concurrent link; error message on storage refusal.
 */
export async function writeReceipt(
	storage: string,
	receipt: GateReceipt,
	overwrite: boolean,
): Promise<Outcome<true>> {
	const v1Dir = join(storage, 'v1')
	try {
		mkdirSync(v1Dir, { recursive: true })
	} catch (error) {
		return {
			success: false,
			error: `failed to create receipt directory ${quoteText(v1Dir)}: ${error instanceof Error ? error.message : String(error)}`,
		}
	}
	const target = join(v1Dir, `${receipt.key}.json`)
	const staged = join(v1Dir, `.${receipt.key}.${String(process.pid)}-${randomUUID()}.part`)
	const payload = `${JSON.stringify(receipt)}\n`
	try {
		writeFileSync(staged, payload, { encoding: 'utf8', flag: 'wx' })
		if (overwrite) {
			const removed = await removeWithRetry(target)
			if (!removed.success) {
				return {
					success: false,
					error: `failed to replace prior receipt ${quoteText(target)}: ${removed.error}`,
				}
			}
		}
		try {
			linkSync(staged, target)
		} catch (error) {
			if (!matchesErrorCode(error, new Set(['EEXIST']))) {
				return {
					success: false,
					error: `failed to link receipt ${quoteText(target)}: ${error instanceof Error ? error.message : String(error)}`,
				}
			}
		}
		return { success: true, value: true }
	} catch (error) {
		return {
			success: false,
			error: `failed to stage receipt ${quoteText(staged)}: ${error instanceof Error ? error.message : String(error)}`,
		}
	} finally {
		const cleanup = await removeWithRetry(staged)
		if (!cleanup.success) {
			console.error(`receipt: warning: could not clean up staging file ${staged}: ${cleanup.error}`)
		}
	}
}

/**
 * Reads sorted directory entry names without throwing on host I/O refusals.
 *
 * @param directoryPath - Directory path to list.
 * @param label - Human-readable label for failure diagnostics.
 * @returns Byte-sorted entry names or a failure outcome.
 */
export function readDirectoryNames(
	directoryPath: string,
	label: string,
): Outcome<readonly string[]> {
	try {
		const names = readdirSync(directoryPath, { withFileTypes: true })
			.map((entry) => entry.name)
			.toSorted(compareByteOrder)
		return { success: true, value: names }
	} catch (error) {
		return {
			success: false,
			error: `failed to read ${label} ${quoteText(directoryPath)}: ${error instanceof Error ? error.message : String(error)}`,
		}
	}
}

/**
 * Reads raw file bytes without throwing on host I/O refusals.
 *
 * @param filePath - File path to read.
 * @param label - Human-readable label for failure diagnostics.
 * @returns Raw byte buffer or a failure outcome.
 */
export function readFileBytes(filePath: string, label: string): Outcome<Buffer> {
	try {
		return { success: true, value: readFileSync(filePath) }
	} catch (error) {
		return {
			success: false,
			error: `unreadable ${label} ${quoteText(filePath)}: ${error instanceof Error ? error.message : String(error)}`,
		}
	}
}

/**
 * Reads and parses a receipt candidate file without throwing on I/O or syntax errors.
 *
 * @param filePath - Path to a `.json` receipt candidate file.
 * @returns Parsed JSON value, or `undefined` when reading fails.
 */
export function readReceiptFile(filePath: string): unknown {
	try {
		return parseJSON(readFileSync(filePath, 'utf8'))
	} catch {
		return undefined
	}
}

/**
 * Inspects `<storage>/v1` without creating directories or modifying files.
 *
 * @param storage - Storage root directory.
 * @param root - Effective working directory path for reporting.
 * @returns Read-only inventory summary, or an error when an existing storage entry cannot be read.
 */
export function inspectReceiptStatus(storage: string, root: string): Outcome<ReceiptStatus> {
	const v1Dir = join(storage, 'v1')
	const rootStat = lstatSync(storage, { throwIfNoEntry: false })
	if (rootStat === undefined) {
		return {
			success: true,
			value: {
				version: RECEIPT_VERSION,
				root,
				storage,
				exists: false,
				count: 0,
				valid: 0,
				corrupt: 0,
				staged: 0,
				bytes: 0,
				oldest: undefined,
				newest: undefined,
			},
		}
	}
	if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
		return { success: false, error: `storage root ${quoteText(storage)} is not a directory` }
	}
	const v1Stat = lstatSync(v1Dir, { throwIfNoEntry: false })
	if (v1Stat === undefined) {
		return {
			success: true,
			value: {
				version: RECEIPT_VERSION,
				root,
				storage,
				exists: false,
				count: 0,
				valid: 0,
				corrupt: 0,
				staged: 0,
				bytes: 0,
				oldest: undefined,
				newest: undefined,
			},
		}
	}
	if (!v1Stat.isDirectory() || v1Stat.isSymbolicLink()) {
		return { success: false, error: `storage directory ${quoteText(v1Dir)} is not a directory` }
	}
	try {
		const entries = readdirSync(v1Dir, { withFileTypes: true }).toSorted((left, right) =>
			compareByteOrder(left.name, right.name),
		)
		const readings = entries.map((entry) => {
			const entryPath = join(v1Dir, entry.name)
			const stat = lstatSync(entryPath, { throwIfNoEntry: false })
			if (stat === undefined) return { state: 'gone' as const, bytes: 0, recorded: undefined }
			if (stat.isSymbolicLink() || !stat.isFile()) {
				return { state: 'corrupt' as const, bytes: 0, recorded: undefined }
			}
			if (entry.name.endsWith('.part')) {
				return { state: 'staged' as const, bytes: stat.size, recorded: undefined }
			}
			if (!entry.name.endsWith('.json')) {
				return { state: 'corrupt' as const, bytes: stat.size, recorded: undefined }
			}
			const stem = entry.name.slice(0, -'.json'.length)
			const parsed = readReceiptFile(entryPath)
			if (!isGateReceipt(parsed) || parsed.key !== stem) {
				return { state: 'corrupt' as const, bytes: stat.size, recorded: undefined }
			}
			return { state: 'valid' as const, bytes: stat.size, recorded: parsed.recorded }
		})
		const validRecords = readings.filter(
			(
				record,
			): record is { readonly state: 'valid'; readonly bytes: number; readonly recorded: number } =>
				record.state === 'valid',
		)
		const corrupt = readings.filter((record) => record.state === 'corrupt').length
		const staged = readings.filter((record) => record.state === 'staged').length
		const bytes = readings.reduce((sum, record) => sum + record.bytes, 0)
		const oldest =
			validRecords.length === 0
				? undefined
				: validRecords.reduce(
						(low, record) => Math.min(low, record.recorded),
						Number.POSITIVE_INFINITY,
					)
		const newest =
			validRecords.length === 0
				? undefined
				: validRecords.reduce(
						(high, record) => Math.max(high, record.recorded),
						Number.NEGATIVE_INFINITY,
					)
		return {
			success: true,
			value: {
				version: RECEIPT_VERSION,
				root,
				storage,
				exists: true,
				count: validRecords.length + corrupt,
				valid: validRecords.length,
				corrupt,
				staged,
				bytes,
				oldest,
				newest,
			},
		}
	} catch (error) {
		return {
			success: false,
			error: `failed to read storage directory ${quoteText(v1Dir)}: ${error instanceof Error ? error.message : String(error)}`,
		}
	}
}

/**
 * Removes expired, over-cap, corrupt, and stale staging entries under `<storage>/v1`.
 *
 * @param storage - Storage root directory.
 * @param root - Effective working directory path for reporting.
 * @param options - Optional pruning limits and opportunistic mode switch.
 * @returns Removal and retention counts, or an error when an existing directory cannot be listed.
 */
export async function pruneReceipts(
	storage: string,
	root: string,
	options?: PruneOptions,
): Promise<Outcome<ReceiptPrune>> {
	const maxCount = options?.maxCount ?? RECEIPT_MAX_COUNT
	const maxAgeMs = options?.maxAgeMs ?? RECEIPT_MAX_AGE_MS
	const opportunistic = options?.opportunistic ?? false
	const now = options?.now ?? Date.now()
	const v1Dir = join(storage, 'v1')
	const rootStat = lstatSync(storage, { throwIfNoEntry: false })
	if (rootStat === undefined) {
		return {
			success: true,
			value: {
				version: RECEIPT_VERSION,
				root,
				storage,
				kept: 0,
				removed: 0,
				expired: 0,
				overflow: 0,
				corrupt: 0,
				staged: 0,
				skipped: 0,
			},
		}
	}
	if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
		return { success: false, error: `storage root ${quoteText(storage)} is not a directory` }
	}
	const v1Stat = lstatSync(v1Dir, { throwIfNoEntry: false })
	if (v1Stat === undefined) {
		return {
			success: true,
			value: {
				version: RECEIPT_VERSION,
				root,
				storage,
				kept: 0,
				removed: 0,
				expired: 0,
				overflow: 0,
				corrupt: 0,
				staged: 0,
				skipped: 0,
			},
		}
	}
	if (!v1Stat.isDirectory() || v1Stat.isSymbolicLink()) {
		return { success: false, error: `storage directory ${quoteText(v1Dir)} is not a directory` }
	}
	const entriesResult = readDirectoryNames(v1Dir, 'storage directory')
	if (!entriesResult.success) return entriesResult
	const validList: Array<{ readonly path: string; readonly recorded: number }> = []
	const actions: PruneAction[] = []
	for (const entryName of entriesResult.value) {
		const entryPath = join(v1Dir, entryName)
		const stat = lstatSync(entryPath, { throwIfNoEntry: false })
		if (stat === undefined) continue
		if (stat.isSymbolicLink() || !stat.isFile()) {
			actions.push('skipped')
			continue
		}
		if (entryName.endsWith('.part')) {
			const age = now - stat.mtimeMs
			const partMatch = PART_FILE_PATTERN.exec(entryName)
			const pid = partMatch?.[1] === undefined ? undefined : Number(partMatch[1])
			const active = opportunistic
				? age < PART_STALE_MS
				: pid !== undefined && isProcessAlive(pid) && age < PART_STALE_MS
			if (active) continue
			const removed = await removeWithRetry(entryPath)
			actions.push(removed.success ? 'staged' : 'skipped')
			continue
		}
		if (!entryName.endsWith('.json')) {
			const removed = await removeWithRetry(entryPath)
			actions.push(removed.success ? 'corrupt' : 'skipped')
			continue
		}
		const stem = entryName.slice(0, -'.json'.length)
		const parsed = readReceiptFile(entryPath)
		if (!isGateReceipt(parsed) || parsed.key !== stem) {
			const removed = await removeWithRetry(entryPath)
			actions.push(removed.success ? 'corrupt' : 'skipped')
			continue
		}
		if (now - parsed.recorded > maxAgeMs) {
			const removed = await removeWithRetry(entryPath)
			actions.push(removed.success ? 'expired' : 'skipped')
			continue
		}
		validList.push({ path: entryPath, recorded: parsed.recorded })
	}
	const sortedValid = validList.toSorted((left, right) =>
		right.recorded !== left.recorded
			? right.recorded - left.recorded
			: compareByteOrder(right.path, left.path),
	)
	const keptList = sortedValid.slice(0, Math.max(0, maxCount))
	const overflowList = sortedValid.slice(Math.max(0, maxCount))
	for (const extra of overflowList) {
		const removed = await removeWithRetry(extra.path)
		actions.push(removed.success ? 'overflow' : 'skipped')
	}
	const expired = actions.filter((action) => action === 'expired').length
	const overflow = actions.filter((action) => action === 'overflow').length
	const corrupt = actions.filter((action) => action === 'corrupt').length
	const staged = actions.filter((action) => action === 'staged').length
	const skipped = actions.filter((action) => action === 'skipped').length
	const removed = expired + overflow + corrupt + staged
	return {
		success: true,
		value: {
			version: RECEIPT_VERSION,
			root,
			storage,
			kept: keptList.length,
			removed,
			expired,
			overflow,
			corrupt,
			staged,
			skipped,
		},
	}
}

/**
 * Maps an executable token or entry path to its canonical short tool name when recognized.
 *
 * @param executable - First token of a command vector.
 * @returns Canonical tool name (`npm`, `npx`, `vitest`, `oxlint`, `oxfmt`, `tsc`, `vue-tsc`, `node`), or undefined.
 */
export function resolveCanonicalTool(executable: string): string | undefined {
	const normalized = normalizeSlashes(executable).toLowerCase()
	const base = basename(normalized)
	if (base === 'node' || base === 'node.exe') return 'node'
	if (
		base === 'npm' ||
		base === 'npm.cmd' ||
		base === 'npm.exe' ||
		base === 'npm.bat' ||
		/(?:^|\/)(?:npm-cli\.[cm]?js|\.bin\/npm(?:\.(?:cmd|exe|bat|ps1))?)$/u.test(normalized)
	) {
		return 'npm'
	}
	if (
		base === 'npx' ||
		base === 'npx.cmd' ||
		base === 'npx.exe' ||
		base === 'npx.bat' ||
		/(?:^|\/)(?:npx-cli\.[cm]?js|\.bin\/npx(?:\.(?:cmd|exe|bat|ps1))?)$/u.test(normalized)
	) {
		return 'npx'
	}
	if (
		base === 'vitest' ||
		base === 'vitest.cmd' ||
		base === 'vitest.exe' ||
		base === 'vitest.mjs' ||
		/(?:^|\/)(?:vitest\.mjs|\.bin\/vitest(?:\.(?:cmd|exe|ps1))?|vitest\/dist\/cli\.[cm]?js)$/u.test(
			normalized,
		)
	) {
		return 'vitest'
	}
	if (
		base === 'oxlint' ||
		base === 'oxlint.cmd' ||
		base === 'oxlint.exe' ||
		/(?:^|\/)(?:\.bin\/oxlint(?:\.(?:cmd|exe|ps1))?|oxlint\/bin\/oxlint(?:\.[cm]?js)?|oxlint\/dist\/cli\.[cm]?js)$/u.test(
			normalized,
		)
	) {
		return 'oxlint'
	}
	if (
		base === 'oxfmt' ||
		base === 'oxfmt.cmd' ||
		base === 'oxfmt.exe' ||
		/(?:^|\/)(?:\.bin\/oxfmt(?:\.(?:cmd|exe|ps1))?|oxfmt\/bin\/oxfmt(?:\.[cm]?js)?|oxfmt\/dist\/cli\.[cm]?js)$/u.test(
			normalized,
		)
	) {
		return 'oxfmt'
	}
	if (
		base === 'tsc' ||
		base === 'tsc.cmd' ||
		base === 'tsc.exe' ||
		/(?:^|\/)(?:\.bin\/tsc(?:\.(?:cmd|exe|ps1))?|typescript\/bin\/tsc(?:\.[cm]?js)?|typescript\/lib\/tsc(?:\.[cm]?js)?)$/u.test(
			normalized,
		)
	) {
		return 'tsc'
	}
	if (
		base === 'vue-tsc' ||
		base === 'vue-tsc.cmd' ||
		base === 'vue-tsc.exe' ||
		/(?:^|\/)(?:\.bin\/vue-tsc(?:\.(?:cmd|exe|ps1))?|vue-tsc\/bin\/vue-tsc(?:\.[cm]?js)?)$/u.test(
			normalized,
		)
	) {
		return 'vue-tsc'
	}
	return undefined
}

/**
 * Unwraps Node runner invocations of known JS tool entries into canonical tool argument vectors.
 *
 * @param command - Raw command token array.
 * @returns Canonicalized token array starting with the recognized tool name when matched.
 */
export function unwrapCommand(command: readonly string[]): readonly string[] {
	const [executable, second, ...rest] = command
	if (executable === undefined) return []
	const tool = resolveCanonicalTool(executable)
	if (tool === 'node' && second !== undefined && !second.startsWith('-')) {
		const wrapped = resolveCanonicalTool(second)
		if (wrapped !== undefined && wrapped !== 'node') {
			return [wrapped, ...rest]
		}
		return ['node', second, ...rest]
	}
	if (tool !== undefined) {
		return [tool, ...(second === undefined ? [] : [second, ...rest])]
	}
	return [...command]
}

/**
 * Checks whether a script name matches the unconditional exclusion rules.
 *
 * @param name - Manifest script name.
 * @returns Exclusion reason string, or undefined when the script name is eligible for expansion.
 */
export function resolveExcludedScriptReason(name: string): string | undefined {
	if (EXCLUDED_SCRIPT_NAMES.has(name)) {
		return `script ${quoteText(name)} is unconditionally excluded`
	}
	if (name === 'build' || name.startsWith('build:')) {
		return `mutating build script ${quoteText(name)} is unconditionally excluded`
	}
	const segments = name.toLowerCase().split(':')
	const excludedSegment = segments.find((segment) => EXCLUDED_SEGMENTS.has(segment))
	if (excludedSegment !== undefined) {
		return `script ${quoteText(name)} contains excluded segment ${quoteText(excludedSegment)}`
	}
	return undefined
}

/**
 * Parses one manifest segment strictly into safe tokens admitting no shell metacharacters.
 *
 * @param text - Trimmed or untrimmed segment slice between `&&` delimiters.
 * @returns Token array when every token matches {@link SEGMENT_TOKEN}; undefined otherwise.
 */
export function parseSegmentTokens(text: string): readonly string[] | undefined {
	const trimmed = text.trim()
	if (trimmed === '') return undefined
	const tokens = trimmed.split(/[ \t]+/u)
	return tokens.every((token) => SEGMENT_TOKEN.test(token)) ? tokens : undefined
}

/**
 * Reads `package.json` `scripts` map safely without throwing.
 *
 * @param root - Checkout root directory.
 * @returns Scripts record or an uncacheable reason when missing, symlinked, or malformed.
 */
export function readManifestScripts(root: string): Outcome<Readonly<Record<string, string>>> {
	const manifestPath = join(root, 'package.json')
	const stat = lstatSync(manifestPath, { throwIfNoEntry: false })
	if (stat === undefined || stat.isSymbolicLink() || !stat.isFile()) {
		return { success: false, error: 'package.json is missing or symlinked' }
	}
	const manifestBytes = readFileBytes(manifestPath, 'package.json')
	if (!manifestBytes.success) return manifestBytes
	const parsed = parseJSON(manifestBytes.value.toString('utf8'))
	if (!isRecord(parsed) || !isRecord(parsed.scripts)) {
		return { success: false, error: 'package.json declares no scripts record' }
	}
	const entries = Object.entries(parsed.scripts).filter(
		(pair): pair is [string, string] => typeof pair[1] === 'string',
	)
	return { success: true, value: Object.fromEntries(entries) }
}

/**
 * Expands a composite `npm test` or `npm run <script>` command recursively with cycle detection.
 *
 * @param rawCommand - Caller-provided command vector.
 * @param root - Validated checkout root, or undefined when outside git.
 * @returns Ordered list of leaf segments, or a single uncacheable leaf falling back to `rawCommand`.
 */
export function expandCommandSegments(
	rawCommand: readonly string[],
	root: string | undefined,
): readonly LeafSegment[] {
	const unwrapped = unwrapCommand(rawCommand)
	const [tool, verb, scriptArg, ...extra] = unwrapped
	if (tool !== 'npm') {
		return [
			{
				gate: deriveDirectGateName(unwrapped),
				canonical: unwrapped,
				exec: rawCommand,
				script: undefined,
				preexcluded: undefined,
			},
		]
	}
	if (verb === 'test') {
		if (scriptArg !== undefined || extra.length > 0) {
			return [
				{
					gate: 'test',
					canonical: unwrapped,
					exec: rawCommand,
					script: undefined,
					preexcluded: 'npm test with extra arguments is uncacheable',
				},
			]
		}
		if (root === undefined) {
			return [
				{
					gate: 'test',
					canonical: unwrapped,
					exec: rawCommand,
					script: undefined,
					preexcluded: 'working directory is outside a valid git checkout root',
				},
			]
		}
		const scripts = readManifestScripts(root)
		if (!scripts.success) {
			return [
				{
					gate: 'test',
					canonical: unwrapped,
					exec: rawCommand,
					script: undefined,
					preexcluded: scripts.error,
				},
			]
		}
		return expandNamedScript('test', scripts.value, rawCommand, new Set())
	}
	if (verb === 'run' && scriptArg !== undefined) {
		if (extra.length > 0) {
			return [
				{
					gate: scriptArg,
					canonical: unwrapped,
					exec: rawCommand,
					script: undefined,
					preexcluded: 'npm run with extra arguments is uncacheable',
				},
			]
		}
		if (root === undefined) {
			return [
				{
					gate: scriptArg,
					canonical: unwrapped,
					exec: rawCommand,
					script: undefined,
					preexcluded: 'working directory is outside a valid git checkout root',
				},
			]
		}
		const scripts = readManifestScripts(root)
		if (!scripts.success) {
			return [
				{
					gate: scriptArg,
					canonical: unwrapped,
					exec: rawCommand,
					script: undefined,
					preexcluded: scripts.error,
				},
			]
		}
		return expandNamedScript(scriptArg, scripts.value, rawCommand, new Set())
	}
	return [
		{
			gate: verb === undefined ? 'npm' : `npm:${verb}`,
			canonical: unwrapped,
			exec: rawCommand,
			script: undefined,
			preexcluded: 'npm invocation outside allowlisted run/test form is uncacheable',
		},
	]
}

/**
 * Expands one named `package.json` script into leaf segments with cycle and hook protection.
 *
 * @param name - Manifest script key.
 * @param scripts - Parsed `scripts` map from `package.json`.
 * @param fallbackExec - Original command vector if expansion fails closed.
 * @param stack - Active script ancestor stack for cycle detection.
 * @returns Expanded leaf segments or one uncacheable fallback leaf.
 */
export function expandNamedScript(
	name: string,
	scripts: Readonly<Record<string, string>>,
	fallbackExec: readonly string[],
	stack: ReadonlySet<string>,
): readonly LeafSegment[] {
	const excluded = resolveExcludedScriptReason(name)
	if (excluded !== undefined) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: Object.hasOwn(scripts, name) ? scripts[name] : undefined,
				preexcluded: excluded,
			},
		]
	}
	if (stack.has(name)) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: Object.hasOwn(scripts, name) ? scripts[name] : undefined,
				preexcluded: `script cycle detected at ${quoteText(name)}`,
			},
		]
	}
	if (stack.size >= MAX_SCRIPT_DEPTH) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: undefined,
				preexcluded: `script expansion depth exceeded ${String(MAX_SCRIPT_DEPTH)}`,
			},
		]
	}
	if (!Object.hasOwn(scripts, name)) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: undefined,
				preexcluded: `manifest declares no script ${quoteText(name)}`,
			},
		]
	}
	if (Object.hasOwn(scripts, `pre${name}`) || Object.hasOwn(scripts, `post${name}`)) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: scripts[name],
				preexcluded: `script ${quoteText(name)} declares pre/post lifecycle hooks`,
			},
		]
	}
	const body = scripts[name]
	if (body === undefined || body.trim() === '') {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: body,
				preexcluded: `script ${quoteText(name)} has an empty body`,
			},
		]
	}
	const rawParts = body.split('&&')
	const parsedParts = rawParts.map((part) => parseSegmentTokens(part))
	if (parsedParts.some((tokens) => tokens === undefined)) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: body,
				preexcluded: `script ${quoteText(name)} uses unsupported shell syntax`,
			},
		]
	}
	const unsupportedInline =
		rawParts.length > 1
			? parsedParts.find((tokens) => {
					if (tokens === undefined || tokens[0] === undefined) return false
					const tool = resolveCanonicalTool(tokens[0])
					return (
						tool !== 'npm' &&
						tool !== 'node' &&
						(tool === undefined || !Object.hasOwn(TOOL_PACKAGES, tool))
					)
				})
			: undefined
	if (unsupportedInline !== undefined) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: body,
				preexcluded: `composite script ${quoteText(name)} runs inline command ${quoteText(unsupportedInline[0] ?? '')} outside tool allowlist`,
			},
		]
	}
	const nextStack = new Set([...stack, name])
	const expanded = parsedParts.flatMap((tokens): readonly LeafSegment[] => {
		if (tokens === undefined) return []
		const [subTool, subVerb, subName, ...subRest] = tokens
		if (subTool === 'npm' && subVerb === 'test' && subName === undefined) {
			return expandNamedScript('test', scripts, ['npm', 'test'], nextStack)
		}
		if (subTool === 'npm' && subVerb === 'run' && subName !== undefined && subRest.length === 0) {
			return expandNamedScript(subName, scripts, ['npm', 'run', subName], nextStack)
		}
		if (subTool === 'npm' && subVerb === 'run' && subName !== undefined && subRest.length > 0) {
			return [
				{
					gate: subName,
					canonical: tokens,
					exec: tokens,
					script: `${tokens.join(' ')}`,
					preexcluded: `script segment ${quoteText(tokens.join(' '))} passes extra arguments`,
				},
			]
		}
		const directTool = tokens[0] === undefined ? undefined : resolveCanonicalTool(tokens[0])
		const runsDirectTool = directTool !== undefined && directTool !== 'npm' && directTool !== 'npx'
		const leafCanonical = unwrapCommand(tokens)
		const gateLabel = rawParts.length === 1 ? name : deriveDirectGateName(leafCanonical)
		const leafExec =
			runsDirectTool || rawParts.length > 1 || fallbackExec.length === 0 ? tokens : fallbackExec
		return [
			{
				gate: gateLabel,
				canonical: leafCanonical,
				exec: leafExec,
				script: body,
				preexcluded: undefined,
			},
		]
	})
	if (expanded.some((leaf) => leaf.preexcluded?.startsWith('script cycle detected') === true)) {
		return [
			{
				gate: name,
				canonical: ['npm', ...(name === 'test' ? ['test'] : ['run', name])],
				exec: fallbackExec,
				script: body,
				preexcluded:
					expanded.find((leaf) => leaf.preexcluded?.startsWith('script cycle detected'))
						?.preexcluded ?? `script cycle detected at ${quoteText(name)}`,
			},
		]
	}
	return expanded
}

/**
 * Derives a readable gate identifier from a canonical direct command vector.
 *
 * @param canonical - Canonical tool command tokens.
 * @returns Gate name string.
 */
export function deriveDirectGateName(canonical: readonly string[]): string {
	const [tool, ...args] = canonical
	if (tool === undefined) return 'unknown'
	if (tool === 'oxfmt') return 'format:check'
	if (tool === 'oxlint') return 'lint:check'
	if (tool === 'tsc' || tool === 'vue-tsc') {
		const project = extractFlagValue(args, ['--project', '-p'])
		if (project === 'tsconfig.json') return 'check:root'
		if (project === 'configs/agents/tsconfig.skills.json') return 'check:skills'
		return project === undefined ? tool : `check:${normalizeSlashes(project)}`
	}
	if (tool === 'vitest') {
		const project = extractFlagValue(args, ['--project'])
		return project === undefined ? 'vitest' : `test:${project}`
	}
	if (tool === 'node') {
		const target = args.find((arg) => !arg.startsWith('-'))
		if (
			target !== undefined &&
			normalizeSlashes(target).replace(/^\.\//u, '') === 'tests/guides.test.ts'
		) {
			return 'test:guides'
		}
	}
	return tool
}

/**
 * Extracts a single flag value from either `--flag value` or `--flag=value` syntax.
 *
 * @param args - Argument tokens.
 * @param names - Flag spellings (such as `['--project', '-p']`).
 * @returns Flag value when present; undefined otherwise.
 */
export function extractFlagValue(
	args: readonly string[],
	names: readonly string[],
): string | undefined {
	for (let index = 0; index < args.length; index += 1) {
		const token = args[index]
		if (token === undefined) continue
		if (names.includes(token)) {
			return args[index + 1]
		}
		const eq = token.indexOf('=')
		if (eq > 0 && names.includes(token.slice(0, eq))) {
			return token.slice(eq + 1)
		}
	}
	return undefined
}

/**
 * Discovers sheet-project faces dynamically from `src/<face>/{index.scss,sheet.ts}` and `configs/src/vite.<face>.config.ts`.
 *
 * @param root - Canonical repository root.
 * @returns Set of sheet face names and `src:<face>` project labels, or failure outcome when unreadable.
 */
export function collectSheetFaces(root: string): Outcome<ReadonlySet<string>> {
	const faces = new Set<string>()
	const srcDir = join(root, 'src')
	const srcStat = lstatSync(srcDir, { throwIfNoEntry: false })
	if (srcStat !== undefined && srcStat.isDirectory() && !srcStat.isSymbolicLink()) {
		const srcEntries = readDirectoryNames(srcDir, 'src directory')
		if (!srcEntries.success) return srcEntries
		for (const name of srcEntries.value) {
			const entryPath = join(srcDir, name)
			const entryStat = lstatSync(entryPath, { throwIfNoEntry: false })
			if (entryStat === undefined || !entryStat.isDirectory() || entryStat.isSymbolicLink()) {
				continue
			}
			if (existsSync(join(entryPath, 'index.scss')) && existsSync(join(entryPath, 'sheet.ts'))) {
				faces.add(name)
				faces.add(`src:${name}`)
			}
		}
	}
	const configSrcDir = join(root, 'configs', 'src')
	const configStat = lstatSync(configSrcDir, { throwIfNoEntry: false })
	if (configStat !== undefined && configStat.isDirectory() && !configStat.isSymbolicLink()) {
		const configEntries = readDirectoryNames(configSrcDir, 'configs/src directory')
		if (!configEntries.success) return configEntries
		for (const name of configEntries.value) {
			const match = /^vite\.([A-Za-z0-9_.-]+)\.config\.ts$/u.exec(name)
			const filePath = join(configSrcDir, name)
			const fileStat = lstatSync(filePath, { throwIfNoEntry: false })
			if (
				fileStat === undefined ||
				fileStat.isSymbolicLink() ||
				!fileStat.isFile() ||
				match?.[1] === undefined
			) {
				continue
			}
			const textBytes = readFileBytes(filePath, 'vite config')
			if (!textBytes.success) return textBytes
			if (textBytes.value.toString('utf8').includes('sheetProject(')) {
				faces.add(match[1])
				faces.add(`src:${match[1]}`)
			}
		}
	}
	return { success: true, value: faces }
}

/**
 * Checks whether walking a relative path progressively crosses a symlink before `resolve` collapses parent segments.
 *
 * @param baseDir - Canonical base directory where `target` originates.
 * @param target - Relative target path string.
 * @returns Failure message if any traversed segment is a symlink, or undefined when clean.
 */
export function findRelativeSegmentSymlink(baseDir: string, target: string): string | undefined {
	const initial: { readonly current: string; readonly error: string | undefined } = {
		current: baseDir,
		error: undefined,
	}
	const walked = normalizeSlashes(target)
		.split('/')
		.filter((segment) => segment !== '' && segment !== '.')
		.reduce((state, segment) => {
			if (state.error !== undefined) return state
			const stat = lstatSync(state.current, { throwIfNoEntry: false })
			if (stat !== undefined && stat.isSymbolicLink()) {
				return {
					...state,
					error: `configuration target ${quoteText(target)} crosses a symlink`,
				}
			}
			if (segment === '..') {
				return { ...state, current: dirname(state.current) }
			}
			const next = join(state.current, segment)
			const nextStat = lstatSync(next, { throwIfNoEntry: false })
			if (nextStat !== undefined && nextStat.isSymbolicLink()) {
				return {
					...state,
					error: `configuration target ${quoteText(target)} crosses a symlink`,
				}
			}
			return { ...state, current: next }
		}, initial)
	return walked.error
}

/**
 * Verifies that a configuration path or referenced target resolves strictly inside `root` without crossing symlinks.
 *
 * @param root - Canonical checkout root.
 * @param baseDir - Canonical directory relative to which `target` is resolved.
 * @param target - Candidate path or relative target.
 * @returns Canonical relative forward-slash path, or an error string when outside `root` or symlinked.
 */
export function validateConfigTargetContainment(
	root: string,
	baseDir: string,
	target: string,
): Outcome<string> {
	if (target === '') {
		return { success: false, error: 'configuration path target cannot be empty' }
	}
	if (!isAbsolute(target)) {
		const segmentLink = findRelativeSegmentSymlink(baseDir, target)
		if (segmentLink !== undefined) {
			return { success: false, error: segmentLink }
		}
	}
	const resolved = resolve(baseDir, target)
	const { canonical } = resolveCanonicalAncestor(resolved)
	if (!matchesContainedPath(root, resolved) || !matchesContainedPath(root, canonical)) {
		return {
			success: false,
			error: `configuration path ${quoteText(target)} resolves outside checkout root`,
		}
	}
	if (hasDescendantSymlink(root, resolved) || hasDescendantSymlink(root, canonical)) {
		return {
			success: false,
			error: `configuration path ${quoteText(target)} crosses a symlink`,
		}
	}
	return { success: true, value: normalizeSlashes(relative(root, canonical)) }
}

/**
 * Verifies that a configuration glob or path pattern stays contained inside `root` without symlinks or trailing parent traversal.
 *
 * @param root - Canonical checkout root.
 * @param baseDir - Canonical base directory where `pattern` is evaluated.
 * @param pattern - Glob pattern or path string from `include` or `paths`.
 * @returns True if contained without symlinks; error outcome otherwise.
 */
export function validateGlobContainment(
	root: string,
	baseDir: string,
	pattern: string,
): Outcome<true> {
	if (pattern === '') {
		return { success: false, error: 'configuration glob pattern cannot be empty' }
	}
	const stripped = pattern.startsWith('!') ? pattern.slice(1) : pattern
	if (stripped === '') {
		return { success: false, error: `configuration glob pattern ${quoteText(pattern)} is invalid` }
	}
	const normalized = normalizeSlashes(stripped)
	const segments = normalized.split('/').filter((segment) => segment !== '')
	const wildcardIndex = segments.findIndex((segment) => /[*?[\]{}]/u.test(segment))
	if (wildcardIndex === -1) {
		const contained = validateConfigTargetContainment(root, baseDir, stripped)
		return contained.success ? { success: true, value: true } : contained
	}
	const suffix = segments.slice(wildcardIndex)
	if (suffix.some((segment) => segment === '..' || /(?:^|[/{,])\.\.(?:[}/,]|$)/u.test(segment))) {
		return {
			success: false,
			error: `configuration glob ${quoteText(pattern)} contains parent traversal after wildcard`,
		}
	}
	const prefixSegments = segments.slice(0, wildcardIndex)
	const driveRoot = /^[A-Za-z]:$/u.test(prefixSegments[0] ?? '')
	const prefix =
		prefixSegments.length === 0
			? normalized.startsWith('/')
				? '/'
				: '.'
			: normalized.startsWith('/')
				? `/${prefixSegments.join('/')}`
				: driveRoot && prefixSegments.length === 1
					? `${prefixSegments[0]}/`
					: prefixSegments.join('/')
	const contained = validateConfigTargetContainment(root, baseDir, prefix)
	return contained.success ? { success: true, value: true } : contained
}

/**
 * Verifies that a workspace-relative configuration or project path stays strictly inside `root` without crossing a symlink.
 *
 * @param root - Canonical checkout root.
 * @param candidate - Path argument from a tool flag.
 * @returns Canonical relative forward-slash path, or an error string if outside `root` or symlinked.
 */
export function resolveContainedConfig(root: string, candidate: string): Outcome<string> {
	return validateConfigTargetContainment(root, root, candidate)
}

/**
 * Validates all `extends` targets inside a tsconfig JSON object recursively without leaving `root`.
 *
 * @param root - Canonical checkout root.
 * @param relConfig - Checkout-relative tsconfig path under inspection.
 * @param configDir - Directory of `relConfig`.
 * @param rawExtends - Raw `extends` property value from the parsed tsconfig.
 * @param depth - Current recursion depth.
 * @param visited - Set of ancestor config paths already visited along this branch.
 * @returns Collected extended config paths and inherited `baseUrl`, or fail-closed error outcome.
 */
export function validateTsconfigExtends(
	root: string,
	relConfig: string,
	configDir: string,
	rawExtends: unknown,
	depth: number,
	visited: ReadonlySet<string>,
): Outcome<TsconfigContainment> {
	if (rawExtends === undefined) {
		return { success: true, value: { configs: [], baseUrl: undefined } }
	}
	const targets =
		typeof rawExtends === 'string'
			? [rawExtends]
			: isStringArray(rawExtends)
				? rawExtends
				: undefined
	if (targets === undefined) {
		return {
			success: false,
			error: `tsconfig ${quoteText(relConfig)} declares an invalid extends field`,
		}
	}
	return targets.reduce<Outcome<TsconfigContainment>>(
		(acc, target) => {
			if (!acc.success) return acc
			if (!target.startsWith('.')) {
				return {
					success: false,
					error: `tsconfig ${quoteText(relConfig)} extends package ${quoteText(target)}`,
				}
			}
			const candidate =
				lstatSync(resolve(configDir, target), { throwIfNoEntry: false }) === undefined &&
				!target.endsWith('.json')
					? `${target}.json`
					: target
			const contained = validateConfigTargetContainment(root, configDir, candidate)
			if (!contained.success) return contained
			const nested = inspectTsconfigContainment(root, contained.value, depth + 1, visited)
			if (!nested.success) return nested
			return {
				success: true,
				value: {
					configs: [...acc.value.configs, ...nested.value.configs],
					baseUrl: nested.value.baseUrl ?? acc.value.baseUrl,
				},
			}
		},
		{ success: true, value: { configs: [], baseUrl: undefined } },
	)
}

/**
 * Validates `compilerOptions` path roots (`baseUrl`, `rootDir`, `rootDirs`, `typeRoots`, `paths`) inside `root`.
 *
 * @param root - Canonical checkout root.
 * @param relConfig - Checkout-relative tsconfig path under inspection.
 * @param configDir - Directory of `relConfig`.
 * @param rawOptions - Raw `compilerOptions` field from the parsed tsconfig.
 * @param inheritedBaseUrl - Resolved `baseUrl` inherited from `extends`, if any.
 * @returns Effective resolved `baseUrl` or fail-closed error outcome.
 */
export function validateTsconfigCompilerOptions(
	root: string,
	relConfig: string,
	configDir: string,
	rawOptions: unknown,
	inheritedBaseUrl: string | undefined,
): Outcome<string | undefined> {
	if (rawOptions === undefined) {
		return { success: true, value: inheritedBaseUrl }
	}
	if (!isRecord(rawOptions)) {
		return {
			success: false,
			error: `tsconfig ${quoteText(relConfig)} compilerOptions must be an object`,
		}
	}
	const ownBaseOutcome =
		rawOptions.baseUrl === undefined
			? ({ success: true, value: inheritedBaseUrl } as const)
			: typeof rawOptions.baseUrl !== 'string' || rawOptions.baseUrl === ''
				? ({
						success: false,
						error: `tsconfig ${quoteText(relConfig)} compilerOptions.baseUrl must be a string`,
					} as const)
				: validateConfigTargetContainment(root, configDir, rawOptions.baseUrl)
	if (!ownBaseOutcome.success) return ownBaseOutcome
	const effectiveBaseUrl =
		rawOptions.baseUrl !== undefined && typeof ownBaseOutcome.value === 'string'
			? join(root, ownBaseOutcome.value)
			: inheritedBaseUrl

	if (rawOptions.rootDir !== undefined) {
		if (typeof rawOptions.rootDir !== 'string' || rawOptions.rootDir === '') {
			return {
				success: false,
				error: `tsconfig ${quoteText(relConfig)} compilerOptions.rootDir must be a string`,
			}
		}
		const contained = validateConfigTargetContainment(root, configDir, rawOptions.rootDir)
		if (!contained.success) return contained
	}

	if (rawOptions.rootDirs !== undefined) {
		if (!isStringArray(rawOptions.rootDirs)) {
			return {
				success: false,
				error: `tsconfig ${quoteText(relConfig)} compilerOptions.rootDirs must be a string array`,
			}
		}
		for (const entry of rawOptions.rootDirs) {
			const contained = validateConfigTargetContainment(root, configDir, entry)
			if (!contained.success) return contained
		}
	}

	if (rawOptions.typeRoots !== undefined) {
		if (!isStringArray(rawOptions.typeRoots)) {
			return {
				success: false,
				error: `tsconfig ${quoteText(relConfig)} compilerOptions.typeRoots must be a string array`,
			}
		}
		for (const entry of rawOptions.typeRoots) {
			const contained = validateConfigTargetContainment(root, configDir, entry)
			if (!contained.success) return contained
		}
	}

	if (rawOptions.paths !== undefined) {
		if (!isRecord(rawOptions.paths)) {
			return {
				success: false,
				error: `tsconfig ${quoteText(relConfig)} compilerOptions.paths must be an object`,
			}
		}
		const pathsBase = effectiveBaseUrl ?? configDir
		for (const [, targets] of Object.entries(rawOptions.paths)) {
			if (!isStringArray(targets)) {
				return {
					success: false,
					error: `tsconfig ${quoteText(relConfig)} compilerOptions.paths entries must be string arrays`,
				}
			}
			for (const target of targets) {
				const contained = validateGlobContainment(root, pathsBase, target)
				if (!contained.success) return contained
			}
		}
	}

	return { success: true, value: effectiveBaseUrl }
}

/**
 * Validates `extends`, `references`, `include`, `files`, and `compilerOptions` containment inside a tsconfig file.
 *
 * @param root - Canonical checkout root.
 * @param relConfig - Checkout-relative tsconfig path.
 * @param depth - Recursion depth counter. Default: `0`.
 * @param visited - Set of ancestor config paths already visited along this branch. Default: `new Set()`.
 * @returns Validated config paths and inherited `baseUrl`, or fail-closed error outcome.
 */
export function inspectTsconfigContainment(
	root: string,
	relConfig: string,
	depth = 0,
	visited: ReadonlySet<string> = new Set(),
): Outcome<TsconfigContainment> {
	if (depth > MAX_SCRIPT_DEPTH) {
		return { success: false, error: 'tsconfig extends or references depth exceeded limit' }
	}
	if (visited.has(relConfig)) {
		return {
			success: false,
			error: `tsconfig ${quoteText(relConfig)} contains a circular extends or reference chain`,
		}
	}
	const full = join(root, relConfig)
	const stat = lstatSync(full, { throwIfNoEntry: false })
	if (stat === undefined || stat.isSymbolicLink() || !stat.isFile()) {
		return { success: false, error: `tsconfig ${quoteText(relConfig)} is missing or symlinked` }
	}
	const bytes = readFileBytes(full, 'tsconfig')
	if (!bytes.success) return bytes
	const parsed = parseJSON(bytes.value.toString('utf8'))
	if (!isRecord(parsed)) {
		return {
			success: false,
			error: `tsconfig ${quoteText(relConfig)} is unparseable or not a strict JSON object`,
		}
	}
	const nextVisited = new Set([...visited, relConfig])
	const configDir = dirname(full)
	const collected: string[] = [relConfig]

	const extOutcome = validateTsconfigExtends(
		root,
		relConfig,
		configDir,
		parsed.extends,
		depth,
		nextVisited,
	)
	if (!extOutcome.success) return extOutcome
	for (const nestedPath of extOutcome.value.configs) {
		collected.push(nestedPath)
	}

	if (parsed.references !== undefined) {
		if (!Array.isArray(parsed.references)) {
			return {
				success: false,
				error: `tsconfig ${quoteText(relConfig)} references must be an array`,
			}
		}
		for (const ref of parsed.references) {
			if (!isRecord(ref) || typeof ref.path !== 'string' || ref.path === '') {
				return {
					success: false,
					error: `tsconfig ${quoteText(relConfig)} declares an invalid project reference`,
				}
			}
			const contained = validateConfigTargetContainment(root, configDir, ref.path)
			if (!contained.success) return contained
			const refFull = join(root, contained.value)
			const refStat = lstatSync(refFull, { throwIfNoEntry: false })
			if (refStat === undefined || refStat.isSymbolicLink()) {
				return {
					success: false,
					error: `tsconfig ${quoteText(relConfig)} reference ${quoteText(ref.path)} is missing or symlinked`,
				}
			}
			const childRel = refStat.isDirectory()
				? normalizeSlashes(relative(root, join(refFull, 'tsconfig.json')))
				: contained.value
			const nested = inspectTsconfigContainment(root, childRel, depth + 1, nextVisited)
			if (!nested.success) return nested
			for (const nestedPath of nested.value.configs) {
				collected.push(nestedPath)
			}
		}
	}

	if (parsed.files !== undefined) {
		if (!isStringArray(parsed.files)) {
			return {
				success: false,
				error: `tsconfig ${quoteText(relConfig)} files must be a string array`,
			}
		}
		for (const fileEntry of parsed.files) {
			const contained = validateConfigTargetContainment(root, configDir, fileEntry)
			if (!contained.success) return contained
		}
	}

	if (parsed.include !== undefined) {
		if (!isStringArray(parsed.include)) {
			return {
				success: false,
				error: `tsconfig ${quoteText(relConfig)} include must be a string array`,
			}
		}
		for (const pattern of parsed.include) {
			const contained = validateGlobContainment(root, configDir, pattern)
			if (!contained.success) return contained
		}
	}

	const optionsOutcome = validateTsconfigCompilerOptions(
		root,
		relConfig,
		configDir,
		parsed.compilerOptions,
		extOutcome.value.baseUrl,
	)
	if (!optionsOutcome.success) return optionsOutcome

	return {
		success: true,
		value: {
			configs: [...new Set(collected)],
			baseUrl: optionsOutcome.value,
		},
	}
}

/**
 * Verifies that a tsconfig JSON file and every transitive config reference stay strictly contained inside `root`.
 *
 * @param root - Canonical checkout root.
 * @param relConfig - Checkout-relative tsconfig path.
 * @param depth - Recursion depth counter. Default: `0`.
 * @returns Collected config paths when safe, or fail-closed error outcome.
 */
export function checkTsconfigContainment(
	root: string,
	relConfig: string,
	depth = 0,
): Outcome<readonly string[]> {
	const inspected = inspectTsconfigContainment(root, relConfig, depth)
	return inspected.success ? { success: true, value: inspected.value.configs } : inspected
}

/**
 * Checks whether `.oxlintrc.json` parses strictly as JSON and loads `extends` and `jsPlugins` strictly inside `root` without symlinks.
 *
 * @param root - Canonical checkout root.
 * @param relConfig - Checkout-relative Oxlint config path.
 * @param depth - Recursion depth counter. Default: `0`.
 * @param visited - Set of ancestor config paths already visited along this branch. Default: `new Set()`.
 * @returns Collected config and plugin paths when contained, or fail-closed error outcome.
 */
export function checkOxlintContainment(
	root: string,
	relConfig: string,
	depth = 0,
	visited: ReadonlySet<string> = new Set(),
): Outcome<readonly string[]> {
	if (depth > MAX_SCRIPT_DEPTH) {
		return { success: false, error: 'oxlint extends depth exceeded limit' }
	}
	if (visited.has(relConfig)) {
		return {
			success: false,
			error: `oxlint configuration ${quoteText(relConfig)} contains a circular extends chain`,
		}
	}
	const full = join(root, relConfig)
	const stat = lstatSync(full, { throwIfNoEntry: false })
	if (stat === undefined || stat.isSymbolicLink() || !stat.isFile()) {
		return {
			success: false,
			error: `oxlint configuration ${quoteText(relConfig)} is missing, symlinked, or not a file`,
		}
	}
	const bytes = readFileBytes(full, 'oxlint configuration')
	if (!bytes.success) return bytes
	const parsed = parseJSON(bytes.value.toString('utf8'))
	if (!isRecord(parsed)) {
		return {
			success: false,
			error: `oxlint configuration ${quoteText(relConfig)} is unparseable or not a strict JSON object`,
		}
	}
	const nextVisited = new Set([...visited, relConfig])
	const configDir = dirname(full)
	const collected: string[] = [relConfig]

	if (parsed.extends !== undefined) {
		if (!isStringArray(parsed.extends)) {
			return {
				success: false,
				error: `oxlint configuration ${quoteText(relConfig)} extends must be a string array`,
			}
		}
		for (const target of parsed.extends) {
			if (!target.startsWith('.')) {
				return {
					success: false,
					error: `oxlint configuration ${quoteText(relConfig)} extends non-local target ${quoteText(target)}`,
				}
			}
			const contained = validateConfigTargetContainment(root, configDir, target)
			if (!contained.success) return contained
			const nested = checkOxlintContainment(root, contained.value, depth + 1, nextVisited)
			if (!nested.success) return nested
			for (const nestedPath of nested.value) {
				collected.push(nestedPath)
			}
		}
	}

	if (parsed.jsPlugins !== undefined) {
		if (!Array.isArray(parsed.jsPlugins)) {
			return {
				success: false,
				error: `oxlint configuration ${quoteText(relConfig)} jsPlugins must be an array`,
			}
		}
		for (const plugin of parsed.jsPlugins) {
			const spec =
				typeof plugin === 'string'
					? plugin
					: isRecord(plugin) && typeof plugin.specifier === 'string'
						? plugin.specifier
						: undefined
			if (spec === undefined || !spec.startsWith('.')) {
				return {
					success: false,
					error: 'oxlint plugin specifier resolves outside checkout',
				}
			}
			const contained = validateConfigTargetContainment(root, configDir, spec)
			if (!contained.success) return contained
			const pluginFull = join(root, contained.value)
			const pluginStat = lstatSync(pluginFull, { throwIfNoEntry: false })
			if (pluginStat === undefined || pluginStat.isSymbolicLink() || !pluginStat.isFile()) {
				return {
					success: false,
					error: `oxlint plugin ${quoteText(spec)} is missing or symlinked`,
				}
			}
			collected.push(contained.value)
		}
	}
	return { success: true, value: [...new Set(collected)] }
}

/**
 * Verifies that an `.oxfmtrc.json` file exists, is not symlinked, and parses strictly as JSON.
 *
 * @param root - Canonical checkout root.
 * @param relConfig - Checkout-relative Oxfmt config path.
 * @returns Collected config path array when valid, or fail-closed error outcome.
 */
export function checkOxfmtContainment(root: string, relConfig: string): Outcome<readonly string[]> {
	const full = join(root, relConfig)
	const stat = lstatSync(full, { throwIfNoEntry: false })
	if (stat === undefined || stat.isSymbolicLink() || !stat.isFile()) {
		return {
			success: false,
			error: `oxfmt configuration ${quoteText(relConfig)} is missing, symlinked, or not a file`,
		}
	}
	const bytes = readFileBytes(full, 'oxfmt configuration')
	if (!bytes.success) return bytes
	const parsed = parseJSON(bytes.value.toString('utf8'))
	if (!isRecord(parsed)) {
		return {
			success: false,
			error: `oxfmt configuration ${quoteText(relConfig)} is unparseable or not a strict JSON object`,
		}
	}
	return { success: true, value: [relConfig] }
}

/**
 * Scans tool command-line arguments purely against allowlisted switches, value flags, and target rules.
 *
 * @param toolLabel - Tool identifier for failure messages.
 * @param args - Arguments following the tool binary.
 * @param spec - Allowlist specification for switches, value flags, `.` targets, and partial flags.
 * @param startIndex - Initial index offset before scanning (for example `1` after `'run'`). Default: `0`.
 * @returns Immutable scan result holding parsed flags or the first failure reason.
 */
export function scanToolFlags(
	toolLabel: string,
	args: readonly string[],
	spec: ToolFlagSpec,
	startIndex = 0,
): ToolFlagScan {
	const initial: ToolFlagScan = {
		switches: new Set(),
		values: new Map(),
		dotCount: 0,
		skipIndex: startIndex - 1,
		problem: undefined,
	}
	return args.reduce<ToolFlagScan>((state, token, index) => {
		if (state.problem !== undefined || index <= state.skipIndex) {
			return state
		}
		if (spec.switches.has(token)) {
			return { ...state, switches: new Set([...state.switches, token]) }
		}
		if (spec.allowDot && token === '.') {
			if (state.dotCount > 0) {
				return { ...state, problem: `${toolLabel} passes multiple targets` }
			}
			return { ...state, dotCount: state.dotCount + 1 }
		}
		const eq = token.indexOf('=')
		const flagName = eq === -1 ? token : token.slice(0, eq)
		const canonicalFlag = Object.hasOwn(spec.valueFlags, flagName)
			? spec.valueFlags[flagName]
			: undefined
		if (canonicalFlag !== undefined && (eq === -1 || eq > 0)) {
			const val = eq === -1 ? args[index + 1] : token.slice(eq + 1)
			if (val === undefined || val === '' || state.values.has(canonicalFlag)) {
				return {
					...state,
					problem: `malformed or repeated ${canonicalFlag} flag on ${toolLabel}`,
				}
			}
			return {
				...state,
				skipIndex: eq === -1 ? index + 1 : state.skipIndex,
				values: new Map([...state.values, [canonicalFlag, val]]),
			}
		}
		if (spec.partialFlags?.has(flagName) === true) {
			return {
				...state,
				problem: `partial filter or mode flag ${quoteText(flagName)} is excluded from caching`,
			}
		}
		return {
			...state,
			problem: `unsupported ${toolLabel} argument ${quoteText(token)}`,
		}
	}, initial)
}

/**
 * Classifies one expanded leaf segment against the strict cacheable gate allowlist.
 *
 * @param leaf - Expanded leaf segment.
 * @param root - Verified canonical checkout root, or undefined outside git.
 * @returns Cacheable classification with scope and canonical vector, or uncacheable fallback.
 */
export function classifyLeafSegment(
	leaf: LeafSegment,
	root: string | undefined,
): SegmentClassification {
	if (leaf.preexcluded !== undefined) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: leaf.preexcluded,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	if (root === undefined) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: 'working directory is outside a git repository',
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const [tool, ...args] = leaf.canonical
	if (tool === 'oxfmt') {
		return classifyOxfmt(leaf, args, root)
	}
	if (tool === 'oxlint') {
		return classifyOxlint(leaf, args, root)
	}
	if (tool === 'tsc' || tool === 'vue-tsc') {
		return classifyTsc(leaf, tool, args, root)
	}
	if (tool === 'node') {
		return classifyNodeGuides(leaf, args)
	}
	if (tool === 'vitest') {
		return classifyVitest(leaf, args, root)
	}
	return {
		cacheable: false,
		gate: leaf.gate,
		reason: `command ${quoteText(tool ?? '')} is outside the cacheable gate allowlist`,
		exec: leaf.exec,
		script: leaf.script,
	}
}

/**
 * Validates an `oxfmt` command against the cacheable allowlist.
 *
 * @param leaf - Leaf metadata.
 * @param args - Arguments after `oxfmt`.
 * @param root - Canonical checkout root.
 * @returns Cacheable `'whole'` classification or uncacheable fallback.
 */
export function classifyOxfmt(
	leaf: LeafSegment,
	args: readonly string[],
	root: string,
): SegmentClassification {
	const scan = scanToolFlags('oxfmt', args, {
		switches: new Set(['--check']),
		valueFlags: { '--config': '--config' },
		allowDot: true,
	})
	const problem =
		scan.problem ??
		(!scan.switches.has('--check') || scan.dotCount === 0 ? 'oxfmt requires --check .' : undefined)
	if (problem !== undefined) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: problem,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const configPath = scan.values.get('--config') ?? '.oxfmtrc.json'
	const contained = resolveContainedConfig(root, configPath)
	if (!contained.success) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: contained.error,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const configCheck = checkOxfmtContainment(root, contained.value)
	if (!configCheck.success) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: configCheck.error,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	return {
		cacheable: true,
		gate: leaf.gate,
		scope: 'whole',
		output: 'unused',
		canonical: ['oxfmt', '--config', contained.value, '--check', '.'],
		exec: leaf.exec,
		script: leaf.script,
		configs: configCheck.value,
	}
}

/**
 * Validates an `oxlint` command against the cacheable allowlist.
 *
 * @param leaf - Leaf metadata.
 * @param args - Arguments after `oxlint`.
 * @param root - Canonical checkout root.
 * @returns Cacheable `'whole'` classification or uncacheable fallback.
 */
export function classifyOxlint(
	leaf: LeafSegment,
	args: readonly string[],
	root: string,
): SegmentClassification {
	const scan = scanToolFlags('oxlint', args, {
		switches: new Set(['--deny-warnings']),
		valueFlags: { '--config': '--config' },
		allowDot: true,
	})
	const problem =
		scan.problem ??
		(!scan.switches.has('--deny-warnings') || scan.dotCount === 0
			? 'oxlint requires --deny-warnings .'
			: undefined)
	if (problem !== undefined) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: problem,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const configPath = scan.values.get('--config') ?? '.oxlintrc.json'
	const contained = resolveContainedConfig(root, configPath)
	if (!contained.success) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: contained.error,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const pluginCheck = checkOxlintContainment(root, contained.value)
	if (!pluginCheck.success) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: pluginCheck.error,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	return {
		cacheable: true,
		gate: leaf.gate,
		scope: 'whole',
		output: 'unused',
		canonical: ['oxlint', '--config', contained.value, '--deny-warnings', '.'],
		exec: leaf.exec,
		script: leaf.script,
		configs: pluginCheck.value,
	}
}

/**
 * Validates a `tsc` or `vue-tsc` type-check command against the cacheable allowlist.
 *
 * @param leaf - Leaf metadata.
 * @param tool - `'tsc'` or `'vue-tsc'`.
 * @param args - Arguments after the compiler binary.
 * @param root - Canonical checkout root.
 * @returns Cacheable `'skills'` or `'code'` classification, or uncacheable fallback.
 */
export function classifyTsc(
	leaf: LeafSegment,
	tool: 'tsc' | 'vue-tsc',
	args: readonly string[],
	root: string,
): SegmentClassification {
	const scan = scanToolFlags(tool, args, {
		switches: new Set(['--noEmit']),
		valueFlags: { '--project': '--project', '-p': '--project' },
		allowDot: false,
	})
	const projectValue = scan.values.get('--project')
	const problem =
		scan.problem ??
		(!scan.switches.has('--noEmit') || projectValue === undefined
			? `${tool} requires --noEmit and --project <tsconfig>`
			: undefined)
	if (problem !== undefined || projectValue === undefined) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: problem ?? `${tool} requires --noEmit and --project <tsconfig>`,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const contained = resolveContainedConfig(root, projectValue)
	if (!contained.success) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: contained.error,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const tsconfigCheck = checkTsconfigContainment(root, contained.value)
	if (!tsconfigCheck.success) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: tsconfigCheck.error,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const scope: GateScope =
		contained.value === 'configs/agents/tsconfig.skills.json' ? 'skills' : 'code'
	return {
		cacheable: true,
		gate: leaf.gate,
		scope,
		output: 'unused',
		canonical: [tool, '--noEmit', '--project', contained.value],
		exec: leaf.exec,
		script: leaf.script,
		configs: tsconfigCheck.value,
	}
}

/**
 * Validates `node [--experimental-strip-types] tests/guides.test.ts` against the allowlist.
 *
 * @param leaf - Leaf metadata.
 * @param args - Arguments after `node`.
 * @returns Cacheable `'whole'` classification with `dist` output closure, or uncacheable fallback.
 */
export function classifyNodeGuides(
	leaf: LeafSegment,
	args: readonly string[],
): SegmentClassification {
	const strip = args[0] === '--experimental-strip-types'
	const remaining = strip ? args.slice(1) : args
	if (
		remaining.length !== 1 ||
		remaining[0] === undefined ||
		normalizeSlashes(remaining[0]).replace(/^\.\//u, '') !== 'tests/guides.test.ts'
	) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason:
				'node command outside node [--experimental-strip-types] tests/guides.test.ts is uncacheable',
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	return {
		cacheable: true,
		gate: leaf.gate,
		scope: 'whole',
		output: 'dist',
		canonical: strip
			? ['node', '--experimental-strip-types', 'tests/guides.test.ts']
			: ['node', 'tests/guides.test.ts'],
		exec: leaf.exec,
		script: leaf.script,
		configs: [],
	}
}

/**
 * Validates a `vitest run` command against the allowlist and fail-closed project exclusions.
 *
 * @param leaf - Leaf metadata.
 * @param args - Arguments after `vitest`.
 * @param root - Canonical checkout root.
 * @returns Cacheable `'whole'` classification with `dist` output closure, or uncacheable fallback.
 */
export function classifyVitest(
	leaf: LeafSegment,
	args: readonly string[],
	root: string,
): SegmentClassification {
	if (args[0] !== 'run') {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: `vitest verb ${quoteText(args[0] ?? '')} is uncacheable; only run is admitted`,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const scan = scanToolFlags(
		'vitest',
		args,
		{
			switches: new Set(['--no-cache']),
			valueFlags: { '--config': '--config', '--project': '--project' },
			allowDot: false,
			partialFlags: VITEST_PARTIAL_FLAGS,
		},
		1,
	)
	if (scan.problem !== undefined) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: scan.problem,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const configValue = scan.values.get('--config')
	const project = scan.values.get('--project')
	if (configValue === undefined || project === undefined) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: 'vitest run requires --config vite.config.ts and --project <project>',
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const contained = resolveContainedConfig(root, configValue)
	if (!contained.success || contained.value !== 'vite.config.ts') {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: `vitest config ${quoteText(configValue)} must be vite.config.ts`,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	if (!SAFE_VITEST_PROJECT_PATTERN.test(project)) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: `vitest project ${quoteText(project)} uses disallowed wildcard or instance syntax`,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const sheetFaces = collectSheetFaces(root)
	if (!sheetFaces.success) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: sheetFaces.error,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	const projectSegments = project.toLowerCase().split(':')
	if (
		projectSegments.some((segment) => EXCLUDED_SEGMENTS.has(segment)) ||
		sheetFaces.value.has(project)
	) {
		return {
			cacheable: false,
			gate: leaf.gate,
			reason: `vitest project ${quoteText(project)} is unconditionally excluded`,
			exec: leaf.exec,
			script: leaf.script,
		}
	}
	return {
		cacheable: true,
		gate: leaf.gate,
		scope: 'whole',
		output: 'dist',
		canonical: [
			'vitest',
			'run',
			'--config',
			'vite.config.ts',
			...(scan.switches.has('--no-cache') ? ['--no-cache'] : []),
			'--project',
			project,
		],
		exec: leaf.exec,
		script: leaf.script,
		configs: [contained.value],
	}
}

/**
 * Checks whether an environment variable name affects command behavior under `digests.environment`.
 *
 * @param name - Raw environment key.
 * @param platform - Host platform identifier.
 * @returns True if included; false otherwise.
 */
export function isBehaviorEnvKey(name: string, platform: NodeJS.Platform): boolean {
	const upper = name.toUpperCase()
	if (
		upper === 'ORKESTREL_PROGRESS_FILE' ||
		upper === 'ORKESTREL_RECEIPT_CACHE' ||
		upper === 'ORKESTREL_BOARD_ROOT' ||
		upper === 'ORKESTREL_SESSION' ||
		upper === 'ORKESTREL_ROLE' ||
		upper === 'ORKESTREL_SUBAGENT' ||
		upper === 'ORKESTREL_LANE'
	) {
		return false
	}
	if (upper.startsWith('NPM_CONFIG_')) return true
	if (platform === 'win32') {
		return (
			BEHAVIOR_ENV_KEYS.has(upper) || upper.startsWith('VITEST_') || upper.startsWith('ORKESTREL_')
		)
	}
	return BEHAVIOR_ENV_KEYS.has(name) || name.startsWith('VITEST_') || name.startsWith('ORKESTREL_')
}

/**
 * Computes the SHA-256 digest of all behavior-affecting environment variables.
 *
 * @param env - Process environment mapping. Default: `process.env`.
 * @param platform - Host platform identifier. Default: `process.platform`.
 * @returns 64-character lowercase SHA-256 hex digest.
 */
export function computeEnvironmentDigest(
	env: Readonly<Record<string, string | undefined>> = process.env,
	platform: NodeJS.Platform = process.platform,
): string {
	const entries = new Map<string, string>()
	for (const [key, value] of Object.entries(env)) {
		if (value === undefined || !isBehaviorEnvKey(key, platform)) continue
		const folded =
			platform === 'win32' || key.toUpperCase().startsWith('NPM_CONFIG_') ? key.toUpperCase() : key
		entries.set(folded, value)
	}
	const sorted = [...entries.entries()].toSorted((left, right) =>
		compareByteOrder(left[0], right[0]),
	)
	const hash = createHash('sha256')
	for (const [key, value] of sorted) {
		hash.update(`${key}\0${value}\0`)
	}
	return hash.digest('hex')
}

/**
 * Computes the SHA-256 digest of one canonical command, gate label, and script body.
 *
 * @param gate - Gate label.
 * @param canonical - Canonical command vector.
 * @param script - Expanded manifest script text, or undefined for direct commands.
 * @returns 64-character lowercase SHA-256 hex digest.
 */
export function computeCommandDigest(
	gate: string,
	canonical: readonly string[],
	script: string | undefined,
): string {
	const hash = createHash('sha256')
	hash.update(`${gate}\0`)
	hash.update(`${JSON.stringify(canonical)}\0`)
	hash.update(`${script ?? ''}\0`)
	return hash.digest('hex')
}

/**
 * Collects git-known tracked and non-ignored untracked entries alongside staged index modes.
 *
 * @param root - Verified canonical checkout root.
 * @returns Byte-sorted entry paths and index mode lookup, or fail-closed error.
 */
export function readGitIndex(root: string): Outcome<GitIndex> {
	const filesRun = runGit(root, ['ls-files', '--cached', '--others', '--exclude-standard', '-z'])
	if (filesRun.status !== 0) {
		return { success: false, error: `git ls-files failed: ${filesRun.stderr.trim()}` }
	}
	const stageRun = runGit(root, ['ls-files', '--stage', '-z'])
	if (stageRun.status !== 0) {
		return { success: false, error: `git ls-files --stage failed: ${stageRun.stderr.trim()}` }
	}
	const dirRun = runGit(root, ['ls-files', '--others', '--directory', '--exclude-standard', '-z'])
	if (dirRun.status !== 0) {
		return {
			success: false,
			error: `git ls-files --others --directory failed: ${dirRun.stderr.trim()}`,
		}
	}
	const entries = [...new Set(filesRun.stdout.split('\0').filter((path) => path !== ''))].toSorted(
		compareByteOrder,
	)
	const untrackedDirectories = [
		...new Set(
			dirRun.stdout
				.split('\0')
				.filter((path) => path.endsWith('/'))
				.map((path) => path.slice(0, -1))
				.filter((path) => path !== ''),
		),
	].toSorted(compareByteOrder)
	const modes = new Map<string, string>()
	for (const record of stageRun.stdout.split('\0')) {
		if (record === '') continue
		const tab = record.indexOf('\t')
		if (tab === -1) continue
		const mode = record.slice(0, record.indexOf(' '))
		const path = record.slice(tab + 1)
		if (mode !== '' && path !== '') modes.set(path, mode)
	}
	return { success: true, value: { entries, untrackedDirectories, modes } }
}

/**
 * Selects whether a repository-relative path belongs to `'whole'`, `'code'`, or `'skills'`.
 *
 * @param relPath - Forward-slash repository-relative path.
 * @param scope - Target partition scope.
 * @returns True if the path enters the partition hash; false otherwise.
 */
export function matchesScopeEntry(relPath: string, scope: GateScope): boolean {
	if (scope === 'whole') return true
	if (scope === 'skills') {
		return (
			relPath === 'tsconfig.json' ||
			relPath === 'configs/agents/tsconfig.skills.json' ||
			/^\.agents\/skills\/[^/]+\/scripts\/[^/]+\.ts$/u.test(relPath)
		)
	}
	const lower = relPath.toLowerCase()
	if (lower === 'readme.md' || lower === 'roadmap.md') return false
	if (lower.startsWith('.orkestrel/') && lower.endsWith('.md')) return false
	if (lower.startsWith('guides/') && lower.endsWith('.md')) return false
	if (lower.startsWith('showcase/') && lower.endsWith('.html')) return false
	return true
}

/**
 * Checks whether every intermediate directory component under `root` for `relPath` is a non-symlink directory.
 *
 * @param root - Canonical checkout root.
 * @param relPath - Forward-slash file path under `root`.
 * @param verifiedDirectories - Per-call memo of already verified directory prefixes.
 * @returns Error reason when a symlink or invalid directory is encountered; undefined when clean.
 */
export function verifyIntermediateDirectories(
	root: string,
	relPath: string,
	verifiedDirectories: Set<string>,
): string | undefined {
	const parts = relPath.split('/')
	for (let index = 0; index < parts.length - 1; index += 1) {
		const dirRel = parts.slice(0, index + 1).join('/')
		if (verifiedDirectories.has(dirRel)) continue
		const stat = lstatSync(join(root, dirRel), { throwIfNoEntry: false })
		if (stat === undefined) return undefined
		if (stat.isSymbolicLink()) {
			return `symlink or junction at intermediate directory ${quoteText(dirRel)}`
		}
		if (!stat.isDirectory()) {
			return `expected directory at ${quoteText(dirRel)}`
		}
		verifiedDirectories.add(dirRel)
	}
	return undefined
}

/**
 * Scans an untracked workspace directory recursively for symlinks or junctions, failing closed if found.
 *
 * @param root - Canonical checkout root.
 * @param relDir - Relative directory path without trailing slash.
 * @param verifiedDirectories - Per-call memo of already verified directory prefixes.
 * @param depth - Recursion depth counter bounded by {@link MAX_DIRECTORY_DEPTH}. Default: `0`.
 * @returns Clean outcome or fail-closed error outcome when a symlink, junction, or unreadable directory is encountered.
 */
export function scanUntrackedDirectorySymlinks(
	root: string,
	relDir: string,
	verifiedDirectories: Set<string>,
	depth = 0,
): Outcome<true> {
	if (depth > MAX_DIRECTORY_DEPTH) {
		return {
			success: false,
			error: `untracked directory depth exceeded limit at ${quoteText(relDir)}`,
		}
	}
	if (verifiedDirectories.has(relDir)) return { success: true, value: true }
	const parentProblem = verifyIntermediateDirectories(root, `${relDir}/_`, verifiedDirectories)
	if (parentProblem !== undefined) {
		return { success: false, error: parentProblem }
	}
	const fullDir = join(root, relDir)
	const stat = lstatSync(fullDir, { throwIfNoEntry: false })
	if (stat === undefined) return { success: true, value: true }
	if (stat.isSymbolicLink()) {
		return {
			success: false,
			error: `symlink or junction at workspace directory ${quoteText(relDir)}`,
		}
	}
	if (!stat.isDirectory()) return { success: true, value: true }
	verifiedDirectories.add(relDir)
	const childrenResult = readDirectoryNames(fullDir, 'workspace directory')
	if (!childrenResult.success) return childrenResult
	for (const childName of childrenResult.value) {
		const childRel = `${relDir}/${childName}`
		const childStat = lstatSync(join(fullDir, childName), { throwIfNoEntry: false })
		if (childStat === undefined) continue
		if (childStat.isSymbolicLink()) {
			return {
				success: false,
				error: `symlink or junction at workspace entry ${quoteText(childRel)}`,
			}
		}
		if (childStat.isDirectory()) {
			const nested = scanUntrackedDirectorySymlinks(root, childRel, verifiedDirectories, depth + 1)
			if (!nested.success) return nested
		}
	}
	return { success: true, value: true }
}

/**
 * Hashes the selected git-known partition into `digests.tree`, failing closed on repo-wide symlinks or submodules.
 *
 * @param root - Canonical checkout root.
 * @param scope - Partition scope (`whole`, `code`, or `skills`).
 * @param index - Git index entries and staged modes.
 * @returns Tree digest and hashed entry count, or fail-closed error reason.
 */
export function computeTreeDigest(
	root: string,
	scope: GateScope,
	index: GitIndex,
): Outcome<DigestResult> {
	const verifiedDirectories = new Set<string>()
	for (const untrackedDirectory of index.untrackedDirectories) {
		const dirOutcome = scanUntrackedDirectorySymlinks(root, untrackedDirectory, verifiedDirectories)
		if (!dirOutcome.success) return dirOutcome
	}
	for (const relPath of index.entries) {
		const mode = index.modes.get(relPath)
		if (mode === '160000') {
			return { success: false, error: `gitlink submodule ${quoteText(relPath)} is uncacheable` }
		}
		if (mode === '120000') {
			return { success: false, error: `git symlink ${quoteText(relPath)} is uncacheable` }
		}
		const dirProblem = verifyIntermediateDirectories(root, relPath, verifiedDirectories)
		if (dirProblem !== undefined) {
			return { success: false, error: dirProblem }
		}
		const stat = lstatSync(join(root, relPath), { throwIfNoEntry: false })
		if (stat !== undefined && stat.isSymbolicLink()) {
			return { success: false, error: `symlinked entry ${quoteText(relPath)} is uncacheable` }
		}
	}
	const hash = createHash('sha256')
	const selected = index.entries.filter((relPath) => matchesScopeEntry(relPath, scope))
	for (const relPath of selected) {
		const fullPath = join(root, relPath)
		const stat = lstatSync(fullPath, { throwIfNoEntry: false })
		if (stat === undefined) {
			hash.update(`${relPath}\0deleted\0`)
			continue
		}
		if (!stat.isFile()) {
			return {
				success: false,
				error: `non-regular tree entry ${quoteText(relPath)} is uncacheable`,
			}
		}
		const bytes = readFileBytes(fullPath, 'workspace file')
		if (!bytes.success) return bytes
		hash.update(`${relPath}\0file\0${String(bytes.value.length)}\0`)
		hash.update(bytes.value)
		hash.update('\0')
	}
	return { success: true, value: { digest: hash.digest('hex'), count: selected.length } }
}

/**
 * Hashes installed dependency metadata and `@orkestrel/*` package bytes, closing Probe A3 and junction links.
 *
 * @param root - Canonical checkout root.
 * @returns Dependency digest and hashed entry count, or fail-closed reason.
 */
export function computeDependencyDigest(root: string): Outcome<DigestResult> {
	const hash = createHash('sha256')

	const manifestPath = join(root, 'package.json')
	const manifestStat = lstatSync(manifestPath, { throwIfNoEntry: false })
	if (manifestStat === undefined || manifestStat.isSymbolicLink() || !manifestStat.isFile()) {
		return { success: false, error: 'package.json is missing or symlinked' }
	}
	const manifestBytes = readFileBytes(manifestPath, 'package.json')
	if (!manifestBytes.success) return manifestBytes
	hash.update(`package.json\0file\0${String(manifestBytes.value.length)}\0`)
	hash.update(manifestBytes.value)
	hash.update('\0')

	const rootLockPath = join(root, 'package-lock.json')
	const rootLockStat = lstatSync(rootLockPath, { throwIfNoEntry: false })
	const rootLockCount = rootLockStat !== undefined ? 1 : 0
	if (rootLockStat !== undefined) {
		if (rootLockStat.isSymbolicLink() || !rootLockStat.isFile()) {
			return { success: false, error: 'package-lock.json is symlinked or not a file' }
		}
		const rootLockBytes = readFileBytes(rootLockPath, 'package-lock.json')
		if (!rootLockBytes.success) return rootLockBytes
		hash.update(`package-lock.json\0file\0${String(rootLockBytes.value.length)}\0`)
		hash.update(rootLockBytes.value)
		hash.update('\0')
	} else {
		hash.update('package-lock.json\0absent\0')
	}

	const nodeModulesStat = lstatSync(join(root, 'node_modules'), { throwIfNoEntry: false })
	if (
		nodeModulesStat === undefined ||
		nodeModulesStat.isSymbolicLink() ||
		!nodeModulesStat.isDirectory()
	) {
		return { success: false, error: 'node_modules directory is missing or symlinked' }
	}

	const hiddenLockPath = join(root, 'node_modules', '.package-lock.json')
	const hiddenLockStat = lstatSync(hiddenLockPath, { throwIfNoEntry: false })
	if (hiddenLockStat === undefined || hiddenLockStat.isSymbolicLink() || !hiddenLockStat.isFile()) {
		return {
			success: false,
			error: 'required node_modules/.package-lock.json is missing or symlinked',
		}
	}
	const hiddenLockBytes = readFileBytes(hiddenLockPath, 'node_modules/.package-lock.json')
	if (!hiddenLockBytes.success) return hiddenLockBytes
	const hiddenLockParsed = parseJSON(hiddenLockBytes.value.toString('utf8'))
	if (!isRecord(hiddenLockParsed) || !isRecord(hiddenLockParsed.packages)) {
		return { success: false, error: 'node_modules/.package-lock.json is unparseable' }
	}
	for (const [pkgKey, pkgMeta] of Object.entries(hiddenLockParsed.packages)) {
		if (!isRecord(pkgMeta)) {
			return {
				success: false,
				error: `node_modules/.package-lock.json entry ${quoteText(pkgKey)} is malformed`,
			}
		}
		if (pkgMeta.link === true) {
			return {
				success: false,
				error: `linked dependency in node_modules/.package-lock.json: ${quoteText(pkgKey)}`,
			}
		}
		if (typeof pkgMeta.resolved === 'string' && pkgMeta.resolved.startsWith('file:')) {
			return {
				success: false,
				error: `file: dependency in node_modules/.package-lock.json: ${quoteText(pkgKey)}`,
			}
		}
	}
	hash.update(`node_modules/.package-lock.json\0file\0${String(hiddenLockBytes.value.length)}\0`)
	hash.update(hiddenLockBytes.value)
	hash.update('\0')

	const pinsSegments = ['tmp', 'tarballs', 'pins.json']
	for (let index = 0; index < pinsSegments.length; index += 1) {
		const current = join(root, ...pinsSegments.slice(0, index + 1))
		const stat = lstatSync(current, { throwIfNoEntry: false })
		if (stat === undefined) break
		if (stat.isSymbolicLink()) {
			return {
				success: false,
				error: `symlink at ${quoteText(pinsSegments.slice(0, index + 1).join('/'))}`,
			}
		}
	}
	const pinsPath = join(root, ...pinsSegments)
	const pinsStat = lstatSync(pinsPath, { throwIfNoEntry: false })
	const pinsCount = pinsStat !== undefined ? 1 : 0
	if (pinsStat !== undefined) {
		if (!pinsStat.isFile()) {
			return { success: false, error: 'tmp/tarballs/pins.json exists and is not a file' }
		}
		const pinsBytes = readFileBytes(pinsPath, 'tmp/tarballs/pins.json')
		if (!pinsBytes.success) return pinsBytes
		hash.update(`tmp/tarballs/pins.json\0file\0${String(pinsBytes.value.length)}\0`)
		hash.update(pinsBytes.value)
		hash.update('\0')
	} else {
		hash.update('tmp/tarballs/pins.json\0absent\0')
	}

	const scopeDir = join(root, 'node_modules', '@orkestrel')
	const scopeStat = lstatSync(scopeDir, { throwIfNoEntry: false })
	if (scopeStat !== undefined) {
		if (scopeStat.isSymbolicLink() || !scopeStat.isDirectory()) {
			return { success: false, error: 'node_modules/@orkestrel is symlinked or not a directory' }
		}
		const pkgNamesResult = readDirectoryNames(scopeDir, 'node_modules/@orkestrel')
		if (!pkgNamesResult.success) return pkgNamesResult
		const pkgOutcome = pkgNamesResult.value.reduce<Outcome<number>>(
			(acc, pkgName) => {
				if (!acc.success) return acc
				const pkgRel = `node_modules/@orkestrel/${pkgName}`
				const pkgAbs = join(scopeDir, pkgName)
				const pkgStat = lstatSync(pkgAbs, { throwIfNoEntry: false })
				if (pkgStat === undefined) return acc
				if (pkgStat.isSymbolicLink()) {
					return {
						success: false,
						error: `symlink or junction at installed package ${quoteText(pkgRel)}`,
					}
				}
				if (!pkgStat.isDirectory()) {
					return {
						success: false,
						error: `non-directory entry under ${quoteText(pkgRel)}`,
					}
				}
				const walk = hashDirectoryTree(pkgAbs, pkgRel, hash, true)
				return walk.success ? { success: true, value: acc.value + walk.value } : walk
			},
			{ success: true, value: 0 },
		)
		if (!pkgOutcome.success) return pkgOutcome
		return {
			success: true,
			value: {
				digest: hash.digest('hex'),
				count: 2 + rootLockCount + pinsCount + pkgOutcome.value,
			},
		}
	}
	return {
		success: true,
		value: {
			digest: hash.digest('hex'),
			count: 2 + rootLockCount + pinsCount,
		},
	}
}

/**
 * Hashes sorted files recursively inside `absDir` into `hash`, failing closed on any symlink.
 *
 * @param absDir - Absolute directory path.
 * @param relPrefix - Forward-slash label prefix for hashed entries.
 * @param hash - Active SHA-256 hash stream.
 * @param skipNodeModules - If `true`, skips nested `node_modules` directories; if `false`, hashes all nested directories.
 * @param depth - Recursion depth counter bounded by {@link MAX_DIRECTORY_DEPTH}. Default: `0`.
 * @returns Number of hashed files, or fail-closed error reason.
 */
export function hashDirectoryTree(
	absDir: string,
	relPrefix: string,
	hash: ReturnType<typeof createHash>,
	skipNodeModules: boolean,
	depth = 0,
): Outcome<number> {
	if (depth > MAX_DIRECTORY_DEPTH) {
		return {
			success: false,
			error: `directory recursion depth exceeded limit at ${quoteText(relPrefix)}`,
		}
	}
	const namesResult = readDirectoryNames(absDir, 'directory')
	if (!namesResult.success) return namesResult
	return namesResult.value.reduce<Outcome<number>>(
		(acc, name) => {
			if (!acc.success) return acc
			if (skipNodeModules && name === 'node_modules') return acc
			const childAbs = join(absDir, name)
			const childRel = `${relPrefix}/${name}`
			const stat = lstatSync(childAbs, { throwIfNoEntry: false })
			if (stat === undefined) return acc
			if (stat.isSymbolicLink()) {
				return { success: false, error: `symlinked entry ${quoteText(childRel)} is uncacheable` }
			}
			if (stat.isDirectory()) {
				const nested = hashDirectoryTree(childAbs, childRel, hash, skipNodeModules, depth + 1)
				return nested.success ? { success: true, value: acc.value + nested.value } : nested
			}
			if (!stat.isFile()) {
				return {
					success: false,
					error: `non-regular file entry ${quoteText(childRel)} is uncacheable`,
				}
			}
			const bytes = readFileBytes(childAbs, 'file entry')
			if (!bytes.success) return bytes
			hash.update(`${childRel}\0file\0${String(bytes.value.length)}\0`)
			hash.update(bytes.value)
			hash.update('\0')
			return { success: true, value: acc.value + 1 }
		},
		{ success: true, value: 0 },
	)
}

/**
 * Computes `digests.output` (`'unused'`, `'absent'`, or SHA-256 of sorted `dist/` files).
 *
 * @param root - Canonical checkout root.
 * @param mode - Required output closure (`'dist'` or `'unused'`).
 * @returns Output digest result or fail-closed error reason.
 */
export function computeOutputDigest(root: string, mode: OutputClosure): Outcome<DigestResult> {
	if (mode === 'unused') {
		return { success: true, value: { digest: 'unused', count: 0 } }
	}
	const distDir = join(root, 'dist')
	const stat = lstatSync(distDir, { throwIfNoEntry: false })
	if (stat === undefined) {
		return { success: true, value: { digest: 'absent', count: 0 } }
	}
	if (stat.isSymbolicLink() || !stat.isDirectory()) {
		return { success: false, error: 'dist/ is a symlink or non-directory' }
	}
	const hash = createHash('sha256')
	const walked = hashDirectoryTree(distDir, 'dist', hash, false)
	if (!walked.success) return walked
	return { success: true, value: { digest: hash.digest('hex'), count: walked.value } }
}

/**
 * Computes the final 64-hex SHA-256 receipt key from all invariant axes.
 *
 * @param root - Canonical checkout root.
 * @param gate - Gate label.
 * @param scope - Tree partition scope.
 * @param runtime - Node runtime descriptor.
 * @param digests - Five component digests.
 * @returns 64-character lowercase SHA-256 hex digest.
 */
export function computeReceiptKey(
	root: string,
	gate: string,
	scope: GateScope,
	runtime: GateRuntime,
	digests: GateDigestSet,
): string {
	return createHash('sha256')
		.update(
			JSON.stringify({
				version: RECEIPT_VERSION,
				root,
				gate,
				scope,
				runtime,
				digests,
			}),
		)
		.digest('hex')
}

/**
 * Computes the full key material for one cacheable leaf segment using optional per-phase closure caching.
 *
 * @param leaf - Cacheable leaf classification.
 * @param root - Canonical checkout root.
 * @param gitState - Active git checkout metadata.
 * @param cache - Optional per-phase closure cache (omit for fresh TOCTOU post-run reads).
 * @param env - Process environment mapping. Default: `process.env`.
 * @param platform - Host platform identifier. Default: `process.platform`.
 * @returns Complete computed key material or fail-closed reason.
 */
export function buildKeyMaterial(
	leaf: Extract<SegmentClassification, { readonly cacheable: true }>,
	root: string,
	gitState: GitState,
	cache?: ClosureCache,
	env: Readonly<Record<string, string | undefined>> = process.env,
	platform: NodeJS.Platform = process.platform,
): Outcome<ComputedKey> {
	const indexOutcome = cache !== undefined ? cache.index() : readGitIndex(root)
	if (!indexOutcome.success) return indexOutcome

	const entrySet = new Set(indexOutcome.value.entries)
	for (const configPath of leaf.configs) {
		if (!entrySet.has(configPath) || !matchesScopeEntry(configPath, leaf.scope)) {
			return {
				success: false,
				error: `configuration file ${quoteText(configPath)} is git-ignored, missing, or outside ${leaf.scope} scope`,
			}
		}
	}

	const treeOutcome =
		cache !== undefined
			? cache.tree(leaf.scope, indexOutcome.value)
			: computeTreeDigest(root, leaf.scope, indexOutcome.value)
	if (!treeOutcome.success) return treeOutcome

	const depOutcome = cache !== undefined ? cache.dependencies() : computeDependencyDigest(root)
	if (!depOutcome.success) return depOutcome

	const outputOutcome =
		cache !== undefined ? cache.output(leaf.output) : computeOutputDigest(root, leaf.output)
	if (!outputOutcome.success) return outputOutcome

	const runtime: GateRuntime = {
		node: process.version,
		platform,
		arch: process.arch,
	}
	const digests: GateDigestSet = {
		command: computeCommandDigest(leaf.gate, leaf.canonical, leaf.script),
		environment: computeEnvironmentDigest(env, platform),
		dependencies: depOutcome.value.digest,
		tree: treeOutcome.value.digest,
		output: outputOutcome.value.digest,
	}
	const counts: GateCountSet = {
		tree: treeOutcome.value.count,
		dependencies: depOutcome.value.count,
		output: outputOutcome.value.count,
	}
	const key = computeReceiptKey(root, leaf.gate, leaf.scope, runtime, digests)
	return {
		success: true,
		value: {
			key,
			gate: leaf.gate,
			scope: leaf.scope,
			command: leaf.canonical,
			script: leaf.script,
			root,
			commit: gitState.commit,
			dirty: gitState.dirty,
			runtime,
			digests,
			counts,
		},
	}
}

/**
 * Lists every digest or metadata axis that changed between two computed keys.
 *
 * @param before - Key material computed before child execution.
 * @param after - Key material computed after child execution.
 * @returns Ordered list of changed axis labels.
 */
export function findChangedAxes(before: ComputedKey, after: ComputedKey): readonly string[] {
	return [
		...(before.digests.tree !== after.digests.tree ? ['tree'] : []),
		...(before.digests.dependencies !== after.digests.dependencies ? ['dependencies'] : []),
		...(before.digests.output !== after.digests.output ? ['output'] : []),
		...(before.digests.environment !== after.digests.environment ? ['environment'] : []),
		...(before.digests.command !== after.digests.command ? ['command'] : []),
		...(before.root !== after.root ? ['root'] : []),
		...(before.scope !== after.scope ? ['scope'] : []),
		...(JSON.stringify(before.runtime) !== JSON.stringify(after.runtime) ? ['runtime'] : []),
	]
}

/**
 * Resolves a command and argument list to a shell-free spawn target using Node JavaScript entries on Windows.
 *
 * @param command - Executable name or path.
 * @param args - Arguments after executable.
 * @param cwd - Working directory containing optional local `node_modules`.
 * @param platform - Host platform. Default: `process.platform`.
 * @param execPath - Running Node executable path. Default: `process.execPath`.
 * @returns Spawn target file and argument vector.
 */
export function resolveSpawnTarget(
	command: string,
	args: readonly string[],
	cwd: string,
	platform: NodeJS.Platform = process.platform,
	execPath: string = process.execPath,
): SpawnTarget {
	const name = basename(command)
		.toLowerCase()
		.replace(/\.cmd$/u, '')
	if (name === 'node' || name === 'node.exe') {
		return { file: basename(command) === command ? execPath : command, args: [...args] }
	}
	if (name === 'npm' || name === 'npx') {
		const roots =
			basename(command) === command ? [dirname(execPath)] : [dirname(command), dirname(execPath)]
		const cli = roots
			.map((root) => join(root, 'node_modules', 'npm', 'bin', `${name}-cli.js`))
			.find((path) => existsSync(path))
		if (cli !== undefined) {
			return { file: execPath, args: [cli, ...args] }
		}
		if (platform !== 'win32') return { file: command, args: [...args] }
	}
	const pkgName = Object.hasOwn(TOOL_PACKAGES, name) ? TOOL_PACKAGES[name] : undefined
	if (pkgName !== undefined && basename(command) === command) {
		const pkgManifestPath = join(cwd, 'node_modules', pkgName, 'package.json')
		const parsed = existsSync(pkgManifestPath) ? readReceiptFile(pkgManifestPath) : undefined
		if (isRecord(parsed)) {
			const binValue =
				typeof parsed.bin === 'string'
					? parsed.bin
					: isRecord(parsed.bin) && typeof parsed.bin[name] === 'string'
						? parsed.bin[name]
						: undefined
			if (binValue !== undefined) {
				const entry = resolve(dirname(pkgManifestPath), binValue)
				if (existsSync(entry)) {
					return { file: execPath, args: [entry, ...args] }
				}
			}
		}
	}
	return { file: command, args: [...args] }
}

/**
 * Spawns one command asynchronously without a shell and captures exit code and duration.
 *
 * @param commandVector - Executable plus argument vector.
 * @param cwd - Working directory for child process.
 * @param routeStdoutToStderr - If `true`, forwards child stdout to stderr to keep stdout pure for `--json`; if `false`, inherits child stdout directly.
 * @param env - Environment mapping for child process. Default: `process.env`.
 * @returns Exit code (`127` on spawn failure, `1` when killed by signal) and duration in milliseconds.
 */
export function executeChildCommand(
	commandVector: readonly string[],
	cwd: string,
	routeStdoutToStderr: boolean,
	env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<ChildFinish> {
	const [executable, ...args] = commandVector
	if (executable === undefined || executable === '') {
		return Promise.resolve({ exit: 127, error: 'missing command executable', duration: 0 })
	}
	const target = resolveSpawnTarget(executable, args, cwd)
	const started = performance.now()
	return new Promise((resolveFinish) => {
		try {
			const child = spawn(target.file, target.args, {
				cwd,
				env,
				stdio: ['ignore', routeStdoutToStderr ? 'pipe' : 'inherit', 'inherit'],
				windowsHide: true,
				shell: false,
			})
			if (routeStdoutToStderr && child.stdout !== null) {
				child.stdout.on('data', (chunk: Buffer) => {
					process.stderr.write(chunk)
				})
			}
			child.once('error', (error) => {
				resolveFinish({
					exit: 127,
					error: error.message,
					duration: Math.max(0, Math.round(performance.now() - started)),
				})
			})
			child.once('close', (code, signal) => {
				const duration = Math.max(0, Math.round(performance.now() - started))
				if (signal !== null) {
					resolveFinish({
						exit: 1,
						error: `ended by signal ${signal}`,
						duration,
					})
					return
				}
				resolveFinish({
					exit: code ?? 1,
					error: undefined,
					duration,
				})
			})
		} catch (error) {
			resolveFinish({
				exit: 127,
				error: error instanceof Error ? error.message : String(error),
				duration: Math.max(0, Math.round(performance.now() - started)),
			})
		}
	})
}

/**
 * Computes a deterministic composite SHA-256 key over ordered leaf segment keys.
 *
 * @param keys - Leaf receipt keys in execution order.
 * @returns 64-character lowercase SHA-256 hex digest.
 */
export function computeCompositeKey(keys: readonly string[]): string {
	return createHash('sha256')
		.update(`composite:${keys.join(':')}`)
		.digest('hex')
}

/**
 * Evaluates or executes all segments of one `execute` or `explain` invocation.
 *
 * @param config - Validated CLI configuration.
 * @param cwd - Working directory path.
 * @param location - Validated storage location.
 * @param env - Environment mapping. Default: `process.env`.
 * @returns Complete report and process exit code (`75` on storage failure).
 */
export async function runGateInvocation(
	config: CLIConfig,
	cwd: string,
	location: StorageLocation,
	env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{ readonly exit: number; readonly report: ReceiptReport }> {
	const started = performance.now()
	const gitOutcome = readGitState(cwd)
	const root = gitOutcome.success ? gitOutcome.value.top : resolve(cwd)
	const commit = gitOutcome.success ? gitOutcome.value.commit : undefined
	const dirty = gitOutcome.success ? gitOutcome.value.dirty : undefined
	const boardSession =
		env.ORKESTREL_SESSION !== undefined && env.ORKESTREL_SESSION !== ''
			? env.ORKESTREL_SESSION
			: undefined
	const board = readBoardAlerts(resolveBoardRoot(env), {
		...(boardSession === undefined ? {} : { session: boardSession }),
		cwd: root,
	})
	for (const alert of board.alerts) {
		if (alert.priority === 'critical') console.error(renderBoardAlert(alert))
	}

	if (config.mode === 'execute' && config.cache === 'off') {
		const finish = await executeChildCommand(config.command, cwd, config.json, env)
		if (finish.error !== undefined) {
			console.error(`receipt: the command could not start: ${finish.error}`)
		}
		const gate = deriveDirectGateName(unwrapCommand(config.command))
		const segment: SegmentResult = {
			gate,
			command: config.command,
			script: undefined,
			outcome: 'uncacheable',
			cacheable: false,
			scope: undefined,
			key: undefined,
			reason: 'cache disabled by ORKESTREL_RECEIPT_CACHE=off',
			exit: finish.exit,
			duration: finish.duration,
			stored: false,
			receipt: undefined,
			digests: undefined,
			counts: undefined,
		}
		return {
			exit: finish.exit,
			report: {
				version: RECEIPT_VERSION,
				mode: 'execute',
				cache: 'off',
				root,
				storage: location.storage,
				command: config.command,
				gate,
				outcome: 'uncacheable',
				reused: false,
				key: undefined,
				commit,
				dirty,
				recorded: undefined,
				exit: finish.exit,
				duration: Math.max(0, Math.round(performance.now() - started)),
				reason: 'cache disabled by ORKESTREL_RECEIPT_CACHE=off',
				receipt: undefined,
				segments: [segment],
			},
		}
	}

	const expanded = expandCommandSegments(config.command, gitOutcome.success ? root : undefined)
	const classifications = expanded.map((leaf) =>
		classifyLeafSegment(leaf, gitOutcome.success ? root : undefined),
	)
	const topGate =
		expanded.length === 1
			? (expanded[0]?.gate ?? 'unknown')
			: deriveTopCompositeGate(unwrapCommand(config.command))

	if (
		config.mode === 'execute' &&
		classifications.some((classification) => classification.cacheable)
	) {
		const storageErr = validateStorageLocation(location, false)
		if (storageErr !== undefined) {
			console.error(`receipt: ${storageErr}`)
			return {
				exit: 75,
				report: {
					version: RECEIPT_VERSION,
					mode: 'execute',
					cache: config.cache,
					root,
					storage: location.storage,
					command: config.command,
					gate: topGate,
					outcome: 'uncacheable',
					reused: false,
					key: undefined,
					commit,
					dirty,
					recorded: undefined,
					exit: 75,
					duration: Math.max(0, Math.round(performance.now() - started)),
					reason: storageErr,
					receipt: undefined,
					segments: [],
				},
			}
		}
	}

	const cache = new ClosureCache(root)
	const segmentResults: SegmentResult[] = []

	for (const classified of classifications) {
		if (!classified.cacheable) {
			if (config.mode === 'explain') {
				segmentResults.push({
					gate: classified.gate,
					command: classified.exec,
					script: classified.script,
					outcome: 'uncacheable',
					cacheable: false,
					scope: undefined,
					key: undefined,
					reason: classified.reason,
					exit: undefined,
					duration: 0,
					stored: false,
					receipt: undefined,
					digests: undefined,
					counts: undefined,
				})
				continue
			}
			const finish = await executeChildCommand(classified.exec, cwd, config.json, env)
			if (finish.error !== undefined) {
				console.error(`receipt: the command could not start: ${finish.error}`)
			}
			segmentResults.push({
				gate: classified.gate,
				command: classified.exec,
				script: classified.script,
				outcome: 'uncacheable',
				cacheable: false,
				scope: undefined,
				key: undefined,
				reason: classified.reason,
				exit: finish.exit,
				duration: finish.duration,
				stored: false,
				receipt: undefined,
				digests: undefined,
				counts: undefined,
			})
			if (finish.exit !== 0) break
			continue
		}

		// Re-evaluate key material dynamically if an earlier segment ran live in execute mode.
		const activeCache =
			config.mode === 'explain' || !segmentResults.some((prior) => prior.outcome !== 'hit')
				? cache
				: undefined

		const activeGit =
			config.mode === 'explain' || !segmentResults.some((prior) => prior.outcome !== 'hit')
				? gitOutcome
				: readGitState(cwd)

		if (!activeGit.success) {
			if (config.mode === 'explain') {
				segmentResults.push({
					gate: classified.gate,
					command: classified.canonical,
					script: classified.script,
					outcome: 'uncacheable',
					cacheable: false,
					scope: undefined,
					key: undefined,
					reason: activeGit.error,
					exit: undefined,
					duration: 0,
					stored: false,
					receipt: undefined,
					digests: undefined,
					counts: undefined,
				})
				continue
			}
			const finish = await executeChildCommand(classified.exec, cwd, config.json, env)
			if (finish.error !== undefined) {
				console.error(`receipt: the command could not start: ${finish.error}`)
			}
			segmentResults.push({
				gate: classified.gate,
				command: classified.exec,
				script: classified.script,
				outcome: 'uncacheable',
				cacheable: false,
				scope: undefined,
				key: undefined,
				reason: activeGit.error,
				exit: finish.exit,
				duration: finish.duration,
				stored: false,
				receipt: undefined,
				digests: undefined,
				counts: undefined,
			})
			if (finish.exit !== 0) break
			continue
		}

		const keyOutcome = buildKeyMaterial(classified, root, activeGit.value, activeCache, env)
		if (!keyOutcome.success) {
			if (config.mode === 'explain') {
				segmentResults.push({
					gate: classified.gate,
					command: classified.canonical,
					script: classified.script,
					outcome: 'uncacheable',
					cacheable: false,
					scope: undefined,
					key: undefined,
					reason: keyOutcome.error,
					exit: undefined,
					duration: 0,
					stored: false,
					receipt: undefined,
					digests: undefined,
					counts: undefined,
				})
				continue
			}
			const finish = await executeChildCommand(classified.exec, cwd, config.json, env)
			if (finish.error !== undefined) {
				console.error(`receipt: the command could not start: ${finish.error}`)
			}
			segmentResults.push({
				gate: classified.gate,
				command: classified.exec,
				script: classified.script,
				outcome: 'uncacheable',
				cacheable: false,
				scope: undefined,
				key: undefined,
				reason: keyOutcome.error,
				exit: finish.exit,
				duration: finish.duration,
				stored: false,
				receipt: undefined,
				digests: undefined,
				counts: undefined,
			})
			if (finish.exit !== 0) break
			continue
		}

		const material = keyOutcome.value
		if (config.cache === 'off') {
			segmentResults.push({
				gate: material.gate,
				command: material.command,
				script: material.script,
				outcome: 'uncacheable',
				cacheable: false,
				scope: material.scope,
				key: material.key,
				reason: 'cache disabled by ORKESTREL_RECEIPT_CACHE=off',
				exit: undefined,
				duration: 0,
				stored: false,
				receipt: undefined,
				digests: material.digests,
				counts: material.counts,
			})
			continue
		}

		if (board.stop !== undefined) {
			const stopReason = `active board stop sequence=${String(board.stop.sequence)} prevents receipt reuse`
			if (config.mode === 'explain') {
				segmentResults.push({
					gate: material.gate,
					command: material.command,
					script: material.script,
					outcome: 'uncacheable',
					cacheable: false,
					scope: material.scope,
					key: material.key,
					reason: stopReason,
					exit: undefined,
					duration: 0,
					stored: false,
					receipt: undefined,
					digests: material.digests,
					counts: material.counts,
				})
				continue
			}
			const finish = await executeChildCommand(classified.exec, cwd, config.json, env)
			if (finish.error !== undefined) {
				console.error(`receipt: the command could not start: ${finish.error}`)
			}
			segmentResults.push({
				gate: material.gate,
				command: material.command,
				script: material.script,
				outcome: 'uncacheable',
				cacheable: false,
				scope: material.scope,
				key: material.key,
				reason: stopReason,
				exit: finish.exit,
				duration: finish.duration,
				stored: false,
				receipt: undefined,
				digests: material.digests,
				counts: material.counts,
			})
			if (finish.exit !== 0) break
			continue
		}

		const lookup =
			config.cache === 'fresh'
				? ({ status: 'miss' } as const)
				: readReceipt(location.storage, material.key, root)

		if (lookup.status === 'symlink') {
			if (config.mode === 'explain') {
				segmentResults.push({
					gate: material.gate,
					command: material.command,
					script: material.script,
					outcome: 'uncacheable',
					cacheable: false,
					scope: material.scope,
					key: material.key,
					reason: lookup.reason,
					exit: undefined,
					duration: 0,
					stored: false,
					receipt: undefined,
					digests: material.digests,
					counts: material.counts,
				})
				continue
			}
			console.error(`receipt: ${lookup.reason}`)
			return {
				exit: 75,
				report: {
					version: RECEIPT_VERSION,
					mode: 'execute',
					cache: config.cache,
					root,
					storage: location.storage,
					command: config.command,
					gate: topGate,
					outcome: 'uncacheable',
					reused: false,
					key: undefined,
					commit,
					dirty,
					recorded: undefined,
					exit: 75,
					duration: Math.max(0, Math.round(performance.now() - started)),
					reason: lookup.reason,
					receipt: undefined,
					segments: segmentResults,
				},
			}
		}

		if (lookup.status === 'corrupt') {
			console.error(`receipt: warning: ${lookup.reason}; treating as miss`)
			if (config.mode === 'execute') {
				const removed = await removeWithRetry(join(location.storage, 'v1', `${material.key}.json`))
				if (!removed.success) {
					console.error(`receipt: warning: could not remove corrupt receipt: ${removed.error}`)
				}
			}
		}

		if (config.mode === 'explain') {
			const outcome: GateOutcome =
				config.cache === 'fresh' ? 'fresh' : lookup.status === 'hit' ? 'hit' : 'miss'
			const reason =
				config.cache === 'fresh'
					? 'fresh cache policy skips lookup'
					: lookup.status === 'hit'
						? 'matching passing receipt found'
						: lookup.status === 'expired'
							? 'stored receipt expired'
							: lookup.status === 'corrupt'
								? lookup.reason
								: 'no matching receipt stored'
			segmentResults.push({
				gate: material.gate,
				command: material.command,
				script: material.script,
				outcome,
				cacheable: true,
				scope: material.scope,
				key: material.key,
				reason,
				exit: undefined,
				duration: 0,
				stored: false,
				receipt: lookup.status === 'hit' ? lookup.receipt : undefined,
				digests: material.digests,
				counts: material.counts,
			})
			continue
		}

		if (lookup.status === 'hit') {
			segmentResults.push({
				gate: material.gate,
				command: material.command,
				script: material.script,
				outcome: 'hit',
				cacheable: true,
				scope: material.scope,
				key: material.key,
				reason: 'matching passing receipt reused',
				exit: 0,
				duration: 0,
				stored: false,
				receipt: lookup.receipt,
				digests: material.digests,
				counts: material.counts,
			})
			continue
		}

		const finish = await executeChildCommand(classified.exec, cwd, config.json, env)
		if (finish.error !== undefined) {
			console.error(`receipt: the command could not start: ${finish.error}`)
		}
		const baseOutcome: GateOutcome = config.cache === 'fresh' ? 'fresh' : 'miss'
		if (finish.exit !== 0) {
			segmentResults.push({
				gate: material.gate,
				command: material.command,
				script: material.script,
				outcome: baseOutcome,
				cacheable: true,
				scope: material.scope,
				key: material.key,
				reason: `command exited ${String(finish.exit)}; no receipt stored`,
				exit: finish.exit,
				duration: finish.duration,
				stored: false,
				receipt: undefined,
				digests: material.digests,
				counts: material.counts,
			})
			break
		}

		// Recompute the full closure key after a passing run to guard against mid-run mutations before touching storage.
		const postGit = readGitState(cwd)
		const postKey = postGit.success
			? buildKeyMaterial(classified, root, postGit.value, undefined, env)
			: postGit
		if (!postKey.success) {
			const note = `TOCTOU guard refused to store receipt for ${material.gate}; inputs became uncacheable (${postKey.error})`
			console.error(`receipt: ${note}`)
			segmentResults.push({
				gate: material.gate,
				command: material.command,
				script: material.script,
				outcome: baseOutcome,
				cacheable: true,
				scope: material.scope,
				key: material.key,
				reason: note,
				exit: 0,
				duration: finish.duration,
				stored: false,
				receipt: undefined,
				digests: material.digests,
				counts: material.counts,
			})
			continue
		}
		if (postKey.value.key !== material.key) {
			const changedAxes = findChangedAxes(material, postKey.value)
			const axisText = changedAxes.length > 0 ? changedAxes.join(', ') : 'key'
			const note = `TOCTOU guard refused to store receipt for ${material.gate}; changed axis: ${axisText}`
			console.error(`receipt: ${note}`)
			segmentResults.push({
				gate: material.gate,
				command: material.command,
				script: material.script,
				outcome: baseOutcome,
				cacheable: true,
				scope: material.scope,
				key: material.key,
				reason: note,
				exit: 0,
				duration: finish.duration,
				stored: false,
				receipt: undefined,
				digests: material.digests,
				counts: material.counts,
			})
			continue
		}

		const writableErr = validateStorageLocation(location, true)
		if (writableErr !== undefined) {
			console.error(`receipt: ${writableErr}`)
			return {
				exit: 75,
				report: {
					version: RECEIPT_VERSION,
					mode: 'execute',
					cache: config.cache,
					root,
					storage: location.storage,
					command: config.command,
					gate: topGate,
					outcome: baseOutcome,
					reused: false,
					key: material.key,
					commit,
					dirty,
					recorded: undefined,
					exit: 75,
					duration: Math.max(0, Math.round(performance.now() - started)),
					reason: writableErr,
					receipt: undefined,
					segments: segmentResults,
				},
			}
		}

		const newReceipt: GateReceipt = {
			version: RECEIPT_VERSION,
			key: material.key,
			gate: material.gate,
			scope: material.scope,
			command: material.command,
			script: material.script,
			root,
			commit: postKey.value.commit,
			dirty: postKey.value.dirty,
			exit: 0,
			duration: finish.duration,
			recorded: Date.now(),
			runtime: material.runtime,
			digests: material.digests,
			counts: material.counts,
		}
		const stored = await writeReceipt(
			location.storage,
			newReceipt,
			config.cache === 'fresh' || lookup.status === 'corrupt' || lookup.status === 'expired',
		)
		if (!stored.success) {
			console.error(`receipt: ${stored.error}`)
			return {
				exit: 75,
				report: {
					version: RECEIPT_VERSION,
					mode: 'execute',
					cache: config.cache,
					root,
					storage: location.storage,
					command: config.command,
					gate: topGate,
					outcome: baseOutcome,
					reused: false,
					key: material.key,
					commit,
					dirty,
					recorded: undefined,
					exit: 75,
					duration: Math.max(0, Math.round(performance.now() - started)),
					reason: stored.error,
					receipt: undefined,
					segments: segmentResults,
				},
			}
		}
		const pruned = await pruneReceipts(location.storage, root, { opportunistic: true })
		if (!pruned.success) {
			console.error(`receipt: warning: opportunistic prune failed: ${pruned.error}`)
		}
		segmentResults.push({
			gate: material.gate,
			command: material.command,
			script: material.script,
			outcome: baseOutcome,
			cacheable: true,
			scope: material.scope,
			key: material.key,
			reason:
				config.cache === 'fresh'
					? 'executed fresh and stored receipt'
					: 'executed miss and stored receipt',
			exit: 0,
			duration: finish.duration,
			stored: true,
			receipt: newReceipt,
			digests: material.digests,
			counts: material.counts,
		})
	}

	const failedSegment = segmentResults.find(
		(segment) => segment.exit !== undefined && segment.exit !== 0,
	)
	const exitCode = config.mode === 'explain' ? 0 : (failedSegment?.exit ?? 0)
	const summary = summarizeReport(
		config,
		root,
		location.storage,
		topGate,
		commit,
		dirty,
		exitCode,
		Math.max(0, Math.round(performance.now() - started)),
		segmentResults,
	)
	return {
		exit: exitCode,
		report: summary,
	}
}

/**
 * Derives a top-level gate name for a composite `npm` command.
 *
 * @param unwrapped - Unwrapped command tokens.
 * @returns Gate name string.
 */
export function deriveTopCompositeGate(unwrapped: readonly string[]): string {
	const [tool, verb, script] = unwrapped
	if (tool === 'npm' && verb === 'test') return 'test'
	if (tool === 'npm' && verb === 'run' && script !== undefined) return script
	return deriveDirectGateName(unwrapped)
}

/**
 * Aggregates per-segment outcomes into the top-level {@link ReceiptReport}.
 *
 * @param config - Validated CLI configuration.
 * @param root - Effective checkout root.
 * @param storage - Resolved storage directory.
 * @param topGate - Top-level gate name.
 * @param commit - Git `HEAD` commit hash when present.
 * @param dirty - Git dirty status when inside git.
 * @param exit - Aggregated exit code.
 * @param duration - Total elapsed milliseconds.
 * @param segments - Evaluated or executed segment results.
 * @returns Summarized {@link ReceiptReport}.
 */
export function summarizeReport(
	config: CLIConfig,
	root: string,
	storage: string,
	topGate: string,
	commit: string | undefined,
	dirty: boolean | undefined,
	exit: number,
	duration: number,
	segments: readonly SegmentResult[],
): ReceiptReport {
	const single = segments.length === 1 ? segments[0] : undefined
	const allCacheable =
		segments.length > 0 && segments.every((seg) => seg.cacheable && seg.key !== undefined)
	const allHit = segments.length > 0 && segments.every((seg) => seg.outcome === 'hit')
	const anyUncacheable = segments.some((seg) => !seg.cacheable || seg.outcome === 'uncacheable')
	const anyFresh = segments.some((seg) => seg.outcome === 'fresh')
	const outcome: GateOutcome =
		single !== undefined
			? single.outcome
			: allHit
				? 'hit'
				: anyUncacheable
					? 'uncacheable'
					: anyFresh
						? 'fresh'
						: 'miss'
	const key =
		single !== undefined
			? single.key
			: allCacheable
				? computeCompositeKey(segments.flatMap((seg) => (seg.key === undefined ? [] : [seg.key])))
				: undefined
	const hitReceipts = allHit
		? segments.flatMap((seg) => (seg.receipt === undefined ? [] : [seg.receipt]))
		: []
	const firstHitCommit = hitReceipts[0]?.commit
	const reportCommit = allHit
		? firstHitCommit !== undefined && hitReceipts.every((entry) => entry.commit === firstHitCommit)
			? firstHitCommit
			: undefined
		: (single?.receipt?.commit ?? commit)
	const reportDirty = allHit
		? hitReceipts.some((entry) => entry.dirty)
		: (single?.receipt?.dirty ?? dirty)
	const recordedValues = segments.flatMap((seg) =>
		seg.receipt === undefined ? [] : [seg.receipt.recorded],
	)
	const recorded = allHit
		? hitReceipts.length > 0
			? Math.min(...hitReceipts.map((entry) => entry.recorded))
			: undefined
		: single !== undefined
			? single.receipt?.recorded
			: recordedValues.length > 0
				? Math.max(...recordedValues)
				: undefined
	const reason =
		single !== undefined
			? single.reason
			: allHit
				? `reused all ${String(segments.length)} segments`
				: anyUncacheable
					? `contains uncacheable segment(s): ${segments
							.filter((seg) => !seg.cacheable)
							.map((seg) => `${seg.gate} (${seg.reason})`)
							.join('; ')}`
					: `${String(segments.filter((seg) => seg.outcome === 'hit').length)}/${String(segments.length)} segments hit`
	return {
		version: RECEIPT_VERSION,
		mode: config.mode === 'explain' ? 'explain' : 'execute',
		cache: config.cache,
		root,
		storage,
		command: config.command,
		gate: topGate,
		outcome,
		reused: allHit && exit === 0,
		key,
		commit: reportCommit,
		dirty: reportDirty,
		recorded,
		exit: config.mode === 'explain' ? undefined : exit,
		duration,
		reason,
		receipt: single?.receipt,
		segments,
	}
}

/**
 * Renders a human-readable multi-line text summary of a {@link ReceiptReport}.
 *
 * @param report - Completed report to format.
 * @returns Plain ASCII text without a trailing newline.
 */
export function renderReportText(report: ReceiptReport): string {
	const header = `receipt: ${report.mode} ${report.gate} outcome=${report.outcome} reused=${String(report.reused)} key=${report.key === undefined ? 'none' : report.key.slice(0, 12)} commit=${report.commit === undefined ? 'none' : report.commit.slice(0, 12)}`
	const lines = report.segments.map(
		(seg) =>
			`  segment ${seg.gate}: outcome=${seg.outcome} scope=${seg.scope ?? 'none'} key=${seg.key === undefined ? 'none' : seg.key.slice(0, 12)} reason=${seg.reason}`,
	)
	return [header, ...lines].join('\n')
}

/**
 * Renders a human-readable summary of a {@link ReceiptStatus}.
 *
 * @param status - Cache inventory summary.
 * @returns Plain ASCII text without a trailing newline.
 */
export function renderStatusText(status: ReceiptStatus): string {
	const state = status.exists ? 'present' : 'absent'
	return `receipt: status ${state} storage=${status.storage} valid=${String(status.valid)} corrupt=${String(status.corrupt)} staged=${String(status.staged)} bytes=${String(status.bytes)}`
}

/**
 * Renders a human-readable summary of a {@link ReceiptPrune}.
 *
 * @param prune - Prune summary counts.
 * @returns Plain ASCII text without a trailing newline.
 */
export function renderPruneText(prune: ReceiptPrune): string {
	return `receipt: prune storage=${prune.storage} kept=${String(prune.kept)} removed=${String(prune.removed)} expired=${String(prune.expired)} overflow=${String(prune.overflow)} corrupt=${String(prune.corrupt)} staged=${String(prune.staged)} skipped=${String(prune.skipped)}`
}

/**
 * Writes JSON or formatted text output to `--out FILE` atomically creating parent directories.
 *
 * @param cwd - Working directory for resolving relative `--out` destination paths.
 * @param outPath - Caller-provided `.json` or `.txt` destination path.
 * @param jsonText - Single-line serialized JSON text.
 * @param plainText - Human-readable rendered text.
 * @returns Error message when write fails, or undefined when written.
 */
export function writeOutFile(
	cwd: string,
	outPath: string,
	jsonText: string,
	plainText: string,
): string | undefined {
	try {
		const target = resolve(cwd, outPath)
		mkdirSync(dirname(target), { recursive: true })
		const body = extname(target) === '.json' ? jsonText : plainText
		writeFileSync(target, `${body}\n`, 'utf8')
		return undefined
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
	}
}

/**
 * Runs the CLI script on its command-line arguments.
 *
 * @param argv - Arguments following the script path.
 * @param cwd - Working directory. Default: `process.cwd()`.
 * @param env - Environment mapping. Default: `process.env`.
 * @returns Process exit code (`0`, child exit code, `64`, `75`, or `127`).
 */
export async function main(
	argv: readonly string[],
	cwd: string = process.cwd(),
	env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<number> {
	const parsed = resolveCLIConfig(argv, env)
	if (!parsed.success) {
		console.error(`receipt: ${parsed.error}`)
		return 64
	}
	const config = parsed.value
	const location = resolveStorageLocation(cwd, config.rootFlag)
	const explicitInvalid =
		config.rootFlag !== undefined ? validateStorageLocation(location, false) : undefined
	if (explicitInvalid !== undefined) {
		console.error(`receipt: ${explicitInvalid}`)
		return 75
	}
	if (config.mode === 'status') {
		const status = inspectReceiptStatus(location.storage, location.checkoutTop ?? resolve(cwd))
		if (!status.success) {
			console.error(`receipt: ${status.error}`)
			return 75
		}
		const jsonText = JSON.stringify(status.value)
		const plainText = renderStatusText(status.value)
		if (config.out !== undefined) {
			const writeErr = writeOutFile(cwd, config.out, jsonText, plainText)
			if (writeErr !== undefined) {
				console.error(`receipt: failed to write --out ${quoteText(config.out)}: ${writeErr}`)
				return 75
			}
		}
		if (config.json) {
			console.log(jsonText)
		} else if (config.out === undefined) {
			console.log(plainText)
		} else {
			console.log(`receipt: wrote ${config.out}`)
		}
		return 0
	}
	if (config.mode === 'prune') {
		const pruned = await pruneReceipts(location.storage, location.checkoutTop ?? resolve(cwd))
		if (!pruned.success) {
			console.error(`receipt: ${pruned.error}`)
			return 75
		}
		const jsonText = JSON.stringify(pruned.value)
		const plainText = renderPruneText(pruned.value)
		console.log(config.json ? jsonText : plainText)
		return 0
	}
	const result = await runGateInvocation(config, cwd, location, env)
	if (result.exit === 75) {
		return 75
	}
	const jsonText = JSON.stringify(result.report)
	const plainText = renderReportText(result.report)
	if (config.out !== undefined) {
		const writeErr = writeOutFile(cwd, config.out, jsonText, plainText)
		if (writeErr !== undefined) {
			console.error(`receipt: failed to write --out ${quoteText(config.out)}: ${writeErr}`)
			return 75
		}
	}
	if (config.json) {
		console.log(jsonText)
	} else if (config.mode === 'explain') {
		console.log(config.out === undefined ? plainText : `receipt: wrote ${config.out}`)
	} else if (result.report.reused) {
		console.log(
			`receipt: hit ${result.report.gate} key=${result.report.key === undefined ? 'none' : result.report.key.slice(0, 12)} commit=${result.report.commit === undefined ? 'none' : result.report.commit.slice(0, 12)}`,
		)
	}
	return result.exit
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	main(process.argv.slice(2)).then((code) => {
		process.exitCode = code
	})
}
