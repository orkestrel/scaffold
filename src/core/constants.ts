import type {
	AppDefinition,
	ArtifactDrift,
	ArtifactGroup,
	Axis,
	BuildFormat,
	Environment,
	Framework,
	FrameworkDefinition,
	Lookup,
	Ownership,
	SrcDefinition,
	Surface,
	SurfaceTransfer,
	ToolchainHold,
} from './types.js'
import manifest from '../../package.json' with { type: 'json' }

/**
 * Lists the `Environment` values, frozen.
 *
 * @remarks
 * A blueprint's `src` and `app` axes are caller-supplied, so the gate measures
 * each selection against this list and reports it as the accepted candidates
 * when it rejects one. It is also the key order the per-environment matrices
 * are read in.
 */
export const ENVIRONMENTS: readonly Environment[] = Object.freeze(['core', 'browser', 'server'])

/** Lists the surfaces an extension may extend, frozen. */
export const SURFACES: readonly Surface[] = Object.freeze(['browser', 'styles'])

/** Lists the axes a browser extension may occupy, frozen. */
export const AXES: readonly Axis[] = Object.freeze(['src', 'app'])

/** Lists the supported browser frameworks, frozen. */
export const FRAMEWORKS: readonly Framework[] = Object.freeze(['vue'])

/** Describes the tooling and package boundaries of each browser framework, frozen. */
export const FRAMEWORK_MATRIX: Readonly<Record<Framework, FrameworkDefinition>> = Object.freeze({
	vue: Object.freeze({
		plugin: '@vitejs/plugin-vue',
		checker: 'vue-tsc',
		suffixes: Object.freeze(['vue']),
		refused: Object.freeze(['vue', '@vue/']),
		dependencies: Object.freeze({
			'@vitejs/plugin-vue': '^6.0.8',
			vue: '^3.5.40',
			'vue-tsc': '^3.3.7',
		}),
	}),
})

/** Names the base stylesheet marker. */
export const STYLES_ENTRY_PATH = 'src/styles/index.scss'

/** Names the themes build entry marker. */
export const THEMES_ENTRY_PATH = 'src/styles/themes/sheet.ts'

/** Names the themes stylesheet marker. */
export const THEMES_BARREL_PATH = 'src/styles/themes/index.scss'

/** Names the build entry beside each stylesheet marker. */
export const SHEET_ENTRY_NAME = 'sheet.ts'

/** Names the physical showcase output directory. */
export const SHOWCASE_PAGES_PATH = 'showcase'

/** Lists the development dependencies the styles surface adds, frozen. */
export const STYLES_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	sass: '^1.105.1',
})

/** Lists the names a styles extension cannot occupy, frozen. */
export const RESERVED_SHEET_NAMES: readonly string[] = Object.freeze([
	...ENVIRONMENTS,
	'bin',
	'styles',
	'themes',
	...FRAMEWORKS,
])

/**
 * Lists the `ArtifactGroup` values in plan order, frozen.
 *
 * @remarks
 * A compile that names no groups covers every one of them, so this list is the
 * default selection as well as the accepted candidates for a rejected one. The
 * order is the order a plan lists its artifacts in.
 */
export const ARTIFACT_GROUPS: readonly ArtifactGroup[] = Object.freeze([
	'manifest',
	'configs',
	'source',
	'tests',
	'guides',
	'docs',
	'orchestration',
])

/**
 * Lists the `Ownership` policies a planned artifact may carry, frozen.
 */
export const OWNERSHIPS: readonly Ownership[] = Object.freeze(['content', 'presence', 'birth'])

/**
 * Lists the `ArtifactDrift` classifications an audit emits, frozen.
 */
export const ARTIFACT_DRIFTS: readonly ArtifactDrift[] = Object.freeze([
	'aligned',
	'stale',
	'missing',
	'foreign',
])

/**
 * Lists the `Lookup` outcomes a registry check returns, frozen.
 */
export const LOOKUPS: readonly Lookup[] = Object.freeze(['found', 'missing', 'unmatched', 'failed'])

/**
 * Holds the build and export settings each published `src` environment contributes, frozen.
 *
 * @remarks
 * Per environment: the thin configuration files it adds under `configs/src`,
 * its Vitest project label, its `exports` subpath, and the module formats it
 * builds. Core alone occupies the package root, so it is the only environment
 * whose subpath is `.`; browser ships ES only because no CommonJS consumer
 * reaches it.
 */
export const SRC_MATRIX: Readonly<Record<Environment, SrcDefinition>> = Object.freeze({
	core: Object.freeze({
		configs: Object.freeze(['configs/src/vite.core.config.ts', 'configs/src/tsconfig.core.json']),
		project: 'src:core',
		path: '.',
		formats: Object.freeze<BuildFormat[]>(['es', 'cjs']),
	}),
	browser: Object.freeze({
		configs: Object.freeze([
			'configs/src/vite.browser.config.ts',
			'configs/src/tsconfig.browser.json',
		]),
		project: 'src:browser',
		path: './browser',
		formats: Object.freeze<BuildFormat[]>(['es']),
	}),
	server: Object.freeze({
		configs: Object.freeze([
			'configs/src/vite.server.config.ts',
			'configs/src/tsconfig.server.json',
		]),
		project: 'src:server',
		path: './server',
		formats: Object.freeze<BuildFormat[]>(['es', 'cjs']),
	}),
})

