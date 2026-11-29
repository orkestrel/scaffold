import type { Guard } from '@orkestrel/contract'
import type { EmitterHooks } from '@orkestrel/emitter'
import type {
	Artifact,
	ArtifactFinding,
	ArtifactGroup,
	Audit,
	Blueprint,
	BrowserExtension,
	CatalogEntry,
	CompilerEventMap,
	CompilerOptions,
	Dependency,
	Environment,
	Extension,
	ManifestScript,
	Mirror,
	Override,
	Plan,
	Question,
	Snapshot,
	StylesExtension,
	Surface,
} from './types.js'
import {
	andOf,
	arrayOf,
	enumerableKeys,
	holds,
	isArray,
	isBoolean,
	isFunction,
	isRecord,
	isString,
	literalOf,
	recordOf,
	stringOf,
	unionOf,
} from '@orkestrel/contract'
import {
	ARTIFACT_GROUPS,
	AXES,
	BIN_MODULE_PATTERN,
	CENTRAL_FILE_NAMES,
	CONTROL_CHARACTER_PATTERN,
	DEPENDENCY_NAME_PATTERN,
	ENVIRONMENTS,
	FRAMEWORKS,
	HEX_PATTERN,
	INVALID_PATH_CHARACTER_PATTERN,
	MANIFEST_PATH,
	MAX_ARTIFACT_BYTES,
	MAX_ARTIFACT_HEX_LENGTH,
	MAX_AUDIT_FINDINGS,
	MAX_COLLECTION_ITEMS,
	MAX_DEPENDENCY_NAME_LENGTH,
	MAX_NAME_LENGTH,
	MAX_PATH_LENGTH,
	MAX_RANGE_LENGTH,
	MAX_SCRIPT_LENGTH,
	NAME_PATTERN,
	RESERVED_SHEET_NAMES,
	SURFACES,
} from './constants.js'

/**
 * Narrows a value to a logical target-relative path.
 *
 * @param value - The candidate path.
 * @returns True if the value is a bounded relative path with no traversal, empty
 * segment, control character, or reserved syntax character; false otherwise.
 *
 * @remarks
 * Every path this package reads or writes passes here, so one law covers a
 * planned artifact, an override target, an audit finding, a guide mirror, and a
 * snapshot key. Rejecting `..`, a leading `/`, and a backslash at the guard is
 * what stops a caller-supplied path from naming a destination outside the
 * target. Host-location validation is a separate server boundary: this guard
 * does not reject a device spelling, a trailing dot or space, or a segment that
 * exceeds a host filesystem's byte ceiling.
 *
 * @example
 * ```ts
 * import { isPath } from '@orkestrel/scaffold'
 *
 * isPath('configs/src/tsconfig.core.json') // true
 * isPath('../secrets') // false
 * ```
 */
export function isPath(value: unknown): value is string {
	return holds(() => {
		if (!isString(value) || value.length === 0 || value.length > MAX_PATH_LENGTH) return false
		if (CONTROL_CHARACTER_PATTERN.test(value)) return false
		if (INVALID_PATH_CHARACTER_PATTERN.test(value)) return false
		for (const segment of value.split('/')) {
			if (segment === '' || segment === '.' || segment === '..') return false
		}
		return true
	})
}

/**
 * Narrows a value to exact lowercase hexadecimal bytes within one artifact's limit.
 *
 * @remarks
 * Two digits per byte, so an odd length is refused and empty content is valid.
 * The bound is exact rather than approximate: the encoding is ASCII, so the
 * string's length is twice the byte count it stands for.
 *
 * @example
 * ```ts
 * import { isHexContent } from '@orkestrel/scaffold'
 *
 * isHexContent('68690a') // true
 * isHexContent('68690A') // false
 * ```
 */
export const isHexContent: Guard<string> = stringOf({
	max: MAX_ARTIFACT_HEX_LENGTH,
	pattern: HEX_PATTERN,
})

