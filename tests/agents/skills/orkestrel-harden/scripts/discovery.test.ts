import type { TestSkillRun } from '../../../../setupServer.js'
import type {
	CaseRow,
	Option,
	RowOutcome,
	Sidecar,
	TestReport,
} from '../../../../../.agents/skills/orkestrel-harden/scripts/discovery.ts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isArray, isRecord } from '@orkestrel/contract'
import { createScratch } from '@orkestrel/test/server'
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import {
	buildDiscoveryCaseFiles,
	buildDiscoveryHistoryFiles,
	buildDiscoveryReportFiles,
	buildKeptReport,
	commitFiles,
	createRepository,
	readCaseRows,
	trackFiles,
	DISCOVERY_HISTORY_RUN,
	DISCOVERY_MOVED_AFTER,
	DISCOVERY_MOVED_RUN_AFTER,
	DISCOVERY_MOVED_RUN_BEFORE,
	DISCOVERY_COMMAND_SHAPES,
	DISCOVERY_MARKER_CASES,
	DISCOVERY_MARKER_FIXTURE,
	DISCOVERY_NPM_SHAPES,
	DISCOVERY_REFUSED_ARGUMENTS,
	DISCOVERY_SCRIPT,
	runSkillScript,
	WORKSPACE_ROOT,
	runFlagRefusals,
} from '../../../../setupServer.js'
import { TestHolder } from '../../../../setup.js'
import {
	LOCATION_NOTE,
	OPTIONS,
	VITEST,
	CodeScanner,
	chunkPaths,
	computeHistory,
	computeStatus,
	findAnchored,
	findMixed,
	joinHistory,
	matchesKey,
	renderHistory,
	readSidecar,
	flagLong,
	joinReport,
	readReport,
	renderJoin,
	renderControls,
	indexLines,
	isReaderRecord,
	listFiles,
	listInvocations,
	listMirrors,
	matchesSubject,
	readPlace,
	readTextOffset,
	renderReport,
	matchesProjectFilter,
	matchesWildcard,
	narrowGates,
	normalizeSlashes,
	parseArguments,
	readCommands,
	readDelayControl,
	readFileCredits,
	readGate,
	readGates,
	readMarkers,
	readMissingOptions,
	replaceProjects,
} from '../../../../../.agents/skills/orkestrel-harden/scripts/discovery.ts'

// A full listing of a browser project runs its file in Chromium, and `chromium.launch` refuses with "Executable doesn't exist" where the build the installed Playwright pins is absent.
const LAUNCHABLE = new TestHolder<boolean>()
const KEEP_SCRIPT = '.agents/skills/orkestrel-harden/scripts/keep.ts'
const LAUNCH_NOTE =
	"chromium.launch refuses with Executable doesn't exist: the Chromium build the installed Playwright pins is absent, so no browser project lists"

