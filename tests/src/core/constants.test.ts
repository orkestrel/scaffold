import {
	APP_SERVER_DEV_DEPENDENCIES,
	BASE_DEV_DEPENDENCIES,
	blueprintToDevDependencies,
	BROWSER_ENTRIES,
	createBlueprint,
	BROWSE_UPSTREAM,
	CAPTURE_DEV_DEPENDENCIES,
	CAPTURE_UPSTREAM,
	CENTRAL_FILE_NAMES,
	extractRangeMajor,
	MAX_REGISTRY_BYTES,
	MAX_TOTAL_REGISTRY_BYTES,
	matchesRange,
	ORKESTREL_RANGE_PATTERN,
	SEED_GUIDE_PATHS,
	SHOWCASE_DEV_DEPENDENCIES,
	TOOLCHAIN_HOLDS,
} from '@src/core'
import { buildBlueprint, DEPENDENCY_TABLES, TOOLCHAIN_RANGE_PATTERN } from '../../setup.js'
import {
	collectRuntimeClosure,
	findSeedDrift,
	readCatalogEdges,
	readCatalogVersions,
	readCheckoutRanges,
	selectSeededNames,
	WORKSPACE_ROOT,
} from '../../setupServer.js'
import { CENTRAL_SOURCE_FILES } from '../../../configs/policy.js'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// `configs/policy.ts` imports nothing and `src` imports no `configs` leaf, so neither list can
// derive from the other; this case holds them to one set.
describe('CENTRAL_FILE_NAMES centralized file names', () => {
	it('holds the stems of the files the policy plugin reads as centralized kinds', () => {
		expect(CENTRAL_FILE_NAMES).toStrictEqual(
			CENTRAL_SOURCE_FILES.map((file) => file.slice(0, -'.ts'.length)),
		)
		expect(CENTRAL_SOURCE_FILES.every((file) => file.endsWith('.ts'))).toBe(true)
	})
})

describe('BROWSE_UPSTREAM browse upstream', () => {
	// A re-pin of the browser package can move its closure, and the omission it
	// drives is only as current as this list.
	it('equals the installed runtime closure of the browser package', () => {
		expect(BROWSE_UPSTREAM).toStrictEqual(collectRuntimeClosure('@orkestrel/browser'))
		expect(Object.isFrozen(BROWSE_UPSTREAM)).toBe(true)
	})
})

describe('CAPTURE_UPSTREAM capture upstream', () => {
	it('freezes the sorted fleet closure and the capture package itself', () => {
		expect(CAPTURE_UPSTREAM).toStrictEqual([
			'@orkestrel/capture',
			'@orkestrel/codec',
			'@orkestrel/console',
			'@orkestrel/contract',
			'@orkestrel/csv',
			'@orkestrel/emitter',
			'@orkestrel/html',
			'@orkestrel/image',
			'@orkestrel/intake',
			'@orkestrel/markdown',
			'@orkestrel/ndjson',
			'@orkestrel/process',
			'@orkestrel/test',
			'@orkestrel/timeout',
		])
		expect(Object.isFrozen(CAPTURE_UPSTREAM)).toBe(true)
	})
})

describe('TOOLCHAIN_HOLDS toolchain holds', () => {
	it('ties each framework hold to its planned floor and the manifest baseline', () => {
		const declared = readCheckoutRanges()
		expect(Object.keys(TOOLCHAIN_HOLDS)).toStrictEqual(['typescript'])
		for (const [name, hold] of Object.entries(TOOLCHAIN_HOLDS)) {
			const blueprint = createBlueprint('panel', {
				src: ['browser'],
				extensions: [{ surface: 'browser', name: hold.framework, axes: ['src'] }],
			})
			expect(blueprintToDevDependencies(blueprint)[name]).toBe(hold.range)
			expect(extractRangeMajor(hold.range)).toBe(6)
			expect(extractRangeMajor(declared[name] ?? '')).toBe(7)
			expect(hold.reason).toContain('vue-tsc resolves typescript/lib/tsc')
			expect(hold.reason).toContain('TypeScript 7.0.2 does not export')
			expect(hold.reason).not.toContain('@volar/typescript')
			expect(Object.isFrozen(hold)).toBe(true)
		}
		expect(Object.isFrozen(TOOLCHAIN_HOLDS)).toBe(true)
	})
})

describe('SEED_GUIDE_PATHS seed guide paths', () => {
	it('names the initial guide mirrors and freezes their membership', () => {
		expect(SEED_GUIDE_PATHS).toStrictEqual(['guides/guide.md', 'guides/scaffold.md'])
		expect(Object.isFrozen(SEED_GUIDE_PATHS)).toBe(true)
	})
})

