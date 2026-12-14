import type { EmitterErrorHandler, EmitterHooks, EmitterInterface } from '@orkestrel/emitter'
import type { WRITE_EXPECTATION_FORMS, WRITE_TRANSACTION_PHASES } from './constants.js'
import type {
	Audit,
	CatalogEntry,
	HostFile,
	Dependency,
	Lookup,
	ManifestRegionSet,
	Mirror,
	Plan,
	Release,
	Snapshot,
	SurfaceCollision,
	SurfaceTransfer,
} from '@src/core'

/**
 * Reports the outcome of one mutation of a target.
 *
 * @remarks
 * `written` names every path this call created or replaced. `skipped` names
 * every path it considered and left alone, whether because the target already
 * matched or because the artifact's ownership forbade touching it. `removed`
 * names every path it deleted.
 */
export interface MaterializeResult {
	readonly target: string
	readonly written: readonly string[]
	readonly skipped: readonly string[]
	readonly removed: readonly string[]
}

/** Represents the materializer's observation channel. */
export type MaterializerEventMap = {
	readonly write: readonly [path: string]
	readonly remove: readonly [path: string]
	readonly finish: readonly [result: MaterializeResult]
	readonly error: readonly [error: unknown]
	readonly destroy: readonly []
}

/**
 * Represents the options for the materializer.
 *
 * @remarks
 * `host` is the vendored data root host-origin artifacts are copied from, in
 * either representation. A string is a directory: it defaults to this package's
 * own vendored root, resolved from the installed module's location rather than
 * the caller's working directory, and a directory that carries no manifest
 * beside it maps artifact paths one to one instead of through the manifest. A
 * {@link Host} is the same root supplied as a value, so a caller that already
 * holds the bytes never stages them to a directory to be read back.
 */
export interface MaterializerOptions {
	readonly host?: string | Host
	readonly on?: EmitterHooks<MaterializerEventMap>
	readonly error?: EmitterErrorHandler
}

/**
 * Represents one file record of the vendored host's manifest.
 *
 * @remarks
 * `digest` is the SHA-256 of the file's exact bytes. A live read compares it
 * against the target's copy, and verifies host-supplied bytes against it before
 * treating them as that entry.
 */
export interface HostManifestEntry {
	readonly storage: string
	readonly destination: string
	readonly executable: boolean
	readonly digest: string
}

/**
 * Represents the complete vendored-host inventory.
 *
 * @remarks
 * `roots` is the sorted directory inventory, which is what distinguishes a
 * declared empty directory. `surface` records only names claimed by distinct
 * guides or admitted to a keeper by `SURFACE_TRANSFERS`, sorted by name with each
 * owner list sorted. `digest` is the SHA-256
 * of the exact entries, roots, and surface, so an edit without its digest is
 * detected. A self-consistent replacement manifest defines its own smaller
 * membership; authenticating omitted membership is outside a checksum's
 * contract.
 */
export interface HostManifest {
	readonly entries: readonly HostManifestEntry[]
	readonly roots: readonly string[]
	readonly surface: readonly SurfaceCollision[]
	readonly digest: string
}

/**
 * Describes the guide module functions required by surface reflection.
 *
 * @remarks
 * Declares only the members surface reflection calls, so a consumer of these declarations needs
 * no copy of `@orkestrel/guide`.
 */
export interface SurfaceModule {
	readonly createGuide: (text: string) => {
		readonly surface: () => ReadonlyArray<{ readonly name: string; readonly signature?: string }>
	}
	readonly createSource: (options: {
		readonly files: Readonly<Record<string, string>>
		readonly module: string
	}) => { readonly surface: () => ReadonlyArray<{ readonly name: string }> }
	readonly extractSourceLines: (
		text: string,
	) => ReadonlyArray<{ readonly code: string; readonly source: string }>
	readonly isGuideError: (
		value: unknown,
	) => value is Error & { readonly code: string; readonly message: string }
}

/** Loads a module by specifier for validated surface reflection. */
export type SurfaceLoader = (specifier: string) => unknown

/**
 * Configures the committed inventory baseline and staging reports.
 *
 * @remarks
 * `report` receives the baseline location or its absence. Default: no reporting.
 * `inventory` is relative to the checkout. Default: `host.json`.
 * `establish`: if `true`, an absent inventory establishes the baseline; if `false`,
 * an absent inventory refuses staging. Default: `false`.
 * `transfers` lists the declared transfers the stage admits. Default: `SURFACE_TRANSFERS`.
 */