describe('discovery.ts', () => {
	beforeAll(async () => {
		LAUNCHABLE.hold(
			await chromium.launch({ headless: true }).then(
				(browser) => browser.close().then(() => true),
				(error: unknown) => {
					if (error instanceof Error && error.message.includes("Executable doesn't exist"))
						return false
					throw error
				},
			),
		)
	})
	afterAll(() => {
		LAUNCHABLE.clear()
	})

	it('collects runtime case titles before comparing gate identities', () => {
		const scratch = createScratch({ prefix: 'discovery-runtime-titles-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run -t selected' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write(
				'tests/cases.test.ts',
				"import { it } from 'vitest'\nfor (const title of ['selected', 'outside']) it(title, () => {})\n",
			)
			const partial = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(partial.status).toBe(3)
			expect(partial.json?.projects).toEqual([{ name: 'core', files: 1, tests: 2 }])
			expect(partial.json?.ungated).toEqual(['core'])
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
			)
			const complete = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(complete.status).toBe(0)
			expect(complete.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 2 }])
		} finally {
			scratch.destroy()
		}
	})

	it('leaves the setup modules of non-selected projects unevaluated', () => {
		const scratch = createScratch({ prefix: 'discovery-nonselected-setup-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
			)
			scratch.write(
				'vite.config.ts',
				`export default { test: { projects: [
	{ test: { name: 'first', include: ['tests/first.test.ts'] } },
	{ test: { name: 'second', include: ['tests/second.test.ts'], setupFiles: ['tests/setupSecond.ts'] } },
] } }\n`,
			)
			scratch.write('tests/first.test.ts', "import { it } from 'vitest'\nit('first', () => {})\n")
			scratch.write('tests/second.test.ts', "import { it } from 'vitest'\nit('second', () => {})\n")
			scratch.write(
				'tests/setupSecond.ts',
				"import { writeFileSync } from 'node:fs'\nwriteFileSync('second-loaded', 'loaded')\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--projects', 'first', '--json'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([{ name: 'first', gate: 'test', files: 1, tests: 1 }])
			expect(scratch.has('second-loaded')).toBe(false)
			const census = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(census.status).toBe(0)
			expect(scratch.read('second-loaded')).toBe('loaded')
		} finally {
			scratch.remove('node_modules')
			scratch.destroy()
		}
	})

	it('passes allowOnly and strictTags boolean values to full gate collection', () => {
		const scratch = createScratch({ prefix: 'discovery-collection-options-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			for (const option of ['--allowOnly', '--strictTags']) {
				scratch.write(
					'package.json',
					JSON.stringify({ type: 'module', scripts: { test: `vitest run ${option} false` } }),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect(run).toMatchObject({ status: 0 })
				expect(run.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
			}
			scratch.write(
				'tests/a.test.ts',
				"import { it } from 'vitest'\nit.only('collects', () => {})\n",
			)
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run --allowOnly false' } }),
			)
			const refused = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(refused).toMatchObject({ status: 2 })
			expect(refused.stderr).toContain('allowOnly')
		} finally {
			scratch.destroy()
		}
	})
	it('drops inspector and standalone options so a debugging gate lists without waiting', () => {
		const scratch = createScratch({ prefix: 'discovery-inspector-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			for (const command of [
				'vitest --inspect-brk --no-file-parallelism',
				'vitest --inspect --no-file-parallelism',
				'vitest --standalone',
			]) {
				scratch.write(
					'package.json',
					JSON.stringify({ type: 'module', scripts: { test: command } }),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect(run).toMatchObject({ status: 0 })
				expect(run.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
			}
		} finally {
			scratch.destroy()
		}
	})
	it('reuses the universe for a gate with no arguments', () => {
		const scratch = createScratch({ prefix: 'discovery-unfiltered-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
			)
			scratch.write(
				'vite.config.ts',
				"import { appendFileSync } from 'node:fs'\nappendFileSync('listings', 'listed\\n')\nexport default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 0 })
			expect(scratch.read('listings')).toBe('listed\n')
		} finally {
			scratch.destroy()
		}
	})

	it('names the gate and option when Vitest refuses an argument', () => {
		const scratch = createScratch({ prefix: 'discovery-option-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: { test: 'npm run test:core', 'test:core': 'vitest run --unrecognized' },
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('test > test:core')
			expect(run.stderr).toContain('--unrecognized')
		} finally {
			scratch.destroy()
		}
	})
	it('repeats the census when a workbench file appears between its universe and gate listings', () => {
		const scratch = createScratch({ prefix: 'discovery-mutation-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'vitest run --project core',
						probe: 'vitest run --project probe',
						release: 'vitest run --mode release --project core',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				`import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
export default ({ mode }) => {
 if (mode === 'release' && !existsSync('tmp/probes/appeared.test.ts')) {
  mkdirSync('tmp/probes', { recursive: true })
  writeFileSync('tmp/probes/appeared.test.ts', "import { it } from 'vitest'\\nit('appeared', () => {})\\n")
 }
 return { test: { projects: [{ test: { name: 'core', include: ['tests/*.test.ts'] } }, { test: { name: 'probe', include: ['tmp/probes/*.test.ts'] } }] } }
}\n`,
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 0 })
			expect(run.json?.ungated).toEqual([])
			expect(run.json?.projects).toContainEqual(
				expect.objectContaining({ name: 'probe', gate: 'probe', files: 1, tests: 1 }),
			)
		} finally {
			scratch.destroy()
		}
	})
	it('uses the config discovered under a gate root as a separate universe', () => {
		const scratch = createScratch({ prefix: 'discovery-root-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run --root nested' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'base', include: ['tests/a.test.ts'] } }\n",
			)
			scratch.write(
				'nested/vite.config.ts',
				"export default { test: { name: 'nested', include: ['tests/b.test.ts'] } }\n",
			)
			for (const file of ['tests/a.test.ts', 'nested/tests/b.test.ts'])
				scratch.write(file, "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 3 })
			expect(run.json?.projects).toEqual([
				{ name: 'base', files: 1, tests: 1 },
				{ name: 'nested', gate: 'test', files: 1, tests: 1, units: [{ root: 'nested' }] },
			])
		} finally {
			scratch.destroy()
		}
	})

	it('adds no empty browser base name when another mode collects its instance', ({ skip }) => {
		skip(!LAUNCHABLE.value, LAUNCH_NOTE)
		const scratch = createScratch({ prefix: 'discovery-empty-browser-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'npm run test:web',
						'test:web': 'vitest run --mode empty --project web --passWithNoTests',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"import { playwright } from '@vitest/browser-playwright'\nexport default ({ mode }) => ({ test: { name: 'web', include: mode === 'empty' ? [] : ['tests/web.test.ts'], browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] } } })\n",
			)
			scratch.write('tests/web.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 3 })
			expect(run.json?.projects).toEqual([{ name: 'web (chromium)', files: 1, tests: 1 }])
			expect(run.json?.empty).toEqual([])
		} finally {
			scratch.destroy()
		}
	})
	it('keeps duplicate names distinct when a line filter selects one test in one file', () => {
		const scratch = createScratch({ prefix: 'discovery-lines-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run tests/a.test.ts:2' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write(
				'tests/a.test.ts',
				"import { it } from 'vitest'\nit('same', () => {})\nit('same', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 3 })
			expect(run.json?.projects).toEqual([{ name: 'core', files: 1, tests: 2 }])
		} finally {
			scratch.destroy()
		}
	})

	it('keeps duplicate names distinct when tagsFilter selects a partial gate', () => {
		const scratch = createScratch({ prefix: 'discovery-tags-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run --tagsFilter chosen' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'], tags: [{ name: 'chosen' }, { name: 'outside' }] } }\n",
			)
			scratch.write(
				'tests/a.test.ts',
				"import { it } from 'vitest'\nit('same', { tags: ['chosen'] }, () => {})\nit('same', { tags: ['outside'] }, () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 3 })
			expect(run.json?.projects).toEqual([{ name: 'core', files: 1, tests: 2 }])
		} finally {
			scratch.destroy()
		}
	})

	it('passes a negated boolean before a file filter to Vitest', () => {
		const scratch = createScratch({ prefix: 'discovery-boolean-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: { test: 'vitest run --no-api tests/a.test.ts' },
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			for (const name of ['a', 'b'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 3 })
			expect(run.json?.projects).toEqual([{ name: 'core', files: 2, tests: 2 }])
		} finally {
			scratch.destroy()
		}
	})

	it('passes explicit boolean values and separator tokens to Vitest', () => {
		const scratch = createScratch({ prefix: 'discovery-arguments-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			for (const test of [
				'vitest run --isolate false tests/a.test.ts',
				'vitest run --project core -- --project absent',
			]) {
				scratch.write('package.json', JSON.stringify({ type: 'module', scripts: { test } }))
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect.soft(run.status, test + run.stdout + run.stderr).toBe(0)
				expect
					.soft(run.json?.projects)
					.toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
			}
		} finally {
			scratch.destroy()
		}
	})

	it('passes passWithNoTests to an empty shard listing', () => {
		const scratch = createScratch({ prefix: 'discovery-shard-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: { test: 'vitest run --shard=3/3 --passWithNoTests' },
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run).toMatchObject({ status: 3 })
			expect(run.json?.projects).toEqual([{ name: 'core', files: 1, tests: 1 }])
		} finally {
			scratch.destroy()
		}
	})

	it('refuses reporting and cache maintenance invocations as gates', () => {
		const scratch = createScratch({ prefix: 'discovery-non-gates-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			for (const test of ['vitest --merge-reports', 'vitest --listTags', 'vitest --clearCache']) {
				scratch.write('package.json', JSON.stringify({ type: 'module', scripts: { test } }))
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect.soft(run.status, test + run.stdout + run.stderr).toBe(3)
			}
		} finally {
			scratch.destroy()
		}
	})
	it('compares real browser project identities from full and file-only listings', () => {
		const scratch = createScratch({ prefix: 'discovery-browser-list-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write('package.json', '{"type":"module"}')
			scratch.write(
				'vite.config.ts',
				"import { playwright } from '@vitest/browser-playwright'\nexport default { test: { name: 'web', include: ['tests/web.test.ts'], browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] } } }\n",
			)
			scratch.write('tests/web.test.ts', "import { it } from 'vitest'\nit('browser', () => {})\n")
			for (const args of [[], ['--filesOnly']]) {
				const run = runSkillScript(
					'node_modules/vitest/vitest.mjs',
					['list', '--config', 'vite.config.ts', '--project', 'web', '--json=listed.json', ...args],
					{ cwd: scratch.path },
				)
				expect.soft(run.status, run.stderr).toBe(0)
				const listed: unknown = JSON.parse(scratch.read('listed.json') ?? 'null')
				expect(listed).toEqual([
					expect.objectContaining({
						projectName: 'web (chromium)',
						file: join(scratch.path, 'tests/web.test.ts').replaceAll('\\', '/'),
					}),
				])
			}
		} finally {
			scratch.destroy()
		}
	})

	it('lets Vitest apply name patterns, exclusions, line filters, and shards', () => {
		const scratch = createScratch({ prefix: 'discovery-selectors-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			for (const name of ['a', 'b'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('selected', () => {})\nit('outside', () => {})\n",
				)
			for (const test of [
				'vitest run -t selected',
				'vitest run --test-name-pattern=selected',
				'vitest run --exclude tests/b.test.ts',
				'vitest run tests/a.test.ts:2',
				'vitest run --shard 1/2',
			]) {
				scratch.write('package.json', JSON.stringify({ type: 'module', scripts: { test } }))
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect.soft(run.status, `${test}\n${run.stderr}`).toBe(3)
				expect.soft(run.json?.projects, test).toEqual([{ name: 'core', files: 2, tests: 4 }])
			}
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'vitest run -t selected && vitest run --testNamePattern outside --reporter dot --no-cache --no-color --typecheck.only=false',
					},
				}),
			)
			const complete = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect.soft(complete.status, complete.stderr).toBe(0)
			expect(complete.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 2, tests: 4 }])
		} finally {
			scratch.destroy()
		}
	})

	it('leaves a real browser project ungated when its base name is negated', ({ skip }) => {
		skip(!LAUNCHABLE.value, LAUNCH_NOTE)
		const scratch = createScratch({ prefix: 'discovery-f1-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run --project !web' } }),
			)
			scratch.write(
				'vite.config.ts',
				"import { playwright } from '@vitest/browser-playwright'\nexport default { test: { projects: [{ test: { name: 'web', include: ['tests/web.test.ts'], browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] } } }] } }\n",
			)
			scratch.write('tests/web.test.ts', "import { it } from 'vitest'\nit('browser', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.projects).toEqual([{ name: 'web (chromium)', files: 1, tests: 1 }])
			expect(run.json?.ungated).toEqual(['web (chromium)'])
		} finally {
			scratch.destroy()
		}
	})

	it('leaves the file outside a positional filter ungated', () => {
		const scratch = createScratch({ prefix: 'discovery-f2-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run tests/a.test.ts' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'node', include: ['tests/*.test.ts'] } }\n",
			)
			for (const name of ['a', 'b'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.projects).toEqual([{ name: 'node', files: 2, tests: 2 }])
			expect(run.json?.ungated).toEqual(['node'])
		} finally {
			scratch.destroy()
		}
	})

	it('refuses benchmark commands as ordinary test gates', () => {
		const scratch = createScratch({ prefix: 'discovery-f3-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest bench --project core' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/a.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.projects).toEqual([{ name: 'core', files: 1, tests: 1 }])
		} finally {
			scratch.destroy()
		}
	})

	it('merges real browser identities across modes without folding', ({ skip }) => {
		skip(!LAUNCHABLE.value, LAUNCH_NOTE)
		const scratch = createScratch({ prefix: 'discovery-f4-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run --mode ci --project web' } }),
			)
			scratch.write(
				'vite.config.ts',
				"import { playwright } from '@vitest/browser-playwright'\nexport default { test: { projects: [{ test: { name: 'web', include: ['tests/web.test.ts'], browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] } } }] } }\n",
			)
			scratch.write('tests/web.test.ts', "import { it } from 'vitest'\nit('browser', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([
				{
					name: 'web (chromium)',
					gate: 'test',
					files: 1,
					tests: 1,
					units: [{ config: 'vite.config.ts' }, { config: 'vite.config.ts', mode: 'ci' }],
				},
			])
		} finally {
			scratch.destroy()
		}
	})

	it('classifies an empty chained project independently of script order', () => {
		const scratch = createScratch({ prefix: 'discovery-f5-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: [{ test: { name: 'core', include: ['tests/a.test.ts'] } }, { test: { name: 'probe', include: [] } }] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			for (const scripts of [
				{
					probe: 'vitest run --project probe',
					test: 'npm run test:unit',
					'test:unit': 'vitest run --project core --project probe',
				},
				{
					test: 'npm run test:unit',
					'test:unit': 'vitest run --project core --project probe',
					probe: 'vitest run --project probe',
				},
			]) {
				scratch.write('package.json', JSON.stringify({ type: 'module', scripts }))
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect(run.status).toBe(3)
				expect(run.json?.empty).toEqual(['probe'])
				expect(run.json?.workbenches).toEqual([])
			}
		} finally {
			scratch.destroy()
		}
	})

	it('recognizes the runner after Node options and npm exec', () => {
		const scratch = createScratch({ prefix: 'discovery-o2-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/a.test.ts'] } }\n",
			)
			scratch.write('tests/a.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			for (const test of [
				'node --max-old-space-size=4096 node_modules/vitest/vitest.mjs run',
				'npm exec vitest run',
			]) {
				scratch.write('package.json', JSON.stringify({ type: 'module', scripts: { test } }))
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect.soft(run.status, test).toBe(0)
				expect
					.soft(run.json?.projects, test)
					.toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
			}
		} finally {
			scratch.destroy()
		}
	})
	it('keeps an empty workbench outside an unrelated unfiltered listing gate', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-empty-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'npm run test:wrapper',
						'test:wrapper': 'vitest run --config wrapper.config.ts',
						'test:probe': 'vitest run --project probe',
					},
				}),
			)
			for (const config of ['vite.config.ts', 'wrapper.config.ts']) {
				scratch.write(
					config,
					"export default { test: { name: 'core', include: ['tests/shared.test.ts'] } }\n",
				)
			}
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.empty).toEqual([])
			expect(run.json?.workbenches).toEqual(['probe'])
			expect(run.json?.projects).toContainEqual({
				name: 'probe',
				gate: 'test:probe',
				files: 0,
				tests: 0,
			})
		} finally {
			scratch.destroy()
		}
	})

	it('leaves tests ungated by a listing that only names their project', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-named-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'vitest run --project node && vitest run --config wrapper.config.ts --project wrapped --project browser',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['node', 'browser'].map((name) => ({ test: { name, include: ['tests/shared.test.ts'] } })) } }\n",
			)
			scratch.write(
				'wrapper.config.ts',
				"export default { test: { name: 'wrapped', include: ['tests/shared.test.ts'] } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['browser'])
			expect(run.json?.projects).toContainEqual({ name: 'browser', files: 1, tests: 1 })
		} finally {
			scratch.destroy()
		}
	})

	it('keeps a Vitest file argument inside its project gate', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-argument-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project node tests/shared.test.ts"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['node', 'browser'].map((name) => ({ test: { name, include: ['tests/shared.test.ts'] } })) } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['browser'])
		} finally {
			scratch.destroy()
		}
	})

	it('flags a row when only some of its test identities have a gate', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-partial-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --config other.config.ts"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'node', include: ['tests/a.test.ts'] } }\n",
			)
			scratch.write(
				'other.config.ts',
				"export default { test: { name: 'node', include: ['tests/b.test.ts'] } }\n",
			)
			for (const name of ['a', 'b'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['node'])
			expect(run.json?.projects).toEqual([
				{
					name: 'node',
					files: 2,
					tests: 2,
					units: [{ config: 'vite.config.ts' }, { config: 'other.config.ts' }],
				},
			])
		} finally {
			scratch.destroy()
		}
	})

	it('keeps a non-browser parenthetical project name intact', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-parenthetical-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['core', 'core (legacy)'].map((name) => ({ test: { name, include: ['tests/shared.test.ts'] } })) } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['core (legacy)'])
		} finally {
			scratch.destroy()
		}
	})

	it('matches wildcard project filters against the whole name', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-wildcard-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run --project "src:*"' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['src:core', 'src:server', 'app:core'].map((name) => ({ test: { name, include: ['tests/shared.test.ts'] } })) } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['app:core'])
			expect(run.json?.projects).toEqual([
				{ name: 'app:core', files: 1, tests: 1 },
				{ name: 'src:core', gate: 'test', files: 1, tests: 1 },
				{ name: 'src:server', gate: 'test', files: 1, tests: 1 },
			])
		} finally {
			scratch.destroy()
		}
	})

	it('matches negated project filters', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-negated-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project !browser"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['node', 'browser'].map((name) => ({ test: { name, include: ['tests/shared.test.ts'] } })) } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['browser'])
			expect(run.json?.projects).toEqual([
				{ name: 'browser', files: 1, tests: 1 },
				{ name: 'node', gate: 'test', files: 1, tests: 1 },
			])
		} finally {
			scratch.destroy()
		}
	})

	it('matches project filters without case sensitivity', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-case-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project Core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/shared.test.ts'] } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a Vitest argument outside command position and a list command as gates', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-position-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/shared.test.ts'] } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			for (const test of ['npm ls vitest', 'vitest list tests/shared.test.ts']) {
				scratch.write('package.json', JSON.stringify({ type: 'module', scripts: { test } }))
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect(run.status).toBe(3)
				expect(run.json?.ungated).toEqual(['core'])
			}
		} finally {
			scratch.destroy()
		}
	})

	it('excludes benchmark-only collection from the test universe', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-benchmark-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest bench --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default ({ mode }) => ({ test: { name: 'core', include: ['cases/' + mode + '.test.ts'] } })\n",
			)
			for (const name of ['test', 'benchmark'])
				scratch.write(
					`cases/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['core'])
			expect(run.json?.projects).toEqual([
				{
					name: 'core',
					files: 1,
					tests: 1,
				},
			])
		} finally {
			scratch.destroy()
		}
	})

	it('keeps a shared file from gating another project in the same config', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-overlap-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project node"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['node', 'browser'].map((name) => ({ test: { name, include: ['tests/shared.test.ts'] } })) } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['browser'])
			expect(run.json?.projects).toEqual([
				{ name: 'browser', files: 1, tests: 1 },
				{ name: 'node', gate: 'test', files: 1, tests: 1 },
			])
		} finally {
			scratch.destroy()
		}
	})

	it('keeps distinct reported project names across listing gates', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-fold-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --config second.config.ts --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core (chromium)', include: ['tests/shared.test.ts'] } }\n",
			)
			scratch.write(
				'second.config.ts',
				"export default { test: { name: 'core', include: ['tests/shared.test.ts'] } }\n",
			)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['core (chromium)'])
			expect(run.json?.projects).toEqual([
				{ name: 'core', gate: 'test', files: 1, tests: 1, units: [{ config: 'second.config.ts' }] },
				{ name: 'core (chromium)', files: 1, tests: 1 },
			])
		} finally {
			scratch.destroy()
		}
	})

	it('counts repeated browser identities once across listings and retains duplicate names', ({
		skip,
	}) => {
		skip(!LAUNCHABLE.value, LAUNCH_NOTE)
		const scratch = createScratch({ prefix: 'orkestrel-discovery-dedupe-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core && vitest run --config second.config.ts --project core"}}',
			)
			for (const config of ['vite.config.ts', 'second.config.ts'])
				scratch.write(
					config,
					"import { playwright } from '@vitest/browser-playwright'\nexport default { test: { name: 'core', include: ['tests/shared.test.ts'], browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] } } }\n",
				)
			scratch.write(
				'tests/shared.test.ts',
				"import { it } from 'vitest'\nit('same', () => {})\nit('same', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([
				{
					name: 'core (chromium)',
					gate: 'test',
					files: 1,
					tests: 2,
					units: [{ config: 'vite.config.ts' }, { config: 'second.config.ts' }],
				},
			])
		} finally {
			scratch.destroy()
		}
	})

	it('recognizes a Vitest entry path as the command token', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-entry-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"node node_modules/vitest/vitest.mjs run --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/sample.test.ts'] } }\n",
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
		} finally {
			scratch.destroy()
		}
	})

	it('shares the default universe and passes explicit test mode to its own gate listing', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-default-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core && vitest run --mode test --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"import { appendFileSync } from 'node:fs'\nappendFileSync('listings', 'listed\\n')\nexport default { test: { name: 'core', include: ['tests/sample.test.ts'] } }\n",
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(scratch.read('listings')).toBe('listed\nlisted\nlisted\n')
			expect(run.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
		} finally {
			scratch.destroy()
		}
	})

	it('gates every project in a wrapper config without a project filter', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-wrapper-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'npm run test:wrapper',
						'test:wrapper': 'vitest run --config="wrapper.config.ts"',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'wrapper (chromium)', include: ['tests/sample.test.ts'] } }\n",
			)
			scratch.write(
				'wrapper.config.ts',
				"export default { test: { name: 'wrapped', include: ['tests/sample.test.ts'] } }\n",
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['wrapper (chromium)'])
			expect(run.json?.projects).toEqual([
				expect.objectContaining({
					name: 'wrapped',
					gate: 'test > test:wrapper',
					files: 1,
					tests: 1,
				}),
				{
					name: 'wrapper (chromium)',
					files: 1,
					tests: 1,
				},
			])
		} finally {
			scratch.destroy()
		}
	})

	it('collects a file reached only through a second config script', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-config-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'npm run test:core && npm run test:journey',
						'test:core': 'vitest run --project=core',
						'test:journey': 'vitest run --config journey.config.ts --project journey',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
			)
			scratch.write(
				'journey.config.ts',
				"export default { test: { name: 'journey', include: ['tests/journey.test.ts'] } }\n",
			)
			for (const name of ['core', 'journey'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.undiscovered).toEqual([])
			expect(run.json?.projects).toContainEqual(
				expect.objectContaining({
					name: 'journey',
					gate: 'test > test:journey',
					files: 1,
					tests: 1,
				}),
			)
		} finally {
			scratch.destroy()
		}
	})

	it('collects the files selected by each gated config mode', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-mode-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'npm run test:core && npm run test:vue && npm run test:browser',
						'test:core': 'vitest run --project core',
						'test:vue': 'vitest run --config=journey.config.ts --mode=vue',
						'test:browser': 'vitest run --config journey.config.ts --mode browser',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
			)
			scratch.write(
				'journey.config.ts',
				"export default ({ mode }) => ({ test: { name: 'journey', include: ['tests/' + mode + '.test.ts'] } })\n",
			)
			for (const name of ['core', 'vue', 'browser'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.undiscovered).toEqual([])
			expect(run.json?.projects).toContainEqual(
				expect.objectContaining({ name: 'journey', files: 2, tests: 2 }),
			)
		} finally {
			scratch.destroy()
		}
	})

	it('keeps a project in an ungated second config outside another units gate', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-ungated-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'npm run test:core',
						'test:core': 'vitest run --config vite.config.ts',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
			)
			scratch.write(
				'second.config.ts',
				"export default { test: { name: 'orphan', include: ['tests/orphan.test.ts'] } }\n",
			)
			for (const name of ['core', 'orphan'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--config', 'second.config.ts', '--json'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(3)
			expect(run.json?.ungated).toEqual(['orphan'])
			expect(run.json?.undiscovered).toEqual([])
			expect(run.json?.projects).toContainEqual(
				expect.objectContaining({ name: 'core', gate: 'test > test:core', files: 1, tests: 1 }),
			)
		} finally {
			scratch.destroy()
		}
	})

	it('collects an unfiltered universe per unit and lets each gate select separately', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-filters-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'npm run test:core && npm run test:server -- --mode=selected && npm run test:browser',
						'test:core': 'vitest run --project core',
						'test:server': 'vitest run --config=./selected.config.ts --project=server',
						'test:browser':
							'vitest run --config selected.config.ts --mode selected --project browser',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
			)
			scratch.write(
				'selected.config.ts',
				"import { appendFileSync } from 'node:fs'\nappendFileSync('listings', 'listed\\n')\nexport default ({ mode }) => ({ test: { projects: ['server', 'browser', 'excluded'].map((name) => ({ test: { name, include: ['cases/' + mode + '/' + name + '.test.ts'] } })) } })\n",
			)
			scratch.write('tests/core.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			for (const name of ['server', 'browser'])
				scratch.write(
					`cases/selected/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			scratch.write(
				'cases/selected/excluded.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(scratch.read('listings')).toBe('listed\nlisted\nlisted\n')
			expect(run.json?.ungated).toEqual(['excluded'])
			expect(run.json?.projects).toEqual([
				expect.objectContaining({
					name: 'browser',
					gate: 'test > test:browser',
					files: 1,
					tests: 1,
					units: [{ config: 'selected.config.ts', mode: 'selected' }],
				}),
				{ name: 'core', gate: 'test > test:core', files: 1, tests: 1 },
				{
					name: 'excluded',
					files: 1,
					tests: 1,
					units: [{ config: 'selected.config.ts', mode: 'selected' }],
				},
				expect.objectContaining({
					name: 'server',
					gate: 'test > test:server',
					files: 1,
					tests: 1,
					units: [{ config: 'selected.config.ts', mode: 'selected' }],
				}),
			])
			const scoped = runSkillScript(DISCOVERY_SCRIPT, ['--projects', 'core', '--json'], {
				cwd: scratch.path,
			})
			expect(scoped.status).toBe(0)
			expect(scoped.json?.projects).toEqual([
				{ name: 'core', gate: 'test > test:core', files: 1, tests: 1 },
			])
			expect(scratch.read('listings')).toBe('listed\nlisted\nlisted\n')
		} finally {
			scratch.destroy()
		}
	})

	it('lets an unfiltered gate collect beyond another gate on the same unit', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-all-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'vitest run --config "selected config.ts" --project server && vitest run --config="selected config.ts"',
					},
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'server', include: ['tests/server.test.ts'] } }\n",
			)
			scratch.write(
				'selected config.ts',
				"export default { test: { projects: ['server', 'browser'].map((name) => ({ test: { name, include: ['tests/' + name + '.test.ts'] } })) } }\n",
			)
			for (const name of ['server', 'browser'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('same', () => {})\nit('same', () => {})\n",
				)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([
				expect.objectContaining({ name: 'browser', gate: 'test', files: 1, tests: 2 }),
				expect.objectContaining({ name: 'server', gate: 'test', files: 1, tests: 2 }),
			])
		} finally {
			scratch.destroy()
		}
	})

	it('reports a gated project absent from the config as empty', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-absent-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"npm run test:absent","test:absent":"vitest run --project absent"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/sample.test.ts'] } }\n",
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.empty).toEqual(['absent'])
			expect(run.json?.projects).toContainEqual({
				name: 'absent',
				gate: 'test > test:absent',
				files: 0,
				tests: 0,
			})
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a --projects name no project matches without listing a project outside the named set', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-unmatched-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['core', 'other'].map((name) => ({ test: { name, include: ['tests/' + name + '.test.ts'] } })) } }\n",
			)
			scratch.write('tests/core.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			scratch.write(
				'tests/other.test.ts',
				"import { writeFileSync } from 'node:fs'\nimport { it } from 'vitest'\nwriteFileSync('collected', 'yes')\nit('collects', () => {})\n",
			)
			for (const named of ['nosuch', 'core,nosuch', 'no*such']) {
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--projects', named, '--json'], {
					cwd: scratch.path,
				})
				expect.soft(run.status, named + run.stdout + run.stderr).toBe(64)
				expect.soft(run.stderr).toContain(named.includes('*') ? '"no*such"' : '"nosuch"')
				expect.soft(run.stderr).not.toContain('"other"')
				expect.soft(run.stdout).toBe('')
				expect.soft(scratch.has('collected'), named).toBe(false)
			}
			const matched = runSkillScript(DISCOVERY_SCRIPT, ['--projects', 'cor*', '--json'], {
				cwd: scratch.path,
			})
			expect(matched.status).toBe(0)
			expect(matched.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
		} finally {
			scratch.destroy()
		}
	})

	it('removes its listing without leaving a target tmp directory', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-cleanup-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/sample.test.ts'] } }\n",
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			expect(runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path }).status).toBe(0)
			expect(scratch.has('tmp')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})
	it('reads a listing despite bracketed optimizer output', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-output-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"console.log('[vite] (client) [optimizer] dependencies optimized')\nexport default { test: { name: 'core', include: ['tests/sample.test.ts'] } }\n",
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
		} finally {
			scratch.destroy()
		}
	})

	it('retains a real browser instance name under its base project gate', ({ skip }) => {
		skip(!LAUNCHABLE.value, LAUNCH_NOTE)
		const scratch = createScratch({ prefix: 'orkestrel-discovery-instance-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core"}}',
			)
			scratch.write(
				'vite.config.ts',
				"import { playwright } from '@vitest/browser-playwright'\nexport default { test: { name: 'core', include: ['tests/sample.test.ts'], browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] } } }\n",
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.json?.projects).toEqual([
				{ name: 'core (chromium)', gate: 'test', files: 1, tests: 1 },
			])
			expect(run.json?.ungated).toEqual([])
			expect(run.json?.empty).toEqual([])
			expect(run.status).toBe(0)
		} finally {
			scratch.destroy()
		}
	})

	it('lists only the named projects: the universe, the gates, and the rescan', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-scope-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				'{"type":"module","scripts":{"test":"vitest run --project core --project server --project distribution"}}',
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['core', 'server', 'distribution'].map((name) => ({ test: { name, include: ['tests/' + name + '.test.ts'] } })) } }\n",
			)
			for (const name of ['core', 'server']) {
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			}
			scratch.write(
				'tests/distribution.test.ts',
				"import { writeFileSync } from 'node:fs'\nimport { it } from 'vitest'\nwriteFileSync('collected', 'yes')\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--projects', 'core,server', '--json'], {
				cwd: scratch.path,
			})
			expect(scratch.has('collected')).toBe(false)
			expect(run.status).toBe(0)
			expect(run.json?.projects).toEqual([
				{ name: 'core', gate: 'test', files: 1, tests: 1 },
				{ name: 'server', gate: 'test', files: 1, tests: 1 },
			])
			expect(run.json?.undiscovered).toEqual([])
			const control = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(control.status).toBe(0)
			expect(scratch.has('collected')).toBe(true)
		} finally {
			scratch.destroy()
		}
	})

	it('prints the Vitest worker-group diagnostic and keeps exit 2 when listing fails', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-refusal-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write('package.json', '{"type":"module","scripts":{}}')
			scratch.write(
				'vite.config.ts',
				`export default {
	test: { projects: [
		{ test: { name: 'parallel', include: ['tests/sample.test.ts'], maxWorkers: 2 } },
		{ test: { name: 'serial', include: ['tests/sample.test.ts'], maxWorkers: 1, isolate: false } },
	] },
}\n`,
			)
			scratch.write(
				'tests/sample.test.ts',
				"import { it } from 'vitest'\nit('collects', () => {})\n",
			)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(2)
			expect(run.stderr).toContain("have different 'maxWorkers' but same 'sequence.groupOrder'")
			expect(run.stderr).toContain("Provide unique 'sequence.groupOrder' for them.")
			expect(run.stderr.split(/\r\n|\n/u).filter((line) => line !== '').length).toBeLessThanOrEqual(
				13,
			)
			scratch.write(
				'vite.config.ts',
				"throw new Error('Fixture configuration refused')\nexport default {}\n",
			)
			const refused = runSkillScript(DISCOVERY_SCRIPT, [], { cwd: scratch.path })
			expect(refused.status).toBe(2)
			expect(refused.stderr).toContain('Fixture configuration refused')
		} finally {
			scratch.destroy()
		}
	})

	// Budgeted for the whole skills project running beside this checkout-wide census.
	// The probe workbench collects the git-ignored tmp/probes/ tree, so the census names every tracked
	// project and leaves the probe project out: no file under tmp/ reaches it.
	it('reads this checkout: every gated project, its root chain, and the skip markers', () => {
		const tracked = [
			'src:core',
			'src:server',
			'src:bin',
			'policy',
			'config',
			'setup',
			'guides',
			'skills',
			'templates',
			'distribution',
		].join(',')
		const scratch = createScratch({ prefix: 'orkestrel-discovery-census-' })
		try {
			const run = runSkillScript(
				DISCOVERY_SCRIPT,
				['--projects', tracked, '--out', join(scratch.path, 'census.json')],
				{ cwd: WORKSPACE_ROOT },
			)
			expect(run.status).toBe(0)
			expect(run.stdout).toMatch(/^discovery: policy\s+\d+ file\(s\)\s+\d+ test\(s\) gate=test$/mu)
			expect(run.stdout).toMatch(
				/^discovery: config\s+\d+ file\(s\)\s+\d+ test\(s\) gate=test > test:config$/mu,
			)
			expect(run.stdout).not.toMatch(/^discovery: probe\s/mu)
			const report: unknown = JSON.parse(scratch.read('census.json') ?? 'null')
			if (!isRecord(report)) throw new Error('The census file holds no report')
			const projects = report.projects
			if (!isArray(projects)) throw new Error('The census carries no projects')
			const gates = new Map(
				projects.map((project) =>
					isRecord(project) ? [project.name, project.gate] : ['', undefined],
				),
			)
			expect(gates.get('policy')).toBe('test')
			expect(gates.get('skills')).toBe('test')
			expect(gates.get('config')).toBe('test > test:config')
			expect(gates.get('distribution')).toBe('prepublishOnly > test:distribution')
			expect(gates.has('probe')).toBe(false)
			expect(report.ungated).toEqual([])
			expect(report.empty).toEqual([])
			const census = report.census
			if (!isArray(census)) throw new Error('The census carries no file rows')
			const helpers = census.find(
				(entry) => isRecord(entry) && entry.file === 'tests/src/server/helpers.test.ts',
			)
			const skipIf = isRecord(helpers) && isRecord(helpers.markers) ? helpers.markers['.skipIf'] : 0
			expect(skipIf).toBeGreaterThan(0)
		} finally {
			scratch.destroy()
		}
	}, 180_000)

	it.each(DISCOVERY_MARKER_CASES)(
		'counts markers as call forms outside comments and strings: %j',
		(text, markers) => {
			expect(readMarkers(new CodeScanner(text).scan())).toEqual(markers)
		},
	)

	it('counts the marker forms of a collected file and leaves skip and only to lint', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-markers-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/*.test.ts'] } }\n",
			)
			scratch.write('tests/forms.test.ts', DISCOVERY_MARKER_FIXTURE)
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json?.census).toEqual([
				{
					file: 'tests/forms.test.ts',
					projects: ['core'],
					markers: { '.todo': 2, '.skipIf': 1, '.runIf': 1, '.fails': 1, retry: 2, timeout: 3 },
				},
			])
			const text = runSkillScript(DISCOVERY_SCRIPT, [], { cwd: scratch.path })
			expect(text.status).toBe(0)
			expect(text.stdout).toContain(
				'discovery: tests/forms.test.ts .todo×2 .skipIf×1 .runIf×1 .fails×1 retry×2 timeout×3\n',
			)
		} finally {
			scratch.destroy()
		}
	})

	it.each(DISCOVERY_REFUSED_ARGUMENTS)(
		'refuses with the parseArgs message and exit 64: %j',
		(...args) => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-unknown-flag-' })
			try {
				scratch.write('package.json', '{"scripts":{}}')
				scratch.write('vite.config.ts', 'export default {}\n')
				const run = runSkillScript(DISCOVERY_SCRIPT, args, { cwd: scratch.path })
				expect(run.status).toBe(64)
				expect(run.stderr).toContain('discovery: ')
				expect(run.stderr).toContain('usage: discovery.ts')
				expect(run.stdout).toBe('')
			} finally {
				scratch.destroy()
			}
		},
	)

	it('reads the --flag=value form alike with --flag value', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-equals-' })
		try {
			scratch.write('package.json', '{"scripts":{}}')
			scratch.write('vite.config.ts', 'export default {}\n')
			const run = runSkillScript(
				DISCOVERY_SCRIPT,
				['--config=vite.config.ts', '--projects=core', '--json'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('is missing; run npm ci first')
			const absent = runSkillScript(DISCOVERY_SCRIPT, ['--config=absent.config.ts'], {
				cwd: scratch.path,
			})
			expect(absent.status).toBe(64)
			const unknown = runSkillScript(DISCOVERY_SCRIPT, ['--jsno'], { cwd: scratch.path })
			expect(unknown.stderr).toContain("'--jsno'")
			expect(parseArguments(['--projects=a,b', '--json'])).toEqual({
				success: true,
				value: { values: { projects: 'a,b', json: true }, positionals: [] },
			})
		} finally {
			scratch.destroy()
		}
	})

	it('exits 2 naming the Vitest version when its option table lacks a required option', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-help-' })
		try {
			scratch.write('package.json', '{"type":"module","scripts":{"test":"vitest run"}}')
			scratch.write('vite.config.ts', 'export default {}\n')
			scratch.write('node_modules/vitest/vitest.mjs', "console.log('Usage: vitest')\n")
			scratch.write('node_modules/vitest/package.json', '{"name":"vitest","version":"9.9.9"}')
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('Vitest 9.9.9')
			expect(run.stderr).toContain('--reporter, --project, --config, --filesOnly, --staticParse')
			const option: Option = { name: 'reporter', argument: '<name>' }
			expect(readMissingOptions(new Map())).toEqual([
				'--reporter',
				'--project',
				'--config',
				'--filesOnly',
				'--staticParse',
			])
			expect(
				readMissingOptions(
					new Map([
						['--reporter', option],
						['--project', option],
					]),
				),
			).toEqual(['--config', '--filesOnly', '--staticParse'])
		} finally {
			scratch.destroy()
		}
	})

	it('credits a test file to a gate only when node runs it as an argument', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-credit-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
			)
			for (const name of ['core', 'orphan'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			for (const check of ['oxlint tests/orphan.test.ts', 'git add tests/orphan.test.ts']) {
				scratch.write(
					'package.json',
					JSON.stringify({ type: 'module', scripts: { test: 'vitest run', check } }),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect.soft(run.status, check + run.stderr).toBe(3)
				expect.soft(run.json?.undiscovered, check).toEqual(['tests/orphan.test.ts'])
			}
			for (const check of ['node tests/orphan.test.ts', 'node --test tests/orphan.test.ts']) {
				scratch.write(
					'package.json',
					JSON.stringify({ type: 'module', scripts: { test: 'vitest run', check } }),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect.soft(run.status, check + run.stderr).toBe(0)
				expect.soft(run.json?.undiscovered, check).toEqual([])
			}
		} finally {
			scratch.destroy()
		}
	})

	it('reads the test files a node command runs and no other command credits', () => {
		expect(readFileCredits(['node', 'tests/a.test.ts'])).toEqual(['tests/a.test.ts'])
		expect(readFileCredits(['node', '--test', 'tests/a.test.ts', 'tests/b.test.ts'])).toEqual([
			'tests/a.test.ts',
			'tests/b.test.ts',
		])
		expect(readFileCredits(['node', '--experimental-strip-types', 'tests/a.test.ts'])).toEqual([
			'tests/a.test.ts',
		])
		expect(readFileCredits(['node', 'scripts/check.js', 'tests/a.test.ts'])).toEqual([])
		expect(readFileCredits(['node', '-e', 'run()', 'tests/a.test.ts'])).toEqual([])
		expect(readFileCredits(['oxlint', 'tests/a.test.ts'])).toEqual([])
		expect(readFileCredits(['prettier', '--check', 'tests/a.test.ts'])).toEqual([])
		expect(readFileCredits(['git', 'add', 'tests/a.test.ts'])).toEqual([])
	})

	it('refuses watch, dev, and an unqualified --watch as gates', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-watch-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'vite.config.ts',
				"export default { test: { projects: ['core', 'other'].map((name) => ({ test: { name, include: ['tests/' + name + '.test.ts'] } })) } }\n",
			)
			for (const name of ['core', 'other'])
				scratch.write(
					`tests/${name}.test.ts`,
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
			for (const watch of [
				'vitest watch --project other',
				'vitest dev --project other',
				'vitest --watch --project other',
			]) {
				scratch.write(
					'package.json',
					JSON.stringify({
						type: 'module',
						scripts: { test: 'vitest run --project core', 'test:watch': watch },
					}),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect.soft(run.status, watch + run.stderr).toBe(3)
				expect.soft(run.json?.ungated, watch).toEqual(['other'])
			}
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: {
						test: 'vitest run --project core',
						'test:other': 'vitest --watch=false --project other',
					},
				}),
			)
			const gated = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(gated.status).toBe(0)
			expect(gated.json?.ungated).toEqual([])
		} finally {
			scratch.destroy()
		}
	})

	it('classifies run, watch, maintenance, and related commands', () => {
		const options = new Map<string, Option>()
		for (const text of [
			'vitest watch',
			'vitest dev',
			'vitest --watch',
			'vitest -w --project a',
			'vitest --watch=true',
			'vitest list',
			'vitest bench',
			'vitest --mergeReports',
			'vitest --listTags',
			'vitest --clearCache',
		]) {
			expect
				.soft(readGate(readCommands(text)[0] ?? [], 'test', 'vite.config.ts', options), text)
				.toBeUndefined()
		}
		for (const text of [
			'vitest run',
			'vitest',
			'vitest --watch=false',
			'vitest --watch false',
			'vitest run --watch=false',
		]) {
			expect
				.soft(readGate(readCommands(text)[0] ?? [], 'test', 'vite.config.ts', options), text)
				.toBeDefined()
		}
		expect(() =>
			readGate(['vitest', 'related', 'src/a.ts'], 'test', 'vite.config.ts', options),
		).toThrow('test: Vitest list exposes no related command')
	})

	it.each(DISCOVERY_COMMAND_SHAPES)(
		'reads the gate behind an environment prefix or a redirection: %s',
		(shape) => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-shape-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				scratch.write('package.json', JSON.stringify({ type: 'module', scripts: { test: shape } }))
				scratch.write(
					'vite.config.ts',
					"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
				)
				scratch.write(
					'tests/core.test.ts',
					"import { it } from 'vitest'\nit('collects', () => {})\n",
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect(run.status === 0 ? 0 : run.stderr).toBe(0)
				expect(run.json?.projects).toEqual([{ name: 'core', gate: 'test', files: 1, tests: 1 }])
			} finally {
				scratch.destroy()
			}
		},
	)

	it.each(DISCOVERY_NPM_SHAPES)('follows the script an npm call shape names: %s', (shape) => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-npm-shape-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({
					type: 'module',
					scripts: { test: shape, 'test:unit': 'vitest run --project core' },
				}),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
			)
			scratch.write('tests/core.test.ts', "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status === 0 ? 0 : run.stderr).toBe(0)
			expect(run.json?.projects).toEqual([
				{ name: 'core', gate: 'test > test:unit', files: 1, tests: 1 },
			])
		} finally {
			scratch.destroy()
		}
	})

	it('splits commands past environment prefixes and redirections', () => {
		expect(readCommands('CI=1 NODE_ENV=test vitest run')).toEqual([['vitest', 'run']])
		expect(readCommands('cross-env CI=1 vitest run --project "a b"')).toEqual([
			['vitest', 'run', '--project', 'a b'],
		])
		expect(readCommands('vitest run > out.txt 2>&1')).toEqual([['vitest', 'run']])
		expect(readCommands('vitest run 2>&1 | tee log.txt')).toEqual([
			['vitest', 'run'],
			['tee', 'log.txt'],
		])
		expect(readCommands('vitest run >> out.txt && echo done')).toEqual([
			['vitest', 'run'],
			['echo', 'done'],
		])
		expect(readCommands('vitest run < in.txt 2> err.txt')).toEqual([['vitest', 'run']])
		expect(readCommands('vitest run &> all.txt')).toEqual([['vitest', 'run']])
		expect(readCommands('CI=1')).toEqual([[]])
	})

	it('lists the script calls of npm run, run-script, test, and t', () => {
		const invocations = listInvocations(
			readCommands(
				'npm run -s a && npm run --silent b -- --x && npm run-script c && npm test -- y && npm t && npm ls',
			),
		)
		expect(invocations.map(({ name, args, shorthand }) => [name, args, shorthand])).toEqual([
			['a', [], false],
			['b', ['--x'], false],
			['c', [], false],
			['test', ['y'], true],
			['test', [], true],
		])
	})

	it('derives gates and file credits in visit order, the earliest chain winning', () => {
		const options = new Map<string, Option>()
		const gates = readGates(
			{
				test: 'npm run a && npm run b',
				a: 'vitest run --project one',
				b: 'vitest run --project two && node tests/x.test.ts',
				first: 'node tests/x.test.ts && node --test tests/y.test.ts tests/z.test.ts',
			},
			'vite.config.ts',
			options,
		)
		expect(gates.units.map(({ chain, projects }) => [chain, projects])).toEqual([
			['test > b', ['two']],
			['test > a', ['one']],
		])
		expect(Object.fromEntries(gates.files)).toEqual({
			'tests/x.test.ts': 'test > b',
			'tests/y.test.ts': 'first',
			'tests/z.test.ts': 'first',
		})
		const shorthand = readGates(
			{ ci: 'npm test', test: 'vitest run --project one' },
			'vite.config.ts',
			options,
		)
		expect(shorthand.units.map(({ chain }) => chain)).toEqual(['ci > test', 'test'])
	})

	it('reports every test and spec file under tests that no project collects', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-spec-' })
		try {
			scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
			scratch.write(
				'package.json',
				JSON.stringify({ type: 'module', scripts: { test: 'vitest run' } }),
			)
			scratch.write(
				'vite.config.ts',
				"export default { test: { name: 'core', include: ['tests/core.test.ts'] } }\n",
			)
			for (const file of [
				'tests/core.test.ts',
				'tests/extra.spec.ts',
				'tests/view.test.tsx',
				'tests/tmp/hidden.test.ts',
				'tests/node_modules/skipped.test.ts',
			])
				scratch.write(file, "import { it } from 'vitest'\nit('collects', () => {})\n")
			const run = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.json?.undiscovered).toEqual([
				'tests/extra.spec.ts',
				'tests/tmp/hidden.test.ts',
				'tests/view.test.tsx',
			])
		} finally {
			scratch.destroy()
		}
	})

	it('narrows the gates to the named projects and drops a gate that reaches none', () => {
		const options = new Map<string, Option>()
		const gates = readGates(
			{
				all: 'vitest run',
				core: 'vitest run --project core',
				both: 'vitest run --project core --project=other -- --project outside',
				negated: 'vitest run --project !core',
				wild: 'vitest run --project "co*"',
				other: 'vitest run --project other',
			},
			'vite.config.ts',
			options,
		).units
		expect(narrowGates(gates, [])).toBe(gates)
		expect(narrowGates(gates, ['core']).map(({ chain, args }) => [chain, args])).toEqual([
			['all', ['--config', 'vite.config.ts', '--project', 'core']],
			['core', ['--config', 'vite.config.ts', '--project', 'core']],
			['both', ['--config', 'vite.config.ts', '--project', 'core', '--', '--project', 'outside']],
			['wild', ['--config', 'vite.config.ts', '--project', 'core']],
		])
		const patterned = narrowGates(gates, ['cor*'])
		expect(patterned.map(({ chain }) => chain)).toEqual([
			'all',
			'core',
			'both',
			'negated',
			'wild',
			'other',
		])
		expect(patterned.find(({ chain }) => chain === 'all')?.args).toEqual([
			'--config',
			'vite.config.ts',
			'--project',
			'cor*',
		])
		expect(patterned.find(({ chain }) => chain === 'other')?.args).toEqual(
			gates.find(({ chain }) => chain === 'other')?.args,
		)
	})

	it('matches project filters the way Vitest does and swaps project flags', () => {
		expect(matchesProjectFilter(['web'], 'web (chromium)')).toBe(true)
		expect(matchesProjectFilter(['!web'], 'web (chromium)')).toBe(false)
		expect(matchesProjectFilter(['CORE'], 'core')).toBe(true)
		expect(matchesProjectFilter(['src:*'], 'src:core')).toBe(true)
		expect(matchesProjectFilter(['src:*'], 'app:core')).toBe(false)
		expect(matchesProjectFilter(['!a', 'b'], 'b')).toBe(true)
		expect(matchesProjectFilter(['!a'], 'b')).toBe(true)
		expect(matchesProjectFilter([], 'x')).toBe(true)
		expect(matchesWildcard('a.b', 'axb')).toBe(false)
		expect(matchesWildcard('a*c', 'abbc')).toBe(true)
		expect(matchesWildcard('a*c', 'abbd')).toBe(false)
		expect(
			replaceProjects(
				['--config', 'x', '--project', 'a', '--project=b', '--mode', 'm', '--', '--project', 'z'],
				['c', 'd'],
			),
		).toEqual([
			'--config',
			'x',
			'--mode',
			'm',
			'--project',
			'c',
			'--project',
			'd',
			'--',
			'--project',
			'z',
		])
	})

	it('normalizes slashes', () => {
		expect(normalizeSlashes('a\\b\\c.ts')).toBe('a/b/c.ts')
		expect(normalizeSlashes('a/b')).toBe('a/b')
	})

	it('lists files with forward slashes, skipping the excluded names exactly and at any depth', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-walk-' })
		try {
			scratch.write('src/a.ts', '')
			scratch.write('src/deep/b.ts', '')
			scratch.write('src/dist/c.ts', '')
			scratch.write('node_modules/pkg/index.js', '')
			scratch.write('tmp/probe.ts', '')
			const root = normalizeSlashes(scratch.path)
			const paths = listFiles(scratch.path).map((file) => file.path.slice(root.length + 1))
			expect(paths.every((path) => !path.includes('\\'))).toBe(true)
			expect(paths.sort()).toEqual(['src/a.ts', 'src/deep/b.ts'])
			expect(listFiles(scratch.path, new Set()).length).toBe(5)
			expect(listFiles(scratch.path).every((file) => typeof file.modified === 'number')).toBe(true)
			expect(() => listFiles(`${scratch.path}/absent`)).toThrow(/ENOENT/u)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a missing configuration, a flag with no value, and a checkout with no local Vitest', () => {
		const scratch = createScratch({ prefix: 'orkestrel-discovery-' })
		try {
			expect(
				runSkillScript(DISCOVERY_SCRIPT, ['--config', 'absent.config.ts'], { cwd: WORKSPACE_ROOT })
					.status,
			).toBe(64)
			expect(
				runSkillScript(DISCOVERY_SCRIPT, ['--config', '--json'], { cwd: WORKSPACE_ROOT }).status,
			).toBe(64)
			scratch.write('package.json', '{"scripts":{"test":"vitest run --project a"}}')
			scratch.write('vite.config.ts', 'export default {}\n')
			expect(runSkillScript(DISCOVERY_SCRIPT, [], { cwd: scratch.path }).status).toBe(2)
		} finally {
			scratch.destroy()
		}
	})

	describe('readPlace', () => {
		it('counts lines by line feeds alone and columns in UTF-16 code units after U+2028 and an astral glyph', () => {
			const text = 'a b\n\u{1F600}x'
			const lines = indexLines(text)
			expect(lines).toEqual([0, 4])
			expect(readPlace(lines, 0)).toEqual({ line: 1, column: 1 })
			expect(readPlace(lines, 2)).toEqual({ line: 1, column: 3 })
			expect(readPlace(lines, 3)).toEqual({ line: 1, column: 4 })
			expect(readPlace(lines, 6)).toEqual({ line: 2, column: 3 })
		})

		it('converts an Oxlint label byte offset to the UTF-16 offset it marks', () => {
			const bytes = Buffer.from('ü\u{1F600}x', 'utf8')
			expect(readTextOffset(bytes, 0)).toBe(0)
			expect(readTextOffset(bytes, 2)).toBe(1)
			expect(readTextOffset(bytes, 6)).toBe(3)
		})
	})

	describe('listMirrors', () => {
		it('resolves the module each test file mirrors and leaves an unmirrored file without one', () => {
			expect(listMirrors('tests/src/core/Abort.test.ts')).toEqual([
				'src/core/Abort.ts',
				'src/core/Abort.tsx',
				'src/core/Abort.mts',
				'src/core/Abort.cts',
			])
			expect(listMirrors('tests/app/server/handlers.test.ts')[0]).toBe('app/server/handlers.ts')
			expect(listMirrors('tests/agents/skills/orkestrel-harden/scripts/discovery.test.ts')).toEqual(
				['.agents/skills/orkestrel-harden/scripts/discovery.ts'],
			)
			expect(listMirrors('tests/setupServer.test.ts')).toEqual(['tests/setupServer.ts'])
			expect(listMirrors('tests/src/core/integration.test.ts')).toEqual([])
			expect(listMirrors('tests/integration.test.ts')).toEqual([])
			expect(listMirrors('tests/config.test.ts')).toEqual([])
		})

		it('matches a subject by any identifier word it holds', () => {
			const names = new Set(['Widget', 'readWidget', 'widget'])
			expect(matchesSubject('readWidget over a name', names)).toBe(true)
			expect(matchesSubject('`Widget`#name', names)).toBe(true)
			expect(matchesSubject('Gadget', names)).toBe(false)
			expect(matchesSubject('the readWidgets', names)).toBe(false)
		})
	})

	describe('renderReport', () => {
		it('writes the report as JSON with one case per line, and splits linted paths by a budget', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: ['A'],
				title: 'returns one',
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const text = renderReport({ config: 'vite.config.ts' }, [row, { ...row, line: 3 }])
			expect(JSON.parse(text)).toEqual({
				config: 'vite.config.ts',
				cases: [row, { ...row, line: 3 }],
			})
			expect(text.split('\n').filter((line) => line.startsWith('{"project"'))).toHaveLength(2)
			expect(JSON.parse(renderReport({ config: 'x' }, []))).toEqual({ config: 'x', cases: [] })
			expect(renderReport({ config: 'x' }, undefined)).toBe('{"config":"x"}\n')
			expect(chunkPaths(['aaa', 'bbb', 'ccc'], 8)).toEqual([['aaa', 'bbb'], ['ccc']])
			expect(chunkPaths(['abcdefghij', 'k'], 4)).toEqual([['abcdefghij'], ['k']])
		})

		it('refuses a reader record whose fields do not hold their declared types', () => {
			expect(isReaderRecord({ record: 'file' })).toBe(true)
			expect(isReaderRecord({ record: 'export', name: 'Widget' })).toBe(true)
			expect(isReaderRecord({ record: 'export' })).toBe(false)
			expect(isReaderRecord({ record: 'alias', name: 'spec', suite: false, start: 0 })).toBe(false)
			expect(isReaderRecord({ record: 'call', start: '0' })).toBe(false)
			expect(isReaderRecord({ record: 'namespace', name: 'vitest' })).toBe(true)
			expect(isReaderRecord({ record: 'rename', name: 'spec' })).toBe(false)
			expect(isReaderRecord({ record: 'rename', name: 'spec', imported: 'it' })).toBe(true)
			expect(isReaderRecord('{"record":"file"}')).toBe(false)
		})
	})

	// One scratch workspace and one register run serve every case of this block; the run lists two
	// projects, so it carries a census listing, a file listing, a static listing, and a lint pass.
	const REGISTER = new TestHolder<{ readonly run: TestSkillRun; readonly out: string }>()

	describe('readDelayControl', () => {
		it('returns the reason a comment on the call line or the line before it gives, and undefined elsewhere', () => {
			const text = [
				'// delay-control: before',
				'wait()',
				'wait() // delay-control: same',
				'wait()',
				'// delay-control:   ',
				'wait()',
				'/* note',
				'   delay-control: inside block */',
				'wait()',
				'// delay-control: far',
				'step()',
				'wait()',
				'',
			].join('\r\n')
			const comments = [
				'// delay-control: before',
				'// delay-control: same',
				'// delay-control:   ',
				'/* note\r\n   delay-control: inside block */',
				'// delay-control: far',
			].map((comment) => {
				const at = text.indexOf(comment)
				const value = comment.startsWith('/*') ? comment.slice(2, -2) : comment.slice(2)
				return { value, range: [at, at + comment.length] as const }
			})
			const lines = indexLines(text)
			const calls = [...text.matchAll(/^wait\(\)/gmu)].map((match) =>
				readDelayControl(lines, comments, text, match.index),
			)
			expect(calls).toEqual(['before', 'same', undefined, undefined, 'inside block', undefined])
		})

		it('renders one line per control and none for a row without controls', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/control.test.ts',
				line: 3,
				column: 2,
				path: ['Controls'],
				title: 'expires the timeout',
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const controls = [{ call: 'waitForDelay', line: 5, reason: 'proves timeout expiry' }]
			expect(renderControls({ ...row, controls })).toEqual([
				'discovery: tests/control.test.ts:5 [alpha] Controls > expires the timeout delay-control waitForDelay: proves timeout expiry',
			])
			expect(renderControls(row)).toEqual([])
		})
	})

	describe('collectCases', () => {
		beforeAll(() => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-cases-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				for (const [path, text] of Object.entries(buildDiscoveryCaseFiles()))
					scratch.write(path, text)
				const run = runSkillScript(
					DISCOVERY_SCRIPT,
					['--cases', '--json', '--out', 'report.json'],
					{
						cwd: scratch.path,
					},
				)
				REGISTER.hold({ run, out: readFileSync(join(scratch.path, 'report.json'), 'utf8') })
			} finally {
				scratch.destroy()
			}
		}, 180_000)
		afterAll(() => {
			REGISTER.clear()
		})

		it('lists every form with its project, place, path, form, and markers, and exits 3 on a flag', () => {
			const { run } = REGISTER.value
			expect(run.status).toBe(3)
			const runtime = expect.stringContaining('built at runtime')
			const base = { project: 'alpha', file: 'tests/forms.test.ts', column: 2, path: ['Forms'] }
			const listed = { ...base, form: 'literal', markers: [], listed: true, flags: [] }
			const skipped = { ...listed, listed: false, reason: 'skip' }
			expect(readCaseRows(run.json, 'tests/forms.test.ts')).toEqual([
				{ ...listed, line: 10, title: 'returns a literal title' },
				{ ...listed, line: 11, title: 'returns a plain template title', markers: ['timeout'] },
				{
					...listed,
					line: 12,
					title: 'returns a template title with ${label}',
					form: 'template',
					anchor: { line: 12, column: 2, last: 12 },
					flags: [{ flag: 'title', line: 12, message: runtime }],
				},
				{
					...listed,
					line: 13,
					title: "'returns a concatenated title with ' + label",
					form: 'runtime',
					anchor: { line: 13, column: 2, last: 13 },
					flags: [{ flag: 'title', line: 13, message: runtime }],
				},
				{
					...listed,
					line: 14,
					title: 'label',
					form: 'runtime',
					anchor: { line: 14, column: 2, last: 14 },
					flags: [{ flag: 'title', line: 14, message: runtime }],
				},
				{
					...listed,
					line: 15,
					title: 'adds one to %i giving %i',
					form: 'each',
					anchor: { line: 15, column: 27, last: 15 },
				},
				{
					...listed,
					line: 16,
					title: 'adds one to $input giving $output',
					form: 'each',
					anchor: { line: 19, column: 3, last: 20 },
				},
				{
					...listed,
					line: 20,
					title: 'pairs %i with %i through test.for',
					form: 'each',
					anchor: { line: 20, column: 20, last: 20 },
				},
				{ ...listed, line: 21, title: 'reads the root through a test-prefixed extend' },
				{ ...listed, line: 22, title: 'reads the root through a Test-suffixed extend' },
				{
					...listed,
					line: 23,
					title: 'reads the root through an unprefixed extend',
					listed: false,
					reason: 'alias',
					flags: [{ flag: 'title', line: 5, message: expect.stringContaining('"withRoot"') }],
				},
				{
					...listed,
					line: 24,
					title: 'runs through a const alias of it',
					listed: false,
					reason: 'alias',
					flags: [{ flag: 'title', line: 2, message: expect.stringContaining('"spec"') }],
				},
				{ ...skipped, line: 25, title: 'lists a todo case', markers: ['.todo'] },
				{ ...skipped, line: 26, title: 'lists a skipped case' },
				{
					...skipped,
					line: 27,
					title: 'lists a skipIf case whose condition holds',
					markers: ['.skipIf'],
				},
				{
					...skipped,
					line: 28,
					title: 'lists a skipIf case whose condition fails',
					markers: ['.skipIf'],
				},
				{
					...skipped,
					line: 29,
					title: 'lists a runIf case whose condition holds',
					markers: ['.runIf'],
				},
				{
					...skipped,
					line: 30,
					title: 'lists a runIf case whose condition fails',
					markers: ['.runIf'],
				},
				{ ...listed, line: 31, title: 'returns a glyph title \u{1F600}' },
				{
					...listed,
					line: 31,
					column: 59,
					title: 'returns the case after the glyph',
					markers: ['retry'],
				},
				{
					...listed,
					line: 34,
					path: ['Each suite %s'],
					title: 'reads the suite parameter',
					form: 'each',
					anchor: { line: 34, column: 2, last: 34 },
				},
			])
		})

		it('lists a mirrored proof once per project and flags the subject that names no export', () => {
			const { run } = REGISTER.value
			const rows = readCaseRows(run.json, 'tests/src/widget.test.ts')
			const orphan = { flag: 'orphan', subject: 'Gadget', module: 'src/widget.ts' }
			expect(rows).toEqual(
				['alpha', 'beta'].flatMap((project) =>
					[
						{ line: 3, path: ['Widget'], title: 'returns its name', flags: [] },
						{
							line: 6,
							path: ['readWidget over a name'],
							title: 'returns the name it reads',
							flags: [],
						},
						{ line: 9, path: ['widget module'], title: 'reads the module by its stem', flags: [] },
						{ line: 12, path: ['Gadget'], title: 'returns a gadget', flags: [orphan] },
					].map((row) => ({
						project,
						file: 'tests/src/widget.test.ts',
						column: 2,
						form: 'literal',
						markers: [],
						listed: true,
						...row,
					})),
				),
			)
			expect(
				readCaseRows(run.json, 'tests/src/barrel.test.ts').map((row) => isRecord(row) && row.flags),
			).toEqual([[], []])
		})

		it('flags a title the title rule refuses and leaves its conforming twin', () => {
			const rows = readCaseRows(REGISTER.value.run.json, 'tests/title.test.ts')
			expect(rows.map((row) => isRecord(row) && [row.title, row.flags])).toEqual([
				[
					'should return one',
					[{ flag: 'title', line: 3, message: expect.stringContaining('Drop "should"') }],
				],
				['returns one', []],
			])
		})

		it('flags a literal full name another file of the project registers, and leaves a table row and a unique title', () => {
			const { json } = REGISTER.value.run
			const [first, second] = ['tests/dup/first.test.ts', 'tests/dup/second.test.ts'].map((file) =>
				readCaseRows(json, file).map((row) => isRecord(row) && [row.line, row.form, row.flags]),
			)
			expect(first).toEqual([
				[3, 'literal', [{ flag: 'duplicate', places: ['tests/dup/second.test.ts:5'] }]],
				[4, 'each', []],
				[5, 'literal', []],
			])
			expect(second).toEqual([
				[3, 'each', []],
				[4, 'literal', []],
				[5, 'literal', [{ flag: 'duplicate', places: ['tests/dup/first.test.ts:3'] }]],
			])
		})

		it('flags an inline callback with no assertion and reads a callback passed by reference as unread', () => {
			const rows = readCaseRows(REGISTER.value.run.json, 'tests/assert.test.ts')
			expect(rows.map((row) => isRecord(row) && [row.line, row.markers, row.flags])).toEqual([
				[6, [], [{ flag: 'unasserted', lines: [6, 8] }]],
				[9, [], []],
				[10, [], []],
				[11, [], []],
				[12, ['unread'], []],
			])
		})

		it('flags a fixed delay with its line and leaves a wait on a settled promise', () => {
			const rows = readCaseRows(REGISTER.value.run.json, 'tests/delay.test.ts')
			expect(rows.map((row) => isRecord(row) && [row.line, row.flags])).toEqual([
				[3, [{ flag: 'delay', call: 'setTimeout', line: 4 }]],
				[7, []],
			])
		})

		it('lists a delay a delay-control comment admits under controls, prints it, and exits 0 on a clean control suite', () => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-control-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const files = buildDiscoveryCaseFiles()
				for (const path of ['package.json', 'vite.config.ts', '.oxlintrc.json'])
					scratch.write(path, files[path] ?? '')
				scratch.write(
					'tests/control.test.ts',
					[
						"import { describe, expect, it } from 'vitest'",
						"describe('Controls', () => {",
						"\tit('expires the timeout', async () => {",
						'\t\t// delay-control: proves timeout expiry',
						'\t\tawait new Promise((done) => setTimeout(done, 1))',
						'\t\texpect(1).toBe(1)',
						'\t})',
						"\tit('closes the abort window', async () => {",
						'\t\tawait new Promise((done) => setTimeout(done, 1)) // delay-control: proves abort window',
						'\t\texpect(1).toBe(1)',
						'\t})',
						"\tit('reads a block comment', async () => {",
						'\t\t/* delay-control: proves a block comment */',
						'\t\tawait new Promise((done) => setTimeout(done, 1))',
						'\t\texpect(1).toBe(1)',
						'\t})',
						'})',
						'',
					].join('\n'),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--cases', '--out', 'report.json'], {
					cwd: scratch.path,
				})
				expect([run.status, run.stderr]).toEqual([0, ''])
				const report: unknown = JSON.parse(scratch.read('report.json') ?? 'null')
				const rows = readCaseRows(report, 'tests/control.test.ts')
				expect(rows.map((row) => isRecord(row) && [row.line, row.controls, row.flags])).toEqual([
					[3, [{ call: 'setTimeout', line: 5, reason: 'proves timeout expiry' }], []],
					[8, [{ call: 'setTimeout', line: 9, reason: 'proves abort window' }], []],
					[12, [{ call: 'setTimeout', line: 14, reason: 'proves a block comment' }], []],
				])
				expect(run.stdout).toContain('flagged=0')
				expect(run.stdout).toContain(
					'discovery: tests/control.test.ts:5 [alpha] Controls > expires the timeout delay-control setTimeout: proves timeout expiry',
				)
				expect(run.stdout).toContain(
					'discovery: tests/control.test.ts:9 [alpha] Controls > closes the abort window delay-control setTimeout: proves abort window',
				)
			} finally {
				scratch.destroy()
			}
		}, 120_000)

		it('still flags a delay whose control has no reason, sits in a string, or sits two lines above, and exits 3', () => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-uncontrolled-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const files = buildDiscoveryCaseFiles()
				for (const path of ['package.json', 'vite.config.ts', '.oxlintrc.json'])
					scratch.write(path, files[path] ?? '')
				scratch.write(
					'tests/uncontrolled.test.ts',
					[
						"import { describe, expect, it } from 'vitest'",
						"describe('Uncontrolled', () => {",
						"\tit('gives no reason', async () => {",
						'\t\t// delay-control:',
						'\t\tawait new Promise((done) => setTimeout(done, 1))',
						'\t\texpect(1).toBe(1)',
						'\t})',
						"\tit('gives a blank reason', async () => {",
						'\t\t// delay-control:   ',
						'\t\tawait new Promise((done) => setTimeout(done, 1))',
						'\t\texpect(1).toBe(1)',
						'\t})',
						"\tit('writes the control in a string', async () => {",
						"\t\tawait new Promise((done) => setTimeout(done, 1, '// delay-control: fake'))",
						'\t\texpect(1).toBe(1)',
						'\t})',
						"\tit('writes the control too far above', async () => {",
						'\t\t// delay-control: too far',
						'\t\texpect(1).toBe(1)',
						'\t\tawait new Promise((done) => setTimeout(done, 1))',
						'\t})',
						"\tit('keeps the next line flagged past a trailing comment', async () => {",
						'\t\tawait new Promise((done) => setTimeout(done, 1)) // delay-control: first only',
						'\t\tawait new Promise((done) => setTimeout(done, 1))',
						'\t\texpect(1).toBe(1)',
						'\t})',
						'})',
						'',
					].join('\n'),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--cases', '--json'], { cwd: scratch.path })
				expect(run.status).toBe(3)
				const rows = readCaseRows(run.json, 'tests/uncontrolled.test.ts')
				expect(rows.map((row) => isRecord(row) && [row.line, row.controls, row.flags])).toEqual([
					[3, undefined, [{ flag: 'delay', call: 'setTimeout', line: 5 }]],
					[8, undefined, [{ flag: 'delay', call: 'setTimeout', line: 10 }]],
					[13, undefined, [{ flag: 'delay', call: 'setTimeout', line: 14 }]],
					[17, undefined, [{ flag: 'delay', call: 'setTimeout', line: 20 }]],
					[
						22,
						[{ call: 'setTimeout', line: 23, reason: 'first only' }],
						[{ flag: 'delay', call: 'setTimeout', line: 24 }],
					],
				])
			} finally {
				scratch.destroy()
			}
		}, 120_000)

		it('reads a namespace member, an import alias, and an alias of another module as listed cases with no drift', () => {
			const { json } = REGISTER.value.run
			const listed = {
				project: 'alpha',
				column: 2,
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const namespace = { ...listed, file: 'tests/namespace.test.ts', path: ['Namespace'] }
			expect(readCaseRows(json, 'tests/namespace.test.ts')).toEqual([
				{ ...namespace, line: 4, title: 'runs through a test-named namespace' },
				{
					...namespace,
					line: 5,
					title: 'skips through another namespace',
					listed: false,
					reason: 'skip',
				},
				{ ...namespace, line: 6, title: 'runs through another namespace' },
			])
			const alias = { ...listed, file: 'tests/alias.test.ts', path: ['Alias'] }
			expect(readCaseRows(json, 'tests/alias.test.ts')).toEqual([
				{
					...alias,
					line: 4,
					title: 'runs through an import alias',
					flags: [{ flag: 'title', line: 1, message: expect.stringContaining('"spec"') }],
				},
				{ ...alias, line: 5, title: 'runs through an alias of another module' },
			])
		})

		it('flags drift where the static list counts a comma callee case, and counts list-only calls without drift', () => {
			const { json } = REGISTER.value.run
			expect(readCaseRows(json, 'tests/drift.test.ts')).toEqual([
				{
					project: 'alpha',
					file: 'tests/drift.test.ts',
					line: 4,
					column: 2,
					path: ['Drift'],
					title: 'runs through a named import',
					form: 'literal',
					markers: [],
					listed: true,
					flags: [{ flag: 'drift', reader: 1, list: 2 }],
				},
			])
			const helper = {
				project: 'alpha',
				file: 'tests/helpers.test.ts',
				line: 6,
				column: 10,
				path: ['Helpers'],
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			expect(readCaseRows(json, 'tests/helpers.test.ts')).toEqual([
				{ ...helper, line: 5, column: 2, title: 'reads two list-only calls' },
				{ ...helper, title: 'alpha', call: 'tested.includes' },
				{ ...helper, line: 7, title: 'beta', call: 'testName' },
			])
			expect(json?.titles).toEqual([])
		})

		it('writes the report --json prints to the --out file with one case per line', () => {
			const { run, out } = REGISTER.value
			expect(JSON.parse(out)).toEqual(run.json)
			const cases = run.json?.cases
			expect(out.split('\n').filter((line) => line.startsWith('{"project"'))).toHaveLength(
				isArray(cases) ? cases.length : -1,
			)
		})

		it('names the linter refusal with exit 2 when the policy plugin declares no title rule', () => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-cases-plugin-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const files = buildDiscoveryCaseFiles()
				for (const path of ['package.json', 'vite.config.ts', 'tests/title.test.ts'])
					scratch.write(path, files[path] ?? '')
				scratch.write('stub.mjs', "export default { meta: { name: 'policy' }, rules: {} }\n")
				scratch.write(
					'.oxlintrc.json',
					JSON.stringify({ jsPlugins: [{ name: 'policy', specifier: './stub.mjs' }] }),
				)
				const run = runSkillScript(DISCOVERY_SCRIPT, ['--cases'], { cwd: scratch.path })
				expect(run.status).toBe(2)
				expect(run.stderr).toContain("Rule 'no-malformed-title' not found in plugin 'policy'")
				expect(run.stdout).not.toContain('discovery: cases')
			} finally {
				scratch.destroy()
			}
		}, 120_000)

		it('refuses an --out path outside .json with exit 64 and a workspace with no lint config with exit 2, and lists a named project past a unit that lacks it', () => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-cases-refusal-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const files = buildDiscoveryCaseFiles()
				for (const path of ['package.json', 'vite.config.ts', 'tests/title.test.ts'])
					scratch.write(path, files[path] ?? '')
				const text = runSkillScript(DISCOVERY_SCRIPT, ['--cases', '--out', 'report.txt'], {
					cwd: scratch.path,
				})
				expect(text.status).toBe(64)
				expect(text.stderr).toContain('--out takes FILE.json, not "report.txt"')
				const bare = runSkillScript(DISCOVERY_SCRIPT, ['--cases'], { cwd: scratch.path })
				expect(bare.status).toBe(2)
				expect(bare.stderr).toContain('--cases needs ".oxlintrc.json" as JSON')
				const census = runSkillScript(DISCOVERY_SCRIPT, ['--json'], { cwd: scratch.path })
				expect(census.status).toBe(0)
				expect(census.json?.cases).toBeUndefined()
				scratch.write('.oxlintrc.json', files['.oxlintrc.json'] ?? '')
				scratch.write(
					'package.json',
					JSON.stringify({
						type: 'module',
						scripts: { test: 'vitest run && vitest run --config other.config.ts' },
					}),
				)
				scratch.write(
					'other.config.ts',
					"export default { test: { name: 'gamma', include: ['other/*.test.ts'] } }\n",
				)
				scratch.write('other/gamma.test.ts', files['tests/title.test.ts'] ?? '')
				const named = runSkillScript(
					DISCOVERY_SCRIPT,
					['--cases', '--json', '--projects', 'alpha'],
					{
						cwd: scratch.path,
					},
				)
				expect(named.status).toBe(3)
				const cases = named.json?.cases
				expect(
					isArray(cases) ? cases.map((row) => isRecord(row) && [row.project, row.file]) : [],
				).toEqual([
					['alpha', 'tests/title.test.ts'],
					['alpha', 'tests/title.test.ts'],
				])
			} finally {
				scratch.destroy()
			}
		}, 120_000)
	})

	// One scratch workspace serves the CLI cases of this block: one Vitest run with locations and one
	// without, and one register run over each report.
	const JOINED = new TestHolder<{
		readonly located: TestSkillRun
		readonly bare: TestSkillRun
		readonly run: TestSkillRun
		readonly blind: TestSkillRun
		readonly report: string
	}>()

	describe('joinReport', () => {
		beforeAll(() => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-report-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				for (const [path, text] of Object.entries(buildDiscoveryReportFiles()))
					scratch.write(path, text)
				const vitest = ['run', '--reporter=json']
				const options = { cwd: scratch.path }
				const located = runSkillScript(
					VITEST,
					[...vitest, '--outputFile=report.json', '--includeTaskLocation'],
					options,
				)
				const bare = runSkillScript(VITEST, [...vitest, '--outputFile=bare.json'], options)
				const cases = ['--cases', '--json', '--report']
				const run = runSkillScript(
					DISCOVERY_SCRIPT,
					[...cases, 'report.json', '--bound', '100'],
					options,
				)
				const blind = runSkillScript(DISCOVERY_SCRIPT, [...cases, 'bare.json'], options)
				JOINED.hold({
					located,
					bare,
					run,
					blind,
					report: readFileSync(join(scratch.path, 'report.json'), 'utf8'),
				})
			} finally {
				scratch.destroy()
			}
		}, 240_000)
		afterAll(() => {
			JOINED.clear()
		})

		it('joins a literal case by full name and a table or runtime case by its anchor, with the worst status and the run count', () => {
			const { located, run } = JOINED.value
			expect(located.status).toBe(1)
			expect(run.status).toBe(3)
			const rows = readCaseRows(run.json, 'tests/join.test.ts')
			expect(
				rows.map(
					(row) =>
						isRecord(row) && [
							row.line,
							row.title,
							row.call,
							row.join,
							row.status,
							row.runs,
							row.note,
						],
				),
			).toEqual([
				[6, 'returns one', undefined, 'joined', 'passed', 1, undefined],
				[7, 'twin', undefined, 'joined', 'passed', 1, undefined],
				[8, 'fails on purpose', undefined, 'joined', 'failed', 1, undefined],
				[9, 'skips a literal case', undefined, 'joined', 'skipped', 1, undefined],
				[10, 'lists a todo case', undefined, 'joined', 'skipped', 1, undefined],
				[11, 'reads %i as one', undefined, 'joined', 'failed', 2, undefined],
				[12, 'pairs %i through test.for', undefined, 'joined', 'passed', 2, undefined],
				[13, 'label', undefined, 'joined', 'passed', 1, undefined],
				[14, 'returns a template title with ${label}', undefined, 'joined', 'passed', 1, undefined],
				[15, "label + ' concurrently'", undefined, 'joined', 'passed', 1, undefined],
				[16, 'reads a tagged row $input', undefined, 'joined', 'passed', 1, undefined],
				[20, 'reads a list-only call', undefined, 'joined', 'passed', 1, undefined],
				[20, 'alpha', 'tested.includes', 'unreported', undefined, undefined, undefined],
				[23, 'reads %i across wrapped arguments', undefined, 'joined', 'passed', 2, undefined],
				[29, 'reads the suite parameter', undefined, 'joined', 'passed', 2, undefined],
			])
			expect(rows.map((row) => isRecord(row) && row.anchor)).toEqual([
				undefined,
				{ line: 7, column: 2, last: 7 },
				undefined,
				undefined,
				undefined,
				{ line: 11, column: 21, last: 11 },
				{ line: 12, column: 22, last: 12 },
				{ line: 13, column: 2, last: 13 },
				{ line: 14, column: 2, last: 14 },
				{ line: 15, column: 5, last: 15 },
				{ line: 19, column: 3, last: 20 },
				undefined,
				undefined,
				{ line: 23, column: 21, last: 26 },
				{ line: 29, column: 2, last: 29 },
			])
		})

		it('finds the row whose anchor a location equals, else the latest anchor of its column whose lines through last hold the line', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: [],
				title: 'reads %i',
				form: 'each',
				markers: [],
				listed: true,
				flags: [],
			}
			const outer = { ...row, anchor: { line: 2, column: 9, last: 7 } }
			const inner = { ...row, line: 4, anchor: { line: 4, column: 9, last: 5 } }
			const other = { ...row, line: 3, anchor: { line: 3, column: 4, last: 3 } }
			const rows = [outer, other, inner]
			expect(findAnchored(rows, { line: 2, column: 9 })).toBe(outer)
			expect(findAnchored(rows, { line: 3, column: 9 })).toBe(outer)
			expect(findAnchored(rows, { line: 3, column: 4 })).toBe(other)
			expect(findAnchored(rows, { line: 5, column: 9 })).toBe(inner)
			expect(findAnchored(rows, { line: 7, column: 9 })).toBe(outer)
			expect(findAnchored(rows, { line: 8, column: 9 })).toBeUndefined()
			expect(findAnchored(rows, { line: 1, column: 9 })).toBeUndefined()
			expect(findAnchored(rows, { line: 3, column: 5 })).toBeUndefined()
			expect(findAnchored(rows, { line: 4, column: 4 })).toBeUndefined()
			expect(findAnchored([row], { line: 2, column: 2 })).toBeUndefined()
		})

		it('sums the durations of the report cases a row joins, and adds 0 for a case that did not run', () => {
			const { run, report } = JOINED.value
			const parsed: unknown = JSON.parse(report)
			const suites = isRecord(parsed) && isArray(parsed.testResults) ? parsed.testResults : []
			const durations = suites.flatMap((suite) =>
				isRecord(suite) && isArray(suite.assertionResults)
					? suite.assertionResults.flatMap((result) =>
							isRecord(result) &&
							(result.title === 'reads 1 as one' || result.title === 'reads 2 as one') &&
							typeof result.duration === 'number'
								? [result.duration]
								: [],
						)
					: [],
			)
			expect(durations).toHaveLength(2)
			const byLine = new Map(
				readCaseRows(run.json, 'tests/join.test.ts').flatMap((row) =>
					isRecord(row) && row.call === undefined ? [[row.line, row.duration] as const] : [],
				),
			)
			expect(byLine.get(11)).toBeCloseTo(
				(durations[0] ?? Number.NaN) + (durations[1] ?? Number.NaN),
			)
			expect(byLine.get(9)).toBe(0)
			expect(byLine.get(10)).toBe(0)
			expect(typeof byLine.get(6)).toBe('number')
		})

		it('reads a file the report holds under two projects as ambiguous and joins none of its cases', () => {
			const { run } = JOINED.value
			expect(
				readCaseRows(run.json, 'tests/shared/twice.test.ts').map(
					(row) => isRecord(row) && [row.project, row.join, row.status, row.runs],
				),
			).toEqual([
				['alpha', 'ambiguous', undefined, undefined],
				['beta', 'ambiguous', undefined, undefined],
			])
		})

		it('names each report case no row joins as extra, with reason skip for one that did not run', () => {
			const extras = JOINED.value.run.json?.extras
			const read = isArray(extras) ? extras : []
			expect(
				read.map(
					(extra) =>
						isRecord(extra) && [extra.file, extra.path, extra.title, extra.status, extra.reason],
				),
			).toEqual([
				['tests/join.test.ts', ['Join'], 'runs through a comma callee', 'passed', undefined],
				['tests/join.test.ts', ['Join'], 'skips through a comma callee', 'skipped', 'skip'],
			])
			expect(
				read.every(
					(extra) =>
						isRecord(extra) && typeof extra.line === 'number' && typeof extra.column === 'number',
				),
			).toBe(true)
		})

		it('reads each table and runtime row as unreported with the location note when the report carries no location', () => {
			const { bare, blind } = JOINED.value
			expect(bare.status).toBe(1)
			expect(blind.status).toBe(3)
			const rows = readCaseRows(blind.json, 'tests/join.test.ts')
			expect(
				rows.map((row) => isRecord(row) && [row.line, row.call, row.join, row.runs, row.note]),
			).toEqual([
				[6, undefined, 'joined', 2, undefined],
				[7, undefined, 'unreported', undefined, LOCATION_NOTE],
				[8, undefined, 'joined', 1, undefined],
				[9, undefined, 'joined', 1, undefined],
				[10, undefined, 'joined', 1, undefined],
				[11, undefined, 'unreported', undefined, LOCATION_NOTE],
				[12, undefined, 'unreported', undefined, LOCATION_NOTE],
				[13, undefined, 'unreported', undefined, LOCATION_NOTE],
				[14, undefined, 'unreported', undefined, LOCATION_NOTE],
				[15, undefined, 'unreported', undefined, LOCATION_NOTE],
				[16, undefined, 'unreported', undefined, LOCATION_NOTE],
				[20, undefined, 'joined', 1, undefined],
				[20, 'tested.includes', 'unreported', undefined, undefined],
				[23, undefined, 'unreported', undefined, LOCATION_NOTE],
				[29, undefined, 'unreported', undefined, LOCATION_NOTE],
			])
			const extras = blind.json?.extras
			expect(
				(isArray(extras) ? extras : []).map(
					(extra) => isRecord(extra) && [extra.path, extra.title, extra.line],
				),
			).toEqual([
				[['Join'], 'reads 1 as one', undefined],
				[['Join'], 'reads 2 as one', undefined],
				[['Join'], 'pairs 1 through test.for', undefined],
				[['Join'], 'pairs 1 through test.for', undefined],
				[['Join'], 'runtime label', undefined],
				[['Join'], 'returns a template title with runtime label', undefined],
				[['Join'], 'runtime label concurrently', undefined],
				[['Join'], 'reads a tagged row 1', undefined],
				[['Join'], 'runs through a comma callee', undefined],
				[['Join'], 'skips through a comma callee', undefined],
				[['Join'], 'reads 1 across wrapped arguments', undefined],
				[['Join'], 'reads 1 across wrapped arguments', undefined],
				[['Each suite alpha'], 'reads the suite parameter', undefined],
				[['Each suite beta'], 'reads the suite parameter', undefined],
			])
		})

		it('flags long each row of a file whose summed duration passes the bound, and no row of a file under it', () => {
			const { run } = JOINED.value
			const cases = run.json?.cases
			const rows = isArray(cases) ? cases : []
			const long = rows.flatMap((row) =>
				isRecord(row) && isArray(row.flags)
					? row.flags.flatMap((flag) =>
							isRecord(flag) && flag.flag === 'long' ? [[row.file, flag] as const] : [],
						)
					: [],
			)
			expect(long.map(([file]) => file)).toEqual(['tests/slow.test.ts'])
			const flag = long[0]?.[1]
			expect(flag?.bound).toBe(100)
			expect(typeof flag?.duration === 'number' && flag.duration > 100).toBe(true)
			expect(readCaseRows(run.json, 'tests/idle.test.ts')).toHaveLength(2)
			expect(readCaseRows(run.json, 'tests/join.test.ts').length).toBeGreaterThan(0)
		})

		it('reads a report with null durations and locations, and counts the entries that hold each file', () => {
			const read = readReport({
				testResults: [
					{
						name: 'tests/a.test.ts',
						assertionResults: [
							{
								ancestorTitles: ['A'],
								title: 'returns one',
								status: 'passed',
								duration: 1.5,
								location: { line: 2, column: 2 },
							},
							{
								ancestorTitles: [],
								title: 'lists one',
								status: 'todo',
								duration: null,
								location: null,
							},
						],
					},
					{ name: 'tests/a.test.ts', assertionResults: [] },
				],
			})
			expect(read).toEqual({
				success: true,
				value: {
					cases: [
						{
							file: 'tests/a.test.ts',
							path: ['A'],
							title: 'returns one',
							status: 'passed',
							duration: 1.5,
							location: { line: 2, column: 2 },
						},
						{
							file: 'tests/a.test.ts',
							path: [],
							title: 'lists one',
							status: 'todo',
							duration: undefined,
							location: undefined,
						},
					],
					files: new Map([['tests/a.test.ts', 2]]),
				},
			})
		})

		it('refuses a report outside the Vitest shape and names the first entry that breaks it', () => {
			const result = { ancestorTitles: [], title: 'returns one', status: 'passed' }
			expect(readReport({ numTotalTests: 0 })).toEqual({
				success: false,
				error: expect.stringContaining('no "testResults" array'),
			})
			expect(
				readReport({ testResults: [{ name: 'a', assertionResults: [] }, { name: 1 }] }),
			).toEqual({
				success: false,
				error: expect.stringContaining('testResults[1] needs a "name" string'),
			})
			expect(
				[
					{ ...result, duration: '1' },
					{ ...result, location: { line: 1 } },
					{ ...result, ancestorTitles: [1] },
					{ title: 'x' },
				].map((broken) =>
					readReport({ testResults: [{ name: 'a', assertionResults: [result, broken] }] }),
				),
			).toEqual(
				Array.from({ length: 4 }, () => ({
					success: false,
					error: expect.stringContaining('testResults[0].assertionResults[1] needs'),
				})),
			)
		})

		it('computes the worst status, failed before skipped before passed', () => {
			expect(computeStatus(['passed', 'passed'])).toBe('passed')
			expect(computeStatus(['passed', 'skipped'])).toBe('skipped')
			expect(computeStatus(['todo'])).toBe('skipped')
			expect(computeStatus(['pending', 'passed'])).toBe('skipped')
			expect(computeStatus(['skipped', 'failed', 'passed'])).toBe('failed')
		})

		it('reads a file listed under two projects and reported once as ambiguous, a register file the report lacks as unreported, and a file outside the register as extra', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: ['A'],
				title: 'returns one',
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const report: TestReport = {
				cases: [
					{
						file: 'tests/a.test.ts',
						path: ['A'],
						title: 'returns one',
						status: 'passed',
						duration: 1,
						location: undefined,
					},
					{
						file: 'tests/c.test.ts',
						path: [],
						title: 'lists one',
						status: 'todo',
						duration: undefined,
						location: undefined,
					},
					{
						file: 'tests/c.test.ts',
						path: [],
						title: 'lists one',
						status: 'todo',
						duration: undefined,
						location: undefined,
					},
				],
				files: new Map([
					['tests/a.test.ts', 1],
					['tests/c.test.ts', 2],
				]),
			}
			const b = { ...row, file: 'tests/b.test.ts' }
			expect(joinReport([row, { ...row, project: 'beta' }, b], report)).toEqual({
				rows: [
					{ ...row, join: 'ambiguous' },
					{ ...row, project: 'beta', join: 'ambiguous' },
					{ ...b, join: 'unreported' },
				],
				extras: [
					{ file: 'tests/c.test.ts', path: [], title: 'lists one', status: 'todo', reason: 'skip' },
					{ file: 'tests/c.test.ts', path: [], title: 'lists one', status: 'todo', reason: 'skip' },
				],
			})
			expect(joinReport([row], report).rows).toEqual([
				{ ...row, join: 'joined', status: 'passed', duration: 1, runs: 1 },
			])
		})

		it('reads a file the report holds twice as ambiguous while the register lists it under one project', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: ['A'],
				title: 'returns one',
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const entry = {
				file: 'tests/a.test.ts',
				path: ['A'],
				title: 'returns one',
				status: 'passed',
				duration: 1,
				location: undefined,
			}
			const twice: TestReport = {
				cases: [entry, entry],
				files: new Map([['tests/a.test.ts', 2]]),
			}
			const once: TestReport = { cases: [entry], files: new Map([['tests/a.test.ts', 1]]) }
			expect(joinReport([row], twice)).toEqual({
				rows: [{ ...row, join: 'ambiguous' }],
				extras: [],
			})
			expect(joinReport([row], once)).toEqual({
				rows: [{ ...row, join: 'joined', status: 'passed', duration: 1, runs: 1 }],
				extras: [],
			})
		})

		it('reads two literal rows of one project that share a full name as ambiguous and joins neither', () => {
			const first: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: ['A'],
				title: 'returns one',
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const second: CaseRow = { ...first, line: 3 }
			const other: CaseRow = { ...first, line: 4, title: 'returns two' }
			const entry = {
				file: 'tests/a.test.ts',
				path: ['A'],
				title: 'returns one',
				status: 'passed',
				duration: 1,
				location: undefined,
			}
			const report: TestReport = {
				cases: [entry, entry, { ...entry, title: 'returns two' }],
				files: new Map([['tests/a.test.ts', 1]]),
			}
			expect(joinReport([first, second, other], report)).toEqual({
				rows: [
					{ ...first, join: 'ambiguous' },
					{ ...second, join: 'ambiguous' },
					{ ...other, join: 'joined', status: 'passed', duration: 1, runs: 1 },
				],
				extras: [],
			})
		})

		it('flags long a file whose summed duration passes the bound and leaves one that equals it', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: ['A'],
				title: 'returns one',
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const entry = {
				file: 'tests/a.test.ts',
				path: ['A'],
				title: 'returns one',
				status: 'passed',
				location: undefined,
			}
			const report: TestReport = {
				cases: [
					{ ...entry, duration: 2 },
					{ ...entry, duration: 3 },
					{ ...entry, status: 'skipped', duration: undefined },
				],
				files: new Map([['tests/a.test.ts', 1]]),
			}
			expect(flagLong([row], report, 5)).toEqual([row])
			expect(flagLong([row], report, 4.5)).toEqual([
				{ ...row, flags: [{ flag: 'long', duration: 5, bound: 4.5 }] },
			])
			expect(flagLong([{ ...row, file: 'tests/b.test.ts' }], report, 0)).toEqual([
				{ ...row, file: 'tests/b.test.ts' },
			])
			expect(
				renderJoin(
					[
						{ ...row, join: 'joined', flags: [{ flag: 'long', duration: 5, bound: 4.5 }] },
						{ ...row, join: 'unreported' },
					],
					[],
				),
			).toBe('discovery: report joined=1 unreported=1 ambiguous=0 extra=0 long=1')
		})

		it('refuses --report without --cases, --bound without --report, and a bound that is no number with exit 64, and a report that is absent or no Vitest report with exit 2', () => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-report-refusal-' })
			try {
				scratch.write('package.json', '{"scripts":{"test":"vitest run"}}')
				scratch.write('vite.config.ts', 'export default {}\n')
				scratch.write('other.json', '{"numTotalTests":0}')
				const options = { cwd: scratch.path }
				const cases = runSkillScript(DISCOVERY_SCRIPT, ['--report', 'other.json'], options)
				expect(cases.status).toBe(64)
				expect(cases.stderr).toContain('--report joins the case register, so it needs --cases')
				const bound = runSkillScript(DISCOVERY_SCRIPT, ['--cases', '--bound', '5'], options)
				expect(bound.status).toBe(64)
				expect(bound.stderr).toContain('--bound reads the report')
				const number = runSkillScript(
					DISCOVERY_SCRIPT,
					['--cases', '--report', 'other.json', '--bound', '5ms'],
					options,
				)
				expect(number.status).toBe(64)
				expect(number.stderr).toContain('--bound takes MS, a number of milliseconds, not "5ms"')
				const absent = runSkillScript(
					DISCOVERY_SCRIPT,
					['--cases', '--report', 'absent.json'],
					options,
				)
				expect(absent.status).toBe(2)
				expect(absent.stderr).toContain('--report "absent.json" does not exist')
				const other = runSkillScript(
					DISCOVERY_SCRIPT,
					['--cases', '--report', 'other.json'],
					options,
				)
				expect(other.status).toBe(2)
				expect(other.stderr).toContain('is no Vitest JSON report: it holds no "testResults" array')
				const valid = runSkillScript(
					DISCOVERY_SCRIPT,
					['--cases', '--report', 'other.json', '--bound', '2.5'],
					options,
				)
				expect(valid.status).toBe(2)
				expect(valid.stderr).not.toContain('--bound takes')
			} finally {
				scratch.destroy()
			}
		})
	})

	// One scratch repository serves the CLI cases of this block: a register over an absent store and
	// an empty one, then five reports kept over two commits and two dirty trees, read with and
	// without --json.
	const HISTORY = new TestHolder<{
		readonly absent: TestSkillRun
		readonly empty: TestSkillRun
		readonly passing: readonly TestSkillRun[]
		readonly run: TestSkillRun
		readonly text: TestSkillRun
		readonly out: string
		readonly keys: readonly unknown[]
		readonly first: string
		readonly last: string
	}>()

	describe('joinHistory', () => {
		beforeAll(() => {
			const scratch = createScratch({
				prefix: 'orkestrel-discovery-history-',
				files: buildDiscoveryHistoryFiles(),
			})
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const options = { cwd: scratch.path }
				const first = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				const register = ['--cases', '--history', '--json']
				const absent = runSkillScript(DISCOVERY_SCRIPT, register, options)
				scratch.ensure('tmp/reports')
				const empty = runSkillScript(DISCOVERY_SCRIPT, register, options)
				// A start an hour ahead clears every HEAD move and modification time a step makes before it.
				const start = Date.now() + 3_600_000
				const before = [...DISCOVERY_HISTORY_RUN, ...DISCOVERY_MOVED_RUN_BEFORE]
				const after = [...DISCOVERY_HISTORY_RUN, ...DISCOVERY_MOVED_RUN_AFTER]
				// The first step reads the register while its one report passes every case.
				const steps = [
					{ write: {}, commit: false, cases: before, failing: [], read: true },
					{
						write: {},
						commit: false,
						cases: before,
						failing: ['flips between runs'],
						read: false,
					},
					{
						write: { 'tests/moved.test.ts': DISCOVERY_MOVED_AFTER },
						commit: true,
						cases: after,
						failing: ['fails on another tree'],
						read: false,
					},
					{
						write: { 'notes.txt': 'first draft\n' },
						commit: false,
						cases: after,
						failing: [],
						read: false,
					},
					{
						write: { 'notes.txt': 'second draft\n' },
						commit: false,
						cases: after,
						failing: [],
						read: false,
					},
				]
				const kept = steps.map((step, index) => {
					for (const [path, text] of Object.entries(step.write)) scratch.write(path, text)
					if (step.commit) {
						trackFiles(scratch.path)
						commitFiles(scratch.path)
					}
					scratch.write('tmp/run.json', buildKeptReport(start + index, step.cases, step.failing))
					const run = runSkillScript(KEEP_SCRIPT, ['--report', 'tmp/run.json', '--json'], options)
					if (run.status !== 0)
						throw new Error(`keep.ts exited ${String(run.status)}: ${run.stderr}`)
					return {
						key: run.json?.key,
						read: step.read
							? runSkillScript(DISCOVERY_SCRIPT, ['--cases', '--history'], options)
							: undefined,
					}
				})
				const keys = kept.map((entry) => entry.key)
				const passing = kept.flatMap((entry) => entry.read ?? [])
				const last = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				const report = ['--report', 'tmp/run.json']
				const run = runSkillScript(
					DISCOVERY_SCRIPT,
					[...register, ...report, '--bound', '0', '--out', 'tmp/history.json'],
					options,
				)
				const text = runSkillScript(DISCOVERY_SCRIPT, ['--cases', '--history', ...report], options)
				HISTORY.hold({
					absent,
					empty,
					passing,
					run,
					text,
					out: scratch.read('tmp/history.json') ?? '',
					keys,
					first,
					last,
				})
			} finally {
				scratch.destroy()
			}
		}, 240_000)
		afterAll(() => {
			HISTORY.clear()
		})

		it('reads an absent store and an empty one as ran 0 for every row, and exits 0', () => {
			const { absent, empty } = HISTORY.value
			const zero = { ran: 0, passed: 0, failed: 0, skipped: 0, commits: 0, trees: 0 }
			expect(
				[absent, empty].map((run) => [
					run.status,
					isRecord(run.json) && run.json.history,
					isRecord(run.json) &&
						isArray(run.json.cases) &&
						run.json.cases.map((row) => isRecord(row) && [row.file, row.history, row.flags]),
				]),
			).toEqual(
				Array.from({ length: 2 }, () => [
					0,
					{ reports: 0, unjoined: [] },
					[
						...Array.from({ length: 5 }, () => ['tests/history.test.ts', zero, []]),
						...Array.from({ length: 2 }, () => ['tests/moved.test.ts', zero, []]),
					],
				]),
			)
		})

		it('flags mixed only a row that passed and failed under one tree key, and names that key', () => {
			const { run, keys, first, last } = HISTORY.value
			expect(run.status).toBe(3)
			expect(keys).toEqual([
				first,
				first,
				last,
				expect.stringMatching(new RegExp(`^${last}-[0-9a-f]{64}$`, 'u')),
				expect.stringMatching(new RegExp(`^${last}-[0-9a-f]{64}$`, 'u')),
			])
			expect(new Set(keys).size).toBe(4)
			const rows = [
				...readCaseRows(run.json, 'tests/history.test.ts'),
				...readCaseRows(run.json, 'tests/moved.test.ts'),
			]
			expect(
				rows.flatMap((row) =>
					isRecord(row) && isArray(row.flags)
						? row.flags
								.filter((flag) => isRecord(flag) && flag.flag === 'mixed')
								.map((flag) => [row.title, flag])
						: [],
				),
			).toEqual([['flips between runs', { flag: 'mixed', keys: [first] }]])
			expect(
				rows
					.filter(
						(row) =>
							isRecord(row) &&
							(row.title === 'flips between runs' || row.title === 'fails on another tree'),
					)
					.map((row) => isRecord(row) && [row.title, row.history]),
			).toEqual([
				['flips between runs', { ran: 5, passed: 4, failed: 1, skipped: 0, commits: 2, trees: 4 }],
				[
					'fails on another tree',
					{ ran: 5, passed: 4, failed: 1, skipped: 0, commits: 2, trees: 4 },
				],
			])
		})

		it('joins a table row only from a kept report that ran on its file text, and counts the cases left unjoined per file', () => {
			const { run, text } = HISTORY.value
			expect(
				[
					...readCaseRows(run.json, 'tests/history.test.ts'),
					...readCaseRows(run.json, 'tests/moved.test.ts'),
				].map((row) => isRecord(row) && [row.file, row.line, row.title, row.form, row.history]),
			).toEqual([
				[
					'tests/history.test.ts',
					3,
					'passes every run',
					'literal',
					{ ran: 5, passed: 5, failed: 0, skipped: 0, commits: 2, trees: 4 },
				],
				[
					'tests/history.test.ts',
					4,
					'flips between runs',
					'literal',
					{ ran: 5, passed: 4, failed: 1, skipped: 0, commits: 2, trees: 4 },
				],
				[
					'tests/history.test.ts',
					5,
					'fails on another tree',
					'literal',
					{ ran: 5, passed: 4, failed: 1, skipped: 0, commits: 2, trees: 4 },
				],
				[
					'tests/history.test.ts',
					6,
					'reads %i as one',
					'each',
					{ ran: 4, passed: 4, failed: 0, skipped: 0, commits: 2, trees: 3 },
				],
				[
					'tests/history.test.ts',
					7,
					'stays unrun',
					'literal',
					{ ran: 0, passed: 0, failed: 0, skipped: 0, commits: 0, trees: 0 },
				],
				[
					'tests/moved.test.ts',
					3,
					'keeps its name',
					'literal',
					{ ran: 5, passed: 5, failed: 0, skipped: 0, commits: 2, trees: 4 },
				],
				[
					'tests/moved.test.ts',
					4,
					'reads %i in an inserted row',
					'each',
					{ ran: 2, passed: 2, failed: 0, skipped: 0, commits: 1, trees: 2 },
				],
				[
					'tests/moved.test.ts',
					5,
					'reads %i in a moved file',
					'each',
					{ ran: 2, passed: 2, failed: 0, skipped: 0, commits: 1, trees: 2 },
				],
			])
			expect(isRecord(run.json) && run.json.history).toEqual({
				reports: 5,
				unjoined: [
					{ file: 'tests/history.test.ts', cases: 2 },
					{ file: 'tests/moved.test.ts', cases: 8 },
				],
			})
			expect(text.stdout).toContain('discovery: tests/history.test.ts unjoined=2')
			expect(text.stdout).toContain('discovery: tests/moved.test.ts unjoined=8')
			expect(text.stdout).toMatch(/^discovery: history .* unjoined=10$/mu)
		})

		it('lists each never-failed row with its run and commit counts, and leaves out a row that failed or never ran', () => {
			const { text } = HISTORY.value
			const lines = text.stdout
				.split(/\r\n|\n/u)
				.filter((line) => line.startsWith('discovery: never-failed '))
			expect(lines.map((line) => line.replace(/ ran=\d+ commits=\d+$/u, ''))).toEqual([
				'discovery: never-failed tests/history.test.ts:3:2 [alpha] History > passes every run',
				'discovery: never-failed tests/history.test.ts:6:2 [alpha] History > reads %i as one',
				'discovery: never-failed tests/moved.test.ts:3:2 [alpha] Moved > keeps its name',
				'discovery: never-failed tests/moved.test.ts:4:2 [alpha] Moved > reads %i in an inserted row',
				'discovery: never-failed tests/moved.test.ts:5:2 [alpha] Moved > reads %i in a moved file',
			])
			expect(lines.filter((line) => line.includes('[alpha] History > passes every run'))).toEqual([
				'discovery: never-failed tests/history.test.ts:3:2 [alpha] History > passes every run ran=5 commits=2',
			])
			expect(lines.filter((line) => line.includes('[alpha] Moved > keeps its name'))).toEqual([
				'discovery: never-failed tests/moved.test.ts:3:2 [alpha] Moved > keeps its name ran=5 commits=2',
			])
		})

		it('exits 0 over a store whose reports pass every case, and prints each never-failed row', () => {
			const { passing } = HISTORY.value
			expect(passing.map((run) => [run.status, run.stderr])).toEqual([[0, '']])
			const lines = (passing[0]?.stdout ?? '').split(/\r\n|\n/u)
			expect(lines.filter((line) => line.startsWith('discovery: history '))).toEqual([
				'discovery: history reports=1 ran=6 mixed=0 never=6 unran=1 unjoined=0',
			])
			expect(lines.filter((line) => line.startsWith('discovery: never-failed '))).toEqual([
				'discovery: never-failed tests/history.test.ts:3:2 [alpha] History > passes every run ran=1 commits=1',
				'discovery: never-failed tests/history.test.ts:4:2 [alpha] History > flips between runs ran=1 commits=1',
				'discovery: never-failed tests/history.test.ts:5:2 [alpha] History > fails on another tree ran=1 commits=1',
				'discovery: never-failed tests/history.test.ts:6:2 [alpha] History > reads %i as one ran=1 commits=1',
				'discovery: never-failed tests/moved.test.ts:3:2 [alpha] Moved > keeps its name ran=1 commits=1',
				'discovery: never-failed tests/moved.test.ts:4:2 [alpha] Moved > reads %i in a moved file ran=1 commits=1',
			])
		})

		it('counts a report that passed one case of a row and skipped another as a run that passed', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: ['A'],
				title: 'reads %i',
				form: 'each',
				markers: [],
				listed: true,
				anchor: { line: 2, column: 21, last: 2 },
				flags: [],
			}
			const rows: readonly CaseRow[] = [
				row,
				{ ...row, line: 3, anchor: { line: 3, column: 21, last: 3 } },
				{ ...row, line: 4, anchor: { line: 4, column: 21, last: 4 } },
			]
			const entry = {
				file: 'tests/a.test.ts',
				path: ['A'],
				title: 'reads 1',
				duration: undefined,
			}
			const report: TestReport = {
				cases: [
					{ ...entry, status: 'passed', location: { line: 2, column: 21 } },
					{ ...entry, title: 'reads 2', status: 'skipped', location: { line: 2, column: 21 } },
					{ ...entry, status: 'skipped', location: { line: 3, column: 21 } },
					{ ...entry, title: 'reads 2', status: 'todo', location: { line: 3, column: 21 } },
					{ ...entry, status: 'failed', location: { line: 4, column: 21 } },
					{ ...entry, title: 'reads 2', status: 'skipped', location: { line: 4, column: 21 } },
				],
				files: new Map([['tests/a.test.ts', 1]]),
			}
			expect(joinReport(rows, report).rows.map((joined) => joined.status)).toEqual([
				'skipped',
				'skipped',
				'failed',
			])
			const read = joinHistory(rows, [
				{
					path: 'tmp/reports/k/1.json',
					key: 'k',
					commit: 'c',
					dirty: false,
					report,
					held: new Set(['tests/a.test.ts']),
				},
			])
			expect(read.rows.map((joined) => joined.history)).toEqual([
				{ ran: 1, passed: 1, failed: 0, skipped: 0, commits: 1, trees: 1 },
				{ ran: 0, passed: 0, failed: 0, skipped: 1, commits: 0, trees: 0 },
				{ ran: 1, passed: 0, failed: 1, skipped: 0, commits: 1, trees: 1 },
			])
			expect(renderHistory(read.rows, read.unjoined, 1)).toBe(
				'discovery: history reports=1 ran=2 mixed=0 never=1 unran=1 unjoined=0',
			)
		})

		it('leaves a list-only row without a long flag or a history, and out of the unran count', () => {
			const row: CaseRow = {
				project: 'alpha',
				file: 'tests/a.test.ts',
				line: 2,
				column: 2,
				path: ['A'],
				title: 'returns one',
				form: 'literal',
				markers: [],
				listed: true,
				flags: [],
			}
			const unran: CaseRow = { ...row, line: 3, title: 'returns two' }
			const helper: CaseRow = { ...row, line: 4, title: 'reads a helper row', call: 'tests.at' }
			const report: TestReport = {
				cases: [
					{
						file: 'tests/a.test.ts',
						path: ['A'],
						title: 'returns one',
						status: 'passed',
						duration: 9,
						location: undefined,
					},
				],
				files: new Map([['tests/a.test.ts', 1]]),
			}
			expect(flagLong([row, helper], report, 5)).toEqual([
				{ ...row, flags: [{ flag: 'long', duration: 9, bound: 5 }] },
				helper,
			])
			const read = joinHistory(
				[row, unran, helper],
				[
					{
						path: 'tmp/reports/k/1.json',
						key: 'k',
						commit: 'c',
						dirty: false,
						report,
						held: new Set(['tests/a.test.ts']),
					},
				],
			)
			expect(read.rows).toEqual([
				{ ...row, history: { ran: 1, passed: 1, failed: 0, skipped: 0, commits: 1, trees: 1 } },
				{ ...unran, history: { ran: 0, passed: 0, failed: 0, skipped: 0, commits: 0, trees: 0 } },
				helper,
			])
			expect(renderHistory(read.rows, read.unjoined, 1)).toBe(
				'discovery: history reports=1 ran=1 mixed=0 never=1 unran=1 unjoined=0',
			)
		})

		it('exits 2 naming the git command and the kept report when a tree read fails, and naming the git command when the working tree key fails', () => {
			const scratch = createScratch({
				prefix: 'orkestrel-discovery-history-git-',
				files: {
					'.gitignore': 'tmp/\n',
					'package.json': '{"scripts":{"test":"vitest run"}}',
					'vite.config.ts': 'export default {}\n',
				},
			})
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const head = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				const options = { cwd: scratch.path }
				const history = ['--cases', '--history']
				const report = JSON.stringify({ startTime: 1, testResults: [] })
				const absent = 'f'.repeat(40)
				scratch.write(`tmp/reports/${absent}/1.json`, report)
				scratch.write(
					`tmp/reports/${absent}/1.tree.json`,
					JSON.stringify({ commit: absent, dirty: false }),
				)
				const tree = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(tree.status).toBe(2)
				expect(tree.stderr).toContain(
					`discovery: --history needs git: git --no-optional-locks ls-tree -r --name-only -z ${absent} exited 128`,
				)
				expect(tree.stderr).toContain(
					`; the kept report "tmp/reports/${absent}/1.json" ran on commit "${absent}"`,
				)
				expect(tree.stderr).not.toContain('vitest.mjs is missing')
				scratch.remove(`tmp/reports/${absent}`)
				const dirty = `${head}-${'d'.repeat(64)}`
				scratch.write(`tmp/reports/${dirty}/1.json`, report)
				scratch.write(
					`tmp/reports/${dirty}/1.tree.json`,
					JSON.stringify({ commit: head, dirty: true }),
				)
				scratch.write('.git/index', 'no index\n')
				const current = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(current.status).toBe(2)
				expect(current.stderr).toContain(
					'discovery: --history needs git: git --no-optional-locks diff --name-only --no-renames -z HEAD exited 128',
				)
				expect(current.stderr).not.toContain('vitest.mjs is missing')
			} finally {
				scratch.destroy()
			}
		})

		it('prints the history line after the report line, and writes each row with its history to --out', () => {
			const { run, text, out } = HISTORY.value
			expect(text.status).toBe(3)
			const lines = text.stdout.split(/\r\n|\n/u)
			const at = lines.indexOf('discovery: report joined=7 unreported=1 ambiguous=0 extra=0 long=0')
			expect(at).toBeGreaterThan(0)
			expect(lines[at + 1]).toMatch(
				/^discovery: history reports=5 ran=7 mixed=1 never=5 unran=1 unjoined=\d+$/u,
			)
			const written: unknown = JSON.parse(out)
			const cases = isRecord(written) && isArray(written.cases) ? written.cases : []
			const printed = isRecord(run.json) && isArray(run.json.cases) ? run.json.cases : []
			expect(cases).toHaveLength(8)
			expect(cases).toEqual(printed)
			expect(isRecord(written) && written.history).toEqual(isRecord(run.json) && run.json.history)
			expect(
				readCaseRows(written, 'tests/history.test.ts')
					.slice(0, 1)
					.map(
						(row) =>
							isRecord(row) && [
								row.join,
								row.status,
								isArray(row.flags) && row.flags.map((flag) => isRecord(flag) && flag.flag),
								isRecord(row.history) && row.history.ran,
							],
					),
			).toEqual([['joined', 'passed', ['long'], 5]])
		})

		it('computes runs, passes, failures, skips, and the distinct commits and tree keys among the runs', () => {
			const outcomes: readonly RowOutcome[] = [
				{ key: 'k1', commit: 'c1', status: 'passed' },
				{ key: 'k1', commit: 'c1', status: 'failed' },
				{ key: 'k2', commit: 'c1', status: 'failed' },
				{ key: 'k3', commit: 'c2', status: 'skipped' },
				{ key: 'k4', commit: 'c3', status: 'passed' },
				{ key: 'k4', commit: 'c3', status: 'skipped' },
			]
			expect(computeHistory(outcomes)).toEqual({
				ran: 4,
				passed: 2,
				failed: 2,
				skipped: 2,
				commits: 2,
				trees: 3,
			})
			expect(computeHistory([])).toEqual({
				ran: 0,
				passed: 0,
				failed: 0,
				skipped: 0,
				commits: 0,
				trees: 0,
			})
		})

		it('finds mixed a key that holds a pass and a failure, and no key that holds a failure, a skip, or a pass alone', () => {
			expect(
				findMixed([
					{ key: 'k2', commit: 'c1', status: 'failed' },
					{ key: 'k1', commit: 'c1', status: 'passed' },
					{ key: 'k3', commit: 'c2', status: 'passed' },
					{ key: 'k3', commit: 'c2', status: 'skipped' },
					{ key: 'k1', commit: 'c1', status: 'failed' },
					{ key: 'k0', commit: 'c0', status: 'failed' },
					{ key: 'k0', commit: 'c0', status: 'passed' },
				]),
			).toEqual(['k0', 'k1'])
			expect(findMixed([{ key: 'k1', commit: 'c1', status: 'failed' }])).toEqual([])
		})

		it('ties a key to the tree its sidecar records, and reads a sidecar only in its shape', () => {
			const commit = 'a'.repeat(40)
			const dirty = `${commit}-${'b'.repeat(64)}`
			const pairs: ReadonlyArray<readonly [string, Sidecar]> = [
				[commit, { commit, dirty: false }],
				[dirty, { commit, dirty: true }],
				[commit, { commit, dirty: true }],
				[dirty, { commit, dirty: false }],
				['c'.repeat(40), { commit, dirty: false }],
				[`${commit}-short`, { commit, dirty: true }],
				[commit.toUpperCase(), { commit: commit.toUpperCase(), dirty: false }],
			]
			expect(pairs.map(([key, sidecar]) => matchesKey(key, sidecar))).toEqual([
				true,
				true,
				false,
				false,
				false,
				false,
				false,
			])
			expect(readSidecar(JSON.stringify({ commit, dirty: false }))).toEqual({
				commit,
				dirty: false,
			})
			expect(
				['{', '[]', '{"commit":1,"dirty":false}', '{"commit":"a"}', '{"dirty":true}'].map(
					readSidecar,
				),
			).toEqual([undefined, undefined, undefined, undefined, undefined])
		})

		it('refuses --history without --cases with exit 64, and with exit 2 a kept report that does not parse, has no tree file, sits under a key its tree file does not name, or needs git outside a checkout', () => {
			const scratch = createScratch({ prefix: 'orkestrel-discovery-history-refusal-' })
			try {
				scratch.write('package.json', '{"scripts":{"test":"vitest run"}}')
				scratch.write('vite.config.ts', 'export default {}\n')
				const options = { cwd: scratch.path }
				const history = ['--cases', '--history']
				const usage = runSkillScript(DISCOVERY_SCRIPT, ['--history'], options)
				expect(usage.status).toBe(64)
				expect(usage.stderr).toContain(
					'--history joins the kept reports onto the case register, so it needs --cases',
				)
				const commit = 'a'.repeat(40)
				const store = `tmp/reports/${commit}`
				scratch.write(`${store}/1.tree.json`, JSON.stringify({ commit, dirty: false }))
				scratch.write(`${store}/.2.json.1-staged.part`, '{')
				scratch.write('tmp/reports/notes.json', '{')
				const lone = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(lone.status).toBe(2)
				expect(lone.stderr).toContain('node_modules/vitest/vitest.mjs is missing')
				expect(lone.stderr).not.toContain('kept report')
				scratch.write(`${store}/2.json`, '{')
				const broken = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(broken.status).toBe(2)
				expect(broken.stderr).toContain(
					`--history kept report "${store}/2.json" is no Vitest JSON report: it holds no "testResults" array`,
				)
				scratch.write(`${store}/2.json`, JSON.stringify({ startTime: 2, testResults: [] }))
				const orphan = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(orphan.status).toBe(2)
				expect(orphan.stderr).toContain(
					`--history kept report "${store}/2.json" has no tree file "${store}/2.tree.json" beside it`,
				)
				scratch.write(`${store}/2.tree.json`, '{"commit":1}')
				const malformed = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(malformed.status).toBe(2)
				expect(malformed.stderr).toContain(
					`--history tree file "${store}/2.tree.json" holds no {"commit":"<sha>","dirty":<boolean>}`,
				)
				scratch.write(
					`${store}/2.tree.json`,
					JSON.stringify({ commit: 'b'.repeat(40), dirty: false }),
				)
				const untied = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(untied.status).toBe(2)
				expect(untied.stderr).toContain(
					`--history kept report "${store}/2.json" sits under key "${commit}"`,
				)
				expect(untied.stderr).toContain('so it cannot be tied to the tree it ran on')
				scratch.write(`${store}/2.tree.json`, JSON.stringify({ commit, dirty: false }))
				const outside = runSkillScript(DISCOVERY_SCRIPT, history, options)
				expect(outside.status).toBe(2)
				expect(outside.stderr).toContain(
					'discovery: --history needs git: git --no-optional-locks rev-parse',
				)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(DISCOVERY_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