/**
 * Narrows a value to text this package will accept as one artifact's content.
 *
 * @remarks
 * The bound is a code-unit ceiling rather than a byte count, because a string
 * of more code units than {@link MAX_ARTIFACT_BYTES} cannot encode within that
 * budget under any encoding this package writes. The exact UTF-8 measurement
 * belongs to the compiler and the writer, which are the places the bytes
 * are actually produced.
 */
export const isContent: Guard<string> = stringOf({ max: MAX_ARTIFACT_BYTES })

/**
 * Narrows a value to an array within the limit one public collection accepts.
 *
 * @param value - The candidate collection.
 * @returns True if the value is an array of no more than
 * `MAX_COLLECTION_ITEMS` items; false otherwise.
 *
 * @remarks
 * Compose this ahead of an element guard so the item count is settled before
 * anything walks the items. A throwing `length` accessor answers `false` here
 * rather than escaping as a thrown error.
 *
 * @example
 * ```ts
 * import { isCollection } from '@orkestrel/scaffold'
 *
 * isCollection(['manifest']) // true
 * isCollection('manifest') // false
 * ```
 */
export function isCollection(value: unknown): value is readonly unknown[] {
	return holds(() => isArray(value) && value.length <= MAX_COLLECTION_ITEMS)
}

/**
 * Narrows a manifest `exports` value to a map of subpaths.
 *
 * @param value - The declared `exports` value.
 * @returns True if the value is an object whose every key opens with `.`; false otherwise.
 *
 * @remarks
 * Node reads a string, an array, or an object whose keys are conditions, such as `import` and
 * `require`, as the root export alone, and refuses an object that mixes conditions with subpaths,
 * so a subpath can be added only to a subpath map. A value whose keys cannot be read answers
 * `false`.
 *
 * @example
 * ```ts
 * import { isSubpathMap } from '@orkestrel/scaffold'
 *
 * isSubpathMap({ '.': './index.js' }) // true
 * isSubpathMap({ import: './index.js' }) // false
 * ```
 */
export function isSubpathMap(value: unknown): value is Readonly<Record<string, unknown>> {
	return holds(() => isRecord(value) && Object.keys(value).every((key) => key.startsWith('.')))
}

/**
 * Narrows a value to one {@link Environment} a workspace may select.
 *
 * @example
 * ```ts
 * import { isEnvironment } from '@orkestrel/scaffold'
 *
 * isEnvironment('browser') // true
 * isEnvironment('worker') // false
 * ```
 */
export const isEnvironment: Guard<Environment> = literalOf(ENVIRONMENTS)

/**
 * Narrows a value to a surface an extension can extend.
 * @param value - The candidate surface.
 * @returns True if the value is a supported surface; false otherwise.
 * @example
 * ```ts
 * import { isSurface } from '@orkestrel/scaffold'
 *
 * isSurface('styles') // true
 * isSurface('themes') // false
 * ```
 */
export const isSurface: Guard<Surface> = literalOf(SURFACES)

/**
 * Narrows a value to a non-reserved sheet face name.
 * @param value - The candidate name.
 * @returns True if the name matches the workspace pattern and is not reserved; false otherwise.
 * @example
 * ```ts
 * import { isSheetName } from '@orkestrel/scaffold'
 *
 * isSheetName('print') // true
 * isSheetName('styles') // false
 * ```
 */
export function isSheetName(value: unknown): value is string {
	return (
		isString(value) &&
		value.length <= MAX_NAME_LENGTH &&
		NAME_PATTERN.test(value) &&
		!RESERVED_SHEET_NAMES.includes(value)
	)
}

/**
 * Narrows a value to the stem of a `src/bin` module.
 * @param value - The candidate stem.
 * @returns True if the stem matches `BIN_MODULE_PATTERN` within the name length cap and names no
 * centralized file; false otherwise.
 * @example
 * ```ts
 * import { isBinModule } from '@orkestrel/scaffold'
 *
 * isBinModule('reporter') // true
 * isBinModule('helpers') // false
 * ```
 */
export function isBinModule(value: unknown): value is string {
	return (
		isString(value) &&
		value.length <= MAX_NAME_LENGTH &&
		BIN_MODULE_PATTERN.test(value) &&
		!CENTRAL_FILE_NAMES.includes(value)
	)
}