export interface HostStageOptions {
	readonly inventory?: string
	readonly establish?: boolean
	readonly report?: (message: string) => void
	readonly transfers?: readonly SurfaceTransfer[]
}

/**
 * Represents a whole vendored host supplied as a value: the membership beside the bytes filling it.
 *
 * @remarks
 * `manifest` carries the membership, the roots, and the executable declarations
 * the installed release fixed, and each entry's `digest` is the digest of the
 * bytes this value actually holds. `bytes` is keyed by each entry's
 * `destination` and covers exactly the entries the fill holds, so an entry with
 * no bytes and a byte string under no entry are each a refusal rather than a
 * gap a reader has to work around.
 *
 * Membership never moves without a release. A fill therefore states which of
 * the release's paths it carries and never introduces one the release did not
 * declare, which is what keeps a value host's reach identical to the installed
 * root's however the bytes were obtained.
 */
export interface Host {
	readonly manifest: HostManifest
	readonly bytes: Snapshot
}

/**
 * Describes what git reports about a target's working tree.
 *
 * @remarks
 * `tracked` is the only set a deletion may draw from: git does not report the
 * loss of an untracked path and `git diff` cannot restore it, so an ignored
 * path such as an installed dependency tree, a build output, or an editor
 * directory survives every verb. `dirty` is every path carrying an uncommitted
 * change, taken repo-wide rather than over a write set, because deletion makes
 * the write set the whole workspace. A clean tree is an empty `dirty`. A target
 * that is not a git repository yields no `Worktree` at all, so the caller
 * decides what to do about that rather than reading it out of an invented
 * empty value.
 */
export interface Worktree {
	readonly tracked: readonly string[]
	readonly dirty: readonly string[]
}

/**
 * Identifies the lifecycle phase of a write transaction.
 */
export type WriteTransactionPhase = (typeof WRITE_TRANSACTION_PHASES)[number]

/**
 * Identifies the filesystem form captured in a write expectation.
 */
export type WriteExpectationForm = (typeof WRITE_EXPECTATION_FORMS)[number]

/**
 * Represents one destination snapshot captured before a write and required to survive it.
 *
 * @remarks
 * `device`, `inode`, `modified`, `size`, and `digest` are present only where
 * the observed shape supplies them.
 */
export interface WriteExpectation {
	readonly path: string
	readonly shape: WriteExpectationForm
	readonly device?: number
	readonly inode?: number
	readonly modified?: number
	readonly size?: number
	readonly digest?: string
}

/**
 * Describes the narrower caller-observed destination state a write transaction must
 * still match.
 */
export interface WritePrecondition {
	readonly path: string
	readonly shape: 'absent' | 'file'
	readonly digest?: string
}

/**
 * Represents one physical directory identity captured across a write transaction.
 *
 * @remarks
 * Native bigint device and inode values locate the directory and do not date it.
 * Two directories occupying one slot at different times share an anchor, so an anchor proves
 * where a write lands and never that the directory was left alone.
 */
export interface WriteAnchor {
	readonly path: string
	readonly device: bigint
	readonly inode: bigint
}

/** Reports the final directory anchor of a write transaction and the subset one call created. */
export interface WriteDirectoryResult {
	readonly anchor: WriteAnchor
	readonly created: readonly WriteAnchor[]
}

/**
 * Describes the mutation contract: the package's only filesystem writer.
 *
 * @remarks
 * Every method binds to the observation it was given. It re-derives what it is
 * about to touch, compares that against the supplied preview, and refuses the
 * whole call when membership or bytes moved, rather than racing to be the last
 * writer.
 */