/**
 * Holds the configuration and runtime-entry settings each private `app` environment
 * contributes, frozen.
 *
 * @remarks
 * An application environment declares no exports, so it carries a runtime
 * entry instead of a subpath and formats. Core carries none because it is
 * shared logic the other environments import rather than a host that runs.
 */
export const APP_MATRIX: Readonly<Record<Environment, AppDefinition>> = Object.freeze({
	core: Object.freeze({
		configs: Object.freeze(['configs/app/tsconfig.core.json']),
		project: 'app:core',
	}),
	browser: Object.freeze({
		configs: Object.freeze([
			'configs/app/vite.browser.config.ts',
			'configs/app/tsconfig.browser.json',
		]),
		project: 'app:browser',
		entry: 'app/browser/index.html',
	}),
	server: Object.freeze({
		configs: Object.freeze([
			'configs/app/vite.server.config.ts',
			'configs/app/tsconfig.server.json',
		]),
		project: 'app:server',
		entry: 'app/server/main.ts',
	}),
})

/** Lists the configuration files a workspace that ships its own executable adds, frozen. */
export const BIN_CONFIGS: readonly string[] = Object.freeze([
	'configs/src/vite.bin.config.ts',
	'configs/src/tsconfig.bin.json',
])

/** Lists the configuration file a workspace with studies and a server application adds, frozen. */
export const BARREL_CONFIGS: readonly string[] = Object.freeze([
	'configs/app/vite.barrel.config.ts',
])

/** Names the executable entry, the `main` module of `src/bin`. */
export const BIN_ENTRY_PATH = 'src/bin/main.ts'

/** Names the built executable a bin workspace's manifest command runs. */
export const BIN_OUTPUT_PATH = 'dist/bin/main.js'

/** Lists the stems of the centralized files the architecture kind table names, which no `src/bin` module takes, frozen. */
export const CENTRAL_FILE_NAMES: readonly string[] = Object.freeze([
	'cloners',
	'combinators',
	'compilers',
	'constants',
	'contracts',
	'errors',
	'factories',
	'handlers',
	'helpers',
	'index',
	'inferers',
	'middlewares',
	'parsers',
	'plugins',
	'relations',
	'routes',
	'schemas',
	'seeders',
	'shapers',
	'templates',
	'types',
	'validators',
])

/**
 * Lists the paths a target receives from the vendored data root, frozen.
 *
 * @remarks
 * These are the files the fleet shares verbatim, and each target holds a copy
 * of the paths it selects: the licence, the harness permission file, the
 * session-start hooks, the shared policy
 * register, the shared policy proof, the shared policy plugin, the shared
 * configuration leaf and its proof, and the byte-identical root dotfiles.
 * A directory entry vendors everything beneath it.
 *
 * A plan carries the subset its target selects. The seed guide mirrors are
 * claimed separately by `blueprintToHostArtifacts` through {@link SEED_GUIDE_PATHS}.
 *
 * Neither the instruction canon nor the bench and MCP wiring is here. A target reads
 * its rules, its skills, its agent roles, its bench configuration, and its MCP
 * registrations from {@link CANON_PATHS} inside the installed package, so no
 * file scaffold leaves in a target names a path the target does not hold.
 * `blueprintToHostArtifacts` appends {@link CATALOG_AGENT_PATH} to what this list
 * selects, which is what keeps the list itself disjoint from the canon.
 */
export const HOST_PATHS: readonly string[] = Object.freeze([
	'LICENSE',
	'.claude/settings.json',
	'scripts',
	'tests/setupPolicy.ts',
	'tests/policy.test.ts',
	'tests/config.test.ts',
	'configs/helpers.ts',
	'configs/policy.ts',
	'.editorconfig',
	'.gitattributes',
	'.gitignore',
	'.oxfmtrc.json',
	'.oxlintrc.json',
	'.oxlintignore',
	'.prettierignore',
])

