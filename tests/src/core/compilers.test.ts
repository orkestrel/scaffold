import type { Axis, ContentArtifact, Environment, Question } from '@src/core'
import type { ScratchInterface } from '@orkestrel/test/server'
import type { PluginOption, UserConfig } from 'vite'
import { isRecord } from '@orkestrel/contract'
import { createGuide } from '@orkestrel/guide'
import { executeSync } from '@orkestrel/process/server'
import { requireValue } from '@orkestrel/test'
import { createScratch, destroyScratch } from '@orkestrel/test/server'
import { spawnSync } from 'node:child_process'
import vitestManifest from 'vitest/package.json' with { type: 'json' }
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, join, posix, resolve } from 'node:path'
import {
	artifactsToQuestions,
	blueprintToConfigArtifacts,
	blueprintToDevDependencies,
	blueprintToExports,
	blueprintToFaces,
	blueprintToGate,
	blueprintToDocumentArtifacts,
	blueprintToGuideArtifacts,
	blueprintToHostArtifacts,
	blueprintToEntries,
	blueprintToManifest,
	blueprintToManifestOverrides,
	blueprintToMachinery,
	blueprintToOrchestrationArtifacts,
	blueprintToOptimizedDependencies,
	blueprintToProjects,
	blueprintToQuestions,
	blueprintToRootTsconfig,
	blueprintToRootVite,
	blueprintToScripts,
	blueprintToSheets,
	blueprintToSourceArtifacts,
	blueprintToTestArtifacts,
	blueprintToToolchainHolds,
	blueprintToWritableScripts,
	ARTIFACT_TEMPLATES,
	BROWSE_DEV_DEPENDENCIES,
	CAPTURE_UPSTREAM,
	CONFIG_TEMPLATES,
	Compiler,
	createBlueprint,
	DEPENDENCY_NAME_PATTERN,
	dependenciesToQuestions,
	DISTRIBUTION_TEST_PATH,
	ENVIRONMENTS,
	FLOOR_RANGE_PATTERN,
	MAX_NAME_LENGTH,
	FRAMEWORK_MATRIX,
	HOST_PATHS,
	insertManifestDependencies,
	insertManifestEntries,
	insertManifestSection,
	INTEGRATION_TEST_PATH,
	isCanonPath,
	ISOLATION_SETUP_PATH,
	manifestToDependencies,
	MANIFEST_KEY_ORDER,
	ORKESTREL_RANGE_PATTERN,
	overridesToQuestions,
	planToArtifactFindings,
	projectsToBenches,
	RELEASE_PROOF_COMMAND,
	replaceManifestOverride,
	replaceManifestRanges,
	replaceManifestOverrides,
	replaceManifestScripts,
	srcToExports,
} from '@src/core'
import { loadConfigFromFile, mergeConfig } from 'vite'
import { createVitest } from 'vitest/node'
import {
	environmentBoundary,
	outputBoundary,
	resolveApplication,
	resolveCompiler,
} from '../../../configs/helpers.js'
import { mergeOverride, srcServer } from '../../../vite.config.js'
import {
	buildBlueprint,
	buildEmissionMatrix,
	labelBlueprint,
	listUndeclaredIdentifiers,
	listUnusedIdentifiers,
	listUnexportedImports,
	TREE_EMISSION_CASES,
	DISTRIBUTION_SELECTIONS,
	buildContentArtifact,
	buildDependency,
	buildLazyCase,
	buildManifestScript,
	buildMissingCase,
	buildOverride,
	buildPlan,
	buildSparse,
	buildTrailingHole,
	collectWrappers,
	COMMANDS_PROBE_TEXT,
	COMMANDS_ROUTE_TEXT,
	createClosableList,
	createObservedList,
	createProducer,
	ENTRY_AUTHORED_TEST,
	ENTRY_AUTHORED_VITE,
	ENTRY_FAILURE_TEST,
	ENTRY_FILES,
	ENTRY_FRESH_TEST,
	ENTRY_GUIDE,
	ENTRY_GUIDE_WRITTEN,
	ENTRY_INDEX,
	ENTRY_NAMELESS,
	ENTRY_OBSERVATION_PATH,
	ENTRY_OVERLAP,
	ENTRY_OVERLAP_WRITTEN,
	ENTRY_PATH,
	ENTRY_PITCH,
	ENTRY_README,
	ENTRY_REPORTED,
	ENTRY_RUN_TIMEOUT,
	ENTRY_SOURCE,
	ENTRY_START_TEST,
	ENTRY_UNCARRIED,
	ENTRY_UNDOCUMENTED,
	ENTRY_UNHANDLED_TEST,
	ENTRY_UNINDEXED,
	ENTRY_UNOWNED,
	INSERTION_MANIFEST,
	readLazily,
	refuseObject,
	refuseText,
	SCRIPT_MANIFEST,
	SCRIPT_PROOF,
	SCRIPT_REGION,
	SCRIPT_SECTION,
	TestHolder,
} from '../../setup.js'
import { collectPolicyDeclarations } from '../../setupPolicy.js'
import {
	buildEntryWorkspace,
	buildEnvironment,
	ensureTmpRoot,
	linkPackage,
	readStatements,
	runEntry,
	stageRootConfig,
	TEMPLATE_PROJECT_CONFIG,
} from '../../setupServer.js'

describe('replaceManifestOverrides generated defect regressions', () => {
	it('leaves unselected workspaces outside the showcase override policy', () => {
		for (const blueprint of [
			createBlueprint('desk', { app: ['browser'] }),
			createBlueprint('desk', { app: ['server'], showcase: true }),
		]) {
			expect(blueprintToManifestOverrides(blueprint)).toEqual({})
			expect(JSON.parse(blueprintToManifest(blueprint))).not.toHaveProperty('overrides')
			expect(blueprintToDevDependencies(blueprint)).not.toHaveProperty('vite-plugin-singlefile')
		}
	})

	it('edits only selected override paths and retains escaped aligned spellings', () => {
		const overrides = { 'vite-plugin-singlefile@2.3.3': { micromatch: 'npm:picomatch@2.3.2' } }
		const sibling = '"unrelated": { "nested": ["}\\"", {"overrides": 1}] }'
		for (const section of [
			'',
			'"overrides":{},',
			'"overrides":{"vite-plugin-singlefile@2.3.3":{}},',
			'"overrides":{"vite-plugin-singlefile@2.3.3":{"micromatch":"old","kept":"1"},"other":"2"},',
		]) {
			const original = `{${section}${sibling}}\n`
			const written = requireValue(replaceManifestOverrides(original, overrides))
			expect(written).toContain(sibling)
			expect(JSON.parse(written)).toMatchObject({ overrides })
			expect(written.includes('"kept":"1"},"other":"2"')).toBe(section.includes('kept'))
			expect(replaceManifestOverrides(written, overrides)).toBe(written)
		}
		const escaped =
			'{ "overrides": { "vite-plugin-singlefile@2.3.3": { "micro\\u006datch": "npm:picomatch@2.3.\\u0032" } } }'
		expect(replaceManifestOverrides(escaped, overrides)).toBe(escaped)
		expect(
			replaceManifestOverrides(escaped.replace('picomatch@2.3.', 'picomatch@1.3.'), overrides),
		).toBe(escaped.replace('"npm:picomatch@2.3.\\u0032"', '"npm:picomatch@2.3.2"'))
	})

	it('refuses malformed and duplicate selected override paths', () => {
		const overrides = { plugin: { child: '2' } }
		for (const manifest of [
			'{',
			'[]',
			'{"overrides":null}',
			'{"overrides":[]}',
			'{"overrides":"1"}',
			'{"overrides":{"plugin":"1"}}',
			'{"overrides":{"plugin":[]}}',
			'{"overrides":{"plugin":{"child":{}}}}',
			'{"overrides":{},"overrides":{}}',
			'{"overrides":{"plugin":{},"plugin":{}}}',
			'{"overrides":{"plugin":{"child":"1","ch\\u0069ld":"2"}}}',
		]) {
			expect(replaceManifestOverrides(manifest, overrides)).toBeUndefined()
		}
	})
	it('keeps the tested showcase dependency contract after extras composition', () => {
		for (const extensions of [[], [{ surface: 'browser', name: 'vue', axes: ['app'] }]] as const) {
			const blueprint = createBlueprint('display', {
				app: ['browser'],
				showcase: true,
				extensions,
				extras: [
					{ name: 'vite', range: '^6.0.0' },
					{ name: 'vite-plugin-singlefile', range: '^2.3.3' },
				],
			})
			expect(JSON.parse(blueprintToManifest(blueprint))).toMatchObject({
				devDependencies: { vite: '^8.4.6', 'vite-plugin-singlefile': '2.3.3' },
				overrides: { 'vite-plugin-singlefile@2.3.3': { micromatch: 'npm:picomatch@2.3.2' } },
			})
		}
	})
	it('excludes Node globals from every scoped browser configuration', () => {
		const scratch = createScratch({ prefix: 'scaffold-browser-isolation-' })
		try {
			for (const name of ['vite', 'vitest', '@vitest/browser-playwright'])
				linkPackage(scratch, name)
			// This fixture calls no Vue API; the ambient entry supplies only its configured type name.
			scratch.write('node_modules/vue/index.d.ts', 'export {}\n')
			const blueprint = createBlueprint('proof', {
				src: ['browser'],
				app: ['browser'],
				extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
			})
			// The fixture is the blueprint's template artifacts, and the scopes the case checks are among them.
			const templates = blueprintToConfigArtifacts(blueprint).filter(
				(candidate): candidate is ContentArtifact => candidate.origin === 'template',
			)
			expect(templates.map(({ path }) => path)).toEqual(
				expect.arrayContaining([
					'configs/src/tsconfig.browser.json',
					'configs/src/tsconfig.vue.json',
					'configs/app/tsconfig.browser.json',
					'configs/app/tsconfig.vue.json',
				]),
			)
			for (const artifact of templates) {
				scratch.write(artifact.path, artifact.content)
			}
			scratch.write('package.json', '{"type":"module"}')
			scratch.write(
				'tests/setupBrowser.ts',
				"import { cdp } from 'vitest/browser'\nexport const session: unknown = cdp()\n",
			)
			for (const axis of ['src', 'app']) {
				for (const face of ['browser', 'vue']) {
					const file = axis + '/' + face + '/helpers.ts'
					scratch.write(file, 'export const probeMode = document.title\n')
					const path = 'configs/' + axis + '/tsconfig.' + face + '.json'
					const run = spawnSync(
						process.execPath,
						[resolveCompiler(import.meta.url), '--noEmit', '-p', path],
						{ cwd: scratch.path, encoding: 'utf8', windowsHide: true },
					)
					expect({ path, status: run.status, output: run.stdout + run.stderr }).toEqual({
						path,
						status: 0,
						output: '',
					})
					scratch.write(file, 'export const probeMode = process.env.MODE\n')
					const refused = spawnSync(
						process.execPath,
						[resolveCompiler(import.meta.url), '--noEmit', '-p', path],
						{ cwd: scratch.path, encoding: 'utf8', windowsHide: true },
					)
					expect(refused.status).not.toBe(0)
					expect(refused.stdout).toContain("Cannot find name 'process'")
					scratch.write(file, 'export const probeMode = document.title\n')
				}
			}
		} finally {
			scratch.destroy()
		}
	}, 30_000)

	it('lists a generated distribution project without creating a staging directory', () => {
		const scratch = createScratch({ prefix: 'scaffold-distribution-collection-' })
		try {
			scratch.link('node_modules', resolve('node_modules'))
			const blueprint = createBlueprint('proof', { src: ['core'] })
			// The fixture is the blueprint's template artifacts, and the distribution project's files are
			// among them.
			const templates = [
				...blueprintToConfigArtifacts(blueprint),
				...blueprintToTestArtifacts(blueprint),
			].filter((candidate): candidate is ContentArtifact => candidate.origin === 'template')
			expect(templates.map(({ path }) => path)).toEqual(
				expect.arrayContaining([
					'vite.config.ts',
					'tests/distribution.test.ts',
					'tests/setupDistribution.ts',
				]),
			)
			for (const artifact of templates) scratch.write(artifact.path, artifact.content)
			scratch.write('package.json', blueprintToManifest(blueprint))
			scratch.write('configs/helpers.ts', readFileSync('configs/helpers.ts', 'utf8'))
			const temporary = scratch.ensure('temporary')
			const run = spawnSync(
				process.execPath,
				[
					resolve('node_modules/vitest/vitest.mjs'),
					'list',
					'--config',
					'vite.config.ts',
					'--project',
					'distribution',
					'--json=listing.json',
					'--staticParse=false',
				],
				{
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
					env: buildEnvironment({
						TEMP: temporary,
						TMP: temporary,
						TMPDIR: temporary,
						npm_config_registry: 'http://127.0.0.1:1/',
						npm_config_fetch_retries: '0',
					}),
				},
			)
			expect(scratch.names('temporary').filter((name) => name.startsWith('distribution-'))).toEqual(
				[],
			)
			expect(run.status, `${run.stdout}${run.stderr}`).toBe(0)
			expect(scratch.read('listing.json')).toContain(
				'packs one archive and installs it in isolation',
			)
			const execution = spawnSync(
				process.execPath,
				[
					resolve('node_modules/vitest/vitest.mjs'),
					'run',
					'--config',
					'vite.config.ts',
					'--project',
					'distribution',
					'-t',
					'classifies synthetic export mappings',
				],
				{
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
					env: buildEnvironment({
						TEMP: temporary,
						TMP: temporary,
						TMPDIR: temporary,
						npm_config_registry: 'http://127.0.0.1:1/',
						npm_config_fetch_retries: '0',
					}),
				},
			)
			expect(execution.status, `${execution.stdout}${execution.stderr}`).toBe(0)
			expect(execution.stdout).toBe('')
			expect(execution.stderr).toContain('1 passed')
			expect(scratch.names('temporary').filter((name) => name.startsWith('distribution-'))).toEqual(
				[],
			)
		} finally {
			scratch.destroy()
		}
	}, 30_000)
})

describe('blueprintToProjects', () => {
	it('loads a sheet project with styles setup only when the target owns the file', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-sheet-setup-' })
		try {
			stageRootConfig(createBlueprint('paper', { styles: true }), workspace, 'selected')
			workspace.write(
				'selected/sheet.config.ts',
				"import { sheetProject } from './vite.config.ts'\nexport default sheetProject('src:styles')\n",
			)
			const root = join(workspace.path, 'selected')
			const absent = await loadConfigFromFile(
				{ command: 'serve', mode: 'test' },
				join(root, 'sheet.config.ts'),
				root,
			)
			expect(absent?.config.test?.setupFiles).toEqual([
				'./tests/setup.ts',
				'./tests/setupBrowser.ts',
			])
			workspace.write('selected/tests/setupStyles.ts', 'export {}\n')
			const present = await loadConfigFromFile(
				{ command: 'serve', mode: 'test' },
				join(root, 'sheet.config.ts'),
				root,
			)
			expect(present?.config.test?.setupFiles).toEqual([
				'./tests/setup.ts',
				'./tests/setupBrowser.ts',
				'./tests/setupStyles.ts',
			])
		} finally {
			workspace.destroy()
		}
	})

	it('loads each service project with its own setup only where the target owns the file', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-service-setup-' })
		try {
			stageRootConfig(
				createBlueprint('desk', { src: ['core'], services: ['ollama', 'search'] }),
				workspace,
				'selected',
			)
			workspace.write(
				'selected/ollama.config.ts',
				"import { serviceOllama } from './vite.config.ts'\nexport default serviceOllama()\n",
			)
			workspace.write(
				'selected/search.config.ts',
				"import { serviceSearch } from './vite.config.ts'\nexport default serviceSearch()\n",
			)
			workspace.write('selected/tests/setupOllama.ts', 'export {}\n')
			// A file beside the module the search project reads, which no project names.
			workspace.write('selected/tests/setupSearch.test.ts', 'export {}\n')
			const root = join(workspace.path, 'selected')
			const [ollama, search] = await Promise.all(
				['ollama', 'search'].map((name) =>
					loadConfigFromFile(
						{ command: 'serve', mode: 'test' },
						join(root, `${name}.config.ts`),
						root,
					),
				),
			)
			expect(ollama?.config.test?.name).toEqual({ label: 'service:ollama', color: 'red' })
			expect(ollama?.config.test?.include).toEqual(['tests/services/ollama/**/*.test.ts'])
			expect(ollama?.config.test?.setupFiles).toEqual([
				'./tests/setup.ts',
				'./tests/setupServices.ts',
				'./tests/setupOllama.ts',
			])
			expect(search?.config.test?.name).toEqual({ label: 'service:search', color: 'red' })
			expect(search?.config.test?.include).toEqual(['tests/services/search/**/*.test.ts'])
			expect(search?.config.test?.setupFiles).toEqual([
				'./tests/setup.ts',
				'./tests/setupServices.ts',
			])
			for (const loaded of [ollama, search]) {
				expect(loaded?.config.test?.fileParallelism).toBe(false)
				expect(loaded?.config.test?.testTimeout).toBe(120_000)
				expect(loaded?.config.test?.hookTimeout).toBe(120_000)
				expect(loaded?.config.test?.sequence?.groupOrder).toBe(1)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('registers browser setup only when a browser setup proof is present', () => {
		for (const blueprint of [
			createBlueprint('paper', { styles: true }),
			createBlueprint('paper', { themes: true }),
			createBlueprint('paper', {
				styles: true,
				extensions: [{ surface: 'styles', name: 'print' }],
			}),
		]) {
			expect(blueprintToProjects(blueprint)).not.toContain('setup:browser')
			expect(blueprintToRootVite(blueprint)).not.toContain("label: 'setup:browser'")
			expect(blueprintToScripts(blueprint)).not.toHaveProperty('test:setup:browser')
			expect(blueprintToGate(blueprint)).not.toContain('test:setup:browser')
			expect(blueprintToScripts(blueprint).test).not.toContain('--project setup:browser')
			const authored = { ...blueprint, setup: ['browser'] as const }
			expect(blueprintToProjects(authored)).toContain('setup:browser')
			expect(blueprintToRootVite(authored)).toContain("label: 'setup:browser'")
			expect(blueprintToScripts(authored)['test:setup:browser']).toContain(
				'--project setup:browser',
			)
			expect(blueprintToGate(authored)).toContain('test:setup:browser')
			expect(blueprintToScripts(authored).test).toContain('--project setup:browser')
		}
	})

	it('lists only the root projects for a workspace without faces or setup proofs', () => {
		expect(blueprintToProjects(createBlueprint('desk'))).toStrictEqual([
			'policy',
			'config',
			'probe',
			'probe (bench)',
		])
		expect(blueprintToProjects(createBlueprint('desk', { src: ['core'] }))).toStrictEqual([
			'src:core',
			'policy',
			'config',
			'distribution',
			'probe',
			'probe (bench)',
		])
	})

	it('includes sheet wrappers, occupied Vue faces, and selected proof projects', () => {
		const blueprint = createBlueprint('desk', {
			src: ['core', 'browser', 'server'],
			app: ['core', 'browser', 'server'],
			styles: true,
			themes: true,
			bin: ['main'],
			setup: ['node', 'browser'],
			guides: true,
			skills: true,
			conformance: true,
			services: ['ollama', 'search'],
			studies: true,
			integration: true,
			showcase: true,
			journey: true,
			extensions: [
				{ surface: 'browser', name: 'vue', axes: ['src', 'app'] },
				{ surface: 'styles', name: 'print' },
			],
		})
		expect(blueprintToProjects(blueprint)).toStrictEqual([
			'src:styles',
			'src:print',
			'src:core',
			'src:browser',
			'src:server',
			'src:vue',
			'src:bin',
			'app:core',
			'app:browser',
			'app:vue',
			'app:server',
			'policy',
			'config',
			'setup',
			'setup:browser',
			'guides',
			'skills',
			'conformance',
			'service:ollama',
			'service:search',
			'studies',
			'distribution',
			'integration',
			'probe',
			'probe (bench)',
			'bench:browser',
		])
		const root = blueprintToRootVite(blueprint)
		expect(root).toContain("'./configs/src/vite.styles.config.ts'")
		expect(root).toContain("'./configs/src/vite.print.config.ts'")
		expect(root).not.toContain("name: { label: 'src:styles',")
		expect(root).not.toContain("name: { label: 'src:print',")
	})

	it('plans the studies project only with its fact, between service and distribution', () => {
		expect(blueprintToProjects(buildBlueprint())).toStrictEqual([
			'src:core',
			'policy',
			'config',
			'distribution',
			'probe',
			'probe (bench)',
		])
		expect(blueprintToProjects(buildBlueprint({ studies: true }))).toStrictEqual([
			'src:core',
			'policy',
			'config',
			'studies',
			'distribution',
			'probe',
			'probe (bench)',
		])
		expect(
			blueprintToProjects(buildBlueprint({ services: ['ollama'], studies: true })),
		).toStrictEqual([
			'src:core',
			'policy',
			'config',
			'service:ollama',
			'studies',
			'distribution',
			'probe',
			'probe (bench)',
		])
		expect(
			blueprintToProjects(buildBlueprint({ src: [], app: ['core'], studies: true })),
		).toContain('studies')
	})

	it('selects themes without browser setup and selects authored setup independently', () => {
		expect(blueprintToProjects(createBlueprint('desk', { themes: true }))).toStrictEqual([
			'src:themes',
			'policy',
			'config',
			'distribution',
			'probe',
			'probe (bench)',
			'bench:browser',
		])
		expect(blueprintToProjects(createBlueprint('desk', { setup: ['browser'] }))).toStrictEqual([
			'policy',
			'config',
			'setup:browser',
			'probe',
			'probe (bench)',
		])
		expect(blueprintToProjects(createBlueprint('desk', { global: true }))).toStrictEqual([
			'policy',
			'config',
			'setup',
			'probe',
			'probe (bench)',
		])
		expect(blueprintToProjects(createBlueprint('desk', { setup: ['node'] }))).toStrictEqual([
			'policy',
			'config',
			'setup',
			'probe',
			'probe (bench)',
		])
	})

	it('keeps application modes out of the root project set and excludes unoccupied faces', () => {
		const blueprint = createBlueprint('desk', {
			src: ['core'],
			app: ['browser'],
			showcase: true,
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
		})
		expect(blueprintToProjects(blueprint)).toStrictEqual([
			'src:core',
			'app:browser',
			'app:vue',
			'policy',
			'config',
			'distribution',
			'probe',
			'probe (bench)',
			'bench:browser',
		])
		expect(blueprintToProjects({ ...blueprint, showcase: false, journey: false })).toStrictEqual(
			blueprintToProjects(blueprint),
		)
	})
})

describe('blueprintToScripts application modes', () => {
	it('keeps publishing application and journey suites available on demand outside release gates', () => {
		const blueprint = createBlueprint('arrival', {
			src: ['core'],
			app: ['core', 'browser', 'server'],
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
		})
		const scripts = blueprintToScripts(blueprint)
		expect(JSON.parse(blueprintToManifest(blueprint))).not.toHaveProperty('private')
		expect(scripts.test).not.toMatch(
			/test:(app|journey)(:|\b)|--project app:|vite\.journey\.config/u,
		)
		expect(blueprintToGate(blueprint)).not.toContain('test:app')
		expect(scripts.prepublishOnly).toContain('npm test')
		expect(scripts.prepublishOnly).not.toMatch(/test:(app|journey)(:|\b)/u)
		expect(scripts['test:app']).toContain(
			'--project app:core --project app:browser --project app:server',
		)
		expect(scripts['test:app']).toContain('--project app:vue')
		expect(scripts['test:app:core']).toContain('--project app:core')
		expect(scripts['test:app:browser']).toContain('--project app:browser')
		expect(scripts['test:app:server']).toContain('--project app:server')
		expect(scripts['test:app:vue']).toContain('--project app:vue')
		expect(scripts['test:journey']).toContain('--config configs/app/vite.journey.config.ts')
		expect(scripts['test:journey:vue']).toContain('--mode vue')
		const sheets = { ...blueprint, src: [], styles: true }
		expect(JSON.parse(blueprintToManifest(sheets))).not.toHaveProperty('private')
		expect(blueprintToScripts(sheets).test).not.toMatch(
			/test:(app|journey)(:|\b)|--project app:|vite\.journey\.config/u,
		)
	})

	it('keeps private application and journey suites in the test chain', () => {
		const blueprint = createBlueprint('arrival', {
			app: ['browser'],
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
		})
		const scripts = blueprintToScripts(blueprint)
		expect(JSON.parse(blueprintToManifest(blueprint))).toHaveProperty('private', true)
		expect(blueprintToGate(blueprint).slice(0, 3)).toStrictEqual([
			'test:app',
			'test:journey',
			'test:journey:vue',
		])
		expect(scripts.test).toContain('--project app:browser --project app:vue')
		expect(scripts.test).toContain('npm run test:journey && npm run test:journey:vue')
		expect(scripts).not.toHaveProperty('prepublishOnly')
	})

	it('emits scripts, mode wrappers, and arrival proofs for each occupied application', () => {
		const blueprint = createBlueprint('arrival', {
			src: ['core', 'browser'],
			app: ['core', 'browser'],
			showcase: true,
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
		})
		const scripts = blueprintToScripts(blueprint)
		expect(scripts['build:showcase:vue']).toBe(
			'vite build --config configs/app/vite.showcase.config.ts --mode vue',
		)
		expect(scripts['showcase:vue']).toBe(
			'vite --config configs/app/vite.showcase.config.ts --mode vue',
		)
		expect(scripts['test:journey:vue']).toBe(
			'vitest run --config configs/app/vite.journey.config.ts --no-cache --mode vue',
		)
		expect(scripts.prepublishOnly).toContain(
			'npm run build && npm run build:showcase && npm run build:showcase:vue && npm test',
		)
		expect(Object.keys(scripts)).not.toContain('show')
		const root = blueprintToRootVite(blueprint)
		expect(root).toContain('const applications = {\n\tbrowser: appBrowser,\n\tvue: appVue,\n}')
		expect(root).toContain('resolveApplication(mode, applications)')
		expect(root).toContain('file.source = stampPage(hashShowcasePolicy(file.source))')
		expect(root).toContain("const output = 'showcase'")
		expect(root).toContain('emptyOutDir: false')
		expect(root.indexOf('viteSingleFile({')).toBeLessThan(root.indexOf('\n\t\t\tshowcaseStamp,'))
		const config = blueprintToConfigArtifacts(blueprint)
		expect(config.find(({ path }) => path.endsWith('vite.showcase.config.ts'))).toMatchObject({
			ownership: 'content',
			content: expect.stringContaining('defineConfig(({ mode }) => appShowcase(mode))'),
		})
		expect(config.find(({ path }) => path.endsWith('vite.journey.config.ts'))).toMatchObject({
			ownership: 'birth',
			content: expect.stringContaining(
				'project: (variant, override) => appJourney(variant, mode, override)',
			),
		})
		// Capture matches the final case by its full name, which joins the describe title and the case title.
		expect(config.find(({ path }) => path.endsWith('vite.journey.config.ts'))?.content).toContain(
			"\t\tfinal: 'journey closes the run',\n",
		)
		const proofs = blueprintToTestArtifacts(blueprint)
		for (const application of ['browser', 'vue']) {
			const proof = proofs.find(
				({ path }) => path === `tests/app/${application}/integration.test.ts`,
			)
			expect(proof).toMatchObject({ ownership: 'birth', environment: 'browser' })
			for (const family of ['Journey', 'Refusal', 'Matrix']) {
				expect(proof?.content).toContain(`proven.push('${family}')`)
			}
			expect(proof?.content).toContain("proven.push(...(CAPTURE ? ['Capture'] : []))")
			expect(proof?.content).toContain(
				'for (const { width, height } of VARIANTS.filter(({ name }) => name === VARIANT)) {',
			)
			expect(proof?.content).toContain('createPortfolio({')
			expect(proof?.content).toContain("expandCaptures(STATES, VARIANTS, () => 'pages')")
			expect(proof?.content).toContain('for (const variant of VARIANTS)')
			expect(proof?.content).toContain(`const STATES = ['${application}-arrival']`)
			expect(proof?.content).toContain(`own: ['app/${application}/**']`)
			expect(proof?.content).toContain(
				"\n\ndescribe('journey', () => {\n\tit('closes the run', FINAL, async (context) => {\n",
			)
			expect(proof?.content).toMatch(/\n\t\}\)\n\}\)\n$/u)
			for (const helper of [
				'collectCaptureCases(context.task.file)',
				'buildCaptureDestinations(cases, RULES, {',
				'buildCaptureRun({',
				'renderCaptureArtifact(RECORD, run)',
			]) {
				expect(proof?.content).toContain(helper)
			}
		}
		expect(proofs.find(({ path }) => path === 'tests/setupBrowser.ts')?.content).toContain(
			'export interface ProvidedContext extends CaptureProvided {}',
		)
		expect(
			proofs.find(({ path }) => path === 'tests/app/vue/integration.test.ts')?.content,
		).toContain('const app = createApp(App)')
		expect(readFileSync('.prettierignore', 'utf8').split(/\r\n|\n/u)).toContain('showcase/')
	})

	it('keeps source-only extensions out of the application modes', () => {
		const blueprint = createBlueprint('arrival', {
			src: ['browser'],
			app: ['browser'],
			showcase: true,
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['src'] }],
		})
		expect(blueprintToScripts(blueprint)).not.toHaveProperty('test:journey:vue')
		expect(blueprintToScripts(blueprint)).not.toHaveProperty('build:showcase:vue')
		expect(blueprintToRootVite(blueprint)).toContain(
			'const applications = {\n\tbrowser: appBrowser,\n}',
		)
		expect(blueprintToTestArtifacts(blueprint).map(({ path }) => path)).not.toContain(
			'tests/app/vue/integration.test.ts',
		)
	})

	it('seeds and registers the global setup proof even without a selected setup runtime', () => {
		const blueprint = createBlueprint('arrival', { src: ['core'], global: true, setup: [] })
		expect(
			blueprintToTestArtifacts(blueprint).find(({ path }) => path === 'tests/setupGlobal.test.ts'),
		).toMatchObject({
			ownership: 'birth',
			content: expect.stringContaining('expect(setup()).toBeUndefined()'),
		})
		expect(blueprintToGate(blueprint)).toContain('test:setup')
		expect(blueprintToScripts(blueprint).test).toMatch(/--project setup(?: |$)/u)
		expect(blueprintToRootVite(blueprint)).toContain('export function setup(')
		expect(
			blueprintToTestArtifacts(createBlueprint('arrival', { src: ['core'] })).map(
				({ path }) => path,
			),
		).not.toContain('tests/setupGlobal.test.ts')
	})
})
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

describe('blueprintToGate', () => {
	it('lists each proof a publishing workspace gates, in run order, and leaves its live services out', () => {
		const blueprint = buildBlueprint({
			setup: ['node', 'browser'],
			skills: true,
			guides: true,
			conformance: true,
			tree: true,
			integration: true,
			services: ['ollama'],
		})
		expect(blueprintToGate(blueprint)).toStrictEqual([
			'test:src',
			'test:policy',
			'test:config',
			'test:setup',
			'test:setup:browser',
			'test:skills',
			'test:guides',
			'test:conformance',
			'test:tree',
			'test:integration',
		])
	})

	it('lists the application, journey, and live-service proofs a private workspace gates', () => {
		const blueprint = createBlueprint('arrival', {
			app: ['browser'],
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
			services: ['ollama', 'search'],
		})
		expect(blueprintToGate(blueprint)).toStrictEqual([
			'test:app',
			'test:journey',
			'test:journey:vue',
			'test:policy',
			'test:config',
			'test:service:ollama',
			'test:service:search',
		])
	})

	it('lists the source aggregate for a workspace that compiles only an executable', () => {
		expect(blueprintToGate(buildBlueprint({ src: [], bin: ['main'] }))).toStrictEqual([
			'test:src',
			'test:policy',
			'test:config',
		])
	})

	it('runs each sheet build after the consolidated invocation rather than inside it', () => {
		const scripts = blueprintToScripts(createBlueprint('paper', { styles: true }))
		expect(scripts.test).toBe(
			'vitest run --config vite.config.ts --no-cache --project policy --project config && npm run test:src:styles',
		)
		expect(scripts['test:src']).toBe('npm run test:src:styles')
	})

	it('consolidates the gate into one invocation that selects what the gate scripts select', () => {
		const vitest = 'vitest run --config vite.config.ts --no-cache'
		const plain = /^vitest run --config vite\.config\.ts --no-cache(?: --project \S+)+$/u
		for (const blueprint of [
			buildBlueprint(),
			buildBlueprint({ src: ['core', 'server'], bin: ['main'], setup: ['node', 'browser'] }),
			buildBlueprint({
				skills: true,
				guides: true,
				conformance: true,
				tree: true,
				integration: true,
				services: ['ollama'],
			}),
			createBlueprint('arrival', {
				app: ['browser'],
				journey: true,
				extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
				services: ['ollama', 'search'],
			}),
			createBlueprint('paper', { styles: true, themes: true }),
		]) {
			const scripts = blueprintToScripts(blueprint)
			// A live service runs apart from the shared invocation because it needs its service ready.
			const reads = blueprintToGate(blueprint).flatMap((name) =>
				(scripts[name] ?? '').split(' && ').map((command) => ({
					name,
					command,
					shared: plain.test(command) && !name.startsWith('test:service:'),
				})),
			)
			const projects = reads.flatMap(({ command, shared }) =>
				shared ? [...command.matchAll(/--project (\S+)/gu)].map((match) => match[1]) : [],
			)
			const steps = reads.flatMap(({ name, command, shared }) =>
				shared ? [] : [command.startsWith('npm run ') ? command : `npm run ${name}`],
			)
			expect(projects.length).toBeGreaterThan(0)
			expect(new Set(projects).size).toBe(projects.length)
			expect(scripts.test).toBe(
				[`${vitest} ${projects.map((project) => `--project ${project}`).join(' ')}`, ...steps].join(
					' && ',
				),
			)
			expect(scripts.test).not.toBe(
				blueprintToGate(blueprint)
					.map((name) => `npm run ${name}`)
					.join(' && '),
			)
		}
	})
})