/**
 * Narrows a value to a supported browser framework with distinct occupied axes.
 * @param value - The candidate extension.
 * @returns True if the value is an admitted extension; false otherwise.
 * @example
 * ```ts
 * import { isBrowserExtension } from '@orkestrel/scaffold'
 *
 * isBrowserExtension({ surface: 'browser', name: 'vue', axes: ['app'] }) // true
 * isBrowserExtension(undefined) // false
 * ```
 */
export const isBrowserExtension: Guard<BrowserExtension> = andOf(
	recordOf({
		surface: literalOf('browser'),
		name: literalOf(FRAMEWORKS),
		axes: andOf(isCollection, arrayOf(literalOf(AXES))),
	}),
	(extension: BrowserExtension) => new Set(extension.axes).size === extension.axes.length,
)

/**
 * Narrows a value to a named non-reserved stylesheet face.
 * @param value - The candidate extension.
 * @returns True if the value is an admitted extension; false otherwise.
 * @example
 * ```ts
 * import { isStylesExtension } from '@orkestrel/scaffold'
 *
 * isStylesExtension({ surface: 'styles', name: 'print' }) // true
 * isStylesExtension(undefined) // false
 * ```
 */
export const isStylesExtension: Guard<StylesExtension> = recordOf({
	surface: literalOf('styles'),
	name: isSheetName,
})

/**
 * Narrows a value to an extension of a supported surface.
 * @param value - The candidate extension.
 * @returns True if the value is an admitted extension; false otherwise.
 * @example
 * ```ts
 * import { isExtension } from '@orkestrel/scaffold'
 *
 * isExtension({ surface: 'styles', name: 'print' }) // true
 * isExtension(undefined) // false
 * ```
 */
export const isExtension: Guard<Extension> = unionOf(isBrowserExtension, isStylesExtension)

/**
 * Narrows a value to one {@link ArtifactGroup} a plan selects over.
 *
 * @example
 * ```ts
 * import { isArtifactGroup } from '@orkestrel/scaffold'
 *
 * isArtifactGroup('manifest') // true
 * isArtifactGroup('readme') // false
 * ```
 */
export const isArtifactGroup: Guard<ArtifactGroup> = literalOf(ARTIFACT_GROUPS)

/** Narrows a value to a bounded group selection. */
export const isArtifactGroups: Guard<readonly ArtifactGroup[]> = andOf(
	isCollection,
	arrayOf(isArtifactGroup),
)

/**
 * Narrows a value to the scoped package name a runtime dependency carries.
 *
 * @remarks
 * A dependency name reaches a path, because a workspace's guide mirror is
 * derived from it. Fixing the scope and admitting nothing but a bare name after
 * it is what keeps that derivation inside the directory the mirror belongs in.
 * A blueprint's development extras are deliberately wider and are measured by
 * the gate instead, which is why {@link isDependency} does not apply this.
 *
 * @example
 * ```ts
 * import { isDependencyName } from '@orkestrel/scaffold'
 *
 * isDependencyName('@orkestrel/router') // true
 * isDependencyName('@orkestrel/../etc') // false
 * ```
 */
export const isDependencyName: Guard<string> = stringOf({
	max: MAX_DEPENDENCY_NAME_LENGTH,
	pattern: DEPENDENCY_NAME_PATTERN,
})

/**
 * Narrows a value to a {@link Dependency}.
 *
 * @remarks
 * Structural and bounded: which names and ranges a blueprint may declare is a
 * gate law, reported as a {@link Question} carrying its accepted candidates, so
 * refusing it here would replace an answerable question with a bare `false`.
 *
 * @example
 * ```ts
 * import { isDependency } from '@orkestrel/scaffold'
 *
 * isDependency({ name: '@orkestrel/emitter', range: '^0.0.5' }) // true
 * isDependency({ name: '@orkestrel/emitter' }) // false
 * ```
 */