/**
 * Lists the instruction-canon paths staged for reading rather than for a target, frozen.
 *
 * @remarks
 * The root instruction documents, the orchestration contract every harness
 * bridge points at (`.agents/orchestration.md` and the split orchestration
 * directory `.agents/orchestration` beside it), the rule map's rules, the
 * skills, the templates, the transport contracts, the agent roles each harness
 * dispatches, the bench configuration, and the MCP registrations. A directory
 * entry covers everything beneath it.
 *
 * Staging walks these beside {@link HOST_PATHS}, so a release ships them and a
 * reader reaches them two ways: a scaffold checkout sitting beside the
 * repository, or the `node_modules/@orkestrel/scaffold/dist/host/` root inside
 * the installed package. The `AGENTS.md` pointer scaffold plans is what names
 * each location.
 *
 * This list, {@link HOST_PATHS}, and {@link REFERENCE_PATHS} are disjoint by
 * prefix in every direction: no member equals or sits beneath another list's
 * member. Staging depends on that, because
 * the walk covers the union and a path it discovers twice claims one storage
 * name twice, which refuses the stage.
 *
 * The plan claims paths inside the canon deliberately, and each has a reason.
 * `blueprintToDocumentArtifacts` claims `AGENTS.md` as this package's own
 * template pointer. `blueprintToHostArtifacts` claims
 * {@link CATALOG_AGENT_PATH}, because the catalog verb refuses a target that
 * lacks the file and repair restores its absence.
 *
 * A target therefore holds a file at a canon path only where the plan claims it.
 * That is the rule every verb obeys, and it is what makes a copy found anywhere
 * else superseded. A member this checkout no longer holds, `CLAUDE.md` since
 * Claude Code began reading `AGENTS.md` directly, stays listed for exactly that
 * reason: the stager ships nothing for it, `audit` reports a target's copy
 * `foreign`, and `overwrite` deletes it.
 */
export const CANON_PATHS: readonly string[] = Object.freeze([
	'AGENTS.md',
	'CLAUDE.md',
	'.claude/AGENTS.md',
	'.mcp.json',
	'.agents/orchestration.md',
	'.agents/orchestration',
	'.agents/platforms',
	'.agents/skills',
	'.agents/templates',
	'.agents/transports',
	'.claude/agents',
	'.claude/rules',
	'.claude/skills',
	'.codex/agents',
	'.codex/config.toml',
	'.cursor/mcp.json',
	'.cursor/rules',
	'.gemini/GEMINI.md',
	'.gemini/agents',
	'.gemini/mcp_config.json',
])

/**
 * Lists the reference paths staged for offline reading, frozen.
 *
 * @remarks
 * A directory entry covers everything beneath it. Reference membership grants
 * no target ownership and no instruction-canon membership. Keep this list,
 * {@link HOST_PATHS}, and {@link CANON_PATHS} disjoint by prefix in every
 * direction; duplicate discovery refuses the stage.
 */
export const REFERENCE_PATHS: readonly string[] = Object.freeze(['guides'])

/**
 * Lists the guide paths a generated workspace starts with, frozen.
 *
 * @remarks
 * `blueprintToHostArtifacts` claims these mirrors from {@link REFERENCE_PATHS}.
 * `selectHostPaths` excludes the workspace's own guide from that claim.
 */
export const SEED_GUIDE_PATHS: readonly string[] = Object.freeze([
	'guides/guide.md',
	'guides/scaffold.md',
])

/** Names the repository-relative path where the committed vendored-file inventory is served. */
export const HOST_INVENTORY_PATH = 'host.json'

/**
 * Lists the declared transfers of bare names to their ruled keepers, frozen.
 *
 * @remarks
 * `stageHost` admits each keeper into its name's recorded owner set and refuses a transfer
 * whose keeper alone claims the name. `.claude/rules/names.md` § Fleet name ownership rule 5
 * governs when a transfer is declared and removed.
 */