describe('blueprintToRootVite Vue face planning', () => {
	it('projects only occupied browser axes across every compiler', () => {
		for (const axes of [[], ['src'], ['app'], ['src', 'app']]) {
			const blueprint = createBlueprint('desk', {
				src: axes.includes('src') ? ['core', 'browser'] : ['core'],
				app: axes.includes('app') ? ['core', 'browser'] : ['core'],
				extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
			})
			expect(blueprintToFaces(blueprint)).toEqual(
				axes.length === 0 ? [] : [{ surface: 'browser', name: 'vue', axes }],
			)
			expect(blueprintToMachinery(blueprint).frameworks).toEqual(axes.length === 0 ? [] : ['vue'])
			expect(Object.hasOwn(blueprintToDevDependencies(blueprint), 'vue-tsc')).toBe(axes.length > 0)
			const scripts = blueprintToScripts(blueprint)
			expect(scripts.check?.startsWith('vue-tsc')).toBe(axes.includes('app'))
			expect(Object.hasOwn(blueprintToExports(blueprint), './vue')).toBe(axes.includes('src'))
			for (const axis of ['src', 'app']) {
				const occupied = axes.includes(axis)
				expect(blueprintToRootVite(blueprint).includes(`${axis}Vue`)).toBe(occupied)
				expect(blueprintToRootTsconfig(blueprint).includes(`@${axis}/vue`)).toBe(occupied)
				expect(Object.hasOwn(scripts, `check:${axis}:vue`)).toBe(occupied)
				expect(
					blueprintToWritableScripts(blueprint).some(({ name }) => name === `check:${axis}:vue`),
				).toBe(occupied)
				expect(
					blueprintToConfigArtifacts(blueprint).some(
						({ path }) => path === `configs/${axis}/vite.vue.config.ts`,
					),
				).toBe(occupied)
				expect(
					blueprintToSourceArtifacts(blueprint).some(({ path }) => path === `${axis}/vue/index.ts`),
				).toBe(occupied)
				expect(
					blueprintToTestArtifacts(blueprint).some(
						({ path }) => path === `tests/${axis}/vue/index.test.ts`,
					),
				).toBe(occupied)
			}
		}
	})

	it('names the framework suffixes and refused packages in its recipe', () => {
		expect(FRAMEWORK_MATRIX.vue).toMatchObject({
			plugin: '@vitejs/plugin-vue',
			checker: 'vue-tsc',
			suffixes: ['vue'],
			refused: ['vue', '@vue/'],
		})
		expect(FRAMEWORK_MATRIX.vue).not.toHaveProperty('sources')
		expect(FRAMEWORK_MATRIX.vue).not.toHaveProperty('packages')
	})
	it('seeds an empty application extension barrel and keeps the published barrel', () => {
		const sources = blueprintToSourceArtifacts(
			createBlueprint('faces', {
				src: ['browser'],
				app: ['browser'],
				extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
			}),
		)
		expect(sources.find(({ path }) => path === 'app/vue/index.ts')?.content).toBe('')
		expect(sources.find(({ path }) => path === 'src/vue/index.ts')?.content).toBe(
			'// TODO: [Feature] Export the browser extension API.\n',
		)
	})
	it('blocks repeated extensions on the same surface', () => {
		const questions = blueprintToQuestions(
			createBlueprint('faces', {
				src: ['browser'],
				styles: true,
				extensions: [
					{ surface: 'browser', name: 'vue', axes: ['src'] },
					{ surface: 'browser', name: 'vue', axes: ['src'] },
					{ surface: 'styles', name: 'print' },
					{ surface: 'styles', name: 'print' },
				],
			}),
		)
		expect(questions).toEqual([
			{
				field: 'extensions',
				message: 'browser:vue is declared more than once on extensions.',
				blocking: true,
			},
			{
				field: 'extensions',
				message: 'styles:print is declared more than once on extensions.',
				blocking: true,
			},
		])
	})

	it('reports empty browser axes and emits no unused framework machinery', () => {
		const blueprint = createBlueprint('faces', {
			app: ['browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: [] }],
		})
		expect(blueprintToQuestions(blueprint)).toEqual([
			{ field: 'extensions', message: 'browser:vue occupies no axis.', blocking: false },
		])
		expect(blueprintToDevDependencies(blueprint)).not.toHaveProperty('vue')
		expect(blueprintToMachinery(blueprint).frameworks).toEqual([])
		expect(blueprintToRootVite(blueprint)).not.toContain("import vue from '@vitejs/plugin-vue'")
	})

	it.each(['src', 'app'] as const)('reports a browser extension without browser on %s', (axis) => {
		const blueprint = createBlueprint('faces', {
			src: ['core'],
			extensions: [{ surface: 'browser', name: 'vue', axes: [axis] }],
		})
		expect(blueprintToQuestions(blueprint)).toEqual([
			{
				field: 'extensions',
				message: `browser:vue occupies ${axis}, whose selection lacks browser.`,
				blocking: false,
			},
		])
		expect(blueprintToDevDependencies(blueprint)).not.toHaveProperty('vue')
		expect(blueprintToMachinery(blueprint).frameworks).toEqual([])
	})

	it('reports a styles extension without the styles surface', () => {
		expect(
			blueprintToQuestions(
				createBlueprint('faces', {
					src: ['core'],
					extensions: [{ surface: 'styles', name: 'print' }],
				}),
			),
		).toEqual([
			{
				field: 'extensions',
				message: 'styles:print extends a styles surface this workspace does not declare.',
				blocking: false,
			},
		])
	})

	it('uses an occupied browser axis even when another declared axis is absent', () => {
		const blueprint = createBlueprint('faces', {
			app: ['browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
		})
		expect(blueprintToDevDependencies(blueprint)).toHaveProperty('vue', '^3.5.40')
		expect(blueprintToMachinery(blueprint).frameworks).toEqual(['vue'])
	})
	it('optimizes Vue in browser setup only with its extension', () => {
		const blueprint = createBlueprint('faces', { src: ['browser'], setup: ['browser'] })
		const extended = createBlueprint('faces', {
			...blueprint,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['src'] }],
		})
		const setup = blueprintToRootVite(extended)
			.split('export function setupBrowser(')[1]
			?.split('\nexport function ')[0]
		expect(setup).toContain("optimizeDeps: { include: [...optimizeDeps.include, 'vue'] }")
		const plain = blueprintToRootVite(blueprint)
			.split('export function setupBrowser(')[1]
			?.split('\nexport function ')[0]
		expect(plain).toContain('\t\toptimizeDeps,')
		expect(plain).not.toContain("'vue'")
	})
	it('pre-bundles browser entries only for catalog packages that publish them', () => {
		const blueprint = buildBlueprint({
			dependencies: [
				{ name: '@orkestrel/contract', range: '^0.0.22' },
				{ name: '@orkestrel/router', range: '^0.0.20' },
			],
		})
		expect(blueprintToOptimizedDependencies(blueprint)).toContain("'@orkestrel/router/browser'")
		expect(blueprintToOptimizedDependencies(blueprint)).not.toContain(
			"'@orkestrel/contract/browser'",
		)
	})

	it('omits a themes alias because themes is a build target', () => {
		expect(
			blueprintToRootTsconfig(createBlueprint('sheets', { styles: true, themes: true })),
		).not.toContain('@src/styles/themes')
	})
	it.each(['both', 'src', 'app', 'none'])('plans the %s axes independently', (selection) => {
		const axes: readonly Axis[] =
			selection === 'both'
				? ['src', 'app']
				: selection === 'src'
					? ['src']
					: selection === 'app'
						? ['app']
						: []
		const blueprint = createBlueprint('faces', {
			src: ['core', 'browser'],
			app: ['core', 'browser'],
			extensions: axes.length === 0 ? [] : [{ surface: 'browser', name: 'vue', axes }],
		})
		const configs = blueprintToConfigArtifacts(blueprint)
		const sources = blueprintToSourceArtifacts(blueprint)
		const tests = blueprintToTestArtifacts(blueprint)
		const scripts = blueprintToScripts(blueprint)
		const vite = blueprintToRootVite(blueprint)
		const types = blueprintToRootTsconfig(blueprint)
		const expected = axes.flatMap((axis) => [
			`${axis}/vue/index.ts`,
			...(axis === 'app' ? ['app/vue/main.ts', 'app/vue/App.vue', 'app/vue/index.html'] : []),
		])
		expect(
			sources
				.filter(({ path }) => path.includes('/vue/'))
				.map(({ path }) => path)
				.sort(),
		).toEqual(expected.sort())
		expect(tests.filter(({ path }) => path.includes('/vue/')).map(({ path }) => path)).toEqual(
			axes.map((axis) => `tests/${axis}/vue/index.test.ts`),
		)
		expect(configs.filter(({ path }) => path.includes('.vue.')).map(({ path }) => path)).toEqual(
			axes.flatMap((axis) => [
				`configs/${axis}/vite.vue.config.ts`,
				`configs/${axis}/tsconfig.vue.json`,
			]),
		)
		expect(scripts.check?.startsWith('vue-tsc ')).toBe(axes.includes('app'))
		expect(scripts['check:app:browser']).toBe('tsc --noEmit -p configs/app/tsconfig.browser.json')
		expect(vite.includes("import vue from '@vitejs/plugin-vue'")).toBe(axes.length > 0)
		expect(Object.hasOwn(blueprintToExports(blueprint), './vue')).toBe(axes.includes('src'))
		expect(Object.hasOwn(JSON.parse(blueprintToManifest(blueprint)), 'peerDependencies')).toBe(
			false,
		)
		for (const axis of axes) {
			const wrapper = configs.find(({ path }) => path === `configs/${axis}/tsconfig.vue.json`)
			if (wrapper?.content === undefined) throw new Error(`Missing ${axis} Vue configuration`)
			expect(JSON.parse(wrapper.content)).toMatchObject({
				compilerOptions: {
					lib: ['ESNext', 'DOM', 'DOM.Iterable'],
					types: axis === 'app' ? ['vite/client', 'vue'] : ['vite/client'],
				},
			})
			expect(types).toContain(`"@${axis}/vue": ["./${axis}/vue/index.ts"]`)
			expect(vite).toContain(`export function ${axis === 'src' ? 'srcVue' : 'appVue'}`)
			expect(vite).toContain("optimizeDeps: { include: [...optimizeDeps.include, 'vue'] }")
			expect(scripts[`check:${axis}:vue`]).toBe(
				`${axis === 'src' ? 'tsc' : 'vue-tsc'} --noEmit -p configs/${axis}/tsconfig.vue.json`,
			)
			expect(scripts[`build:${axis}:vue`]).toBe(
				`vite build --config configs/${axis}/vite.vue.config.ts`,
			)
			expect(scripts[`test:${axis}:vue`]).toContain(`--project ${axis}:vue`)
			expect(scripts[`check:${axis}`]).toContain(`npm run check:${axis}:vue`)
			expect(scripts[`build:${axis}`]).toContain(`npm run build:${axis}:vue`)
			expect(scripts[`test:${axis}`]).toContain(`--project ${axis}:vue`)
			expect(blueprintToWritableScripts(blueprint)).toContainEqual(
				expect.objectContaining({ name: `build:${axis}:vue` }),
			)
		}
		expect(
			sources
				.filter(({ path }) => path.startsWith('app/browser/') || path.startsWith('src/browser/'))
				.some(({ path, content }) => path.endsWith('.vue') || content.includes("from 'vue'")),
		).toBe(false)
		expect(sources.find(({ path }) => path === 'app/browser/main.ts')?.content).toContain(
			"document.createElement('h1')",
		)
		expect(
			configs.find(({ path }) => path === 'configs/app/tsconfig.browser.json')?.content,
		).not.toContain('.vue')
		expect(vite).toContain(
			`plugins: [outputBoundary(output), environmentBoundary('app/browser'), entryBlocking()${axes.length > 0 ? ', vue()' : ''}]`,
		)
	})

	it('rolls up declarations and externalizes published siblings without declaring a Vue peer', () => {
		const blueprint = createBlueprint('faces', {
			src: ['browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['src'] }],
		})
		const wrapper = blueprintToConfigArtifacts(blueprint).find(
			({ path }) => path === 'configs/src/vite.vue.config.ts',
		)?.content
		expect(wrapper).toContain('rewriteBrowserSpecifier(rewriteCoreSpecifier(content))')
		expect(wrapper).toContain("refused: ['vue', '@vue/']")
		expect(wrapper).toContain(
			"[resolveWorkspacePath('src/browser/index.ts').replaceAll('\\\\', '/')]:",
		)
		expect(wrapper).toContain("'@orkestrel/faces/browser'")
		expect(blueprintToExports(blueprint)['./browser']).toEqual({
			import: { types: './dist/src/browser/index.d.ts', default: './dist/src/browser/index.js' },
		})
		expect(blueprintToExports(blueprint)['./vue']).toEqual({
			import: { types: './dist/src/vue/index.d.ts', default: './dist/src/vue/index.js' },
		})
		expect(blueprintToRootTsconfig(blueprint)).toContain(
			'"@orkestrel/faces/vue": ["./src/vue/index.ts"]',
		)
		expect(blueprintToScripts(blueprint)['build:src']).toBe(
			'npm run build:src:browser && npm run build:src:vue',
		)
	})
})

describe('blueprintToSheets sheet planning', () => {
	it('loads the default theme through use', () => {
		const source = blueprintToSourceArtifacts(
			createBlueprint('sheets', { styles: true, themes: true }),
		)
		expect(source.find(({ path }) => path === 'src/styles/themes/index.scss')?.content).toBe(
			"@use '../tokens';\n@use 'default';\n",
		)
	})

	it('emits check:src only when a scoped source check exists', () => {
		const themes = blueprintToScripts(createBlueprint('sheets', { themes: true }))
		expect(themes.check).toBe('tsc --noEmit --project tsconfig.json')
		expect(themes).not.toHaveProperty('check:src')
		const styles = blueprintToScripts(createBlueprint('sheets', { styles: true, themes: true }))
		expect(styles.check).toBe('tsc --noEmit --project tsconfig.json && npm run check:src')
		expect(styles['check:src']).toBe('npm run check:src:styles')
	})
	it.each(['base', 'themes', 'extension', 'styles-only', 'themes-only', 'none'])(
		'plans the %s blueprint with owned seeds, packaging, projects, and scripts',
		(shape) => {
			const blueprint = createBlueprint('paper', {
				src: shape === 'styles-only' || shape === 'themes-only' ? [] : ['core'],
				styles: shape !== 'none' && shape !== 'themes-only',
				themes: shape === 'themes' || shape === 'themes-only',
				extensions: shape === 'extension' ? [{ surface: 'styles', name: 'print' }] : [],
			})
			const faces =
				shape === 'none' || shape === 'themes-only'
					? []
					: shape === 'extension'
						? ['styles', 'print']
						: ['styles']
			const targets = [...faces, ...(blueprint.themes ? ['styles/themes'] : [])]
			expect(blueprintToSheets(blueprint)).toEqual(faces)
			const source = blueprintToSourceArtifacts(blueprint)
			const tests = blueprintToTestArtifacts(blueprint)
			const configs = blueprintToConfigArtifacts(blueprint)
			const exports = blueprintToExports(blueprint)
			const scripts = blueprintToScripts(blueprint)
			const manifest: unknown = JSON.parse(blueprintToManifest(blueprint))
			const root = blueprintToRootVite(blueprint)
			const types = blueprintToRootTsconfig(blueprint)
			const guide = blueprintToGuideArtifacts(blueprint)[0]?.content
			const expected = [
				...(blueprint.themes && !blueprint.styles ? ['src/styles/_tokens.scss'] : []),
				...faces.flatMap((face) =>
					[
						'index.scss',
						'_tokens.scss',
						'_mixins.scss',
						'elements/_index.scss',
						'components/_index.scss',
						'utilities/_index.scss',
						'sheet.ts',
						'index.ts',
					].map((file) => `src/${face}/${file}`),
				),
				...(blueprint.themes
					? [
							'src/styles/themes/index.scss',
							'src/styles/themes/_default.scss',
							'src/styles/themes/sheet.ts',
						]
					: []),
			]
			for (const face of faces) {
				expect(configs).toContainEqual(
					expect.objectContaining({
						path: `configs/src/tsconfig.${face}.json`,
						ownership: 'content',
						content: expect.stringContaining('"types": ["vite/client"]'),
					}),
				)
				expect(types).toContain(`"@src/${face}": ["./src/${face}/index.ts"]`)
				expect(scripts[`check:src:${face}`]).toBe(
					`tsc --noEmit -p configs/src/tsconfig.${face}.json`,
				)
				expect(scripts['check:src']).toContain(`npm run check:src:${face}`)
			}
			expect(source.find(({ path }) => path === 'src/styles/themes/index.scss')?.content).toBe(
				blueprint.themes ? "@use '../tokens';\n@use 'default';\n" : undefined,
			)
			expect(
				source
					.filter((artifact) => artifact.path !== 'src/core/index.ts')
					.map((artifact) => artifact.path),
			).toEqual(expected)
			for (const artifact of source) expect(artifact.ownership).toBe('birth')
			for (const name of targets) {
				const label = name === 'styles/themes' ? 'themes' : name
				expect(guide).toContain('[`src/' + name + '`](../src/' + name + ')')
				expect(guide).toContain('[`tests/src/' + name + '`](../tests/src/' + name + ')')
				expect(exports[`./${name}`]).toBe(`./dist/src/${name}/index.css`)
				expect(exports[`./${name}/scss`]).toBe(`./src/${name}/index.scss`)
				expect(configs).toContainEqual(
					expect.objectContaining({
						path: `configs/src/vite.${label}.config.ts`,
						ownership: 'content',
						content: expect.stringContaining(`sheetProject('src:${label}'`),
					}),
				)
				const sheet = requireValue(
					tests.find(({ path }) => path === `tests/src/${name}/index.test.ts`),
				)
				expect(sheet.ownership).toBe('birth')
				const specifier = requireValue(
					/^import sheet from '(?<specifier>[^']+)\?raw'$/mu.exec(sheet.content)?.groups?.specifier,
				)
				expect(specifier).toMatch(/^\.\.\//u)
				expect(posix.join(posix.dirname(sheet.path), specifier)).toBe(`dist/src/${name}/index.css`)
				expect(manifest).toHaveProperty(
					'files',
					expect.arrayContaining([`!dist/src/${name}/index.js`]),
				)
			}
			const styled = shape !== 'none'
			expect(manifest).toHaveProperty('name', '@orkestrel/paper')
			expect(manifest).not.toHaveProperty('private')
			expect(manifest).toHaveProperty('sideEffects', styled ? ['**/*.css', '**/*.scss'] : false)
			expect(manifest).toHaveProperty('files', [
				'dist/src',
				...targets.map((face) => `!dist/src/${face}/index.js`),
				...faces.map((face) => `src/${face}/**/*.scss`),
				...(shape === 'themes-only' ? ['src/styles/themes/**/*.scss'] : []),
				'README.md',
			])
			const dependencies = blueprintToDevDependencies(blueprint)
			expect(dependencies.sass).toBe(styled ? '^1.105.1' : undefined)
			expect(typeof dependencies.playwright).toBe(styled ? 'string' : 'undefined')
			expect(typeof dependencies['@vitest/browser-playwright']).toBe(
				styled ? 'string' : 'undefined',
			)
			for (const text of [
				'export function sheetProject(name: string, override?: UserConfig): UserConfig',
				"existsSync(resolveWorkspacePath('tests/setupStyles.ts'))",
				"include: ['@orkestrel/test', '@orkestrel/test/browser', '@orkestrel/contract']",
			])
				expect(root.includes(text)).toBe(styled)
			expect(root).not.toContain("label: 'setup:browser'")
			expect(root.includes('isolate: false')).toBe(styled)
			expect(scripts.test).not.toContain('--project setup:browser')
			expect(scripts.build).toContain('npm run build:src')
			for (const name of [...faces, ...(shape === 'themes-only' ? ['themes'] : [])]) {
				expect(scripts['build:src']).toContain(`npm run build:src:${name}`)
				expect(scripts['test:src']).toContain(`npm run test:src:${name}`)
				expect(scripts[`test:src:${name}`]).toContain(`npm run build:src:${name} && vitest run`)
				expect(root).toContain(`'./configs/src/vite.${name}.config.ts'`)
			}
			for (const path of ['tests/setupStyles.ts', 'tests/setupStyles.test.ts']) {
				expect(tests.find((artifact) => artifact.path === path)).toBeUndefined()
			}
			expect(scripts['build:src:styles']).toBe(
				shape === 'themes'
					? 'vite build --config configs/src/vite.styles.config.ts && vite build --config configs/src/vite.themes.config.ts'
					: blueprint.styles
						? 'vite build --config configs/src/vite.styles.config.ts'
						: undefined,
			)
			expect(scripts['build:src:themes']).toBe(
				shape === 'themes-only'
					? 'vite build --config configs/src/vite.themes.config.ts'
					: undefined,
			)
			expect(
				configs.some((artifact) => artifact.path === 'configs/src/vite.styles.config.ts'),
			).toBe(blueprint.styles)
			expect(Object.hasOwn(exports, '.')).toBe(blueprint.src.length > 0)
			const compiler = new Compiler()
			try {
				expect(compiler.compile(blueprint).plan).toBeDefined()
			} finally {
				compiler.destroy()
			}
		},
	)

	it.each(['styles', 'themes'])('omits JavaScript entry fields from a %s-only manifest', (face) => {
		const blueprint = createBlueprint('paper', {
			src: [],
			styles: face === 'styles',
			themes: face === 'themes',
		})
		const manifest: unknown = JSON.parse(blueprintToManifest(blueprint))
		for (const field of ['main', 'module', 'types']) expect(manifest).not.toHaveProperty(field)
		expect(Object.hasOwn(blueprintToExports(blueprint), '.')).toBe(false)
	})

	it('plans no sheet artifacts for a reserved extension name', () => {
		const blueprint = buildBlueprint({ extensions: [{ surface: 'styles', name: 'core' }] })
		expect(blueprintToSheets(blueprint)).toEqual([])
		expect(blueprintToSourceArtifacts(blueprint).map((artifact) => artifact.path)).toEqual([
			'src/core/index.ts',
		])
		expect(blueprintToExports(blueprint)).not.toHaveProperty('./core/scss')
	})

	it('sorts named faces, retains bin side effects, and selects declared optimization imports', () => {
		const blueprint = buildBlueprint({
			styles: true,
			bin: ['main'],
			integration: true,
			setup: ['node'],
			dependencies: [{ name: '@orkestrel/contract', range: '^0.0.18' }],
			extensions: [
				{ surface: 'styles', name: 'print' },
				{ surface: 'styles', name: 'paper' },
			],
		})
		expect(blueprintToSheets(blueprint)).toEqual(['styles', 'paper', 'print'])
		expect(JSON.parse(blueprintToManifest(blueprint))).toHaveProperty('sideEffects', [
			'**/*.css',
			'**/*.scss',
			'./src/bin/main.ts',
			'./dist/bin/main.js',
		])
		expect(blueprintToRootVite(blueprint)).toContain(
			"include: ['@orkestrel/test', '@orkestrel/test/browser', '@orkestrel/contract']",
		)
		expect(
			blueprintToRootVite(
				buildBlueprint({
					styles: true,
					dependencies: [
						{ name: '@orkestrel/table', range: '^0.0.8' },
						{ name: '@orkestrel/form', range: '^0.0.9' },
						{ name: 'bootstrap', range: '5.3.8' },
					],
					peers: [
						{ name: '@orkestrel/contract', range: '^0.0.19' },
						{ name: 'vue', range: '^3.5.0' },
					],
				}),
			),
		).toContain("'@orkestrel/form',\n\t\t'@orkestrel/table',")
		expect(blueprintToRootVite(blueprint)).toContain("sheetProject('integration'")
		expect(blueprintToRootVite(blueprint)).toContain(
			"exclude: ['tests/setupBrowser.test.ts', 'tests/setupStyles.test.ts']",
		)
		expect(blueprintToWritableScripts(blueprint)).toContainEqual({
			name: 'check:src:styles',
			command: 'tsc --noEmit -p configs/src/tsconfig.styles.json',
			accepted: [],
		})
	})
})

describe('compilers FLOOR_RANGE_PATTERN', () => {
	it('accepts a canonical major.minor.patch floor', () => {
		expect(FLOOR_RANGE_PATTERN.test('>=6.0.0')).toBe(true)
	})

	it('refuses every other range form', () => {
		expect(FLOOR_RANGE_PATTERN.test('>=6')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('>=6.0')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('>6.0.0')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('>= 6.0.0')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('^6.0.3')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('~8.2.0')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('6.0.0')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('>=6.0.0-beta.1')).toBe(false)
		expect(FLOOR_RANGE_PATTERN.test('>=6.0.0 <7.0.0')).toBe(false)
	})
})

describe('compilers ORKESTREL_RANGE_PATTERN', () => {
	// Pre-1.0 is any `0.x`. The pattern once accepted `0.0.x` alone, which would
	// have refused the first fleet package to publish a minor release — and
	// because `catalog` pins to whatever the registry names, one such release
	// would block every later run against a workspace already pinned to it.
	it('accepts a caret-pinned range at any pre-1.0 minor', () => {
		expect(ORKESTREL_RANGE_PATTERN.test('^0.0.23')).toBe(true)
		expect(ORKESTREL_RANGE_PATTERN.test('^0.1.0')).toBe(true)
		expect(ORKESTREL_RANGE_PATTERN.test('^0.12.4')).toBe(true)
	})

	it('refuses a range that is not caret-pinned below 1.0', () => {
		expect(ORKESTREL_RANGE_PATTERN.test('^1.0.0')).toBe(false)
		expect(ORKESTREL_RANGE_PATTERN.test('~0.1.0')).toBe(false)
		expect(ORKESTREL_RANGE_PATTERN.test('0.1.0')).toBe(false)
		expect(ORKESTREL_RANGE_PATTERN.test('^0.1')).toBe(false)
	})
})

describe('replaceManifestRanges', () => {
	it('raises writable declarations while preserving peer declarations and metadata', () => {
		const manifest = `{
	"dependencies": {
		"typescript": "^6.0.3"
	},
	"devDependencies": {
		"typescript": "^6.0.3"
	},
	"peerDependencies": {
		"typescript": ">=6.0.0"
	},
	"peerDependenciesMeta": {
		"typescript": {
			"optional": true
		}
	},
	"overrides": {
		"typescript": "6.0.3"
	},
	"resolutions": {
		"typescript": "6.0.2"
	}
}
`
		const replaced = replaceManifestRanges(manifest, {
			runtime: [{ name: 'typescript', range: '^6.0.4' }],
			development: [{ name: 'typescript', range: '^6.0.4' }],
		})
		expect(replaced).toBe(
			manifest
				.replace('"typescript": "^6.0.3"', '"typescript": "^6.0.4"')
				.replace('"typescript": "^6.0.3"', '"typescript": "^6.0.4"'),
		)
		// A name shared with a writable declaration does not grant ownership of
		// its peer range or metadata.
		expect(replaced).toContain('"typescript": ">=6.0.0"')
		expect(replaced).toContain('"optional": true')
		expect(replaced).toContain('"overrides": {\n\t\t"typescript": "6.0.3"')
		expect(replaced).toContain('"resolutions": {\n\t\t"typescript": "6.0.2"')
	})

	it('never reads a replaced value as a key', () => {
		// Text that is not JSON can present the literal after a replaced value as a key. The guard on
		// the previous edit skips it, so the second pin finds no entry and the whole write refuses.
		expect(
			replaceManifestRanges('{"dependencies":{"a":"b":"c"}}', {
				runtime: [
					{ name: 'a', range: '^2' },
					{ name: 'b', range: '^3' },
				],
				development: [],
			}),
		).toBeUndefined()
	})
})

describe('insertManifestDependencies', () => {
	it('declares each addition in its named section at its key-order position, copying the indentation', () => {
		const inserted = insertManifestDependencies(INSERTION_MANIFEST, {
			runtime: [{ name: '@orkestrel/router', range: '^0.0.10' }],
			development: [
				{ name: 'vitest', range: '^4.1.11' },
				{ name: '@orkestrel/browser', range: '^0.0.20' },
				{ name: '@orkestrel/test', range: '^0.0.24' },
			],
		})
		expect(inserted).toBe(`{
	"name": "@orkestrel/sample",
	"dependencies": {
		"@orkestrel/emitter": "^0.0.5",
		"@orkestrel/router": "^0.0.10"
	},
	"devDependencies": {
		"@microsoft/api-extractor": "^7.59.3",
		"@orkestrel/browser": "^0.0.20",
		"@orkestrel/contract": "^0.0.18",
		"@orkestrel/test": "^0.0.24",
		"typescript": "^6.0.3",
		"vitest": "^4.1.11"
	},
	"peerDependencies": {
		"@orkestrel/browser": ">=0.0.1"
	}
}
`)
		// The section's own entries are what the declaration reads back.
		expect(
			manifestToDependencies(inserted ?? '').development.map(({ name }) => name),
		).toStrictEqual(['@orkestrel/browser', '@orkestrel/contract', '@orkestrel/test'])
	})

	it('fills an empty section from the indentation of its opening line', () => {
		expect(
			insertManifestDependencies('{\n\t"devDependencies": {}\n}\n', {
				runtime: [],
				development: [
					{ name: 'vite', range: '^8.3.2' },
					{ name: 'typescript', range: '^6.0.3' },
				],
			}),
		).toBe('{\n\t"devDependencies": {\n\t\t"typescript": "^6.0.3",\n\t\t"vite": "^8.3.2"\n\t}\n}\n')
	})

	// The present-map case earlier is the control: the same additions land inside an
	// existing map, and only an absent map is created.
	it("creates an absent section as one top-level key in the manifest's own indentation", () => {
		const typescript = { name: 'typescript', range: '^6.0.3' }
		const vite = { name: 'vite', range: '^8.3.2' }
		expect(
			insertManifestDependencies(
				'{\n  "name": "@orkestrel/sample",\n  "dependencies": {\n    "@orkestrel/emitter": "^0.0.5"\n  },\n  "peerDependencies": {\n    "@orkestrel/browser": ">=0.0.1"\n  }\n}\n',
				{ runtime: [], development: [vite, typescript] },
			),
		).toBe(
			'{\n  "name": "@orkestrel/sample",\n  "dependencies": {\n    "@orkestrel/emitter": "^0.0.5"\n  },\n  "devDependencies": {\n    "typescript": "^6.0.3",\n    "vite": "^8.3.2"\n  },\n  "peerDependencies": {\n    "@orkestrel/browser": ">=0.0.1"\n  }\n}\n',
		)
		expect(
			insertManifestDependencies('{\n\t"name": "@orkestrel/sample"\n}\n', {
				runtime: [{ name: '@orkestrel/router', range: '^0.0.10' }],
				development: [typescript],
			}),
		).toBe(
			'{\n\t"name": "@orkestrel/sample",\n\t"dependencies": {\n\t\t"@orkestrel/router": "^0.0.10"\n\t},\n\t"devDependencies": {\n\t\t"typescript": "^6.0.3"\n\t}\n}\n',
		)
		expect(
			insertManifestDependencies(
				'{\n\t"name": "@orkestrel/sample",\n\t"devDependencies": {\n\t\t"vite": "^8.3.2"\n\t}\n}\n',
				{ runtime: [{ name: '@orkestrel/router', range: '^0.0.10' }], development: [] },
			),
		).toBe(
			'{\n\t"name": "@orkestrel/sample",\n\t"dependencies": {\n\t\t"@orkestrel/router": "^0.0.10"\n\t},\n\t"devDependencies": {\n\t\t"vite": "^8.3.2"\n\t}\n}\n',
		)
		expect(
			insertManifestDependencies('{"name": "@orkestrel/sample"}', {
				runtime: [],
				development: [typescript],
			}),
		).toBe('{"name": "@orkestrel/sample","devDependencies": {"typescript": "^6.0.3"}}')
		expect(insertManifestDependencies('{}', { runtime: [], development: [typescript] })).toBe(
			'{"devDependencies": {"typescript": "^6.0.3"}}',
		)
	})

	it('returns the manifest unchanged for no additions', () => {
		expect(insertManifestDependencies(INSERTION_MANIFEST, { runtime: [], development: [] })).toBe(
			INSERTION_MANIFEST,
		)
	})

	it('refuses a name either writable section declares, a repeated name, and a section that is not a map of ranges', () => {
		const browser = { name: '@orkestrel/browser', range: '^0.0.20' }
		expect(
			insertManifestDependencies(INSERTION_MANIFEST, {
				runtime: [{ name: 'typescript', range: '^6.0.3' }],
				development: [],
			}),
		).toBeUndefined()
		expect(
			insertManifestDependencies(INSERTION_MANIFEST, {
				runtime: [],
				development: [browser, browser],
			}),
		).toBeUndefined()
		expect(
			insertManifestDependencies('{"devDependencies": "none"}', {
				runtime: [],
				development: [browser],
			}),
		).toBeUndefined()
		expect(
			insertManifestDependencies('{"devDependencies": {"vite": {"version": "8"}}}', {
				runtime: [],
				development: [browser],
			}),
		).toBeUndefined()
		expect(
			insertManifestDependencies('{ not json', { runtime: [], development: [browser] }),
		).toBeUndefined()
	})

	it('reads a key-shaped string inside another top-level value as data', () => {
		const manifest =
			'{"description": "devDependencies: {}", "keywords": ["devDependencies"], "devDependencies": {"vite": "^8.3.2"}}'
		expect(
			insertManifestDependencies(manifest, {
				runtime: [],
				development: [{ name: 'typescript', range: '^6.0.3' }],
			}),
		).toBe(
			'{"description": "devDependencies: {}", "keywords": ["devDependencies"], "devDependencies": {"typescript": "^6.0.3","vite": "^8.3.2"}}',
		)
	})
})

describe('insertManifestSection', () => {
	it('inserts into an empty section on the line its opening brace sits on', () => {
		expect(
			insertManifestSection(
				'{"dependencies":{}}',
				'dependencies',
				[{ name: 'vite', range: '^8' }],
				true,
			),
		).toBe('{"dependencies":{"vite": "^8"}}')
	})

	it('places each addition among the declared keys in sorted order with their indentation', () => {
		expect(
			insertManifestSection(
				'{\n\t"dependencies": {\n\t\t"b": "^1"\n\t}\n}\n',
				'dependencies',
				[
					{ name: 'c', range: '^3' },
					{ name: 'a', range: '^1' },
				],
				true,
			),
		).toBe('{\n\t"dependencies": {\n\t\t"a": "^1",\n\t\t"b": "^1",\n\t\t"c": "^3"\n\t}\n}\n')
	})

	it('creates an absent section last in the manifest object, or beside its sibling', () => {
		expect(
			insertManifestSection(
				'{\n\t"name": "x"\n}\n',
				'devDependencies',
				[{ name: 'typescript', range: '^6' }],
				false,
			),
		).toBe('{\n\t"name": "x",\n\t"devDependencies": {\n\t\t"typescript": "^6"\n\t}\n}\n')
		expect(
			insertManifestSection(
				'{"name":"x","dependencies":{"a":"^1"}}',
				'devDependencies',
				[{ name: 'typescript', range: '^6' }],
				false,
			),
		).toBe('{"name":"x","dependencies":{"a":"^1"},"devDependencies": {"typescript": "^6"}}')
	})

	it('refuses a section the text does not declare as an object, and a presence it cannot find', () => {
		const additions = [{ name: 'a', range: '^1' }]
		expect(
			insertManifestSection('{"dependencies": 1}', 'dependencies', additions, true),
		).toBeUndefined()
		expect(insertManifestSection('{"name":"x"}', 'dependencies', additions, true)).toBeUndefined()
		expect(insertManifestSection('{"name":"x', 'dependencies', additions, false)).toBeUndefined()
	})

	it('reads a section key only at the top level of the manifest object', () => {
		expect(
			insertManifestSection(
				'{"nested": {"dependencies": {"z": "^9"}}, "dependencies": {"b": "^1"}}',
				'dependencies',
				[{ name: 'a', range: '^1' }],
				true,
			),
		).toBe('{"nested": {"dependencies": {"z": "^9"}}, "dependencies": {"a": "^1","b": "^1"}}')
	})
})

describe('replaceManifestOverride', () => {
	it('inserts an absent leaf with its absent ancestors', () => {
		expect(replaceManifestOverride('{}', ['overrides', 'plugin@1.0.0', 'child'], '2.0.0')).toBe(
			'{"overrides":{"plugin@1.0.0":{"child":"2.0.0"}}}',
		)
		expect(replaceManifestOverride('{"name":"x"}', ['overrides', 'p@1', 'child'], '2')).toBe(
			'{"name":"x","overrides":{"p@1":{"child":"2"}}}',
		)
		expect(
			replaceManifestOverride(
				'{"overrides":{"p@1":{"other":"1"}}}',
				['overrides', 'p@1', 'child'],
				'2',
			),
		).toBe('{"overrides":{"p@1":{"other":"1","child":"2"}}}')
	})

	it('replaces a leaf that differs and keeps the spelling of one that already holds the range', () => {
		const path = ['overrides', 'p@1', 'child']
		expect(
			replaceManifestOverride('{"overrides":{"p@1":{"child":"1","other":"x"}}}', path, '2'),
		).toBe('{"overrides":{"p@1":{"child":"2","other":"x"}}}')
		const spelled = '{"overrides":{"p@1":{"child":"\\u0032"}}}'
		expect(replaceManifestOverride(spelled, path, '2')).toBe(spelled)
	})

	it('refuses a malformed ancestor, a non-string leaf, and a duplicated selected key', () => {
		const path = ['overrides', 'p@1', 'child']
		expect(replaceManifestOverride('{"overrides":{"p@1":"str"}}', path, '2')).toBeUndefined()
		expect(replaceManifestOverride('{"overrides":{"p@1":{"child":1}}}', path, '2')).toBeUndefined()
		expect(
			replaceManifestOverride('{"overrides":{"p@1":{"child":"1","child":"2"}}}', path, '3'),
		).toBeUndefined()
		expect(replaceManifestOverride('{"overrides":{"p@1":{"child":"1"', path, '2')).toBeUndefined()
	})

	it('keeps every byte outside the edited path', () => {
		expect(
			replaceManifestOverride(
				'{\n\t"name": "x",\n\t"overrides": {}\n}\n',
				['overrides', 'p@1', 'child'],
				'2',
			),
		).toBe('{\n\t"name": "x",\n\t"overrides": {"p@1":{"child":"2"}}\n}\n')
	})
})

describe('blueprintToEntries', () => {
	it('plans the executable command, the entry paths, and each module subpath', () => {
		expect(
			blueprintToEntries(
				createBlueprint('router', { src: ['core', 'server'], bin: ['main', 'reporter'] }),
			),
		).toStrictEqual({
			bin: { router: 'dist/bin/main.js' },
			files: ['dist/src', 'dist/bin', 'README.md'],
			exports: {
				'.': {
					import: { types: './dist/src/core/index.d.ts', default: './dist/src/core/index.js' },
					require: { types: './dist/src/core/index.d.cts', default: './dist/src/core/index.cjs' },
				},
				'./server': {
					import: {
						types: './dist/src/server/index.d.ts',
						default: './dist/src/server/index.js',
					},
					require: {
						types: './dist/src/server/index.d.cts',
						default: './dist/src/server/index.cjs',
					},
				},
				'./reporter': {
					import: { types: './dist/bin/reporter.d.ts', default: './dist/bin/reporter.js' },
				},
				'./package.json': './package.json',
			},
		})
	})

	it('plans no subpath for a workspace that publishes nothing', () => {
		expect(blueprintToEntries(createBlueprint('desk', { app: ['core'] }))).toStrictEqual({
			bin: {},
			files: ['dist/app', 'README.md'],
			exports: {},
		})
	})

	it('packs dist/src only where a library environment or a sheet builds into it', () => {
		expect(
			blueprintToEntries(createBlueprint('desk', { app: ['core'], bin: ['main'] })),
		).toStrictEqual({
			bin: { desk: 'dist/bin/main.js' },
			files: ['dist/app', 'dist/bin', 'README.md'],
			exports: {},
		})
		expect(blueprintToEntries(createBlueprint('desk', { bin: ['main'] })).files).toStrictEqual([
			'dist/bin',
			'README.md',
		])
		expect(blueprintToEntries(createBlueprint('desk', { styles: true })).files).toContain(
			'dist/src',
		)
	})

	it('emits the entries a born manifest carries, in the key order the writer anchors to', () => {
		const blueprint = createBlueprint('router', { src: ['core'], bin: ['main'], styles: true })
		const manifest: unknown = JSON.parse(blueprintToManifest(blueprint))
		expect(manifest).toMatchObject(blueprintToEntries(blueprint))
		const keys = Object.keys(isRecord(manifest) ? manifest : {})
		expect(keys).toStrictEqual(MANIFEST_KEY_ORDER.filter((key) => keys.includes(key)))
		expect(keys).toContain('bin')
	})
})

describe('insertManifestEntries', () => {
	it('inserts a planned subpath and packed path before the entries the plan orders after them', () => {
		const planned = blueprintToEntries(
			createBlueprint('router', { src: ['core', 'server'], bin: ['reporter'] }),
		)
		const born = blueprintToManifest(createBlueprint('router', { src: ['core', 'server'] }))
		const written = insertManifestEntries(born, planned)
		expect(written).toContain('\t\t"dist/src",\n\t\t"dist/bin",\n\t\t"README.md"\n')
		expect(written).toContain(
			'\t\t"./package.json": "./package.json",\n\t\t"./reporter": {\n\t\t\t"import": {\n\t\t\t\t"types": "./dist/bin/reporter.d.ts",\n\t\t\t\t"default": "./dist/bin/reporter.js"\n\t\t\t}\n\t\t}\n\t},\n',
		)
		expect(JSON.parse(written ?? '')).toStrictEqual({
			...JSON.parse(born),
			files: planned.files,
			exports: planned.exports,
		})
		expect(insertManifestEntries(written ?? '', planned)).toBe(written)
	})

	it('keeps a declared value and an unplanned entry byte for byte', () => {
		const planned = blueprintToEntries(
			createBlueprint('router', { src: ['core', 'server'], bin: ['reporter'] }),
		)
		const manifest =
			'{\n  "files": [\n    "lib",\n    "dist/src"\n  ],\n  "exports": {\n    "./reporter": "./custom.js",\n    "./extra": "./extra.js"\n  }\n}\n'
		// A planned entry lands before the first declared entry the plan orders after it, and an
		// unplanned entry anchors nothing.
		expect(insertManifestEntries(manifest, planned)).toBe(
			'{\n  "files": [\n    "lib",\n    "dist/src",\n    "dist/bin",\n    "README.md"\n  ],\n  "exports": {\n    ".": {\n      "import": {\n        "types": "./dist/src/core/index.d.ts",\n        "default": "./dist/src/core/index.js"\n      },\n      "require": {\n        "types": "./dist/src/core/index.d.cts",\n        "default": "./dist/src/core/index.cjs"\n      }\n    },\n    "./server": {\n      "import": {\n        "types": "./dist/src/server/index.d.ts",\n        "default": "./dist/src/server/index.js"\n      },\n      "require": {\n        "types": "./dist/src/server/index.d.cts",\n        "default": "./dist/src/server/index.cjs"\n      }\n    },\n    "./package.json": "./package.json",\n    "./reporter": "./custom.js",\n    "./extra": "./extra.js"\n  }\n}\n',
		)
	})

	it('creates an absent section before the key the manifest order puts after it', () => {
		const bin = { bin: { router: 'dist/bin/main.js' }, files: [], exports: {} }
		expect(
			insertManifestEntries('{\n\t"name": "router",\n\t"files": [],\n\t"type": "module"\n}\n', bin),
		).toBe(
			'{\n\t"name": "router",\n\t"bin": {\n\t\t"router": "dist/bin/main.js"\n\t},\n\t"files": [],\n\t"type": "module"\n}\n',
		)
		expect(insertManifestEntries('{"name":"router"}', bin)).toBe(
			'{"name":"router","bin": {"router":"dist/bin/main.js"}}',
		)
		expect(
			insertManifestEntries('{"name":"router","files":[]}', {
				bin: {},
				files: ['dist/src', 'README.md'],
				exports: {},
			}),
		).toBe('{"name":"router","files":["dist/src","README.md"]}')
	})

	it('refuses an exports value of conditions or a string, which Node reads as the root export', () => {
		const planned = blueprintToEntries(
			createBlueprint('router', { src: ['core', 'server'], bin: ['reporter'] }),
		)
		for (const exports of [
			'{"import":"./index.js","require":"./index.cjs"}',
			'"./index.js"',
			'["./index.js"]',
		]) {
			expect(
				insertManifestEntries(`{"name":"router","files":[],"exports":${exports}}`, planned),
			).toBe(undefined)
		}
	})

	it('refuses a section holding another shape and a text that is not a manifest object', () => {
		const planned = blueprintToEntries(
			createBlueprint('router', { src: ['core', 'server'], bin: ['reporter'] }),
		)
		expect(insertManifestEntries('{"name":"router","exports":"./index.js"}', planned)).toBe(
			undefined,
		)
		expect(insertManifestEntries('{"name":"router","files":[1]}', planned)).toBe(undefined)
		expect(insertManifestEntries('[]', planned)).toBe(undefined)
		const bin = { bin: { router: 'dist/bin/main.js' }, files: [], exports: {} }
		// A string bin naming another file declares no planned command and takes none.
		expect(insertManifestEntries('{"name":"router","bin":"cli.js"}', bin)).toBe(undefined)
		expect(insertManifestEntries('{"name":"router","bin":"./dist/bin/main.js"}', bin)).toBe(
			'{"name":"router","bin":"./dist/bin/main.js"}',
		)
	})
})