export interface MaterializerInterface {
	readonly emitter: EmitterInterface<MaterializerEventMap>
	/**
	 * Compares a plan with a target through the vendored host that will repair it.
	 *
	 * @param plan - The compiled plan to compare.
	 * @param target - The directory to inspect.
	 * @returns Findings for hydrated planned paths and selected foreign candidates.
	 *
	 * @remarks
	 * Foreign candidates are files beneath expanded host roots and files held at a
	 * selected instruction-canon path.
	 */
	audit(plan: Plan, target: string): Audit
	/**
	 * Writes a plan into a vacant target.
	 *
	 * @param plan - The compiled plan to write.
	 * @param target - The directory to write into; it must hold nothing the plan would collide with.
	 * @returns The paths written and skipped.
	 */
	materialize(plan: Plan, target: string): MaterializeResult
	/**
	 * Writes a plan into an existing target, guided by an audit of it.
	 *
	 * @param plan - The compiled plan to write.
	 * @param audit - The preview returned by this materializer's `audit` method.
	 * @param target - The directory to write into.
	 * @returns The paths written and skipped, each decided by its artifact's ownership.
	 *
	 * @remarks
	 * The audit is checked for agreement rather than for plausibility, so a verdict
	 * the comparison could not have produced — a birth-owned path reported stale,
	 * which the `ArtifactFinding` shape admits — disagrees with the derived one and is
	 * refused.
	 *
	 * The whole audit is guarded before any of it is read, so an audit produced by
	 * an earlier version of this package is refused at runtime rather than only at
	 * compile time. A planned finding carries `ownership`, which findings made
	 * before that field existed do not, and the guard refuses the call with
	 * `INVALID`. Take a fresh audit from this materializer; a stored one is a record
	 * of what a target looked like then, not an argument to a fresh write. The
	 * refusal is deliberate at `0.0.x` and there is no migration.
	 */
	repair(plan: Plan, audit: Audit, target: string): MaterializeResult
	/**
	 * Writes fetched dependency guides to their local mirrors.
	 *
	 * @param mirrors - The fetched guides; each carries the local bytes its write is held to.
	 * @param target - The directory to write into.
	 * @returns The mirror paths written and skipped; a mirror already current is skipped.
	 * @remarks
	 * A missing target mirror can use the hosted guide after an upstream failure
	 * or absence. A present mirror stays untouched when upstream supplies no bytes.
	 * The observed target bytes remain the write precondition for either source.
	 */
	mirror(mirrors: readonly Mirror[], target: string): MaterializeResult
	/**
	 * Rewrites the marker-bounded package table in the target's catalog agent file.
	 *
	 * @param entries - The published packages the table must list.
	 * @param target - The directory to write into.
	 * @returns The catalog path, written when the region's bytes moved and skipped otherwise.
	 */
	catalog(entries: readonly CatalogEntry[], target: string): MaterializeResult
	/**
	 * Rewrites the manifest regions the caller names in the target's manifest.
	 *
	 * @param regions - The dependency ranges, script values, additions, and npm overrides to declare.
	 * @param target - The directory to write into.
	 * @returns The manifest path, written when a named region moved and skipped otherwise.
	 *
	 * @remarks
	 * No other part of the manifest is read back out or rewritten. The method
	 * never reads or writes `peerDependencies` or `peerDependenciesMeta`. A
	 * script region naming a value the manifest does not accept is skipped
	 * without a byte moving, and the range region is written regardless. An
	 * addition is inserted into the section its list names, which is created when
	 * the manifest lacks it, and one the manifest already declares is refused.
	 * Selected npm override leaves are inserted or replaced in place. Invalid JSON,
	 * duplicate selected keys, malformed ancestors, and non-string owned leaves
	 * refuse the entire manifest write before any region changes.
	 */
	declare(regions: ManifestRegionSet, target: string): MaterializeResult
	/**
	 * Re-derives and deletes the tracked files the plan does not own.
	 *
	 * @param plan - The compiled plan that decides which paths are foreign.
	 * @param audit - The preview returned by this materializer's `audit` method; it must agree with the candidate set this call re-derives.
	 * @param worktree - The target's git state; only a tracked path is ever deleted.
	 * @param target - The directory to delete from.
	 * @returns The paths removed.
	 *
	 * @remarks
	 * The candidate set is re-derived and compared against the audit before
	 * anything moves, and every file is quarantined and re-verified rather than
	 * unlinked, so a failure part way through restores what it already took.
	 * The package's own source and application trees are never candidates,
	 * whatever the audit reports.
	 * The whole audit is guarded before any of it is read, so an audit produced by
	 * an earlier version of this package is refused at runtime rather than only at
	 * compile time. Only foreign findings are candidates and those never carried
	 * `ownership`, but the guard reads every finding, so one planned finding made
	 * before that field existed refuses the whole call with `INVALID`. Take a fresh
	 * audit from this materializer. The refusal is deliberate at `0.0.x` and there
	 * is no migration.
	 *
	 * The whole call refuses when the preview disagrees with the re-derivation on
	 * any foreign finding, including one the deletion itself would skip, because a
	 * preview stale anywhere is stale evidence.
	 */
	remove(plan: Plan, audit: Audit, worktree: Worktree, target: string): MaterializeResult
	/**
	 * Tears the materializer down. Every later call throws, and teardown is idempotent.
	 *
	 * @returns Nothing.
	 */
	destroy(): void
}