export const SURFACE_TRANSFERS: readonly SurfaceTransfer[] = Object.freeze([
	Object.freeze({ name: 'DEFLATE_BLOCK', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'DEFLATE_CHAIN_LIMIT', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'DEFLATE_HASH_MULTIPLIER', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'DEFLATE_HASH_SHIFT', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'DEFLATE_MATCH_LIMIT', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'DEFLATE_NICE_LENGTH', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'DEFLATE_TOO_FAR', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'DEFLATE_WINDOW', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEGBits', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEGComponent', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEGFrame', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEGHuffman', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEGScan', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEGTables', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_ARITHMETIC', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_FAST_BITS', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_IDCT', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_LOSSLESS', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_MARKERS', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_TAGS', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_YCBCR', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'JPEG_ZIGZAG', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNGFile', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNGHeader', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNG_ADAM7', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNG_CHANNELS', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNG_DEPTH_SCALES', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNG_DIMENSION_LIMIT', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNG_FILTERS', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNG_SAMPLE_LIMIT', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'PNG_SIGNATURE', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'RESAMPLE_LIMIT', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'RESAMPLE_PRECISION', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'Raster', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'ResampleKernel', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'checkRaster', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'computeAdler32', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'computeBicubicWeights', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'computeResampleValue', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'readJPEGHeader', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'readPNGFile', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'readPNGHeader', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'readPNGPixels', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'readPNGSample', keeper: 'image', roadmap: 218 }),
	Object.freeze({ name: 'unfilterPNG', keeper: 'image', roadmap: 218 }),
])

/**
 * Lists the vendored paths whose present bytes belong to each workspace, frozen.
 *
 * @remarks
 * These paths are copied into a workspace when absent and are never compared
 * or replaced while present. A workspace therefore stops receiving later
 * canonical updates to them. `.gitignore` takes that trade because its correct
 * rules differ by workspace, so scaffold cannot own its bytes.
 */
export const WORKSPACE_OWNED_PATHS: readonly string[] = Object.freeze(['.gitignore'])

/**
 * Lists the vendored paths a target receives with its executable bit set, frozen.
 *
 * @remarks
 * Declared rather than read from the staging host's filesystem, because that
 * reading is not portable: Windows carries no executable bit, so a host staged
 * there reports every file non-executable and every target receives hooks it
 * cannot run. Declaring the set here makes one checkout stage one manifest on
 * every host.
 *
 * Every entry is also a {@link HOST_PATHS} member or sits beneath one. A file
 * that must run when a target invokes it belongs here the moment it is vendored.
 */
export const EXECUTABLE_PATHS: readonly string[] = Object.freeze([
	'scripts/browsers.sh',
	'scripts/codex.sh',
	'scripts/cursor.sh',
	'scripts/deps.sh',
	'scripts/npm.sh',
	'scripts/ollama.sh',
])

/**
 * Lists the path prefixes whose contents instruct or wire an agent, frozen.
 *
 * @remarks
 * A path is grouped by what it governs rather than by where it sits: anything
 * beneath one of these prefixes is `orchestration`, and everything else that is
 * not source, tests, guides, docs, or a manifest is `configs`. A vendored path
 * and a foreign path found in a target are classified against the same list, so
 * an added harness directory is admitted once.
 */
export const ORCHESTRATION_PATH_PREFIXES: readonly string[] = Object.freeze([
	'.agents/',
	'.claude/',
	'.codex/',
	'.cursor/',
	'.gemini/',
	'.github/',
	'scripts/',
])

/**
 * Lists the exact root paths that wire an agent bench or own an orchestration directory, frozen.
 *
 * @remarks
 * `.mcp.json` registers MCP servers for the harness. `scripts` is the owned
 * directory whose members wire the development environment.
 */
export const ORCHESTRATION_PATH_NAMES: readonly string[] = Object.freeze(['.mcp.json', 'scripts'])

/**
 * Names the agent file whose marker-bounded package table the catalog verb alone owns.
 *
 * @remarks
 * A plan claims it at a canon path, because the catalog verb refuses a target
 * that lacks the file. `blueprintToHostArtifacts` appends it to the vendored
 * selection, and it reaches a release through the `.claude/agents` directory in
 * {@link CANON_PATHS} rather than through {@link HOST_PATHS}, which is what
 * keeps the two lists disjoint.
 *
 * It is claimed by presence rather than content, so a consumer's own edits to
 * the file survive every verb and only the catalog verb rewrites the region
 * inside the markers.
 */
export const CATALOG_AGENT_PATH = '.claude/agents/orkestrel.md'

/**
 * Names the marker opening the package table inside {@link CATALOG_AGENT_PATH}.
 *
 * @remarks
 * The catalog verb rewrites the region between this marker and
 * {@link CATALOG_END_MARKER} and leaves every other byte of the file alone,
 * so the writer and every proof that reads the rendered file read the pair from
 * here rather than repeating a literal that only agrees by inspection.
 */
export const CATALOG_START_MARKER = '<!-- orkestrel:catalog -->'

/**
 * Names the marker closing the package table inside {@link CATALOG_AGENT_PATH}.
 *
 * @remarks
 * It pairs with {@link CATALOG_START_MARKER}; a file missing either marker is
 * refused rather than rewritten.
 */
export const CATALOG_END_MARKER = '<!-- /orkestrel:catalog -->'

/**
 * Lists every canonical skill a target receives pointers for, frozen and alphabetical.
 *
 * @remarks
 * `blueprintToHostArtifacts` plans, for each name, the Claude bridge, the Codex
 * sidecar, and the derived `SKILL.md` pointer, so every harness discovers the
 * skill while its body, references, and scripts stay in the installed package.
 */
export const TARGET_SKILL_NAMES: readonly string[] = Object.freeze([
	'enterprise-bootstrap',
	'orkestrel-align',
	'orkestrel-build',
	'orkestrel-debrief',
	'orkestrel-dispatch',
	'orkestrel-falsify',
	'orkestrel-harden',
	'orkestrel-journey',
	'orkestrel-matrix',
	'orkestrel-parallel',
	'orkestrel-polish',
	'orkestrel-publish',
	'orkestrel-scout',
])

/** Names the inventory skeleton a workspace with declared service vendors is given once. */
export const SERVICE_SCRIPT_PATH = 'scripts/service.sh'

/** Names the shared Vitest global-setup module whose presence makes a workspace `global`. */
export const GLOBAL_SETUP_PATH = 'tests/setupGlobal.ts'

/** Names the browser-isolation guard module whose presence makes a workspace `isolation`. */
export const ISOLATION_SETUP_PATH = 'tests/setupIsolation.ts'

/** Names the package-owned guide-parity entry used by `test:guides` and to select the `guides` project. */
export const GUIDES_TEST_PATH = 'tests/guides.test.ts'

/** Names the generated packed-package proof every publishing workspace is planned at. */
export const DISTRIBUTION_TEST_PATH = 'tests/distribution.test.ts'

/** Names the content-owned harness imported by the generated distribution proof. */
export const DISTRIBUTION_SETUP_PATH = 'tests/setupDistribution.ts'

/**
 * Names the `prepublishOnly` row that runs the packed-package proof against a real registry.
 *
 * @remarks
 * The proof reads `import.meta.env.MODE`, so without `--mode release` it passes
 * on an unreachable registry instead of failing. The row therefore has one home
 * and both the script compiler and the manifest region writer read it from here.
 */
export const RELEASE_PROOF_COMMAND = 'npm run test:distribution -- --mode release'

/**
 * Names the cross-environment composition proof whose presence makes a workspace
 * `integration`.
 */
export const INTEGRATION_TEST_PATH = 'tests/integration.test.ts'

/** Names the manifest path every compiler plan emits with birth ownership. */
export const MANIFEST_PATH = 'package.json'

/**
 * Lists the top-level manifest keys in the order a compiled manifest emits them.
 *
 * @remarks
 * An entry write that creates an absent `bin`, `files`, or `exports` key places it before the
 * first declared key this list orders after it, so a created key lands where a born manifest
 * carries it.
 */
export const MANIFEST_KEY_ORDER: readonly string[] = Object.freeze([
	'name',
	'version',
	'private',
	'description',
	'keywords',
	'homepage',
	'bugs',
	'license',
	'repository',
	'bin',
	'files',
	'type',
	'sideEffects',
	'main',
	'module',
	'types',
	'exports',
	'publishConfig',
	'scripts',
	'dependencies',
	'devDependencies',
	'overrides',
	'peerDependencies',
	'peerDependenciesMeta',
	'devEngines',
	'engines',
])

/** Names the official-tooling drift proof whose presence makes a workspace `conformance`. */
export const CONFORMANCE_TEST_PATH = 'tests/conformance.test.ts'

/** Names the real-tree proof whose presence makes a workspace `tree`. */
export const TREE_TEST_PATH = 'tests/tree.test.ts'

/** Names the shared live-service readiness module every `service:<service>` project loads. */
export const SERVICE_SETUP_PATH = 'tests/setupServices.ts'

/**
 * Names the directory whose `<service>` directories hold each live service's proofs, where a
 * `*.test.ts` file at any depth registers the `service:<service>` project.
 */
export const SERVICE_TEST_ROOT = 'tests/services'

/** Matches a live service's name: one lowercase word of letters and digits, letter first. */
export const SERVICE_NAME_PATTERN = /^[a-z][a-z0-9]*$/

/**
 * Lists the names a live service cannot take, because its `tests/setup<Service>.ts` would be a
 * root setup module another role owns, such as `tests/setupBrowser.ts`.
 */
export const SERVICE_RESERVED_NAMES: readonly string[] = Object.freeze([
	'browser',
	'distribution',
	'global',
	'isolation',
	'policy',
	'server',
	'services',
	'study',
	'styles',
])

/**
 * Names the include the study project covers, where an exact-case `*.test.ts` file beneath
 * `tests/studies`, outside any `node_modules` or `.git` directory, makes a workspace `studies`.
 *
 * @remarks
 * The selector reads the include's population less Vitest's default exclude: an exact-case file
 * beneath `tests/studies`, nested or direct, whose name ends in `.test.ts`, outside any
 * `node_modules` or `.git` directory, which Vitest's default exclude never collects.
 */
export const STUDIES_TEST_INCLUDE = 'tests/studies/**/*.test.ts'

/** Names the Vite wrapper whose presence makes a workspace `showcase`. */
export const SHOWCASE_CONFIG_PATH = 'configs/app/vite.showcase.config.ts'

/** Names the Vite wrapper whose presence makes a workspace `journey`. */
export const JOURNEY_CONFIG_PATH = 'configs/app/vite.journey.config.ts'

/** Names the TypeScript wrapper whose presence makes a workspace `skills`. */
export const SKILLS_CONFIG_PATH = 'configs/agents/tsconfig.skills.json'

/** Matches the bare workspace name syntax: lowercase alphanumeric with hyphens, letter first. */
export const NAME_PATTERN = /^[a-z][a-z0-9-]*$/

/** Matches the stem of a `src/bin` module: lowercase letters and digits, letter first, no hyphen. */
export const BIN_MODULE_PATTERN = /^[a-z][a-z0-9]*$/

/**
 * Matches the runtime dependency name syntax: the `@orkestrel` scope and a bare name.
 *
 * @remarks
 * A dependency name reaches a path, because a workspace's guide mirror is
 * derived from it. Fixing the scope and forbidding everything but the bare name
 * after it is what stops a hand-built name from resolving outside the directory
 * the mirror belongs in.
 */
export const DEPENDENCY_NAME_PATTERN = /^@orkestrel\/[a-z][a-z0-9-]*$/

/**
 * Matches the package name syntax for a dependency this package does not publish.
 *
 * @remarks
 * A foreign package is one this package does not publish, so its name reaches
 * no path. It may carry any scope or no scope at all. Each name segment begins
 * with an alphanumeric character after an optional leading `@`, and the name
 * carries at most one `/`. No segment can therefore be `..`, and no backslash
 * is admitted, so the shape cannot express a traversal.
 */
export const FOREIGN_NAME_PATTERN = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/

/** Matches the exact `major.minor.patch` version syntax a blueprint declares. */
export const VERSION_PATTERN = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/

/**
 * Matches the exact caret-pinned pre-1.0 range accepted for an `@orkestrel/*` runtime dependency.
 *
 * @remarks
 * Pre-1.0 means any `0.x`, not `0.0.x`. The narrower form would refuse the first
 * fleet package to reach `0.1.0`, and `catalog` pins to whatever the registry
 * publishes, so a single minor release would block every later run against a
 * workspace that had already been pinned to it.
 */
export const ORKESTREL_RANGE_PATTERN = /^\^0\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/

/** Matches the registry-only semver subset accepted for a development extra's range. */
export const EXTRA_RANGE_PATTERN =
	/^(?:\^|~)?(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*)?$/

/**
 * Matches the exact `major.minor.patch` floor accepted for a foreign peer's range.
 *
 * @remarks
 * This is independent from {@link ENGINES_PATTERN}. An engine floors the Node
 * runtime a workspace supports, while a peer floors a tool the consumer
 * supplies. Either obligation may change without changing the other.
 */
export const FLOOR_RANGE_PATTERN = /^>=(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/

/** Matches the minimum-Node engine syntax a blueprint declares. */
export const ENGINES_PATTERN = /^>=(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/

/** Matches exact lowercase hexadecimal bytes: two digits per byte, and empty content is valid. */
export const HEX_PATTERN = /^(?:[0-9a-f]{2})*$/

/**
 * Matches the Unicode controls, formatting controls, and line and paragraph separators
 * rejected in text.
 */
export const CONTROL_CHARACTER_PATTERN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u

/** Matches the visible characters a target-relative path and a Markdown path cell both forbid. */
export const INVALID_PATH_CHARACTER_PATTERN = /[<>:"|?*\\]/

/**
 * Caps the bare workspace name length.
 *
 * @remarks
 * The registry caps a whole package name at 214 characters and the generated
 * scope `@orkestrel/` spends 11 of them.
 */
export const MAX_NAME_LENGTH = 203

/** Sets the maximum dependency package name length, scope included, as the registry caps it. */
export const MAX_DEPENDENCY_NAME_LENGTH = 214

/** Caps the length of one declared package range. */
export const MAX_RANGE_LENGTH = 2_048

/** Caps the length of one manifest script name or command. */
export const MAX_SCRIPT_LENGTH = 4_096

/** Caps the length of one path, matching the longest a supported filesystem accepts. */
export const MAX_PATH_LENGTH = 32_767

/** Sets the shortest name length at which a one-edit neighbor counts as a near name. */
export const SURFACE_EDIT_LENGTH = 6

/** Caps the items accepted in one public collection. */
export const MAX_COLLECTION_ITEMS = 1_000

/** Caps the columns one emitted line may occupy, matching `printWidth` in `.oxfmtrc.json`. */
export const PRINT_WIDTH = 100

/** Sets the columns one tab occupies when the formatter measures a line, matching `tabWidth`. */
export const TAB_WIDTH = 2

/** Caps the findings one audit can produce from a bounded plan and snapshot. */
export const MAX_AUDIT_FINDINGS = MAX_COLLECTION_ITEMS * 2

/** Caps the bytes accepted for one artifact. */
export const MAX_ARTIFACT_BYTES = 5_242_880

/** Caps the length of the hexadecimal string carrying one artifact's bytes. */
export const MAX_ARTIFACT_HEX_LENGTH = MAX_ARTIFACT_BYTES * 2

/**
 * Caps the decoded bytes accepted from one registry response.
 *
 * @remarks
 * The 2026-08-21 abbreviated-packument measurements were 8,647,138 bytes for
 * TypeScript, 8,077,438 for Playwright, 2,315,360 for `@types/node`, 2,298,256
 * for Vite, and 1,272,652 for Vitest. The bound leaves headroom above those
 * registry answers.
 */
export const MAX_REGISTRY_BYTES = 33_554_432

/**
 * Caps the decoded bytes accepted across one registry-reading call.
 *
 * @remarks
 * The 2026-08-21 browser-workspace registry set measured about 24 MiB. The
 * bound leaves headroom for that set to grow without making a call unbounded.
 */
export const MAX_TOTAL_REGISTRY_BYTES = 100_663_296

/** Caps the bytes accepted for one package or vendored-host manifest. */
export const MAX_MANIFEST_BYTES = 1_048_576

/** Caps the bytes retained across one whole plan or audit. */
export const MAX_TOTAL_ARTIFACT_BYTES = 104_857_600

/** Names the oldest Node version the generated toolchain supports. */
export const MINIMUM_NODE_VERSION = '22.18.0'

/** Names the oldest npm version the generated toolchain supports. */
export const MINIMUM_NPM_VERSION = '11.6.0'

/** Names the version a workspace starts at. */
export const DEFAULT_VERSION = '0.0.1'

/** Names the `engines.node` range a workspace starts with. */
export const DEFAULT_ENGINES = `>=${MINIMUM_NODE_VERSION}`

/**
 * Holds the `devEngines` record every generated manifest carries.
 *
 * @remarks
 * Every generated manifest names npm at the {@link MINIMUM_NPM_VERSION} floor with the `onFail`
 * key set to the `error` value, and no blueprint field varies that record. An npm at 10.9.0 or
 * later reads the `devEngines` record. Such an npm earlier than the floor refuses an install in a
 * generated workspace rather than resolving its dependency graph.
 * The neighbouring `DEFAULT_ENGINES` constant is the Node range, and a blueprint's `engines`
 * field does replace that one.
 */
export const WORKSPACE_DEV_ENGINES = Object.freeze({
	packageManager: Object.freeze({
		name: 'npm',
		version: `>=${MINIMUM_NPM_VERSION}`,
		onFail: 'error',
	}),
})

/** Holds the baseline tooling versions, before framework holds apply. */
export const BASE_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	'@orkestrel/contract': manifest.dependencies['@orkestrel/contract'],
	'@orkestrel/guide': manifest.devDependencies['@orkestrel/guide'],
	'@orkestrel/probe': manifest.devDependencies['@orkestrel/probe'],
	'@orkestrel/scaffold': `^${manifest.version}`,
	'@orkestrel/test': manifest.devDependencies['@orkestrel/test'],
	'@types/node': manifest.devDependencies['@types/node'],
	oxfmt: manifest.devDependencies.oxfmt,
	oxlint: manifest.devDependencies.oxlint,
	typescript: manifest.devDependencies.typescript,
	vite: manifest.devDependencies.vite,
	vitest: manifest.devDependencies.vitest,
})

/**
 * Holds foreign tool ranges required by selected browser frameworks, frozen.
 *
 * @remarks
 * A selected framework overrides the baseline floor with its held range. `audit` names the hold
 * where it would report a newer served major and reports a declaration past that hold. The
 * constants proof ties the held range to the baseline manifest and the framework's planned range.
 */
export const TOOLCHAIN_HOLDS: Readonly<Record<string, ToolchainHold>> = Object.freeze({
	typescript: Object.freeze({
		framework: 'vue',
		range: '^6.0.3',
		reason:
			'Vue workspaces require TypeScript 6.0.3 because no stable vue-tsc runs on TypeScript 7: vue-tsc resolves typescript/lib/tsc, which TypeScript 7.0.2 does not export, and the TypeScript 7.0 announcement directs Vue projects to stay on TypeScript 6.0',
	}),
})

/**
 * Lists the development dependencies that roll declarations up for published source.
 *
 * @remarks
 * The toolchain runs the compiler it already installs as a command, emitting one declaration per
 * module, and the extractor rolls that emit into the single file each published face ships.
 */
export const DECLARATION_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	'@microsoft/api-extractor': manifest.devDependencies['@microsoft/api-extractor'],
})

/** Lists the development dependencies a published browser `src` environment adds. */
export const SOURCE_BROWSER_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	'@vitest/browser-playwright': manifest.devDependencies['@vitest/browser-playwright'],
	playwright: manifest.devDependencies.playwright,
})