describe('BASE_DEV_DEPENDENCIES shared dependency tables', () => {
	it('keeps the capture seed frozen at the release whose wrapper factory the journey calls', () => {
		expect(CAPTURE_DEV_DEPENDENCIES).toStrictEqual({ '@orkestrel/capture': '^0.0.37' })
		expect(Object.isFrozen(CAPTURE_DEV_DEPENDENCIES)).toBe(true)
	})

	// The capture row and the three application-server rows are seeds held at the version the
	// committed catalog lists, so a catalog re-pin that leaves a seed behind reddens here.
	it('seeds each literal fleet row at the version the committed catalog lists', () => {
		const rows = Object.fromEntries([
			['@orkestrel/capture', CAPTURE_DEV_DEPENDENCIES['@orkestrel/capture'] ?? ''],
			...['@orkestrel/middleware', '@orkestrel/router', '@orkestrel/server'].map((name) => [
				name,
				APP_SERVER_DEV_DEPENDENCIES[name] ?? '',
			]),
		])
		expect(Object.values(rows).every((range) => range !== '')).toBe(true)
		expect(findSeedDrift(rows, readCatalogVersions())).toStrictEqual([])
	})

	// The control the preceding claim needs: a seed one release behind is reported with the
	// version the catalog lists.
	it('reports a seed that differs from the catalog', () => {
		const versions = readCatalogVersions()
		const router = versions.get('@orkestrel/router')
		expect(router).toBeDefined()
		expect(
			findSeedDrift({ '@orkestrel/router': '^0.0.10', '@orkestrel/ghost': '^0.0.1' }, versions),
		).toStrictEqual([
			`@orkestrel/router: ^0.0.10, catalog ${router}`,
			'@orkestrel/ghost: ^0.0.1, catalog absent',
		])
	})

	it('plans application-server seeds that satisfy each other catalog edges', () => {
		const names = ['@orkestrel/middleware', '@orkestrel/router', '@orkestrel/server']
		const edges = readCatalogEdges()
		const found = names.flatMap((owner) =>
			names.flatMap((other) => {
				const range = new RegExp(`${other} (\\^\\d+\\.\\d+\\.\\d+)`, 'u').exec(
					edges.get(owner) ?? '',
				)?.[1]
				return range === undefined ? [] : [{ owner, other, range }]
			}),
		)
		expect(found.map(({ owner, other }) => `${owner} -> ${other}`)).toContain(
			'@orkestrel/middleware -> @orkestrel/server',
		)
		expect(
			found.filter(
				({ other, range }) =>
					!matchesRange(range, (APP_SERVER_DEV_DEPENDENCIES[other] ?? '').slice(1)),
			),
		).toStrictEqual([])
	})

	// Scaffold installs most table rows itself, so those derive. The rest are
	// seeds: a supported major scaffold does not run, held at the newest triple
	// the registry served when it was written. Naming the set is what makes a row
	// entering or leaving the manifest visible — a newly installed row stops
	// being a seed, and a removed one starts.
	it('seeds exactly the rows the manifest does not declare', () => {
		expect(selectSeededNames()).toStrictEqual([
			'@orkestrel/capture',
			'@orkestrel/middleware',
			'@orkestrel/router',
			'@orkestrel/server',
			'@vitejs/plugin-vue',
			'sass',
			'vite-plugin-singlefile',
			'vue',
			'vue-tsc',
		])
	})

	// The control the preceding claim needs: a row the manifest does declare is
	// not a seed. Without it the set could be every row and still read as exact.
	it('leaves a manifest-declared row out of the seeded set', () => {
		expect(BASE_DEV_DEPENDENCIES['@orkestrel/guide']).toBeDefined()
		expect(readCheckoutRanges()['@orkestrel/guide']).toBeDefined()
		expect(selectSeededNames()).not.toContain('@orkestrel/guide')
	})

	it('derives every manifest-backed row from the manifest entry of the same name', () => {
		const declared = readCheckoutRanges()
		const mismatched = [...DEPENDENCY_TABLES].flatMap(([label, table]) =>
			Object.entries(table).flatMap(([name, range]) => {
				const expected = declared[name]
				return expected !== undefined && range !== expected
					? [`${label} ${name}: ${range}, manifest ${expected}`]
					: []
			}),
		)
		expect(mismatched).toStrictEqual([])
	})

	// One floor form across every table, whether the row derives or is seeded. A
	// derived row can only carry what the manifest carries, so the manifest is
	// held to the same form below. `oxlint` is held at exact `1.96.0` until
	// upstream fixes 1.97.0's `deserializeTSNamespaceDeclaration` missing `attributes` crash.
	it('carries a full-triple caret on every foreign table row', () => {
		expect(SHOWCASE_DEV_DEPENDENCIES['vite-plugin-singlefile']).toBe('2.3.3')
		expect(BASE_DEV_DEPENDENCIES.oxlint).toBe('1.96.0')
		const offForm = [...DEPENDENCY_TABLES].flatMap(([label, table]) =>
			Object.entries(table).flatMap(([name, range]) => {
				if (
					(label === 'showcase' && name === 'vite-plugin-singlefile') ||
					(label === 'base' && name === 'oxlint')
				) {
					return []
				}
				const pattern = name.startsWith('@orkestrel/')
					? ORKESTREL_RANGE_PATTERN
					: TOOLCHAIN_RANGE_PATTERN
				return pattern.test(range) ? [] : [`${label} ${name}: ${range}`]
			}),
		)
		expect(offForm).toStrictEqual([])
	})

	it('carries a full-triple caret on every foreign row of its own manifest', () => {
		const offForm = Object.entries(readCheckoutRanges()).flatMap(([name, range]) =>
			name.startsWith('@orkestrel/') ||
			(name === 'oxlint' && range === '1.96.0') ||
			TOOLCHAIN_RANGE_PATTERN.test(range)
				? []
				: [`${name}: ${range}`],
		)
		expect(offForm).toStrictEqual([])
	})

	// The controls for the two claims above. The pattern must refuse the lazy
	// major-only floor the amendment replaced, the wrong pin axis, an exact
	// version, and a prerelease, and it must accept a major-zero floor — which is
	// where the toolchain the fleet formats with lives.
	it('refuses every range form that is not a full-triple caret', () => {
		expect(TOOLCHAIN_RANGE_PATTERN.test('^0.64.0')).toBe(true)
		expect(TOOLCHAIN_RANGE_PATTERN.test('^6')).toBe(false)
		expect(TOOLCHAIN_RANGE_PATTERN.test('^6.0')).toBe(false)
		expect(TOOLCHAIN_RANGE_PATTERN.test('~8.2.2')).toBe(false)
		expect(TOOLCHAIN_RANGE_PATTERN.test('8.2.2')).toBe(false)
		expect(TOOLCHAIN_RANGE_PATTERN.test('^6.0.0-beta.1')).toBe(false)
		expect(TOOLCHAIN_RANGE_PATTERN.test('>=6.0.0')).toBe(false)
	})

	// Every generated workspace receives this pin, and the fleet only admits a
	// caret below 1.0. The version it names derives from the manifest, so what is
	// left to prove is the shape that derivation produces.
	it('pins this package with the range shape the fleet accepts', () => {
		const pinned = BASE_DEV_DEPENDENCIES['@orkestrel/scaffold']
		if (pinned === undefined) throw new Error('The base development dependencies carry no scaffold')
		expect(ORKESTREL_RANGE_PATTERN.test(pinned)).toBe(true)
		expect(ORKESTREL_RANGE_PATTERN.test('^1.0.0')).toBe(false)
		expect(ORKESTREL_RANGE_PATTERN.test(pinned.slice(1))).toBe(false)
	})

	it('emits the manifest TypeScript 7 baseline without a Vue extension', () => {
		const emitted = blueprintToDevDependencies(buildBlueprint()).typescript
		if (emitted === undefined)
			throw new Error('The emitted development dependencies carry no TypeScript')
		expect(extractRangeMajor(emitted)).toBe(7)
		expect(matchesRange(emitted, '7.1.2')).toBe(true)
		expect(matchesRange(emitted, '6.0.3')).toBe(false)
	})
})