export const isDependency: Guard<Dependency> = recordOf(
	{
		name: stringOf({ min: 1, max: MAX_DEPENDENCY_NAME_LENGTH }),
		range: stringOf({ min: 1, max: MAX_RANGE_LENGTH }),
		optional: isBoolean,
	},
	['optional'],
)

/**
 * Narrows a value to a {@link ManifestScript}.
 *
 * @remarks
 * Structural and bounded, exactly as {@link isDependency} is: a script name
 * and a script command are free text a manifest may carry, and which values a
 * region writer is willing to overwrite is the caller's decision rather than
 * this guard's.
 *
 * @example
 * ```ts
 * import { isManifestScript } from '@orkestrel/scaffold'
 *
 * isManifestScript({ name: 'test', command: 'vitest run', accepted: [] }) // true
 * isManifestScript({ name: 'test', command: 'vitest run' }) // false
 * ```
 */
export const isManifestScript: Guard<ManifestScript> = recordOf({
	name: stringOf({ min: 1, max: MAX_SCRIPT_LENGTH }),
	command: stringOf({ min: 1, max: MAX_SCRIPT_LENGTH }),
	accepted: andOf(isCollection, arrayOf(stringOf({ min: 1, max: MAX_SCRIPT_LENGTH }))),
})

/**
 * Narrows a value to an {@link Override}.
 *
 * @remarks
 * Whether the path names a planned artifact is a gate law; whether it names a
 * destination at all is this guard's.
 *
 * @example
 * ```ts
 * import { isOverride } from '@orkestrel/scaffold'
 *
 * isOverride({ path: 'README.md', content: '# Title\n' }) // true
 * ```
 */
export const isOverride: Guard<Override> = recordOf({ path: isPath, content: isContent })

/**
 * Narrows a value to a {@link Blueprint}.
 *
 * @remarks
 * The whole closed record, its literal axes, and the count and length bounds
 * this package admits. The syntactic laws over a name, a version, a range, and
 * an engines floor stay with the gate, which reports each one as a
 * {@link Question} instead of refusing the value outright.
 *
 * @example
 * ```ts
 * import { isBlueprint } from '@orkestrel/scaffold'
 *
 * isBlueprint({ name: 'router', src: ['core'] }) // false — not the whole record
 * ```
 */
export const isBlueprint: Guard<Blueprint> = recordOf(
	{
		name: stringOf({ min: 1, max: MAX_NAME_LENGTH }),
		description: isString,
		keywords: andOf(isCollection, arrayOf(isString)),
		src: andOf(isCollection, arrayOf(isEnvironment)),
		app: andOf(isCollection, arrayOf(isEnvironment)),
		extensions: andOf(isCollection, arrayOf(isExtension)),
		styles: isBoolean,
		themes: isBoolean,
		dependencies: andOf(isCollection, arrayOf(isDependency)),
		peers: andOf(isCollection, arrayOf(isDependency)),
		extras: andOf(isCollection, arrayOf(isDependency)),
		version: isString,
		engines: isString,
		overrides: andOf(isCollection, arrayOf(isOverride)),
		bin: andOf(isCollection, arrayOf(isString)),
		setup: andOf(isCollection, arrayOf(literalOf('node', 'browser'))),
		guides: isBoolean,
		integration: isBoolean,
		conformance: isBoolean,
		tree: isBoolean,
		services: andOf(isCollection, arrayOf(isString)),
		vendors: andOf(isCollection, arrayOf(isString)),
		studies: isBoolean,
		global: isBoolean,
		isolation: isBoolean,
		showcase: isBoolean,
		journey: isBoolean,
		base: isBoolean,
		skills: isBoolean,
	},
	['description'],
)

/**
 * Narrows a value to an {@link Artifact}.
 *
 * @remarks
 * One branch per way content is produced, discriminated by `origin` and
 * narrowed by `ownership`. Each branch declares only the keys its branch has,
 * so a host artifact carrying `content`, a hydrated artifact carrying anything
 * but `content` ownership, and a template artifact carrying `hex` are all
 * refused rather than admitted to the wrong branch.
 *
 * @example
 * ```ts
 * import { isArtifact } from '@orkestrel/scaffold'
 *
 * isArtifact({ path: 'AGENTS.md', group: 'docs', ownership: 'presence', origin: 'host' }) // true
 * ```
 */
