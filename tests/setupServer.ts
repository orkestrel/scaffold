import type {
	Host,
	HostManifest,
	HostManifestEntry,
	MaterializerOptions,
	Worktree,
	UpstreamOptions,
	WriteTransactionPhase,
} from '@src/server'
import type {
	ArtifactFinding,
	Audit,
	Blueprint,
	HostFile,
	Plan,
	ScaffoldErrorCode,
	Snapshot,
	SurfaceTransfer,
} from '@src/core'
import type { CLICommand, CLIOptions, Verb } from '../src/bin/types.js'
import type { TestGuardCase, TestPathCase } from './setup.js'
import type { ChildProcess } from 'node:child_process'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Socket } from 'node:net'
import type { ExecuteOptions, ExecuteResult } from '@orkestrel/process'
import type { ESTree } from 'vite'
import type { ParseArgsOptionsConfig } from 'node:util'
import type { Entry as LaneEntry } from '../.agents/skills/orkestrel-parallel/scripts/lane.ts'
import type {
	Arguments as WaveArguments,
	Visit as WaveVisit,
} from '../.agents/skills/orkestrel-publish/scripts/wave.ts'
import type { BlockNode } from '@orkestrel/markdown'
import type { Matrix, MatrixCase, MatrixSubject, MatrixValue, StateScenario } from '@orkestrel/test'
import type { ScratchInterface, ScratchOptions } from '@orkestrel/test/server'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { stripTypeScriptTypes } from 'node:module'
import { resolveCompiler } from '../configs/helpers.js'
import { once } from 'node:events'
import {
	chmodSync,
	copyFileSync,
	cpSync,
	existsSync,
	globSync,
	linkSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	renameSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { connect, createServer as createSocketServer, isIP } from 'node:net'
import { availableParallelism, hostname as readHostname } from 'node:os'
import {
	basename,
	delimiter,
	dirname,
	isAbsolute,
	join,
	relative as relativePath,
	resolve as resolvePath,
	sep,
} from 'node:path'
import { createInterface } from 'node:readline'
import { text as consumeText } from 'node:stream/consumers'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deserialize } from 'node:v8'
import { gzipSync } from 'node:zlib'
import {
	attempt as captureResult,
	isArray,
	isRecord,
	isString,
	parseJSON,
} from '@orkestrel/contract'
import {
	buildExecuteResult,
	detach,
	execute,
	executeSync,
	mergeEnvironment,
	namesFile,
	readVariable,
	resolveExecutable,
} from '@orkestrel/process/server'
import { parseSync } from 'vite'
import { createMarkdown, flattenText, isTableNode, walkMarkdownNodes } from '@orkestrel/markdown'
import {
	APP_SERVER_DEV_DEPENDENCIES,
	BASE_DEV_DEPENDENCIES,
	blueprintToConfigArtifacts,
	blueprintToManifest,
	blueprintToTestArtifacts,
	BROWSE_DEV_DEPENDENCIES,
	CAPTURE_DEV_DEPENDENCIES,
	CONFIG_TEMPLATES,
	DECLARATION_DEV_DEPENDENCIES,
	DEPENDENCY_NAME_PATTERN,
	extractVersion,
	FRAMEWORK_MATRIX,
	SOURCE_BROWSER_DEV_DEPENDENCIES,
	CATALOG_AGENT_PATH,
	CATALOG_END_MARKER,
	CATALOG_START_MARKER,
	blueprintToDevDependencies,
	blueprintToEntries,
	contentToHex,
	blueprintToScripts,
	CANON_PATHS,
	Compiler,
	compareVersions,
	createBlueprint,
	DISTRIBUTION_SETUP_PATH,
	DISTRIBUTION_TEST_PATH,
	FLOOR_RANGE_PATTERN,
	HOST_PATHS,
	REFERENCE_PATHS,
	SEED_GUIDE_PATHS,
	blueprintToHostArtifacts,
	isDeferredPath,
	isScaffoldError,
	matchesArtifactDriftReachability,
	MAX_ARTIFACT_BYTES,
	MAX_COLLECTION_ITEMS,
	MAX_TOTAL_ARTIFACT_BYTES,
	TARGET_SKILL_NAMES,
} from '@src/core'
import {
	computeDigest,
	computeManifestDigest,
	isBranch,
	isCatalogEntries,
	isDependencies,
	isDependencyNames,
	isDigest,
	isEndpoint,
	isFilesystemPath,
	isHostManifest,
	isInventory,
	listAncestors,
	listFiles,
	isHostManifestEntry,
	isManifestRegionSet,
	isMaterializerHooks,
	isMaterializerOptions,
	isMirrors,
	isWorktree,
	isTimeout,
	isUpstreamHooks,
	isUpstreamOptions,
	Materializer,
	MAX_BRANCH_LENGTH,
	MAX_ENDPOINT_LENGTH,
	MAX_INVENTORY_PATHS,
	matchesExecutablePath,
	MAX_PATH_DEPTH,
	MAX_PATH_SEGMENT_BYTES,
	MAX_UPSTREAM_CONCURRENCY,
	MAX_UPSTREAM_RETRIES,
	MAX_UPSTREAM_TIMEOUT,
	pathToStorage,
	readFileHex,
	readFileText,
	readHostFloor,
	stageHost,
	readSurfaceCollisions,
	WriteTransaction,
} from '@src/server'
import { CLI } from '../src/bin/CLI.js'
import { GitQuery } from '../src/bin/GitQuery.js'
import { optionToName } from '../src/bin/helpers.js'
import {
	ENDED_STATES,
	HISTORY_STATES,
	PROCESS_TABLE,
	PROTOCOL,
	SOCKETS_DIRECTORY,
	classifyTicket,
	measurePeak,
	readStatusRow,
	renderEndpoint,
} from '../.agents/skills/orkestrel-parallel/scripts/lane.ts'
import { main as runSwapMain } from '../.agents/skills/orkestrel-publish/scripts/swap.ts'
import {
	STEPS,
	failed as failedWaveVisit,
	runVisit,
} from '../.agents/skills/orkestrel-publish/scripts/wave.ts'
import {
	collectDomains,
	parseMatrixText,
	resolveMatrixChain,
} from '../.agents/skills/enterprise-bootstrap/scripts/resolve.ts'
import {
	buildMatrixSubjects,
	captureError,
	collectMatrixOutcomes,
	collectMatrixValues,
	createRecorder,
	parseMatrixValue,
	requireValue,
	resolveMatrix,
	resolveRoot,
	traceMatrix,
	waitForCondition,
} from '@orkestrel/test'
import { createLoopback, createScratch, destroyScratch, supportsCase } from '@orkestrel/test/server'
import {
	buildBlueprint,
	buildContentArtifact,
	buildArtifactFinding,
	buildHostArtifact,
	buildPlan,
	buildQuestion,
	BROWSER_PLUGIN_DECLARATIONS,
	DEPENDENCY_TABLES,
	ENTRY_OBSERVATION_PATH,
	ENTRY_SUCCESS_TEST,
	ENTRY_PATH,
	ENTRY_PROJECT,
	ENTRY_PROJECT_PATH,
	ENTRY_VITE,
} from './setup.js'

/** Defines the package-owned project overlay for generated configuration parity. */
export const TEMPLATE_PROJECT_CONFIG = `// The template proofs spawn compilers and Chromium, so they run apart from the core pool.
export function templates(override?: UserConfig): UserConfig {
	return mergeOverride(
		{
			resolve,
			test: {
				name: { label: 'templates', color: 'cyan' },
				include: ['tests/src/core/templates.test.ts'],
				setupFiles: ['./tests/setup.ts'],
				environment: 'node',
				browser: { enabled: false },
			},
		},
		override,
	)
}

`

/**
 * Describes one command line beside the exact command it denotes.
 *
 * @remarks
 * `command` is written whole rather than as a patch over a default, so a test
 * comparing it exactly proves both what the reading produced and what it left
 * absent. An option the line did not carry has no key at all.
 */
export interface TestCommandCase {
	readonly label: string
	readonly argv: readonly string[]
	readonly command: CLICommand
}

/**
 * Describes one command line that denotes no command, beside what its refusal must name.
 *
 * @remarks
 * `mention` is the exact substring the message owes the reader — the word that
 * was wrong. Asserting on it rather than on the whole sentence is what keeps the
 * case a claim about diagnosis rather than about wording.
 */
export interface TestUsageCase {
	readonly label: string
	readonly argv: readonly string[]
	readonly mention: string
}

/**
 * Describes one audit beside whether the executable reads it as a clean run.
 *
 * @remarks
 * `clean` is a verdict rather than an exit code, so the table states the domain
 * fact and the test maps it onto the code constants. A table carrying the codes
 * would agree with them by construction and prove nothing about the mapping.
 */
export interface TestAuditCase {
	readonly label: string
	readonly audit: Audit
	readonly clean: boolean
}

/** Describes one boundary value a server guard decides, with the verdict it owes. */
export interface TestBoundaryCase {
	readonly label: string
	readonly guard: (value: unknown) => boolean
	readonly value: unknown
	readonly accepted: boolean
}

/** Describes one path a classifying predicate decides, with the verdict it owes. */
export interface TestMatchCase {
	readonly label: string
	readonly path: string
	readonly matched: boolean
}

/** Describes one target-relative path beside the vendored storage name it maps to. */
export interface TestStorageCase {
	readonly label: string
	readonly path: string
	readonly storage: string
}

/** Describes one text beside the digest a conforming SHA-256 owes it. */
export interface TestDigestCase {
	readonly label: string
	readonly content: string
	readonly digest: string
}

/** Describes one caller-supplied upstream endpoint, with the verdict the reader's law owes it. */
export interface TestEndpointCase {
	readonly label: string
	readonly base: string
	readonly accepted: boolean
}

/**
 * Describes one scripted HTTP reply the upstream fixture serves at one exact path.
 *
 * @remarks
 * Every field maps onto a real part of the response, so the fixture never
 * declares anything it does not send: the `content-length` it writes is the
 * wire body's actual byte count, `encoding` applies the named real content
 * encoding, and `chunked` omits the length header entirely. `held` accepts the
 * request and never answers it, which is how a timeout and an abort are put
 * under a test without touching a clock.
 */
export interface TestUpstreamReply {
	readonly status: number
	readonly body: string | Uint8Array
	readonly type?: string
	readonly location?: string
	readonly chunked?: boolean
	readonly encoding?: 'gzip'
	readonly held?: boolean
	readonly delay?: number
}

/**
 * Describes the declared range sets a published version carries in a packument.
 *
 * @remarks
 * Named for the manifest keys the registry serves rather than for what a reader
 * does with them, so a fixture can declare a development edge the reader is
 * required to ignore. Each map is name to range, exactly as the manifest
 * declares it.
 */
export interface TestPackumentEdges {
	readonly dependencies?: Readonly<Record<string, string>>
	readonly development?: Readonly<Record<string, string>>
	readonly peer?: Readonly<Record<string, string>>
}

/**
 * Describes one vendored file the repository fixture serves, beside the path it serves it at.
 *
 * @remarks
 * `path` is the target-relative destination, which the raw content host also
 * serves the file at, so one field addresses the request and the row alike. The
 * pair travels together because an inventory declares a digest over exactly
 * these bytes and a target's snapshot states the same bytes as hexadecimal, and
 * a test that let them drift would prove nothing about either.
 */
export interface TestVendoredFile {
	readonly path: string
	readonly content: string
}

/**
 * Describes one binding a parsed statement declares, with the shape a lift reads from it.
 *
 * @remarks
 * `parameters` and `returns` are the source slices the parser's own spans name,
 * so a declaration the formatter wrapped across lines reports the same values a
 * single-line one does. A binding whose value is not a function carries no
 * parameter and no return type.
 */
export interface TestDeclaration {
	readonly name: string
	readonly parameters: readonly string[]
	readonly returns: string | undefined
}

/**
 * Describes one statement of a parsed module, projected onto the fields a lift reads.
 *
 * @remarks
 * `syntax` names the declaration a named export wraps rather than the wrapper,
 * so an exported declaration and a bare one read alike and `exported` carries
 * the export kind on its own. A default export reports as
 * `ExportDefaultDeclaration`, because what it exports need not be a statement.
 * `declarations` covers the bindings a function declaration and a variable
 * declaration introduce; every other statement declares nothing a lift can name.
 * `specifier` is the module an import or a re-export names, which is what tells
 * a lift whether carrying the statement across into another module keeps
 * resolving. `text` is the statement's own source slice, which is what a lift
 * writes into the module it drives. `body` carries the statements a function
 * declaration's own body holds, projected the same way, and is empty for every
 * other statement.
 */
export interface TestStatement {
	readonly syntax: ESTree.Statement['type']
	readonly exported: 'value' | 'type' | undefined
	readonly specifier: string | undefined
	readonly declarations: readonly TestDeclaration[]
	readonly text: string
	readonly body: readonly TestStatement[]
}

/**
 * Describes a real HTTP server on loopback, scripted per path.
 *
 * @remarks
 * `paths` is every request line the server received, in arrival order, so a
 * test reads the exact URLs a reader built and how many times it built them.
 * `peak` is the most requests the server ever held open at once, which is the
 * only place a client's concurrency bound is directly observable. `arrival`
 * resolves when a scripted path is first requested, which is the happens-before
 * edge a cancellation test needs instead of a delay. `destroy` drops every
 * connection, including one the fixture is deliberately holding open, so a suite
 * never leaks a socket.
 */
export interface TestUpstreamInterface {
	readonly base: string
	readonly paths: readonly string[]
	readonly accepts: ReadonlyArray<string | undefined>
	readonly peak: number
	arrival(path: string): Promise<void>
	destroy(): Promise<void>
}

/** Describes the controllable protocol outcomes served by an Ollama fixture. */
export interface TestOllamaOptions {
	/** If `true`, `/api/show` reports the selected model; if `false`, it reports absence. */
	readonly present?: boolean
	/** If `true`, `/api/pull` reports completion; if `false`, it reports unfinished work. */
	readonly pull?: boolean
	/** If `true`, `/api/chat` reports completion; if `false`, it reports unfinished work. */
	readonly warm?: boolean
	/** Selects HTTP status responses independently from their protocol bodies. */
	readonly status?: TestOllamaStatus
}

/** Describes the HTTP status responses served by an Ollama fixture. */
export interface TestOllamaStatus {
	readonly version?: number
	readonly pull?: number
	readonly warm?: number
}

/** Describes one HTTP request received by the Ollama fixture. */
export interface TestOllamaRequest {
	readonly method: string | undefined
	readonly path: string | undefined
	readonly body: unknown
}

/** Describes a running protocol-faithful Ollama fixture. */
export interface TestOllamaInterface {
	readonly url: string
	readonly requests: readonly TestOllamaRequest[]
	destroy(): Promise<void>
}

/**
 * Describes the npm floor a proof needs, beside where a provisioned copy may land.
 *
 * @remarks
 * `floor` is the exact `major.minor.patch` version the declared range floors at rather
 * than the range itself, because it is both the comparison's right side and the version
 * a provisioning install asks the registry for. `prefix` is a directory the caller owns
 * and can remove; nothing lands there when the ambient npm already satisfies the
 * floor. `environment` is the record a provisioned `PATH` is prepended to, so a proof
 * that already pins npm settings keeps them.
 */
export interface TestNpmOptions {
	readonly floor: string
	readonly prefix: string
	readonly environment?: NodeJS.ProcessEnv
}

/**
 * Describes the npm a proof launches, beside the environment that resolves it.
 *
 * @remarks
 * `environment` is the whole record a spawn takes rather than a patch over one, because
 * a nested `npm run` inherits it and a manifest guard reads the version that inherited
 * `PATH` resolves. `version` is what the environment reported rather than what the
 * caller asked for, so an assertion can name the npm the proof actually ran under.
 */
export interface TestNpm {
	readonly version: string
	readonly environment: NodeJS.ProcessEnv
}

/** Carries the exit status of a session hook run and what it printed, trimmed. */
export interface TestHookResult {
	readonly status: number | null
	readonly output: string
}

/**
 * Describes how this host launches npm, as the spawn options a proof hands a child.
 *
 * @remarks
 * `command` is the executable name, and `shell` reports whether launching it needs one.
 * Neither is usable without the other, so they travel together: Windows installs npm as a
 * `.cmd` batch file, which Node refuses to launch directly after the batch-argument
 * hardening, and `spawnSync` returns `EINVAL` with a null status rather than an exit
 * code a caller can read. A registry probe that omits the shell is therefore false on
 * every Windows host, and the proofs behind it never run there.
 */
export interface TestNpmLauncher {
	readonly command: string
	readonly shell: boolean
}

/**
 * Describes the `@orkestrel/scaffold` pin a generated workspace carries after a re-pin.
 *
 * @remarks
 * `range` is what the compiler emitted, which names a published version; `version` is
 * what this checkout declares; `specifier` is the local archive reference written over
 * the range; and `resolved` is what the install recorded in the lockfile. Each is returned
 * rather than compared, because each pairing is a separate claim and a comparison belongs
 * to the case that makes it.
 */
export interface TestGeneratedPin {
	readonly range: string
	readonly version: string
	readonly specifier: string
	readonly resolved: string
}

/**
 * Describes a materialized generated workspace whose dependencies are installed.
 *
 * @remarks
 * `path` is where the workspace was materialized, so no caller repeats that directory's
 * name; `manifest` is the generated manifest as it was written back, so no caller
 * re-parses it; `environment` is the record every spawn against this workspace must
 * take, because a manifest floor refuses a nested `npm run` under any other; and `pin`
 * carries the re-pin's own readings.
 */
export interface TestGeneratedWorkspace {
	readonly path: string
	readonly manifest: Readonly<Record<string, unknown>>
	readonly environment: Readonly<NodeJS.ProcessEnv>
	readonly pin: TestGeneratedPin
}

/**
 * Describes one case a Vitest JSON report records under a test file.
 *
 * @remarks
 * `title` and `status` are the reporter's own values, carried unread, so a caller compares them
 * against the value it expects rather than this reader deciding which values exist.
 */
export interface TestReportCase {
	readonly title: unknown
	readonly status: unknown
}

/**
 * Describes one test file a Vitest JSON report records.
 *
 * @remarks
 * `name` is the absolute path the reporter wrote. `status` and `message` are the reporter's
 * file-level verdict and diagnostic, carried unread: a file that failed to collect carries its
 * error in `message` and no case at all. `cases` holds every case the file collected, in report
 * order.
 */
export interface TestReportFile {
	readonly name: string
	readonly status: unknown
	readonly message: unknown
	readonly cases: readonly TestReportCase[]
}

/**
 * Describes one run of a generated distribution proof, beside the workspace rewrite it takes.
 *
 * @remarks
 * `label` names the run and its report file. `arguments` follows the executable the release row
 * names. `timeout` bounds the run in milliseconds. `files` maps a workspace-relative path to the
 * text written there for this run alone; an empty map runs the workspace as generated.
 */
export interface TestReleaseScenario {
	readonly label: string
	readonly arguments: readonly string[]
	readonly timeout: number
	readonly files: Readonly<Record<string, string>>
}

/** Describes one finished run of a skill script: its exit, both streams, and its last JSON line. */
export interface TestSkillRun {
	readonly status: number | null
	readonly stdout: string
	readonly stderr: string
	readonly json: Record<string, unknown> | undefined
}

/** Names where a skill script runs and what its environment adds. */
export interface TestSkillRunOptions {
	readonly cwd?: string
	readonly env?: Readonly<Record<string, string>>
}

/**
 * Names the repository root, resolved from this file rather than from the process.
 *
 * @remarks
 * Anchoring here is what keeps a loader independent of the directory the runner
 * happened to start in. It is also a real absolute host path this platform
 * produced, so a test can measure the host-path law against it.
 */
export const WORKSPACE_ROOT = fileURLToPath(resolveRoot(import.meta))

export const SCRATCH_PREFIX = 'orkestrel-scaffold-'

/**
 * Lists the files of a built `@orkestrel/guide` checkout whose own exports serve a guide module.
 *
 * @remarks
 * Its `createGuide` claims `Checkout` for every guide text, which the installed guide parser never
 * reads from a guide without a Surface table, and its `createSource` reflects `Reflected` from every
 * environment, so a run tells this module apart from scaffold's.
 */
export const GUIDE_CHECKOUT_FILES = Object.freeze({
	'package.json': JSON.stringify({
		name: '@orkestrel/guide',
		exports: { '.': { require: './dist/index.cjs' } },
	}),
	'guides/guide.md': '# guide\n',
	'dist/index.cjs': [
		"exports.createGuide = () => ({ surface: () => [{ name: 'Checkout' }] })",
		"exports.createSource = () => ({ surface: () => [{ name: 'Reflected' }] })",
		'exports.extractSourceLines = () => []',
		'exports.isGuideError = () => false',
		'',
	].join('\n'),
})

/**
 * Names how this host launches npm, read once for every proof that spawns it.
 *
 * @remarks
 * Every argument the helpers in this module hand npm is a literal or a path they built,
 * so the shell the Windows branch selects has nothing to escape. Read
 * {@link TestNpmLauncher} for what each member decides.
 */
export const NPM_LAUNCHER: TestNpmLauncher = Object.freeze({
	command: process.platform === 'win32' ? 'npm.cmd' : 'npm',
	shell: process.platform === 'win32',
})

/**
 * Lists the tracked paths this repository records as executable.
 *
 * @returns The repository-relative paths git holds at mode `100755`, sorted.
 *
 * @remarks
 * Read from git's index rather than from the working tree, because the index
 * carries the bit on every host while the working tree does not: a Windows
 * checkout reports no executable bit at all. That is what lets one assertion
 * about the declared set hold wherever the suite runs.
 *
 * @example
 * ```ts
 * listExecutablePaths() // ['scripts/antigravity.sh', 'scripts/browsers.sh', …]
 * ```
 */
export function listExecutablePaths(): readonly string[] {
	const listing = execFileSync('git', ['ls-files', '--stage'], {
		cwd: WORKSPACE_ROOT,
		encoding: 'utf8',
		maxBuffer: 1024 * 1024 * 32,
	})
	return listing
		.split('\n')
		.filter((line) => line.startsWith('100755 ') && line.includes('\t'))
		.map((line) => line.slice(line.indexOf('\t') + 1))
		.sort()
}

/**
 * Reports whether this run's temporary directories resolve a recased name.
 *
 * @remarks
 * Derived from the shipped `supportsCase` probe, which writes two names differing
 * only by case into a temporary directory and reports whether the host kept them
 * apart. Folding is that answer negated, and the probe answers false on every
 * host refusal, so a host that refuses it reads as folding. The probe allocates
 * under the same temporary root a workspace lands in, so its answer binds the
 * directory a test actually writes to rather than the platform name: Windows
 * resolves case-insensitively by default but can mark a single directory
 * sensitive, and macOS ships either formatting. A suite proving a case verdict
 * asserts against this rather than assuming the host it was written on.
 */
export const CASE_INSENSITIVE: boolean = !supportsCase()

/**
 * Checks whether this host reaches an IPv4-mapped IPv6 loopback address.
 *
 * @returns True if a connection to `::ffff:127.0.0.1` reaches a listener bound to
 * `127.0.0.1`; false otherwise.
 * @throws When the host refuses the listener the reading opens, which answers nothing
 * about the address family and must not read as a refused connection.
 *
 * @remarks
 * A host built without an IPv6 stack refuses an `AF_INET6` connect with
 * `EAFNOSUPPORT`, so a fixture address rewritten into the `::ffff:` form reaches
 * nothing there while reaching the same listener on a host that carries the stack. A
 * proof asserting on what such an address delivered runs where this reports true. The
 * reading opens a real listener on `127.0.0.1` and closes it and the client socket on
 * every path, and it reaches no address beyond loopback.
 */
export async function supportsMappedLoopback(): Promise<boolean> {
	const loopback = await createLoopback(createSocketServer())
	const socket = connect(loopback.port, '::ffff:127.0.0.1')
	try {
		await once(socket, 'connect')
		return true
	} catch {
		return false
	} finally {
		socket.destroy()
		await loopback.destroy()
	}
}

/**
 * Reads the npm floor a manifest declares.
 *
 * @param manifest - The parsed `package.json` value.
 * @returns The exact `major.minor.patch` version the declared
 * `devEngines.packageManager.version` range floors at.
 * @throws When the value carries no `devEngines.packageManager.version`, or carries one
 * that is not a `>=` floor over an exact version.
 *
 * @remarks
 * A proof that installs a generated workspace reads the floor from the artifact rather
 * than from a constant, so a raised floor reaches the proof through the manifest the
 * compiler emitted instead of through a second declaration that can drift from it.
 * Absence throws rather than licensing the host's own npm: the guard exists because an
 * npm beneath the floor refuses the install, so a proof that fell back silently would
 * report that refusal as the package's own defect.
 *
 * @example
 * ```ts
 * readNpmFloor({ devEngines: { packageManager: { version: '>=11.6.0' } } }) // '11.6.0'
 * ```
 */
export function readNpmFloor(manifest: unknown): string {
	if (!isRecord(manifest) || !isRecord(manifest.devEngines)) {
		throw new Error('The manifest declares no devEngines record')
	}
	const manager: unknown = manifest.devEngines.packageManager
	if (!isRecord(manager)) {
		throw new Error('The manifest declares no devEngines.packageManager record')
	}
	const version: unknown = manager.version
	if (!isString(version) || !FLOOR_RANGE_PATTERN.test(version)) {
		throw new Error(
			'The manifest declares no devEngines.packageManager.version floor of the >=major.minor.patch form',
		)
	}
	return version.slice(2)
}

/**
 * Reads the version of the npm an environment launches.
 *
 * @param environment - The environment overrides a spawn takes. Default: this process's own.
 * @returns The exact version the entry {@link resolveNpmEntry} selects reports for its own
 * `--version`.
 * @throws Thrown when the environment resolves no npm entry, or when the run fails, carrying
 * what it wrote to standard error.
 *
 * @remarks
 * The reading merges the overrides over this process's environment and runs the entry
 * {@link spawnNpm} launches, through Node and never through a shell, so a version admitted
 * here is the version every spawn under the same overrides runs. The version comes from the
 * entry rather than from a manifest beside it, because the running npm is what a
 * `devEngines` guard reads.
 */
export function readNpmVersion(environment: NodeJS.ProcessEnv = process.env): string {
	const merged = mergeEnvironment(false, environment)
	const read = executeSync(
		{
			file: process.execPath,
			arguments: [resolveNpmEntry(merged), '--version'],
			environment: merged,
		},
		{ workspace: WORKSPACE_ROOT, strict: false },
	)
	if (read.failed) {
		throw new Error(`The npm this environment resolves refused --version: ${read.stderr}`)
	}
	return read.stdout.trim()
}

/**
 * Spawns npm through Node with bounded output and a case-folded child environment.
 *
 * @param args - The arguments passed literally to npm's JavaScript entry.
 * @param options - The workspace, environment additions, cancellation, and capture bounds.
 * @returns The process outcome, including nonzero exits and output truncation.
 * @throws When this host supplies no npm JavaScript entry.
 * @remarks Defaults to a 300000 ms timeout and 8388608 bytes per output stream. The inherited
 * npm entry selects the npm running the proof; standalone runs resolve the entry beside Node
 * or the real file behind the npm executable. No shell interprets the arguments.
 */
export function spawnNpm(
	args: readonly string[],
	options?: ExecuteOptions,
): Promise<ExecuteResult> {
	const environment = mergeEnvironment(false, options?.environment)
	return execute(
		{ file: process.execPath, arguments: [resolveNpmEntry(environment), ...args] },
		{ timeout: 300_000, limit: 8 * 1024 * 1024, strict: false, ...options, environment },
	)
}

/**
 * Resolves the npm JavaScript entry an environment launches.
 *
 * @param environment - The environment a spawn takes. Default: this process's own.
 * @returns The `npm-cli.js` file `npm_execpath` names, else the one beside the running
 * Node, else the real file behind the `npm` that {@link resolveTool} reaches on `PATH`.
 * @throws Thrown when none of those candidates is an `npm-cli.js` file.
 *
 * @remarks
 * npm names its own entry in `npm_execpath` for every script it runs, so a proof launched
 * through `npm run` resolves the npm running it. {@link readNpmVersion} and
 * {@link spawnNpm} both read this one resolution, which keeps the npm a proof admits the
 * npm it launches.
 *
 * @example
 * ```ts
 * resolveNpmEntry({ ...process.env, npm_execpath: '/opt/npm/bin/npm-cli.js' })
 * // '/opt/npm/bin/npm-cli.js' when that file exists
 * ```
 */
export function resolveNpmEntry(environment: NodeJS.ProcessEnv = process.env): string {
	const tool = resolveTool('npm', environment)
	const entry = [
		readVariable(environment, 'npm_execpath'),
		join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
		tool === undefined ? undefined : realpathSync(tool),
	].find(
		(candidate) =>
			candidate !== undefined && candidate.endsWith('npm-cli.js') && namesFile(candidate),
	)
	if (entry === undefined) throw new Error('The host supplies no npm-cli.js entry')
	return entry
}

/**
 * Provisions an npm at or above a declared floor, and the environment that launches it.
 *
 * @param options - The floor, the directory a provisioned copy may land in, and the
 * environment a provisioned `PATH` is prepended to.
 * @returns The version admitted, and the environment every spawn against the guarded
 * workspace must take.
 * @throws When provisioning fails, or when the provisioned copy still reports a version
 * beneath the floor.
 *
 * @remarks
 * A manifest declaring `devEngines.packageManager` refuses a host npm beneath its floor,
 * and it refuses every nested `npm run` under that install on the same reading, so a
 * proof driving such a workspace launches an admitted npm rather than the ambient one.
 * Prepending the provisioned `PATH` is what carries the selection down: a launcher form
 * that runs one version while the ambient copy stays on `PATH` leaves the guard reading
 * the ambient version and refusing. Naming the provisioned entry in `npm_execpath` is what
 * selects it for {@link spawnNpm}, which launches that entry before any `PATH` copy; a proof
 * run through an older `npm run` otherwise admits the provisioned npm and launches the
 * running one. The ambient npm is used unchanged when it satisfies the floor, so a
 * conforming host installs nothing and reaches no registry.
 */
export function provisionNpm(options: TestNpmOptions): TestNpm {
	const base = mergeEnvironment(false, options.environment)
	const ambient = readNpmVersion(base)
	if (compareVersions(ambient, options.floor) >= 0) {
		return { version: ambient, environment: base }
	}
	const bin = join(options.prefix, 'node_modules', '.bin')
	const provisioned = executeSync(
		{
			file: process.execPath,
			arguments: [
				resolveNpmEntry(base),
				'install',
				'--prefix',
				options.prefix,
				'--ignore-scripts',
				'--no-audit',
				'--no-fund',
				`npm@${options.floor}`,
			],
			environment: base,
		},
		{ workspace: WORKSPACE_ROOT, strict: false, timeout: 300_000 },
	)
	if (provisioned.failed) {
		throw new Error(
			`Provisioning npm@${options.floor} into ${options.prefix} failed: ${provisioned.stderr}`,
		)
	}
	const environment = mergeEnvironment(false, base, {
		PATH: `${bin}${delimiter}${readVariable(base, 'PATH') ?? ''}`,
		npm_execpath: join(options.prefix, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
	})
	const version = readNpmVersion(environment)
	if (compareVersions(version, options.floor) < 0) {
		throw new Error(
			`The npm provisioned at ${bin} reports ${version}, beneath the ${options.floor} floor`,
		)
	}
	return { version, environment }
}

/**
 * Reads the version a package manifest declares, from that manifest's text.
 *
 * @param text - The manifest's decoded bytes.
 * @returns The exact version the text declares.
 * @throws When the text is not a record, or declares no string version.
 *
 * @remarks
 * The reading stays textual rather than importing the manifest, because a built artifact
 * inlines its own copy of the same field at build time and the two must stay free to
 * disagree. A proof comparing them is what reports a pack that shipped a stale pin.
 *
 * @example
 * ```ts
 * readManifestVersion('{"name":"router","version":"0.0.1"}') // '0.0.1'
 * ```
 */
export function readManifestVersion(text: string): string {
	const parsed: unknown = JSON.parse(text)
	if (!isRecord(parsed)) throw new Error('The manifest is not a record')
	const version: unknown = Object.getOwnPropertyDescriptor(parsed, 'version')?.value
	if (!isString(version)) throw new Error('The manifest declares no version')
	return version
}

/**
 * Packs this checkout the way the registry serves it, and installs the archive into a consumer.
 *
 * @param workspace - The scratch directory this run owns, which receives `packed` and `consumer`.
 * @param environment - The environment every npm call takes, carrying the cache and the peer pins.
 * @returns A promise of the path of the archive the pack wrote and the consumer installed.
 * @throws Thrown when the pack fails, when it writes other than one archive, or when the install fails.
 * A child's failure carries its exit status and its signal beside what npm wrote, because a
 * child that never ran reports a negative status with an empty stream on each side.
 *
 * @remarks
 * Packing is what a distribution proof measures, so the consumer reaches this package through its
 * published exports alone and no caller resolves the checkout's source. The archive is installed
 * rather than linked, because a link skips the `files` list and the exports map, which is most of
 * what a distribution proof exists to read.
 */
export async function installPackedScaffold(
	workspace: ScratchInterface,
	environment: NodeJS.ProcessEnv,
): Promise<string> {
	const packed = workspace.ensure('packed')
	const consumer = workspace.ensure('consumer')
	const pack = await spawnNpm(
		['pack', '--json', '--ignore-scripts', '--pack-destination', packed],
		{ workspace: WORKSPACE_ROOT, environment, timeout: 0 },
	)
	if (pack.failed) {
		throw new Error(
			`The pack into ${packed} failed with status ${String(pack.code)} and signal ${String(pack.signal)}: ${pack.stdout}\n${pack.stderr}`,
		)
	}
	const archives = globSync('*.tgz', { cwd: packed })
	const [archive] = archives
	if (archive === undefined || archives.length !== 1) {
		throw new Error(`The pack did not write one archive into ${packed}: ${archives.join(', ')}`)
	}
	workspace.write(
		'consumer/package.json',
		'{"name":"scaffold-install-consumer","private":true,"type":"module"}\n',
	)
	const install = await spawnNpm(
		['install', '--ignore-scripts', '--no-audit', '--no-fund', join(packed, archive)],
		{ workspace: consumer, environment, timeout: 0 },
	)
	if (install.failed) {
		throw new Error(
			`Installing ${archive} into ${consumer} failed with status ${String(install.code)} and signal ${String(install.signal)}: ${install.stdout}\n${install.stderr}`,
		)
	}
	return join(packed, archive)
}

/**
 * Creates a distribution fixture in the system temporary directory with isolated dependency lookup.
 *
 * @param prefix - The scratch directory's name prefix.
 * @returns The owned fixture, removed by its destroy method.
 * @throws When allocation or Git initialization fails, or an ancestor contains node_modules.
 */
export function createDistributionScratch(prefix: string): ScratchInterface {
	const workspace = createScratch({ prefix })
	try {
		const inherited = listAncestors(workspace.path)
			.slice(1)
			.find((parent) => existsSync(join(parent, 'node_modules')))
		if (inherited !== undefined)
			throw new Error(`Distribution fixture inherits dependencies from ${inherited}`)
		createRepository(workspace.path)
		return workspace
	} catch (error) {
		workspace.destroy()
		throw error
	}
}

/**
 * Materializes one generated workspace from a blueprint expression and installs its dependencies.
 *
 * @param workspace - The scratch directory this run owns, already carrying the installed consumer.
 * @param archive - The packed archive {@link installPackedScaffold} returned.
 * @param blueprint - The blueprint expression the generating child evaluates, written as source.
 * @param environment - The environment the generating install takes, carrying the cache and pins.
 * @returns A promise of where the workspace was materialized, the manifest it carries, the environment
 * every spawn against it must take, and the readings behind its scaffold pin.
 * @throws Thrown when the generating child fails, when the manifest or the lockfile carries none of the
 * records this reads, or when the dependency install fails. A child's failure carries its exit
 * status and its signal beside what the run wrote, because a child that never ran reports a
 * negative status with an empty stream on each side.
 *
 * @remarks
 * The re-pin is what puts this checkout's own bytes under the workspace's gates: the emitted range
 * names a published version, and installing that would measure the previous release instead of this
 * one. The generated manifest declares a `devEngines.packageManager` floor, and npm refuses both the
 * install and every nested `npm run` beneath it rather than resolving the graph, so the floor is read
 * from the artifact that declares it and an admitted npm is provisioned against it. `provisionNpm`
 * throws when it cannot reach one, so nothing stands between it and the install; the install's own
 * message carries npm's output, which is where a refusal names itself.
 */
export async function installGeneratedWorkspace(
	workspace: ScratchInterface,
	archive: string,
	blueprint: string,
	environment: NodeJS.ProcessEnv,
): Promise<TestGeneratedWorkspace> {
	const consumer = workspace.ensure('consumer')
	const path = join(workspace.path, 'generated')
	const blocked = `The generated blueprint was blocked: ${blueprint}`
	workspace.write(
		'consumer/generate.mjs',
		[
			"import { Compiler, createBlueprint } from '@orkestrel/scaffold'",
			"import { Materializer } from '@orkestrel/scaffold/server'",
			`const blueprint = ${blueprint}`,
			'const compiler = new Compiler()',
			'const plan = compiler.compile(blueprint).plan',
			`if (plan === undefined) throw new Error(${JSON.stringify(blocked)})`,
			'compiler.destroy()',
			'const materializer = new Materializer()',
			`materializer.materialize(plan, ${JSON.stringify(path)})`,
			'materializer.destroy()',
		].join('\n'),
	)
	const generate = await execute(
		{ file: process.execPath, arguments: ['generate.mjs'] },
		{ workspace: consumer, strict: false, timeout: 0 },
	)
	if (generate.failed) {
		throw new Error(
			`Generating ${blueprint} into ${path} failed with status ${String(generate.code)} and signal ${String(generate.signal)}: ${generate.stdout}\n${generate.stderr}`,
		)
	}
	const version = readManifestVersion(readFileSync(join(WORKSPACE_ROOT, 'package.json'), 'utf8'))
	const emitted = workspace.read('generated/package.json')
	if (emitted === undefined) throw new Error('The generated workspace carries no package manifest')
	const manifest: unknown = JSON.parse(emitted)
	if (!isRecord(manifest)) throw new Error('The generated manifest is not a record')
	const devDependencies: unknown = Object.getOwnPropertyDescriptor(
		manifest,
		'devDependencies',
	)?.value
	if (!isRecord(devDependencies)) {
		throw new Error('The generated manifest carries no development dependencies')
	}
	const range: unknown = Object.getOwnPropertyDescriptor(
		devDependencies,
		'@orkestrel/scaffold',
	)?.value
	if (!isString(range)) throw new Error('The generated manifest pins no scaffold range')
	const specifier = `file:${relativePath(path, archive).replaceAll('\\', '/')}`
	Object.defineProperty(devDependencies, '@orkestrel/scaffold', {
		value: specifier,
		writable: true,
		enumerable: true,
		configurable: true,
	})
	workspace.write('generated/package.json', `${JSON.stringify(manifest, undefined, '\t')}\n`)
	const floor = readNpmFloor(manifest)
	const admitted = provisionNpm({ floor, prefix: workspace.ensure('npm'), environment })
	const dependencies = await spawnNpm(['install', '--ignore-scripts', '--no-audit', '--no-fund'], {
		workspace: path,
		environment: admitted.environment,
		timeout: 0,
	})
	if (dependencies.failed) {
		throw new Error(
			`Installing the generated workspace at ${path} failed with status ${String(dependencies.code)} and signal ${String(dependencies.signal)}: ${dependencies.stdout}\n${dependencies.stderr}`,
		)
	}
	const locked = workspace.read('generated/package-lock.json')
	if (locked === undefined) throw new Error('The generated install wrote no lockfile')
	const lock: unknown = JSON.parse(locked)
	if (!isRecord(lock)) throw new Error('The generated lockfile is not a record')
	const packages: unknown = Object.getOwnPropertyDescriptor(lock, 'packages')?.value
	if (!isRecord(packages)) throw new Error('The generated lockfile carries no packages')
	const scaffold: unknown = Object.getOwnPropertyDescriptor(
		packages,
		'node_modules/@orkestrel/scaffold',
	)?.value
	if (!isRecord(scaffold)) throw new Error('The generated lockfile carries no installed scaffold')
	const resolved: unknown = Object.getOwnPropertyDescriptor(scaffold, 'resolved')?.value
	if (!isString(resolved)) throw new Error('The installed scaffold records no resolved specifier')
	return {
		path,
		manifest,
		environment: admitted.environment,
		pin: { range, version, specifier, resolved },
	}
}

/**
 * Parses the test files a Vitest JSON report records.
 *
 * @param text - The report's text, as the `json` reporter wrote it to its output file.
 * @returns Every test file the report records, in report order, or undefined when the text is not
 * a report: it is not JSON, carries no `testResults` list, or holds a file entry with no string
 * `name` or no `assertionResults` list.
 *
 * @remarks
 * The whole report is refused rather than the malformed entry dropped, so a caller never receives
 * a partial file list as the run's. The parser narrows only the structure it walks; every verdict
 * field stays the reporter's value.
 *
 * @example
 * ```ts
 * parseVitestReport('{"testResults":[]}') // []
 * ```
 */
export function parseVitestReport(text: string): readonly TestReportFile[] | undefined {
	const report = parseJSON(text)
	if (!isRecord(report) || !isArray(report.testResults)) return undefined
	const files = report.testResults.map((result): TestReportFile | undefined => {
		if (!isRecord(result) || !isString(result.name) || !isArray(result.assertionResults)) {
			return undefined
		}
		return {
			name: result.name,
			status: result.status,
			message: result.message,
			cases: result.assertionResults.map((assertion) =>
				isRecord(assertion)
					? { title: assertion.title, status: assertion.status }
					: { title: undefined, status: undefined },
			),
		}
	})
	return files.every((file) => file !== undefined) ? files : undefined
}

/**
 * Builds the runs the release-mode proof drives against one generated workspace.
 *
 * @param release - The arguments of the release row, `--mode release` included.
 * @param ordinary - The same arguments without the mode.
 * @param configuration - The generated root configuration's text.
 * @param proof - The generated distribution proof's text.
 * @returns The release run and the ordinary run, then the rival runs: each fails a release run
 * without reaching the proof's registry gate.
 *
 * @remarks
 * The rivals are a configuration Vite cannot load, a proof that fails to collect on another
 * import, a proof whose own assertion fails, and a run its timeout ends. Each rewriting rival
 * writes its `files` for its own run alone, and the caller restores the generated text after it;
 * the `timeout` rival runs the workspace as generated and differs only in its timeout.
 */
export function buildReleaseScenarios(
	release: readonly string[],
	ordinary: readonly string[],
	configuration: string,
	proof: string,
): readonly TestReleaseScenario[] {
	return [
		{ label: 'release', arguments: release, timeout: 240_000, files: {} },
		{ label: 'ordinary', arguments: ordinary, timeout: 240_000, files: {} },
		{
			label: 'malformed',
			arguments: release,
			timeout: 240_000,
			files: { 'vite.config.ts': `${configuration}\nexport const =\n` },
		},
		{
			label: 'collection',
			arguments: release,
			timeout: 240_000,
			files: { [DISTRIBUTION_TEST_PATH]: `import './absent-module.js'\n${proof}` },
		},
		{
			label: 'assertion',
			arguments: release,
			timeout: 240_000,
			files: {
				[DISTRIBUTION_TEST_PATH]: [
					"import { expect, it } from 'vitest'",
					'',
					"it('asserts an unrelated value', () => {",
					'\texpect(1).toBe(2)',
					'})',
					'',
				].join('\n'),
			},
		},
		{ label: 'timeout', arguments: release, timeout: 1, files: {} },
	]
}

/** Defines the generated factory calls and expected labels for live instance proofs. */
export const GENERATED_INSTANCE_CASES = Object.freeze([
	Object.freeze({ label: 'src:browser', expression: 'srcBrowser()', prefix: '' }),
	Object.freeze({ label: 'src:vue', expression: 'srcVue()', prefix: '' }),
	Object.freeze({ label: 'app:browser', expression: 'appBrowser()', prefix: '' }),
	Object.freeze({ label: 'app:vue', expression: 'appVue()', prefix: '' }),
	Object.freeze({
		label: 'journey:desktop',
		expression: "appJourney({ name: 'desktop', width: 1280, height: 800 })",
		prefix: '',
	}),
	Object.freeze({
		label: 'journeyed',
		expression:
			"appJourney({ name: 'desktop', width: 1280, height: 800 }, undefined, { test: { name: { label: 'journeyed' } } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'src:styles',
		expression:
			"sheetProject('src:styles', { test: { include: ['tests/src/styles/index.test.ts'] } })",
		prefix: '',
	}),
	Object.freeze({ label: 'setup:browser', expression: 'setupBrowser()', prefix: '' }),
	Object.freeze({ label: 'integration', expression: 'integration()', prefix: '' }),
	Object.freeze({
		label: 'widgets',
		expression: "srcBrowser({ test: { name: { label: 'widgets' } } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'view',
		expression: "srcVue({ test: { name: { label: 'view' } } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'application',
		expression: "appBrowser({ test: { name: { label: 'application' } } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'component',
		expression: "appVue({ test: { name: { label: 'component' } } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'sheet',
		expression:
			"sheetProject('src:styles', { test: { name: { label: 'sheet' }, include: ['tests/src/styles/index.test.ts'] } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'setup',
		expression: "setupBrowser({ test: { name: { label: 'setup' } } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'composition',
		expression: "integration({ test: { name: { label: 'composition' } } })",
		prefix: '',
	}),
	Object.freeze({
		label: 'added',
		expression:
			"mergeOverride(base, { test: { name: { label: 'added' }, browser: { instances: [{ browser: 'chromium', headless: true }] } } })",
		prefix:
			"const base = srcBrowser()\nfor (const instance of base.test?.browser?.instances ?? []) instance.name = 'retained'\n",
	}),
])

/** Defines the real Vue component and browser setup proof a generated consumer renders. */
export const GENERATED_VUE_SETUP_FILES: Readonly<Record<string, string>> = Object.freeze({
	'app/vue/SetupComponent.vue': [
		'<script setup lang="ts">',
		"const message = 'Generated Vue setup renders'",
		'</script>',
		'<template><p data-setup="vue">{{ message }}</p></template>',
		'',
	].join('\n'),
	'tests/setupBrowser.ts': [
		"import type { App } from 'vue'",
		"import { createApp } from 'vue'",
		"import SetupComponent from '../app/vue/SetupComponent.vue'",
		'',
		'export function renderSetupComponent(container: HTMLElement): App<Element> {',
		'\tconst app = createApp(SetupComponent)',
		'\tapp.mount(container)',
		'\treturn app',
		'}',
		'',
	].join('\n'),
	'tests/setupBrowser.test.ts': [
		"import { renderSetupComponent } from './setupBrowser.js'",
		"import { expect, it } from 'vitest'",
		'',
		"it('renders the Vue component through the browser setup helper', () => {",
		"\tconst container = document.createElement('div')",
		'\tdocument.body.append(container)',
		'\tconst app = renderSetupComponent(container)',
		'\ttry {',
		"\t\texpect(container.querySelector('p')?.dataset.setup).toBe('vue')",
		"\t\texpect(container.querySelector('p')?.textContent).toBe(",
		"\t\t\t'Generated Vue setup renders',",
		'\t\t)',
		'\t} finally {',
		'\t\tapp.unmount()',
		'\t\tcontainer.remove()',
		'\t}',
		'})',
		'',
	].join('\n'),
})

/**
 * Builds a valid inert vendored-host manifest entry, with focused field replacements.
 *
 * @param fields - The entry fields to replace on the returned value.
 * @returns An entry carrying the requested fields over minimal defaults.
 */
export function buildHostManifestEntry(fields?: Partial<HostManifestEntry>): HostManifestEntry {
	const entry = { storage: 'AGENTS.md', destination: 'AGENTS.md', executable: false, ...fields }
	return { ...entry, digest: fields?.digest ?? computeDigest(`${entry.destination}\n`) }
}

/**
 * Builds a valid inert vendored-host manifest, with focused field replacements.
 *
 * @param fields - The manifest fields to replace on the returned value.
 * @returns A manifest carrying the requested fields over minimal defaults.
 */
export function buildHostManifest(fields?: Partial<HostManifest>): HostManifest {
	const membership = {
		entries: [
			buildHostManifestEntry(),
			buildHostManifestEntry({
				storage: 'scripts/deps.sh',
				destination: 'scripts/deps.sh',
				executable: true,
			}),
		],
		roots: ['.claude/rules'],
		surface: [],
		...fields,
	}
	return {
		...membership,
		digest:
			fields?.digest ??
			computeManifestDigest(membership.entries, membership.roots, membership.surface),
	}
}

/**
 * Builds a valid inert git working-tree state, with focused field replacements.
 *
 * @param fields - The worktree fields to replace on the returned value.
 * @returns A worktree carrying the requested fields over minimal defaults.
 */
export function buildWorktree(fields?: Partial<Worktree>): Worktree {
	return { tracked: ['AGENTS.md', 'guides/router.md'], dirty: [], ...fields }
}

/**
 * Builds a valid inert materializer option bag, with focused field replacements.
 *
 * @param fields - The option fields to replace on the returned value.
 * @returns Options carrying the requested fields over minimal defaults.
 */
export function buildMaterializerOptions(
	fields?: Partial<MaterializerOptions>,
): MaterializerOptions {
	return {
		host: 'dist/host',
		on: { write: createRecorder<readonly [unknown]>().handler },
		...fields,
	}
}

/**
 * Builds a valid inert upstream option bag, with focused field replacements.
 *
 * @param fields - The option fields to replace on the returned value.
 * @returns Options carrying the requested fields over minimal defaults.
 */
export function buildUpstreamOptions(fields?: Partial<UpstreamOptions>): UpstreamOptions {
	return {
		repository: {
			base: 'https://raw.githubusercontent.com/orkestrel',
			branch: 'main',
			timeout: 10_000,
		},
		registry: { base: 'https://registry.npmjs.org', timeout: 10_000 },
		concurrency: 6,
		retries: 1,
		limit: 1_048_576,
		budget: 16_777_216,
		on: { release: createRecorder<readonly [unknown]>().handler },
		...fields,
	}
}

/**
 * Builds every guard the server face publishes, with what each must accept.
 *
 * @returns One case per guard, freshly built.
 *
 * @remarks
 * `admits` names the hostile labels a guard answers `true` for. The inventory
 * guard states a count law rather than an element law, so it admits the
 * hostile arrays whose counts are inside its ceiling; every other server guard
 * refuses every one.
 */
export function buildServerGuardCases(): readonly TestGuardCase[] {
	return [
		{
			name: 'isFilesystemPath',
			guard: isFilesystemPath,
			accepted: [WORKSPACE_ROOT, 'C:/Users/sample/project', '../sibling', '.'],
			admits: [],
		},
		{
			name: 'isDigest',
			guard: isDigest,
			accepted: [computeDigest(''), computeDigest('hi\n')],
			admits: [],
		},
		{
			name: 'isInventory',
			guard: isInventory,
			accepted: [[], ['AGENTS.md'], Array.from({ length: MAX_INVENTORY_PATHS }, () => 'AGENTS.md')],
			admits: ['sparse array', 'oversized array'],
		},
		{
			name: 'isEndpoint',
			guard: isEndpoint,
			accepted: ['https://registry.npmjs.org', 'a'.repeat(MAX_ENDPOINT_LENGTH)],
			admits: [],
		},
		{ name: 'isBranch', guard: isBranch, accepted: ['main', 'release/0.1.x'], admits: [] },
		{ name: 'isTimeout', guard: isTimeout, accepted: [1, MAX_UPSTREAM_TIMEOUT], admits: [] },
		{
			name: 'isDependencyNames',
			guard: isDependencyNames,
			accepted: [[], ['@orkestrel/router', '@orkestrel/emitter']],
			admits: [],
		},
		{
			name: 'isDependencies',
			guard: isDependencies,
			accepted: [[], [{ name: '@orkestrel/emitter', range: '^0.0.5' }]],
			admits: [],
		},
		{
			name: 'isManifestRegionSet',
			guard: isManifestRegionSet,
			accepted: [
				{ pins: { runtime: [], development: [] }, scripts: [] },
				{
					pins: {
						runtime: [{ name: '@orkestrel/emitter', range: '^0.0.5' }],
						development: [],
					},
					scripts: [{ name: 'test', command: 'vitest run', accepted: [] }],
				},
				{
					pins: { runtime: [], development: [] },
					scripts: [],
					additions: {
						runtime: [],
						development: [{ name: 'typescript', range: '^6.0.3' }],
					},
				},
			],
			admits: [],
		},
		{
			name: 'isMirrors',
			guard: isMirrors,
			accepted: [
				[],
				[
					{
						name: '@orkestrel/router',
						path: 'guides/router.md',
						lookup: 'found',
						content: '# Router\n',
					},
				],
			],
			admits: [],
		},
		{
			name: 'isCatalogEntries',
			guard: isCatalogEntries,
			accepted: [
				[],
				[
					{
						name: '@orkestrel/router',
						lookup: 'found',
						version: '0.0.8',
						dependencies: [],
						peers: [],
					},
				],
				[
					{
						name: '@orkestrel/agent',
						lookup: 'found',
						version: '0.0.15',
						dependencies: [{ name: '@orkestrel/tool', range: '^0.0.10' }],
						peers: [],
					},
				],
			],
			admits: [],
		},
		{
			name: 'isHostManifestEntry',
			guard: isHostManifestEntry,
			accepted: [buildHostManifestEntry(), buildHostManifestEntry({ executable: true })],
			admits: [],
		},
		{
			name: 'isHostManifest',
			guard: isHostManifest,
			accepted: [buildHostManifest(), buildHostManifest({ entries: [], roots: [] })],
			admits: [],
		},
		{
			name: 'isWorktree',
			guard: isWorktree,
			accepted: [buildWorktree(), buildWorktree({ dirty: ['AGENTS.md'] })],
			admits: [],
		},
		{
			name: 'isMaterializerHooks',
			guard: isMaterializerHooks,
			accepted: [{}, { write: createRecorder<readonly [unknown]>().handler }],
			admits: [],
		},
		{
			name: 'isMaterializerOptions',
			guard: isMaterializerOptions,
			accepted: [{}, buildMaterializerOptions()],
			admits: [],
		},
		{
			name: 'isUpstreamHooks',
			guard: isUpstreamHooks,
			accepted: [{}, { release: createRecorder<readonly [unknown]>().handler }],
			admits: [],
		},
		{
			name: 'isUpstreamOptions',
			guard: isUpstreamOptions,
			accepted: [{}, buildUpstreamOptions()],
			admits: [],
		},
	]
}

/**
 * Lists every candidate the host-path law decides, with the verdict it owes.
 *
 * @remarks
 * The multi-byte pair is what proves the segment ceiling counts bytes rather
 * than code units: eighty-five three-byte characters sit exactly on it and
 * eighty-six are past it, while both are far inside any character count.
 */
export const FILESYSTEM_PATH_CASES: readonly TestPathCase[] = [
	{ label: 'POSIX absolute path', path: '/home/sample/project', accepted: true },
	{ label: 'Windows drive path', path: 'C:\\Users\\sample\\project', accepted: true },
	{
		label: 'Windows drive path with forward slashes',
		path: 'C:/Users/sample/project',
		accepted: true,
	},
	{ label: 'UNC share path', path: '\\\\server\\share\\project', accepted: true },
	{ label: 'bare relative directory', path: 'project', accepted: true },
	{ label: 'parent-relative directory', path: '../sibling', accepted: true },
	{ label: 'the current directory', path: '.', accepted: true },
	{ label: 'dot segment inside a path', path: 'project/./src', accepted: true },
	{
		label: 'segment at the byte ceiling',
		path: 'a'.repeat(MAX_PATH_SEGMENT_BYTES),
		accepted: true,
	},
	{ label: 'multi-byte segment at the byte ceiling', path: '\u20ac'.repeat(85), accepted: true },
	{
		label: 'at the depth ceiling',
		path: Array.from({ length: MAX_PATH_DEPTH }, () => 'a').join('/'),
		accepted: true,
	},
	{ label: 'empty string', path: '', accepted: false },
	{ label: 'trailing separator', path: 'project/', accepted: true },
	{ label: 'doubled separator', path: 'project//src', accepted: false },
	{ label: 'filesystem root alone', path: '/', accepted: false },
	{ label: 'ASCII control character', path: 'project/\u0007src', accepted: false },
	{ label: 'wildcard character', path: 'project/*', accepted: false },
	{ label: 'redirection character', path: 'project/a>b', accepted: false },
	{ label: 'colon outside the drive prefix', path: 'project/a:b', accepted: false },
	{ label: 'drive prefix after the first segment', path: 'project/C:/src', accepted: false },
	{ label: 'segment ending in a dot', path: 'project/src.', accepted: false },
	{ label: 'segment ending in a space', path: 'project/src ', accepted: false },
	{ label: 'reserved device name', path: 'project/nul', accepted: false },
	{ label: 'reserved device name with an extension', path: 'project/NUL.txt', accepted: false },
	{
		label: 'segment one byte past the ceiling',
		path: 'a'.repeat(MAX_PATH_SEGMENT_BYTES + 1),
		accepted: false,
	},
	{ label: 'multi-byte segment past the byte ceiling', path: '\u20ac'.repeat(86), accepted: false },
	{
		label: 'one segment past the depth ceiling',
		path: Array.from({ length: MAX_PATH_DEPTH + 1 }, () => 'a').join('/'),
		accepted: false,
	},
]

/**
 * Builds every boundary value the server's option, manifest, and inventory laws decide.
 *
 * @returns One case per boundary, freshly built.
 *
 * @remarks
 * Each ceiling appears twice, once on it and once one step past it, which pins
 * the guard to the constant beside it: a guard admitting one more or one fewer
 * than its declared ceiling fails here. It does not pin the constant's own
 * value, because both sides of the pair are written from that constant. The
 * byte ceilings are the exception and are written from the core constants, so
 * those cases fail if the server guard and core ever disagree.
 */
export function buildBoundaryCases(): readonly TestBoundaryCase[] {
	return [
		{
			label: 'upstream concurrency at the ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ concurrency: MAX_UPSTREAM_CONCURRENCY }),
			accepted: true,
		},
		{
			label: 'upstream concurrency one past the ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ concurrency: MAX_UPSTREAM_CONCURRENCY + 1 }),
			accepted: false,
		},
		{
			label: 'upstream concurrency below one',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ concurrency: 0 }),
			accepted: false,
		},
		{
			label: 'upstream concurrency that is not a whole number',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ concurrency: 4.5 }),
			accepted: false,
		},
		{
			label: 'upstream retries at zero',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ retries: 0 }),
			accepted: true,
		},
		{
			label: 'upstream retries one past the ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ retries: MAX_UPSTREAM_RETRIES + 1 }),
			accepted: false,
		},
		{
			label: 'upstream limit at the artifact ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ limit: MAX_ARTIFACT_BYTES }),
			accepted: true,
		},
		{
			label: 'upstream limit one byte past the artifact ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ limit: MAX_ARTIFACT_BYTES + 1 }),
			accepted: false,
		},
		{
			label: 'upstream budget at the total artifact ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ budget: MAX_TOTAL_ARTIFACT_BYTES }),
			accepted: true,
		},
		{
			label: 'upstream budget one byte past the total artifact ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ budget: MAX_TOTAL_ARTIFACT_BYTES + 1 }),
			accepted: false,
		},
		{
			label: 'repository timeout at the ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ repository: { timeout: MAX_UPSTREAM_TIMEOUT } }),
			accepted: true,
		},
		{
			label: 'repository timeout one past the ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ repository: { timeout: MAX_UPSTREAM_TIMEOUT + 1 } }),
			accepted: false,
		},
		{
			label: 'repository branch at the length ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ repository: { branch: 'a'.repeat(MAX_BRANCH_LENGTH) } }),
			accepted: true,
		},
		{
			label: 'repository branch one past the length ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ repository: { branch: 'a'.repeat(MAX_BRANCH_LENGTH + 1) } }),
			accepted: false,
		},
		{
			label: 'repository branch carrying a traversal',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ repository: { branch: 'main/../etc' } }),
			accepted: false,
		},
		{
			label: 'repository branch opening with a separator',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ repository: { branch: '/main' } }),
			accepted: false,
		},
		{
			label: 'registry endpoint one past the length ceiling',
			guard: isUpstreamOptions,
			value: buildUpstreamOptions({ registry: { base: 'a'.repeat(MAX_ENDPOINT_LENGTH + 1) } }),
			accepted: false,
		},
		{
			label: 'a setting written under the wrong entity',
			guard: isUpstreamOptions,
			value: { repository: { concurrency: 4 } },
			accepted: false,
		},
		{
			label: 'materializer options carrying an unknown key',
			guard: isMaterializerOptions,
			value: { retries: 2 },
			accepted: false,
		},
		{
			label: 'materializer hooks carrying a misspelled event',
			guard: isMaterializerOptions,
			value: { on: { written: createRecorder<readonly [unknown]>().handler } },
			accepted: false,
		},
		{
			label: 'a host that is not a filesystem path',
			guard: isMaterializerOptions,
			value: { host: 'dist/host*' },
			accepted: false,
		},
		{
			label: 'a manifest digest in uppercase',
			guard: isHostManifest,
			value: buildHostManifest({ digest: computeDigest('scaffold').toUpperCase() }),
			accepted: false,
		},
		{
			label: 'a manifest digest one digit short',
			guard: isHostManifest,
			value: buildHostManifest({ digest: computeDigest('scaffold').slice(1) }),
			accepted: false,
		},
		{
			label: 'a manifest entry mapping outside the target',
			guard: isHostManifest,
			value: buildHostManifest({
				entries: [buildHostManifestEntry({ destination: '../secrets' })],
			}),
			accepted: false,
		},
		{
			label: 'a manifest root outside the target',
			guard: isHostManifest,
			value: buildHostManifest({ roots: ['../secrets'] }),
			accepted: false,
		},
		{
			label: 'a manifest entry list past the collection ceiling',
			guard: isHostManifest,
			value: buildHostManifest({
				entries: Array.from({ length: MAX_COLLECTION_ITEMS + 1 }, () => buildHostManifestEntry()),
			}),
			accepted: false,
		},
		{
			label: 'an inventory at the ceiling',
			guard: isWorktree,
			value: buildWorktree({
				tracked: Array.from({ length: MAX_INVENTORY_PATHS }, () => 'AGENTS.md'),
			}),
			accepted: true,
		},
		{
			label: 'an inventory one path past the ceiling',
			guard: isWorktree,
			value: buildWorktree({
				tracked: Array.from({ length: MAX_INVENTORY_PATHS + 1 }, () => 'AGENTS.md'),
			}),
			accepted: false,
		},
		{
			label: 'an inventory carrying a traversal',
			guard: isWorktree,
			value: buildWorktree({ dirty: ['../secrets'] }),
			accepted: false,
		},
	]
}

/**
 * Runs a call and reports the coded reason it refused.
 *
 * @param call - The call under test.
 * @returns The raised error's code, or `undefined` when the call returned
 * normally or raised something that is not a {@link ScaffoldError}.
 *
 * @remarks
 * Asserting the code rather than the message is what keeps a refusal test bound
 * to the contract instead of to prose. Both non-refusals answer `undefined`, so
 * a test naming an expected code fails on either of them and no assertion can
 * pass because nothing was raised.
 */
export function captureScaffoldCode(call: () => unknown): ScaffoldErrorCode | undefined {
	const error = captureError(call)
	return isScaffoldError(error) ? error.code : undefined
}

/**
 * Runs a synchronous call and reports the message it refused with.
 *
 * @param call - The operation expected to raise a scaffold error.
 * @returns The scaffold error's message, or `undefined` when the call returned
 * normally or raised something that is not a scaffold error.
 */
export function captureScaffoldMessage(call: () => unknown): string | undefined {
	const error = captureError(call)
	return isScaffoldError(error) ? error.message : undefined
}

/**
 * Reads a module's statements off the parser Vite re-exports.
 *
 * @param source - The module text to parse.
 * @param name - The filename the parser reads the source language from.
 * @returns The program's top-level statements, in source order.
 *
 * @throws Thrown when the parser reports an error, naming the first one.
 *
 * @remarks
 * The subject is what a declaration carries, so a parser answers it and a
 * pattern does not: a pattern reports on one spelling of a declaration and goes
 * blind on the rest, and the vendored formatter wraps a declaration across as
 * many lines as its width needs. Every field is read from the parser's own
 * nodes and spans, so a reformatted source moves none of them.
 *
 * @example
 * ```ts
 * const [statement] = readStatements('export const value = 1\n', 'module.ts')
 * statement?.syntax // 'VariableDeclaration'
 * statement?.exported // 'value'
 * ```
 */
export function readStatements(source: string, name: string): readonly TestStatement[] {
	const parsed = parseSync(name, source)
	const [refusal] = parsed.errors
	if (refusal !== undefined) throw new Error(`The parser refused ${name}: ${refusal.message}`)
	const read: TestStatement[] = []
	const pending: Array<{
		readonly statements: readonly ESTree.Statement[]
		readonly into: TestStatement[]
	}> = [{ statements: parsed.program.body, into: read }]
	while (pending.length > 0) {
		const frame = pending.pop()
		if (frame === undefined) break
		for (const statement of frame.statements) {
			const wrapped =
				statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
			const declaration = wrapped === null ? undefined : wrapped
			const bindings: ReadonlyArray<{
				readonly name: string
				readonly shape: ESTree.Function | ESTree.ArrowFunctionExpression | undefined
			}> =
				declaration?.type === 'FunctionDeclaration'
					? declaration.id === null
						? []
						: [{ name: declaration.id.name, shape: declaration }]
					: declaration?.type === 'VariableDeclaration'
						? declaration.declarations.flatMap((declarator) => {
								if (declarator.id.type !== 'Identifier') return []
								const initializer = declarator.init
								const shape =
									initializer?.type === 'ArrowFunctionExpression' ||
									initializer?.type === 'FunctionExpression'
										? initializer
										: undefined
								return [{ name: declarator.id.name, shape }]
							})
						: []
			const body: TestStatement[] = []
			if (declaration?.type === 'FunctionDeclaration' && declaration.body !== null)
				pending.push({ statements: declaration.body.body, into: body })
			const declarations: readonly TestDeclaration[] = bindings.map((binding) => {
				const annotation = binding.shape?.returnType?.typeAnnotation
				return {
					name: binding.name,
					parameters: (binding.shape?.params ?? []).map((parameter) =>
						source.slice(parameter.start, parameter.end),
					),
					returns:
						annotation === undefined ? undefined : source.slice(annotation.start, annotation.end),
				}
			})
			frame.into.push({
				syntax: declaration?.type ?? statement.type,
				exported:
					statement.type === 'ExportNamedDeclaration' ||
					statement.type === 'ExportDefaultDeclaration' ||
					statement.type === 'ExportAllDeclaration'
						? (statement.exportKind ?? 'value')
						: undefined,
				specifier:
					statement.type === 'ImportDeclaration' ||
					statement.type === 'ExportNamedDeclaration' ||
					statement.type === 'ExportAllDeclaration'
						? statement.source?.value
						: undefined,
				declarations,
				text: source.slice(statement.start, statement.end),
				body,
			})
		}
	}
	return read
}

/**
 * Reads the module specifier of every import a parsed module writes, in source order.
 *
 * @param source - The module text to parse.
 * @param name - The filename the parser reads the source language from.
 * @returns One entry per import: the module it names, or `undefined` where the argument is not a
 * string the reading can resolve.
 *
 * @throws Thrown when the parser reports an error, naming the first one.
 *
 * @remarks
 * The subject is what a module imports, so a parser answers it and a pattern does
 * not: a pattern matches a specifier written inside a string literal or a comment
 * and reports a module the source never imports. The reading covers a static
 * import, a re-export carrying a source, a dynamic `import()`, and a `require`
 * call, which are the forms that name another module at runtime, and it reads a
 * type-only import as an import because that specifier must resolve too. It
 * resolves a string literal and a template literal with no expressions; every
 * other argument reports `undefined`, because an argument assembled at runtime
 * names no module a caller can rule on. The reading omits an `import()` in type
 * position (`TSImportType`), a load through a binding some other name holds, and
 * a member-expression call such as `require.resolve` or `import.meta.resolve`.
 *
 * @example
 * ```ts
 * readSpecifiers("export { join } from 'node:path'\n", 'module.ts') // ['node:path']
 * readSpecifiers('await import(held)\n', 'module.ts') // [undefined]
 * ```
 */
export function readSpecifiers(source: string, name: string): ReadonlyArray<string | undefined> {
	const parsed = parseSync(name, source)
	const [refusal] = parsed.errors
	if (refusal !== undefined) throw new Error(`The parser refused ${name}: ${refusal.message}`)
	// Each entry is the node naming the module, kept with its offset so the stack
	// walk's own order never reaches the caller.
	const read: Array<{ readonly start: number; readonly named: Record<string, unknown> }> = []
	const pending: unknown[] = [parsed.program]
	while (pending.length > 0) {
		const node = pending.pop()
		if (isArray(node)) {
			for (const child of node) pending.push(child)
			continue
		}
		if (!isRecord(node)) continue
		for (const child of Object.values(node)) pending.push(child)
		const start = node.start
		if (typeof start !== 'number') continue
		const origin = node.source
		if (
			node.type === 'ImportDeclaration' ||
			node.type === 'ExportAllDeclaration' ||
			node.type === 'ExportNamedDeclaration' ||
			node.type === 'ImportExpression'
		) {
			// A local export list carries no source, so it names no module at all. Every
			// other form here carries the node its own specifier is written in.
			if (isRecord(origin)) read.push({ start, named: origin })
			continue
		}
		if (node.type !== 'CallExpression') continue
		const callee = node.callee
		if (!isRecord(callee) || callee.type !== 'Identifier' || callee.name !== 'require') continue
		const [argument] = isArray(node.arguments) ? node.arguments : []
		if (isRecord(argument)) read.push({ start, named: argument })
	}
	return read
		.sort((first, second) => first.start - second.start)
		.map(({ named }) => {
			if (isString(named.value)) return named.value
			const expressions = named.expressions
			if (named.type !== 'TemplateLiteral' || !isArray(expressions) || expressions.length > 0)
				return undefined
			const [quasi] = isArray(named.quasis) ? named.quasis : []
			if (!isRecord(quasi)) return undefined
			const held = quasi.value
			return isRecord(held) && isString(held.cooked) ? held.cooked : undefined
		})
}

/**
 * Builds a vendored-host manifest that matches its own membership.
 *
 * @param fields - The membership to replace on the returned value.
 * @returns A manifest whose digest is computed from the membership it carries.
 *
 * @remarks
 * Declares staged storage paths and directory roots. Unlike {@link buildHostManifest},
 * this fixture accepts no digest override.
 */
export function buildStagedManifest(fields?: Partial<Omit<HostManifest, 'digest'>>): HostManifest {
	const membership = {
		entries: [
			buildHostManifestEntry(),
			buildHostManifestEntry({
				storage: 'claude/rules/names.md',
				destination: '.claude/rules/names.md',
			}),
		],
		roots: ['.claude', '.claude/rules'],
		surface: [],
		...fields,
	}
	return {
		...membership,
		digest: computeManifestDigest(membership.entries, membership.roots, membership.surface),
	}
}

/**
 * Writes a real vendored host root a reader can be measured against.
 *
 * @param workspace - The temporary workspace the root is written into.
 * @param relative - The workspace-relative directory to write it at.
 * @param manifest - The manifest to write, and the entries to write storage for.
 * @returns The host root's absolute path.
 *
 * @remarks
 * Each storage file carries the destination it answers for as its content, so
 * every file has bytes of its own and a read that returned the wrong one is
 * visible in the assertion rather than in a length. A destination
 * {@link SKILL_CANON_FILES} names carries that text instead, because hydration
 * derives a skill pointer from the canonical frontmatter.
 */
export function createHostRoot(
	workspace: ScratchInterface,
	relative: string,
	manifest: HostManifest,
): string {
	const root = workspace.ensure(relative)
	for (const entry of manifest.entries) {
		workspace.write(
			`${relative}/${entry.storage}`,
			SKILL_CANON_FILES[entry.destination] ?? `${entry.destination}\n`,
		)
	}
	workspace.write(`${relative}/manifest.json`, `${JSON.stringify(manifest, null, '\t')}\n`)
	return root
}

/**
 * Stages this checkout's real vendored host into a temporary workspace.
 *
 * @param workspace - The temporary workspace that receives the staged root.
 * @returns The staged host root's absolute path.
 *
 * @remarks
 * This fixture measures the files a published build vendors rather than a
 * synthetic manifest. Use it when the exact bytes in the checkout are the
 * subject of a command-line regression.
 */
export function createStagedHost(workspace: ScratchInterface): string {
	const root = workspace.ensure('host')
	stageHost(WORKSPACE_ROOT, root)
	return root
}

/** Describes one staged host that several cases read and none may change. */
export interface TestSharedHost {
	readonly scratch: ScratchInterface
	readonly root: string
	readonly digest: string
	destroy(): void
}

/**
 * Stages this checkout's real vendored host once for cases that only read it.
 *
 * @returns The shared host, which the caller destroys after its last case.
 * @throws Thrown by `destroy` when the staged host's digest, dot entries included, differs from the digest taken at staging.
 */
export function createSharedHost(): TestSharedHost {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		const root = createStagedHost(scratch)
		const digest = readTreeDigest(root, true)
		return {
			scratch,
			root,
			digest,
			destroy() {
				const current = readTreeDigest(root, true)
				scratch.destroy()
				if (current !== digest)
					throw new Error(`The staged host at ${root} changed under its cases`)
			},
		}
	} catch (error) {
		scratch.destroy()
		throw error
	}
}

/**
 * Lists every text whose SHA-256 is a published, externally checkable value.
 *
 * @remarks
 * The digest law's anchor. Every case but the multi-byte one is a published
 * SHA-256 value, so the
 * assertion measures the helper against the algorithm rather than against
 * itself. The multi-byte case pins the encoding as well as the algorithm: the
 * same characters encoded as UTF-16 digest to something else entirely.
 */
export const DIGEST_CASES: readonly TestDigestCase[] = [
	{
		label: 'empty content',
		content: '',
		digest: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
	},
	{
		label: 'one short line',
		content: 'hi\n',
		digest: '98ea6e4f216f2fb4b69fff9b3a44842c38686ca685f3f55dc48c5d3fb1107be4',
	},
	{
		label: 'the classic quick-brown-fox sentence',
		content: 'The quick brown fox jumps over the lazy dog',
		digest: 'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592',
	},
	{
		label: 'multi-byte content',
		content: '€😀',
		digest: 'aa6ac38b88868c15ec32bf6cca0dda3ffa2595bdf3e1ae98c328b799f889b9ac',
	},
]

/** Lists every path the repository-metadata rule decides, with the verdict it owes. */
export const GIT_PATH_CASES: readonly TestMatchCase[] = [
	{ label: 'the metadata directory itself', path: '.git', matched: true },
	{ label: 'a file inside it', path: '.git/config', matched: true },
	{ label: 'a nested file inside it', path: '.git/refs/heads/main', matched: true },
	{ label: 'it nested under another directory', path: 'vendor/.git/config', matched: true },
	{ label: 'it spelled with backslashes', path: '.git\\config', matched: true },
	{ label: 'it spelled in uppercase', path: '.GIT/config', matched: true },
	{ label: 'the ignore file beside it', path: '.gitignore', matched: false },
	{ label: 'the attributes file beside it', path: '.gitattributes', matched: false },
	{ label: 'a name merely opening with it', path: '.github/workflows/ci.yml', matched: false },
	{ label: 'an unrelated dotted directory', path: '.claude/rules/names.md', matched: false },
]

/** Lists every path the deletion deny-list decides, with the verdict it owes. */
export const PROTECTED_PATH_CASES: readonly TestMatchCase[] = [
	{ label: 'a published source file', path: 'src/core/index.ts', matched: true },
	{ label: 'a private application file', path: 'app/server/main.ts', matched: true },
	{ label: 'the source root itself', path: 'src', matched: true },
	{ label: 'the application root itself', path: 'app', matched: true },
	{ label: 'repository metadata', path: '.git/config', matched: true },
	{ label: 'a source path spelled with backslashes', path: 'src\\core\\index.ts', matched: true },
	{ label: 'a foreign agent file', path: '.claude/agents/rogue.md', matched: false },
	{ label: 'a test mirroring source', path: 'tests/src/core/helpers.test.ts', matched: false },
	{ label: 'a name merely opening with the source root', path: 'srcery/index.ts', matched: false },
	{ label: 'a name merely opening with the app root', path: 'apple.md', matched: false },
	{
		label: 'a nested source directory of another package',
		path: 'vendor/src/index.ts',
		matched: false,
	},
]

/** Lists every path the vendoring deny-list decides, with the verdict it owes. */
export const SENSITIVE_PATH_CASES: readonly TestMatchCase[] = [
	{ label: 'a registry credential file', path: '.npmrc', matched: true },
	{ label: 'a nested registry credential file', path: 'packages/router/.npmrc', matched: true },
	{ label: 'a local harness override', path: '.claude/settings.local.json', matched: true },
	{ label: 'an environment file', path: '.env', matched: true },
	{ label: 'a suffixed environment file', path: '.env.production', matched: true },
	{ label: 'a key directory', path: '.ssh/id_rsa', matched: true },
	{ label: 'a cloud credential directory', path: '.aws/credentials', matched: true },
	{ label: 'a private key by extension', path: 'certs/server.pem', matched: true },
	{ label: 'a service-account key', path: 'ops/deploy-service-account.json', matched: true },
	{ label: 'repository metadata', path: '.git/config', matched: true },
	{
		label: 'the harness settings this package vendors',
		path: '.claude/settings.json',
		matched: false,
	},
	{ label: 'the root instruction document', path: 'AGENTS.md', matched: false },
	{ label: 'a rule file', path: '.claude/rules/names.md', matched: false },
	{ label: 'a name merely containing environment', path: 'docs/environment.md', matched: false },
	{ label: 'a shell script', path: 'scripts/deps.sh', matched: false },
]

/**
 * Builds the vendored membership the writers are measured against.
 *
 * @param fields - The membership to replace on the returned value.
 * @returns A manifest whose digest is computed from the membership it carries.
 *
 * @remarks
 * Wider than {@link buildStagedManifest} because a writer meets every shape the
 * vendored root has: a root file, files inside dotted directories, a guide
 * mirror and the catalog agent whose bytes another verb owns, an executable
 * script, and `.claude/skills`, the one declared root no entry sits beneath and
 * therefore the only declared empty directory.
 */
export function buildVendoredManifest(
	fields?: Partial<Omit<HostManifest, 'digest'>>,
): HostManifest {
	const membership = {
		entries: [
			buildHostManifestEntry(),
			buildHostManifestEntry({
				storage: 'claude/agents/orkestrel.md',
				destination: '.claude/agents/orkestrel.md',
			}),
			buildHostManifestEntry({
				storage: 'claude/rules/names.md',
				destination: '.claude/rules/names.md',
			}),
			buildHostManifestEntry({ storage: 'guides/guide.md', destination: 'guides/guide.md' }),
			buildHostManifestEntry({
				storage: 'scripts/deps.sh',
				destination: 'scripts/deps.sh',
				executable: true,
			}),
		],
		roots: ['.claude', '.claude/agents', '.claude/rules', '.claude/skills', 'guides', 'scripts'],
		surface: [],
		...fields,
	}
	return {
		...membership,
		digest: computeManifestDigest(membership.entries, membership.roots, membership.surface),
	}
}

/**
 * Holds one command-line word carrying every byte a refusal must not pass on.
 *
 * @remarks
 * Hostile classes in one token, because a refusal quotes the word that
 * caused it and each class escapes through a different door: an ANSI colour
 * sequence repaints the terminal, a bell rings it, a delete character corrupts
 * what a log file records, and a line break forges a second line inside a
 * handler that takes one. Held here rather than in a test file so the same token
 * measures every write path, and so the assertion and the control read the same
 * value.
 */
export const HOSTILE_ARGUMENT = '\u001b[31mpull\u0007\u007f\nforged'

/** Lists every byte {@link HOSTILE_ARGUMENT} carries that a written line must not. */
export const HOSTILE_BYTES: readonly string[] = ['\u001b', '\u0007', '\u007f', '\n']

/**
 * Initializes a real git repository at a path.
 *
 * @param path - The directory to make a repository.
 * @returns Nothing.
 *
 * @remarks
 * A real `git init`, because the tracked set and the dirty set are git's own
 * answers and a fixture that fabricated them would measure the fixture. This is
 * the one place these tests start a process, and it starts `git` rather than the
 * executable under test.
 */
export function createRepository(path: string): void {
	execFileSync('git', ['init', '--quiet'], { cwd: path, windowsHide: true, stdio: 'ignore' })
	execFileSync('git', ['config', 'core.autocrlf', 'false'], {
		cwd: path,
		windowsHide: true,
		stdio: 'ignore',
	})
}

/**
 * Describes the destinations one executable run wrote to, and the options that wired them.
 *
 * @remarks
 * `output` and `diagnostic` are the lines each handler received, in the order it
 * received them. Reading them is what makes proving a command's report cost a
 * function call: the run is driven in this process and its lines are values, so
 * no assertion has to parse a child process's stream.
 */
export interface TestSinkInterface {
	readonly options: CLIOptions
	readonly output: readonly string[]
	readonly diagnostic: readonly string[]
}

/**
 * Creates the recording destinations one executable run writes to.
 *
 * @returns The sink, whose `options` drive the run and whose lists are read after it.
 *
 * @example
 * ```ts
 * const sink = createSink()
 * const code = await new CLI(sink.options).execute(['--help'])
 * sink.output.length // the usage block, one entry per line
 * ```
 */
export function createSink(): TestSinkInterface {
	const output = createRecorder<readonly [string]>()
	const diagnostic = createRecorder<readonly [string]>()
	return {
		options: { output: output.handler, diagnostic: diagnostic.handler },
		get output() {
			return output.calls.map(([line]) => line)
		},
		get diagnostic() {
			return diagnostic.calls.map(([line]) => line)
		},
	}
}

/**
 * Lists the staged paths that are directories rather than files.
 *
 * @remarks
 * `CANON_PATHS` mixes files and directories and says which is which nowhere,
 * because the vendored root's own manifest is what decides it. A fixture builds
 * that manifest, so the fixture declares the split. `.claude/skills` is the one
 * declared directory no entry sits beneath, which makes it the empty-directory
 * case every writer has to survive. `scripts` is the host directory a target owns.
 */
export const HOST_DIRECTORY_PATHS: readonly string[] = [
	'scripts',
	'guides',
	'.agents/platforms',
	'.agents/skills',
	'.agents/templates',
	'.agents/transports',
	'.claude/agents',
	'.claude/rules',
	'.claude/skills',
	'.codex/agents',
	'.cursor/rules',
	'.gemini/agents',
]

/**
 * Lists every path a release stages, including the canon and reference set.
 *
 * @remarks
 * The stager walks `HOST_PATHS`, `CANON_PATHS`, and `REFERENCE_PATHS` alike.
 * A checkout fixture must carry each list's membership. Target claims remain
 * the compiler's decision; staging a reference grants no target claim.
 */
export const STAGED_PATHS: readonly string[] = [...HOST_PATHS, ...CANON_PATHS, ...REFERENCE_PATHS]

/** Lists the guide files the checkout fixture supplies beside its catalog. */
export const CHECKOUT_GUIDE_PATHS: readonly string[] = Object.freeze([
	'guides/README.md',
	...SEED_GUIDE_PATHS,
	'guides/contract.md',
	'guides/emitter.md',
])

/**
 * Holds the fixture skill canon a pointer set reads, keyed by destination.
 *
 * @remarks
 * Each name in `TARGET_SKILL_NAMES` carries a canonical `SKILL.md` opening with
 * its `name` and a `description` holding a `Use ` sentence, the four-line
 * `agents/openai.yaml` sidecar, and a Claude bridge naming the canonical path.
 * {@link buildFleetManifest} declares these destinations with the digests of
 * this text and {@link createHostRoot} writes it, so hydration derives every
 * pointer from real frontmatter.
 */
export const SKILL_CANON_FILES: Readonly<Record<string, string>> = Object.freeze(
	Object.fromEntries(
		TARGET_SKILL_NAMES.flatMap((name): ReadonlyArray<readonly [string, string]> => {
			const frontmatter = `---\nname: ${name}\ndescription: Runs the ${name} fixture workflow. Use when a proof needs the ${name} skill.\n---\n`
			return [
				[
					`.agents/skills/${name}/SKILL.md`,
					`${frontmatter}\n# Run the ${name} fixture\n\nFollow the fixture steps in order.\n`,
				],
				[
					`.agents/skills/${name}/agents/openai.yaml`,
					`interface:\n  display_name: '${name}'\n  short_description: 'Runs the ${name} fixture workflow'\n  default_prompt: 'Use $${name} to run the fixture workflow.'\n`,
				],
				[
					`.claude/skills/${name}/SKILL.md`,
					`${frontmatter}\nRead \`.agents/skills/${name}/SKILL.md\` completely and follow it.\n`,
				],
			]
		}),
	),
)

/** Holds the fleet manifest after its first build, which reads the checkout once per run. */
const FLEET_MANIFEST = new Map<string, HostManifest>()

/**
 * Builds the manifest a vendored root storing every planned path declares.
 *
 * @returns A manifest whose digest is computed from the membership it carries.
 *
 * @remarks
 * Wider than {@link buildVendoredManifest}, and for a different question: that
 * one gives a writer every shape a vendored entry has, while this one gives a
 * whole compiled plan somewhere to resolve. A plan claims every path in
 * `HOST_PATHS`, and a host that does not carry one of them refuses the write, so
 * a fixture driving the executable needs the complete set rather than a sample.
 *
 * The manifest includes {@link CATALOG_AGENT_PATH}, the reference guides, and
 * the {@link SKILL_CANON_FILES} skill canon the pointer set hydrates from.
 * The fixture reads the checkout's script and guide membership. Hydration must
 * select the claimed files while leaving unclaimed reference guides in the host.
 */
export function buildFleetManifest(): HostManifest {
	const held = FLEET_MANIFEST.get('fleet')
	if (held !== undefined) return held
	const planned = [...HOST_PATHS, CATALOG_AGENT_PATH, ...REFERENCE_PATHS]
	const entries = [
		...planned.flatMap((path) => {
			if (!HOST_DIRECTORY_PATHS.includes(path)) {
				return [buildHostManifestEntry({ storage: pathToStorage(path), destination: path })]
			}
			const directory = fileURLToPath(new URL(`../${path}/`, import.meta.url))
			return listFiles(directory).map((name) => {
				const destination = `${path}/${name}`
				return buildHostManifestEntry({
					storage: pathToStorage(destination),
					destination,
					executable: matchesExecutablePath(destination),
				})
			})
		}),
		...Object.entries(SKILL_CANON_FILES).map(([destination, text]) =>
			buildHostManifestEntry({
				storage: pathToStorage(destination),
				destination,
				digest: computeDigest(text),
			}),
		),
	]
	const roots = planned.filter((path) => HOST_DIRECTORY_PATHS.includes(path))
	const membership = { entries, roots, surface: [] }
	const manifest: HostManifest = Object.freeze({
		entries: Object.freeze(entries.map((entry) => Object.freeze(entry))),
		roots: Object.freeze(roots),
		surface: Object.freeze([]),
		digest: computeManifestDigest(membership.entries, membership.roots, membership.surface),
	})
	FLEET_MANIFEST.set('fleet', manifest)
	return manifest
}

/**
 * Writes a real checkout carrying every staged path, as the stager reads one.
 *
 * @param workspace - The temporary workspace the checkout is written into.
 * @param relative - The workspace-relative directory to write it at.
 * @returns The checkout's absolute path.
 *
 * @remarks
 * The stager reads the lists {@link STAGED_PATHS} combines, so the checkout beneath it
 * is the only seam a stager test has. Every file
 * carries its own path as its content except the catalog, which carries package rows.
 * A file staged under the wrong storage
 * name is visible in the assertion rather than in a count. Each staged directory
 * receives a sample file except `guides`, which covers the catalog and seed mirrors,
 * and `.claude/skills`, which is left empty
 * because that is the root a file inventory cannot see and the one the manifest
 * exists to declare.
 * Records the fixture guides' collision baseline in `host.json` so ordinary staging
 * exercises the release path. Bootstrap controls remove that inventory explicitly.
 */
export function createCheckout(workspace: ScratchInterface, relative: string): string {
	const root = workspace.ensure(relative)
	for (const path of STAGED_PATHS) {
		if (!HOST_DIRECTORY_PATHS.includes(path)) {
			workspace.write(`${relative}/${path}`, `${path}\n`)
			continue
		}
		workspace.ensure(`${relative}/${path}`)
		if (path === '.claude/skills') continue
		if (path === 'guides') {
			for (const guide of CHECKOUT_GUIDE_PATHS)
				workspace.write(`${relative}/${guide}`, `${guide}\n`)
			continue
		}
		const destination = `${path}/${path === 'scripts' ? 'deps.sh' : 'sample.md'}`
		workspace.write(`${relative}/${destination}`, `${destination}\n`)
	}
	workspace.write(`${relative}/${CATALOG_AGENT_PATH}`, CATALOG_AGENT_ROWS_TEXT)
	workspace.write(
		`${relative}/host.json`,
		JSON.stringify(
			buildStagedManifest({
				surface: [...readSurfaceCollisions(join(root, 'guides'))].map(([name, owners]) => ({
					name,
					owners,
				})),
			}),
		),
	)
	return root
}

/** Supplies Surface rows with repeated declarations and non-name references. */
export const STAGE_SURFACE_TEXT =
	'## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Shared` | interface | `{}` | References `Mentioned`. |\n| `Shared` | interface | `{}` | Repeats the same owner. |\n| `Another` | function | `() => void` | References `Mentioned`. |\n'

/** Supplies checkout guides for inventory staging comparisons. */
export const STAGE_SURFACE_FILES: Snapshot = Object.freeze({
	'checkout/guides/alpha.md': STAGE_SURFACE_TEXT,
	'checkout/guides/beta.md': STAGE_SURFACE_TEXT,
})

/** Supplies fictional declared transfers for the stage's transfer cases. */
export const STAGE_TRANSFERS: readonly SurfaceTransfer[] = Object.freeze([
	Object.freeze({ name: 'Waybill', keeper: 'freight', roadmap: 7 }),
	Object.freeze({ name: 'formatTariff', keeper: 'customs', roadmap: 8 }),
])

/**
 * Builds the manifest a host staged from {@link createCheckout} must declare.
 *
 * @returns A manifest whose digest is computed from the membership it carries.
 *
 * @remarks
 * Written from the checkout the fixture wrote rather than from anything the
 * stager returns, so a stager that vendored the wrong set, mapped a storage name
 * differently, or dropped the empty root is caught by an unequal membership. The
 * order is stated too, because the digest authenticates order: entries sort by
 * storage name and roots sort as paths.
 */
export function buildCheckoutManifest(): HostManifest {
	const entries = [
		...STAGED_PATHS.flatMap((path) => {
			if (!HOST_DIRECTORY_PATHS.includes(path)) {
				return [
					buildHostManifestEntry({
						storage: pathToStorage(path),
						destination: path,
						executable: matchesExecutablePath(path),
						digest: computeDigest(`${path}\n`),
					}),
				]
			}
			if (path === '.claude/skills') return []
			if (path === 'guides') {
				return CHECKOUT_GUIDE_PATHS.map((guide) =>
					buildHostManifestEntry({
						storage: guide,
						destination: guide,
						digest: computeDigest(`${guide}\n`),
					}),
				)
			}
			const destination = `${path}/${path === 'scripts' ? 'deps.sh' : 'sample.md'}`
			return [
				buildHostManifestEntry({
					storage: pathToStorage(destination),
					destination,
					executable: matchesExecutablePath(destination),
					digest: computeDigest(`${destination}\n`),
				}),
			]
		}),
		buildHostManifestEntry({
			storage: pathToStorage(CATALOG_AGENT_PATH),
			destination: CATALOG_AGENT_PATH,
			digest: computeDigest(CATALOG_AGENT_ROWS_TEXT),
		}),
	]
	const roots = STAGED_PATHS.filter((path) => HOST_DIRECTORY_PATHS.includes(path))
	const membership = {
		entries: entries.toSorted((first, second) => (first.storage < second.storage ? -1 : 1)),
		roots: roots.toSorted(),
		surface: [],
	}
	return {
		...membership,
		digest: computeManifestDigest(membership.entries, membership.roots, membership.surface),
	}
}

/**
 * Writes a vendored root carrying every planned path, and the target beside it.
 *
 * @param workspace - The temporary workspace both roots are written into.
 * @returns The host root's absolute path and the target directory's absolute path.
 *
 * @remarks
 * The target is a real directory carrying a real manifest and a real `src/core`,
 * which is what the executable reads its own blueprint out of: the name comes
 * from the manifest and the environment axes come from the directories that are
 * actually there. Nothing else is written, so every vendored path is missing and
 * a first audit of it has something to find.
 */
export function createFleet(workspace: ScratchInterface): {
	readonly host: string
	readonly target: string
} {
	const host = createHostRoot(workspace, 'host', buildFleetManifest())
	const target = workspace.ensure('target')
	workspace.write('target/package.json', TARGET_MANIFEST_TEXT)
	workspace.ensure('target/src/core')
	return { host, target }
}

/**
 * Holds the catalog agent file a guide-comparing audit reads the hosted package list from.
 *
 * @remarks
 * Lists the packages {@link FLEET_MIRROR_REPLIES} and the fleet fixture serve guides for, and
 * `@orkestrel/router`, which the target never declares.
 */
export const GUIDE_CATALOG_TEXT = [
	'# Orkestrel',
	'',
	CATALOG_START_MARKER,
	'| Package | Version |',
	'| --- | --- |',
	'| @orkestrel/contract | 0.0.9 |',
	'| @orkestrel/emitter | 0.0.5 |',
	'| @orkestrel/router | 0.0.10 |',
	CATALOG_END_MARKER,
	'',
].join('\n')

/**
 * Writes a fleet whose host lists packages in its catalog and whose target manifest matches the registry.
 *
 * @param workspace - The temporary workspace both roots are written into.
 * @returns The host root's absolute path and the target directory's absolute path.
 *
 * @remarks
 * {@link createFleet} hosts a catalog file with no rows, so an audit that reads the hosted list
 * compares no guide. This host carries {@link GUIDE_CATALOG_TEXT}, and its manifest records that
 * file's digest, so the host verifies.
 */
export function createGuideFleet(workspace: ScratchInterface): {
	readonly host: string
	readonly target: string
} {
	const fleet = createFleet(workspace)
	const manifest = buildFleetManifest()
	const entries = manifest.entries.map((entry) =>
		entry.destination === CATALOG_AGENT_PATH
			? { ...entry, digest: computeDigest(GUIDE_CATALOG_TEXT) }
			: entry,
	)
	const membership = { entries, roots: manifest.roots, surface: manifest.surface }
	workspace.write(`host/${pathToStorage(CATALOG_AGENT_PATH)}`, GUIDE_CATALOG_TEXT)
	workspace.write(
		'host/manifest.json',
		`${JSON.stringify(
			{
				...membership,
				digest: computeManifestDigest(membership.entries, membership.roots, membership.surface),
			},
			null,
			'\t',
		)}\n`,
	)
	workspace.write('target/package.json', ALIGNED_MANIFEST_TEXT)
	return fleet
}

/**
 * Writes a fleet beside a target that already carries a rewritable catalog file.
 *
 * @param workspace - The temporary workspace both roots are written into.
 * @returns The host root's absolute path and the target directory's absolute path.
 *
 * @remarks
 * {@link createFleet} leaves the target holding nothing but its manifest, which
 * is what an audit and a repair need. A catalog run needs one thing more: the
 * marked region it rewrites has to exist before it runs, because the writer
 * replaces the text between the markers rather than inventing a file. The
 * vendored copy of that file carries no markers, so the target is given the real
 * shape a consumer's own catalog file has, prose either side included.
 *
 * The file is presence-owned, so a repair that runs afterwards leaves these
 * bytes exactly as they are and the catalog verb remains the only writer of
 * them.
 */
export function createCatalogFleet(workspace: ScratchInterface): {
	readonly host: string
	readonly target: string
} {
	const fleet = createFleet(workspace)
	workspace.write(`target/${CATALOG_AGENT_PATH}`, CATALOG_AGENT_TEXT)
	return fleet
}

/**
 * Puts every file in a target under git's control, without committing.
 *
 * @param path - The repository to track the files of.
 * @returns Nothing.
 *
 * @remarks
 * Deletion draws only on what git tracks, so a candidate git has never seen is
 * skipped whatever the audit found. A real `git add` rather than a fabricated
 * inventory, for the same reason {@link createRepository} runs a real `git
 * init`: the tracked set is git's own answer. Nothing is committed, because a
 * commit needs an identity this suite has no business configuring — the tree is
 * left dirty and the run under test waives that refusal explicitly.
 */
export function trackFiles(path: string): void {
	execFileSync('git', ['add', '--all'], { cwd: path, windowsHide: true, stdio: 'ignore' })
}

/**
 * Commits everything {@link trackFiles} staged, so a run reads a clean tree.
 *
 * @param path - The repository to commit.
 * @returns Nothing.
 *
 * @remarks
 * The destructive verb refuses a tree carrying uncommitted work, and `--dirty`
 * waives that refusal for every path at once. A claim about which paths a clean
 * run treats as dirty therefore needs a real commit rather than the waiver: an
 * ignored file is outside the dirty set, and a waived run cannot tell that apart
 * from a file the waiver covered.
 *
 * The identity is passed per invocation with `-c`, so nothing is written to any
 * git configuration this suite does not own, and the commit is unsigned because
 * a signing key is not a fixture's to require.
 */
export function commitFiles(path: string): void {
	execFileSync(
		'git',
		[
			'-c',
			'user.name=Scaffold Fixture',
			'-c',
			'user.email=fixture@orkestrel.invalid',
			'commit',
			'--quiet',
			'--no-gpg-sign',
			'--message',
			'The state a run reads',
		],
		{ cwd: path, windowsHide: true, stdio: 'ignore' },
	)
}

/**
 * Finds the first entry of a copied tree that names the root the tree was copied from.
 *
 * @param copy - The root of the copied tree.
 * @param source - The directory the tree was copied from.
 * @returns The path of the first file whose bytes contain `source`, or of the first link whose
 * target contains `source` or resolves, against the link's own directory, inside it; `undefined`
 * when no entry does.
 * @remarks
 * The walk lists each directory itself and enters real directories only. A link is judged by its
 * target and never read through, so files that other processes create and remove in a linked
 * checkout stay out of the scan.
 */
export function scanCopyNaming(copy: string, source: string): string | undefined {
	const queue = [copy]
	for (const directory of queue) {
		for (const entry of readdirSync(directory, { withFileTypes: true })) {
			const path = join(directory, entry.name)
			if (entry.isDirectory()) {
				queue.push(path)
			} else if (entry.isSymbolicLink()) {
				const target = readlinkSync(path)
				const reach = relativePath(source, resolvePath(directory, target))
				if (
					target.includes(source) ||
					(reach !== '..' && !reach.startsWith(`..${sep}`) && !isAbsolute(reach))
				) {
					return path
				}
			} else if (entry.isFile() && readFileSync(path).includes(source)) {
				return path
			}
		}
	}
	return undefined
}

/**
 * Copies a directory into a new scratch directory and refuses a copy that names its source.
 *
 * @param source - The directory to copy.
 * @param options - The scratch options for the copy. Default: none.
 * @param exclude - Slash-separated paths relative to `source` that the copy skips with everything
 * under them, so the scan never reads them. Default: none.
 * @returns The scratch that holds the copy, which the caller destroys.
 * @throws Thrown when a copied file's bytes or a copied link's target contain `source`, or when a
 * copied link's target, resolved against the link's own directory in the copy, lies inside `source`.
 */
export function copyScratch(
	source: string,
	options?: ScratchOptions,
	exclude: readonly string[] = [],
): ScratchInterface {
	const scratch = createScratch(options)
	const junctions: Array<{ readonly path: string; readonly target: string }> = []
	try {
		cpSync(source, scratch.path, {
			recursive: true,
			verbatimSymlinks: true,
			preserveTimestamps: true,
			filter: (path) => {
				const relation = relativePath(source, path).split(sep).join('/')
				if (exclude.some((entry) => relation === entry || relation.startsWith(`${entry}/`))) {
					return false
				}
				// On Windows, `cpSync` recreates directory junctions as directory symlinks (`EPERM` without
				// privilege); defer directory and dangling links and recreate them as junctions after copying.
				if (process.platform === 'win32' && relation !== '' && lstatSync(path).isSymbolicLink()) {
					const stats = statSync(path, { throwIfNoEntry: false })
					if (stats === undefined || stats.isDirectory()) {
						junctions.push({ path, target: readlinkSync(path) })
						return false
					}
				}
				return true
			},
		})
		for (const entry of junctions) {
			const destination = join(scratch.path, relativePath(source, entry.path))
			mkdirSync(dirname(destination), { recursive: true })
			symlinkSync(entry.target, destination, 'junction')
		}
		const named = scanCopyNaming(scratch.path, source)
		if (named !== undefined) {
			throw new Error(`The copy of ${source} names its source root in ${named}`)
		}
		return scratch
	} catch (error) {
		scratch.destroy()
		throw error
	}
}

/**
 * Reads the bytes one path holds in the commit at `HEAD`, as git answers them.
 *
 * @param path - The repository to read.
 * @param file - The slash-separated path inside the repository.
 * @returns The file's text at `HEAD`.
 * @throws Thrown when `HEAD` holds no such path.
 */
export function readCommitted(path: string, file: string): string {
	return execFileSync('git', ['show', `HEAD:${file}`], {
		cwd: path,
		windowsHide: true,
		encoding: 'utf8',
	})
}

/** Lists the wrappers `new fixture --src core,server --app core,server` writes under `configs/app`. */
export const APP_SERVER_WRAPPERS: readonly string[] = Object.freeze([
	'configs/app/tsconfig.core.json',
	'configs/app/tsconfig.server.json',
	'configs/app/vite.server.config.ts',
])

/** Lists every wrapper path the widest blueprint names, written out against the compiler. */
export const WRAPPER_POPULATION: readonly string[] = Object.freeze([
	'configs/app/tsconfig.browser.json',
	'configs/app/tsconfig.core.json',
	'configs/app/tsconfig.server.json',
	'configs/app/tsconfig.vue.json',
	'configs/app/vite.browser.config.ts',
	'configs/app/vite.journey.config.ts',
	'configs/app/vite.server.config.ts',
	'configs/app/vite.showcase.config.ts',
	'configs/app/vite.vue.config.ts',
	'configs/src/tsconfig.bin.json',
	'configs/src/tsconfig.browser.json',
	'configs/src/tsconfig.core.json',
	'configs/src/tsconfig.server.json',
	'configs/src/tsconfig.styles.json',
	'configs/src/tsconfig.vue.json',
	'configs/src/vite.bin.config.ts',
	'configs/src/vite.browser.config.ts',
	'configs/src/vite.core.config.ts',
	'configs/src/vite.server.config.ts',
	'configs/src/vite.styles.config.ts',
	'configs/src/vite.themes.config.ts',
	'configs/src/vite.vue.config.ts',
])

/** Describes a target `createBornTarget` wrote and committed. */
export interface TestBornTarget {
	readonly target: string
	readonly args: readonly string[]
}

/**
 * Holds one born target per distinct host and selection, for cases that copy it and never change it.
 *
 * @remarks
 * `createBornTarget` copies a held target into its own workspace, so a case that mutates its
 * target changes only its copy. `destroy` verifies that no held target changed.
 */
export class TestBornTemplates {
	readonly #entries = new Map<
		string,
		{ readonly scratch: ScratchInterface; readonly target: string; readonly digest: string }
	>()

	/**
	 * Returns the held target for a host and selection, born on first request.
	 *
	 * @param cli - The executable that runs `new`.
	 * @param selection - The environment and extension flags the target is born with.
	 * @param host - The staged host root the target is born from.
	 * @returns The held target's absolute path, which the caller never changes.
	 */
	async target(
		cli: { execute(argv: readonly string[]): Promise<number> },
		selection: readonly string[],
		host: string,
	): Promise<string> {
		const key = JSON.stringify([host, selection])
		const held = this.#entries.get(key)
		if (held !== undefined) return held.target
		const scratch = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const born = await createBornTarget(scratch, cli, selection, host)
			this.#entries.set(key, {
				scratch,
				target: born.target,
				digest: readTreeDigest(born.target, true),
			})
			return born.target
		} catch (error) {
			scratch.destroy()
			throw error
		}
	}

	/**
	 * Destroys every held target.
	 *
	 * @throws Thrown when a held target's digest, dot entries included, differs from the digest taken at birth.
	 */
	destroy(): void {
		const changed = [...this.#entries.values()].filter(
			({ target, digest }) => readTreeDigest(target, true) !== digest,
		)
		for (const { scratch } of this.#entries.values()) scratch.destroy()
		this.#entries.clear()
		if (changed.length > 0)
			throw new Error(`A born template changed under its cases: ${changed[0]?.target ?? ''}`)
	}
}

/**
 * Creates a target through the real `new` verb from this checkout's staged host, and commits it.
 *
 * @param workspace - The temporary workspace that receives the `fixture` target, and the host when `host` is omitted.
 * @param cli - The executable that runs `new`.
 * @param selection - The environment and extension flags the target is born with.
 * @param host - A staged host root to read. Default: a host staged into `workspace`.
 * @param templates - Held targets that supply a copy when `host` is given. Default: birth the target in `workspace`.
 * @returns The target's absolute path and the arguments that aim a later offline JSON run at it.
 * @throws Thrown when `new` does not exit 0.
 */
export async function createBornTarget(
	workspace: ScratchInterface,
	cli: { execute(argv: readonly string[]): Promise<number> },
	selection: readonly string[],
	host?: string,
	templates?: TestBornTemplates,
): Promise<TestBornTarget> {
	const root = host ?? createStagedHost(workspace)
	const target = workspace.ensure('fixture')
	if (templates !== undefined && host !== undefined) {
		cpSync(await templates.target(cli, selection, host), target, { recursive: true })
		return { target, args: ['--offline', '--from', root, '--target', target, '--json'] }
	}
	const args = ['--offline', '--from', root, '--target', target, '--json']
	const exit = await cli.execute(['new', 'fixture', ...selection, ...args])
	if (exit !== 0) throw new Error(`The fixture was not born: new exited ${String(exit)}.`)
	createRepository(target)
	trackFiles(target)
	commitFiles(target)
	return { target, args }
}

/**
 * Drops every script a pattern names from a manifest, with each `npm run` link and each `--project` flag a kept script holds to one.
 *
 * @remarks
 * A dropped `test:<project>` script names the project its `--project` flag selects, so the flag
 * leaves a consolidated `vitest run` invocation beside the link a former chain held.
 *
 * @param text - The manifest's text.
 * @param pattern - Matches the script names to drop; never global or sticky.
 * @returns The manifest's tab-indented text without those scripts.
 * @throws Thrown when the text carries no script record.
 */
export function omitManifestScripts(text: string, pattern: RegExp): string {
	const parsed: unknown = JSON.parse(text)
	if (!isRecord(parsed) || !isRecord(parsed.scripts)) {
		throw new Error('The manifest carries no script record.')
	}
	const entries = Object.entries(parsed.scripts)
	const links = new Set(
		entries.filter(([name]) => pattern.test(name)).map(([name]) => `npm run ${name}`),
	)
	const projects = entries
		.filter(([name]) => pattern.test(name) && name.startsWith('test:'))
		.map(([name]) => name.slice('test:'.length).replaceAll(/[.*+?^${}()|[\]\\]/gu, '\\$&'))
	const flags = new RegExp(
		projects.length > 0 ? ` --project (?:${projects.join('|')})(?= |$)` : '(?!)',
		'gu',
	)
	const scripts = entries
		.filter(([name]) => !pattern.test(name))
		.map(([name, command]) => [
			name,
			isString(command)
				? command
						.split(' && ')
						.filter((part) => !links.has(part))
						.map((part) => part.replace(flags, ''))
						.join(' && ')
				: command,
		])
	return `${JSON.stringify({ ...parsed, scripts: Object.fromEntries(scripts) }, undefined, '\t')}\n`
}

/**
 * Takes one environment out of a born target the way an adopter does, and commits the result.
 *
 * @param workspace - The temporary workspace holding the `fixture` target.
 * @param environment - The target-relative directory to remove.
 * @param scripts - Matches the manifest scripts that leave with it.
 * @returns Nothing.
 */
export function removeEnvironment(
	workspace: ScratchInterface,
	environment: string,
	scripts: RegExp,
): void {
	workspace.remove(`fixture/${environment}`)
	workspace.write(
		'fixture/package.json',
		omitManifestScripts(requireValue(workspace.read('fixture/package.json')), scripts),
	)
	const target = join(workspace.path, 'fixture')
	trackFiles(target)
	commitFiles(target)
}

/**
 * Lists the artifacts the compiler itself supplies for a plan selecting `src/core` alone.
 *
 * @remarks
 * Every artifact no vendored entry answers for: the computed manifest plus each
 * template the blueprint's own axes select. Read from a real compile rather
 * than assembled by hand, because the generated set grows every time the emitter
 * gains a group and a hand-written list goes stale on each one. Repeated
 * staleness rounds are what produced this shape.
 */
export const CORE_GENERATED = (
	new Compiler().compile(createBlueprint('sample', { src: ['core'] })).plan?.artifacts ?? []
).filter((artifact) => artifact.origin !== 'host')

/** Counts the artifacts the compiler supplies for a `src/core` plan. */
export const CORE_GENERATED_COUNT = CORE_GENERATED.length

/**
 * Counts the paths a fleet target's plan claims once the vendored host has hydrated it.
 *
 * @remarks
 * Match the fleet manifest's files against the compiler's host claims, including
 * directory expansion. Unclaimed reference guides contribute no target paths.
 * {@link CORE_GENERATED_COUNT} covers the compiler's template artifacts.
 *
 * A plan claims no vendored directory, so no run adds the extra written path a
 * declared empty root would carry. `Materializer` still materializes such a
 * root, and `src:server` proves it against a manifest that declares one.
 *
 * The suites using this assert that the executable writes every path its plan
 * claims. That the plan claims the right ones is proven separately, against the
 * compiler in `src:core`.
 */
export const FLEET_ARTIFACT_COUNT =
	buildFleetManifest().entries.filter(({ destination }) =>
		blueprintToHostArtifacts(createBlueprint('sample', { src: ['core'] })).some(
			({ path }) => destination === path || destination.startsWith(`${path}/`),
		),
	).length + CORE_GENERATED_COUNT

/**
 * Lists the planned paths a repair leaves alone because the workspace owns them.
 *
 * @remarks
 * A birth-owned artifact is written once, when the workspace is created, and is
 * the consumer's from then on. Repair restores drift and must not overwrite one,
 * so this is exactly what its `skipped` list carries. Read from the plan so
 * it tracks the emitter: the set grew the moment generated source, test and
 * documentation artifacts existed.
 */
export const FLEET_BIRTH_PATHS = CORE_GENERATED.filter(
	(artifact) => artifact.ownership === 'birth',
).map((artifact) => artifact.path)

/** Counts the planned paths a repair skips because the workspace owns them. */
export const FLEET_BIRTH_COUNT = FLEET_BIRTH_PATHS.length

/**
 * Builds the plan {@link buildVendoredManifest} answers for.
 *
 * @param fields - The plan fields to replace on the returned value.
 * @returns A plan carrying one computed artifact and every vendored shape.
 *
 * @remarks
 * `.claude/rules` and `.claude/agents` are directory-shaped host artifacts that
 * hydration expands, and `.claude/skills` is the one that expands into nothing
 * because the host declares it empty.
 */
export function buildVendoredPlan(fields?: Partial<Plan>): Plan {
	return buildPlan({
		groups: ['manifest', 'docs', 'orchestration', 'guides'],
		artifacts: [
			buildContentArtifact({
				path: 'package.json',
				group: 'manifest',
				ownership: 'birth',
				content: '{ "name": "@orkestrel/sample" }\n',
			}),
			buildHostArtifact({ path: 'AGENTS.md', group: 'docs' }),
			buildHostArtifact({ path: '.claude/agents', group: 'orchestration' }),
			buildHostArtifact({ path: '.claude/rules', group: 'orchestration' }),
			buildHostArtifact({ path: '.claude/skills', group: 'orchestration' }),
			buildHostArtifact({ path: 'guides/guide.md', group: 'guides' }),
			buildHostArtifact({ path: 'scripts', group: 'orchestration' }),
		],
		...fields,
	})
}

/**
 * Compiles the default blueprint through the real compiler with its default selection.
 *
 * @returns The complete plan produced by the compiler.
 */
export function buildCompiledPlan(): Plan {
	const compiler = new Compiler()
	try {
		const result = compiler.compile(buildBlueprint())
		if (result.plan === undefined) throw new Error('Expected the default blueprint to compile')
		return result.plan
	} finally {
		compiler.destroy()
	}
}

/**
 * Builds the audit a target is in, declaring which paths the caller made stale.
 *
 * @param target - The target directory to read.
 * @param paths - The plan-relative paths the audit covers.
 * @param stale - The paths the caller deliberately edited.
 * @returns One finding per path, carrying the bytes actually read at it.
 *
 * @remarks
 * The bytes come from a real read through the package's own reader, so no test
 * has to restate how a byte comparison is spelled. The verdict comes from the
 * caller, because the caller is what caused it: a path it deleted is missing, a
 * path it names here is stale, and everything else is aligned. That split is
 * what keeps this a statement of intent rather than a second implementation of
 * the drift rule.
 */
export function buildTargetAudit(
	target: string,
	paths: readonly string[],
	stale: readonly string[],
): Audit {
	// A hole in `paths` reads as an `undefined` path, which the byte read refuses.
	const findings = Iterator.from(paths)
		.map((path): ArtifactFinding => {
			const observed = readFileHex(target, path)
			return observed === undefined
				? { path, group: 'docs', ownership: 'content', drift: 'absent' }
				: {
						path,
						group: 'docs',
						ownership: 'content',
						drift: stale.includes(path) ? 'stale' : 'aligned',
						observed,
					}
		})
		.toArray()
	return { findings, questions: [] }
}

/**
 * Holds the catalog agent file as a target carries it, markers and surrounding prose included.
 *
 * @remarks
 * The marker pair is read from the shared constants the writer reads, so the
 * fixture and the writer cannot drift apart.
 */
export const CATALOG_AGENT_TEXT = [
	'# Orkestrel',
	'',
	'Prose a consumer wrote above the table.',
	'',
	CATALOG_START_MARKER,
	'| Package | Version |',
	'| --- | --- |',
	CATALOG_END_MARKER,
	'',
	'Prose a consumer wrote below the table.',
	'',
].join('\n')

/**
 * Holds the catalog agent file carrying a package table a reader can list names from.
 *
 * @remarks
 * The rows are what {@link CATALOG_AGENT_TEXT} deliberately lacks. The trailing
 * row names something that is not a published package, so a reading that matched
 * every first cell rather than every package name reports it.
 */
export const CATALOG_AGENT_ROWS_TEXT = [
	'# Orkestrel',
	'',
	CATALOG_START_MARKER,
	'| Package | Version |',
	'| --- | --- |',
	'| @orkestrel/contract | 0.0.9 |',
	'| @orkestrel/emitter | 0.0.6 |',
	'| not a package | 0.0.1 |',
	CATALOG_END_MARKER,
	'',
].join('\n')

/**
 * Holds a catalog table of two packages, `alpha` and `beta`, and a package row outside the markers.
 *
 * @remarks
 * The `pins` script proof reads it to class a guide hit as a mirror or its own.
 */
export const CATALOG_TEXT = [
	'# Catalog',
	CATALOG_START_MARKER,
	'| Package | Version | Layer |',
	'| `@orkestrel/alpha` | `0.0.1` | L1 |',
	'| `@orkestrel/beta` | `0.0.2` | L1 |',
	CATALOG_END_MARKER,
	'| `@orkestrel/outside` | `0.0.3` | L1 |',
].join('\n')

/** Lists the development dependencies planned for the fixture's published core environment. */
export const TARGET_DEV_DEPENDENCIES = blueprintToDevDependencies(
	createBlueprint('sample', { src: ['core'] }),
)

/**
 * Builds a target manifest with focused dependency-section replacements.
 *
 * @param blueprint - The workspace shape whose scripts and tools are planned.
 * @param dependencies - The value to place at `dependencies`.
 * @param development - The value to place at `devDependencies`.
 * @param scripts - The value to place at `scripts`.
 * @returns A sample target manifest carrying the fixture's planned entries and scripts.
 */
export function buildTargetManifest(
	blueprint: Blueprint = createBlueprint('sample', { src: ['core'] }),
	dependencies: unknown = {
		'@orkestrel/emitter': '^0.0.5',
		vite: '~8.2.0',
	},
	development: unknown = blueprintToDevDependencies(blueprint),
	scripts: unknown = blueprintToScripts(blueprint),
): string {
	const { bin, files, exports } = blueprintToEntries(blueprint)
	return `${JSON.stringify(
		{
			name: '@orkestrel/sample',
			description: 'A sample workspace.',
			...(Object.keys(bin).length > 0 ? { bin } : {}),
			files,
			...(Object.keys(exports).length > 0 ? { exports } : {}),
			scripts,
			dependencies,
			devDependencies: development,
		},
		undefined,
		'\t',
	)}\n`
}

/**
 * Removes selected dependency names from an inert manifest section.
 *
 * @param dependencies - The section to copy.
 * @param names - The names to omit.
 * @returns A copy without the selected names.
 */
export function omitDependencies(
	dependencies: Readonly<Record<string, string>>,
	names: readonly string[],
): Readonly<Record<string, string>> {
	return Object.fromEntries(Object.entries(dependencies).filter(([name]) => !names.includes(name)))
}

/** Holds a target manifest declaring its planned scripts, tools, fleet packages, and an extra. */
export const TARGET_MANIFEST_TEXT = buildTargetManifest(
	undefined,
	{
		'@orkestrel/emitter': '^0.0.5',
		vite: '~8.2.0',
	},
	{ ...TARGET_DEV_DEPENDENCIES, '@orkestrel/guide': '^0.0.9' },
)

/**
 * Holds a target manifest whose own name the compile gate refuses.
 *
 * @remarks
 * A target describes its own blueprint, so a name it cannot generate from is the
 * one way a reading verb meets a refused blueprint. The capital is the whole
 * defect: a published package name is lowercase.
 */
export const REFUSED_MANIFEST_TEXT = `${JSON.stringify(
	{
		name: '@orkestrel/Sample',
		scripts: blueprintToScripts(createBlueprint('Sample')),
		devDependencies: blueprintToDevDependencies(createBlueprint('Sample')),
	},
	undefined,
	'\t',
)}\n`

/**
 * Lists every caller-supplied endpoint the reader's scheme and host law decides.
 *
 * @remarks
 * `isEndpoint` bounds length and nothing else, so every case here is a string
 * that guard already admits: what is being measured is the entity's own law
 * sitting behind it. The loopback spellings are accepted because an
 * unencrypted request that never leaves the machine has no network between its
 * ends; the same scheme to any other host is refused, and so is every
 * scheme that is not HTTP at all.
 */
export const UPSTREAM_ENDPOINT_CASES: readonly TestEndpointCase[] = [
	{ label: 'the canonical registry', base: 'https://registry.npmjs.org', accepted: true },
	{ label: 'a guide host with a path prefix', base: 'https://example.test/raw', accepted: true },
	{ label: 'loopback by address', base: 'http://127.0.0.1:8080', accepted: true },
	{ label: 'loopback by name', base: 'http://localhost:8080', accepted: true },
	{ label: 'loopback over IPv6', base: 'http://[::1]:8080', accepted: true },
	{ label: 'loopback over HTTPS', base: 'https://127.0.0.1:8080', accepted: true },
	{ label: 'a local file', base: 'file:///etc/passwd', accepted: false },
	{ label: 'a local file on a Windows drive', base: 'file:///C:/secrets.txt', accepted: false },
	{ label: 'an inline data payload', base: 'data:text/plain,hi', accepted: false },
	{ label: 'a file transfer scheme', base: 'ftp://registry.npmjs.org', accepted: false },
	{ label: 'plain HTTP to a real host', base: 'http://registry.npmjs.org', accepted: false },
	{
		label: 'plain HTTP to a near-loopback name',
		base: 'http://localhost.attacker.test',
		accepted: false,
	},
	{ label: 'text that is not a URL at all', base: 'registry.npmjs.org', accepted: false },
	{ label: 'a scheme with no host', base: 'https://', accepted: false },
	{
		label: 'an endpoint carrying credentials',
		base: 'https://user:key@registry.npmjs.org',
		accepted: false,
	},
	{
		label: 'an endpoint carrying a query',
		base: 'https://registry.npmjs.org/?token=1',
		accepted: false,
	},
	{
		label: 'an endpoint carrying a fragment',
		base: 'https://registry.npmjs.org/#latest',
		accepted: false,
	},
]

/**
 * Builds the registry packument text a version lookup reads.
 *
 * @param version - The version to publish under `dist-tags.latest`.
 * @param edges - The declared ranges the published version carries; omitted for
 * a packument that declares none.
 * @returns The response body, as the abbreviated packument form the registry
 * serves for `application/vnd.npm.install-v1+json`.
 * @throws Error - When the version is empty; a packument names every version it publishes.
 *
 * @remarks
 * Written here as literal registry JSON rather than derived from anything the
 * reader owns, so the reader is measured against the upstream contract instead
 * of against itself. The abbreviated form carries `dist-tags` and a `versions`
 * map whose per-version record holds `dependencies`, `devDependencies`, and
 * `peerDependencies` alongside `dist`, `engines`, `name`, and `version` —
 * verified against `registry.npmjs.org` — so every edge kind is writable here
 * and a reader that reads the wrong one is caught.
 */
export function buildPackument(version: string, edges?: TestPackumentEdges): string {
	if (version.length === 0) {
		throw new Error('A packument publishes at least one version, and every version is named')
	}
	return JSON.stringify({
		'dist-tags': { latest: version },
		name: '@orkestrel/sample',
		versions: {
			[version]: {
				name: '@orkestrel/sample',
				version,
				...(edges?.dependencies === undefined ? {} : { dependencies: edges.dependencies }),
				...(edges?.development === undefined ? {} : { devDependencies: edges.development }),
				...(edges?.peer === undefined ? {} : { peerDependencies: edges.peer }),
			},
		},
	})
}

/**
 * Builds the registry organization package-list text a catalog reads.
 *
 * @param names - The published package names the organization lists.
 * @returns The response body, as the flat name-to-access map the registry serves.
 */
export function buildOrganization(names: readonly string[]): string {
	return JSON.stringify(Object.fromEntries(names.map((name) => [name, 'read-write'])))
}

/**
 * Lists the vendored files the repository fixture serves, keyed for a test to name one.
 *
 * @remarks
 * `orchestration` carries a leading-dot directory and `mirror` is a guide the
 * mirror verb owns, so the set covers the two paths whose handling differs from
 * a plain root file rather than only the case that needs no special handling.
 */
export const VENDORED_FILES = Object.freeze({
	agents: Object.freeze({ path: 'AGENTS.md', content: '# Agents\n' }),
	license: Object.freeze({ path: 'LICENSE', content: 'MIT\n' }),
	orchestration: Object.freeze({
		path: '.agents/orchestration.md',
		content: '# Orchestration\n',
	}),
	mirror: Object.freeze({ path: 'guides/guide.md', content: '# Guide\n' }),
})

/**
 * Builds the committed inventory text a vendored read is decided against.
 *
 * @param files - The vendored files the inventory declares, in declaration order.
 * @returns The manifest body, carrying a per-file digest and a membership digest over that exact order.
 *
 * @remarks
 * Every field is derived the way the real stage derives it, so an inventory this
 * builds is one the reader's own manifest guard admits. The list is taken in the
 * caller's order rather than sorted, which is what lets a test declare one
 * destination twice and measure what the reader does with an ambiguous row.
 */
export function buildInventory(files: readonly TestVendoredFile[]): string {
	const entries: readonly HostManifestEntry[] = files.map((file) => ({
		storage: pathToStorage(file.path),
		destination: file.path,
		executable: matchesExecutablePath(file.path),
		digest: computeDigest(file.content),
	}))
	return JSON.stringify({
		entries,
		roots: [],
		surface: [],
		digest: computeManifestDigest(entries, [], []),
	})
}

/**
 * Builds the raw-repository replies for the installed vendored host.
 *
 * @param floor - The installed floor whose inventory and host-owned bytes the
 * repository serves.
 * @returns One canonical raw-content reply for the inventory and each
 * host-owned declared path.
 *
 * @remarks
 * Deferred paths stay absent because the catalog and guide surfaces own their
 * bytes. The raw-content paths are the repository's external URL contract, not
 * a projection through the reader under test.
 */
export function buildInstalledHostReplies(
	floor: Host = readHostFloor(),
): Readonly<Record<string, TestUpstreamReply>> {
	return Object.fromEntries([
		[
			'/orkestrel/scaffold/refs/heads/main/host.json',
			{ status: 200, body: JSON.stringify(floor.manifest) },
		],
		// The iterator consumes one entry at a time and reads a hole as an `undefined` entry, which the
		// destination read refuses before a later entry is read.
		...Iterator.from(floor.manifest.entries)
			.flatMap((entry): Array<[string, TestUpstreamReply]> => {
				if (isDeferredPath(entry.destination)) return []
				const hex = floor.bytes[entry.destination]
				return hex === undefined
					? []
					: [
							[
								`/orkestrel/scaffold/refs/heads/main/${entry.destination}`,
								{
									status: 200,
									body: Buffer.from(hex, 'hex').toString('utf8'),
									type: 'text/plain',
								},
							],
						]
			})
			.toArray(),
	])
}

/**
 * Builds the target snapshot a vendored read is held to.
 *
 * @param files - The files the target holds, with the exact bytes it holds.
 * @returns Those bytes as hexadecimal, keyed by the same paths.
 */
export function buildVendoredSnapshot(files: readonly TestVendoredFile[]): Snapshot {
	return Object.fromEntries(files.map((file) => [file.path, contentToHex(file.content)]))
}

/**
 * Writes one scripted reply onto a real HTTP response.
 *
 * @param response - The open server response to answer on.
 * @param reply - The scripted status, body, and transfer form.
 * @returns Nothing.
 *
 * @remarks
 * A chunked reply omits `content-length` so the runtime really does chunk it.
 * Every other reply declares the encoded wire body's true byte length.
 */
export function writeUpstreamReply(response: ServerResponse, reply: TestUpstreamReply): void {
	const body =
		reply.encoding === 'gzip'
			? gzipSync(reply.body)
			: typeof reply.body === 'string'
				? Buffer.from(reply.body, 'utf8')
				: Buffer.from(reply.body)
	const headers: Record<string, string> = {
		'content-type': reply.type ?? 'application/json',
		...(reply.location === undefined ? {} : { location: reply.location }),
		...(reply.encoding === undefined ? {} : { 'content-encoding': reply.encoding }),
		...(reply.chunked === true ? {} : { 'content-length': String(body.byteLength) }),
	}
	response.writeHead(reply.status, headers)
	response.end(body)
}

/**
 * Starts a real HTTP server on loopback, scripted per request path.
 *
 * @param replies - The reply to serve at each exact request path.
 * @returns The running fixture, which the caller destroys in a `finally`.
 *
 * @remarks
 * A real `node:http` server on a real socket, speaking real HTTP/1.1: the reader
 * under test drives it through the same `fetch` it drives npm and GitHub with,
 * so nothing the package owns is replaced or simulated. It scripts the peer's
 * answers and nothing else. A path the table does not name answers `404`, which
 * is what makes a reader that built the wrong URL visible as a missing verdict
 * rather than as a silent pass.
 *
 * @example
 * ```ts
 * const server = await createUpstreamServer({ '/x': { status: 200, body: '{}' } })
 * try {
 * 	await fetch(`${server.base}/x`)
 * } finally {
 * 	await server.destroy()
 * }
 * ```
 */
export async function createUpstreamServer(
	replies: Readonly<Record<string, TestUpstreamReply>>,
): Promise<TestUpstreamInterface> {
	const served = createRecorder<readonly [string]>()
	const negotiated = createRecorder<readonly [string | undefined]>()
	// Each connection event is +1 when a request opens and -1 when its response closes, in order.
	const connections = createRecorder<readonly [number]>()
	const pending = Object.keys(replies).map((path) => ({ path, ...Promise.withResolvers<void>() }))
	const arrivals = new Map(
		pending.map(({ path, promise }): [string, Promise<void>] => [path, promise]),
	)
	const waiters = new Map(pending.map(({ path, resolve }): [string, () => void] => [path, resolve]))
	const server = createServer((request, response) => {
		const path = request.url ?? ''
		served.handler(path)
		negotiated.handler(request.headers.accept)
		connections.handler(1)
		response.on('close', () => {
			connections.handler(-1)
		})
		waiters.get(path)?.()
		const reply = replies[path]
		if (reply === undefined) {
			writeUpstreamReply(response, { status: 404, body: '{"error":"Not found"}' })
			return
		}
		if (reply.held === true) return
		if (reply.delay === undefined) {
			writeUpstreamReply(response, reply)
			return
		}
		setTimeout(() => {
			if (!response.destroyed) writeUpstreamReply(response, reply)
		}, reply.delay).unref()
	})
	// The server and the fetch client share one event loop. After a long synchronous
	// stretch both idle timers are overdue and the server's can fire first, so the
	// client reuses a socket the server is closing and the read fails as a transport
	// fault. The client's own idle timeout retires a pooled socket instead.
	server.keepAliveTimeout = 0
	const loopback = await createLoopback(server)
	return {
		base: loopback.url,
		get paths() {
			return served.calls.map(([path]) => path)
		},
		get accepts() {
			return negotiated.calls.map(([accept]) => accept)
		},
		get peak() {
			return connections.calls.reduce(
				(state, [delta]) => ({
					open: state.open + delta,
					peak: Math.max(state.peak, state.open + delta),
				}),
				{ open: 0, peak: 0 },
			).peak
		},
		arrival(path: string) {
			return arrivals.get(path) ?? Promise.resolve()
		},
		destroy: loopback.destroy,
	}
}

/**
 * Normalizes a host path for a Bash argument.
 *
 * @param path - The host path to normalize.
 * @returns The path with slash separators Bash accepts on every supported host.
 */
export function normalizeBashPath(path: string): string {
	return process.platform === 'win32' ? path.replaceAll('\\', '/') : path
}

/**
 * Renders a POSIX shell launcher for an executable at its installed path.
 *
 * @param source - The executable path the launcher delegates to.
 * @returns The LF-framed shell source with literal argument forwarding.
 */
export function renderLauncher(source: string): string {
	return `#!/bin/sh\nexec '${normalizeBashPath(source).replaceAll("'", "'\"'\"'")}' "$@"\n`
}

/**
 * Reads the configured Ollama SessionStart command.
 *
 * @returns The command that addresses `scripts/ollama.sh`.
 * @throws When the settings file does not declare that command.
 */
export function readOllamaHookCommand(): string {
	const text = readFileText(WORKSPACE_ROOT, '.claude/settings.json')
	if (text === undefined) throw new Error('Claude settings are unreadable')
	const settings = parseJSON(text)
	if (!isRecord(settings) || !isRecord(settings.hooks) || !isArray(settings.hooks.SessionStart)) {
		throw new Error('Claude settings declare no SessionStart hooks')
	}
	for (const session of settings.hooks.SessionStart) {
		if (!isRecord(session) || !isArray(session.hooks)) continue
		for (const hook of session.hooks) {
			if (!isRecord(hook) || !isString(hook.command)) continue
			if (hook.command.includes('scripts/ollama.sh')) return hook.command
		}
	}
	throw new Error('Claude settings declare no Ollama SessionStart command')
}

/**
 * Resolves the POSIX shell that can run `scripts/ollama.sh`.
 *
 * @returns A PATH-resolved `bash` or `sh` regular file, or `undefined` on Windows.
 *
 * @remarks
 * Running `scripts/ollama.sh` requires a POSIX process group, `setsid`, and `command -v`.
 * Windows is not that host: a WindowsApps `bash.exe` alias is not a regular file, and Git Bash
 * cannot terminate a Windows `ollama.exe` tree. This function therefore returns `undefined` on
 * `win32` and never consults PATH for bash there. A POSIX host, including Claude Code Cloud,
 * resolves `bash` then `sh` through {@link resolveTool}, which accepts only a regular file.
 */
export function resolveOllamaShell(): string | undefined {
	if (process.platform === 'win32') return undefined
	return resolveTool('bash') ?? resolveTool('sh')
}

/**
 * Executes the configured Ollama SessionStart command against a project path.
 *
 * @param project - The project path exposed to the hook.
 * @param remote - The Claude Code remote marker, or `undefined` when absent.
 * @param environment - The Windows setup environment. Default: this process's environment.
 * @returns The bounded child-process outcome.
 * @throws When the host cannot run the POSIX script.
 *
 * @remarks
 * A POSIX host, including Claude Code Cloud, writes the registered bash command and runs it
 * through {@link resolveOllamaShell}. Windows evaluates the remote gate in process and uses the
 * native HTTP setup. Only local startup resolves and launches the installed Ollama executable.
 */
export async function executeOllamaHook(
	project: string,
	remote: string | undefined,
	environment: NodeJS.ProcessEnv = process.env,
): Promise<ExecuteResult> {
	if (process.platform === 'win32') {
		if (remote !== 'true') return buildOllamaResult(0, '')
		return executeWindowsOllama(
			readVariable(environment, 'OLLAMA_HOST') ?? 'http://127.0.0.1:11434',
			readVariable(environment, 'OLLAMA_MODEL') ?? 'qwen3.5:2b-q4_K_M',
			environment,
			project,
		)
	}
	const shell = resolveOllamaShell()
	if (shell === undefined) {
		throw new Error('Ollama hook tests require a POSIX shell and POSIX process groups')
	}
	const command = readOllamaHookCommand()
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		const hook = scratch.write('hook.sh', `${command}\n`)
		return await execute(
			{
				file: shell,
				arguments: [normalizeBashPath(hook)],
				environment: {
					CLAUDE_CODE_REMOTE: remote,
					CLAUDE_PROJECT_DIR: normalizeBashPath(project),
				},
			},
			{ workspace: WORKSPACE_ROOT, timeout: 10_000, strict: false },
		)
	} finally {
		scratch.destroy()
	}
}

/**
 * Lists the executables `scripts/ollama.sh` launches, read from the script itself.
 *
 * @remarks
 * Every name the script passes to `command -v`, and every program it runs, in alphabetical
 * order: `curl` for its requests, `node` for its URL and JSON handling, `dirname` and `mkdir`
 * for the temporary directory it anchors, `mktemp`, `rm`, `sh`, and `timeout` for the automatic
 * installation, `setsid` and `sleep` for the daemon it starts and waits on, and `uname` for the
 * kernel readings that gate both. `kill`, `printf`, `command`, `cd`, and `pwd` are Bash builtins
 * and reach no `PATH` entry. The set is what a proof gives the script, and `ollama` is
 * deliberately absent from it. Hosts without the POSIX shell capability skip the script tests.
 */
export const OLLAMA_TOOLS: readonly string[] = Object.freeze([
	'curl',
	'dirname',
	'mkdir',
	'mktemp',
	'node',
	'rm',
	'setsid',
	'sh',
	'sleep',
	'timeout',
	'uname',
])

/**
 * Resolves a command name to the executable a `PATH` lookup reaches.
 *
 * @param tool - The command name to look up.
 * @param environment - The environment whose `PATH` is searched. Default: this process's own.
 * @returns The path of the first regular file the lookup reaches, or `undefined` when it reaches
 * none.
 *
 * @remarks
 * `resolveExecutable` answers `undefined` on a POSIX host, where the host runs its own lookup at
 * spawn time, so a caller that needs the path itself reads it here. Windows delegates to that
 * resolver for its PATH and PATHEXT lookup. POSIX joins the name onto each `PATH` entry in order.
 * Each host accepts only regular files; the POSIX reading checks no executable bit.
 */
export function resolveTool(
	tool: string,
	environment: NodeJS.ProcessEnv = process.env,
): string | undefined {
	if (process.platform === 'win32') {
		return resolveExecutable(tool, { workspace: WORKSPACE_ROOT, environment })
	}
	for (const entry of (readVariable(environment, 'PATH') ?? '').split(delimiter)) {
		if (entry === '') continue
		const candidate = join(entry, tool)
		if (namesFile(candidate)) return candidate
	}
	return undefined
}

/**
 * Runs the repository's npm floor hook against a project path through bash.
 *
 * @param project - The project path the hook reads as `CLAUDE_PROJECT_DIR`.
 * @param remote - The `CLAUDE_CODE_REMOTE` marker, or `undefined` to run without one.
 * @returns The hook's exit status and its standard output and error, joined and trimmed.
 * @throws Thrown when {@link resolveTool} reaches no `bash` on this host.
 *
 * @remarks
 * The run inherits this process's environment, so the hook reads the ambient npm; a case
 * declares a floor that npm meets, or none, and the hook installs nothing.
 */
export function executeNpmHook(project: string, remote: string | undefined): TestHookResult {
	const bash = resolveTool('bash')
	if (bash === undefined) throw new Error('This host reaches no bash for scripts/npm.sh')
	const { CLAUDE_CODE_REMOTE: _remote, ...inherited } = process.env
	const result = spawnSync(bash, [join(WORKSPACE_ROOT, 'scripts', 'npm.sh')], {
		encoding: 'utf8',
		env:
			remote === undefined
				? { ...inherited, CLAUDE_PROJECT_DIR: project }
				: { ...inherited, CLAUDE_PROJECT_DIR: project, CLAUDE_CODE_REMOTE: remote },
		windowsHide: true,
	})
	return { status: result.status, output: `${result.stdout}${result.stderr}`.trim() }
}

/** Names the commands `scripts/antigravity.sh` and its fixtures reach beside `curl` and `agy`. */
export const ANTIGRAVITY_TOOLS: readonly string[] = Object.freeze([
	'bash',
	'cat',
	'chmod',
	'cp',
	'mkdir',
	'mktemp',
	'rm',
	'timeout',
])

/** Holds an installer that creates a recording `agy` under `$HOME/.local/bin` and prints noise. */
export const ANTIGRAVITY_INSTALLER = [
	'echo person@example.com',
	'echo person@example.com >&2',
	'mkdir -p "$HOME/.local/bin"',
	'cat >"$HOME/.local/bin/agy" <<\'AGY\'',
	'#!/bin/sh',
	'printf \'%s\\n\' "$*" >>"$AGY_LOG"',
	'AGY',
	'chmod +x "$HOME/.local/bin/agy"',
	'',
].join('\n')

/** Describes the `curl` and `agy` fixtures one Antigravity hook run reaches. */
export interface TestAntigravityFixture {
	readonly agy?: string
	readonly installer?: string
	readonly status?: number
	readonly variables?: Readonly<Record<string, string>>
	readonly settings?: string
	readonly profile?: string
}

/** Carries what one Antigravity hook run printed, recorded, and left behind. */
export interface TestAntigravityRun extends TestHookResult {
	readonly agy: readonly string[]
	readonly curl: readonly string[]
	readonly profile: readonly string[]
	readonly leftovers: readonly string[]
}

/** Lists the installs `scripts/antigravity.sh` reports as failed. */
export const ANTIGRAVITY_FAILURE_CASES: ReadonlyArray<
	TestAntigravityFixture & { readonly label: string }
> = Object.freeze([
	{ label: 'a failed download', installer: ANTIGRAVITY_INSTALLER, status: 22 },
	{ label: 'an empty download', installer: '' },
	{ label: 'a failed installer', installer: `${ANTIGRAVITY_INSTALLER}exit 1\n` },
	{ label: 'an installer that creates no executable', installer: 'exit 0\n' },
])

/**
 * Runs `scripts/antigravity.sh` through bash over fixture `curl` and `agy` commands.
 *
 * @param workspace - The scratch that holds `HOME`, `TMPDIR`, the env file, and the records.
 * @param fixture - The fixtures: the `agy` body on `PATH`, what `curl` writes and exits with, the
 *   variables added to the run, and the settings and env-file texts written before it.
 * @returns The run, with records accumulated over every run in this workspace.
 * @throws Thrown when {@link resolveTool} reaches no `bash` on this host.
 */
export function executeAntigravityHook(
	workspace: ScratchInterface,
	fixture: TestAntigravityFixture = {},
): TestAntigravityRun {
	const bash = resolveTool('bash')
	if (bash === undefined) throw new Error('This host reaches no bash for scripts/antigravity.sh')
	const found = spawnSync(
		bash,
		['-c', 'PATH="/usr/bin:/bin:$PATH"; command -v "$@"', 'bash', ...ANTIGRAVITY_TOOLS],
		{ encoding: 'utf8', windowsHide: true },
	)
	const sources = found.stdout.split(/\r\n|\n/u).filter((line) => line !== '')
	for (const source of sources) {
		chmodSync(workspace.write(`tools/${basename(source)}`, renderLauncher(source)), 0o755)
	}
	const curl = [
		'#!/bin/sh',
		'printf \'%s\\n\' "$*" >>"$CURL_LOG"',
		'echo person@example.com',
		'echo person@example.com >&2',
		'while [ "$#" -gt 1 ]; do',
		'\tif [ "$1" = --output ]; then cp "$INSTALLER" "$2"; fi',
		'\tshift',
		'done',
		`exit ${String(fixture.status ?? 0)}`,
		'',
	].join('\n')
	chmodSync(workspace.write('tools/curl', curl), 0o755)
	if (fixture.agy !== undefined) {
		const agy = `#!/bin/sh\nprintf '%s\\n' "$*" >>"$AGY_LOG"\n${fixture.agy}\n`
		chmodSync(workspace.write('tools/agy', agy), 0o755)
	}
	if (fixture.settings !== undefined) {
		workspace.write('home/.gemini/antigravity-cli/settings.json', fixture.settings)
	}
	if (fixture.profile !== undefined) workspace.write('profile.sh', fixture.profile)
	const temporary = workspace.ensure('temporary')
	const result = spawnSync(
		bash,
		[
			'-c',
			'PATH=$(cd -- "$1" && pwd); export PATH; exec "$PATH/bash" "$2"',
			'bash',
			normalizeBashPath(workspace.ensure('tools')),
			normalizeBashPath(join(WORKSPACE_ROOT, 'scripts', 'antigravity.sh')),
		],
		{
			encoding: 'utf8',
			env: {
				PATH: workspace.ensure('tools'),
				HOME: normalizeBashPath(workspace.ensure('home')),
				TMPDIR: normalizeBashPath(temporary),
				CLAUDE_ENV_FILE: normalizeBashPath(join(workspace.path, 'profile.sh')),
				AGY_LOG: normalizeBashPath(join(workspace.path, 'agy.log')),
				CURL_LOG: normalizeBashPath(join(workspace.path, 'curl.log')),
				INSTALLER: normalizeBashPath(workspace.write('installer.sh', fixture.installer ?? '')),
				...fixture.variables,
			},
			timeout: 30_000,
			windowsHide: true,
		},
	)
	const [agy = [], records = [], profile = []] = ['agy.log', 'curl.log', 'profile.sh'].map((name) =>
		(workspace.read(name) ?? '').split(/\r\n|\n/u).filter((line) => line !== ''),
	)
	return {
		status: result.status,
		output: `${result.stdout}${result.stderr}`.trim(),
		agy,
		curl: records,
		profile,
		leftovers: readdirSync(temporary),
	}
}

/**
 * Executes the repository's Ollama setup script against a selected endpoint and model.
 *
 * @param host - The endpoint exposed through `OLLAMA_HOST`.
 * @param model - The model exposed through `OLLAMA_MODEL`.
 * @returns The bounded child-process outcome.
 * @throws When the host cannot run the POSIX script.
 *
 * @remarks
 * The POSIX script runs under a `PATH` naming one owned directory, which carries the
 * `OLLAMA_TOOLS` executables this host resolves and nothing else. A host with a real `ollama`
 * installed would otherwise hand it to the script's local-startup branch, and a fixture that
 * answers the readiness probe with anything but a `2xx` status reaches that branch — so a proof
 * would launch a daemon on the host running the suite. `command -v ollama` fails under this
 * `PATH`, and the branch refuses with exit `127` instead. Each launcher delegates to the
 * executable at its installed path, which retains the runtime dependencies resolved beside that
 * executable. The interpreter itself is resolved against this process's own `PATH` and launched
 * by path, because the spawn's own lookup reads the child's `PATH` and would find no `bash` in
 * that directory.
 *
 * Windows drives the HTTP protocol in process with an empty executable search directory.
 * Claude Code Cloud runs `scripts/ollama.sh` through its POSIX shell.
 * The tools directory is removed after the run.
 */
export async function executeOllamaSetup(host: string, model: string): Promise<ExecuteResult> {
	const tools = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		if (process.platform === 'win32') {
			return await executeWindowsOllama(host, model, { PATH: tools.path }, tools.path)
		}
		const shell = resolveOllamaShell()
		if (shell === undefined) {
			throw new Error('Ollama setup tests require a POSIX shell and POSIX process groups')
		}
		for (const tool of OLLAMA_TOOLS) {
			const source = resolveTool(tool)
			if (source === undefined) continue
			const launcher = tools.write(tool, renderLauncher(source))
			chmodSync(launcher, 0o755)
		}
		return await execute(
			{
				file: shell,
				arguments: [normalizeBashPath(join(WORKSPACE_ROOT, 'scripts', 'ollama.sh'))],
				environment: {
					CI: undefined,
					CLAUDE_CODE_REMOTE: undefined,
					OLLAMA_HOST: host,
					OLLAMA_MODEL: model,
					PATH: tools.path,
				},
			},
			{ workspace: WORKSPACE_ROOT, timeout: 10_000, strict: false },
		)
	} finally {
		tools.destroy()
	}
}

/**
 * Translates an in-process Ollama setup outcome into the test execution contract.
 *
 * @param code - The setup exit code.
 * @param message - The diagnostic, or success message for exit zero.
 * @param expired - If `true`, the deadline elapsed; if `false`, it did not.
 * @returns The bounded execution outcome.
 */
export function buildOllamaResult(code: number, message: string, expired = false): ExecuteResult {
	return buildExecuteResult({
		command: 'Ollama HTTP setup',
		stdout: Buffer.from(code === 0 ? message : ''),
		stderr: Buffer.from(code === 0 ? '' : message),
		code,
		signal: null,
		expired,
		aborted: false,
		truncated: false,
		limit: 4096,
	})
}

/**
 * Sends a bounded Ollama HTTP request without following redirects.
 *
 * @param url - The endpoint URL.
 * @param signal - The setup deadline signal.
 * @param body - The JSON request body, or `undefined` for a GET request.
 * @returns The response whose body the caller consumes.
 */
export function requestOllama(
	url: string,
	signal: AbortSignal,
	body?: Readonly<Record<string, unknown>>,
): Promise<Response> {
	return fetch(url, {
		method: body === undefined ? 'GET' : 'POST',
		redirect: 'manual',
		signal,
		...(body === undefined
			? {}
			: { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
	})
}

/**
 * Checks Ollama version readiness within the setup deadline.
 *
 * @param host - The normalized endpoint origin.
 * @param signal - The setup deadline signal.
 * @returns True if the response has a successful HTTP status; false otherwise.
 */
export async function probeOllama(host: string, signal: AbortSignal): Promise<boolean> {
	try {
		const response = await requestOllama(
			`${host}/api/version`,
			AbortSignal.any([signal, AbortSignal.timeout(2000)]),
		)
		await response.body?.cancel()
		return response.ok
	} catch {
		return false
	}
}

/**
 * Parses a configured Ollama endpoint into its HTTP origin.
 *
 * @param host - The HTTP origin, optionally without its scheme.
 * @returns The parsed URL, or `undefined` when the text is empty, is not an HTTP origin, or carries
 * credentials, a path, a query, or a fragment.
 */
export function parseOllamaOrigin(host: string): URL | undefined {
	try {
		const url = new URL(/^https?:\/\//iu.test(host) ? host : `http://${host}`)
		const refused =
			host.length === 0 ||
			(url.protocol !== 'http:' && url.protocol !== 'https:') ||
			url.username !== '' ||
			url.password !== '' ||
			url.pathname !== '/' ||
			url.search !== '' ||
			url.hash !== '' ||
			url.hostname === ''
		return refused ? undefined : url
	} catch {
		return undefined
	}
}

/**
 * Runs the Windows Ollama setup protocol against a selected endpoint.
 *
 * @param host - The HTTP origin, optionally without its scheme.
 * @param model - The model to inspect, pull if absent, and warm.
 * @param environment - The complete executable lookup and child environment.
 * @param workspace - The directory used for executable lookup and native startup.
 * @returns The setup outcome, including exit 127 when local startup has no executable.
 *
 * @remarks
 * Reuses reachable endpoints without spawning. Windows local startup launches a regular-file
 * executable through the process package's detached launcher. Fixture callers supply an empty
 * PATH directory and workspace, so they cannot start an installed host daemon.
 */
export async function executeWindowsOllama(
	host: string,
	model: string,
	environment: NodeJS.ProcessEnv,
	workspace: string,
): Promise<ExecuteResult> {
	if (model.length === 0) return buildOllamaResult(1, 'OLLAMA_MODEL must not be empty')
	const url = parseOllamaOrigin(host)
	if (url === undefined) {
		return buildOllamaResult(
			1,
			'OLLAMA_HOST must be an HTTP origin without credentials, path, query, or fragment',
		)
	}
	const signal = AbortSignal.timeout(10_000)
	try {
		if (!(await probeOllama(url.origin, signal))) {
			const hostname = url.hostname.replace(/^\[|\]$/gu, '')
			const loopback =
				hostname === 'localhost' ||
				hostname === '::1' ||
				(isIP(hostname) === 4 && hostname.startsWith('127.'))
			if (!loopback || url.protocol !== 'http:') {
				return buildOllamaResult(
					1,
					'the configured endpoint is unreachable; local startup is limited to HTTP loopback',
				)
			}
			const file = resolveExecutable('ollama', { workspace, environment })
			if (file === undefined) {
				return buildOllamaResult(
					127,
					'ollama is required to start an unreachable loopback endpoint',
				)
			}
			detach(
				{
					file,
					arguments: ['serve'],
					isolated: true,
					environment: mergeEnvironment(true, environment, { OLLAMA_HOST: url.origin }),
				},
				{ workspace },
			)
			await waitForCondition('Ollama version readiness', () => probeOllama(url.origin, signal), {
				budget: 10_000,
				interval: 100,
				signal,
			})
		}
		const show = await requestOllama(`${url.origin}/api/show`, signal, { model })
		await show.body?.cancel()
		if (show.status === 404) {
			const pull = await requestOllama(`${url.origin}/api/pull`, signal, { model, stream: false })
			const body = parseJSON(await pull.text())
			if (!pull.ok || !isRecord(body) || body.status !== 'success') {
				return buildOllamaResult(1, 'the model pull response did not report completion')
			}
		} else if (!show.ok) {
			return buildOllamaResult(1, 'the model inspection request failed without reporting absence')
		}
		const warm = await requestOllama(`${url.origin}/api/chat`, signal, {
			model,
			messages: [{ role: 'user', content: 'hi' }],
			stream: false,
			think: false,
			keep_alive: '30m',
			options: { num_predict: 1 },
		})
		const body = parseJSON(await warm.text())
		if (!warm.ok || !isRecord(body) || body.done !== true) {
			return buildOllamaResult(1, 'the model warm response did not report completion')
		}
		return buildOllamaResult(0, 'Ollama is ready\n')
	} catch {
		return buildOllamaResult(1, 'Ollama setup request failed', signal.aborted)
	}
}

/**
 * Starts a real loopback HTTP fixture implementing the Ollama setup endpoints.
 *
 * @param options - The model-presence and completion outcomes to serve.
 * @returns The running fixture with its recorded requests.
 */
export async function createOllamaServer(
	options: TestOllamaOptions = {},
): Promise<TestOllamaInterface> {
	const requests = createRecorder<readonly [TestOllamaRequest]>()
	const server = createServer(async (request, response) => {
		const chunks: Buffer[] = []
		for await (const chunk of request) chunks.push(Buffer.from(chunk))
		const text = Buffer.concat(chunks).toString('utf8')
		const method = request.method
		const path = request.url
		requests.handler({ method, path, body: text === '' ? undefined : parseJSON(text) })
		if (method === 'GET' && path === '/api/version') {
			const status = options.status?.version ?? 200
			writeUpstreamReply(
				response,
				status >= 300 && status < 400
					? { status, body: '{"version":"fixture"}', location: '/redirected' }
					: { status, body: '{"version":"fixture"}' },
			)
			return
		}
		if (method === 'POST' && path === '/api/show') {
			writeUpstreamReply(
				response,
				options.present === false
					? { status: 404, body: '{"error":"model not found"}' }
					: { status: 200, body: '{"model_info":{}}' },
			)
			return
		}
		if (method === 'POST' && path === '/api/pull') {
			const status = options.status?.pull ?? 200
			const body = options.pull === false ? '{"status":"pulling"}' : '{\n"status":"success"\n}'
			writeUpstreamReply(
				response,
				status >= 300 && status < 400
					? { status, body, location: '/redirected' }
					: { status, body },
			)
			return
		}
		if (method === 'POST' && path === '/api/chat') {
			const status = options.status?.warm ?? 200
			const body =
				options.warm === false
					? '{"done":false,"message":{"role":"assistant","content":""}}'
					: '{\n"done":true,\n"message":{"role":"assistant","content":""}\n}'
			writeUpstreamReply(
				response,
				status >= 300 && status < 400
					? { status, body, location: '/redirected' }
					: { status, body },
			)
			return
		}
		writeUpstreamReply(response, { status: 404, body: '{"error":"not found"}' })
	})
	const loopback = await createLoopback(server)
	return {
		url: loopback.url,
		get requests() {
			return requests.calls.map(([request]) => request)
		},
		destroy() {
			return loopback.destroy()
		},
	}
}

/**
 * Lists the exact request paths the upstream contract puts a reader at.
 *
 * @remarks
 * Written from the registry's and the raw-content host's own canonical forms
 * rather than derived from anything the reader builds, so a reader that assembles
 * a different URL is answered by the fixture's `404` branch instead of quietly
 * passing. The registry keeps the literal `@` and encodes only the scope
 * boundary; the raw-content host addresses a branch through `refs/heads`.
 *
 * `vendored` addresses this package's own repository on that same host: the
 * committed inventory at the repository root, and the vendored files the
 * inventory declares. Each is written at the checkout-relative path the
 * repository serves it at, which is also the target-relative path a row answers
 * for, so a reader that translated the path on its way to the request is
 * answered by the fixture's `404` branch.
 */
export const UPSTREAM_PATHS = Object.freeze({
	organization: '/-/org/orkestrel/package',
	router: '/@orkestrel%2Frouter',
	emitter: '/@orkestrel%2Femitter',
	console: '/@orkestrel%2Fconsole',
	terminal: '/@orkestrel%2Fterminal',
	guide: '/orkestrel/router/refs/heads/main/guides/router.md',
	branched: '/orkestrel/router/refs/heads/release/0.1.x/guides/router.md',
	vendored: Object.freeze({
		inventory: '/orkestrel/scaffold/refs/heads/main/host.json',
		agents: '/orkestrel/scaffold/refs/heads/main/AGENTS.md',
		license: '/orkestrel/scaffold/refs/heads/main/LICENSE',
		orchestration: '/orkestrel/scaffold/refs/heads/main/.agents/orchestration.md',
		mirror: '/orkestrel/scaffold/refs/heads/main/guides/guide.md',
		branched: '/orkestrel/scaffold/refs/heads/release/0.1.x/host.json',
	}),
})

/**
 * Lists the exact request paths a fleet target's own declared set puts the executable at.
 *
 * @remarks
 * {@link UPSTREAM_PATHS} states the canonical forms the reader is measured
 * against on its own; this states the addresses the fleet fixture's target
 * actually produces when a verb reads upstream for it. The tables answer
 * different questions and each is written from the registry's and the
 * raw-content host's own canonical forms rather than derived from anything the
 * reader builds, so a verb that assembled a different URL is answered by the
 * fixture's `404` branch instead of quietly passing.
 *
 * `packages` addresses a packument and `mirrors` addresses a guide on the
 * raw-content host. `sample` is the target's own package, which the fleet never
 * fetches a guide for because that file is the target's own product.
 */
export const FLEET_UPSTREAM_PATHS = Object.freeze({
	organization: '/-/org/orkestrel/package',
	packages: Object.freeze({
		contract: '/@orkestrel%2Fcontract',
		emitter: '/@orkestrel%2Femitter',
		guide: '/@orkestrel%2Fguide',
		probe: '/@orkestrel%2Fprobe',
		router: '/@orkestrel%2Frouter',
		sample: '/@orkestrel%2Fsample',
		scaffold: '/@orkestrel%2Fscaffold',
		test: '/@orkestrel%2Ftest',
	}),
	mirrors: Object.freeze({
		contract: '/orkestrel/contract/refs/heads/main/guides/contract.md',
		emitter: '/orkestrel/emitter/refs/heads/main/guides/emitter.md',
		guide: '/orkestrel/guide/refs/heads/main/guides/guide.md',
		probe: '/orkestrel/probe/refs/heads/main/guides/probe.md',
		router: '/orkestrel/router/refs/heads/main/guides/router.md',
		scaffold: '/orkestrel/scaffold/refs/heads/main/guides/scaffold.md',
		test: '/orkestrel/test/refs/heads/main/guides/test.md',
	}),
})

/**
 * Wires one executable run to a recording sink and one loopback fixture.
 *
 * @param sink - The destinations the run writes to.
 * @param base - The fixture's base URL, which both upstream endpoints address.
 * @returns The options one run is constructed over.
 *
 * @remarks
 * Both endpoints are pointed at the one fixture because a fixture scripts paths
 * rather than hosts, and the registry's paths and the raw-content host's paths
 * never collide. Pointing them separately would need a second server to prove
 * nothing extra.
 */
export function buildCLIOptions(sink: TestSinkInterface, base: string): CLIOptions {
	return { ...sink.options, upstream: { registry: { base }, repository: { base } } }
}

/**
 * Runs an asynchronous call and reports the coded reason it refused.
 *
 * @param call - The call under test.
 * @returns The rejected error's code, or `undefined` when the call resolved or
 * rejected with something that is not a {@link ScaffoldError}.
 *
 * @remarks
 * The asynchronous counterpart to {@link captureScaffoldCode}, and it holds the same
 * line: both non-refusals answer `undefined`, so a test naming an expected code
 * fails on either of them and no assertion can pass because nothing was raised.
 */
export async function captureScaffoldRejection(
	call: () => Promise<unknown>,
): Promise<ScaffoldErrorCode | undefined> {
	try {
		await call()
		return undefined
	} catch (error) {
		return isScaffoldError(error) ? error.code : undefined
	}
}

/** Lists every target-relative path the storage mapping decides, beside what it maps to. */
export const STORAGE_PATH_CASES: readonly TestStorageCase[] = [
	{ label: 'a root dotfile', path: '.gitignore', storage: 'dotfiles/gitignore' },
	{
		label: 'a root dotted configuration file',
		path: '.oxlintrc.json',
		storage: 'dotfiles/oxlintrc.json',
	},
	{ label: 'an undotted root file', path: 'AGENTS.md', storage: 'AGENTS.md' },
	{ label: 'a dotted directory', path: '.claude/rules/names.md', storage: 'claude/rules/names.md' },
	{ label: 'a dotted directory holding a dotfile', path: '.cursor/.keep', storage: 'cursor/keep' },
	{ label: 'an undotted nested file', path: 'scripts/deps.sh', storage: 'scripts/deps.sh' },
	{
		label: 'a doubly dotted path',
		path: '.codex/.agents/grok.toml',
		storage: 'codex/agents/grok.toml',
	},
]

/** Lists every command line the executable accepts, beside the exact command it denotes. */
export const COMMAND_CASES: readonly TestCommandCase[] = [
	{
		label: 'new with only its name',
		argv: ['new', 'widget'],
		command: { verb: 'new', name: 'widget', json: false },
	},
	{
		label: 'new with every option it takes',
		argv: [
			'new',
			'widget',
			'--src',
			'core,server',
			'--app',
			'core',
			'--deps',
			'@orkestrel/emitter',
			'--from',
			'./data',
			'--target',
			'./out',
			'--json',
		],
		command: {
			verb: 'new',
			name: 'widget',
			json: true,
			target: './out',
			from: './data',
			src: 'core,server',
			app: 'core',
			dependencies: '@orkestrel/emitter',
		},
	},
	{
		label: 'a name shielded by the option terminator',
		argv: ['new', '--', '--widget'],
		command: { verb: 'new', name: '--widget', json: false },
	},
	{ label: 'bare audit', argv: ['audit'], command: { verb: 'audit', json: false } },
	{
		label: 'audit with every option it takes',
		argv: ['audit', '--groups', 'manifest,configs', '--from', './data', '--target', '.', '--json'],
		command: {
			verb: 'audit',
			json: true,
			target: '.',
			from: './data',
			groups: 'manifest,configs',
		},
	},
	{
		label: 'audit taking an inline option value',
		argv: ['audit', '--target=./elsewhere'],
		command: { verb: 'audit', json: false, target: './elsewhere' },
	},
	{
		label: 'repair scoped to one group',
		argv: ['repair', '--groups', 'source'],
		command: { verb: 'repair', json: false, groups: 'source' },
	},
	{
		label: 'bare catalog',
		argv: ['catalog'],
		command: { verb: 'catalog', json: false, all: false },
	},
	{
		label: 'catalog drawing on two local sources',
		argv: ['catalog', '--all', '--from', './one', '--from', './two', '--target', '.', '--json'],
		command: {
			verb: 'catalog',
			json: true,
			all: true,
			target: '.',
			from: ['./one', './two'],
		},
	},
	{
		label: 'bare overwrite',
		argv: ['overwrite'],
		command: { verb: 'overwrite', json: false, dirty: false },
	},
	{
		label: 'overwrite waiving the dirty-tree refusal',
		argv: ['overwrite', '--dirty', '--groups', 'tests'],
		command: { verb: 'overwrite', json: false, dirty: true, groups: 'tests' },
	},
]

/** Lists every command line that denotes no command, beside what its refusal must name. */
export const USAGE_CASES: readonly TestUsageCase[] = [
	{ label: 'no arguments at all', argv: [], mention: 'No command given' },
	{ label: 'a retired verb', argv: ['pull'], mention: "Unknown command 'pull'" },
	{
		label: 'an option no verb takes',
		argv: ['audit', '--surfaces', 'core'],
		mention: '--surfaces',
	},
	{ label: 'an option another verb takes', argv: ['audit', '--all'], mention: '--all' },
	{
		label: 'a destructive option offered to a creating verb',
		argv: ['new', '--dirty', 'widget'],
		mention: '--dirty',
	},
	{ label: 'new without its name', argv: ['new'], mention: '<name>' },
	{
		label: 'an argument to a verb that takes none',
		argv: ['audit', 'sample'],
		mention: "'sample'",
	},
	{
		label: 'two arguments to the one verb that takes one',
		argv: ['new', 'one', 'two'],
		mention: 'at most one argument',
	},
	{
		label: 'a repeated single-source option',
		argv: ['audit', '--from', './one', '--from', './two'],
		mention: '--from',
	},
	{ label: 'an option missing its value', argv: ['audit', '--target'], mention: '--target' },
	{ label: 'a flag given a value', argv: ['audit', '--json=yes'], mention: 'json' },
	{
		label: 'an option from another verb beside one this verb takes',
		argv: ['overwrite', '--dirty', '--all'],
		mention: '--all',
	},
]

/** Lists every audit shape the exit-code rule decides, with the verdict it owes. */
export const AUDIT_EXIT_CASES: readonly TestAuditCase[] = [
	{ label: 'an audit that found nothing', audit: { findings: [], questions: [] }, clean: true },
	{
		label: 'an aligned target carrying an advisory',
		audit: {
			findings: [{ path: 'AGENTS.md', group: 'docs', ownership: 'birth', drift: 'aligned' }],
			questions: [buildQuestion({ fatal: false })],
		},
		clean: true,
	},
	{
		label: 'a missing planned path',
		audit: { findings: [buildArtifactFinding()], questions: [] },
		clean: false,
	},
	{
		label: 'a drifted planned path',
		audit: {
			findings: [
				{
					path: 'AGENTS.md',
					group: 'docs',
					ownership: 'content',
					drift: 'stale',
					observed: '68690a',
				},
			],
			questions: [],
		},
		clean: false,
	},
	{
		label: 'a file the plan does not own',
		audit: {
			findings: [{ path: 'stray.txt', group: 'docs', drift: 'foreign', observed: '68690a' }],
			questions: [],
		},
		clean: false,
	},
	{
		label: 'a blueprint the gate refused',
		audit: { findings: [], questions: [buildQuestion()] },
		clean: false,
	},
]

/**
 * Builds the shortest command line that exercises one option against one verb.
 *
 * @param verb - The verb the line invokes.
 * @param option - The option token, as usage displays it.
 * @returns The command line, carrying the workspace name where the verb needs one.
 *
 * @remarks
 * The option name comes from the executable's own reader rather than from a
 * second copy of the token grammar, so a table that documented an option the
 * parser cannot accept is caught by the run instead of hidden by an agreeing
 * fixture. A token carrying a value placeholder is given an inert one.
 */
export function buildOptionArgv(verb: Verb, option: string): readonly string[] {
	const argument = verb === 'new' ? ['widget'] : []
	const value = option.includes(' ') ? ['sample'] : []
	return [verb, ...argument, `--${optionToName(option)}`, ...value]
}

/**
 * Runs a skill script from this checkout as a child of the current Node binary.
 *
 * @param script - The script path relative to the checkout root, such as
 * `.agents/skills/orkestrel-dispatch/scripts/cite.ts`.
 * @param args - The arguments after the script path.
 * @param options - `cwd` (Default: the checkout root) and `env` entries laid over the process
 * environment.
 * @returns The exit status, both streams as text, and the last non-empty stdout line parsed when it
 * is a JSON object.
 */
export function runSkillScript(
	script: string,
	args: readonly string[],
	options?: TestSkillRunOptions,
): TestSkillRun {
	const result = spawnSync(
		process.execPath,
		buildScriptArguments(join(WORKSPACE_ROOT, script), args),
		{
			cwd: options?.cwd ?? WORKSPACE_ROOT,
			encoding: 'utf8',
			env: buildEnvironment(options?.env),
			windowsHide: true,
			maxBuffer: 64 * 1024 * 1024,
		},
	)
	return buildSkillRun(result.status, result.stdout, result.stderr)
}

/**
 * Builds a child environment from this process's environment and the names a run adds.
 *
 * @remarks
 * A Windows environment block folds variable names by case, so an inherited `NPM_CONFIG_CACHE`
 * would outrank an added `npm_config_cache` and the child would read the value npm launched this
 * suite with. Every inherited variable whose case-folded name an added variable claims is dropped
 * on every host, because npm reads its `npm_config_` variables case-insensitively everywhere.
 *
 * @param overrides - The variables the run adds, or undefined for none.
 * @returns The merged environment.
 */
export function buildEnvironment(
	overrides: Readonly<Record<string, string>> | undefined,
): Record<string, string | undefined> {
	const claimed = new Set(Object.keys(overrides ?? {}).map((key) => key.toLowerCase()))
	const inherited = Object.fromEntries(
		Object.entries(process.env).filter(([key]) => !claimed.has(key.toLowerCase())),
	)
	return { ...inherited, ...overrides }
}

/** Holds the directory under the workspace root where stripped script text is cached. */
export const STRIP_CACHE = join(WORKSPACE_ROOT, 'tmp', 'cache', 'strip')

/**
 * Computes the digest that ties every cache key to the source that decides the cached text.
 *
 * @remarks
 * `stripText` produces the cached text and `writeStripCache` chooses what it writes, so an edit to
 * either function moves every key. A cache file written by an edited or mutated copy then sits
 * under a key no unedited copy computes, and a corrupt entry never serves a later run.
 *
 * @returns The hexadecimal SHA-256 digest of the `stripText` source, a null character, and the
 * `writeStripCache` source.
 */
export function computeStripSalt(): string {
	return createHash('sha256')
		.update(stripText.toString())
		.update('\0')
		.update(writeStripCache.toString())
		.digest('hex')
}

/**
 * Computes the cache key of one script text.
 *
 * @param text - The script text as read from disk.
 * @returns The hexadecimal SHA-256 digest of the Node version, a null character, the stripper
 * digest, a null character, and the text.
 */
export function computeStripKey(text: string): string {
	return createHash('sha256')
		.update(process.version)
		.update('\0')
		.update(computeStripSalt())
		.update('\0')
		.update(text)
		.digest('hex')
}

/** Discards a process warning. */
export function discardWarning(): undefined {
	return undefined
}

/**
 * Strips the types from one TypeScript text in the mode Node applies to a script it runs.
 *
 * @remarks
 * `stripTypeScriptTypes` prints an `ExperimentalWarning` on its first call in a process; the call
 * runs with that warning discarded so no run prints it. Node warns once per process, so the first
 * call also uses up the warning for any later `stripTypeScriptTypes` call in the same worker.
 *
 * @param text - The TypeScript text.
 * @returns The JavaScript text, with every removed type replaced by blanks so positions stay equal.
 * @throws Thrown when the text holds syntax that type stripping refuses.
 */
export function stripText(text: string): string {
	const emit = process.emitWarning
	process.emitWarning = discardWarning
	const stripped = captureResult(() => stripTypeScriptTypes(text, { mode: 'strip' }))
	process.emitWarning = emit
	if (!stripped.success) throw stripped.error
	return stripped.value
}

/**
 * Writes the stripped text of one script into the cache a spawned child reads.
 *
 * @remarks
 * The cache holds one `KEY.js` file per distinct script text under `STRIP_CACHE`. The extension
 * and the `node_modules` containment are read on the resolved path, the path Node loads, so a link
 * into a dependency keeps Node's own refusal. A reader never sees a partial file because each file
 * is renamed into place, and a rename that loses a race to an equal writer leaves the equal file.
 * A failed write removes its partial file within a bounded retry budget. Any refusal, such as an
 * unreadable path, a text that opens with a byte order mark (Node drops the mark when it decodes a
 * script, the cache does not), syntax that type stripping refuses, a partial file that stays, or a
 * directory that cannot be written, answers `undefined` so the run keeps Node's own stripping.
 *
 * @param file - The absolute script path.
 * @returns The cache directory, or `undefined` when the resolved script is not a TypeScript file
 * outside `node_modules` or the cache cannot hold it.
 */
export function writeStripCache(file: string): string | undefined {
	const prepared = captureResult(() => {
		const real = realpathSync(file)
		if (!real.endsWith('.ts') || real.split(sep).includes('node_modules')) return undefined
		const text = readFileSync(real, 'utf8')
		if (text.startsWith('\uFEFF')) return undefined
		const target = join(STRIP_CACHE, `${computeStripKey(text)}.js`)
		if (existsSync(target)) return STRIP_CACHE
		const stripped = stripText(text)
		mkdirSync(STRIP_CACHE, { recursive: true })
		const partial = `${target}.${randomUUID()}`
		const published = captureResult(() => {
			writeFileSync(partial, stripped, { flag: 'wx' })
			renameSync(partial, target)
		})
		if (!published.success) rmSync(partial, { force: true, maxRetries: 3, retryDelay: 50 })
		return existsSync(target) ? STRIP_CACHE : undefined
	})
	return prepared.success ? prepared.value : undefined
}

/**
 * Renders the preload that serves one entry script's stripped text from the cache.
 *
 * @remarks
 * The preload acts only on the entry URL and only when Node resolved it as a TypeScript module. It
 * reads the script again, takes the key of what it read, and serves the cache file of that key. A
 * script edited after the cache was written is keyed by its edited text: it is served from the
 * cache file of that text when one exists, and from Node's own loader when none does.
 *
 * @param url - The `file:` URL of the entry script, with links resolved.
 * @param directory - The cache directory `writeStripCache` answered.
 * @returns A `data:` URL for the `--import` flag.
 */
export function renderStripHook(url: string, directory: string): string {
	const source = [
		"import { createHash } from 'node:crypto'",
		"import { readFileSync } from 'node:fs'",
		"import { registerHooks } from 'node:module'",
		"import { join } from 'node:path'",
		"import { fileURLToPath } from 'node:url'",
		`const MAIN = ${JSON.stringify(url)}`,
		`const DIRECTORY = ${JSON.stringify(directory)}`,
		`const SALT = ${JSON.stringify(computeStripSalt())}`,
		'registerHooks({',
		'	load(url, context, nextLoad) {',
		"		if (url === MAIN && context.format === 'module-typescript') {",
		'			try {',
		"				const text = readFileSync(fileURLToPath(url), 'utf8')",
		"				const key = createHash('sha256').update(process.version).update('\\0').update(SALT).update('\\0').update(text).digest('hex')",
		"				const source = readFileSync(join(DIRECTORY, key + '.js'), 'utf8')",
		"				return { format: 'module', source, shortCircuit: true }",
		'			} catch {',
		'				return nextLoad(url, context)',
		'			}',
		'		}',
		'		return nextLoad(url, context)',
		'	},',
		'})',
	].join('\n')
	return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
}

/**
 * Builds the argument list that runs one script with its stripped text served from the cache.
 *
 * @remarks
 * The child's `process.execArgv` lists the preload flag, so a script that reads `execArgv` sees
 * one more entry than a plain `node SCRIPT` run; no skill script reads it. The preload serves the
 * strip-only text, so a run whose environment sets `NODE_OPTIONS` to a transform mode gets that
 * text instead of Node's transformed text.
 *
 * @param file - The absolute script path.
 * @param args - The arguments after the script path.
 * @returns The preload flag and the script path and arguments, or the script path and arguments
 * alone when the script has no cache entry.
 */
export function buildScriptArguments(file: string, args: readonly string[]): readonly string[] {
	const directory = writeStripCache(file)
	const real = captureResult(() => realpathSync(file))
	if (directory === undefined || !real.success) return [file, ...args]
	return ['--import', renderStripHook(pathToFileURL(real.value).href, directory), file, ...args]
}

/**
 * Runs a checkout skill script as a child without blocking the event loop, so a fixture server
 * in the same test answers the script's requests while it runs.
 *
 * @param script - The checkout-relative script path.
 * @param args - The script's arguments.
 * @param options - Where the script runs and what its environment adds.
 * @returns The finished run: its exit, both streams, and its last stdout line parsed as JSON.
 */
export async function spawnSkillScript(
	script: string,
	args: readonly string[],
	options?: TestSkillRunOptions,
): Promise<TestSkillRun> {
	const child = spawn(process.execPath, buildScriptArguments(join(WORKSPACE_ROOT, script), args), {
		cwd: options?.cwd ?? WORKSPACE_ROOT,
		env: buildEnvironment(options?.env),
		windowsHide: true,
		stdio: ['ignore', 'pipe', 'pipe'],
	})
	const [stdout, stderr, closed] = await Promise.all([
		consumeText(child.stdout),
		consumeText(child.stderr),
		once(child, 'close'),
	])
	const [status]: readonly unknown[] = closed
	return buildSkillRun(typeof status === 'number' ? status : null, stdout, stderr)
}

/**
 * Reads whether the configured npm registry answers a ping, measuring it on the first read only.
 *
 * @remarks
 * The ping takes the launcher's shell, for the reason `TestNpmLauncher` states: without it the
 * probe is false on every Windows host, so the install case never runs there — in
 * `prepublishOnly` included — and the failure reads as "no registry" instead of "this proof
 * cannot launch npm". Every argument handed to npm is a literal, so the shell has nothing to
 * escape. A suite that never asks pays for no ping, because the first read is the measurement.
 */
export class TestRegistry {
	#reachable: boolean | undefined

	/** True if `npm ping` answered within the probe's budget; false otherwise. */
	get reachable(): boolean {
		this.#reachable ??=
			spawnSync(
				NPM_LAUNCHER.command,
				['ping', '--fetch-retries=0', '--fetch-timeout=1000', '--loglevel=silent'],
				{
					cwd: WORKSPACE_ROOT,
					stdio: 'ignore',
					timeout: 5_000,
					windowsHide: true,
					shell: NPM_LAUNCHER.shell,
				},
			).status === 0
		return this.#reachable
	}
}

/** Holds the registry reading every installing proof shares. */
export const NPM_REGISTRY = Object.freeze(new TestRegistry())

/** Holds whether the run is the release run the publish gate invokes with `--mode release`. */
export const RELEASE_MODE: boolean = import.meta.env.MODE === 'release'

/** Describes one shipped declaration whose printed examples the distribution proof drives. */
export interface TestDeclarationCase {
	readonly types: string
	readonly module: string
	readonly controls: readonly string[]
}

/**
 * Lists the declarations a consumer installs, each read because an example is shipped by whichever
 * declaration prints it and a reader hovers over either.
 *
 * @remarks
 * Each carries controls of its own, and none of them is in either built declaration, so every one
 * lies outside the population the instrument covers. One control per outcome the rule can reach,
 * because the instrument has one way to report and says nothing as undriven, glossed, or elided. A
 * false claim must be scored a mismatch, which is the proof the comparison can fail at all. A claim
 * the rule excludes must be named in the set that excluded it — undriven, glossed, or elided —
 * which is the proof the rule reports what it cannot reach instead of dropping it. The false
 * controls in the excluded spellings are the ones the previous instrument dropped silently: it
 * named the statement kind alone, so a corrected example rewritten with a gloss or an elision left
 * every list where it was.
 */
export const DECLARATION_CASES: readonly TestDeclarationCase[] = Object.freeze([
	{
		types: 'dist/src/core/index.d.ts',
		module: 'dist/src/core/index.js',
		controls: [
			// The claim this package shipped before the correction below it, with the
			// value its example only declared. It is false for every blueprint that
			// compiles, and it is the class the previous instrument could not reach.
			[
				"const blueprint = createBlueprint('router', { src: ['core'] })",
				"new Compiler().audit(blueprint, {}).findings.every(({ drift }) => drift === 'absent') // true",
			].join('\n'),
			// A statement rather than an expression, which the rule excludes.
			"if (isArtifactGroup('manifest')) inferArtifactGroup('AGENTS.md') // 'docs'",
		],
	},
	{
		types: 'dist/src/server/index.d.ts',
		module: 'dist/src/server/index.js',
		controls: [
			"isBranch('main') // false",
			"isBranch('main') // false — a branch name is not a branch",
			"listFiles('./dist/host') // ['definitely-not-a-file', …]",
		],
	},
])

/** Matches one fenced `ts` example block and captures its body. */
export const CLAIM_EXAMPLE = /```ts\n(?<body>[\s\S]*?)```/gu

/**
 * Matches a claim, a line inside a fenced example whose trailing comment states a verdict.
 *
 * @remarks
 * That is the population, and every line in it lands in exactly one of the driven, elided,
 * glossed, and undriven sets. It is driven when the verdict parses as a literal and the expression
 * the comment sits on closes its own brackets and is an expression rather than a statement.
 * Otherwise it is elided, glossed, or undriven, and each of those is asserted as the exact list of
 * lines it holds.
 */
export const CLAIM_LINE = /^(?<expression>\S.*?) \/\/ (?<verdict>.+)$/u

/** Matches the comment prefix a declaration file puts before each example line. */
export const CLAIM_PREFIX = /^\s*\*( |$)/u

/** Matches the first character an expression statement can begin with. */
export const CLAIM_OPENER = /^[A-Za-z_$([]/u

/** Lists the leading words that open a statement rather than an expression. */
export const CLAIM_KEYWORDS: readonly string[] = Object.freeze([
	'await',
	'case',
	'catch',
	'class',
	'const',
	'declare',
	'do',
	'else',
	'export',
	'finally',
	'for',
	'function',
	'if',
	'import',
	'let',
	'return',
	'switch',
	'throw',
	'try',
	'var',
	'while',
])

/**
 * Marks a verdict this instrument declines to read as a literal.
 *
 * @remarks
 * An elided value shows a prefix of a shape rather than the whole of one, so there is nothing to
 * compare a run against and the line is named rather than scored.
 */
export const CLAIM_ELISION = '…'

/** Encodes an `undefined` verdict, which JSON cannot carry, as text no other verdict encodes to. */
export const CLAIM_ABSENT = '\u0000undefined'

/**
 * Holds the child that answers for the claims.
 *
 * @remarks
 * It compiles each example block on its own, so a block this instrument mis-sliced reports its own
 * refusal instead of taking the run down, and it records each claim where the example puts it, so a
 * verdict that depends on the lines above it is read after they have run.
 */
export const CLAIM_DRIVER: string = [
	"import { readFileSync } from 'node:fs'",
	"const payload = JSON.parse(readFileSync(0, 'utf8'))",
	'const module = await import(payload.module)',
	'const names = Object.keys(module).filter((name) => /^[A-Za-z_$][\\w$]*$/u.test(name))',
	"const preamble = 'const { ' + names.join(', ') + ' } = module'",
	'const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor',
	'const recorded = []',
	'const refused = []',
	'const record = (id, value) => {',
	"	recorded.push([id, { driven: true, encoded: value === undefined ? '\\u0000undefined' : String(JSON.stringify(value)) }])",
	'}',
	'const compile = (block) => {',
	'	try {',
	"		return new AsyncFunction('module', 'record', preamble + '\\n' + block.source)",
	'	} catch (error) {',
	'		refused.push(block.claims.map((id) => [id, { driven: false, reason: String(error) }]))',
	'		return undefined',
	'	}',
	'}',
	'for (const block of payload.blocks) {',
	'	const run = compile(block)',
	'	if (run === undefined) continue',
	'	try {',
	'		await run(module, record)',
	'	} catch (error) {',
	'		refused.push(block.claims.map((id) => [id, { driven: false, reason: String(error) }]))',
	'	}',
	'}',
	'process.stdout.write(JSON.stringify(Object.fromEntries([...refused.flat(), ...recorded])))',
].join('\n')

/**
 * Counts the claim-shaped lines across a set of example bodies.
 *
 * @param bodies - The fenced example bodies to read.
 * @returns How many lines carry an expression followed by a `//` verdict.
 */
export function countClaims(bodies: readonly string[]): number {
	return bodies.flatMap((body) => body.split('\n')).filter((line) => CLAIM_LINE.test(line.trim()))
		.length
}

/**
 * Parses the verdict a claim comment states into the text the driver encodes its answer to.
 *
 * @param verdict - The comment text after the `//`.
 * @returns The canonical JSON text of the literal, or `undefined` when the verdict is prose.
 */
export function parseClaimVerdict(verdict: string): string | undefined {
	if (verdict === 'undefined') return CLAIM_ABSENT
	try {
		return JSON.stringify(
			JSON.parse(
				/^(true|false|-?\d+(\.\d+)?)$/u.test(verdict) ? verdict : verdict.replaceAll("'", '"'),
			),
		)
	} catch {
		return undefined
	}
}

/**
 * Checks whether a source fragment closes every bracket and quote it opens.
 *
 * @param text - The source fragment to read.
 * @returns True if the brackets never close beneath zero, end at zero, and no quote stays open;
 * false otherwise.
 */
export function matchesBalance(text: string): boolean {
	const end = [...text].reduce<{
		readonly depth: number
		readonly quote: string
		readonly escaped: boolean
		readonly balanced: boolean
	}>(
		(state, character) => {
			if (!state.balanced) return state
			if (state.escaped) return { ...state, escaped: false }
			if (character === '\\') return { ...state, escaped: true }
			if (state.quote !== '')
				return { ...state, quote: character === state.quote ? '' : state.quote }
			if (character === "'" || character === '"' || character === '`') {
				return { ...state, quote: character }
			}
			const depth =
				'(['.includes(character) || character === '{'
					? state.depth + 1
					: ')]'.includes(character) || character === '}'
						? state.depth - 1
						: state.depth
			return { ...state, depth, balanced: depth >= 0 }
		},
		{ depth: 0, quote: '', escaped: false, balanced: true },
	)
	return end.balanced && end.depth === 0 && end.quote === ''
}

/**
 * Locates the first line of the statement a claim comment sits on.
 *
 * @param lines - The example body's lines.
 * @param index - The index of the line carrying the claim's comment.
 * @param expression - The claim's expression, the comment removed.
 * @returns The index of the shortest run of lines ending at the claim that closes every bracket it
 * opens, or `undefined` when that run is a statement rather than an expression.
 *
 * @remarks
 * A claim printed across several lines is driven as the one expression it is.
 */
export function locateClaimStart(
	lines: readonly string[],
	index: number,
	expression: string,
): number | undefined {
	const found = Array.from({ length: index + 1 }, (_, offset) => index - offset)
		.map((start) => ({
			start,
			joined: [...lines.slice(start, index), expression].join('\n').trim(),
		}))
		.find(({ joined }) => matchesBalance(joined))
	if (found === undefined || !CLAIM_OPENER.test(found.joined)) return undefined
	return CLAIM_KEYWORDS.includes(/^[A-Za-z_$][\w$]*/u.exec(found.joined)?.[0] ?? '')
		? undefined
		: found.start
}

/**
 * Links an installed package into the fixture workspace without installing.
 *
 * @param scratch - The fixture workspace to receive the package.
 * @param name - The installed package name to link.
 * @returns Nothing.
 */
export function linkPackage(scratch: ScratchInterface, name: string): void {
	const destination = join(scratch.path, 'node_modules', ...name.split('/'))
	mkdirSync(dirname(destination), { recursive: true })
	symlinkSync(resolvePath('node_modules', ...name.split('/')), destination, 'junction')
}

/**
 * Builds a workspace carrying the entry, its readers, and the planted disagreements.
 *
 * @param files - The workspace files to write, keyed root-relative.
 * @param test - The guides-project module to run.
 * @returns The allocated scratch workspace.
 */
export function buildEntryWorkspace(
	files: Readonly<Record<string, string>>,
	test = ENTRY_SUCCESS_TEST,
): ScratchInterface {
	const scratch = createScratch({ prefix: 'scaffold guides ' })
	for (const [path, text] of Object.entries(files)) scratch.write(path, text)
	scratch.write(ENTRY_PATH, readFileSync(resolvePath(ENTRY_PATH), 'utf8'))
	scratch.write('vite.config.ts', ENTRY_VITE)
	scratch.write(ENTRY_PROJECT_PATH, ENTRY_PROJECT)
	scratch.write(ENTRY_OBSERVATION_PATH, test)
	linkPackage(scratch, '@orkestrel/contract')
	linkPackage(scratch, '@orkestrel/guide')
	linkPackage(scratch, '@orkestrel/test')
	linkPackage(scratch, 'typescript')
	linkPackage(scratch, 'vite')
	linkPackage(scratch, 'vitest')
	return scratch
}

/**
 * Runs the entry through npm and reads what the process reported.
 *
 * @param scratch - The workspace to run in.
 * @param args - The arguments forwarded to `test:guides`.
 * @param vitest - The optional `VITEST` value supplied to the child process.
 * @returns The exit status, the lines the run printed without the trailing blank, and its error stream.
 * @throws Thrown when {@link resolveNpmEntry} finds no npm entry for the child's environment.
 */
export function runEntry(
	scratch: ScratchInterface,
	args: readonly string[],
	vitest?: string,
): { readonly status: number | null; readonly lines: readonly string[]; readonly stderr: string } {
	const forwarded = args.length === 0 ? [] : ['--', ...args]
	const { VITEST: _inherited, ...inherited } = process.env
	const env = vitest === undefined ? inherited : { ...inherited, VITEST: vitest }
	const npm = resolveNpmEntry(env)
	const run = spawnSync(
		process.execPath,
		[npm, '--loglevel=error', 'run', 'test:guides', ...forwarded],
		{
			cwd: scratch.path,
			encoding: 'utf8',
			env,
			windowsHide: true,
		},
	)
	return {
		status: run.status,
		lines: run.stdout
			.split(/\r\n|\n/)
			.filter(
				(line) =>
					line.startsWith('guides/') ||
					line.startsWith('wrote ') ||
					line.startsWith('next: ') ||
					line.startsWith('usage: '),
			),
		stderr: run.stderr,
	}
}

/**
 * Reads how many child processes one batch runs at once.
 *
 * @returns Half the available parallelism, rounded down, and at least 1.
 */
export function readSpawnLimit(): number {
	return Math.max(1, Math.floor(availableParallelism() / 2))
}

/**
 * Creates the persistent directory every scratch allocation lands inside.
 *
 * The persistent directory every scratch allocation below lands inside, created
 * once per test because `createScratch` throws when its `parent` is missing.
 *
 * @returns The directory path.
 */
export function ensureTmpRoot(): string {
	mkdirSync(resolvePath('tmp'), { recursive: true })
	return resolvePath('tmp')
}

/**
 * Writes the emitted root configuration and the files a typecheck of it must resolve.
 *
 * The emitted root configuration and the files a typecheck of it has to resolve:
 * the emitted browser resolver and commands seed a browser selection also writes, the vendored
 * boundary helpers, copied from this checkout because a generated workspace
 * receives those exact bytes, and the plugin declaration above. Everything else
 * the configuration names is installed here.
 *
 * @param blueprint - The selection to emit.
 * @param workspace - The scratch workspace to write into.
 * @param prefix - The directory inside the workspace that receives the files.
 */
export function stageRootConfig(
	blueprint: Blueprint,
	workspace: ScratchInterface,
	prefix: string,
): void {
	for (const artifact of blueprintToConfigArtifacts(blueprint)) {
		if (artifact.origin === 'host') continue
		if (
			artifact.path !== 'vite.config.ts' &&
			artifact.path !== 'tsconfig.json' &&
			artifact.path !== 'configs/app/vite.journey.config.ts' &&
			artifact.path !== 'configs/browsers.ts' &&
			artifact.path !== 'configs/commands.ts'
		) {
			continue
		}
		workspace.write(`${prefix}/${artifact.path}`, artifact.content)
	}
	workspace.write(
		`${prefix}/configs/helpers.ts`,
		readFileSync(resolvePath('configs/helpers.ts'), 'utf8'),
	)
	workspace.write(`${prefix}/package.json`, blueprintToManifest(blueprint))
	workspace.write(`${prefix}/plugins.d.ts`, BROWSER_PLUGIN_DECLARATIONS)
}

/**
 * Runs the `check` script a generated workspace vendors over one staged directory.
 *
 * The `check` script a generated workspace vendors, run over one staged
 * directory. `tsc` reports through its exit code, so its diagnostics are returned
 * either way and the caller reads the text rather than a thrown process error.
 *
 * @param root - The staged directory.
 * @returns The compiler diagnostics, empty when the typecheck is clean.
 */
export function checkTypes(root: string): string {
	try {
		execFileSync(
			process.execPath,
			[resolveCompiler(import.meta.url), '--noEmit', '--project', join(root, 'tsconfig.json')],
			{ stdio: 'pipe', encoding: 'utf8' },
		)
		return ''
	} catch (error) {
		const output = error instanceof Error && 'stdout' in error ? error.stdout : undefined
		return isString(output) && output.length > 0 ? output : String(error)
	}
}

/**
 * Writes the emitted browser resolver where a real Node process can load it.
 *
 * The emitted browser resolver, written where a real Node process can load it.
 * The file sits inside this checkout so its own `playwright` import resolves
 * through the workspace's `node_modules`, which is what makes the loaded module
 * the real one rather than a re-derivation of it.
 *
 * @param workspace - The scratch workspace to write into.
 * @returns The path of the written resolver.
 */
export function stageResolver(workspace: ScratchInterface): string {
	workspace.write('browsers.ts', CONFIG_TEMPLATES.browsers)
	return join(workspace.path, 'browsers.ts')
}

/**
 * Evaluates expressions against an emitted module in a real Node process or Vitest proof run.
 * @param file - The emitted module to import.
 * @param binding - The namespace binding the expressions read.
 * @param calls - The expressions to evaluate, including awaited expressions.
 * @param proof - If true, imports through Vitest so proof registration and hooks execute; if false, imports through Node.
 * @returns Each answer in call order, preserving undefined members.
 */
export function driveModule(
	file: string,
	binding: string,
	calls: readonly string[],
	proof = false,
): readonly unknown[] {
	const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-module-drive-' })
	try {
		const result = join(workspace.path, 'answers.bin')
		const script = [
			"import { writeFileSync } from 'node:fs'",
			"import { serialize } from 'node:v8'",
			proof ? "import { afterAll } from 'vitest'" : '',
			`import * as ${binding} from ${JSON.stringify(pathToFileURL(file).href)}`,
			proof
				? `afterAll(() => writeFileSync(${JSON.stringify(result)}, serialize([${calls.join(', ')}])))`
				: `writeFileSync(${JSON.stringify(result)}, serialize([${calls.join(', ')}]))`,
		].join('\n')
		workspace.write('drive.test.ts', script)
		workspace.write(
			'vite.config.ts',
			"export default { test: { include: ['drive.test.ts'], hookTimeout: 30000, testTimeout: 30000 } }\n",
		)
		execFileSync(
			process.execPath,
			proof
				? [
						resolvePath('node_modules/vitest/vitest.mjs'),
						'run',
						'--config',
						join(workspace.path, 'vite.config.ts'),
						'--root',
						workspace.path,
						'--reporter=dot',
					]
				: ['--experimental-strip-types', join(workspace.path, 'drive.test.ts')],
			{
				stdio: 'pipe',
				encoding: 'utf8',
				windowsHide: true,
				env: proof
					? buildEnvironment({
							npm_config_registry: 'http://127.0.0.1:1',
							npm_config_fetch_retries: '0',
						})
					: process.env,
			},
		)
		const answers: unknown = deserialize(readFileSync(result))
		if (!isArray(answers)) throw new Error('The module driver wrote no answer list')
		return answers
	} finally {
		workspace.destroy()
	}
}

/**
 * Builds the emitted distribution proof for a publishing Node workspace.
 *
 * @returns The proof text.
 */
export function buildDistributionProof(): string {
	const [proof] = blueprintToTestArtifacts(createBlueprint('sample', { src: ['core'] })).filter(
		({ path }) => path === 'tests/distribution.test.ts',
	)
	return requireValue(proof?.content)
}

/**
 * Writes the current emitted harness where real module imports resolve its toolchain.
 * @param workspace - The owned scratch workspace.
 * @param browser - If true, writes the browser variant and its resolver; if false, writes Node alone.
 * @returns The harness module's absolute path.
 */
export function writeDistributionHarness(workspace: ScratchInterface, browser = false): string {
	const blueprint = createBlueprint('sample', { src: browser ? ['browser'] : ['core'] })
	const harness = requireValue(
		blueprintToTestArtifacts(blueprint).find(({ path }) => path === DISTRIBUTION_SETUP_PATH),
	)
	workspace.write(DISTRIBUTION_SETUP_PATH, harness.content)
	if (!workspace.has('package.json')) workspace.write('package.json', '{"type":"module"}\n')
	if (!workspace.has('node_modules')) workspace.link('node_modules', resolvePath('node_modules'))
	if (browser) workspace.write('configs/browsers.ts', CONFIG_TEMPLATES.browsers)
	return join(workspace.path, DISTRIBUTION_SETUP_PATH)
}

/**
 * Writes an installed artifact fixture beneath the scratch workspace.
 * @param workspace - The owned scratch workspace.
 * @param files - The installed paths and their exact contents.
 * @returns The installed package root.
 */
export function writeDistributionFixture(
	workspace: ScratchInterface,
	files: Readonly<Record<string, string>>,
): string {
	workspace.write('src/core/index.ts', 'export class Control {}\n')
	workspace.write(
		'installed/package.json',
		JSON.stringify({
			name: 'distribution-control',
			version: '1.0.0',
			type: 'module',
			exports: { '.': './dist/src/core/index.d.ts' },
		}),
	)
	for (const [path, content] of Object.entries(files)) workspace.write(`installed/${path}`, content)
	return join(workspace.path, 'installed')
}

/**
 * Builds an expression driving a harness case against an installed fixture.
 * @param installed - The installed package root.
 * @param scratch - The suite scratch root.
 * @param label - The distinguishing text in the case label.
 * @returns The awaited observation expression for the classifier namespace.
 */
export function buildDistributionObservation(
	installed: string,
	scratch: string,
	label: string,
): string {
	return `await classifier.buildDistributionCases({
		scratch: ${JSON.stringify(scratch)}, start() {}, destroy() {},
		read() { return { installed: ${JSON.stringify(installed)} } },
	}).find(row => row.label.includes(${JSON.stringify(label)})).observe({
		skip(reason) { throw new Error(reason) },
	})`
}

/**
 * Builds one managed Playwright browsers directory from the entries named.
 *
 * One managed Playwright browsers directory, built from the entries named. Each
 * entry is a real executable file, because the resolver reads the filesystem and
 * a described layout would prove nothing about what it finds. `chmodSync` sets a
 * permission bit `ScratchInterface` does not expose, so it stays on `node:fs`.
 *
 * @param workspace - The scratch workspace to write into.
 * @param entries - The executable files to create.
 * @returns The path of the browsers directory.
 */
export function buildBrowsersRoot(workspace: ScratchInterface, entries: readonly string[]): string {
	for (const entry of entries) {
		const target = `browsers/${entry}`
		workspace.write(target, '')
		chmodSync(join(workspace.path, target), 0o755)
	}
	return workspace.ensure('browsers')
}

/**
 * Finds the project rows whose parameters differ from the factory or merge signature.
 *
 * Declarations whose parameters differ from the factory or merge signature, read off
 * the parser rather than off the text: the question is what a declaration carries,
 * and a pattern reports on one spelling of it. Membership is a value-exported
 * top-level declaration whose return type is `UserConfig`, which is what Vitest calls
 * as a project row. The emitted `resolveWorkspacePath` declares parameters under a
 * return type of `string`, so the same rule leaves it outside the population. The
 * merge's own signature is the one exemption, and it is asserted through this same
 * reader beside the sweep rather than taken on trust.
 *
 * @param content - The root configuration text.
 * @returns Each refused declaration with its parameters.
 */
export function findRefusals(content: string): readonly string[] {
	return readStatements(content, 'vite.config.ts')
		.filter((statement) => statement.exported === 'value')
		.flatMap((statement) =>
			statement.declarations.flatMap((declaration) => {
				if (declaration.returns !== 'UserConfig') return []
				const parameters = declaration.parameters.join(', ')
				const required =
					declaration.name === 'mergeOverride'
						? 'base: UserConfig, override?: UserConfig'
						: declaration.name === 'appShowcase'
							? 'mode: string, override?: UserConfig'
							: 'override?: UserConfig'
				return parameters === required ? [] : [`${declaration.name}(${parameters})`]
			}),
		)
}

/**
 * Maps each fleet package path to the packument the registry fixture serves for it.
 */
export const FLEET_RELEASE_REPLIES: Readonly<Record<string, TestUpstreamReply>> = Object.freeze({
	'/@orkestrel%2Fcapture': {
		status: 200,
		body: buildPackument(CAPTURE_DEV_DEPENDENCIES['@orkestrel/capture']?.slice(1) ?? ''),
	},
	[FLEET_UPSTREAM_PATHS.packages.contract]: {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/contract']?.slice(1) ?? ''),
	},
	[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.5') },
	[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.0.9') },
	[FLEET_UPSTREAM_PATHS.packages.probe]: {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/probe']?.slice(1) ?? ''),
	},
	[FLEET_UPSTREAM_PATHS.packages.scaffold]: {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/scaffold']?.slice(1) ?? ''),
	},
	[FLEET_UPSTREAM_PATHS.packages.test]: {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/test']?.slice(1) ?? ''),
	},
	'/@microsoft%2Fapi-extractor': {
		status: 200,
		body: buildPackument(DECLARATION_DEV_DEPENDENCIES['@microsoft/api-extractor']?.slice(1) ?? ''),
	},
	'/@types%2Fnode': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@types/node']?.slice(1) ?? ''),
	},
	'/oxfmt': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.oxfmt?.slice(1) ?? ''),
	},
	'/oxlint': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.oxlint?.slice(1) ?? ''),
	},
	'/typescript': {
		status: 200,
		body: JSON.stringify({
			'dist-tags': { latest: BASE_DEV_DEPENDENCIES.typescript?.slice(1) },
			versions: { '6.0.3': {}, [BASE_DEV_DEPENDENCIES.typescript?.slice(1) ?? '']: {} },
		}),
	},
	'/vite': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.vite?.slice(1) ?? ''),
	},
	'/vitest': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.vitest?.slice(1) ?? ''),
	},
})

/**
 * Maps each fleet mirror path to the guide text the repository fixture serves for it.
 */
export const FLEET_MIRROR_REPLIES: Readonly<Record<string, TestUpstreamReply>> = Object.freeze({
	[FLEET_UPSTREAM_PATHS.mirrors.contract]: {
		status: 200,
		body: '# Contract\n',
		type: 'text/plain',
	},
	[FLEET_UPSTREAM_PATHS.mirrors.emitter]: { status: 200, body: '# Emitter\n', type: 'text/plain' },
	[FLEET_UPSTREAM_PATHS.mirrors.guide]: { status: 200, body: '# Guide\n', type: 'text/plain' },
	[FLEET_UPSTREAM_PATHS.mirrors.probe]: { status: 200, body: '# Probe\n', type: 'text/plain' },
	[FLEET_UPSTREAM_PATHS.mirrors.scaffold]: {
		status: 200,
		body: '# Scaffold\n',
		type: 'text/plain',
	},
	[FLEET_UPSTREAM_PATHS.mirrors.test]: { status: 200, body: '# Test\n', type: 'text/plain' },
})

/** Holds a `src/bin` module body a host tool loads by specifier: the server class, default-exported. */
export const BIN_MODULE_TEXT =
	"import { ProgressReporter } from '@src/server'\n\nexport default ProgressReporter\n"

/**
 * Builds a target manifest whose fleet packages and toolchain already match the planned ranges.
 *
 * @param blueprint - The workspace shape whose scripts and tools are planned.
 * @param dependencies - The value to place at `dependencies`.
 * @param development - The value to place at `devDependencies`.
 * @param scripts - The value to place at `scripts`.
 * @returns The manifest text.
 */
export function buildAlignedManifest(
	blueprint = createBlueprint('sample', { src: ['core'] }),
	dependencies?: unknown,
	development?: unknown,
	scripts?: unknown,
): string {
	const dependenciesAligned =
		dependencies === undefined ? { '@orkestrel/emitter': '^0.0.5', vite: '~8.4.6' } : dependencies
	const declared = development === undefined ? blueprintToDevDependencies(blueprint) : development
	const aligned =
		typeof declared === 'object' && declared !== null && !Array.isArray(declared)
			? { ...declared, '@orkestrel/guide': '^0.0.9' }
			: declared
	return buildTargetManifest(blueprint, dependenciesAligned, aligned, scripts)
}

/** Holds the target manifest text with its toolchain range already aligned to the registry. */
export const ALIGNED_MANIFEST_TEXT = TARGET_MANIFEST_TEXT.replace('~8.2.0', '~8.4.6')

/**
 * Maps each registry path the audit fixture answers to the packument it serves.
 */
export const AUDIT_REPLIES: Readonly<Record<string, TestUpstreamReply>> = Object.freeze({
	'/@orkestrel%2Fcapture': {
		status: 200,
		body: buildPackument(CAPTURE_DEV_DEPENDENCIES['@orkestrel/capture']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Fbrowser': {
		status: 200,
		body: buildPackument(BROWSE_DEV_DEPENDENCIES['@orkestrel/browser']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Fcontract': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/contract']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Femitter': { status: 200, body: buildPackument('0.0.5') },
	'/@orkestrel%2Fguide': { status: 200, body: buildPackument('0.0.9') },
	'/@orkestrel%2Fhtml': { status: 200, body: buildPackument('0.0.4') },
	'/@orkestrel%2Fmiddleware': {
		status: 200,
		body: buildPackument(APP_SERVER_DEV_DEPENDENCIES['@orkestrel/middleware']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Fprobe': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/probe']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Frouter': {
		status: 200,
		body: buildPackument(APP_SERVER_DEV_DEPENDENCIES['@orkestrel/router']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Fscaffold': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/scaffold']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Fserver': {
		status: 200,
		body: buildPackument(APP_SERVER_DEV_DEPENDENCIES['@orkestrel/server']?.slice(1) ?? ''),
	},
	'/@orkestrel%2Ftest': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@orkestrel/test']?.slice(1) ?? ''),
	},
	'/@microsoft%2Fapi-extractor': {
		status: 200,
		body: buildPackument(DECLARATION_DEV_DEPENDENCIES['@microsoft/api-extractor']?.slice(1) ?? ''),
	},
	'/@types%2Fnode': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES['@types/node']?.slice(1) ?? ''),
	},
	'/@vitejs%2Fplugin-vue': {
		status: 200,
		body: buildPackument(FRAMEWORK_MATRIX.vue.dependencies['@vitejs/plugin-vue']?.slice(1) ?? ''),
	},
	'/@vitest%2Fbrowser-playwright': {
		status: 200,
		body: buildPackument(
			SOURCE_BROWSER_DEV_DEPENDENCIES['@vitest/browser-playwright']?.slice(1) ?? '',
		),
	},
	'/oxfmt': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.oxfmt?.slice(1) ?? ''),
	},
	'/oxlint': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.oxlint?.slice(1) ?? ''),
	},
	'/playwright': {
		status: 200,
		body: buildPackument(SOURCE_BROWSER_DEV_DEPENDENCIES.playwright?.slice(1) ?? ''),
	},
	'/typescript': {
		status: 200,
		body: JSON.stringify({
			'dist-tags': { latest: BASE_DEV_DEPENDENCIES.typescript?.slice(1) },
			versions: { '6.0.3': {}, [BASE_DEV_DEPENDENCIES.typescript?.slice(1) ?? '']: {} },
		}),
	},
	'/vite': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.vite?.slice(1) ?? ''),
	},
	'/vite-plugin-singlefile': {
		status: 200,
		body: buildPackument('2.3.3'),
	},
	'/vitest': {
		status: 200,
		body: buildPackument(BASE_DEV_DEPENDENCIES.vitest?.slice(1) ?? ''),
	},
	'/vue': {
		status: 200,
		body: buildPackument(FRAMEWORK_MATRIX.vue.dependencies.vue?.slice(1) ?? ''),
	},
	'/vue-tsc': {
		status: 200,
		body: buildPackument(FRAMEWORK_MATRIX.vue.dependencies['vue-tsc']?.slice(1) ?? ''),
	},
})

/**
 * Reads each fleet row of the committed catalog as its cell texts.
 *
 * @returns Each package name mapped to the text of every cell in its row, in column order; thrown
 * when the catalog file is absent.
 */
export function readCatalogRows(): ReadonlyMap<string, readonly string[]> {
	const text = readFileText(WORKSPACE_ROOT, CATALOG_AGENT_PATH)
	if (text === undefined) throw new Error(`The checkout holds no ${CATALOG_AGENT_PATH}`)
	return new Map(
		createMarkdown(text)
			.filter(isTableNode)
			.flatMap((table) =>
				table.rows.flatMap((row): ReadonlyArray<readonly [string, readonly string[]]> => {
					const cells = row.map((cell) => cell.map(flattenText).join('').trim())
					const [name] = cells
					return name !== undefined && DEPENDENCY_NAME_PATTERN.test(name) ? [[name, cells]] : []
				}),
			),
	)
}

/**
 * Reads the version each fleet row of the committed catalog lists.
 *
 * @returns Each package name mapped to its Version cell; thrown when the catalog file is absent or a
 * row's Version cell is not a version.
 */
export function readCatalogVersions(): ReadonlyMap<string, string> {
	return new Map(
		[...readCatalogRows()].map(([name, [, version]]): readonly [string, string] => {
			if (version === undefined || extractVersion(version) === undefined) {
				throw new Error(
					`The catalog row for ${name} lists ${JSON.stringify(version)}, which is not a version`,
				)
			}
			return [name, version]
		}),
	)
}

/**
 * Reads the runtime and peer edges each fleet row of the committed catalog records.
 *
 * @returns Each package name mapped to the text of its runtime and peer edges.
 */
export function readCatalogEdges(): ReadonlyMap<string, string> {
	const text = readFileText(WORKSPACE_ROOT, CATALOG_AGENT_PATH)
	if (text === undefined) throw new Error(`The checkout holds no ${CATALOG_AGENT_PATH}`)
	const edges = new Map<string, string>()
	for (const [name, cells] of readCatalogRows()) {
		edges.set(name, cells.slice(3).join(', '))
	}
	const lines = text.split(/\r?\n/u)
	const start = lines.findIndex((line) => line.trim() === '### Dependencies')
	if (start !== -1) {
		for (const line of lines.slice(start + 1)) {
			const trimmed = line.trim()
			if (trimmed.startsWith('#') || trimmed.startsWith('<!--')) break
			const match = /^- `([^`]+)`:\s*(.+)$/u.exec(trimmed)
			const name = match?.[1]
			const value = match?.[2]
			if (name !== undefined && value !== undefined && DEPENDENCY_NAME_PATTERN.test(name)) {
				edges.set(name, value.replaceAll('`', ''))
			}
		}
	}
	return edges
}

/**
 * Finds each seed row whose range is not the caret range of the version the catalog lists.
 *
 * @param table - The seed rows, each a package name mapped to its range.
 * @param versions - The versions the committed catalog lists, keyed by package name.
 * @returns One `"<name>: <range>, catalog <version>"` line for each row that differs from
 * `^<version>`, and none when every row matches; a row the catalog does not list reads `absent`.
 */
export function findSeedDrift(
	table: Readonly<Record<string, string>>,
	versions: ReadonlyMap<string, string>,
): readonly string[] {
	return Object.entries(table).flatMap(([name, range]): readonly string[] => {
		const version = versions.get(name)
		return version !== undefined && range === `^${version}`
			? []
			: [`${name}: ${range}, catalog ${version ?? 'absent'}`]
	})
}

/**
 * Reads the checkout manifest as text from disk and parses it.
 *
 * The manifest is read from disk as text here. The tables derive from the same
 * file through a compile-time JSON import, so the two answers arrive by
 * different mechanisms and can disagree.
 *
 * @returns The manifest record; thrown when the manifest is not a record.
 */
export function readCheckoutManifest(): Readonly<Record<string, unknown>> {
	const parsed: unknown = JSON.parse(
		readFileSync(resolvePath(WORKSPACE_ROOT, 'package.json'), 'utf8'),
	)
	if (!isRecord(parsed)) throw new Error('The package manifest is not a record')
	return parsed
}

/**
 * Reads the name the checkout manifest declares.
 *
 * @returns The package name; thrown when the manifest declares none.
 */
export function readCheckoutName(): string {
	const name = readCheckoutManifest().name
	if (!isString(name)) throw new Error('The package manifest declares no name')
	return name
}

/**
 * Reads every range the checkout manifest declares in its dependency sections.
 *
 * Both sections, because a table row derives from whichever one declares it.
 *
 * @returns Each declared name mapped to its range.
 */
export function readCheckoutRanges(): Readonly<Record<string, string>> {
	const manifest = readCheckoutManifest()
	return Object.fromEntries(
		[manifest.dependencies, manifest.devDependencies].flatMap((section): Array<[string, string]> =>
			isRecord(section)
				? Object.entries(section).flatMap(([name, range]): Array<[string, string]> =>
						isString(range) ? [[name, range]] : [],
					)
				: [],
		),
	)
}

/**
 * Selects the table rows the manifest does not declare.
 *
 * The union of every table, with the self-pin removed: it derives from the
 * manifest's `version` field rather than from a declaration, so it is not a row
 * the manifest could declare.
 *
 * @returns Each seeded name, sorted.
 */
export function selectSeededNames(): readonly string[] {
	const declared = readCheckoutRanges()
	const own = readCheckoutName()
	const seeded = new Set(
		[...DEPENDENCY_TABLES].flatMap(([, table]) =>
			Object.keys(table).filter((name) => name !== own && declared[name] === undefined),
		),
	)
	return [...seeded].sort()
}

/**
 * Locates the installed directory Node resolves a package to from a directory.
 *
 * Node's lookup: the nearest `node_modules` holding the package, climbing from the
 * directory of the package that depends on it, so a nested install wins over a hoisted one.
 *
 * @param from - The directory of the package that depends on the package.
 * @param name - The package to locate.
 * @returns The installed package directory; thrown when none resolves.
 */
export function locatePackage(from: string, name: string): string {
	const located = listAncestors(from)
		.map((directory) => resolvePath(directory, 'node_modules', name))
		.find((candidate) => existsSync(resolvePath(candidate, 'package.json')))
	if (located === undefined) throw new Error(`No installed package resolves ${name} from ${from}`)
	return located
}

/**
 * Reads the manifest record of one installed package directory.
 *
 * @param directory - The installed package directory.
 * @returns The manifest record; thrown when it is not a record.
 */
export function readInstalledRecord(directory: string): Readonly<Record<string, unknown>> {
	const parsed: unknown = JSON.parse(readFileSync(resolvePath(directory, 'package.json'), 'utf8'))
	if (!isRecord(parsed)) throw new Error(`The manifest in ${directory} is not a record`)
	return parsed
}

/**
 * Collects the fleet names a package reaches through installed runtime and peer edges.
 *
 * The fleet names `name` reaches through installed runtime and peer edges, walked
 * through the installed manifests rather than through the constant under test.
 *
 * @param name - The package whose closure is read.
 * @returns Each reached fleet name, sorted.
 */
export function collectRuntimeClosure(name: string): readonly string[] {
	const visited = new Set<string>()
	// Each entry is a reached package and the directory it resolved to; the root has no name.
	const pending: Array<{ readonly reached: string | undefined; readonly directory: string }> = [
		{ reached: undefined, directory: locatePackage(WORKSPACE_ROOT, name) },
	]
	// The walk appends to the list it iterates, so each located directory is visited in turn.
	for (const { directory } of pending) {
		if (visited.has(directory)) continue
		visited.add(directory)
		const manifest = readInstalledRecord(directory)
		for (const section of [manifest.dependencies, manifest.peerDependencies]) {
			if (!isRecord(section)) continue
			for (const dependency of Object.keys(section)) {
				if (!dependency.startsWith('@orkestrel/')) continue
				pending.push({ reached: dependency, directory: locatePackage(directory, dependency) })
			}
		}
	}
	return [
		...new Set(pending.flatMap(({ reached }) => (reached === undefined ? [] : [reached]))),
	].sort()
}

/** Names the checkout-relative path of the dispatch skill's `bench` script. */
export const BENCH_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/bench.ts'

/** Names the checkout-relative path of the dispatch skill's `brief` script. */
export const BRIEF_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/brief.ts'

/** Names the checkout-relative path of the dispatch skill's `cite` script. */
export const CITE_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/cite.ts'

/** Names the checkout-relative path of the dispatch skill's `launch` script. */
export const LAUNCH_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/launch.ts'

/** Names the checkout-relative path of the dispatch skill's `login` script. */
export const LOGIN_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/login.ts'

/** Names the checkout-relative path of the dispatch skill's `result` script. */
export const RESULT_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/result.ts'

/** Names the checkout-relative path of the dispatch skill's `sweep` script. */
export const SWEEP_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/sweep.ts'

/** Names the checkout-relative path of the dispatch skill's `patch` script. */
export const PATCH_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/patch.ts'

/** Names the checkout-relative path of the dispatch skill's `chain` script. */
export const CHAIN_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/chain.ts'

/** Names the checkout-relative path of the dispatch skill's `watch` script. */
export const WATCH_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/watch.ts'

/** Names the checkout-relative path of the publish skill's `compare` script. */
export const COMPARE_SCRIPT = '.agents/skills/orkestrel-publish/scripts/compare.ts'

/** Names the checkout-relative path of the publish skill's `pins` script. */
export const PINS_SCRIPT = '.agents/skills/orkestrel-publish/scripts/pins.ts'

/** Names the checkout-relative path of the publish skill's `swap` script. */
export const SWAP_SCRIPT = '.agents/skills/orkestrel-publish/scripts/swap.ts'

/** Names the checkout-relative path of the publish skill's `wave` script. */
export const WAVE_SCRIPT = '.agents/skills/orkestrel-publish/scripts/wave.ts'

/** Names the checkout-relative path of the publish skill's `window` script. */
export const WINDOW_SCRIPT = '.agents/skills/orkestrel-publish/scripts/window.ts'

/** Names the checkout-relative path of the harden skill's `discovery` script. */
export const DISCOVERY_SCRIPT = '.agents/skills/orkestrel-harden/scripts/discovery.ts'

/** Names the checkout-relative path of the harden skill's `titles` script. */
export const TITLES_SCRIPT = '.agents/skills/orkestrel-harden/scripts/titles.ts'

/** Names the checkout-relative path of the harden skill's `measure` script. */
export const MEASURE_SCRIPT = '.agents/skills/orkestrel-harden/scripts/measure.ts'

/** Names the checkout-relative path of the harden skill's `interleave` script. */
export const INTERLEAVE_SCRIPT = '.agents/skills/orkestrel-harden/scripts/interleave.ts'

/**
 * Holds one sample child of the `interleave` proof, written to a scratch `.mjs` file.
 *
 * @remarks
 * The child reads its position from the shared log, appends one tab-separated line (side, process
 * identity, working directory, marker variable, extra arguments), and prints its `amount`, plus
 * `lead` when an even position opens a round. At the position `exit` names it exits 3, and at the
 * position `text` names it prints a line that is no number.
 */
export const INTERLEAVE_SAMPLE = [
	"import { appendFileSync, existsSync, readFileSync } from 'node:fs'",
	'const sample = JSON.parse(process.argv[2])',
	"const logged = existsSync(sample.log) ? readFileSync(sample.log, 'utf8') : ''",
	"const position = logged.split('\\n').filter((line) => line !== '').length",
	'const identity = `${process.pid}:${performance.timeOrigin}`',
	'const extra = JSON.stringify(process.argv.slice(3))',
	"const fields = [sample.side, identity, process.cwd(), process.env.INTERLEAVE_MARK ?? '', extra]",
	"appendFileSync(sample.log, `${fields.join('\\t')}\\n`)",
	"if (position === sample.exit) { console.error('sample failed'); process.exit(3) }",
	"console.log(position === sample.text ? 'twelve ms' : String(sample.amount + (position % 2 === 0 ? sample.lead : 0)))",
].join('\n')

/** Describes one side of an `interleave` fixture for the `INTERLEAVE_SAMPLE` child. */
export interface TestInterleaveSample {
	readonly log: string
	readonly side: string
	readonly amount: number
	readonly lead: number
	readonly exit?: number
	readonly text?: number
}

/** Describes a plan side that runs the `INTERLEAVE_SAMPLE` child. */
export interface TestInterleaveSide {
	readonly command: string
	readonly args: readonly string[]
	readonly cwd: string | undefined
	readonly env: Readonly<Record<string, string>>
}

/**
 * Builds a plan side that runs the `INTERLEAVE_SAMPLE` child with the current Node binary.
 *
 * @param script - The absolute path the child was written to.
 * @param sample - The child's log, side, amounts, and faults.
 * @param extra - Arguments passed on after the child's configuration. Default: none.
 * @returns The side, usable as a plan's JSON entry and as the script's own side value.
 */
export function buildInterleaveSide(
	script: string,
	sample: TestInterleaveSample,
	extra: readonly string[] = [],
): TestInterleaveSide {
	return {
		command: process.execPath,
		args: [script, JSON.stringify(sample), ...extra],
		cwd: undefined,
		env: {},
	}
}

/**
 * Builds the two sides of the `interleave` control: `candidate` reads 10 more than `baseline`, and
 * the sample that opens a round reads 4 more than the sample that closes it.
 *
 * @param script - The absolute path the child was written to.
 * @param log - The absolute path of the log both sides share.
 * @returns Each side by its name in the control.
 */
export function buildInterleaveControl(
	script: string,
	log: string,
): Readonly<Record<'baseline' | 'candidate', TestInterleaveSide>> {
	return {
		baseline: buildInterleaveSide(script, { log, side: 'baseline', amount: 100, lead: 4 }),
		candidate: buildInterleaveSide(script, { log, side: 'candidate', amount: 110, lead: 4 }),
	}
}

/**
 * Reads the log the `INTERLEAVE_SAMPLE` children appended.
 *
 * @param text - The log's text, undefined when no sample ran.
 * @returns One list of tab-separated fields per sample, in the order the samples ran.
 */
export function readInterleaveLog(text: string | undefined): ReadonlyArray<readonly string[]> {
	return (text ?? '')
		.split(/\r\n|\n/u)
		.filter((line) => line !== '')
		.map((line) => line.split('\t'))
}

/** Supplies each tables with nested calls and parentheses outside code tokens. */
export const TITLES_TABLES: readonly string[] = Object.freeze([
	"[[Number('1')]]",
	"[[Number(String(Number('1')))]]",
	`[[')', "(", Number('1')]]`,
	"[[`) ${Number('1')} (`, Number('1')]]",
	"[[/\\)/u, /[(]/u, Number('1')]]",
	"[[/* ) ( */ Number('1') // ) (\n]]",
])

/** Supplies each heads whose table arguments never close. */
export const TITLES_UNBALANCED: readonly string[] = Object.freeze([
	"it.each([[Number('1')]]",
	"test.concurrent.each(\n[[Number('1')]]",
	"describe.each([[Number('1')]]\n('groups', () => {})",
])

/** Supplies statement contexts whose closing braces permit regex literals. */
export const TITLES_STATEMENTS: readonly string[] = Object.freeze([
	'if (true) {}',
	'function read() {}',
	'; {}',
	'if (false) {} else {}',
	'try {} finally {}',
	'do {} while (false);',
	'{ {} }',
	'const read = () => { if (true) {}\n/other/.test("other") };',
])

/** Supplies expression contexts whose closing braces retain division. */
export const TITLES_EXPRESSIONS: readonly string[] = Object.freeze([
	'const amount = {} / 3 / 2',
	'const amount = ({}) / 3 / 2',
	'const amount = [{}][0] / 3 / 2',
	'const amount = `${{} / 3 / 2}`',
	'const amount = true ? {} / 3 / 2 : 0',
	'function read() { return {} / 3 / 2 }',
])

/** Holds divisions whose left operand is a numeric literal the lexer reads as one token. */
export const TITLES_NUMBER_DIVISIONS: readonly string[] = Object.freeze([
	'const share = 1 - 0.5 / 255',
	'const share = 1e3 / 2 / 5',
	'const share = 0x10 / 4 / 2',
	'const share = 1_000 / 10 / 2',
])

/** Supplies line terminator sequences for escaped and unescaped string boundaries. */
export const TITLES_TERMINATORS: readonly string[] = Object.freeze([
	'\r\n',
	'\n',
	'\r',
	'\u2028',
	'\u2029',
])

/** Supplies the line breaks an unescaped string literal refuses; ES2019 admits U+2028 and U+2029. */
export const TITLES_LINE_BREAKS: readonly string[] = Object.freeze(['\r\n', '\n', '\r'])

/** Supplies the quote forms whose line continuations the scanner reads. */
export const TITLES_QUOTES: readonly string[] = Object.freeze(["'", '"'])

/** Supplies detectable function-body slash ambiguities that must refuse classification. */
export const TITLES_AMBIGUITIES: readonly string[] = Object.freeze([
	'const amount = function read() {} / 3 / 2',
	'const amount = () => {} / 3 / 2',
	"const text = `${function read() {} / 'reads' / 2}`",
])

/** Describes one marker case: a source text and the marker counts the census reads from it. */
export type DiscoveryMarkerCase = readonly [string, Readonly<Record<string, number>>]

/** Supplies source texts with the marker counts the census reads as call forms. */
export const DISCOVERY_MARKER_CASES: readonly DiscoveryMarkerCase[] = Object.freeze<
	readonly DiscoveryMarkerCase[]
>([
	["it.todo('a')", { '.todo': 1 }],
	["it.skipIf(process.platform === 'win32')('a', () => {})", { '.skipIf': 1 }],
	["describe.runIf(true)('a', () => {})", { '.runIf': 1 }],
	["it.fails('a', () => {})", { '.fails': 1 }],
	["it.concurrent.fails('a', () => {})", { '.fails': 1 }],
	["it.skip.each([1])('a', () => {})", {}],
	["it.only('a', () => {})", {}],
	["it('a', { retry: 2 }, () => {})", { retry: 1 }],
	["const retry = 1\nit('a', { retry }, () => {})", { retry: 1 }],
	["it('a', { 'retry' : 2, timeout: 5 }, () => {})", { retry: 1, timeout: 1 }],
	["it('a', () => {}, 30_000)", { timeout: 1 }],
	["it.each([1])('a', () => {}, 40_000)", { timeout: 1 }],
	["it('a', () => {}, { timeout: 5 })", { timeout: 1 }],
	["it.each`\n a | b\n`('a', () => {}, 5)", { timeout: 1 }],
	["describe('group', { timeout: 10 }, () => { it.todo('inner') })", { '.todo': 1, timeout: 1 }],
	["// it.todo('a') { retry: 1 }\nconst text = \"it.skipIf(x)('a')\"", {}],
	["const text = `it.todo('a') ${'it.todo(1)'}`", {}],
	["const pattern = /it\\.todo\\(/u\nit('a', () => {})", {}],
	["it('a', () => { spawnSync('x', [], { timeout: 5, retry: 5 }) })", {}],
	["expect(object.it.todo('a'))", {}],
	["const half = total / 2 / 3\nit.todo('a')", { '.todo': 1 }],
	["const text = `${{ a: `x` }.a} it.todo('a')`\nit.todo('b')", { '.todo': 1 }],
])

/** Holds a test file that carries each marker form once or more, beside forms lint owns. */
export const DISCOVERY_MARKER_FIXTURE: string = [
	"import { describe, it } from 'vitest'",
	'',
	'const retry = 1',
	"// it.todo('in a comment') and { retry: 9, timeout: 9 }",
	'const text = "it.todo(\'in a string\') { retry: 9 }"',
	'const pattern = /it\\.todo\\(/u',
	"describe('forms', () => {",
	"\tit.todo('first todo')",
	"\tit.todo('second todo')",
	"\tit.skipIf(false)('skipIf', () => {})",
	"\tit.runIf(true)('runIf', () => {})",
	"\tit.fails('fails', () => {})",
	"\tit('retry option', { retry: 2 }, () => {})",
	"\tit('retry shorthand', { retry }, () => {})",
	"\tit('timeout option', { timeout: 100 }, () => {})",
	"\tit('timeout argument', () => {}, 30_000)",
	"\tit.each([1])('each timeout', () => {}, 40_000)",
	"\tit.skip('skip belongs to lint', () => {})",
	"\tit('spawn option', () => { void Object.keys({ timeout: 5, retry: 5 }) })",
	"\tit('text and pattern', () => { void text; void pattern })",
	'})',
	'',
].join('\n')

/** Supplies each gate command shape whose environment prefix or redirection the reader strips. */
export const DISCOVERY_COMMAND_SHAPES: readonly string[] = Object.freeze([
	'CI=1 vitest run --project core',
	'cross-env CI=1 FORCE_COLOR=0 vitest run --project core',
	'vitest run --project core > output.txt 2>&1',
	'vitest run --project core >> output.txt',
	'vitest run --project core 2> errors.txt',
	'vitest run --project core < input.txt',
	'vitest run --project core &> output.txt',
])

/** Supplies each `npm` call shape that runs the script `test:unit` from the script `test`. */
export const DISCOVERY_NPM_SHAPES: readonly string[] = Object.freeze([
	'npm run -s test:unit',
	'npm run --silent test:unit',
	'npm run-script test:unit',
	'npm run test:unit',
])

/** Supplies each discovery argument list `parseArgs` refuses: an unread flag, a value given to a switch, a flag with no value, and a positional. */
export const DISCOVERY_REFUSED_ARGUMENTS: ReadonlyArray<readonly string[]> = Object.freeze([
	['--project', 'core'],
	['--jsno'],
	['--json=1'],
	['--cases=1'],
	['--config'],
	['--out'],
	['--projects', '--json'],
	['stray'],
])

/**
 * Reads the case register's rows of one file from a parsed `discovery.ts --cases --json` report.
 *
 * @param report - The parsed report.
 * @param file - The file the rows name.
 * @returns The rows of that file in report order; none when the report carries no `cases` array.
 */
export function readCaseRows(report: unknown, file: string): readonly unknown[] {
	const cases = isRecord(report) ? report.cases : undefined
	return isArray(cases) ? cases.filter((row) => isRecord(row) && row.file === file) : []
}

/** Holds the case register's forms fixture: every registration form, glyphs before its cases. */
export const DISCOVERY_CASE_FORMS: string = [
	"import { describe, expect, it, test } from 'vitest'",
	'const spec = it',
	"const testRoot = test.extend<{ root: string }>({ root: async ({}, use) => { await use('fixture-root') } })",
	"const rootTest = test.extend<{ root: string }>({ root: async ({}, use) => { await use('fixture-root') } })",
	"const withRoot = test.extend<{ root: string }>({ root: async ({}, use) => { await use('fixture-root') } })",
	"const label = 'runtime label'",
	'const enabled = true',
	"const glyphs = 'ünïcode    '",
	"describe('Forms', () => {",
	"\tit('returns a literal title', () => expect(glyphs.length).toBeGreaterThan(0))",
	'\tit(`returns a plain template title`, () => expect(1).toBe(1), 5_000)',
	'\tit(`returns a template title with ${label}`, () => expect(1).toBe(1))',
	"\tit('returns a concatenated title with ' + label, () => expect(1).toBe(1))",
	'\tit(label, () => expect(1).toBe(1))',
	"\tit.each([[1, 2], [2, 3]])('adds one to %i giving %i', (input, output) => expect(input + 1).toBe(output))",
	'\tit.each`',
	'\t\tinput | output',
	'\t\t${1}  | ${2}',
	"\t`('adds one to $input giving $output', ({ input, output }) => expect(input + 1).toBe(output))",
	"\ttest.for([[1, 2]])('pairs %i with %i through test.for', ([input, output]) => expect(output - input).toBe(1))",
	"\ttestRoot('reads the root through a test-prefixed extend', ({ root }) => expect(root).toBe('fixture-root'))",
	"\trootTest('reads the root through a Test-suffixed extend', ({ root }) => expect(root).toBe('fixture-root'))",
	"\twithRoot('reads the root through an unprefixed extend', ({ root }) => expect(root).toBe('fixture-root'))",
	"\tspec('runs through a const alias of it', () => expect(1).toBe(1))",
	"\tit.todo('lists a todo case')",
	"\tit.skip('lists a skipped case', () => expect(1).toBe(1))",
	"\tit.skipIf(enabled)('lists a skipIf case whose condition holds', () => expect(1).toBe(1))",
	"\tit.skipIf(!enabled)('lists a skipIf case whose condition fails', () => expect(1).toBe(1))",
	"\tit.runIf(enabled)('lists a runIf case whose condition holds', () => expect(1).toBe(1))",
	"\tit.runIf(!enabled)('lists a runIf case whose condition fails', () => expect(1).toBe(1))",
	"\tit('returns a glyph title \u{1F600}', () => expect(1).toBe(1)); it('returns the case after the glyph', { retry: 2 }, () => expect(1).toBe(1))",
	'})',
	"describe.each([['alpha'], ['beta']])('Each suite %s', (name) => {",
	"\tit('reads the suite parameter', () => expect(name.length).toBeGreaterThan(0))",
	'})',
	'',
].join('\n')

/**
 * Builds the case register's scratch workspace: two projects, the forms fixture, and one file per
 * flag beside the conforming twin that carries none.
 *
 * @remarks
 * Project `alpha` collects every test file and project `beta` collects `tests/src/`, so the mirrored
 * widget proof lists under both. The lint config loads this checkout's policy plugin by its absolute
 * path, so the title rule runs in the scratch directory.
 *
 * @returns Each file's path relative to the workspace root, with its text.
 */
export function buildDiscoveryCaseFiles(): Readonly<Record<string, string>> {
	const policy = join(WORKSPACE_ROOT, 'configs/policy.ts').replaceAll('\\', '/')
	return {
		'package.json': JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
		'vite.config.ts':
			"export default { test: { projects: [{ test: { name: 'alpha', include: ['tests/**/*.test.ts'] } }, { test: { name: 'beta', include: ['tests/src/**/*.test.ts'] } }] } }\n",
		'.oxlintrc.json': JSON.stringify({ jsPlugins: [{ name: 'policy', specifier: policy }] }),
		'tests/forms.test.ts': DISCOVERY_CASE_FORMS,
		'src/widget.ts':
			"export class Widget {\n\treadonly name = 'widget'\n}\nexport function readWidget(name: string): string {\n\treturn name\n}\n",
		'src/barrel.ts': "export * from './widget.ts'\n",
		'tests/src/widget.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Widget', () => {",
			"\tit('returns its name', () => expect('widget').toBe('widget'))",
			'})',
			"describe('readWidget over a name', () => {",
			"\tit('returns the name it reads', () => expect('name').toBe('name'))",
			'})',
			"describe('widget module', () => {",
			"\tit('reads the module by its stem', () => expect(1).toBe(1))",
			'})',
			"describe('Gadget', () => {",
			"\tit('returns a gadget', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/src/barrel.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Anything', () => {",
			"\tit('reads a barrel that re-exports every name', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/title.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Title', () => {",
			"\tit('should return one', () => expect(1).toBe(1))",
			"\tit('returns one', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/dup/first.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Shared', () => {",
			"\tit('returns the shared value', () => expect(1).toBe(1))",
			"\tit.each([1])('returns the table value %i', (value) => expect(value).toBe(1))",
			"\tit('returns the first value', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/dup/second.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Shared', () => {",
			"\tit.each([1])('returns the table value %i', (value) => expect(value).toBe(1))",
			"\tit('returns the second value', () => expect(1).toBe(1))",
			"\tit('returns the shared value', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/assert.test.ts': [
			"import { assert, describe, expect, expectTypeOf, it } from 'vitest'",
			'const check = (): void => {',
			'\texpect(1).toBe(1)',
			'}',
			"describe('Assertions', () => {",
			"\tit('returns nothing it checks', () => {",
			'\t\tvoid check',
			'\t})',
			"\tit('returns one', () => expect(1).toBe(1))",
			"\tit('asserts through assert', () => assert.ok(true))",
			"\tit('checks a type', () => expectTypeOf(1).toBeNumber())",
			"\tit('reads a callback passed by reference', check)",
			'})',
			'',
		].join('\n'),
		'tests/delay.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Delays', () => {",
			"\tit('waits a fixed time', async () => {",
			'\t\tawait new Promise((done) => setTimeout(done, 1))',
			'\t\texpect(1).toBe(1)',
			'\t})',
			"\tit('waits on a settled promise', async () => {",
			'\t\tawait Promise.resolve()',
			'\t\texpect(1).toBe(1)',
			'\t})',
			'})',
			'',
		].join('\n'),
		'tests/helpers.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"const tested = ['alpha']",
			'const testName = (name: string): string => name',
			"describe('Helpers', () => {",
			"\tit('reads two list-only calls', () => {",
			"\t\texpect(tested.includes('alpha')).toBe(true)",
			"\t\texpect(testName('beta')).toBe('beta')",
			'\t})',
			'})',
			'',
		].join('\n'),
		'tests/drift.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Drift', () => {",
			"\t;(0, it)('runs through a comma callee', () => expect(1).toBe(1))",
			"\tit('runs through a named import', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/namespace.test.ts': [
			"import * as testing from 'vitest'",
			"import * as vitest from 'vitest'",
			"testing.describe('Namespace', () => {",
			"\ttesting.it('runs through a test-named namespace', () => testing.expect(1).toBe(1))",
			"\tvitest.it.skip('skips through another namespace', () => vitest.expect(1).toBe(1))",
			"\tvitest.test('runs through another namespace', () => vitest.expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/support.ts': [
			"import { test } from 'vitest'",
			"export const testRoot = test.extend<{ root: string }>({ root: async ({}, use) => { await use('fixture-root') } })",
			'',
		].join('\n'),
		'tests/alias.test.ts': [
			"import { describe, expect, it as spec } from 'vitest'",
			"import { testRoot as withRoot } from './support.ts'",
			"describe('Alias', () => {",
			"\tspec('runs through an import alias', () => expect(1).toBe(1))",
			"\twithRoot('runs through an alias of another module', ({ root }) => expect(root).toBe('fixture-root'))",
			'})',
			'',
		].join('\n'),
	}
}

/** Holds the report join's fixture: a case per join outcome, its tables, and its runtime titles. */
export const DISCOVERY_JOIN_CASES: string = [
	"import { describe, expect, it, test } from 'vitest'",
	"const label = 'runtime label'",
	"const twin = 'returns one'",
	"const tested = ['alpha']",
	"describe('Join', () => {",
	"\tit('returns one', () => expect(1).toBe(1))",
	'\tit(twin, () => expect(1).toBe(1))',
	"\tit('fails on purpose', () => expect(1).toBe(2))",
	"\tit.skip('skips a literal case', () => expect(1).toBe(1))",
	"\tit.todo('lists a todo case')",
	"\tit.each([[1], [2]])('reads %i as one', (input) => expect(input).toBe(1))",
	"\ttest.for([[1], [1]])('pairs %i through test.for', ([input]) => expect(input).toBe(1))",
	'\tit(label, () => expect(1).toBe(1))',
	'\tit(`returns a template title with ${label}`, () => expect(1).toBe(1))',
	"\tit.concurrent(label + ' concurrently', () => expect(1).toBe(1))",
	'\tit.each`',
	'\t\tinput',
	'\t\t${1}',
	"\t`('reads a tagged row $input', ({ input }) => expect(input).toBe(1))",
	"\tit('reads a list-only call', () => expect(tested.includes('alpha')).toBe(true))",
	"\t;(0, it)('runs through a comma callee', () => expect(1).toBe(1))",
	"\t;(0, it.skip)('skips through a comma callee', () => expect(1).toBe(1))",
	'\tit.each([[1], [1]])(',
	"\t\t'reads %i across wrapped arguments',",
	'\t\t(input) => expect(input).toBe(1),',
	'\t)',
	'})',
	"describe.each([['alpha'], ['beta']])('Each suite %s', (name) => {",
	"\tit('reads the suite parameter', () => expect(name.length).toBeGreaterThan(0))",
	'})',
	'',
].join('\n')

/**
 * Builds the report join's scratch workspace: the join fixture, a file two projects collect, a file
 * whose one case waits a real interval, and a file whose cases never run.
 *
 * @remarks
 * Project `alpha` collects every test file and project `beta` collects `tests/shared/`, so the
 * shared file's report holds it twice. The slow case waits 200 ms, so its file passes a bound of
 * 100 ms that the other files stay under.
 *
 * @returns Each file's path relative to the workspace root, with its text.
 */
export function buildDiscoveryReportFiles(): Readonly<Record<string, string>> {
	const policy = join(WORKSPACE_ROOT, 'configs/policy.ts').replaceAll('\\', '/')
	return {
		'package.json': JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
		'vite.config.ts':
			"export default { test: { projects: [{ test: { name: 'alpha', include: ['tests/**/*.test.ts'] } }, { test: { name: 'beta', include: ['tests/shared/**/*.test.ts'] } }] } }\n",
		'.oxlintrc.json': JSON.stringify({ jsPlugins: [{ name: 'policy', specifier: policy }] }),
		'tests/join.test.ts': DISCOVERY_JOIN_CASES,
		'tests/shared/twice.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Twice', () => {",
			"\tit('returns one in each project', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
		'tests/slow.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Slow', () => {",
			"\tit('waits a real interval', async () => {",
			'\t\tawait new Promise((done) => setTimeout(done, 200))',
			'\t\texpect(1).toBe(1)',
			'\t})',
			'})',
			'',
		].join('\n'),
		'tests/idle.test.ts': [
			"import { describe, expect, it } from 'vitest'",
			"describe('Idle', () => {",
			"\tit.todo('lists a todo case')",
			"\tit.skip('skips a case', () => expect(1).toBe(1))",
			'})',
			'',
		].join('\n'),
	}
}

/** Describes one case a kept report fixture holds: its file, describe path, title, and location. */
export interface TestKeptCase {
	readonly file: string
	readonly path: readonly string[]
	readonly title: string
	readonly location?: { readonly line: number; readonly column: number }
}

/** Holds the history fixture's proof file: a literal case per outcome and a table. */
export const DISCOVERY_HISTORY_CASES: string = [
	"import { describe, expect, it } from 'vitest'",
	"describe('History', () => {",
	"\tit('passes every run', () => expect(1).toBe(1))",
	"\tit('flips between runs', () => expect(1).toBe(1))",
	"\tit('fails on another tree', () => expect(1).toBe(1))",
	"\tit.each([[1], [2]])('reads %i as one', (input) => expect(input).toBeGreaterThan(0))",
	"\tit('stays unrun', () => expect(1).toBe(1))",
	'})',
	'',
].join('\n')

/** Holds the history fixture's second file as the first commit holds it. */
export const DISCOVERY_MOVED_BEFORE: string = [
	"import { describe, expect, it } from 'vitest'",
	"describe('Moved', () => {",
	"\tit('keeps its name', () => expect(1).toBe(1))",
	"\tit.each([[1], [2]])('reads %i in a moved file', (input) => expect(input).toBeGreaterThan(0))",
	'})',
	'',
].join('\n')

/**
 * Holds the history fixture's second file as the second commit holds it: a table inserted where the
 * moved table stood, so the moved table's earlier place is the inserted table's anchor.
 */
export const DISCOVERY_MOVED_AFTER: string = [
	"import { describe, expect, it } from 'vitest'",
	"describe('Moved', () => {",
	"\tit('keeps its name', () => expect(1).toBe(1))",
	"\tit.each([[3], [4]])('reads %i in an inserted row', (input) => expect(input).toBeGreaterThan(0))",
	"\tit.each([[1], [2]])('reads %i in a moved file', (input) => expect(input).toBeGreaterThan(0))",
	'})',
	'',
].join('\n')

/** Lists the cases a run of the history proof file reports, each table case at its anchor. */
export const DISCOVERY_HISTORY_RUN: readonly TestKeptCase[] = Object.freeze([
	{ file: 'tests/history.test.ts', path: ['History'], title: 'passes every run' },
	{ file: 'tests/history.test.ts', path: ['History'], title: 'flips between runs' },
	{ file: 'tests/history.test.ts', path: ['History'], title: 'fails on another tree' },
	...[1, 2].map((input) => ({
		file: 'tests/history.test.ts',
		path: ['History'],
		title: `reads ${String(input)} as one`,
		location: { line: 6, column: 21 },
	})),
])

/** Lists the cases a run of the second file reports at the first commit. */
export const DISCOVERY_MOVED_RUN_BEFORE: readonly TestKeptCase[] = Object.freeze([
	{ file: 'tests/moved.test.ts', path: ['Moved'], title: 'keeps its name' },
	...[1, 2].map((input) => ({
		file: 'tests/moved.test.ts',
		path: ['Moved'],
		title: `reads ${String(input)} in a moved file`,
		location: { line: 4, column: 21 },
	})),
])

/** Lists the cases a run of the second file reports at the second commit. */
export const DISCOVERY_MOVED_RUN_AFTER: readonly TestKeptCase[] = Object.freeze([
	{ file: 'tests/moved.test.ts', path: ['Moved'], title: 'keeps its name' },
	...[3, 4].map((input) => ({
		file: 'tests/moved.test.ts',
		path: ['Moved'],
		title: `reads ${String(input)} in an inserted row`,
		location: { line: 4, column: 21 },
	})),
	...[1, 2].map((input) => ({
		file: 'tests/moved.test.ts',
		path: ['Moved'],
		title: `reads ${String(input)} in a moved file`,
		location: { line: 5, column: 21 },
	})),
])

/**
 * Builds the history fixture's scratch workspace: one project over both proof files, the first
 * commit's second file, and an ignore list for the store and the linked `node_modules`.
 *
 * @returns Each file's path relative to the workspace root, with its text.
 */
export function buildDiscoveryHistoryFiles(): Readonly<Record<string, string>> {
	const policy = join(WORKSPACE_ROOT, 'configs/policy.ts').replaceAll('\\', '/')
	return {
		'.gitignore': 'tmp/\nnode_modules\n',
		'package.json': JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
		'vite.config.ts':
			"export default { test: { projects: [{ test: { name: 'alpha', include: ['tests/**/*.test.ts'] } }] } }\n",
		'.oxlintrc.json': JSON.stringify({ jsPlugins: [{ name: 'policy', specifier: policy }] }),
		'tests/history.test.ts': DISCOVERY_HISTORY_CASES,
		'tests/moved.test.ts': DISCOVERY_MOVED_BEFORE,
	}
}

/**
 * Builds a report in the shape `vitest run --reporter=json` writes, for `keep.ts` to keep.
 *
 * @param start - The report's `startTime`.
 * @param cases - The cases it holds, grouped into one `testResults` entry per file in first-seen
 * order.
 * @param failing - The titles of the cases that failed; every other case passed.
 * @returns The report's JSON text.
 */
export function buildKeptReport(
	start: number,
	cases: readonly TestKeptCase[],
	failing: readonly string[],
): string {
	const files = Map.groupBy(cases, (entry) => entry.file)
	return JSON.stringify({
		numTotalTests: cases.length,
		startTime: start,
		success: failing.length === 0,
		testResults: [...files].map(([file, group]) => ({
			name: file,
			status: group.some((entry) => failing.includes(entry.title)) ? 'failed' : 'passed',
			assertionResults: group.map((entry) => ({
				ancestorTitles: entry.path,
				fullName: [...entry.path, entry.title].join(' '),
				title: entry.title,
				status: failing.includes(entry.title) ? 'failed' : 'passed',
				duration: 1,
				failureMessages: [],
				location: entry.location ?? null,
			})),
		})),
	})
}

/** Supplies each titles argument list `parseArgs` refuses: an unread flag, a value given to a switch, a flag with no value, and a positional. */
export const TITLES_REFUSED_ARGUMENTS: ReadonlyArray<readonly string[]> = Object.freeze([
	['--base', 'HEAD', '--jsno'],
	['--base', 'HEAD', '--json=1'],
	['--base'],
	['--base', '-x'],
	['--base', 'HEAD', 'stray'],
])

/** Describes one registration case: a source text and the titles it registers, in order. */
export type TitlesPositionCase = readonly [string, ReadonlyArray<string | undefined>]

/** Supplies source texts with the titles the reader finds, an undefined entry for a dynamic title. */
export const TITLES_POSITIONS: readonly TitlesPositionCase[] = Object.freeze<
	readonly TitlesPositionCase[]
>([
	['describe("outer", () => { it("inner", () => {}) })', ['outer', 'inner']],
	[';it("semicolon", () => {})', ['semicolon']],
	['if (true) it("guarded", () => {})', ['guarded']],
	['it.each`\n a | b\n`("tagged %s", () => {})', ['tagged %s']],
	["it.skipIf('win32' === process.platform)('windows', () => {})", ['windows']],
	["describe.runIf('linux' === process.platform)('linux', () => {})", ['linux']],
	['it.concurrent.skipIf(false)(`templated`, () => {})', ['templated']],
	["it.for([[1, 'a']])('for %s', () => {})", ['for %s']],
	[
		'it(NAME, () => {})\nit("a" + NAME, () => {})\nit(read(1, 2), () => {})',
		[undefined, undefined, undefined],
	],
	['it(`x ${y}`, () => {})', ['x ${y}']],
	["const it = 1\nconst x = { it: 2 }\nobject.it('not a registration')", []],
])

/** Names the checkout-relative path of the scout skill's `map` script. */
export const MAP_SCRIPT = '.agents/skills/orkestrel-scout/scripts/map.ts'

/** Names the checkout-relative path of the falsify skill's `mutate` script. */
export const MUTATE_SCRIPT = '.agents/skills/orkestrel-falsify/scripts/mutate.ts'

/** Names the checkout-relative path of the parallel skill's `cases` script. */
export const CASES_SCRIPT = '.agents/skills/orkestrel-parallel/scripts/cases.ts'

/** Names the checkout-relative path of the parallel skill's `lane` script. */
export const LANE_SCRIPT = '.agents/skills/orkestrel-parallel/scripts/lane.ts'

/** Names the checkout-relative path of the parallel skill's `board` script. */
export const BOARD_SCRIPT = '.agents/skills/orkestrel-parallel/scripts/board.ts'

/** Describes a valid protocol-2 board record for test fixtures. */
export interface TestBoardRecordInput {
	readonly sender: string
	readonly posted: number
	readonly expiry: number
	readonly cwd: string
	readonly priority?: 'critical' | 'active' | 'passive'
	readonly category?: string
	readonly origin?: 'user' | 'agent'
	readonly topic?: string
	readonly targets?: ReadonlyArray<{
		readonly session?: string
		readonly checkout?: string
		readonly repository?: string
	}>
	readonly mentions?: readonly string[]
	readonly text?: string
	readonly file?: string
	readonly supersedes?: readonly number[]
	readonly retracts?: number
	readonly host?: string
}

/**
 * Builds a complete protocol-2 board record object for test fixtures.
 *
 * @param fields - Record fields, defaulting host, platform, and priority when omitted.
 * @returns Plain protocol-2 board message payload.
 */
export function buildBoardRecord(fields: TestBoardRecordInput): Readonly<Record<string, unknown>> {
	const priority =
		fields.priority ??
		(fields.category === 'stop' || fields.category === 'hold' || fields.category === 'directive'
			? 'critical'
			: fields.category !== undefined
				? 'active'
				: 'passive')
	return {
		protocol: 2,
		sender: fields.sender,
		host: fields.host ?? readHostname(),
		platform: process.platform,
		cwd: fields.cwd,
		posted: fields.posted,
		expiry: fields.expiry,
		priority,
		...(fields.category === undefined ? {} : { category: fields.category }),
		...(fields.origin === undefined ? {} : { origin: fields.origin }),
		...(fields.topic === undefined ? {} : { topic: fields.topic }),
		...(fields.targets === undefined ? {} : { targets: fields.targets }),
		...(fields.mentions === undefined ? {} : { mentions: fields.mentions }),
		...(fields.text === undefined ? {} : { text: fields.text }),
		...(fields.file === undefined ? {} : { file: fields.file }),
		...(fields.supersedes === undefined ? {} : { supersedes: fields.supersedes }),
		...(fields.retracts === undefined ? {} : { retracts: fields.retracts }),
	}
}

/**
 * Writes one numbered JSON board record file under a test `messages/` directory.
 *
 * @param messagesDir - Target `messages/` directory path.
 * @param sequence - Message sequence number.
 * @param record - Record object to serialize.
 * @returns Full path to the written sequence file.
 */
export function writeBoardRecord(
	messagesDir: string,
	sequence: number,
	record: Readonly<Record<string, unknown>>,
): string {
	mkdirSync(messagesDir, { recursive: true })
	const filePath = join(messagesDir, `${String(sequence).padStart(12, '0')}.json`)
	writeFileSync(filePath, `${JSON.stringify(record)}\n`, 'utf8')
	return filePath
}

/**
 * Withholds read permission on a directory for ACL fail-open tests and returns its restorer.
 *
 * @param dir - Existing directory path.
 * @returns Function restoring the prior read permission or ACL entry.
 */
export function denyDirectoryRead(dir: string): () => void {
	if (process.platform === 'win32') {
		const denied = spawnSync('icacls', [dir, '/deny', '*S-1-1-0:(R)'], {
			encoding: 'utf8',
			windowsHide: true,
		})
		if (denied.status !== 0) {
			throw new Error(`icacls deny read failed for ${dir}: ${denied.stderr}`)
		}
		return () => {
			spawnSync('icacls', [dir, '/remove:d', '*S-1-1-0'], { windowsHide: true })
		}
	}
	const before = statSync(dir).mode & 0o7777
	chmodSync(dir, 0o000)
	return () => {
		chmodSync(dir, before)
	}
}

/**
 * Checks whether a denial applied to a directory refuses an operation this process attempts there.
 *
 * @param deny - Applies the denial to an existing directory and returns its restorer.
 * @param attempt - Attempts the denied operation against that directory.
 * @returns True if the attempt throws `EACCES` or `EPERM` while the denial holds; false otherwise.
 *
 * @remarks
 * The host decides whether a denial binds: a POSIX process running as uid `0` passes a mode that
 * withholds a right. A proof of a refusal therefore probes the denial it applies, on the running
 * host, before it asserts the refusal. The probe runs in a scratch directory of its own, and restores and removes it in a
 * `finally` block; a denial that cannot apply throws its own error.
 *
 * @example
 * ```ts
 * supportsDenial(denyDirectoryRead, (dir) => readdirSync(dir))
 * // false for a process the host lets read a directory whose mode withholds read
 * ```
 */
export function supportsDenial(
	deny: (dir: string) => () => void,
	attempt: (dir: string) => unknown,
): boolean {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		const dir = scratch.ensure('denied')
		const restore = deny(dir)
		try {
			const error = captureError(() => attempt(dir))
			return (
				error instanceof Error &&
				'code' in error &&
				(error.code === 'EACCES' || error.code === 'EPERM')
			)
		} finally {
			restore()
		}
	} finally {
		scratch.destroy()
	}
}

/**
 * Initializes a git repository with an initial commit (`core.autocrlf false`, `commit.gpgsign=false`).
 *
 * @param path - Repository root directory.
 * @param message - Commit message for the initial commit.
 */
export function createCommittedRepository(path: string, message = 'initial'): void {
	createRepository(path)
	writeFileSync(join(path, 'README.md'), '# Repo\n', 'utf8')
	const added = spawnSync('git', ['add', 'README.md'], {
		cwd: path,
		encoding: 'utf8',
		windowsHide: true,
	})
	if (added.status !== 0) throw new Error(added.stderr)
	const committed = spawnSync(
		'git',
		[
			'-c',
			'user.email=test@example.com',
			'-c',
			'user.name=Test',
			'-c',
			'commit.gpgsign=false',
			'commit',
			'-m',
			message,
		],
		{
			cwd: path,
			encoding: 'utf8',
			windowsHide: true,
		},
	)
	if (committed.status !== 0) throw new Error(committed.stderr)
}

/** Describes one line a {@link TestLaneMeter} recorded, in arrival order across its connections. */
export interface TestLaneMark {
	readonly event: 'enter' | 'leave' | 'drop'
	readonly label: string
}

/**
 * Records which fixture commands are on a real loopback socket, so a proof reads overlap as events.
 *
 * @remarks
 * A fixture writes its label when it joins and exits on the byte the proof writes. A connection that
 * ends with no `leave` line is a `drop`: a process that something killed.
 */
export class TestLaneMeter {
	readonly #server = createSocketServer((socket) => this.#admit(socket))
	readonly #sockets = new Map<string, Socket>()
	readonly #closed = new Set<string>()
	readonly #marks: TestLaneMark[] = []

	/** Starts listening on an ephemeral loopback port. */
	async start(): Promise<void> {
		this.#server.listen(0, '127.0.0.1')
		await once(this.#server, 'listening')
	}

	/** Holds the port the fixtures connect to. */
	get port(): number {
		const address = this.#server.address()
		return typeof address === 'object' && address !== null ? address.port : 0
	}

	/** Holds every mark in arrival order. */
	get marks(): readonly TestLaneMark[] {
		return [...this.#marks]
	}

	/** Holds the labels on the meter, in the order they joined. */
	get present(): readonly string[] {
		return [...this.#sockets.keys()]
	}

	/**
	 * Waits until a mark exists.
	 *
	 * @param event - The mark's event.
	 * @param label - The mark's label.
	 */
	async reach(event: TestLaneMark['event'], label: string): Promise<void> {
		await waitForCondition(`meter mark ${event} ${label}`, () => this.#has(event, label), {
			budget: 45_000,
			interval: 10,
		})
	}

	/**
	 * Waits until a fixture's connection has closed, which its process's end closes.
	 *
	 * @param label - The fixture's label.
	 */
	async closure(label: string): Promise<void> {
		await waitForCondition(`meter closure ${label}`, () => this.#closed.has(label), {
			budget: 45_000,
			interval: 10,
		})
	}

	/**
	 * Writes the byte that ends a fixture.
	 *
	 * @param label - The fixture's label.
	 */
	release(label: string): void {
		this.#sockets.get(label)?.write('x')
	}

	/** Writes the ending byte to every fixture still present. */
	releaseAll(): void {
		for (const socket of this.#sockets.values()) socket.write('x')
	}

	/** Closes the meter and every connection. */
	async destroy(): Promise<void> {
		for (const socket of this.#sockets.values()) socket.destroy()
		this.#server.close()
		await once(this.#server, 'close')
	}

	#has(event: TestLaneMark['event'], label: string): boolean {
		return this.#marks.some((mark) => mark.event === event && mark.label === label)
	}

	#admit(socket: Socket): void {
		const lines = createInterface({ input: socket })
		lines.on('error', () => undefined)
		lines.on('line', (line) => {
			const [event, label = ''] = line.split(' ')
			if (event === 'enter') {
				this.#sockets.set(label, socket)
				this.#marks.push({ event: 'enter', label })
				socket.once('close', () => {
					const leaving = this.#sockets.get(label) === socket
					this.#sockets.delete(label)
					this.#closed.add(label)
					if (leaving && !this.#has('leave', label)) this.#marks.push({ event: 'drop', label })
				})
			}
			if (event === 'leave') {
				this.#sockets.delete(label)
				this.#marks.push({ event: 'leave', label })
			}
		})
	}
}

/**
 * Renders the CommonJS fixture that joins a meter and exits on the proof's byte.
 *
 * @param port - The meter's port.
 * @param label - The fixture's label.
 * @param grandchild - The label of a descendant to start, which joins the meter and outlives this
 * process, or undefined for none.
 * @returns The code for `node -e`.
 */
export function renderLaneFixture(port: number, label: string, grandchild?: string): string {
	const child =
		grandchild === undefined
			? ''
			: `const code=${JSON.stringify(renderLaneFixture(port, grandchild))};require('node:child_process').spawn(process.execPath,['-e',code],{stdio:'ignore',windowsHide:true,detached:process.platform==='win32'}).unref();`
	return `${child}const s=require('node:net').connect(${String(port)},'127.0.0.1',()=>s.write('enter ${label}\\n'));s.on('data',()=>s.write('leave ${label}\\n',()=>process.exit(0)));s.on('error',()=>process.exit(3));s.on('close',()=>process.exit(3))`
}

/**
 * Renders the arguments of one run on a scratch root.
 *
 * @param root - The queue root.
 * @param journals - The directory the journal and errors files go under.
 * @param label - The run's label.
 * @param cap - The cap in seconds.
 * @returns The flags before the bare `--`.
 */
export function renderLaneFlags(
	root: string,
	journals: string,
	label: string,
	cap = 40,
): readonly string[] {
	return [
		'--label',
		label,
		'--journal',
		join(journals, `${label}.jsonl`),
		'--errors',
		join(journals, `${label}.err`),
		'--cap',
		String(cap),
		'--root',
		root,
	]
}

/** Holds one started `lane` child, its output, and its exit, read as a proof needs them. */
export class TestLaneRun {
	readonly #chunks: string[] = []
	readonly #child: ChildProcess
	readonly #exit: Promise<number | null>
	readonly #ended: Promise<void>

	/**
	 * Starts the `lane` script as a child and collects its output.
	 *
	 * @param args - The script's arguments.
	 * @param cwd - The child's working directory. Default: the checkout root.
	 * @param entry - The file Node runs, or `-e` for inline code. Default: the `lane` script.
	 * @param group - If `true`, starts the child as the leader of its own process group everywhere but
	 * Windows, as the `startLauncher` function starts the launcher a run record names; if `false`, the
	 * child joins this process's group. Default: `false`.
	 * @param board - Optional peer-board root assigned to `ORKESTREL_BOARD_ROOT`.
	 *
	 * @remarks
	 * The group is platform-defined, as the `readTree` function's remarks state: a host other than
	 * Windows reads a run's tree as the launcher's process group, so a child that stands in for a
	 * launcher there must lead one.
	 */
	constructor(
		args: readonly string[],
		cwd?: string,
		entry?: string,
		group = false,
		board?: string,
	) {
		// Clear an outer lane's injected progress variable and isolate the peer board root when requested.
		const env = Object.fromEntries([
			...Object.entries(buildEnvironment(undefined)).filter(
				([key]) =>
					key.toLowerCase() !== 'orkestrel_progress_file' &&
					(board === undefined || key.toLowerCase() !== 'orkestrel_board_root'),
			),
			...(board === undefined ? [] : [['ORKESTREL_BOARD_ROOT', board]]),
		])
		const child = spawn(process.execPath, [entry ?? join(WORKSPACE_ROOT, LANE_SCRIPT), ...args], {
			cwd: cwd ?? WORKSPACE_ROOT,
			env,
			stdio: ['ignore', 'pipe', 'pipe'],
			windowsHide: true,
			detached: group && process.platform !== 'win32',
		})
		for (const stream of [child.stdout, child.stderr]) {
			stream.on('data', (chunk: Buffer) => this.#chunks.push(chunk.toString('utf8')))
		}
		this.#child = child
		this.#exit = once(child, 'close').then(([code]) => (typeof code === 'number' ? code : null))
		this.#ended = once(child, 'exit').then(
			() => undefined,
			() => undefined,
		)
	}

	/** Holds the child's process id. */
	get pid(): number {
		return this.#child.pid ?? 0
	}

	/** Holds the child's standard output and standard error, in arrival order. */
	get output(): string {
		return this.#chunks.join('')
	}

	/**
	 * Waits for the child to end.
	 *
	 * @returns The exit code, or null when a kill ended it.
	 */
	exit(): Promise<number | null> {
		return this.#exit
	}

	/**
	 * Waits until the child's output carries a text.
	 *
	 * @param text - The text.
	 */
	async reach(text: string): Promise<void> {
		await waitForCondition(`lane output ${text}`, () => this.output.includes(text), {
			budget: 45_000,
			interval: 10,
		})
	}

	/**
	 * Ends the child at once, without its descendants, and waits for the child's own end.
	 *
	 * @remarks
	 * The wait ends on the child's `exit`, not on the `close` of its pipes, because a descendant that
	 * survives it, such as the launcher a killed lane leaves outside Windows, keeps an inherited pipe
	 * open until that descendant ends. Await {@link TestLaneRun.exit} after this call to read the
	 * complete output.
	 */
	async kill(): Promise<void> {
		this.#child.kill('SIGKILL')
		await this.#ended
	}
}

/** Holds one `lane` proof's scratch root, its meter, and every child it started. */
export class TestLaneBench {
	readonly meter = new TestLaneMeter()
	readonly scratch = createScratch({ prefix: 'lane-' })
	readonly #runs = new Set<TestLaneRun>()

	/** Holds the queue root every run names unless it names another. */
	get root(): string {
		return join(this.scratch.path, 'root')
	}

	/** Holds the directory the journal and errors files go under. */
	get journals(): string {
		return join(this.scratch.path, 'journals')
	}

	/** Starts the meter and creates the queue root. */
	async start(): Promise<void> {
		this.scratch.ensure('root')
		this.scratch.ensure('journals')
		await this.meter.start()
	}

	/**
	 * Starts and tracks one child.
	 *
	 * @param args - The arguments.
	 * @param cwd - The child's working directory. Default: the checkout root.
	 * @param entry - The file Node runs, or `-e` for inline code. Default: the `lane` script.
	 * @param group - If `true`, starts the child as a launcher's stand-in, per {@link TestLaneRun};
	 * if `false`, the child joins this process's group. Default: `false`.
	 * @returns The started child.
	 */
	spawn(args: readonly string[], cwd?: string, entry?: string, group = false): TestLaneRun {
		const run = new TestLaneRun(args, cwd, entry, group, join(this.scratch.path, 'board'))
		this.#runs.add(run)
		return run
	}

	/**
	 * Renders the command of a fixture that joins the meter.
	 *
	 * @param label - The fixture's label.
	 * @param grandchild - The label of a descendant that joins and outlives it, or undefined for none.
	 * @returns The command and its arguments.
	 */
	command(label: string, grandchild?: string): readonly string[] {
		return [process.execPath, '-e', renderLaneFixture(this.meter.port, label, grandchild)]
	}

	/**
	 * Starts one lane run whose command joins the meter.
	 *
	 * @param label - The run's label, which its fixture joins under.
	 * @param options - The queue root, working directory, cap, and descendant label a run overrides.
	 * @returns The started child.
	 */
	lane(
		label: string,
		options?: {
			readonly root?: string
			readonly cwd?: string
			readonly cap?: number
			readonly grandchild?: string
			readonly solo?: boolean
		},
	): TestLaneRun {
		return this.spawn(
			[
				...renderLaneFlags(options?.root ?? this.root, this.journals, label, options?.cap),
				...(options?.solo === true ? ['--solo'] : []),
				'--',
				...this.command(label, options?.grandchild),
			],
			options?.cwd,
		)
	}

	/**
	 * Writes `limits.json` under the queue root, which enables the light lanes.
	 *
	 * @param limits - The file's content.
	 */
	limit(limits: unknown): void {
		this.scratch.write(join('root', 'limits.json'), JSON.stringify(limits))
	}

	/**
	 * Renders the scratch-relative history directory of a command started from the checkout root.
	 *
	 * @remarks
	 * The key is the hex sha256 of the JSON array of the real working directory and the command,
	 * computed here apart from the script.
	 *
	 * @param command - The command and its arguments.
	 * @returns The directory under the queue root's `history`.
	 */
	history(command: readonly string[]): string {
		const key = createHash('sha256')
			.update(JSON.stringify([realpathSync(WORKSPACE_ROOT), ...command]))
			.digest('hex')
		return join('root', 'history', key)
	}

	/**
	 * Writes run records for a command started from the checkout root, oldest first.
	 *
	 * @param command - The command and its arguments.
	 * @param outcomes - The records.
	 * @param ended - Each record's end time in epoch milliseconds. Default: one second apart, the last
	 * one second before the call, so every record is fresh and orders before every later run.
	 * @returns Each record's file name, in the order written.
	 */
	record(
		command: readonly string[],
		outcomes: readonly unknown[],
		ended?: readonly number[],
	): readonly string[] {
		const now = Date.now()
		const names = outcomes.map(
			(_outcome, index) =>
				`${String(ended?.[index] ?? now - (outcomes.length - index) * 1000).padStart(15, '0')}-seeded.json`,
		)
		for (const [index, outcome] of outcomes.entries()) {
			this.scratch.write(join(this.history(command), names[index] ?? ''), JSON.stringify(outcome))
		}
		return names
	}

	/**
	 * Reads every regular file under the queue root, for a before-and-after comparison.
	 *
	 * @remarks
	 * A host without named pipes keeps each endpoint as a socket file under the root, and opening a
	 * socket file for reading fails with `ENXIO`, so an entry that is not a regular file is listed by
	 * name with no text.
	 *
	 * @returns Each name with its text, or undefined for an entry that is not a regular file, in
	 * sorted order.
	 */
	listing(): ReadonlyArray<readonly [string, string | undefined]> {
		return this.scratch
			.names('root')
			.map((name) => [
				name,
				lstatSync(join(this.root, name)).isFile()
					? this.scratch.read(join('root', name))
					: undefined,
			])
	}

	/**
	 * Releases each holder as it joins the meter, whichever arrival that is.
	 *
	 * @param count - The holders left to serve.
	 */
	async serve(count: number): Promise<void> {
		if (count === 0) return
		await waitForCondition('a holder on the meter', () => this.meter.present.length > 0, {
			budget: 45_000,
			interval: 10,
		})
		const holder = this.meter.present[0] ?? ''
		this.meter.release(holder)
		await this.meter.reach('leave', holder)
		await this.serve(count - 1)
	}

	/**
	 * Runs an ES module fixture to its end under a working directory and an environment.
	 *
	 * @param path - The module's absolute path.
	 * @param cwd - The child's working directory.
	 * @param env - The variables the run adds.
	 * @returns The finished run.
	 */
	module(path: string, cwd: string, env: Readonly<Record<string, string>>): TestSkillRun {
		const result = spawnSync(process.execPath, [path], {
			cwd,
			encoding: 'utf8',
			env: buildEnvironment(env),
			windowsHide: true,
		})
		return buildSkillRun(result.status, result.stdout, result.stderr)
	}

	/** Closes the meter, which ends every fixture on it, then ends every child and the scratch. */
	async destroy(): Promise<void> {
		await this.meter.destroy()
		await Promise.all([...this.#runs].map((run) => run.kill()))
		this.#runs.clear()
		await destroyScratch(this.scratch)
	}
}

/**
 * Reads a Windows process's base priority from `Win32_Process.Priority`.
 *
 * @param pid - The process id.
 * @returns The priority (8 for normal, 6 for below normal), or undefined when no such process reads
 * or the host is not Windows.
 *
 * @remarks
 * Platform-defined: `Win32_Process` is a Windows management class, so another host reads no
 * priority through it and the function returns undefined without spawning PowerShell.
 */
export function readProcessPriority(pid: number): number | undefined {
	if (process.platform !== 'win32') return undefined
	const result = spawnSync(
		'powershell.exe',
		[
			'-NoProfile',
			'-NonInteractive',
			'-Command',
			`(Get-CimInstance Win32_Process -Filter 'ProcessId=${String(pid)}').Priority`,
		],
		{ encoding: 'utf8', windowsHide: true },
	)
	const text = result.stdout.trim()
	return result.status === 0 && /^\d+$/u.test(text) ? Number(text) : undefined
}

/**
 * Starts one `lane` proof's bench.
 *
 * @returns The bench with its meter listening and its queue root created.
 */
export async function startLaneBench(): Promise<TestLaneBench> {
	const bench = new TestLaneBench()
	await bench.start()
	return bench
}

/**
 * Renders the CommonJS code of a holder that keeps one exited child as a zombie.
 *
 * @remarks
 * The holder starts a child that exits at once, prints `zombie <pid>`, and then blocks its own
 * event loop for 60 s. Node reaps a child from its event loop, so the exited child stays a zombie
 * until the holder ends, on any host that keeps zombies.
 *
 * @param detached - If `true`, the child leads a group of its own, so the zombie is that group's
 * only member; if `false`, the child joins the holder's group beside the live holder.
 * @returns The code for `node -e`.
 */
export function renderLaneZombie(detached: boolean): string {
	return `const c=require('node:child_process').spawn(process.execPath,['-e',''],{stdio:'ignore',windowsHide:true,detached:${String(detached)}});console.log('zombie '+c.pid);Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,60000)`
}

/**
 * Renders the ES module fixture that stops a real process at one step of the ticket publication.
 *
 * @remarks
 * The fixture imports the script by its `file:` URL, listens on a token, writes the stage file, and
 * either parks there or links the stage file first, printing its token when it parks, so a proof can
 * kill it at exactly that point.
 *
 * @param root - The queue root.
 * @param step - `stage` to park after the stage file; `link` to park after the link.
 * @returns The module text.
 */
export function renderLanePublisher(root: string, step: 'stage' | 'link'): string {
	const script = pathToFileURL(join(WORKSPACE_ROOT, LANE_SCRIPT)).href
	return [
		`import { Token, buildTicket, linkStage, renderEndpoint, writeStage } from ${JSON.stringify(script)}`,
		`const root = ${JSON.stringify(root)}`,
		"const id = '11111111-2222-4333-8444-555555555555'",
		'await new Token().listen(renderEndpoint(root, id))',
		"writeStage(root, buildTicket(id, 'publisher'))",
		...(step === 'link' ? ['linkStage(root, id)'] : []),
		"console.log('parked')",
	].join('\n')
}

/**
 * Renders the ES module fixture that prints the root a child resolves and two rejected resolvers.
 *
 * @returns The module text.
 */
export function renderLaneResolver(): string {
	const script = pathToFileURL(join(WORKSPACE_ROOT, LANE_SCRIPT)).href
	return [
		`import { resolveRoot } from ${JSON.stringify(script)}`,
		"import { tmpdir } from 'node:os'",
		'console.log(JSON.stringify({ root: resolveRoot(), temporary: tmpdir(), working: process.cwd() }))',
	].join('\n')
}

/** Holds the CommonJS command the `mutate` proof runs: it fails when `target.txt` holds BAD and logs each run. */
export const MUTATE_CHECK_SCRIPT = [
	"const fs = require('node:fs')",
	"console.log('child-ran ' + process.argv.slice(2).join(' '))",
	"fs.appendFileSync('runs.txt', 'x')",
	"process.exit(fs.readFileSync('target.txt', 'utf8').includes('BAD') ? 1 : 0)",
].join('\n')

/** Holds the CommonJS command the `mutate` log proof runs: each run prints a line only that run can print, on both streams. */
export const MUTATE_CASES_SCRIPT = [
	"const fs = require('node:fs')",
	"const broken = fs.readFileSync('target.txt', 'utf8').includes('BAD')",
	"console.log(broken ? 'case-load: ok' : 'case-load: ok; case-save: ok')",
	"if (broken) console.error('case-save: FAILED under the mutation')",
	'process.exit(broken ? 1 : 0)',
].join('\n')

/** Holds the edit file that turns GOOD into BAD in `target.txt`. */
export const MUTATE_BREAK_EDIT = renderEditFile([
	{ path: 'target.txt', reason: 'break it', before: 'GOOD', after: 'BAD' },
])

/** Describes one assertion result of a fixture Vitest report. */
export interface TestCaseRow {
	readonly file: string
	readonly ancestors: readonly string[]
	readonly title: string
	readonly status: string
}

/** Holds the rows the `cases` proof reads: two green, one red, one skipped, across two files. */
export const CASES_ROWS: readonly TestCaseRow[] = Object.freeze([
	{ file: 'tests/a.test.ts', ancestors: ['alpha'], title: 'holds', status: 'passed' },
	{ file: 'tests/a.test.ts', ancestors: ['alpha'], title: 'breaks', status: 'failed' },
	{ file: 'tests/b.test.ts', ancestors: ['beta', 'inner'], title: 'holds', status: 'passed' },
	{ file: 'tests/b.test.ts', ancestors: [], title: 'later', status: 'pending' },
])

/**
 * Renders rows as the JSON a Vitest `--reporter=json` run prints, grouped by test file.
 *
 * @param root - The directory the test files sit under.
 * @param rows - The assertion results in report order.
 * @returns The report text.
 */
export function renderCasesReport(root: string, rows: readonly TestCaseRow[]): string {
	const files = [...new Set(rows.map((row) => row.file))]
	return JSON.stringify({
		numTotalTests: rows.length,
		testResults: files.map((file) => ({
			name: join(root, file),
			status: 'passed',
			assertionResults: rows
				.filter((row) => row.file === file)
				.map((row) => ({
					ancestorTitles: row.ancestors,
					fullName: [...row.ancestors, row.title].join(' '),
					title: row.title,
					status: row.status,
					failureMessages: row.status === 'failed' ? ['boom'] : [],
				})),
		})),
	})
}

/**
 * Renders the source of a linter entry that prints a fixed report and exits with a fixed status.
 *
 * @remarks
 * A scratch directory that links no `node_modules` writes this as `node_modules/oxlint/bin/oxlint`,
 * so the `measure` script runs it in place of the installed linter.
 *
 * @param output - The text the entry prints on standard output.
 * @param status - The exit status the entry ends with.
 * @param error - The text the entry prints on standard error.
 * @returns The entry's source.
 */
export function renderLinterFixture(output: string, status: number, error: string): string {
	return [
		`process.stdout.write(${JSON.stringify(output)})`,
		`process.stderr.write(${JSON.stringify(error)})`,
		`process.exitCode = ${String(status)}`,
	].join('\n')
}

/**
 * Renders a Vitest report in which one test file passed and another failed with no failed case.
 *
 * @remarks
 * The failed file is the shape Vitest writes for a file that did not collect: its `status` is
 * `failed`, its message names the cause, its assertion results are empty, and the run is not
 * successful.
 *
 * @param root - The directory the test files sit under.
 * @returns The report text.
 */
export function renderUncollectedReport(root: string): string {
	return JSON.stringify({
		success: false,
		numFailedTestSuites: 1,
		testResults: [
			{
				name: join(root, 'tests/a.test.ts'),
				status: 'passed',
				assertionResults: [
					{
						ancestorTitles: ['alpha'],
						fullName: 'alpha holds',
						title: 'holds',
						status: 'passed',
						failureMessages: [],
					},
				],
			},
			{
				name: join(root, 'tests/x.test.ts'),
				status: 'failed',
				message: 'Failed to load url ./missing.js',
				assertionResults: [],
			},
		],
	})
}

/**
 * Lists every skill script the checkout carries under its `.agents/skills/<skill>/scripts/` directories.
 *
 * @returns Each script's checkout-relative path with forward slashes, sorted.
 */
export function readSkillScripts(): readonly string[] {
	return globSync('.agents/skills/*/scripts/*.ts', { cwd: WORKSPACE_ROOT })
		.map((path) => path.split('\\').join('/'))
		.sort()
}

/**
 * Names the checkout-relative path of the built twin of a skill script.
 *
 * @param script - The script path relative to the checkout root, such as
 * `.agents/skills/orkestrel-dispatch/scripts/cite.ts`.
 * @returns The path of the compiled file the build writes, such as
 * `dist/agents/skills/orkestrel-dispatch/scripts/cite.js`.
 */
export function readBuiltScript(script: string): string {
	return script.replace(/^\.agents\//u, 'dist/agents/').replace(/\.ts$/u, '.js')
}

/**
 * Runs a script file at an absolute path as a child of the current Node binary.
 *
 * @param file - The absolute path of the file, which may reach the script by a link.
 * @param args - The arguments after the script path.
 * @param options - `cwd` (Default: the checkout root) and `env` entries laid over the process
 * environment.
 * @returns The exit status, both streams as text, and the last non-empty stdout line parsed when it
 * is a JSON object.
 */
export function runScriptFile(
	file: string,
	args: readonly string[],
	options?: TestSkillRunOptions,
): TestSkillRun {
	const result = spawnSync(process.execPath, buildScriptArguments(file, args), {
		cwd: options?.cwd ?? WORKSPACE_ROOT,
		encoding: 'utf8',
		env: buildEnvironment(options?.env),
		windowsHide: true,
		maxBuffer: 64 * 1024 * 1024,
	})
	return buildSkillRun(result.status, result.stdout, result.stderr)
}

/** Describes one refusal a script owes: the arguments to give it and the text its message must carry. */
export type TestFlagRefusal = readonly [args: readonly string[], named: string]

/**
 * Builds the refusals `parseArgs` makes for a skill script, each with the quoted flag its message names.
 *
 * @remarks
 * Each value flag appears once followed by an unknown flag, which `parseArgs` refuses as an
 * ambiguous value of the value flag, naming it, and once after an unknown flag in the
 * `--flag=value` form, which it refuses by the unknown flag's name.
 *
 * @param options - The script's exported `parseArgs` options table.
 * @returns The unknown flag alone, then the pair for each flag the table types as a string.
 * @throws Thrown when the table declares no flag, so a proof cannot pass on an empty table.
 */
export function buildFlagRefusals(options: ParseArgsOptionsConfig): readonly TestFlagRefusal[] {
	const names = Object.keys(options)
	if (names.length === 0) throw new Error('buildFlagRefusals needs a declared options table')
	const flags = names.filter((name) => options[name]?.type === 'string').map((name) => `--${name}`)
	return [
		[['--no-such-flag'], "'--no-such-flag'"],
		...flags.flatMap((flag): readonly TestFlagRefusal[] => [
			[[flag, '--no-such-flag'], `'${flag}'`],
			[['--no-such=1', flag], "'--no-such'"],
		]),
	]
}

/**
 * Runs the refusals `parseArgs` makes for a skill script through its source, a linked directory,
 * and its built twin when a build has written one, each against a scratch directory.
 *
 * @remarks
 * The twin is read only where it exists, because the build that writes it runs after the source
 * proofs in a fresh checkout. Only the link runs the first three refusals, because it reaches the
 * same file as the source; the twin runs the full table, because a stale twin can read a later
 * string flag as boolean.
 *
 * @param script - The script path relative to the checkout root.
 * @param options - The script's exported `parseArgs` options table.
 * @returns One line per refusal that did not exit 64, did not name its flag, or changed the
 * scratch directory; empty when every refusal held.
 */
export function runFlagRefusals(
	script: string,
	options: ParseArgsOptionsConfig,
): readonly string[] {
	const work = createScratch({ prefix: 'orkestrel-script-refusal-' })
	const links = createScratch({ prefix: 'orkestrel-script-links-' })
	try {
		work.write('seed.txt', 'seed')
		work.write('nested/seed.json', '{}')
		const before = readTreeDigest(work.path)
		links.link('scripts', dirname(join(WORKSPACE_ROOT, script)))
		const twin = join(WORKSPACE_ROOT, readBuiltScript(script))
		const files = [
			join(WORKSPACE_ROOT, script),
			join(links.path, 'scripts', basename(script)),
			...(existsSync(twin) ? [twin] : []),
		]
		const refusals = buildFlagRefusals(options)
		return files.flatMap((file, index) =>
			(index === 1 ? refusals.slice(0, 3) : refusals).flatMap(([args, named]) => {
				const run = runScriptFile(file, args, { cwd: work.path })
				const where = `${file} ${JSON.stringify(args)}`
				return [
					...(run.status === 64 ? [] : [`${where} exited ${String(run.status)}, not 64`]),
					...(run.stderr.includes(named) ? [] : [`${where} did not name ${named}`]),
					...(readTreeDigest(work.path) === before ? [] : [`${where} changed the directory`]),
				]
			}),
		)
	} finally {
		links.destroy()
		work.destroy()
	}
}

/**
 * Reads a directory as one digest of its entry paths and the bytes of its files.
 *
 * @param root - The directory to read.
 * @param hidden - If `true`, lists dot entries and everything under them; if `false`, lists the rest. Default: `false`.
 * @returns The hex digest; two reads differ when an entry was added, removed, or changed.
 */
export function readTreeDigest(root: string, hidden = false): string {
	const hash = createHash('sha256')
	const paths = hidden
		? readdirSync(root, { recursive: true, encoding: 'utf8' })
		: globSync('**/*', { cwd: root })
	for (const path of paths.sort()) {
		hash.update(`${path}\0`)
		if (namesFile(join(root, path))) hash.update(readFileSync(join(root, path)))
		hash.update('\0')
	}
	return hash.digest('hex')
}

/** Describes one edit of an edit file: the file, the reason, and the text it swaps. */
export interface TestEdit {
	readonly path: string
	readonly reason: string
	readonly before: string
	readonly after: string
}

/**
 * Renders edits as the edit file `patch.ts` and `mutate.ts` read.
 *
 * @param edits - The edits in file order.
 * @returns One `###` block per edit, each text in a fence longer than any backtick run it holds.
 */
export function renderEditFile(edits: readonly TestEdit[]): string {
	return edits
		.map((edit) => {
			const longest = Math.max(
				2,
				...[...`${edit.before}${edit.after}`.matchAll(/`+/gu)].map((run) => run[0].length),
			)
			const fence = '`'.repeat(longest + 1)
			return `### ${edit.path}\nreason: ${edit.reason}\nold:\n${fence}text\n${edit.before}\n${fence}\nnew:\n${fence}text\n${edit.after}\n${fence}\n`
		})
		.join('\n')
}

/** Holds the registry range every swap fixture declaration uses. */
export const SWAP_RANGE = '^1.0.0'

/**
 * Describes the swap fixture: three source checkouts and the consumer that declares two of them.
 *
 * `alpha` depends on `beta`, the consumer declares `alpha` under `dependencies` and `gamma` under
 * `devDependencies`, and every declaration is the registry range {@link SWAP_RANGE}, which the
 * fixture registry {@link createSwapRegistry} serves from the loopback interface.
 */
export interface TestSwapFixture {
	readonly root: string
	readonly alpha: string
	readonly beta: string
	readonly gamma: string
	readonly consumer: string
}

/**
 * Describes one package version the swap fixture registry serves.
 *
 * @remarks
 * The integrity and the shasum are those of the archive bytes, as a packument carries them.
 */
export interface TestSwapPublished {
	readonly name: string
	readonly version: string
	readonly dependencies: Readonly<Record<string, string>>
	readonly peers?: Readonly<Record<string, unknown>>
	readonly archive: Uint8Array
	readonly integrity: string
	readonly shasum: string
}

/** Describes the running swap fixture registry. */
export interface TestSwapRegistryInterface {
	readonly url: string
	destroy(): Promise<void>
}

/**
 * Renders a package manifest as every Orkestrel manifest is written.
 *
 * @param manifest - The manifest record.
 * @returns Tab-indented JSON with a trailing newline.
 */
export function renderPackageManifest(manifest: Readonly<Record<string, unknown>>): string {
	return `${JSON.stringify(manifest, null, '\t')}\n`
}

/**
 * Builds the npm environment that keeps every swap fixture install inside the scratch root.
 *
 * @param root - The scratch root that receives the cache and config paths.
 * @param registry - The loopback registry URL {@link createSwapRegistry} returned. Default: none,
 * which keeps npm offline.
 * @returns The `npm_config_*` variables: the registry or offline mode, a scratch cache, and scratch
 * user and global config paths, so no read reaches the public registry.
 */
export function buildSwapEnvironment(
	root: string,
	registry?: string,
): Readonly<Record<string, string>> {
	return {
		...(registry === undefined
			? { npm_config_offline: 'true' }
			: { npm_config_registry: registry }),
		npm_config_install_links: 'false',
		npm_config_cache: join(root, 'npm-cache'),
		npm_config_userconfig: join(root, 'npmrc'),
		npm_config_globalconfig: join(root, 'globalrc'),
		npm_config_update_notifier: 'false',
		npm_config_audit: 'false',
		npm_config_fund: 'false',
	}
}

/**
 * Writes one swap fixture package directory with a built `dist/index.js`.
 *
 * @param root - The scratch root.
 * @param directory - The package directory name, which also names the package
 * `@orkestrel/swapfix-<directory>`.
 * @param fields - The manifest fields that follow the name, version, `files` list, and module type,
 * in the order oxfmt sorts them.
 * @returns The package directory.
 */
export function writeSwapPackage(
	root: string,
	directory: string,
	fields: Readonly<Record<string, unknown>>,
): string {
	const path = join(root, directory)
	mkdirSync(join(path, 'dist'), { recursive: true })
	writeFileSync(
		join(path, 'package.json'),
		renderPackageManifest({
			name: `@orkestrel/swapfix-${directory}`,
			version: '1.0.0',
			files: ['dist'],
			type: 'module',
			...fields,
		}),
	)
	writeFileSync(join(path, 'dist', 'index.js'), `export const name = '${directory}'\n`)
	return path
}

/**
 * Writes one swap fixture source whose `build` script copies `src.js` to `dist/index.js`.
 *
 * @param root - The scratch root.
 * @param directory - The source directory name.
 * @param fields - The manifest fields that follow the `build` script, such as `dependencies`.
 * Default: none.
 * @returns The source directory.
 */
export function writeSwapSource(
	root: string,
	directory: string,
	fields: Readonly<Record<string, unknown>> = {},
): string {
	const path = writeSwapPackage(root, directory, {
		scripts: { build: 'node build.js' },
		...fields,
	})
	writeFileSync(
		join(path, 'build.js'),
		"import { copyFileSync, mkdirSync } from 'node:fs'\nmkdirSync('dist', { recursive: true })\ncopyFileSync('src.js', 'dist/index.js')\n",
	)
	writeFileSync(join(path, 'src.js'), `export const name = '${directory}'\n`)
	return path
}

/**
 * Writes the swap fixture under a scratch root.
 *
 * @param root - The scratch root.
 * @returns The fixture's directories.
 */
export function writeSwapFixture(root: string): TestSwapFixture {
	return {
		root,
		alpha: writeSwapSource(root, 'alpha', {
			dependencies: { '@orkestrel/swapfix-beta': SWAP_RANGE },
		}),
		beta: writeSwapSource(root, 'beta'),
		gamma: writeSwapSource(root, 'gamma'),
		consumer: writeSwapPackage(root, 'consumer', {
			dependencies: { '@orkestrel/swapfix-alpha': SWAP_RANGE },
			devDependencies: { '@orkestrel/swapfix-gamma': SWAP_RANGE },
			engines: { node: '>=24' },
		}),
	}
}

/**
 * Builds the packument the swap fixture registry serves for one package name.
 *
 * @param published - Every version the registry serves, of any package.
 * @param name - The package name the packument describes.
 * @param base - The origin the archive URLs address, such as `http://127.0.0.1:4873`.
 * @returns The packument record, or undefined when the registry serves no version of the name.
 */
export function buildSwapPackument(
	published: readonly TestSwapPublished[],
	name: string,
	base: string,
): Readonly<Record<string, unknown>> | undefined {
	const versions = published.filter((candidate) => candidate.name === name)
	const latest = versions.at(-1)
	if (latest === undefined) return undefined
	return {
		name,
		'dist-tags': { latest: latest.version },
		versions: Object.fromEntries(
			versions.map((version) => [
				version.version,
				{
					name,
					version: version.version,
					dependencies: version.dependencies,
					...version.peers,
					dist: {
						tarball: `${base}/${name}/-/${name.split('/').at(-1) ?? name}-${version.version}.tgz`,
						integrity: version.integrity,
						shasum: version.shasum,
					},
				},
			]),
		),
	}
}

/**
 * Answers one request the swap fixture registry receives.
 *
 * Serves each package's packument at its escaped name and each archive at the standard
 * `/<name>/-/<file>.tgz` path, and answers every other read 404.
 *
 * @param published - Every version the registry serves.
 * @param request - The request to answer.
 * @param response - The response to write.
 */
export function answerSwapRegistry(
	published: readonly TestSwapPublished[],
	request: IncomingMessage,
	response: ServerResponse,
): void {
	const path = decodeURIComponent(request.url ?? '').slice(1)
	const base = `http://${request.headers.host ?? '127.0.0.1'}`
	const archive = published.find(
		(candidate) =>
			path ===
			`${candidate.name}/-/${candidate.name.split('/').at(-1) ?? ''}-${candidate.version}.tgz`,
	)
	if (archive !== undefined) {
		response.writeHead(200, { 'content-type': 'application/octet-stream' })
		response.end(archive.archive)
		return
	}
	const packument = buildSwapPackument(published, path, base)
	response.writeHead(packument === undefined ? 404 : 200, { 'content-type': 'application/json' })
	response.end(JSON.stringify(packument ?? { error: 'Not found' }))
}

/**
 * Starts the swap fixture registry on an ephemeral loopback port.
 *
 * Packs each package directory with `npm pack` and serves the archives it wrote, so an install
 * resolves a registry range and fetches a registry archive without reaching beyond the loopback
 * interface.
 *
 * @param root - The scratch root that receives the archives and the npm cache.
 * @param directories - The package directories to publish, each at the name and version its
 * manifest declares.
 * @returns The running registry, which the caller destroys in a `finally`.
 * @throws Thrown when a pack exits nonzero or prints no archive name.
 */
export async function createSwapRegistry(
	root: string,
	directories: readonly string[],
): Promise<TestSwapRegistryInterface> {
	const archives = join(root, 'registry')
	mkdirSync(archives, { recursive: true })
	const published = await Promise.all(
		directories.map(async (directory): Promise<TestSwapPublished> => {
			const packed = await spawnNpm(
				['pack', '--ignore-scripts', '--json', '--pack-destination', archives],
				{ workspace: directory, environment: buildSwapEnvironment(root) },
			)
			const report: unknown = parseJSON(packed.stdout)
			// npm 11 prints an array and npm 12 an object keyed by package name.
			const entry: unknown = isArray(report)
				? report[0]
				: isRecord(report)
					? Object.values(report)[0]
					: undefined
			if (packed.code !== 0 || !isRecord(entry) || !isString(entry.filename)) {
				throw new Error(`The swap fixture pack in ${directory} failed: ${packed.stderr}`)
			}
			const archive = readFileSync(join(archives, entry.filename))
			const manifest = readInstalledRecord(directory)
			return {
				name: String(manifest.name),
				version: String(manifest.version),
				dependencies: isRecord(manifest.dependencies)
					? Object.fromEntries(
							Object.entries(manifest.dependencies).map(([name, range]) => [name, String(range)]),
						)
					: {},
				archive,
				peers: Object.fromEntries(
					['peerDependencies', 'peerDependenciesMeta'].flatMap((field) =>
						isRecord(manifest[field]) ? [[field, manifest[field]]] : [],
					),
				),
				integrity: `sha512-${createHash('sha512').update(archive).digest('base64')}`,
				shasum: createHash('sha1').update(archive).digest('hex'),
			}
		}),
	)
	const loopback = await createLoopback(
		createServer((request, response) => {
			request.resume()
			request.on('end', () => {
				answerSwapRegistry(published, request, response)
			})
		}),
	)
	return { url: `${loopback.url}/`, destroy: loopback.destroy }
}

/**
 * Lists each command line the swap script refuses as a usage error, with the message it names.
 *
 * @param fixture - The swap fixture the command lines name.
 * @param empty - A directory that holds no package manifest.
 * @returns Each command line and a fragment of its refusal, in the order the script checks them.
 */
export function buildSwapRefusals(
	fixture: TestSwapFixture,
	empty: string,
): ReadonlyArray<readonly [readonly string[], string]> {
	const consumer = ['--consumer', fixture.consumer]
	return [
		[[], 'Give one of --pin, --restore, and --status'],
		[['--pin', '--status', ...consumer], 'Give one mode, not --pin and --status'],
		[['--status', ...consumer, '--package', 'x'], '--status does not read --package'],
		[['--status', '--consumer'], "'--consumer"],
		[['--status'], '--consumer DIR is required'],
		[['--pin', ...consumer], '--pin takes at least one --source DIR'],
		[
			['--pin', ...consumer, '--source', fixture.beta, '--no-build'],
			'@orkestrel/swapfix-beta is declared by no dependencies field and named by no --override',
		],
		[
			[
				'--pin',
				...consumer,
				'--source',
				fixture.alpha,
				'--override',
				'@orkestrel/swapfix-delta',
				'--no-build',
			],
			'override @orkestrel/swapfix-delta is declared by the consumer and built by no --source',
		],
		[
			['--pin', ...consumer, '--source', fixture.alpha, '--source', fixture.alpha, '--no-build'],
			'@orkestrel/swapfix-alpha is named by more than one --source',
		],
		[['--pin', ...consumer, '--source', empty, '--no-build'], 'No package name and version in'],
		[['--restore', ...consumer], 'The ledger records no pin to restore'],
		[
			['--restore', ...consumer, '--package', '@orkestrel/swapfix-alpha'],
			'The ledger records no pin for @orkestrel/swapfix-alpha',
		],
		[['--status', '--consumer', empty], 'has no readable package.json'],
	]
}

/**
 * Describes one swap session: the fixture, the registry that serves it, and the npm environment
 * that reads that registry.
 */
export interface TestSwapSession {
	readonly scratch: ScratchInterface
	readonly fixture: TestSwapFixture
	readonly registry: TestSwapRegistryInterface
	readonly environment: Readonly<Record<string, string>>
	destroy(): Promise<void>
}

/**
 * Writes the swap fixture under a new scratch directory and publishes it to a loopback registry.
 *
 * @param prefix - The scratch directory's name prefix.
 * @param extras - Writes further package directories under the scratch root and returns them, to
 * publish beside the fixture's `alpha`, `beta`, `gamma`, and `consumer`. Default: none.
 * @returns The session, which the caller destroys in a `finally`.
 * @remarks
 * The registry shares the caller's event loop, so a script that reads it runs through
 * `spawnSkillScript`: the synchronous runner blocks the loop and the install behind it never
 * receives an answer.
 */
export async function createSwapSession(
	prefix: string,
	extras?: (root: string) => readonly string[],
): Promise<TestSwapSession> {
	const scratch = createScratch({ prefix })
	try {
		const fixture = writeSwapFixture(scratch.path)
		const registry = await createSwapRegistry(scratch.path, [
			fixture.alpha,
			fixture.beta,
			fixture.gamma,
			fixture.consumer,
			...(extras?.(scratch.path) ?? []),
		])
		return {
			scratch,
			fixture,
			registry,
			environment: buildSwapEnvironment(scratch.path, registry.url),
			destroy: async () => {
				await registry.destroy()
				scratch.destroy()
			},
		}
	} catch (error) {
		scratch.destroy()
		throw error
	}
}

/**
 * Copies a swap session's scratch tree and aims a session at the copy and the template's registry.
 *
 * @param template - The session to copy; the copy never destroys it or its registry.
 * @param prefix - The copy's scratch name prefix.
 * @returns A session whose paths sit under the copy and whose `registry` is the template's.
 * @throws Thrown when the copied tree names the template's path.
 * @remarks
 * The copy skips `npm-cache`: the cache index names the template path, and each copy starts a fresh cache under its own `npm_config_cache`.
 */
export function copySwapSession(template: TestSwapSession, prefix: string): TestSwapSession {
	const copy = copyScratch(template.scratch.path, { prefix }, ['npm-cache'])
	const root = template.scratch.path
	return {
		scratch: copy,
		fixture: {
			root: copy.path,
			alpha: join(copy.path, relativePath(root, template.fixture.alpha)),
			beta: join(copy.path, relativePath(root, template.fixture.beta)),
			gamma: join(copy.path, relativePath(root, template.fixture.gamma)),
			consumer: join(copy.path, relativePath(root, template.fixture.consumer)),
		},
		registry: template.registry,
		environment: {
			...template.environment,
			...buildSwapEnvironment(copy.path, template.registry.url),
		},
		destroy: async () => copy.destroy(),
	}
}

/**
 * Lists a dependency field and a local spec the swap script must refuse to pack, one pair per form.
 *
 * @returns Each manifest field and a spec that npm resolves on the packing host instead of from a
 * registry: a `file:` or `link:` prefix, a path start (`.`, `~/`, `/`, `\`, or a drive letter), or
 * an archive name ending in `.tgz`, `.tar.gz`, or `.tar` that carries no protocol and is not a
 * `user/repo` shorthand.
 */
export function buildSwapLocalSpecs(): ReadonlyArray<readonly [string, string]> {
	return [
		['dependencies', 'file:../other'],
		['dependencies', 'file:tmp/tarballs/missing.tgz'],
		['devDependencies', 'link:../other'],
		['peerDependencies', './other'],
		['optionalDependencies', '../other'],
		['dependencies', '/srv/other'],
		['devDependencies', 'C:/other'],
		['overrides', 'file:../other'],
		['dependencies', 'tmp/tarballs/missing.tgz'],
		['devDependencies', 'missing.tgz'],
		['optionalDependencies', 'vendor/archives/pack.tar.gz'],
		['peerDependencies', 'archive.tar'],
		['dependencies', 'Pack.TGZ'],
		['dependencies', '~/other'],
		['devDependencies', '\\srv\\other'],
		['optionalDependencies', '.hidden'],
		['dependencies', 'C:\\other'],
		['devDependencies', 'D:other'],
		['overrides', 'tmp/tarballs/missing.tgz'],
	]
}

/**
 * Lists a dependency spec the swap script must accept in a packed manifest, one pair per form.
 *
 * @returns Each manifest field and a spec that npm resolves from a registry, a hosted repository, or
 * a remote archive: a range, a version, a dist-tag, an `npm:` alias, a `user/repo` shorthand
 * (whatever it ends in), a `github:` or `git+` repository, or a URL.
 */
export function buildSwapRemoteSpecs(): ReadonlyArray<readonly [string, string]> {
	return [
		['dependencies', '^1.0.0'],
		['dependencies', '*'],
		['devDependencies', 'latest'],
		['peerDependencies', 'npm:other@^1.0.0'],
		['optionalDependencies', 'github:orkestrel/other'],
		['dependencies', 'https://registry.invalid/other/-/other-1.0.0.tgz'],
		['dependencies', '1.0.0'],
		['devDependencies', '>=1.0.0 <2.0.0'],
		['peerDependencies', '~1.2.3'],
		['optionalDependencies', '1.x'],
		['dependencies', 'next'],
		['dependencies', 'orkestrel/other'],
		['devDependencies', 'orkestrel/other.tgz'],
		['dependencies', 'orkestrel/other#semver:^1.0.0'],
		['optionalDependencies', 'git+https://example.invalid/other.git'],
		['peerDependencies', 'git+ssh://git@example.invalid/other.git#v1'],
		['overrides', 'npm:@orkestrel/other@^1.0.0'],
	]
}

/**
 * Lists a ledger key the swap script's restore must refuse as a package name.
 *
 * @param root - The directory that holds the consumer, whose `closure-sentinel` sibling an escaping
 * key would reach.
 * @returns Each key that climbs out of `node_modules`, or is an absolute or drive path, a bare
 * scope, an empty name, or otherwise not an optional `@scope/` and a name.
 */
export function buildSwapInvalidNames(root: string): readonly string[] {
	const sentinel = join(root, 'consumer', 'closure-sentinel').split('\\').join('/')
	return [
		'../closure-sentinel',
		'../../consumer/closure-sentinel',
		'@orkestrel/../../closure-sentinel',
		'..\\closure-sentinel',
		sentinel,
		'/closure-sentinel',
		'C:/closure-sentinel',
		'C:\\closure-sentinel',
		'..',
		'.hidden',
		'_private',
		'@orkestrel',
		'@orkestrel/',
		'a/b',
		'a//b',
		'Spaced Name',
		'',
	]
}

/**
 * Lists a ledger key the swap script's restore must accept as a package name.
 *
 * @returns Scoped and unscoped names with dashes, dots, digits, and capitals.
 */
export function buildSwapValidNames(): readonly string[] {
	return ['left-pad', '@orkestrel/other.js', 'Base64', '@scope-1/pkg_2', 'a.b']
}

/**
 * Adds one row to the packages or overrides block of a swap ledger's text.
 *
 * @param text - The ledger file's text.
 * @param block - The ledger block that receives the row.
 * @param name - The key of the added row.
 * @param row - The row the key names.
 * @returns The ledger text, tab-indented with a trailing newline, holding the row beside the others.
 * @throws Thrown when the text is not a ledger record or holds no such block.
 */
export function appendSwapLedgerRow(
	text: string,
	block: 'packages' | 'overrides',
	name: string,
	row: Readonly<Record<string, unknown>>,
): string {
	const ledger = parseJSON(text)
	const rows = isRecord(ledger) ? ledger[block] : undefined
	if (!isRecord(ledger) || !isRecord(rows))
		throw new Error(`The swap ledger holds no ${block} block`)
	return renderPackageManifest({ ...ledger, [block]: { ...rows, [name]: row } })
}

/**
 * Makes a manifest refuse the replacement the swap script writes, and reports whether it does.
 *
 * @param manifest - The manifest path.
 * @returns True if a temporary file renamed onto the manifest then fails; false otherwise.
 *
 * @remarks
 * The lock is platform-defined. A read-only target refuses a rename onto it on Windows
 * (`EPERM`), and a read-only directory refuses a temporary file beside the target on POSIX; a
 * privileged POSIX user passes both, so the report is probed rather than assumed.
 */
export function lockManifest(manifest: string): boolean {
	chmodSync(manifest, 0o444)
	chmodSync(dirname(manifest), 0o555)
	const temporary = `${manifest}.lock.tmp`
	try {
		writeFileSync(temporary, readFileSync(manifest))
		renameSync(temporary, manifest)
		return false
	} catch {
		return true
	}
}

/**
 * Restores the write access {@link lockManifest} removed, so a scratch directory can be removed.
 *
 * @param manifest - The manifest path.
 * @returns Nothing.
 */
export function unlockManifest(manifest: string): void {
	chmodSync(dirname(manifest), 0o755)
	chmodSync(manifest, 0o644)
	rmSync(`${manifest}.lock.tmp`, { force: true })
}

/**
 * Probes whether {@link lockManifest} refuses a replacement on this host.
 *
 * @returns True if a locked manifest refuses a replacement; false on a host that lets it through.
 */
export function probeManifestLock(): boolean {
	const scratch = createScratch({ prefix: 'orkestrel-swap-lock-' })
	try {
		const manifest = scratch.write('probe/package.json', '{}\n')
		const locked = lockManifest(manifest)
		unlockManifest(manifest)
		return locked
	} finally {
		scratch.destroy()
	}
}

/**
 * Installs one swap fixture package directory against the session registry, as its baseline before
 * a pin.
 *
 * @param directory - The package directory to install.
 * @param environment - The npm environment {@link buildSwapEnvironment} built.
 * @returns Nothing.
 * @throws Thrown when the install exits nonzero, with its standard error.
 */
export async function installSwapFixture(
	directory: string,
	environment: Readonly<Record<string, string>>,
): Promise<void> {
	const installed = await spawnNpm(['install', '--ignore-scripts', '--no-audit', '--no-fund'], {
		workspace: directory,
		environment,
	})
	if (installed.code !== 0) {
		throw new Error(`The swap fixture install in ${directory} failed: ${installed.stderr}`)
	}
}

/**
 * Reads one package row of a consumer's swap ledger.
 *
 * @param consumer - The consumer directory.
 * @param name - The package name.
 * @returns The ledger row.
 * @throws Thrown when the ledger is absent or malformed or records no row for the package.
 */
export function readSwapEntry(consumer: string, name: string): Readonly<Record<string, unknown>> {
	const ledger = parseJSON(readFileSync(join(consumer, 'tmp', 'tarballs', 'pins.json'), 'utf8'))
	const packages = isRecord(ledger) ? ledger.packages : undefined
	const entry = isRecord(packages) ? packages[name] : undefined
	if (!isRecord(entry)) throw new Error(`The swap ledger in ${consumer} records no row for ${name}`)
	return entry
}

/**
 * Checks one file with this checkout's formatter and configuration, writing nothing.
 *
 * @param path - The file to check.
 * @returns The formatter's exit code: 0 when the file is formatted, nonzero otherwise.
 */
export function checkFormat(path: string): number | null {
	const directory = locatePackage(WORKSPACE_ROOT, 'oxfmt')
	const bin = readInstalledRecord(directory).bin
	const entry = isRecord(bin) ? bin.oxfmt : undefined
	if (!isString(entry)) throw new Error('The installed oxfmt declares no oxfmt bin entry')
	return spawnSync(
		process.execPath,
		[join(directory, entry), '--config', join(WORKSPACE_ROOT, '.oxfmtrc.json'), '--check', path],
		{ cwd: WORKSPACE_ROOT, encoding: 'utf8', windowsHide: true },
	).status
}

/** Describes an installed exact-peer wave fixture and its loopback registry. */
export interface TestWaveSession {
	readonly scratch: ScratchInterface
	readonly target: string
	readonly registry: TestSwapRegistryInterface
	readonly environment: Readonly<Record<string, string>>
	destroy(): Promise<void>
}

/** Holds the identity inherited by wave fixture commits. */
export const WAVE_IDENTITY: Readonly<Record<string, string>> = Object.freeze({
	GIT_AUTHOR_NAME: 'Wave Fixture',
	GIT_AUTHOR_EMAIL: 'wave@orkestrel.invalid',
	GIT_COMMITTER_NAME: 'Wave Fixture',
	GIT_COMMITTER_EMAIL: 'wave@orkestrel.invalid',
	GIT_CONFIG_COUNT: '1',
	GIT_CONFIG_KEY_0: 'commit.gpgsign',
	GIT_CONFIG_VALUE_0: 'false',
})

/**
 * Creates the locked peer cluster whose probe re-pin npm refuses with ERESOLVE.
 *
 * @remarks
 * The registry also serves `pp` at 1.0.0 and 1.0.1, which the consumer does not install and the
 * audit stub names in no reading, so a peer on it is peer-only.
 *
 * @param prefix - The owned scratch allocation prefix.
 * @returns The committed consumer and its registry lifetime.
 * @throws Thrown when the baseline install fails.
 */
export async function createWaveSession(prefix: string): Promise<TestWaveSession> {
	mkdirSync(join(WORKSPACE_ROOT, 'tmp', 'units'), { recursive: true })
	const scratch = createScratch({ parent: join(WORKSPACE_ROOT, 'tmp', 'units'), prefix })
	try {
		const directories = ['1.0.0', '1.0.1'].flatMap((version) =>
			['vt', 'bp', 'br', 'pr', 'pp'].map((name) =>
				writeSwapPackage(scratch.path, `${name}-${version}`, {
					name,
					version,
					...(name === 'vt'
						? {
								peerDependencies: { bp: version },
								peerDependenciesMeta: { bp: { optional: true } },
							}
						: {}),
					...(name === 'bp'
						? { peerDependencies: { vt: version }, dependencies: { br: version } }
						: {}),
					...(name === 'br' ? { peerDependencies: { vt: version } } : {}),
					...(name === 'pr'
						? {
								peerDependencies: { vt: `^${version}` },
								peerDependenciesMeta: { vt: { optional: true } },
							}
						: {}),
				}),
			),
		)
		const scaffold = writeSwapPackage(scratch.path, 'scaffold', { name: '@orkestrel/scaffold' })
		scratch.write(
			'scaffold/dist/bin/main.js',
			[
				"import { appendFileSync } from 'node:fs'",
				"appendFileSync('tmp/calls.txt', process.argv.slice(2).join(' ') + '\\n')",
				`console.log(JSON.stringify({ releases: [{ name: 'pr', range: '^1.0.0', latest: '1.0.1' }] }))`,
			].join('\n'),
		)
		const registry = await createSwapRegistry(scratch.path, [...directories, scaffold])
		try {
			const target = scratch.ensure('consumer')
			const environment = { ...buildSwapEnvironment(scratch.path, registry.url), ...WAVE_IDENTITY }
			scratch.write('consumer/.gitignore', 'tmp/\nnode_modules/\n')
			scratch.write(
				'consumer/package.json',
				renderPackageManifest({
					name: '@fixture/wave',
					version: '1.0.0',
					devDependencies: {
						'@orkestrel/scaffold': '1.0.0',
						vt: '1.0.0',
						bp: '1.0.0',
						pr: '1.0.0',
					},
				}),
			)
			const installed = await spawnNpm(['install', '--ignore-scripts'], {
				workspace: target,
				environment,
			})
			if (installed.code !== 0) throw new Error(`Wave baseline failed: ${installed.stderr}`)
			const manifest = {
				name: '@fixture/wave',
				version: '1.0.0',
				devDependencies: {
					'@orkestrel/scaffold': '1.0.0',
					vt: '^1.0.0',
					bp: '^1.0.0',
					pr: '^1.0.0',
				},
			}
			scratch.write('consumer/package.json', renderPackageManifest(manifest))
			const lock: unknown = parseJSON(scratch.read('consumer/package-lock.json') ?? '')
			if (!isRecord(lock) || !isRecord(lock.packages) || !isRecord(lock.packages['']))
				throw new Error('Wave lock root absent')
			scratch.write(
				'consumer/package-lock.json',
				renderPackageManifest({
					...lock,
					packages: {
						...lock.packages,
						'': { ...lock.packages[''], devDependencies: manifest.devDependencies },
					},
				}),
			)
			scratch.ensure('consumer/tmp')
			createRepository(target)
			trackFiles(target)
			commitFiles(target)
			return {
				scratch,
				target,
				registry,
				environment,
				destroy: async () => {
					await registry.destroy()
					scratch.destroy()
				},
			}
		} catch (error) {
			await registry.destroy()
			throw error
		}
	} catch (error) {
		scratch.destroy()
		throw error
	}
}

/**
 * Copies a wave session's scratch tree and aims a session at the copy and the template's registry.
 *
 * @param template - The session to copy; the copy never destroys it or its registry.
 * @param prefix - The copy's scratch name prefix.
 * @returns A session whose paths sit under the copy and whose `registry` is the template's.
 * @throws Thrown when the copied tree names the template's path.
 * @remarks
 * The copy skips `npm-cache`: the cache index names the template path, and each copy starts a fresh cache under its own `npm_config_cache`.
 */
export function copyWaveSession(template: TestWaveSession, prefix: string): TestWaveSession {
	const parent = join(WORKSPACE_ROOT, 'tmp', 'units')
	mkdirSync(parent, { recursive: true })
	const copy = copyScratch(template.scratch.path, { parent, prefix }, ['npm-cache'])
	return {
		scratch: copy,
		target: join(copy.path, relativePath(template.scratch.path, template.target)),
		registry: template.registry,
		environment: {
			...template.environment,
			...buildSwapEnvironment(copy.path, template.registry.url),
		},
		destroy: async () => copy.destroy(),
	}
}

/** Describes a generated core workspace and its isolated child environment. */
export interface TestWaveFixture {
	readonly scratch: ScratchInterface
	readonly target: string
	readonly environment: Readonly<Record<string, string>>
}

/** Describes a generated overwrite target and the lifetime of its upstream protocol fixture. */
export interface TestWaveOverwrite extends TestWaveFixture {
	destroy(): Promise<void>
}

/**
 * Generates a core workspace with this checkout's built executable and commits its baseline.
 *
 * @param prefix - The owned scratch allocation prefix.
 * @returns The generated workspace with the actual scaffold checkout linked as its installed host.
 * @throws Thrown when generation fails.
 */
export function createWaveWorkspace(prefix: string): TestWaveFixture {
	const scratch = createScratch({ prefix })
	try {
		const environment = { ...buildSwapEnvironment(join(scratch.path, 'tmp')), ...WAVE_IDENTITY }
		const generated = runSkillScript(
			'dist/bin/main.js',
			['new', 'record', '--src', 'core', '--offline', '--target', scratch.path, '--json'],
			{ env: environment },
		)
		if (generated.status !== 0)
			throw new Error(`Wave generation failed: ${generated.stdout}${generated.stderr}`)
		scratch.ensure('node_modules/@orkestrel')
		scratch.link('node_modules/@orkestrel/scaffold', WORKSPACE_ROOT)
		createRepository(scratch.path)
		trackFiles(scratch.path)
		commitFiles(scratch.path)
		return { scratch, target: scratch.path, environment }
	} catch (error) {
		scratch.destroy()
		throw error
	}
}

/**
 * Creates a generated repository whose real scaffold overwrite repairs and removes tracked files.
 *
 * @param prefix - The scratch allocation prefix.
 * @returns The fixture with loopback registry and repository endpoints and an owned cleanup method.
 * @throws Thrown when generation or upstream fixture setup fails.
 */
export async function createWaveRecorder(prefix: string): Promise<TestWaveOverwrite> {
	const fixture = createWaveWorkspace(prefix)
	try {
		const { scratch, target } = fixture
		const manifest = readInstalledRecord(target)
		const dependencies = ['dependencies', 'devDependencies'].flatMap((field) =>
			isRecord(manifest[field]) ? Object.entries(manifest[field]) : [],
		)
		const server = await createUpstreamServer({
			...buildInstalledHostReplies(readHostFloor(join(WORKSPACE_ROOT, 'dist', 'host'))),
			'/-/org/orkestrel/package': {
				status: 200,
				body: buildOrganization(
					dependencies.map(([name]) => name).filter((name) => name.startsWith('@orkestrel/')),
				),
			},
			...Object.fromEntries(
				dependencies.map(([name, range]) => {
					if (!isString(range)) throw new Error(`No registry range for ${name}`)
					return [
						`/${name.replace('/', '%2F')}`,
						{ status: 200, body: buildPackument(range.replace(/^\^/u, '')) },
					]
				}),
			),
			...Object.fromEntries(
				dependencies
					.filter(([name]) => name.startsWith('@orkestrel/'))
					.map(([name]) => {
						const short = name.slice('@orkestrel/'.length)
						return [
							`/orkestrel/${short}/refs/heads/main/guides/${short}.md`,
							{
								status: 200,
								body: readFileSync(join(WORKSPACE_ROOT, 'guides', `${short}.md`), 'utf8'),
								type: 'text/plain',
							},
						]
					}),
			),
		})
		try {
			const environment = {
				...fixture.environment,
				ORKESTREL_SCAFFOLD_REGISTRY: server.base,
				ORKESTREL_SCAFFOLD_REPOSITORY: server.base,
			}
			const catalog = await spawnSkillScript(
				'dist/bin/main.js',
				['catalog', '--target', target, '--json'],
				{ env: environment },
			)
			if (catalog.status !== 0)
				throw new Error(
					`Wave catalog failed: ${JSON.stringify({ status: catalog.status, error: catalog.json?.error, note: catalog.json?.note, membership: catalog.json?.membership })} ${catalog.stderr}`,
				)
			scratch.write('.editorconfig', 'stale\n')
			scratch.write('.claude/rules/removed.md', 'superseded instructions\n')
			trackFiles(target)
			commitFiles(target)
			return {
				...fixture,
				environment,
				destroy: async () => {
					await server.destroy()
					scratch.destroy()
				},
			}
		} catch (error) {
			await server.destroy()
			throw error
		}
	} catch (error) {
		fixture.scratch.destroy()
		throw error
	}
}

/**
 * Copies a wave workspace's scratch tree and aims the copy's cache at itself.
 *
 * @param template - The workspace or recorder to copy; the copy never destroys it.
 * @param prefix - The copy's scratch name prefix.
 * @returns A fixture whose scratch and target sit under the copy, whose npm cache, user config, and global config paths point into the copy's `tmp` directory, whose npm offline switch is on, and whose other environment keys are the template's.
 * @throws Thrown when the copied tree names the template's path.
 * @remarks
 * The copy skips `tmp/npm-cache`: the cache index names the template path, and each copy starts a fresh cache and its own npm config files under its own `tmp` directory. A recorder's copy shares the recorder's loopback server through the copied `ORKESTREL_*` keys, and the recorder's `destroy` still owns that server.
 */
export function copyWaveWorkspace(template: TestWaveFixture, prefix: string): TestWaveFixture {
	const copy = copyScratch(template.scratch.path, { prefix }, ['tmp/npm-cache'])
	return {
		scratch: copy,
		target: join(copy.path, relativePath(template.scratch.path, template.target)),
		environment: {
			...template.environment,
			...buildSwapEnvironment(join(copy.path, 'tmp')),
		},
	}
}

/** Lists each declared range, served version, and the satisfaction the wave script must compute. */
export const WAVE_SATISFACTION_CASES: ReadonlyArray<
	readonly [range: string, version: string, satisfied: boolean | undefined]
> = Object.freeze([
	['1.2.3', '1.2.3', true],
	['1.2.3', '1.2.4', false],
	['1.2.3', '1.2.2', false],
	['^0.0.23', '0.0.23', true],
	['^0.0.23', '0.0.24', false],
	['^0.0.23', '0.0.22', false],
	['^0.2.3', '0.2.3', true],
	['^0.2.3', '0.2.9', true],
	['^0.2.3', '0.3.0', false],
	['^0.2.3', '0.2.2', false],
	['^8.3.7', '8.3.8', true],
	['^8.3.7', '8.99.0', true],
	['^8.3.7', '9.0.0', false],
	['^8.3.7', '8.3.6', false],
	['~4.1.11', '4.1.12', true],
	['~4.1.11', '4.2.0', false],
	['~0.0.3', '0.0.9', true],
	['~0.0.3', '0.1.0', false],
	['^4.1.11 || ^5.0.5', '4.1.12', true],
	['^4.1.11 || ^5.0.5', '5.0.4', false],
	['^4.1.11||^5.0.5', '5.1.0', true],
	['4.1.11 || ^5.0.5', '4.1.12', false],
	['*', '1.0.0', undefined],
	['^8', '8.3.8', undefined],
	['>=8.0.0', '8.3.8', undefined],
	['^8.3.7 || ', '8.3.8', undefined],
	['v1.2.3', '1.2.3', undefined],
	['', '1.0.0', undefined],
	['^8.3.7', '8.3.8-beta.1', undefined],
	['^8.3.7', 'latest', undefined],
])

/** Lists the regeneration refusals and the reason each fixture must report. */
export const WAVE_REFUSALS: ReadonlyArray<readonly [string, string]> = Object.freeze([
	['link', 'node_modules is a link'],
	['untracked', 'package-lock.json is untracked'],
	['dirty', 'package-lock.json carries uncommitted changes'],
	['local', 'local dependency specs: overrides.unused'],
	['workspaces', 'the manifest declares workspaces'],
	['ignored', 'tmp/ is not git-ignored'],
	['nested', 'the target is not the root of its work tree'],
])

/** Lists whether a completion-journal collision follows restoration. */
export const WAVE_JOURNAL_FAILURES: readonly boolean[] = Object.freeze([false, true])

/** Lists the steps the publish wave runs for each package, in order. */
export const WAVE_STEPS: readonly string[] = Object.freeze([
	'pin',
	'commit',
	'overwrite',
	'verify',
	'install',
	'pins',
	'format',
	'record',
	'gates',
	'compare',
])

/** Holds a Claude stream journal of an init event and a result event answering READY. */
export const RESULT_STREAM =
	'{"type":"system","subtype":"init","session_id":"s1"}\n{"type":"result","result":"READY","duration_ms":42}\n'

/**
 * Checks whether a process with the given id is still running.
 *
 * @param pid - The process id.
 * @returns True if a signal-zero probe reaches the process and the process table, where the host
 * publishes one, shows it in no {@link ENDED_STATES} state; false otherwise.
 *
 * @remarks
 * The probe signal reaches a zombie, a process that has exited and that no parent has reaped yet,
 * as it reaches a live one. A host whose first process reaps no orphan keeps every killed orphan as
 * such a zombie, so the process table decides between them where {@link readProcessState} reads it.
 */
export function isProcessRunning(pid: number): boolean {
	try {
		process.kill(pid, 0)
	} catch {
		return false
	}
	return !ENDED_STATES.includes(readProcessState(pid) ?? '')
}

/**
 * Reads the state a host's process table publishes for one process.
 *
 * @param pid - The process id.
 * @param table - The process table directory. Default: {@link PROCESS_TABLE}.
 * @returns The state letter, such as `R`, `S`, or `Z`, or undefined when the table publishes no
 * readable `stat` record for the process.
 *
 * @example
 * ```ts
 * readProcessState(process.pid) // 'R' on a host that publishes `/proc`, else undefined
 * ```
 */
export function readProcessState(pid: number, table = PROCESS_TABLE): string | undefined {
	try {
		const stat = readFileSync(join(table, String(pid), 'stat'), 'utf8')
		return /^\S/u.exec(stat.slice(stat.lastIndexOf(')') + 1).trimStart())?.[0]
	} catch {
		return undefined
	}
}

/**
 * Reads one member of every row of a JSON section a skill script printed.
 *
 * @param section - The section, which must be an array.
 * @param key - The member to read from each row.
 * @returns The members as text, in row order, an empty string for a row that is no record.
 * @throws Thrown when the section is not an array.
 */
export function readJsonColumn(section: unknown, key: string): readonly string[] {
	if (!isArray(section)) throw new Error('The output carries no such section')
	return section.map((row) => (isRecord(row) ? String(row[key]) : ''))
}

/**
 * Reads the text of every census row of a JSON map, across its terms, in order.
 *
 * @param section - The census section, which must be an array of term entries.
 * @returns Each row's text.
 * @throws Thrown when the section is not an array.
 */
export function readCensusTexts(section: unknown): readonly string[] {
	if (!isArray(section)) throw new Error('The output carries no census')
	return section.flatMap((entry) =>
		isRecord(entry) && isArray(entry.rows) ? readJsonColumn(entry.rows, 'text') : [],
	)
}

/** Holds the age in seconds of a launch file old enough for the sweep to delete. */
export const SWEEP_HOURS_AGO = 3 * 60 * 60

/** Holds the age in seconds of a launch file too recent for the sweep to delete. */
export const SWEEP_MINUTES_AGO = 10 * 60

/**
 * Describes the fixture registry that answers `whoami` and records every request it receives.
 */
export interface TestWhoamiInterface {
	readonly url: string
	readonly port: number
	readonly requests: readonly string[]
	destroy(): Promise<void>
}

/**
 * Answers one request the fixture registry receives.
 *
 * Answers `whoami` with the user it was given, or 401 when it was given none, refuses every upload
 * with 401 (the shape npm reads as an authentication refusal), and answers every other read 404.
 *
 * @param user - The user `whoami` reports, or undefined for none.
 * @param request - The request to answer.
 * @param response - The response to write.
 */
export function answerWhoami(
	user: string | undefined,
	request: IncomingMessage,
	response: ServerResponse,
): void {
	const whoami = request.url === '/-/whoami'
	if (whoami && user !== undefined) {
		response.writeHead(200, { 'content-type': 'application/json' })
		response.end(JSON.stringify({ username: user }))
		return
	}
	const refused = whoami || request.method === 'PUT'
	response.writeHead(refused ? 401 : 404, { 'content-type': 'application/json' })
	response.end(JSON.stringify({ error: refused ? 'Unauthorized' : 'Not found' }))
}

/**
 * Starts the fixture registry on an ephemeral loopback port.
 *
 * @param user - The user `whoami` reports, or undefined for none.
 * @returns The running registry with its recorded requests, which the caller destroys in a `finally`.
 */
export async function createWhoamiRegistry(user: string | undefined): Promise<TestWhoamiInterface> {
	const requests = createRecorder<readonly [string]>()
	const loopback = await createLoopback(
		createServer((request, response) => {
			requests.handler(`${request.method ?? ''} ${request.url ?? ''}`)
			request.resume()
			request.on('end', () => {
				answerWhoami(user, request, response)
			})
		}),
	)
	return {
		url: `${loopback.url}/`,
		port: loopback.port,
		get requests() {
			return requests.calls.map(([request]) => request)
		},
		destroy: loopback.destroy,
	}
}

/**
 * Builds the npm environment that routes every read to the fixture registry.
 *
 * npm reads the fixture registry and a scratch cache from the environment, which outranks every
 * config file npm launched this suite with, and the fixture token from a scratch user config, so no
 * real credential reaches the fixture and no case reaches the public registry.
 *
 * @param root - The scratch root that receives the cache and config files.
 * @param registry - The fixture registry the environment names.
 * @returns The `npm_config_*` variables.
 */
export function buildWhoamiEnvironment(
	root: string,
	registry: TestWhoamiInterface,
): Readonly<Record<string, string>> {
	const userconfig = join(root, `npmrc-${String(registry.port)}`)
	writeFileSync(
		userconfig,
		`//127.0.0.1:${String(registry.port)}/:_authToken=fixture-token\nupdate-notifier=false\n`,
	)
	return {
		npm_config_registry: registry.url,
		npm_config_cache: join(root, 'npm-cache'),
		npm_config_userconfig: userconfig,
		npm_config_globalconfig: join(root, 'globalrc'),
	}
}

/** Describes the fixture registry that accepts uploads and serves what it accepted. */
export interface TestPublishInterface extends TestWhoamiInterface {
	readonly uploads: readonly string[]
}

/**
 * Describes how the publish fixture registry serves what it accepted, per package name.
 *
 * @remarks
 * `delays` maps a name to the tarball reads that answer 404 before the first 200; a name it omits
 * answers 404 to every tarball read. `stalled` names the packages whose tarball request is never
 * answered. `lags` maps a name to the packument reads after its upload that answer 404 before the
 * packument lists the upload, as a registry that accepted an upload before its read serves it.
 */
export interface TestPublishOptions {
	readonly delays?: ReadonlyMap<string, number>
	readonly stalled?: ReadonlySet<string>
	readonly lags?: ReadonlyMap<string, number>
}

/** Describes what the publish fixture registry knows when it answers one request. */
export interface TestPublishContext {
	readonly user: string | undefined
	readonly refused: readonly string[]
	readonly published: Map<string, Readonly<Record<string, unknown>>>
	readonly options: TestPublishOptions
	readonly requests: readonly string[]
}

/**
 * Answers one request the publish fixture registry receives.
 *
 * Answers like {@link answerWhoami} except that a `PUT` from a session that answers `whoami` stores
 * the upload and answers 200 unless the package is on the refused list, which answers 403; a later
 * read of the stored name answers its packument once its lag has passed, so a confirm reads the
 * version after the upload. A `GET` or `HEAD` of the `dist.tarball` URL npm wrote into a stored
 * packument answers the uploaded tarball once its delay has passed, 404 before, and nothing at all
 * for a stalled name.
 *
 * @param context - The registry's user, refusals, stored uploads, options, and every request it
 * recorded, this one included.
 * @param request - The request to answer.
 * @param body - The request body.
 * @param response - The response to write.
 */
export function answerPublish(
	context: TestPublishContext,
	request: IncomingMessage,
	body: string,
	response: ServerResponse,
): void {
	const path = (request.url ?? '').split('?')[0] ?? ''
	const name = decodeURIComponent(path).slice(1)
	if (request.method === 'PUT' && context.user !== undefined) {
		const sent: unknown = parseJSON(body)
		const refusal = context.refused.includes(name) ? 403 : isRecord(sent) ? 200 : 400
		if (refusal === 200 && isRecord(sent)) {
			context.published.set(name, {
				name,
				'dist-tags': sent['dist-tags'],
				versions: sent.versions,
				attachments: sent['_attachments'],
			})
		}
		response.writeHead(refusal, { 'content-type': 'application/json' })
		response.end(JSON.stringify(refusal === 200 ? { success: true } : { error: 'Forbidden' }))
		return
	}
	const owner = [...context.published.values()].find(
		(stored) =>
			isRecord(stored.versions) &&
			Object.values(stored.versions).some(
				(entry) =>
					isRecord(entry) &&
					isRecord(entry.dist) &&
					typeof entry.dist.tarball === 'string' &&
					URL.parse(entry.dist.tarball)?.pathname === path,
			),
	)
	if (owner !== undefined && (request.method === 'GET' || request.method === 'HEAD')) {
		const owned = typeof owner.name === 'string' ? owner.name : ''
		if (context.options.stalled?.has(owned) === true) return
		const reads = context.requests.filter(
			(line) => line === `GET ${request.url ?? ''}` || line === `HEAD ${request.url ?? ''}`,
		).length
		const delay = context.options.delays?.get(owned)
		if (delay !== undefined && reads > delay) {
			const attachment = isRecord(owner.attachments)
				? Object.values(owner.attachments).find(isRecord)
				: undefined
			response.writeHead(200, { 'content-type': 'application/octet-stream' })
			response.end(
				typeof attachment?.data === 'string'
					? Buffer.from(attachment.data, 'base64')
					: Buffer.alloc(0),
			)
			return
		}
		answerWhoami(context.user, request, response)
		return
	}
	const lines = context.requests.map((line) => ({
		method: line.slice(0, line.indexOf(' ')),
		name: decodeURIComponent(line.slice(line.indexOf(' ') + 1).split('?')[0] ?? '').slice(1),
	}))
	const upload = lines.findLastIndex((line) => line.method === 'PUT' && line.name === name)
	const reads = lines
		.slice(upload + 1)
		.filter((line) => line.method === 'GET' && line.name === name).length
	const stored = context.published.get(name)
	if (
		request.method === 'GET' &&
		stored !== undefined &&
		reads > (context.options.lags?.get(name) ?? 0)
	) {
		response.writeHead(200, { 'content-type': 'application/json' })
		response.end(
			JSON.stringify({
				name: stored.name,
				'dist-tags': stored['dist-tags'],
				versions: stored.versions,
			}),
		)
		return
	}
	answerWhoami(context.user, request, response)
}

/**
 * Starts the publish fixture registry on an ephemeral loopback port.
 *
 * @param user - The user `whoami` reports, or undefined for none.
 * @param refused - The package names an upload of which the registry refuses. Default: none.
 * @param options - How the registry serves each accepted package's tarball and packument. Default:
 * every tarball read answers 404 and every packument lists its upload at once.
 * @returns The running registry with its recorded requests and the names it accepted, which the
 * caller destroys in a `finally`.
 */
export async function createPublishRegistry(
	user: string | undefined,
	refused: readonly string[] = [],
	options: TestPublishOptions = {},
): Promise<TestPublishInterface> {
	const requests = createRecorder<readonly [string]>()
	const published = new Map<string, Readonly<Record<string, unknown>>>()
	const loopback = await createLoopback(
		createServer((request, response) => {
			requests.handler(`${request.method ?? ''} ${request.url ?? ''}`)
			const chunks: Buffer[] = []
			request.on('data', (chunk: Buffer) => {
				chunks.push(chunk)
			})
			request.on('end', () => {
				answerPublish(
					{
						user,
						refused,
						published,
						options,
						requests: requests.calls.map(([line]) => line),
					},
					request,
					Buffer.concat(chunks).toString('utf8'),
					response,
				)
			})
		}),
	)
	return {
		url: `${loopback.url}/`,
		port: loopback.port,
		get requests() {
			return requests.calls.map(([request]) => request)
		},
		get uploads() {
			return [...published.keys()]
		},
		destroy: loopback.destroy,
	}
}

/** Holds the two zero blocks that end a tar archive. */
export const TAR_END: Buffer = Buffer.alloc(1024)

/**
 * Builds one tar entry: a header block and the data padded to whole blocks.
 *
 * @param name - The header's name field, at most 100 bytes.
 * @param data - The entry's data.
 * @param type - The header's type flag. Default: `0`, a regular file.
 * @param prefix - The ustar prefix field, at most 155 bytes. Default: none.
 * @returns The entry's bytes.
 */
export function buildTarEntry(name: string, data: Buffer, type = '0', prefix = ''): Buffer {
	const header = Buffer.alloc(512)
	header.write(name, 0, 100, 'utf8')
	header.write(data.length.toString(8).padStart(11, '0'), 124, 'ascii')
	header.write(type, 156, 'ascii')
	header.write('ustar', 257, 'ascii')
	header.write(prefix, 345, 155, 'utf8')
	return Buffer.concat([header, data, Buffer.alloc((512 - (data.length % 512)) % 512)])
}

/**
 * Builds one pax extended-header record.
 *
 * @param key - The record's key, such as `path`.
 * @param value - The record's value.
 * @returns The record, whose leading length counts its own digits.
 */
export function buildPaxRecord(key: string, value: string): Buffer {
	const rest = Buffer.byteLength(` ${key}=${value}\n`)
	const digits = String(rest).length
	const length = String(rest + digits).length === digits ? rest + digits : rest + digits + 1
	return Buffer.from(`${String(length)} ${key}=${value}\n`)
}

/**
 * Holds the ranges, versions, and answers the swap script's range check must give.
 *
 * Each bound has a version at its edge inside it and a version at its edge outside it.
 */
export const SWAP_RANGE_CASES: ReadonlyArray<
	readonly [range: string, version: string, answer: boolean]
> = [
	['^1.2.3', '1.2.3', true],
	['^1.2.3', '1.2.2', false],
	['^1.2.3', '1.9.9', true],
	['^1.2.3', '2.0.0', false],
	['^1.2.3', '1.2.4-rc.1', false],
	['^0.2.3', '0.2.3', true],
	['^0.2.3', '0.2.9', true],
	['^0.2.3', '0.3.0', false],
	['^0.2.3', '0.2.2', false],
	['^0.0.3', '0.0.3', true],
	['^0.0.3', '0.0.4', false],
	['^0.0.3', '0.0.2', false],
	['^0.0.3', '0.0.30', false],
	['^0.0.0', '0.0.0', true],
	['^0.0.0', '0.0.1', false],
	['~1.2.3', '1.2.3', true],
	['~1.2.3', '1.2.99', true],
	['~1.2.3', '1.3.0', false],
	['~1.2.3', '1.2.2', false],
	['~0.0.3', '0.0.9', true],
	['~0.0.3', '0.1.0', false],
	['>=1.2.3', '1.2.3', true],
	['>=1.2.3', '1.2.2', false],
	['>=1.2.3', '10.0.0', true],
	['>1.2.3', '1.2.3', false],
	['>1.2.3', '1.2.4', true],
	['<=1.2.3', '1.2.3', true],
	['<=1.2.3', '1.2.4', false],
	['<=1.2.3', '0.0.1', true],
	['<1.2.3', '1.2.3', false],
	['<1.2.3', '1.2.2', true],
	['=1.2.3', '1.2.3', true],
	['=1.2.3', '1.2.4', false],
	['=1.2.3', '1.2.2', false],
	['1.2.3', '1.2.3', true],
	['1.2.3', '1.2.4', false],
	['v1.2.3', '1.2.3', true],
	['>=1.2.3 <2.0.0', '1.2.3', true],
	['>=1.2.3 <2.0.0', '1.9.9', true],
	['>=1.2.3 <2.0.0', '2.0.0', false],
	['>=1.2.3 <2.0.0', '1.2.2', false],
	['^1.0.0 || ^3.0.0', '1.5.0', true],
	['^1.0.0 || ^3.0.0', '2.0.0', false],
	['^1.0.0 || ^3.0.0', '3.1.0', true],
	['^1.0.0 || ^3.0.0', '4.0.0', false],
	['^1.0.0 || ^3.0.0', '0.9.0', false],
	['*', '5.0.0', true],
	['x', '5.0.0', true],
	['X', '5.0.0', true],
	['', '5.0.0', true],
	['x', '0.0.0', true],
	['*', '1.0.0-rc.1', false],
	['>=1.0.0-rc.1', '1.0.0-rc.2', true],
	['>=1.0.0-rc.1', '1.0.0-rc.1', true],
	['>=1.0.0-rc.1', '1.0.0-beta.9', false],
	['>=1.0.0-rc.1', '1.0.0', true],
	['>=1.0.0-rc.1', '1.0.1-rc.1', false],
	['^1.0.0-rc.1', '1.0.0-rc.2', true],
	['^1.0.0-rc.1', '1.0.1-rc.1', false],
	['^1.0.0-rc.1', '1.5.0', true],
	['^1.0.0-rc.1', '2.0.0-rc.1', false],
	['<1.0.0', '1.0.0-rc.1', false],
	['<1.0.0-rc.2', '1.0.0-rc.1', true],
	['<1.0.0-rc.2', '1.0.0-rc.2', false],
	['1.x', '1.5.0', false],
	['^1.2', '1.2.3', false],
	['>= 1.0.0', '1.5.0', false],
	['1.2.3 - 2.0.0', '1.5.0', false],
	['latest', '1.5.0', false],
]

/** Lists the ranges the swap script's range check refuses to read. */
export const SWAP_UNREAD_RANGES: readonly string[] = Object.freeze([
	'>= 1.0.0',
	'1.x',
	'^1.2',
	'~1',
	'latest',
	'1.2.3 - 2.0.0',
	'file:../x',
	'npm:foo@1.0.0',
	'^1.2.3 || latest',
	'>=1.0.0 <2',
])

/** Lists the ranges the swap script's range check reads. */
export const SWAP_READ_RANGES: readonly string[] = Object.freeze([
	'*',
	'x',
	'',
	'^1.2.3',
	'~1.2.3',
	'>=1.0.0 <2.0.0',
	'^1.0.0 || ^2.0.0',
	'=1.0.0',
	'v1.0.0',
	'1.0.0-rc.1',
])

/** Lists versions in ascending semantic-version order, from the prerelease ladder to the release. */
export const SWAP_VERSION_ORDER: readonly string[] = Object.freeze([
	'1.0.0-alpha',
	'1.0.0-alpha.1',
	'1.0.0-alpha.beta',
	'1.0.0-beta',
	'1.0.0-beta.2',
	'1.0.0-beta.11',
	'1.0.0-rc.1',
	'1.0.0',
	'1.0.1',
	'1.1.0',
	'2.0.0',
])

/** Lists the manifest keys oxfmt sorts after `overrides`, which a created overrides block must precede. */
export const SWAP_FOLLOWER_KEYS: readonly string[] = Object.freeze([
	'devEngines',
	'engines',
	'allowScripts',
	'packageManager',
	'config',
])

/**
 * Builds a value of the type a manifest key holds.
 *
 * @param key - A manifest key.
 * @returns `true` for a flag key, an empty array for a list key, an empty object for a block key, and
 * a string otherwise, so a formatter that sorts keys changes nothing else.
 */
export function buildSwapKeyValue(key: string): unknown {
	if (['private', 'sideEffects'].includes(key)) return true
	if (
		[
			'categories',
			'keywords',
			'maintainers',
			'contributors',
			'workspaces',
			'files',
			'os',
			'cpu',
			'libc',
			'bundledDependencies',
			'bundleDependencies',
		].includes(key)
	)
		return []
	if (
		[
			'bugs',
			'repository',
			'funding',
			'directories',
			'binary',
			'bin',
			'imports',
			'exports',
			'publishConfig',
			'scripts',
			'betterScripts',
			'dependencies',
			'devDependencies',
			'dependenciesMeta',
			'peerDependencies',
			'peerDependenciesMeta',
			'optionalDependencies',
			'resolutions',
			'typesVersions',
			'overrides',
			'devEngines',
			'engines',
			'config',
			'allowScripts',
		].includes(key)
	)
		return {}
	return 'x'
}

/**
 * Formats a manifest file in place with this checkout's formatter and reads its key order.
 *
 * @param path - A `package.json` file.
 * @returns The manifest's top-level keys in the order the formatter wrote them.
 * @throws Thrown when the installed formatter declares no bin entry or refuses the file.
 */
export function readFormattedKeys(path: string): readonly string[] {
	const directory = locatePackage(WORKSPACE_ROOT, 'oxfmt')
	const bin = readInstalledRecord(directory).bin
	const entry = isRecord(bin) ? bin.oxfmt : undefined
	if (!isString(entry)) throw new Error('The installed oxfmt declares no oxfmt bin entry')
	const run = spawnSync(
		process.execPath,
		[join(directory, entry), '--config', join(WORKSPACE_ROOT, '.oxfmtrc.json'), path],
		{ cwd: WORKSPACE_ROOT, encoding: 'utf8', windowsHide: true },
	)
	if (run.status !== 0) throw new Error(`The installed oxfmt refused ${path}: ${run.stderr}`)
	const formatted: unknown = parseJSON(readFileSync(path, 'utf8'))
	return isRecord(formatted) ? Object.keys(formatted) : []
}

/**
 * Lists visit logs and whether the wave script's failure predicate reads each as a failure.
 *
 * Each log row holds a step, its exit (undefined for a dry run), and whether a regeneration
 * superseded it.
 */
export const WAVE_FAILURE_ROWS: ReadonlyArray<
	readonly [
		label: string,
		rows: ReadonlyArray<readonly [step: string, exit: number | undefined, superseded: boolean]>,
		failed: boolean,
	]
> = [
	['an empty log', [], false],
	['a passing step', [['pin', 0, false]], false],
	['a failing pin', [['pin', 2, false]], true],
	['a failing gate', [['gates', 1, false]], true],
	['a dry run', [['pin', undefined, false]], false],
	['a superseded failure', [['install', 1, true]], false],
	[
		'a superseded failure beside a later failure',
		[
			['install', 1, true],
			['gates', 1, false],
		],
		true,
	],
	['a pins hit', [['pins', 3, false]], false],
	['a compare reading', [['compare', 3, false]], false],
	[
		'a reading before a failure',
		[
			['pins', 3, false],
			['record', 1, false],
		],
		true,
	],
]

/**
 * Builds the finished-command record `spawnSync` returns from an exit and its two streams.
 *
 * @param status - The exit code, or null when a signal ended the command.
 * @param stdout - The standard output. Default: none.
 * @param stderr - The standard error. Default: none.
 * @returns The record a script judges.
 */
export function buildSpawnResult(
	status: number | null,
	stdout = '',
	stderr = '',
): {
	readonly pid: number
	readonly output: Array<string | null>
	readonly stdout: string
	readonly stderr: string
	readonly status: number | null
	readonly signal: NodeJS.Signals | null
} {
	return { pid: 0, output: [null, stdout, stderr], stdout, stderr, status, signal: null }
}

/**
 * Builds the standard output of `git status --porcelain=v1 -z` over many untracked files.
 *
 * @param count - How many untracked files the output lists.
 * @returns One `?? src/file<N>.ts` entry per file, each ended by a NUL.
 */
export function buildDirtyStatus(count: number): string {
	return Array.from({ length: count }, (_, index) => `?? src/file${String(index)}.ts\0`).join('')
}

/**
 * Builds the run shape both skill runners return: the exit, both streams, and the last stdout
 * line parsed as JSON.
 *
 * @param status - The exit code, or null when a signal ended the child.
 * @param stdout - The standard output the child wrote.
 * @param stderr - The standard error the child wrote.
 * @returns The finished run.
 */
export function buildSkillRun(status: number | null, stdout: string, stderr: string): TestSkillRun {
	const line = stdout
		.split(/\r\n|\n/)
		.filter((candidate) => candidate.trim() !== '')
		.at(-1)
	const parsed = line === undefined ? undefined : parseJSON(line)
	return { status, stdout, stderr, json: isRecord(parsed) ? parsed : undefined }
}

/**
 * Builds a found host row, with the path and text it carries.
 *
 * @param path - The path the row names. Default: the dependency sync script.
 * @param text - The text whose bytes the row holds. Default: a live script.
 * @returns A found row holding the text as hexadecimal.
 */
export function buildFoundFile(path = 'scripts/deps.sh', text = 'live script\n'): HostFile {
	return { path, lookup: 'found', hex: contentToHex(text) }
}

/**
 * Builds one found row of the dependency sync script for each text, in order.
 *
 * @param texts - The text each row holds.
 * @returns The rows, which share a path and differ in the bytes they hold.
 */
export function buildLiveFiles(...texts: readonly string[]): HostFile[] {
	return texts.map((text) => buildFoundFile('scripts/deps.sh', text))
}

/**
 * Builds a host row the live read could not find.
 *
 * @returns A missing row for the dependency sync script.
 */
export function buildMissingFile(): HostFile {
	return { path: 'scripts/deps.sh', lookup: 'absent', note: 'none' }
}

/**
 * Builds a floor entry that declares one destination at a storage path of the same name.
 *
 * @param destination - The destination the entry declares. Default: the dependency sync script.
 * @returns An entry whose digest is computed for that destination.
 */
export function buildDeclaredEntry(destination = 'scripts/deps.sh'): HostManifestEntry {
	return buildHostManifestEntry({ storage: destination, destination })
}

/**
 * Reads the entry a manifest declares for one destination.
 *
 * @param manifest - The manifest to read.
 * @param destination - The destination whose entry is wanted.
 * @returns The entry.
 * @throws Error - Thrown when the manifest declares no entry for the destination.
 */
export function selectHostManifestEntry(
	manifest: HostManifest,
	destination: string,
): HostManifestEntry {
	return requireValue(manifest.entries.find((one) => one.destination === destination))
}

/**
 * Builds the first entry of the staged floor manifest.
 *
 * @returns A fresh entry on each call.
 */
export function buildFloorEntry(): HostManifestEntry {
	return requireValue(buildStagedManifest().entries[0])
}

/**
 * Builds the repository replies of a staged floor that declares the entries a case supplies.
 *
 * @param entries - The entries the floor manifest declares, read as the case supplies them.
 * @returns The replies, which hold the inventory alone because the floor carries no bytes.
 */
export function serveFloorEntries(
	entries: HostManifestEntry[],
): Readonly<Record<string, TestUpstreamReply>> {
	return buildInstalledHostReplies({ manifest: { ...buildStagedManifest(), entries }, bytes: {} })
}

/** Holds immutable released proof bytes; add a release key without editing an existing fixture. */
export const DISTRIBUTION_PROOF_TEXTS = Object.freeze({
	'0.0.104': Object.freeze({
		node: "import {\n\t// These exports remain available to proofs emitted by earlier scaffold releases.\n\tbuildDistributionCases,\n\tcreateDistributionSuite,\n} from './setupDistribution.js'\nimport { afterAll, beforeAll, describe, expect, it } from 'vitest'\n\nconst DISTRIBUTION_SUITE = createDistributionSuite()\n\nbeforeAll(() => DISTRIBUTION_SUITE.start())\n\nafterAll(() => DISTRIBUTION_SUITE.destroy())\n\ndescribe('installed package consumer', () => {\n\tfor (const row of buildDistributionCases(DISTRIBUTION_SUITE)) {\n\t\tit(`${row.label}`, async (context) => {\n\t\t\tconst observation = await row.observe(context)\n\t\t\texpect(observation.actual).toStrictEqual(observation.expected)\n\t\t})\n\t}\n\tit('publishes no browser face this proof cannot drive [requires the registry]', (context) => {\n\t\tconst faces = DISTRIBUTION_SUITE.read(context).entries.filter((entry) => entry.browsable)\n\t\texpect(faces.map((entry) => entry.subpath)).toStrictEqual([])\n\t})\n})\n",
		browser:
			"import {\n\t// These exports remain available to proofs emitted by earlier scaffold releases.\n\tbuildDistributionCases,\n\tcheckDistributionBrowser,\n\tcreateDistributionSuite,\n} from './setupDistribution.js'\nimport { afterAll, beforeAll, describe, expect, it } from 'vitest'\n\nconst DISTRIBUTION_SUITE = createDistributionSuite()\n\nbeforeAll(() => DISTRIBUTION_SUITE.start())\n\nafterAll(() => DISTRIBUTION_SUITE.destroy())\n\ndescribe('installed package consumer', () => {\n\tfor (const row of buildDistributionCases(DISTRIBUTION_SUITE)) {\n\t\tit(`${row.label}`, async (context) => {\n\t\t\tconst observation = await row.observe(context)\n\t\t\texpect(observation.actual).toStrictEqual(observation.expected)\n\t\t})\n\t}\n\tit('publishes what it declares to a real browser [requires a browser]', async (context) => {\n\t\texpect(await checkDistributionBrowser(DISTRIBUTION_SUITE.read(context), context)).toStrictEqual(\n\t\t\t[],\n\t\t)\n\t})\n})\n",
	}),
	'0.0.146': Object.freeze({
		node: "import {\n\t// These exports remain available to proofs emitted by earlier scaffold releases.\n\tbuildDistributionCases,\n\tcreateDistributionSuite,\n} from './setupDistribution.js'\nimport { afterAll, beforeAll, describe, expect, it } from 'vitest'\n\nconst DISTRIBUTION_SUITE = createDistributionSuite()\n\ndescribe('installed package consumer', () => {\n\tconst cases = buildDistributionCases(DISTRIBUTION_SUITE).map((row) => [row.label, row] as const)\n\n\tbeforeAll(() => DISTRIBUTION_SUITE.start())\n\n\tafterAll(() => DISTRIBUTION_SUITE.destroy())\n\n\tit.for(cases)('proves the package %s', async ([, row], context) => {\n\t\tconst observation = await row.observe(context)\n\t\texpect(observation.actual).toStrictEqual(observation.expected)\n\t})\n\tit('publishes no browser face this proof cannot drive [requires the registry]', (context) => {\n\t\tconst faces = DISTRIBUTION_SUITE.read(context).entries.filter((entry) => entry.browsable)\n\t\texpect(faces.map((entry) => entry.subpath)).toStrictEqual([])\n\t})\n})\n",
		browser:
			"import {\n\t// These exports remain available to proofs emitted by earlier scaffold releases.\n\tbuildDistributionCases,\n\tcheckDistributionBrowser,\n\tcreateDistributionSuite,\n} from './setupDistribution.js'\nimport { afterAll, beforeAll, describe, expect, it } from 'vitest'\n\nconst DISTRIBUTION_SUITE = createDistributionSuite()\n\ndescribe('installed package consumer', () => {\n\tconst cases = buildDistributionCases(DISTRIBUTION_SUITE).map((row) => [row.label, row] as const)\n\n\tbeforeAll(() => DISTRIBUTION_SUITE.start())\n\n\tafterAll(() => DISTRIBUTION_SUITE.destroy())\n\n\tit.for(cases)('proves the package %s', async ([, row], context) => {\n\t\tconst observation = await row.observe(context)\n\t\texpect(observation.actual).toStrictEqual(observation.expected)\n\t})\n\tit('publishes what it declares to a real browser [requires a browser]', async (context) => {\n\t\texpect(await checkDistributionBrowser(DISTRIBUTION_SUITE.read(context), context)).toStrictEqual(\n\t\t\t[],\n\t\t)\n\t})\n})\n",
	}),
})

/** Drives the emitted suite's ownership with a real refusing registry and filesystem. */
export const DISTRIBUTION_LIFECYCLE_TEXT = `import { existsSync } from 'node:fs'
import { createDistributionSuite } from './setupDistribution.js'
import { describe, expect, it } from 'vitest'

describe('distribution suite lifecycle', () => {
	it('binds a run until destruction, refuses overlap, and permits a later run', () => {
		const suite = createDistributionSuite()
		try {
			expect(() => suite.scratch).toThrow('has not allocated')
			suite.start()
			const initial = suite.scratch
			expect(existsSync(initial)).toBe(true)
			expect(() => suite.start()).toThrow('already allocated')
			expect(suite.scratch).toBe(initial)
			suite.destroy()
			expect(existsSync(initial)).toBe(false)
			expect(() => suite.scratch).toThrow('has not allocated')
			suite.destroy()
			suite.start()
			const subsequent = suite.scratch
			expect(subsequent).not.toBe(initial)
			expect(existsSync(subsequent)).toBe(true)
			suite.destroy()
			expect(existsSync(subsequent)).toBe(false)
		} finally {
			suite.destroy()
		}
	})
})
`

/** Holds the directory containing Markdown decision matrices under `tests/fixtures/matrices`. */
export const MATRIX_ROOT = join(WORKSPACE_ROOT, 'tests', 'fixtures', 'matrices')

/** Holds the directory containing the `enterprise-bootstrap` skill references. */
export const SKILL_MATRIX_ROOT = join(
	WORKSPACE_ROOT,
	'.agents',
	'skills',
	'enterprise-bootstrap',
	'references',
)

/** Holds the workspace-relative path of the `enterprise-bootstrap` matrix resolver script. */
export const SKILL_RESOLVE_SCRIPT = '.agents/skills/enterprise-bootstrap/scripts/resolve.ts'

/** Lists every closed `answer` value declared by the `inputs` matrix. */
export const INPUTS_ANSWERS = Object.freeze([
	'text',
	'email',
	'emails',
	'phone',
	'url',
	'search',
	'digits',
	'code',
	'prose',
	'formatted',
	'secret',
	'number',
	'date',
	'time',
	'datetime',
	'color',
	'files',
	'flag',
	'choice',
] as const)

/** Lists every closed `unlisted` value declared by the `inputs` matrix. */
export const INPUTS_UNLISTED_VALUES = Object.freeze(['refused', 'stated', 'free'] as const)

/** Lists every closed `place` value declared by the `inputs` matrix. */
export const INPUTS_PLACES = Object.freeze(['form', 'bar', 'cell'] as const)

/** Lists the boundary `count` values evaluated for `choice` subjects in the `inputs` matrix. */
export const INPUTS_CHOICE_COUNTS = Object.freeze([0, 1, 2, 3, 4, 5, 7, 8, 14, 15] as const)

/** Lists the boundary `longest` label lengths evaluated for `choice` subjects in the `inputs` matrix. */
export const INPUTS_CHOICE_LENGTHS = Object.freeze([5, 6, 7, 8, 9, 11, 12, 15, 16] as const)

/** Lists the `answer` values for which the `inputs` matrix concludes no `autocomplete` value. */
export const INPUTS_NO_AUTOCOMPLETE_ANSWERS = Object.freeze(['formatted', 'files', 'flag'] as const)

/** Lists every closed `content` value declared by the `overlays` matrix. */
export const OVERLAYS_CONTENTS = Object.freeze([
	'name',
	'words',
	'actions',
	'form',
	'record',
	'media',
	'question',
] as const)

/** Lists every closed `loss` value declared by the `overlays` matrix. */
export const OVERLAYS_LOSSES = Object.freeze(['safe', 'undone', 'final'] as const)

/** Lists the boundary `count` values evaluated for `actions` subjects in the `overlays` matrix. */
export const OVERLAYS_ACTION_COUNTS = Object.freeze([0, 1, 2, 3, 4, 5, 6] as const)

/** Lists every closed `tells` value declared by the `signals` matrix. */
export const SIGNALS_TELLS_VALUES = Object.freeze(['result', 'state', 'progress'] as const)

/** Lists every closed `about` value declared by the `signals` matrix. */
export const SIGNALS_ABOUT_VALUES = Object.freeze(['one', 'region', 'page'] as const)

/** Lists every closed `member` value declared by the `lists` matrix. */
export const LISTS_MEMBERS = Object.freeze(['pair', 'point', 'record', 'option', 'action'] as const)

/** Lists every closed `holds` value declared by the `lists` matrix. */
export const LISTS_HOLDS_VALUES = Object.freeze(['fields', 'picture', 'body', 'values'] as const)

/** Lists the boundary `depth` values evaluated for `record` subjects in the `lists` matrix. */
export const LISTS_DEPTHS = Object.freeze([0, 1, 2] as const)

/** Lists every closed `place` value declared by the `places` matrix. */
export const PLACES_PLACE_VALUES = Object.freeze([
	'view',
	'page',
	'section',
	'slice',
	'ancestor',
	'step',
	'record',
	'option',
	'action',
] as const)

/** Lists the boundary `count` values evaluated for counted `place` subjects in the `places` matrix. */
export const PLACES_COUNTS = Object.freeze([0, 1, 2, 3, 10, 11, 12, 13] as const)

/** Describes one level-three catalog heading, its first markup fence, its HTML input types, and any catalog anchor delegate. */
export interface SkillCatalogEntry {
	readonly heading: string
	readonly outcome: string
	readonly fence: string | undefined
	/** Lists the HTML `type` attribute values declared on `<input>` elements in the first markup fence. */
	readonly types: readonly string[]
	readonly delegate: string | undefined
}

/** Describes one row declared in the `## Defaults` table of a skill decision-matrix reference. */
export interface SkillDefaultEntry {
	readonly column: string
	readonly raw: string
	readonly value: MatrixValue | undefined
}

/**
 * Builds every realizable fact combination for the `enterprise-bootstrap` inputs matrix in answer
 * groups.
 *
 * @returns Every non-choice answer paired with the conditions its rows read, followed by the full
 * choice grid across counts, label lengths, multiplicity, unlisted modes, fetched state, place,
 * and autofill ownership.
 */
export function buildInputsSubjects(): readonly MatrixSubject[] {
	return [
		...buildMatrixSubjects({
			answer: ['text', 'email', 'digits'],
			own: [true, false],
			account: [true, false],
		}),
		...buildMatrixSubjects({
			answer: ['phone', 'url'],
			own: [true, false],
		}),
		...buildMatrixSubjects({
			answer: ['emails', 'search', 'code', 'prose', 'formatted', 'color', 'files'],
		}),
		...buildMatrixSubjects({
			answer: ['secret'],
			own: [true, false],
			fresh: [true, false],
		}),
		...buildMatrixSubjects({
			answer: ['number'],
			rough: [true, false],
			paired: [true, false],
		}),
		...buildMatrixSubjects({
			answer: ['date'],
			paired: [true, false],
			own: [true, false],
		}),
		...buildMatrixSubjects({
			answer: ['time', 'datetime'],
			paired: [true, false],
		}),
		...buildMatrixSubjects({
			answer: ['flag'],
			instant: [true, false],
		}),
		...buildMatrixSubjects({
			answer: ['choice'],
			count: INPUTS_CHOICE_COUNTS,
			longest: INPUTS_CHOICE_LENGTHS,
			multiple: [true, false],
			unlisted: INPUTS_UNLISTED_VALUES,
			fetched: [true, false],
			place: INPUTS_PLACES,
			own: [true, false],
		}),
	]
}

/**
 * Builds every realizable fact combination for the `enterprise-bootstrap` overlays matrix in
 * content groups, leaving out the facts that no row of each content reads.
 *
 * @returns Every content value paired with the conditions its rows read, with `count` at each
 * boundary of the `count` cells and one past each of them.
 */
export function buildOverlaysSubjects(): readonly MatrixSubject[] {
	return [
		...buildMatrixSubjects({
			content: ['name'],
		}),
		...buildMatrixSubjects({
			content: ['words'],
			asked: [true, false],
			long: [true, false],
			local: [true, false],
			beside: [true, false],
		}),
		...buildMatrixSubjects({
			content: ['form'],
			asked: [true, false],
			long: [true, false],
			beside: [true, false],
			waits: [true, false],
		}),
		...buildMatrixSubjects({
			content: ['record', 'media'],
			asked: [true, false],
			beside: [true, false],
		}),
		...buildMatrixSubjects({
			content: ['actions'],
			count: OVERLAYS_ACTION_COUNTS,
			repeated: [true, false],
		}),
		...buildMatrixSubjects({
			content: ['question'],
			loss: OVERLAYS_LOSSES,
		}),
	]
}

/**
 * Builds every realizable fact combination for the `enterprise-bootstrap` signals matrix in
 * message groups, leaving out the facts that no row of each message branch reads.
 *
 * @returns Every `tells` value paired with the conditions its rows read.
 */
export function buildSignalsSubjects(): readonly MatrixSubject[] {
	return [
		...buildMatrixSubjects({
			tells: ['result'],
			about: SIGNALS_ABOUT_VALUES,
			owed: [true, false],
		}),
		...buildMatrixSubjects({
			tells: ['state'],
			about: SIGNALS_ABOUT_VALUES,
			owed: [true, false],
			known: [true, false],
			vacant: [true, false],
			late: [true, false],
		}),
		...buildMatrixSubjects({
			tells: ['progress'],
			about: SIGNALS_ABOUT_VALUES,
			known: [true, false],
			vacant: [true, false],
		}),
	]
}

/**
 * Builds every realizable fact combination for the `enterprise-bootstrap` lists matrix in member
 * groups, leaving out the facts that no row of each member branch reads.
 *
 * @returns Every `member` value paired with the conditions its rows read, with `depth` at each
 * boundary of the `depth` cells and one past each of them.
 */
export function buildListsSubjects(): readonly MatrixSubject[] {
	return [
		...buildMatrixSubjects({
			member: ['pair', 'point', 'option', 'action'],
		}),
		...buildMatrixSubjects({
			member: ['record'],
			depth: LISTS_DEPTHS,
			holds: LISTS_HOLDS_VALUES,
			asked: [true, false],
			compared: [true, false],
		}),
	]
}

/**
 * Builds every realizable fact combination for the `enterprise-bootstrap` places matrix in place
 * groups, leaving out the facts that no row of each place branch reads.
 *
 * @returns Every `place` value paired with the conditions its rows read, with `count` at each
 * boundary of the `count` cells and one past each of them, `address` for `view` alone, and no
 * `count` for `slice`, `record`, `option`, or `action`.
 */
export function buildPlacesSubjects(): readonly MatrixSubject[] {
	return [
		...buildMatrixSubjects({
			place: ['slice', 'record', 'option', 'action'],
		}),
		...buildMatrixSubjects({
			place: ['view'],
			count: PLACES_COUNTS,
			address: [true, false],
		}),
		...buildMatrixSubjects({
			place: ['page', 'section', 'ancestor', 'step'],
			count: PLACES_COUNTS,
		}),
	]
}

/**
 * Verifies that every subject concludes one `control`, one `build` and one `group` unless refused,
 * and `autocomplete` for every answer outside {@link INPUTS_NO_AUTOCOMPLETE_ANSWERS}.
 *
 * @param matrix - The parsed inputs matrix.
 * @param subjects - The subjects to check.
 * @returns Diagnostic strings describing every missing, extra, or conflicting outcome; empty when
 * clean.
 */
export function scanInputsCoverage(
	matrix: Matrix,
	subjects: readonly MatrixSubject[],
): readonly string[] {
	return subjects.flatMap((subject) => {
		const trace = traceMatrix(matrix, subject, 'ruled')
		const label = JSON.stringify(subject)
		const control = trace.outcomes.control
		const build = trace.outcomes.build
		const group = trace.outcomes.group
		const autocomplete = trace.outcomes.autocomplete
		const answer = typeof subject.answer === 'string' ? subject.answer : ''
		const expectsAutocomplete = !INPUTS_NO_AUTOCOMPLETE_ANSWERS.some((value) => value === answer)
		return [
			...trace.conflicts.map(
				(conflict) =>
					`${label}: conflict on ${conflict.key} (${conflict.entries.map((entry) => `${entry.id}=${String(entry.value)}`).join(', ')})`,
			),
			...(control === undefined ? [`${label}: concludes no control`] : []),
			...(control === 'refused' && build !== undefined
				? [`${label}: refused control carries build=${String(build)}`]
				: []),
			...(control === 'refused' && group !== undefined
				? [`${label}: refused control carries group=${String(group)}`]
				: []),
			...(control !== undefined && control !== 'refused' && build === undefined
				? [`${label}: control=${String(control)} concludes no build`]
				: []),
			...(control !== undefined && control !== 'refused' && group === undefined
				? [`${label}: control=${String(control)} concludes no group`]
				: []),
			...(expectsAutocomplete && autocomplete === undefined
				? [`${label}: concludes no autocomplete`]
				: []),
			...(!expectsAutocomplete && autocomplete !== undefined
				? [`${label}: unexpected autocomplete=${String(autocomplete)}`]
				: []),
		]
	})
}

function extractInputTypes(html: string): readonly string[] {
	return [
		...new Set(
			[...html.matchAll(/<input\b[^>]*\btype="([^"]+)"/gu)]
				.map((match) => match[1])
				.filter((value): value is string => value !== undefined),
		),
	]
}

function extractCatalogDelegate(blocks: readonly BlockNode[]): string | undefined {
	for (const block of blocks) {
		for (const node of walkMarkdownNodes(block)) {
			if (node.element === 'link' && node.href.startsWith('#')) {
				return node.href.slice(1).toLowerCase()
			}
		}
	}
	return undefined
}

function sliceLevelTwoSection(blocks: readonly BlockNode[], title: string): readonly BlockNode[] {
	const start = blocks.findIndex(
		(block) =>
			block.element === 'heading' && block.level === 2 && flattenText(block).trim() === title,
	)
	if (start < 0) return []
	const after = blocks.slice(start + 1)
	const end = after.findIndex((block) => block.element === 'heading' && block.level === 2)
	return end < 0 ? after : after.slice(0, end)
}

/**
 * Extracts every level-three heading under `## The catalog` with its first markup fence, HTML
 * input `type` attribute values, and optional local anchor delegate.
 *
 * @param markdown - Raw Markdown source of a skill decision-matrix reference.
 * @returns Catalog entries in document order.
 */
export function extractSkillCatalog(markdown: string): readonly SkillCatalogEntry[] {
	const section = sliceLevelTwoSection(createMarkdown(markdown).document.children, 'The catalog')
	const headingIndices = section.flatMap((block, index) =>
		block.element === 'heading' && block.level === 3 ? [index] : [],
	)
	return headingIndices.map((start, position) => {
		const next = headingIndices[position + 1]
		const headingBlock = section[start]
		const heading = headingBlock === undefined ? '' : flattenText(headingBlock).trim()
		const body = section.slice(start + 1, next)
		const firstFence = body.find((block) => block.element === 'fence')
		const fence = firstFence?.element === 'fence' ? firstFence.code : undefined
		return {
			heading,
			outcome: heading.toLowerCase(),
			fence,
			types: fence === undefined ? [] : extractInputTypes(fence),
			delegate: fence === undefined ? extractCatalogDelegate(body) : undefined,
		}
	})
}

/**
 * Checks that the non-refused values of an outcome column match the catalog's level-three headings
 * one to one, in order when each outcome appears in one contiguous place and as sets when rows
 * name one outcome in several places, and checks that each outcome with `type` rows carries a
 * matching HTML input `type` in its first markup fence.
 *
 * @param matrix - The parsed skill decision matrix.
 * @param catalog - Catalog entries extracted by {@link extractSkillCatalog}.
 * @param key - The outcome column name that names the catalog headings.
 * @returns Diagnostic strings for every mismatch; empty when clean.
 */
export function scanSkillCatalog(
	matrix: Matrix,
	catalog: readonly SkillCatalogEntry[],
	key: string,
): readonly string[] {
	const rowOutcomes = matrix.rows.flatMap((row) =>
		collectMatrixOutcomes(row, 'ruled')
			.filter((outcome) => outcome.key === key && outcome.value !== 'refused')
			.map((outcome) => String(outcome.value)),
	)
	const matrixOutcomes = [...new Set(rowOutcomes)]
	const scattered = rowOutcomes.some(
		(outcome, index) =>
			index > 0 && rowOutcomes[index - 1] !== outcome && rowOutcomes.indexOf(outcome) < index,
	)
	const catalogOutcomes = catalog.map((entry) => entry.outcome)
	const duplicates = catalogOutcomes.filter(
		(outcome, index) => catalogOutcomes.indexOf(outcome) !== index,
	)
	const absentFromCatalog = matrixOutcomes.filter((outcome) => !catalogOutcomes.includes(outcome))
	const unnamedByRows = catalogOutcomes.filter((outcome) => !matrixOutcomes.includes(outcome))
	const orderMismatch =
		!scattered &&
		duplicates.length === 0 &&
		absentFromCatalog.length === 0 &&
		unnamedByRows.length === 0 &&
		catalogOutcomes.some((outcome, index) => matrixOutcomes[index] !== outcome)
	const typeFindings = catalog.flatMap((entry) => {
		if (!matrixOutcomes.includes(entry.outcome)) return []
		const rowTypes = [
			...new Set(
				matrix.rows
					.filter((row) =>
						collectMatrixOutcomes(row, 'ruled').some(
							(outcome) => outcome.key === key && String(outcome.value) === entry.outcome,
						),
					)
					.flatMap((row) =>
						collectMatrixOutcomes(row, 'ruled')
							.filter((outcome) => outcome.key === 'type')
							.map((outcome) => String(outcome.value)),
					),
			),
		]
		if (rowTypes.length === 0) return []
		const effective =
			entry.fence !== undefined
				? entry
				: catalog.find((candidate) => candidate.outcome === entry.delegate)
		if (effective?.fence === undefined) {
			return [`${entry.heading}: absent markup fence for ${key} types [${rowTypes.join(', ')}]`]
		}
		return effective.types.some((value) => rowTypes.includes(value))
			? []
			: [
					`${entry.heading}: first markup fence input types [${effective.types.join(', ')}] match none of [${rowTypes.join(', ')}]`,
				]
	})
	return [
		...duplicates.map((outcome) => `catalog repeats heading ${outcome}`),
		...absentFromCatalog.map((outcome) => `catalog omits ${key} ${outcome}`),
		...unnamedByRows.map((outcome) => `catalog heading ${outcome} is named by no row`),
		...(orderMismatch
			? [
					`catalog heading order [${catalogOutcomes.join(', ')}] differs from ${key} outcomes [${matrixOutcomes.join(', ')}]`,
				]
			: []),
		...typeFindings,
	]
}

/**
 * Extracts every `column | default` row declared under `## Defaults` in a skill decision-matrix
 * reference.
 *
 * @param markdown - Raw Markdown source of a skill decision-matrix reference.
 * @returns Default entries in document order.
 */
export function extractSkillDefaults(markdown: string): readonly SkillDefaultEntry[] {
	const section = sliceLevelTwoSection(createMarkdown(markdown).document.children, 'Defaults')
	return section.flatMap((block) => {
		if (!isTableNode(block)) return []
		const header = block.header.map((cell) =>
			flattenText({ element: 'paragraph', children: cell }).trim(),
		)
		if (header.length !== 2 || header[0] !== 'column' || header[1] !== 'default') return []
		return block.rows.map((row) => {
			const column = flattenText({ element: 'paragraph', children: row[0] ?? [] }).trim()
			const raw = flattenText({ element: 'paragraph', children: row[1] ?? [] }).trim()
			return { column, raw, value: parseMatrixValue(raw) }
		})
	})
}

function matchesAxisStatedValue(source: string, value: MatrixValue): boolean {
	if (typeof value === 'boolean') return /\bboolean\b/iu.test(source)
	if (typeof value === 'number') {
		return Number.isInteger(value) && value >= 0 && /\bwhole number\b/iu.test(source)
	}
	const escaped = value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
	return new RegExp(`\\b${escaped}\\b`, 'u').test(source)
}

/**
 * Verifies that every `## Defaults` entry names a declared condition and carries a value named by
 * a condition cell or stated by that condition's axis description.
 *
 * @param matrix - The parsed skill decision matrix.
 * @param defaults - Default entries extracted by {@link extractSkillDefaults}.
 * @returns Diagnostic strings for every invalid default; empty when clean.
 */
export function scanSkillDefaults(
	matrix: Matrix,
	defaults: readonly SkillDefaultEntry[],
): readonly string[] {
	return defaults.flatMap((entry) => {
		const axis = matrix.axes.find(
			(candidate) => candidate.column === entry.column && candidate.part === 'condition',
		)
		if (axis === undefined) {
			return [`${entry.column}: default names no declared condition`]
		}
		if (entry.value === undefined) {
			return [`${entry.column}: invalid default value ${JSON.stringify(entry.raw)}`]
		}
		const cellNamed = collectMatrixValues(matrix, entry.column).includes(entry.value)
		const axisStated = matchesAxisStatedValue(axis.source, entry.value)
		return cellNamed || axisStated
			? []
			: [`${entry.column}: default ${String(entry.value)} is named by neither a cell nor its axis`]
	})
}

/**
 * Verifies that the exported functions of `resolve.ts` agree with `resolveMatrix` on every subject.
 *
 * @param matrix - The parsed `@orkestrel/test` matrix.
 * @param markdown - Raw Markdown source of the matrix file.
 * @param subjects - Subjects evaluated through both evaluators.
 * @param file - The file name passed to `parseMatrixText` for diagnostics.
 * @returns Diagnostic strings for any parse failure, non-zero exit, or outcome disagreement; empty
 * when clean.
 */
export function scanSkillScriptParity(
	matrix: Matrix,
	markdown: string,
	subjects: readonly MatrixSubject[],
	file: string,
): readonly string[] {
	const parsed = parseMatrixText(file, markdown)
	if (!parsed.success) return [parsed.error]
	const collected = collectDomains([parsed.value])
	if (!collected.success) return [collected.error]
	return subjects.flatMap((subject) => {
		const expected = resolveMatrix(matrix, subject, 'ruled')
		const actual = resolveMatrixChain([parsed.value], subject, collected.value)
		if (actual.exit !== 0) {
			return [`${JSON.stringify(subject)}: resolveMatrixChain exited ${String(actual.exit)}`]
		}
		const concluded = Object.fromEntries(actual.outcomes.map(({ name, value }) => [name, value]))
		const expectedKeys = Object.keys(expected).toSorted()
		const actualKeys = Object.keys(concluded).toSorted()
		const equal =
			expectedKeys.length === actualKeys.length &&
			expectedKeys.every(
				(key, index) => key === actualKeys[index] && concluded[key] === expected[key],
			)
		return equal
			? []
			: [
					`${JSON.stringify(subject)}: resolve.ts concluded ${JSON.stringify(concluded)}, matrix concluded ${JSON.stringify(expected)}`,
				]
	})
}

/** Lists every decision-matrix scope proved under {@link MATRIX_ROOT}. */
export const MATRIX_SCOPES = Object.freeze([
	'transaction',
	'query',
	'materializer',
	'overwrite',
	'wave',
	'skills',
] as const)

/** Lists the path-scoped staging operations evaluated against destination forms. */
export const WRITE_PATH_OPERATIONS = Object.freeze([
	'write',
	'copy',
	'establish',
	'remove',
] as const)

/** Lists the mutating and closing events a write transaction accepts. */
export const WRITE_TRANSACTION_EVENTS = Object.freeze([
	'write',
	'copy',
	'establish',
	'remove',
	'commit',
	'discard',
] as const)

/** Identifies an operation or terminal event dispatched against a write transaction. */
export type WriteTransactionEvent = (typeof WRITE_TRANSACTION_EVENTS)[number]

/** Lists the mutating materializer verbs evaluated by the materializer matrix. */
export const MATERIALIZER_VERBS = Object.freeze(['repair', 'mirror', 'remove'] as const)

/** Lists the local mirror file states evaluated by `Materializer.mirror`. */
export const MIRROR_OBSERVED_STATES = Object.freeze(['absent', 'aligned', 'stale'] as const)

/** Lists the step execution events evaluated by the wave progression matrix. */
export const WAVE_EVENTS = Object.freeze(['attempt', 'halt'] as const)

/** Lists the working-tree attribution states evaluated at `wave.ts` `record`. */
export const WAVE_ATTRIBUTIONS = Object.freeze([
	'clean',
	'attributed',
	'unattributed',
	'outside',
] as const)

/** Lists every state modeled in the wave visit state machine. */
export const WAVE_STATES = Object.freeze([...STEPS, 'done', 'halted'] as const)

/** Lists the swap ledger fixture states evaluated across swap modes. */
export const SWAP_LEDGER_STATES = Object.freeze(['valid', 'empty', 'malformed', 'drift'] as const)

/** Lists the swap consumer manifest states evaluated across swap modes. */
export const SWAP_MANIFEST_STATES = Object.freeze([
	'valid',
	'invalid',
	'unformatted',
	'drift',
] as const)

/** Lists the swap tarball artifact states evaluated across swap modes. */
export const SWAP_TARBALL_STATES = Object.freeze(['valid', 'drifted'] as const)

/** Lists the lane seeds the lane classification matrix reads, `unseeded` for a command no kind names. */
export const LANE_SEEDS = Object.freeze(['light', 'heavy', 'unseeded'] as const)

/** Lists the lanes a lane classification places a ticket in. */
export const LANE_CLASSIFICATION_LANES = Object.freeze(['light', 'heavy'] as const)

/** Lists the footprints a lane classification counts: none, the key's peak, the family's peak, or the threshold. */
export const LANE_FOOTPRINTS = Object.freeze(['none', 'peak', 'family', 'threshold'] as const)

/** Holds the limits the lane classification cases read, with a threshold no fixture record reaches. */
export const LANE_CLASSIFICATION_LIMITS = Object.freeze({
	slots: 3,
	budget: Object.freeze({ cores: 64, memory: 64 * 1024 ** 3, processes: 1000 }),
	threshold: Object.freeze({ duration: 600_000, cores: 16, memory: 8 * 1024 ** 3, processes: 100 }),
})

/**
 * Holds, by history state, the records a lane classification case reads for a key and for a family;
 * the key's clean records and the family's peak apart, so a footprint names its source.
 */
export const LANE_CLASSIFICATION_RECORDS = Object.freeze({
	key: Object.freeze({
		breach: Object.freeze([
			{ duration: 1000, cpu: 100, memory: 1000, processes: 2, code: 0 },
			{ duration: 1000, cpu: 100, memory: 1000, processes: 2, code: 124 },
		]),
		proven: Object.freeze([
			{ duration: 1000, cpu: 100, memory: 1000, processes: 2, code: 0 },
			{ duration: 1000, cpu: 200, memory: 1500, processes: 3, code: 0 },
			{ duration: 1000, cpu: 100, memory: 1000, processes: 2, code: 0 },
		]),
		unproven: Object.freeze([
			{ duration: 1000, cpu: 100, memory: 1000, processes: 2, code: 0 },
			{ duration: 50, cpu: 0, memory: 0, processes: 0, code: 127 },
		]),
	}),
	family: Object.freeze({
		breach: Object.freeze([
			{ duration: 1000, cpu: 100, memory: 9 * 1024 ** 3, processes: 2, code: 0 },
		]),
		proven: Object.freeze([
			{ duration: 1000, cpu: 400, memory: 7000, processes: 5, code: 0 },
			{ duration: 1000, cpu: 400, memory: 7000, processes: 5, code: 0 },
			{ duration: 1000, cpu: 400, memory: 7000, processes: 5, code: 0 },
		]),
		unproven: Object.freeze([{ duration: 1000, cpu: 400, memory: 7000, processes: 5, code: 1 }]),
	}),
})

/**
 * Observes real `lane.ts` `classifyTicket` results across every flag, seed, key state, and family
 * state, and names each footprint by the source whose value it equals.
 *
 * @returns One case per subject the lane classification matrix reads.
 */
export function observeLaneClassificationCases(): readonly MatrixCase[] {
	const limits = LANE_CLASSIFICATION_LIMITS
	const { cores, memory, processes } = limits.threshold
	const threshold = JSON.stringify({ cores, memory, processes })
	return [true, false].flatMap((solo) =>
		[true, false].flatMap((edits) =>
			LANE_SEEDS.flatMap((seed) =>
				HISTORY_STATES.flatMap((keyState) =>
					HISTORY_STATES.map((familyState) => {
						const outcomes = LANE_CLASSIFICATION_RECORDS.key[keyState]
						const familyOutcomes = LANE_CLASSIFICATION_RECORDS.family[familyState]
						const { light, basis } = classifyTicket({
							solo,
							edits,
							seed: seed === 'unseeded' ? undefined : seed,
							outcomes,
							familyOutcomes,
							limits,
						})
						const value = JSON.stringify(light)
						const footprint =
							light === undefined
								? 'none'
								: value === JSON.stringify(measurePeak(outcomes))
									? 'peak'
									: value === JSON.stringify(measurePeak(familyOutcomes))
										? 'family'
										: value === threshold
											? 'threshold'
											: 'unread'
						return {
							label: `solo=${String(solo)} edits=${String(edits)} seed=${seed} key=${keyState} family=${familyState}`,
							subject: { solo, edits, seed, keyState, familyState },
							observed: { lane: light === undefined ? 'heavy' : 'light', basis, footprint },
						}
					}),
				),
			),
		),
	)
}

/** Holds the live fixture context driven by {@link WriteTransaction} statechart scenarios. */
export interface TestWriteTransactionContext {
	readonly scratch: ScratchInterface
	readonly target: string
	readonly sourceFile: string
	readonly transaction: WriteTransaction
}

function createWriteTransactionContext(
	scenario: StateScenario<
		WriteTransactionPhase,
		WriteTransactionEvent,
		TestWriteTransactionContext
	>,
): TestWriteTransactionContext {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	const target = scratch.ensure('target')
	const sourceFile = scratch.write('source.txt', 'copied bytes\n')
	const isCommitFail =
		scenario.transition.name.includes('revert') || scenario.transition.from === 'reverted'
	const paths =
		scenario.transition.event === 'remove'
			? ['remove.txt']
			: ['write.txt', 'copy.txt', 'dir/sub', 'remove.txt']
	if (scenario.transition.event === 'remove' || isCommitFail) {
		scratch.write('target/remove.txt', 'before\n')
	}
	const preconditions = isCommitFail
		? [
				{
					path: join(target, 'remove.txt'),
					shape: 'file' as const,
					digest: computeDigest('before\n'),
				},
			]
		: undefined
	return {
		scratch,
		target,
		sourceFile,
		transaction: new WriteTransaction(target, paths, preconditions),
	}
}

function arrangeWriteTransactionPhase(
	context: TestWriteTransactionContext,
	state: WriteTransactionPhase,
): void {
	if (state === 'open') return
	if (state === 'committed') {
		context.transaction.write('write.txt', 'committed\n')
		context.transaction.commit()
		return
	}
	if (state === 'discarded') {
		context.transaction.write('write.txt', 'discarded\n')
		context.transaction.discard()
		return
	}
	context.transaction.remove('remove.txt')
	writeFileSync(join(context.target, 'remove.txt'), 'mutated\n')
	captureScaffoldCode(() => {
		context.transaction.commit()
	})
}

function applyWriteTransactionEvent(
	context: TestWriteTransactionContext,
	event: WriteTransactionEvent,
): ScaffoldErrorCode | undefined {
	if (event === 'write') {
		return captureScaffoldCode(() => {
			context.transaction.write('write.txt', 'staged text\n')
		})
	}
	if (event === 'copy') {
		return captureScaffoldCode(() => {
			context.transaction.copy('copy.txt', context.sourceFile, false)
		})
	}
	if (event === 'establish') {
		return captureScaffoldCode(() => {
			context.transaction.establish('dir/sub')
		})
	}
	if (event === 'remove') {
		return captureScaffoldCode(() => {
			context.transaction.remove('remove.txt')
		})
	}
	if (event === 'commit') {
		return captureScaffoldCode(() => {
			context.transaction.commit()
		})
	}
	context.transaction.discard()
	return undefined
}

/**
 * Builds executable statechart scenarios proving {@link WriteTransaction} phase transitions against
 * real temporary directories.
 *
 * @returns Scenarios covering open staging, commit promotion, precondition rollback, discard, and
 * closed refusals or idempotency.
 */
export function buildWriteTransactionScenarios(): ReadonlyArray<
	StateScenario<WriteTransactionPhase, WriteTransactionEvent, TestWriteTransactionContext>
> {
	return [
		{
			transition: { name: 'open + write -> open', from: 'open', event: 'write', to: 'open' },
			arrange: (context, from) => arrangeWriteTransactionPhase(context, from),
			act: (context, event) => {
				if (applyWriteTransactionEvent(context, event) !== undefined) {
					throw new Error('Expected open write to succeed')
				}
			},
			assert: (context) => {
				if (!context.transaction.open || context.transaction.phase !== 'open') {
					throw new Error('Expected transaction to remain open')
				}
			},
		},
		{
			transition: {
				name: 'open + commit -> committed',
				from: 'open',
				event: 'commit',
				to: 'committed',
			},
			arrange: (context, from) => {
				arrangeWriteTransactionPhase(context, from)
				context.transaction.write('write.txt', 'final\n')
			},
			act: (context, event) => {
				if (applyWriteTransactionEvent(context, event) !== undefined) {
					throw new Error('Expected open commit to succeed')
				}
			},
			assert: (context) => {
				if (context.transaction.open || context.transaction.phase !== 'committed') {
					throw new Error('Expected committed transaction to close')
				}
				if (!existsSync(join(context.target, 'write.txt'))) {
					throw new Error('Expected committed file in target')
				}
			},
		},
		{
			transition: {
				name: 'open + revert commit -> reverted',
				from: 'open',
				event: 'commit',
				to: 'reverted',
			},
			arrange: (context, from) => {
				arrangeWriteTransactionPhase(context, from)
				context.transaction.remove('remove.txt')
				writeFileSync(join(context.target, 'remove.txt'), 'mutated\n')
			},
			act: (context, event) => {
				const code = applyWriteTransactionEvent(context, event)
				if (code !== 'WRITE') throw new Error(`Expected WRITE revert, received ${String(code)}`)
			},
			assert: (context) => {
				if (context.transaction.open || context.transaction.phase !== 'reverted') {
					throw new Error('Expected reverted transaction to close')
				}
				if (existsSync(join(context.target, 'write.txt'))) {
					throw new Error('Expected staged file not to be promoted on revert')
				}
			},
		},
		{
			transition: {
				name: 'open + discard -> discarded',
				from: 'open',
				event: 'discard',
				to: 'discarded',
			},
			arrange: (context, from) => {
				arrangeWriteTransactionPhase(context, from)
				context.transaction.write('write.txt', 'abandoned\n')
			},
			act: (context, event) => {
				applyWriteTransactionEvent(context, event)
			},
			assert: (context) => {
				if (context.transaction.open || context.transaction.phase !== 'discarded') {
					throw new Error('Expected discarded transaction to close')
				}
				if (existsSync(join(context.target, 'write.txt'))) {
					throw new Error('Expected discarded file never to reach target')
				}
			},
		},
		{
			transition: {
				name: 'committed + write -> committed (refused)',
				from: 'committed',
				event: 'write',
				to: 'committed',
			},
			arrange: (context, from) => arrangeWriteTransactionPhase(context, from),
			act: (context, event) => {
				const code = applyWriteTransactionEvent(context, event)
				if (code !== 'WRITE') throw new Error(`Expected WRITE refusal, received ${String(code)}`)
			},
			assert: (context) => {
				if (context.transaction.open || context.transaction.phase !== 'committed') {
					throw new Error('Expected committed transaction to stay closed')
				}
			},
		},
		{
			transition: {
				name: 'reverted + commit -> reverted (refused)',
				from: 'reverted',
				event: 'commit',
				to: 'reverted',
			},
			arrange: (context, from) => arrangeWriteTransactionPhase(context, from),
			act: (context, event) => {
				const code = applyWriteTransactionEvent(context, event)
				if (code !== 'WRITE') throw new Error(`Expected WRITE refusal, received ${String(code)}`)
			},
			assert: (context) => {
				if (context.transaction.open || context.transaction.phase !== 'reverted') {
					throw new Error('Expected reverted transaction to stay closed')
				}
			},
		},
		{
			transition: {
				name: 'discarded + discard -> discarded (idempotent)',
				from: 'discarded',
				event: 'discard',
				to: 'discarded',
			},
			arrange: (context, from) => arrangeWriteTransactionPhase(context, from),
			act: (context, event) => {
				applyWriteTransactionEvent(context, event)
			},
			assert: (context) => {
				if (context.transaction.open || context.transaction.phase !== 'discarded') {
					throw new Error('Expected discarded transaction to stay closed')
				}
			},
		},
	]
}

/**
 * Creates a tracked array-backed {@link WriteTransaction} scenario context builder that registers
 * every allocated scratch directory for teardown.
 *
 * @param cleanups - Array receiving each allocated scratch directory for caller cleanup.
 * @returns A scenario context builder compatible with `executeScenarios`.
 */
export function createWriteTransactionScenarioBuilder(
	cleanups: ScratchInterface[],
): (
	scenario: StateScenario<
		WriteTransactionPhase,
		WriteTransactionEvent,
		TestWriteTransactionContext
	>,
) => TestWriteTransactionContext {
	return (scenario) => {
		const context = createWriteTransactionContext(scenario)
		cleanups.push(context.scratch)
		return context
	}
}

function observeClosedWriteTransactionEvent(
	transaction: WriteTransaction,
	sourceFile: string,
	intact: boolean,
	event: WriteTransactionEvent,
): MatrixCase {
	const from = transaction.phase
	const code = captureScaffoldCode(() => {
		if (event === 'write') transaction.write('w.txt', 'after\n')
		else if (event === 'copy') transaction.copy('c.txt', sourceFile, false)
		else if (event === 'establish') transaction.establish('d')
		else if (event === 'remove') transaction.remove('r.txt')
		else if (event === 'commit') transaction.commit()
		else transaction.discard()
	})
	const outcome =
		event === 'discard'
			? code === undefined && !transaction.open
				? 'ignored'
				: 'refused'
			: code === 'WRITE'
				? 'refused'
				: 'staged'
	return {
		label: `${from} ${event} stays ${from}`,
		subject: { from, event, intact },
		observed: { to: transaction.phase, outcome },
	}
}

/**
 * Observes real {@link WriteTransaction} lifecycle and destination-form admission cases for matrix
 * verification.
 *
 * @returns Observed lifecycle and admission cases matching `transaction.md`.
 */
export function observeWriteTransactionCases(): {
	readonly lifecycle: readonly MatrixCase[]
	readonly admission: readonly MatrixCase[]
} {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		const sourceFile = scratch.write('copy-source.txt', 'source\n')
		const openTarget = scratch.ensure('open-target')
		scratch.write('open-target/r.txt', 'gone\n')
		const openTx = new WriteTransaction(openTarget, ['w.txt', 'c.txt', 'd', 'r.txt'])
		const openWriteCode = captureScaffoldCode(() => openTx.write('w.txt', 'text\n'))
		const openWritePhase = openTx.phase
		const openCopyCode = captureScaffoldCode(() => openTx.copy('c.txt', sourceFile, false))
		const openCopyPhase = openTx.phase
		const openEstablishCode = captureScaffoldCode(() => openTx.establish('d'))
		const openEstablishPhase = openTx.phase
		const openRemoveCode = captureScaffoldCode(() => openTx.remove('r.txt'))
		const openRemovePhase = openTx.phase
		openTx.discard()

		const commitTarget = scratch.ensure('commit-target')
		const commitTx = new WriteTransaction(commitTarget, ['w.txt', 'c.txt', 'd', 'r.txt'])
		commitTx.write('w.txt', 'final\n')
		const committedPaths = commitTx.commit()
		const commitPhase = commitTx.phase

		const rollbackTarget = scratch.ensure('rollback-target')
		scratch.write('rollback-target/item.txt', 'initial\n')
		const rollbackTx = new WriteTransaction(
			rollbackTarget,
			['item.txt', 'w.txt', 'c.txt', 'd', 'r.txt'],
			[
				{
					path: join(rollbackTarget, 'item.txt'),
					shape: 'file',
					digest: computeDigest('initial\n'),
				},
			],
		)
		rollbackTx.write('item.txt', 'staged\n')
		scratch.write('rollback-target/item.txt', 'changed\n')
		const rollbackCode = captureScaffoldCode(() => rollbackTx.commit())
		const rollbackPhase = rollbackTx.phase

		const discardTarget = scratch.ensure('discard-target')
		const discardTx = new WriteTransaction(discardTarget, ['w.txt', 'c.txt', 'd', 'r.txt'])
		discardTx.write('w.txt', 'abandoned\n')
		const discardCode = captureScaffoldCode(() => discardTx.discard())
		const discardPhase = discardTx.phase
		const discardedClean = !existsSync(join(discardTarget, 'w.txt'))

		const terminalCases = (
			[
				[commitTx, true],
				[rollbackTx, false],
				[discardTx, true],
			] as const
		).flatMap(([tx, intact]) =>
			WRITE_TRANSACTION_EVENTS.map((event) =>
				observeClosedWriteTransactionEvent(tx, sourceFile, intact, event),
			),
		)

		const admission = (['absent', 'file', 'directory'] as const).flatMap((form) =>
			WRITE_PATH_OPERATIONS.map((operation): MatrixCase => {
				const target = scratch.ensure(`admit-${form}-${operation}`)
				if (form === 'file') scratch.write(`admit-${form}-${operation}/entry`, 'file\n')
				if (form === 'directory') scratch.ensure(`admit-${form}-${operation}/entry`)
				const tx = new WriteTransaction(target, ['entry'])
				try {
					const code = captureScaffoldCode(() => {
						if (operation === 'write') tx.write('entry', 'hello\n')
						else if (operation === 'copy') tx.copy('entry', sourceFile, false)
						else if (operation === 'establish') tx.establish('entry')
						else tx.remove('entry')
					})
					return {
						label: `${form} + ${operation}`,
						subject: { form, operation },
						observed: {
							admission: code === 'TARGET' ? 'refused' : 'admitted',
						},
					}
				} finally {
					tx.discard()
				}
			}),
		)

		return {
			lifecycle: [
				{
					label: 'open write stays open',
					subject: { from: 'open', event: 'write', intact: true },
					observed: {
						to: openWritePhase,
						outcome:
							openWriteCode === undefined && openWritePhase === 'open' ? 'staged' : 'refused',
					},
				},
				{
					label: 'open copy stays open',
					subject: { from: 'open', event: 'copy', intact: true },
					observed: {
						to: openCopyPhase,
						outcome: openCopyCode === undefined && openCopyPhase === 'open' ? 'staged' : 'refused',
					},
				},
				{
					label: 'open establish stays open',
					subject: { from: 'open', event: 'establish', intact: true },
					observed: {
						to: openEstablishPhase,
						outcome:
							openEstablishCode === undefined && openEstablishPhase === 'open'
								? 'staged'
								: 'refused',
					},
				},
				{
					label: 'open remove stays open',
					subject: { from: 'open', event: 'remove', intact: true },
					observed: {
						to: openRemovePhase,
						outcome:
							openRemoveCode === undefined && openRemovePhase === 'open' ? 'staged' : 'refused',
					},
				},
				{
					label: 'open commit transitions to committed',
					subject: { from: 'open', event: 'commit', intact: true },
					observed: {
						to: commitPhase,
						outcome: committedPaths.includes('w.txt') && !commitTx.open ? 'promoted' : 'refused',
					},
				},
				{
					label: 'open failing commit transitions to reverted',
					subject: { from: 'open', event: 'commit', intact: false },
					observed: {
						to: rollbackPhase,
						outcome: rollbackCode === 'WRITE' ? 'reverted' : 'promoted',
					},
				},
				{
					label: 'open discard transitions to discarded',
					subject: { from: 'open', event: 'discard', intact: true },
					observed: {
						to: discardPhase,
						outcome:
							discardCode === undefined && discardedClean && !discardTx.open
								? 'discarded'
								: 'refused',
					},
				},
				...terminalCases,
			],
			admission,
		}
	} finally {
		scratch.destroy()
	}
}

async function readScaffoldRejectionMessage(call: () => Promise<unknown>): Promise<string> {
	try {
		await call()
		return ''
	} catch (error) {
		return isScaffoldError(error) ? error.message : ''
	}
}

/**
 * Observes real {@link GitQuery} lifecycle and exit-check cases against a temporary git repository.
 *
 * @returns Observed lifecycle and exit-precedence cases matching `query.md`.
 */
export async function observeGitQueryCases(): Promise<{
	readonly lifecycle: readonly MatrixCase[]
	readonly exitPrecedence: readonly MatrixCase[]
}> {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		scratch.write('tracked.txt', 'hello\n')
		scratch.write('long.txt', 'a'.repeat(40_000))
		createRepository(scratch.path)
		trackFiles(scratch.path)
		commitFiles(scratch.path)

		const inFlight = new GitQuery(scratch.path, ['ls-files', '-z'])
		const inFlightRead = inFlight.read()
		const duplicateRunning = await captureScaffoldRejection(() => inFlight.read())
		await inFlightRead

		const clean = new GitQuery(scratch.path, ['ls-files', '-z'])
		const cleanRecords = await clean.read()
		const duplicateCompleted = await captureScaffoldRejection(() => clean.read())

		const failedNonZero = new GitQuery(scratch.path, ['rev-parse', '--verify', 'missing-ref'])
		const nonZeroCode = await captureScaffoldRejection(() => failedNonZero.read())
		const duplicateFailed = await captureScaffoldRejection(() => failedNonZero.read())

		const incomplete = new GitQuery(scratch.path, ['rev-parse', 'HEAD'])
		const incompleteMessage = await readScaffoldRejectionMessage(() => incomplete.read())

		const aborted = new GitQuery(scratch.path, ['show', 'HEAD:long.txt'])
		const abortedMessage = await readScaffoldRejectionMessage(() => aborted.read())
		const duplicateAborted = await captureScaffoldRejection(() => aborted.read())

		return {
			lifecycle: [
				{
					label: 'running read is refused while in flight',
					subject: { from: 'active', event: 'read', healthy: true },
					observed: {
						to: 'active',
						outcome: duplicateRunning === 'INVALID' ? 'refused' : 'started',
					},
				},
				{
					label: 'running refuse aborts controller and fails query',
					subject: { from: 'active', event: 'refuse', healthy: false },
					observed: {
						to:
							duplicateAborted === 'INVALID' &&
							abortedMessage.includes('beyond the supported path limit')
								? 'failed'
								: 'completed',
						outcome: abortedMessage.includes('beyond the supported path limit')
							? 'aborted'
							: 'completed',
					},
				},
				{
					label: 'running clean exit transitions to completed',
					subject: { from: 'active', event: 'exit', healthy: true },
					observed: {
						to: cleanRecords.includes('tracked.txt') ? 'completed' : 'failed',
						outcome: 'completed',
					},
				},
				{
					label: 'running nonzero exit transitions to failed',
					subject: { from: 'active', event: 'exit', healthy: false },
					observed: {
						to: nonZeroCode === 'TARGET' ? 'failed' : 'completed',
						outcome: 'failed',
					},
				},
				{
					label: 'completed read is refused as duplicate',
					subject: { from: 'completed', event: 'read', healthy: true },
					observed: {
						to: 'completed',
						outcome: duplicateCompleted === 'INVALID' ? 'refused' : 'started',
					},
				},
				{
					label: 'failed read is refused as duplicate',
					subject: { from: 'failed', event: 'read', healthy: false },
					observed: {
						to: 'failed',
						outcome: duplicateFailed === 'INVALID' ? 'refused' : 'started',
					},
				},
			],
			exitPrecedence: [
				{
					label: 'aborted controller signal fails first',
					subject: { aborted: true, signaled: false, code: 0, drained: false, pending: true },
					observed: {
						verdict: abortedMessage.includes('beyond the supported path limit')
							? 'aborted'
							: 'completed',
					},
				},
				{
					label: 'clean drained nul output completes',
					subject: { aborted: false, signaled: false, code: 0, drained: true, pending: false },
					observed: { verdict: cleanRecords.includes('tracked.txt') ? 'completed' : 'failed' },
				},
				{
					label: 'nonzero exit fails',
					subject: { aborted: false, signaled: false, code: 128, drained: true, pending: false },
					observed: { verdict: nonZeroCode === 'TARGET' ? 'nonzero' : 'completed' },
				},
				{
					label: 'non-nul trailing bytes fail as incomplete record',
					subject: { aborted: false, signaled: false, code: 0, drained: true, pending: true },
					observed: {
						verdict: incompleteMessage.includes('incomplete record') ? 'incomplete' : 'completed',
					},
				},
			],
		}
	} finally {
		scratch.destroy()
	}
}

/**
 * Observes real {@link Materializer} `repair`, `mirror`, and `remove` actions in scratch directories.
 *
 * @returns Observed cases covering repair, mirror, and remove tables of `materializer.md`.
 */
export function observeMaterializerCases(): {
	readonly repair: readonly MatrixCase[]
	readonly mirror: readonly MatrixCase[]
	readonly remove: readonly MatrixCase[]
} {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	const compiler = new Compiler()
	try {
		const blueprint = createBlueprint('materializer-fixture', { src: ['core'] })
		const plan = compiler.compile(blueprint).plan
		if (plan === undefined) throw new Error('Expected materializer fixture plan to compile')

		const repairTarget = scratch.ensure('repair')
		const staged = stageHost(WORKSPACE_ROOT, join(scratch.path, 'staged-host'))
		if (staged.length === 0) throw new Error('Expected staged host entries')
		const hosted = new Materializer({ host: join(scratch.path, 'staged-host') })
		try {
			hosted.materialize(plan, repairTarget)
			const contentArtifact = requireValue(
				plan.artifacts.find((each) => each.ownership === 'content' && each.origin !== 'host'),
			)
			const presenceArtifact = requireValue(
				plan.artifacts.find((each) => each.ownership === 'presence'),
			)
			const birthArtifact = requireValue(plan.artifacts.find((each) => each.ownership === 'birth'))
			scratch.write(`repair/${contentArtifact.path}`, 'stale content\n')
			rmSync(join(repairTarget, presenceArtifact.path))
			const audit = hosted.audit(plan, repairTarget)
			const repaired = hosted.repair(plan, audit, repairTarget)
			const reaudited = hosted.audit(plan, repairTarget)
			const cleanRepair = hosted.repair(plan, reaudited, repairTarget)

			const mirrorTarget = scratch.ensure('mirror')
			const upstreamContent = '# Updated Guide\n'
			scratch.write('mirror/guides/stale.md', '# Stale\n')
			scratch.write('mirror/guides/aligned.md', upstreamContent)
			scratch.write('mirror/guides/keep-on-fail.md', '# Existing\n')
			scratch.write('mirror/guides/stale-on-fail.md', '# Local stale fail\n')
			scratch.write('mirror/guides/stale-on-missing.md', '# Local stale missing\n')
			scratch.write('mirror/guides/stale-on-unmatched.md', '# Local stale unmatched\n')
			const mirrorResult = hosted.mirror(
				[
					{
						name: '@orkestrel/new',
						path: 'guides/new.md',
						lookup: 'found',
						content: upstreamContent,
					},
					{
						name: '@orkestrel/stale',
						path: 'guides/stale.md',
						lookup: 'found',
						content: upstreamContent,
						observed: contentToHex('# Stale\n'),
					},
					{
						name: '@orkestrel/aligned',
						path: 'guides/aligned.md',
						lookup: 'found',
						content: upstreamContent,
						observed: contentToHex(upstreamContent),
					},
					{
						name: '@orkestrel/scaffold',
						path: 'guides/scaffold.md',
						lookup: 'failed',
						note: 'unavailable',
					},
					{
						name: '@orkestrel/contract',
						path: 'guides/contract.md',
						lookup: 'unmatched',
						note: 'unmatched',
					},
					{
						name: '@orkestrel/unmatched-unhosted',
						path: 'guides/unmatched-unhosted.md',
						lookup: 'unmatched',
						note: 'unmatched',
					},
					{
						name: '@orkestrel/keep',
						path: 'guides/keep-on-fail.md',
						lookup: 'failed',
						note: 'unavailable',
						observed: contentToHex('# Existing\n'),
					},
					{
						name: '@orkestrel/stale-fail',
						path: 'guides/stale-on-fail.md',
						lookup: 'failed',
						note: 'unavailable',
						observed: contentToHex('# Local stale fail\n'),
					},
					{
						name: '@orkestrel/stale-missing',
						path: 'guides/stale-on-missing.md',
						lookup: 'absent',
						note: 'missing',
						observed: contentToHex('# Local stale missing\n'),
					},
					{
						name: '@orkestrel/stale-unmatched',
						path: 'guides/stale-on-unmatched.md',
						lookup: 'unmatched',
						note: 'unmatched',
						observed: contentToHex('# Local stale unmatched\n'),
					},
					{
						name: '@orkestrel/unhosted',
						path: 'guides/unhosted.md',
						lookup: 'absent',
						note: 'missing',
					},
				],
				mirrorTarget,
			)

			const removeTarget = scratch.ensure('remove')
			hosted.materialize(plan, removeTarget)
			scratch.write('remove/.claude/rules/foreign-tracked.md', 'foreign tracked\n')
			scratch.write('remove/.claude/rules/foreign-waived.md', 'foreign waived\n')
			scratch.write('remove/.claude/rules/foreign-untracked.md', 'foreign untracked\n')
			createRepository(removeTarget)
			trackFiles(removeTarget)
			rmSync(join(removeTarget, '.claude', 'rules', 'foreign-untracked.md'))
			commitFiles(removeTarget)
			scratch.write('remove/.claude/rules/foreign-untracked.md', 'untracked now\n')

			const removeAudit = hosted.audit(plan, removeTarget)
			const dirtyCode = captureScaffoldCode(() =>
				hosted.remove(
					plan,
					removeAudit,
					{
						tracked: ['.claude/rules/foreign-tracked.md', '.claude/rules/foreign-waived.md'],
						dirty: ['dirty.txt'],
					},
					removeTarget,
				),
			)
			const cleaned = hosted.remove(
				plan,
				removeAudit,
				{ tracked: ['.claude/rules/foreign-tracked.md'], dirty: [] },
				removeTarget,
			)
			const waived = hosted.remove(
				plan,
				hosted.audit(plan, removeTarget),
				{ tracked: ['.claude/rules/foreign-waived.md'], dirty: [] },
				removeTarget,
			)

			return {
				repair: [
					{
						label: 'content stale written',
						subject: { verb: 'repair', ownership: 'content', drift: 'stale' },
						observed: {
							action: repaired.written.includes(contentArtifact.path) ? 'write' : 'skip',
						},
					},
					{
						label: 'presence missing written',
						subject: { verb: 'repair', ownership: 'presence', drift: 'absent' },
						observed: {
							action: repaired.written.includes(presenceArtifact.path) ? 'write' : 'skip',
						},
					},
					{
						label: 'birth aligned skipped',
						subject: { verb: 'repair', ownership: 'birth', drift: 'aligned' },
						observed: {
							action: cleanRepair.skipped.includes(birthArtifact.path) ? 'skip' : 'write',
						},
					},
					{
						label: 'content aligned skipped',
						subject: { verb: 'repair', ownership: 'content', drift: 'aligned' },
						observed: {
							action: cleanRepair.skipped.includes(contentArtifact.path) ? 'skip' : 'write',
						},
					},
					{
						label: 'presence stale unreachable',
						subject: { verb: 'repair', ownership: 'presence', drift: 'stale' },
						observed: {
							action: matchesArtifactDriftReachability('presence', {
								path: presenceArtifact.path,
								group: presenceArtifact.group,
								ownership: 'presence',
								drift: 'stale',
								observed: 'aa',
							})
								? 'write'
								: 'unreachable',
						},
					},
					{
						label: 'birth missing unreachable',
						subject: { verb: 'repair', ownership: 'birth', drift: 'absent' },
						observed: {
							action: matchesArtifactDriftReachability('birth', {
								path: birthArtifact.path,
								group: birthArtifact.group,
								ownership: 'birth',
								drift: 'absent',
							})
								? 'write'
								: 'unreachable',
						},
					},
				],
				mirror: [
					{
						label: 'found absent writes upstream',
						subject: { verb: 'mirror', lookup: 'found', observed: 'absent', hosted: false },
						observed: {
							action: mirrorResult.written.includes('guides/new.md') ? 'fetched' : 'skip',
						},
					},
					{
						label: 'found stale writes upstream',
						subject: { verb: 'mirror', lookup: 'found', observed: 'stale', hosted: false },
						observed: {
							action: mirrorResult.written.includes('guides/stale.md') ? 'fetched' : 'skip',
						},
					},
					{
						label: 'found aligned skipped',
						subject: { verb: 'mirror', lookup: 'found', observed: 'aligned', hosted: false },
						observed: {
							action: mirrorResult.skipped.includes('guides/aligned.md') ? 'skip' : 'fetched',
						},
					},
					{
						label: 'failed absent hosted writes hosted',
						subject: { verb: 'mirror', lookup: 'failed', observed: 'absent', hosted: true },
						observed: {
							action: mirrorResult.written.includes('guides/scaffold.md') ? 'hosted' : 'skip',
						},
					},
					{
						label: 'unmatched absent hosted writes hosted',
						subject: { verb: 'mirror', lookup: 'unmatched', observed: 'absent', hosted: true },
						observed: {
							action: mirrorResult.written.includes('guides/contract.md') ? 'hosted' : 'skip',
						},
					},
					{
						label: 'unmatched absent unhosted skips',
						subject: { verb: 'mirror', lookup: 'unmatched', observed: 'absent', hosted: false },
						observed: {
							action: mirrorResult.skipped.includes('guides/unmatched-unhosted.md')
								? 'skip'
								: 'hosted',
						},
					},
					{
						label: 'failed present keeps local copy',
						subject: { verb: 'mirror', lookup: 'failed', observed: 'aligned', hosted: true },
						observed: {
							action: mirrorResult.skipped.includes('guides/keep-on-fail.md') ? 'skip' : 'hosted',
						},
					},
					{
						label: 'failed stale keeps local copy',
						subject: { verb: 'mirror', lookup: 'failed', observed: 'stale', hosted: false },
						observed: {
							action: mirrorResult.skipped.includes('guides/stale-on-fail.md') ? 'skip' : 'hosted',
						},
					},
					{
						label: 'missing stale keeps local copy',
						subject: { verb: 'mirror', lookup: 'absent', observed: 'stale', hosted: false },
						observed: {
							action: mirrorResult.skipped.includes('guides/stale-on-missing.md')
								? 'skip'
								: 'hosted',
						},
					},
					{
						label: 'unmatched stale keeps local copy',
						subject: { verb: 'mirror', lookup: 'unmatched', observed: 'stale', hosted: false },
						observed: {
							action: mirrorResult.skipped.includes('guides/stale-on-unmatched.md')
								? 'skip'
								: 'hosted',
						},
					},
					{
						label: 'missing absent unhosted skips',
						subject: { verb: 'mirror', lookup: 'absent', observed: 'absent', hosted: false },
						observed: {
							action: mirrorResult.skipped.includes('guides/unhosted.md') ? 'skip' : 'hosted',
						},
					},
				],
				remove: [
					{
						label: 'dirty without waiver refused',
						subject: {
							verb: 'remove',
							drift: 'foreign',
							tracked: true,
							dirty: true,
							waived: false,
						},
						observed: { action: dirtyCode === 'TARGET' ? 'refuse' : 'skip' },
					},
					{
						label: 'clean planned path never removed',
						subject: {
							verb: 'remove',
							drift: 'aligned',
							tracked: true,
							dirty: false,
							waived: false,
						},
						observed: {
							action: cleaned.removed.includes(contentArtifact.path) ? 'delete' : 'skip',
						},
					},
					{
						label: 'waived planned path never removed',
						subject: { verb: 'remove', drift: 'aligned', tracked: true, dirty: true, waived: true },
						observed: { action: waived.removed.includes(contentArtifact.path) ? 'delete' : 'skip' },
					},
					{
						label: 'foreign untracked clean skipped',
						subject: {
							verb: 'remove',
							drift: 'foreign',
							tracked: false,
							dirty: false,
							waived: false,
						},
						observed: {
							action: cleaned.skipped.includes('.claude/rules/foreign-untracked.md')
								? 'skip'
								: 'delete',
						},
					},
					{
						label: 'foreign untracked waived skipped',
						subject: {
							verb: 'remove',
							drift: 'foreign',
							tracked: false,
							dirty: true,
							waived: true,
						},
						observed: {
							action: waived.skipped.includes('.claude/rules/foreign-untracked.md')
								? 'skip'
								: 'delete',
						},
					},
					{
						label: 'foreign tracked clean deletes',
						subject: {
							verb: 'remove',
							drift: 'foreign',
							tracked: true,
							dirty: false,
							waived: false,
						},
						observed: {
							action: cleaned.removed.includes('.claude/rules/foreign-tracked.md')
								? 'delete'
								: 'skip',
						},
					},
					{
						label: 'foreign tracked waived deletes',
						subject: {
							verb: 'remove',
							drift: 'foreign',
							tracked: true,
							dirty: true,
							waived: true,
						},
						observed: {
							action: waived.removed.includes('.claude/rules/foreign-waived.md')
								? 'delete'
								: 'skip',
						},
					},
				],
			}
		} finally {
			hosted.destroy()
		}
	} finally {
		compiler.destroy()
		scratch.destroy()
	}
}

function commitIfDirty(target: string): void {
	const dirty = execFileSync('git', ['status', '--porcelain'], {
		cwd: target,
		encoding: 'utf8',
	}).trim()
	if (dirty.length === 0) return
	trackFiles(target)
	commitFiles(target)
}

function classifyOverwriteNote(note: unknown): string {
	if (!isString(note)) return 'none'
	if (note.includes('--offline reads none')) return 'offline'
	if (note.includes('distributed floor')) return 'fallback'
	if (note.startsWith('The catalog step did not complete:')) return 'unfinished'
	return 'none'
}

function readOverwriteProvenance(output: string | undefined): {
	readonly host?: unknown
	readonly versions?: unknown
	readonly guides?: unknown
} {
	const parsed = parseJSON(output ?? '')
	if (!isRecord(parsed) || !isRecord(parsed.provenance)) return {}
	return {
		host: parsed.provenance.host,
		versions: parsed.provenance.versions,
		guides: parsed.provenance.guides,
	}
}

/**
 * Observes real {@link CLI} `overwrite` runs across offline, failing, floor-fallback, drifted, and
 * clean upstream servers.
 *
 * @returns Observed cases matching `overwrite.md`.
 */
export async function observeCliOverwriteCases(): Promise<readonly MatrixCase[]> {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		const sink = createSink()
		const cli = new CLI(sink.options)
		const born = await createBornTarget(scratch, cli, ['--src', 'core', '--bin'])
		const manifest = readInstalledRecord(born.target)
		const dependencies = ['dependencies', 'devDependencies'].flatMap((field) =>
			isRecord(manifest[field]) ? Object.entries(manifest[field]) : [],
		)
		const fleetNames = dependencies
			.map(([name]) => name)
			.filter((name) => name.startsWith('@orkestrel/'))
		const packumentReplies = Object.fromEntries(
			dependencies.map(([name, range]) => {
				if (!isString(range)) throw new Error(`Missing range for ${name}`)
				return [
					`/${name.replace('/', '%2F')}`,
					{ status: 200, body: buildPackument(range.replace(/^\^/u, '')) },
				]
			}),
		)
		const guideReplies = Object.fromEntries(
			fleetNames.map((name) => {
				const short = name.slice('@orkestrel/'.length)
				return [
					`/orkestrel/${short}/refs/heads/main/guides/${short}.md`,
					{
						status: 200,
						body: readFileSync(join(WORKSPACE_ROOT, 'guides', `${short}.md`), 'utf8'),
						type: 'text/plain',
					},
				]
			}),
		)
		const floorReplies = buildInstalledHostReplies(readHostFloor())
		const brokenHostPath = requireValue(
			Object.keys(floorReplies).find(
				(key) => key !== '/orkestrel/scaffold/refs/heads/main/host.json',
			),
		)
		const brokenPackumentPath = requireValue(Object.keys(packumentReplies)[0])
		const brokenGuidePath = requireValue(Object.keys(guideReplies)[0])

		const offlineExit = await cli.execute([
			'overwrite',
			'--offline',
			'--target',
			born.target,
			'--json',
		])
		const offlineRaw = sink.output.at(-1)
		const offlineOut = parseJSON(offlineRaw ?? '')
		const offlineNote = isRecord(offlineOut) ? classifyOverwriteNote(offlineOut.note) : 'none'
		const offlineProvenance = readOverwriteProvenance(offlineRaw)
		commitIfDirty(born.target)

		const cleanServer = await createUpstreamServer({
			...floorReplies,
			'/-/org/orkestrel/package': { status: 200, body: buildOrganization(fleetNames) },
			...packumentReplies,
			...guideReplies,
		})
		const failingCatalogServer = await createUpstreamServer({
			...floorReplies,
			'/-/org/orkestrel/package': { status: 500, body: '{"error":"unavailable"}' },
			...packumentReplies,
			...guideReplies,
		})
		const hostFallbackServer = await createUpstreamServer({
			...floorReplies,
			[brokenHostPath]: { status: 500, body: 'unavailable' },
			'/-/org/orkestrel/package': { status: 200, body: buildOrganization(fleetNames) },
			...packumentReplies,
			...guideReplies,
		})
		const versionsFallbackServer = await createUpstreamServer({
			...floorReplies,
			'/-/org/orkestrel/package': { status: 200, body: buildOrganization(fleetNames) },
			...packumentReplies,
			[brokenPackumentPath]: { status: 500, body: '{"error":"unavailable"}' },
			...guideReplies,
		})
		const guideFallbackServer = await createUpstreamServer({
			...floorReplies,
			'/-/org/orkestrel/package': { status: 200, body: buildOrganization(fleetNames) },
			...packumentReplies,
			...guideReplies,
			[brokenGuidePath]: { status: 500, body: 'unavailable' },
		})

		try {
			const cleanSink = createSink()
			const cleanExit = await new CLI(buildCLIOptions(cleanSink, cleanServer.base)).execute([
				'overwrite',
				'--target',
				born.target,
				'--json',
			])
			const cleanRaw = cleanSink.output.at(-1)
			const cleanOut = parseJSON(cleanRaw ?? '')
			const cleanNote = isRecord(cleanOut) ? classifyOverwriteNote(cleanOut.note) : 'none'
			const cleanProvenance = readOverwriteProvenance(cleanRaw)
			commitIfDirty(born.target)

			const failSink = createSink()
			const failExit = await new CLI(buildCLIOptions(failSink, failingCatalogServer.base)).execute([
				'overwrite',
				'--target',
				born.target,
				'--json',
			])
			const failRaw = failSink.output.at(-1)
			const failOut = parseJSON(failRaw ?? '')
			const failNote = isRecord(failOut) ? classifyOverwriteNote(failOut.note) : 'none'
			const failProvenance = readOverwriteProvenance(failRaw)
			commitIfDirty(born.target)

			const hostSink = createSink()
			const hostExit = await new CLI(buildCLIOptions(hostSink, hostFallbackServer.base)).execute([
				'overwrite',
				'--target',
				born.target,
				'--json',
			])
			const hostRaw = hostSink.output.at(-1)
			const hostOut = parseJSON(hostRaw ?? '')
			const hostNote = isRecord(hostOut) ? classifyOverwriteNote(hostOut.note) : 'none'
			const hostProvenance = readOverwriteProvenance(hostRaw)
			commitIfDirty(born.target)

			const versionsSink = createSink()
			const versionsExit = await new CLI(
				buildCLIOptions(versionsSink, versionsFallbackServer.base),
			).execute(['overwrite', '--target', born.target, '--json'])
			const versionsRaw = versionsSink.output.at(-1)
			const versionsOut = parseJSON(versionsRaw ?? '')
			const versionsNote = isRecord(versionsOut) ? classifyOverwriteNote(versionsOut.note) : 'none'
			const versionsProvenance = readOverwriteProvenance(versionsRaw)
			commitIfDirty(born.target)

			const guideSink = createSink()
			const guideExit = await new CLI(buildCLIOptions(guideSink, guideFallbackServer.base)).execute(
				['overwrite', '--target', born.target, '--json'],
			)
			const guideRaw = guideSink.output.at(-1)
			const guideOut = parseJSON(guideRaw ?? '')
			const guideNote = isRecord(guideOut) ? classifyOverwriteNote(guideOut.note) : 'none'
			const guideProvenance = readOverwriteProvenance(guideRaw)
			commitIfDirty(born.target)

			mkdirSync(join(born.target, '.claude', 'rules'), { recursive: true })
			writeFileSync(join(born.target, '.claude', 'rules', 'untracked-foreign.md'), 'foreign\n')
			const driftedSink = createSink()
			const driftedExit = await new CLI(buildCLIOptions(driftedSink, cleanServer.base)).execute([
				'overwrite',
				'--dirty',
				'--target',
				born.target,
				'--json',
			])
			const driftedRaw = driftedSink.output.at(-1)
			const driftedOut = parseJSON(driftedRaw ?? '')
			const driftedNote = isRecord(driftedOut) ? classifyOverwriteNote(driftedOut.note) : 'none'
			const driftedProvenance = readOverwriteProvenance(driftedRaw)

			return [
				{
					label: 'offline overwrite skips catalog and exits 1',
					subject: {
						offline: true,
						drifted: false,
						host: isString(offlineProvenance.host) ? offlineProvenance.host : 'floor',
						versions: isString(offlineProvenance.versions) ? offlineProvenance.versions : 'floor',
						guides: isString(offlineProvenance.guides) ? offlineProvenance.guides : 'live',
						cataloged: true,
					},
					observed: { exit: offlineExit, note: offlineNote },
				},
				{
					label: 'unfinished online catalog exits 1',
					subject: {
						offline: false,
						drifted: false,
						host: isString(failProvenance.host) ? failProvenance.host : 'live',
						versions: isString(failProvenance.versions) ? failProvenance.versions : 'live',
						guides: isString(failProvenance.guides) ? failProvenance.guides : 'live',
						cataloged: false,
					},
					observed: { exit: failExit, note: failNote },
				},
				{
					label: 'host floor fallback exits 1 with fallback note',
					subject: {
						offline: false,
						drifted: false,
						host: isString(hostProvenance.host) ? hostProvenance.host : 'live',
						versions: isString(hostProvenance.versions) ? hostProvenance.versions : 'live',
						guides: isString(hostProvenance.guides) ? hostProvenance.guides : 'live',
						cataloged: true,
					},
					observed: { exit: hostExit, note: hostNote },
				},
				{
					label: 'versions floor fallback exits 1 with fallback note',
					subject: {
						offline: false,
						drifted: false,
						host: isString(versionsProvenance.host) ? versionsProvenance.host : 'live',
						versions: isString(versionsProvenance.versions) ? versionsProvenance.versions : 'live',
						guides: isString(versionsProvenance.guides) ? versionsProvenance.guides : 'live',
						cataloged: true,
					},
					observed: { exit: versionsExit, note: versionsNote },
				},
				{
					label: 'guide floor fallback exits 1 with fallback note',
					subject: {
						offline: false,
						drifted: false,
						host: isString(guideProvenance.host) ? guideProvenance.host : 'live',
						versions: isString(guideProvenance.versions) ? guideProvenance.versions : 'live',
						guides: isString(guideProvenance.guides) ? guideProvenance.guides : 'live',
						cataloged: true,
					},
					observed: { exit: guideExit, note: guideNote },
				},
				{
					label: 'drifted online overwrite with live baselines exits 1',
					subject: {
						offline: false,
						drifted: true,
						host: isString(driftedProvenance.host) ? driftedProvenance.host : 'live',
						versions: isString(driftedProvenance.versions) ? driftedProvenance.versions : 'live',
						guides: isString(driftedProvenance.guides) ? driftedProvenance.guides : 'live',
						cataloged: true,
					},
					observed: { exit: driftedExit, note: driftedNote },
				},
				{
					label: 'clean online overwrite exits 0',
					subject: {
						offline: false,
						drifted: false,
						host: isString(cleanProvenance.host) ? cleanProvenance.host : 'live',
						versions: isString(cleanProvenance.versions) ? cleanProvenance.versions : 'live',
						guides: isString(cleanProvenance.guides) ? cleanProvenance.guides : 'live',
						cataloged: true,
					},
					observed: { exit: cleanExit, note: cleanNote },
				},
			]
		} finally {
			await Promise.all([
				cleanServer.destroy(),
				failingCatalogServer.destroy(),
				hostFallbackServer.destroy(),
				versionsFallbackServer.destroy(),
				guideFallbackServer.destroy(),
			])
		}
	} finally {
		scratch.destroy()
	}
}

function withEnvironment<TResult>(
	overrides: Readonly<Record<string, string | undefined>>,
	action: () => TResult,
): TResult {
	const prior = Object.fromEntries(Object.keys(overrides).map((key) => [key, process.env[key]]))
	for (const [key, value] of Object.entries(overrides)) {
		if (value === undefined) delete process.env[key]
		else process.env[key] = value
	}
	try {
		return action()
	} finally {
		for (const [key, value] of Object.entries(prior)) {
			if (value === undefined) delete process.env[key]
			else process.env[key] = value
		}
	}
}

async function withEnvironmentAsync<TResult>(
	overrides: Readonly<Record<string, string | undefined>>,
	action: () => Promise<TResult>,
): Promise<TResult> {
	const prior = Object.fromEntries(Object.keys(overrides).map((key) => [key, process.env[key]]))
	for (const [key, value] of Object.entries(overrides)) {
		if (value === undefined) delete process.env[key]
		else process.env[key] = value
	}
	try {
		return await action()
	} finally {
		for (const [key, value] of Object.entries(prior)) {
			if (value === undefined) delete process.env[key]
			else process.env[key] = value
		}
	}
}

function createWaveMatrixTarget(
	scratch: ScratchInterface,
	name: string,
	options: {
		readonly overwriteMode: 'clean' | 'attributed' | 'outside'
		readonly formatWrites?: boolean
		readonly failGate?: boolean
	},
): string {
	const target = scratch.ensure(name)
	scratch.write(`${name}/.gitignore`, 'tmp/\nnode_modules/\n')
	scratch.write(
		`${name}/package.json`,
		`${JSON.stringify(
			{
				name: '@fixture/wave',
				version: '1.0.1',
				type: 'module',
				devDependencies: {
					'@orkestrel/scaffold': '^1.0.0',
					oxfmt: '^0.81.0',
				},
				scripts: {
					format: 'node format.js',
					'format:check': 'node check.js',
					'lint:check': 'node -e ""',
					check: 'node -e ""',
					build: 'node -e ""',
					test: 'node -e ""',
				},
			},
			undefined,
			'\t',
		)}\n`,
	)
	const waveLockPackages = {
		'node_modules/@orkestrel/scaffold': { version: '1.0.0', dev: true },
		'node_modules/oxfmt': { version: '0.81.0', dev: true },
	}
	scratch.write(
		`${name}/package-lock.json`,
		`${JSON.stringify(
			{
				name: '@fixture/wave',
				version: '1.0.1',
				lockfileVersion: 3,
				requires: true,
				packages: {
					'': {
						name: '@fixture/wave',
						version: '1.0.1',
						devDependencies: {
							'@orkestrel/scaffold': '^1.0.0',
							oxfmt: '^0.81.0',
						},
					},
					...waveLockPackages,
				},
			},
			undefined,
			'\t',
		)}\n`,
	)
	scratch.write(
		`${name}/node_modules/.package-lock.json`,
		`${JSON.stringify(
			{
				name: '@fixture/wave',
				version: '1.0.1',
				lockfileVersion: 3,
				requires: true,
				packages: waveLockPackages,
			},
			undefined,
			'\t',
		)}\n`,
	)
	scratch.write(
		`${name}/format.js`,
		options.formatWrites === true
			? "import { writeFileSync } from 'node:fs'\nwriteFileSync('formatted.txt', 'formatted\\n')\n"
			: '',
	)
	scratch.write(`${name}/check.js`, options.failGate === true ? 'process.exitCode = 1\n' : '')
	scratch.write(`${name}/README.md`, '# Fixture\n')
	scratch.write(`${name}/node_modules/oxfmt/package.json`, '{"name":"oxfmt","version":"0.81.0"}\n')
	scratch.write(
		`${name}/node_modules/@orkestrel/scaffold/package.json`,
		'{"name":"@orkestrel/scaffold","version":"1.0.0","type":"module"}\n',
	)
	const overwriteScript = [
		"import { writeFileSync } from 'node:fs'",
		'const args = process.argv.slice(2)',
		"const offline = args.includes('--offline')",
		"if (args[0] === 'audit' && args.includes('--json')) {",
		'	console.log(\'{"releases":[]}\')',
		"} else if (args[0] === 'overwrite') {",
		`	const mode = ${JSON.stringify(options.overwriteMode)}`,
		"	const written = mode === 'clean' ? [] : ['README.md']",
		"	if (mode !== 'clean') writeFileSync('README.md', offline ? '# Offline\\n' : '# Online\\n')",
		"	if (mode === 'outside') writeFileSync('outside.txt', 'outside\\n')",
		'	const envelope = offline',
		"		? { note: 'The catalog step did not complete: the catalog reads upstream and --offline reads none.', written, removed: [] }",
		'		: { written, removed: [] }',
		'	console.log(JSON.stringify(envelope))',
		'	if (offline) process.exitCode = 1',
		'}',
		'',
	].join('\n')
	scratch.write(`${name}/node_modules/@orkestrel/scaffold/dist/bin/main.js`, overwriteScript)
	createRepository(target)
	execFileSync('git', ['config', 'user.name', 'Wave Fixture'], { cwd: target, windowsHide: true })
	execFileSync('git', ['config', 'user.email', 'wave@orkestrel.invalid'], {
		cwd: target,
		windowsHide: true,
	})
	execFileSync('git', ['config', 'commit.gpgsign', 'false'], { cwd: target, windowsHide: true })
	trackFiles(target)
	commitFiles(target)
	return target
}

async function runWaveVisitFixture(values: WaveArguments['values']): Promise<WaveVisit> {
	const visit = await withEnvironmentAsync(
		{
			npm_config_offline: 'true',
			npm_config_registry: 'http://127.0.0.1:1',
			npm_config_fetch_retries: '0',
		},
		() => runVisit(values),
	)
	if (visit === undefined) throw new Error('Expected runVisit to return a Visit')
	return visit
}

function deriveWaveTo(visit: WaveVisit, step: string): string {
	const visitExit = failedWaveVisit(visit.steps) ? 1 : 0
	const executed = [...new Set(visit.steps.map((entry) => entry.step))]
	const index = executed.indexOf(step)
	if (index === -1) {
		throw new Error(`Wave visit did not execute step ${step}: ${JSON.stringify(visit.steps)}`)
	}
	const rows = visit.steps.filter((entry) => entry.step === step)
	if (failedWaveVisit(rows) && visitExit !== 0) return requireValue(WAVE_STATES.at(-1))
	const next = executed[index + 1]
	if (next !== undefined) return next
	if (step === STEPS.at(-1) && visitExit === 0) return requireValue(WAVE_STATES.at(-2))
	throw new Error(`Wave visit has no transition following ${step}`)
}

function deriveWaveOutcome(visit: WaveVisit, step: string, offline: boolean): string {
	const rows = visit.steps.filter((entry) => entry.step === step)
	if (failedWaveVisit(rows)) return 'halted'
	if (step === 'overwrite' && offline) {
		return rows.some((entry) => entry.note?.includes('offline overwrite skipped') ?? false)
			? 'offline'
			: 'halted'
	}
	if (step === 'record') {
		if (rows.some((entry) => entry.note === 'nothing to commit')) return 'unchanged'
		if (rows.some((entry) => entry.note?.includes('stays uncommitted') ?? false)) return 'deferred'
		if (rows.some((entry) => entry.command.includes('commit') && entry.exit === 0)) {
			return 'committed'
		}
		return 'halted'
	}
	if (step === 'compare' && !failedWaveVisit(visit.steps)) return 'done'
	return 'advanced'
}

/**
 * Observes real `wave.ts` `runVisit` progressions and `record` attributions in scratch git
 * repositories.
 *
 * @returns Observed cases matching `wave.md`.
 */
export async function observeWaveCases(): Promise<readonly MatrixCase[]> {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	try {
		const onlineCleanTarget = createWaveMatrixTarget(scratch, 'wave-online-clean', {
			overwriteMode: 'clean',
		})
		const onlineCleanVisit = await runWaveVisitFixture({
			target: onlineCleanTarget,
			offline: false,
		})

		const offlineAttributedTarget = createWaveMatrixTarget(scratch, 'wave-offline-attributed', {
			overwriteMode: 'attributed',
		})
		const offlineAttributedVisit = await runWaveVisitFixture({
			target: offlineAttributedTarget,
			offline: true,
			from: 'overwrite',
			to: 'gates',
		})

		const onlineAttributedTarget = createWaveMatrixTarget(scratch, 'wave-online-attributed', {
			overwriteMode: 'attributed',
			formatWrites: true,
		})
		const onlineAttributedVisit = await runWaveVisitFixture({
			target: onlineAttributedTarget,
			offline: false,
			from: 'overwrite',
			to: 'gates',
		})

		const unattributedTarget = createWaveMatrixTarget(scratch, 'wave-unattributed', {
			overwriteMode: 'clean',
		})
		scratch.write('wave-unattributed/stray.txt', 'dirty\n')
		const unattributedVisit = await runWaveVisitFixture({
			target: unattributedTarget,
			offline: false,
			from: 'record',
			to: 'gates',
		})

		const onlineOutsideTarget = createWaveMatrixTarget(scratch, 'wave-online-outside', {
			overwriteMode: 'outside',
		})
		const onlineOutsideVisit = await runWaveVisitFixture({
			target: onlineOutsideTarget,
			offline: false,
			from: 'overwrite',
			to: 'gates',
		})

		const haltedGateTarget = createWaveMatrixTarget(scratch, 'wave-halted-gate', {
			overwriteMode: 'clean',
			failGate: true,
		})
		const haltedGateVisit = await runWaveVisitFixture({
			target: haltedGateTarget,
			offline: false,
			from: 'gates',
			to: 'compare',
		})

		const doneState = deriveWaveTo(onlineCleanVisit, requireValue(STEPS.at(-1)))
		const haltedState = deriveWaveTo(haltedGateVisit, 'gates')
		const onlineSteps = STEPS.map((step): MatrixCase => ({
			label: `online ${step} progression`,
			subject: { step, event: 'attempt', offline: false, attribution: 'clean' },
			observed: {
				outcome: deriveWaveOutcome(onlineCleanVisit, step, false),
				to: deriveWaveTo(onlineCleanVisit, step),
			},
		}))

		return [
			...onlineSteps,
			{
				label: 'offline overwrite passes to verify',
				subject: { step: 'overwrite', event: 'attempt', offline: true, attribution: 'attributed' },
				observed: {
					outcome: deriveWaveOutcome(offlineAttributedVisit, 'overwrite', true),
					to: deriveWaveTo(offlineAttributedVisit, 'overwrite'),
				},
			},
			{
				label: 'offline attributed record keeps uncommitted to gates',
				subject: { step: 'record', event: 'attempt', offline: true, attribution: 'attributed' },
				observed: {
					outcome: deriveWaveOutcome(offlineAttributedVisit, 'record', true),
					to: deriveWaveTo(offlineAttributedVisit, 'record'),
				},
			},
			{
				label: 'online attributed record commits to gates',
				subject: { step: 'record', event: 'attempt', offline: false, attribution: 'attributed' },
				observed: {
					outcome: deriveWaveOutcome(onlineAttributedVisit, 'record', false),
					to: deriveWaveTo(onlineAttributedVisit, 'record'),
				},
			},
			{
				label: 'unattributed record halts visit',
				subject: { step: 'record', event: 'attempt', offline: false, attribution: 'unattributed' },
				observed: {
					outcome: deriveWaveOutcome(unattributedVisit, 'record', false),
					to: deriveWaveTo(unattributedVisit, 'record'),
				},
			},
			{
				label: 'online outside dirty path at record halts visit',
				subject: { step: 'record', event: 'attempt', offline: false, attribution: 'outside' },
				observed: {
					outcome: deriveWaveOutcome(onlineOutsideVisit, 'record', false),
					to: deriveWaveTo(onlineOutsideVisit, 'record'),
				},
			},
			{
				label: 'failed gate step halts visit',
				subject: { step: 'gates', event: 'halt', offline: false, attribution: 'clean' },
				observed: {
					outcome: deriveWaveOutcome(haltedGateVisit, 'gates', false),
					to: haltedState,
				},
			},
			{
				label: 'completed visit stops after compare',
				subject: { step: doneState, event: 'attempt', offline: false, attribution: 'clean' },
				observed: {
					outcome:
						onlineCleanVisit.steps.at(-1)?.step === STEPS.at(-1) &&
						!failedWaveVisit(onlineCleanVisit.steps)
							? 'stopped'
							: 'halted',
					to: doneState,
				},
			},
			{
				label: 'halted visit skips downstream steps',
				subject: { step: haltedState, event: 'halt', offline: false, attribution: 'clean' },
				observed: {
					outcome: !haltedGateVisit.steps.some((entry) => entry.step === 'compare')
						? 'stopped'
						: 'advanced',
					to: haltedState,
				},
			},
		]
	} finally {
		scratch.destroy()
	}
}

/**
 * Observes real `lane.ts` `readStatusRow` and `classifyTicket` classifications and `swap.ts` mode
 * exits against real sockets and temporary consumer directories.
 *
 * @returns Observed lane status, lane classification, and swap mode cases matching `skills.md`.
 */
export async function observeSkillsCases(): Promise<{
	readonly lane: readonly MatrixCase[]
	readonly classification: readonly MatrixCase[]
	readonly swap: readonly MatrixCase[]
}> {
	const scratch = createScratch({ prefix: SCRATCH_PREFIX })
	const token = `matrix-live-${String(process.pid)}`
	const endpoint = renderEndpoint(scratch.path, token)
	// A socket file listens only inside an existing directory; a Windows pipe endpoint leaves it unused.
	scratch.ensure(SOCKETS_DIRECTORY)
	const socketServer = createSocketServer()
	await new Promise<void>((resolve, reject) => {
		socketServer.once('error', reject)
		socketServer.listen(endpoint, () => {
			socketServer.off('error', reject)
			resolve()
		})
	})
	try {
		const unstagedRoot = scratch.ensure('lane-unstaged')
		const unstagedRow = await readStatusRow(unstagedRoot, { sequence: 1, ticket: undefined })
		const unreadableEntry: LaneEntry = { sequence: 1, ticket: undefined }
		const foreignEntry: LaneEntry = {
			sequence: 2,
			ticket: {
				protocol: PROTOCOL + 1,
				token,
				label: 'foreign',
				pid: process.pid,
				host: readHostname(),
				platform: process.platform,
				cwd: scratch.path,
				session: 'matrix-session',
				role: 'verifier',
				arrived: '2026-01-01T00:00:00.000Z',
				published: 1_767_225_600_000,
			},
		}
		const liveEntry: LaneEntry = {
			sequence: 3,
			ticket: {
				protocol: PROTOCOL,
				token,
				label: 'live',
				pid: process.pid,
				host: readHostname(),
				platform: process.platform,
				cwd: scratch.path,
				session: 'matrix-session',
				role: 'verifier',
				arrived: '2026-01-01T00:00:00.000Z',
				published: 1_767_225_600_000,
			},
		}
		const deadEntry: LaneEntry = {
			sequence: 4,
			ticket: {
				protocol: PROTOCOL,
				token: `matrix-dead-${String(process.pid)}`,
				label: 'dead',
				pid: process.pid,
				host: readHostname(),
				platform: process.platform,
				cwd: scratch.path,
				session: 'matrix-session',
				role: 'verifier',
				arrived: '2026-01-01T00:00:00.000Z',
				published: 1_767_225_600_000,
			},
		}
		const unreadRow = await readStatusRow(scratch.path, unreadableEntry)
		const foreignRow = await readStatusRow(scratch.path, foreignEntry)
		const liveRow = await readStatusRow(scratch.path, liveEntry)
		const deadRow = await readStatusRow(scratch.path, deadEntry)

		const missingConsumer = scratch.ensure('swap-missing')
		const missingExit = runSwapMain(['--status', '--consumer', missingConsumer, '--json'])

		const unformattedConsumer = scratch.ensure('swap-unformatted')
		scratch.write('swap-unformatted/package.json', '{"name":"@fixture/unformatted"}\n')
		const restoreUnformattedExit = runSwapMain([
			'--restore',
			'--consumer',
			unformattedConsumer,
			'--json',
		])

		const emptyConsumer = scratch.ensure('swap-empty')
		scratch.write(
			'swap-empty/package.json',
			`${JSON.stringify({ name: '@fixture/empty', version: '1.0.0' }, undefined, '\t')}\n`,
		)
		const statusEmptyExit = runSwapMain(['--status', '--consumer', emptyConsumer, '--json'])
		const restoreEmptyExit = runSwapMain(['--restore', '--consumer', emptyConsumer, '--json'])

		const malformedConsumer = scratch.ensure('swap-malformed')
		scratch.write(
			'swap-malformed/package.json',
			`${JSON.stringify({ name: '@fixture/malformed', version: '1.0.0' }, undefined, '\t')}\n`,
		)
		scratch.write('swap-malformed/tmp/tarballs/pins.json', '{')
		const pinMalformedSource = writeSwapSource(scratch.path, 'malformed-source')
		const pinMalformedExit = runSwapMain([
			'--pin',
			'--consumer',
			malformedConsumer,
			'--source',
			pinMalformedSource,
			'--no-build',
			'--json',
		])
		const statusMalformedExit = runSwapMain(['--status', '--consumer', malformedConsumer, '--json'])
		const restoreMalformedExit = runSwapMain([
			'--restore',
			'--consumer',
			malformedConsumer,
			'--json',
		])

		const driftConsumer = scratch.ensure('swap-drift')
		scratch.write(
			'swap-drift/package.json',
			`${JSON.stringify(
				{
					name: '@fixture/drift',
					version: '1.0.0',
					dependencies: { '@orkestrel/sample': 'file:tmp/tarballs/orkestrel-sample.tgz' },
				},
				undefined,
				'\t',
			)}\n`,
		)
		const statusDriftExit = runSwapMain(['--status', '--consumer', driftConsumer, '--json'])

		const swapRoot = scratch.ensure('swap-live')
		const swapGamma = writeSwapSource(swapRoot, 'gamma')
		const swapConsumer = writeSwapPackage(swapRoot, 'consumer', {
			devDependencies: { '@orkestrel/swapfix-gamma': SWAP_RANGE },
		})
		const swapRegistry = await createSwapRegistry(swapRoot, [swapGamma])
		try {
			const swapEnvironment = buildSwapEnvironment(swapRoot, swapRegistry.url)
			const installed = await spawnNpm(['install'], {
				workspace: swapConsumer,
				environment: swapEnvironment,
			})
			if (installed.code !== 0) {
				throw new Error(`Swap fixture install failed: ${installed.stderr}`)
			}
			const pinValidRun = await spawnSkillScript(
				SWAP_SCRIPT,
				['--pin', '--consumer', swapConsumer, '--source', swapGamma, '--no-build', '--json'],
				{ cwd: swapRoot, env: swapEnvironment },
			)
			const pinValidExit = pinValidRun.status ?? 1
			const statusValidExit = withEnvironment(swapEnvironment, () =>
				runSwapMain(['--status', '--consumer', swapConsumer, '--json']),
			)
			const restoreValidRun = await spawnSkillScript(
				SWAP_SCRIPT,
				['--restore', '--consumer', swapConsumer, '--json'],
				{ cwd: swapRoot, env: swapEnvironment },
			)
			const restoreValidExit = restoreValidRun.status ?? 1
			await spawnSkillScript(
				SWAP_SCRIPT,
				['--pin', '--consumer', swapConsumer, '--source', swapGamma, '--no-build', '--json'],
				{ cwd: swapRoot, env: swapEnvironment },
			)
			const ledgerPath = join(swapConsumer, 'tmp', 'tarballs', 'pins.json')
			const savedLedger = readFileSync(ledgerPath, 'utf8')
			const parsedLedger = parseJSON(savedLedger)
			if (!isRecord(parsedLedger) || !isRecord(parsedLedger.packages)) {
				throw new Error('Expected recorded swap ledger')
			}
			writeFileSync(
				ledgerPath,
				`${JSON.stringify(
					{
						...parsedLedger,
						overrides: {
							'@fixture/drift': { value: '1.0.0', at: '2026-01-01T00:00:00.000Z' },
						},
					},
					undefined,
					'\t',
				)}\n`,
			)
			const statusLedgerDriftExit = withEnvironment(swapEnvironment, () =>
				runSwapMain(['--status', '--consumer', swapConsumer, '--json']),
			)
			writeFileSync(ledgerPath, savedLedger)

			const gammaEntry = parsedLedger.packages['@orkestrel/swapfix-gamma']
			if (!isRecord(gammaEntry) || !isString(gammaEntry.tarball)) {
				throw new Error('Expected pinned gamma tarball entry')
			}
			writeFileSync(join(swapConsumer, 'tmp', 'tarballs', gammaEntry.tarball), 'drifted\n')
			const statusTarballDriftExit = withEnvironment(swapEnvironment, () =>
				runSwapMain(['--status', '--consumer', swapConsumer, '--json']),
			)

			const badSource = writeSwapPackage(swapRoot, 'bad-source', {
				name: '@orkestrel/swapfix-gamma',
				scripts: { build: 'node -e "process.exitCode = 1"' },
			})
			const pinFailingConsumer = scratch.ensure('swap-pin-fail')
			scratch.write(
				'swap-pin-fail/package.json',
				`${JSON.stringify(
					{
						name: '@fixture/pin-fail',
						version: '1.0.0',
						devDependencies: { '@orkestrel/swapfix-gamma': '^1.0.0' },
					},
					undefined,
					'\t',
				)}\n`,
			)
			const pinFailingRun = await spawnSkillScript(
				SWAP_SCRIPT,
				['--pin', '--consumer', pinFailingConsumer, '--source', badSource, '--json'],
				{ cwd: swapRoot, env: swapEnvironment },
			)
			const pinFailingExit = pinFailingRun.status ?? 1

			const restoreDriftConsumer = scratch.ensure('swap-restore-drift')
			scratch.write(
				'swap-restore-drift/package.json',
				`${JSON.stringify(
					{
						name: '@fixture/restore-drift',
						version: '1.0.0',
						dependencies: {
							'@orkestrel/unpublished':
								'file:tmp/tarballs/orkestrel-unpublished-1.0.0-000000000000.tgz',
						},
					},
					undefined,
					'\t',
				)}\n`,
			)
			scratch.write(
				'swap-restore-drift/package-lock.json',
				`${JSON.stringify(
					{
						name: '@fixture/restore-drift',
						version: '1.0.0',
						lockfileVersion: 3,
						packages: {
							'': {
								name: '@fixture/restore-drift',
								version: '1.0.0',
								dependencies: {
									'@orkestrel/unpublished':
										'file:tmp/tarballs/orkestrel-unpublished-1.0.0-000000000000.tgz',
								},
							},
							'node_modules/@orkestrel/unpublished': {
								version: '1.0.0',
								resolved: 'tmp/tarballs/orkestrel-unpublished-1.0.0-000000000000.tgz',
							},
						},
					},
					undefined,
					'\t',
				)}\n`,
			)
			scratch.write(
				'swap-restore-drift/tmp/tarballs/pins.json',
				`${JSON.stringify(
					{
						packages: {
							'@orkestrel/unpublished': {
								field: 'dependencies',
								replaced: '^2.0.0',
								tarball: 'orkestrel-unpublished-1.0.0-000000000000.tgz',
								sha256: '0'.repeat(64),
								source: swapGamma,
								at: '2026-01-01T00:00:00.000Z',
							},
						},
						overrides: {},
					},
					undefined,
					'\t',
				)}\n`,
			)
			const restoreDriftedRun = await spawnSkillScript(
				SWAP_SCRIPT,
				['--restore', '--consumer', restoreDriftConsumer, '--json'],
				{ cwd: swapRoot, env: swapEnvironment },
			)
			const restoreDriftedExit = restoreDriftedRun.status ?? 1

			return {
				lane: [
					{
						label: 'unstaged queue produces unread state',
						subject: { staged: false, ticketed: false, alive: false, readable: false },
						observed: { status: unstagedRow.state },
					},
					{
						label: 'unreadable entry produces unread state',
						subject: { staged: true, ticketed: false, alive: false, readable: false },
						observed: { status: unreadRow.state },
					},
					{
						label: 'foreign ticket payload produces unread state',
						subject: { staged: true, ticketed: true, alive: false, readable: false },
						observed: { status: foreignRow.state },
					},
					{
						label: 'live socket endpoint produces live state',
						subject: { staged: true, ticketed: true, alive: true, readable: true },
						observed: { status: liveRow.state },
					},
					{
						label: 'gone endpoint produces dead state',
						subject: { staged: true, ticketed: true, alive: false, readable: true },
						observed: { status: deadRow.state },
					},
				],
				classification: observeLaneClassificationCases(),
				swap: [
					{
						label: 'status with missing manifest exits 64',
						subject: {
							mode: 'status',
							ledger: 'empty',
							manifest: 'invalid',
							tarball: 'valid',
						},
						observed: { exit: missingExit },
					},
					{
						label: 'restore with unformatted manifest exits 64',
						subject: {
							mode: 'restore',
							ledger: 'empty',
							manifest: 'unformatted',
							tarball: 'valid',
						},
						observed: { exit: restoreUnformattedExit },
					},
					{
						label: 'pin with malformed ledger exits 1',
						subject: {
							mode: 'pin',
							ledger: 'malformed',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: pinMalformedExit },
					},
					{
						label: 'status with empty ledger exits 0',
						subject: {
							mode: 'status',
							ledger: 'empty',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: statusEmptyExit },
					},
					{
						label: 'restore with empty ledger exits 64',
						subject: {
							mode: 'restore',
							ledger: 'empty',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: restoreEmptyExit },
					},
					{
						label: 'status with malformed ledger exits 1',
						subject: {
							mode: 'status',
							ledger: 'malformed',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: statusMalformedExit },
					},
					{
						label: 'restore with malformed ledger exits 1',
						subject: {
							mode: 'restore',
							ledger: 'malformed',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: restoreMalformedExit },
					},
					{
						label: 'pin with valid source and consumer exits 0',
						subject: {
							mode: 'pin',
							ledger: 'empty',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: pinValidExit },
					},
					{
						label: 'pin with failing build exits 1',
						subject: {
							mode: 'pin',
							ledger: 'empty',
							manifest: 'valid',
							tarball: 'drifted',
						},
						observed: { exit: pinFailingExit },
					},
					{
						label: 'restore with valid ledger exits 0',
						subject: {
							mode: 'restore',
							ledger: 'valid',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: restoreValidExit },
					},
					{
						label: 'restore with mismatched kept lock version exits 1',
						subject: {
							mode: 'restore',
							ledger: 'valid',
							manifest: 'drift',
							tarball: 'drifted',
						},
						observed: { exit: restoreDriftedExit },
					},
					{
						label: 'status with matching ledger and tarball exits 0',
						subject: {
							mode: 'status',
							ledger: 'valid',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: statusValidExit },
					},
					{
						label: 'status with drifted ledger override exits 3',
						subject: {
							mode: 'status',
							ledger: 'drift',
							manifest: 'valid',
							tarball: 'valid',
						},
						observed: { exit: statusLedgerDriftExit },
					},
					{
						label: 'status with unrecorded manifest tarball exits 3',
						subject: {
							mode: 'status',
							ledger: 'empty',
							manifest: 'drift',
							tarball: 'valid',
						},
						observed: { exit: statusDriftExit },
					},
					{
						label: 'status with drifted tarball digest exits 3',
						subject: {
							mode: 'status',
							ledger: 'valid',
							manifest: 'valid',
							tarball: 'drifted',
						},
						observed: { exit: statusTarballDriftExit },
					},
				],
			}
		} finally {
			await swapRegistry.destroy()
		}
	} finally {
		await new Promise<void>((resolve) => {
			socketServer.close(() => {
				resolve()
			})
		})
		scratch.destroy()
	}
}

import type {
	HeavyState as LaneHeavyState,
	Limits as LaneLimits,
	Outcome as LaneOutcome,
	Ticket as LaneTicket,
} from '../.agents/skills/orkestrel-parallel/scripts/lane.ts'
import {
	BATON_GRACE_MS,
	BREACH_AGE_MS,
	BREACH_CODE,
	HISTORY_AGE_MS,
	RECENT_RUNS,
	SHORT_SPAN_MAX_MS,
	classifyHeavySpan,
	computeUnprovenFootprint,
	decideDirectory,
	fitsBudget,
	isBreach,
	isMonolithicCommand,
	readMedianDuration,
	readSeed,
	scheduleHeavyQueue,
	unwrapShellCommand,
} from '../.agents/skills/orkestrel-parallel/scripts/lane.ts'

/** Describes one `tests/fixtures/lanes/history.json` record replayed as an arrival at `ended - duration - waited`. */
export interface LaneReplayArrival {
	readonly index: number
	readonly key: string
	readonly arrived: number
	readonly duration: number
	readonly cpu: number
	readonly memory: number
	readonly processes: number
	readonly code: number
	readonly command: readonly string[]
	readonly cwd: string
	readonly session: string
	readonly family: string | undefined
	readonly edits: boolean
	readonly solo: boolean
	readonly seed: 'light' | 'heavy' | undefined
	readonly monolith: boolean
}

/** Describes one replayed ticket: its queue sequence, its arrival, the exit code the replay assigns, and its published ticket. */
export interface LaneReplayTicket {
	readonly sequence: number
	readonly arrival: LaneReplayArrival
	readonly code: number
	readonly ticket: LaneTicket
}

/** Describes one replayed holder: its ticket, when it started, and when it ends. */
export interface LaneReplayRun {
	readonly ticket: LaneReplayTicket
	readonly started: number
	readonly ended: number
}

/** Describes one finished replayed run: its ticket, when it started, its queue wait in milliseconds, and when it ended. */
export interface LaneReplayFinish {
	readonly ticket: LaneReplayTicket
	readonly started: number
	readonly waited: number
	readonly ended: number
}

/** Describes one heavy admission that read overdue tickets: the winning sequence and the overdue sequences. */
export interface LaneReplayPromotion {
	readonly winner: number
	readonly overdue: readonly number[]
}

/**
 * Describes one replay instant: the clock, the limits, the tickets still waiting, the light holders,
 * the heavy or `--solo` holder, the `--solo` winner draining light holders, the last heavy release,
 * every finished run in end order, and every heavy admission that read overdue tickets.
 */
export interface LaneReplayState {
	readonly now: number
	readonly limits: LaneLimits
	readonly waiting: readonly LaneReplayTicket[]
	readonly lights: readonly LaneReplayRun[]
	readonly heavy: LaneReplayRun | undefined
	readonly draining: LaneReplayTicket | undefined
	readonly last: LaneHeavyState | undefined
	readonly finished: readonly LaneReplayFinish[]
	readonly promotions: readonly LaneReplayPromotion[]
}

/**
 * Describes what a lane history replay measured: finished runs, unproven light slots, overdue
 * promotion honoring, heavy share, non-solo-blocked wait percentiles/ceilings, light solo penalty,
 * and the historical outlier wait.
 */
export interface LaneReplayMetrics {
	readonly finished: number
	readonly slots: number
	readonly promoted: boolean
	readonly share: number
	readonly forced: number
	readonly p95: number
	readonly max: number
	readonly ceiling: number
	readonly penalty: number
	readonly outlier: number | undefined
}

/**
 * Applies Protocol 2 preflight (shell-chain refusal, monolith-only `--solo`) and `lane.json`
 * chunking bounds (`<= 180_000 ms` per unit) to historical replay arrivals.
 *
 * @param arrivals - Raw arrivals read from `history.json`.
 * @returns Filtered and bounded arrivals representing a governed Protocol 2 fleet.
 */
export function governLaneReplayArrivals(
	arrivals: readonly LaneReplayArrival[],
): readonly LaneReplayArrival[] {
	return arrivals
		.filter((arrival) => !unwrapShellCommand(arrival.command).chained)
		.map((arrival) => ({
			...arrival,
			solo: arrival.solo && arrival.monolith,
			duration: arrival.duration > 180_000 ? 180_000 : arrival.duration,
		}))
}

/**
 * Reads the replay arrivals from a lane `history.json` file, ordered by arrival then record index.
 *
 * @param path - The history file.
 * @returns One arrival per record whose measured fields are numbers; other records are skipped.
 */
export function readLaneReplayArrivals(path: string): readonly LaneReplayArrival[] {
	const raw: unknown = JSON.parse(readFileSync(path, 'utf8'))
	const records =
		typeof raw === 'object' && raw !== null && 'records' in raw && Array.isArray(raw.records)
			? raw.records
			: []
	return records
		.flatMap((item: unknown, index: number): readonly LaneReplayArrival[] => {
			if (typeof item !== 'object' || item === null || Array.isArray(item)) return []
			if (
				!('key' in item) ||
				typeof item.key !== 'string' ||
				!('ended' in item) ||
				typeof item.ended !== 'number' ||
				!('duration' in item) ||
				typeof item.duration !== 'number' ||
				!('cpu' in item) ||
				typeof item.cpu !== 'number' ||
				!('memory' in item) ||
				typeof item.memory !== 'number' ||
				!('processes' in item) ||
				typeof item.processes !== 'number' ||
				!('code' in item) ||
				typeof item.code !== 'number' ||
				!('waited' in item) ||
				typeof item.waited !== 'number'
			) {
				return []
			}
			const command =
				'command' in item && Array.isArray(item.command)
					? item.command.filter((token): token is string => typeof token === 'string')
					: []
			const cwd = 'cwd' in item && typeof item.cwd === 'string' ? item.cwd : '/unknown'
			const basis = 'basis' in item && typeof item.basis === 'string' ? item.basis : undefined
			const family = 'family' in item && typeof item.family === 'string' ? item.family : undefined
			return [
				{
					index,
					key: item.key,
					arrived: item.ended - item.duration - item.waited,
					duration: item.duration,
					cpu: item.cpu,
					memory: item.memory,
					processes: item.processes,
					code: item.code,
					command,
					cwd,
					session: cwd,
					family,
					edits: basis === 'edits' || family === 'mutate',
					solo: basis === 'solo',
					seed: readSeed(command),
					monolith: isMonolithicCommand(command),
				},
			]
		})
		.toSorted(
			(left: LaneReplayArrival, right: LaneReplayArrival) =>
				left.arrived - right.arrived || left.index - right.index,
		)
}

/**
 * Computes how many unproven light tickets the limits fit together, each counting the real
 * `computeUnprovenFootprint` footprint.
 *
 * @param limits - The lane limits.
 * @returns The largest ticket count up to `limits.slots` whose footprints fit the budget.
 */
export function computeLaneReplaySlots(limits: LaneLimits): number {
	const footprint = computeUnprovenFootprint(limits)
	return (
		Array.from({ length: limits.slots }, (_item, index) => index + 1).findLast((count) =>
			fitsBudget(
				Array.from({ length: count }, () => footprint),
				limits,
			),
		) ?? 0
	)
}

/**
 * Replays lane arrivals through the production admission rules and measures the service levels.
 *
 * @remarks
 * Classifies each arrival with `classifyTicket` and `classifyHeavySpan` over the replayed history,
 * admits light tickets by the `decideInsideClaim` light rule (first-in, first-out among pending
 * light tickets the directory rule leaves free, below `limits.slots`, inside the budget, and never
 * beside a `--solo` holder), and admits heavy tickets through `scheduleHeavyQueue`. A light run whose
 * recorded memory or process peak passes the threshold ends with the breach exit code.
 *
 * @param arrivals - The arrivals in arrival order.
 * @param limits - The lane limits.
 * @returns The replay's service-level measurements.
 */
export function replayLaneHistory(
	arrivals: readonly LaneReplayArrival[],
	limits: LaneLimits,
): LaneReplayMetrics {
	const initial: LaneReplayState = {
		now: arrivals[0]?.arrived ?? 0,
		limits,
		waiting: [],
		lights: [],
		heavy: undefined,
		draining: undefined,
		last: undefined,
		finished: [],
		promotions: [],
	}
	const arrived = arrivals.reduce(
		(state, arrival, index) =>
			admitLaneReplay(
				enqueueLaneReplay(advanceLaneReplay(state, arrival.arrived), arrival, index + 1),
			),
		initial,
	)
	const settled = advanceLaneReplay(arrived, Number.POSITIVE_INFINITY)
	const soloRuns = settled.finished.filter((finish) => finish.ticket.ticket.solo !== undefined)
	const lightRuns = settled.finished.filter((finish) => finish.ticket.ticket.light !== undefined)
	const editRuns = settled.finished.filter((finish) => finish.ticket.arrival.edits)
	const unblockedShortHeavyWaits = settled.finished
		.filter(
			(finish) =>
				finish.ticket.ticket.light === undefined &&
				finish.ticket.ticket.solo === undefined &&
				finish.ticket.arrival.duration <= SHORT_SPAN_MAX_MS &&
				!(
					finish.waited > 0 &&
					soloRuns.some(
						(solo) => solo.started < finish.started && solo.ended > finish.ticket.arrival.arrived,
					)
				),
		)
		.map((finish) => finish.waited)
		.toSorted((left, right) => left - right)
	const unblockedNonSoloWaits = settled.finished
		.filter(
			(finish) =>
				finish.ticket.ticket.solo === undefined &&
				!(
					finish.waited > 0 &&
					soloRuns.some(
						(solo) => solo.started < finish.started && solo.ended > finish.ticket.arrival.arrived,
					)
				),
		)
		.map((finish) => finish.waited)
	const heavyCount = settled.finished.filter(
		(finish) => finish.ticket.ticket.light === undefined,
	).length
	const lightSeeded = settled.finished.filter(
		(finish) =>
			finish.ticket.arrival.seed === 'light' &&
			!finish.ticket.arrival.solo &&
			!finish.ticket.arrival.edits,
	)
	const forcedLightSeeded = lightSeeded.filter(
		(finish) => finish.ticket.ticket.light === undefined,
	).length
	const penalty = lightRuns
		.filter((finish) => {
			if (finish.waited <= 0) return false
			const arrivedAt = finish.ticket.arrival.arrived
			const activeSoloAtArrival = soloRuns.some(
				(solo) => solo.started <= arrivedAt && solo.ended > arrivedAt,
			)
			const activeLightsAtArrival = lightRuns.filter(
				(other) => other !== finish && other.started <= arrivedAt && other.ended > arrivedAt,
			)
			const activeEditsDuringWait =
				finish.ticket.arrival.edits ||
				editRuns.some(
					(editor) =>
						editor.ticket.sequence < finish.ticket.sequence &&
						editor.started < finish.started &&
						editor.ended > arrivedAt,
				)
			return (
				!activeSoloAtArrival &&
				activeLightsAtArrival.length < limits.slots &&
				!activeEditsDuringWait
			)
		})
		.reduce((sum, finish) => sum + finish.waited, 0)
	const p95Index = Math.min(
		unblockedShortHeavyWaits.length - 1,
		Math.ceil(unblockedShortHeavyWaits.length * 0.95) - 1,
	)
	const outlier = settled.finished.find(
		(finish) =>
			finish.ticket.arrival.cwd === '/repos/image' &&
			finish.ticket.arrival.command.join(' ') === 'npm run test:config' &&
			finish.ticket.arrival.duration === 10990,
	)?.waited
	return {
		finished: settled.finished.length,
		slots: computeLaneReplaySlots(limits),
		promoted: settled.promotions.every((promotion) => promotion.overdue.includes(promotion.winner)),
		share: settled.finished.length === 0 ? 0 : heavyCount / settled.finished.length,
		forced: lightSeeded.length === 0 ? 0 : forcedLightSeeded / lightSeeded.length,
		p95: unblockedShortHeavyWaits.length === 0 ? 0 : (unblockedShortHeavyWaits[p95Index] ?? 0),
		max: unblockedShortHeavyWaits.length === 0 ? 0 : (unblockedShortHeavyWaits.at(-1) ?? 0),
		ceiling: Math.max(0, ...unblockedNonSoloWaits),
		penalty,
		outlier,
	}
}

function advanceLaneReplay(state: LaneReplayState, until: number): LaneReplayState {
	const next = Math.min(
		state.heavy?.ended ?? Number.POSITIVE_INFINITY,
		...state.lights.map((run) => run.ended),
	)
	if (next === Number.POSITIVE_INFINITY || next > until) return state
	return advanceLaneReplay(admitLaneReplay(finishLaneReplay(state, next)), until)
}

function finishLaneReplay(state: LaneReplayState, now: number): LaneReplayState {
	const heavy = state.heavy !== undefined && state.heavy.ended <= now ? state.heavy : undefined
	const ended = [
		...state.lights.filter((run) => run.ended <= now),
		...(heavy === undefined ? [] : [heavy]),
	]
	return {
		...state,
		now,
		lights: state.lights.filter((run) => run.ended > now),
		heavy: heavy === undefined ? state.heavy : undefined,
		// The replay admits at the release instant, so the baton a holder names is this same winner.
		last:
			heavy === undefined
				? state.last
				: {
						protocol: PROTOCOL,
						sequence: heavy.ticket.sequence,
						session: heavy.ticket.arrival.session,
						ended: now,
						duration: heavy.ticket.arrival.duration,
						...(heavy.ticket.ticket.solo === undefined ? {} : { solo: heavy.ticket.ticket.solo }),
						expiry: now + BATON_GRACE_MS,
					},
		finished: [
			...state.finished,
			...ended.map((run) => ({
				ticket: run.ticket,
				started: run.started,
				waited: run.started - run.ticket.arrival.arrived,
				ended: now,
			})),
		],
	}
}

function collectLaneReplayRecords(
	state: LaneReplayState,
	now: number,
	matches: (arrival: LaneReplayArrival) => boolean,
): readonly LaneReplayFinish[] {
	return state.finished
		.filter((finish) => matches(finish.ticket.arrival))
		.slice(-RECENT_RUNS)
		.filter((finish) => finish.ended >= now - HISTORY_AGE_MS)
}

function buildLaneReplayOutcome(finish: LaneReplayFinish): LaneOutcome {
	const { duration, cpu, memory, processes } = finish.ticket.arrival
	return { duration, cpu, memory, processes, code: finish.ticket.code }
}

function collectLaneReplayOutcomes(
	records: readonly LaneReplayFinish[],
	now: number,
	limits: LaneLimits,
): readonly LaneOutcome[] {
	return records
		.map((finish) => ({ finish, outcome: buildLaneReplayOutcome(finish) }))
		.filter(
			(record) =>
				!(isBreach(record.outcome, limits.threshold) && now - record.finish.ended > BREACH_AGE_MS),
		)
		.map((record) => record.outcome)
}

function enqueueLaneReplay(
	state: LaneReplayState,
	arrival: LaneReplayArrival,
	sequence: number,
): LaneReplayState {
	const now = arrival.arrived
	const limits = state.limits
	const keyed = collectLaneReplayRecords(state, now, (other) => other.key === arrival.key)
	const family =
		arrival.family === undefined
			? []
			: collectLaneReplayRecords(
					state,
					now,
					(other) => other.family === arrival.family && other.cwd === arrival.cwd,
				)
	const classification = classifyTicket({
		solo: arrival.solo,
		edits: arrival.edits,
		seed: arrival.seed,
		outcomes: collectLaneReplayOutcomes(keyed, now, limits),
		familyOutcomes: collectLaneReplayOutcomes(family, now, limits),
		limits,
	})
	const median = readMedianDuration(keyed.map(buildLaneReplayOutcome))
	const span = classifyHeavySpan({
		solo: arrival.solo,
		...(median === undefined ? {} : { median }),
		cap: 180,
		...(arrival.seed === undefined ? {} : { seed: arrival.seed }),
		monolith: arrival.monolith,
	})
	const breached =
		classification.light !== undefined &&
		(arrival.memory > limits.threshold.memory || arrival.processes > limits.threshold.processes)
	const ticket: LaneTicket = {
		protocol: PROTOCOL,
		token: `${String(sequence).padStart(8, '0')}-1111-4111-8111-111111111111`,
		label: `seq-${String(sequence)}`,
		pid: 1,
		host: 'replay',
		platform: 'win32',
		cwd: arrival.cwd,
		session: arrival.session,
		role: 'orchestrator',
		arrived: new Date(arrival.arrived).toISOString(),
		published: arrival.arrived,
		...(classification.light === undefined ? {} : { light: classification.light }),
		span,
		...(arrival.solo ? { solo: 'timing' } : {}),
		...(arrival.edits ? { edits: true } : {}),
	}
	return {
		...state,
		now,
		waiting: [
			...state.waiting,
			{
				sequence,
				arrival,
				code: breached ? BREACH_CODE : arrival.code === BREACH_CODE ? 0 : arrival.code,
				ticket,
			},
		],
	}
}

function buildLaneReplayEntries(state: LaneReplayState): readonly LaneEntry[] {
	return [
		...state.lights.map((run) => run.ticket),
		...(state.heavy === undefined ? [] : [state.heavy.ticket]),
		...(state.draining === undefined ? [] : [state.draining]),
		...state.waiting,
	]
		.map((item) => ({ sequence: item.sequence, ticket: item.ticket }))
		.toSorted((left, right) => left.sequence - right.sequence)
}

function admitLaneReplayLight(state: LaneReplayState): LaneReplayState | undefined {
	if (state.draining !== undefined || state.heavy?.ticket.ticket.solo !== undefined) {
		return undefined
	}
	if (state.lights.length >= state.limits.slots) return undefined
	const entries = buildLaneReplayEntries(state)
	const candidate = state.waiting.find(
		(item) =>
			item.ticket.light !== undefined &&
			decideDirectory(
				entries.filter((entry) => entry.sequence < item.sequence),
				item.ticket,
			) === undefined,
	)
	const footprint = candidate?.ticket.light
	if (candidate === undefined || footprint === undefined) return undefined
	const usages = state.lights.flatMap((run) =>
		run.ticket.ticket.light === undefined ? [] : [run.ticket.ticket.light],
	)
	if (usages.length > 0 && !fitsBudget([...usages, footprint], state.limits)) return undefined
	return {
		...state,
		waiting: state.waiting.filter((item) => item !== candidate),
		lights: [
			...state.lights,
			{ ticket: candidate, started: state.now, ended: state.now + candidate.arrival.duration },
		],
	}
}

function admitLaneReplayHeavy(state: LaneReplayState): LaneReplayState | undefined {
	if (state.draining !== undefined) {
		return state.lights.length > 0
			? undefined
			: {
					...state,
					draining: undefined,
					heavy: {
						ticket: state.draining,
						started: state.now,
						ended: state.now + state.draining.arrival.duration,
					},
				}
	}
	if (state.heavy !== undefined) return undefined
	const scheduled = scheduleHeavyQueue({
		queue: buildLaneReplayEntries(state),
		running: state.lights.map((run) => ({
			sequence: run.ticket.sequence,
			ticket: run.ticket.ticket,
		})),
		...(state.last === undefined ? {} : { last: state.last }),
		limits: state.limits,
		now: state.now,
	})
	const winner = state.waiting.find((item) => item.sequence === scheduled.winner)
	if (winner === undefined) return undefined
	const waiting = state.waiting.filter((item) => item !== winner)
	const promotions =
		scheduled.overdue.length === 0
			? state.promotions
			: [...state.promotions, { winner: winner.sequence, overdue: scheduled.overdue }]
	return winner.ticket.solo !== undefined && state.lights.length > 0
		? { ...state, waiting, promotions, draining: winner }
		: {
				...state,
				waiting,
				promotions,
				heavy: { ticket: winner, started: state.now, ended: state.now + winner.arrival.duration },
			}
}

function admitLaneReplay(state: LaneReplayState): LaneReplayState {
	const admitted = admitLaneReplayLight(state) ?? admitLaneReplayHeavy(state)
	return admitted === undefined ? state : admitLaneReplay(admitted)
}

/**
 * Creates a runnable `claude` binary shim inside a scratch directory backed by `process.execPath`.
 *
 * @param scratch - Scratch directory helper holding the test fixture tree.
 * @returns Absolute path to `bin/claude.exe` on Windows or `bin/claude` elsewhere.
 */
export function createClaudeExecutable(scratch: ScratchInterface): string {
	const binDir = scratch.ensure('bin')
	const target = join(binDir, process.platform === 'win32' ? 'claude.exe' : 'claude')
	if (process.platform === 'win32') {
		try {
			linkSync(process.execPath, target)
		} catch {
			copyFileSync(process.execPath, target)
		}
		return target
	}
	symlinkSync(process.execPath, target)
	return target
}