describe('MAX_REGISTRY_BYTES registry read bounds', () => {
	it('leaves the measured registry packuments and browser workspace set inside their bounds', () => {
		expect(MAX_REGISTRY_BYTES).toBe(32 * 1_024 * 1_024)
		expect(MAX_REGISTRY_BYTES).toBeGreaterThan(8_647_138)
		expect(MAX_TOTAL_REGISTRY_BYTES).toBe(96 * 1_024 * 1_024)
		expect(MAX_TOTAL_REGISTRY_BYTES).toBeGreaterThan(24 * 1_024 * 1_024)
	})
})

describe('BROWSER_ENTRIES browser entries', () => {
	it('matches the packages whose vendored guide names its own /browser entry', () => {
		const directory = join(WORKSPACE_ROOT, 'guides')
		const named = readdirSync(directory)
			.filter((file) => file.endsWith('.md') && file !== 'README.md')
			.map((file) => file.slice(0, -3))
			.filter((name) =>
				["'", '"', '`'].some((quote) =>
					readFileSync(join(directory, `${name}.md`), 'utf8').includes(
						`@orkestrel/${name}/browser${quote}`,
					),
				),
			)
			.map((name) => `@orkestrel/${name}`)
			.sort()
		expect(named).toContain('@orkestrel/router')
		expect([...BROWSER_ENTRIES].sort()).toEqual(named)
	})
})