/**
 * Names the development dependency a browser or styles surface adds.
 *
 * @remarks
 * The package ships the `browse` binary, an MCP server that drives a rendered page and records
 * journeys, and `.claude/rules/quality.md` § Instruments names its registration.
 * `blueprintToDevDependencies` names the blueprints that receive it, and it withholds the
 * dependency from the workspaces {@link BROWSE_UPSTREAM} lists.
 */
export const BROWSE_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	'@orkestrel/browser': manifest.devDependencies['@orkestrel/browser'],
})

/**
 * Names the development dependency a browser application's journey axis adds.
 *
 * @remarks
 * Scaffold does not install this package, so its range is a seed. The planner withholds it
 * from the workspaces {@link CAPTURE_UPSTREAM} lists.
 *
 * @example
 * ```ts
 * import { CAPTURE_DEV_DEPENDENCIES } from '@orkestrel/scaffold'
 *
 * CAPTURE_DEV_DEPENDENCIES['@orkestrel/capture'] // '^0.0.20'
 * ```
 */
export const CAPTURE_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	'@orkestrel/capture': '^0.0.20',
})

/**
 * Lists the Orkestrel packages that publish a `/browser` entry, frozen.
 *
 * @remarks
 * A browser test project pre-bundles `<package>/browser` for each declared package listed here,
 * so a first import mid-run does not reload the page. Each listed package's vendored guide names
 * its own `/browser` specifier, and the constants test holds the list to the guide mirrors.
 *
 * @example
 * ```ts
 * import { BROWSER_ENTRIES } from '@orkestrel/scaffold'
 *
 * BROWSER_ENTRIES.includes('@orkestrel/router') // true
 * ```
 */
