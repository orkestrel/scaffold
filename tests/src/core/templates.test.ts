import type { ScratchInterface } from '@orkestrel/test/server'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isArray, isRecord, isString } from '@orkestrel/contract'
import { execute } from '@orkestrel/process/server'
import { captureError, requireValue } from '@orkestrel/test'
import { createScratch } from '@orkestrel/test/server'
import { fillTemplate, isTemplateError } from '@orkestrel/template'
import { build, loadConfigFromFile, parseSync } from 'vite'
import {
	ARTIFACT_TEMPLATES,
	blueprintToConfigArtifacts,
	blueprintToDevDependencies,
	blueprintToManifest,
	blueprintToRootVite,
	blueprintToScripts,
	blueprintToTestArtifacts,
	blueprintToSourceArtifacts,
	CONFIG_TEMPLATES,
	createBlueprint,
	Compiler,
	MAX_NAME_LENGTH,
} from '@src/core'
import {
	BROWSER_RESOLVER_EXPORTS,
	buildModules,
	buildResolveCall,
	buildSelections,
	collectBatches,
	CLASSIFIER_CASES,
	CLASSIFIER_DECLARATIONS,
	countEmitters,
	findStrays,
	findUnassigned,
	findWide,
	MODULE_EMITTERS,
	mutateSeed,
	PEER_FIXTURE_PACKAGES,
	PLANNED_GLOBAL_SEED,
	PLANNED_SETUP_SEED,
	PUBLISHED_FACES,
	sealParameter,
	TestHolder,
} from '../../setup.js'
import {
	GENERATED_INSTANCE_CASES,
	readStatements,
	spawnNpm,
	buildBrowsersRoot,
	checkTypes,
	driveModule,
	DISTRIBUTION_PROOF_TEXTS,
	DISTRIBUTION_LIFECYCLE_TEXT,
	ensureTmpRoot,
	readSpawnLimit,
	writeDistributionHarness,
	writeDistributionFixture,
	buildDistributionObservation,
	findRefusals,
	stageResolver,
	stageRootConfig,
} from '../../setupServer.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

