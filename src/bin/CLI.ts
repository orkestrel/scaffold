import type {
	ArtifactGroup,
	Audit,
	Blueprint,
	CatalogEntry,
	Dependency,
	DependencyPinSet,
	ManifestRegionSet,
	Mirror,
	Plan,
	Question,
	Release,
	SetupRuntime,
	SurfaceContract,
} from '@src/core'
import type {
	MaterializeResult,
	Host,
	HostInventory,
	MaterializerInterface,
	Worktree,
	UpstreamOptions,
} from '@src/server'
import type {
	AuditCommand,
	AuditResult,
	Baseline,
	CatalogCommand,
	CatalogResult,
	CatalogResolution,
	CLICommand,
	CLIInterface,
	CLIOptions,
	HostResolution,
	NewCommand,
	NewResult,
	OutputHandler,
	OverwriteCommand,
	OverwriteResult,
	Provenance,
	RepairCommand,
	RepairResult,
	SurfaceCommand,
	SurfaceOwner,
	SurfaceRelease,
	SurfaceResult,
	TargetQuestion,
	VersionResolution,
} from './types.js'
import { renderTable } from '@orkestrel/console'
import { attempt, isArray, isRecord, isString, parseJSON, settle } from '@orkestrel/contract'
import {
	AXES,
	BIN_ENTRY_PATH,
	BIN_OUTPUT_PATH,
	blueprintToConfigArtifacts,
	blueprintToEntries,
	blueprintToDevDependencies,
	blueprintToManifest,
	blueprintToManifestOverrides,
	blueprintToFaces,
	blueprintToProjects,
	blueprintToScripts,
	blueprintToSheets,
	blueprintToTestArtifacts,
	blueprintToToolchainHolds,
	blueprintToWritableScripts,
	CONFORMANCE_TEST_PATH,
	TREE_TEST_PATH,
	createBlueprint,
	Compiler,
	collectSurfaceAdvisories,
	collectSurfaceCollisions,
	compareSurfaceCollisions,
	extractRangeMajor,
	GLOBAL_SETUP_PATH,
	GUIDES_TEST_PATH,
	HOST_PATHS,
	INTEGRATION_TEST_PATH,
	ISOLATION_SETUP_PATH,
	JOURNEY_CONFIG_PATH,
	isFloorPath,
	isScaffoldError,
	matchesBarrel,
	matchesGuideRefusal,
	manifestToDependencies,
	manifestToEntries,
	manifestToName,
	MAX_MANIFEST_BYTES,
	nameToGuide,
	replaceManifestScripts,
	replaceManifestOverrides,
	replacePlanRanges,
	ScaffoldError,
	SKILLS_CONFIG_PATH,
	SHOWCASE_DEV_DEPENDENCIES,
} from '@src/core'
import {
	Materializer,
	Upstream,
	filesToHost,
	isExactCaseFile,
	isWorktree,
	listFiles,
	readFileText,
	readHostFloor,
	readSnapshot,
	readSurfaceCandidate,
	readSurfaceFile,
	readSurfaceRecord,
	readSurfaceGuide,
	resolveContainedPath,
	resolveSurfaceLoader,
} from '@src/server'
import { join, resolve } from 'node:path'
import { EXIT_CLEAN, EXIT_DRIFT, EXIT_USAGE, PACKAGE_NAME } from './constants.js'
import { isUsageError, UsageError } from './errors.js'
import { GitQuery } from './GitQuery.js'
import {
	argvToCommand,
	auditToExit,
	auditToSummary,
	blueprintToPolicyPins,
	catalogToNames,
	collectScriptChain,
	describeEntryRefusal,
	renderManifestEntries,
	dependenciesToFloors,
	dependenciesToFleet,
	entriesToReleases,
	filterUnpublished,
	errorToEnvelope,
	fetchToRefusal,
	manifestToAdditions,
	manifestToWritableDependencies,
	manifestToWritableScripts,
	mergeResults,
	mirrorsToQuestions,
	pinsToLifts,
	releasesToExit,
	releasesToPins,
	releasesToQuestions,
	renderUsage,
	resolveFloor,
	resultToTally,
	sanitizeLine,
	scriptToInvocations,
	selectionToEnvironments,
	selectionToExtensions,
	selectionToGroups,
	selectionToPackages,
	sheetTestToQuestion,
	targetToEnvironments,
	targetToExtensions,
	targetToModules,
	targetToFacts,
	versionsToRefusal,
	writeDiagnostic,
	writeOutput,
} from './helpers.js'

/**
 * Represents the executable: one command line in, one exit code out.
 *
 * @remarks
 * Every destination this class writes to is a handler it was given, and the run
 * ends by returning its code rather than by setting one, so the whole executable
 * is drivable from inside another process. That is what makes proving what a
 * command prints cost a function call: `src/bin/main.ts` is the only module
 * that reads `process.argv` or assigns `process.exitCode`.
 *
 * Every line leaving here is stripped of ANSI escapes and control characters
 * once, on the way out, because a refusal quotes the argument that caused it and
 * that argument came from an untrusted command line. The machine-readable path
 * needs no second pass: `JSON.stringify` escapes a control character into text
 * before it reaches the handler.
 *
 * The collaborators are constructed per run rather than received, because
 * `--from` decides the vendored root the materializer reads and an instance
 * handed in before the command line was parsed could not honour it. The
 * upstream reader is built the same way but from the options, because no
 * command line names an endpoint: a terminal caller means the published
 * registry and the published guide host, and only the process driving the
 * executable can mean anything else. That is the seam that makes the verbs
 * which read the network provable without one.
 *
 * @example
 * ```ts
 * import { CLI } from './CLI.js'
 *
 * const lines: string[] = []
 * const code = await new CLI({ output: (line) => lines.push(line) }).execute(['--help'])
 * code // 0
 * ```
 */
export class CLI implements CLIInterface {
	readonly #output: OutputHandler
	readonly #diagnostic: OutputHandler
	// What every upstream reader this class builds is constructed from. It is held
	// once and read by each verb that reads the network, so they
	// cannot disagree about which registry and which guide host a run addresses.
	readonly #upstream: UpstreamOptions | undefined

	/**
	 * Constructs the executable over the destinations it writes to.
	 *
	 * @param options - The report and diagnostic handlers and the upstream
	 * endpoints; the process streams and the published endpoints when absent.
	 */
	constructor(options?: CLIOptions) {
		// The process streams are what a terminal caller means, and a handler is what
		// every write goes through, so the default is a handler too rather than a
		// branch at each write site.
		this.#output = options?.output ?? writeOutput
		this.#diagnostic = options?.diagnostic ?? writeDiagnostic
		this.#upstream = options?.upstream
	}

	/**
	 * Runs one command line to completion and reports through the configured output.
	 *
	 * @param argv - The arguments following the executable's own name.
	 * @returns The exit code: `0` clean, `1` drift or failure, `2` a usage error.
	 *
	 * @remarks
	 * A request for usage is answered before anything is parsed, because it
	 * replaces the run rather than modifying it, and because `--help` is not an
	 * option any verb takes. Everything after that is one command: read it,
	 * dispatch it, render what it produced, and answer with the code it earned.
	 *
	 * @example
	 * ```ts
	 * import { CLI } from './CLI.js'
	 *
	 * await new CLI().execute(['audit', '--json']) // 0 when the target matches its plan
	 * ```
	 */
	async execute(argv: readonly string[]): Promise<number> {
		if (argv.includes('--help')) {
			for (const line of renderUsage()) this.#say(line)
			return EXIT_CLEAN
		}
		const read = attempt(() => argvToCommand(argv))
		// A command line that never became a command is refused in prose even when
		// the line carries `--json`, because the flag is read from the command and
		// no command was read: there is no machine-readable value for it to pollute.
		if (!read.success) return this.#refuse(read.error, false)
		const command = read.value
		const dispatched = await settle(() => this.#dispatch(command))
		return dispatched.success
			? dispatched.value
			: this.#refuse(dispatched.error, command.json === true)
	}

	// One verb per branch, each answering with its own exit code. The switch is
	// exhaustive over the command union, so an added verb fails to compile here.
	async #dispatch(command: CLICommand): Promise<number> {
		switch (command.verb) {
			case 'new':
				return this.#create(command)
			case 'audit':
				return this.#inspect(command)
			case 'surface':
				return this.#compare(command)
			case 'repair':
				return this.#restore(command)
			case 'catalog':
				return this.#refresh(command)
			case 'overwrite':
				return this.#replace(command)
		}
	}