export const BROWSER_ENTRIES: readonly string[] = Object.freeze([
	'@orkestrel/browser',
	'@orkestrel/console',
	'@orkestrel/database',
	'@orkestrel/form',
	'@orkestrel/infer',
	'@orkestrel/mcp',
	'@orkestrel/pdf',
	'@orkestrel/router',
	'@orkestrel/table',
	'@orkestrel/test',
	'@orkestrel/train',
	'@orkestrel/worker',
	'@orkestrel/workflow',
])

/**
 * Lists the capture package and its fleet runtime dependency closure, frozen.
 *
 * @remarks
 * The sorted list includes `@orkestrel/capture` and its transitive `@orkestrel/*` dependencies
 * and peers, read from capture's installed manifests, and moves with the capture pin.
 * A listed workspace cannot receive the capture development dependency without closing a cycle.
 * Scaffold does not install capture, so the proof checks planning against this list; the
 * installed closure-equality proof lands when scaffold installs capture.
 *
 * @example
 * ```ts
 * import { CAPTURE_UPSTREAM } from '@orkestrel/scaffold'
 *
 * CAPTURE_UPSTREAM.includes('@orkestrel/process') // true
 * ```
 */
export const CAPTURE_UPSTREAM: readonly string[] = Object.freeze([
	'@orkestrel/capture',
	'@orkestrel/console',
	'@orkestrel/contract',
	'@orkestrel/emitter',
	'@orkestrel/html',
	'@orkestrel/markdown',
	'@orkestrel/ndjson',
	'@orkestrel/process',
	'@orkestrel/test',
	'@orkestrel/timeout',
])