/**
 * Represents the upstream reader's observation channel.
 *
 * @remarks
 * Each verdict is published whole rather than as a name beside a summary, so a
 * listener reads the same value the call returns and a failed lookup is told
 * apart from a successful one by the verdict's own discriminant rather than by
 * which event carried it.
 */
export type UpstreamEventMap = {
	readonly release: readonly [release: Release]
	readonly mirror: readonly [mirror: Mirror]
	readonly file: readonly [file: HostFile]
	readonly error: readonly [error: unknown]
	readonly destroy: readonly []
}

/**
 * Represents the options for the upstream reader.
 *
 * @remarks
 * The endpoints are grouped under the entity each configures: `repository`
 * takes the raw content host's `base`, its `branch`, and its `timeout`;
 * `registry` takes the registry's `base` and `timeout`. One raw content host
 * serves both the fleet's guides and this package's own vendored files, so one
 * group configures both. `concurrency` bounds requests in
 * flight and `retries` opts into per-request retry on a transport fault.
 * `limit` bounds the bytes read from one response body and `budget` bounds the
 * bytes read across a whole call, so neither one oversized answer nor many
 * small ones can exhaust the caller. Every request is unauthenticated and
 * follows no redirect.
 */
export interface UpstreamOptions {
	readonly repository?: {
		readonly base?: string
		readonly branch?: string
		readonly timeout?: number
	}
	readonly registry?: {
		readonly base?: string
		readonly timeout?: number
	}
	readonly concurrency?: number
	readonly retries?: number
	readonly limit?: number
	readonly budget?: number
	readonly on?: EmitterHooks<UpstreamEventMap>
	readonly error?: EmitterErrorHandler
}

/**
 * Describes the byte allowance one upstream call spends across every read it makes.
 *
 * @remarks
 * `remaining` is the budget less every byte spent, and it goes negative after a
 * read overshoots, so a caller tells a call that has nothing left (`remaining`
 * at or below zero) from one that spent past its budget (`remaining` below zero).
 */
export interface ReadAllowanceInterface {
	/** The bytes the call has left; negative after a read overshoots the budget. */
	readonly remaining: number
	/**
	 * Spends bytes a read consumed from the allowance.
	 *
	 * @param bytes - The decoded bytes the read consumed.
	 * @returns Nothing.
	 */
	spend(bytes: number): void
}

/**
 * Represents the committed vendored-file inventory as one call's reads are decided against.
 *
 * @remarks
 * `lookup` is the verdict of the inventory read itself, and every row of the
 * call inherits it when it is not `found`. `digests` maps a target-relative
 * destination to the exact bytes the inventory declares for it, `duplicates`
 * names every destination the inventory claims more than once, and `note` states
 * why a lookup that is not `found` produced no inventory. `surface` holds the
 * verified collision record when found and an empty collection otherwise.
 * `unreachable` is true only when the inventory request produced no HTTP response.
 */
export interface HostInventory {
	readonly lookup: Lookup
	readonly digests: ReadonlyMap<string, string>
	readonly duplicates: ReadonlySet<string>
	readonly note: string
	readonly surface: readonly SurfaceCollision[]
	readonly unreachable?: boolean
}

/**
 * Reports the outcome of one bounded read whose body is taken as text.
 *
 * @remarks
 * `content` carries the body only when `lookup` is `found`; otherwise it is
 * empty and `note` states what happened. A read that is not `found` is an answer
 * rather than a throw, which is what lets one dead row sit beside live ones.
 * `unreachable` is true only when the request produced no HTTP response.
 */
export interface TextReadResult {
	readonly lookup: Lookup
	readonly content: string
	readonly note: string
	readonly unreachable?: boolean
}

/**
 * Reports the outcome of one bounded read whose body is taken as exact bytes.
 *
 * @remarks
 * `hex` carries the body as lowercase hexadecimal, and only when `lookup` is
 * `found`; otherwise it is empty and `note` states what happened. Bytes rather
 * than text, because a vendored file is compared by digest and a decode would
 * change what is hashed.
 * `unreachable` is true only when the request produced no HTTP response.
 */