describe('blueprintToWritableScripts', () => {
	it('owns the check and build scripts of each library environment and entry', () => {
		const names = blueprintToWritableScripts(
			createBlueprint('sample', { src: ['core', 'server'], bin: ['main', 'reporter'] }),
		).map(({ name }) => name)
		for (const name of [
			'check:src:core',
			'build:src:core',
			'check:src:server',
			'build:src:server',
			'check:src:bin',
			'build:src:bin',
		]) {
			expect(names).toContain(name)
		}
		for (const name of ['check:src', 'build:src', 'test:src', 'check:src:browser']) {
			expect(names).not.toContain(name)
		}
	})

	it('owns the application server barrel script, and lands serve:build for every server workspace', () => {
		const planned = createBlueprint('sample', { app: ['core', 'server'], studies: true })
		const region = blueprintToWritableScripts(planned)
		expect(region).toContainEqual({
			name: 'build:app:barrel',
			command: 'vite build --config configs/app/vite.barrel.config.ts',
			accepted: [],
		})
		expect(region).toContainEqual({
			name: 'serve:build',
			command: 'npm run build && npm run serve',
			accepted: ['npm run build:app:server && npm run serve'],
		})
		// The aggregate chain stays outside the blueprint region; the manifest decides it.
		expect(region.map(({ name }) => name)).not.toContain('build:app')
		for (const blueprint of [
			createBlueprint('sample', { app: ['core', 'server'] }),
			createBlueprint('sample', { app: ['core', 'browser'], studies: true }),
		]) {
			const names = blueprintToWritableScripts(blueprint).map(({ name }) => name)
			expect(names).not.toContain('build:app:barrel')
		}
		// serve:build follows the server application, whether or not the barrel is planned.
		expect(
			blueprintToWritableScripts(createBlueprint('sample', { app: ['core', 'server'] })),
		).toContainEqual({
			name: 'serve:build',
			command: 'npm run build && npm run serve',
			accepted: ['npm run build:app:server && npm run serve'],
		})
		expect(
			blueprintToWritableScripts(
				createBlueprint('sample', { app: ['core', 'browser'], studies: true }),
			).map(({ name }) => name),
		).not.toContain('serve:build')
	})

	it('writes scoped journey commands and preserves customized selections', () => {
		const blueprint = buildBlueprint({ src: [], app: ['browser'], journey: true })
		const region = blueprintToWritableScripts(blueprint).filter(
			({ name }) => name === 'journey' || name === 'capture',
		)
		expect(region).toStrictEqual([
			{ name: 'journey', command: 'capture journey', accepted: [] },
			{ name: 'capture', command: 'capture frames', accepted: [] },
		])
		const missing = '{\n\t"scripts": {}\n}\n'
		const written = replaceManifestScripts(missing, region)
		expect(JSON.parse(written ?? '')).toStrictEqual({
			scripts: { journey: 'capture journey', capture: 'capture frames' },
		})
		expect(replaceManifestScripts(written ?? '', region)).toBe(written)
		const customized = JSON.stringify({
			scripts: {
				journey: 'capture journey pages:mail --variant light-390',
				capture: 'capture frames pages:mail --state inbox',
			},
		})
		expect(replaceManifestScripts(customized, region)).toBe(customized)
		expect(
			blueprintToWritableScripts(buildBlueprint({ app: ['browser'], journey: false })),
		).not.toContainEqual(expect.objectContaining({ name: 'journey' }))
		expect(
			blueprintToWritableScripts(buildBlueprint({ app: ['core'], journey: true })),
		).not.toContainEqual(expect.objectContaining({ name: 'capture' }))
	})

	it('owns selected showcase and framework journey scripts while retaining authored commands', () => {
		const blueprint = createBlueprint('desk', {
			app: ['browser'],
			showcase: true,
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
		})
		const region = blueprintToWritableScripts(blueprint)
		for (const name of [
			'showcase',
			'showcase:vue',
			'build:showcase',
			'build:showcase:vue',
			'test:journey:vue',
		]) {
			const entry = region.find((script) => script.name === name)
			expect(entry?.command).toBe(blueprintToScripts(blueprint)[name])
			const authored = JSON.stringify({ scripts: { [name]: 'node authored.js' } })
			const written = replaceManifestScripts(authored, region)
			expect(written).toContain('node authored.js')
		}
		const predecessor = JSON.stringify({
			scripts: {
				showcase: 'vite --config configs/app/vite.showcase.config.ts',
				'build:showcase': 'vite build --config configs/app/vite.showcase.config.ts',
				'test:journey': 'vitest run --config configs/app/vite.journey.config.ts --no-cache',
			},
		})
		expect(replaceManifestScripts(predecessor, region)).toContain('test:journey:vue')
		expect(
			blueprintToWritableScripts(createBlueprint('desk', { app: ['core'] })).map(
				({ name }) => name,
			),
		).not.toContain('showcase')
	})
	it('names direct project scripts and lifecycle scripts without taking gate chains', () => {
		const blueprint = buildBlueprint({ src: ['core'] })
		const region = blueprintToWritableScripts(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(region.map((script) => script.name)).toEqual([
			'check:src:core',
			'test:src:core',
			'test:policy',
			'test:config',
			'test:probe',
			'test:bench',
			'test:distribution',
			'build:src:core',
			'prepack',
			'prepublishOnly',
		])
		expect(region.map((script) => script.command)).toEqual([
			scripts['check:src:core'],
			scripts['test:src:core'],
			scripts['test:policy'],
			scripts['test:config'],
			scripts['test:probe'],
			scripts['test:bench'],
			scripts['test:distribution'],
			scripts['build:src:core'],
			scripts.prepack,
			scripts.prepublishOnly,
		])
		for (const script of region.slice(0, 8).filter(({ name }) => name !== 'test:bench')) {
			expect(script.accepted).toEqual([])
		}
		expect(region[5]?.accepted).toEqual([
			'vitest bench --config vite.config.ts --no-cache --project probe',
			'vitest bench --config vite.config.ts --no-cache --project "probe (bench)" --project bench:browser --mode benchmark',
		])
		// The generated predecessor copied the build chain instead of delegating to
		// it, so the region accepts that value while moving targets to the delegate.
		expect(region[8]?.accepted).toEqual([scripts.build])
		// The publish predecessor is the same chain without the release row, which
		// is what a target scaffolded before the proof existed still holds.
		expect(region[9]?.accepted).toEqual([
			`${scripts.prepublishOnly ?? ''}`.replace(` && ${RELEASE_PROOF_COMMAND}`, ''),
		])
		expect(region[9]?.accepted[0]).not.toContain(RELEASE_PROOF_COMMAND)
		for (const name of [
			'test',
			'test:src',
			'check',
			'build',
			'format',
			'format:check',
			'lint',
			'lint:check',
			'clean',
			'copy',
		]) {
			expect(region.map((script) => script.name)).not.toContain(name)
		}
	})

	it('accepts no study step in generated publish chain predecessors', () => {
		const gates = 'npm run format:check && npm run lint:check && npm run check && npm run build'
		const studied = blueprintToWritableScripts(buildBlueprint({ studies: true }))
		const prepublish = studied.find(({ name }) => name === 'prepublishOnly')
		expect(prepublish?.command).toBe(`${gates} && npm test && ${RELEASE_PROOF_COMMAND}`)
		expect(prepublish?.accepted).toEqual([`${gates} && npm test`])
		expect(studied.find(({ name }) => name === 'test:studies')?.command).toBe(
			'vitest run --config vite.config.ts --no-cache --project studies',
		)

		const plain = blueprintToWritableScripts(buildBlueprint())
		expect(plain.find(({ name }) => name === 'prepublishOnly')?.accepted).toEqual([
			`${gates} && npm test`,
		])
		expect(plain.map(({ name }) => name)).not.toContain('test:studies')
	})

	it('names direct project and workbench scripts for a private application', () => {
		expect(
			blueprintToWritableScripts(buildBlueprint({ src: [], app: ['core'] })).map(
				(script) => script.name,
			),
		).toEqual(['test:app:core', 'test:policy', 'test:config', 'test:probe', 'test:bench'])
	})
})

describe('replaceManifestScripts', () => {
	it('reads a value that spells another script name as a value', () => {
		expect(
			replaceManifestScripts('{"scripts":{"test":"build","build":"vite build"}}', [
				{ name: 'build', command: 'vite build --x', accepted: ['vite build'] },
			]),
		).toBe('{"scripts":{"test":"build","build":"vite build --x"}}')
	})

	it('replaces a recognized predecessor and appends an absent script, moving no other byte', () => {
		const written = replaceManifestScripts(SCRIPT_MANIFEST, SCRIPT_REGION)

		// The expectation is the input with exactly the replaced ranges edited, so
		// the assertion is byte identity everywhere else rather than a spot check.
		expect(written).toBe(
			SCRIPT_MANIFEST.replace(
				'\t\t"prepublishOnly": "npm test"\n',
				`\t\t"prepublishOnly": "npm test && ${RELEASE_PROOF_COMMAND}",\n\t\t"test:distribution": "vitest run --project distribution"\n`,
			),
		)
		expect(written).toContain('"description": "Kept exactly as written, punctuation and all."')
		expect(written).toContain('"test": "vitest run"')
		expect(written).toContain('"@orkestrel/emitter": "^0.0.5"')
	})

	it('accepts the chain the generated manifest carried before the proof existed', () => {
		const blueprint = buildBlueprint({ src: ['core'] })
		const region = blueprintToWritableScripts(blueprint)
		const current = blueprintToManifest(blueprint)
		const legacyBuild = blueprintToScripts(blueprint).build
		if (legacyBuild === undefined)
			throw new Error('The publishing blueprint carries no build script')
		const previous = current
			.replace('"prepack": "npm run build"', `"prepack": ${JSON.stringify(legacyBuild)}`)
			.replaceAll(/\t\t"test:distribution": .*\n/gu, '')
			.replace(` && ${RELEASE_PROOF_COMMAND}`, '')
		const written = replaceManifestScripts(previous, region)
		const distribution = region.find((script) => script.name === 'test:distribution')
		const prepublish = region.find((script) => script.name === 'prepublishOnly')

		expect(previous).not.toContain('test:distribution')
		expect(previous).toContain(`"prepack": ${JSON.stringify(legacyBuild)}`)
		expect(written).toBeDefined()
		expect(written).toContain(RELEASE_PROOF_COMMAND)
		expect(JSON.parse(written ?? '')).toMatchObject({
			scripts: {
				prepack: 'npm run build',
				'test:distribution': distribution?.command,
				prepublishOnly: prepublish?.command,
			},
		})
	})

	it('retains publish chains carrying a study step for the configuration proof to refuse', () => {
		const gates = 'npm run format:check && npm run lint:check && npm run check && npm run build'
		const region = blueprintToWritableScripts(buildBlueprint({ studies: true }))
		const earlier = [
			`${gates} && npm test && npm run test:studies && ${RELEASE_PROOF_COMMAND}`,
			`${gates} && npm test && npm run test:studies`,
		]
		for (const chain of earlier) {
			const manifest = JSON.stringify({ scripts: { prepublishOnly: chain } }, null, '\t')
			const written = replaceManifestScripts(manifest, region)
			expect(JSON.parse(written ?? '')).toMatchObject({ scripts: { prepublishOnly: chain } })
		}

		// A chain the package customized is retained, so the upgrade is not a blanket overwrite.
		const customized = JSON.stringify(
			{ scripts: { prepublishOnly: `${gates} && npm test && npm run verify` } },
			null,
			'\t',
		)
		expect(JSON.parse(replaceManifestScripts(customized, region) ?? '')).toMatchObject({
			scripts: { prepublishOnly: `${gates} && npm test && npm run verify` },
		})
	})

	it('upgrades the published predecessor of test:bench and retains an unknown value', () => {
		const region = blueprintToWritableScripts(buildBlueprint({ src: ['core'] }))
		const planned =
			'vitest bench --config vite.config.ts --no-cache --project "probe (bench)" --mode benchmark'
		expect(blueprintToScripts(buildBlueprint({ src: ['core'] }))['test:bench']).toBe(planned)
		const earlier = 'vitest bench --config vite.config.ts --no-cache --project probe'
		const manifest = JSON.stringify({ scripts: { 'test:bench': earlier } }, null, '\t')
		expect(JSON.parse(replaceManifestScripts(manifest, region) ?? '')).toMatchObject({
			scripts: { 'test:bench': planned },
		})

		// A value the package customized is retained, so the upgrade is not a blanket overwrite.
		const unknown =
			'vitest bench --config vite.config.ts --no-cache --project probe --reporter=json'
		const customized = JSON.stringify({ scripts: { 'test:bench': unknown } }, null, '\t')
		const retained = replaceManifestScripts(customized, region)
		expect(JSON.parse(retained ?? '')).toMatchObject({ scripts: { 'test:bench': unknown } })
		expect(retained).not.toContain(planned.slice(planned.indexOf('--project')))
	})

	it('leaves a manifest that already carries every command exactly as it found it', () => {
		const written = replaceManifestScripts(SCRIPT_MANIFEST, SCRIPT_REGION)

		expect(replaceManifestScripts(written ?? '', SCRIPT_REGION)).toBe(written)
	})

	it('retains a differing value while appending an absent script', () => {
		const customized = SCRIPT_MANIFEST.replace(
			'"prepublishOnly": "npm test"',
			'"prepublishOnly": "npm test && npm run verify"',
		)
		const written = replaceManifestScripts(customized, SCRIPT_REGION)

		expect(written).toBe(
			customized.replace(
				'"prepublishOnly": "npm test && npm run verify"\n',
				'"prepublishOnly": "npm test && npm run verify",\n\t\t"test:distribution": "vitest run --project distribution"\n',
			),
		)
		expect(written).toContain('"prepublishOnly": "npm test && npm run verify"')
	})

	it('refuses a script declared as something other than a string', () => {
		const malformed = SCRIPT_MANIFEST.replace('"prepublishOnly": "npm test"', '"prepublishOnly": 1')

		expect(replaceManifestScripts(malformed, SCRIPT_REGION)).toBeUndefined()
	})

	it('refuses text carrying no readable scripts object', () => {
		expect(replaceManifestScripts('{\n\t"name": "sample"\n}\n', SCRIPT_REGION)).toBeUndefined()
		expect(replaceManifestScripts('not json', SCRIPT_REGION)).toBeUndefined()
	})

	// Every named script is absent from an empty region, and `ManifestScript` says an
	// absent script is always writable. The region therefore takes the whole set as its
	// first entries rather than refusing the write.
	it('writes every named script into an empty region, moving no byte outside it', () => {
		const empty = SCRIPT_MANIFEST.replace(SCRIPT_SECTION, '"scripts": {}')

		// The expectation is the emptied manifest with exactly the region's interior
		// filled, so the assertion is byte identity everywhere else rather than a spot
		// check. The first entry carries no leading comma.
		expect(replaceManifestScripts(empty, SCRIPT_REGION)).toBe(
			empty.replace(
				'"scripts": {}',
				`"scripts": {\n\t\t"prepublishOnly": "npm test && ${RELEASE_PROOF_COMMAND}",\n\t\t"test:distribution": "vitest run --project distribution"\n\t}`,
			),
		)
	})

	// The indentation comes from the region's own opening line, because no sibling entry
	// exists to copy it from. A top-level key sits one level in, so that line's leading
	// whitespace is one level and an entry inside the region sits at two.
	it('derives an empty region indentation from the line its own brace opens on', () => {
		const spaced = '{\n  "scripts": {}\n}\n'

		expect(replaceManifestScripts(spaced, [SCRIPT_PROOF])).toBe(
			'{\n  "scripts": {\n    "test:distribution": "vitest run --project distribution"\n  }\n}\n',
		)
		// The region's interior is the write's own range, so a brace pair already split
		// over lines lands the same bytes as a closed one rather than keeping whatever
		// whitespace sat between the braces.
		expect(replaceManifestScripts('{\n\t"scripts": {\n\t}\n}\n', [SCRIPT_PROOF])).toBe(
			'{\n\t"scripts": {\n\t\t"test:distribution": "vitest run --project distribution"\n\t}\n}\n',
		)
	})

	// A manifest carrying no line break before the region is written on one line, exactly
	// as the append path writes a one-line region it finds already populated.
	it('writes an empty region inline when no line break precedes it', () => {
		const inline = '{"name":"sample","scripts":{}}\n'

		expect(replaceManifestScripts(inline, [SCRIPT_PROOF])).toBe(
			'{"name":"sample","scripts":{"test:distribution": "vitest run --project distribution"}}\n',
		)
	})

	it('reads only the top-level scripts object', () => {
		const nested = `{
	"workspaces": {
		"scripts": {
			"prepublishOnly": "echo nested"
		}
	},
	"scripts": {
		"test": "vitest run",
		"prepublishOnly": "npm test"
	}
}
`
		const written = replaceManifestScripts(nested, SCRIPT_REGION)

		expect(written).toContain('"prepublishOnly": "echo nested"')
		expect(written).toContain(`"prepublishOnly": "npm test && ${RELEASE_PROOF_COMMAND}"`)
	})

	// A qualified name belongs to the family its prefix names, and the developer
	// reading the manifest afterwards expects to find it among its siblings rather
	// than behind the lifecycle scripts that close the section.
	it('appends a qualified script after the last declared member of its own family', () => {
		const declared = buildBlueprint({ src: ['core'] })
		const manifest = blueprintToManifest(declared)
		const region = blueprintToWritableScripts(buildBlueprint({ src: ['core'], setup: ['node'] }))
		const written = replaceManifestScripts(manifest, region)
		const proof = region.find((script) => script.name === 'test:setup')

		expect(Object.keys(JSON.parse(manifest).scripts)).not.toContain('test:setup')
		expect(JSON.parse(written ?? '').scripts['test:setup']).toBe(proof?.command)
		expect(Object.keys(JSON.parse(written ?? '').scripts)).toEqual([
			'clean',
			'copy',
			'format',
			'format:check',
			'lint',
			'lint:check',
			'check',
			'check:src',
			'check:src:core',
			'test',
			'test:src',
			'test:src:core',
			'test:policy',
			'test:config',
			'test:probe',
			'test:bench',
			'test:distribution',
			'test:setup',
			'build',
			'build:src',
			'build:src:core',
			'prepack',
			'prepublishOnly',
		])
	})

	// The fallback is the section's own end, and an unqualified name has no family
	// to join, so both keep the placement the append path always had.
	it('appends at the section end when no declared key shares the family', () => {
		const written = replaceManifestScripts(SCRIPT_MANIFEST, SCRIPT_REGION)

		expect(Object.keys(JSON.parse(SCRIPT_MANIFEST).scripts)).toEqual(['test', 'prepublishOnly'])
		expect(Object.keys(JSON.parse(written ?? '').scripts)).toEqual([
			'test',
			'prepublishOnly',
			'test:distribution',
		])
	})

	it('returns the text untouched when the region names nothing', () => {
		expect(replaceManifestScripts(SCRIPT_MANIFEST, [])).toBe(SCRIPT_MANIFEST)
	})
})

describe('blueprintToDevDependencies browse server', () => {
	const range = BROWSE_DEV_DEPENDENCIES['@orkestrel/browser']

	it('reads the browser package range from the manifest table', () => {
		expect(range).toMatch(ORKESTREL_RANGE_PATTERN)
	})

	it.each([
		['a published browser environment', buildBlueprint({ src: ['core', 'browser'] })],
		['a private browser application', buildBlueprint({ src: [], app: ['core', 'browser'] })],
	])('adds the browser package to %s', (_label, blueprint) => {
		expect(blueprintToDevDependencies(blueprint)['@orkestrel/browser']).toBe(range)
	})

	it('adds the browser package to a Vue extension workspace', () => {
		const blueprint = buildBlueprint({
			src: [],
			app: ['core', 'browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
		})

		expect(blueprintToMachinery(blueprint).frameworks).toStrictEqual(['vue'])
		expect(blueprintToDevDependencies(blueprint)['@orkestrel/browser']).toBe(range)
	})

	it.each([
		['the base sheet', buildBlueprint({ src: [], styles: true })],
		['themes alone', buildBlueprint({ src: [], themes: true })],
		[
			'a named sheet',
			buildBlueprint({ src: [], extensions: [{ surface: 'styles', name: 'paper' }] }),
		],
	])('adds the browser package to a styles-only workspace with %s', (_label, blueprint) => {
		expect(blueprintToDevDependencies(blueprint)['@orkestrel/browser']).toBe(range)
	})

	it.each([
		['a core-only library', buildBlueprint({ src: ['core'] })],
		['a server application', buildBlueprint({ src: [], app: ['core', 'server'] })],
		['a browser setup runtime alone', buildBlueprint({ src: ['core'], setup: ['browser'] })],
	])('omits the browser package from %s', (_label, blueprint) => {
		expect(blueprintToDevDependencies(blueprint)).not.toHaveProperty('@orkestrel/browser')
	})

	it('omits the browser package from the workspace that publishes it', () => {
		const planned = blueprintToDevDependencies(
			buildBlueprint({ name: 'browser', src: ['core', 'browser'] }),
		)

		expect(planned).not.toHaveProperty('@orkestrel/browser')
	})

	it.each([
		[
			'a direct runtime dependency',
			buildBlueprint({ name: 'mcp', src: ['core', 'browser', 'server'] }),
		],
		[
			'a transitive runtime dependency',
			buildBlueprint({ name: 'abort', src: ['core', 'browser'] }),
		],
	])('omits the browser package from %s of the browser package', (_label, blueprint) => {
		expect(blueprintToDevDependencies(blueprint)).not.toHaveProperty('@orkestrel/browser')
	})

	it('adds the browser package to a fleet browser workspace outside its runtime closure', () => {
		const blueprint = buildBlueprint({ name: 'indexeddb', src: ['core', 'browser'] })

		expect(blueprintToDevDependencies(blueprint)['@orkestrel/browser']).toBe(range)
	})
})

describe('blueprintToDevDependencies capture runner', () => {
	it('adds the capture seed to private and published browser application journeys', () => {
		expect(
			blueprintToDevDependencies(buildBlueprint({ src: [], app: ['browser'], journey: true })),
		).toHaveProperty('@orkestrel/capture', '^0.0.33')
		expect(
			blueprintToDevDependencies(
				buildBlueprint({ src: ['core'], app: ['browser'], journey: true }),
			),
		).toHaveProperty('@orkestrel/capture', '^0.0.33')
	})

	it('requires both the journey axis and a browser application', () => {
		expect(
			blueprintToDevDependencies(buildBlueprint({ src: [], app: ['browser'], journey: false })),
		).not.toHaveProperty('@orkestrel/capture')
		expect(
			blueprintToDevDependencies(
				buildBlueprint({ src: ['browser'], app: ['server'], journey: true }),
			),
		).not.toHaveProperty('@orkestrel/capture')
	})

	it('withholds capture from its runtime closure and from capture itself', () => {
		for (const name of CAPTURE_UPSTREAM) {
			const blueprint = buildBlueprint({
				name: name.slice('@orkestrel/'.length),
				src: ['core'],
				app: ['browser'],
				journey: true,
			})
			expect(blueprintToDevDependencies(blueprint)).not.toHaveProperty('@orkestrel/capture')
		}
	})

	it('adds capture to a fleet journey workspace outside the runtime closure', () => {
		expect(CAPTURE_UPSTREAM).not.toContain('@orkestrel/inbox')
		expect(
			blueprintToDevDependencies(
				buildBlueprint({ name: 'inbox', src: ['core'], app: ['browser'], journey: true }),
			),
		).toHaveProperty('@orkestrel/capture', '^0.0.33')
	})

	it('keeps an unscoped application distinct from a fleet runtime dependency', () => {
		expect(
			blueprintToDevDependencies(
				buildBlueprint({ name: 'contract', src: [], app: ['browser'], journey: true }),
			),
		).toHaveProperty('@orkestrel/capture', '^0.0.33')
	})

	it('declares a capture runtime once', () => {
		expect(
			blueprintToDevDependencies(
				buildBlueprint({
					app: ['browser'],
					journey: true,
					dependencies: [{ name: '@orkestrel/capture', range: '^0.0.1' }],
				}),
			),
		).not.toHaveProperty('@orkestrel/capture')
	})
})

describe('blueprintToDevDependencies compile tooling', () => {
	it.each<readonly Axis[]>([['src'], ['app'], ['src', 'app']])(
		'holds TypeScript at 6 for the Vue axes %s',
		(...axes) => {
			const blueprint = createBlueprint('panel', {
				src: ['browser'],
				app: ['browser'],
				extensions: [{ surface: 'browser', name: 'vue', axes }],
			})
			expect(blueprintToDevDependencies(blueprint).typescript).toBe('^6.0.3')
			expect(blueprintToToolchainHolds(blueprint)).toMatchObject({
				typescript: { framework: 'vue', range: '^6.0.3' },
			})
		},
	)

	it('plans TypeScript 7 and no hold without a selected browser framework', () => {
		for (const blueprint of [
			createBlueprint('router', { src: ['core'] }),
			createBlueprint('service', { src: [], app: ['server'] }),
			createBlueprint('panel', { src: ['browser'], app: ['browser'] }),
			createBlueprint('sheet', { styles: true }),
		]) {
			expect(blueprintToDevDependencies(blueprint).typescript).toBe('^7.1.2')
			expect(blueprintToToolchainHolds(blueprint)).toStrictEqual({})
		}
	})

	it('keeps library publishing tools in a source workspace', () => {
		const planned = blueprintToDevDependencies(buildBlueprint({ src: ['core'], app: [] }))

		expect(planned['@microsoft/api-extractor']).toBe('^7.61.2')
	})

	it('omits library publishing tools from an app-only workspace', () => {
		const planned = blueprintToDevDependencies(
			buildBlueprint({ src: [], app: ['core', 'browser'], bin: [] }),
		)

		expect(planned['@microsoft/api-extractor']).toBeUndefined()
	})

	it('plans contract in every workspace except the contract workspace', () => {
		for (const blueprint of [
			createBlueprint('router', { src: ['core'] }),
			createBlueprint('service', { src: [], app: ['server'] }),
		]) {
			expect(blueprintToDevDependencies(blueprint)['@orkestrel/contract']).toBe('^0.0.33')
		}
		expect(
			blueprintToDevDependencies(createBlueprint('contract', { src: ['core'] }))[
				'@orkestrel/contract'
			],
		).toBeUndefined()
	})

	it('keeps library publishing tools in an executable workspace', () => {
		const planned = blueprintToDevDependencies(buildBlueprint({ src: [], app: [], bin: ['main'] }))

		expect(planned['@microsoft/api-extractor']).toBe('^7.61.2')
	})

	it('keeps the Vue extension toolchain in an app-only workspace', async () => {
		const planned = blueprintToDevDependencies(
			buildBlueprint({
				src: [],
				app: ['core', 'browser'],
				bin: [],
				extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
			}),
		)

		// The claim is membership: an app-only workspace keeps the browser toolchain
		// and the shared base. The names are pinned here because membership is the
		// claim; the ranges live in the fixture, which states every name and range
		// rather than reading them back from the table the emitter read. A floor
		// raise moves the fixture, which is the point: regenerate it with
		// `npm run test:src:core -- -u` and review the diff, which is where a
		// workspace receives the raise.
		expect(Object.keys(planned)).toEqual(
			expect.arrayContaining(['@orkestrel/html', 'vue', '@orkestrel/test']),
		)
		await expect(JSON.stringify(planned, undefined, '\t') + '\n').toMatchFileSnapshot(
			'fixtures/toolchain.txt',
		)
	})

	it('keeps a shared toolchain pin when a foreign peer declares its floor', () => {
		const planned = blueprintToDevDependencies(
			buildBlueprint({ peers: [{ name: 'typescript', range: '>=6.0.0' }] }),
		)

		expect(planned.typescript).toBe('^7.1.2')
	})

	it('emits a conditional toolchain pin beside a foreign peer floor', () => {
		const manifest = blueprintToManifest(
			buildBlueprint({
				app: ['browser'],
				peers: [{ name: 'vue', range: '>=3.5.0' }],
				extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
			}),
		)

		expect(manifest).toContain('"vue": "^3.5.40"')
		expect(manifest).toContain('"peerDependencies": {\n\t\t"vue": ">=3.5.0"\n\t}')
	})

	it('adds a fleet peer that the shared toolchain does not pin', () => {
		const planned = blueprintToDevDependencies(
			buildBlueprint({ peers: [{ name: '@orkestrel/router', range: '^0.0.10' }] }),
		)

		expect(planned['@orkestrel/router']).toBe('^0.0.10')
	})

	it('emits a foreign peer floor while keeping its shared development pin', () => {
		const manifest = blueprintToManifest(
			buildBlueprint({ peers: [{ name: 'typescript', range: '>=6.0.0' }] }),
		)

		expect(manifest).toContain('"typescript": "^7.1.2"')
		expect(manifest).toContain('"peerDependencies": {\n\t\t"typescript": ">=6.0.0"\n\t}')
	})

	it('emits the supported Node and npm floors', () => {
		const manifest: unknown = JSON.parse(blueprintToManifest(buildBlueprint()))

		expect(manifest).toMatchObject({
			engines: { node: '>=22.18.0' },
			devEngines: {
				packageManager: { name: 'npm', version: '>=11.6.0', onFail: 'error' },
			},
		})
	})

	it('keeps a generated source workspace manifest byte-stable', async () => {
		const manifest = blueprintToManifest(createBlueprint('sample', { src: ['core'] }))

		// The fixture covers every emitted byte, the self-pin included, so a release
		// moves it. Regenerate it with `npm run test:src:core -- -u` and review the
		// diff; it is the tripwire for every other byte.
		await expect(manifest).toMatchFileSnapshot('fixtures/sourceManifest.txt')
	})
})

describe('blueprintToScripts config projects', () => {
	it('registers and gates setup proofs only when the blueprint selects them', async () => {
		const absent = createBlueprint('sample', { src: ['core'], setup: [] })
		const present = createBlueprint('sample', { src: ['core'], setup: ['node'] })
		const configuration = blueprintToRootVite(present)
		const scripts = blueprintToScripts(present)

		// A release moves the fixture through its floors and self-pin; regenerate it
		// with `npm run test:src:core -- -u` and review the diff.
		await expect(blueprintToManifest(absent)).toMatchFileSnapshot('fixtures/setupFalseManifest.txt')
		expect(blueprintToRootVite(absent)).not.toContain("name: { label: 'setup',")
		expect(blueprintToScripts(absent)).not.toHaveProperty('test:setup')
		expect(blueprintToGate(absent)).not.toContain('test:setup')
		expect(blueprintToScripts(absent).test).not.toMatch(/--project setup(?: |$)/u)
		expect(configuration).toContain('export function setup(override?: UserConfig): UserConfig {')
		expect(configuration).toContain("name: { label: 'setup', color: 'white' }")
		expect(configuration).toContain("include: ['tests/setup*.test.ts']")
		expect(configuration).toContain("setupFiles: ['./tests/setup.ts']")
		expect(configuration).toContain("environment: 'node'")
		expect(configuration).toContain('browser: { enabled: false }')
		expect(scripts['test:setup']).toBe(
			'vitest run --config vite.config.ts --no-cache --project setup',
		)
		expect(blueprintToGate(present)).toContain('test:setup')
		expect(scripts.test).toMatch(/--project setup(?: |$)/u)
	})

	it('emits the probe workbench outside every gate', () => {
		const scripts = blueprintToScripts(buildBlueprint())
		expect(scripts['test:bench']).toBe(
			'vitest bench --config vite.config.ts --no-cache --project "probe (bench)" --mode benchmark',
		)
		expect(scripts['test:probe']).toBe(
			'vitest run --config vite.config.ts --no-cache --reporter=verbose --project probe',
		)
		expect(scripts.test).not.toContain('test:bench')
		expect(scripts.test).not.toContain('test:probe')
		expect(scripts.prepublishOnly).not.toContain('test:bench')
		expect(scripts.prepublishOnly).not.toContain('test:probe')
	})

	it('runs every browser-hosted face bench in a Chromium bench project and no other', () => {
		const node =
			'vitest bench --config vite.config.ts --no-cache --project "probe (bench)" --mode benchmark'
		const browser =
			'vitest bench --config vite.config.ts --no-cache --project "probe (bench)" --project bench:browser --mode benchmark'
		const exclusion = 'exclude: [...defaultExclude, ...browserBenches],'
		const vue = { surface: 'browser', name: 'vue', axes: ['src', 'app'] } as const
		const cases = [
			[buildBlueprint({ src: ['core', 'browser'] }), ['src/browser']],
			[buildBlueprint({ src: [], app: ['browser'] }), ['app/browser']],
			[
				buildBlueprint({
					src: ['core', 'browser'],
					extensions: [{ surface: 'browser', name: 'vue', axes: ['src'] }],
				}),
				['src/browser', 'src/vue'],
			],
			[
				buildBlueprint({ src: ['core', 'browser'], app: ['core', 'browser'], extensions: [vue] }),
				['src/browser', 'src/vue', 'app/browser', 'app/vue'],
			],
			[
				buildBlueprint({
					src: ['core'],
					styles: true,
					extensions: [{ surface: 'styles', name: 'print' }],
				}),
				['src/styles', 'src/print'],
			],
			[buildBlueprint({ src: [], themes: true }), ['src/styles/themes']],
			[buildBlueprint(), []],
			[buildBlueprint({ src: ['core', 'server'], app: ['core', 'server'] }), []],
			[buildBlueprint({ setup: ['browser'] }), []],
		] as const
		for (const [blueprint, faces] of cases) {
			const globs = faces.map((face) => `tests/${face}/**/*.bench.ts`)
			const benched = globs.length > 0
			const label = JSON.stringify({ src: blueprint.src, app: blueprint.app, faces })
			const root = blueprintToRootVite(blueprint)
			const writable = blueprintToWritableScripts(blueprint).find(
				({ name }) => name === 'test:bench',
			)
			const start = root.indexOf('export function benchBrowser(')
			const body = start < 0 ? '' : root.slice(start, root.indexOf('\n}\n', start))
			const framework = blueprint.extensions.some(({ surface }) => surface === 'browser')
			const declared = /const browserBenches = \[([^\]]*)\]/u.exec(root)?.[1] ?? ''
			// A workspace excludes exactly its browser-hosted face benches from the Node workbench, and
			// a browser workspace upgrades the Node-only command a target already holds.
			expect({
				label,
				vitest: root.includes(
					`import { ${benched ? 'defaultExclude, ' : ''}defineConfig } from 'vitest/config'`,
				),
				benches: [...declared.matchAll(/'([^']+)'/gu)].map(([, glob]) => glob),
				include: root.includes(
					benched
						? "include: ['tmp/probes/**/*.bench.ts', 'tests/**/*.bench.ts'],"
						: "benchmark: { include: ['tmp/probes/**/*.bench.ts', 'tests/**/*.bench.ts'] },",
				),
				exclusion: root.includes(exclusion),
				helper: projectsToBenches(blueprintToProjects(blueprint)),
				planned: blueprintToProjects(blueprint).includes('bench:browser'),
				factory: start >= 0,
				registered: /projects: \[[^\]]*\bbenchBrowser\b/u.test(root),
				script: blueprintToScripts(blueprint)['test:bench'],
				command: writable?.command,
				accepted: writable?.accepted,
				body: [
					"name: { label: 'bench:browser', color: 'black' },",
					'include: [],',
					"setupFiles: ['./tests/setup.ts', './tests/setupBrowser.ts'],",
					'enabled: true,',
					'provider: playwright(browserOptions),',
					"instances: [{ browser: 'chromium', headless: true }],",
					'benchmark: { include: browserBenches },',
				].filter((line) => body.includes(line)).length,
				global: body.includes('globalSetup'),
				plugin: body.includes('plugins: [vue()],'),
				optimization: body.includes("optimizeDeps: { include: [...optimizeDeps.include, 'vue'] }"),
			}).toStrictEqual({
				label,
				vitest: true,
				benches: globs,
				include: true,
				exclusion: benched,
				helper: globs,
				planned: benched,
				factory: benched,
				registered: benched,
				script: benched ? browser : node,
				command: benched ? browser : node,
				accepted: [
					'vitest bench --config vite.config.ts --no-cache --project probe',
					benched ? node : browser,
				],
				body: benched ? 7 : 0,
				global: false,
				plugin: framework,
				optimization: framework,
			})
		}

		// The script follows a browser environment that arrives or leaves.
		for (const [from, to, blueprint] of [
			[node, browser, buildBlueprint({ src: ['core', 'browser'] })],
			[browser, node, buildBlueprint({ src: ['core'] })],
		] as const) {
			const manifest = JSON.stringify({ scripts: { 'test:bench': from } }, null, '\t')
			const region = blueprintToWritableScripts(blueprint)
			expect(JSON.parse(replaceManifestScripts(manifest, region) ?? '')).toMatchObject({
				scripts: { 'test:bench': to },
			})
		}
	})

	it.skipIf(Number(vitestManifest.version.split('.')[0]) < 5)(
		'executes a context benchmark and excludes ordinary probes [requires the Vitest 5 benchmark fixture]',
		() => {
			const scratch = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-bench-' })
			try {
				scratch.link('node_modules', resolve('node_modules'))
				stageRootConfig(createBlueprint('measure', { src: ['core'] }), scratch, 'selected')
				scratch.write('selected/tests/setup.ts', '')
				scratch.write(
					'selected/tmp/probes/workload.bench.ts',
					[
						"import { expect, it } from 'vitest'",
						"it('measures JSON', async ({ bench }) => {",
						"  expect(import.meta.env.MODE).toBe('benchmark')",
						"  await bench('parse', {}, () => JSON.parse('{\"value\":1}')).run()",
						'})',
					].join('\n'),
				)
				scratch.write(
					'selected/tmp/probes/control.test.ts',
					"import { it } from 'vitest'\nit('ordinary control', () => { throw new Error('ordinary probe reached') })\n",
				)
				const root = join(scratch.path, 'selected')
				const bench = spawnSync(
					process.execPath,
					[
						resolve('node_modules/vitest/vitest.mjs'),
						'bench',
						'--run',
						'--config',
						'vite.config.ts',
						'--project',
						'probe (bench)',
						'--reporter=verbose',
						'--mode',
						'benchmark',
					],
					{ cwd: root, encoding: 'utf8', windowsHide: true },
				)
				expect(bench.status, `${bench.stdout}${bench.stderr}`).toBe(0)
				expect(bench.stdout).toContain('measures JSON')
				expect(bench.stdout).toContain('parse')
				const control = spawnSync(
					process.execPath,
					[
						resolve('node_modules/vitest/vitest.mjs'),
						'run',
						'--config',
						'vite.config.ts',
						'--project',
						'probe',
					],
					{ cwd: root, encoding: 'utf8', windowsHide: true },
				)
				expect(control.status).toBeGreaterThan(0)
				expect(control.stdout + control.stderr).toContain('ordinary probe reached')
			} finally {
				scratch.destroy()
			}
		},
		30_000,
	)

	it('rebuilds publishing workspaces before packing', () => {
		const published = blueprintToScripts(buildBlueprint())
		const application = blueprintToScripts(createBlueprint('demo', { src: [], app: ['core'] }))

		expect(published.prepack).toBe('npm run build')
		expect(application.prepack).toBeUndefined()
		expect(published.test).not.toContain('prepack')
		expect(published.prepublishOnly).not.toContain('prepack')
	})

	it('invents no test project from vendor names alone', () => {
		const scripts = blueprintToScripts(buildBlueprint({ vendors: ['ollama'] }))
		expect(scripts['test:service']).toBeUndefined()
		expect(scripts['test:service:ollama']).toBeUndefined()
		expect(scripts.prepublishOnly).not.toContain('test:service')
	})

	// The vendor list and the live-service axis are separate facts, so each is measured
	// against the other's absence rather than only against its own presence.
	it('gates each live service on its own suite rather than on a vendor list', () => {
		const vitest = 'vitest run --config vite.config.ts --no-cache'
		const live = blueprintToScripts(buildBlueprint({ services: ['ollama', 'search'] }))
		const services = Object.entries(live).filter(([name]) => name.startsWith('test:service'))
		expect(services).toStrictEqual([
			['test:service:ollama', `${vitest} --project service:ollama`],
			['test:service:search', `${vitest} --project service:search`],
		])
		expect(live).not.toHaveProperty('test:service')
		expect(live.test).not.toContain('test:service')
		expect(live.prepublishOnly?.split(' && ').slice(-2)).toStrictEqual([
			'npm run test:service:ollama',
			'npm run test:service:search',
		])

		const vendors = blueprintToScripts(buildBlueprint({ vendors: ['ollama'], services: [] }))
		expect(Object.keys(vendors).filter((name) => name.startsWith('test:service'))).toStrictEqual([])
		expect(vendors.prepublishOnly).not.toContain('test:service')
	})

	// The one proof that leaves `integration`'s gate rather than joining it: it
	// measures this package against official tooling and drives nothing external,
	// so it costs a hermetic run and belongs to `test`.
	it('runs the conformance proof from the default gate and never from the publish gate alone', () => {
		const measured = blueprintToScripts(buildBlueprint({ conformance: true }))
		expect(measured['test:conformance']).toBe(
			'vitest run --config vite.config.ts --no-cache --project conformance',
		)
		expect(measured.test).toContain('--project conformance')
		expect(measured.prepublishOnly).toContain('npm test')
		expect(measured.prepublishOnly).not.toContain('npm run test:conformance')

		const absent = blueprintToScripts(buildBlueprint())
		expect(absent['test:conformance']).toBeUndefined()
		expect(absent.test).not.toContain('conformance')
	})

	it('emits studies on demand without a chain step in a publishing workspace', () => {
		const gates = 'npm run format:check && npm run lint:check && npm run check && npm run build'
		const studied = blueprintToScripts(buildBlueprint({ studies: true }))
		expect(studied['test:studies']).toBe(
			'vitest run --config vite.config.ts --no-cache --project studies',
		)
		expect(studied.test).not.toContain('test:studies')
		expect(studied.prepublishOnly).toBe(`${gates} && npm test && ${RELEASE_PROOF_COMMAND}`)

		const served = blueprintToScripts(buildBlueprint({ studies: true, services: ['ollama'] }))
		expect(served.prepublishOnly).toBe(
			`${gates} && npm test && ${RELEASE_PROOF_COMMAND} && npm run test:service:ollama`,
		)
		for (const command of Object.values(served)) {
			expect(command).not.toContain('npm run test:studies')
		}

		const absent = blueprintToScripts(buildBlueprint())
		expect(absent['test:studies']).toBeUndefined()
		expect(absent.prepublishOnly).toBe(`${gates} && npm test && ${RELEASE_PROOF_COMMAND}`)
	})

	it('emits studies on demand without a chain step in a private workspace', () => {
		const studied = blueprintToScripts(buildBlueprint({ src: [], app: ['core'], studies: true }))
		expect(studied['test:studies']).toBe(
			'vitest run --config vite.config.ts --no-cache --project studies',
		)
		expect(studied).not.toHaveProperty('prepublishOnly')
		expect(studied.test).toBe(
			'vitest run --config vite.config.ts --no-cache --project app:core --project policy --project config',
		)

		const served = blueprintToScripts(
			buildBlueprint({ src: [], app: ['core'], studies: true, services: ['ollama', 'search'] }),
		)
		expect(served.test).toBe(
			'vitest run --config vite.config.ts --no-cache --project app:core --project policy --project config && npm run test:service:ollama && npm run test:service:search',
		)
		for (const command of Object.values(served)) {
			expect(command).not.toContain('npm run test:studies')
		}

		const absent = blueprintToScripts(buildBlueprint({ src: [], app: ['core'] }))
		expect(absent['test:studies']).toBeUndefined()
		expect(absent.test).not.toContain('test:studies')
	})

	it('registers and gates the planned guides proof', () => {
		const blueprint = buildBlueprint({ guides: true })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(configuration).toContain('export function guides(override?: UserConfig): UserConfig {')
		expect(configuration).toContain("include: ['tests/guides.test.ts']")
		expect(configuration).toContain(
			'projects: [srcCore, policy, config, guides, distribution, probe]',
		)
		expect(configuration).not.toContain('isExactCaseFile')
		expect(scripts['test:guides']).toBe('node --experimental-strip-types tests/guides.test.ts')
		expect(scripts.test).toContain('npm run test:guides')
	})

	it('registers and gates the planned skills proof and its scoped typecheck', () => {
		const blueprint = buildBlueprint({ skills: true })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)
		const artifacts = blueprintToConfigArtifacts(blueprint)

		expect(configuration).toContain('export function skills(override?: UserConfig): UserConfig {')
		expect(configuration).toContain("include: ['tests/agents/**/*.test.ts']")
		expect(configuration).toContain(
			'projects: [srcCore, policy, config, skills, distribution, probe]',
		)
		expect(scripts['test:skills']).toBe(
			'vitest run --config vite.config.ts --no-cache --project skills',
		)
		expect(scripts.test).toContain('--project config --project skills')
		expect(scripts['check:skills']).toBe('tsc --noEmit -p configs/agents/tsconfig.skills.json')
		expect(scripts.check).toContain('npm run check:skills')
		expect(artifacts.map(({ path }) => path)).toContain('configs/agents/tsconfig.skills.json')

		const absent = buildBlueprint()
		expect(blueprintToRootVite(absent)).not.toContain("name: { label: 'skills',")
		expect(blueprintToScripts(absent)['test:skills']).toBeUndefined()
		expect(blueprintToScripts(absent).check).not.toContain('check:skills')
		expect(blueprintToConfigArtifacts(absent).map(({ path }) => path)).not.toContain(
			'configs/agents/tsconfig.skills.json',
		)
	})

	it('omits the unplanned guides proof', () => {
		const blueprint = createBlueprint('sample', { src: ['core'] })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(blueprint.guides).toBe(false)
		expect(configuration).not.toContain("name: { label: 'guides',")
		expect(scripts['test:guides']).toBeUndefined()
		expect(scripts.test).not.toContain('test:guides')
	})

	// The package-owned proof joins the writable script region. Its accepted predecessor
	// admits the released generated command without admitting a customized value.
	it('emits the guides command and accepts its generated predecessor', () => {
		const documented = buildBlueprint({ guides: true })
		const undocumented = buildBlueprint({ guides: false })
		const scripts = blueprintToScripts(documented)
		const writable = blueprintToWritableScripts(documented)
		const entry = writable.filter(({ name }) => name === 'test:guides')

		expect(entry).toEqual([
			{
				name: 'test:guides',
				command: 'node --experimental-strip-types tests/guides.test.ts',
				accepted: ['vitest run --config vite.config.ts --no-cache --reporter=dot --project guides'],
			},
		])
		const previous =
			'{\n\t"scripts": {\n\t\t"test:guides": "vitest run --config vite.config.ts --no-cache --reporter=dot --project guides"\n\t}\n}\n'
		const customized = previous.replace(
			'vitest run --config vite.config.ts --no-cache --reporter=dot --project guides',
			'node scripts/custom-guides.js',
		)
		expect(replaceManifestScripts(previous, entry)).toContain(
			'"test:guides": "node --experimental-strip-types tests/guides.test.ts"',
		)
		expect(replaceManifestScripts(customized, entry)).toBe(customized)
		expect(scripts).not.toHaveProperty('docs')
		expect(blueprintToScripts(undocumented)).not.toHaveProperty('docs')
		expect(blueprintToWritableScripts(undocumented).map((script) => script.name)).not.toContain(
			'docs',
		)
		expect(scripts.test).not.toContain('npm run docs')
		expect(scripts.prepublishOnly).not.toContain('npm run docs')
	})

	it('turns off the file-system module cache in the root test configuration', () => {
		const configuration = blueprintToRootVite(buildBlueprint({ src: ['core', 'browser'] }))

		expect(configuration).toContain(
			'\ttest: {\n\t\t// Keep off: Vitest fsModuleCache misses --no-save installs',
		)
		expect(configuration).toContain('\t\tfsModuleCache: false,\n\t\tprojects: [')
	})

	it('wires createProgressPlugin from the package entry, and filters traces inline for test itself', () => {
		const consumer = blueprintToRootVite(buildBlueprint({ src: ['core'] }))
		const selfTest = blueprintToRootVite(
			createBlueprint('test', { src: ['core', 'browser', 'server'] }),
		)

		expect(consumer).toContain("import { createProgressPlugin } from '@orkestrel/test/server'\n")
		expect(consumer).toContain('\tplugins: [createProgressPlugin()],\n')
		expect(consumer).not.toContain('onConsoleLog(')
		expect(selfTest).not.toContain('createProgressPlugin')
		expect(selfTest).not.toContain('./src/server/index.js')
		expect(selfTest).toContain('\t\tonConsoleLog(log) {\n')
		expect(selfTest).toContain('\\u0000orkestrel:trace:')
	})

	it('registers the distribution proof only in the release-mode publish gate', () => {
		const blueprint = buildBlueprint({ src: ['core'] })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(configuration).toContain(
			'export function distribution(override?: UserConfig): UserConfig {',
		)
		expect(configuration).toContain("include: ['tests/distribution.test.ts']")
		expect(configuration).toContain('projects: [srcCore, policy, config, distribution, probe]')
		expect(scripts['test:distribution']).toBe(
			'vitest run --config vite.config.ts --no-cache --project distribution',
		)
		expect(scripts.test).not.toContain('test:distribution')
		expect(scripts.prepublishOnly).toContain('npm run test:distribution -- --mode release')
	})

	it('withholds publish-only machinery from a private workspace', () => {
		const blueprint = createBlueprint('demo', { app: ['core'], services: ['ollama'] })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(configuration).toContain('export function serviceOllama(override?: UserConfig)')
		expect(configuration).not.toContain("name: { label: 'distribution',")
		expect(scripts).not.toHaveProperty('prepublishOnly')
		expect(scripts).not.toHaveProperty('test:distribution')
		expect(scripts.test?.split(' && ').at(-1)).toBe('npm run test:service:ollama')
		expect(scripts['test:service:ollama']).toBe(
			'vitest run --config vite.config.ts --no-cache --project service:ollama',
		)
	})

	it('keeps publish proofs in the publish gate for a source workspace', () => {
		const blueprint = createBlueprint('demo', { src: ['core'], services: ['ollama'] })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(configuration).toContain("name: { label: 'distribution', color: 'cyan' }")
		expect(scripts.test).not.toContain('test:service')
		expect(scripts.prepublishOnly).toContain('npm run test:distribution -- --mode release')
		expect(scripts.prepublishOnly?.split(' && ').at(-1)).toBe('npm run test:service:ollama')
	})

	it('omits the distribution proof from a workspace that packs no published source', () => {
		const blueprint = buildBlueprint({ src: [], app: ['core'] })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(configuration).not.toContain("name: { label: 'distribution',")
		expect(scripts['test:distribution']).toBeUndefined()
		expect(scripts.test).not.toContain('test:distribution')
		expect(scripts).not.toHaveProperty('prepublishOnly')
	})

	// Publishing decides the artifact exactly as it decides the project, so the two
	// cannot disagree: a workspace registering the project always receives a proof
	// for it to run, and a workspace registering neither receives no orphan file.
	it('plans the packed-package proof for a publishing workspace and for no other', () => {
		for (const selection of DISTRIBUTION_SELECTIONS) {
			const artifacts = blueprintToTestArtifacts(createBlueprint('proof', selection))
			expect(artifacts.find(({ path }) => path === 'tests/setupDistribution.ts')).toEqual({
				path: 'tests/setupDistribution.ts',
				group: 'tests',
				ownership: 'content',
				origin: 'template',
				content: expect.stringContaining('export function createDistributionSuite'),
			})
			expect(artifacts.some(({ path }) => path === 'tests/distribution.test.ts')).toBe(true)
			const browser = selection.src?.includes('browser') === true
			expect(
				artifacts
					.find(({ path }) => path === 'tests/setupDistribution.ts')
					?.content.includes("from 'playwright'"),
			).toBe(browser)
			expect(
				artifacts
					.find(({ path }) => path === 'tests/distribution.test.ts')
					?.content.includes('checkDistributionBrowser'),
			).toBe(browser)
		}
		expect(
			blueprintToTestArtifacts(createBlueprint('private-proof', { app: ['core'] })).filter(
				({ path }) => path.includes('Distribution') || path === 'tests/distribution.test.ts',
			),
		).toEqual([])
		const planned = blueprintToTestArtifacts(buildBlueprint({ src: ['core'] })).filter(
			({ path }) => path === 'tests/distribution.test.ts',
		)

		expect(planned).toHaveLength(1)
		expect(planned[0]?.ownership).toBe('presence')
		expect(planned[0]?.origin).toBe('template')
		expect(planned[0]?.group).toBe('tests')
		expect(
			blueprintToTestArtifacts(buildBlueprint({ src: [], app: ['core'] })).map(({ path }) => path),
		).not.toContain('tests/distribution.test.ts')
	})

	// Selection inside the generated proof reads the export TARGET, because
	// `@orkestrel/indexeddb` publishes its browser face at the root subpath and a
	// rule keyed on the subpath name drives that bundle through Node instead.
	it('writes a proof that selects a browser entry by its target rather than its name', () => {
		const [proof] = blueprintToTestArtifacts(buildBlueprint({ src: ['browser'] })).filter(
			({ path }) => path === 'tests/setupDistribution.ts',
		)
		const content = proof?.content ?? ''

		expect(content).toContain("const DISTRIBUTION_BROWSER_OUTPUT = './dist/src/browser/'")
		expect(content).toContain(
			'module !== undefined && module.startsWith(DISTRIBUTION_BROWSER_OUTPUT)',
		)
		expect(content).toMatch(/never off the subpath name/u)
		// The falsifying shape, stated as the whole class rather than as the one
		// spelling: any comparison of a subpath against a `./` literal is a rule keyed
		// on the name. Building a specifier from the root subpath is not one, so
		// `subpath === '.'` stays and every `'./…'` comparison is refused.
		expect(
			[...content.matchAll(/subpath\s*(?:===|!==|\.startsWith|\.includes)\s*\(?'[^']*'/gu)].map(
				([match]) => match,
			),
		).toStrictEqual(["subpath === '.'"])
		expect(content).toContain(
			"import { resolveBrowser, resolvePinnedBrowser } from '../configs/browsers.js'",
		)
		// Each consumer format resolves its own declaration, because TypeScript decides a
		// consumer's format from the declaration rather than from the runtime target: a
		// `.d.cts` declaration over an ES module target is accepted and a `.d.mts` one over
		// a CommonJS target is refused. The Node resolutions carry `node` between `types`
		// and the format condition and the bundler resolution does not, so a browser drive
		// compares against the declaration a bundler consumer reads. The locator takes the
		// installed root because a `.d.ts` declaration's format comes from the nearest
		// manifest above the declaration itself. `tests/src/core/templates.test.ts` drives
		// what it answers.
		expect(content).toContain("module: Object.freeze(['types', 'node', 'import']),")
		expect(content).toContain("commonjs: Object.freeze(['types', 'node', 'require']),")
		expect(content).toContain('const declaration = readDistributionDeclaration(mapping, installed)')
		// The workspace that publishes no browser face carries neither the launcher
		// nor its imports, so its own `lint:check` sees no binding it never uses.
		const [core] = blueprintToTestArtifacts(buildBlueprint({ src: ['core'] })).filter(
			({ path }) => path === 'tests/setupDistribution.ts',
		)
		const plain = core?.content ?? ''

		expect(plain).toContain("const DISTRIBUTION_BROWSER_OUTPUT = './dist/src/browser/'")
		expect(plain).not.toContain('playwright')
		expect(plain).not.toContain('configs/browsers.js')
	})

	// A subpath the loop skips leaves no trace of its own: no runtime test, no
	// declaration comparison, and no place in the resolution compile. So the proof
	// partitions every published subpath into what it drives, what it excludes, and
	// what it reports. The `./package.json` manifest pointer and a stylesheet target
	// are published for a reader rather than an importer, so what reddens is a target
	// a runtime loads for its names carrying no declaration. The extension on the
	// target's own file name decides which of those it is, and
	// `tests/src/core/templates.test.ts` drives that reading against real targets.
	it('writes a proof that partitions every published subpath rather than dropping one', () => {
		const [proof] = blueprintToTestArtifacts(buildBlueprint({ src: ['core'] })).filter(
			({ path }) => path === 'tests/setupDistribution.ts',
		)
		const content = proof?.content ?? ''

		expect(content).toContain(
			"const DISTRIBUTION_MODULE_EXTENSIONS = Object.freeze(['.js', '.mjs', '.cjs'])",
		)
		expect(content).toContain(
			'return dot === -1 || DISTRIBUTION_MODULE_EXTENSIONS.includes(name.slice(dot))',
		)
		expect(content).toContain('const subpaths = readings.map(({ subpath }) => subpath)')
		expect(content).toContain(
			'.filter(({ entry, files }) => entry === undefined && files.some(matchesDistributionModule))',
		)
		expect(content).toContain(
			'.filter(({ entry, files }) => entry === undefined && !files.some(matchesDistributionModule))',
		)
		expect(content).toContain('undeclared: stage.undeclared,')
		expect(content).toContain('partitioned: stage.subpaths.toSorted()')
		// The falsifying shape: a declaration test that leaves the loop with no bucket
		// for the subpath it walked past.
		expect(content).not.toContain("!declaration.endsWith('.d.ts')) continue")
		// The other falsifying shape: a walker that answers nothing for a fallback
		// list. Node reads an array in an exports entry as one, so a walker refusing it
		// collects no target, and the subpath is filed as excluded and never measured
		// while the totality assertion stays green.
		expect(content).toMatch(/if \(isArray\(entry\)\)\s+return entry\.flatMap/u)
		expect(content).toContain('if (isArray(entry)) {')
	})

	// Each Node drive filters installed entries by its runtime capability, so entries
	// resolved only by a browser reach neither Node drive, and a workspace publishing
	// no browser face carries no branch that drives one. Presence ownership never rewrites the proof, so a face published
	// later meets whichever variant was written: the guard reddens on it, and the
	// browser branch drives it. Every selection carries exactly one of them.
	it('writes a core-only proof that reddens on a browser face it cannot drive', () => {
		const outcomes = Array.from({ length: 2 ** ENVIRONMENTS.length - 1 }, (_slot, offset) => {
			const mask = offset + 1
			const src = ENVIRONMENTS.filter((_, index) => (mask & (1 << index)) !== 0)
			const [artifact] = blueprintToTestArtifacts(buildBlueprint({ src })).filter(
				({ path }) => path === 'tests/distribution.test.ts',
			)
			return { selection: src.join('+'), content: artifact?.content ?? '' }
		})
		const selections = outcomes.map(({ selection }) => selection)
		const guarded = outcomes
			.filter(({ content }) =>
				content.includes('publishes no browser face this proof cannot drive'),
			)
			.map(({ selection }) => selection)
		const driven = outcomes
			.filter(({ content }) => content.includes('publishes what it declares to a real browser'))
			.map(({ selection }) => selection)

		expect(guarded).toStrictEqual(['core', 'server', 'core+server'])
		expect(driven).toStrictEqual([
			'browser',
			'core+browser',
			'browser+server',
			'core+browser+server',
		])
		expect([...guarded, ...driven].sort()).toStrictEqual([...selections].sort())
	})

	it('registers an application-only integration proof in the default test gate', () => {
		const blueprint = buildBlueprint({
			src: [],
			app: ['core', 'browser', 'server'],
			integration: true,
		})
		const scripts = blueprintToScripts(blueprint)
		const integration = blueprintToTestArtifacts(blueprint).find(
			({ path }) => path === 'tests/integration.test.ts',
		)

		expect(blueprintToRootVite(blueprint)).toContain(
			'projects: [appCore, appBrowser, appServer, policy, config, integration, probe, benchBrowser]',
		)
		expect(integration?.content).toContain("import * as appCore from '@app/core'")
		expect(integration?.content).toContain("import * as appBrowser from '@app/browser'")
		expect(integration?.content).toContain("import * as appServer from '@app/server'")
		expect(integration?.content).toContain('Object.keys(appCore)')
		expect(integration?.content).not.toContain('spawnSync')
		expect(integration?.content).not.toContain('install')
		expect(integration?.content).not.toContain('tarball')
		expect(scripts['test:integration']).toBe(
			'vitest run --config vite.config.ts --no-cache --project integration',
		)
		expect(scripts.test).toContain('--project integration')
		expect(scripts).not.toHaveProperty('prepublishOnly')
	})

	it('runs a published integration project in the default test gate', () => {
		const blueprint = buildBlueprint({ src: ['core'], integration: true })
		const configuration = blueprintToRootVite(blueprint)
		const scripts = blueprintToScripts(blueprint)

		expect(configuration).toContain("name: { label: 'integration', color: 'blue' }")
		expect(configuration).toContain("include: ['tests/integration.test.ts']")
		expect(configuration).toContain(
			'projects: [srcCore, policy, config, distribution, integration, probe]',
		)
		expect(scripts['test:integration']).toBe(
			'vitest run --config vite.config.ts --no-cache --project integration',
		)
		expect(scripts.test).toContain('--project integration')
		expect(scripts.prepublishOnly).not.toContain('npm run test:integration')
	})

	it('emits a cross-environment composition seed without a packaging process', () => {
		const artifacts = blueprintToTestArtifacts(
			buildBlueprint({ src: [], app: ['core', 'browser', 'server'], integration: true }),
		)
		const proof = artifacts.find(({ path }) => path === 'tests/integration.test.ts')

		expect(artifacts.map(({ path }) => path)).toContain('tests/integration.test.ts')
		expect(proof?.content).toContain("import * as appCore from '@app/core'")
		expect(proof?.content).toContain("import * as appBrowser from '@app/browser'")
		expect(proof?.content).toContain("import * as appServer from '@app/server'")
		expect(proof?.content).toContain('Object.keys(appCore)')
		expect(proof?.content).not.toContain('spawnSync')
		expect(proof?.content).not.toContain('install')
		expect(proof?.content).not.toContain('tarball')
	})

	it('emits journey wiring only for an enabled browser application', () => {
		const enabled = buildBlueprint({ src: [], app: ['browser'], journey: true })
		const disabled = buildBlueprint({ src: [], app: ['browser'] })
		const wrapper = blueprintToConfigArtifacts(enabled).find(
			({ path }) => path === 'configs/app/vite.journey.config.ts',
		)
		expect(wrapper?.ownership).toBe('birth')
		expect(wrapper?.content).toContain(
			"import { buildCaptureWrapper } from '@orkestrel/capture/server'",
		)
		expect(wrapper?.content).toContain(
			'project: (variant, override) => appJourney(variant, mode, override)',
		)
		expect(blueprintToRootVite(enabled)).toContain('export function appJourney(')
		expect(blueprintToRootVite(enabled)).toContain('\tvariant: JourneyVariant,\n\tmode?: string,')
		expect(blueprintToRootVite(enabled)).not.toContain('provide:')
		expect(blueprintToRootVite(enabled)).not.toContain('process.env.CAPTURE')
		expect(blueprintToRootVite(enabled)).toContain(
			'\tmode?: string,\n\toverride?: UserConfig,\n): UserConfig {',
		)
		expect(blueprintToRootVite(enabled)).toContain('return mergeOverride(project, override)')
		expect(blueprintToRootVite(enabled)).toContain('\t\t\t\tui: false,\n')
		expect(blueprintToRootVite(disabled)).not.toContain('ui: false')
		expect(blueprintToRootVite(enabled)).toContain(
			"exclude: ['tests/app/browser/integration.test.ts']",
		)
		expect(blueprintToScripts(enabled)['test:journey']).toBe(
			'vitest run --config configs/app/vite.journey.config.ts --no-cache',
		)
		expect(blueprintToGate(enabled).slice(0, 2)).toStrictEqual(['test:app', 'test:journey'])
		expect(blueprintToScripts(enabled).test).toMatch(
			/--project app:browser(?: .*)? && npm run test:journey/u,
		)
		expect(blueprintToScripts(enabled)).toMatchObject({
			journey: 'capture journey',
			capture: 'capture frames',
		})
		expect(blueprintToConfigArtifacts(disabled).map(({ path }) => path)).not.toContain(
			wrapper?.path,
		)
		expect(blueprintToRootVite(disabled)).not.toContain('appJourney')
		// The capture augmentation follows the planned journey suite, so a journey flag with no
		// application to drive seeds no import of the capture package it does not declare.
		const setups = [
			enabled,
			buildBlueprint({ src: [], app: ['browser'], journey: true, base: false }),
		].map(
			(blueprint) =>
				blueprintToTestArtifacts(blueprint).find(({ path }) => path === 'tests/setupBrowser.ts')
					?.content,
		)
		expect(setups.map((content) => content?.includes('@orkestrel/capture'))).toStrictEqual([
			true,
			false,
		])
		expect(blueprintToRootVite(disabled)).not.toContain('tests/app/browser/integration.test.ts')
		expect(blueprintToRootVite(disabled)).toContain("include: ['tests/app/browser/**/*.test.ts']")
		expect(blueprintToScripts(disabled)).not.toHaveProperty('test:journey')
		expect(blueprintToScripts(disabled)).not.toHaveProperty('journey')
		expect(blueprintToScripts(disabled)).not.toHaveProperty('capture')
		expect(blueprintToScripts(disabled).test).not.toContain('test:journey')
	})

	it('plans a face-only browser application without its base entry', () => {
		const blueprint = buildBlueprint({
			src: [],
			app: ['core', 'browser', 'server'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
			journey: true,
			showcase: true,
			base: false,
		})
		const source = [
			...blueprintToSourceArtifacts(blueprint),
			...blueprintToTestArtifacts(blueprint),
		].map(({ path }) => path)
		const config = blueprintToConfigArtifacts(blueprint)
		const scripts = blueprintToScripts(blueprint)
		const root = blueprintToRootVite(blueprint)
		expect(source).toContain('app/browser/index.ts')
		expect(source).not.toContain('app/browser/main.ts')
		expect(source).not.toContain('app/browser/index.html')
		expect(source).not.toContain('tests/app/browser/integration.test.ts')
		expect(config.map(({ path }) => path)).toContain('configs/app/vite.browser.config.ts')
		expect(config.map(({ path }) => path)).toContain('configs/app/vite.journey.config.ts')
		expect(config.map(({ path }) => path)).toContain('configs/app/vite.showcase.config.ts')
		expect(scripts).not.toHaveProperty('dev')
		expect(scripts).not.toHaveProperty('build:app:browser')
		expect(scripts).not.toHaveProperty('showcase')
		expect(scripts).not.toHaveProperty('build:showcase')
		expect(scripts).not.toHaveProperty('test:journey')
		expect(scripts).not.toHaveProperty('journey')
		expect(scripts).not.toHaveProperty('capture')
		expect(scripts['dev:vue']).toBe('vite --config configs/app/vite.vue.config.ts')
		expect(scripts['build:app']).toBe('npm run build:app:server && npm run build:app:vue')
		expect(scripts['test:journey:vue']).toContain('--mode vue')
		expect(scripts['journey:vue']).toBe('capture journey --mode vue')
		expect(scripts['capture:vue']).toBe('capture frames --mode vue')
		expect(scripts.test).toContain('npm run test:journey:vue')
		expect(scripts.test).not.toMatch(/npm run test:journey(?:\s|$)/u)
		expect(root).toContain('const applications = {\n\tvue: appVue,\n}')
		expect(root).not.toContain('\tbrowser: appBrowser,')
		expect(root).toContain(
			"plugins: [outputBoundary(output), environmentBoundary('app/browser'), entryBlocking(), vue()]",
		)
	})

	it('plans the application server barrel only when studies and the server application are both selected', () => {
		const planned = createBlueprint('sample', { app: ['core', 'server'], studies: true })
		const paths = blueprintToConfigArtifacts(planned).map(({ path }) => path)
		const scripts = blueprintToScripts(planned)
		const root = blueprintToRootVite(planned)
		expect(paths).toContain('configs/app/vite.barrel.config.ts')
		expect(scripts['build:app:barrel']).toBe(
			'vite build --config configs/app/vite.barrel.config.ts',
		)
		expect(scripts['build:app']).toBe('npm run build:app:server && npm run build:app:barrel')
		// build covers the barrel and every browser face the server can serve.
		expect(scripts['serve:build']).toBe('npm run build && npm run serve')
		expect(scripts.build).toContain('npm run build:app')
		expect(root).toContain('export function appBarrel(')
		const wrapper = blueprintToConfigArtifacts(planned).find(
			({ path }) => path === 'configs/app/vite.barrel.config.ts',
		)
		expect(wrapper?.origin === 'host' ? undefined : wrapper?.content).toContain(
			'defineConfig(appBarrel())',
		)
		// Controls: each missing condition plans nothing of the barrel.
		const bare = [
			createBlueprint('sample', { app: ['core', 'server'] }),
			createBlueprint('sample', { app: ['core', 'browser'], studies: true }),
			createBlueprint('sample', { app: ['core'], studies: true }),
		]
		for (const blueprint of bare) {
			expect(blueprintToConfigArtifacts(blueprint).map(({ path }) => path)).not.toContain(
				'configs/app/vite.barrel.config.ts',
			)
			expect(blueprintToScripts(blueprint)).not.toHaveProperty('build:app:barrel')
			expect(blueprintToScripts(blueprint)['build:app'] ?? '').not.toContain('barrel')
			expect(blueprintToRootVite(blueprint)).not.toContain('appBarrel')
		}
		expect(blueprintToScripts(bare[0] ?? planned)['build:app']).toBe('npm run build:app:server')
		expect(blueprintToScripts(bare[0] ?? planned)['serve:build']).toBe(
			'npm run build && npm run serve',
		)
	})

	it('advises once on base when the browser environment has no entry or face', () => {
		const blueprint = buildBlueprint({ src: [], app: ['browser'], base: false })
		expect(blueprintToQuestions(blueprint)).toStrictEqual([
			{
				field: 'base',
				message:
					'No base browser entry or app-side browser face is declared, so browser scripts and arrival artifacts are omitted.',
				blocking: false,
			},
		])
	})

	it('plans the base artifacts and scripts only when base is set', () => {
		const fields = { src: [], app: ['browser'], journey: true, showcase: true } as const
		const off = buildBlueprint({ ...fields, base: false })
		const on = buildBlueprint({ ...fields, base: true })
		const names = ['dev', 'build:app:browser', 'showcase', 'build:showcase', 'journey', 'capture']
		const arrival = 'tests/app/browser/integration.test.ts'
		for (const [blueprint, base] of [
			[off, false],
			[on, true],
		] as const) {
			const scripts = blueprintToScripts(blueprint)
			const paths = [
				...blueprintToSourceArtifacts(blueprint),
				...blueprintToTestArtifacts(blueprint),
			].map(({ path }) => path)
			const planned = [...names, 'test:journey']
			expect(planned.filter((name) => Object.hasOwn(scripts, name))).toStrictEqual(
				base ? planned : [],
			)
			expect(scripts.test?.includes('npm run test:journey')).toBe(base)
			const files = ['app/browser/main.ts', 'app/browser/index.html', arrival]
			expect(files.filter((path) => paths.includes(path))).toStrictEqual(base ? files : [])
			expect(blueprintToRootVite(blueprint).includes('browser: appBrowser')).toBe(base)
			// The environment keeps its entry, check script, and project either way.
			expect(paths).toContain('app/browser/index.ts')
			expect(scripts['check:app:browser']).toBe('tsc --noEmit -p configs/app/tsconfig.browser.json')
			expect(blueprintToProjects(blueprint)).toContain('app:browser')
		}
	})

	it('refuses the default and browser journey modes when base is off', () => {
		const records: ReadonlyArray<readonly [boolean, readonly string[]]> = [
			[false, ['vue']],
			[true, ['browser', 'vue']],
		]
		for (const [base, declared] of records) {
			const root = blueprintToRootVite(
				createBlueprint('proof', {
					src: ['core'],
					app: ['core', 'browser'],
					extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
					journey: true,
					base,
				}),
			)
			const body = root.match(/const applications = \{\r?\n([^}]*)\}/u)?.[1] ?? ''
			const record = Object.fromEntries(
				body.split(/\r\n|\n/u).flatMap((line) => {
					const name = line.trim().split(':')[0] ?? ''
					return name === '' ? [] : [[name, true]]
				}),
			)
			expect(Object.keys(record)).toStrictEqual(declared)
			const modes = [undefined, 'browser', 'vue'] as const
			const accepted = modes.filter((mode) => declared.includes(mode ?? 'browser'))
			const refused = modes.filter((mode) => !declared.includes(mode ?? 'browser'))
			for (const mode of accepted) {
				expect(resolveApplication(mode, record)).toBe(mode ?? 'browser')
			}
			for (const mode of refused) {
				expect(() => resolveApplication(mode, record)).toThrow('not declared')
			}
		}
	})

	it('gives srcBrowser, appBrowser, and their projects the Vue plugin only in a Vue workspace', () => {
		const fields = {
			src: ['core', 'browser'],
			app: ['core', 'browser'],
			journey: true,
			showcase: true,
		} as const
		const vue = blueprintToRootVite(
			buildBlueprint({
				...fields,
				extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
			}),
		)
		const plain = blueprintToRootVite(buildBlueprint(fields))
		for (const plugins of [
			"plugins: [outputBoundary('dist/src/browser'), environmentBoundary('src/browser'), vue()],",
			"plugins: [outputBoundary(output), environmentBoundary('app/browser'), entryBlocking(), vue()],",
		]) {
			expect(vue).toContain(plugins)
			expect(plain).toContain(plugins.replace(', vue()', ''))
		}
		expect(plain).not.toContain('vue()')
		expect(plain).not.toContain('@vitejs/plugin-vue')
	})

	it('plans no journey axis when base is off and no app-side browser face exists', () => {
		const fields = { src: [], app: ['browser'], journey: true } as const
		const off = buildBlueprint({ ...fields, base: false })
		const on = buildBlueprint({ ...fields, base: true })
		for (const [blueprint, planned] of [
			[off, false],
			[on, true],
		] as const) {
			const root = blueprintToRootVite(blueprint)
			const config = blueprintToConfigArtifacts(blueprint).map(({ path }) => path)
			const scripts = blueprintToScripts(blueprint)
			expect([
				root.includes('appJourney'),
				root.includes('JourneyVariant'),
				config.includes('configs/app/vite.journey.config.ts'),
				Object.hasOwn(scripts, 'test:journey'),
			]).toStrictEqual([planned, planned, planned, planned])
		}
		expect(blueprintToQuestions(off)).toContainEqual({
			field: 'journey',
			message:
				'journey projects a browser application, and this workspace declares neither a base entry nor an app-side browser face, so it emits nothing.',
			blocking: false,
		})
		expect(blueprintToQuestions(on).map(({ field }) => field)).not.toContain('journey')
	})

	it('builds the application faces whenever the base build is absent', () => {
		const faces = [{ surface: 'browser', name: 'vue', axes: ['app'] }] as const
		for (const app of [['browser'], ['core', 'browser']] as const) {
			const scripts = blueprintToScripts(
				buildBlueprint({ src: [], app, extensions: faces, base: false }),
			)
			expect(scripts['build:app']).toBe('npm run build:app:vue')
			expect(scripts['build:app:vue']).toBe('vite build --config configs/app/vite.vue.config.ts')
		}
		const bare = blueprintToScripts(buildBlueprint({ src: [], app: ['browser'], base: false }))
		expect(bare['build:app']).toBe('npm run check:app:browser')
		expect(bare['check:app:browser']).toBeDefined()
		const core = blueprintToScripts(buildBlueprint({ src: [], app: ['core'] }))
		expect(core['build:app']).toBe('npm run check:app:core')
		expect(core['check:app:core']).toBeDefined()
	})

	it('names build:showcase in prepublishOnly only for a base application', () => {
		const fields = {
			src: ['core'],
			app: ['browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
			showcase: true,
		} as const
		const off = blueprintToScripts(buildBlueprint({ ...fields, base: false })).prepublishOnly
		const on = blueprintToScripts(buildBlueprint({ ...fields, base: true })).prepublishOnly
		expect(off).toContain('npm run build:showcase:vue')
		expect(off).not.toMatch(/npm run build:showcase(?! *:)/u)
		expect(on).toContain('npm run build && npm run build:showcase && npm run build:showcase:vue')
	})

	it('writes the face journey and capture scripts through repair', () => {
		const blueprint = buildBlueprint({
			src: [],
			app: ['core', 'browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
			journey: true,
			base: false,
		})
		const region = blueprintToWritableScripts(blueprint)
		const names = region.map(({ name }) => name)
		expect(names).toContain('journey:vue')
		expect(names).toContain('capture:vue')
		const lacking = JSON.stringify({ scripts: { 'dev:vue': 'x' } }, null, '\t')
		const written = replaceManifestScripts(lacking, region)
		expect(written).toContain('"journey:vue": "capture journey --mode vue"')
		expect(written).toContain('"capture:vue": "capture frames --mode vue"')
		const plain = JSON.stringify({ scripts: {} }, null, '\t')
		const faceless = replaceManifestScripts(
			plain,
			blueprintToWritableScripts(
				buildBlueprint({ src: [], app: ['core', 'browser'], journey: true, base: true }),
			),
		)
		expect(faceless).toContain('"journey": "capture journey"')
		expect(faceless).toContain('"capture": "capture frames"')
		expect(faceless).not.toContain('"journey:')
		expect(faceless).not.toContain('"capture:')
	})

	it('gives the sheet projects the Vue plugin only in a Vue workspace', () => {
		const fields = { src: ['core'], styles: true, setup: ['browser'], integration: true } as const
		const vue = blueprintToRootVite(
			buildBlueprint({
				...fields,
				extensions: [{ surface: 'browser', name: 'vue', axes: ['src'] }],
				src: ['core', 'browser'],
			}),
		)
		const plain = blueprintToRootVite(buildBlueprint(fields))
		const head = 'export function sheetProject(name: string, override?: UserConfig): UserConfig {'
		const openVue = vue.slice(vue.indexOf(head), vue.indexOf(head) + 400)
		const openPlain = plain.slice(plain.indexOf(head), plain.indexOf(head) + 400)
		expect(openVue).toContain('\t\tplugins: [vue()],\n\t\ttest: {')
		expect(openPlain).toContain('\t\tpublicDir: false,\n\t\ttest: {')
		expect(openPlain).not.toContain('plugins:')
		expect(plain).not.toContain('vue()')
	})

	it('declares every planned identifier the root configuration uses across the admitted matrix', () => {
		const admitted = buildEmissionMatrix().filter((blueprint) =>
			blueprintToQuestions(blueprint).every(({ blocking }) => !blocking),
		)
		expect(admitted.length).toBeGreaterThan(0)
		const undeclared = admitted.flatMap((blueprint) =>
			listUndeclaredIdentifiers(blueprintToRootVite(blueprint)).map(
				(name) => `${labelBlueprint(blueprint)} ${name}`,
			),
		)
		expect(undeclared).toStrictEqual([])
		const unused = admitted.flatMap((blueprint) =>
			listUnusedIdentifiers(blueprintToRootVite(blueprint)).map(
				(name) => `${labelBlueprint(blueprint)} ${name}`,
			),
		)
		expect(unused).toStrictEqual([])
		const unexported = admitted.flatMap((blueprint) => {
			const artifacts = blueprintToConfigArtifacts(blueprint)
			const root = artifacts.find(({ path }) => path === 'vite.config.ts')?.content ?? ''
			return artifacts
				.filter(({ path }) => path.startsWith('configs/app/vite.') && path.endsWith('.config.ts'))
				.flatMap(({ path, content }) =>
					listUnexportedImports(content ?? '', root).map(
						(name) => `${labelBlueprint(blueprint)} ${path} ${name}`,
					),
				)
		})
		expect(unexported).toStrictEqual([])
	})

	it('plans no browser application where the app axis holds no browser environment', () => {
		const face = [{ surface: 'browser', name: 'vue', axes: ['app'] }] as const
		const base = buildBlueprint({ src: ['core'], app: ['core'], base: true, showcase: true })
		const faced = buildBlueprint({
			src: ['core'],
			app: ['core'],
			extensions: face,
			journey: true,
			showcase: true,
		})
		const scripts = blueprintToScripts(base)
		expect(
			['dev', 'showcase', 'build:showcase'].filter((name) => Object.hasOwn(scripts, name)),
		).toStrictEqual([])
		expect(blueprintToRootVite(base).includes('browser: appBrowser')).toBe(false)
		const paths = blueprintToConfigArtifacts(faced).map(({ path }) => path)
		expect(paths).not.toContain('configs/app/vite.journey.config.ts')
		expect(paths).not.toContain('configs/app/vite.showcase.config.ts')
		const root = blueprintToRootVite(faced)
		expect(
			['appJourney', 'JourneyVariant', 'appVue'].filter((name) => root.includes(name)),
		).toStrictEqual([])
	})

	it('writes no face script for a base journey workspace without a face', () => {
		const blueprint = buildBlueprint({
			src: [],
			app: ['core', 'browser'],
			journey: true,
			base: true,
		})
		const names = blueprintToWritableScripts(blueprint).map(({ name }) => name)
		expect(names).toContain('journey')
		expect(names).toContain('capture')
		expect(
			names.filter((name) => name.startsWith('journey:') || name.startsWith('capture:')),
		).toStrictEqual([])
	})

	it('advises a journey selection without a browser application', () => {
		const blueprint = buildBlueprint({ src: ['core'], journey: true })
		expect(blueprintToQuestions(blueprint)).toContainEqual({
			field: 'journey',
			message:
				'journey projects a browser app, and this workspace declares none, so it emits nothing.',
			blocking: false,
		})
		expect(blueprintToConfigArtifacts(blueprint).map(({ path }) => path)).not.toContain(
			'configs/app/vite.journey.config.ts',
		)
		expect(blueprintToRootVite(blueprint)).not.toContain('appJourney')
		expect(blueprintToScripts(blueprint)).not.toHaveProperty('test:journey')
		expect(blueprintToScripts(blueprint)).not.toHaveProperty('journey')
		expect(blueprintToScripts(blueprint)).not.toHaveProperty('capture')
	})

	it('partitions root setup proofs by their required runtime', () => {
		const blueprint = buildBlueprint({ app: ['browser'], setup: ['node', 'browser'] })
		const root = blueprintToRootVite(blueprint)
		expect(root).toContain("label: 'setup:browser'")
		expect(root).toContain("include: ['tests/setupBrowser.test.ts', 'tests/setupStyles.test.ts']")
		expect(root).toContain("exclude: ['tests/setupBrowser.test.ts', 'tests/setupStyles.test.ts']")
		expect(root).toMatch(
			/function setupBrowser[\s\S]*?setupFiles: \['\.\/tests\/setup.ts', '\.\/tests\/setupBrowser.ts'\][\s\S]*?enabled: true/u,
		)
		expect(root).toMatch(/function setupBrowser[\s\S]*?provider: playwright\(browserOptions\)/u)
		expect(blueprintToScripts(blueprint)['test:setup:browser']).toContain('--project setup:browser')
		expect(blueprintToScripts(blueprint).test).toContain('--project setup --project setup:browser')
		expect(blueprintToTestArtifacts(blueprint).map(({ path }) => path)).not.toContain(
			'tests/setupBrowser.test.ts',
		)
		const node = buildBlueprint({ setup: ['node'] })
		expect(blueprintToRootVite(node)).not.toContain('function setupBrowser')
		expect(blueprintToScripts(node)).not.toHaveProperty('test:setup:browser')
		expect(blueprintToScripts(node).test).not.toContain('test:setup:browser')
	})

	// A browser setup proof cannot start a Node fixture from inside the browser, so
	// a global workspace hands it the fixture the way it hands one to `src:browser`.
	// The factory a workspace without the fact receives is pinned byte for byte,
	// because every target that predates the span regenerates it.
	it('gives the browser setup project the global setup only a global workspace declares', () => {
		const bare = [
			'export function setupBrowser(override?: UserConfig): UserConfig {',
			'\tconst project: UserConfig = {',
			'\t\tresolve,',
			'\t\toptimizeDeps,',
			'\t\ttest: {',
			"\t\t\tname: { label: 'setup:browser', color: 'blue' },",
			"\t\t\tinclude: ['tests/setupBrowser.test.ts', 'tests/setupStyles.test.ts'],",
			"\t\t\tsetupFiles: ['./tests/setup.ts', './tests/setupBrowser.ts'],",
			'\t\t\tbrowser: {',
			'\t\t\t\tenabled: true,',
			'\t\t\t\tprovider: playwright(browserOptions),',
			'\t\t\t\tcommands,',
			'\t\t\t\tscreenshotDirectory: screenshots,',
			"\t\t\t\tinstances: [{ browser: 'chromium', headless: true }],",
			'\t\t\t},',
			'\t\t},',
			'\t}',
			'\treturn mergeOverride(project, override)',
			'}',
			'',
		].join('\n')
		const global = bare.replace(
			"'./tests/setupBrowser.ts'],\n",
			"'./tests/setupBrowser.ts'],\n\t\t\tglobalSetup: ['./tests/setupGlobal.ts'],\n",
		)
		expect(global).not.toBe(bare)

		const without = blueprintToRootVite(
			buildBlueprint({ src: ['core', 'browser'], setup: ['node', 'browser'] }),
		)
		const withGlobal = blueprintToRootVite(
			buildBlueprint({ src: ['core', 'browser'], setup: ['node', 'browser'], global: true }),
		)
		expect(without).toContain(`\n${bare}`)
		expect(withGlobal).toContain(`\n${global}`)
		expect(withGlobal).not.toContain(`\n${bare}`)
		expect(without).not.toContain('globalSetup:')
		// The span reaches each browser project over the workspace's own proofs and
		// the integration project, and never the Node setup project.
		const setupStart = withGlobal.indexOf('export function setup(')
		const setupEnd = withGlobal.indexOf('export function setupBrowser(')
		expect(setupStart).toBeGreaterThan(-1)
		expect(setupEnd).toBeGreaterThan(setupStart)
		expect(withGlobal.slice(setupStart, setupEnd)).not.toContain('globalSetup:')
		const browserStart = withGlobal.indexOf('export function srcBrowser(')
		const browserEnd = withGlobal.indexOf('export function ', browserStart + 1)
		expect(browserStart).toBeGreaterThan(-1)
		expect(browserEnd).toBeGreaterThan(browserStart)
		expect(withGlobal.slice(browserStart, browserEnd)).toContain(
			"globalSetup: ['./tests/setupGlobal.ts'],",
		)
	})

	// The isolation fact gives both browser projects the two response headers and the guard module,
	// and a workspace without the fact renders none of the three.
	it('serves the browser projects isolated only for an isolation workspace', () => {
		const isolated = buildBlueprint({
			src: ['core', 'browser'],
			app: ['browser'],
			setup: ['node'],
			isolation: true,
		})
		const root = blueprintToRootVite(isolated)
		const source = root.slice(
			root.indexOf('export function srcBrowser('),
			root.indexOf('export function appBrowser('),
		)
		const application = root.slice(root.indexOf('export function appBrowser('))
		expect(source).toContain('\t\tserver: { headers: isolation },\n')
		expect(application).toContain('\t\tserver: { headers: isolation },\n')
		expect(source).toContain(
			"setupFiles: ['./tests/setup.ts', './tests/setupBrowser.ts', './tests/setupIsolation.ts'],",
		)
		expect(application).toContain(
			"setupFiles: ['./tests/setup.ts', './tests/setupBrowser.ts', './tests/setupIsolation.ts'],",
		)
		expect(root).toContain(CONFIG_TEMPLATES.root.isolation)
		expect(root).toContain("'Cross-Origin-Opener-Policy': 'same-origin',")
		expect(root).toContain("'Cross-Origin-Embedder-Policy': 'require-corp',")
		expect(
			blueprintToTestArtifacts(isolated).find(({ path }) => path === ISOLATION_SETUP_PATH),
		).toMatchObject({
			ownership: 'birth',
			content: ARTIFACT_TEMPLATES.tests.isolation,
		})
		expect(blueprintToQuestions(isolated)).toEqual([])
		const control = blueprintToRootVite(
			buildBlueprint({ src: ['core', 'browser'], app: ['browser'], setup: ['node'] }),
		)
		expect(control).not.toContain('headers')
		expect(control).not.toContain('setupIsolation')
		expect(control).not.toContain('export const isolation')
		expect(
			blueprintToTestArtifacts(buildBlueprint({ src: ['core', 'browser'] })).map(
				({ path }) => path,
			),
		).not.toContain(ISOLATION_SETUP_PATH)
	})

	it('raises a non-blocking question and renders no headers for isolation without a browser', () => {
		const blueprint = buildBlueprint({ src: ['core'], isolation: true })
		expect(blueprintToQuestions(blueprint)).toEqual([
			{
				field: 'isolation',
				message:
					'isolation serves the src:browser and app:browser projects, and this workspace declares neither, so it emits no headers.',
				blocking: false,
			},
		])
		const root = blueprintToRootVite(blueprint)
		expect(root).not.toContain('headers')
		expect(root).not.toContain('setupIsolation')
		expect(root).not.toContain('export const isolation')
	})

	it('keeps a browser application without extensions free of Vue tooling', () => {
		const application = buildBlueprint({ app: ['browser'], setup: ['browser'] })
		const applicationRoot = blueprintToRootVite(application)
		expect(applicationRoot).not.toContain('vue()')
		expect(applicationRoot).not.toContain("import vue from '@vitejs/plugin-vue'")
		expect(blueprintToDevDependencies(application)).not.toHaveProperty('@vitejs/plugin-vue')
		expect(blueprintToDevDependencies(application)).not.toHaveProperty('vue')
		expect(blueprintToDevDependencies(application)).not.toHaveProperty('vue-tsc')
		expect(blueprintToMachinery(application).frameworks).toEqual([])
		expect(blueprintToMachinery(application)).not.toHaveProperty('vue')
		expect(blueprintToScripts(application)['check:app:browser']).toBe(
			'tsc --noEmit -p configs/app/tsconfig.browser.json',
		)
		expect(blueprintToScripts(application).check).toMatch(/^tsc --/u)

		const library = buildBlueprint({ src: ['browser'], app: [], setup: ['browser'] })
		const libraryRoot = blueprintToRootVite(library)
		expect(libraryRoot).toContain('export function setupBrowser(')
		expect(libraryRoot).not.toContain('vue()')
		expect(libraryRoot).not.toContain('@vitejs/plugin-vue')
		expect(blueprintToDevDependencies(library)).not.toHaveProperty('@vitejs/plugin-vue')
		expect(blueprintToDevDependencies(library)).not.toHaveProperty('vue')

		const setup = buildBlueprint({ src: ['core'], app: [], setup: ['browser'] })
		expect(blueprintToRootVite(setup)).toContain('export function setupBrowser(')
		expect(blueprintToRootVite(setup)).not.toContain('vue()')
		expect(blueprintToRootVite(setup)).not.toContain('@vitejs/plugin-vue')
		expect(blueprintToDevDependencies(setup)).not.toHaveProperty('vue')

		const node = buildBlueprint({ src: ['core'], app: [], setup: ['node'] })
		expect(blueprintToRootVite(node)).not.toContain('export function setupBrowser(')
		expect(blueprintToRootVite(node)).not.toContain('@vitejs/plugin-vue')
	})

	it('selects the Vue plugin, dependencies, and checkers from the extension', () => {
		const application = buildBlueprint({
			app: ['browser'],
			setup: ['browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
		})
		const root = blueprintToRootVite(application)
		expect(root).toContain("import vue from '@vitejs/plugin-vue'")
		expect(root).toMatch(/function setupBrowser[\s\S]*?plugins: \[vue\(\)\]/u)
		expect(root).toContain("environmentBoundary('app/vue'), entryBlocking(), vue()")
		expect(blueprintToDevDependencies(application)).toMatchObject({
			'@vitejs/plugin-vue': '^6.0.8',
			vue: '^3.5.40',
			'vue-tsc': '^3.3.7',
		})
		expect(blueprintToMachinery(application).frameworks).toEqual(['vue'])
		expect(blueprintToMachinery(application)).not.toHaveProperty('vue')
		expect(blueprintToScripts(application)['check:app:browser']).toBe(
			'tsc --noEmit -p configs/app/tsconfig.browser.json',
		)
		expect(blueprintToScripts(application).check).toMatch(/^vue-tsc --/u)
		const config = blueprintToConfigArtifacts(application).find(
			({ path }) => path === 'configs/app/tsconfig.vue.json',
		)
		expect(config?.origin !== 'host' ? config?.content : undefined).toContain(
			'"types": ["vite/client", "vue"]',
		)
	})

	it('registers an app-core-only integration seed in the default test gate', () => {
		const blueprint = buildBlueprint({ src: [], app: ['core'], integration: true })
		const scripts = blueprintToScripts(blueprint)
		const integration = blueprintToTestArtifacts(blueprint).find(
			({ path }) => path === 'tests/integration.test.ts',
		)

		expect(integration?.content).toContain("import * as appCore from '@app/core'")
		expect(integration?.content).toContain('expect([Object.keys(appCore)]).toStrictEqual([[]])')
		expect(integration?.content).not.toContain('@src/')
		expect(integration?.content).not.toContain('@app/browser')
		expect(integration?.content).not.toContain('@app/server')
		expect(scripts['test:integration']).toBe(
			'vitest run --config vite.config.ts --no-cache --project integration',
		)
		expect(scripts.test).toContain('--project integration')
		expect(scripts).not.toHaveProperty('prepublishOnly')
	})

	// Vitest reads the command line's `--mode` as `import.meta.env.MODE` only inside a
	// project it calls, so an evaluated row turns the release-mode publish gate into a
	// skip while every suite stays green. The vendored `config` proof refuses such a row,
	// and this reads the emitted rows the same way over the selections that produce both
	// printed layouts. The control is the evaluated row the generator once emitted for a
	// browser application.
	it('registers every project as the factory itself rather than a call of it', () => {
		const block = /projects: \[([^\]]*)\]/u
		const identifier = /^[A-Za-z][A-Za-z0-9]*$/u
		const emitted = [
			buildBlueprint({
				src: ['core', 'browser', 'server'],
				app: ['core', 'browser', 'server'],
				bin: ['main'],
				setup: ['node'],
				guides: true,
				conformance: true,
				services: ['ollama'],
				integration: true,
				showcase: true,
			}),
			buildBlueprint({ src: [], app: ['browser'] }),
			buildBlueprint({ src: ['core'], app: ['browser'] }),
		].map((blueprint) => blueprintToRootVite(blueprint))
		const control = 'projects: [appBrowser(), policy, config, probe],'
		const outcomes = [...emitted, control].map((configuration) =>
			(block.exec(configuration)?.[1] ?? '')
				.split(',')
				.map((row) => row.trim())
				.filter((row) => row.length > 0),
		)

		// The population answers both ways before either answer counts: every reading
		// carries rows, every emitted reading carries the browser row, and the control's
		// row is the one the pattern refuses.
		expect(outcomes.map((rows) => rows.length > 0)).toStrictEqual([true, true, true, true])
		expect(outcomes.map((rows) => rows.includes('appBrowser'))).toStrictEqual([
			true,
			true,
			true,
			false,
		])
		expect(outcomes.map((rows) => rows.filter((row) => !identifier.test(row)))).toStrictEqual([
			[],
			[],
			[],
			['appBrowser()'],
		])
	})
})

describe('blueprintToQuestions blueprint gate laws', () => {
	it('admits each live service named by one lowercase word', () => {
		const longest = `s${'1'.repeat(MAX_NAME_LENGTH - 1)}`
		expect(
			blueprintToQuestions(buildBlueprint({ services: ['ollama', 's3', longest] })),
		).toStrictEqual([])
	})

	it.each([
		['an upper-case letter', 'Ollama'],
		['a hyphen', 'web-search'],
		['a leading digit', '3s'],
		['an empty name', ''],
		['a name past the length limit', `s${'1'.repeat(MAX_NAME_LENGTH)}`],
	])('refuses a live service name with %s and names the directory to rename', (_label, name) => {
		expect(blueprintToQuestions(buildBlueprint({ services: ['ollama', name] }))).toStrictEqual([
			{
				field: 'services',
				message: `${JSON.stringify(name.slice(0, MAX_NAME_LENGTH))} is not a live service name: rename tests/services/<service> to one lowercase word of 1 to ${String(MAX_NAME_LENGTH)} letters and digits, starting with a letter.`,
				blocking: true,
			},
		])
	})

	it.each([
		['browser', 'tests/setupBrowser.ts'],
		['server', 'tests/setupServer.ts'],
		['services', 'tests/setupServices.ts'],
	])('refuses the live service %s, whose own setup would be %s', (name, setup) => {
		expect(blueprintToQuestions(buildBlueprint({ services: [name] }))).toStrictEqual([
			{
				field: 'services',
				message: `${name} would load ${setup}, a root setup module another role owns, as its own setup: rename tests/services/${name} to a name outside browser, distribution, global, isolation, policy, server, services, study, styles.`,
				blocking: true,
			},
		])
	})

	it('refuses a live service declared twice', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ services: ['ollama', 'search', 'ollama'] })),
		).toStrictEqual([
			{
				field: 'services',
				message: 'ollama is declared more than once on services.',
				blocking: true,
			},
		])
	})

	it('refuses a hole in the live services a blueprint declares', () => {
		expect(() =>
			blueprintToQuestions(buildBlueprint({ services: buildTrailingHole('ollama') })),
		).toThrow(TypeError)
	})

	it('admits a foreign peer at a floor range', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ peers: [{ name: 'typescript', range: '>=6.0.0' }] })),
		).toStrictEqual([])
	})

	it('admits a scoped foreign peer at a floor range', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ peers: [{ name: '@types/node', range: '>=26.0.0' }] })),
		).toStrictEqual([])
	})

	it('refuses a floor range for a fleet peer', () => {
		expect(
			blueprintToQuestions(
				buildBlueprint({ peers: [{ name: '@orkestrel/router', range: '>=0.0.10' }] }),
			),
		).toStrictEqual([
			{
				field: 'peers',
				message: '@orkestrel/router declares the range >=0.0.10, which peers does not accept.',
				blocking: true,
			},
		])
	})

	it('refuses a caret pin for a foreign peer', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ peers: [{ name: 'typescript', range: '^6.0.3' }] })),
		).toStrictEqual([
			{
				field: 'peers',
				message: 'typescript declares the range ^6.0.3, which peers does not accept.',
				blocking: true,
			},
		])
	})

	it('keeps a malformed fleet name on the fleet branch', () => {
		expect(
			blueprintToQuestions(
				buildBlueprint({
					peers: [{ name: '@orkestrel/router.core', range: '^0.0.10' }],
				}),
			),
		).toStrictEqual([
			{
				field: 'peers',
				message: '@orkestrel/router.core is not a package name peers accepts.',
				blocking: true,
			},
		])
	})

	it('keeps a second malformed fleet name on the fleet branch', () => {
		const questions = blueprintToQuestions(
			buildBlueprint({ peers: [{ name: '@orkestrel/../etc', range: '>=1.0.0' }] }),
		)

		expect(questions).toContainEqual({
			field: 'peers',
			message: '@orkestrel/../etc is not a package name peers accepts.',
			blocking: true,
		})
	})

	it('refuses a parent segment as a foreign peer name', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ peers: [{ name: '../etc', range: '>=1.0.0' }] })),
		).toContainEqual({
			field: 'peers',
			message: '../etc is not a package name peers accepts.',
			blocking: true,
		})
	})

	it('refuses a scoped parent segment as a foreign peer name', () => {
		expect(
			blueprintToQuestions(
				buildBlueprint({ peers: [{ name: '@vendor/../etc', range: '>=1.0.0' }] }),
			),
		).toContainEqual({
			field: 'peers',
			message: '@vendor/../etc is not a package name peers accepts.',
			blocking: true,
		})
	})

	it('refuses a nested parent segment as a foreign peer name', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ peers: [{ name: 'foo/../bar', range: '>=1.0.0' }] })),
		).toContainEqual({
			field: 'peers',
			message: 'foo/../bar is not a package name peers accepts.',
			blocking: true,
		})
	})

	// The shape is chosen once, when the workspace is created, and read by every
	// verb afterwards. A refusal here left an existing workspace of that shape
	// undescribable by the verbs whose whole job is to describe and repair it, so
	// the gate advises and the creating verb refuses the advisory.
	it('advises a multi-environment published axis without core rather than refusing it', () => {
		const questions = blueprintToQuestions(buildBlueprint({ src: ['browser', 'server'] }))
		expect(questions).toStrictEqual([
			{
				field: 'src',
				message:
					'Several published environments put core at the package root, so this manifest names a core build the workspace never runs. Declare core on src, or publish one environment.',
				blocking: false,
				candidates: ['core', 'browser', 'server'],
			},
		])
	})

	it('projects integration on either workspace axis and advises only an absent showcase axis', () => {
		const integration = buildBlueprint({ src: [], app: ['core', 'server'], integration: true })
		const showcase = buildBlueprint({ src: ['core'], app: [], showcase: true })

		expect(blueprintToQuestions(integration)).toStrictEqual([])
		expect(blueprintToTestArtifacts(integration).map(({ path }) => path)).toContain(
			'tests/integration.test.ts',
		)
		expect(blueprintToScripts(integration)['test:integration']).toContain('--project integration')
		expect(blueprintToQuestions(showcase)).toStrictEqual([
			{
				field: 'showcase',
				message:
					'showcase projects a browser app, and this workspace declares none, so it emits nothing.',
				blocking: false,
			},
		])
		expect(blueprintToConfigArtifacts(showcase).map(({ path }) => path)).not.toContain(
			'configs/app/vite.showcase.config.ts',
		)
		expect(blueprintToScripts(showcase).showcase).toBeUndefined()
		expect(blueprintToDevDependencies(showcase)['vite-plugin-singlefile']).toBeUndefined()
	})

	it('raises no showcase question after the browser axis is present', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ app: ['browser'], showcase: true })),
		).toStrictEqual([])
	})

	// Each factory takes the caller's override. `appBrowser` is a project row, so Vitest
	// calls it with its own invocation record, and that record lands in the override
	// position. Receiving the record is not running in its mode: `mergeOverride` merges
	// nothing from a value carrying `command` and `mode` and returns the base with that
	// record's mode set, which makes the parameter safe and the project run in the
	// invoked mode, and the vendored `tests/config.test.ts` drives every registered row
	// through that projection. `appShowcase` is registered nowhere and is reached only by
	// the showcase wrapper's own call, so it composes on `appBrowser` and declares only
	// the output boundary and the build options a showcase changes. The sealed copy
	// restores the declaration this rule replaced and must fail the same assertion.
	it('gives every application browser factory the caller override', () => {
		const config = blueprintToRootVite(buildBlueprint({ app: ['browser'], showcase: true }))
		expect(config).toContain('export function appBrowser(override?: UserConfig): UserConfig {')
		const sealed = config.replace(
			'export function appBrowser(override?: UserConfig): UserConfig {',
			'export function appBrowser(): UserConfig {',
		)
		expect(sealed).toContain('export function appBrowser(): UserConfig {')
		expect(() => {
			expect(sealed).toContain('export function appBrowser(override?: UserConfig): UserConfig {')
		}).toThrow(/to contain/u)
		expect(config).toContain('return mergeOverride(project, override)')
		expect(config).toContain(
			'export function appShowcase(mode: string, override?: UserConfig): UserConfig {',
		)
		expect(config).toContain('return applications[application](mergeOverride(showcase, override))')
		expect(config).not.toContain('applicationBrowser')
		expect(config).not.toContain('never[]')
		expect(config).not.toContain('overrides are not permitted')
	})

	// The seed loads every declared environment through its public barrel, so one
	// declared environment buys a proof with nothing to compose across. The flag
	// still registers its project, its script, and its place in the publish chain,
	// because workspaces of exactly that shape already ship: this reports what the
	// flag bought and refuses nothing.
	it('advises an integration flag that has fewer than two environments to compose across', () => {
		const advisory = {
			field: 'integration',
			message:
				'integration drives features across environments, and this workspace declares fewer than two, so its seed composes nothing.',
			blocking: false,
		}
		const published = buildBlueprint({ src: ['core'], app: [], integration: true })
		const applied = buildBlueprint({ src: [], app: ['core'], integration: true })

		expect(blueprintToQuestions(published)).toStrictEqual([advisory])
		expect(blueprintToQuestions(applied)).toStrictEqual([advisory])
		expect(blueprintToQuestions(buildBlueprint({ src: [], app: ['core'] }))).toStrictEqual([])
	})

	// The advisory counts both axes together. Reading either one alone withdraws
	// the proof from a workspace that does compose across environments, which is
	// the refusal this gate was corrected to stop making.
	it('raises no integration question after two environments are there to compose across', () => {
		const applied = buildBlueprint({ src: [], app: ['core', 'browser'], integration: true })
		const crossAxis = buildBlueprint({ src: ['core'], app: ['core'], integration: true })
		const published = buildBlueprint({ src: ['core', 'server'], integration: true })

		expect(blueprintToQuestions(applied)).toStrictEqual([])
		expect(blueprintToQuestions(crossAxis)).toStrictEqual([])
		expect(blueprintToQuestions(published)).toStrictEqual([])
		expect(blueprintToRootVite(applied)).toContain("name: { label: 'integration', color: 'blue' }")
		expect(blueprintToScripts(applied)['test:integration']).toContain('--project integration')
		expect(blueprintToScripts(applied).test).toContain('--project integration')
		expect(blueprintToScripts(applied)).not.toHaveProperty('prepublishOnly')
		expect(blueprintToTestArtifacts(applied).map(({ path }) => path)).toContain(
			'tests/integration.test.ts',
		)
	})
})