/**
 * Lists the packages `@orkestrel/browser` depends on at runtime, directly or transitively, frozen.
 *
 * @remarks
 * A workspace this list names cannot declare `@orkestrel/browser`, because the declaration closes
 * a dependency cycle through the browser package's runtime dependencies. The list is the closure
 * of `dependencies` and `peerDependencies` over the installed manifests, sorted by name, and moves
 * with the `@orkestrel/browser` pin.
 */
export const BROWSE_UPSTREAM: readonly string[] = Object.freeze([
	'@orkestrel/abort',
	'@orkestrel/codec',
	'@orkestrel/contract',
	'@orkestrel/emitter',
	'@orkestrel/html',
	'@orkestrel/jsonrpc',
	'@orkestrel/markdown',
	'@orkestrel/mcp',
	'@orkestrel/pool',
	'@orkestrel/process',
	'@orkestrel/router',
	'@orkestrel/server',
	'@orkestrel/sse',
	'@orkestrel/timeout',
	'@orkestrel/tool',
	'@orkestrel/websocket',
])

/** Lists the development dependencies a private browser application adds. */
export const APP_BROWSER_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	...SOURCE_BROWSER_DEV_DEPENDENCIES,
	'@orkestrel/html': manifest.devDependencies['@orkestrel/html'],
})