export interface BytesReadResult {
	readonly lookup: Lookup
	readonly hex: string
	readonly note: string
	readonly unreachable?: boolean
}

/**
 * Describes the upstream contract: the package's only network reader, and it never writes.
 *
 * @remarks
 * A per-package failure is collected as a verdict carrying its cause, not
 * thrown, so one unreachable package never costs the caller the rest of the
 * answer. The organization list is the exception: without it there is no fleet
 * to report, so an unreachable or malformed list is a coded failure.
 *
 * The vendored-file inventory is the other whole-answer read, and it fails
 * softly: an inventory that produces no answer fails every row of that call
 * rather than throwing, which is what leaves the caller one whole baseline to
 * fall back to instead of a mixture.
 */
export interface UpstreamInterface {
	readonly emitter: EmitterInterface<UpstreamEventMap>
	/**
	 * Looks up the highest eligible release each declared range admits.
	 *
	 * @param dependencies - The declared dependencies to look up.
	 * @returns One release verdict per dependency, in input order.
	 */
	lookup(dependencies: readonly Dependency[]): Promise<readonly Release[]>
	/**
	 * Fetches each named package's guide, beside the local mirror it answers for.
	 *
	 * @param names - The packages to fetch: the target's declared set, or the whole organization.
	 * @param current - The target's local mirrors as exact bytes, keyed by mirror path.
	 * @returns One mirror verdict per name, in input order.
	 */
	fetch(names: readonly string[], current: Snapshot): Promise<readonly Mirror[]>
	/**
	 * Reads each named vendored file from the repository, beside the target bytes it answers for.
	 *
	 * @param paths - The target-relative vendored paths to read.
	 * @param current - The target files as exact bytes, keyed by the same paths.
	 * @returns One file verdict per path, in input order.
	 */
	read(paths: readonly string[], current: Snapshot): Promise<readonly HostFile[]>
	/**
	 * Catalogs the published fleet from the registry's organization package list.
	 *
	 * @returns One row per published package, sorted by name.
	 */
	catalog(): Promise<readonly CatalogEntry[]>
	/** Reads the verified upstream inventory and its collision record. */
	inventory(allowance?: ReadAllowanceInterface): Promise<HostInventory>
	/**
	 * Tears the reader down, aborting every request in flight. Teardown is idempotent.
	 *
	 * @returns Nothing.
	 */
	destroy(): void
}

/**
 * Describes one staged, reversible mutation of one target directory.
 */
export interface WriteTransactionInterface {
	/** Names the resolved directory every path is written beneath. */
	readonly target: string
	/** Reports what each destination held when the transaction opened, in path order. */
	readonly expectations: readonly WriteExpectation[]
	/** Reports whether the transaction can still be committed or discarded. */
	readonly open: boolean
	/** Reports the lifecycle stage of the transaction. */
	readonly phase: WriteTransactionPhase
	/**
	 * Stages one text file.
	 *
	 * @param path - The target-relative path to write.
	 * @param content - The exact UTF-8 text the destination must hold.
	 * @returns Nothing.
	 */
	write(path: string, content: string): void
	/**
	 * Stages one byte-for-byte copy of a file that already exists on this host.
	 *
	 * @param path - The target-relative path to write.
	 * @param source - The resolved absolute path to copy the bytes from.
	 * @param executable - If `true`, the destination carries the executable bit; if `false`, it does not.
	 * @returns Nothing.
	 */
	copy(path: string, source: string, executable: boolean): void
	/**
	 * Establishes one directory inside the target, one segment at a time.
	 *
	 * @param path - The target-relative directory to establish.
	 * @returns The directory's identity and every segment this call created.
	 */
	establish(path: string): WriteDirectoryResult
	/**
	 * Marks one file for deletion at commit.
	 *
	 * @param path - The target-relative file to delete.
	 * @returns Nothing.
	 */
	remove(path: string): void
	/**
	 * Promotes every staged file and takes every marked file, or rolls the whole call back.
	 *
	 * @returns Every target-relative path whose destination changed: the files
	 * promoted, then the directories established, then the files taken.
	 */
	commit(): readonly string[]
	/**
	 * Abandons the transaction and removes everything it created.
	 *
	 * @returns Nothing.
	 */
	discard(): void
}