export const isArtifact: Guard<Artifact> = unionOf(
	recordOf(
		{
			path: isPath,
			group: isArtifactGroup,
			ownership: literalOf('presence', 'birth'),
			environment: isEnvironment,
			origin: literalOf('host'),
			source: isPath,
			pointer: isBoolean,
		},
		['environment', 'source', 'pointer'],
	),
	recordOf(
		{
			path: isPath,
			group: isArtifactGroup,
			ownership: literalOf('content'),
			environment: isEnvironment,
			origin: literalOf('host'),
			source: isPath,
			hex: isHexContent,
		},
		['environment', 'source'],
	),
	recordOf(
		{
			path: isPath,
			group: isArtifactGroup,
			ownership: literalOf('content', 'presence', 'birth'),
			environment: isEnvironment,
			origin: literalOf('template', 'computed'),
			content: isContent,
		},
		['environment'],
	),
)

/**
 * Narrows a value to a {@link Plan}.
 *
 * @remarks
 * A plan reaches the writer, and the writer has no question channel, so this
 * carries the whole law of the value: every artifact path, every claimed byte,
 * and the blueprint it was compiled from. An artifact at {@link MANIFEST_PATH}
 * must carry `birth` ownership. A plan claiming `content` or `presence` there
 * is refused because the compiler emits the manifest only as birth-owned.
 */
export const isPlan: Guard<Plan> = andOf(
	recordOf(
		{
			blueprint: isBlueprint,
			groups: isArtifactGroups,
			artifacts: andOf(isCollection, arrayOf(isArtifact)),
			hash: isHexContent,
		},
		['hash'],
	),
	(plan: Plan) =>
		plan.artifacts.every(
			(artifact) => artifact.path !== MANIFEST_PATH || artifact.ownership === 'birth',
		),
)

/**
 * Narrows a value to a {@link Question}.
 *
 * @example
 * ```ts
 * import { isQuestion } from '@orkestrel/scaffold'
 *
 * isQuestion({ field: 'src', message: 'Unknown environment', blocking: true }) // true
 * ```
 */
export const isQuestion: Guard<Question> = recordOf(
	{
		field: isString,
		message: isString,
		blocking: isBoolean,
		candidates: andOf(isCollection, arrayOf(isString)),
	},
	['candidates'],
)

/**
 * Narrows a value to an {@link ArtifactFinding}.
 *
 * @remarks
 * `observed` is required exactly where the mutation it precedes is held to it,
 * absent where the destination had no bytes to record, and optional where the
 * comparison may not have been made. Planned findings require `ownership`;
 * foreign findings forbid it because no artifact was planned for their path.
 *
 * That is the whole claim. This guard proves the shape a reader may destructure
 * and nothing about whether the verdict is one an audit could have reached: the
 * correlation between `ownership`, `drift`, and `observed` belongs to
 * {@link inferArtifactDrift}, and it is re-derived at the verb that acts on the finding.
 */
export const isArtifactFinding: Guard<ArtifactFinding> = unionOf(
	recordOf({
		path: isPath,
		group: isArtifactGroup,
		ownership: literalOf('content', 'presence', 'birth'),
		drift: literalOf('stale'),
		observed: isHexContent,
	}),
	recordOf({
		path: isPath,
		group: isArtifactGroup,
		drift: literalOf('foreign'),
		observed: isHexContent,
	}),
	recordOf({
		path: isPath,
		group: isArtifactGroup,
		ownership: literalOf('content', 'presence', 'birth'),
		drift: literalOf('missing'),
	}),
	recordOf(
		{
			path: isPath,
			group: isArtifactGroup,
			ownership: literalOf('content', 'presence', 'birth'),
			drift: literalOf('aligned'),
			observed: isHexContent,
		},
		['observed'],
	),
)