describe('blueprintToRootVite fixed proofs', () => {
	it('pins the Vite and script bytes without a tree proof', () => {
		for (const row of TREE_EMISSION_CASES) {
			const blueprint = buildBlueprint(row.fields)
			expect(blueprint.tree).toBe(false)
			expect
				.soft(createHash('sha256').update(blueprintToRootVite(blueprint)).digest('hex'))
				.toBe(row.vite)
			// Scoped capture commands have separate behavior proofs and are outside this byte baseline.
			expect
				.soft(
					createHash('sha256')
						.update(
							JSON.stringify(
								Object.fromEntries(
									Object.entries(blueprintToScripts(blueprint)).filter(
										([name]) => name !== 'journey' && name !== 'capture',
									),
								),
							),
						)
						.digest('hex'),
				)
				.toBe(row.scripts)
		}
	})

	it('registers the tree proof with Node setup and its default gate', () => {
		for (const row of TREE_EMISSION_CASES.filter(({ fields }) => !fields.conformance)) {
			const blueprint = createBlueprint('sample', { ...row.fields, tree: true, global: true })
			const configuration = blueprintToRootVite(blueprint)
			const projects = blueprintToProjects(blueprint)
			expect(projects).toContain('tree')
			expect(projects).not.toContain('conformance')
			expect(configuration).toContain('export function tree(override?: UserConfig): UserConfig')
			const factory = configuration.slice(
				configuration.indexOf('export function tree'),
				configuration.indexOf('export function tree') + CONFIG_TEMPLATES.factories.tree.length,
			)
			expect(factory).toContain("include: ['tests/tree.test.ts']")
			expect(factory).toContain("setupFiles: ['./tests/setup.ts', './tests/setupServer.ts']")
			expect(factory).toContain("environment: 'node'")
			expect(factory).toContain('browser: { enabled: false }')
			expect(factory).not.toContain('globalSetup')
			const scripts = blueprintToScripts(blueprint)
			expect(scripts['test:tree']).toBe(
				'vitest run --config vite.config.ts --no-cache --project tree',
			)
			expect(scripts.test).toMatch(/--project tree(?: |$)/u)
			expect(blueprintToGate(blueprint)).toContain('test:tree')
			expect(scripts.prepublishOnly?.includes('npm run test:tree') ?? false).toBe(false)
			const artifacts = blueprintToTestArtifacts(blueprint)
			expect(artifacts.map(({ path }) => path)).toContain('tests/setupServer.ts')
			expect(artifacts.map(({ path }) => path)).not.toContain('tests/tree.test.ts')
		}
		expect(createBlueprint('sample').tree).toBe(false)
		expect(blueprintToScripts(buildBlueprint())['test:tree']).toBeUndefined()
	})

	it('gives every bin project its contended-suite timeout and reason', () => {
		const configuration = blueprintToRootVite(buildBlueprint({ bin: ['main'] }))
		const start = configuration.indexOf('export function srcBin')
		const end = configuration.indexOf('export function policy')
		const bin = configuration.slice(start, end)

		expect(start).toBeGreaterThan(-1)
		expect(end).toBeGreaterThan(start)
		expect(bin).toContain("name: { label: 'src:bin', color: 'yellow' }")
		expect(bin).toContain('testTimeout: 15_000,')
		expect(bin).toContain('spends seconds in process startup and filesystem work')
		expect(bin).toContain("Vitest's five-second default")
	})

	it('keeps only packing, study, and live-service proofs on expensive-project budgets', () => {
		const integration = CONFIG_TEMPLATES.factories.integration.module
		const distribution = CONFIG_TEMPLATES.factories.distribution
		const service = CONFIG_TEMPLATES.factories.service.project
		const studies = CONFIG_TEMPLATES.factories.studies

		expect(integration).not.toContain('testTimeout')
		expect(integration).not.toContain('hookTimeout')
		expect(integration).not.toContain('fileParallelism')
		for (const isolated of [distribution, service, studies]) {
			expect(isolated).toContain('testTimeout: 120_000,')
			expect(isolated).toContain('hookTimeout: 120_000,')
			expect(isolated).toContain('sequence: { groupOrder: 1 },')
		}
		for (const serial of [distribution, service, studies])
			expect(serial).toContain('fileParallelism: false,')
		expect(studies).not.toContain('pool:')
		expect(studies).not.toContain('isolate:')
	})

	// Scaffold generates the configuration every target runs on, and it runs on its
	// own generated copy. The root config alone leaves each `configs/src` face free
	// to fall behind the template that emits it, which is a drift no other gate can
	// see, so the comparison covers every configuration artifact this repository
	// materializes rather than one of them.
	// This package adds the isolated templates proof project through an explicit
	// expected overlay; every generated byte outside that overlay still compares.
	it('keeps generated configurations byte-identical with the local templates project overlay', () => {
		const blueprint = createBlueprint('scaffold', {
			src: ['core', 'server'],
			bin: ['main'],
			guides: true,
			setup: ['node'],
			skills: true,
			tree: true,
		})
		const artifacts = blueprintToConfigArtifacts(blueprint)

		// The population, stated before the comparison drawn from it, because an empty
		// artifact list satisfies a loop of assertions in exactly the same way a clean
		// one does.
		expect(artifacts.map(({ path }) => path)).toStrictEqual([
			'tsconfig.json',
			'vite.config.ts',
			'configs/src/vite.core.config.ts',
			'configs/src/tsconfig.core.json',
			'configs/src/vite.server.config.ts',
			'configs/src/tsconfig.server.json',
			'configs/src/vite.bin.config.ts',
			'configs/src/tsconfig.bin.json',
			'configs/agents/tsconfig.skills.json',
		])
		const compared = artifacts.map((artifact) => {
			if (artifact.origin === 'host') throw new Error('Expected configuration content')
			return {
				path: artifact.path,
				current: readFileSync(resolve(artifact.path), 'utf8'),
				generated:
					artifact.path === 'vite.config.ts'
						? artifact.content
								.replace(
									"include: ['tests/src/core/**/*.test.ts'],",
									"include: ['tests/src/core/**/*.test.ts'],\n\t\t\texclude: ['tests/src/core/templates.test.ts'],",
								)
								.replace(
									'export function distribution(',
									TEMPLATE_PROJECT_CONFIG + 'export function distribution(',
								)
								.replace('\t\t\tskills,\n', '\t\t\tskills,\n\t\t\ttemplates,\n')
						: artifact.content,
			}
		})
		// Compared as one relation rather than file by file, so a failure names the
		// path that drifted beside the bytes that moved.
		expect(Object.fromEntries(compared.map(({ path, current }) => [path, current]))).toStrictEqual(
			Object.fromEntries(compared.map(({ path, generated }) => [path, generated])),
		)

		// The control: the same repository compiled from a blueprint missing facts
		// this checkout declares emits a root configuration this checkout does not hold, so the
		// comparison above discriminates rather than reporting agreement by shape.
		expect(readFileSync(resolve('vite.config.ts'), 'utf8')).not.toBe(
			blueprintToRootVite(createBlueprint('scaffold', { src: ['core', 'server'] })),
		)
	})

	// This measures emitted text. That a build actually leaves a declared peer
	// external is a different claim, and `tests/src/core/templates.test.ts` proves
	// it by building both published faces of a staged workspace for real.
	it('emits the peer clause in every published build face', () => {
		// The emitted configuration reads the live manifest rather than compiling a
		// Blueprint fact. A peer added there by hand therefore stays external and
		// survives `overwrite`, because the manifest artifact is `ownership: 'birth'`
		// and `overwrite` rewrites only the `@orkestrel/*` range set.
		const peer = { name: 'vitest', range: '>=4.0.0' }
		const selected = buildBlueprint({
			src: ['core', 'browser', 'server'],
			app: ['browser', 'server'],
			peers: [peer],
			bin: ['main'],
		})
		const absent = buildBlueprint({
			src: ['core', 'browser', 'server'],
			app: ['browser', 'server'],
			bin: ['main'],
		})
		const configuration = blueprintToRootVite(selected)
		const contents = blueprintToConfigArtifacts(selected)
			.filter(({ path }) => path === 'vite.config.ts' || path === 'configs/src/vite.core.config.ts')
			.map(({ content }) => content)
			.join('\n')
		const clause = "peers.some((peer) => id === peer || id.startsWith(peer + '/'))"

		expect(blueprintToManifest(selected)).toContain('"peerDependencies": {')
		expect(blueprintToManifest(absent)).not.toContain('"peerDependencies": {')
		expect(configuration).toBe(blueprintToRootVite(absent))
		expect(configuration).toContain("import manifest from './package.json' with { type: 'json' }")
		expect(configuration).toContain("throw new Error('package peerDependencies must be an object')")
		expect(contents).not.toContain(clause)
		expect(contents).toContain('resolveExternal(id, { peers, refused: [], siblings: [] })')
		expect(configuration).not.toContain(peer.range)
	})

	it('registers the conformance and live-service projects only when their fact is set', () => {
		const bare = blueprintToRootVite(buildBlueprint())
		expect(bare).not.toContain("name: { label: 'conformance',")
		expect(bare).not.toContain('export function service')

		const measured = blueprintToRootVite(buildBlueprint({ conformance: true }))
		expect(measured).toContain(
			'export function conformance(override?: UserConfig): UserConfig {\n\tconst project: UserConfig = {\n\t\tresolve,\n',
		)
		expect(measured).toContain("include: ['tests/conformance.test.ts']")
		expect(measured).toContain("setupFiles: ['./tests/setup.ts'],\n\t\t\tenvironment: 'node',")
		expect(measured).toContain(
			'projects: [srcCore, policy, config, conformance, distribution, probe]',
		)

		// Each service project names the shared readiness module by path, so the registration
		// and the emitted setup module have to agree on that exact path.
		const live = blueprintToRootVite(buildBlueprint({ services: ['ollama', 'search'] }))
		expect(live).toContain(
			'export function service(name: string, override?: UserConfig): UserConfig {\n',
		)
		expect(live).toContain("\t\t\tname: { label: `service:${name}`, color: 'red' },\n")
		expect(live).toContain('\t\t\tinclude: [`tests/services/${name}/**/*.test.ts`],\n')
		expect(live).toContain(
			"\t\t\tsetupFiles: [\n\t\t\t\t'./tests/setup.ts',\n\t\t\t\t'./tests/setupServices.ts',\n",
		)
		expect(live).toContain('\t\t\tfileParallelism: false,\n')
		expect(live).toContain(
			"export function serviceOllama(override?: UserConfig): UserConfig {\n\treturn service('ollama', override)\n}\n",
		)
		expect(live).toContain(
			"export function serviceSearch(override?: UserConfig): UserConfig {\n\treturn service('search', override)\n}\n",
		)
		expect(live).toContain(
			'projects: [srcCore, policy, config, serviceOllama, serviceSearch, distribution, probe]',
		)
		expect(live).toContain("import { existsSync } from 'node:fs'")
		expect(bare).not.toContain("import { existsSync } from 'node:fs'")
		const artifacts = blueprintToTestArtifacts(
			buildBlueprint({ services: ['ollama', 'search'] }),
		).map(({ path }) => path)
		expect(artifacts.filter((path) => /^tests\/setupServ/u.test(path))).toStrictEqual([
			'tests/setupServices.ts',
		])

		// A vendor list is not the axis. It emits the provisioner and nothing that
		// runs against it.
		const vendors = blueprintToRootVite(buildBlueprint({ vendors: ['ollama'] }))
		expect(vendors).not.toContain('export function service')
		expect(
			blueprintToTestArtifacts(buildBlueprint({ vendors: ['ollama'] })).map(({ path }) => path),
		).not.toContain('tests/setupServices.ts')
	})

	// The study project follows the test files beneath `tests/studies`. Its harness module,
	// `tests/setupStudy.ts`, is imported by those tests and is no project's setup file, so
	// the registration names `tests/setup.ts` alone and the plan carries no study module.
	it('registers the study project only when its fact is set, with no planned harness module', () => {
		const bare = blueprintToRootVite(buildBlueprint())
		expect(bare).not.toContain("name: { label: 'studies',")
		expect(bare).not.toContain('export function studies(')

		const studied = blueprintToRootVite(buildBlueprint({ studies: true }))
		expect(studied).toContain(
			'// Run these @orkestrel/study proofs on demand with npm run test:studies;\n// no gate or chain runs them.\nexport function studies(override?: UserConfig): UserConfig {\n\tconst project: UserConfig = {\n\t\tresolve,\n',
		)
		expect(studied).toContain("name: { label: 'studies', color: 'red' },")
		expect(studied).toContain("include: ['tests/studies/**/*.test.ts'],")
		expect(studied).toContain(
			"setupFiles: ['./tests/setup.ts'],\n\t\t\tenvironment: 'node',\n\t\t\tbrowser: { enabled: false },\n\t\t\ttestTimeout: 120_000,\n\t\t\thookTimeout: 120_000,\n\t\t\tfileParallelism: false,\n\t\t\tsequence: { groupOrder: 1 },\n",
		)
		expect(studied).not.toContain('setupStudy')
		expect(studied).toContain('projects: [srcCore, policy, config, studies, distribution, probe]')

		const both = blueprintToRootVite(buildBlueprint({ services: ['ollama'], studies: true }))
		expect(both).toContain(
			'projects: [srcCore, policy, config, serviceOllama, studies, distribution, probe]',
		)
		expect(both.indexOf('export function serviceOllama(')).toBeLessThan(
			both.indexOf('export function studies('),
		)
		expect(both.indexOf('export function studies(')).toBeLessThan(
			both.indexOf('export function distribution('),
		)

		const compiler = new Compiler()
		try {
			const plan = compiler.compile(
				createBlueprint('desk', {
					src: ['core', 'server'],
					bin: ['main'],
					services: ['ollama'],
					studies: true,
				}),
			).plan
			const paths = plan?.artifacts.map(({ path }) => path) ?? []
			// The plan must hold the neighbouring harness module, or an empty list proves nothing.
			expect(paths).toContain('tests/setupServices.ts')
			expect(paths.filter((path) => path.includes('setupStudy'))).toEqual([])
		} finally {
			compiler.destroy()
		}
		expect(HOST_PATHS.filter((path) => path.includes('setupStudy'))).toEqual([])
	})

	// A generated workspace runs the `lint:check` and `format:check` it was given on
	// the bytes `new` wrote, so each span below is pinned to the text those gates
	// accept. Each covers the selections that reach both sides of its branch, because
	// one selection per span reads as covered while measuring one side.
	it('imports the configuration helpers a selection actually reaches', () => {
		// The memberships the helper symbols have: a core build enforces logs,
		// `bin` also bounds its output, an application core only bounds its
		// environment, and a published server reaches every helper.
		expect(blueprintToRootVite(buildBlueprint({ src: ['core'] }))).toContain(
			"import { enforceBuildLog } from './configs/helpers.js'\n",
		)
		expect(blueprintToRootVite(buildBlueprint({ src: ['core'], bin: ['main'] }))).toContain(
			"import { enforceBuildLog, outputBoundary, resolveExternal } from './configs/helpers.js'\n",
		)
		expect(blueprintToRootVite(buildBlueprint({ src: [], app: ['core'] }))).toContain(
			"import { environmentBoundary } from './configs/helpers.js'\n",
		)
		expect(blueprintToRootVite(buildBlueprint({ src: ['core', 'server'] }))).toContain(
			"import {\n\tenforceBuildLog,\n\tenvironmentBoundary,\n\toutputBoundary,\n\tresolveExternal,\n} from './configs/helpers.js'\n",
		)
		expect(blueprintToRootVite(buildBlueprint({ app: ['browser'], showcase: true }))).toContain(
			"import {\n\tenforceBuildLog,\n\tentryBlocking,\n\tenvironmentBoundary,\n\thashShowcasePolicy,\n\toutputBoundary,\n\tresolveApplication,\n\tstampPage,\n} from './configs/helpers.js'\n",
		)
		// The removed runtime filesystem classifier leaves the URL import directly
		// after the imports every root configuration makes. `mergeOverride` is emitted
		// for every selection and names `PluginOption` and `mergeConfig`, so both reach
		// a workspace that selects no showcase.
		expect(blueprintToRootVite(buildBlueprint({ src: ['core'] }))).toContain(
			"import type { PluginOption, UserConfig } from 'vite'\nimport { mergeConfig } from 'vite'\nimport { createProgressPlugin } from '@orkestrel/test/server'\nimport { defineConfig } from 'vitest/config'\nimport manifest from './package.json' with { type: 'json' }\nimport tsconfig from './tsconfig.json' with { type: 'json' }\nimport { enforceBuildLog } from './configs/helpers.js'\nimport { fileURLToPath, URL } from 'node:url'",
		)
	})

	it('wires the build-log guard into every bundle-emitting factory', () => {
		const configuration = blueprintToRootVite(
			buildBlueprint({
				src: ['core', 'browser', 'server'],
				app: ['core', 'browser', 'server'],
				bin: ['main'],
				showcase: true,
			}),
		)
		const appCoreStart = configuration.indexOf('export function appCore')
		const appCoreEnd = configuration.indexOf('export function appBrowser')

		expect(configuration.split('onLog: enforceBuildLog')).toHaveLength(7)
		expect(configuration).toContain(
			'export function appShowcase(mode: string, override?: UserConfig): UserConfig {',
		)
		expect(appCoreStart).toBeGreaterThan(-1)
		expect(appCoreEnd).toBeGreaterThan(appCoreStart)
		expect(configuration.slice(appCoreStart, appCoreEnd)).not.toContain('enforceBuildLog')
	})

	// A generated workspace launches Chromium through the resolver it was given, so
	// the emission and the spans that reach it are pinned beside the selections
	// that produce them. The membership is a browser on either axis.
	it('emits the browser resolver for exactly the selections that launch one', () => {
		for (const blueprint of [
			buildBlueprint({ src: ['core', 'browser'] }),
			buildBlueprint({ src: [], app: ['browser'] }),
			buildBlueprint({ src: ['browser'], app: ['browser'] }),
		]) {
			expect(blueprintToConfigArtifacts(blueprint).map(({ path }) => path)).toContain(
				'configs/browsers.ts',
			)
		}
		for (const blueprint of [
			buildBlueprint({ src: ['core'] }),
			buildBlueprint({ src: ['core', 'server'], bin: ['main'] }),
			buildBlueprint({ src: [], app: ['core', 'server'] }),
		]) {
			const artifacts = blueprintToConfigArtifacts(blueprint)
			expect(artifacts.map(({ path }) => path)).not.toContain('configs/browsers.ts')
			// A workspace with no browser declares no `playwright`, so no configuration
			// it receives may name one either.
			for (const artifact of artifacts) {
				if (artifact.origin === 'host') throw new Error('Expected configuration content')
				expect(artifact.content).not.toContain('playwright')
			}
		}
	})

	it('wires the emitted root configuration to the resolver beside it', () => {
		const published = blueprintToRootVite(buildBlueprint({ src: ['core', 'browser'] }))
		const application = blueprintToRootVite(buildBlueprint({ src: [], app: ['browser'] }))
		for (const content of [published, application]) {
			expect(content).toContain(
				"import { resolveBrowser, resolvePinnedBrowser } from './configs/browsers.js'\n",
			)
			// Resolved once, above every factory that reads it, because a provider
			// resolved per project would probe the filesystem once per project.
			expect(content).toContain(
				"\nconst browserOptions = resolveBrowser(resolvePinnedBrowser(), process.platform, process.env)\n// Vitest writes a page.screenshot() capture beside its test file unless a directory is named.\nconst screenshots = resolveWorkspacePath('tmp/captures/screenshots')\n\n",
			)
		}
		expect(published).toContain('\t\t\tprovider: playwright(browserOptions),\n')
		expect(application).toContain('\t\t\t\tprovider: playwright(browserOptions),\n')
		// The control: neither span is part of the skeleton, so a selection that emits
		// no resolver names nothing that would fail to resolve.
		const core = blueprintToRootVite(buildBlueprint({ src: ['core'] }))
		expect(core).not.toContain('./configs/browsers.js')
		expect(core).not.toContain('browserOptions')
		expect(core).not.toContain('screenshots')
	})

	it('writes each selection-dependent span the way the formatter leaves it', () => {
		for (const environment of ['browser', 'server'] as const) {
			expect(blueprintToRootVite(buildBlueprint({ src: [environment] }))).toContain(
				'return resolveExternal(id, { peers, refused: [], siblings: [] })',
			)
			const withCore = blueprintToRootVite(buildBlueprint({ src: ['core', environment] }))
			expect(withCore).toContain("id === '@src/core' ||")
			expect(withCore).toContain("siblings: [resolveWorkspacePath('src/core/index.ts')]")
		}
		// The browser plugin array fits the vendored width, so the formatter emits its
		// entries joined, and the showcase adds none of them: a showcase declares its
		// own plugins and composes on the browser configuration.
		const browser = blueprintToRootVite(buildBlueprint({ app: ['browser'] }))
		const showcase = blueprintToRootVite(buildBlueprint({ app: ['browser'], showcase: true }))
		for (const content of [browser, showcase]) {
			expect(content).toContain(
				"\t\tplugins: [outputBoundary(output), environmentBoundary('app/browser'), entryBlocking()],\n",
			)
		}
		// The showcase plugin array carries a call the width cannot hold and an inline
		// plugin object, so the formatter breaks it across lines.
		expect(showcase).toContain(
			'\t\tplugins: [\n\t\t\toutputBoundary(output),\n\t\t\tviteSingleFile({\n\t\t\t\tremoveViteModuleLoader: true,\n\t\t\t\tuseRecommendedBuildConfig: true,\n\t\t\t}),\n\t\t\tshowcaseStamp,\n',
		)
		expect(showcase).toContain(
			'\t}\n\treturn applications[application](mergeOverride(showcase, override))\n}\n',
		)
		expect(browser).not.toContain('viteSingleFile')
	})

	// The configuration a browser workspace actually runs, read as the bytes it
	// receives rather than as a fragment of them, for a showcase selection and for the
	// same selection without one. Every factory takes the caller's override and merges
	// it, and no wrapper merges from outside, so both sides of the showcase branch are
	// pinned where a generated workspace meets them.
	it('emits every browser workspace configuration for a showcase selection and for none', () => {
		const showcased = buildBlueprint({ src: ['core'], app: ['core', 'browser'], showcase: true })
		const plain = buildBlueprint({ src: ['core'], app: ['core', 'browser'] })
		const wrapperCore = `import { defineConfig } from 'vite'
import {
	declarationRollup,
	environmentBoundary,
	outputBoundary,
	resolveExternal,
} from '../helpers.js'
import { peers, srcCore, resolveWorkspacePath } from '../../vite.config.ts'

export default defineConfig(
	srcCore({
		publicDir: false,
		plugins: [
			outputBoundary('dist/src/core'),
			environmentBoundary('src/core'),
			declarationRollup({
				project: resolveWorkspacePath('configs/src/tsconfig.core.json'),
				types: ['node'],
			}),
		],
		build: {
			lib: {
				entry: resolveWorkspacePath('src/core/index.ts'),
				formats: ['es', 'cjs'],
				fileName: (format: string) => (format === 'es' ? 'index.js' : 'index.cjs'),
			},
			outDir: 'dist/src/core',
			rolldownOptions: {
				external: (id: string) => resolveExternal(id, { peers, refused: [], siblings: [] }),
			},
		},
	}),
)
`
		const wrapperBrowser = `import { defineConfig } from 'vite'
import { appBrowser } from '../../vite.config.ts'

export default defineConfig(appBrowser())
`
		const wrapperShowcase = `import { defineConfig } from 'vite'
import { appShowcase } from '../../vite.config.ts'

export default defineConfig(({ mode }) => appShowcase(mode))
`
		const showcaseWrappers = collectWrappers(showcased)
		const plainWrappers = collectWrappers(plain)

		expect(showcaseWrappers).toStrictEqual({
			'configs/src/vite.core.config.ts': wrapperCore,
			'configs/app/vite.browser.config.ts': wrapperBrowser,
			'configs/app/vite.showcase.config.ts': wrapperShowcase,
		})
		expect(plainWrappers).toStrictEqual({
			'configs/src/vite.core.config.ts': wrapperCore,
			'configs/app/vite.browser.config.ts': wrapperBrowser,
		})
		// No emitted wrapper merges from outside the factory, and the `mergeConfig`
		// import that let one do so moved to the root configuration where the merge is.
		for (const content of [...Object.values(showcaseWrappers), ...Object.values(plainWrappers)]) {
			expect(content).not.toContain('mergeConfig')
			expect(content).toContain("import { defineConfig } from 'vite'\n")
		}

		const merge = `export function mergeOverride(base: UserConfig, override?: UserConfig): UserConfig {
	if (
		override !== undefined &&
		'command' in override &&
		'mode' in override &&
		typeof override.mode !== 'string'
	) {
		throw new Error('The project invocation carries no string mode')
	}
	const effective: UserConfig | undefined =
		override !== undefined && 'command' in override && typeof override.mode === 'string'
			? { mode: override.mode }
			: override
	const merged: UserConfig = effective === undefined ? { ...base } : mergeConfig(base, effective)
	const name = merged.test?.name
	const label = typeof name === 'string' ? name : name?.label
	const browser = merged.test?.browser
	const named: UserConfig =
		label !== undefined && browser?.instances !== undefined
			? {
					...merged,
					test: {
						...merged.test,
						browser: {
							...browser,
							instances: browser.instances.map((instance) => ({
								...instance,
								name: instance.name ?? \`\${label} (\${instance.browser})\`,
							})),
						},
					},
				}
			: merged
	if (named.plugins === undefined || effective === undefined) return named
	const candidates = [...(effective.plugins ?? [])]
	const bases = [...(base.plugins ?? [])]
	// A base plugin takes the first candidate of its own name that no earlier base plugin took, and
	// candidates of other names never compete for it, so its pick is the candidate whose rank among
	// its name equals the number of earlier base plugins sharing that name.
	const chosen = bases.map((plugin, position) =>
		isNamedPlugin(plugin)
			? candidates
					.flatMap((candidate, index) =>
						isNamedPlugin(candidate) && candidate.name === plugin.name ? [index] : [],
					)
					.at(
						bases
							.slice(0, position)
							.filter((earlier) => isNamedPlugin(earlier) && earlier.name === plugin.name).length,
					)
			: undefined,
	)
	return {
		...named,
		plugins: [
			...bases.map((plugin, position) => {
				const index = chosen[position]
				return index === undefined ? plugin : (candidates[index] ?? plugin)
			}),
			...candidates.filter((_, index) => !chosen.includes(index)),
		],
	}
}

function isNamedPlugin(plugin: PluginOption): plugin is { name: string } {
	return (
		typeof plugin === 'object' &&
		plugin !== null &&
		!Array.isArray(plugin) &&
		!('then' in plugin && typeof plugin.then === 'function') &&
		'name' in plugin &&
		typeof plugin.name === 'string'
	)
}
`
		const factoryBrowser = `export function appBrowser(override?: UserConfig): UserConfig {
	const output = 'dist/app/browser'
	const project: UserConfig = {
		resolve,
		optimizeDeps,
		plugins: [outputBoundary(output), environmentBoundary('app/browser'), entryBlocking()],
		root: resolveWorkspacePath('app/browser'),
		publicDir: false,
		build: {
			assetsInlineLimit: 0,
			emptyOutDir: true,
			outDir: resolveWorkspacePath(output),
			rolldownOptions: {
				onLog: enforceBuildLog,
				input: resolveWorkspacePath('app/browser/index.html'),
			},
		},
		test: {
			name: { label: 'app:browser', color: 'blue' },
			root: resolveWorkspacePath('.'),
			dir: resolveWorkspacePath('.'),
			include: ['tests/app/browser/**/*.test.ts'],
			setupFiles: ['./tests/setup.ts', './tests/setupBrowser.ts'],
			browser: {
				enabled: true,
				provider: playwright(browserOptions),
				commands,
				screenshotDirectory: screenshots,
				instances: [{ browser: 'chromium', headless: true }],
			},
			fileParallelism: false,
			sequence: { groupOrder: 1 },
		},
	}
	return mergeOverride(project, override)
}
`
		const factoryShowcase = `const showcaseStamp: PluginOption = {
	name: 'orkestrel-showcase-html',
	enforce: 'post',
	generateBundle(_, bundle) {
		for (const file of Object.values(bundle)) {
			if (
				file.type === 'asset' &&
				typeof file.source === 'string' &&
				file.fileName.endsWith('.html')
			) {
				file.source = stampPage(hashShowcasePolicy(file.source))
			}
		}
	},
}

function createShowcaseNaming(application: string): PluginOption {
	return {
		name: 'orkestrel-showcase-name',
		enforce: 'post',
		writeBundle(options) {
			if (options.dir === undefined) throw new Error('The showcase output is absent.')
			renameSync(
				resolvePath(options.dir, 'index.html'),
				resolvePath(options.dir, application + '.html'),
			)
		},
	}
}

export function appShowcase(mode: string, override?: UserConfig): UserConfig {
	const application = resolveApplication(mode, applications)
	const output = 'showcase'
	const showcase: UserConfig = {
		plugins: [
			outputBoundary(output),
			viteSingleFile({
				removeViteModuleLoader: true,
				useRecommendedBuildConfig: true,
			}),
			showcaseStamp,
			createShowcaseNaming(application),
		],
		build: {
			// The \`appBrowser\` factory sets \`assetsInlineLimit\` to 0, so every asset becomes
			// its own file, and 4096 is Vite's own default put back. The \`viteSingleFile\`
			// plugin overwrites the value while the \`useRecommendedBuildConfig\` option stays
			// true, so this line takes effect only in a workspace that turns that option off.
			assetsInlineLimit: 4096,
			cssMinify: 'lightningcss',
			emptyOutDir: false,
			minify: 'oxc',
			modulePreload: false,
			outDir: resolveWorkspacePath(output),
			reportCompressedSize: false,
			sourcemap: false,
			target: 'esnext',
		},
	}
	return applications[application](mergeOverride(showcase, override))
}
`
		const showcaseConfig = blueprintToRootVite(showcased)
		const plainConfig = blueprintToRootVite(plain)
		for (const content of [showcaseConfig, plainConfig]) {
			expect(content).toContain(merge)
			expect(content).toContain(factoryBrowser)
		}
		expect(showcaseConfig).toContain(`${factoryBrowser}\n${factoryShowcase}`)
		expect(plainConfig).not.toContain('appShowcase')
		expect(plainConfig).not.toContain('viteSingleFile')

		// The control, drawn from outside the population every pin above covers — a
		// browser workspace — because a selection carrying no browser environment emits
		// no browser wrapper and no browser factory. It establishes that the wrapper maps
		// and the browser factory read what the selection emits rather than agreeing by
		// shape. It establishes nothing about the merge pin, which every selection emits
		// identically, so that pin's red comes from renaming a binding inside the emitted
		// merge and watching this case fail.
		const unselected = buildBlueprint({ src: ['core'], app: ['core'] })
		const unselectedWrappers = collectWrappers(unselected)
		expect(unselectedWrappers).not.toStrictEqual(showcaseWrappers)
		expect(unselectedWrappers).not.toStrictEqual(plainWrappers)
		expect(blueprintToRootVite(unselected)).not.toContain(factoryBrowser)
	})

	// Both published faces roll up through `declarationRollup`, and both reach core
	// through the shared `rewriteCoreSpecifier`, so each carries the same call and
	// comment where a reader of that file meets it.
	it('reaches core through the rewrite in every emitted published face', () => {
		const artifacts = blueprintToConfigArtifacts(
			buildBlueprint({ src: ['core', 'browser', 'server'] }),
		)
		for (const path of [
			'configs/src/vite.browser.config.ts',
			'configs/src/vite.server.config.ts',
		]) {
			const face = artifacts.find((artifact) => artifact.path === path)
			expect(face?.content).toContain('declarationRollup({')
			expect(face?.content).toContain('rewrite: rewriteCoreSpecifier,')
			expect(face?.content).toContain(
				"// The roll-up reaches src/core through a specifier the tarball does not carry, so the rewrite\n// externalizes core through the package's own published root export, on the final roll-up alone.",
			)
		}
	})
})