describe('ARTIFACT_TEMPLATES pointer documents', () => {
	// The pointer is a target's always-loaded operating contract: it carries the work loop and the
	// refusals every task meets, and points at the canon for every other law. Every subject the read
	// list names is asserted on each side, because a subject resolved on one side and not the other
	// leaves a reader on the unresolved side unable to find it.
	it('names the sibling checkout and the installed copy for each canon contract', () => {
		const agents = ARTIFACT_TEMPLATES.docs.agents
		expect(agents).toContain('`../scaffold/AGENTS.md`')
		expect(agents).toContain('`../scaffold/.agents/orchestration.md`')
		expect(agents).toContain('`../scaffold/.claude/rules/`')
		expect(agents).toContain('`../scaffold/.agents/skills/`')
		expect(agents).toContain('`node_modules/@orkestrel/scaffold/dist/host/AGENTS.md`')
		expect(agents).toContain('`node_modules/@orkestrel/scaffold/dist/host/agents/orchestration.md`')
		expect(agents).toContain('`node_modules/@orkestrel/scaffold/dist/host/claude/rules/`')
		expect(agents).toContain('`node_modules/@orkestrel/scaffold/dist/host/agents/skills/`')
		expect(agents).toContain('`node node_modules/@orkestrel/scaffold/dist/agents/skills/`')
		expect(agents).toContain('`../scaffold/.claude/AGENTS.md`')
		expect(agents).toContain('`node_modules/@orkestrel/scaffold/dist/host/claude/AGENTS.md`')
		expect(agents).toContain('`../scaffold/.gemini/GEMINI.md`')
		expect(agents).toContain('`node_modules/@orkestrel/scaffold/dist/host/gemini/GEMINI.md`')
		expect(agents).toContain('`CLAUDE.md`')
	})

	// A bare `@` opens a Claude Code import, which inlines the named file into
	// every context that loads this one — the cost the pointer exists to remove.
	// So every `@` a body carries has to sit inside a code span, and the reading
	// is taken over the body with its code spans removed.
	it('opens no import outside a code span', () => {
		for (const body of [ARTIFACT_TEMPLATES.docs.agents]) {
			expect(body).toContain('@')
			expect(body.replaceAll(/`[^`]*`/gu, '')).not.toContain('@')
		}
	})

	// A pointer carries no varying span, so it is planned as its own bytes rather
	// than filled. A leftover token would reach a target verbatim.
	it('carries no template placeholder', () => {
		for (const body of [ARTIFACT_TEMPLATES.docs.agents]) {
			expect(body).not.toMatch(/\{\{[^}]*\}\}/u)
		}
	})

	// The pointer restates the root work loop, so a step the root adds, drops, renames, or
	// reorders reaches a target only when the pointer moves with it.
	it('names the work loop steps of the root AGENTS.md file in its order', () => {
		const root = readFileSync(resolve('AGENTS.md'), 'utf8')
		const steps = [root, ARTIFACT_TEMPLATES.docs.agents].map((text) => {
			const lines = text.split(/\r\n|\n/u)
			const rest = lines.slice(lines.indexOf('## Work loop') + 1)
			// The steps are the first ordered list of the section; it ends at the first line that is
			// neither blank, a numbered item, nor an indented continuation, so a later list stays out.
			const start = rest.findIndex((line) => /^\d+\. /u.test(line))
			const list = start === -1 ? [] : rest.slice(start)
			const end = list.findIndex((line) => line !== '' && !/^(?:\d+\. |\s)/u.test(line))
			return (end === -1 ? list : list.slice(0, end)).flatMap((line) => {
				const name = /^\d+\. \*\*([^*]+)\.\*\*/u.exec(line)?.[1]
				return name === undefined ? [] : [name]
			})
		})
		const loop = ['Probe', 'Types', 'Implement', 'Centralize', 'Test', 'Verify', 'Pivot']
		expect(steps).toEqual([loop, loop])
		expect(ARTIFACT_TEMPLATES.docs.agents.split(/\r\n|\n/u)).toContain('## Work loop')
	})

	// The pointer loads into every context a target opens, so its size is a cost every task pays.
	it('stays under 5,000 bytes', () => {
		expect(Buffer.byteLength(ARTIFACT_TEMPLATES.docs.agents, 'utf8')).toBeLessThan(5000)
	})
})

describe('configuration templates', () => {
	it('imports sheet instruments from the browser package without seeding local copies', () => {
		expect(ARTIFACT_TEMPLATES.tests.sheet).toContain(
			"import { adoptSheet, readLayerNames } from '@orkestrel/test/browser'",
		)
		expect(ARTIFACT_TEMPLATES.tests.sheet).not.toContain('{{setup}}')
		expect(ARTIFACT_TEMPLATES.tests.styles.module).toBe('')
		expect(ARTIFACT_TEMPLATES.tests.styles.proof).toBe('')
	})

	it('omits empty styles setup seeds from base, themes, and extension targets', () => {
		for (const blueprint of [
			createBlueprint('paper', { styles: true }),
			createBlueprint('paper', { themes: true }),
			createBlueprint('paper', {
				styles: true,
				extensions: [{ surface: 'styles', name: 'print' }],
			}),
		]) {
			const artifacts = blueprintToTestArtifacts(blueprint)
			expect(artifacts.map(({ path }) => path)).toContain('tests/setupBrowser.ts')
			expect(artifacts.filter(({ path }) => path.startsWith('tests/src/')).length).toBeGreaterThan(
				0,
			)
			expect(artifacts.map(({ path }) => path)).not.toContain('tests/setupStyles.ts')
			expect(artifacts.map(({ path }) => path)).not.toContain('tests/setupStyles.test.ts')
			for (const sheet of artifacts.filter(({ path }) => path.startsWith('tests/src/'))) {
				expect(sheet.content).toContain(
					"import { adoptSheet, readLayerNames } from '@orkestrel/test/browser'",
				)
				expect(sheet.content).not.toContain('setupStyles')
			}
		}
	})

	it('seeds each planned setup module with the exact transcribed bytes', () => {
		expect(ARTIFACT_TEMPLATES.tests.setup).toBe(PLANNED_SETUP_SEED)
		expect(ARTIFACT_TEMPLATES.tests.global.module).toBe(PLANNED_GLOBAL_SEED)

		// The control on each comparison: the same assertion, driven against a copy
		// of the real seed carrying one changed byte, must report the difference. An
		// equality pin that has never reported one is not evidence that it can, and
		// a transcription that had drifted from its seed would leave both of these
		// passing for the wrong reason.
		expect(mutateSeed(ARTIFACT_TEMPLATES.tests.setup)).not.toBe(PLANNED_SETUP_SEED)
		expect(mutateSeed(ARTIFACT_TEMPLATES.tests.global.module)).not.toBe(PLANNED_GLOBAL_SEED)
	})

	it('uses the dependency fill boundary with missing placeholders closed', () => {
		for (const template of [CONFIG_TEMPLATES.root.tsconfig, ARTIFACT_TEMPLATES.docs.readme]) {
			const caught = captureError(() => fillTemplate(template, {}))
			expect(isTemplateError(caught)).toBe(true)
			if (!isTemplateError(caught)) throw new Error('Expected the template fill to fail closed')
			expect(caught.code).toBe('MISSING')
		}
	})

	it('fills every selected artifact without leaving a template token', () => {
		const blueprint = createBlueprint('widget', {
			src: ['core', 'browser', 'server'],
			app: ['core', 'browser', 'server'],
			bin: ['main'],
			integration: true,
			global: true,
			showcase: true,
		})
		const artifacts = blueprintToConfigArtifacts(blueprint)
		expect(artifacts).toHaveLength(18)
		expect(artifacts.map(({ path }) => path)).toContain('configs/commands.ts')
		for (const artifact of artifacts) {
			expect(artifact.origin).toBe('template')
			if (artifact.origin === 'host') throw new Error('Expected a content artifact')
			expect(artifact.content).not.toMatch(/{{[^{}]+}}/)
		}
		const rootVite = artifacts.find(({ path }) => path === 'vite.config.ts')
		const coreConfig = artifacts.find(({ path }) => path === 'configs/src/tsconfig.core.json')
		const browserConfig = artifacts.find(({ path }) => path === 'configs/app/tsconfig.browser.json')
		if (
			rootVite?.origin === 'host' ||
			coreConfig?.origin === 'host' ||
			browserConfig?.origin === 'host'
		) {
			throw new Error('Expected configuration template content')
		}
		expect(rootVite?.content).toContain('projects: [')
		expect(rootVite?.content).toContain('\t\t\tprobe,')
		expect(coreConfig?.content).toContain('"lib": ["ESNext", "WebWorker"]')
		expect(coreConfig?.content).toContain('"types": []')
		for (const path of [
			'configs/src/tsconfig.server.json',
			'configs/src/tsconfig.bin.json',
			'configs/app/tsconfig.server.json',
		]) {
			const config = artifacts.find((artifact) => artifact.path === path)
			if (config === undefined || config.origin === 'host') {
				throw new Error(`Expected the ${path} template content`)
			}
			expect(config.content).toContain('"lib": ["ESNext", "WebWorker"]')
			expect(config.content).toContain('"types": ["node"]')
		}
		expect(browserConfig?.content).toContain('"types": ["vite/client"]')
		expect(blueprintToDevDependencies(blueprint)['vite-plugin-singlefile']).toBe('2.3.3')
	})

	it('fills browser types for the selected Vue extension', () => {
		const blueprint = createBlueprint('widget', {
			app: ['browser'],
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
		})
		const artifacts = blueprintToConfigArtifacts(blueprint)
		const browserConfig = artifacts.find(({ path }) => path === 'configs/app/tsconfig.vue.json')
		if (browserConfig?.origin === 'host') {
			throw new Error('Expected configuration template content')
		}
		expect(browserConfig?.content).toContain('"types": ["vite/client", "vue"]')
		expect(browserConfig?.content).not.toMatch(/{{[^{}]+}}/)
	})

	it('is an oxfmt fixed point across the emitted content corpus', () => {
		const workspace = createScratch({ prefix: 'scaffold-e2-format-' })
		const formatter = resolve('node_modules/oxfmt/bin/oxfmt')
		const config = resolve('.oxfmtrc.json')
		try {
			const controlPath = 'control/outside-emitted-population.ts'
			const controlBefore = 'export const projects = [\n\tone,\n]\n'
			workspace.write(controlPath, controlBefore)
			execFileSync(
				process.execPath,
				[formatter, '--config', config, '--write', workspace.ensure('control')],
				{ stdio: 'pipe' },
			)
			expect(workspace.read(controlPath)).not.toBe(controlBefore)

			// The corpus covers each span whose emitted shape the formatter would
			// decide differently: a published face with core beside it and the same
			// face without core, an application browser with the showcase spread
			// holding its plugin array open and the same browser without it, and the
			// workspace-name lengths either side of the width the joined declaration
			// rewrite fits in. A corpus of one shape per axis reads as complete and
			// measures only the branch that shape happens to take.
			const blueprints = [
				createBlueprint('v'.repeat(MAX_NAME_LENGTH), {
					src: ['core', 'browser'],
					app: ['browser'],
					journey: true,
					showcase: true,
					extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
				}),
				createBlueprint('vue-faces', {
					src: ['core', 'browser'],
					app: ['core', 'browser'],
					extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
				}),
				createBlueprint('vue-source', {
					src: ['browser'],
					extensions: [{ surface: 'browser', name: 'vue', axes: ['src'] }],
				}),
				createBlueprint('vue-application', {
					src: [],
					app: ['browser'],
					extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
				}),
				createBlueprint('sheets', {
					styles: true,
					themes: true,
					extensions: [{ surface: 'styles', name: 'print' }],
				}),
				createBlueprint('themes', { themes: true }),
				createBlueprint('sheet-integration', {
					src: ['core', 'browser'],
					styles: true,
					themes: true,
					integration: true,
					conformance: true,
					setup: ['node'],
					global: true,
				}),
				createBlueprint('core-only', { src: ['core'] }),
				createBlueprint('published', {
					src: ['core', 'browser', 'server'],
					bin: ['main', 'reporter'],
					vendors: ['ollama'],
				}),
				createBlueprint('server-only', { src: ['server'] }),
				createBlueprint('browser-only', { src: ['browser'] }),
				createBlueprint('browser-library-setup', { src: ['browser'], setup: ['browser'] }),
				createBlueprint('browser-application-setup', { app: ['browser'], setup: ['browser'] }),
				createBlueprint('browser-setup', { src: ['core'], setup: ['browser'] }),
				createBlueprint('browser-global-setup', {
					src: ['core', 'browser'],
					setup: ['node', 'browser'],
					global: true,
				}),
				createBlueprint('application', {
					app: ['core', 'browser', 'server'],
					integration: true,
					global: true,
					showcase: true,
				}),
				createBlueprint('unshowcased', { app: ['core', 'browser', 'server'] }),
				createBlueprint('isolated', {
					src: ['core', 'browser'],
					app: ['browser'],
					isolation: true,
				}),
				createBlueprint('studied', { app: ['core', 'server'], studies: true }),
				createBlueprint('journeyed', {
					app: ['core', 'browser'],
					journey: true,
					setup: ['node', 'browser'],
				}),
				createBlueprint('journeyedbare', { app: ['core', 'browser'], journey: true, setup: [] }),
				createBlueprint('a'.repeat(19), { src: ['core', 'browser', 'server'] }),
				createBlueprint('a'.repeat(20), { src: ['core', 'browser', 'server'] }),
				createBlueprint('a'.repeat(MAX_NAME_LENGTH), {
					src: ['core', 'browser', 'server'],
					app: ['core', 'browser', 'server'],
					bin: ['main'],
					integration: true,
					global: true,
					showcase: true,
					vendors: ['ollama', 'postgres'],
				}),
			]
			// Each written target is paired with the bytes the formatter must leave unchanged.
			const expected = new Map([
				...blueprints.flatMap((blueprint, index) => {
					const compiler = new Compiler()
					const plan = compiler.compile(blueprint).plan
					compiler.destroy()
					if (plan === undefined) throw new Error('The format corpus blueprint was blocked')
					return plan.artifacts.flatMap((artifact): Array<[string, string]> => {
						if (artifact.origin === 'host') return []
						expect(artifact.content).not.toMatch(/\{\{[^{}]+\}\}/u)
						const target = `corpus/${String(index)}/${artifact.path}`
						workspace.write(target, artifact.content)
						return [[target, artifact.content]]
					})
				}),
				...[46, 47].flatMap((length) =>
					blueprintToTestArtifacts(
						createBlueprint('a'.repeat(length), { src: ['core'], bin: ['main'] }),
					).map((artifact): [string, string] => {
						const target = `corpus/bin-boundary-${length}/${artifact.path}`
						workspace.write(target, artifact.content)
						return [target, artifact.content]
					}),
				),
			])
			execFileSync(
				process.execPath,
				[formatter, '--config', config, '--write', join(workspace.path, 'corpus')],
				{ stdio: 'pipe' },
			)
			for (const [target, content] of expected) {
				expect(workspace.read(target)).toBe(content)
			}
		} finally {
			workspace.destroy()
		}
	})
})

describe('templates live browser factory names', () => {
	const held = new TestHolder<ScratchInterface>()
	const blueprint = createBlueprint('sample', {
		src: ['core', 'browser'],
		app: ['browser'],
		styles: true,
		journey: true,
		extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
		setup: ['browser'],
		integration: true,
	})

	beforeAll(async () => {
		const workspace = held.hold(
			createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-factories-' }),
		)
		stageRootConfig(blueprint, workspace, 'selected')
		const dependencies = blueprintToDevDependencies(blueprint)
		workspace.write(
			'selected/package.json',
			JSON.stringify({
				type: 'module',
				private: true,
				devDependencies: {
					'@vitejs/plugin-vue': dependencies['@vitejs/plugin-vue'],
					vue: dependencies.vue,
					vite: dependencies.vite,
				},
			}),
		)
		for (const name of ['setup', 'setupBrowser', 'setupStyles'])
			workspace.write(`selected/tests/${name}.ts`, 'export {}\n')
		for (const name of [
			'src/browser/index',
			'src/vue/index',
			'app/browser/index',
			'app/vue/index',
			'app/browser/integration',
			'src/styles/index',
			'setupBrowser',
			'integration',
		]) {
			workspace.write(
				`selected/tests/${name}.test.ts`,
				"import { expect, it } from 'vitest'\nit('collects', () => { expect(document.createElement('div').tagName).toBe('DIV') })\n",
			)
		}
		workspace.ensure('selected/app/browser')
		workspace.ensure('selected/app/vue')
		const installed = await spawnNpm(
			['install', '--ignore-scripts', '--prefer-offline', '--no-audit', '--no-fund'],
			{
				workspace: join(workspace.path, 'selected'),
				timeout: 60_000,
			},
		)
		if (installed.failed) throw new Error(installed.stdout + installed.stderr)
	}, 120_000)

	afterAll(() => held.clear()?.destroy())

	it.each(GENERATED_INSTANCE_CASES)(
		'reports $label in root and wrapper listings',
		async ({ label, expression, prefix }) => {
			const scratch = held.value
			const imports =
				"import { srcBrowser, srcVue, appBrowser, appVue, appJourney, sheetProject, setupBrowser, integration, mergeOverride } from './vite.config.ts'\n"
			scratch.write(
				'selected/wrapper.config.ts',
				`${imports}${prefix}export default ${expression}\n`,
			)
			scratch.write(
				'selected/root.config.ts',
				`${imports}${prefix}export default { test: { projects: [${expression}] } }\n`,
			)
			const listings = await collectBatches(
				['wrapper.config.ts', 'root.config.ts'],
				readSpawnLimit(),
				async (config) => {
					const listed = join(scratch.path, `listed.${config}.json`)
					const listing = await execute(
						{
							file: process.execPath,
							arguments: [
								resolve('node_modules/vitest/vitest.mjs'),
								'list',
								'--config',
								config,
								`--json=${listed}`,
							],
						},
						{ workspace: join(scratch.path, 'selected'), strict: false, timeout: 60_000 },
					)
					if (listing.failed) throw new Error(listing.stdout + listing.stderr)
					const collected: unknown = JSON.parse(readFileSync(listed, 'utf8'))
					return { config, collected }
				},
			)
			for (const { config, collected } of listings) {
				const expected =
					label === 'added' ? ['retained', `${label} (chromium)`] : [`${label} (chromium)`]
				expect.soft(collected, config).toHaveLength(label === 'added' ? 2 : 1)
				expect
					.soft(collected, config)
					.toEqual(
						expect.arrayContaining(
							expected.map((projectName) =>
								expect.objectContaining({ projectName, name: 'collects' }),
							),
						),
					)
			}
		},
		180_000,
	)

	// Each bench reads a host API that Node lacks, so a bench the Node workbench collects fails. The
	// sheet bench builds its sheet through the CSSOM rather than compiling SCSS, because this
	// fixture installs no `sass`.
	it('runs every browser-hosted face bench in Chromium through test:bench', async () => {
		const scratch = held.value
		// The root configuration registers the sheet face through its wrapper path.
		for (const artifact of blueprintToConfigArtifacts(blueprint).filter(
			({ path }) => path === 'configs/src/vite.styles.config.ts',
		)) {
			scratch.write(`selected/${artifact.path}`, requireValue(artifact.content))
		}
		const benches = [
			[
				'src/browser/storage',
				"expect(typeof indexedDB, 'indexedDB').toBe('object')",
				'indexedDB.cmp(1, 2)',
			],
			[
				'app/browser/element',
				"expect(typeof document, 'document').toBe('object')",
				"document.createElement('div')",
			],
			[
				'src/vue/mount',
				"expect(typeof document, 'document').toBe('object')",
				"createApp({ render: () => h('p', 'ready') }).mount(document.createElement('div'))",
			],
			[
				'app/vue/mount',
				"expect(typeof document, 'document').toBe('object')",
				"createApp({ render: () => h('p', 'ready') }).mount(document.createElement('div'))",
			],
			[
				'src/styles/sheet',
				"expect(typeof CSSStyleSheet, 'CSSStyleSheet').toBe('function')",
				"new CSSStyleSheet().replaceSync('@layer theme, reset;')",
			],
		] as const
		for (const [path, guard, measured] of benches) {
			scratch.write(
				`selected/tests/${path}.bench.ts`,
				[
					...(path.includes('/vue/') ? ["import { createApp, h } from 'vue'"] : []),
					"import { expect, it } from 'vitest'",
					`it('measures ${path}', async ({ bench }) => {`,
					`\t${guard}`,
					`\tawait bench('${path}', { time: 50 }, () => ${measured}).run()`,
					'})',
					'',
				].join('\n'),
			)
		}
		const script = requireValue(blueprintToScripts(blueprint)['test:bench'])
		const [binary, ...parameters] = (script.match(/"[^"]*"|\S+/gu) ?? []).map((token) =>
			token.replace(/^"(.*)"$/u, '$1'),
		)
		expect(binary).toBe('vitest')
		const run = await execute(
			{
				file: process.execPath,
				arguments: [
					resolve('node_modules/vitest/vitest.mjs'),
					...parameters,
					'--run',
					'--reporter=verbose',
				],
				environment: { NO_COLOR: '1' },
			},
			{ workspace: join(scratch.path, 'selected'), strict: false, timeout: 120_000 },
		)
		expect({ code: run.code, stderr: run.code === 0 ? '' : run.stderr }).toStrictEqual({
			code: 0,
			stderr: '',
		})
		for (const [path] of benches) {
			expect(run.stdout).toContain(`|bench:browser (chromium) (bench)| tests/${path}.bench.ts`)
		}
		expect(run.stdout).not.toContain('|probe (bench)|')
	}, 240_000)
})

// A generated workspace vendors `format:check` and `lint:check` and runs both on
// the bytes `new` wrote, so the emitted text is measured against the vendored
// rules directly here. Each instrument's population is every (blueprint, module)
// pair the matrix emits — the sum `MODULE_EMITTERS` totals, over every blueprint
// `buildSelections` returns — and each sweep states that population as
// `MODULE_EMITTERS` before the empty finding it draws from it, because an empty
// corpus reports the same empty finding as a clean one. Each rule carries a
// control drawn from outside the emitted population as well, because an
// instrument that has never reported is not evidence that the corpus is clean.
describe('CONFIG_TEMPLATES emitted workspaces under their own gates', () => {
	it('gives a generated browser instance the same name in root and wrapper listings', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-instance-' })
		try {
			const blueprint = createBlueprint('sample', { src: ['browser'] })
			stageRootConfig(blueprint, workspace, 'selected')
			for (const artifact of blueprintToConfigArtifacts(blueprint).filter(
				(candidate) => candidate.origin !== 'host',
			)) {
				workspace.write(`selected/${artifact.path}`, artifact.content)
			}
			workspace.link('selected/node_modules', resolve('node_modules'))
			workspace.write(
				'selected/package.json',
				'{"type":"module","scripts":{"test":"vitest run --config configs/src/vite.browser.config.ts"}}',
			)
			workspace.write('selected/tests/setup.ts', 'export {}\n')
			workspace.write('selected/tests/setupBrowser.ts', 'export {}\n')
			workspace.write(
				'selected/tests/src/browser/index.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const options = {
				workspace: join(workspace.path, 'selected'),
				strict: false,
				timeout: 60_000,
			}
			for (const config of ['vite.config.ts', 'configs/src/vite.browser.config.ts']) {
				const listed = join(workspace.path, 'listed.json')
				const listing = await execute(
					{
						file: process.execPath,
						arguments: [
							resolve('node_modules/vitest/vitest.mjs'),
							'list',
							'--config',
							config,
							`--json=${listed}`,
						],
					},
					options,
				)
				if (listing.failed) throw new Error(listing.stdout + listing.stderr)
				const collected: unknown = JSON.parse(readFileSync(listed, 'utf8'))
				expect(collected).toEqual([
					expect.objectContaining({ projectName: 'src:browser (chromium)', name: 'collects' }),
				])
			}
			const census = await execute(
				{
					file: process.execPath,
					arguments: [resolve('.agents/skills/orkestrel-harden/scripts/discovery.ts'), '--json'],
				},
				options,
			)
			if (census.failed) throw new Error(census.stdout + census.stderr)
			const report: unknown = JSON.parse(census.stdout)
			if (!isRecord(report)) throw new Error('Discovery returned no census')
			expect(report.ungated).toEqual([])
			expect(report.projects).toEqual([
				{
					name: 'src:browser (chromium)',
					gate: 'test',
					files: 1,
					tests: 1,
					units: [{ config: 'vite.config.ts' }, { config: 'configs/src/vite.browser.config.ts' }],
				},
			])
		} finally {
			workspace.destroy()
		}
	}, 180_000)

	it('runs a browser bench in Chromium and a Node bench in the Node workbench through test:bench', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-bench-browser-' })
		try {
			stageRootConfig(
				createBlueprint('sample', { src: ['core', 'browser'] }),
				workspace,
				'selected',
			)
			workspace.link('selected/node_modules', resolve('node_modules'))
			workspace.write('selected/tests/setup.ts', 'export {}\n')
			workspace.write('selected/tests/setupBrowser.ts', 'export {}\n')
			workspace.write(
				'selected/tests/src/browser/storage.bench.ts',
				[
					"import { expect, it } from 'vitest'",
					"it('compares IndexedDB keys', async ({ bench }) => {",
					"\texpect(typeof indexedDB, 'indexedDB').toBe('object')",
					"\tawait bench('cmp', {}, () => indexedDB.cmp(1, 2)).run()",
					'})',
					'',
				].join('\n'),
			)
			workspace.write(
				'selected/tests/src/core/parse.bench.ts',
				[
					"import { expect, it } from 'vitest'",
					"it('parses JSON', async ({ bench }) => {",
					"\texpect(typeof process.versions.node).toBe('string')",
					"\tawait bench('parse', {}, () => JSON.parse('{\"value\":1}')).run()",
					'})',
					'',
				].join('\n'),
			)
			const manifest: unknown = JSON.parse(requireValue(workspace.read('selected/package.json')))
			const scripts = isRecord(manifest) && isRecord(manifest.scripts) ? manifest.scripts : {}
			const script = scripts['test:bench']
			if (!isString(script)) throw new Error('The generated manifest declares no test:bench')
			const [binary, ...parameters] = (script.match(/"[^"]*"|\S+/gu) ?? []).map((token) =>
				token.replace(/^"(.*)"$/u, '$1'),
			)
			expect(binary).toBe('vitest')
			const vitest = resolve('node_modules/vitest/vitest.mjs')
			const options = {
				workspace: join(workspace.path, 'selected'),
				strict: false,
				timeout: 120_000,
			}
			const run = await execute(
				{
					file: process.execPath,
					arguments: [vitest, ...parameters, '--run', '--reporter=verbose'],
					environment: { NO_COLOR: '1' },
				},
				options,
			)
			expect({ code: run.code, stderr: run.code === 0 ? '' : run.stderr }).toStrictEqual({
				code: 0,
				stderr: '',
			})
			expect(run.stdout).toContain(
				'|bench:browser (chromium) (bench)| tests/src/browser/storage.bench.ts',
			)
			expect(run.stdout).toContain('|probe (bench)| tests/src/core/parse.bench.ts')
			expect(run.stdout).not.toContain('|probe (bench)| tests/src/browser/')
			expect(run.stdout).not.toContain('|bench:browser (chromium) (bench)| tests/src/core/')
			// The control runs the same browser bench in a Node bench project, where IndexedDB is absent.
			const control = await execute(
				{
					file: process.execPath,
					arguments: [
						vitest,
						'bench',
						'--run',
						'--config',
						'vite.config.ts',
						'--project',
						'src:core (bench)',
						'--mode',
						'benchmark',
						'tests/src/browser/storage.bench.ts',
					],
				},
				options,
			)
			expect(control.code).toBeGreaterThan(0)
			expect(control.stdout + control.stderr).toContain(
				"indexedDB: expected 'undefined' to be 'object'",
			)
		} finally {
			workspace.destroy()
		}
	}, 240_000)

	it('runs the vendored registration and gate proofs with and without tree and two services', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-tree-config-' })
		try {
			const arms = [
				{ prefix: 'absent', tree: false, services: [], proofs: [] },
				{ prefix: 'present', tree: true, services: [], proofs: ['tests/tree.test.ts'] },
				// One service owns its setup module and the other does not.
				{
					prefix: 'served',
					tree: false,
					services: ['ollama', 'search'],
					proofs: [
						'tests/services/ollama/live.test.ts',
						'tests/services/search/nested/live.test.ts',
						'tests/setupOllama.ts',
					],
				},
			]
			const settled = await collectBatches(arms, readSpawnLimit(), async (arm) => {
				const { prefix, tree, services, proofs } = arm
				const blueprint = createBlueprint('sample', { src: ['core'], tree, services })
				stageRootConfig(blueprint, workspace, prefix)
				workspace.link(`${prefix}/node_modules/@orkestrel/scaffold`, resolve('.'))
				for (const artifact of [
					...blueprintToConfigArtifacts(blueprint),
					...blueprintToSourceArtifacts(blueprint),
					...blueprintToTestArtifacts(blueprint),
				].filter((candidate) => candidate.origin !== 'host')) {
					workspace.write(`${prefix}/${artifact.path}`, artifact.content)
				}
				for (const path of ['tests/config.test.ts', 'tests/setupPolicy.ts', 'configs/policy.ts']) {
					workspace.write(`${prefix}/${path}`, readFileSync(resolve(path), 'utf8'))
				}
				for (const proof of proofs) workspace.write(`${prefix}/${proof}`, 'export {}\n')
				const result = await execute(
					{
						file: process.execPath,
						arguments: [
							resolve('node_modules/vitest/vitest.mjs'),
							'run',
							'--config',
							'vite.config.ts',
							'--project',
							'config',
							'tests/config.test.ts',
							'-t',
							'registers every workspace project|registers proof scripts in the correct gate',
						],
					},
					{ workspace: join(workspace.path, prefix), timeout: 90_000, strict: false },
				)
				if (result.failed) throw new Error(result.stdout + result.stderr)
				return { code: result.code, stdout: result.stdout, stderr: result.stderr }
			})
			for (const result of settled) {
				expect(result.code).toBe(0)
				expect(result.stdout).toBe('')
				expect(result.stderr).toMatch(/2 passed/u)
			}
		} finally {
			workspace.destroy()
		}
	}, 120_000)

	it('lists and runs browser, sheet, guides, integration, and study projects unscoped', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-unscoped-' })
		try {
			const blueprint = createBlueprint('sample', {
				src: ['core', 'browser', 'server'],
				app: ['core', 'browser', 'server'],
				styles: true,
				extensions: [{ surface: 'styles', name: 'print' }],
				guides: true,
				integration: true,
				setup: ['node', 'browser'],
				bin: ['main'],
				conformance: true,
				skills: true,
				tree: true,
				services: ['ollama', 'search'],
				studies: true,
			})
			stageRootConfig(blueprint, workspace, 'selected')
			for (const artifact of blueprintToConfigArtifacts(blueprint).filter(
				(candidate) => candidate.origin !== 'host',
			)) {
				workspace.write(`selected/${artifact.path}`, artifact.content)
			}
			workspace.ensure('selected/app/browser')
			for (const name of [
				'setup',
				'setupBrowser',
				'setupStyles',
				'setupServer',
				'setupServices',
				'setupOllama',
			]) {
				workspace.write(`selected/tests/${name}.ts`, 'export {}\n')
			}
			const files = [
				'src/core/index',
				'src/browser/index',
				'src/server/index',
				'src/bin/main',
				'app/core/index',
				'app/browser/index',
				'app/server/index',
				'src/styles/index',
				'src/print/index',
				'guides',
				'integration',
				'policy',
				'config',
				'setup',
				'setupBrowser',
				'conformance',
				'tree',
				'agents/sample',
				'distribution',
				'services/ollama/sample',
				'services/search/sample',
				'studies/sample',
			]
			for (const file of files) {
				workspace.write(
					`selected/tests/${file}.test.ts`,
					"import { it, expect } from 'vitest'\nit('collects and executes', () => { expect(1 + 1).toBe(2) })\n",
				)
			}
			const listed = join(workspace.path, 'listed.json')
			const command = {
				file: process.execPath,
				arguments: [
					resolve('node_modules/vitest/vitest.mjs'),
					'list',
					'--config',
					'vite.config.ts',
					// A file keeps the listing apart from the dependency optimizer's log lines on stdout.
					`--json=${listed}`,
					'--staticParse=false',
				],
			}
			const options = {
				workspace: join(workspace.path, 'selected'),
				strict: false,
				timeout: 60_000,
			}
			const listing = await execute(command, options)
			if (listing.failed) throw new Error(listing.stdout + listing.stderr)
			expect(listing.code).toBe(0)
			expect(listing.stderr).not.toContain('Unhandled Error')
			const collected: unknown = JSON.parse(readFileSync(listed, 'utf8'))
			if (!isArray(collected)) throw new Error('Vitest returned no collected tests')
			expect(collected).toHaveLength(files.length)
			for (const file of files) {
				expect(
					collected.some(
						(entry) =>
							isRecord(entry) &&
							isString(entry.file) &&
							entry.file.replaceAll('\\', '/').endsWith(`/tests/${file}.test.ts`),
					),
				).toBe(true)
			}
			for (const name of [
				'src:browser (chromium)',
				'src:styles (chromium)',
				'src:print (chromium)',
				'guides',
				'integration (chromium)',
				'studies',
				'service:ollama',
				'service:search',
			]) {
				expect(collected.some((entry) => isRecord(entry) && entry.projectName === name)).toBe(true)
			}
			// Each service project collects its own directory and nothing beneath the other's.
			for (const service of ['ollama', 'search']) {
				expect(
					collected.flatMap((entry) =>
						isRecord(entry) && entry.projectName === `service:${service}` && isString(entry.file)
							? [entry.file.replaceAll('\\', '/').split('/selected/')[1]]
							: [],
					),
				).toStrictEqual([`tests/services/${service}/sample.test.ts`])
			}
			const run = await execute(
				{
					...command,
					arguments: [
						resolve('node_modules/vitest/vitest.mjs'),
						'run',
						'--config',
						'vite.config.ts',
						'--reporter=json',
						`--outputFile=${join(workspace.path, 'run.json')}`,
					],
				},
				options,
			)
			if (run.failed) throw new Error(run.stdout + run.stderr)
			expect(run.code).toBe(0)
			expect(run.stderr).not.toContain('Unhandled Error')
			const report: unknown = JSON.parse(readFileSync(join(workspace.path, 'run.json'), 'utf8'))
			if (!isRecord(report)) throw new Error('Vitest returned no run report')
			expect(report.numTotalTests).toBe(files.length)
			expect(report.numPassedTests).toBe(files.length)
			expect(report.numFailedTests).toBe(0)
			expect(report.numPendingTests).toBe(0)
			const configuration = requireValue(workspace.read('selected/vite.config.ts'))
			workspace.write(
				'selected/vite.config.ts',
				configuration
					.replaceAll('sequence: { groupOrder: 1 }', 'sequence: { groupOrder: 0 }')
					.replace(
						"name: { label: 'guides', color: 'green' },",
						"name: { label: 'guides', color: 'green' }, maxWorkers: 2,",
					),
			)
			const control = await execute(command, options)
			expect(control.stderr).toContain("have different 'maxWorkers' but same 'sequence.groupOrder'")
		} finally {
			workspace.destroy()
		}
	}, 180_000)

	it('runs the seeded global proof against setup and rejects a teardown-returning control', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-global-proof-' })
		try {
			workspace.write('setupGlobal.ts', ARTIFACT_TEMPLATES.tests.global.module)
			workspace.write('setupGlobal.test.ts', ARTIFACT_TEMPLATES.tests.global.proof)
			workspace.write(
				'vite.config.ts',
				"export default { test: { include: ['setupGlobal.test.ts'] } }\n",
			)
			const command = [
				resolve('node_modules/vitest/vitest.mjs'),
				'run',
				'--root',
				workspace.path,
				'--config',
				join(workspace.path, 'vite.config.ts'),
			]
			const success = spawnSync(process.execPath, command, { encoding: 'utf8', windowsHide: true })
			if (success.status !== 0) throw new Error(success.stdout + success.stderr)
			expect(success.status).toBe(0)
			expect(success.stdout).toContain('1 passed')
			workspace.write('setupGlobal.ts', "export function setup(): string { return 'teardown' }\n")
			const failure = spawnSync(process.execPath, command, { encoding: 'utf8', windowsHide: true })
			expect(failure.status).toBe(1)
			expect(failure.stdout).toContain('1 failed')
			expect(failure.stderr).toContain('runs without producing a teardown')
		} finally {
			workspace.destroy()
		}
	}, 30_000)
	// The browser projects read the page's own isolation: the seeded guard module and the headers
	// the configuration serves are the two halves, and each control removes one half.
	it('serves the browser project cross-origin isolated only with the isolation marker', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-isolation-' })
		try {
			const facts = { src: ['core', 'browser'] as const, setup: ['node'] as const }
			for (const [prefix, isolation] of [
				['isolated', true],
				['plain', false],
				['stripped', true],
			] as const) {
				stageRootConfig(createBlueprint('sample', { ...facts, isolation }), workspace, prefix)
				workspace.write(`${prefix}/tests/setup.ts`, 'export {}\n')
				workspace.write(`${prefix}/tests/setupBrowser.ts`, 'export {}\n')
			}
			workspace.write('isolated/tests/setupIsolation.ts', ARTIFACT_TEMPLATES.tests.isolation)
			workspace.write('stripped/tests/setupIsolation.ts', ARTIFACT_TEMPLATES.tests.isolation)
			const stripped = requireValue(workspace.read('stripped/vite.config.ts'))
			expect(stripped).toContain('\t\tserver: { headers: isolation },\n')
			workspace.write(
				'stripped/vite.config.ts',
				stripped.replace('\t\tserver: { headers: isolation },\n', ''),
			)
			for (const { prefix, expected, code, message } of [
				{ prefix: 'isolated', expected: true, code: 0, message: '' },
				{ prefix: 'plain', expected: false, code: 0, message: '' },
				{ prefix: 'plain', expected: true, code: 1, message: '' },
				{
					prefix: 'stripped',
					expected: true,
					code: 1,
					message: 'The tester page is not cross-origin isolated',
				},
			]) {
				workspace.write(
					`${prefix}/tests/src/browser/isolation.test.ts`,
					`import { expect, it } from 'vitest'
it('reads the page isolation', () => {
	expect(globalThis.crossOriginIsolated).toBe(${expected})
	expect(typeof SharedArrayBuffer === 'function').toBe(${expected})
})
`,
				)
				const run = await execute(
					{
						file: process.execPath,
						arguments: [
							resolve('node_modules/vitest/vitest.mjs'),
							'run',
							'--config',
							'vite.config.ts',
							'--project',
							'src:browser',
						],
					},
					{ workspace: join(workspace.path, prefix), timeout: 90_000, strict: false },
				)
				expect(run.code).toBe(code)
				expect(run.stdout + run.stderr).toContain(message)
			}
		} finally {
			workspace.destroy()
		}
	}, 300_000)

	// The Vue application and each journey variant compose on the browser application's project, so
	// the spread carries the headers and the guard into them without a second declaration. This
	// checkout installs no Vue plugin, so the Vue factory is read as text and the journey factory resolves.
	it('carries the isolation headers and guard through the spread into the Vue and journey projects', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-isolation-spread-',
		})
		try {
			const root = workspace.ensure('spread')
			const blueprint = createBlueprint('sample', {
				app: ['browser'],
				journey: true,
				isolation: true,
			})
			stageRootConfig(blueprint, workspace, 'spread')
			workspace.write(
				'spread/probe.config.ts',
				"import { appBrowser, appJourney } from './vite.config.ts'\nexport default { projects: { browser: appBrowser(), journey: appJourney({ name: 'desktop', width: 1280, height: 800 }) } }\n",
			)
			const loaded = await loadConfigFromFile(
				{ command: 'build', mode: 'test' },
				join(root, 'probe.config.ts'),
				root,
			)
			const projects: unknown = loaded === null ? undefined : Reflect.get(loaded.config, 'projects')
			if (!isRecord(projects)) throw new Error('Expected the probe configuration to load')
			const headers = {
				'Cross-Origin-Opener-Policy': 'same-origin',
				'Cross-Origin-Embedder-Policy': 'require-corp',
			}
			for (const name of ['browser', 'journey']) {
				const project = projects[name]
				if (!isRecord(project) || !isRecord(project.server) || !isRecord(project.test)) {
					throw new Error('Expected ' + name + ' to carry a server and a test block')
				}
				expect([name, project.server.headers]).toEqual([name, headers])
				expect(project.test.setupFiles).toContain('./tests/setupIsolation.ts')
			}
			const vue = blueprintToRootVite({
				...blueprint,
				extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
			})
			const factory = requireValue(vue.match(/export function appVue\([^]*?\n\}/u)?.[0])
			expect(factory).toContain('\t\t...browser,\n')
			expect(factory).toContain('\t\t\t...browser.test,\n')
			expect(factory).not.toContain('server:')
			expect(factory).not.toContain('setupFiles')
		} finally {
			workspace.destroy()
		}
	}, 60_000)

	it('refuses a non-object peer dependency declaration at config load', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-peers-' })
		const root = workspace.ensure('malformed')
		try {
			stageRootConfig(createBlueprint('sample', { src: ['core'] }), workspace, 'malformed')
			workspace.write('malformed/package.json', '{ "peerDependencies": "vitest" }\n')

			await expect(
				loadConfigFromFile({ command: 'build', mode: 'test' }, join(root, 'vite.config.ts'), root),
			).rejects.toThrow('package peerDependencies must be an object')
		} finally {
			workspace.destroy()
		}
	})

	it('keeps a root factory log handler through a scoped build merge', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-log-merge-' })
		const root = workspace.ensure('merged')
		try {
			const blueprint = createBlueprint('sample', { src: ['core'], bin: ['main'] })
			stageRootConfig(blueprint, workspace, 'merged')
			const wrappers = blueprintToConfigArtifacts(blueprint).filter(({ path }) =>
				['configs/src/vite.core.config.ts', 'configs/src/vite.bin.config.ts'].includes(path),
			)
			expect(wrappers.map(({ path }) => path)).toStrictEqual([
				'configs/src/vite.core.config.ts',
				'configs/src/vite.bin.config.ts',
			])
			for (const wrapper of wrappers) {
				if (wrapper.origin === 'host') throw new Error('Expected a Vite wrapper')
				workspace.write(`merged/${wrapper.path}`, wrapper.content)
			}
			workspace.write(
				'merged/control.config.ts',
				"import { defineConfig } from 'vite'\n\nexport default defineConfig({ build: { rolldownOptions: { external: () => false } } })\n",
			)

			const control = await loadConfigFromFile(
				{ command: 'build', mode: 'production' },
				join(root, 'control.config.ts'),
				root,
			)
			if (control === null) throw new Error('Expected the control configuration to load')
			expect(control.config.build?.rolldownOptions?.onLog).toBeUndefined()

			const loaded = await loadConfigFromFile(
				{ command: 'build', mode: 'production' },
				join(root, 'configs/src/vite.core.config.ts'),
				root,
			)
			if (loaded === null) throw new Error('Expected the core configuration to load')
			expect(loaded.config.build?.rolldownOptions?.onLog).toBeTypeOf('function')
			expect(loaded.config.build?.rolldownOptions?.external).toBeTypeOf('function')

			const bin = await loadConfigFromFile(
				{ command: 'build', mode: 'production' },
				join(root, 'configs/src/vite.bin.config.ts'),
				root,
			)
			if (bin === null) throw new Error('Expected the bin configuration to load')
			expect(bin.config.build?.rolldownOptions?.onLog).toBeTypeOf('function')
			expect(bin.config.build?.rolldownOptions?.external).toBeTypeOf('function')
			expect(bin.config.build?.rolldownOptions?.output).toBeDefined()
		} finally {
			workspace.destroy()
		}
	})

	// A declared peer is only left alone if a real build leaves it alone, so both
	// published faces are built for real against a staged workspace whose manifest
	// declares one. The control is a second installed package the manifest does not
	// declare: the same build inlines it, so the peer's survival is the predicate's
	// doing rather than a build that resolved nothing.
	it.each(PUBLISHED_FACES)(
		'routes %s through sibling externalization with bundled alias controls',
		async (factory) => {
			const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-siblings-' })
			try {
				const root = workspace.ensure('siblings')
				stageRootConfig(
					createBlueprint('sample', { src: ['core', 'browser', 'server'] }),
					workspace,
					'siblings',
				)
				workspace.write(
					'siblings/face.config.ts',
					`import { ${factory} } from './vite.config.js'\nexport default ${factory}()\n`,
				)
				const loaded = requireValue(
					await loadConfigFromFile(
						{ command: 'build', mode: 'test' },
						join(root, 'face.config.ts'),
						root,
					),
				)
				const external = loaded.config.build?.rolldownOptions?.external
				if (typeof external !== 'function') throw new Error('Expected an external predicate')
				expect(await external(join(root, 'src/core/index.ts'), undefined, true)).toBe(true)
				expect(await external('@src/core', undefined, false)).toBe(true)
				expect(await external('@src/browser', undefined, false)).toBe(false)
				expect(await external('@app/core', undefined, false)).toBe(false)
				expect(await external(join(root, 'src/browser/index.ts'), undefined, true)).toBe(false)
				const outputs = loaded.config.build?.rolldownOptions?.output
				for (const output of Array.isArray(outputs) ? outputs : [outputs]) {
					expect(output?.paths).toHaveProperty(
						'@src/core',
						factory === 'srcServer' && output?.format === 'cjs'
							? '../core/index.cjs'
							: '../core/index.js',
					)
				}
			} finally {
				workspace.destroy()
			}
		},
	)

	it('leaves a declared peer external in a real build of each published face', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-external-' })
		const root = workspace.ensure('external')
		try {
			const blueprint = createBlueprint('sample', { src: ['browser', 'server'] })
			stageRootConfig(blueprint, workspace, 'external')
			const manifest: unknown = JSON.parse(blueprintToManifest(blueprint))
			if (!isRecord(manifest)) throw new Error('Expected the emitted manifest to parse')
			workspace.write(
				'external/package.json',
				JSON.stringify(
					{ ...manifest, peerDependencies: { 'sample-peer': '^1.0.0' } },
					undefined,
					'\t',
				),
			)
			for (const [name, token] of PEER_FIXTURE_PACKAGES) {
				workspace.write(
					`external/node_modules/${name}/package.json`,
					`{ "name": "${name}", "version": "1.0.0", "type": "module", "main": "index.js" }\n`,
				)
				workspace.write(
					`external/node_modules/${name}/index.js`,
					`export const token = '${token}'\n`,
				)
			}
			// Each face's entry, and beside it the configuration file that face is
			// built from. An emitted `configs/src/vite.<environment>.config.ts` is that
			// file plus its declaration plugin, and the plugin is another face's
			// subject, so the build below defaults the root factory alone.
			for (const [factory, environment] of PUBLISHED_FACES) {
				workspace.write(
					`external/src/${environment}/index.ts`,
					"import { token as peer } from 'sample-peer'\nimport { token as plain } from 'sample-plain'\nexport const value = peer + plain\n",
				)
				workspace.write(
					`external/vite.${environment}.face.ts`,
					`import { ${factory} } from './vite.config.ts'\n\nexport default ${factory}()\n`,
				)
			}

			for (const [, environment] of PUBLISHED_FACES) {
				const loaded = await loadConfigFromFile(
					{ command: 'build', mode: 'production' },
					join(root, `vite.${environment}.face.ts`),
					root,
				)
				if (loaded === null) throw new Error(`Expected the ${environment} face to load`)
				await build({ ...loaded.config, root, configFile: false, logLevel: 'silent' })
				const emitted = requireValue(workspace.read(`external/dist/src/${environment}/index.js`))
				expect(emitted).toMatch(/from ["']sample-peer["']/u)
				expect(emitted).not.toContain('PEER_TOKEN')
				expect(emitted).toContain('PLAIN_TOKEN')
				expect(emitted).not.toMatch(/from ["']sample-plain["']/u)
			}
		} finally {
			workspace.destroy()
		}
		// Real Rolldown builds, measured at about 1.3 seconds together. The budget
		// carries slack over that because the cost under a full suite run is contention
		// rather than work.
	}, 30_000)

	// A single-executable embed takes one `main.cjs`, and the dynamic import inside it
	// has to keep evaluating only when it runs. One file alone does not prove the
	// second claim, so the emitted file is executed: `lazy` between `entry` and `after`
	// shows the inlined module waited for its import. The control builds the same
	// sources with splitting on, so the roster assertion fails where the option is
	// absent instead of where the entry shape happens to produce one file. The shape
	// and roster readings are soft so a run against a factory without the option
	// reports both together, and the test still fails on either.
	it('builds one server entry that evaluates its dynamic import lazily', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-entry-' })
		const root = workspace.ensure('server')
		try {
			const blueprint = createBlueprint('sample', { app: ['core', 'server'] })
			stageRootConfig(blueprint, workspace, 'server')
			const wrapper = requireValue(
				blueprintToConfigArtifacts(blueprint).find(
					({ path }) => path === 'configs/app/vite.server.config.ts',
				),
			)
			if (wrapper.origin === 'host') throw new Error('Expected a Vite wrapper')
			workspace.write(`server/${wrapper.path}`, wrapper.content)
			workspace.write(
				'server/app/server/main.ts',
				"process.stdout.write('entry\\n')\nvoid import('./lazy.js').then(() => process.stdout.write('after\\n'))\n",
			)
			workspace.write(
				'server/app/server/lazy.ts',
				"process.stdout.write('lazy\\n')\nexport const lazy = true\n",
			)

			const loaded = requireValue(
				await loadConfigFromFile(
					{ command: 'build', mode: 'production' },
					join(root, 'configs/app/vite.server.config.ts'),
					root,
				),
			)
			const output = loaded.config.build?.rolldownOptions?.output
			expect.soft(Array.isArray(output) ? undefined : output?.codeSplitting).toBe(false)

			await build({ ...loaded.config, root, configFile: false, logLevel: 'warn' })
			const roster = readdirSync(join(root, 'dist/app/server')).toSorted()
			expect.soft(roster).toStrictEqual(['main.cjs'])
			expect(
				execFileSync(process.execPath, [join(root, 'dist/app/server/main.cjs')], {
					stdio: 'pipe',
					encoding: 'utf8',
					windowsHide: true,
					timeout: 15_000,
				}),
			).toBe('entry\nlazy\nafter\n')

			// The control loads the wrapper again so no plugin state is shared with the
			// first build, and it runs after the first build was read because the factory
			// empties its output directory.
			const control = requireValue(
				await loadConfigFromFile(
					{ command: 'build', mode: 'production' },
					join(root, 'configs/app/vite.server.config.ts'),
					root,
				),
			)
			await build({
				...control.config,
				root,
				configFile: false,
				logLevel: 'warn',
				build: {
					...control.config.build,
					rolldownOptions: {
						...control.config.build?.rolldownOptions,
						output: { codeSplitting: true },
					},
				},
			})
			const split = readdirSync(join(root, 'dist/app/server')).toSorted()
			expect(split).toContain('main.cjs')
			const chunks = split.filter((name) => name !== 'main.cjs' && name.endsWith('.cjs'))
			expect(chunks.length).toBeGreaterThan(0)
		} finally {
			workspace.destroy()
		}
		// Two real Rolldown builds and one Node child, predicted under three seconds
		// together. The budget carries slack over that because the cost under a full
		// suite run is contention rather than work.
	}, 30_000)

	// A study loads the app server's barrel as ESM, so a studies-and-server workspace
	// builds `app/server/index.ts` into `dist/app/server/index.js` after `main.cjs`.
	// The staged chain builds the server wrapper, records the bytes of `main.cjs`, then
	// builds the barrel wrapper. Each claim has a control that fails under the same
	// conditions: the barrel wrapper with `emptyOutDir` on deletes `main.cjs`, an
	// `external` that returns false for a bare package inlines it, and a changed source
	// changes the digest. The emitted file is imported by a Node child as ESM.
	it('builds the barrel after the server entry and leaves main.cjs untouched', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-barrel-' })
		const root = workspace.ensure('server')
		try {
			const blueprint = createBlueprint('sample', {
				src: ['core'],
				app: ['core', 'server'],
				studies: true,
			})
			stageRootConfig(blueprint, workspace, 'server')
			for (const path of [
				'configs/app/vite.server.config.ts',
				'configs/app/vite.barrel.config.ts',
			]) {
				const wrapper = requireValue(
					blueprintToConfigArtifacts(blueprint).find((artifact) => artifact.path === path),
				)
				if (wrapper.origin === 'host') throw new Error('Expected a Vite wrapper')
				workspace.write(`server/${path}`, wrapper.content)
			}
			workspace.write('server/app/core/index.ts', "export const greeting = 'hello'\n")
			workspace.write('server/src/core/index.ts', "export const origin = 'library'\n")
			workspace.write(
				'server/app/server/main.ts',
				"process.stdout.write('entry\\n')\nvoid import('./lazy.js')\n",
			)
			workspace.write('server/app/server/lazy.ts', 'export const lazy = true\n')
			// A dynamically imported module proves the barrel stays one file with splitting off.
			workspace.write('server/app/server/later.ts', 'export const later = 1\n')
			const source = [
				"import { join } from 'node:path'",
				"import { isString } from '@orkestrel/contract'",
				"import { origin } from '@src/core'",
				"import { greeting } from '@app/core'",
				"import { lazy } from './lazy.js'",
				'export const served: string = String(isString(greeting)) + String(join(greeting, "x").length) + String(lazy) + origin',
				"export const pending = (): Promise<unknown> => import('./later.js')",
				'',
			].join('\n')
			workspace.write('server/app/server/index.ts', source)
			const stages = [
				{ name: 'server', wrapper: 'server', index: source, inline: false, empty: false },
				{ name: 'barrel', wrapper: 'barrel', index: source, inline: false, empty: false },
				{ name: 'again', wrapper: 'barrel', index: source, inline: false, empty: false },
				{
					name: 'changed',
					wrapper: 'barrel',
					index: `${source}export const extra = 1\n`,
					inline: false,
					empty: false,
				},
				{ name: 'inlined', wrapper: 'barrel', index: source, inline: true, empty: false },
				{ name: 'emptying', wrapper: 'barrel', index: source, inline: false, empty: true },
			]
			const dist = join(root, 'dist/app/server')
			const readings: Array<{
				readonly name: string
				readonly roster: readonly string[]
				readonly cjs: string | undefined
				readonly digest: string | undefined
				readonly text: string
			}> = []
			for (const { name, wrapper, index, inline, empty } of stages) {
				workspace.write('server/app/server/index.ts', index)
				const loaded = requireValue(
					await loadConfigFromFile(
						{ command: 'build', mode: 'production' },
						join(root, `configs/app/vite.${wrapper}.config.ts`),
						root,
					),
				)
				await build({
					...loaded.config,
					root,
					configFile: false,
					logLevel: 'warn',
					build: {
						...loaded.config.build,
						...(empty ? { emptyOutDir: true } : {}),
						rolldownOptions: {
							...loaded.config.build?.rolldownOptions,
							...(inline ? { external: /^node:/u } : {}),
						},
					},
				})
				const roster = readdirSync(dist).toSorted()
				const text = roster.includes('index.js') ? readFileSync(join(dist, 'index.js'), 'utf8') : ''
				readings.push({
					name,
					roster,
					cjs: roster.includes('main.cjs')
						? createHash('sha256')
								.update(readFileSync(join(dist, 'main.cjs')))
								.digest('hex')
						: undefined,
					digest: roster.includes('index.js')
						? createHash('sha256').update(text).digest('hex')
						: undefined,
					text,
				})
			}
			const [server, barrel, again, changed, inlined, emptying] = readings
			// The barrel step adds `index.js` and leaves the bytes of `main.cjs` alone.
			expect(server?.roster).toStrictEqual(['main.cjs'])
			expect(barrel?.roster).toStrictEqual(['index.js', 'main.cjs'])
			expect(server?.cjs).toBeDefined()
			expect(barrel?.cjs).toBe(server?.cjs)
			// Bare packages stay bare and `@app/` and `@src/` specifiers are inlined.
			expect(barrel?.text).toMatch(/from ["']@orkestrel\/contract["']/u)
			expect(barrel?.text).toMatch(/from ["']node:path["']/u)
			expect(barrel?.text).not.toContain('@app/')
			expect(barrel?.text).not.toContain('@src/')
			// The bundler folds `String(lazy)` and joins `'true'` to the inlined literal, so its tail is stable.
			expect(barrel?.text).toContain('library"')
			expect(barrel?.text).not.toMatch(/from ["']\.\/lazy/u)
			expect(barrel?.text).toContain('"hello"')
			// Determinism, with a changed source as its control.
			expect(again?.digest).toBe(barrel?.digest)
			expect(changed?.digest).not.toBe(barrel?.digest)
			// Control for the externals: an `external` that returns false inlines the package.
			expect(inlined?.text).not.toMatch(/from ["']@orkestrel\/contract["']/u)
			// Control for `main.cjs`: the barrel wrapper with `emptyOutDir` on deletes it.
			expect(emptying?.roster).toStrictEqual(['index.js'])

			// The emitted file imports in Node as ESM and exposes the barrel's export.
			const url = pathToFileURL(join(dist, 'index.js')).href
			expect(
				execFileSync(
					process.execPath,
					[
						'--input-type=module',
						'-e',
						`import(${JSON.stringify(url)}).then((m) => process.stdout.write(JSON.stringify(m)))`,
					],
					{ stdio: 'pipe', encoding: 'utf8', windowsHide: true, timeout: 15_000 },
				),
			).toBe('{"served":"true7truelibrary"}')
		} finally {
			workspace.destroy()
		}
		// Seven real Rolldown builds and one Node child, predicted under ten seconds
		// together; the budget carries slack because the cost under a full suite run is
		// contention rather than work.
	}, 60_000)

	// An override's output list merges with the factory's configuration before the
	// default applies, so the default has to fill the members the caller wrote and add no
	// output of its own. Each row reaches the factory through its real parameter and is
	// built for real: the loaded value pins the members, their order, the filled default
	// and the explicit values, and the build results pin how many outputs run and which
	// files each emits. A lazy chunk's hash is read as `lazy.cjs` so the roster is exact.
	it('fills each server output member without adding or reordering one', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-members-' })
		const root = workspace.ensure('server')
		try {
			stageRootConfig(createBlueprint('sample', { app: ['core', 'server'] }), workspace, 'server')
			workspace.write(
				'server/app/server/main.ts',
				"process.stdout.write('entry\\n')\nvoid import('./lazy.js').then(() => process.stdout.write('after\\n'))\n",
			)
			workspace.write(
				'server/app/server/lazy.ts',
				"process.stdout.write('lazy\\n')\nexport const lazy = true\n",
			)
			const rows = [
				{
					name: 'explicit',
					source: "[{ format: 'cjs', codeSplitting: true, entryFileNames: 'custom.cjs' }]",
					output: [{ format: 'cjs', codeSplitting: true, entryFileNames: 'custom.cjs' }],
					rosters: [['custom.cjs', 'lazy.cjs']],
				},
				{
					name: 'members',
					source:
						"[{ format: 'cjs', entryFileNames: 'first.cjs' }, { format: 'cjs', codeSplitting: true, entryFileNames: 'second.cjs' }]",
					output: [
						{ format: 'cjs', entryFileNames: 'first.cjs', codeSplitting: false },
						{ format: 'cjs', codeSplitting: true, entryFileNames: 'second.cjs' },
					],
					rosters: [['first.cjs'], ['lazy.cjs', 'second.cjs']],
				},
				{
					name: 'object',
					source: '{ codeSplitting: true }',
					output: { codeSplitting: true },
					rosters: [['lazy.cjs', 'main.cjs']],
				},
				{
					name: 'omitted',
					source: "[{ format: 'cjs', codeSplitting: undefined, entryFileNames: 'own.cjs' }]",
					output: [{ format: 'cjs', entryFileNames: 'own.cjs', codeSplitting: false }],
					rosters: [['own.cjs']],
				},
			]
			for (const { name, source, output, rosters } of rows) {
				workspace.write(
					`server/${name}.config.ts`,
					`import { appServer } from './vite.config.ts'\nexport default appServer({ build: { rolldownOptions: { output: ${source} } } })\n`,
				)
				const loaded = requireValue(
					await loadConfigFromFile(
						{ command: 'build', mode: 'production' },
						join(root, `${name}.config.ts`),
						root,
					),
				)
				expect(loaded.config.build?.rolldownOptions?.output).toStrictEqual(output)
				const built = await build({
					...loaded.config,
					root,
					configFile: false,
					logLevel: 'warn',
					build: { ...loaded.config.build, write: false },
				})
				const results = Array.isArray(built) ? built : [built]
				const files = results.map((result) => {
					if (!('output' in result)) throw new Error('Expected build output')
					return result.output
						.map(({ fileName }) => fileName.replace(/^lazy-[^.]+\.cjs$/u, 'lazy.cjs'))
						.toSorted()
				})
				expect(files).toStrictEqual(rosters)
			}
		} finally {
			workspace.destroy()
		}
		// Four real Rolldown builds, predicted under four seconds together. The budget
		// carries slack over that because the cost under a full suite run is contention
		// rather than work.
	}, 30_000)

	// An output member may supply its splitting value through an inherited getter, which a
	// spread copy drops. The case stages the real generated factory, typechecks a class
	// member that holds the getter, and builds it twice: handed to Vite directly, which
	// skips the factory, as the positive control, then through the factory parameter.
	// The loaded member has to carry no own `codeSplitting` property, so it is the original
	// member and not a flattened copy, and both builds have to emit the entry and the lazy
	// chunk.
	it('keeps an explicit splitting accessor member through the server factory', async () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-accessor-' })
		const root = workspace.ensure('server')
		try {
			stageRootConfig(createBlueprint('sample', { app: ['core', 'server'] }), workspace, 'server')
			workspace.write(
				'server/app/server/main.ts',
				"process.stdout.write('entry\\n')\nvoid import('./lazy.js')\n",
			)
			workspace.write(
				'server/app/server/lazy.ts',
				"process.stdout.write('lazy\\n')\nexport const lazy = true\n",
			)
			const prelude = `
import type { UserConfig } from 'vite'
import { appServer } from './vite.config.ts'

class SplitOutput {
	readonly format: 'cjs' = 'cjs'
	readonly entryFileNames = 'custom.cjs'

	get codeSplitting(): boolean {
		return true
	}
}

const member = new SplitOutput()
`
			workspace.write(
				'server/direct.config.ts',
				`${prelude}
const base = appServer()
const config: UserConfig = {
	...base,
	build: {
		...base.build,
		rolldownOptions: {
			...base.build?.rolldownOptions,
			output: [member],
		},
	},
}
export default config
`,
			)
			workspace.write(
				'server/factory.config.ts',
				`${prelude}
const override: UserConfig = {
	build: { rolldownOptions: { output: [member] } },
}
export default appServer(override)
`,
			)
			expect(checkTypes(root)).toBe('')

			for (const name of ['direct', 'factory']) {
				const loaded = requireValue(
					await loadConfigFromFile(
						{ command: 'build', mode: 'production' },
						join(root, `${name}.config.ts`),
						root,
					),
				)
				const output = loaded.config.build?.rolldownOptions?.output
				if (!Array.isArray(output)) throw new Error('Expected an output array')
				expect(output).toHaveLength(1)
				expect(Object.getOwnPropertyDescriptor(output[0], 'codeSplitting')).toBeUndefined()

				const built = await build({
					...loaded.config,
					root,
					configFile: false,
					logLevel: 'warn',
					build: { ...loaded.config.build, write: false },
				})
				const results = Array.isArray(built) ? built : [built]
				expect(results).toHaveLength(1)
				const files = results.map((result) => {
					if (!('output' in result)) throw new Error('Expected build output')
					return result.output
						.map(({ fileName }) => fileName.replace(/^lazy-[^.]+\.cjs$/u, 'lazy.cjs'))
						.toSorted()
				})
				expect.soft({ name, splitting: output[0]?.codeSplitting }).toStrictEqual({
					name,
					splitting: true,
				})
				expect(files).toStrictEqual([['custom.cjs', 'lazy.cjs']])
			}
		} finally {
			workspace.destroy()
		}
		// One real `tsc` invocation and two real Rolldown builds, measured at about two
		// seconds together in the reproduction. The budget carries slack over that because the
		// cost under a full suite run is contention rather than work.
	}, 30_000)

	// The vendored `tests/config.test.ts` proves the server wrapper in each target that
	// holds `app/server`, and this checkout holds none, so its own run takes the absence
	// branch and builds nothing. This case stages a target that holds one, copies the real
	// vendored files and runs the real case through a nested Vitest, for an
	// application-only target and for a mixed source and application target whose
	// generated manifest declares `sideEffects: false`, the population an optimizer may
	// prune an unused dynamic import in. Three further staged copies carry one mutation
	// each: a factory that no longer defaults `codeSplitting`, a vendored control that no
	// longer forces splitting, and a mixed target whose imported value goes unused. Each
	// has to fail at its own assertion, so a pass cannot be a run that reached none.
	it('runs the vendored server wrapper proof in staged targets and fails under mutation', async () => {
		const title =
			'builds the application server wrapper to one entry and splits it under the control'
		const vendored = readFileSync(resolve('tests/config.test.ts'), 'utf8')
		expect(vendored).toContain(title)
		const cases = [
			{
				prefix: 'present',
				mixed: false,
				sideEffects: undefined,
				edits: [],
				code: 0,
				text: '1 passed',
			},
			{ prefix: 'mixed', mixed: true, sideEffects: false, edits: [], code: 0, text: '1 passed' },
			{
				prefix: 'ignored',
				mixed: true,
				sideEffects: false,
				edits: [
					{
						path: 'tests/config.test.ts',
						from: "void import('./lazy.js').then(({ lazy }) => process.stdout.write(lazy()))",
						to: "void import('./lazy.js')",
					},
				],
				code: 1,
				text: 'to be greater than 1',
			},
			{
				prefix: 'undefaulted',
				mixed: false,
				sideEffects: undefined,
				edits: [
					{
						path: 'vite.config.ts',
						from: 'const unsplit = { codeSplitting: false }',
						to: 'const unsplit = {}',
					},
				],
				code: 1,
				text: 'expected undefined to be false',
			},
			{
				prefix: 'unforced',
				mixed: false,
				sideEffects: undefined,
				edits: [
					{
						path: 'tests/config.test.ts',
						from: 'output: { codeSplitting: true }',
						to: 'output: { codeSplitting: false }',
					},
				],
				code: 1,
				text: 'to be greater than 1',
			},
		]
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-vendored-' })
		try {
			const settled = await collectBatches(cases, readSpawnLimit(), async (arm) => {
				const { prefix, mixed, sideEffects, edits } = arm
				const blueprint = mixed
					? createBlueprint('sample', { src: ['core', 'server'], app: ['core', 'server'] })
					: createBlueprint('sample', { app: ['core', 'server'] })
				stageRootConfig(blueprint, workspace, prefix)
				workspace.link(`${prefix}/node_modules/@orkestrel/scaffold`, resolve('.'))
				for (const artifact of [
					...blueprintToConfigArtifacts(blueprint),
					...blueprintToSourceArtifacts(blueprint),
					...blueprintToTestArtifacts(blueprint),
				].filter((candidate) => candidate.origin !== 'host')) {
					workspace.write(`${prefix}/${artifact.path}`, artifact.content)
				}
				for (const path of ['tests/config.test.ts', 'tests/setupPolicy.ts', 'configs/policy.ts']) {
					workspace.write(`${prefix}/${path}`, readFileSync(resolve(path), 'utf8'))
				}
				for (const { path, from, to } of edits) {
					const before = requireValue(workspace.read(`${prefix}/${path}`))
					expect(before).toContain(from)
					workspace.write(`${prefix}/${path}`, before.replace(from, to))
				}
				const body = requireValue(workspace.read(`${prefix}/package.json`))
				const manifest: unknown = JSON.parse(body)
				expect(isRecord(manifest) ? manifest.sideEffects : 'absent').toBe(sideEffects)
				const staged = join(workspace.path, prefix)
				expect(existsSync(join(staged, 'configs/app/vite.server.config.ts'))).toBe(true)
				expect(existsSync(join(staged, 'app/server'))).toBe(true)
				const result = await execute(
					{
						file: process.execPath,
						arguments: [
							resolve('node_modules/vitest/vitest.mjs'),
							'run',
							'--config',
							'vite.config.ts',
							'--project',
							'config',
							'tests/config.test.ts',
							'-t',
							title,
						],
					},
					{ workspace: staged, timeout: 90_000, strict: false },
				)
				return { ...arm, actual: result.code, output: `${result.stdout}${result.stderr}` }
			})
			for (const { code, text, actual, output } of settled) {
				expect(output).toContain(text)
				expect(actual).toBe(code)
			}
		} finally {
			workspace.destroy()
		}
		// Five nested Vitest runs, each loading the staged configuration, the vendored
		// policy modules and one real Rolldown build pair. Each run carries a 90 second
		// cap and the case carries room for all five, because the cost under a full suite
		// run is contention rather than work.
	}, 480_000)

	// This checkout holds no `app/server` and no studies, so the vendored barrel case takes
	// its absence branch here. The case stages a target with both, copies the real vendored
	// files and runs the barrel case through a nested Vitest. Two further staged copies
	// carry one mutation each: a factory whose `emptyOutDir` is on and a factory whose
	// `external` inlines bare packages. Each has to fail at its own assertion, so a pass
	// cannot be a run that reached none.
	it('runs the vendored barrel proof in a staged target and fails under mutation', async () => {
		const title = 'builds the application server barrel to bare externals beside main.cjs'
		expect(readFileSync(resolve('tests/config.test.ts'), 'utf8')).toContain(title)
		const cases = [
			{ prefix: 'present', edits: [], code: 0, text: '1 passed' },
			{
				prefix: 'emptying',
				edits: [
					{
						from: "emptyOutDir: false,\n\t\t\tlib: {\n\t\t\t\tentry: resolveWorkspacePath('app/server/index.ts')",
						to: "emptyOutDir: true,\n\t\t\tlib: {\n\t\t\t\tentry: resolveWorkspacePath('app/server/index.ts')",
					},
				],
				code: 1,
				text: 'expected true to be false',
			},
			{
				prefix: 'inlining',
				edits: [
					{
						from: 'external: resolveBarrelExternal,',
						to: "external: (id: string) => id.startsWith('node:'),",
					},
				],
				code: 1,
				text: '"bare": false',
			},
		]
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-barrel-vendored-',
		})
		try {
			const settled = await collectBatches(cases, readSpawnLimit(), async (arm) => {
				const { prefix, edits } = arm
				const blueprint = createBlueprint('sample', { app: ['core', 'server'], studies: true })
				stageRootConfig(blueprint, workspace, prefix)
				workspace.link(`${prefix}/node_modules/@orkestrel/scaffold`, resolve('.'))
				for (const artifact of [
					...blueprintToConfigArtifacts(blueprint),
					...blueprintToSourceArtifacts(blueprint),
					...blueprintToTestArtifacts(blueprint),
				].filter((candidate) => candidate.origin !== 'host')) {
					workspace.write(`${prefix}/${artifact.path}`, artifact.content)
				}
				workspace.write(`${prefix}/tests/studies/adapter.test.ts`, '')
				for (const path of ['tests/config.test.ts', 'tests/setupPolicy.ts', 'configs/policy.ts']) {
					workspace.write(`${prefix}/${path}`, readFileSync(resolve(path), 'utf8'))
				}
				for (const { from, to } of edits) {
					const before = requireValue(workspace.read(`${prefix}/vite.config.ts`))
					expect(before).toContain(from)
					workspace.write(`${prefix}/vite.config.ts`, before.replace(from, to))
				}
				const staged = join(workspace.path, prefix)
				expect(existsSync(join(staged, 'configs/app/vite.barrel.config.ts'))).toBe(true)
				const result = await execute(
					{
						file: process.execPath,
						arguments: [
							resolve('node_modules/vitest/vitest.mjs'),
							'run',
							'--config',
							'vite.config.ts',
							'--project',
							'config',
							'tests/config.test.ts',
							'-t',
							title,
						],
					},
					{ workspace: staged, timeout: 90_000, strict: false },
				)
				return { ...arm, actual: result.code, output: `${result.stdout}${result.stderr}` }
			})
			for (const { code, text, actual, output } of settled) {
				expect(output).toContain(text)
				expect(actual).toBe(code)
			}
		} finally {
			workspace.destroy()
		}
		// Three nested Vitest runs, each loading the staged configuration, the vendored
		// policy modules and four real Rolldown builds; the budget carries room for all
		// three because the cost under a full suite run is contention rather than work.
	}, 360_000)

	// This checkout holds no `src/bin` module other than `main`, so the vendored bin case builds
	// nothing here. The case stages a target with `src/core`, `src/server`, `src/bin/main.ts`, and
	// `src/bin/reporter.ts`, copies the real vendored files, and runs the bin case through a nested
	// Vitest. Five further staged copies carry one mutation each in the emitted bin wrapper: no
	// `output.paths` row for the server, no declaration rewrite, no module named for a roll-up, no
	// source map, and no banner. Each has to fail at the assertion on its own output file, so a pass
	// cannot be a run that reached none.
	it('runs the vendored bin proof in a staged target and fails under mutation', async () => {
		const title = 'builds each src/bin module to one ES module whose default an environment exports'
		expect(readFileSync(resolve('tests/config.test.ts'), 'utf8')).toContain(title)
		const cases = [
			{ prefix: 'present', from: '', to: '', code: 0, text: '1 passed' },
			{
				prefix: 'unpathed',
				from: "\t\t\t\t\t\t'@src/server': '../src/server/index.js',\n",
				to: '',
				code: 1,
				text: '"file": "reporter.js",',
			},
			{
				prefix: 'unrewritten',
				from: '\t\t\t\trewrite: rewriteSourceSpecifier,\n',
				to: '',
				code: 1,
				text: '"file": "reporter.d.ts"',
			},
			{
				prefix: 'unrolled',
				from: "\t\t\t\tentries: ['reporter'],\n",
				to: '\t\t\t\tentries: [],\n',
				code: 1,
				text: '"present": false',
			},
			{
				prefix: 'unmapped',
				from: '\t\tbuild: {\n\t\t\trolldownOptions: {',
				to: '\t\tbuild: {\n\t\t\tsourcemap: false,\n\t\t\trolldownOptions: {',
				code: 1,
				text: '"file": "reporter.js.map"',
			},
			{
				prefix: 'unbannered',
				from: "\t\t\t\t\tbanner: (chunk) => (chunk.name === 'main' ? '#!/usr/bin/env node' : ''),\n",
				to: '',
				code: 1,
				text: '"file": "main.js"',
			},
		]
		const wrapper = 'configs/src/vite.bin.config.ts'
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-bin-vendored-',
		})
		try {
			const settled = await collectBatches(cases, readSpawnLimit(), async (arm) => {
				const { prefix, from, to } = arm
				const blueprint = createBlueprint('sample', {
					src: ['core', 'server'],
					bin: ['main', 'reporter'],
				})
				stageRootConfig(blueprint, workspace, prefix)
				workspace.link(`${prefix}/node_modules/@orkestrel/scaffold`, resolve('.'))
				for (const artifact of [
					...blueprintToConfigArtifacts(blueprint),
					...blueprintToSourceArtifacts(blueprint),
					...blueprintToTestArtifacts(blueprint),
				].filter((candidate) => candidate.origin !== 'host')) {
					workspace.write(`${prefix}/${artifact.path}`, artifact.content)
				}
				workspace.write(
					`${prefix}/src/server/index.ts`,
					'export class SampleReporter {\n\treadonly name = "sample"\n}\n',
				)
				workspace.write(
					`${prefix}/src/bin/reporter.ts`,
					"import { SampleReporter } from '@src/server'\n\nexport default SampleReporter\n",
				)
				for (const path of ['tests/config.test.ts', 'tests/setupPolicy.ts', 'configs/policy.ts']) {
					workspace.write(`${prefix}/${path}`, readFileSync(resolve(path), 'utf8'))
				}
				const emitted = requireValue(workspace.read(`${prefix}/${wrapper}`))
				expect(emitted).toContain(from)
				workspace.write(`${prefix}/${wrapper}`, emitted.replace(from, to))
				const staged = join(workspace.path, prefix)
				const result = await execute(
					{
						file: process.execPath,
						arguments: [
							resolve('node_modules/vitest/vitest.mjs'),
							'run',
							'--config',
							'vite.config.ts',
							'--project',
							'config',
							'tests/config.test.ts',
							'-t',
							title,
						],
					},
					{ workspace: staged, timeout: 150_000, strict: false },
				)
				return { ...arm, actual: result.code, output: `${result.stdout}${result.stderr}` }
			})
			for (const { code, text, actual, output } of settled) {
				expect(output).toContain(text)
				expect(actual).toBe(code)
			}
		} finally {
			workspace.destroy()
		}
		// Six nested Vitest runs, each loading the staged configuration and the vendored policy
		// modules and running three real builds, two with a declaration roll-up; the budget carries
		// room for all six because the cost under a full suite run is contention rather than work.
	}, 960_000)

	it('counts every selection that emits each module', () => {
		expect(countEmitters(buildSelections())).toStrictEqual(MODULE_EMITTERS)

		// The control is the matrix one selection short, which is outside the
		// population `MODULE_EMITTERS` covers because that population is the pairs
		// every blueprint `buildSelections` returns emits. `browser+server` is the
		// selection every one of whose modules another selection also emits, so the
		// union of paths is bit-identical without it — the assertion these sweeps
		// used to make passes on a corpus missing every blueprint the filter below
		// excludes. The relation is what moves.
		const narrowed = buildSelections().filter(
			(blueprint) =>
				blueprint.src.join('+') !== 'browser+server' &&
				blueprint.app.join('+') !== 'browser+server',
		)
		const emitters = countEmitters(narrowed)
		expect(narrowed).toHaveLength(96)
		expect(Object.keys(emitters).sort()).toStrictEqual(Object.keys(MODULE_EMITTERS).sort())
		expect(emitters).not.toStrictEqual(MODULE_EMITTERS)
	})

	it('imports no symbol a generated module does not use', () => {
		expect(findStrays("import { unused } from 'x'\nexport const value = 1\n")).toStrictEqual([
			'unused',
		])
		expect(findStrays("import { used } from 'x'\nexport const value = used\n")).toStrictEqual([])
		// The population is every module the matrix emits, and each of those prints
		// every import on one line. The control is therefore an import the formatter
		// broke across lines: one more binding in a filled span produces it, and a
		// rule that reads a line reads a fragment of it. Both verdicts are drawn from
		// outside the population, so the instrument is exercised where it has never
		// been asked to report rather than only among the shapes it already handles.
		expect(
			findStrays("import {\n\tused,\n\tunused,\n} from 'x'\nexport const value = used\n"),
		).toStrictEqual(['unused'])
		expect(
			findStrays("import {\n\tused,\n\talso,\n} from 'x'\nexport const value = used + also\n"),
		).toStrictEqual([])
		expect(
			findStrays(
				"import {\n\t// Retained binding.\n\tused,\n\t/* Unused binding. */ unused,\n} from 'x'\nexport const value = used\n",
			),
		).toStrictEqual(['unused'])

		const selections = buildSelections()
		const strays = selections.flatMap((blueprint) =>
			[...buildModules(blueprint)].flatMap(([path, content]) =>
				findStrays(content).map(
					(binding) => `${blueprint.src.join('+')}/${blueprint.app.join('+')} ${path} ${binding}`,
				),
			),
		)
		expect(countEmitters(selections)).toStrictEqual(MODULE_EMITTERS)
		expect(strays).toStrictEqual([])
	})

	it('declares every emitted project factory with the override parameter', () => {
		// Vitest calls a project row with its own invocation record, so a factory that
		// declares a parameter receives those fields in the override position. The
		// emitted `mergeOverride` is what makes the parameter safe: a `UserConfig` declares
		// `mode` but not `command`, and the record always carries both, so `mergeOverride`,
		// given a value carrying the pair, returns the base in the record's mode and
		// carries none of its other fields. The vendored `tests/config.test.ts` drives
		// every registered row through that projection. This rule replaced a seal — a
		// factory declaring no parameter at all — so the controls are that seal put back:
		// once into the template text the emitters carry, and once into every emitted
		// configuration the sweep reads.
		const sealed = sealParameter(CONFIG_TEMPLATES.factories.policy)
		expect(sealed).not.toBe(CONFIG_TEMPLATES.factories.policy)
		expect(findRefusals(sealed)).toStrictEqual(['policy()'])
		expect(findRefusals(CONFIG_TEMPLATES.factories.policy)).toStrictEqual([])
		// The merge and the browser factory are read from an emitted configuration
		// rather than from the template text they are emitted from: that text still
		// carries its placeholders, so it is not a module a parser reads. Each
		// declaration is read through the same reader the sweep depends on, so the one
		// signature the sweep exempts is pinned and an absent statement reddens this
		// rather than leaving the empty finding vacuous.
		const browser = requireValue(
			buildModules(createBlueprint('sample', { app: ['browser'] })).get('vite.config.ts'),
		)
		const statements = readStatements(browser, 'vite.config.ts')
		const merge = statements.find((statement) =>
			statement.declarations.some(({ name }) => name === 'mergeOverride'),
		)
		expect(merge?.declarations).toStrictEqual([
			{
				name: 'mergeOverride',
				parameters: ['base: UserConfig', 'override?: UserConfig'],
				returns: 'UserConfig',
			},
		])
		expect(merge?.exported).toBe('value')
		expect(
			statements.find((statement) =>
				statement.declarations.some(({ name }) => name === 'appBrowser'),
			)?.declarations,
		).toStrictEqual([
			{ name: 'appBrowser', parameters: ['override?: UserConfig'], returns: 'UserConfig' },
		])
		expect(findRefusals(browser)).toStrictEqual([])

		const selections = buildSelections()
		const modules = selections.flatMap((blueprint) => [...buildModules(blueprint)])
		const refused = modules.flatMap(([path, content]) =>
			findRefusals(content).map((name) => `${path} ${name}`),
		)
		const blind = modules
			.filter(
				([path, content]) =>
					path === 'vite.config.ts' && findRefusals(sealParameter(content)).length === 0,
			)
			.map(([path]) => path)
		expect(countEmitters(selections)).toStrictEqual(MODULE_EMITTERS)
		expect(blind).toStrictEqual([])
		expect(refused).toStrictEqual([])
	})

	it('emits no entry the vendored unassigned-import rule refuses', () => {
		expect(findUnassigned("import './index.js'\n")).toStrictEqual(["import './index.js'"])
		expect(findUnassigned("import './index.scss'\n")).toStrictEqual([])

		const selections = buildSelections()
		const unassigned = selections.flatMap((blueprint) =>
			[...buildModules(blueprint)].flatMap(([path, content]) =>
				findUnassigned(content).map((line) => `${path} ${line}`),
			),
		)
		expect(countEmitters(selections)).toStrictEqual(MODULE_EMITTERS)
		expect(unassigned).toStrictEqual([])
		const application = buildModules(
			createBlueprint('sample', { app: ['core', 'browser', 'server'] }),
		)
		expect(application.get('app/browser/main.ts')).toContain("document.createElement('h1')")
		expect(application.get('app/server/main.ts')).toBe('')
	})

	// A generated workspace's own `check` script runs `tsc` over the configuration
	// `new` wrote, so both browser masks are measured against Vite and
	// Vitest's real published types rather than against a description of them.
	it('emits browser configurations their own typecheck accepts', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-types-' })
		const applicationRoot = workspace.ensure('application')
		const showcaseRoot = workspace.ensure('showcase')
		try {
			stageRootConfig(createBlueprint('sample', { app: ['browser'] }), workspace, 'application')
			stageRootConfig(
				createBlueprint('sample', { app: ['browser'], showcase: true }),
				workspace,
				'showcase',
			)
			const application = requireValue(workspace.read('application/vite.config.ts'))
			const showcase = requireValue(workspace.read('showcase/vite.config.ts'))
			// The root configuration imports the commands record, so the stage writes the seed
			// beside it. The showcase stage holds a registered command instead: the seed's own
			// text with only its empty record body replaced by a command taking Vitest's
			// `BrowserCommandContext` and a typed payload, so the declaration line that
			// typechecks it is the seed's, not a copy. A seed typed narrower than a real
			// command, such as `() => unknown`, refuses this command where it is registered.
			expect(requireValue(workspace.read('application/configs/commands.ts'))).toBe(
				CONFIG_TEMPLATES.commands,
			)
			const emptyRecord = 'Object.freeze({})'
			expect(CONFIG_TEMPLATES.commands.split(emptyRecord)).toHaveLength(2)
			const typedCommands = `import type { BrowserCommandContext } from 'vitest/node'\n${CONFIG_TEMPLATES.commands.replace(
				emptyRecord,
				[
					'Object.freeze({',
					'\tgreeting: (context: BrowserCommandContext, name: string): Promise<string> =>',
					'\t\tPromise.resolve(`${context.project.name}: ${name}`),',
					'})',
				].join('\n'),
			)}`
			expect(typedCommands).not.toContain(emptyRecord)
			workspace.write('showcase/configs/commands.ts', typedCommands)
			expect(checkTypes(applicationRoot)).toBe('')
			expect(checkTypes(showcaseRoot)).toBe('')

			// The row is the factory itself, so Vitest calls it with the invocation record,
			// and the project runs in the command line's `--mode` only because the factory
			// returns that record's mode. An evaluated row receives no record and runs in
			// `test` under a release run. It passes this `check` while failing the emitted
			// workspace's own `test` script, whose vendored `config` proof calls every row.
			expect(application).toContain('projects: [appBrowser, policy, config, probe, benchBrowser]')
			// The vendored `config` proof finds a called row by its function name and an
			// evaluated one by its label, so the name and the label both have to agree
			// with what that proof expects.
			expect(application).toContain("name: { label: 'app:browser', color: 'blue' }")
			// The factory takes an override typed `UserConfig`, so a key that type does
			// not declare is what the emitted workspace's own typecheck refuses. That
			// refusal is the control: it fails where the override parameter is read, so
			// a clean run cannot be a typecheck that resolved nothing, and it proves the
			// parameter carries the real type rather than an open one.
			workspace.write(
				'application/vite.config.ts',
				application.replace(
					'projects: [appBrowser,',
					'projects: [appBrowser({ unreachable: false }),',
				),
			)
			expect(checkTypes(applicationRoot)).toContain(
				"'unreachable' does not exist in type 'UserConfig'",
			)
			expect(CONFIG_TEMPLATES.factories.app.browser).toContain(
				'export function appBrowser(override?: UserConfig): UserConfig',
			)
			expect(CONFIG_TEMPLATES.factories.app.browser).toContain(
				'return mergeOverride(project, override)',
			)
			// The showcase-only control removes the contextual type from the showcase
			// configuration. It recreates the widening that made the emitted workspace
			// fail even though the runtime plugin list is unchanged.
			expect(showcase).toContain('\tconst showcase: UserConfig = {')
			const control = showcase.replace('\tconst showcase: UserConfig = {', '\tconst showcase = {')
			expect(control).not.toBe(showcase)
			workspace.write('showcase/vite.config.ts', control)
			const diagnostics = checkTypes(showcaseRoot)
			expect(diagnostics).toContain("The types of 'build.cssMinify' are incompatible")
		} finally {
			workspace.destroy()
		}
		// Real `tsc` invocations, measured at about nine seconds alone. The
		// budget carries slack over that because the cost is contention, not work:
		// the previous ten-second budget passed alone and reported a timeout under a
		// full suite run, which is a red gate carrying no diagnostic.
	}, 30_000)

	// The server factory is typechecked here against Vite's and Rolldown's published
	// types, so an option shape they refuse fails the default gate rather than a
	// target's own `check`. This case reads types only; the emitted file's runtime
	// behavior is the real-build case above. The control rewrites the option to a
	// value `codeSplitting` does not declare, so a clean run cannot be a typecheck
	// that resolved nothing.
	it('emits a server configuration its own typecheck accepts', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-e2-server-' })
		const root = workspace.ensure('server')
		try {
			const blueprint = createBlueprint('sample', { app: ['core', 'server'] })
			stageRootConfig(blueprint, workspace, 'server')
			const emitted = requireValue(workspace.read('server/vite.config.ts'))
			expect(CONFIG_TEMPLATES.factories.app.server).toContain(
				'const unsplit = { codeSplitting: false }',
			)
			expect(emitted).toContain('const unsplit = { codeSplitting: false }')
			expect(checkTypes(root)).toBe('')
			// A studies-and-server selection adds the barrel factory to the same root configuration.
			stageRootConfig(
				createBlueprint('sample', { app: ['core', 'server'], studies: true }),
				workspace,
				'studied',
			)
			expect(workspace.read('studied/vite.config.ts')).toContain('export function appBarrel(')
			expect(checkTypes(workspace.ensure('studied'))).toBe('')
			// A `src/bin` module joins the one bin factory as a named entry beside the executable.
			stageRootConfig(
				createBlueprint('sample', { src: ['core', 'server'], bin: ['main', 'reporter'] }),
				workspace,
				'modules',
			)
			expect(workspace.read('modules/vite.config.ts')).toContain(
				"\t\t\t\t\treporter: resolveWorkspacePath('src/bin/reporter.ts'),",
			)
			expect(checkTypes(workspace.ensure('modules'))).toBe('')

			const control = emitted.replace('codeSplitting: false', "codeSplitting: 'never'")
			expect(control).not.toBe(emitted)
			workspace.write('server/vite.config.ts', control)
			const diagnostics = checkTypes(root)
			// TypeScript widens the malformed literal to `string` where it reports the
			// enclosing `output` object, so the refusal is read at the property.
			expect(diagnostics).toContain('error TS2322')
			expect(diagnostics).toContain("Types of property 'codeSplitting' are incompatible.")
			expect(diagnostics).toContain(
				"Type 'string' is not assignable to type 'boolean | CodeSplittingOptions'.",
			)
			expect(diagnostics).toContain('CodeSplittingOptions')
		} finally {
			workspace.destroy()
		}
		// Four real `tsc` invocations, each measured at about nine seconds for the
		// browser configuration. The budget carries slack over that because the cost
		// is contention, not work.
	}, 90_000)

	it('typechecks the Vue factories and their wrappers on each axis', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-vue-types-' })
		try {
			const blueprint = createBlueprint('faces', {
				src: ['core', 'browser'],
				app: ['core', 'browser'],
				journey: true,
				extensions: [{ surface: 'browser', name: 'vue', axes: ['src', 'app'] }],
			})
			stageRootConfig(blueprint, workspace, 'faces')
			for (const artifact of blueprintToConfigArtifacts(blueprint).flatMap((candidate) =>
				candidate.origin !== 'host' && candidate.path.includes('vite.vue.') ? [candidate] : [],
			)) {
				workspace.write(`faces/${artifact.path}`, artifact.content)
			}
			expect(checkTypes(workspace.ensure('faces'))).toBe('')
			const root = requireValue(workspace.read('faces/vite.config.ts'))
			expect(root).toContain("include: ['tests/src/vue/**/*.test.ts']")
			expect(root).toContain("include: ['tests/app/vue/**/*.test.ts']")
			expect(root).toContain("exclude: ['tests/app/vue/integration.test.ts']")
			workspace.write(
				'faces/vite.config.ts',
				root.replace("environmentBoundary('src/vue')", "environmentBoundary('src/unknown')"),
			)
			expect(checkTypes(workspace.ensure('faces'))).toContain('"src/unknown"')
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('typechecks journey variants and leaves an ordinary browser selection unchanged', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-journey-' })
		try {
			stageRootConfig(
				createBlueprint('sample', { app: ['browser'], journey: true }),
				workspace,
				'journey',
			)
			stageRootConfig(createBlueprint('sample', { app: ['browser'] }), workspace, 'ordinary')
			const root = requireValue(workspace.read('journey/vite.config.ts'))
			const journey = requireValue(root.match(/export function appJourney\([^]*?\n\}/u)?.[0])
			expect(journey).toContain('include: [`tests/app/${application}/integration.test.ts`]')
			expect(journey).toContain('enabled: true')
			expect(journey).toContain('ui: false,')
			expect(workspace.read('ordinary/vite.config.ts')).not.toContain('ui: false')
			const wrapper = requireValue(workspace.read('journey/configs/app/vite.journey.config.ts'))
			expect(wrapper).toContain("import type { JourneyVariant } from '@orkestrel/test'")
			expect(wrapper).toContain("{ name: 'desktop', width: 1280, height: 800 }")
			expect(wrapper).toContain("{ name: 'compact', width: 390, height: 844 }")
			expect(wrapper).toContain("import { buildCaptureWrapper } from '@orkestrel/capture/server'")
			expect(root).toContain('`journey:${variant.name}`')
			expect(root).not.toContain('provide:')
			expect(root).not.toContain('process.env.CAPTURE')
			expect(root).toContain("exclude: ['tests/app/browser/integration.test.ts']")
			expect(root).toContain('viewport: { width: variant.width, height: variant.height }')
			expect(root).toContain('exclude: []')
			expect(checkTypes(workspace.ensure('journey'))).toBe('')
			expect(checkTypes(workspace.ensure('ordinary'))).toBe('')
			expect(workspace.read('ordinary/vite.config.ts')).not.toContain('journey')
			expect(workspace.has('ordinary/configs/app/vite.journey.config.ts')).toBe(false)
			// The factory takes an override typed `UserConfig` after the mode and merges it
			// last, so the project's own include, exclusion, viewport, and instances
			// replace nothing the override does not name. The wrapper passes capture's
			// override there, so the typecheck reads that override against `UserConfig`.
			expect(journey).toContain(
				'\tvariant: JourneyVariant,\n\tmode?: string,\n\toverride?: UserConfig,\n): UserConfig {',
			)
			expect(journey).toContain('return mergeOverride(project, override)')
			expect(journey).not.toContain('return mergeOverride(project)\n')
			const call = 'appJourney(variant, mode, override)'
			expect(wrapper).toContain(call)
			workspace.write(
				'journey/configs/app/vite.journey.config.ts',
				wrapper.replace(
					call,
					'appJourney(variant, mode, { test: { ...override.test, retry: 1 } })',
				),
			)
			expect(checkTypes(workspace.ensure('journey'))).toBe('')
			workspace.write(
				'journey/configs/app/vite.journey.config.ts',
				wrapper.replace(call, 'appJourney(variant, mode, { unreachable: false })'),
			)
			expect(checkTypes(workspace.ensure('journey'))).toContain(
				"'unreachable' does not exist in type 'UserConfig'",
			)
			workspace.write(
				'journey/configs/app/vite.journey.config.ts',
				wrapper.replace('width: 1280', "width: 'wide'"),
			)
			expect(checkTypes(workspace.ensure('journey'))).toContain(
				"Type 'string' is not assignable to type 'number'",
			)
			// The factory's own option types reach the wrapper, so an owner list given as one path refuses.
			workspace.write(
				'journey/configs/app/vite.journey.config.ts',
				wrapper.replace("owners: ['pages:arrival']", "owners: 'pages:arrival'"),
			)
			expect(checkTypes(workspace.ensure('journey'))).toContain(
				"Type 'string' is not assignable to type 'readonly string[]'",
			)
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('prints no line past the vendored width the formatter could have broken', () => {
		// Three tabs print as six columns, so one control lands one column past
		// the width and another lands exactly on it. A further control is far past it
		// by a literal on a line of its own, which is the one excess the formatter leaves
		// and the real formatter confirms it leaves.
		expect(findWide(`\t\t\t${'a'.repeat(89)} = '_'`)).toHaveLength(1)
		expect(findWide(`\t\t\t${'a'.repeat(88)} = '_'`)).toStrictEqual([])
		expect(findWide(`\t\t\t\t'${'a'.repeat(120)}',`)).toStrictEqual([])

		const selections = buildSelections()
		expect(countEmitters(selections)).toStrictEqual(MODULE_EMITTERS)
		// The workspace name reaches the emitted declaration rewrite, so its width is
		// swept over every length the gate admits rather than at one sample: the
		// joined call fits up to a point this matrix crosses, and one name on either
		// side of that point is the only place the branch can be observed.
		const wide = [
			...selections.flatMap((blueprint) =>
				[...buildModules(blueprint)].flatMap(([path, content]) =>
					findWide(content).map((line) => `${path} ${line.trim()}`),
				),
			),
			...Array.from({ length: MAX_NAME_LENGTH }, (_, offset) => offset + 1).flatMap((length) =>
				[
					...buildModules(
						createBlueprint('a'.repeat(length), { src: ['core', 'server'], bin: ['main'] }),
					),
				].flatMap(([path, content]) =>
					findWide(content).map((line) => `${length} ${path} ${line.trim()}`),
				),
			),
		]
		expect(wide).toStrictEqual([])
	})
})

// The emitted `configs/browsers.ts` decides which Chromium a generated browser
// workspace launches, so it is loaded and driven rather than read. Every fixture
// below is a real directory of real executable files, and every answer comes back
// from a Node process that imported the emitted module.
describe('templates emitted browser resolver', () => {
	it('publishes every name the emitted root configuration is built on', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-resolver-names-',
		})
		try {
			const file = stageResolver(workspace)
			const [names, bundled] = driveModule(file, 'resolver', [
				'Object.keys(resolver)',
				'resolver.BUNDLED_BROWSERS_ROOT',
			])
			// A module namespace orders its keys by code unit, so the loaded surface is
			// compared as a multiset against the emission order the constant records.
			expect(names).toStrictEqual([...BROWSER_RESOLVER_EXPORTS].sort())
			// The control on the driver itself: a value this test never supplies comes
			// back from the loaded module, so an answer below is that module's and not
			// an echo of the expression that asked for it.
			expect(bundled).toBe('/opt/pw-browsers')
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('reads the Windows roots in order, and nothing off Windows', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-resolver-reads-',
		})
		try {
			const file = stageResolver(workspace)
			// A recording environment answers every key with absence, so the module probes no path and
			// the log is the order in which it read the environment.
			const [win32, linux, darwin] = driveModule(
				file,
				'resolver',
				['win32', 'linux', 'darwin'].map(
					(platform) =>
						`(() => { const reads = []; const environment = new Proxy({}, { get: (_target, key) => { reads.push(key); return undefined } }); resolver.resolveSystemBrowser(${JSON.stringify(platform)}, environment); return reads })()`,
				),
			)
			expect(win32).toStrictEqual([
				'LOCALAPPDATA',
				'PROGRAMFILES',
				'PROGRAMFILES(X86)',
				'HOMEDRIVE',
			])
			expect(linux).toStrictEqual([])
			expect(darwin).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('ranks an operator override above every browser it could discover', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-resolver-override-',
		})
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['chromium'])
			const pinned = join(browsers, 'chromium-1234/chrome-linux64/chrome')
			const alias = join(browsers, 'chromium')
			const [discovered, executable, endpoint, channel, ranked, empty] = driveModule(
				file,
				'resolver',
				[
					buildResolveCall(pinned, {}, browsers),
					buildResolveCall(pinned, { PLAYWRIGHT_EXECUTABLE_PATH: '/operator/chrome' }, browsers),
					buildResolveCall(
						pinned,
						{ PLAYWRIGHT_WS_ENDPOINT: 'ws://operator:9222/session' },
						browsers,
					),
					buildResolveCall(pinned, { PLAYWRIGHT_CHANNEL: 'msedge' }, browsers),
					buildResolveCall(
						pinned,
						{
							PLAYWRIGHT_EXECUTABLE_PATH: '/operator/chrome',
							PLAYWRIGHT_WS_ENDPOINT: 'ws://operator:9222/session',
							PLAYWRIGHT_CHANNEL: 'msedge',
						},
						browsers,
					),
					buildResolveCall(pinned, { PLAYWRIGHT_EXECUTABLE_PATH: '' }, browsers),
				],
			)

			// The control: with no override the same call discovers a real executable in
			// the fixture, so each override below outranks an answer that exists.
			expect(discovered).toStrictEqual({ launchOptions: { executablePath: alias } })
			// `/operator/chrome` is not on this host, which is the point: an override is
			// returned exactly as given rather than checked against the filesystem.
			expect(executable).toStrictEqual({ launchOptions: { executablePath: '/operator/chrome' } })
			expect(endpoint).toStrictEqual({
				connectOptions: { wsEndpoint: 'ws://operator:9222/session' },
			})
			expect(channel).toStrictEqual({ launchOptions: { channel: 'msedge' } })
			expect(ranked).toStrictEqual({ launchOptions: { executablePath: '/operator/chrome' } })
			// An empty value is absence rather than an override, so discovery answers.
			expect(empty).toStrictEqual({ launchOptions: { executablePath: alias } })
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('merges classic scrollbars into executable and channel overrides', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-scrollbars-' })
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['chromium'])
			const [executable, channel, empty, unknown] = driveModule(file, 'resolver', [
				buildResolveCall(
					undefined,
					{
						PLAYWRIGHT_EXECUTABLE_PATH: '/operator/chrome',
						PLAYWRIGHT_CHANNEL: 'msedge',
						PLAYWRIGHT_SCROLLBARS: 'classic',
					},
					browsers,
				),
				buildResolveCall(
					undefined,
					{
						PLAYWRIGHT_CHANNEL: 'msedge',
						PLAYWRIGHT_SCROLLBARS: 'classic',
						PLAYWRIGHT_WS_ENDPOINT: '',
					},
					browsers,
				),
				buildResolveCall(
					undefined,
					{
						PLAYWRIGHT_CHANNEL: 'msedge',
						PLAYWRIGHT_SCROLLBARS: '',
					},
					browsers,
				),
				buildResolveCall(undefined, { PLAYWRIGHT_CHANNEL: 'unknown' }, browsers),
			])
			expect(executable).toStrictEqual({
				launchOptions: {
					executablePath: '/operator/chrome',
					ignoreDefaultArgs: ['--hide-scrollbars'],
				},
			})
			expect(channel).toStrictEqual({
				launchOptions: { channel: 'msedge', ignoreDefaultArgs: ['--hide-scrollbars'] },
			})
			expect(empty).toStrictEqual({ launchOptions: { channel: 'msedge' } })
			expect(unknown).toStrictEqual({ launchOptions: { channel: 'unknown' } })
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('merges classic scrollbars into pinned, managed, and bundled launches', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-scrollbars-' })
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['chromium-1234/chrome-linux64/chrome'])
			const pinned = join(browsers, 'chromium-1234/chrome-linux64/chrome')
			const missing = join(browsers, 'chromium-9999/chrome-linux64/chrome')
			const [installed, managed, bundled, plain] = driveModule(file, 'resolver', [
				buildResolveCall(pinned, { PLAYWRIGHT_SCROLLBARS: 'classic' }, browsers),
				buildResolveCall(missing, { PLAYWRIGHT_SCROLLBARS: 'classic' }, browsers),
				buildResolveCall(undefined, { PLAYWRIGHT_SCROLLBARS: 'classic' }, browsers),
				buildResolveCall(pinned, {}, browsers),
			])
			expect(installed).toStrictEqual({
				launchOptions: { executablePath: pinned, ignoreDefaultArgs: ['--hide-scrollbars'] },
			})
			expect(managed).toStrictEqual({
				launchOptions: { executablePath: pinned, ignoreDefaultArgs: ['--hide-scrollbars'] },
			})
			expect(bundled).toStrictEqual({
				launchOptions: { executablePath: pinned, ignoreDefaultArgs: ['--hide-scrollbars'] },
			})
			expect(plain).toStrictEqual({ launchOptions: { executablePath: pinned } })
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('merges classic scrollbars into discovered and fallback system channels', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-scrollbars-' })
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['Google/Chrome/Application/chrome.exe'])
			const bare = workspace.ensure('bare')
			const environment = { LOCALAPPDATA: browsers, PLAYWRIGHT_SCROLLBARS: 'classic' }
			const [system, fallback, plain, defaulted] = driveModule(file, 'resolver', [
				`resolver.resolveBrowser(undefined, 'win32', ${JSON.stringify(environment)}, ${JSON.stringify(bare)})`,
				`resolver.resolveBrowser(undefined, 'freebsd', { PLAYWRIGHT_SCROLLBARS: 'classic' }, ${JSON.stringify(bare)})`,
				`resolver.resolveBrowser(undefined, 'win32', { LOCALAPPDATA: ${JSON.stringify(browsers)} }, ${JSON.stringify(bare)})`,
				`resolver.resolveBrowser(undefined, 'freebsd', {}, ${JSON.stringify(bare)})`,
			])
			expect(system).toStrictEqual({
				launchOptions: { channel: 'chrome', ignoreDefaultArgs: ['--hide-scrollbars'] },
			})
			expect(fallback).toStrictEqual({
				launchOptions: { channel: 'chrome', ignoreDefaultArgs: ['--hide-scrollbars'] },
			})
			expect(plain).toStrictEqual({ launchOptions: { channel: 'chrome' } })
			expect(defaulted).toStrictEqual({ launchOptions: { channel: 'chrome' } })
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('refuses classic scrollbars with an endpoint even when an executable outranks it', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-scrollbars-' })
		try {
			const file = stageResolver(workspace)
			for (const executable of [undefined, '/operator/chrome']) {
				expect(() =>
					driveModule(file, 'resolver', [
						buildResolveCall(
							undefined,
							{
								...(executable === undefined ? {} : { PLAYWRIGHT_EXECUTABLE_PATH: executable }),
								PLAYWRIGHT_WS_ENDPOINT: 'ws://operator:9222/session',
								PLAYWRIGHT_SCROLLBARS: 'classic',
							},
							workspace.path,
						),
					]),
				).toThrow('PLAYWRIGHT_SCROLLBARS=classic cannot be used with PLAYWRIGHT_WS_ENDPOINT')
			}
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('refuses unsupported scrollbar values', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-scrollbars-' })
		try {
			const file = stageResolver(workspace)
			for (const scrollbars of ['overlay', 'Classic', ' classic ', 'true']) {
				expect(() =>
					driveModule(file, 'resolver', [
						buildResolveCall(
							undefined,
							{
								PLAYWRIGHT_CHANNEL: 'chrome',
								PLAYWRIGHT_SCROLLBARS: scrollbars,
							},
							workspace.path,
						),
					]),
				).toThrow('PLAYWRIGHT_SCROLLBARS must be classic or empty')
			}
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('publishes the software adapter flags as a frozen list', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-adapter-' })
		try {
			const file = stageResolver(workspace)
			const [flags, frozen] = driveModule(file, 'resolver', [
				'resolver.SOFTWARE_ADAPTER_FLAGS',
				'Object.isFrozen(resolver.SOFTWARE_ADAPTER_FLAGS)',
			])
			expect(flags).toStrictEqual(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'])
			expect(frozen).toBe(true)
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('merges the software adapter into executable and channel overrides', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-adapter-' })
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['chromium'])
			const [executable, channel, empty] = driveModule(file, 'resolver', [
				buildResolveCall(
					undefined,
					{
						PLAYWRIGHT_EXECUTABLE_PATH: '/operator/chrome',
						PLAYWRIGHT_CHANNEL: 'msedge',
						PLAYWRIGHT_ADAPTER: 'software',
					},
					browsers,
				),
				buildResolveCall(
					undefined,
					{
						PLAYWRIGHT_CHANNEL: 'msedge',
						PLAYWRIGHT_ADAPTER: 'software',
						PLAYWRIGHT_WS_ENDPOINT: '',
					},
					browsers,
				),
				buildResolveCall(
					undefined,
					{ PLAYWRIGHT_CHANNEL: 'msedge', PLAYWRIGHT_ADAPTER: '' },
					browsers,
				),
			])
			const args = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']
			expect(executable).toStrictEqual({
				launchOptions: { executablePath: '/operator/chrome', args },
			})
			expect(channel).toStrictEqual({ launchOptions: { channel: 'msedge', args } })
			expect(empty).toStrictEqual({ launchOptions: { channel: 'msedge' } })
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('merges the software adapter into pinned, managed, and bundled launches', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-adapter-' })
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['chromium-1234/chrome-linux64/chrome'])
			const pinned = join(browsers, 'chromium-1234/chrome-linux64/chrome')
			const missing = join(browsers, 'chromium-9999/chrome-linux64/chrome')
			const [installed, managed, bundled, plain] = driveModule(file, 'resolver', [
				buildResolveCall(pinned, { PLAYWRIGHT_ADAPTER: 'software' }, browsers),
				buildResolveCall(missing, { PLAYWRIGHT_ADAPTER: 'software' }, browsers),
				buildResolveCall(undefined, { PLAYWRIGHT_ADAPTER: 'software' }, browsers),
				buildResolveCall(pinned, {}, browsers),
			])
			const args = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']
			expect(installed).toStrictEqual({ launchOptions: { executablePath: pinned, args } })
			expect(managed).toStrictEqual({ launchOptions: { executablePath: pinned, args } })
			expect(bundled).toStrictEqual({ launchOptions: { executablePath: pinned, args } })
			expect(plain).toStrictEqual({ launchOptions: { executablePath: pinned } })
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('merges the software adapter into discovered and fallback system channels', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-adapter-' })
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['Google/Chrome/Application/chrome.exe'])
			const bare = workspace.ensure('bare')
			const environment = { LOCALAPPDATA: browsers, PLAYWRIGHT_ADAPTER: 'software' }
			const [system, fallback] = driveModule(file, 'resolver', [
				`resolver.resolveBrowser(undefined, 'win32', ${JSON.stringify(environment)}, ${JSON.stringify(bare)})`,
				`resolver.resolveBrowser(undefined, 'freebsd', { PLAYWRIGHT_ADAPTER: 'software' }, ${JSON.stringify(bare)})`,
			])
			const args = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']
			expect(system).toStrictEqual({ launchOptions: { channel: 'chrome', args } })
			expect(fallback).toStrictEqual({ launchOptions: { channel: 'chrome', args } })
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('keeps classic scrollbars beside the software adapter in one launch', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-adapter-' })
		try {
			const file = stageResolver(workspace)
			const [launch] = driveModule(file, 'resolver', [
				buildResolveCall(
					undefined,
					{
						PLAYWRIGHT_CHANNEL: 'msedge',
						PLAYWRIGHT_SCROLLBARS: 'classic',
						PLAYWRIGHT_ADAPTER: 'software',
					},
					workspace.path,
				),
			])
			expect(launch).toStrictEqual({
				launchOptions: {
					channel: 'msedge',
					ignoreDefaultArgs: ['--hide-scrollbars'],
					args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'],
				},
			})
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('refuses the software adapter with an endpoint even when an executable outranks it', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-adapter-' })
		try {
			const file = stageResolver(workspace)
			for (const executable of [undefined, '/operator/chrome']) {
				expect(() =>
					driveModule(file, 'resolver', [
						buildResolveCall(
							undefined,
							{
								...(executable === undefined ? {} : { PLAYWRIGHT_EXECUTABLE_PATH: executable }),
								PLAYWRIGHT_WS_ENDPOINT: 'ws://operator:9222/session',
								PLAYWRIGHT_ADAPTER: 'software',
							},
							workspace.path,
						),
					]),
				).toThrow('PLAYWRIGHT_ADAPTER=software cannot be used with PLAYWRIGHT_WS_ENDPOINT')
			}
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('refuses unsupported adapter values', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-adapter-' })
		try {
			const file = stageResolver(workspace)
			for (const adapter of ['hardware', 'Software', ' software ', 'true']) {
				expect(() =>
					driveModule(file, 'resolver', [
						buildResolveCall(
							undefined,
							{ PLAYWRIGHT_CHANNEL: 'chrome', PLAYWRIGHT_ADAPTER: adapter },
							workspace.path,
						),
					]),
				).toThrow('PLAYWRIGHT_ADAPTER must be software or empty')
			}
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('reads a pinned-revision miss as a fallthrough rather than as absence', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-resolver-managed-',
		})
		try {
			const file = stageResolver(workspace)
			// `chromium-999` sorts above `chromium-1194` by name and below it by
			// revision, so the entry the sweep picks says which order ran.
			const browsers = buildBrowsersRoot(workspace, [
				'chromium',
				'chromium-1194/chrome-linux64/chrome',
				'chromium-999/chrome-linux/chrome',
			])
			const pinned = join(browsers, 'chromium-1234/chrome-linux64/chrome')
			const alias = join(browsers, 'chromium')
			const highest = join(browsers, 'chromium-1194/chrome-linux64/chrome')
			const lowest = join(browsers, 'chromium-999/chrome-linux/chrome')
			const call = `resolver.resolveManagedBrowser(${JSON.stringify(pinned)})`

			const [aliased, missing, directory] = driveModule(file, 'resolver', [
				call,
				`resolver.isBrowserExecutable(${JSON.stringify(pinned)})`,
				`resolver.isBrowserExecutable(${JSON.stringify(browsers)})`,
			])
			expect(missing).toBe(false)
			// The executable check answers on shape, not on the permission bit alone: a
			// directory is never a browser, on any host.
			expect(directory).toBe(false)
			expect(aliased).toBe(alias)

			workspace.remove('browsers/chromium')
			const [byRevision] = driveModule(file, 'resolver', [call])
			expect(byRevision).toBe(highest)

			workspace.remove('browsers/chromium-1194')
			const [remaining] = driveModule(file, 'resolver', [call])
			expect(remaining).toBe(lowest)

			// The control the ladder needs: with nothing installed the same call reports
			// absence, so each answer above is a resolution rather than a constant.
			workspace.remove('browsers/chromium-999')
			const [absent] = driveModule(file, 'resolver', [call])
			expect(absent).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('names the full executable for pinned and discovered managed revisions', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-resolver-pinned-',
		})
		try {
			const file = stageResolver(workspace)
			const browsers = buildBrowsersRoot(workspace, ['chromium-1234/chrome-linux64/chrome'])
			const pinned = join(browsers, 'chromium-1234/chrome-linux64/chrome')
			const missing = join(browsers, 'chromium-9999/chrome-linux64/chrome')
			const bare = workspace.ensure('bare')
			const [installed, discovered, bundled, channel] = driveModule(file, 'resolver', [
				buildResolveCall(pinned, {}, browsers),
				buildResolveCall(missing, {}, browsers),
				buildResolveCall(undefined, {}, browsers),
				buildResolveCall(undefined, {}, bare),
			])

			expect(installed).toStrictEqual({ launchOptions: { executablePath: pinned } })
			expect(discovered).toStrictEqual({ launchOptions: { executablePath: pinned } })
			expect(bundled).toStrictEqual({ launchOptions: { executablePath: pinned } })
			// With nothing to find the resolver names a channel. Which channel it names
			// is a property of this host, so the assertion is the set it comes from.
			expect([
				{ launchOptions: { channel: 'chrome' } },
				{ launchOptions: { channel: 'msedge' } },
			]).toContainEqual(channel)
		} finally {
			workspace.destroy()
		}
	}, 20_000)
})

describe('templates emitted distribution classifier', () => {
	it('resolves file URL sources beside relative own sources', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-map-url-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {})
			workspace.write('installed/dist/src/server/index.js', 'export const server = 1\n')
			workspace.write(
				'installed/dist/src/server/index.js.map',
				JSON.stringify({
					version: 3,
					sources: [
						'../../../src/server/index.ts',
						pathToFileURL(join(installed, 'src/core/errors.ts')).href,
					],
				}),
			)
			expect(
				driveModule(file, 'scan', [
					`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
				]),
			).toEqual([['dist/src/server/index.js.map: src/core/errors.ts']])
		} finally {
			workspace.destroy()
		}
	})

	// A relative server import in a `src/bin` module bundles the server class into
	// `dist/bin/reporter.js`, so the scan reads that face and names the copied server source; the
	// control map lists the module alone. An output outside every named face stays unread.
	it('reads the bin face and reports a server source copied into a module', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-map-bin-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {})
			workspace.write('installed/dist/bin/reporter.js', 'export const reporter = 1\n')
			workspace.write(
				'installed/dist/bin/reporter.js.map',
				JSON.stringify({
					version: 3,
					sources: ['../../src/bin/reporter.ts', '../../src/server/index.ts'],
				}),
			)
			const faces = [
				`scan.readDistributionFace(${JSON.stringify(installed)}, ${JSON.stringify(join(installed, 'dist/bin/reporter.js'))})`,
				`scan.readDistributionFace(${JSON.stringify(installed)}, ${JSON.stringify(join(installed, 'dist/other/x.js'))})`,
				`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
			]
			expect(driveModule(file, 'scan', faces)).toEqual([
				'bin',
				undefined,
				['dist/bin/reporter.js.map: src/server/index.ts'],
			])
			workspace.write(
				'installed/dist/bin/reporter.js.map',
				JSON.stringify({ version: 3, sources: ['../../src/bin/reporter.ts'] }),
			)
			expect(
				driveModule(file, 'scan', [
					`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
				]),
			).toEqual([[]])
		} finally {
			workspace.destroy()
		}
	})

	it('resolves file URL sourceRoot and backslash sources at the map location', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-map-root-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {})
			workspace.write('installed/dist/src/server/index.js', 'export const server = 1\n')
			for (const root of [pathToFileURL(join(installed, 'src') + '/').href, '..\\..\\..\\src']) {
				workspace.write(
					'installed/dist/src/server/index.js.map',
					JSON.stringify({
						version: 3,
						sourceRoot: root,
						sources: ['server/index.ts', 'core/errors.ts'],
					}),
				)
				expect(
					driveModule(file, 'scan', [
						`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
					]),
				).toEqual([['dist/src/server/index.js.map: src/core/errors.ts']])
			}
			workspace.write(
				'installed/dist/src/server/index.js.map',
				JSON.stringify({
					version: 3,
					sources: ['..\\..\\..\\src\\server\\index.ts', '..\\..\\..\\src\\core\\errors.ts'],
				}),
			)
			expect(
				driveModule(file, 'scan', [
					`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
				]),
			).toEqual([['dist/src/server/index.js.map: src/core/errors.ts']])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an unmapped output beside an unrelated map in the same face', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-map-own-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {
				'dist/src/server/index.js': 'export class CoreCopy {}\n',
				'dist/src/server/index.cjs': 'exports.server = 1\n',
				'dist/src/server/index.cjs.map': JSON.stringify({
					version: 3,
					sources: ['../../../src/server/index.ts'],
				}),
			})
			expect(() =>
				driveModule(file, 'scan', [
					`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
				]),
			).toThrow('Unreadable source maps')
		} finally {
			workspace.destroy()
		}
	})

	it('inspects inline maps even beside an unrelated external map', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-map-inline-' })
		try {
			const file = writeDistributionHarness(workspace)
			const map = JSON.stringify({
				version: 3,
				sources: ['../../../src/server/index.ts', '../../../src/core/errors.ts'],
			})
			const installed = writeDistributionFixture(workspace, {
				'dist/src/server/index.cjs.map': JSON.stringify({
					version: 3,
					sources: ['../../../src/server/index.ts'],
				}),
			})
			for (const reference of [
				`data:application/json;base64,${Buffer.from(map).toString('base64')}`,
				`data:application/json;charset=utf-8,${encodeURIComponent(map)}`,
			]) {
				workspace.write(
					'installed/dist/src/server/index.js',
					`export class CoreCopy {}\n//# sourceMappingURL=${reference}\n`,
				)
				expect(
					driveModule(file, 'scan', [
						`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
					]),
				).toEqual([['dist/src/server/index.js: src/core/errors.ts']])
			}
			workspace.remove('installed/dist/src/server/index.cjs.map')
			expect(
				driveModule(file, 'scan', [
					`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
				]),
			).toEqual([['dist/src/server/index.js: src/core/errors.ts']])
		} finally {
			workspace.destroy()
		}
	})

	it('follows external map comments relative to the output and sources relative to the map', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-map-reference-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {
				'maps/renamed.json': JSON.stringify({
					version: 3,
					sourceRoot: '../src',
					sources: ['server/index.ts', 'core/errors.ts'],
				}),
				'dist/src/server/index.js.map': JSON.stringify({
					version: 3,
					sources: ['../../../src/server/index.ts'],
				}),
			})
			for (const reference of [
				'../../../maps/renamed.json',
				'..\\..\\..\\maps\\renamed.json',
				pathToFileURL(join(installed, 'maps/renamed.json')).href,
			]) {
				workspace.write(
					'installed/dist/src/server/index.js',
					`export const server = 1\n/*# sourceMappingURL=${reference} */\n`,
				)
				expect(
					driveModule(file, 'scan', [
						`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
					]),
				).toEqual([['maps/renamed.json: src/core/errors.ts']])
			}
			for (const reference of [
				'missing.map',
				'https://example.invalid/server.map',
				'data:application/json;base64,e30=',
				'data:application/json,%7B',
			]) {
				workspace.write(
					'installed/dist/src/server/index.js',
					`export const server = 1\n//# sourceMappingURL=${reference}\n`,
				)
				expect(() =>
					driveModule(file, 'scan', [
						`scan.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
					]),
				).toThrow('Unreadable source maps')
			}
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reports sibling sources in every JavaScript map format and refuses unreadable populations', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-map-scan-' })
		try {
			const file = writeDistributionHarness(workspace)
			for (const extension of ['js', 'cjs', 'mjs']) {
				const path = `dist/src/server/index.${extension}.map`
				const installed = writeDistributionFixture(workspace, {
					[`dist/src/server/index.${extension}`]: 'export {}\n',
					[path]: JSON.stringify({
						version: 3,
						sources: ['../../../src/server/index.ts', '../../../src/core/errors.ts'],
					}),
					'dist/src/server/ignored.css.map': '{',
				})
				const [copied] = driveModule(file, 'classifier', [
					`classifier.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
				])
				expect(copied).toEqual([`${path}: src/core/errors.ts`])
				workspace.write(
					`installed/${path}`,
					JSON.stringify({ version: 3, sourceRoot: '../../../src', sources: ['server/index.ts'] }),
				)
				expect(
					driveModule(file, 'classifier', [
						buildDistributionObservation(installed, workspace.path, 'JavaScript sources'),
					]),
				).toEqual([{ actual: [], expected: [] }])
				workspace.write(`installed/${path}`, JSON.stringify({ version: 3, sources: ['vendor.ts'] }))
				expect(
					driveModule(file, 'classifier', [
						`classifier.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
					]),
				).toEqual([[`${path}: unreadable source map (no src/server/ source)`]])
				workspace.write(`installed/${path}`, '{')
				expect(
					driveModule(file, 'classifier', [
						`classifier.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
					]),
				).toEqual([[`${path}: unreadable source map`]])
				workspace.remove(`installed/${path}`)
				workspace.remove(`installed/dist/src/server/index.${extension}`)
			}
			const installed = join(workspace.path, 'installed')
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'JavaScript sources'),
				]),
			).toEqual([{ actual: [], expected: [] }])
			workspace.write('installed/dist/bin/main.js', 'console.log("control")\n')
			expect(() =>
				driveModule(file, 'classifier', [
					`classifier.scanDistributionSourceMaps(${JSON.stringify(installed)})`,
				]),
			).toThrow('Unreadable source maps')
			workspace.write(
				'installed/dist/bin/main.js.map',
				JSON.stringify({ sources: ['../../src/bin/main.ts'] }),
			)
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'JavaScript sources'),
				]),
			).toEqual([{ actual: [], expected: [] }])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reports unexported declaration copies and refuses a roll-up missing source exports', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-declaration-scan-',
		})
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {
				'dist/src/core/index.d.ts': 'export declare class Control {}\n',
				'dist/src/core/index.d.cts': 'export declare class Control {}\n',
				'dist/src/server/index.d.ts': 'declare class Control {}\nexport declare class Server {}\n',
			})
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toEqual([{ actual: ['Control: core, server'], expected: [] }])
			workspace.write(
				'installed/dist/src/server/index.d.ts',
				"import { Control } from 'distribution-control'\nexport declare class Server {}\n",
			)
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toEqual([{ actual: [], expected: [] }])
			workspace.write('installed/dist/src/core/index.d.ts', 'export {}\n')
			workspace.write('installed/dist/src/core/index.d.cts', 'export {}\n')
			expect(() =>
				driveModule(file, 'classifier', [
					`classifier.scanDistributionDeclarations(${JSON.stringify(installed)})`,
				]),
			).toThrow('The core source entry exports names but its declaration roll-up declares none')
			workspace.remove('installed/dist/src/server/index.d.ts')
			expect(() =>
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toThrow('The core source entry exports names but its declaration roll-up declares none')
			workspace.write('installed/dist/src/core/index.d.ts', 'export declare class Control {}\n')
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toEqual([{ actual: [], expected: [] }])
			workspace.write('installed/dist/src/core/index.d.ts', 'export declare class {\n')
			expect(() =>
				driveModule(file, 'classifier', [
					`classifier.scanDistributionDeclarations(${JSON.stringify(installed)})`,
				]),
			).toThrow('Unreadable declarations')
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('passes the maps check when no built face holds code and explains the empty population', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-empty-maps-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {
				'dist/src/core/index.js': '// Empty publication.\nexport {}\n',
				'dist/src/core/index.cjs': '\n',
			})
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'JavaScript sources'),
				]),
			).toEqual([{ actual: [], expected: [] }])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('refuses a built face holding code without a source map in the maps check', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-missing-maps-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {
				'dist/src/server/index.js': 'export const control = 1\n',
			})
			expect(() =>
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'JavaScript sources'),
				]),
			).toThrow('Unreadable source maps')
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('passes the declarations check when the source entry exports no names and explains the empty population', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-empty-names-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {
				'dist/src/core/index.d.ts': 'export {}\n',
				'dist/src/core/index.d.cts': 'export {}\n',
			})
			workspace.write('src/core/index.ts', "export * from './helpers.js'\n")
			workspace.write('src/core/helpers.ts', 'const internal = 1\nexport {}\n')
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toEqual([{ actual: [], expected: [] }])
			workspace.remove('installed/dist/src/core/index.d.ts')
			workspace.remove('installed/dist/src/core/index.d.cts')
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toEqual([{ actual: [], expected: [] }])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('refuses source exports without declaration names in the declarations check', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-missing-names-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {
				'dist/src/core/index.d.ts': 'export {}\n',
			})
			workspace.write('src/core/index.ts', "export * from './helpers.js'\n")
			workspace.write('src/core/helpers.ts', 'export interface Control {}\n')
			expect(() =>
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toThrow('The core source entry exports names but its declaration roll-up declares none')
			workspace.remove('installed/dist/src/core/index.d.ts')
			expect(() =>
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'declares each installed name'),
				]),
			).toThrow('The core source entry exports names but its declaration roll-up declares none')
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reads source export presence through empty barrels, cycles, aliases, and type declarations', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-source-exports-' })
		try {
			const file = writeDistributionHarness(workspace)
			const entry = workspace.write('entry.ts', "export * from './helpers.js'\n")
			workspace.write('helpers.ts', "export * from './entry.js'\n")
			expect(
				driveModule(file, 'classifier', [
					`classifier.matchesDistributionSourceExports(${JSON.stringify(entry)})`,
				]),
			).toEqual([false])
			for (const content of [
				'export interface Control {}\n',
				'const internal = 1\nexport { internal as control }\n',
				"export * as controls from './entry.js'\n",
			]) {
				workspace.write('helpers.ts', content)
				expect(
					driveModule(file, 'classifier', [
						`classifier.matchesDistributionSourceExports(${JSON.stringify(entry)})`,
					]),
				).toEqual([true])
			}
			for (const content of [
				'export default 1\n',
				'const internal = 1\nexport { internal as default }\n',
			]) {
				const leaf = workspace.write('helpers.ts', content)
				expect(
					driveModule(file, 'classifier', [
						`classifier.matchesDistributionSourceExports(${JSON.stringify(entry)})`,
						`classifier.matchesDistributionSourceExports(${JSON.stringify(leaf)})`,
					]),
				).toEqual([false, true])
			}
			workspace.write('helpers.ts', 'export class {\n')
			expect(() =>
				driveModule(file, 'classifier', [
					`classifier.matchesDistributionSourceExports(${JSON.stringify(entry)})`,
				]),
			).toThrow('Unreadable source exports')
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reports npm manifest normalization and accepts blueprint bin output without touching installed bytes', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-manifest-fix-' })
		try {
			const file = writeDistributionHarness(workspace)
			const installed = writeDistributionFixture(workspace, {})
			const manifest = {
				name: 'distribution-control',
				version: '1.0.0',
				bin: { control: './dist/bin/main.js' },
			}
			const text = JSON.stringify(manifest)
			workspace.write('installed/package.json', text)
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'installed manifest fixed'),
				]),
			).toEqual([{ actual: ['bin'], expected: [] }])
			expect(workspace.read('installed/package.json')).toBe(text)
			const blueprint = blueprintToManifest(
				createBlueprint('widget', { src: ['core', 'server'], bin: ['main'] }),
			)
			const generated: unknown = JSON.parse(blueprint)
			expect(generated).toHaveProperty('bin', { widget: 'dist/bin/main.js' })
			workspace.write('installed/package.json', blueprint)
			expect(
				driveModule(file, 'classifier', [
					buildDistributionObservation(installed, workspace.path, 'installed manifest fixed'),
				]),
			).toEqual([{ actual: [], expected: [] }])
			expect(workspace.names().filter((name) => name.startsWith('manifest-'))).toEqual([])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('drives the emitted suite lifecycle against real scratch directories', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-suite-lifecycle-',
		})
		try {
			writeDistributionHarness(workspace)
			const file = workspace.write('tests/lifecycle.test.ts', DISTRIBUTION_LIFECYCLE_TEXT)
			expect(driveModule(file, 'proof', ['Object.keys(proof)'], true)).toEqual([[]])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('exports every classifier the emitted-module drives require', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-classifier-surface-',
		})
		try {
			const [names] = driveModule(writeDistributionHarness(workspace), 'classifier', [
				'Object.keys(classifier)',
			])
			expect(names).toEqual(expect.arrayContaining([...CLASSIFIER_DECLARATIONS]))
		} finally {
			workspace.destroy()
		}
	})

	it('keeps proof registration thin and imports only its frozen harness surface', () => {
		for (const browser of [false, true]) {
			const artifacts = blueprintToTestArtifacts(
				createBlueprint('proof', { src: browser ? ['browser'] : ['core'] }),
			)
			const proof = requireValue(
				artifacts.find(({ path }) => path === 'tests/distribution.test.ts'),
			)
			const parsed = parseSync('distribution.test.ts', proof.content)
			expect(parsed.errors).toEqual([])
			expect(parsed.program.body.map((statement) => statement.type)).toEqual([
				'ImportDeclaration',
				'ImportDeclaration',
				'VariableDeclaration',
				'ExpressionStatement',
			])
			const imported = parsed.program.body.flatMap((statement) =>
				statement.type === 'ImportDeclaration' &&
				statement.source.value === './setupDistribution.js'
					? statement.specifiers.map((specifier) => specifier.local.name)
					: [],
			)
			expect(imported).toEqual(
				browser
					? ['buildDistributionCases', 'checkDistributionBrowser', 'createDistributionSuite']
					: ['buildDistributionCases', 'createDistributionSuite'],
			)
			expect(proof.content).toContain(
				"it.for(cases)('proves the package %s', async ([, row], context) => {",
			)
			expect(proof.content).toContain(
				'expect(observation.actual).toStrictEqual(observation.expected)',
			)
		}
	})

	it('imports only the toolchain declared by each distribution selection', () => {
		for (const browser of [false, true]) {
			const artifacts = blueprintToTestArtifacts(
				createBlueprint('proof', { src: browser ? ['browser'] : ['core'] }),
			)
			const module = requireValue(
				artifacts.find(({ path }) => path === 'tests/setupDistribution.ts'),
			)
			const parsed = parseSync('setupDistribution.ts', module.content)
			expect(parsed.errors).toEqual([])
			const specifiers = parsed.program.body.flatMap((statement) =>
				statement.type === 'ImportDeclaration' ? [statement.source.value] : [],
			)
			expect(specifiers.filter((specifier) => !specifier.startsWith('node:')).sort()).toEqual(
				browser
					? [
							'../configs/browsers.js',
							'@orkestrel/contract',
							'@vitest/browser-playwright',
							'playwright',
							'playwright',
							'vite',
							'vite',
							'vitest',
						].sort()
					: ['@orkestrel/contract', 'vite', 'vitest'],
			)
			expect(module.content).not.toMatch(/\b(?:describe|it|expect)\s*\(/u)
		}
	})

	// The harness binds port 0 on the loopback address, so no port can be taken in advance and a
	// listen refusal is unreachable without replacing `node:net`; the proof here reads the emitted
	// form, and the format and lint sweeps over `MODULE_EMITTERS` read the emitted browser module.
	it('imports once from node:events in the browser harness alone and awaits listening through it', () => {
		for (const browser of [false, true]) {
			const artifacts = blueprintToTestArtifacts(
				createBlueprint('proof', { src: browser ? ['browser'] : ['core'] }),
			)
			const module = requireValue(
				artifacts.find(({ path }) => path === 'tests/setupDistribution.ts'),
			)
			const parsed = parseSync('setupDistribution.ts', module.content)
			expect(parsed.errors).toEqual([])
			const imports = parsed.program.body.flatMap((statement) =>
				statement.type === 'ImportDeclaration'
					? [
							[
								statement.source.value,
								statement.specifiers.map((specifier) => specifier.local.name),
							] as const,
						]
					: [],
			)
			const nodeSources = imports
				.map(([source]) => source)
				.filter((source) => source.startsWith('node:'))
			expect(nodeSources).toStrictEqual(nodeSources.toSorted())
			expect(imports.filter(([source]) => source === 'node:events')).toStrictEqual(
				browser ? [['node:events', ['once']]] : [],
			)
			expect(module.content.includes("await once(server, 'listening')")).toBe(browser)
			expect(module.content).not.toContain('(settle)')
		}
	})

	it('emits each distribution proof byte for byte from the newest frozen release', () => {
		const [, proofs] = requireValue(
			Object.entries(DISTRIBUTION_PROOF_TEXTS)
				.sort(([left], [right]) => left.localeCompare(right, undefined, { numeric: true }))
				.at(-1),
		)
		for (const [variant, text] of Object.entries(proofs)) {
			const artifacts = blueprintToTestArtifacts(
				createBlueprint('proof', { src: variant === 'browser' ? ['browser'] : ['core'] }),
			)
			const proof = requireValue(
				artifacts.find(({ path }) => path === 'tests/distribution.test.ts'),
			)
			expect(proof.content).toBe(text)
		}
	})

	it.each(Object.entries(DISTRIBUTION_PROOF_TEXTS['0.0.104']))(
		'typechecks and imports the frozen 0.0.104 %s proof against the current harness',
		(variant, text) => {
			const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-frozen-proof-' })
			try {
				writeDistributionHarness(workspace, variant === 'browser')
				const file = workspace.write('tests/distribution.test.ts', text)
				workspace.write(
					'tsconfig.json',
					JSON.stringify({
						compilerOptions: {
							module: 'nodenext',
							target: 'esnext',
							strict: true,
							noEmit: true,
							skipLibCheck: true,
							types: ['node', 'vite/client'],
						},
						files: ['tests/distribution.test.ts'],
					}),
				)
				expect(checkTypes(workspace.path)).toBe('')
				expect(driveModule(file, 'proof', ['Object.keys(proof)'], true)).toEqual([[]])
			} finally {
				workspace.destroy()
			}
		},
		60_000,
	)

	// Every shape here is legal in an exports map, and each one the classifier fails
	// to read is a subpath published without measurement: the walkers answer nothing
	// for it, the proof files it as excluded, and the totality assertion stays green
	// because the subpath is accounted for.
	it('reads a fallback list, a declaration under require, and an extensionless module', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-classifier-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/x.d.ts', 'export const value: number\n')
			workspace.write('installed/x.d.cts', 'export const value: number\n')
			const cases: ReadonlyArray<readonly [call: string, answer: unknown]> = [
				...CLASSIFIER_CASES,
				[
					`classifier.readDistributionDeclaration({ import: { types: ['./x.d.ts'], default: './x.js' } }, ${JSON.stringify(installed)})`,
					{ module: './x.d.ts', commonjs: undefined, browser: './x.d.ts' },
				],
				[
					`classifier.readDistributionDeclaration({ require: { types: './x.d.cts', default: './x.cjs' } }, ${JSON.stringify(installed)})`,
					{ module: undefined, commonjs: './x.d.cts', browser: undefined },
				],
				[
					`classifier.readDistributionDeclaration({ import: { types: './x.d.ts' }, require: { types: './x.d.cts' } }, ${JSON.stringify(installed)})`,
					{ module: './x.d.ts', commonjs: './x.d.cts', browser: './x.d.ts' },
				],
				[
					`classifier.readDistributionDeclaration({ import: './missing.js', default: './missing.js' }, ${JSON.stringify(installed)})`,
					{ module: undefined, commonjs: undefined, browser: undefined },
				],
			]
			const answers = driveModule(
				classifier,
				'classifier',
				cases.map(([call]) => call),
			)

			expect(answers).toStrictEqual(cases.map(([, answer]) => answer))
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('declares the required peers in the consumer manifest, as a host carries them', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-peers-' })
		try {
			const classifier = writeDistributionHarness(workspace)
			workspace.write('bare/package.json', JSON.stringify({ name: 'bare' }))
			workspace.write(
				'peered/package.json',
				JSON.stringify({
					name: 'peered',
					peerDependencies: { vite: '^8.3.5', vitest: '>=4.1.12 <5', playwright: '^1', odd: 3 },
					peerDependenciesMeta: { playwright: { optional: true }, vite: { optional: false } },
				}),
			)
			const bare = JSON.stringify(join(workspace.path, 'bare/package.json'))
			const peered = JSON.stringify(join(workspace.path, 'peered/package.json'))
			const answers = driveModule(classifier, 'classifier', [
				`classifier.readDistributionPeers(${bare})`,
				`classifier.readDistributionPeers(${peered})`,
				`classifier.createDistributionConsumerManifest({})`,
				`JSON.parse(classifier.createDistributionConsumerManifest({ vitest: '>=4.1.12 <5' }))`,
			])
			expect(answers).toStrictEqual([
				{},
				{ vite: '^8.3.5', vitest: '>=4.1.12 <5' },
				'{ "name": "distribution-consumer", "private": true, "type": "module" }\n',
				{
					name: 'distribution-consumer',
					private: true,
					type: 'module',
					dependencies: { vitest: '>=4.1.12 <5' },
				},
			])
		} finally {
			workspace.destroy()
		}
	}, 20_000)

	it('classifies native addon targets as modules', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-classifier-' })
		try {
			const answers = driveModule(writeDistributionHarness(workspace), 'classifier', [
				`classifier.matchesDistributionModule('./dist/addon.node')`,
				`classifier.matchesDistributionModule('./dist/module.wasm')`,
			])

			expect(answers).toStrictEqual([true, false])
		} finally {
			workspace.destroy()
		}
	})

	it('merges an added variable over every inherited name it claims ignoring case', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-environment-' })
		try {
			const answers = driveModule(writeDistributionHarness(workspace), 'harness', [
				`harness.mergeDistributionEnvironment({ NPM_CONFIG_CACHE: 'inherited', Path: 'bin' }, { npm_config_cache: 'scratch' })`,
				`harness.mergeDistributionEnvironment({ Path: 'bin' }, { npm_config_cache: 'scratch' })`,
				`harness.mergeDistributionEnvironment({ npm_config_cache: 'inherited' }, {})`,
			])

			expect(answers).toStrictEqual([
				{ Path: 'bin', npm_config_cache: 'scratch' },
				{ Path: 'bin', npm_config_cache: 'scratch' },
				{ npm_config_cache: 'inherited' },
			])
		} finally {
			workspace.destroy()
		}
	})

	// npm reads `npm_config_` variables case-insensitively, and a Windows environment block folds
	// names by case, so the inherited spelling must not outrank the scratch cache the run sets. A
	// shell would expand `%NPM_ROUTE%` on Windows, so the verbatim key proves the shell-free route.
	it('runs npm on the scratch cache over an inherited NPM_CONFIG_CACHE, passing each argument verbatim', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-npm-route-' })
		try {
			const harness = writeDistributionHarness(workspace)
			workspace.write(
				'route/package.json',
				JSON.stringify({ name: 'route', '%NPM_ROUTE%': 'kept' }),
			)
			const scratch = JSON.stringify(join(workspace.path, 'scratch'))
			const inherited = JSON.stringify(join(workspace.path, 'inherited'))
			const [command, cache, key] = driveModule(harness, 'harness', [
				'harness.resolveDistributionNpm()',
				`(() => { process.env.NPM_CONFIG_CACHE = ${inherited}; const run = harness.runDistributionNpm(['config', 'get', 'cache'], ${JSON.stringify(workspace.path)}, ${scratch}); return { status: run.status, stdout: run.stdout.trim() } })()`,
				`(() => { process.env.NPM_ROUTE = 'name'; const run = harness.runDistributionNpm(['pkg', 'get', '%NPM_ROUTE%'], ${JSON.stringify(join(workspace.path, 'route'))}, ${scratch}); return { status: run.status, stdout: run.stdout.trim() } })()`,
			])
			const cli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
			const windows = process.platform === 'win32'
			// The entry sits beside the binary in the Windows Node layout; elsewhere the shim route stands,
			// through a shell on Windows alone.
			const route = existsSync(cli)
				? { file: process.execPath, prefix: [cli], shell: false }
				: { file: windows ? 'npm.cmd' : 'npm', prefix: [], shell: windows }
			expect(command).toStrictEqual(route)
			expect(cache).toStrictEqual({ status: 0, stdout: join(workspace.path, 'scratch', 'cache') })
			// A Windows shell expands %NPM_ROUTE% to name, so only the shell route reads the package name.
			expect(key).toStrictEqual({ status: 0, stdout: route.shell ? '"route"' : '"kept"' })
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('resolves each runtime against its consumer declaration', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-dual-declaration-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/x.d.mts', 'export const value: number\n')
			workspace.write('installed/x.d.cts', 'export const value: number\n')
			const answers = driveModule(classifier, 'classifier', [
				`classifier.readDistributionDeclaration({ import: { types: './x.d.mts', default: './x.mjs' }, require: { types: './x.d.cts', default: './x.cjs' } }, ${JSON.stringify(installed)})`,
				`classifier.readDistributionDeclaration({ import: { types: './x.d.mts', default: './x.mjs' }, require: './missing.cjs' }, ${JSON.stringify(installed)})`,
			])

			expect(answers).toStrictEqual([
				{ module: './x.d.mts', commonjs: './x.d.cts', browser: './x.d.mts' },
				{ module: './x.d.mts', commonjs: undefined, browser: './x.d.mts' },
			])
		} finally {
			workspace.destroy()
		}
	})

	it('resolves declarations from explicit and adjacent targets that exist', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-declaration-substitution-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/index.d.cts', 'export const value: number\n')
			workspace.write('installed/index.d.mts', 'export const value: number\n')
			const conventional = `{ require: './index.cjs', import: './index.mjs' }`
			const missingTypes = `{ require: { types: './missing.d.cts', default: './index.cjs' } }`
			const fallback = `{ require: ['../outside.cjs', './index.cjs'] }`
			const absent = workspace.ensure('absent')
			const answers = driveModule(classifier, 'classifier', [
				`classifier.readDistributionDeclaration(${conventional}, ${JSON.stringify(installed)})`,
				`classifier.readDistributionDeclaration(${missingTypes}, ${JSON.stringify(installed)})`,
				`classifier.readDistributionDeclaration(${fallback}, ${JSON.stringify(installed)})`,
				`classifier.readDistributionDeclaration(${conventional}, ${JSON.stringify(absent)})`,
			])

			expect(answers).toStrictEqual([
				{ module: './index.d.mts', commonjs: './index.d.cts', browser: './index.d.mts' },
				{ module: undefined, commonjs: './index.d.cts', browser: undefined },
				{ module: undefined, commonjs: './index.d.cts', browser: undefined },
				{ module: undefined, commonjs: undefined, browser: undefined },
			])
		} finally {
			workspace.destroy()
		}
	})

	it("resolves Node import and browser exports under each driver's conditions", async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-driver-conditions-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/node.d.mts', 'export const value: number\n')
			workspace.write('installed/node.d.cts', 'export const value: number\n')
			workspace.write('installed/default.d.ts', 'export const value: number\n')
			const entry = `{ node: { import: { types: './node.d.mts', default: './node.mjs' }, require: { types: './node.d.cts', default: './node.cjs' } }, browser: './browser.js', default: { types: './default.d.ts', default: './default.js' } }`
			const answers = driveModule(classifier, 'classifier', [
				`classifier.readDistributionDeclaration(${entry}, ${JSON.stringify(installed)})`,
				`classifier.resolveDistributionTarget(${entry}, classifier.DISTRIBUTION_RUNTIME_CONDITIONS.module)`,
				`classifier.resolveDistributionTarget(${entry}, classifier.DISTRIBUTION_RUNTIME_CONDITIONS.browser)`,
				`classifier.resolveDistributionTarget(${entry}, classifier.DISTRIBUTION_BUNDLER_CONDITIONS.module)`,
				`classifier.resolveDistributionTarget(${entry}, [])`,
			])

			expect(answers).toStrictEqual([
				{ module: './node.d.mts', commonjs: './node.d.cts', browser: './default.d.ts' },
				'./node.mjs',
				'./browser.js',
				'./default.d.ts',
				// The control removes every driver condition, so the same entry must fall back.
				'./default.js',
			])
		} finally {
			workspace.destroy()
		}
	})

	it('separates the CommonJS runtime format from declaration compatibility', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-declaration-format-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/package.json', '{ "type": "module" }\n')
			workspace.write('installed/nested/package.json', '{ "type": "commonjs" }\n')
			workspace.write('installed/malformed/package.json', '{ "type":\n}\n')
			workspace.ensure('installed/directory/package.json')
			workspace.write('installed/directory/index.d.ts', 'export const value: number\n')
			workspace.write('installed/feature.d.cts', 'export const value: number\n')
			workspace.write('installed/feature.d.mts', 'export const value: number\n')
			workspace.write('installed/synchronized.d.cts', 'export const value: number\n')
			workspace.write('installed/node.d.cts', 'export const value: number\n')
			workspace.write('installed/default.d.mts', 'export const value: number\n')
			workspace.write('installed/module.d.mts', 'export const value: number\n')
			workspace.write('installed/dual.d.mts', 'export const value: number\n')
			workspace.write('installed/dual.d.cts', 'export const value: number\n')
			workspace.write('installed/nested/feature.d.ts', 'export const value: number\n')
			workspace.write('installed/malformed/feature.d.ts', 'export const value: number\n')
			const declarationCommonRuntimeModule = `{ require: { types: './feature.d.cts', default: './feature.mjs' } }`
			const declarationModuleRuntimeCommon = `{ require: { types: './feature.d.mts', default: './feature.cjs' } }`
			const synchronized = `{ types: './synchronized.d.cts', 'module-sync': './synchronized.mjs', require: './synchronized.cjs', import: './synchronized.mjs' }`
			const conditioned = `{ node: { types: './node.d.cts', default: './node.cjs' }, default: { types: './default.d.mts', default: './default.js' } }`
			const dual = `{ import: { types: './dual.d.mts', default: './dual.mjs' }, require: { types: './dual.d.cts', default: './dual.cjs' } }`
			const module = `{ types: './module.d.mts', import: './module.js', default: './module.js' }`
			const extensionless = `{ types: './feature.d.cts', require: './feature' }`
			const nested = `{ types: './nested/feature.d.ts', require: './feature.mjs' }`
			const malformed = `{ types: './malformed/feature.d.ts', require: './feature.mjs' }`
			const directory = `{ types: './directory/index.d.ts', require: './feature.mjs' }`
			const answers = driveModule(classifier, 'classifier', [
				`classifier.resolvesDistributionCommonJS(${declarationCommonRuntimeModule}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${declarationModuleRuntimeCommon}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${synchronized}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${conditioned}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${module}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${dual}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${extensionless}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${nested}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${malformed}, ${JSON.stringify(installed)})`,
				`classifier.resolvesDistributionCommonJS(${directory}, ${JSON.stringify(installed)})`,
				`classifier.declaresDistributionCommonJS(${declarationCommonRuntimeModule}, ${JSON.stringify(installed)})`,
				`classifier.declaresDistributionCommonJS(${declarationModuleRuntimeCommon}, ${JSON.stringify(installed)})`,
				`classifier.filterDistributionEntries([{ subpath: './dual', mapping: ${dual}, loadable: true }, { subpath: './module', mapping: ${module}, loadable: false }], classifier.DISTRIBUTION_BUNDLER_CONDITIONS.commonjs).map((entry) => entry.subpath)`,
			])

			expect(answers).toStrictEqual([
				false,
				true,
				false,
				true,
				false,
				true,
				true,
				false,
				false,
				false,
				true,
				false,
				['./dual'],
			])
		} finally {
			workspace.destroy()
		}
	})

	it('classifies staged exports by browser reachability and runtime format', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-stage-classification-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/package.json', '{ "type": "module" }\n')
			workspace.write('installed/common.d.cts', 'export const value: number\n')
			workspace.write('installed/module.d.mts', 'export const value: number\n')
			workspace.write('installed/invalid.d.cts', 'export const value: number\n')
			workspace.write('installed/esm.d.mts', 'export const value: number\n')
			workspace.write('installed/browser.d.ts', 'export const value: number\n')
			workspace.write('installed/sync.d.cts', 'export const value: number\n')
			workspace.write('installed/addon.d.cts', 'export const value: number\n')
			const manifest = {
				exports: {
					'./decl-cts-rt-mjs': {
						require: { types: './common.d.cts', default: './runtime.mjs' },
					},
					'./decl-mts-rt-cjs': {
						require: { types: './module.d.mts', default: './runtime.cjs' },
					},
					'./invalid': {
						require: { types: './invalid.d.cts', default: '../outside.cjs' },
					},
					'./esm-only': {
						import: { types: './esm.d.mts', default: './esm.mjs' },
					},
					'./browser': {
						types: './browser.d.ts',
						browser: './dist/src/browser/index.js',
						import: './dist/src/core/index.js',
					},
					'./javascript-require': { require: './javascript.cjs' },
					'./module-sync': {
						types: './sync.d.cts',
						'module-sync': './sync.mjs',
					},
					'./node-addons': {
						types: './addon.d.cts',
						'node-addons': './addon.node',
					},
					'./undeclared': './feature.cjs',
					'./package.json': './package.json',
				},
			}
			const answers = driveModule(classifier, 'classifier', [
				`classifier.classifyDistributionStage(${JSON.stringify(manifest)}, ${JSON.stringify(installed)}, 'sample-package')`,
			])

			expect(answers).toStrictEqual([
				{
					entries: [
						{
							subpath: './decl-cts-rt-mjs',
							specifier: 'sample-package/decl-cts-rt-mjs',
							mapping: manifest.exports['./decl-cts-rt-mjs'],
							declaration: {
								importable: false,
								requirable: true,
								browsable: false,
							},
							browsable: false,
							importable: false,
							requirable: true,
							loadable: false,
						},
						{
							subpath: './decl-mts-rt-cjs',
							specifier: 'sample-package/decl-mts-rt-cjs',
							mapping: manifest.exports['./decl-mts-rt-cjs'],
							declaration: {
								importable: false,
								requirable: true,
								browsable: false,
							},
							browsable: false,
							importable: false,
							requirable: true,
							loadable: true,
						},
						{
							subpath: './invalid',
							specifier: 'sample-package/invalid',
							mapping: manifest.exports['./invalid'],
							declaration: {
								importable: false,
								requirable: true,
								browsable: false,
							},
							browsable: false,
							importable: false,
							requirable: true,
							loadable: true,
						},
						{
							subpath: './esm-only',
							specifier: 'sample-package/esm-only',
							mapping: manifest.exports['./esm-only'],
							declaration: {
								importable: true,
								requirable: false,
								browsable: true,
							},
							browsable: false,
							importable: true,
							requirable: false,
							loadable: false,
						},
						{
							subpath: './browser',
							specifier: 'sample-package/browser',
							mapping: manifest.exports['./browser'],
							declaration: {
								importable: true,
								requirable: true,
								browsable: true,
							},
							browsable: true,
							importable: true,
							requirable: false,
							loadable: false,
						},
						{
							subpath: './module-sync',
							specifier: 'sample-package/module-sync',
							mapping: manifest.exports['./module-sync'],
							declaration: {
								importable: true,
								requirable: true,
								browsable: true,
							},
							browsable: false,
							importable: true,
							requirable: true,
							loadable: false,
						},
						{
							subpath: './node-addons',
							specifier: 'sample-package/node-addons',
							mapping: manifest.exports['./node-addons'],
							declaration: {
								importable: true,
								requirable: true,
								browsable: true,
							},
							browsable: false,
							importable: true,
							requirable: true,
							loadable: true,
						},
					],
					targets: [
						'./common.d.cts',
						'./runtime.mjs',
						'./module.d.mts',
						'./runtime.cjs',
						'./invalid.d.cts',
						'../outside.cjs',
						'./esm.d.mts',
						'./esm.mjs',
						'./browser.d.ts',
						'./dist/src/browser/index.js',
						'./dist/src/core/index.js',
						'./javascript.cjs',
						'./sync.d.cts',
						'./sync.mjs',
						'./addon.d.cts',
						'./addon.node',
						'./feature.cjs',
						'./package.json',
					],
					subpaths: [
						'./decl-cts-rt-mjs',
						'./decl-mts-rt-cjs',
						'./invalid',
						'./esm-only',
						'./browser',
						'./javascript-require',
						'./module-sync',
						'./node-addons',
						'./undeclared',
						'./package.json',
					],
					undeclared: ['./javascript-require', './undeclared'],
					excluded: ['./package.json'],
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('excludes browser artifacts from the CommonJS claim assertion', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-commonjs-unclaimed-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/package.json', '{ "type": "commonjs" }\n')
			workspace.write('installed/dist/src/browser/index.d.ts', 'export const value: number\n')
			const unclaimed = {
				exports: {
					'.': {
						types: './dist/src/browser/index.d.ts',
						import: './dist/src/browser/index.js',
						default: './dist/src/browser/index.js',
					},
				},
			}
			const declared = {
				exports: {
					'.': {
						types: './dist/src/browser/index.d.ts',
						import: './dist/src/browser/index.js',
						require: './dist/src/browser/index.js',
					},
				},
			}
			const answers = driveModule(classifier, 'classifier', [
				`classifier.filterDistributionUntypable(classifier.classifyDistributionStage(${JSON.stringify(unclaimed)}, ${JSON.stringify(installed)}, 'unclaimed').entries, ${JSON.stringify(installed)}).map((entry) => entry.subpath)`,
				`classifier.filterDistributionUntypable(classifier.classifyDistributionStage(${JSON.stringify(declared)}, ${JSON.stringify(installed)}, 'declared').entries, ${JSON.stringify(installed)}).map((entry) => entry.subpath)`,
				`classifier.classifyDistributionStage(${JSON.stringify(declared)}, ${JSON.stringify(installed)}, 'declared').entries.map((entry) => ({ loadable: entry.loadable, requirable: entry.requirable }))`,
			])

			expect(answers).toStrictEqual([[], [], [{ loadable: false, requirable: false }]])
		} finally {
			workspace.destroy()
		}
	})

	it('names an incompatible declaration under an explicit CommonJS claim', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-commonjs-untypable-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/package.json', '{ "type": "module" }\n')
			workspace.write('installed/module.d.mts', 'export const value: number\n')
			workspace.write('installed/common.d.cts', 'export const value: number\n')
			const incompatible = {
				exports: {
					'.': { require: { types: './module.d.mts', default: './runtime.cjs' } },
				},
			}
			const compatible = {
				exports: {
					'.': { require: { types: './common.d.cts', default: './runtime.cjs' } },
				},
			}
			const answers = driveModule(classifier, 'classifier', [
				`classifier.filterDistributionUntypable(classifier.classifyDistributionStage(${JSON.stringify(incompatible)}, ${JSON.stringify(installed)}, 'incompatible').entries, ${JSON.stringify(installed)}).map((entry) => entry.subpath)`,
				`classifier.filterDistributionUntypable(classifier.classifyDistributionStage(${JSON.stringify(compatible)}, ${JSON.stringify(installed)}, 'compatible').entries, ${JSON.stringify(installed)}).map((entry) => entry.subpath)`,
			])

			expect(answers).toStrictEqual([['.'], []])
		} finally {
			workspace.destroy()
		}
	})

	it('keeps an invalid non-list CommonJS target for the runtime drive to report', async () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-e2-invalid-commonjs-target-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/package.json', '{ "type": "module" }\n')
			workspace.write('installed/index.d.cts', 'export const value: number\n')
			const manifest = {
				exports: {
					'.': {
						require: { types: './index.d.cts', default: '../outside.cjs' },
					},
				},
			}
			const answers = driveModule(classifier, 'classifier', [
				`classifier.classifyDistributionStage(${JSON.stringify(manifest)}, ${JSON.stringify(installed)}, 'invalid-target').entries.map((entry) => ({ subpath: entry.subpath, loadable: entry.loadable, requirable: entry.requirable }))`,
			])
			const consumer = workspace.ensure('consumer')
			workspace.write('consumer/package.json', '{ "private": true }\n')
			workspace.write(
				'consumer/node_modules/invalid-target/package.json',
				`${JSON.stringify({ name: 'invalid-target', exports: manifest.exports }, undefined, '\t')}\n`,
			)

			expect(answers).toStrictEqual([[{ subpath: '.', loadable: true, requirable: true }]])
			expect(() =>
				execFileSync(process.execPath, ['--eval', "require('invalid-target')"], {
					cwd: consumer,
					stdio: 'pipe',
				}),
			).toThrow(/ERR_INVALID_PACKAGE_TARGET/u)
		} finally {
			workspace.destroy()
		}
	})

	it('skips invalid package targets only inside fallback arrays', () => {
		const workspace = createScratch({ parent: ensureTmpRoot(), prefix: 'scaffold-classifier-' })
		try {
			const answers = driveModule(writeDistributionHarness(workspace), 'classifier', [
				`classifier.resolveDistributionTarget(['../outside.cjs', './valid.cjs'], ['import'])`,
				`classifier.collectDistributionTargets(['../outside.cjs', './valid.cjs'])`,
				`classifier.resolveDistributionTarget('../outside.cjs', ['import'])`,
				`classifier.collectDistributionTargets('../outside.cjs')`,
				`classifier.resolveDistributionTarget(['./x/../outside.cjs', './valid.cjs'], ['import'])`,
				`classifier.resolveDistributionTarget(['./x//missing.cjs', './valid.cjs'], ['import'])`,
				`classifier.resolveDistributionTarget(['./x%2fmissing.cjs', './valid.cjs'], ['import'])`,
			])

			expect(answers).toStrictEqual([
				'./valid.cjs',
				['./valid.cjs'],
				'../outside.cjs',
				['../outside.cjs'],
				'./valid.cjs',
				'./x//missing.cjs',
				'./x%2fmissing.cjs',
			])
		} finally {
			workspace.destroy()
		}
	})

	it('accepts styles-only packages while refusing empty, asset-only, untyped, broken, and missing exports', () => {
		const workspace = createScratch({
			parent: ensureTmpRoot(),
			prefix: 'scaffold-styles-distribution-',
		})
		try {
			const classifier = writeDistributionHarness(workspace)
			const installed = workspace.ensure('installed')
			workspace.write('installed/package.json', '{ "name": "styles-probe", "type": "module" }\n')
			workspace.write('installed/styles.css', ':root { color: inherit; }\n')
			workspace.write('installed/styles.scss', '$fg: inherit;\n')
			workspace.write('installed/notes.txt', 'note\n')
			workspace.write('installed/index.js', 'export const value = 1\n')
			workspace.write('installed/index.d.ts', 'export declare const value: number\n')
			workspace.write('installed/untyped.js', 'export const value = 1\n')
			workspace.write('archive.tgz', '')
			const cases = [
				{
					name: 'P1-css',
					manifest: { exports: { './styles': './styles.css', './package.json': './package.json' } },
					entries: true,
					missing: [],
					undeclared: [],
					partitionedMatch: true,
				},
				{
					name: 'P1-scss',
					manifest: {
						exports: { './styles': './styles.scss', './package.json': './package.json' },
					},
					entries: true,
					missing: [],
					undeclared: [],
					partitionedMatch: true,
				},
				{
					name: 'P2-module',
					manifest: {
						exports: { '.': { import: { types: './index.d.ts', default: './index.js' } } },
					},
					entries: true,
					missing: [],
					undeclared: [],
					partitionedMatch: true,
				},
				{
					name: 'P3-module-and-css',
					manifest: {
						exports: {
							'.': { import: { types: './index.d.ts', default: './index.js' } },
							'./styles': './styles.css',
						},
					},
					entries: true,
					missing: [],
					undeclared: [],
					partitionedMatch: true,
				},
				{
					name: 'N1-empty',
					manifest: { exports: {} },
					entries: false,
					missing: [],
					undeclared: [],
					partitionedMatch: true,
				},
				{
					name: 'N2-package-only',
					manifest: { exports: { './package.json': './package.json' } },
					entries: false,
					missing: [],
					undeclared: [],
					partitionedMatch: true,
				},
				{
					name: 'N2-non-style-asset',
					manifest: {
						exports: { './notes': './notes.txt', './package.json': './package.json' },
					},
					entries: false,
					missing: [],
					undeclared: [],
					partitionedMatch: true,
				},
				{
					name: 'N3-untyped-js-and-css',
					manifest: { exports: { '.': './untyped.js', './styles': './styles.css' } },
					entries: false,
					missing: [],
					undeclared: ['.'],
					partitionedMatch: true,
				},
				{
					name: 'N4-broken-and-css',
					manifest: { exports: { './broken': {}, './styles': './styles.css' } },
					entries: true,
					missing: [],
					undeclared: [],
					partitionedMatch: false,
				},
				{
					name: 'N4-broken-and-package',
					manifest: { exports: { './broken': {}, './package.json': './package.json' } },
					entries: false,
					missing: [],
					undeclared: [],
					partitionedMatch: false,
				},
				{
					name: 'N5-missing-css',
					manifest: {
						exports: { './styles': './missing.css', './package.json': './package.json' },
					},
					entries: true,
					missing: ['./missing.css'],
					undeclared: [],
					partitionedMatch: true,
				},
			]
			const commands = cases.map(({ name, manifest }) => {
				const stage = `{ ...classifier.classifyDistributionStage(${JSON.stringify(manifest)}, ${JSON.stringify(installed)}, 'styles-probe'), archives: [${JSON.stringify(join(workspace.path, 'archive.tgz'))}], installed: ${JSON.stringify(installed)} }`
				return `(() => { const rows = classifier.buildDistributionCases({ scratch: ${JSON.stringify(workspace.path)}, start() {}, destroy() {}, read() { return ${stage} } }); const ctx = { skip(reason) { throw new Error(reason) } }; const pack = rows.find((row) => row.label.includes('packs one archive and installs it in isolation')).observe(ctx); const shipped = rows.find((row) => row.label.includes('ships every relative target its exports map names')).observe(ctx); const types = rows.find((row) => row.label.includes('declares types for every module it publishes')).observe(ctx); return { name: ${JSON.stringify(name)}, entries: pack.actual.entries, missing: shipped.actual.missing, undeclared: types.actual.undeclared, partitionedMatch: JSON.stringify(types.actual.partitioned) === JSON.stringify(types.expected.partitioned) } })()`
			})
			expect(driveModule(classifier, 'classifier', commands)).toStrictEqual(
				cases.map(({ name, entries, missing, undeclared, partitionedMatch }) => ({
					name,
					entries,
					missing,
					undeclared,
					partitionedMatch,
				})),
			)
		} finally {
			workspace.destroy()
		}
	})
})