/**
 * Narrows a value to an {@link Audit}.
 *
 * @remarks
 * An audit reaches the writer and the destructive verb, so it is guarded as
 * strictly as the plan beside it. Findings use the sum of the producer
 * bounds: one per planned artifact, then one per unplanned snapshot path.
 */
export const isAudit: Guard<Audit> = recordOf({
	findings: andOf(
		(value: unknown): value is readonly unknown[] =>
			holds(() => isArray(value) && value.length <= MAX_AUDIT_FINDINGS),
		arrayOf(isArtifactFinding),
	),
	questions: andOf(isCollection, arrayOf(isQuestion)),
})

/**
 * Narrows a value to a {@link Mirror}.
 *
 * @remarks
 * `content` is the fetched guide text and `observed` is the local mirror's
 * exact bytes, so they carry different laws: one is content this package
 * writes, the other is the precondition that write is held to.
 */
export const isMirror: Guard<Mirror> = unionOf(
	recordOf(
		{
			name: isDependencyName,
			path: isPath,
			lookup: literalOf('found'),
			content: isContent,
			observed: isHexContent,
		},
		['observed'],
	),
	recordOf(
		{
			name: isDependencyName,
			path: isPath,
			lookup: literalOf('missing', 'unmatched', 'failed'),
			note: isString,
			observed: isHexContent,
		},
		['observed'],
	),
)

/**
 * Narrows a value to a {@link CatalogEntry}.
 *
 * @remarks
 * A row that found no version carries the cause instead, and neither branch may
 * carry the other's field.
 */
export const isCatalogEntry: Guard<CatalogEntry> = unionOf(
	recordOf({
		name: isDependencyName,
		lookup: literalOf('found'),
		version: isString,
		dependencies: andOf(isCollection, arrayOf(isDependency)),
		peers: andOf(isCollection, arrayOf(isDependency)),
	}),
	recordOf({
		name: isDependencyName,
		lookup: literalOf('missing', 'unmatched', 'failed'),
		note: isString,
	}),
)

/**
 * Narrows a value to a {@link Snapshot}.
 *
 * @param value - The candidate target snapshot.
 * @returns True if the value is a bounded plain record whose every key is a path and
 * whose every value is exact lowercase hexadecimal bytes; false otherwise.
 *
 * @remarks
 * Read through the shared total key lens, so an `ownKeys` trap that throws and a
 * throwing accessor both answer `false` rather than escaping. There is no
 * dictionary combinator upstream to compose this from: the key law and the
 * value law are both this package's own.
 *
 * @example
 * ```ts
 * import { isSnapshot } from '@orkestrel/scaffold'
 *
 * isSnapshot({ 'AGENTS.md': '68690a' }) // true
 * isSnapshot({ 'AGENTS.md': 'hi' }) // false
 * ```
 */
export function isSnapshot(value: unknown): value is Snapshot {
	return holds(() => {
		if (!isRecord(value)) return false
		const keys = enumerableKeys(value)
		if (keys === undefined || keys.length > MAX_COLLECTION_ITEMS) return false
		for (const key of keys) {
			if (!isPath(key) || !isHexContent(value[key])) return false
		}
		return true
	})
}

/**
 * Narrows a value to the compiler's initial listener record.
 *
 * @remarks
 * Every event is optional and every declared value is a function. A key outside
 * the compiler's event map is refused, so a listener wired to a misspelled
 * event fails at construction instead of never firing.
 */
export const isCompilerHooks: Guard<EmitterHooks<CompilerEventMap>> = recordOf(
	{
		compile: isFunction,
		audit: isFunction,
		block: isFunction,
		error: isFunction,
		destroy: isFunction,
	},
	true,
)

/**
 * Narrows a value to {@link CompilerOptions}.
 *
 * @example
 * ```ts
 * import { isCompilerOptions } from '@orkestrel/scaffold'
 *
 * isCompilerOptions({}) // true
 * isCompilerOptions({ retries: 2 }) // false
 * ```
 */
export const isCompilerOptions: Guard<CompilerOptions> = recordOf(
	{ on: isCompilerHooks, error: isFunction },
	true,
)