// A package registers its own Vitest browser commands in `configs/commands.ts`, which every
// browser factory reads. The file is presence-owned, so `repair` and `overwrite` restore it when
// it is absent and keep the bytes a package wrote.
describe('blueprintToRootVite browser commands', () => {
	it('plans the presence-owned commands seed for exactly the selections that get the resolver', () => {
		for (const blueprint of [
			buildBlueprint({ src: ['core', 'browser'] }),
			buildBlueprint({ src: [], app: ['browser'] }),
			buildBlueprint({ src: ['browser'], app: ['browser'] }),
			buildBlueprint({ src: [], styles: true }),
		]) {
			const artifacts = blueprintToConfigArtifacts(blueprint)
			expect(artifacts.map(({ path }) => path)).toContain('configs/browsers.ts')
			expect(artifacts.find(({ path }) => path === 'configs/commands.ts')).toStrictEqual({
				path: 'configs/commands.ts',
				group: 'configs',
				ownership: 'presence',
				origin: 'template',
				content: CONFIG_TEMPLATES.commands,
			})
		}
		for (const blueprint of [
			buildBlueprint({ src: ['core'] }),
			buildBlueprint({ src: ['core', 'server'], bin: ['main'] }),
			buildBlueprint({ src: [], app: ['core', 'server'] }),
		]) {
			const paths = blueprintToConfigArtifacts(blueprint).map(({ path }) => path)
			expect(paths).not.toContain('configs/browsers.ts')
			expect(paths).not.toContain('configs/commands.ts')
		}
	})

	it('reads the commands record and the screenshot directory in every factory that names the browser provider', () => {
		for (const blueprint of [
			buildBlueprint({ src: ['core', 'browser'] }),
			buildBlueprint({ src: [], app: ['browser'] }),
			buildBlueprint({ src: [], styles: true }),
			buildBlueprint({
				src: ['core', 'browser'],
				app: ['core', 'browser'],
				styles: true,
				journey: true,
				setup: ['browser'],
				integration: true,
				extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
			}),
		]) {
			const configuration = blueprintToRootVite(blueprint)
			expect(configuration).toContain(
				"import { resolveBrowser, resolvePinnedBrowser } from './configs/browsers.js'\nimport { commands } from './configs/commands.js'\n",
			)
			const providers = configuration.match(/^\t+provider: playwright\(browserOptions\),$/gmu) ?? []
			expect(providers.length).toBeGreaterThan(0)
			// Each provider line is followed by the record at its own indentation.
			expect(
				configuration.match(/^(\t+)provider: playwright\(browserOptions\),\n\1commands,$/gmu),
			).toStrictEqual(providers.map((line) => `${line}\n${line.replace(/\S.*$/u, '')}commands,`))
			expect(configuration.match(/^\t+commands,$/gmu)).toHaveLength(providers.length)
			// The record line is followed by the one screenshot directory at the same indentation.
			expect(
				configuration.match(/^(\t+)commands,\n\1screenshotDirectory: screenshots,$/gmu),
			).toHaveLength(providers.length)
			expect(configuration.match(/^const screenshots = /gmu)).toHaveLength(1)
		}
		const plain = blueprintToRootVite(buildBlueprint({ src: ['core'] }))
		expect(plain).not.toContain('configs/commands.js')
		expect(plain).not.toMatch(/^\t+commands,$/mu)
		expect(plain).not.toContain('screenshotDirectory')
	})

	it('gives every browser project and journey project the commands its target registers and its screenshot directory', async () => {
		const scratch = createScratch({ prefix: 'scaffold-browser-commands-' })
		try {
			const blueprint = createBlueprint('proof', {
				src: ['core', 'browser'],
				app: ['browser'],
				journey: true,
			})
			stageRootConfig(blueprint, scratch, 'proof')
			scratch.link('proof/node_modules', resolve('node_modules'))
			// One bundle carries the module, the root configuration, and each journey project, so the
			// record each project holds and the module's own export are one object graph. The journey
			// projects take the browser command the capture wrapper factory passes in its override.
			scratch.write(
				'proof/configs/proof.config.ts',
				"import { commands } from './commands.js'\nimport configuration, { appJourney } from '../vite.config.js'\n\nconst readCaptureFrames = () => []\nconst journeys = [\n\t{ name: 'desktop', width: 1280, height: 800 },\n\t{ name: 'compact', width: 390, height: 844 },\n].map((variant) =>\n\tappJourney(variant, 'browser', { test: { browser: { commands: { readCaptureFrames } } } }),\n)\n\nexport default { commands, configuration, journeys, readCaptureFrames }\n",
			)
			for (const [content, keys] of [
				[COMMANDS_PROBE_TEXT, ['probe']],
				[CONFIG_TEMPLATES.commands, []],
			] as const) {
				scratch.write('proof/configs/commands.ts', content)
				const loaded = await loadConfigFromFile(
					{ command: 'serve', mode: 'test' },
					resolve(scratch.path, 'proof/configs/proof.config.ts'),
					resolve(scratch.path, 'proof'),
					'silent',
				)
				const bundle: unknown = loaded?.config
				if (!isRecord(bundle) || !isRecord(bundle.configuration) || !isRecord(bundle.commands))
					throw new Error('The proof configuration loaded no commands and no configuration')
				const test = bundle.configuration.test
				if (!isRecord(test) || !Array.isArray(test.projects))
					throw new Error('The root configuration carries no projects')
				const rows: readonly unknown[] = test.projects
				const journeys = bundle.journeys
				if (!Array.isArray(journeys)) throw new Error('The proof composes no journey projects')
				const projects: readonly unknown[] = [
					...rows.map((row): unknown =>
						typeof row === 'function'
							? Reflect.apply(row, undefined, [{ command: 'serve', mode: 'test' }])
							: row,
					),
					...journeys,
				]
				const browsers = projects.flatMap((project) =>
					isRecord(project) &&
					isRecord(project.test) &&
					isRecord(project.test.browser) &&
					project.test.browser.enabled === true &&
					isRecord(project.test.name)
						? [
								{
									label: project.test.name.label,
									commands: project.test.browser.commands,
									screenshots: project.test.browser.screenshotDirectory,
								},
							]
						: [],
				)
				expect(browsers.map(({ label }) => label)).toStrictEqual([
					'src:browser',
					'app:browser',
					'bench:browser',
					'journey:desktop',
					'journey:compact',
				])
				const registered = bundle.commands
				expect(Object.isFrozen(registered)).toBe(true)
				expect(Object.keys(registered)).toStrictEqual(keys)
				for (const { label, screenshots } of browsers) {
					expect({ label, screenshots }).toStrictEqual({
						label,
						screenshots: resolve(scratch.path, 'proof/tmp/captures/screenshots'),
					})
				}
				for (const { label, commands } of browsers) {
					const journeyed = typeof label === 'string' && label.startsWith('journey:')
					expect({
						label,
						keys: isRecord(commands) ? Object.keys(commands) : commands,
					}).toStrictEqual({ label, keys: journeyed ? [...keys, 'readCaptureFrames'] : keys })
					for (const key of keys) {
						expect(isRecord(commands) ? commands[key] : commands).toBe(registered[key])
					}
					expect(isRecord(commands) ? commands.readCaptureFrames : commands).toBe(
						journeyed ? bundle.readCaptureFrames : undefined,
					)
				}
			}
		} finally {
			scratch.destroy()
		}
	}, 60_000)

	// A command body runs in the configuration bundle, where Node resolves a native import
	// without the workspace's aliases. The root Vite server carries them, so a command loads
	// workspace source through `context.project.vitest.import` at call time.
	it('loads aliased workspace source in a commands body through the root Vitest server alone', async () => {
		const scratch = createScratch({ prefix: 'scaffold-browser-commands-route-' })
		try {
			stageRootConfig(
				createBlueprint('proof', { src: ['core', 'browser', 'server'] }),
				scratch,
				'proof',
			)
			scratch.link('proof/node_modules', resolve('node_modules'))
			scratch.write('proof/src/core/index.ts', "export const GREETING = 'hello'\n")
			scratch.write(
				'proof/src/server/index.ts',
				"import { GREETING } from '@src/core'\n\nexport const message = GREETING + ' from the server'\n",
			)
			scratch.write('proof/configs/commands.ts', COMMANDS_ROUTE_TEXT)
			const root = resolve(scratch.path, 'proof')
			const loaded = await loadConfigFromFile(
				{ command: 'serve', mode: 'test' },
				resolve(root, 'vite.config.ts'),
				root,
				'silent',
			)
			const rows: readonly unknown[] = loaded?.config.test?.projects ?? []
			const commands = rows
				.map((row): unknown =>
					typeof row === 'function'
						? Reflect.apply(row, undefined, [{ command: 'serve', mode: 'test' }])
						: row,
				)
				.flatMap((project) =>
					isRecord(project) &&
					isRecord(project.test) &&
					isRecord(project.test.name) &&
					project.test.name.label === 'src:browser' &&
					isRecord(project.test.browser) &&
					isRecord(project.test.browser.commands)
						? [project.test.browser.commands]
						: [],
				)
			expect(commands).toHaveLength(1)
			const native = commands[0]?.native
			const routed = commands[0]?.routed
			if (typeof native !== 'function' || typeof routed !== 'function')
				throw new Error('The src:browser project carries neither command')
			// The hazard: the bundled body imports the module natively, and Node resolves the
			// module's own `@src/core` import as a package.
			await expect(Reflect.apply(native, undefined, [])).rejects.toMatchObject({
				code: 'ERR_MODULE_NOT_FOUND',
				message: expect.stringContaining("Cannot find package '@src/core'"),
			})
			const vitest = await createVitest('test', {
				root,
				config: resolve(root, 'vite.config.ts'),
				watch: false,
			})
			try {
				const imported: unknown = await vitest.import(resolve(root, 'src/server/index.ts'))
				expect(isRecord(imported) ? imported.message : imported).toBe('hello from the server')
				const called: unknown = await Reflect.apply(routed, undefined, [
					{ project: vitest.getRootProject() },
				])
				expect(called).toBe('hello from the server')
			} finally {
				await vitest.close()
			}
		} finally {
			scratch.destroy()
		}
	}, 60_000)
})