/**
 * Names the tested dependency pair selected by the optional single-file showcase build.
 *
 * @example
 * ```ts
 * import { SHOWCASE_DEV_DEPENDENCIES } from '@orkestrel/scaffold'
 *
 * SHOWCASE_DEV_DEPENDENCIES['vite-plugin-singlefile'] // the showcase plugin range
 * ```
 */
export const SHOWCASE_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	'vite-plugin-singlefile': '2.3.3',
	vite: manifest.devDependencies.vite,
})

/** Names the scoped npm override required by the tested showcase plugin. */
export const SHOWCASE_OVERRIDES: Readonly<Record<string, Readonly<Record<string, string>>>> =
	Object.freeze({
		[`vite-plugin-singlefile@${SHOWCASE_DEV_DEPENDENCIES['vite-plugin-singlefile']}`]:
			Object.freeze({
				micromatch: 'npm:picomatch@2.3.2',
			}),
	})

/** Lists the development dependencies a private server application adds. */
export const APP_SERVER_DEV_DEPENDENCIES: Readonly<Record<string, string>> = Object.freeze({
	'@orkestrel/emitter': manifest.dependencies['@orkestrel/emitter'],
	'@orkestrel/middleware': '^0.0.41',
	'@orkestrel/router': '^0.0.28',
	'@orkestrel/server': '^0.0.34',
})