	// `surface` — read each owner's claims from the freshest source that answers,
	// compare the collisions they form with the record, and write nothing.
	async #compare(command: SurfaceCommand): Promise<number> {
		const floor = resolveFloor(command.from)
		const upstream =
			command.from === undefined && command.offline !== true
				? new Upstream({ ...this.#upstream, retries: 0 })
				: undefined
		try {
			const membership = upstream === undefined ? undefined : await this.#readMembership(upstream)
			const inventory = upstream === undefined ? undefined : await this.#readRecord(upstream)
			const target = resolve(command.target ?? process.cwd())
			const paths = [
				...new Set([
					...command.checkouts.map((path) => resolve(path)),
					...(isExactCaseFile(join(target, 'package.json')) ? [target] : []),
				]),
			]
			const loader = resolveSurfaceLoader(paths)
			const candidates = paths.map((path) => readSurfaceCandidate(path, loader))
			const names = membership?.entries?.map(({ name }) => name) ?? catalogToNames(floor)
			const owners = [
				...new Set([
					...candidates.map(({ owner }) => owner),
					...names.map((name) => name.replace(/^@orkestrel\//u, '')),
				]),
			].sort()
			const mirrors =
				upstream === undefined
					? []
					: await upstream.fetch(
							owners.map((owner) => `@orkestrel/${owner}`),
							{},
						)
			// A candidate owner's published guide sets only its advisory baseline, so its refusal falls through.
			const published = new Map(
				owners.map((owner): readonly [string, SurfaceRelease | undefined] => {
					const tolerant = candidates.some((candidate) => candidate.owner === owner)
					const live = mirrors.find((mirror) => mirror.name === `@orkestrel/${owner}`)
					const read =
						live?.lookup === 'found'
							? attempt(() => readSurfaceGuide(live.content, owner, `live ${live.path}`, loader))
							: undefined
					if (read?.success === true) return [owner, { ...read.value, source: 'live' }]
					if (read !== undefined && !(tolerant && matchesGuideRefusal(read.error))) {
						throw read.error
					}
					const fallback = attempt(() => readSurfaceFile(floor, owner, 'floor', loader))
					if (fallback.success) {
						return [
							owner,
							fallback.value === undefined ? undefined : { ...fallback.value, source: 'floor' },
						]
					}
					if (!(tolerant && matchesGuideRefusal(fallback.error))) throw fallback.error
					return [owner, undefined]
				}),
			)
			const drafts = new Map(
				owners.flatMap((owner): ReadonlyArray<readonly [string, SurfaceContract]> => {
					const own = candidates.filter((candidate) => candidate.owner === owner)
					return own.length === 0
						? []
						: [
								[
									owner,
									{
										owner,
										names: [...new Set(own.flatMap((candidate) => candidate.names))].sort(),
										signatures: new Map(own.flatMap((candidate) => [...candidate.signatures])),
									},
								],
							]
				}),
			)
			const claims = owners.map((owner): SurfaceOwner => {
				const draft = drafts.get(owner)
				if (draft !== undefined) return { owner, names: draft.names, source: 'candidate' }
				const release = published.get(owner)
				return release === undefined
					? { owner, source: 'unread' }
					: { owner, names: release.names, source: release.source }
			})
			const contracts = owners.flatMap((owner) => {
				const contract = drafts.get(owner) ?? published.get(owner)
				return contract === undefined ? [] : [contract]
			})
			const advisories = [...drafts.values()].flatMap((draft) =>
				collectSurfaceAdvisories(draft, published.get(draft.owner)?.names ?? [], contracts),
			)
			const record =
				inventory?.lookup === 'found'
					? inventory.surface
					: isString(floor)
						? readSurfaceRecord(floor)
						: floor.manifest.surface
			const collisions = compareSurfaceCollisions(
				collectSurfaceCollisions(
					claims.flatMap((claim) => (claim.source === 'unread' ? [] : [claim])),
				),
				record,
			)
			const fell = claims.some(({ source }) => source === 'floor' || source === 'unread')
			const provenance: Provenance =
				command.from !== undefined
					? {}
					: {
							membership: membership?.entries === undefined ? 'floor' : 'live',
							guides: upstream === undefined || fell ? 'floor' : 'live',
							record: inventory?.lookup === 'found' ? 'live' : 'floor',
						}
			const conflicts = candidates.flatMap((candidate) => candidate.conflicts)
			const result: SurfaceResult = {
				owners: claims,
				collisions,
				conflicts,
				advisories,
				provenance,
			}
			if (command.json === true) this.#report(result)
			else {
				if (membership?.note !== undefined) {
					this.#say(`Surface membership fell to the floor catalog table: ${membership.note}`)
				}
				for (const claim of claims) {
					if (upstream !== undefined && claim.source === 'floor') {
						this.#say(
							`Surface owner ${JSON.stringify(claim.owner)} fell to the floor guide: no candidate or live guide answered.`,
						)
					}
					if (claim.source === 'unread') {
						this.#say(
							`Surface owner ${JSON.stringify(claim.owner)} is unread: no candidate, live guide, or floor guide answered.`,
						)
					}
				}
				if (inventory !== undefined && inventory.lookup !== 'found') {
					this.#say(`Surface record fell to the floor inventory: ${inventory.note}.`)
				}
				for (const collision of collisions.filter(({ standing }) => standing === 'error')) {
					this.#say(
						`Surface collision ${JSON.stringify(collision.name.slice(0, 512))}: ${collision.owners.map((owner) => JSON.stringify(owner.slice(0, 512))).join(', ')}. Rename the declaration outside its owning package or reuse the owner's export.`,
					)
				}
				for (const conflict of conflicts) {
					this.#say(
						`Surface conflict ${JSON.stringify(conflict.name.slice(0, 512))}: ${JSON.stringify(conflict.owner.slice(0, 512))} exports it from ${conflict.environments.map((environment) => JSON.stringify(environment.slice(0, 512))).join(', ')}. Export it once from core, or give each environment's export a distinct name.`,
					)
				}
				for (const advisory of advisories) {
					this.#say(
						`Surface advisory ${JSON.stringify(advisory.name.slice(0, 512))}: ${JSON.stringify(advisory.owner.slice(0, 512))} adds it beside ${JSON.stringify(advisory.peer.name.slice(0, 512))} from ${JSON.stringify(advisory.peer.owner.slice(0, 512))} (${advisory.similarity}). Rule it under fleet name ownership before the upload.`,
					)
				}
				this.#say(
					`${String(collisions.filter(({ standing }) => standing === 'recorded').length)} recorded collisions, ${String(collisions.filter(({ standing }) => standing === 'closed').length)} closed collisions.`,
				)
			}
			return collisions.some(({ standing }) => standing === 'error') ||
				conflicts.length > 0 ||
				claims.some(({ source }) => source === 'unread') ||
				(upstream !== undefined &&
					(provenance.membership === 'floor' ||
						provenance.guides === 'floor' ||
						provenance.record === 'floor'))
				? EXIT_DRIFT
				: EXIT_CLEAN
		} finally {
			upstream?.destroy()
		}
	}

	// The membership read is the `surface` verb's first request, so a host that
	// cannot reach the registry stops here, before any repository read. An HTTP
	// failure or a malformed list is an answer: the run continues from the data
	// root's catalog table and carries the failure as the note it reports.
	async #readMembership(
		upstream: Upstream,
	): Promise<{ readonly entries?: readonly CatalogEntry[]; readonly note?: string }> {
		return upstream.catalog().then(
			(entries) => ({ entries }),
			(error: unknown) => {
				const context = isScaffoldError(error) && isRecord(error.context) ? error.context : {}
				if (context.unreachable === true) {
					throw new ScaffoldError(
						'FETCH',
						`Surface registry is unreachable from this host: the organization package list at ${isString(context.url) ? context.url : 'the registry'} produced no answer: ${isString(context.note) ? context.note : 'no cause was reported'}. Use --offline to check against the bundled guides.`,
						context,
					)
				}
				return { note: errorToEnvelope(error).error.message }
			},
		)
	}

	// The record read is the `surface` verb's first repository request, so a host
	// that cannot reach the repository stops here, before any guide read. Any
	// other failure is an answer, and the data root's record replaces it.
	async #readRecord(upstream: Upstream): Promise<HostInventory> {
		const inventory = await upstream.inventory()
		if (inventory.unreachable === true) {
			throw new ScaffoldError(
				'FETCH',
				`Surface repository is unreachable from this host: ${inventory.note}. Use --offline to check against the bundled guides.`,
				{ note: inventory.note },
			)
		}
		return inventory
	}

	// `new` — resolve the declared dependencies against the registry, compile the
	// blueprint the command line describes, and write it into a vacant target.
	async #create(command: NewCommand): Promise<number> {
		const target = command.target ?? command.name
		const app = selectionToEnvironments(command.app, 'app')
		const src = selectionToEnvironments(command.src, 'src')
		if (command.themes === true && command.styles !== true)
			throw new UsageError('--themes requires --styles.')
		if (command.showcase === true && !app.includes('browser'))
			throw new UsageError('--showcase requires --app browser.')
		const axes = AXES.filter((axis) => (axis === 'src' ? src : app).includes('browser'))
		const blueprint = createBlueprint(command.name, {
			src,
			app,
			extensions: selectionToExtensions(command.extensions, axes, command.styles === true),
			styles: command.styles === true,
			themes: command.themes === true,
			showcase: command.showcase === true,
			journey: app.includes('browser'),
			base: app.includes('browser'),
			bin: command.bin === true ? ['main'] : [],
			setup: [],
			dependencies: selectionToPackages(command.dependencies).map((name) => ({
				name,
				range: '^0.0.0',
			})),
		})
		const plan = this.#compile(blueprint)
		const manifest = plan.artifacts.find(
			(artifact) => artifact.path === 'package.json' && artifact.origin !== 'host',
		)
		if (manifest === undefined || manifest.origin === 'host') {
			throw new ScaffoldError('BLOCKED', 'The compiled plan carries no replaceable manifest.')
		}
		const declarations = manifestToDependencies(manifest.content)
		const versions = await this.#versions(
			{
				runtime: dependenciesToFleet(declarations.runtime),
				development: dependenciesToFleet(declarations.development),
			},
			command.offline === true,
		)
		const unpublished = filterUnpublished(versions.releases)
		if (unpublished.length > 0) {
			const names = versions.releases
				.filter((release) => release.lookup !== 'found')
				.map((release) => release.name)
			throw new ScaffoldError('FETCH', `The registry named no release for ${names.join(', ')}.`, {
				names: names.length,
			})
		}
		const refusal = versionsToRefusal(versions)
		if (refusal !== undefined) throw refusal
		const resolved = replacePlanRanges(plan, versions.pins)
		if (resolved === undefined) {
			throw new ScaffoldError('BLOCKED', 'The compiled plan ranges could not be replaced.')
		}
		const host = await this.#host(command.from, undefined, command.offline === true)
		try {
			const result = host.materializer.materialize(resolved, target)
			const outcome: NewResult = {
				...result,
				provenance: {
					...(versions.baseline === undefined ? {} : { versions: versions.baseline }),
					...(host.baseline === undefined ? {} : { host: host.baseline }),
				},
			}
			if (command.json === true) this.#report(outcome)
			else {
				this.#say(`Scaffolded ${blueprint.name} into ${result.target}.`)
				this.#say(resultToTally(result))
			}
			if (versions.forced || host.forced) this.#reportBaselines(outcome.provenance)
			return EXIT_CLEAN
		} finally {
			host.materializer.destroy()
		}
	}

	// `audit` — compare a target to the plan its own manifest and directories
	// describe, through the vendored host a repair would write from, and write
	// nothing whatever it finds.
	//
	// The audit requires the host, so `--from` reaches the
	// comparison and a host that cannot be read refuses the run under its own
	// coded reason. Refusing is the honest answer: the comparison this verb
	// reports is the hydrated one, and a fallback to the pure compile would report
	// `aligned` for exactly the files whose bytes it failed to read.
	async #inspect(command: AuditCommand): Promise<number> {
		const target = command.target ?? '.'
		const manifest = this.#manifest(target)
		const blueprint = this.#derive(target)
		const groups = selectionToGroups(command.groups)
		const declared = manifestToWritableDependencies(manifest, blueprint)
		const versions = await this.#versions(declared, command.offline === true, blueprint)
		const guides = await this.#guides(command, target, blueprint, manifest, groups)
		const questions = [
			...this.#targetQuestions(target, blueprint, groups),
			...releasesToQuestions(versions.releases, undefined, blueprintToToolchainHolds(blueprint)),
			...guides.questions,
		]
		const forced = versions.forced || guides.baseline === 'floor'
		const host = await this.#host(command.from, target, command.offline === true)
		try {
			const [measured] = this.#survey(host.materializer, blueprint, target, groups)
			const audit: Audit =
				questions.length === 0
					? measured
					: { ...measured, questions: [...measured.questions, ...questions] }
			const outcome: AuditResult = {
				...audit,
				releases: versions.releases,
				provenance: {
					...(versions.baseline === undefined ? {} : { versions: versions.baseline }),
					...(guides.baseline === undefined ? {} : { guides: guides.baseline }),
					...(host.baseline === undefined ? {} : { host: host.baseline }),
				},
			}
			if (command.json === true) this.#report(outcome)
			else {
				this.#present(audit)
				if (command.offline !== true) this.#reportReleases(versions.releases)
			}
			if (forced || host.forced) this.#reportBaselines(outcome.provenance)
			if (command.offline === true) return auditToExit(audit)
			return Math.max(
				auditToExit(audit),
				releasesToExit(versions.releases),
				forced || host.forced ? EXIT_DRIFT : EXIT_CLEAN,
			)
		} finally {
			host.materializer.destroy()
		}
	}

	// Compare each present guide mirror with the guide on its repository's main
	// branch, the same read `catalog` performs, and write nothing. A mirror of a
	// package the hosted catalog does not list, the target's own guide, `README.md`,
	// and a nested path are not compared. An offline run and a run that excludes the
	// `guides` group read nothing and raise nothing.
	async #guides(
		command: AuditCommand,
		target: string,
		blueprint: Blueprint,
		manifest: string,
		groups: readonly ArtifactGroup[] | undefined,
	): Promise<{ readonly questions: readonly Question[]; readonly baseline?: Baseline }> {
		if (command.offline === true || (groups !== undefined && !groups.includes('guides'))) {
			return { questions: [] }
		}
		const directory = resolveContainedPath(target, 'guides')
		const listed = new Set(catalogToNames(resolveFloor(command.from)))
		const names = (directory === undefined ? [] : listFiles(directory))
			.filter(
				(file) =>
					!file.includes('/') &&
					file.endsWith('.md') &&
					file !== 'README.md' &&
					`guides/${file}` !== nameToGuide(blueprint.name),
			)
			.map((file) => `@orkestrel/${file.slice(0, -'.md'.length)}`)
			.filter((name) => listed.has(name))
		if (names.length === 0) return { questions: [] }
		const dependencies = manifestToDependencies(manifest)
		const declared = [
			...dependencies.runtime,
			...dependencies.development,
			...dependencies.peer,
		].map((dependency) => dependency.name)
		const upstream = new Upstream(this.#upstream)
		try {
			const mirrors = await upstream.fetch(names, readSnapshot(target, names.map(nameToGuide)))
			return {
				questions: mirrorsToQuestions(mirrors, declared),
				baseline: mirrors.some((mirror) => mirror.lookup !== 'found') ? 'floor' : 'live',
			}
		} finally {
			upstream.destroy()
		}
	}

	// `repair` — write each planned path the target is missing or has let drift,
	// then re-audit, because the audit a repair reports is the one taken after it.
	// One materializer spans the whole verb: the audit that guides the write, the
	// write, and the audit that answers for it are readings of one vendored
	// host, and a second instance could not promise they were.
	async #restore(command: RepairCommand): Promise<number> {
		const target = command.target ?? '.'
		const groups = selectionToGroups(command.groups)
		const blueprint = this.#derive(target)
		this.#assertTarget(target, blueprint, groups)
		const host = await this.#host(command.from, target, command.offline === true)
		try {
			const [audit, plan] = this.#survey(host.materializer, blueprint, target, groups)
			if (plan === undefined) {
				if (command.json === true) {
					this.#report({
						...audit,
						provenance: {
							...(host.baseline === undefined ? {} : { host: host.baseline }),
						},
					})
				} else this.#present(audit)
				return EXIT_DRIFT
			}
			const versions = await this.#versions(
				manifestToWritableDependencies(this.#manifest(target), blueprint),
				command.offline === true,
				blueprint,
			)
			const refusal = versionsToRefusal(versions)
			if (refusal !== undefined) throw refusal
			const result = mergeResults(
				host.materializer.repair(plan, audit, target),
				host.materializer.declare(
					{
						pins: versions.pins,
						overrides: blueprintToManifestOverrides(blueprint),
						scripts: manifestToWritableScripts(this.#manifest(target), blueprint),
					},
					target,
				),
			)
			const terminalBlueprint = this.#derive(target)
			const [measured] = this.#survey(host.materializer, terminalBlueprint, target, groups)
			const terminal = this.#appendQuestions(measured, target, terminalBlueprint, groups)
			const outcome: RepairResult = {
				...result,
				audit: terminal,
				releases: versions.releases,
				provenance: {
					...(versions.baseline === undefined ? {} : { versions: versions.baseline }),
					...(host.baseline === undefined ? {} : { host: host.baseline }),
				},
			}
			if (command.json === true) this.#report(outcome)
			else {
				this.#present(terminal)
				this.#reportReplacements(audit, terminal)
				this.#say(resultToTally(result))
			}
			if (versions.forced || host.forced) this.#reportBaselines(outcome.provenance)
			const kept = this.#keep(versions.releases)
			if (command.offline !== true && (versions.forced || host.forced)) return EXIT_DRIFT
			return Math.max(auditToExit(terminal), kept)
		} finally {
			host.materializer.destroy()
		}
	}

	// `catalog` — regenerate the package table from the organization's published
	// list and refresh the guide mirrors the target draws on.
	async #refresh(command: CatalogCommand): Promise<number> {
		const target = command.target ?? '.'
		const [host, ...extra] = command.from ?? []
		if (extra.length > 0) {
			this.#warn(
				`Read the data root from ${String(host)}. The other ${String(extra.length)} local root${extra.length === 1 ? '' : 's'} named by --from reach nothing this run does.`,
			)
		}
		const previous = catalogToNames(target)
		const floor = resolveFloor(host)
		const materializer = new Materializer({ host: floor })
		const outcome = await this.#assemble(command, target, floor, materializer, previous)
		if (command.json === true) this.#report(outcome)
		else this.#recount(outcome)
		const kept = this.#keep(outcome.membership?.releases ?? [])
		return outcome.membership === undefined || outcome.provenance.guides === 'floor'
			? EXIT_DRIFT
			: kept
	}

	// The outcome one `catalog` run reports. The materializer is released whether
	// the run completes or refuses.
	async #assemble(
		command: CatalogCommand,
		target: string,
		floor: string | Host,
		materializer: MaterializerInterface,
		previous: readonly string[],
	): Promise<CatalogResult> {
		try {
			const fetched = await this.#fetch(target, command.all === true, floor)
			const guides: Baseline | undefined =
				fetched.mirrors.length === 0
					? undefined
					: fetched.mirrors.some((mirror) => mirror.lookup !== 'found')
						? 'floor'
						: 'live'
			if (fetched.entries === undefined) {
				return {
					...materializer.mirror(fetched.mirrors, target),
					mirrors: fetched.mirrors,
					provenance: { ...(guides === undefined ? {} : { guides }) },
					...(fetched.note === undefined ? {} : { note: fetched.note }),
				}
			}
			const entries = fetched.entries
			const declarations = manifestToDependencies(this.#manifest(target))
			const writable: DependencyPinSet = {
				runtime: dependenciesToFleet(declarations.runtime),
				development: dependenciesToFleet(declarations.development),
			}
			const releases = entriesToReleases(
				[...writable.runtime, ...writable.development],
				fetched.entries,
			)
			const pins = releasesToPins(releases, writable)
			const refusal = fetchToRefusal(fetched.entries, fetched.mirrors)
			if (refusal !== undefined) throw refusal
			const result = mergeResults(
				this.#publish(materializer, target, fetched.entries, fetched.mirrors),
				materializer.declare({ pins, scripts: [] }, target),
			)
			return {
				...result,
				membership: {
					entries,
					dropped: previous.filter((name) => !entries.some((entry) => entry.name === name)),
					releases,
				},
				mirrors: fetched.mirrors,
				provenance: {
					versions: 'live',
					...(guides === undefined ? {} : { guides }),
				},
			}
		} finally {
			materializer.destroy()
		}
	}

	// `overwrite` — everything repair and catalog do, plus the steps only this
	// verb carries. The offline half runs first and persists whatever it did,
	// because it is the destructive one: a run that cannot reach upstream still
	// leaves the target repaired and says which step it could not complete.
	async #replace(command: OverwriteCommand): Promise<number> {
		const target = command.target ?? '.'
		const groups = selectionToGroups(command.groups)
		const blueprint = this.#derive(target)
		this.#assertTarget(target, blueprint, groups, true)
		const worktree = await this.#worktree(target)
		if (worktree.dirty.length > 0 && command.dirty !== true) {
			throw new ScaffoldError(
				'TARGET',
				`The target at ${target} carries ${String(worktree.dirty.length)} uncommitted change${worktree.dirty.length === 1 ? '' : 's'}. Commit them, or pass --dirty to waive the refusal.`,
				{ target, dirty: worktree.dirty.length },
			)
		}
		const host = await this.#host(command.from, target, command.offline === true)
		try {
			const [audit, plan] = this.#survey(host.materializer, blueprint, target, groups)
			if (plan === undefined) {
				if (command.json === true) {
					this.#report({
						...audit,
						provenance: {
							...(host.baseline === undefined ? {} : { host: host.baseline }),
						},
					})
				} else this.#present(audit)
				return EXIT_DRIFT
			}
			const manifest = this.#manifest(target)
			const declared: ManifestRegionSet = {
				overrides: blueprintToManifestOverrides(blueprint),
				pins: manifestToWritableDependencies(manifest, blueprint, true),
				scripts: manifestToWritableScripts(this.#manifest(target), blueprint),
			}
			const additions = manifestToAdditions(this.#manifest(target), blueprint)
			const entries = blueprintToEntries(blueprint)
			const absent = manifestToEntries(this.#manifest(target), entries)
			const repaired = host.materializer.repair(plan, audit, target)
			// The declarations land in the offline half, beside the configuration that
			// names them, so a catalog step that cannot complete never leaves a written
			// configuration importing a package the manifest does not declare. They keep
			// their planned ranges because the version read that follows measures the declared
			// ranges, each lifted to the canon's major where the lift applies.
			const policy =
				blueprint.showcase && blueprint.app.includes('browser') ? SHOWCASE_DEV_DEPENDENCIES : {}
			// The planned manifest entries land here too, so a catalog step that cannot complete
			// still leaves the export, packed path, and command the configuration builds.
			const added =
				additions.runtime.length === 0 &&
				additions.development.length === 0 &&
				Object.keys(policy).length === 0 &&
				Object.keys(absent.bin).length === 0 &&
				absent.files.length === 0 &&
				Object.keys(absent.exports).length === 0
					? undefined
					: host.materializer.declare(
							{
								pins: {
									runtime: declared.pins.runtime
										.filter(({ name }) => Object.hasOwn(policy, name))
										.map(({ name, range }) => ({ name, range: policy[name] ?? range })),
									development: declared.pins.development
										.filter(({ name }) => Object.hasOwn(policy, name))
										.map(({ name, range }) => ({ name, range: policy[name] ?? range })),
								},
								scripts: [],
								additions,
								overrides: blueprintToManifestOverrides(blueprint),
								entries,
							},
							target,
						)
			// The candidate set is re-derived from the plan and target, then held to
			// the audit's foreign findings: the strays beneath the vendored directories
			// this plan expands, the superseded instruction copies the target holds
			// inside the canon, and the configuration wrappers an environment left
			// behind. A path the plan claims is never a deletion candidate,
			// and the preceding repair has already restored the ones that were missing, so
			// this step cannot take a file the next audit would report missing.
			// `--dirty` is expressed here and nowhere else: the waiver clears the
			// refusal the observed dirty set would otherwise trigger downstream, and
			// waives nothing about which paths are eligible.
			const removed = host.materializer.remove(
				plan,
				audit,
				command.dirty === true ? { tracked: worktree.tracked, dirty: [] } : worktree,
				target,
			)
			const local = mergeResults(
				added === undefined ? repaired : mergeResults(repaired, added),
				removed,
			)
			const remainder: Omit<OverwriteResult, 'audit' | 'additions' | 'lifts'> =
				command.offline === true
					? await this.#declare(host.materializer, target, declared, host.baseline, blueprint)
					: await this.#reconcile(
							host.materializer,
							target,
							declared,
							host.baseline,
							host.forced,
							blueprint,
						)
			const [measured] = this.#survey(host.materializer, blueprint, target, groups)
			const terminal = this.#appendQuestions(measured, target, blueprint, groups)
			const outcome: OverwriteResult = {
				...remainder,
				...mergeResults(local, remainder),
				audit: terminal,
				additions,
				lifts: pinsToLifts(
					manifestToWritableDependencies(manifest, blueprint),
					declared.pins,
					manifestToWritableDependencies(this.#manifest(target), blueprint),
				),
			}
			if (command.json === true) this.#report(outcome)
			else {
				this.#present(terminal)
				this.#reportReplacements(audit, terminal)
				this.#recount(outcome)
				for (const { name, from, to } of outcome.lifts) {
					this.#say(
						`Lifted ${JSON.stringify(name)} from ${JSON.stringify(from)} to ${JSON.stringify(to)}. Run npm install to install it.`,
					)
				}
				for (const { section, dependencies } of [
					{ section: 'dependencies', dependencies: additions.runtime },
					{ section: 'devDependencies', dependencies: additions.development },
				]) {
					for (const { name, range } of dependencies) {
						this.#say(
							`Declared ${JSON.stringify(name)}: ${JSON.stringify(range)} in ${section}. Run npm install to install it.`,
						)
					}
				}
				const remaining = new Set(
					renderManifestEntries(manifestToEntries(this.#manifest(target), entries)),
				)
				for (const line of renderManifestEntries(absent)) {
					if (!remaining.has(line)) this.#say(`Inserted ${line} in package.json.`)
				}
				if (remainder.note !== undefined) this.#warn(remainder.note)
			}
			const kept = this.#keep(outcome.releases)
			if (remainder.note !== undefined) return EXIT_DRIFT
			return Math.max(auditToExit(terminal), kept)
		} finally {
			host.materializer.destroy()
		}
	}

	// What substitutes for the network half of `overwrite` when `--offline` is
	// given: the declarations are re-derived from the floor the run already holds,
	// and the catalog step that half would have run is reported as skipped rather
	// than attempted.
	async #declare(
		materializer: MaterializerInterface,
		target: string,
		declared: ManifestRegionSet,
		host: Baseline | undefined,
		blueprint: Blueprint,
	): Promise<Omit<OverwriteResult, 'audit' | 'additions' | 'lifts'>> {
		const versions = await this.#versions(declared.pins, true, blueprint)
		const refusal = versionsToRefusal(versions)
		if (refusal !== undefined) throw refusal
		const written = materializer.declare({ ...declared, pins: versions.pins }, target)
		return {
			...written,
			mirrors: [],
			releases: versions.releases,
			provenance: {
				...(versions.baseline === undefined ? {} : { versions: versions.baseline }),
				...(host === undefined ? {} : { host }),
			},
			note: 'The catalog step did not complete: the catalog reads upstream and --offline reads none. Every other step ran, and a run without --offline finishes the catalog step.',
		}
	}

	// The network half of `overwrite`, collected rather than thrown: the local
	// half has already written, so a step that cannot complete is reported as the
	// step it was instead of discarding what already landed. It writes through the
	// verb's own materializer rather than opening a second one, so every byte the
	// run lands comes from the host the caller named once.
	async #reconcile(
		materializer: MaterializerInterface,
		target: string,
		declared: ManifestRegionSet,
		host: Baseline | undefined,
		hostForced: boolean,
		blueprint: Blueprint,
	): Promise<Omit<OverwriteResult, 'audit' | 'additions' | 'lifts'>> {
		const previous = catalogToNames(target)
		const confirmed = await settle(async () => {
			const versions = await this.#versions(declared.pins, false, blueprint)
			return this.#confirm(
				materializer,
				target,
				declared,
				{ baseline: host, forced: hostForced },
				versions,
				previous,
			)
		})
		return confirmed.success
			? confirmed.value
			: this.#unfinished(target, [], { ...(host === undefined ? {} : { host }) }, confirmed.error)
	}

	// The membership read and the writes that follow the version read. A step that
	// fails here is reported with the releases and the provenance known by then.
	async #confirm(
		materializer: MaterializerInterface,
		target: string,
		declared: ManifestRegionSet,
		host: { readonly baseline: Baseline | undefined; readonly forced: boolean },
		versions: VersionResolution,
		previous: readonly string[],
	): Promise<Omit<OverwriteResult, 'audit' | 'additions' | 'lifts'>> {
		try {
			const refused = versionsToRefusal(versions)
			if (refused !== undefined) throw refused
			const fetched = await this.#fetch(target, false)
			if (fetched.entries === undefined)
				throw new ScaffoldError(
					'FETCH',
					fetched.note ?? 'The catalog membership read did not complete.',
				)
			const entries = fetched.entries
			const incomplete = fetchToRefusal(fetched.entries, fetched.mirrors)
			if (incomplete !== undefined) throw incomplete
			const guides: Baseline | undefined =
				fetched.mirrors.length === 0
					? undefined
					: fetched.mirrors.some((mirror) => mirror.lookup === 'failed')
						? 'floor'
						: 'live'
			const provenance: Provenance = {
				...(versions.baseline === undefined ? {} : { versions: versions.baseline }),
				...(guides === undefined ? {} : { guides }),
				...(host.baseline === undefined ? {} : { host: host.baseline }),
			}
			const landed = attempt(() => {
				const written = mergeResults(
					this.#publish(materializer, target, entries, fetched.mirrors),
					materializer.declare({ ...declared, pins: versions.pins }, target),
				)
				const floors: string[] = []
				if (host.forced) floors.push('host')
				if (versions.forced) floors.push('versions')
				if (guides === 'floor') floors.push('guides')
				return {
					...written,
					membership: {
						entries,
						dropped: previous.filter((name) => !entries.some((entry) => entry.name === name)),
						releases: entriesToReleases(
							[
								...dependenciesToFleet(declared.pins.runtime),
								...dependenciesToFleet(declared.pins.development),
							],
							entries,
						),
					},
					mirrors: fetched.mirrors,
					releases: versions.releases,
					provenance,
					...(floors.length === 0
						? {}
						: {
								note: `The ${floors.join(', ')} step used the distributed floor after its upstream read did not complete.`,
							}),
				}
			})
			return landed.success
				? landed.value
				: this.#unfinished(target, versions.releases, provenance, landed.error)
		} catch (error) {
			return this.#unfinished(
				target,
				versions.releases,
				{
					...(versions.baseline === undefined ? {} : { versions: versions.baseline }),
					...(host.baseline === undefined ? {} : { host: host.baseline }),
				},
				error,
			)
		}
	}

	// The result of a catalog step that did not complete: nothing landed, and the
	// note names the fault.
	#unfinished(
		target: string,
		releases: readonly Release[],
		provenance: Provenance,
		error: unknown,
	): Omit<OverwriteResult, 'audit' | 'additions' | 'lifts'> {
		return {
			target,
			written: [],
			skipped: [],
			removed: [],
			mirrors: [],
			releases,
			provenance,
			note: `The catalog step did not complete: ${errorToEnvelope(error).error.message}`,
		}
	}

	// Resolve the vendored host without letting a partial repository answer reach
	// the materializer.
	async #host(
		from: string | undefined,
		target: string | undefined,
		offline: boolean,
	): Promise<HostResolution> {
		if (from !== undefined) {
			return { materializer: new Materializer({ host: from }), forced: false }
		}
		const floor = readHostFloor()
		if (offline) {
			return {
				materializer: new Materializer({ host: floor }),
				baseline: 'floor',
				forced: false,
			}
		}
		// A floor destination is dropped for the reason the assembler drops it:
		// requesting one spends a round trip on bytes the overlay would not take.
		const paths = floor.manifest.entries
			.filter((entry) => !isFloorPath(entry.destination))
			.map((entry) => entry.destination)
		const current = target === undefined ? floor.bytes : readSnapshot(target, paths)
		const upstream = new Upstream(this.#upstream)
		try {
			const files = await upstream.read(paths, current)
			const live = filesToHost(files, floor)
			return {
				materializer: new Materializer({ host: live ?? floor }),
				baseline: live === undefined ? 'floor' : 'live',
				forced: live === undefined,
			}
		} finally {
			upstream.destroy()
		}
	}

	// Resolve one whole version surface. Authoritative absence refuses, while a
	// read that did not complete selects every declaration's distributed floor.
	async #versions(
		declared: DependencyPinSet,
		offline: boolean,
		blueprint?: Blueprint,
	): Promise<VersionResolution> {
		const policy = blueprintToPolicyPins(offline, blueprint)
		if (
			Object.keys(policy).length > 0 &&
			(declared.runtime.some(({ name }) => Object.hasOwn(policy, name)) ||
				declared.development.some(({ name }) => Object.hasOwn(policy, name)))
		) {
			const ordinary = await this.#versions(
				{
					runtime: declared.runtime.filter(({ name }) => !Object.hasOwn(policy, name)),
					development: declared.development.filter(({ name }) => !Object.hasOwn(policy, name)),
				},
				offline,
			)
			return {
				...ordinary,
				pins: {
					runtime: [
						...ordinary.pins.runtime,
						...declared.runtime
							.filter(({ name }) => Object.hasOwn(policy, name))
							.map(({ name, range }) => ({
								name,
								range: policy[name] ?? range,
							})),
					],
					development: [
						...ordinary.pins.development,
						...declared.development
							.filter(({ name }) => Object.hasOwn(policy, name))
							.map(({ name, range }) => ({
								name,
								range: policy[name] ?? range,
							})),
					],
				},
			}
		}
		const dependencies = [...declared.runtime, ...declared.development]
		if (dependencies.length === 0) {
			return {
				releases: [],
				pins: { runtime: [], development: [] },
				forced: false,
				complete: true,
			}
		}
		const floors = dependenciesToFloors(dependencies)
		const floorPins: DependencyPinSet | undefined =
			floors === undefined
				? undefined
				: {
						runtime: floors
							.slice(0, declared.runtime.length)
							.map((release) => ({ name: release.name, range: release.range })),
						development: floors
							.slice(declared.runtime.length)
							.map((release) => ({ name: release.name, range: release.range })),
					}
		if (offline) {
			if (floors === undefined || floorPins === undefined) {
				return {
					releases: [],
					pins: { runtime: [], development: [] },
					baseline: 'floor',
					forced: false,
					complete: false,
				}
			}
			return {
				releases: floors,
				pins: floorPins,
				baseline: 'floor',
				forced: false,
				complete: true,
			}
		}
		const releases = await this.#lookup(dependencies)
		const unpublished = filterUnpublished(releases)
		const absent = releases.filter(
			(release) =>
				(release.lookup === 'missing' || release.lookup === 'unmatched') &&
				!unpublished.includes(release),
		)
		if (absent.length > 0) {
			return {
				releases,
				pins: { runtime: [], development: [] },
				baseline: 'live',
				forced: false,
				complete: false,
			}
		}
		const failed = releases.some((release) => release.lookup === 'failed')
		if (failed) {
			if (floorPins === undefined) {
				return {
					releases,
					pins: { runtime: [], development: [] },
					baseline: 'floor',
					forced: true,
					complete: false,
				}
			}
			return {
				releases,
				pins: {
					runtime: floorPins.runtime.filter(
						({ name }) => !unpublished.some((release) => release.name === name),
					),
					development: floorPins.development.filter(
						({ name }) => !unpublished.some((release) => release.name === name),
					),
				},
				baseline: 'floor',
				forced: true,
				complete: true,
			}
		}
		return {
			releases,
			pins: releasesToPins(releases, declared),
			baseline: 'live',
			forced: false,
			complete: true,
		}
	}

	// Measure each fleet row against the registry's highest eligible release and
	// each foreign row against the highest eligible release its declared major admits.
	async #lookup(declared: readonly Dependency[]): Promise<readonly Release[]> {
		if (declared.length === 0) return []
		const upstream = new Upstream(this.#upstream)
		try {
			const releases = await upstream.lookup(
				declared.map((dependency) => {
					const major = extractRangeMajor(dependency.range)
					return {
						name: dependency.name,
						range: dependency.name.startsWith('@orkestrel/')
							? '*'
							: major === undefined
								? dependency.range
								: `^${String(major)}`,
					}
				}),
			)
			return releases.map((release, index): Release => {
				const dependency = declared[index]
				if (dependency === undefined) {
					return {
						name: release.name,
						range: release.range,
						lookup: 'failed',
						note: 'the release answer has no matching declaration',
					}
				}
				return { ...release, range: dependency.range }
			})
		} finally {
			upstream.destroy()
		}
	}

	// Read the organization's published list and the guides the target draws on.
	// The workspace never fetches its own guide: that file is its own product.
	async #fetch(target: string, all: boolean, floor?: string | Host): Promise<CatalogResolution> {
		const manifest = this.#manifest(target)
		const own = manifestToName(manifest)
		const dependencies = manifestToDependencies(manifest)
		const declared = [
			...new Set(
				[...dependencies.runtime, ...dependencies.development, ...dependencies.peer].map(
					(dependency) => dependency.name,
				),
			),
		]
		const upstream = new Upstream(this.#upstream)
		try {
			const listed: { readonly entries?: readonly CatalogEntry[]; readonly note?: string } =
				await upstream.catalog().then(
					(entries) => ({ entries }),
					(error: unknown) => {
						if (floor === undefined) throw error
						return {
							note: `The catalog membership read did not complete; performed a guide-only refresh: ${errorToEnvelope(error).error.message}`,
						}
					},
				)
			const { entries, note } = listed
			const population = all
				? entries === undefined
					? catalogToNames(floor ?? target)
					: entries.map((entry) => entry.name)
				: declared
			const names = population.filter((name) => name !== own)
			const mirrors = await upstream.fetch(names, readSnapshot(target, names.map(nameToGuide)))
			return {
				...(entries === undefined ? {} : { entries }),
				mirrors,
				...(note === undefined ? {} : { note }),
			}
		} finally {
			upstream.destroy()
		}
	}

	// Write the fetched guides to their mirrors and the published list to the
	// marker-bounded table, as one result.
	#publish(
		materializer: MaterializerInterface,
		target: string,
		entries: readonly CatalogEntry[],
		mirrors: readonly Mirror[],
	): MaterializeResult {
		return mergeResults(materializer.mirror(mirrors, target), materializer.catalog(entries, target))
	}

	// Compile a blueprint into the plan it describes, or refuse with the questions
	// the gate raised.
	//
	// `new` is the only caller, and it chooses the shape rather than reading one, so
	// it refuses every question the gate raises, advisory or not: an advisory names
	// a workspace this package can describe honestly but will not create, and this
	// is the last moment the caller can pick a different shape. `#survey` is the
	// reading counterpart, and it carries the same advisories through instead.
	//
	// The refusal is `BLOCKED` whichever kind of question earned it, because both
	// are the one fact that code names: this blueprint will not be built. The
	// questions the message quotes are what tells them apart, and a second code
	// would be a label for a fact they already carry.
	#compile(blueprint: Blueprint, groups?: readonly ArtifactGroup[]): Plan {
		const compiler = new Compiler()
		try {
			const result = compiler.compile(blueprint, groups)
			if (result.plan !== undefined && result.questions.length === 0) {
				return result.plan
			}
			throw new ScaffoldError(
				'BLOCKED',
				result.questions.map((question) => `${question.field}: ${question.message}`).join(' '),
				{ questions: result.questions.length },
			)
		} finally {
			compiler.destroy()
		}
	}

	// Compile a blueprint and compare its plan to what the target holds,
	// through the vendored host a write would draw on.
	//
	// The materializer owns the comparison because it is the only one that can
	// make it: the pure compile claims presence alone, so it reads a canon file a
	// consumer has edited as aligned and a vendored directory as one missing path
	// no write could ever satisfy. Hydrating first states the bytes and expands
	// the directory into the files the host actually stores, which is the same
	// derivation the repair that follows is held to.
	//
	// The compiler answers the refused case alone. A blueprint the gate closed
	// carries no plan, so there is nothing to hydrate and nothing to say about the
	// target; the audit carries the questions instead.
	#survey(
		materializer: MaterializerInterface,
		blueprint: Blueprint,
		target: string,
		groups?: readonly ArtifactGroup[],
	): readonly [audit: Audit, plan: Plan | undefined] {
		const compiler = new Compiler()
		try {
			const result = compiler.compile(blueprint, groups)
			if (result.plan === undefined) return [compiler.audit(blueprint, {}, groups), undefined]
			// The materializer answers for the target and the gate answers for the
			// blueprint, so an advisory the gate raised rides the comparison rather
			// than being dropped between them. It is non-blocking, so it changes no
			// exit code and never makes an aligned target drift.
			const measured = materializer.audit(result.plan, target)
			return [{ ...measured, questions: [...measured.questions, ...result.questions] }, result.plan]
		} finally {
			compiler.destroy()
		}
	}

	// The blueprint a target describes about itself: manifest identity and fleet
	// packages, environment directories, and exact structural files. Vendors stay
	// unknown because their birth-owned script is not a declaration of its list.
	// A live service's project does not wait on that list: each directory beneath
	// `tests/services` whose exact-case tree holds a test file outside any
	// `node_modules` or `.git` directory names one service, the population its
	// include collects. The study project follows the exact-case test files beneath
	// `tests/studies` outside those directories, for the same reason.
	#derive(target: string): Blueprint {
		const manifest = this.#manifest(target)
		const declared = manifestToName(manifest)
		if (declared === undefined) {
			throw new ScaffoldError('TARGET', `The manifest at ${target} declares no package name.`, {
				target,
			})
		}
		const tests = resolveContainedPath(target, 'tests')
		const guides = resolveContainedPath(target, GUIDES_TEST_PATH)
		const integration = resolveContainedPath(target, INTEGRATION_TEST_PATH)
		const conformance = resolveContainedPath(target, CONFORMANCE_TEST_PATH)
		const tree = resolveContainedPath(target, TREE_TEST_PATH)
		const global = resolveContainedPath(target, GLOBAL_SETUP_PATH)
		const isolation = resolveContainedPath(target, ISOLATION_SETUP_PATH)
		const journey = resolveContainedPath(target, JOURNEY_CONFIG_PATH)
		const browserEntry = resolveContainedPath(target, 'app/browser/main.ts')
		const skills = resolveContainedPath(target, SKILLS_CONFIG_PATH)
		const files = tests === undefined ? [] : listFiles(tests)
		const studies = files.some((path) => {
			if (tests === undefined || !path.startsWith('studies/') || !path.endsWith('.test.ts')) {
				return false
			}
			// Vitest's default exclude collects nothing beneath these directories.
			if (path.split('/').some((segment) => segment === 'node_modules' || segment === '.git')) {
				return false
			}
			const study = resolveContainedPath(tests, path)
			return study !== undefined && isExactCaseFile(study)
		})
		const services = [
			...new Set(
				files.flatMap((path): readonly string[] => {
					const segments = path.split('/')
					const [root, service] = segments
					if (
						tests === undefined ||
						root !== 'services' ||
						service === undefined ||
						segments.length < 3 ||
						!path.endsWith('.test.ts') ||
						// Vitest's default exclude collects nothing beneath these directories.
						segments.some((segment) => segment === 'node_modules' || segment === '.git')
					) {
						return []
					}
					const proof = resolveContainedPath(tests, path)
					return proof !== undefined && isExactCaseFile(proof) ? [service] : []
				}),
			),
		].sort()
		const setup = new Set<SetupRuntime>(
			files.flatMap((path): readonly SetupRuntime[] => {
				if (
					tests === undefined ||
					path.includes('/') ||
					!path.startsWith('setup') ||
					!path.endsWith('.test.ts')
				) {
					return []
				}
				const proof = resolveContainedPath(tests, path)
				return proof !== undefined && isExactCaseFile(proof)
					? [path === 'setupBrowser.test.ts' || path === 'setupStyles.test.ts' ? 'browser' : 'node']
					: []
			}),
		)
		return createBlueprint(declared.slice(declared.lastIndexOf('/') + 1), {
			...targetToFacts(target),
			extensions: targetToExtensions(target),
			src: targetToEnvironments(target, 'src'),
			app: targetToEnvironments(target, 'app'),
			dependencies: manifestToDependencies(manifest).runtime,
			bin: targetToModules(target),
			setup: [...setup],
			guides: guides !== undefined && isExactCaseFile(guides),
			integration: integration !== undefined && isExactCaseFile(integration),
			conformance: conformance !== undefined && isExactCaseFile(conformance),
			tree: tree !== undefined && isExactCaseFile(tree),
			services,
			studies,
			global: global !== undefined && isExactCaseFile(global),
			isolation: isolation !== undefined && isExactCaseFile(isolation),
			journey: journey !== undefined && isExactCaseFile(journey),
			base: browserEntry !== undefined && isExactCaseFile(browserEntry),
			skills: skills !== undefined && isExactCaseFile(skills),
		})
	}

	// Report either side of the planned-project invariant. Audit carries the
	// advisory; writing verbs turn it into the hard boundary that keeps a
	// birth-owned manifest from disagreeing with content-owned configuration.
	//
	// The subject is the manifest a write would leave, not the one on disk: a
	// script region this package writes itself is not something to ask the
	// maintainer to paste. Where the region is refused the projection is the
	// disk text, so a customized chain still raises the advisory it always did.
	// A writing verb also lands the planned `test` chain over a generated
	// predecessor, so its projection carries that chain. Audit keeps the chain on
	// disk, because until a write lands it the gate still skips the project and
	// no other question reports that.
	//
	// The remedy sentence reads the disk text instead, because it states what the
	// developer's own manifest holds. Deciding it from the projection reported a
	// script the projection itself had supplied as one the manifest already
	// declared, which contradicted the `scripts` question raised beside it.
	#projectQuestion(
		target: string,
		blueprint: Blueprint,
		writing = false,
	): TargetQuestion | undefined {
		const text = this.#manifest(target)
		const writable = writing
			? manifestToWritableScripts(text, blueprint)
			: blueprintToWritableScripts(blueprint)
		const manifest = replaceManifestScripts(text, writable) ?? text
		const planned = new Set(blueprintToProjects(blueprint))
		const parsed = parseJSON(manifest)
		const scripts = isRecord(parsed) && isRecord(parsed.scripts) ? parsed.scripts : {}
		const publishes = !isRecord(parsed) || parsed.private !== true
		const gates = publishes ? ['test', 'prepublishOnly'] : ['test']
		const gateNames = gates.join(' or ')
		const readings = Object.values(scripts)
			.filter((script): script is string => isString(script) && script.includes('vitest'))
			.map((script) => scriptToInvocations(script))
		const unresolved = readings.some((invocations) => invocations === undefined)
		const absent = new Set(
			readings
				.flatMap((invocations) => invocations?.projects ?? [])
				.filter((project) => !planned.has(project)),
		)
		const projects = [...absent].sort()
		if (unresolved) {
			return {
				field: 'projects',
				message: `The manifest at ${target} contains a Vitest project expression that cannot be resolved statically.${projects.length === 0 ? '' : ` It also names projects the planned vite.config.ts does not register: ${projects.join(', ')}.`} ${writing ? 'The configs group is blocked. Replace the expression with a literal --project value before selecting configs, or exclude configs from --groups.' : 'Replace it with a literal --project value before relying on the planned configuration.'}`,
				blocking: false,
				groups: ['configs'],
			}
		}
		if (projects.length > 0) {
			return {
				field: 'projects',
				message: writing
					? `The configs group is blocked because the manifest at ${target} names ${projects.length === 1 ? 'a Vitest project' : 'Vitest projects'} the planned vite.config.ts does not register: ${projects.join(', ')}. Remove the ${projects.length === 1 ? 'script that names it' : 'scripts that name them'} before selecting configs, or exclude configs from --groups.`
					: `The manifest at ${target} names ${projects.length === 1 ? 'a Vitest project' : 'Vitest projects'} the planned configuration does not register: ${projects.join(', ')}. Add ${projects.length === 1 ? 'the project' : 'each project'} to vite.config.ts or remove the ${projects.length === 1 ? 'script that names it' : 'scripts that name them'}.`,
				blocking: false,
				groups: ['configs'],
			}
		}
		if (!writing) {
			const paths = new Set(
				blueprintToConfigArtifacts(blueprint).map((artifact) =>
					resolveContainedPath(target, artifact.path),
				),
			)
			const configurations = Object.entries(scripts).flatMap(([name, script]) => {
				if (!name.startsWith('test:') || !isString(script) || !script.includes('vitest')) return []
				return (scriptToInvocations(script)?.configs ?? []).flatMap((config) => {
					const path = resolveContainedPath(target, config)
					return path !== undefined && (paths.has(path) || isExactCaseFile(path))
						? []
						: [`${name} --config ${config}`]
				})
			})
			if (configurations.length > 0) {
				return {
					field: 'projects',
					message: `The manifest at ${target} names a Vitest configuration the plan does not emit and the target does not hold: ${configurations.join(', ')}. Add the configuration, or remove the script that names it and its invocation from the test chain.`,
					blocking: false,
					groups: ['configs'],
				}
			}
		}
		const expected = blueprintToScripts(blueprint)
		// A later project of one name replaces an earlier line for it, at the earlier position.
		const expectedLines = new Map(
			Object.entries(expected).flatMap(([name, script]) => {
				if (!name.startsWith('test:')) return []
				return (scriptToInvocations(script)?.projects ?? []).flatMap(
					(project): ReadonlyArray<readonly [string, string]> => {
						const direct = `test:${project}`
						const command = expected[direct]
						return project === 'probe' ||
							project === 'studies' ||
							(publishes && project.startsWith('app:')) ||
							command === undefined
							? []
							: [[project, `"${direct}": ${JSON.stringify(command)},`]]
					},
				)
			}),
		)

		const faces = new Set([
			...blueprint.app.map((environment) => `app:${environment}`),
			...blueprintToSheets(blueprint).map((name) => `src:${name}`),
			...blueprintToFaces(blueprint).flatMap(({ name, axes }) =>
				axes.map((axis) => `${axis}:${name}`),
			),
		])
		const wrappers = new Map(
			blueprintToConfigArtifacts(blueprint).flatMap(
				(artifact): ReadonlyArray<readonly [string, string]> => {
					if (artifact.path === JOURNEY_CONFIG_PATH) return [[artifact.path, 'journey']]
					const match = /^configs\/(src|app)\/vite\.([^.]+)\.config\.ts$/u.exec(artifact.path)
					const project = match === null ? undefined : `${match[1]}:${match[2]}`
					return project !== undefined && faces.has(project) ? [[artifact.path, project]] : []
				},
			),
		)
		const chains = new Map(
			gates.map((gate) => [gate, collectScriptChain(gate, scripts, wrappers)] as const),
		)
		const reachable = new Set([...chains.values()].flatMap((chain) => [...chain.projects]))
		const unreadable = new Set([...chains.values()].flatMap((chain) => [...chain.unreadable]))
		if (unreadable.size > 0) {
			return {
				field: 'projects',
				message: `The manifest at ${target} contains a ${gateNames} chain that cannot be resolved statically. ${writing ? 'The configs group is blocked. Replace it with literal npm run script names before selecting configs, or exclude configs from --groups.' : 'Replace it with literal npm run script names before relying on the planned configuration.'}`,
				blocking: false,
				groups: ['configs'],
			}
		}
		const missing = [...expectedLines]
			.filter(([project]) => !reachable.has(project))
			.sort(([left], [right]) => left.localeCompare(right))
		const ungated = missing.filter(([project]) => isString(scripts[`test:${project}`]))
		if (ungated.length === 0) {
			if (publishes && !writing) {
				const helpers = [
					...new Set([
						...[...chains.values()].flatMap((chain) =>
							[...chain.visited].filter((name) => /^test:(app|journey)(:|$)/u.test(name)),
						),
						...[...reachable]
							.filter((project) => /^(app|journey)(:|$)/u.test(project))
							.map((project) => `test:${project}`),
					]),
				].sort()
				if (helpers.length > 0) {
					const invocations = [
						...new Map([...chains.values()].flatMap((chain) => [...chain.readings])),
					]
						.filter(([, reading]) =>
							reading.projects.some((project) => /^(app|journey)(:|$)/u.test(project)),
						)
						.map(([name]) => `${name}: ${scripts[name]}`)
					return {
						field: 'projects',
						message: `The publishing manifest at ${target} reaches application or journey suites from ${gateNames}: ${helpers.join(', ')}.${invocations.length > 0 ? ` Reached invocations: ${invocations.join('; ')}.` : ''} Remove their invocations from the gate chains and run them on demand.`,
						blocking: false,
						groups: ['configs'],
					}
				}
			}
			if (
				!publishes &&
				!writing &&
				expected['test:journey'] !== undefined &&
				!chains.get('test')?.visited.has('test:journey')
			) {
				return {
					field: 'projects',
					message: `The manifest at ${target} does not invoke npm run test:journey from its test chain. Add npm run test:journey after the vitest run step that selects the application projects.`,
					blocking: false,
					groups: ['configs'],
				}
			}
			return undefined
		}
		const names = ungated.map(([project]) => project)
		const disk = parseJSON(text)
		const written = isRecord(disk) && isRecord(disk.scripts) ? disk.scripts : {}
		const direct = names.map((project) => `test:${project}`)
		// Over a writable predecessor chain a write closes the gap itself, so the
		// remedy names that write rather than asking for a hand edit it replaces.
		const rewrites = writing
			? []
			: manifestToWritableScripts(text, blueprint)
					.filter(({ name }) => name === 'test' || name === 'test:src')
					.map(({ name }) => name)
		const rewritable =
			rewrites.length > 0 && this.#projectQuestion(target, blueprint, true) === undefined
		// A gate that already runs the aggregate the plan names the project in is missing one
		// `--project` value there, so the remedy names that step rather than a second gate.
		const visited = new Set([...chains.values()].flatMap((chain) => [...chain.visited]))
		const aggregated = names.flatMap((project) => {
			const owner = Object.entries(expected).find(
				([name, script]) =>
					name !== `test:${project}` &&
					visited.has(name) &&
					(scriptToInvocations(script)?.projects ?? []).includes(project),
			)?.[0]
			return owner === undefined ? [] : [{ project, owner }]
		})
		const unaggregated = direct.filter(
			(script) => !aggregated.some(({ project }) => script === `test:${project}`),
		)
		const declared = unaggregated.filter((script) => isString(written[script]))
		const undeclared = unaggregated.filter((script) => !isString(written[script]))
		const remedies = rewritable
			? [
					`The ${rewrites.join(' and ')} ${rewrites.length === 1 ? 'chain runs' : 'chains run'} generated steps only, so repair and overwrite write the planned ${rewrites.length === 1 ? 'chain' : 'chains'} and every missing direct script.`,
				]
			: [
					...aggregated.map(
						({ project, owner }) =>
							`The ${gateNames} chain runs ${owner}, which does not pass --project ${project}: add --project ${project} to ${owner}, or invoke npm run test:${project} by name from the ${gateNames} chain.`,
					),
					declared.length === 0
						? ''
						: `${declared.join(', ')} ${declared.length === 1 ? 'is' : 'are'} already declared, so the gate is missing rather than the script: invoke ${declared.length === 1 ? 'it' : 'each of them'} by name from the ${gateNames} chain.`,
					undeclared.length === 0
						? ''
						: `${undeclared.join(', ')} ${undeclared.length === 1 ? 'is' : 'are'} not declared, so the script is missing as well as the gate: declare ${undeclared.length === 1 ? 'it' : 'each of them'} and invoke ${undeclared.length === 1 ? 'it' : 'each of them'} by name from the ${gateNames} chain.`,
				]
		return {
			field: 'projects',
			message: `${writing ? 'The configs group is blocked because the' : 'The'} manifest at ${target} does not reach ${names.length === 1 ? 'a Vitest project' : 'Vitest projects'} the planned configuration registers: ${names.join(', ')}. No chain from ${gateNames} invokes ${names.length === 1 ? 'it' : 'them'}. ${remedies.filter((remedy) => remedy !== '').join(' ')}${writing ? ' Exclude configs from --groups to write another group.' : ''}`,
			blocking: false,
			groups: ['configs'],
		}
	}

	// Report a planned application server barrel that no chain from `build` reaches. The
	// projection carries the writable predecessor chains, so a `build:app` chain a write
	// replaces raises nothing and only a package-owned chain that omits the step is reported.
	#barrelQuestion(target: string, blueprint: Blueprint): TargetQuestion | undefined {
		if (!matchesBarrel(blueprint)) return undefined
		const text = this.#manifest(target)
		const manifest =
			replaceManifestScripts(text, manifestToWritableScripts(text, blueprint)) ?? text
		const parsed = parseJSON(manifest)
		const scripts = isRecord(parsed) && isRecord(parsed.scripts) ? parsed.scripts : {}
		const chain = collectScriptChain('build', scripts, new Map())
		if (chain.visited.has('build:app:barrel')) return undefined
		if (chain.unreadable.size > 0) {
			return {
				field: 'scripts',
				message: `The manifest at ${target} declares a build chain the audit could not read literally, so it cannot confirm that npm run build reaches the planned script build:app:barrel. The unreadable scripts are ${[...chain.unreadable].sort().join(', ')}, because each command is not a literal sequence of npm run scripts. Replace each with literal npm run script names.`,
				blocking: false,
				groups: ['manifest'],
			}
		}
		return {
			field: 'scripts',
			message: `The manifest at ${target} does not reach the planned script build:app:barrel from build, so npm run build does not emit dist/app/server/index.js. Invoke npm run build:app:barrel from the build chain, after npm run build:app:server.`,
			blocking: false,
			groups: ['manifest'],
		}
	}

	// Report each planned `bin`, `files`, and `exports` entry the manifest lacks. Overwrite
	// inserts them in its offline half; repair leaves the manifest's entries alone.
	#entryQuestion(target: string, blueprint: Blueprint): TargetQuestion | undefined {
		const text = this.#manifest(target)
		const planned = blueprintToEntries(blueprint)
		const missing = manifestToEntries(text, planned)
		const lines = renderManifestEntries(missing)
		if (lines.length === 0) return undefined
		const single = lines.length === 1
		const refusals = describeEntryRefusal(text, missing)
		return {
			field: 'entries',
			message: `The manifest at ${target} does not declare ${single ? 'a planned entry' : 'planned entries'}: ${lines.join(', ')}. ${refusals.length > 0 ? `Overwrite cannot insert ${single ? 'it' : 'them'}, because ${refusals.join('; and ')}. Then run overwrite, or add ${single ? 'it' : 'each one'} to package.json by hand.` : `Run overwrite to insert ${single ? 'it' : 'each one'}, or add ${single ? 'it' : 'each one'} to package.json by hand.`}`,
			blocking: false,
			groups: ['manifest'],
		}
	}

	// Report a planned `src/bin` script that no chain from `check` or `build`
	// reaches. The projection carries the writable predecessor aggregates, so a `check:src` or
	// `build:src` a write replaces raises nothing and only a package-owned chain is reported.
	#chainQuestion(target: string, blueprint: Blueprint): TargetQuestion | undefined {
		const faces = blueprint.bin.length > 0 ? ['bin'] : []
		if (faces.length === 0) return undefined
		const text = this.#manifest(target)
		const manifest =
			replaceManifestScripts(text, manifestToWritableScripts(text, blueprint)) ?? text
		const parsed = parseJSON(manifest)
		const scripts = isRecord(parsed) && isRecord(parsed.scripts) ? parsed.scripts : {}
		const chains = new Map(
			['check', 'build'].map((gate) => [gate, collectScriptChain(gate, scripts, new Map())]),
		)
		const missing = [...chains].flatMap(([gate, chain]) => {
			return faces
				.map((face) => `${gate}:src:${face}`)
				.filter((name) => !chain.visited.has(name))
				.map((name) => ({ gate, name, unreadable: [...chain.unreadable] }))
		})
		if (missing.length === 0) return undefined
		const names = missing.map(({ name }) => name).join(', ')
		const unreadable = [...new Set(missing.flatMap((entry) => entry.unreadable))].sort()
		if (unreadable.length > 0) {
			return {
				field: 'scripts',
				message: `The manifest at ${target} declares a check or build chain the audit could not read literally, so it cannot confirm that the chain reaches the planned ${missing.length === 1 ? 'script' : 'scripts'} ${names}. The unreadable scripts are ${unreadable.join(', ')}, because each command is not a literal sequence of npm run scripts. Replace each with literal npm run script names.`,
				blocking: false,
				groups: ['manifest'],
			}
		}
		// An absent aggregate is never written, so its remedy names the script to add. A declared
		// aggregate the gate does not run is a second missing step, named beside the first.
		const planned = blueprintToScripts(blueprint)
		const remedies = [...chains].flatMap(([gate, reached]) => {
			const chain = `${gate}:src`
			const steps = missing
				.filter((entry) => entry.gate === gate)
				.map(({ name }) => `npm run ${name}`)
			if (steps.length === 0) return []
			if (!isString(scripts[chain])) {
				return [
					`The manifest declares no ${chain} script: add ${JSON.stringify(chain)}: ${JSON.stringify(planned[chain] ?? steps.join(' && '))} and invoke npm run ${chain} from the ${gate} chain.`,
				]
			}
			const inner = collectScriptChain(chain, scripts, new Map()).visited
			const lacking = steps.filter((step) => !inner.has(step.slice('npm run '.length)))
			if (reached.visited.has(chain)) {
				return [
					`The ${chain} chain runs steps the plan does not generate, so invoke ${lacking.join(' and ')} from it.`,
				]
			}
			return [
				lacking.length === 0
					? `The ${gate} chain does not run npm run ${chain}: invoke npm run ${chain} from the ${gate} chain.`
					: `The ${gate} chain does not run npm run ${chain}, and ${chain} does not run ${lacking.join(' or ')}: invoke ${lacking.join(' and ')} from the ${chain} chain, and npm run ${chain} from the ${gate} chain.`,
			]
		})
		return {
			field: 'scripts',
			message: `The manifest at ${target} does not reach the planned ${missing.length === 1 ? 'script' : 'scripts'} ${missing.map(({ gate, name }) => `${name} from ${gate}`).join(', ')}. ${remedies.join(' ')}`,
			blocking: false,
			groups: ['manifest'],
		}
	}

	// Note a planned executable beside `sideEffects: false`. The value is the package's, so the
	// note names the value a born manifest carries and no verb writes it.
	#effectQuestion(target: string, blueprint: Blueprint): TargetQuestion | undefined {
		if (!blueprint.bin.includes('main')) return undefined
		const parsed = parseJSON(this.#manifest(target))
		if (!isRecord(parsed) || parsed.sideEffects !== false) return undefined
		const born = parseJSON(blueprintToManifest(blueprint))
		const planned =
			isRecord(born) && isArray(born.sideEffects)
				? born.sideEffects
				: [`./${BIN_ENTRY_PATH}`, `./${BIN_OUTPUT_PATH}`]
		return {
			field: 'sideEffects',
			message: `The manifest at ${target} declares "sideEffects": false, and the plan builds the executable ${BIN_ENTRY_PATH}. A bundler that reads that value may drop the imports the executable runs only for their side effects; "sideEffects": ${JSON.stringify(planned)} keeps them. Scaffold leaves the value to the package.`,
			blocking: false,
			groups: ['manifest'],
		}
	}

	// Report absent and differing writable scripts separately. Audit owns this
	// advisory. Writing verbs reach the manifest region writer, which appends an
	// absent script, upgrades an accepted predecessor, and retains a differing
	// string value.
	#scriptQuestion(target: string, blueprint: Blueprint): TargetQuestion | undefined {
		const text = this.#manifest(target)
		const writable = blueprintToWritableScripts(blueprint)
		const parsed = parseJSON(text)
		const scripts = isRecord(parsed) && isRecord(parsed.scripts) ? parsed.scripts : {}
		const missing = writable.filter((script) => !Object.hasOwn(scripts, script.name))
		const differing = writable.filter((script) => {
			const value: unknown = scripts[script.name]
			return isString(value) && value !== script.command && !script.accepted.includes(value)
		})
		if (missing.length === 0 && differing.length === 0) return undefined
		const missingNames = missing.map((script) => script.name)
		const missingLines = missing.map(
			(script) => `${JSON.stringify(script.name)}: ${JSON.stringify(script.command)},`,
		)
		const differingNames = differing.map((script) => script.name)
		const differingLines = differing.map((script) => {
			const value: unknown = scripts[script.name]
			return `${JSON.stringify(script.name)} declares ${JSON.stringify(value)}; planned ${JSON.stringify(script.command)}.`
		})
		const missingMessage =
			missing.length === 0
				? ''
				: `The manifest at ${target} does not declare ${missingNames.length === 1 ? 'a planned script' : 'planned scripts'}: ${missingNames.join(', ')}. Add ${missingLines.length === 1 ? 'this exact script line' : 'these exact script lines'} to package.json: ${missingLines.join(' ')}`
		const differingMessage =
			differing.length === 0
				? ''
				: `The manifest at ${target} declares ${differingNames.length === 1 ? 'a planned script' : 'planned scripts'} with ${differingNames.length === 1 ? 'a differing value' : 'differing values'}: ${differingNames.join(', ')}. Keep ${differingNames.length === 1 ? 'the declared value' : 'each declared value'} unchanged or replace ${differingNames.length === 1 ? 'it' : 'them'} with the planned ${differingNames.length === 1 ? 'value' : 'values'}: ${differingLines.join(' ')}`
		return {
			field: 'scripts',
			message: [missingMessage, differingMessage].filter((message) => message !== '').join(' '),
			blocking: false,
			groups: ['manifest'],
		}
	}

	// Compare planned tooling membership here. Registry release evidence owns
	// fleet range equality and foreign supported-major drift, so this question
	// reports only rows the target omitted or malformed sections it cannot read.
	#dependencyQuestion(
		target: string,
		blueprint: Blueprint,
		writing = false,
		declaring = false,
	): TargetQuestion | undefined {
		const parsed = parseJSON(this.#manifest(target))
		if (!isRecord(parsed)) return undefined
		const dependencies = isRecord(parsed.dependencies) ? parsed.dependencies : {}
		const development = isRecord(parsed.devDependencies) ? parsed.devDependencies : {}
		const missing = Object.entries(blueprintToDevDependencies(blueprint))
			.filter(([name]) => !Object.hasOwn(dependencies, name) && !Object.hasOwn(development, name))
			.sort(([left], [right]) => left.localeCompare(right))
		const names = missing.map(([name]) => name)
		// Overwrite declares each missing package into devDependencies whatever
		// --groups selects, so a map it cannot declare into refuses every selection
		// before the first write rather than after the configuration naming it lands.
		if (declaring && missing.length > 0) {
			const planned = `${names.length === 1 ? 'the planned dependency' : 'the planned dependencies'} ${names.join(', ')}`
			if (parsed.devDependencies !== undefined && !isRecord(parsed.devDependencies)) {
				return {
					field: 'dependencies',
					message: `The manifest at ${target} declares devDependencies as a value that is not an object, so overwrite cannot declare ${planned} in it. Replace it with an object in package.json before running overwrite.`,
					blocking: true,
					groups: ['configs', 'tests'],
				}
			}
			const entries = Object.entries(development)
				.filter(([, value]) => !isString(value))
				.map(([name]) => JSON.stringify(name))
			if (entries.length > 0) {
				const single = entries.length === 1
				return {
					field: 'dependencies',
					message: `The manifest at ${target} declares the devDependencies ${single ? 'entry' : 'entries'} ${entries.join(', ')} as ${single ? 'a value that is not a version string' : 'values that are not version strings'}, so overwrite cannot declare ${planned} beside ${single ? 'it' : 'them'}. Replace ${single ? 'it with a version range' : 'them with version ranges'} in package.json before running overwrite.`,
					blocking: true,
					groups: ['configs', 'tests'],
				}
			}
		}
		const malformed = ['dependencies', 'devDependencies'].filter(
			(section) => parsed[section] !== undefined && !isRecord(parsed[section]),
		)
		if (malformed.length > 0) {
			return {
				field: 'dependencies',
				message: `The manifest at ${target} declares ${malformed.join(' and ')} as ${malformed.length === 1 ? 'a value' : 'values'} that ${malformed.length === 1 ? 'is' : 'are'} not ${malformed.length === 1 ? 'an object' : 'objects'}. ${writing ? `The configs and tests groups are blocked. Replace ${malformed.length === 1 ? 'it' : 'them'} with ${malformed.length === 1 ? 'an object' : 'objects'} before selecting configs or tests, or exclude those groups from --groups.` : `Replace ${malformed.length === 1 ? 'it' : 'them'} with ${malformed.length === 1 ? 'an object' : 'objects'} before relying on the planned dependency set.`}`,
				blocking: false,
				groups: ['configs', 'tests'],
			}
		}
		// Overwrite declares each missing package in devDependencies, creating that map
		// when the manifest lacks it; repair never edits a dependency map.
		if (missing.length === 0 || declaring) return undefined
		const lines = missing.map(
			([name, range]) => `${JSON.stringify(name)}: ${JSON.stringify(range)},`,
		)
		return {
			field: 'dependencies',
			message: `The manifest at ${target} does not declare ${names.length === 1 ? 'a planned dependency' : 'planned dependencies'}: ${names.join(', ')}. ${writing ? 'The configs and tests groups are blocked. Add' : 'Add'} ${lines.length === 1 ? 'this exact dependency line' : 'these exact dependency lines'} to dependencies or devDependencies in package.json: ${lines.join(' ')}${writing ? ' Add the dependency before selecting configs or tests, or exclude those groups from --groups.' : ''}`,
			blocking: false,
			groups: ['configs', 'tests'],
		}
	}

	// Report a setup surface no proof covers. The reading is the target's own
	// tests directory rather than the plan, because scaffold writes no setup
	// proof: `.claude/rules/tests.md` fixes that proof's subject as the behavior
	// a workspace's own helpers export, and no generated file can assert that.
	//
	// A module counts as filled when its text differs from the seed this blueprint
	// plans at that same path, with both sides read trimmed. The seeds differ by
	// path: `tests/setup.ts` is seeded with the empty string, and
	// `tests/setupGlobal.ts` is seeded with a `setup` function body. So emptiness
	// alone would raise the question against a workspace scaffold had
	// materialized, and the planned seed is what the text is held to instead. It
	// stays a text comparison because `typescript` is a development dependency
	// here, so `src/` cannot parse a module to count what it exports, and scanning
	// the text for the keyword would be a second source-language analyzer that is
	// wrong about comments and strings.
	//
	// Coverage is read per module: `tests/<name>.ts` is covered by
	// `tests/<name>.test.ts` and by nothing else, which is the pairing the vendored
	// policy proof resolves through `stemToPolicyCandidates`. Keying the silence on
	// the presence of any setup proof instead would retire the question on the
	// first proof a maintainer writes and leave every other module uncovered with
	// no further signal.
	//
	// A vendored or content-owned module is excluded because `repair` restores it,
	// so a question naming one would name nothing the maintainer owns.
	//
	// Audit alone raises this. A writing verb refuses an advisory whose next step
	// would replace planned configuration, and this one names nothing scaffold
	// plans, so refusing a repair over it would block a write on a gap no write
	// could close.
	#setupQuestion(target: string, blueprint: Blueprint): TargetQuestion | undefined {
		const tests = resolveContainedPath(target, 'tests')
		if (tests === undefined) return undefined
		const entries = listFiles(tests).filter((path) => !path.includes('/'))
		const proofs = new Set(entries.filter((path) => path.endsWith('.test.ts')))
		const seeds = new Map(
			blueprintToTestArtifacts(blueprint).map(({ path, content, ownership }) => [
				path,
				{ content: content.trim(), ownership },
			]),
		)
		const modules = entries
			.filter((path) => {
				if (!path.startsWith('setup') || !path.endsWith('.ts')) return false
				if (path.endsWith('.test.ts') || HOST_PATHS.includes(`tests/${path}`)) return false
				const seed = seeds.get(`tests/${path}`)
				if (seed?.ownership === 'content') return false
				if (proofs.has(`${path.slice(0, -'.ts'.length)}.test.ts`)) return false
				if (resolveContainedPath(tests, path) === undefined) return false
				const content = (readFileText(tests, path) ?? '').trim()
				return /^export /m.test(content) && content !== (seed?.content ?? '')
			})
			.sort()
		if (modules.length === 0) return undefined
		const single = modules.length === 1
		const named = modules.map((path) => `tests/${path}`).join(', ')
		const remedies = modules
			.map((path) => `tests/${path.slice(0, -'.ts'.length)}.test.ts`)
			.join(', ')
		const remedy = single
			? `Add ${remedies} to cover it.`
			: `Add ${remedies}, each covering the module of the same name.`
		return {
			field: 'setup',
			message: `The target at ${target} carries ${single ? 'a test setup module' : 'test setup modules'} that no proof covers: ${named}. ${remedy} The proof's subject is behavior only this workspace can assert, so scaffold does not write it.`,
			blocking: false,
			groups: ['tests'],
		}
	}

	// Report each planned birth-owned sheet test the target holds with a
	// root-relative import. Audit alone raises this, and the writing verbs report
	// it in their terminal audit: birth ownership never rewrites a present file, so
	// no write closes it and refusing one over it would block every write.
	#sheetQuestions(target: string, blueprint: Blueprint): readonly TargetQuestion[] {
		return blueprintToTestArtifacts(blueprint).flatMap((artifact) => {
			const path = resolveContainedPath(target, artifact.path)
			if (path === undefined || !isExactCaseFile(path)) return []
			const question = sheetTestToQuestion(artifact, readFileText(target, artifact.path) ?? '')
			return question === undefined ? [] : [question]
		})
	}

	// Collect the target questions in a fixed order so audit reports every
	// independent advisory and writing verbs refuse the ones a write would act on.
	#targetQuestions(
		target: string,
		blueprint: Blueprint,
		groups: readonly ArtifactGroup[] | undefined,
		writing = false,
		declaring = false,
	): readonly Question[] {
		const questions: TargetQuestion[] = []
		if (blueprint.showcase && blueprint.app.includes('browser')) {
			const manifest = this.#manifest(target)
			const parsed = parseJSON(manifest)
			const malformed = isRecord(parsed)
				? ['dependencies', 'devDependencies'].flatMap((section) => {
						const entries = parsed[section]
						return isRecord(entries)
							? Object.keys(SHOWCASE_DEV_DEPENDENCIES)
									.filter((name) => Object.hasOwn(entries, name) && !isString(entries[name]))
									.map((name) => `${section}.${name}`)
							: []
					})
				: []
			if (malformed.length > 0) {
				questions.push({
					field: 'dependencies',
					message: `The showcase declarations ${malformed.join(', ')} must hold version strings. Correct package.json before writing configuration or dependencies.`,
					blocking: true,
					groups: ['manifest'],
				})
			}
			const aligned = replaceManifestOverrides(manifest, blueprintToManifestOverrides(blueprint))
			const pins = manifestToWritableDependencies(manifest, blueprint)
			const stale = [...pins.runtime, ...pins.development].filter(
				({ name, range }) =>
					Object.hasOwn(SHOWCASE_DEV_DEPENDENCIES, name) &&
					SHOWCASE_DEV_DEPENDENCIES[name] !== range,
			)
			if (aligned === undefined || (!writing && (aligned !== manifest || stale.length > 0))) {
				questions.push({
					field: 'dependencies',
					message:
						aligned === undefined
							? 'The showcase npm override path is malformed or duplicated. Correct package.json before writing configuration or dependencies.'
							: `The showcase dependency contract has drifted. Run repair to apply ${JSON.stringify(SHOWCASE_DEV_DEPENDENCIES)} and ${JSON.stringify(blueprintToManifestOverrides(blueprint))}.`,
					blocking: true,
					groups: ['manifest'],
				})
			}
		}
		const browser = resolveContainedPath(target, 'app/browser')
		if (browser !== undefined && listFiles(browser).some((path) => path.endsWith('.vue'))) {
			questions.push({
				field: 'extensions',
				message:
					'Move Vue components from app/browser to app/vue before regenerating this workspace.',
				blocking: writing,
				groups: [],
			})
		}
		if (!writing) {
			const script = this.#scriptQuestion(target, blueprint)
			if (script !== undefined) questions.push(script)
		}
		const barrel = this.#barrelQuestion(target, blueprint)
		if (barrel !== undefined) questions.push(barrel)
		if (!writing) {
			const chain = this.#chainQuestion(target, blueprint)
			if (chain !== undefined) questions.push(chain)
			const entry = this.#entryQuestion(target, blueprint)
			if (entry !== undefined) questions.push(entry)
			const effect = this.#effectQuestion(target, blueprint)
			if (effect !== undefined) questions.push(effect)
		}
		const project = this.#projectQuestion(target, blueprint, writing)
		if (project !== undefined) questions.push(project)
		const dependency = this.#dependencyQuestion(target, blueprint, writing, declaring)
		if (dependency !== undefined) questions.push(dependency)
		if (!writing) {
			const setup = this.#setupQuestion(target, blueprint)
			if (setup !== undefined) questions.push(setup)
			questions.push(...this.#sheetQuestions(target, blueprint))
		}
		return questions
			.filter(
				(question) =>
					question.blocking ||
					groups === undefined ||
					question.groups.some((group) => groups.includes(group)),
			)
			.map(({ field, message, blocking, candidates }): Question => ({
				field,
				message,
				blocking,
				...(candidates === undefined ? {} : { candidates }),
			}))
	}

	// Append the audit-only target advisories to a measured filesystem audit.
	// Writing verbs use this after their manifest region attempt, so a retained
	// differing value remains visible after the writable siblings move.
	#appendQuestions(
		audit: Audit,
		target: string,
		blueprint: Blueprint,
		groups: readonly ArtifactGroup[] | undefined,
	): Audit {
		const questions = this.#targetQuestions(target, blueprint, groups)
		return questions.length === 0
			? audit
			: { ...audit, questions: [...audit.questions, ...questions] }
	}

	// Writing verbs refuse the project and dependency advisories because their
	// next step would replace planned configuration. The audit-only scripts
	// advisory does not enter this boundary; the manifest region writer owns it.
	// Overwrite passes `declaring`, because it declares a missing planned
	// dependency itself; repair never edits a dependency map, so it keeps refusing.
	// They refuse this package's own checkout before anything else, because the
	// vendored host is staged from it and a write from that host replaces its
	// canon with the staged copy.
	#assertTarget(
		target: string,
		blueprint: Blueprint,
		groups: readonly ArtifactGroup[] | undefined,
		declaring = false,
	): void {
		if (manifestToName(this.#manifest(target)) === PACKAGE_NAME) {
			throw new ScaffoldError(
				'TARGET',
				`The target at ${target} is the ${PACKAGE_NAME} package, whose canon the vendored host is staged from. Run repair and overwrite against a workspace that consumes it.`,
				{ target },
			)
		}
		const questions = this.#targetQuestions(target, blueprint, groups, true, declaring)
		if (questions.length === 0) return
		throw new ScaffoldError('TARGET', questions.map((question) => question.message).join(' '), {
			target,
		})
	}

	// A target's manifest text, which every reading verb needs before it can say
	// anything about the target at all.
	#manifest(target: string): string {
		const manifest = readFileText(target, 'package.json', MAX_MANIFEST_BYTES)
		if (manifest === undefined) {
			throw new ScaffoldError('TARGET', `The target at ${target} carries no readable manifest.`, {
				target,
			})
		}
		return manifest
	}

	// What git reports about the target's working tree. Deletion draws only on
	// what git tracks and refuses a tree carrying uncommitted work, so a target
	// that is not a repository has no recovery mechanism and is refused here.
	async #worktree(target: string): Promise<Worktree> {
		const tracked = await new GitQuery(target, ['ls-files', '-z']).read()
		const dirty = (
			await new GitQuery(target, ['status', '--porcelain=v1', '--untracked-files=all', '-z']).read()
		).map((record) => (record.length > 3 && record[2] === ' ' ? record.slice(3) : record))
		const state = { tracked, dirty }
		if (!isWorktree(state)) {
			throw new ScaffoldError('TARGET', `The git state at ${target} is not a readable inventory.`, {
				target,
				tracked: tracked.length,
				dirty: dirty.length,
			})
		}
		return state
	}

	// Name every surface baseline after a network read forced a floor.
	#reportBaselines(provenance: Provenance): void {
		const baselines: string[] = []
		if (provenance.versions !== undefined) {
			baselines.push(`versions=${provenance.versions}`)
		}
		if (provenance.guides !== undefined) baselines.push(`guides=${provenance.guides}`)
		if (provenance.host !== undefined) baselines.push(`host=${provenance.host}`)
		this.#warn(`Upstream fallback selected the distributed baseline: ${baselines.join(', ')}.`)
	}

	// The audit as a person reads it: every advisory first, then one row per path
	// that differs, then the summary. An aligned path is not listed, because a
	// report of everything that is fine is a report nobody reads.
	#present(audit: Audit): void {
		for (const question of audit.questions) this.#warn(`${question.field}: ${question.message}`)
		const rows = audit.findings
			.filter((finding) => finding.drift !== 'aligned')
			.map((finding) => [finding.path, finding.group, finding.drift])
		if (rows.length > 0) {
			const table = renderTable({
				columns: [{ label: 'path' }, { label: 'group' }, { label: 'drift' }],
				rows,
			})
			for (const line of table.split('\n')) this.#say(line)
		}
		this.#say(auditToSummary(audit))
	}

	// Report failed release reads and exact fleet drift beside the audit.
	#reportReleases(releases: readonly Release[]): void {
		for (const release of releases) {
			if (release.lookup !== 'found') {
				this.#warn(`${release.name}: ${release.note}`)
				continue
			}
			if (release.name.startsWith('@orkestrel/') && release.range !== `^${release.latest}`) {
				this.#warn(`${release.name}: ${release.range} differs from ^${release.latest}.`)
			}
		}
	}

	// Name each fleet package whose declared range the verb kept, and answer with the exit
	// the kept set earns.
	#keep(releases: readonly Release[]): number {
		const kept = filterUnpublished(releases)
		for (const { name, range } of kept) {
			this.#warn(
				`Kept the declared range ${range} for ${name}: the registry or the organization catalog names no release of it, so no range was written for it.`,
			)
		}
		return kept.length > 0 ? EXIT_DRIFT : EXIT_CLEAN
	}

	// Name each stale content path the verb replaced, beside the line-count
	// difference between the bytes it audited and the bytes its terminal audit
	// read back. Missing paths are creations and never enter this report.
	#reportReplacements(before: Audit, after: Audit): void {
		const terminal = new Map(after.findings.map((finding) => [finding.path, finding]))
		for (const finding of before.findings) {
			if (finding.drift !== 'stale') continue
			const current = terminal.get(finding.path)
			if (current?.drift !== 'aligned' || current.observed === undefined) continue
			const previousLines = Buffer.from(finding.observed, 'hex')
				.toString('utf8')
				.split(/\r\n|\n/u).length
			const currentLines = Buffer.from(current.observed, 'hex')
				.toString('utf8')
				.split(/\r\n|\n/u).length
			const delta = currentLines - previousLines
			if (delta === 0) {
				this.#say(`${finding.path} replaced (0-line delta).`)
				continue
			}
			const count = Math.abs(delta)
			this.#say(
				`${finding.path} replaced (${String(count)} line${count === 1 ? '' : 's'} ${delta > 0 ? 'added' : 'removed'}).`,
			)
		}
	}

	// The catalog outcome as a person reads it.
	#recount(result: CatalogResult): void {
		this.#say(resultToTally(result))
		if (result.membership !== undefined) {
			this.#say(
				`${String(result.membership.entries.length)} published, ${String(result.mirrors.filter((mirror) => mirror.lookup === 'found').length)} guide${result.mirrors.length === 1 ? '' : 's'} fetched, ${String(result.membership.dropped.length)} no longer listed.`,
			)
		}
		if (result.note !== undefined) this.#warn(result.note)
		for (const mirror of result.mirrors) {
			if (mirror.lookup !== 'found') this.#warn(`${mirror.name}: ${mirror.note}`)
		}
	}

	// The one machine-readable value a `--json` run emits.
	#report(value: unknown): void {
		this.#say(JSON.stringify(value))
	}

	// Report a refusal under the code it carries and answer with the code it
	// earned: a command line that was not a command is a usage error, and
	// everything else is a failed run.
	#refuse(error: unknown, json: boolean): number {
		const envelope = errorToEnvelope(error)
		if (json) this.#report(envelope)
		else this.#warn(`${envelope.error.code}: ${envelope.error.message}`)
		return isUsageError(error) ? EXIT_USAGE : EXIT_DRIFT
	}

	#say(line: string): void {
		this.#output(sanitizeLine(line))
	}

	#warn(line: string): void {
		this.#diagnostic(sanitizeLine(line))
	}
}