describe('blueprintToConfigArtifacts app matrix', () => {
	it('emits exactly the core app config', () => {
		expect(
			blueprintToConfigArtifacts(buildBlueprint({ app: ['core'] }))
				.filter(({ path }) => path.startsWith('configs/app/'))
				.map(({ path }) => path),
		).toStrictEqual(['configs/app/tsconfig.core.json'])
	})

	it('emits exactly the browser app configs', () => {
		expect(
			blueprintToConfigArtifacts(buildBlueprint({ app: ['browser'] }))
				.filter(({ path }) => path.startsWith('configs/app/'))
				.map(({ path }) => path),
		).toStrictEqual(['configs/app/vite.browser.config.ts', 'configs/app/tsconfig.browser.json'])
	})

	it('emits exactly the server app configs', () => {
		expect(
			blueprintToConfigArtifacts(buildBlueprint({ app: ['server'] }))
				.filter(({ path }) => path.startsWith('configs/app/'))
				.map(({ path }) => path),
		).toStrictEqual(['configs/app/vite.server.config.ts', 'configs/app/tsconfig.server.json'])
	})

	it('emits exactly the full app config matrix', () => {
		expect(
			blueprintToConfigArtifacts(buildBlueprint({ app: ['core', 'browser', 'server'] }))
				.filter(({ path }) => path.startsWith('configs/app/'))
				.map(({ path }) => path),
		).toStrictEqual([
			'configs/app/tsconfig.core.json',
			'configs/app/vite.browser.config.ts',
			'configs/app/tsconfig.browser.json',
			'configs/app/vite.server.config.ts',
			'configs/app/tsconfig.server.json',
		])
	})

	it('emits the same exact app matrix without a src axis', () => {
		expect(
			blueprintToConfigArtifacts(
				buildBlueprint({ src: [], app: ['core', 'browser', 'server'] }),
			).map(({ path }) => path),
		).toStrictEqual([
			'tsconfig.json',
			'vite.config.ts',
			'configs/browsers.ts',
			'configs/commands.ts',
			'configs/app/tsconfig.core.json',
			'configs/app/vite.browser.config.ts',
			'configs/app/tsconfig.browser.json',
			'configs/app/vite.server.config.ts',
			'configs/app/tsconfig.server.json',
		])
	})

	it('emits no app config for the empty app axis', () => {
		expect(
			blueprintToConfigArtifacts(buildBlueprint({ app: [] }))
				.filter(({ path }) => path.startsWith('configs/app/'))
				.map(({ path }) => path),
		).toStrictEqual([])
	})
})

describe('blueprintToConfigArtifacts app check scopes', () => {
	it('includes core tests and the host-independent setup explicitly', () => {
		const core = blueprintToConfigArtifacts(buildBlueprint({ app: ['core'] })).find(
			({ path }) => path === 'configs/app/tsconfig.core.json',
		)
		if (core === undefined || core.origin === 'host') {
			throw new Error('Expected the core app TypeScript config')
		}
		expect(core.content).toBe(`{
	"extends": "../../tsconfig.json",
	"compilerOptions": {
		"lib": ["ESNext", "WebWorker"],
		"types": []
	},
	"include": [
		"../../app/core/**/*.cts",
		"../../app/core/**/*.mts",
		"../../app/core/**/*.ts",
		"../../app/core/**/*.tsx",
		"../../tests/app/core/**/*.cts",
		"../../tests/app/core/**/*.mts",
		"../../tests/app/core/**/*.ts",
		"../../tests/app/core/**/*.tsx",
		"../../tests/setup.ts"
	]
}
`)
	})

	it('includes browser tests and only the browser setup explicitly', () => {
		const browser = blueprintToConfigArtifacts(
			buildBlueprint({ app: ['core', 'browser', 'server'] }),
		).find(({ path }) => path === 'configs/app/tsconfig.browser.json')
		if (browser === undefined || browser.origin === 'host') {
			throw new Error('Expected the browser app TypeScript config')
		}
		expect(browser.content).toBe(`{
	"extends": "../../tsconfig.json",
	"compilerOptions": {
		"lib": ["ESNext", "DOM", "DOM.Iterable"],
		"types": ["vite/client"]
	},
	"include": [
		"../../app/browser/**/*.cts",
		"../../app/browser/**/*.mts",
		"../../app/browser/**/*.ts",
		"../../app/browser/**/*.tsx",
		"../../app/core/**/*.cts",
		"../../app/core/**/*.mts",
		"../../app/core/**/*.ts",
		"../../app/core/**/*.tsx",
		"../../tests/app/browser/**/*.cts",
		"../../tests/app/browser/**/*.mts",
		"../../tests/app/browser/**/*.ts",
		"../../tests/app/browser/**/*.tsx",
		"../../tests/setup.ts",
		"../../tests/setupBrowser.ts"
	]
}
`)
	})

	it('includes server tests and only the server setup explicitly', () => {
		const server = blueprintToConfigArtifacts(
			buildBlueprint({ app: ['core', 'browser', 'server'] }),
		).find(({ path }) => path === 'configs/app/tsconfig.server.json')
		if (server === undefined || server.origin === 'host') {
			throw new Error('Expected the server app TypeScript config')
		}
		expect(server.content).toBe(`{
	"extends": "../../tsconfig.json",
	"compilerOptions": {
		"lib": ["ESNext", "WebWorker"],
		"types": ["node"]
	},
	"include": [
		"../../app/server/**/*.cts",
		"../../app/server/**/*.mts",
		"../../app/server/**/*.ts",
		"../../app/server/**/*.tsx",
		"../../app/core/**/*.cts",
		"../../app/core/**/*.mts",
		"../../app/core/**/*.ts",
		"../../app/core/**/*.tsx",
		"../../tests/app/server/**/*.cts",
		"../../tests/app/server/**/*.mts",
		"../../tests/app/server/**/*.ts",
		"../../tests/app/server/**/*.tsx",
		"../../tests/setup.ts",
		"../../tests/setupServer.ts"
	]
}
`)
	})
})

describe('blueprintToTestArtifacts emitted setup claims', () => {
	it('emits every planned setup module without an export that a hosted guide claims', () => {
		const blueprint = createBlueprint('template-claims', {
			src: ['core', 'browser', 'server'],
			app: ['core', 'browser', 'server'],
			styles: true,
			themes: true,
			global: true,
			services: ['ollama'],
			journey: true,
		})
		const setups = blueprintToTestArtifacts(blueprint).filter(({ path }) =>
			/^tests\/setup[^/.]*\.ts$/u.test(path),
		)
		const outcomes = setups.map(({ path, content }) =>
			collectPolicyDeclarations(process.cwd(), path, content),
		)
		expect(
			outcomes.flatMap(({ violation }) => (violation === undefined ? [] : [violation])),
		).toEqual([])
		const exported = outcomes.flatMap(({ declarations }) => declarations.map(({ name }) => name))
		const claimed = new Map(
			readdirSync('guides')
				.filter((file) => file.endsWith('.md') && file !== 'README.md')
				.flatMap((file) =>
					createGuide(readFileSync(join('guides', file), 'utf8'))
						.surface()
						.map((symbol): readonly [string, string] => [symbol.name, basename(file, '.md')]),
				),
		)
		expect(
			exported.filter((name) => claimed.has(name)).map((name) => `${name} (${claimed.get(name)})`),
		).toEqual([])
		expect(setups.map(({ path }) => path).sort()).toEqual([
			'tests/setup.ts',
			'tests/setupBrowser.ts',
			'tests/setupDistribution.ts',
			'tests/setupGlobal.ts',
			'tests/setupServer.ts',
			'tests/setupServices.ts',
		])
	})
})

// A generated workspace's `lint:check` runs the vendored `.oxlintrc.json` over every test file `new`
// and `repair` write, so each selection class is staged with those files and the vendored lint
// inputs and linted by the installed Oxlint. The classes reach every test template and every fill
// a template varies by: each entry, sheet, journey, bin, global, distribution, and integration seed.
describe('blueprintToTestArtifacts under the vendored lint', () => {
	const held = new TestHolder<ScratchInterface>()
	const selections = [
		[
			'every axis',
			createBlueprint('paper', {
				src: ['core', 'browser', 'server'],
				app: ['core', 'browser', 'server'],
				styles: true,
				themes: true,
				showcase: true,
				extensions: [
					{ surface: 'browser', name: 'vue', axes: ['src', 'app'] },
					{ surface: 'styles', name: 'print' },
				],
				bin: ['main'],
				integration: true,
				conformance: true,
				tree: true,
				services: ['ollama'],
				studies: true,
				global: true,
				isolation: true,
				journey: true,
			}),
			[
				'tests/src/vue/index.test.ts',
				'tests/app/vue/index.test.ts',
				'tests/src/styles/index.test.ts',
				'tests/src/print/index.test.ts',
				'tests/src/styles/themes/index.test.ts',
				'tests/setupGlobal.test.ts',
				'tests/app/browser/integration.test.ts',
				'tests/app/vue/integration.test.ts',
				'tests/src/core/index.test.ts',
				'tests/src/browser/index.test.ts',
				'tests/src/server/index.test.ts',
				'tests/src/bin/main.test.ts',
				'tests/app/core/index.test.ts',
				'tests/app/browser/index.test.ts',
				'tests/app/server/index.test.ts',
				'tests/distribution.test.ts',
				'tests/integration.test.ts',
			],
		],
		[
			'core library',
			createBlueprint('paper', { src: ['core'], integration: true }),
			['tests/src/core/index.test.ts', 'tests/distribution.test.ts', 'tests/integration.test.ts'],
		],
		[
			'face application',
			createBlueprint('paper', {
				app: ['core', 'browser', 'server'],
				base: false,
				extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
				integration: true,
				journey: true,
			}),
			[
				'tests/app/vue/index.test.ts',
				'tests/app/vue/integration.test.ts',
				'tests/app/core/index.test.ts',
				'tests/app/browser/index.test.ts',
				'tests/app/server/index.test.ts',
				'tests/integration.test.ts',
			],
		],
	] as const
	const vendored = HOST_PATHS.filter((path) => path.startsWith('tests/'))
	const anchor = '\t\t\texpect(proven).toEqual(families)\n'
	const branched = "if (CAPTURE) proven.push('Capture')"
	const journey = 'tests/app/browser/integration.test.ts'
	const lint = {
		file: process.execPath,
		arguments: [
			resolve('node_modules/oxlint/bin/oxlint'),
			'--config',
			'.oxlintrc.json',
			'--deny-warnings',
			'--format',
			'json',
			'tests',
		],
	}

	beforeAll(() => {
		const scratch = held.hold(createScratch({ prefix: 'scaffold-seed-lint-' }))
		const roots = [
			...selections.map(([label, blueprint]) => [label, blueprint] as const),
			['planted', selections[0][1]] as const,
		]
		for (const [label, blueprint] of roots) {
			for (const path of ['.oxlintrc.json', 'configs/policy.ts', ...vendored]) {
				scratch.write(`${label}/${path}`, readFileSync(path, 'utf8'))
			}
			for (const { path, content } of blueprintToTestArtifacts(blueprint)) {
				scratch.write(`${label}/${path}`, content)
			}
			for (const artifact of blueprintToConfigArtifacts(blueprint)) {
				if ('content' in artifact && artifact.path.endsWith('.ts')) {
					scratch.write(`${label}/${artifact.path}`, artifact.content)
				}
			}
		}
		const seeded = requireValue(scratch.read(`every axis/${journey}`))
		const planted = seeded.replace(anchor, `\t\t\t${branched}\n${anchor}`)
		if (planted === seeded) throw new Error('The journey seed carries no family assertion')
		scratch.write(`planted/${journey}`, planted)
		// The 0.0.146 service factory named its local `setup`, shadowing the setup project factory.
		const configured = requireValue(scratch.read('every axis/vite.config.ts'))
		// A planting that changes nothing reads clean, which the planted reading refuses.
		const shadowed = configured
			.replace('const own =', 'const setup =')
			.replace('resolveWorkspacePath(own)', 'resolveWorkspacePath(setup)')
			.replace('`./${own}`', '`./${setup}`')
		scratch.write('planted/vite.config.ts', shadowed)
	})

	afterAll(() => held.clear()?.destroy())

	it('passes the vendored lint over every test file each selection class writes', () => {
		expect(HOST_PATHS).toEqual(expect.arrayContaining(['.oxlintrc.json', 'configs/policy.ts']))
		expect(vendored).toEqual([
			'tests/setupPolicy.ts',
			'tests/policy.test.ts',
			'tests/config.test.ts',
		])
		const emitted = selections.flatMap(([, blueprint]) => blueprintToTestArtifacts(blueprint))
		expect(
			emitted
				.filter(({ path }) => path === DISTRIBUTION_TEST_PATH)
				.map(({ content }) => [
					content.includes(ARTIFACT_TEMPLATES.tests.distribution.drive),
					content.includes(ARTIFACT_TEMPLATES.tests.distribution.guard),
				]),
		).toEqual([
			[true, false],
			[false, true],
		])
		expect(
			emitted
				.filter(({ path }) => path === INTEGRATION_TEST_PATH)
				.map(({ content }) => [
					content.includes('expect([\n'),
					content.includes('toStrictEqual([\n'),
				]),
		).toEqual([
			[true, false],
			[false, false],
			[false, true],
		])
		for (const [label, blueprint, proofs] of selections) {
			const artifacts = blueprintToTestArtifacts(blueprint)
			const run = executeSync(lint, {
				workspace: join(held.value.path, label),
				strict: false,
				timeout: 30_000,
			})
			const report: unknown = JSON.parse(run.stdout)
			if (!isRecord(report)) throw new Error(`Oxlint printed no report for ${label}`)
			expect({
				label,
				blocking: blueprintToQuestions(blueprint).filter(({ blocking }) => blocking),
				proofs: artifacts.map(({ path }) => path).filter((path) => path.endsWith('.test.ts')),
				code: run.code,
				diagnostics: report.diagnostics,
				files: report.number_of_files,
			}).toStrictEqual({
				label,
				blocking: [],
				proofs,
				code: 0,
				diagnostics: [],
				files: artifacts.length + vendored.length,
			})
		}
	}, 60_000)

	it('refuses the branched capture family planted in the every-axis journey seed', () => {
		expect(held.value.read(`planted/${journey}`)).not.toBe(held.value.read(`every axis/${journey}`))
		const [seeded, planted] = ['every axis', 'planted'].map((label) => {
			const run = executeSync(lint, {
				workspace: join(held.value.path, label),
				strict: false,
				timeout: 30_000,
			})
			const report: unknown = JSON.parse(run.stdout)
			if (!isRecord(report) || !Array.isArray(report.diagnostics)) {
				throw new Error(`Oxlint printed no report for ${label}`)
			}
			return {
				code: run.code,
				diagnostics: report.diagnostics
					.map((diagnostic: unknown) =>
						isRecord(diagnostic) ? `${String(diagnostic.code)} ${String(diagnostic.filename)}` : '',
					)
					.sort(),
				files: report.number_of_files,
			}
		})
		// The seeded workspace is the baseline, so the planted form reads as one added refusal.
		expect(planted).toStrictEqual({
			code: 1,
			diagnostics: [...(seeded?.diagnostics ?? []), `policy(no-branched-case) ${journey}`].sort(),
			files: blueprintToTestArtifacts(selections[0][1]).length + vendored.length,
		})
	}, 30_000)

	it('passes the vendored lint over the configuration each selection class writes', () => {
		const configure = {
			...lint,
			arguments: [...lint.arguments.slice(0, -1), 'vite.config.ts', 'configs'],
		}
		const readings = [...selections.map(([label]) => label), 'planted'].map((label) => {
			const run = executeSync(configure, {
				workspace: join(held.value.path, label),
				strict: false,
				timeout: 30_000,
			})
			const report: unknown = JSON.parse(run.stdout)
			if (!isRecord(report) || !Array.isArray(report.diagnostics)) {
				throw new Error(`Oxlint printed no report for ${label}`)
			}
			return {
				label,
				code: run.code,
				diagnostics: report.diagnostics.map((diagnostic: unknown) =>
					isRecord(diagnostic) ? `${String(diagnostic.code)} ${String(diagnostic.filename)}` : '',
				),
				files: report.number_of_files,
			}
		})
		// Each class lints its generated `.ts` configuration and the vendored `configs/policy.ts`.
		expect(readings).toStrictEqual([
			...selections.map(([label, blueprint]) => ({
				label,
				code: 0,
				diagnostics: [],
				files:
					blueprintToConfigArtifacts(blueprint).filter(
						(artifact) => 'content' in artifact && artifact.path.endsWith('.ts'),
					).length + 1,
			})),
			{
				label: 'planted',
				code: 1,
				diagnostics: ['eslint(no-shadow) vite.config.ts'],
				files:
					blueprintToConfigArtifacts(selections[0][1]).filter(
						(artifact) => 'content' in artifact && artifact.path.endsWith('.ts'),
					).length + 1,
			},
		])
	}, 60_000)
})

describe('content artifact compilers', () => {
	it('emits every selected source entry without a starter entity', () => {
		const artifacts = blueprintToSourceArtifacts(
			buildBlueprint({
				name: 'widget',
				src: ['core', 'browser', 'server'],
				app: ['core', 'browser', 'server'],
				bin: ['main'],
			}),
		)
		expect(artifacts.map(({ path }) => path)).toStrictEqual([
			'src/core/index.ts',
			'src/browser/index.ts',
			'src/server/index.ts',
			'app/core/index.ts',
			'app/browser/index.ts',
			'app/browser/main.ts',
			'app/browser/index.html',
			'app/server/index.ts',
			'app/server/main.ts',
			'src/bin/main.ts',
		])
		expect(
			artifacts.every(
				({ group, origin, ownership }) =>
					group === 'source' && origin === 'template' && ownership === 'birth',
			),
		).toBe(true)
		// Every emitted module is empty, entries included. An entry that started by
		// importing its barrel for effect would be refused by the `lint:check` the
		// same command vendors, and it would carry starter content besides.
		expect(
			artifacts
				.filter(({ path }) => path.endsWith('.ts'))
				.map(({ path, content }) => [path, content]),
		).toStrictEqual([
			['src/core/index.ts', ''],
			['src/browser/index.ts', ''],
			['src/server/index.ts', ''],
			['app/core/index.ts', ''],
			['app/browser/index.ts', ''],
			[
				'app/browser/main.ts',
				"document.body\n\t.appendChild(document.createElement('main'))\n\t.appendChild(document.createElement('h1')).textContent = 'widget'\n",
			],
			['app/server/index.ts', ''],
			['app/server/main.ts', ''],
			['src/bin/main.ts', ''],
		])
		expect(artifacts.map(({ content }) => content).join('\n')).not.toMatch(
			/\b(?:class|interface)\s+Widget\b/u,
		)
	})

	it('emits one empty-barrel assertion per selected Vitest axis project', () => {
		const artifacts = blueprintToTestArtifacts(
			buildBlueprint({
				name: 'widget',
				src: ['core', 'browser', 'server'],
				app: ['core', 'browser', 'server'],
				bin: ['main'],
				global: true,
				integration: true,
			}),
		)
		expect(artifacts.map(({ path }) => path)).toStrictEqual([
			'tests/setup.ts',
			'tests/setupBrowser.ts',
			'tests/setupServer.ts',
			'tests/setupGlobal.ts',
			'tests/setupGlobal.test.ts',
			'tests/src/core/index.test.ts',
			'tests/src/browser/index.test.ts',
			'tests/src/server/index.test.ts',
			'tests/src/bin/main.test.ts',
			'tests/app/core/index.test.ts',
			'tests/app/browser/index.test.ts',
			'tests/app/server/index.test.ts',
			'tests/setupDistribution.ts',
			'tests/distribution.test.ts',
			'tests/integration.test.ts',
		])
		const tests = artifacts.filter(({ path }) => path.endsWith('.test.ts'))
		expect(tests).toHaveLength(10)
		const seeded = [
			'tests/distribution.test.ts',
			'tests/integration.test.ts',
			'tests/setupGlobal.test.ts',
		]
		for (const artifact of tests.filter(({ path }) => !seeded.includes(path))) {
			expect(artifact.content).toContain('Object.keys(entry)')
			expect(artifact.content).toContain('toStrictEqual([])')
		}
		expect(tests.at(-1)?.content).toContain('workspace integration')
		expect(tests.at(-1)?.content).toContain('Object.keys(srcCore)')
		expect(tests.at(-1)?.content).not.toContain('spawnSync')
	})

	it('emits the package front page and every required guide index', () => {
		const blueprint = buildBlueprint({
			name: 'widget',
			description: 'A focused widget package.',
			src: ['core', 'server'],
			app: ['core'],
		})
		const [document] = blueprintToDocumentArtifacts(blueprint)
		const [guide] = blueprintToGuideArtifacts(blueprint)
		expect(document?.path).toBe('README.md')
		expect(document?.content).toContain('# @orkestrel/widget')
		expect(document?.content).toContain('A focused widget package.')
		expect(guide?.path).toBe('guides/README.md')
		expect(guide?.content).toContain('## By concept')
		expect(guide?.content).toContain('## By directory')
		expect(guide?.content).toContain('[`src/server`](../src/server)')
		expect(guide?.content).toContain('[`app/core`](../app/core)')
	})
	it('indexes occupied framework faces and selected showcase pages', () => {
		const blueprint = createBlueprint('desk', {
			src: ['browser'],
			app: ['browser'],
			showcase: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
		})
		const text = blueprintToGuideArtifacts(blueprint)[0]?.content
		for (const path of [
			'src/vue',
			'app/vue',
			'tests/src/vue',
			'tests/app/vue',
			'showcase/browser.html',
			'showcase/vue.html',
		])
			expect(text).toContain(`../${path}`)
		const ordinary = blueprintToGuideArtifacts({ ...blueprint, showcase: false })[0]?.content
		expect(ordinary).not.toContain('showcase/')
		const unplaced = blueprintToGuideArtifacts({ ...blueprint, src: ['core'], app: ['core'] })[0]
			?.content
		expect(unplaced).not.toContain('/vue')
		expect(unplaced).not.toContain('showcase/')
	})

	// The front page is the workspace's own prose, written once. The pointer is
	// scaffold's, so it is content-owned and restored whenever it drifts. No
	// `CLAUDE.md` is planned: a target holding one stops Claude Code from reading
	// `AGENTS.md`, so the path stays canon without a claimant and a copy reports foreign.
	it('emits the front page beside the root instruction pointer', () => {
		const documents = blueprintToDocumentArtifacts(buildBlueprint({ name: 'widget' }))
		expect(documents.map(({ path }) => path)).toStrictEqual(['README.md', 'AGENTS.md'])
		expect(documents.map(({ ownership }) => ownership)).toStrictEqual(['birth', 'content'])
		expect(documents.every(({ group, origin }) => group === 'docs' && origin === 'template')).toBe(
			true,
		)
		const [, agents] = documents
		expect(agents?.content).toContain('`../scaffold/.agents/orchestration.md`')
		expect(agents?.content).toContain('`node_modules/@orkestrel/scaffold/dist/host/AGENTS.md`')
		expect(agents?.content).toContain('`../scaffold/.claude/AGENTS.md`')
		expect(agents?.content).toContain(
			'`node_modules/@orkestrel/scaffold/dist/host/claude/AGENTS.md`',
		)
		// The pointer carries no varying span, so the blueprint's own name never
		// reaches it. A body that named the workspace would need a fill.
		expect(agents?.content).not.toContain('widget')
	})

	// Every host artifact is a path the target receives bytes for. The catalog file
	// sits inside the canon and is planned anyway, because `catalog` refuses a
	// target that lacks it and `repair` restores its absence. This names the
	// vendored neighbours the moved wiring left behind, so a removal that took a
	// sibling with it is visible.
	it('plans the catalog file inside the canon and none of the moved wiring', () => {
		const artifacts = blueprintToHostArtifacts(buildBlueprint({ name: 'router', guides: true }))
		const paths = artifacts.map(({ path }) => path)
		const canon = paths.filter((path) => isCanonPath(path) && !path.includes('/skills/'))
		expect(canon).toStrictEqual(['.claude/agents/orkestrel.md'])
		expect(artifacts).toContainEqual({
			path: '.claude/agents/orkestrel.md',
			group: 'orchestration',
			ownership: 'presence',
			origin: 'host',
		})
		for (const path of [
			'.claude/agents',
			'.codex/agents',
			'.codex/config.toml',
			'.cursor/mcp.json',
			'.cursor/rules',
			'.gemini/GEMINI.md',
			'.gemini/agents',
			'.gemini/mcp_config.json',
			'.mcp.json',
		]) {
			expect(paths).not.toContain(path)
		}
		expect(paths).toContain('.claude/settings.json')
		expect(paths).toContain('scripts')
		expect(
			artifacts.every(({ ownership, origin }) => ownership === 'presence' && origin === 'host'),
		).toBe(true)
	})

	// A target discovers each canonical skill through a bridge, a sidecar, and a
	// pointer, while the body stays in the installed package. The names are the
	// brief's declaration, so a skill added to or dropped from the constant reddens
	// this case rather than moving with it.
	it('plans the skill pointer set for each canonical skill in order', () => {
		const names = [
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
			'orkestrel-tla',
		]
		const expected = names.flatMap((name) => [
			{
				path: `.claude/skills/${name}/SKILL.md`,
				group: 'orchestration',
				ownership: 'presence',
				origin: 'host',
			},
			{
				path: `.agents/skills/${name}/agents/openai.yaml`,
				group: 'orchestration',
				ownership: 'presence',
				origin: 'host',
			},
			{
				path: `.agents/skills/${name}/SKILL.md`,
				group: 'orchestration',
				ownership: 'presence',
				origin: 'host',
				pointer: true,
			},
		])
		const artifacts = blueprintToHostArtifacts(buildBlueprint({ name: 'router' }))
		const skills = artifacts.filter(({ path }) => path.includes('/skills/'))
		expect(skills).toStrictEqual(expected)
		expect(artifacts.slice(-expected.length)).toStrictEqual(expected)
		expect(artifacts.filter((artifact) => 'pointer' in artifact)).toHaveLength(names.length)
	})

	// A workspace carrying the `skills` fact ships its own skill canon, so a pointer
	// planned there would overwrite the canonical file it points at.
	it('plans no skill pointer set for a workspace that ships its own skills', () => {
		const own = blueprintToHostArtifacts(buildBlueprint({ name: 'router', skills: true }))
		const plain = blueprintToHostArtifacts(buildBlueprint({ name: 'router' }))
		expect(own.some(({ path }) => path.includes('/skills/'))).toBe(false)
		expect(own.some((artifact) => 'pointer' in artifact)).toBe(false)
		expect(own).toStrictEqual(plain.filter(({ path }) => !path.includes('/skills/')))
	})

	it('claims only the seed guide mirrors by presence and excludes the target guide', () => {
		const artifacts = blueprintToHostArtifacts(buildBlueprint({ name: 'router' }))
		expect(artifacts.filter(({ group }) => group === 'guides')).toStrictEqual([
			{ path: 'guides/guide.md', group: 'guides', ownership: 'presence', origin: 'host' },
			{ path: 'guides/scaffold.md', group: 'guides', ownership: 'presence', origin: 'host' },
		])
		for (const name of ['guide', 'scaffold']) {
			expect(
				blueprintToHostArtifacts(buildBlueprint({ name })).map(({ path }) => path),
			).not.toContain(`guides/${name}.md`)
		}
	})

	// The package owns the guides proof. Scaffold emits its command and Vitest
	// project only when guides are selected; it never vendors the authored entry.
	it('runs the package-owned guides proof only when selected', () => {
		const indexed = buildBlueprint({ name: 'widget', guides: true })
		const bare = buildBlueprint({ name: 'widget', guides: false })
		const planned = blueprintToHostArtifacts(indexed).map(({ path }) => path)
		const withheld = blueprintToHostArtifacts(bare).map(({ path }) => path)

		expect(planned).not.toContain('scripts/guides.ts')
		expect(withheld).not.toContain('scripts/guides.ts')
		expect(blueprintToScripts(indexed)['test:guides']).toBe(
			'node --experimental-strip-types tests/guides.test.ts',
		)
		expect(blueprintToScripts(bare)).not.toHaveProperty('test:guides')
		expect(withheld).toStrictEqual(planned)
	})

	it('names the unwritten package guide without linking to it', () => {
		const [guide] = blueprintToGuideArtifacts(buildBlueprint({ name: 'widget' }))
		expect(guide?.content).toContain(
			'  - Spec: Not created. Create this file when the workspace has a public surface:\n    `guides/widget.md`',
		)
		expect(guide?.content).toContain(
			'  - Guide: Not created. Create this file when the workspace has a public surface:\n    `guides/widget.md`',
		)
		expect(guide?.content).not.toContain('[Package guide]')
		expect(guide?.content).not.toContain('[package-guide]')
	})

	it('emits only the honest vendor inventory skeleton when vendors are declared', () => {
		expect(blueprintToOrchestrationArtifacts(buildBlueprint())).toStrictEqual([])
		const [artifact] = blueprintToOrchestrationArtifacts(
			buildBlueprint({ vendors: ['ollama', 'postgres'] }),
		)
		expect(artifact?.path).toBe('scripts/service.sh')
		expect(artifact?.content).toContain("'ollama'")
		expect(artifact?.content).toContain("'postgres'")
		expect(artifact?.content).not.toContain('test:service')
	})
})

describe('blueprintToRootTsconfig own specifiers', () => {
	// The generated root program resolves the workspace's own published names to
	// source. Left to the package's own `exports` map they resolve to `dist/`, which
	// would hold `npm run check` behind `npm run build` in the package that publishes
	// the module a vendored file imports.
	it('maps every published subpath before the bare specifier and maps no app entry', () => {
		const published = blueprintToRootTsconfig(
			buildBlueprint({ name: 'router', src: ['core', 'browser', 'server'], app: ['core'] }),
		)

		// The whole block, so membership and order are read together: an alias record
		// is matched in declaration order and a bare specifier also matches its own
		// subpaths, so a bare entry written first would answer every subpath import.
		expect(published).toContain(`\t\t"paths": {
\t\t\t"@src/core": ["./src/core/index.ts"],
\t\t\t"@src/browser": ["./src/browser/index.ts"],
\t\t\t"@src/server": ["./src/server/index.ts"],
\t\t\t"@app/core": ["./app/core/index.ts"],
\t\t\t"@orkestrel/router/browser": ["./src/browser/index.ts"],
\t\t\t"@orkestrel/router/server": ["./src/server/index.ts"],
\t\t\t"@orkestrel/router": ["./src/core/index.ts"]
\t\t}`)
		// The published set this mirrors belongs to the manifest builder, so the
		// subpaths are read from there rather than restated: a map that gains one and a
		// `paths` block that does not report here.
		expect(
			Object.keys(srcToExports(['core', 'browser', 'server'])).filter(
				(subpath) => subpath !== './package.json',
			),
		).toStrictEqual(['.', './browser', './server'])
	})

	it('maps a single published environment at the bare specifier alone', () => {
		const published = blueprintToRootTsconfig(buildBlueprint({ name: 'router', src: ['browser'] }))

		expect(published).toContain('"@orkestrel/router": ["./src/browser/index.ts"]')
		expect(published).not.toContain('"@orkestrel/router/browser"')
		expect(
			Object.keys(srcToExports(['browser'])).filter((subpath) => subpath !== './package.json'),
		).toStrictEqual(['.'])
	})

	it('maps no own specifier for a workspace that publishes nothing', () => {
		const published = blueprintToRootTsconfig(
			buildBlueprint({ name: 'router', src: [], app: ['server'] }),
		)

		expect(published).toContain('"@app/server": ["./app/server/index.ts"]')
		expect(published).not.toContain('@orkestrel/router')
		expect(srcToExports([])).toStrictEqual({})
	})
})

describe('compilers the guides entry', () => {
	it('keeps the package-owned entry free of named local command functions', () => {
		const functions = readStatements(readFileSync(resolve(ENTRY_PATH), 'utf8'), ENTRY_PATH).flatMap(
			(statement) =>
				statement.syntax === 'FunctionDeclaration'
					? statement.declarations.map(({ name }) => name)
					: [],
		)
		const control = readStatements(
			'function localGuideCommand(): void {}\nnew GuideCommand().execute(async () => {})\n',
			'guide-command-control.ts',
		).flatMap((statement) =>
			statement.syntax === 'FunctionDeclaration'
				? statement.declarations.map(({ name }) => name)
				: [],
		)

		expect(control).toStrictEqual(['localGuideCommand'])
		expect(functions).toStrictEqual([])
	})

	it('runs the native command when VITEST is false', async () => {
		const scratch = buildEntryWorkspace(ENTRY_FILES)
		try {
			const run = runEntry(scratch, ['--to', 'guide'], 'false')
			expect(scratch.read('guides/widget.md')).toBe(ENTRY_GUIDE_WRITTEN)
			expect(run.status).toBe(0)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it('registers assertions from an authored entry in the guides worker', async () => {
		const successWorkspace = buildEntryWorkspace(ENTRY_FILES)
		const failureWorkspace = buildEntryWorkspace(ENTRY_FILES)
		try {
			successWorkspace.write(ENTRY_PATH, ENTRY_AUTHORED_TEST)
			successWorkspace.write('vite.config.ts', ENTRY_AUTHORED_VITE)
			failureWorkspace.write(
				ENTRY_PATH,
				ENTRY_AUTHORED_TEST.replace(
					'expect(report.input).toEqual([])',
					"expect(report.input).toEqual([{ text: 'unreachable' }])",
				),
			)
			failureWorkspace.write('vite.config.ts', ENTRY_AUTHORED_VITE)

			expect(runEntry(successWorkspace, []).status).toBe(0)
			expect(runEntry(failureWorkspace, []).status).toBe(1)
		} finally {
			await destroyScratch(successWorkspace, { budget: 5000 })
			await destroyScratch(failureWorkspace, { budget: 5000 })
		}
	}, 10_000)

	it.each(['guide', 'source'])(
		'keeps summary and example namespaces distinct toward %s',
		async (direction) => {
			const guide = ENTRY_GUIDE_WRITTEN.replace(
				'Shapes a widget from the parts it is given.',
				'Shapes a widget from its parts.',
			)
				.replace('Shape a widget', 'function shape')
				.replace("shape('square')", "shape('round')")
			const source = ENTRY_SOURCE.replace('Shape a widget', 'function shape')
			const expectedGuide = guide
				.replace('Shapes a widget from its parts.', 'Shapes a widget from the parts it is given.')
				.replace("shape('round')", "shape('square')")
			const expectedSource = source
				.replace('Shapes a widget from the parts it is given.', 'Shapes a widget from its parts.')
				.replace("shape('square')", "shape('round')")
			const scratch = buildEntryWorkspace({
				...ENTRY_FILES,
				'guides/widget.md': guide,
				'src/core/widget.ts': source,
			})
			try {
				const run = runEntry(scratch, ['--to', direction])
				expect(scratch.read('guides/widget.md')).toBe(direction === 'guide' ? expectedGuide : guide)
				expect(scratch.read('src/core/widget.ts')).toBe(
					direction === 'source' ? expectedSource : source,
				)
				expect(run.status).toBe(0)
			} finally {
				await destroyScratch(scratch, { budget: 5000 })
			}
		},
	)

	it('keeps the first matched title and absent-language comparison boundaries', async () => {
		const repeatedGuide = `${ENTRY_GUIDE_WRITTEN}\n### Shape a widget\n\n\`\`\`ts\nshape('later')\n\`\`\`\n`
		const repeated = buildEntryWorkspace({
			...ENTRY_FILES,
			'guides/widget.md': repeatedGuide,
		})
		const absentGuide = ENTRY_GUIDE_WRITTEN.replace('```ts', '```').replace(
			"shape('square')",
			"shape('round')",
		)
		const absentSource = ENTRY_SOURCE.replace(' * ```ts', ' * ```')
		const absent = buildEntryWorkspace({
			...ENTRY_FILES,
			'guides/widget.md': absentGuide,
			'src/core/widget.ts': absentSource,
		})
		try {
			expect(runEntry(repeated, ['--to', 'guide']).status).toBe(0)
			expect(repeated.read('guides/widget.md')).toBe(repeatedGuide)
			expect(runEntry(absent, ['--to', 'guide']).status).toBe(0)
			expect(absent.read('guides/widget.md')).toBe(
				absentGuide.replace("shape('round')", "shape('square')"),
			)
		} finally {
			await destroyScratch(repeated, { budget: 5000 })
			await destroyScratch(absent, { budget: 5000 })
		}
	})

	it('runs assertion-owned parity without a parent report or write', async () => {
		const scratch = buildEntryWorkspace(ENTRY_FILES)
		try {
			const run = runEntry(scratch, [])

			expect(run.lines).toEqual([])
			expect(run.status).toBe(0)
			// Only a direction writes.
			for (const [path, text] of Object.entries(ENTRY_FILES)) {
				expect(scratch.read(path)).toBe(text)
			}
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it('carries every summary and example to the guide and leaves every other byte', async () => {
		const scratch = buildEntryWorkspace(ENTRY_FILES)
		try {
			const run = runEntry(scratch, ['--to', 'guide'])
			const guide = scratch.read('guides/widget.md') ?? ''

			expect(run.lines).toEqual(['wrote guides/widget.md', 'next: npm run format'])
			expect(run.status).toBe(0)
			// The whole file, so a dropped row, a disturbed heading, and re-aligned
			// padding each report here. The landmarks beneath name what the comparison
			// is about: the rewritten cells, and the fence, the tagline, and the link
			// that travel unchanged.
			expect(guide).toBe(ENTRY_GUIDE_WRITTEN)
			expect(guide).toContain(
				'| `shape`  | function  | `(parts: string) => string` | Shapes a widget from the parts it is given. |',
			)
			expect(guide).toContain('| `paint` | Paints the widget onto the frame. |')
			expect(guide).toContain("```ts\nshape('square')\n```")
			expect(guide).toContain('> A widget toolkit the sample workspace publishes.')
			expect(guide).toContain(
				'- [`tests/src/core/widget.test.ts`](../tests/src/core/widget.test.ts)',
			)
			expect(scratch.read('src/core/widget.ts')).toBe(ENTRY_SOURCE)
			expect(scratch.read('README.md')).toBe(ENTRY_README)
			expect(scratch.read('guides/README.md')).toBe(ENTRY_INDEX)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it(
		'carries every summary and example to the source, and reads back clean',
		async () => {
			const scratch = buildEntryWorkspace(ENTRY_FILES, ENTRY_FRESH_TEST)
			try {
				const written = runEntry(scratch, ['--to', 'source'])
				const source = scratch.read('src/core/widget.ts') ?? ''
				const again = runEntry(scratch, [])

				expect(written.lines).toEqual(['wrote src/core/widget.ts', 'next: npm run format'])
				expect(written.status).toBe(0)
				expect(source).toContain(' * Shapes a widget from its parts.')
				expect(source).toContain(" * shape('round')")
				expect(source).toContain('\t/** Paints the widget onto the surface. */')
				// The doc block's own frame survives the rewrite: its tags, its
				// continuation markers, and the member's indentation.
				expect(source).toContain(' * @param parts - The parts to shape.')
				expect(source).toContain(' * @example Shape a widget')
				expect(scratch.read('guides/widget.md')).toBe(ENTRY_GUIDE)
				expect(again.lines).toEqual([])
				expect(again.status).toBe(0)
				scratch.write(ENTRY_OBSERVATION_PATH, ENTRY_FAILURE_TEST)
				const failed = runEntry(scratch, [])
				expect(failed.lines).toEqual([])
				expect(failed.status).toBe(1)
			} finally {
				await destroyScratch(scratch, { budget: 5000 })
			}
		},
		ENTRY_RUN_TIMEOUT,
	)

	it('reports a key no doc block carries and the pitch, and leaves both files', async () => {
		const scratch = buildEntryWorkspace(ENTRY_REPORTED)
		try {
			const run = runEntry(scratch, ['--to', 'source'])

			expect(run.lines).toEqual([
				'guides/widget.md summary function measure: guide "Measures a widget against the frame it fills." source absent; the source doc block or its provenance is unavailable',
				'guides/widget.md pitch: README "A widget kit the sample workspace publishes." guide "A widget toolkit the sample workspace publishes.".',
			])
			expect(run.status).toBe(1)
			// Nothing was written, so no file moved and no formatter step is named.
			expect(run.lines).not.toContain('next: npm run format')
			expect(scratch.read('src/core/widget.ts')).toBe(`${ENTRY_SOURCE}${ENTRY_UNDOCUMENTED}`)
			expect(scratch.read('README.md')).toBe(ENTRY_PITCH)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it('carries no pitch line for a manifest declaring no name', async () => {
		const scratch = buildEntryWorkspace(ENTRY_NAMELESS)
		try {
			const run = runEntry(scratch, ['--to', 'source'])

			expect(run.lines).toEqual([
				'guides/widget.md summary function measure: guide "Measures a widget against the frame it fills." source absent; the source doc block or its provenance is unavailable',
			])
			expect(run.status).toBe(1)
			expect(scratch.read('README.md')).toBe(ENTRY_PITCH)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it('carries no pitch line for a manifest naming a guide the index does not index under its own spec', async () => {
		const scratch = buildEntryWorkspace(ENTRY_UNOWNED)
		try {
			const run = runEntry(scratch, ['--to', 'source'])

			expect(run.lines).toEqual([
				'guides/component.md summary function measure: guide "Measures a widget against the frame it fills." source absent; the source doc block or its provenance is unavailable',
			])
			expect(run.status).toBe(1)
			expect(scratch.read('README.md')).toBe(ENTRY_PITCH)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it('prints one usage line and takes exit 2 for an argument outside its option', async () => {
		const scratch = buildEntryWorkspace(ENTRY_FILES, ENTRY_START_TEST)
		try {
			const unknown = runEntry(scratch, ['--to', 'sideways'])
			const stray = runEntry(scratch, ['--write'])

			expect(unknown.lines).toEqual(['usage: npm run test:guides [-- --to guide|--to source]'])
			expect(unknown.status).toBe(2)
			expect(stray.lines).toEqual(['usage: npm run test:guides [-- --to guide|--to source]'])
			expect(stray.status).toBe(2)
			expect(scratch.read('guides/widget.md')).toBe(ENTRY_GUIDE)
			expect(scratch.has('vitest-started')).toBe(false)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	// A parent scope and a child scope reach one file, and the run holds one
	// current text per file so the later row rewrites what the earlier row left
	// rather than the bytes the run started from. A file that moved is written
	// once, after every row has run.
	it(
		'carries every overlapping row into one source file and writes that file once',
		async () => {
			const scratch = buildEntryWorkspace(ENTRY_OVERLAP)
			try {
				const reported = runEntry(scratch, [])
				const written = runEntry(scratch, ['--to', 'source'])
				const source = scratch.read('src/core/panels/panel.ts') ?? ''

				expect(reported.lines).toEqual([])
				expect(reported.status).toBe(0)
				expect(written.lines).toEqual(['wrote src/core/panels/panel.ts', 'next: npm run format'])
				expect(written.stderr).toBe('')
				expect(written.status).toBe(0)
				// Every rewrite in one file, and the file named once: a run that re-seeded
				// its texts per row keeps the later rewrite alone and names the file again.
				expect(source).toBe(ENTRY_OVERLAP_WRITTEN)
				expect(written.lines.filter((line) => line.startsWith('wrote '))).toHaveLength(1)
				expect(runEntry(scratch, []).lines).toEqual([])
			} finally {
				await destroyScratch(scratch, { budget: 5000 })
			}
		},
		ENTRY_RUN_TIMEOUT,
	)

	// The index is the run's own input, so a workspace that carries none and an
	// index naming a guide the workspace lacks are argument faults rather than
	// disagreements. An uncaught throw would exit 1 with a stack trace, which is
	// the code a standing disagreement already means.
	it('names the concept index it cannot read and takes exit 2', async () => {
		const scratch = buildEntryWorkspace(ENTRY_UNINDEXED, ENTRY_START_TEST)
		try {
			const run = runEntry(scratch, ['--to', 'source'])

			expect(run.lines).toEqual([
				'guides/README.md: the workspace carries no concept index to read',
			])
			expect(run.status).toBe(2)
			expect(run.stderr).toBe('')
			expect(scratch.read('src/core/widget.ts')).toBe(ENTRY_SOURCE)
			expect(scratch.has('vitest-started')).toBe(false)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it('names the indexed guide the workspace does not carry and takes exit 2', async () => {
		const scratch = buildEntryWorkspace(ENTRY_UNCARRIED, ENTRY_START_TEST)
		try {
			const run = runEntry(scratch, ['--to', 'guide'])

			expect(run.lines).toEqual(['guides/panel.md is absent from the inventory.'])
			expect(run.status).toBe(2)
			expect(run.stderr).toBe('')
			expect(scratch.read('guides/widget.md')).toBe(ENTRY_GUIDE)
			expect(scratch.has('vitest-started')).toBe(false)
		} finally {
			await destroyScratch(scratch, { budget: 5000 })
		}
	})

	it('rejects an empty guides project and an unhandled project error', async () => {
		const empty = buildEntryWorkspace(ENTRY_FILES)
		const unhandled = buildEntryWorkspace(ENTRY_FILES, ENTRY_UNHANDLED_TEST)
		try {
			empty.remove(ENTRY_OBSERVATION_PATH)
			expect(runEntry(empty, []).status).toBe(1)
			expect(runEntry(unhandled, []).status).toBe(1)
		} finally {
			await destroyScratch(empty, { budget: 5000 })
			await destroyScratch(unhandled, { budget: 5000 })
		}
	})
})

// The emitted `mergeOverride` is what lets a factory take an override at all, and this
// checkout runs the configuration this generator emits: `keeps this repository
// byte-identical to every configuration it generates` is what ties the imports below to
// the emitted text. Every case drives that real function.
//
// What the controls establish, and what they do not: a case that can contrast against the
// bare merge carries `mergeConfig` beside the guarded call and asserts the damage the guard
// prevents, so a guard that stopped working cannot leave both assertions passing. A case
// that cannot contrast carries no such control, because it asserts exactly the value the
// bare merge produces — there is no damage to show — and its load-bearing assertions are
// identity and order instead. Which kind a case is reads off its own body: the ones with a
// control call `mergeConfig` inside it. The two predicate cases are the exception worth
// naming, because their kind is not visible here at all — nothing in this file discriminates
// a guard that admits a non-string `name` or a structural thenable, and the red that does
// comes from mutating the predicate itself.
//
// The replacement and nested cases take their base
// from `srcServer`; the repeated-name case writes its base from the same vendored
// boundary helpers, because no emitted base repeats a plugin name.
// The caller-order, opaque-entry, non-string-name, structural-promise, and
// `command`-alone cases write their own entries, because the hazard there is the
// entry's shape rather than the plugin's identity.
describe('compilers the generated configuration under its own hazards', () => {
	it('replaces a named base plugin in its position', () => {
		const declared = outputBoundary('dist/src/server')
		const environment = environmentBoundary('src/server')
		const replacement = outputBoundary('showcase')

		// An override naming a plugin the base declares replaces it where the base put
		// it, which is what lets a showcase's output boundary take the browser
		// boundary's place instead of sitting beside it.
		const merged = mergeOverride({ plugins: [declared, environment] }, { plugins: [replacement] })
		expect(merged.plugins).toHaveLength(2)
		expect(merged.plugins?.[0]).toBe(replacement)
		expect(merged.plugins?.[1]).toBe(environment)

		// The same rule through a real emitted factory, whose base plugins are the ones
		// the factory declares rather than a pair written here. The identity assertion
		// excludes the rival reading the mapped names admit: an implementation that kept
		// the factory's own boundary and discarded the override produces the same names
		// in the same positions.
		const server = srcServer({ plugins: [replacement] })
		expect(server.plugins?.[0]).toBe(replacement)
		expect(
			server.plugins?.map((plugin) =>
				typeof plugin === 'object' && plugin !== null && 'name' in plugin ? plugin.name : plugin,
			),
		).toStrictEqual(['orkestrel-output-boundary', 'orkestrel-environment-boundary'])

		// The control: the bare merge concatenates, so the boundary the base declares
		// survives beside the one the override names and the build audits two outputs.
		const bare: UserConfig = mergeConfig(
			{ plugins: [declared, environment] },
			{ plugins: [replacement] },
		)
		expect(bare.plugins).toHaveLength(3)
		expect(bare.plugins?.[0]).toBe(declared)
		expect(bare.plugins?.[2]).toBe(replacement)
	})

	it('installs one override entry at one base position', () => {
		const first = outputBoundary('dist/src/server')
		const environment = environmentBoundary('src/server')
		const second = outputBoundary('dist/app/server')
		const replacement = outputBoundary('showcase')

		// A base can declare two entries under one name, and an override naming it carries
		// one entry. That entry takes the first matching position, and the second base
		// entry survives where the base put it: an override entry installed twice would
		// leave the workspace auditing one output and silently dropping the other.
		const merged = mergeOverride(
			{ plugins: [first, environment, second] },
			{ plugins: [replacement] },
		)
		expect(merged.plugins).toHaveLength(3)
		expect(merged.plugins?.[0]).toBe(replacement)
		expect(merged.plugins?.[1]).toBe(environment)
		expect(merged.plugins?.[2]).toBe(second)

		// The control: the bare merge appends instead of selecting, so both base entries
		// survive beside the override and the build audits three outputs.
		const bare: UserConfig = mergeConfig(
			{ plugins: [first, environment, second] },
			{ plugins: [replacement] },
		)
		expect(bare.plugins).toHaveLength(4)
		expect(bare.plugins?.[0]).toBe(first)
		expect(bare.plugins?.[2]).toBe(second)
		expect(bare.plugins?.[3]).toBe(replacement)
	})

	it('preserves nested plugin entries without selecting their names', () => {
		const nested = [[{ name: 'orkestrel-output-boundary' }]]
		const server = srcServer({ plugins: [nested] })
		expect(server.plugins?.[2]).toBe(nested)
		expect(
			server.plugins?.filter(
				(plugin) =>
					typeof plugin === 'object' &&
					plugin !== null &&
					'name' in plugin &&
					plugin.name === 'orkestrel-output-boundary',
			),
		).toHaveLength(1)
	})

	it('preserves the caller plugin entries in their written order', () => {
		const before = { name: 'caller-plugin', enforce: 'pre' } satisfies PluginOption
		const after = { name: 'caller-plugin', enforce: 'post' } satisfies PluginOption
		const plugins = [before, after]
		expect(mergeOverride({}, { plugins }).plugins).toStrictEqual(plugins)
		expect(plugins).toStrictEqual([before, after])
		const declared = { name: 'caller-plugin' }
		expect(mergeOverride({ plugins: [declared] }, { plugins }).plugins).toStrictEqual(plugins)

		// The control: the bare merge keeps the base entry the first caller entry
		// replaces, so the workspace runs a third plugin under the same name.
		const bare: UserConfig = mergeConfig({ plugins: [declared] }, { plugins })
		expect(bare.plugins).toStrictEqual([declared, before, after])
	})

	it('keeps a hole in either plugin list as an undefined entry at its position', () => {
		const declared = outputBoundary('dist/src/server')
		const replacement = outputBoundary('showcase')
		// A hole reads as an undefined entry through the iterator, so every later step sees a dense
		// list: the base hole stays where it is and the candidate hole appends as an entry.
		const merged = mergeOverride(
			{ plugins: Object.assign<PluginOption[], Record<number, PluginOption>>([], { 1: declared }) },
			{
				plugins: Object.assign<PluginOption[], Record<number, PluginOption>>([], {
					1: replacement,
				}),
			},
		)
		expect(merged.plugins).toStrictEqual([undefined, replacement, undefined])
	})

	it('preserves opaque plugin entries on each side', () => {
		const anonymous = {}
		const promised = Promise.resolve({ name: 'promised-plugin' })
		const nested = [[{ name: 'nested-plugin' }]]
		const plugins: PluginOption[] = [nested, false, null, undefined, promised]
		// An anonymous object is an opaque runtime entry, outside Vite's Plugin type.
		const merged: unknown = Reflect.apply(mergeOverride, undefined, [
			{ plugins: [...plugins, anonymous] },
			{ plugins: [...plugins, anonymous] },
		])
		expect(merged).toStrictEqual({ plugins: [...plugins, anonymous, ...plugins, anonymous] })
		// Asserted by identity as well, because `toStrictEqual` reads an anonymous `{}` as
		// equal to a fresh empty object and would admit a merge that substituted one. The
		// length is asserted first, so an unreadable result cannot satisfy the identity
		// assertions through an empty population.
		const selected: readonly unknown[] =
			typeof merged === 'object' &&
			merged !== null &&
			'plugins' in merged &&
			Array.isArray(merged.plugins)
				? merged.plugins
				: []
		expect(selected).toHaveLength(12)
		expect(selected[0]).toBe(nested)
		expect(selected[4]).toBe(promised)
		expect(selected[5]).toBe(anonymous)
		expect(selected[6]).toBe(nested)
		expect(selected[10]).toBe(promised)
		expect(selected[11]).toBe(anonymous)
	})

	it('preserves non-string plugin names without selecting them', () => {
		const declared = { name: 7 }
		const replacement = { name: 7 }
		// Untyped callers can supply names outside Vite's declared plugin contract.
		const merged: unknown = Reflect.apply(mergeOverride, undefined, [
			{ plugins: [declared] },
			{ plugins: [replacement] },
		])
		if (
			typeof merged !== 'object' ||
			merged === null ||
			!('plugins' in merged) ||
			!Array.isArray(merged.plugins)
		) {
			throw new Error('The merge returned no plugin collection')
		}
		expect(merged.plugins).toHaveLength(2)
		expect(merged.plugins[0]).toBe(declared)
		expect(merged.plugins[1]).toBe(replacement)
	})

	it('preserves named structural promises without selecting them', () => {
		const promised = Promise.resolve({ name: 'resolved-plugin' })
		const structural = {
			name: 'caller-plugin',
			then: promised.then.bind(promised),
			catch: promised.catch.bind(promised),
			finally: promised.finally.bind(promised),
			[Symbol.toStringTag]: 'Promise',
		} satisfies PluginOption
		const declared = { name: 'caller-plugin' }
		const base = mergeOverride({ plugins: [structural] }, { plugins: [declared] })
		const override = mergeOverride({ plugins: [declared] }, { plugins: [structural] })
		expect(structural).not.toBeInstanceOf(Promise)
		expect(base.plugins).toHaveLength(2)
		expect(base.plugins?.[0]).toBe(structural)
		expect(base.plugins?.[1]).toBe(declared)
		expect(override.plugins).toHaveLength(2)
		expect(override.plugins?.[0]).toBe(declared)
		expect(override.plugins?.[1]).toBe(structural)
	})

	it('merges an override carrying command alone', () => {
		const override = { command: 'caller-command', build: { sourcemap: false } }
		const merged = mergeOverride({ build: { sourcemap: true } }, override)
		expect(merged.build?.sourcemap).toBe(false)
		expect(Object.getOwnPropertyDescriptor(merged, 'command')?.value).toBe('caller-command')
	})
})

// A `for…of` loop and a spread read a hole as `undefined`, where `map`, `filter`, and `flatMap` skip
// it, so each case pins the answer the loop the compiler replaced gave: a refusal where the loop
// read a field of the missing entry, and a planned `undefined` entry where it only named it.
describe('compilers over a caller-supplied list with a hole', () => {
	const extension = { surface: 'browser', name: 'vue', axes: ['src'] } as const

	it('refuses a hole in the peers the development dependencies read', () => {
		const peers = buildTrailingHole(buildDependency({ name: 'vue', range: '^3.5.0' }))

		expect(() => blueprintToDevDependencies(buildBlueprint({ peers }))).toThrow(TypeError)
	})

	it('refuses a hole in src when planning the config artifacts', () => {
		const src = buildTrailingHole<Environment>('core')

		expect(() => blueprintToConfigArtifacts(buildBlueprint({ src }))).toThrow(TypeError)
	})

	it('refuses a hole in app when planning the config artifacts', () => {
		const app = buildTrailingHole<Environment>('core')

		expect(() => blueprintToConfigArtifacts(buildBlueprint({ app, base: false }))).toThrow(
			TypeError,
		)
	})

	it('plans a hole in src as an undefined environment among the source artifacts', () => {
		const src = buildTrailingHole<Environment>('core')
		const paths = blueprintToSourceArtifacts(buildBlueprint({ src })).map(({ path }) => path)

		expect(paths).toContain('src/undefined/index.ts')
		expect(paths).toContain('src/core/index.ts')
	})

	it('plans a hole in app as an undefined environment among the source artifacts', () => {
		const app = buildTrailingHole<Environment>('core')
		const paths = blueprintToSourceArtifacts(buildBlueprint({ app, base: false })).map(
			({ path }) => path,
		)

		expect(paths).toContain('app/undefined/index.ts')
		expect(paths).toContain('app/core/index.ts')
	})

	it('plans a hole in src as an undefined environment among the test artifacts', () => {
		const src = buildTrailingHole<Environment>('core')
		const artifacts = blueprintToTestArtifacts(buildBlueprint({ src, integration: true }))
		const integration = artifacts.find(({ path }) => path === INTEGRATION_TEST_PATH)

		expect(artifacts.map(({ path }) => path)).toContain('tests/src/undefined/index.test.ts')
		expect(integration?.content).toContain("import * as srcServer from '@src/undefined'")
	})

	it('plans a hole in app as an undefined environment among the test artifacts', () => {
		const app = buildTrailingHole<Environment>('core')
		const artifacts = blueprintToTestArtifacts(
			buildBlueprint({ app, base: false, integration: true }),
		)
		const integration = artifacts.find(({ path }) => path === INTEGRATION_TEST_PATH)

		expect(artifacts.map(({ path }) => path)).toContain('tests/app/undefined/index.test.ts')
		expect(integration?.content).toContain("import * as appServer from '@app/undefined'")
	})

	it.each([
		['extensions', () => buildBlueprint({ extensions: buildTrailingHole(extension) })],
		[
			'axes of an extension',
			() =>
				buildBlueprint({ extensions: [{ ...extension, axes: buildTrailingHole<Axis>('src') }] }),
		],
		['dependencies', () => buildBlueprint({ dependencies: buildTrailingHole(buildDependency()) })],
		['peers', () => buildBlueprint({ peers: buildTrailingHole(buildDependency()) })],
		['extras', () => buildBlueprint({ extras: buildTrailingHole(buildDependency()) })],
	])('refuses a hole in the %s a blueprint declares', (_label, build) => {
		expect(() => blueprintToQuestions(build())).toThrow(TypeError)
	})

	it('reads two holes in vendors as one vendor declared twice', () => {
		const vendors = buildSparse(2, new Map<number, string>())
		const questions = blueprintToQuestions(buildBlueprint({ vendors }))

		expect(questions.map(({ message }) => message)).toContain(
			'undefined is declared more than once on vendors.',
		)
	})

	it('refuses a hole in the declarations a package list is measured over', () => {
		expect(() =>
			dependenciesToQuestions(
				buildTrailingHole(buildDependency()),
				'dependencies',
				DEPENDENCY_NAME_PATTERN,
				ORKESTREL_RANGE_PATTERN,
			),
		).toThrow(TypeError)
	})

	it('refuses a hole in the artifacts a drafted list is measured over', () => {
		expect(() => artifactsToQuestions(buildTrailingHole(buildContentArtifact()))).toThrow(TypeError)
	})

	it('refuses a hole in the overrides a draft is measured against', () => {
		expect(() =>
			overridesToQuestions(buildTrailingHole(buildOverride()), [buildContentArtifact()]),
		).toThrow(TypeError)
	})

	it('refuses a hole in the artifacts a plan carries when reading its findings', () => {
		const plan = buildPlan({ artifacts: buildTrailingHole(buildContentArtifact()) })

		expect(() => planToArtifactFindings(plan, {})).toThrow(TypeError)
	})
})

// A `for…of` loop reads one entry, works on it, and stops at the first failure, so it never reads
// the entries behind a hole or a refusal. A copy of the list reads them all first. Each case runs
// the compiler over a list of two recorded entries and pins the constructor it raised and the
// entries it read, as the loop the compiler replaced gave them.
describe('compilers over a caller-supplied list read one entry at a time', () => {
	const extension = { surface: 'browser', name: 'vue', axes: ['src'] } as const
	const dependency = createProducer(buildDependency, { name: 'vue', range: '^3.5.0' })
	const manifest = '{\n\t"name": "x",\n\t"scripts": {\n\t\t"test": "vitest"\n\t}\n}\n'

	it.each([
		buildLazyCase('the peers the development dependencies read', (shape) =>
			readLazily(
				shape,
				dependency,
				(peers) => blueprintToDevDependencies(buildBlueprint({ peers })),
				refuseObject(dependency),
			),
		),
		buildLazyCase('the extras the development dependencies read', (shape) =>
			readLazily(
				shape,
				dependency,
				(extras) => blueprintToDevDependencies(buildBlueprint({ extras })),
				refuseObject(dependency),
			),
		),
		buildLazyCase('the artifacts a plan carries when reading its findings', (shape) =>
			readLazily(
				shape,
				buildContentArtifact,
				(artifacts) => planToArtifactFindings(buildPlan({ artifacts }), {}),
				refuseObject(buildContentArtifact),
			),
		),
		buildLazyCase('the declarations a package list is measured over', (shape) =>
			readLazily(
				shape,
				buildDependency,
				(declared) =>
					dependenciesToQuestions(
						declared,
						'dependencies',
						DEPENDENCY_NAME_PATTERN,
						ORKESTREL_RANGE_PATTERN,
					),
				refuseObject(buildDependency),
			),
		),
		buildLazyCase('the artifacts a drafted list is measured over', (shape) =>
			readLazily(
				shape,
				buildContentArtifact,
				(artifacts) => artifactsToQuestions(artifacts),
				refuseObject(buildContentArtifact),
			),
		),
		buildLazyCase('the overrides a draft is measured against', (shape) =>
			readLazily(
				shape,
				buildOverride,
				(overrides) => overridesToQuestions(overrides, [buildContentArtifact()]),
				refuseObject(buildOverride),
			),
		),
		buildLazyCase('the artifacts the overrides are measured against', (shape) =>
			readLazily(
				shape,
				buildContentArtifact,
				(artifacts) => overridesToQuestions([buildOverride()], artifacts),
				refuseObject(buildContentArtifact),
			),
		),
		buildLazyCase('the extensions a blueprint declares', (shape) =>
			readLazily(
				shape,
				() => extension,
				(extensions) => blueprintToQuestions(buildBlueprint({ extensions })),
				refuseObject(() => extension),
			),
		),
		buildLazyCase('the axes of an extension', (shape) =>
			readLazily<Axis>(
				shape,
				() => 'src',
				(axes) => blueprintToQuestions(buildBlueprint({ extensions: [{ ...extension, axes }] })),
				refuseText,
			),
		),
		buildLazyCase(
			'the scripts a manifest region is replaced with',
			(shape) =>
				readLazily(
					shape,
					buildManifestScript,
					(scripts) => replaceManifestScripts(manifest, scripts),
					refuseObject(buildManifestScript),
				),
			{ dense: { outcome: 'return', reads: [0, 1, 0, 0, 1] } },
		),
		buildLazyCase(
			'the src a config plan is read over',
			(shape) =>
				readLazily<Environment>(
					shape,
					() => 'core',
					(src) => blueprintToConfigArtifacts(buildBlueprint({ src })),
					refuseText,
				),
			{
				hole: { outcome: 'TypeError', reads: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
				refused: { outcome: 'RangeError', reads: [1] },
				refusal: {
					outcome: 'TypeError',
					reads: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
				},
				dense: {
					outcome: 'return',
					reads: [0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
				},
			},
		),
		buildLazyCase(
			'the app a config plan is read over',
			(shape) =>
				readLazily<Environment>(
					shape,
					() => 'core',
					(app) => blueprintToConfigArtifacts(buildBlueprint({ app, base: false })),
					refuseText,
				),
			{
				hole: { outcome: 'TypeError', reads: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
				refused: { outcome: 'RangeError', reads: [1] },
				refusal: {
					outcome: 'TypeError',
					reads: [0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0],
				},
				dense: {
					outcome: 'return',
					reads: [0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
				},
			},
		),
		buildLazyCase(
			'the app a browser config plan is read over',
			(shape) =>
				readLazily<Environment>(
					shape,
					() => 'browser',
					(app) => blueprintToConfigArtifacts(buildBlueprint({ app, base: true })),
					refuseText,
				),
			{
				hole: {
					outcome: 'TypeError',
					reads: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
				},
				refused: { outcome: 'RangeError', reads: [1] },
				refusal: {
					outcome: 'TypeError',
					reads: [
						0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0,
						0, 1, 0,
					],
				},
				dense: {
					outcome: 'return',
					reads: [
						0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1,
					],
				},
			},
		),
		buildLazyCase(
			'the src a source plan is read over',
			(shape) =>
				readLazily<Environment>(
					shape,
					() => 'core',
					(src) => blueprintToSourceArtifacts(buildBlueprint({ src })),
					refuseText,
				),
			{ hole: { outcome: 'return', reads: [1] }, refused: { outcome: 'RangeError', reads: [1] } },
		),
		buildLazyCase(
			'the app a source plan is read over',
			(shape) =>
				readLazily<Environment>(
					shape,
					() => 'core',
					(app) => blueprintToSourceArtifacts(buildBlueprint({ app, base: false })),
					refuseText,
				),
			{ hole: { outcome: 'return', reads: [1] }, refused: { outcome: 'RangeError', reads: [1] } },
		),
		buildLazyCase(
			'the src a test plan is read over',
			(shape) =>
				readLazily<Environment>(
					shape,
					() => 'core',
					(src) => blueprintToTestArtifacts(buildBlueprint({ src })),
					refuseText,
				),
			{
				hole: { outcome: 'return', reads: [1, 1, 1, 1] },
				refused: { outcome: 'RangeError', reads: [1] },
				refusal: { outcome: 'TypeError', reads: [0, 1, 0, 1, 0] },
				dense: { outcome: 'return', reads: [0, 1, 0, 1, 0, 1, 0, 1] },
			},
		),
		buildLazyCase(
			'the app a test plan is read over',
			(shape) =>
				readLazily<Environment>(
					shape,
					() => 'core',
					(app) => blueprintToTestArtifacts(buildBlueprint({ app, base: false })),
					refuseText,
				),
			{
				hole: { outcome: 'return', reads: [1, 1, 1, 1] },
				refused: { outcome: 'RangeError', reads: [1] },
				refusal: { outcome: 'TypeError', reads: [0, 0, 1, 0, 1, 0] },
				dense: { outcome: 'return', reads: [0, 1, 0, 1, 0, 1, 0, 1] },
			},
		),
		buildLazyCase(
			'the vendors a blueprint declares',
			(shape) =>
				readLazily(
					shape,
					() => 'alpha',
					(vendors) => blueprintToQuestions(buildBlueprint({ vendors })),
					refuseText,
				),
			{ hole: { outcome: 'return', reads: [1] }, refused: { outcome: 'RangeError', reads: [1] } },
		),
		buildLazyCase(
			'the dependencies a blueprint declares',
			(shape) =>
				readLazily(
					shape,
					dependency,
					(dependencies) => blueprintToQuestions(buildBlueprint({ dependencies })),
					refuseObject(dependency),
				),
			{ dense: { outcome: 'return', reads: [0, 1, 0, 1] } },
		),
		buildLazyCase(
			'the peers a blueprint declares',
			(shape) =>
				readLazily(
					shape,
					dependency,
					(peers) => blueprintToQuestions(buildBlueprint({ peers })),
					refuseObject(dependency),
				),
			{
				hole: { outcome: 'TypeError', reads: [1, 1] },
				refused: { outcome: 'RangeError', reads: [1] },
				dense: { outcome: 'return', reads: [0, 1, 0, 1, 0, 1] },
			},
		),
		buildLazyCase(
			'the extras a blueprint declares',
			(shape) =>
				readLazily(
					shape,
					dependency,
					(extras) => blueprintToQuestions(buildBlueprint({ extras })),
					refuseObject(dependency),
				),
			{ dense: { outcome: 'return', reads: [0, 1, 0, 1, 0, 1] } },
		),
	])('reads $label one entry at a time', ({ read, hole, refused, refusal, dense }) => {
		expect(read('hole-before-entry')).toStrictEqual(hole)
		expect(read('hole-before-refusal')).toStrictEqual(refused)
		expect(read('refusal-before-entry')).toStrictEqual(refusal)
		expect(read('dense-pair')).toStrictEqual(dense)
	})
})

// A `for…of` loop takes the iterator a list names and refuses a list that names none, where
// `Array.from` and `values()` fall back to the indexes and answer. Each case runs the compiler over a
// list whose `Symbol.iterator` is `undefined` and pins the constructor and the entries it read before
// the iterator was taken, as the loop the compiler replaced gave them.
describe('compilers over a list without an iterator refuse it as the loop did', () => {
	const extension = { surface: 'browser', name: 'vue', axes: ['src'] } as const
	const dependency = createProducer(buildDependency, { name: 'vue', range: '^3.5.0' })
	const manifest = '{\n\t"name": "x",\n\t"scripts": {\n\t\t"test": "vitest"\n\t}\n}\n'

	it.each([
		buildMissingCase('the peers the development dependencies read', dependency, (peers) =>
			blueprintToDevDependencies(buildBlueprint({ peers })),
		),
		buildMissingCase('the extras the development dependencies read', dependency, (extras) =>
			blueprintToDevDependencies(buildBlueprint({ extras })),
		),
		buildMissingCase(
			'the artifacts a plan carries when reading its findings',
			buildContentArtifact,
			(artifacts) => planToArtifactFindings(buildPlan({ artifacts }), {}),
		),
		buildMissingCase(
			'the declarations a package list is measured over',
			buildDependency,
			(declared) =>
				dependenciesToQuestions(
					declared,
					'dependencies',
					DEPENDENCY_NAME_PATTERN,
					ORKESTREL_RANGE_PATTERN,
				),
		),
		buildMissingCase(
			'the artifacts a drafted list is measured over',
			buildContentArtifact,
			(artifacts) => artifactsToQuestions(artifacts),
		),
		buildMissingCase('the overrides a draft is measured against', buildOverride, (overrides) =>
			overridesToQuestions(overrides, [buildContentArtifact()]),
		),
		buildMissingCase(
			'the artifacts the overrides are measured against',
			buildContentArtifact,
			(artifacts) => overridesToQuestions([buildOverride()], artifacts),
		),
		buildMissingCase(
			'the extensions a blueprint declares',
			() => extension,
			(extensions) => blueprintToQuestions(buildBlueprint({ extensions })),
		),
		buildMissingCase(
			'the axes of an extension',
			(): Axis => 'src',
			(axes) => blueprintToQuestions(buildBlueprint({ extensions: [{ ...extension, axes }] })),
		),
		buildMissingCase(
			'the vendors a blueprint declares',
			() => 'alpha',
			(vendors) => blueprintToQuestions(buildBlueprint({ vendors })),
		),
		buildMissingCase('the dependencies a blueprint declares', dependency, (dependencies) =>
			blueprintToQuestions(buildBlueprint({ dependencies })),
		),
		buildMissingCase(
			'the peers a blueprint declares',
			dependency,
			(peers) => blueprintToQuestions(buildBlueprint({ peers })),
			[0, 1, 0, 1],
		),
		buildMissingCase('the extras a blueprint declares', dependency, (extras) =>
			blueprintToQuestions(buildBlueprint({ extras })),
		),
		buildMissingCase(
			'the scripts a manifest region is replaced with',
			buildManifestScript,
			(scripts) => replaceManifestScripts(manifest, scripts),
		),
		buildMissingCase(
			'the src a script plan is read over',
			(): Environment => 'core',
			(src) => blueprintToScripts(buildBlueprint({ src })),
		),
		// The environments the plan drops from the runtime are filtered before the iterator is taken.
		buildMissingCase(
			'the app a script plan is read over',
			(): Environment => 'core',
			(app) => blueprintToScripts(buildBlueprint({ app, base: false })),
			[0, 1],
		),
		// The config plan reads each list through its index methods many times before the iterator.
		buildMissingCase(
			'the src a config plan is read over',
			(): Environment => 'core',
			(src) => blueprintToConfigArtifacts(buildBlueprint({ src })),
			[0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
		),
		buildMissingCase(
			'the app a config plan is read over',
			(): Environment => 'core',
			(app) => blueprintToConfigArtifacts(buildBlueprint({ app, base: false })),
			[0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1],
		),
		buildMissingCase(
			'the app a browser config plan is read over',
			(): Environment => 'browser',
			(app) => blueprintToConfigArtifacts(buildBlueprint({ app, base: true })),
			[0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0],
		),
		buildMissingCase(
			'the src a source plan is read over',
			(): Environment => 'core',
			(src) => blueprintToSourceArtifacts(buildBlueprint({ src })),
		),
		buildMissingCase(
			'the app a source plan is read over',
			(): Environment => 'core',
			(app) => blueprintToSourceArtifacts(buildBlueprint({ app, base: false })),
		),
		buildMissingCase(
			'the src a test plan is read over',
			(): Environment => 'core',
			(src) => blueprintToTestArtifacts(buildBlueprint({ src })),
			[0, 1, 0, 1],
		),
		buildMissingCase(
			'the app a test plan is read over',
			(): Environment => 'core',
			(app) => blueprintToTestArtifacts(buildBlueprint({ app, base: false })),
			[0, 1, 0, 1, 0, 1],
		),
	])('refuses $label after the reads it names', ({ read, reads }) => {
		expect(read()).toStrictEqual({ outcome: 'TypeError', reads })
	})
})

// A reader that takes the iterator of one list for several passes and the index methods for others
// reads in an order the passes fix. A list that serves one iterator ends the reader at the second
// pass, so every index read the reader made before that pass is in the log, and a read hoisted ahead
// of an earlier pass shows there. The logs are the ones the loops the compiler replaced gave.
describe('compilers over a list that serves one iterator read it where the loops did', () => {
	it.each([
		[
			'src',
			(src: Environment[]) => blueprintToScripts(buildBlueprint({ src })),
			['iter', 'next', 'get:0', 'next', 'get:1', 'next', 'iter'],
		],
		[
			'app',
			(app: Environment[]) => blueprintToScripts(buildBlueprint({ app, base: false })),
			['get:0', 'get:1', 'iter', 'next', 'get:0', 'next', 'get:1', 'next', 'iter'],
		],
	])(
		'plans the scripts over the %s environments in the order of their passes',
		(_label, plan, calls) => {
			const closable = createClosableList(
				2,
				new Map<number, () => Environment>([
					[0, () => 'core'],
					[1, () => 'core'],
				]),
				{ serves: 1 },
			)

			expect(() => plan(closable.list)).toThrow(RangeError)
			expect(closable.calls).toStrictEqual(calls)
		},
	)

	it('reads the extensions once for each script the writable scripts list', () => {
		const extension = { surface: 'browser', name: 'vue', axes: ['src', 'app'] } as const
		const writable = createObservedList(2, new Map([[1, () => extension]]))
		const planned = createObservedList(2, new Map([[1, () => extension]]))
		const sheeted = createObservedList(2, new Map([[1, () => extension]]))
		const names = Object.keys(
			blueprintToScripts(buildBlueprint({ extensions: planned.list, app: ['browser'] })),
		)
		blueprintToSheets(buildBlueprint({ extensions: sheeted.list, app: ['browser'] }))

		blueprintToWritableScripts(buildBlueprint({ extensions: writable.list, app: ['browser'] }))

		// The plan's own reads, the sheets it names, and one read of the faces for each script.
		expect(writable.reads.length - planned.reads.length - sheeted.reads.length).toBe(names.length)
	})
})

// Every direct `src/bin` module other than `main` publishes `./<name>` from `dist/bin`. Each case
// reads a blueprint with the modules beside the same selection without them, so an output a module
// adds is named and a selection without it keeps the output it had.
describe('blueprintToQuestions src/bin modules', () => {
	const absent = buildBlueprint({ src: ['core', 'server'] })
	const executable = buildBlueprint({ src: ['core', 'server'], bin: ['main'] })
	const present = buildBlueprint({ src: ['core', 'server'], bin: ['main', 'reporter'] })
	const solo = buildBlueprint({ src: ['core', 'server'], bin: ['reporter'] })

	it('publishes each module but main as an ES-only subpath of dist/bin', () => {
		expect(blueprintToExports(present)['./reporter']).toStrictEqual({
			import: { types: './dist/bin/reporter.d.ts', default: './dist/bin/reporter.js' },
		})
		expect(Object.keys(blueprintToExports(present))).toStrictEqual([
			'.',
			'./server',
			'./package.json',
			'./reporter',
		])
		expect(Object.keys(blueprintToExports(executable))).toStrictEqual([
			'.',
			'./server',
			'./package.json',
		])
		expect(blueprintToExports(absent)['./reporter']).toBeUndefined()
		expect(blueprintToEntries(present)).toMatchObject({
			bin: { sample: 'dist/bin/main.js' },
			files: ['dist/src', 'dist/bin', 'README.md'],
		})
	})

	it('plans the bin key and the executable side effects only for main', () => {
		const manifest: unknown = JSON.parse(blueprintToManifest(present))
		expect(isRecord(manifest) ? manifest.bin : undefined).toStrictEqual({
			sample: 'dist/bin/main.js',
		})
		const alone: unknown = JSON.parse(blueprintToManifest(solo))
		expect(isRecord(alone) ? Object.keys(alone) : []).not.toContain('bin')
		expect(isRecord(alone) ? alone.sideEffects : undefined).toBe(false)
		expect(isRecord(alone) ? alone.files : undefined).toStrictEqual([
			'dist/src',
			'dist/bin',
			'README.md',
		])
		expect(blueprintToEntries(solo).bin).toStrictEqual({})
		expect(blueprintToEntries(solo).exports).toHaveProperty('./reporter')
	})

	it('builds every module through the one bin engine and its scripts', () => {
		expect(blueprintToScripts(solo)).toMatchObject({
			'check:src:bin': 'tsc --noEmit -p configs/src/tsconfig.bin.json',
			'build:src:bin': 'vite build --config configs/src/vite.bin.config.ts',
			'test:src:bin': 'vitest run --config vite.config.ts --no-cache --project src:bin',
		})
		expect(Object.keys(blueprintToScripts(present))).toStrictEqual(
			Object.keys(blueprintToScripts(executable)),
		)
		expect(Object.keys(blueprintToScripts(present)).join('\n')).not.toContain(':reporter')
		expect(blueprintToProjects(solo)).toContain('src:bin')
		expect(blueprintToProjects(absent)).not.toContain('src:bin')
	})

	it('lists each module as a named entry of srcBin and rolls up each declaration but main', () => {
		const root = blueprintToRootVite(present)
		expect(root).toContain(
			"\t\t\tlib: {\n\t\t\t\tentry: {\n\t\t\t\t\tmain: resolveWorkspacePath('src/bin/main.ts'),\n\t\t\t\t\treporter: resolveWorkspacePath('src/bin/reporter.ts'),\n\t\t\t\t},",
		)
		expect(listUndeclaredIdentifiers(root)).toStrictEqual([])
		expect(blueprintToRootVite(absent)).not.toContain('srcBin')
		const [modules, alone] = [present, executable].map(
			(blueprint) =>
				blueprintToConfigArtifacts(blueprint).find(
					({ path }) => path === 'configs/src/vite.bin.config.ts',
				)?.content ?? '',
		)
		expect(modules).toContain("\t\t\t\tentries: ['reporter'],\n")
		expect(alone).toContain('\t\t\t\tentries: [],\n')
		expect(modules).toContain('\t\t\t\trewrite: rewriteSourceSpecifier,\n')
		expect(modules).toContain(
			"\t\t\t\t\tbanner: (chunk) => (chunk.name === 'main' ? '#!/usr/bin/env node' : ''),\n",
		)
		expect(modules).toContain(
			"\t\t\t\t\tpaths: {\n\t\t\t\t\t\t'@src/core': '../src/core/index.js',\n\t\t\t\t\t\t'@src/server': '../src/server/index.js',\n\t\t\t\t\t},",
		)
		expect(
			blueprintToConfigArtifacts(present)
				.map(({ path }) => path)
				.filter((path) => path.includes('reporter')),
		).toStrictEqual([])
	})

	it('seeds the executable entry and its proof, and nothing for another module', () => {
		expect(blueprintToSourceArtifacts(present).map(({ path }) => path)).toContain('src/bin/main.ts')
		expect(blueprintToSourceArtifacts(solo).map(({ path }) => path)).not.toContain(
			'src/bin/main.ts',
		)
		expect(
			blueprintToTestArtifacts(solo)
				.map(({ path }) => path)
				.filter((path) => path.startsWith('tests/src/bin/')),
		).toStrictEqual([])
		expect(blueprintToTestArtifacts(present).map(({ path }) => path)).toContain(
			'tests/src/bin/main.test.ts',
		)
		expect(
			blueprintToTestArtifacts(buildBlueprint({ src: ['core'], bin: ['reporter'] })).map(
				({ path }) => path,
			),
		).toContain('tests/setupServer.ts')
	})

	it('refuses a module whose subpath another planned subpath takes, naming both', () => {
		const [server, vue, styles] = [
			['server', 'src/server'],
			['vue', 'src/vue'],
			['styles', 'src/styles'],
		].map(([name, owner]): Question => ({
			field: 'bin',
			message: `src/bin/${name}.ts publishes ./${name}, which ${owner} already publishes. Rename the module.`,
			blocking: true,
		}))
		expect(
			blueprintToQuestions(buildBlueprint({ src: ['core', 'server'], bin: ['server'] })),
		).toContainEqual(server)
		expect(
			blueprintToQuestions(
				buildBlueprint({
					src: ['core', 'browser'],
					bin: ['vue'],
					extensions: [{ surface: 'browser', name: 'vue', axes: ['src'] }],
				}),
			),
		).toContainEqual(vue)
		expect(
			blueprintToQuestions(buildBlueprint({ src: ['core'], styles: true, bin: ['styles'] })),
		).toContainEqual(styles)
		// The control: a module beside no subpath of its name, and the executable, pass the gate.
		expect(
			blueprintToQuestions(buildBlueprint({ src: ['core'], bin: ['main', 'server', 'reporter'] })),
		).toStrictEqual([])
	})

	it('refuses a module name the bin law rejects and a repeated module', () => {
		const questions = blueprintToQuestions(
			buildBlueprint({
				src: ['core'],
				bin: ['helpers', 'Main', 'my-tool', 'reporter', 'reporter'],
			}),
		)
		// A hyphen is refused because a tracked file name carries none, though `NAME_PATTERN` admits it.
		expect(questions.filter(({ field }) => field === 'bin')).toStrictEqual([
			...['helpers', 'Main', 'my-tool'].map((name) => ({
				field: 'bin',
				message: `${name} is not a src/bin module name: write 1 to 203 lowercase letters and digits, starting with a letter, that name no centralized file.`,
				blocking: true,
			})),
			{ field: 'bin', message: 'reporter is declared more than once on bin.', blocking: true },
		])
		// The refused module plans no subpath and no root entry the gate would have to undo.
		expect(blueprintToQuestions(buildBlueprint({ src: ['core'], bin: ['mytool'] }))).toStrictEqual(
			[],
		)
	})

	it('advises that a module of a workspace publishing nothing reaches no exports map', () => {
		expect(
			blueprintToQuestions(buildBlueprint({ src: [], app: ['server'], bin: ['reporter'] })),
		).toContainEqual({
			field: 'bin',
			message:
				'src/bin/reporter.ts publishes ./reporter through the exports map, and this workspace publishes no library environment or sheet, so its manifest carries no exports map.',
			blocking: false,
		})
		expect(
			blueprintToQuestions(buildBlueprint({ src: [], app: ['server'], bin: ['main'] })),
		).toStrictEqual([])
	})
})
