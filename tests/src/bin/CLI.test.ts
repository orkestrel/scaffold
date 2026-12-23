import type { Audit, Question } from '@src/core'
import type { MaterializeResult } from '@src/server'
import type {
	AuditResult,
	CatalogResult,
	CLIOptions,
	ErrorEnvelope,
	NewResult,
	OverwriteResult,
	RepairResult,
} from '../../../src/bin/types.js'
import type { TestSharedHost, TestUpstreamInterface } from '../../setupServer.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { configDefaults } from 'vitest/config'
import { globSync } from 'node:fs'
import { join, matchesGlob } from 'node:path'
import {
	APP_BROWSER_DEV_DEPENDENCIES,
	ARTIFACT_GROUPS,
	ARTIFACT_TEMPLATES,
	BASE_DEV_DEPENDENCIES,
	blueprintToDevDependencies,
	blueprintToEntries,
	blueprintToManifest,
	blueprintToScripts,
	blueprintToWritableScripts,
	BROWSE_DEV_DEPENDENCIES,
	CATALOG_AGENT_PATH,
	CATALOG_END_MARKER,
	CATALOG_START_MARKER,
	CONFIG_TEMPLATES,
	contentToHex,
	createBlueprint,
	isCanonPath,
	RELEASE_PROOF_COMMAND,
	renderSkillPointer,
	replaceManifestScripts,
	SKILLS_CONFIG_PATH,
	STUDIES_TEST_INCLUDE,
	TARGET_SKILL_NAMES,
	TOOLCHAIN_HOLDS,
} from '@src/core'
import {
	computeDigest,
	pathToStorage,
	readFileHex,
	readHostFloor,
	readSurfaceBaseline,
	resolveHostRoot,
	stageHost,
} from '@src/server'
import { isRecord } from '@orkestrel/contract'
import { requireValue } from '@orkestrel/test'
import {
	EXIT_CLEAN,
	EXIT_DRIFT,
	EXIT_USAGE,
	FAILED_CODE,
	USAGE_CODE,
	VERBS,
} from '../../../src/bin/constants.js'
import { catalogToNames, renderUsage } from '../../../src/bin/helpers.js'
import { CLI } from '../../../src/bin/CLI.js'
import {
	buildSetupQuestion,
	COMMANDS_PROBE_TEXT,
	FILLED_SETUP_TEXT,
	FLEET_NAMES,
	HOOK_SETUP_TEXT,
	TestHolder,
} from '../../setup.js'
import {
	ALIGNED_MANIFEST_TEXT,
	APP_SERVER_WRAPPERS,
	AUDIT_REPLIES,
	buildAlignedManifest,
	CATALOG_AGENT_TEXT,
	buildCLIOptions,
	buildFleetManifest,
	buildHostManifest,
	buildInstalledHostReplies,
	buildHostManifestEntry,
	buildOrganization,
	buildPackument,
	buildTargetManifest,
	commitFiles,
	createBornTarget,
	createCatalogFleet,
	createCheckout,
	createFleet,
	createGuideFleet,
	createHostRoot,
	createRepository,
	createSink,
	createSharedHost,
	TestBornTemplates,
	createUpstreamServer,
	FLEET_ARTIFACT_COUNT,
	FLEET_BIRTH_COUNT,
	FLEET_BIRTH_PATHS,
	FLEET_MIRROR_REPLIES,
	FLEET_RELEASE_REPLIES,
	FLEET_UPSTREAM_PATHS,
	GUIDE_CHECKOUT_FILES,
	HOSTILE_ARGUMENT,
	HOSTILE_BYTES,
	omitDependencies,
	readCommitted,
	REFUSED_MANIFEST_TEXT,
	BIN_MODULE_TEXT,
	removeEnvironment,
	SCRATCH_PREFIX,
	SKILL_CANON_FILES,
	TARGET_DEV_DEPENDENCIES,
	trackFiles,
	USAGE_CASES,
} from '../../setupServer.js'
import { createScratch } from '@orkestrel/test/server'

// One staged host, one audit server, and one born template per selection serve the describes from
// 'CLI surface creation and migration' through 'CLI catalog': the first describe's `beforeAll` holds
// them and the last describe's `afterAll` destroys them, verifying each digest.
const STAGED_HOST = new TestHolder<TestSharedHost>()
const BORN_TEMPLATES = new TestBornTemplates()

describe('CLI surface command', () => {
	it('reports recorded and closed collisions from checkout and built inventories without drift', async () => {
		const workspace = createScratch()
		try {
			workspace.write(
				`host/${CATALOG_AGENT_PATH}`,
				'| Package |\n| --- |\n| @orkestrel/alpha |\n| @orkestrel/beta |\n',
			)
			for (const owner of ['alpha', 'beta']) {
				workspace.write(
					`host/guides/${owner}.md`,
					`# ${owner}\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| \`Shared\` | ${owner === 'alpha' ? 'interface | `{}`' : 'function | `() => void`'} | Describes a claim. |\n`,
				)
			}
			const surface = [
				{ name: 'Closed', owners: ['alpha', 'beta'] },
				{ name: 'Shared', owners: ['alpha', 'beta'] },
			]
			workspace.write(
				'host/host.json',
				JSON.stringify(buildHostManifest({ entries: [], roots: ['guides'], surface })),
			)
			const args = [
				'surface',
				'--from',
				join(workspace.path, 'host'),
				'--target',
				workspace.ensure('empty'),
			]
			const sink = createSink()
			expect(await new CLI(sink.options).execute([...args, '--json'])).toBe(EXIT_CLEAN)
			expect(sink.output.map((line) => JSON.parse(line))).toEqual([
				{
					owners: [
						{ owner: 'alpha', names: ['Shared'], source: 'floor' },
						{ owner: 'beta', names: ['Shared'], source: 'floor' },
					],
					provenance: {},
					collisions: [
						{ name: 'Closed', owners: ['alpha', 'beta'], standing: 'closed' },
						{ name: 'Shared', owners: ['alpha', 'beta'], standing: 'recorded' },
					],
					conflicts: [],
					advisories: [],
				},
			])
			const catalog = requireValue(workspace.read(`host/${CATALOG_AGENT_PATH}`))
			const storage = pathToStorage(CATALOG_AGENT_PATH)
			workspace.write(`host/${storage}`, catalog)
			workspace.remove(`host/${CATALOG_AGENT_PATH}`)
			workspace.write(
				'host/manifest.json',
				JSON.stringify(
					buildHostManifest({
						entries: [
							buildHostManifestEntry({
								storage,
								destination: CATALOG_AGENT_PATH,
								digest: computeDigest(catalog),
							}),
							...['alpha', 'beta'].map((owner) =>
								buildHostManifestEntry({
									storage: pathToStorage(`guides/${owner}.md`),
									destination: `guides/${owner}.md`,
									digest: computeDigest(requireValue(workspace.read(`host/guides/${owner}.md`))),
								}),
							),
						],
						roots: ['guides'],
						surface,
					}),
				),
			)
			workspace.remove('host/host.json')
			const human = createSink()
			expect(await new CLI(human.options).execute(args)).toBe(EXIT_CLEAN)
			expect(human.output).toContain('1 recorded collisions, 1 closed collisions.')
			expect(human.diagnostic).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('reads every guide through the own exports of a guide candidate checkout', async () => {
		const workspace = createScratch({ files: GUIDE_CHECKOUT_FILES })
		try {
			workspace.write(
				`host/${CATALOG_AGENT_PATH}`,
				'| Package |\n| --- |\n| @orkestrel/alpha |\n| @orkestrel/guide |\n',
			)
			workspace.write('host/guides/alpha.md', '# alpha\n')
			workspace.write(
				'host/host.json',
				JSON.stringify(buildHostManifest({ entries: [], roots: ['guides'], surface: [] })),
			)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'surface',
					'--from',
					join(workspace.path, 'host'),
					'--target',
					workspace.path,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				owners: [
					{ owner: 'alpha', names: ['Checkout'], source: 'floor' },
					{ owner: 'guide', names: ['Checkout'], source: 'candidate' },
				],
				collisions: [{ name: 'Checkout', owners: ['alpha', 'guide'], standing: 'error' }],
			})
			workspace.remove('dist')
			const unbuilt = createSink()
			expect(
				await new CLI(unbuilt.options).execute([
					'surface',
					'--from',
					join(workspace.path, 'host'),
					'--target',
					workspace.path,
				]),
			).toBe(EXIT_DRIFT)
			expect(unbuilt.diagnostic.join('\n')).toContain(
				`${JSON.stringify(workspace.path)} is @orkestrel/guide, and its own exports do not resolve. Run npm run build`,
			)
		} finally {
			workspace.destroy()
		}
	})

	it('returns drift for an unrecorded name and for a recorded name with another owner', async () => {
		const workspace = createScratch()
		try {
			workspace.write(
				`host/${CATALOG_AGENT_PATH}`,
				'| Package |\n| --- |\n| @orkestrel/alpha |\n| @orkestrel/beta |\n| @orkestrel/gamma |\n',
			)
			for (const owner of ['alpha', 'beta', 'gamma']) {
				workspace.write(
					`host/guides/${owner}.md`,
					`# ${owner}\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| \`Shared\` | interface | \`{}\` | Describes a claim. |\n`,
				)
			}
			const args = [
				'surface',
				'--from',
				join(workspace.path, 'host'),
				'--target',
				workspace.ensure('empty'),
			]
			workspace.write(
				'host/host.json',
				JSON.stringify(buildHostManifest({ entries: [], roots: ['guides'], surface: [] })),
			)
			const fresh = createSink()
			expect(await new CLI(fresh.options).execute(args)).toBe(EXIT_DRIFT)
			expect(fresh.output.join('\n')).toContain('"Shared": "alpha", "beta", "gamma"')
			expect(fresh.output.at(-1)).toBe('0 recorded collisions, 0 closed collisions.')
			workspace.write(
				'host/host.json',
				JSON.stringify(
					buildHostManifest({
						entries: [],
						roots: ['guides'],
						surface: [{ name: 'Shared', owners: ['alpha', 'beta'] }],
					}),
				),
			)
			const growth = createSink()
			expect(await new CLI(growth.options).execute([...args, '--json'])).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(growth.output[0]))).toMatchObject({
				collisions: [{ name: 'Shared', owners: ['alpha', 'beta', 'gamma'], standing: 'error' }],
			})
		} finally {
			workspace.destroy()
		}
	})

	it('detects iterateIndices added by candidate barrels and replaces their published claims', async () => {
		const workspace = createScratch()
		try {
			for (const owner of ['alpha', 'beta']) {
				workspace.write(
					`host/guides/${owner}.md`,
					`# ${owner}\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| \`Dropped\` | interface | \`{}\` | Describes a claim. |\n`,
				)
				workspace.write(`${owner}/package.json`, JSON.stringify({ name: `@orkestrel/${owner}` }))
				workspace.write(`${owner}/src/core/index.ts`, "export * from './helpers.js'\n")
				workspace.write(
					`${owner}/src/core/helpers.ts`,
					'export function iterateIndices(): readonly number[] { return [] }\n',
				)
			}
			workspace.write(
				'host/host.json',
				JSON.stringify(
					buildHostManifest({
						entries: [],
						roots: ['guides'],
						surface: [{ name: 'Dropped', owners: ['alpha', 'beta'] }],
					}),
				),
			)
			const sink = createSink()
			const args = [
				'surface',
				join(workspace.path, 'alpha'),
				join(workspace.path, 'beta'),
				'--from',
				join(workspace.path, 'host'),
				'--target',
				join(workspace.path, 'alpha'),
				'--json',
			]
			expect(await new CLI(sink.options).execute(args)).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				collisions: [
					{ name: 'Dropped', owners: ['alpha', 'beta'], standing: 'closed' },
					{ name: 'iterateIndices', owners: ['alpha', 'beta'], standing: 'error' },
				],
			})
			const target = createSink()
			expect(
				await new CLI(target.options).execute([
					'surface',
					join(workspace.path, 'beta'),
					'--from',
					join(workspace.path, 'host'),
					'--target',
					join(workspace.path, 'alpha'),
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(target.output).toEqual(sink.output)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a name one candidate exports from two environments and passes distinct names', async () => {
		const workspace = createScratch({
			files: {
				'host/host.json': JSON.stringify(
					buildHostManifest({ entries: [], roots: ['guides'], surface: [] }),
				),
				'alpha/package.json': '{"name":"@orkestrel/alpha"}',
				'alpha/src/core/index.ts': "export * from './types.js'\n",
				'alpha/src/core/types.ts': 'export interface Session {}\n',
				'alpha/src/server/index.ts': "export * from './types.js'\n",
				'alpha/src/server/types.ts': 'export interface Session {}\n',
			},
		})
		try {
			workspace.ensure('host/guides')
			const args = [
				'surface',
				'--from',
				join(workspace.path, 'host'),
				'--target',
				join(workspace.path, 'alpha'),
			]
			const conflict = createSink()
			expect(await new CLI(conflict.options).execute([...args, '--json'])).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(conflict.output[0]))).toMatchObject({
				owners: [{ owner: 'alpha', source: 'candidate', names: ['Session'] }],
				collisions: [],
				conflicts: [{ name: 'Session', owner: 'alpha', environments: ['core', 'server'] }],
			})
			const human = createSink()
			expect(await new CLI(human.options).execute(args)).toBe(EXIT_DRIFT)
			expect(human.output).toContain(
				'Surface conflict "Session": "alpha" exports it from "core", "server". Export it once from core, or give each environment\'s export a distinct name.',
			)
			workspace.write('alpha/src/server/types.ts', 'export interface ServerSession {}\n')
			const distinct = createSink()
			expect(await new CLI(distinct.options).execute([...args, '--json'])).toBe(EXIT_CLEAN)
			expect(JSON.parse(requireValue(distinct.output[0]))).toMatchObject({
				owners: [{ owner: 'alpha', source: 'candidate', names: ['ServerSession', 'Session'] }],
				conflicts: [],
			})
		} finally {
			workspace.destroy()
		}
	})

	it('prints an advisory per near name and equal structure a candidate adds and keeps the exit code', async () => {
		const guides = {
			router: [
				['Route', 'interface', '`{ path }`'],
				['handler', 'function', '`() => void`'],
			],
			store: [
				['Session', 'interface', '`{ id }`'],
				['Setting', 'interface', '`{ theme }`'],
				['StoreInterface', 'interface', '`{ get(), set(), delete() }`'],
				['MAX_LIMIT', 'const', '`2000`'],
			],
			alpha: [['Settings', 'interface', '`{ theme }`']],
		}
		const workspace = createScratch({
			files: {
				[`host/${CATALOG_AGENT_PATH}`]:
					'| Package |\n| --- |\n| @orkestrel/alpha |\n| @orkestrel/router |\n| @orkestrel/store |\n',
				'host/host.json': JSON.stringify(
					buildHostManifest({ entries: [], roots: ['guides'], surface: [] }),
				),
				'alpha/package.json': '{"name":"@orkestrel/alpha"}',
				...Object.fromEntries(
					Object.entries(guides).map(([owner, rows]) => [
						`host/guides/${owner}.md`,
						`# ${owner}\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n${rows.map(([name, kind, cell]) => `| \`${name}\` | ${kind} | ${cell} | Describes a value. |\n`).join('')}`,
					]),
				),
			},
		})
		try {
			const args = [
				'surface',
				'--from',
				join(workspace.path, 'host'),
				'--target',
				join(workspace.path, 'alpha'),
			]
			workspace.write(
				'alpha/guides/alpha.md',
				'# alpha\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Ledger` | interface | `{ entries }` | Describes a value. |\n| `Settings` | interface | `{ theme }` | Describes a value. |\n',
			)
			const control = createSink()
			expect(await new CLI(control.options).execute([...args, '--json'])).toBe(EXIT_CLEAN)
			expect(JSON.parse(requireValue(control.output[0]))).toMatchObject({
				collisions: [],
				conflicts: [],
				advisories: [],
			})
			workspace.write(
				'alpha/guides/alpha.md',
				`# alpha\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n${[
					['Handler', 'function', '`(request: Request) => void`'],
					['LIMIT', 'const', '`2000`'],
					['Ledger', 'interface', '`{ entries }`'],
					['Routes', 'interface', '`{ path }`'],
					['Sesion', 'interface', '`{ name }`'],
					['Settings', 'interface', '`{ theme }`'],
					['StoreShape', 'interface', '`{ get(), set(), delete() }`'],
				]
					.map(([name, kind, cell]) => `| \`${name}\` | ${kind} | ${cell} | Describes a value. |\n`)
					.join('')}`,
			)
			const advised = createSink()
			expect(await new CLI(advised.options).execute([...args, '--json'])).toBe(EXIT_CLEAN)
			expect(JSON.parse(requireValue(advised.output[0]))).toMatchObject({
				collisions: [],
				conflicts: [],
				advisories: [
					{
						name: 'Handler',
						owner: 'alpha',
						peer: { name: 'handler', owner: 'router' },
						similarity: 'case',
					},
					{
						name: 'Routes',
						owner: 'alpha',
						peer: { name: 'Route', owner: 'router' },
						similarity: 'plural',
					},
					{
						name: 'Routes',
						owner: 'alpha',
						peer: { name: 'Route', owner: 'router' },
						similarity: 'signature',
					},
					{
						name: 'Sesion',
						owner: 'alpha',
						peer: { name: 'Session', owner: 'store' },
						similarity: 'edit',
					},
					{
						name: 'StoreShape',
						owner: 'alpha',
						peer: { name: 'StoreInterface', owner: 'store' },
						similarity: 'signature',
					},
				],
			})
			const human = createSink()
			expect(await new CLI(human.options).execute(args)).toBe(EXIT_CLEAN)
			expect(human.output).toContain(
				'Surface advisory "Sesion": "alpha" adds it beside "Session" from "store" (edit). Rule it under fleet name ownership before the upload.',
			)
			expect(human.output.filter((line) => line.startsWith('Surface advisory '))).toHaveLength(5)
			expect(human.output.at(-1)).toBe('0 recorded collisions, 0 closed collisions.')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an unknown surface flag with the usage exit code', async () => {
		const workspace = createScratch()
		try {
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute(['surface', '--target', workspace.path, '--unknown']),
			).toBe(EXIT_USAGE)
			expect(sink.diagnostic.join('\n')).toContain('--unknown')
		} finally {
			workspace.destroy()
		}
	})

	it('reads a live guide and inventory after membership and reports candidate and live sources', async () => {
		const workspace = createScratch({
			files: {
				'alpha/package.json': '{"name":"@orkestrel/alpha"}',
				'alpha/src/core/index.ts': "export * from './types.js'\n",
				'alpha/src/core/types.ts': 'export interface LiveName {}\nexport interface LiveNames {}\n',
			},
		})
		const server = await createUpstreamServer({
			'/-/org/orkestrel/package': {
				status: 200,
				body: JSON.stringify({ '@orkestrel/beta': 'write' }),
			},
			'/orkestrel/alpha/refs/heads/main/guides/alpha.md': {
				status: 200,
				body: '## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `LiveNames` | interface | `{}` | Describes a value. |\n',
			},
			'/orkestrel/beta/refs/heads/main/guides/beta.md': {
				status: 200,
				body: '## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `LiveName` | interface | `{}` | Describes a value. |\n',
			},
			'/orkestrel/scaffold/refs/heads/main/host.json': {
				status: 200,
				body: JSON.stringify(buildHostManifest({ entries: [], roots: [], surface: [] })),
			},
		})
		try {
			const sink = createSink()
			expect(
				await new CLI({
					...sink.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--target', join(workspace.path, 'alpha'), '--json']),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				owners: [
					{ owner: 'alpha', source: 'candidate', names: ['LiveName', 'LiveNames'] },
					{ owner: 'beta', source: 'live', names: ['LiveName'] },
				],
				provenance: { guides: 'live', record: 'live' },
				collisions: [{ name: 'LiveName', standing: 'error', owners: ['alpha', 'beta'] }],
				advisories: [],
			})
			expect(server.paths[0]).toBe('/-/org/orkestrel/package')
			expect(server.paths).toContain('/orkestrel/alpha/refs/heads/main/guides/alpha.md')
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('reads a live published guide through the own exports of a guide candidate checkout', async () => {
		const workspace = createScratch({ files: GUIDE_CHECKOUT_FILES })
		const server = await createUpstreamServer({
			'/-/org/orkestrel/package': {
				status: 200,
				body: JSON.stringify({ '@orkestrel/beta': 'write' }),
			},
			'/orkestrel/beta/refs/heads/main/guides/beta.md': { status: 200, body: '# beta\n' },
			'/orkestrel/guide/refs/heads/main/guides/guide.md': { status: 200, body: '# guide\n' },
			'/orkestrel/scaffold/refs/heads/main/host.json': {
				status: 200,
				body: JSON.stringify(buildHostManifest({ entries: [], roots: [], surface: [] })),
			},
		})
		try {
			const sink = createSink()
			expect(
				await new CLI({
					...sink.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--target', workspace.path, '--json']),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				owners: [
					{ owner: 'beta', source: 'live', names: ['Checkout'] },
					{ owner: 'guide', source: 'candidate', names: ['Checkout'] },
				],
				collisions: [{ name: 'Checkout', standing: 'error', owners: ['beta', 'guide'] }],
			})
			expect(server.paths).toContain('/orkestrel/beta/refs/heads/main/guides/beta.md')
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('keeps the exit code when a candidate owner publishes a guide the parser refuses', async () => {
		const workspace = createScratch({
			files: {
				'alpha/package.json': '{"name":"@orkestrel/alpha"}',
				'alpha/src/core/index.ts': "export * from './types.js'\n",
				'alpha/src/core/types.ts': 'export interface Ledgers {}\n',
			},
		})
		const server = await createUpstreamServer({
			'/-/org/orkestrel/package': {
				status: 200,
				body: JSON.stringify({ '@orkestrel/beta': 'write' }),
			},
			'/orkestrel/alpha/refs/heads/main/guides/alpha.md': {
				status: 200,
				body: '## Surface\n\n| Name | Kind | Summary |\n| --- | --- | --- |\n| `Ledgers` | interface | Describes a value. |\n',
			},
			'/orkestrel/beta/refs/heads/main/guides/beta.md': {
				status: 200,
				body: '## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Ledger` | interface | `{ entries }` | Describes a value. |\n',
			},
			'/orkestrel/scaffold/refs/heads/main/host.json': {
				status: 200,
				body: JSON.stringify(buildHostManifest({ entries: [], roots: [], surface: [] })),
			},
		})
		try {
			const sink = createSink()
			expect(
				await new CLI({
					...sink.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--target', join(workspace.path, 'alpha'), '--json']),
			).toBe(EXIT_CLEAN)
			const result: unknown = JSON.parse(requireValue(sink.output[0]))
			expect(result).toMatchObject({
				owners: [
					{ owner: 'alpha', source: 'candidate', names: ['Ledgers'] },
					{ owner: 'beta', source: 'live', names: ['Ledger'] },
				],
				collisions: [],
				advisories: [
					{
						name: 'Ledgers',
						owner: 'alpha',
						peer: { name: 'Ledger', owner: 'beta' },
						similarity: 'plural',
					},
				],
			})
			expect(JSON.stringify(result)).not.toContain('signatures')
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('refuses an unreachable membership endpoint before guide or inventory requests', async () => {
		const registry = await createUpstreamServer({})
		const repository = await createUpstreamServer({})
		await registry.destroy()
		try {
			const sink = createSink()
			expect(
				await new CLI({
					...sink.options,
					upstream: { registry: { base: registry.base }, repository: { base: repository.base } },
				}).execute(['surface', '--json']),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				error: {
					code: 'FETCH',
					message: expect.stringContaining('Surface registry is unreachable from this host:'),
				},
			})
			expect(sink.output[0]).toContain('ECONNREFUSED')
			expect(sink.output[0]).toContain('--offline to check against the bundled guides')
			expect(repository.paths).toEqual([])
			expect(registry.paths).toEqual([])
		} finally {
			await repository.destroy()
		}
	})

	it('falls back after an HTTP or malformed membership answer and a missing guide without calling it offline', async () => {
		const workspace = createScratch()
		const record = {
			status: 200,
			body: JSON.stringify(
				buildHostManifest({
					entries: [],
					roots: [],
					surface: readSurfaceBaseline(resolveHostRoot()) ?? [],
				}),
			),
		}
		try {
			for (const membership of [
				{ status: 500, body: 'unavailable' },
				{ status: 200, body: 'not a record' },
			]) {
				const server = await createUpstreamServer({
					'/-/org/orkestrel/package': membership,
					'/orkestrel/scaffold/refs/heads/main/host.json': record,
				})
				try {
					const sink = createSink()
					expect(
						await new CLI({
							...sink.options,
							upstream: { registry: { base: server.base }, repository: { base: server.base } },
						}).execute(['surface', '--target', workspace.path, '--json']),
					).toBe(EXIT_DRIFT)
					expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
						owners: expect.arrayContaining([
							{ owner: 'emitter', names: expect.any(Array), source: 'floor' },
						]),
						provenance: { guides: 'floor', record: 'live' },
					})
					expect(server.paths).toContain('/orkestrel/emitter/refs/heads/main/guides/emitter.md')
					expect(server.paths).toContain('/orkestrel/scaffold/refs/heads/main/host.json')
					expect(sink.output[0]).not.toContain('unreachable')
				} finally {
					await server.destroy()
				}
			}
		} finally {
			workspace.destroy()
		}
	})

	it('reads one owner from the floor when its live guide is missing and exits with drift', async () => {
		const workspace = createScratch()
		const server = await createUpstreamServer({
			'/-/org/orkestrel/package': {
				status: 200,
				body: JSON.stringify({ '@orkestrel/emitter': 'write', '@orkestrel/beta': 'write' }),
			},
			'/orkestrel/beta/refs/heads/main/guides/beta.md': {
				status: 200,
				body: '## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `BetaOnly` | interface | `{}` | Describes a value. |\n',
			},
			'/orkestrel/scaffold/refs/heads/main/host.json': {
				status: 200,
				body: JSON.stringify(buildHostManifest({ entries: [], roots: [], surface: [] })),
			},
		})
		try {
			const sink = createSink()
			const options = {
				...sink.options,
				upstream: { registry: { base: server.base }, repository: { base: server.base } },
			}
			expect(
				await new CLI(options).execute(['surface', '--target', workspace.path, '--json']),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				owners: [
					{ owner: 'beta', names: ['BetaOnly'], source: 'live' },
					{ owner: 'emitter', names: expect.any(Array), source: 'floor' },
				],
				collisions: [],
				provenance: { guides: 'floor', record: 'live' },
			})
			expect(server.paths).toContain('/orkestrel/emitter/refs/heads/main/guides/emitter.md')
			const human = createSink()
			expect(
				await new CLI({ ...options, ...human.options }).execute([
					'surface',
					'--target',
					workspace.path,
				]),
			).toBe(EXIT_DRIFT)
			expect(human.output).toContain(
				'Surface owner "emitter" fell to the floor guide: no candidate or live guide answered.',
			)
			expect(human.output.join('\n')).not.toContain('"beta" fell')
			expect(human.output.at(-1)).toBe('0 recorded collisions, 0 closed collisions.')
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('uses the bundled floor offline and reads only a supplied root with from', async () => {
		const workspace = createScratch()
		const server = await createUpstreamServer({})
		try {
			const offline = createSink()
			expect(
				await new CLI({
					...offline.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--offline', '--target', workspace.path, '--json']),
			).toBe(EXIT_CLEAN)
			expect(JSON.parse(requireValue(offline.output[0]))).toMatchObject({
				provenance: { guides: 'floor', record: 'floor' },
				owners: expect.arrayContaining([
					{ owner: 'emitter', source: 'floor', names: expect.any(Array) },
				]),
			})
			workspace.write(
				'host.json',
				JSON.stringify(buildHostManifest({ entries: [], roots: [], surface: [] })),
			)
			const local = createSink()
			expect(
				await new CLI({
					...local.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--from', workspace.path, '--target', workspace.path, '--json']),
			).toBe(EXIT_CLEAN)
			expect(JSON.parse(requireValue(local.output[0]))).toEqual({
				owners: [],
				collisions: [],
				conflicts: [],
				advisories: [],
				provenance: {},
			})
			expect(server.paths).toEqual([])
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('refuses a candidate under json with the drift exit code', async () => {
		const workspace = createScratch()
		try {
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'surface',
					workspace.path,
					'--from',
					workspace.path,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				error: { code: 'TARGET', message: expect.stringContaining('package.json') },
			})
			expect(sink.diagnostic).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an app-only candidate by naming that it publishes no surface', async () => {
		const workspace = createScratch({ files: { 'package.json': '{"name":"@orkestrel/taverna"}' } })
		try {
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'surface',
					workspace.path,
					'--from',
					workspace.path,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal = JSON.parse(requireValue(sink.output[0]))
			expect(refusal.error.code).toBe('TARGET')
			expect(refusal.error.message).toContain('publishes no surface')
			expect(refusal.error.message).toContain('test:policy surface rule')
			expect(refusal.error.message).not.toContain('Add its guide or source directory')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a membership closed before its headers or timed out without requesting a guide or record', async () => {
		const registry = await createUpstreamServer({
			'/-/org/orkestrel/package': { status: 200, body: '{}', held: true },
		})
		const repository = await createUpstreamServer({})
		try {
			const closed = createSink()
			const run = new CLI({
				...closed.options,
				upstream: { registry: { base: registry.base }, repository: { base: repository.base } },
			}).execute(['surface', '--json'])
			await registry.arrival('/-/org/orkestrel/package')
			await registry.destroy()
			expect(await run).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(closed.output[0]))).toMatchObject({
				error: {
					code: 'FETCH',
					message: expect.stringContaining(
						`Surface registry is unreachable from this host: the organization package list at ${registry.base}/-/org/orkestrel/package produced no answer:`,
					),
				},
			})
			expect(registry.paths).toEqual(['/-/org/orkestrel/package'])
			const held = await createUpstreamServer({
				'/-/org/orkestrel/package': { status: 200, body: '{}', held: true },
			})
			try {
				const timed = createSink()
				expect(
					await new CLI({
						...timed.options,
						upstream: {
							registry: { base: held.base, timeout: 25 },
							repository: { base: repository.base },
							retries: 2,
						},
					}).execute(['surface', '--json']),
				).toBe(EXIT_DRIFT)
				expect(timed.output[0]).toContain('produced no answer: TimeoutError')
			} finally {
				await held.destroy()
			}
			expect(repository.paths).toEqual([])
		} finally {
			await registry.destroy()
			await repository.destroy()
		}
	})

	it('reports record fallback and unread owners without inventing an empty claim', async () => {
		const workspace = createScratch()
		const server = await createUpstreamServer({
			'/-/org/orkestrel/package': {
				status: 200,
				body: JSON.stringify({ '@orkestrel/unpublished': 'write', '@orkestrel/alpha': 'write' }),
			},
			'/orkestrel/alpha/refs/heads/main/guides/alpha.md': { status: 200, body: '# Alpha\n' },
		})
		try {
			const sink = createSink()
			expect(
				await new CLI({
					...sink.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--target', workspace.path, '--json']),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				owners: [
					{ owner: 'alpha', names: [], source: 'live' },
					{ owner: 'unpublished', source: 'unread' },
				],
				provenance: { guides: 'floor', record: 'floor' },
			})
			expect(JSON.parse(requireValue(sink.output[0])).owners[1]).not.toHaveProperty('names')
			const human = createSink()
			expect(
				await new CLI({
					...human.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--target', workspace.path]),
			).toBe(EXIT_DRIFT)
			expect(human.output.join('\n')).toContain('"unpublished" is unread')
			expect(human.output.join('\n')).toContain(
				'Surface record fell to the floor inventory: the vendored inventory at',
			)
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('exits with drift and names the fallback when only membership fell to the floor', async () => {
		const workspace = createScratch()
		const server = await createUpstreamServer({
			'/-/org/orkestrel/package': { status: 500, body: 'unavailable' },
			'/orkestrel/scaffold/refs/heads/main/host.json': {
				status: 200,
				body: JSON.stringify(buildHostManifest({ entries: [], roots: [], surface: [] })),
			},
			...Object.fromEntries(
				catalogToNames(readHostFloor()).map((name) => {
					const owner = name.replace('@orkestrel/', '')
					return [
						`/orkestrel/${owner}/refs/heads/main/guides/${owner}.md`,
						{ status: 200, body: `# ${owner}\n` },
					] as const
				}),
			),
		})
		try {
			const options = {
				upstream: { registry: { base: server.base }, repository: { base: server.base } },
			}
			const sink = createSink()
			expect(
				await new CLI({ ...sink.options, ...options }).execute([
					'surface',
					'--target',
					workspace.path,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result = JSON.parse(requireValue(sink.output[0]))
			expect(result.provenance).toEqual({ membership: 'floor', guides: 'live', record: 'live' })
			expect(result.owners.length).toBeGreaterThan(0)
			expect(result.owners.every(({ source }: { source: string }) => source === 'live')).toBe(true)
			const human = createSink()
			expect(
				await new CLI({ ...human.options, ...options }).execute([
					'surface',
					'--target',
					workspace.path,
				]),
			).toBe(EXIT_DRIFT)
			expect(human.output[0]).toBe(
				`Surface membership fell to the floor catalog table: The organization package list at ${server.base}/-/org/orkestrel/package produced no answer.`,
			)
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('exits with drift when every guide is live and only the record fell to the floor', async () => {
		const workspace = createScratch()
		const server = await createUpstreamServer({
			'/-/org/orkestrel/package': {
				status: 200,
				body: JSON.stringify({ '@orkestrel/alpha': 'write' }),
			},
			'/orkestrel/alpha/refs/heads/main/guides/alpha.md': { status: 200, body: '# Alpha\n' },
		})
		try {
			const sink = createSink()
			expect(
				await new CLI({
					...sink.options,
					upstream: { registry: { base: server.base }, repository: { base: server.base } },
				}).execute(['surface', '--target', workspace.path, '--json']),
			).toBe(EXIT_DRIFT)
			const result = JSON.parse(requireValue(sink.output[0]))
			expect(result.owners).toEqual([{ owner: 'alpha', names: [], source: 'live' }])
			expect(result.provenance).toEqual({ membership: 'live', guides: 'live', record: 'floor' })
		} finally {
			workspace.destroy()
			await server.destroy()
		}
	})

	it('reports an unread owner with drift under offline and under from', async () => {
		const workspace = createScratch({
			files: {
				[`host/${CATALOG_AGENT_PATH}`]:
					'| Package |\n| --- |\n| @orkestrel/alpha |\n| @orkestrel/ghost |\n',
				'host/guides/alpha.md': '# Alpha\n',
				'host/host.json': JSON.stringify(
					buildHostManifest({ entries: [], roots: [], surface: [] }),
				),
			},
		})
		try {
			const from = ['--from', join(workspace.path, 'host'), '--target', workspace.ensure('empty')]
			for (const args of [
				['surface', ...from, '--json'],
				['surface', '--offline', ...from, '--json'],
			]) {
				const sink = createSink()
				expect(await new CLI(sink.options).execute(args)).toBe(EXIT_DRIFT)
				expect(JSON.parse(requireValue(sink.output[0]))).toEqual({
					owners: [
						{ owner: 'alpha', names: [], source: 'floor' },
						{ owner: 'ghost', source: 'unread' },
					],
					collisions: [],
					conflicts: [],
					advisories: [],
					provenance: {},
				})
			}
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an unreachable repository before any guide request', async () => {
		const registry = await createUpstreamServer({
			'/-/org/orkestrel/package': {
				status: 200,
				body: JSON.stringify({ '@orkestrel/alpha': 'write' }),
			},
		})
		const repository = await createUpstreamServer({})
		await repository.destroy()
		try {
			const sink = createSink()
			expect(
				await new CLI({
					...sink.options,
					upstream: { registry: { base: registry.base }, repository: { base: repository.base } },
				}).execute(['surface', '--json']),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0]))).toMatchObject({
				error: {
					code: 'FETCH',
					message: expect.stringContaining(
						`Surface repository is unreachable from this host: the vendored inventory at ${repository.base}/orkestrel/scaffold/refs/heads/main/host.json produced no answer:`,
					),
				},
			})
			expect(sink.output[0]).toContain('--offline to check against the bundled guides')
			expect(registry.paths[0]).toBe('/-/org/orkestrel/package')
		} finally {
			await registry.destroy()
		}
	})

	it('reads floor guides through the verified host of a built root', async () => {
		const workspace = createScratch({
			files: {
				'host/guides/alpha.md': '# Alpha\n',
				'host/guides/beta.md':
					'# Beta\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Undeclared` | interface | `{}` | Describes a claim. |\n',
			},
		})
		try {
			const catalog = '| Package |\n| --- |\n| @orkestrel/alpha |\n| @orkestrel/beta |\n'
			workspace.write(`host/${pathToStorage(CATALOG_AGENT_PATH)}`, catalog)
			workspace.write(
				'host/manifest.json',
				JSON.stringify(
					buildHostManifest({
						entries: [
							buildHostManifestEntry({
								storage: pathToStorage(CATALOG_AGENT_PATH),
								destination: CATALOG_AGENT_PATH,
								digest: computeDigest(catalog),
							}),
							buildHostManifestEntry({
								storage: pathToStorage('guides/alpha.md'),
								destination: 'guides/alpha.md',
								digest: computeDigest('# Alpha\n'),
							}),
						],
						roots: ['guides'],
						surface: [],
					}),
				),
			)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'surface',
					'--from',
					join(workspace.path, 'host'),
					'--target',
					workspace.ensure('empty'),
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(requireValue(sink.output[0])).owners).toEqual([
				{ owner: 'alpha', names: [], source: 'floor' },
				{ owner: 'beta', source: 'unread' },
			])
		} finally {
			workspace.destroy()
		}
	})
})

describe('CLI surface creation and migration', () => {
	beforeAll(async () => {
		STAGED_HOST.hold(createSharedHost())
		AUDIT_REGISTRY.hold(await createUpstreamServer(AUDIT_REPLIES))
	}, 30_000)

	it('repairs every selected showcase declaration in both sections and audits secondary drift', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('display')
			const args = ['--offline', '--from', host, '--target', target, '--json']
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'display',
					'--app',
					'browser',
					'--showcase',
					...args,
				]),
			).toBe(EXIT_CLEAN)
			const original = requireValue(workspace.read('display/package.json'))
			createRepository(target)
			for (const [name, range] of [
				['vite', '^8.4.4'],
				['vite-plugin-singlefile', '2.3.3'],
			] as const) {
				for (const section of ['dependencies', 'devDependencies'] as const) {
					for (const verb of ['repair', 'overwrite']) {
						const parsed: {
							dependencies: Record<string, string>
							devDependencies: Record<string, string>
						} = JSON.parse(original)
						// Both sections declare the range, and the section under test declares the drifted one.
						const manifest = {
							...parsed,
							dependencies: {
								...parsed.dependencies,
								[name]: section === 'dependencies' ? '^2.2.0' : range,
							},
							devDependencies: {
								...parsed.devDependencies,
								[name]: section === 'devDependencies' ? '^2.2.0' : range,
							},
						}
						workspace.write('display/package.json', JSON.stringify(manifest))
						const audited = createSink()
						expect(await new CLI(audited.options).execute(['audit', ...args])).toBe(EXIT_DRIFT)
						const audit: AuditResult = JSON.parse(audited.output[0] ?? '')
						expect(
							audit.questions.some(({ message }) =>
								message.includes('showcase dependency contract'),
							),
						).toBe(true)
						const sink = createSink()
						expect(
							await new CLI(sink.options).execute([
								verb,
								...(verb === 'overwrite' ? ['--dirty'] : []),
								...args,
							]),
						).toBe(verb === 'overwrite' ? EXIT_DRIFT : EXIT_CLEAN)
						expect(JSON.parse(requireValue(workspace.read('display/package.json')))).toMatchObject({
							dependencies: { [name]: range },
							devDependencies: { [name]: range },
						})
						const result: RepairResult = JSON.parse(sink.output[0] ?? '')
						expect(result.audit.questions).toEqual([])
					}
				}
			}
		} finally {
			workspace.destroy()
		}
	}, 40_000)

	// A target that predates the commands module lacks the file, so the deleted case is the
	// migration: both verbs write the seed it never received.
	it('keeps registered browser commands through repair and overwrite and restores a deleted seed', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('display')
			const args = ['--offline', '--from', host, '--target', target, '--json']
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'display',
					'--app',
					'browser',
					...args,
				]),
			).toBe(EXIT_CLEAN)
			expect(requireValue(workspace.read('display/configs/commands.ts'))).toBe(
				CONFIG_TEMPLATES.commands,
			)
			createRepository(target)
			for (const verb of ['repair', 'overwrite']) {
				const command = [verb, ...(verb === 'overwrite' ? ['--dirty'] : []), ...args]
				const exit = verb === 'overwrite' ? EXIT_DRIFT : EXIT_CLEAN
				workspace.write('display/configs/commands.ts', COMMANDS_PROBE_TEXT)
				const kept = createSink()
				expect(await new CLI(kept.options).execute(command)).toBe(exit)
				const retained: RepairResult = JSON.parse(kept.output[0] ?? '')
				expect(retained.written).not.toContain('configs/commands.ts')
				expect(workspace.read('display/configs/commands.ts')).toBe(COMMANDS_PROBE_TEXT)
				workspace.remove('display/configs/commands.ts')
				const restored = createSink()
				expect(await new CLI(restored.options).execute(command)).toBe(exit)
				const result: RepairResult = JSON.parse(restored.output[0] ?? '')
				expect(result.written).toContain('configs/commands.ts')
				expect(requireValue(workspace.read('display/configs/commands.ts'))).toBe(
					CONFIG_TEMPLATES.commands,
				)
			}
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('refuses malformed selected showcase declarations before manifest or configuration writes', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('display')
			const args = ['--offline', '--from', host, '--target', target, '--json']
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'display',
					'--app',
					'browser',
					'--showcase',
					...args,
				]),
			).toBe(EXIT_CLEAN)
			const original = requireValue(workspace.read('display/package.json'))
			createRepository(target)
			for (const name of ['vite', 'vite-plugin-singlefile']) {
				for (const section of ['dependencies', 'devDependencies'] as const) {
					for (const value of [17, null, false, {}, []]) {
						const parsed: {
							dependencies: Record<string, unknown>
							devDependencies: Record<string, unknown>
						} = JSON.parse(original)
						const manifest = { ...parsed, [section]: { ...parsed[section], [name]: value } }
						const malformed = JSON.stringify(manifest)
						workspace.write('display/package.json', malformed)
						workspace.write('display/vite.config.ts', 'untouched configuration')
						const audited = createSink()
						expect(await new CLI(audited.options).execute(['audit', ...args])).toBe(EXIT_DRIFT)
						const audit: AuditResult = JSON.parse(audited.output[0] ?? '')
						expect(
							audit.questions.some(
								({ message }) =>
									message.includes('showcase') && message.includes(`${section}.${name}`),
							),
						).toBe(true)
						for (const verb of ['repair', 'overwrite']) {
							const sink = createSink()
							expect(
								await new CLI(sink.options).execute([
									verb,
									...(verb === 'overwrite' ? ['--dirty'] : []),
									'--groups',
									'configs',
									...args,
								]),
							).toBe(EXIT_DRIFT)
							expect(sink.output.join('\n')).toContain(`${section}.${name}`)
							expect(workspace.read('display/package.json')).toBe(malformed)
							expect(workspace.read('display/vite.config.ts')).toBe('untouched configuration')
						}
					}
				}
			}
		} finally {
			workspace.destroy()
		}
	}, 30_000)
	it('audits override-only drift and repairs selected showcase pins online and offline without moving runtime declarations', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const blueprint = createBlueprint('display', {
			app: ['browser'],
			showcase: true,
			journey: true,
			extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
		})
		const replies = Object.fromEntries(
			Object.entries(blueprintToDevDependencies(blueprint)).map(([name, range]) => [
				`/${name.replace('/', '%2F')}`,
				{ status: 200, body: buildPackument(range.replace(/^\^/u, '')) },
			]),
		)
		const server = await createUpstreamServer({
			...replies,
			'/vite': { status: 200, body: buildPackument('8.9.0') },
			'/vite-plugin-singlefile': { status: 200, body: buildPackument('2.9.0') },
		})
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('display')
			const args = ['--from', host, '--target', target, '--json']
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'display',
					'--app',
					'browser',
					'--showcase',
					'--extend',
					'browser:vue',
					'--offline',
					...args,
				]),
			).toBe(EXIT_CLEAN)
			const original = requireValue(workspace.read('display/package.json'))
			expect(JSON.parse(original)).toMatchObject({
				devDependencies: { vite: '^8.4.4', 'vite-plugin-singlefile': '2.3.3' },
				overrides: { 'vite-plugin-singlefile@2.3.3': { micromatch: 'npm:picomatch@2.3.2' } },
			})
			workspace.write('display/package.json', original.replace('npm:picomatch@2.3.2', 'old'))
			const audited = createSink()
			expect(await new CLI(audited.options).execute(['audit', '--offline', ...args])).toBe(
				EXIT_DRIFT,
			)
			const audit: AuditResult = JSON.parse(audited.output[0] ?? '')
			expect(
				audit.questions.some(({ message }) => message.includes('showcase dependency contract')),
			).toBe(true)
			for (const offline of [true, false]) {
				const parsed: {
					dependencies: Record<string, string>
					devDependencies: Record<string, string>
					overrides: Record<string, unknown>
				} = JSON.parse(original)
				const { 'vite-plugin-singlefile': _moved, ...development } = parsed.devDependencies
				const drifted = {
					...parsed,
					dependencies: { ...parsed.dependencies, 'vite-plugin-singlefile': '^2.2.0' },
					devDependencies: { ...development, vite: '^6.0.0', 'unrelated-exact': '1.2.3' },
					overrides: { unrelated: { child: 'keep' } },
				}
				workspace.write('display/package.json', JSON.stringify(drifted, undefined, '\t'))
				const sink = createSink()
				expect(
					await new CLI(buildCLIOptions(sink, server.base)).execute([
						'repair',
						...(offline ? ['--offline'] : []),
						'--groups',
						'configs',
						...args,
					]),
				).toBe(EXIT_CLEAN)
				const repaired = requireValue(workspace.read('display/package.json'))
				expect(JSON.parse(repaired)).toMatchObject({
					dependencies: { 'vite-plugin-singlefile': '2.3.3' },
					devDependencies: { vite: '^8.4.4', 'unrelated-exact': '1.2.3' },
					overrides: {
						unrelated: { child: 'keep' },
						'vite-plugin-singlefile@2.3.3': { micromatch: 'npm:picomatch@2.3.2' },
					},
				})
				expect(JSON.parse(repaired).devDependencies).not.toHaveProperty('vite-plugin-singlefile')
				const repeated = createSink()
				expect(
					await new CLI(buildCLIOptions(repeated, server.base)).execute([
						'repair',
						...(offline ? ['--offline'] : []),
						'--groups',
						'configs',
						...args,
					]),
				).toBe(EXIT_CLEAN)
				const result: RepairResult = JSON.parse(repeated.output[0] ?? '')
				expect(result.written).toEqual([])
				expect(workspace.read('display/package.json')).toBe(repaired)
			}
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('refuses unsafe showcase overrides before any write and keeps missing dependencies blocked in repair', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('display')
			const args = ['--offline', '--from', host, '--target', target, '--json']
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'display',
					'--app',
					'browser',
					'--showcase',
					...args,
				]),
			).toBe(EXIT_CLEAN)
			const original = requireValue(workspace.read('display/package.json'))
			for (const malformed of [
				original.replace('"micromatch": "npm:picomatch@2.3.2"', '"micromatch": {}'),
				original.replace('"overrides": {', '"overrides": {}, "overrides": {'),
			]) {
				workspace.write('display/package.json', malformed)
				workspace.write('display/vite.config.ts', 'unchanged config')
				for (const verb of ['repair', 'overwrite']) {
					expect(await new CLI(createSink().options).execute([verb, ...args])).toBe(EXIT_DRIFT)
					expect(workspace.read('display/package.json')).toBe(malformed)
					expect(workspace.read('display/vite.config.ts')).toBe('unchanged config')
				}
			}
			const missing = original.replace(/\s*"vite-plugin-singlefile": "2\.3\.3",?/u, '')
			workspace.write('display/package.json', missing)
			expect(await new CLI(createSink().options).execute(['repair', ...args])).toBe(EXIT_DRIFT)
			expect(workspace.read('display/package.json')).toBe(missing)
			expect(workspace.read('display/vite.config.ts')).toBe('unchanged config')
		} finally {
			workspace.destroy()
		}
	})

	it('lands showcase override and pin repairs in overwrite before a catalog failure, including a missing plugin', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		try {
			const host = STAGED_HOST.value.root
			for (const offline of [true, false]) {
				const name = offline ? 'local' : 'network'
				const target = workspace.ensure(name)
				const args = ['--from', host, '--target', target, '--json']
				expect(
					await new CLI(createSink().options).execute([
						'new',
						name,
						'--app',
						'browser',
						'--showcase',
						'--offline',
						...args,
					]),
				).toBe(EXIT_CLEAN)
				const original = requireValue(workspace.read(`${name}/package.json`))
				workspace.write(
					`${name}/package.json`,
					original
						.replace(/\s*"vite-plugin-singlefile": "2\.3\.3",?/u, '')
						.replace('"vite": "^8.4.4"', '"vite": "^6.0.0"')
						.replace('npm:picomatch@2.3.2', 'old'),
				)
				workspace.write(`${name}/vite.config.ts`, 'stale config')
				createRepository(target)
				const sink = createSink()
				expect(
					await new CLI(buildCLIOptions(sink, server.base)).execute([
						'overwrite',
						'--dirty',
						...(offline ? ['--offline'] : []),
						...args,
					]),
				).toBe(EXIT_DRIFT)
				const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
				expect(result.note).toContain('catalog step did not complete')
				expect(JSON.parse(requireValue(workspace.read(`${name}/package.json`)))).toMatchObject({
					devDependencies: { vite: '^8.4.4', 'vite-plugin-singlefile': '2.3.3' },
					overrides: { 'vite-plugin-singlefile@2.3.3': { micromatch: 'npm:picomatch@2.3.2' } },
				})
				expect(workspace.read(`${name}/vite.config.ts`)).not.toBe('stale config')
				expect(await new CLI(createSink().options).execute(['audit', '--offline', ...args])).toBe(
					EXIT_CLEAN,
				)
			}
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	}, 30_000)
	it('refuses unsupported extensions and unmet option prerequisites before writing', async () => {
		const sink = createSink()
		const cli = new CLI(sink.options)
		expect(await cli.execute(['new', 'sample', '--themes'])).toBe(EXIT_USAGE)
		expect(await cli.execute(['new', 'sample', '--showcase'])).toBe(EXIT_USAGE)
		expect(
			await cli.execute(['new', 'sample', '--extend', 'browser:react', '--app', 'browser']),
		).toBe(EXIT_USAGE)
		expect(await cli.execute(['new', 'sample', '--extend', 'styles:core', '--styles'])).toBe(
			EXIT_USAGE,
		)
		expect(await cli.execute(['new', 'sample', '--extend', 'styles:', '--styles'])).toBe(EXIT_USAGE)
		expect(
			await cli.execute(['new', 'sample', '--extend', 'styles:print,styles:print', '--styles']),
		).toBe(EXIT_USAGE)
		expect(await cli.execute(['new', 'sample', '--extend', 'styles:print'])).toBe(EXIT_USAGE)
		expect(await cli.execute(['new', 'sample', '--extend', 'browser:vue'])).toBe(EXIT_USAGE)
		expect(
			await cli.execute([
				'new',
				'sample',
				'--extend',
				'styles:print',
				'--extend',
				'styles:print',
				'--styles',
			]),
		).toBe(EXIT_USAGE)
	})

	it('creates selected browser tooling and keeps journey implied', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('selected')
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'new',
					'selected',
					'--src',
					'browser',
					'--app',
					'browser',
					'--styles',
					'--themes',
					'--showcase',
					'--extend',
					'browser:vue,styles:print',
					'--offline',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read('selected/package.json')).toContain('"vue": "^3.5.40"')
			expect(workspace.read('selected/package.json')).toContain('vue-tsc --noEmit')
			expect(workspace.read('selected/vite.config.ts')).toContain(
				"import vue from '@vitejs/plugin-vue'",
			)
			expect(workspace.has('selected/configs/app/vite.journey.config.ts')).toBe(true)
			expect(workspace.has('selected/configs/app/vite.showcase.config.ts')).toBe(true)
			expect(sink.diagnostic).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('keeps an otherwise aligned migration audit clean', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('migration')
			const created = createSink()
			expect(
				await new CLI(created.options).execute([
					'new',
					'migration',
					'--app',
					'browser',
					'--offline',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('migration/app/browser/Arrival.vue', '<template><h1>Arrival</h1></template>')
			const audited = createSink()
			expect(
				await new CLI(audited.options).execute([
					'audit',
					'--offline',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: AuditResult = JSON.parse(audited.output[0] ?? '')
			expect(result.findings.every(({ drift }) => drift === 'aligned')).toBe(true)
			expect(result.questions).toContainEqual(
				expect.objectContaining({ field: 'extensions', blocking: false }),
			)
			for (const verb of ['repair', 'overwrite']) {
				const refused = createSink()
				expect(
					await new CLI(refused.options).execute([
						verb,
						'--offline',
						'--from',
						host,
						'--target',
						target,
					]),
				).toBe(EXIT_DRIFT)
				expect(refused.diagnostic.join('\n')).toContain('app/vue')
			}
		} finally {
			workspace.destroy()
		}
	})

	it('reports an advisory migration question and refuses repair before writing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('migration')
			workspace.write('migration/package.json', '{"name":"migration","private":true}')
			workspace.write(
				'migration/app/browser/components/Arrival.vue',
				'<template><h1>Arrival</h1></template>',
			)
			workspace.write('migration/vite.config.ts', 'retained configuration')
			const audit = createSink()
			expect(
				await new CLI(audit.options).execute([
					'audit',
					'--offline',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: AuditResult = JSON.parse(audit.output[0] ?? '')
			expect(result.questions).toContainEqual(
				expect.objectContaining({
					field: 'extensions',
					blocking: false,
					message: expect.stringContaining('app/vue'),
				}),
			)
			const repair = createSink()
			expect(
				await new CLI(repair.options).execute([
					'repair',
					'--offline',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_DRIFT)
			expect(repair.diagnostic.join('\n')).toContain('app/vue')
			expect(workspace.read('migration/vite.config.ts')).toBe('retained configuration')
			workspace.remove('migration/app/browser/components/Arrival.vue')
			workspace.write('migration/app/vue/Arrival.vue', '<template><h1>Arrival</h1></template>')
			const migrated = createSink()
			await new CLI(migrated.options).execute([
				'audit',
				'--offline',
				'--from',
				host,
				'--target',
				target,
				'--json',
			])
			const terminal: AuditResult = JSON.parse(migrated.output[0] ?? '')
			expect(terminal.questions.some((question) => question.field === 'extensions')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})
})

// Each describe that reads the audit replies starts one fixture server in `beforeAll` and stops it
// in `afterAll`; the options read its base when a case constructs the CLI.
const AUDIT_REGISTRY = new TestHolder<TestUpstreamInterface>()
const REGISTRY_OPTIONS: CLIOptions = {
	upstream: {
		registry: {
			get base() {
				return AUDIT_REGISTRY.value.base
			},
		},
		repository: {
			get base() {
				return AUDIT_REGISTRY.value.base
			},
		},
	},
}

describe('CLI usage', () => {
	it('refuses --bin by name on every reading verb', async () => {
		for (const verb of ['audit', 'repair', 'catalog', 'overwrite']) {
			const sink = createSink()
			expect(await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([verb, '--bin'])).toBe(
				EXIT_USAGE,
			)
			expect(sink.diagnostic).toStrictEqual([`USAGE: '${verb}' does not take --bin.`])
		}
	})

	it('answers a request for usage instead of running, and writes nothing to the diagnostic', async () => {
		const sink = createSink()
		expect(await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute(['--help'])).toBe(
			EXIT_CLEAN,
		)
		expect(sink.output).toStrictEqual(renderUsage())
		expect(sink.diagnostic).toStrictEqual([])
	})

	it('answers a request for usage on a verb, because usage replaces the run', async () => {
		for (const verb of VERBS) {
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([verb, '--help']),
			).toBe(EXIT_CLEAN)
			expect(sink.output).toStrictEqual(renderUsage())
		}
	})

	it.for(USAGE_CASES)(
		'refuses $label on the diagnostic, with the usage code',
		async (usageCase) => {
			const sink = createSink()
			expect(await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute(usageCase.argv)).toBe(
				EXIT_USAGE,
			)
			expect(sink.output).toStrictEqual([])
			expect(sink.diagnostic).toHaveLength(1)
			expect(sink.diagnostic[0] ?? '').toContain(usageCase.mention)
			expect(sink.diagnostic[0] ?? '').toContain(USAGE_CODE)
		},
	)

	it('refuses a group no plan has, naming what it does take', async () => {
		const sink = createSink()
		expect(
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--groups',
				'readme',
			]),
		).toBe(EXIT_USAGE)
		expect(sink.diagnostic[0] ?? '').toContain('readme')
		for (const group of ARTIFACT_GROUPS) expect(sink.diagnostic[0] ?? '').toContain(group)
	})

	it('accepts every group some plan has', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			for (const group of ARTIFACT_GROUPS) {
				const sink = createSink()
				const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--groups',
					group,
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				])
				expect(code).not.toBe(EXIT_USAGE)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an environment no workspace has, on each axis it is offered to', async () => {
		for (const axis of ['src', 'app']) {
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'new',
				'widget',
				`--${axis}`,
				'native',
			])
			expect(code).toBe(EXIT_USAGE)
			expect(sink.diagnostic[0] ?? '').toContain('native')
		}
	})

	it('refuses a dependency that is not a published fleet package', async () => {
		const sink = createSink()
		expect(
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'new',
				'widget',
				'--deps',
				'left-pad',
			]),
		).toBe(EXIT_USAGE)
		expect(sink.diagnostic[0] ?? '').toContain('left-pad')
	})

	it('reports a usage refusal as the one machine-readable value when --json was given', async () => {
		const sink = createSink()
		const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
			'audit',
			'--groups',
			'readme',
			'--json',
		])
		expect(code).toBe(EXIT_USAGE)
		expect(sink.diagnostic).toStrictEqual([])
		expect(sink.output).toHaveLength(1)
		expect(JSON.parse(sink.output[0] ?? '')).toStrictEqual({
			error: { code: USAGE_CODE, message: expect.stringContaining('readme') },
		})
	})
})

describe('CLI sanitization', () => {
	it('carries every hostile byte before it is written, which is what makes the check below able to fail', () => {
		for (const byte of HOSTILE_BYTES) expect(HOSTILE_ARGUMENT).toContain(byte)
	})

	it('passes on no hostile byte from a command line it refuses', async () => {
		const sink = createSink()
		expect(
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([HOSTILE_ARGUMENT]),
		).toBe(EXIT_USAGE)
		expect(sink.diagnostic).toHaveLength(1)
		for (const byte of HOSTILE_BYTES) expect(sink.diagnostic[0] ?? '').not.toContain(byte)
	})

	it('forges no second line out of a line break in an argument', async () => {
		const sink = createSink()
		await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([HOSTILE_ARGUMENT])
		expect(sink.diagnostic).toHaveLength(1)
		expect(sink.diagnostic[0] ?? '').toContain('pull forged')
	})

	it('keeps the visible word the refusal is about', async () => {
		const sink = createSink()
		await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([HOSTILE_ARGUMENT])
		expect(sink.diagnostic[0] ?? '').toContain('pull')
	})

	it('repaints no printed line from a lone carriage return in an argument', async () => {
		const sink = createSink()
		expect(
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute(['audit', 'first\rsecond']),
		).toBe(EXIT_USAGE)
		expect(sink.diagnostic).toHaveLength(1)
		expect(sink.diagnostic[0] ?? '').not.toContain('\r')
		expect(sink.diagnostic[0] ?? '').toContain('first second')
	})

	it('passes on no hostile byte through the machine-readable path either', async () => {
		const sink = createSink()
		const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
			'audit',
			'--groups',
			HOSTILE_ARGUMENT,
			'--json',
		])
		expect(code).toBe(EXIT_USAGE)
		expect(sink.output).toHaveLength(1)
		for (const byte of HOSTILE_BYTES) expect(sink.output[0] ?? '').not.toContain(byte)
		expect(JSON.parse(sink.output[0] ?? '')).toHaveProperty('error.code', USAGE_CODE)
	})
})

describe('CLI new', () => {
	it('creates the journey axis for a browser application and omits it for core', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			for (const app of ['browser', 'core']) {
				const target = workspace.ensure(app)
				const sink = createSink()
				expect(
					await new CLI(sink.options).execute([
						'new',
						'sample',
						'--app',
						app,
						'--offline',
						'--from',
						fleet.host,
						'--target',
						target,
						'--json',
					]),
				).toBe(EXIT_CLEAN)
				const root = requireValue(workspace.read(`${app}/vite.config.ts`))
				const manifest = requireValue(workspace.read(`${app}/package.json`))
				expect(workspace.has(`${app}/configs/app/vite.journey.config.ts`)).toBe(app === 'browser')
				expect(root.includes('export function appJourney(')).toBe(app === 'browser')
				expect(root.includes("exclude: ['tests/app/browser/integration.test.ts']")).toBe(
					app === 'browser',
				)
				expect(manifest.includes('"test:journey":')).toBe(app === 'browser')
				expect(
					/"test": "vitest run [^"]*--project app:[^"]* && npm run test:journey"/u.test(manifest),
				).toBe(app === 'browser')
			}
		} finally {
			workspace.destroy()
		}
	})

	it('creates a bin workspace that round-trips through audit', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			const created = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...created.options }).execute([
					'new',
					'widget',
					'--src',
					'core,server',
					'--bin',
					'--from',
					fleet.host,
					'--target',
					fresh,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: MaterializeResult = JSON.parse(created.output[0] ?? '')
			for (const path of [
				'src/bin/main.ts',
				'tests/src/bin/main.test.ts',
				'configs/src/vite.bin.config.ts',
				'configs/src/tsconfig.bin.json',
			]) {
				expect(result.written).toContain(path)
			}
			expect(JSON.parse(requireValue(workspace.read('fresh/package.json')))).toHaveProperty('bin', {
				widget: 'dist/bin/main.js',
			})

			const audited = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...audited.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fresh,
				]),
			).toBe(EXIT_CLEAN)
		} finally {
			workspace.destroy()
		}
	})

	it('writes every planned path into a vacant target and reports what it wrote', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'new',
				'widget',
				'--src',
				'core',
				'--from',
				fleet.host,
				'--target',
				fresh,
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(sink.diagnostic).toStrictEqual([])
			expect(workspace.read('fresh/package.json')).toContain('widget')
			expect(sink.output.join('\n')).toContain(String(FLEET_ARTIFACT_COUNT))
		} finally {
			workspace.destroy()
		}
	})

	it('emits one machine-readable value naming every path it wrote', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'new',
				'widget',
				'--src',
				'core',
				'--from',
				fleet.host,
				'--target',
				fresh,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(sink.output).toHaveLength(1)
			const result: NewResult = JSON.parse(sink.output[0] ?? '')
			expect(result.written).toHaveLength(FLEET_ARTIFACT_COUNT)
			expect(result.written).toContain('package.json')
			expect(result.removed).toStrictEqual([])
			expect(result.provenance).toStrictEqual({ versions: 'live' })
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a workspace that declares no environment at all', async () => {
		const sink = createSink()
		expect(await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute(['new', 'widget'])).toBe(
			EXIT_DRIFT,
		)
		expect(sink.diagnostic[0] ?? '').toContain('src')
	})

	it('refuses a name the gate will not generate', async () => {
		const sink = createSink()
		expect(
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'new',
				'Widget',
				'--src',
				'core',
			]),
		).toBe(EXIT_DRIFT)
		expect(sink.diagnostic[0] ?? '').toContain('Widget')
	})

	it('refuses a target that already holds a workspace', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'new',
				'widget',
				'--src',
				'core',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic[0] ?? '').toContain('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	// The gate answers this shape with an advisory, because the verbs that read an
	// existing workspace need the plan it used to refuse. `new` is the verb that
	// chooses the shape, so it is the one that refuses: the manifest it would write
	// names a core build the workspace never runs.
	it('refuses to create a published axis of several environments without core', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('refused-shape')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'new',
				'widget',
				'--src',
				'browser,server',
				'--from',
				fleet.host,
				'--target',
				fresh,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.output).toStrictEqual([])
			expect(sink.diagnostic.join('\n')).toContain('BLOCKED')
			expect(sink.diagnostic.join('\n')).toContain('core at the package root')
			expect(readFileHex(fresh, 'package.json')).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	// `BLOCKED` names one fact — this blueprint will not be built — so every
	// refusal a creating verb can meet carries it, and the question quoted beside it
	// is what tells them apart. The advisory refusal above is the other half of
	// this pair; splitting the code would give one fact more than one name.
	it('refuses a blocking and a non-blocking question under the one refusal code', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blocked = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...blocked.options }).execute([
				'new',
				'Widget',
				'--src',
				'core',
				'--from',
				fleet.host,
				'--target',
				workspace.ensure('refused-name'),
			])

			expect(code).toBe(EXIT_DRIFT)
			expect(blocked.diagnostic.join('\n')).toContain('BLOCKED')
			expect(blocked.diagnostic.join('\n')).toContain('lowercase alphanumeric name')
		} finally {
			workspace.destroy()
		}
	})

	// `#derive` reconstructs `src` from the directories on disk, so a workspace
	// publishing browser and server without core is a shape the reading verbs meet
	// whatever `new` will create. While the gate refused it, `audit` compared
	// nothing and `repair` could not reach the paths that needed repairing.
	it('compares a target whose published axis lacks core', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const lacking = workspace.ensure('lacking')
			workspace.write('lacking/package.json', ALIGNED_MANIFEST_TEXT)
			workspace.ensure('lacking/src/browser')
			workspace.ensure('lacking/src/server')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				lacking,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.findings.length).toBeGreaterThan(20)
			expect(audit.findings.some(({ drift }) => drift === 'missing')).toBe(true)
			expect(audit.questions.every(({ blocking }) => !blocking)).toBe(true)
			expect(audit.questions.some(({ field }) => field === 'src')).toBe(true)
		} finally {
			workspace.destroy()
		}
	})
})

describe('CLI upstream baselines', () => {
	it('reports catalog offline as a usage error', async () => {
		const sink = createSink()
		expect(await new CLI(sink.options).execute(['catalog', '--offline'])).toBe(EXIT_USAGE)
		expect(sink.diagnostic).toStrictEqual(["USAGE: 'catalog' does not take --offline."])
	})

	it('takes the host live when every declared digest matches and takes the floor when the repository is dark', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const live = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...buildInstalledHostReplies(),
		})
		const dark = await createUpstreamServer({})
		const repository = dark.base
		await dark.destroy()
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('host-baseline')
			const created = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...created.options }).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)

			const aligned = createSink()
			expect(
				await new CLI(buildCLIOptions(aligned, live.base)).execute([
					'repair',
					'--groups',
					'docs',
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const alignedResult: RepairResult = JSON.parse(aligned.output[0] ?? '')
			expect.soft(alignedResult).toHaveProperty('provenance.host', 'live')
			expect
				.soft(live.paths.filter((path) => path.startsWith('/orkestrel/scaffold/refs/heads/main/')))
				.toStrictEqual(['/orkestrel/scaffold/refs/heads/main/host.json'])

			workspace.write('host-baseline/AGENTS.md', '# Drifted\n')
			const forced = createSink()
			expect(
				await new CLI({
					...forced.options,
					upstream: {
						registry: { base: live.base },
						repository: { base: repository },
					},
				}).execute(['repair', '--groups', 'docs', '--target', target, '--json']),
			).toBe(EXIT_DRIFT)
			const forcedResult: RepairResult = JSON.parse(forced.output[0] ?? '')
			expect(forcedResult).toHaveProperty('provenance.host', 'floor')
			expect(forcedResult).toHaveProperty('provenance.versions', 'live')
			expect(forced.diagnostic.join('\n')).toContain('host=floor')
			// The restore landed. `AGENTS.md` is the planned pointer rather than a
			// vendored file, so the bytes come from the compiler; which baseline the
			// host took is the `provenance.host` reading above.
			expect(workspace.read('host-baseline/AGENTS.md')).toBe(ARTIFACT_TEMPLATES.docs.agents)
		} finally {
			await live.destroy()
			workspace.destroy()
		}
	})

	// A canon path is staged for reading, and the one such path a plan claims is
	// owned by presence, so no run places bytes fetched for either. Asking the
	// repository for one spends a round trip on bytes nothing writes. The drifted
	// vendored path is the control: the same run still fetches what a target does
	// receive, so an empty canon list is a filter rather than a fetch that never ran.
	it('asks the repository for no canon path while fetching a drifted vendored one', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const live = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...buildInstalledHostReplies(),
		})
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('canon-fetch')
			const created = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...created.options }).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('canon-fetch/.claude/settings.json', '{ "drifted": true }\n')
			const sink = createSink()
			await new CLI(buildCLIOptions(sink, live.base)).execute([
				'audit',
				'--target',
				target,
				'--json',
			])
			const prefix = '/orkestrel/scaffold/refs/heads/main/'
			const requested = live.paths
				.filter((path) => path.startsWith(prefix))
				.map((path) => path.slice(prefix.length))
			expect(requested.filter((path) => isCanonPath(path))).toStrictEqual([])
			expect(requested).toContain('.claude/settings.json')
		} finally {
			await live.destroy()
			workspace.destroy()
		}
	})

	it('writes the same distributed new baseline when transport forces it and when offline selects it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const dark = await createUpstreamServer({})
		const base = dark.base
		await dark.destroy()
		try {
			const forcedTarget = workspace.ensure('forced-new')
			const forced = createSink()
			expect(
				await new CLI(buildCLIOptions(forced, base)).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--target',
					forcedTarget,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const forcedResult: MaterializeResult = JSON.parse(forced.output[0] ?? '')
			expect(forcedResult).toHaveProperty('provenance', {
				versions: 'floor',
				host: 'floor',
			})
			expect(forced.diagnostic.join('\n')).toContain('versions=floor')
			expect(forced.diagnostic.join('\n')).toContain('host=floor')

			const offlineTarget = workspace.ensure('offline-new')
			const offline = createSink()
			expect(
				await new CLI(offline.options).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--offline',
					'--target',
					offlineTarget,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const offlineResult: MaterializeResult = JSON.parse(offline.output[0] ?? '')
			expect(offlineResult).toHaveProperty('provenance', {
				versions: 'floor',
				host: 'floor',
			})
			expect(offline.diagnostic).toStrictEqual([])
			expect(offlineResult.written).toStrictEqual(forcedResult.written)
			for (const path of forcedResult.written) {
				expect(readFileHex(offlineTarget, path)).toBe(readFileHex(forcedTarget, path))
			}
		} finally {
			workspace.destroy()
		}
	})

	it('makes offline audit answer drift alone and offline repair match a forced floor write', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const dark = await createUpstreamServer({})
		const base = dark.base
		await dark.destroy()
		try {
			const host = STAGED_HOST.value.root
			for (const name of ['audit-floor', 'forced-repair', 'offline-repair']) {
				const sink = createSink()
				expect(
					await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
						'new',
						'widget',
						'--src',
						'core',
						'--from',
						host,
						'--target',
						workspace.ensure(name),
					]),
				).toBe(EXIT_CLEAN)
				workspace.write(`${name}/AGENTS.md`, '# Drifted\n')
			}

			const audited = createSink()
			expect(
				await new CLI(audited.options).execute([
					'audit',
					'--offline',
					'--groups',
					'docs',
					'--target',
					workspace.ensure('audit-floor'),
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: AuditResult = JSON.parse(audited.output[0] ?? '')
			expect(audit.provenance).toStrictEqual({ versions: 'floor', host: 'floor' })
			expect(audited.diagnostic).toStrictEqual([])

			const forced = createSink()
			expect(
				await new CLI(buildCLIOptions(forced, base)).execute([
					'repair',
					'--groups',
					'docs',
					'--target',
					workspace.ensure('forced-repair'),
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const forcedResult: RepairResult = JSON.parse(forced.output[0] ?? '')

			const offline = createSink()
			expect(
				await new CLI(offline.options).execute([
					'repair',
					'--offline',
					'--groups',
					'docs',
					'--target',
					workspace.ensure('offline-repair'),
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const offlineResult: RepairResult = JSON.parse(offline.output[0] ?? '')
			expect(offlineResult.provenance).toStrictEqual({ versions: 'floor', host: 'floor' })
			expect(offline.diagnostic).toStrictEqual([])
			expect(offlineResult.written).toStrictEqual(forcedResult.written)
			for (const path of forcedResult.written) {
				expect(readFileHex(workspace.ensure('offline-repair'), path)).toBe(
					readFileHex(workspace.ensure('forced-repair'), path),
				)
			}
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('runs the overwrite floor half offline and refuses its catalog half', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('offline-overwrite')
			const created = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...created.options }).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			createRepository(target)
			trackFiles(target)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--offline',
					'--dirty',
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.provenance).toStrictEqual({ versions: 'floor', host: 'floor' })
			expect(result.note).toBe(
				'The catalog step did not complete: the catalog reads upstream and --offline reads none. Every other step ran, and a run without --offline finishes the catalog step.',
			)
			expect(result.membership).toBeUndefined()
			expect(result).not.toHaveProperty('entries')
			expect(result).not.toHaveProperty('dropped')
			expect(result.mirrors).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('preserves the catalog table during a guide-only refresh after membership refusal', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const dark = await createUpstreamServer({})
		const base = dark.base
		await dark.destroy()
		try {
			const fleet = createCatalogFleet(workspace)
			const before = readFileHex(fleet.target, CATALOG_AGENT_PATH)
			const sink = createSink()
			expect(
				await new CLI(buildCLIOptions(sink, base)).execute([
					'catalog',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(result.note).toContain('guide-only')
			expect(result.provenance).toStrictEqual({ guides: 'floor' })
			expect(result.membership).toBeUndefined()
			expect(readFileHex(fleet.target, CATALOG_AGENT_PATH)).toBe(before)
		} finally {
			workspace.destroy()
		}
	})
})

describe('CLI audit', () => {
	// A sheet test is birth-owned, so a target born before the relative import keeps
	// its root-relative one while the content-owned lint configuration refuses it.
	it('asks for the relative specifier a birth-owned sheet test imports by a root-relative one, and raises nothing over the relative import', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('sheets')
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'sheets',
					'--src',
					'core',
					'--styles',
					'--themes',
					'--offline',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const styles = 'tests/src/styles/index.test.ts'
			const themes = 'tests/src/styles/themes/index.test.ts'
			const stylesSpecifier = '../../../dist/src/styles/index.css?raw'
			const themesSpecifier = '../../../../dist/src/styles/themes/index.css?raw'
			const born = [workspace.read(`sheets/${styles}`), workspace.read(`sheets/${themes}`)]
			expect(born[0]).toContain(`import sheet from '${stylesSpecifier}'`)
			expect(born[1]).toContain(`import sheet from '${themesSpecifier}'`)

			const relative = createSink()
			expect(
				await new CLI(relative.options).execute([
					'audit',
					'--offline',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const control: AuditResult = JSON.parse(relative.output[0] ?? '')
			expect(control.questions.filter(({ field }) => field === 'tests')).toStrictEqual([])

			workspace.write(
				`sheets/${styles}`,
				(born[0] ?? '').replace(stylesSpecifier, '/dist/src/styles/index.css?raw'),
			)
			workspace.write(
				`sheets/${themes}`,
				(born[1] ?? '').replace(
					`import sheet from '${themesSpecifier}'`,
					'import sheet from \'/dist/src/styles/themes/index.css?raw\'\nimport styles from "/dist/src/styles/index.css?raw"',
				),
			)
			const rooted = createSink()
			expect(
				await new CLI(rooted.options).execute([
					'audit',
					'--offline',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const advised: AuditResult = JSON.parse(rooted.output[0] ?? '')
			expect(advised.findings.every(({ drift }) => drift === 'aligned')).toBe(true)
			expect(advised.questions.filter(({ field }) => field === 'tests')).toStrictEqual([
				{
					field: 'tests',
					message: `The birth-owned sheet test ${styles} imports by a root-relative specifier, which oxlint's import/no-absolute-path rule refuses under --deny-warnings. Replace '/dist/src/styles/index.css?raw' with '${stylesSpecifier}'. Scaffold does not rewrite a birth-owned file.`,
					blocking: false,
				},
				{
					field: 'tests',
					message: `The birth-owned sheet test ${themes} imports by root-relative specifiers, which oxlint's import/no-absolute-path rule refuses under --deny-warnings. Replace '/dist/src/styles/themes/index.css?raw' with '${themesSpecifier}' and '/dist/src/styles/index.css?raw' with '../../../../dist/src/styles/index.css?raw'. Scaffold does not rewrite a birth-owned file.`,
					blocking: false,
				},
			])
			const rootedStyles = workspace.read(`sheets/${styles}`)
			const repaired = createSink()
			expect(
				await new CLI(repaired.options).execute([
					'repair',
					'--offline',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const repair: RepairResult = JSON.parse(repaired.output[0] ?? '')
			expect(repair.audit.questions.filter(({ field }) => field === 'tests')).toStrictEqual(
				advised.questions.filter(({ field }) => field === 'tests'),
			)
			expect(workspace.read(`sheets/${styles}`)).toBe(rootedStyles)
			const scoped = createSink()
			await new CLI(scoped.options).execute([
				'audit',
				'--offline',
				'--groups',
				'docs',
				'--from',
				host,
				'--target',
				target,
				'--json',
			])
			const excluded: AuditResult = JSON.parse(scoped.output[0] ?? '')
			expect(excluded.questions.filter(({ field }) => field === 'tests')).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('raises no guide question during an offline audit of a differing mirror', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createGuideFleet(workspace)
			const repaired = createSink()
			expect(
				await new CLI(repaired.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('target/guides/emitter.md', '# Different emitter\n')
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'audit',
					'--offline',
					'--groups',
					'guides',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(result.questions.filter(({ field }) => field === 'guides')).toStrictEqual([])
			expect(result.provenance.guides).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('excludes the target guide, the guide index, and nested paths from an online guide comparison', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...AUDIT_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.mirrors.router]: {
				status: 200,
				body: '# Router upstream\n',
				type: 'text/plain',
			},
		})
		try {
			const fleet = createGuideFleet(workspace)
			workspace.write('target/guides/emitter.md', '# Different emitter\n')
			workspace.write('target/guides/README.md', '# Authored index\n')
			workspace.write('target/guides/nested/router.md', '# Nested router\n')
			const manifest: Record<string, unknown> = JSON.parse(
				requireValue(workspace.read('target/package.json')),
			)
			workspace.write(
				'target/package.json',
				JSON.stringify({ ...manifest, name: '@orkestrel/router' }),
			)
			workspace.write('target/guides/router.md', '# Authored router\n')
			const sink = createSink()
			await new CLI(buildCLIOptions(sink, server.base)).execute([
				'audit',
				'--groups',
				'guides',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const result: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(result.questions.filter(({ field }) => field === 'guides')).toStrictEqual([
				{
					field: 'guides',
					message:
						"The mirror at guides/emitter.md differs from the guide on @orkestrel/emitter's main branch. Run catalog to refresh it.",
					blocking: false,
				},
			])
			expect(server.paths).toContain(FLEET_UPSTREAM_PATHS.mirrors.emitter)
			expect(server.paths).not.toContain(FLEET_UPSTREAM_PATHS.mirrors.router)
			expect(server.paths.some((path) => path.endsWith('/README.md'))).toBe(false)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('raises no guide question for a mirror that matches its repository main while the hosted guide differs', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({ ...AUDIT_REPLIES, ...FLEET_MIRROR_REPLIES })
		try {
			const fleet = createGuideFleet(workspace)
			const repaired = createSink()
			expect(
				await new CLI(repaired.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('target/guides/emitter.md', '# Emitter\n')
			const hosted = readHostFloor(fleet.host).bytes['guides/emitter.md']
			expect(hosted).toBeDefined()
			expect(hosted).not.toBe(contentToHex('# Emitter\n'))
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'audit',
				'--groups',
				'guides',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const result: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(result.questions).toStrictEqual([])
			expect(result.provenance.guides).toBe('live')
			expect(code).toBe(EXIT_CLEAN)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('advises catalog for a mirror that differs from its repository main, and catalog then aligns it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...AUDIT_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization([...FLEET_NAMES, '@orkestrel/router']),
			},
			[FLEET_UPSTREAM_PATHS.mirrors.router]: {
				status: 200,
				body: '# Router upstream\n',
				type: 'text/plain',
			},
		})
		try {
			const fleet = createGuideFleet(workspace)
			workspace.write(`target/${CATALOG_AGENT_PATH}`, CATALOG_AGENT_TEXT)
			const repaired = createSink()
			expect(
				await new CLI(repaired.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('target/guides/emitter.md', '# Stale emitter\n')
			workspace.write('target/guides/router.md', '# Stale router\n')
			const argv = ['--groups', 'guides', '--from', fleet.host, '--target', fleet.target, '--json']
			const before = createSink()
			expect(await new CLI(buildCLIOptions(before, server.base)).execute(['audit', ...argv])).toBe(
				EXIT_CLEAN,
			)
			const stale: AuditResult = JSON.parse(before.output[0] ?? '')
			expect(stale.provenance.guides).toBe('live')
			expect(stale.questions.filter(({ field }) => field === 'guides')).toStrictEqual([
				{
					field: 'guides',
					message:
						"The mirror at guides/emitter.md differs from the guide on @orkestrel/emitter's main branch. Run catalog to refresh it.",
					blocking: false,
				},
				{
					field: 'guides',
					message:
						"The mirror at guides/router.md differs from the guide on @orkestrel/router's main branch. Run catalog --all to refresh it.",
					blocking: false,
				},
			])
			const refreshed = createSink()
			expect(
				await new CLI(buildCLIOptions(refreshed, server.base)).execute([
					'catalog',
					'--all',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read('target/guides/emitter.md')).toBe('# Emitter\n')
			expect(workspace.read('target/guides/router.md')).toBe('# Router upstream\n')
			const after = createSink()
			await new CLI(buildCLIOptions(after, server.base)).execute(['audit', ...argv])
			const aligned: AuditResult = JSON.parse(after.output[0] ?? '')
			expect(aligned.questions.filter(({ field }) => field === 'guides')).toStrictEqual([])
			expect(aligned.provenance.guides).toBe('live')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('reports an unread guide and a floor guides baseline when the repository read fails', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const live = await createUpstreamServer({ ...AUDIT_REPLIES, ...FLEET_MIRROR_REPLIES })
		const failing = await createUpstreamServer({
			...AUDIT_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.mirrors.emitter]: { status: 500, body: '{"error":"Internal"}' },
		})
		try {
			const fleet = createGuideFleet(workspace)
			const repaired = createSink()
			expect(
				await new CLI(repaired.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('target/guides/emitter.md', '# Emitter\n')
			workspace.write('target/guides/contract.md', '# Contract\n')
			const argv = ['--groups', 'guides', '--from', fleet.host, '--target', fleet.target, '--json']
			const control = createSink()
			expect(await new CLI(buildCLIOptions(control, live.base)).execute(['audit', ...argv])).toBe(
				EXIT_CLEAN,
			)
			const answered: AuditResult = JSON.parse(control.output[0] ?? '')
			expect(answered.questions).toStrictEqual([])
			expect(answered.provenance.guides).toBe('live')
			const sink = createSink()
			expect(await new CLI(buildCLIOptions(sink, failing.base)).execute(['audit', ...argv])).toBe(
				EXIT_DRIFT,
			)
			const result: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(result.questions).toStrictEqual([
				{
					field: 'guides',
					message:
						'The guide for @orkestrel/emitter could not be read from its repository (HTTP 500); the mirror at guides/emitter.md was not compared.',
					blocking: false,
				},
			])
			expect(result.provenance.guides).toBe('floor')
			expect(sink.diagnostic.join('\n')).toContain('guides=floor')
		} finally {
			await failing.destroy()
			await live.destroy()
			workspace.destroy()
		}
	})

	it('reports a stale planned foreign floor as a non-blocking dependency question', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				{
					field: 'dependencies',
					message:
						'vite declares the floor ~8.2.0, while the registry serves 8.4.4 within major 8.',
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('reports no dependency question for library tools omitted by an app-only workspace', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = createHostRoot(workspace, 'host', buildFleetManifest())
			const target = workspace.ensure('target')
			const blueprint = createBlueprint('sample', { src: [], app: ['core', 'browser'] })
			workspace.ensure('target/app/core')
			workspace.ensure('target/app/browser')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					blueprint,
					undefined,
					omitDependencies(
						{
							...TARGET_DEV_DEPENDENCIES,
							...APP_BROWSER_DEV_DEPENDENCIES,
							...BROWSE_DEV_DEPENDENCIES,
						},
						['@microsoft/api-extractor'],
					),
				),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions.filter(({ field }) => field === 'dependencies')).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('reports only the missing shared test tool for an app-only workspace', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = createHostRoot(workspace, 'host', buildFleetManifest())
			const target = workspace.ensure('target')
			const blueprint = createBlueprint('sample', { src: [], app: ['core', 'browser'] })
			workspace.ensure('target/app/core')
			workspace.ensure('target/app/browser')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					blueprint,
					undefined,
					omitDependencies(
						{
							...TARGET_DEV_DEPENDENCIES,
							...APP_BROWSER_DEV_DEPENDENCIES,
							...BROWSE_DEV_DEPENDENCIES,
						},
						['@microsoft/api-extractor', '@orkestrel/test'],
					),
				),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions.filter(({ field }) => field === 'dependencies')).toStrictEqual([
				{
					field: 'dependencies',
					// The range quoted back is the planned one, stated here rather than read
					// back from the table the advisory read: a message built from that table
					// reads correctly for whatever the table happens to hold. A floor raise
					// moves this line, which is where a consumer meets the raise.
					message: `The manifest at ${target} does not declare a planned dependency: @orkestrel/test. Add this exact dependency line to dependencies or devDependencies in package.json: "@orkestrel/test": "^0.0.67",`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('reports one missing planned dependency and its exact manifest line', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					undefined,
					undefined,
					omitDependencies(TARGET_DEV_DEPENDENCIES, ['typescript']),
				),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				{
					field: 'dependencies',
					message: `The manifest at ${fleet.target} does not declare a planned dependency: typescript. Add this exact dependency line to dependencies or devDependencies in package.json: "typescript": "^7.1.2",`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('reports every missing planned dependency in stable order', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					undefined,
					{ '@orkestrel/emitter': '^0.0.5' },
					omitDependencies(TARGET_DEV_DEPENDENCIES, ['vitest', 'typescript', 'vite']),
				),
			)
			const sink = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				{
					field: 'dependencies',
					message: `The manifest at ${fleet.target} does not declare planned dependencies: typescript, vite, vitest. Add these exact dependency lines to dependencies or devDependencies in package.json: "typescript": "^7.1.2", "vite": "^8.4.4", "vitest": "^5.1.2",`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('accepts a planned foreign dependency range on the served major', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, {
					...TARGET_DEV_DEPENDENCIES,
					typescript: '^7.1.2',
				}),
			)
			const sink = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	// Each row states the face directories its target holds.
	it.for([
		{ vue: false, faces: [] },
		{ vue: true, faces: ['target/src/browser', 'target/src/vue'] },
	])('reports a stale foreign floor with the Vue hold selected $vue', async ({ vue, faces }) => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			'/typescript': {
				status: 200,
				body: JSON.stringify({
					'dist-tags': { latest: '7.0.0' },
					versions: { '6.0.3': {}, '6.0.4': {}, '7.0.0': {} },
				}),
			},
		})
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', {
				src: vue ? ['core', 'browser'] : ['core'],
				extensions: vue ? [{ surface: 'browser', name: 'vue', axes: ['src'] }] : [],
			})
			for (const face of faces) workspace.ensure(face)
			const manifest = buildAlignedManifest(blueprint, undefined, {
				...TARGET_DEV_DEPENDENCIES,
				typescript: '^6.0.3',
			})
			workspace.write('target/package.json', manifest)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(result.provenance).toStrictEqual({ versions: 'live' })
			expect(result.questions).toContainEqual({
				field: 'dependencies',
				message:
					'typescript declares the floor ^6.0.3, while the registry serves 6.0.4 within major 6.',
				blocking: false,
			})
			expect(result.questions).toContainEqual({
				field: 'dependencies',
				message: vue
					? `typescript is held at major 6, while the registry serves major 7: ${TOOLCHAIN_HOLDS.typescript?.reason ?? ''}.`
					: 'typescript declares major 6, while the registry serves major 7.',
				blocking: false,
			})
			expect(result.releases).toContainEqual({
				name: 'typescript',
				range: '^6.0.3',
				lookup: 'found',
				latest: '6.0.4',
				major: 7,
			})
			expect(server.paths.filter((path) => path === '/typescript')).toHaveLength(1)
			expect(workspace.read('target/package.json')).toBe(manifest)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('reports a major-zero floor below the newest stable release in that major', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		// The scenario needs a stable release above the declared floor within major
		// zero, so the served release derives from the floor the manifest states and
		// the premise survives a floor raise.
		const floor = BASE_DEV_DEPENDENCIES.oxfmt ?? ''
		const minor = Number(floor.split('.')[1] ?? '')
		const served = `0.${minor + 1}.0`
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			'/oxfmt': {
				status: 200,
				body: JSON.stringify({
					'dist-tags': { latest: served },
					versions: { [`0.${minor}.9`]: {}, [served]: {} },
				}),
			},
		})
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(result.questions).toContainEqual({
				field: 'dependencies',
				message: `oxfmt declares the floor ${floor}, while the registry serves ${served} within major 0.`,
				blocking: false,
			})
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('ignores dependencies the workspace owns beyond the planned set', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, {
					...TARGET_DEV_DEPENDENCIES,
					leftpad: '^1.0.0',
				}),
			)
			const sink = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('accepts a planned tool declared in dependencies instead of devDependencies', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					undefined,
					{ typescript: '~7.1.2' },
					omitDependencies(TARGET_DEV_DEPENDENCIES, ['typescript']),
				),
			)
			const sink = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('keeps contract in dependencies without a question or a development row', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const range = requireValue(BASE_DEV_DEPENDENCIES['@orkestrel/contract'])
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					undefined,
					{ '@orkestrel/emitter': '^0.0.5', '@orkestrel/contract': range },
					omitDependencies(TARGET_DEV_DEPENDENCIES, ['@orkestrel/contract']),
				),
			)
			const sink = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			const manifest: unknown = JSON.parse(requireValue(workspace.read('target/package.json')))
			expect(manifest).toMatchObject({ dependencies: { '@orkestrel/contract': range } })
			expect(manifest).not.toHaveProperty(['devDependencies', '@orkestrel/contract'])
		} finally {
			workspace.destroy()
		}
	})

	it('asks for contract when a core-only workspace declares it nowhere', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					undefined,
					undefined,
					omitDependencies(TARGET_DEV_DEPENDENCIES, ['@orkestrel/contract']),
				),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				{
					field: 'dependencies',
					message: `The manifest at ${fleet.target} does not declare a planned dependency: @orkestrel/contract. Add this exact dependency line to dependencies or devDependencies in package.json: "@orkestrel/contract": "^0.0.32",`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('reports a non-object devDependencies section instead of crashing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest(undefined, undefined, 'invalid'))
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				{
					field: 'dependencies',
					message: `The manifest at ${fleet.target} declares devDependencies as a value that is not an object. Replace it with an object before relying on the planned dependency set.`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('scopes a planned-dependency refusal to repair selections', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					undefined,
					undefined,
					omitDependencies(TARGET_DEV_DEPENDENCIES, ['typescript']),
				),
			)
			workspace.write('target/vite.config.ts', 'configuration marker\n')
			const manifest = workspace.read('target/package.json')
			const configuration = workspace.read('target/vite.config.ts')
			const blocked = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...blocked.options }).execute([
					'repair',
					'--groups',
					'tests',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(blocked.output[0] ?? '')).toHaveProperty('error.code', 'TARGET')
			expect(JSON.parse(blocked.output[0] ?? '')).toHaveProperty(
				'error.message',
				expect.stringContaining('typescript'),
			)
			expect(workspace.read('target/package.json')).toBe(manifest)
			expect(workspace.read('target/vite.config.ts')).toBe(configuration)

			const selected = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...selected.options }).execute([
					'repair',
					'--groups',
					'docs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			expect(JSON.parse(selected.output[0] ?? '')).toMatchObject({
				target: fleet.target,
				written: expect.arrayContaining(['AGENTS.md']),
			})
		} finally {
			workspace.destroy()
		}
	})

	it('filters target questions from audit selections', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					undefined,
					undefined,
					omitDependencies(TARGET_DEV_DEPENDENCIES, ['typescript']),
				),
			)
			const excluded = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...excluded.options }).execute([
				'audit',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const excludedAudit: Audit = JSON.parse(excluded.output[0] ?? '')
			expect(excludedAudit.questions).toStrictEqual([])

			const included = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...included.options }).execute([
				'audit',
				'--groups',
				'tests',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const includedAudit: Audit = JSON.parse(included.output[0] ?? '')
			expect(includedAudit.questions).toStrictEqual([
				{
					field: 'dependencies',
					message: `The manifest at ${fleet.target} does not declare a planned dependency: typescript. Add this exact dependency line to dependencies or devDependencies in package.json: "typescript": "^7.1.2",`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('infers journey, skills, and setup runtimes from exact-case structural paths', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/app/browser/main.ts', 'export {}\n')
			// Each state names the structural paths it writes.
			for (const { state, writes } of [
				{ state: 'absent', writes: [] },
				{
					state: 'wrong',
					writes: [
						['target/configs/app/vite.Journey.config.ts', 'export {}\n'],
						['target/configs/agents/tsconfig.Skills.json', '{}\n'],
						['target/tests/SetupBrowser.test.ts', 'export {}\n'],
						['target/tests/nested/setup.test.ts', 'export {}\n'],
					],
				},
				{ state: 'node', writes: [['target/tests/setupServer.test.ts', 'export {}\n']] },
				{ state: 'browser', writes: [['target/tests/setupBrowser.test.ts', 'export {}\n']] },
				{ state: 'styles', writes: [['target/tests/setupStyles.test.ts', 'export {}\n']] },
				{
					state: 'present',
					writes: [
						['target/tests/setupServer.test.ts', 'export {}\n'],
						['target/tests/setupBrowser.test.ts', 'export {}\n'],
						['target/configs/app/vite.journey.config.ts', '// adopter variants\n'],
						['target/configs/agents/tsconfig.skills.json', '{}\n'],
					],
				},
			] satisfies ReadonlyArray<{
				readonly state: string
				readonly writes: ReadonlyArray<readonly [string, string]>
			}>) {
				workspace.remove('target/tests')
				workspace.remove('target/configs/app')
				workspace.remove('target/configs/agents')
				for (const [path, text] of writes) workspace.write(path, text)
				const blueprint = createBlueprint('sample', {
					src: ['core'],
					app: ['browser'],
					journey: state === 'present',
					skills: state === 'present',
					setup:
						state === 'present'
							? ['node', 'browser']
							: state === 'node'
								? ['node']
								: state === 'browser' || state === 'styles'
									? ['browser']
									: [],
				})
				workspace.write('target/package.json', buildAlignedManifest(blueprint))
				const sink = createSink()
				const exit = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				])
				expect(exit, `${state}: ${sink.diagnostic.join('\n')}`).toBe(EXIT_CLEAN)
				const root = requireValue(workspace.read('target/vite.config.ts'))
				expect(root.includes('export function appJourney(')).toBe(state === 'present')
				expect(root.includes('export function skills(')).toBe(state === 'present')
				expect(root.includes("label: 'setup'")).toBe(state === 'node' || state === 'present')
				expect(root.includes("label: 'setup:browser'")).toBe(
					state === 'browser' || state === 'styles' || state === 'present',
				)
			}
			// The present state runs last, so the tree holds its repair: the adopter's wrapper survives it.
			expect(workspace.read('target/configs/app/vite.journey.config.ts')).toBe(
				'// adopter variants\n',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('reads the base browser application from the exact-case app/browser/main.ts entry', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			// Each state names the base entry it writes: exact-case, none, or a case-folded name.
			for (const { state, entries } of [
				{ state: 'present', entries: ['target/app/browser/main.ts'] },
				{ state: 'absent', entries: [] },
				{ state: 'folded', entries: ['target/app/browser/Main.ts'] },
			]) {
				workspace.remove('target/app')
				workspace.remove('target/configs/app')
				workspace.ensure('target/app/browser')
				workspace.ensure('target/app/vue')
				for (const entry of entries) workspace.write(entry, 'export {}\n')
				workspace.write('target/configs/app/vite.journey.config.ts', '// adopter variants\n')
				const blueprint = createBlueprint('sample', {
					src: ['core'],
					app: ['browser'],
					extensions: [{ surface: 'browser', name: 'vue', axes: ['app'] }],
					journey: true,
					base: state === 'present',
				})
				workspace.write('target/package.json', buildAlignedManifest(blueprint))
				const sink = createSink()
				const exit = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				])
				expect(exit, `${state}: ${sink.diagnostic.join('\n')}`).toBe(EXIT_CLEAN)
				const root = requireValue(workspace.read('target/vite.config.ts'))
				expect([state, root.includes('browser: appBrowser')]).toStrictEqual([
					state,
					state === 'present',
				])
			}
		} finally {
			workspace.destroy()
		}
	})

	it('reports an absent journey configuration without removing its script during repair', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'sample',
					'--app',
					'browser',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.remove('fresh/configs/app/vite.journey.config.ts')
			const manifest = workspace.read('fresh/package.json')
			for (const verb of ['audit', 'repair']) {
				const sink = createSink()
				await new CLI(sink.options).execute([
					verb,
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
				])
				const result: Audit | RepairResult = JSON.parse(sink.output[0] ?? '')
				const audit = 'audit' in result ? result.audit : result
				expect(audit.questions).toContainEqual({
					field: 'projects',
					blocking: false,
					message: `The manifest at ${target} names a Vitest configuration the plan does not emit and the target does not hold: test:journey --config configs/app/vite.journey.config.ts. Add the configuration, or remove the script that names it and its invocation from the test chain.`,
				})
				expect(workspace.read('fresh/package.json')).toBe(manifest)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('repairs a missing capture script while preserving a customized journey script', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'sample',
					'--app',
					'browser',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const generated = requireValue(workspace.read('fresh/package.json'))
			expect(generated).toContain('"journey": "capture journey"')
			expect(generated).toContain('"capture": "capture frames"')
			expect(generated).toContain('"@orkestrel/capture": "^0.0.32"')
			const customized = generated
				.replace('"journey": "capture journey"', '"journey": "capture journey pages:mail"')
				.replaceAll(/\t\t"capture": .*\n/gu, '')
			workspace.write('fresh/package.json', customized)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const outcome: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(outcome.audit.questions).toContainEqual(
				expect.objectContaining({
					field: 'scripts',
					blocking: false,
					message: expect.stringContaining('journey'),
				}),
			)
			const repaired = requireValue(workspace.read('fresh/package.json'))
			expect(repaired).toContain('"journey": "capture journey pages:mail"')
			expect(repaired).toContain('"capture": "capture frames"')
			expect(repaired).toContain('"@orkestrel/capture": "^0.0.32"')
			expect(repaired).toMatch(
				/"test": "vitest run [^"]*--project app:[^"]* && npm run test:journey"/u,
			)
		} finally {
			workspace.destroy()
		}
	})

	it('keeps publishing application and journey suites outside gate coverage requirements', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'sample',
					'--src',
					'core',
					'--app',
					'browser',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const generated = requireValue(workspace.read('fresh/package.json'))
			const manifest = generated
				.replace(' && npm run test:app', '')
				.replace(' && npm run test:journey', '')
			workspace.write('fresh/package.json', manifest)
			for (const verb of ['audit', 'repair']) {
				const sink = createSink()
				await new CLI(sink.options).execute([
					verb,
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
				])
				const result: Audit | RepairResult = JSON.parse(sink.output[0] ?? '')
				const audit = 'audit' in result ? result.audit : result
				expect(audit.questions.filter(({ field }) => field === 'projects')).toStrictEqual([])
			}
		} finally {
			workspace.destroy()
		}
	})

	it('reports publishing gate chains that still reach application and journey suites', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			await new CLI(createSink().options).execute([
				'new',
				'sample',
				'--src',
				'core',
				'--app',
				'browser',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				target,
			])
			const generated = requireValue(workspace.read('fresh/package.json'))
			const manifest = generated.replace(
				'"test": "',
				'"test:helpers": "npm run test:app:browser && npm run test:journey",\n\t\t"test": "npm run test:helpers && ',
			)
			workspace.write('fresh/package.json', manifest)
			const sink = createSink()
			await new CLI(sink.options).execute([
				'audit',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				target,
				'--groups',
				'configs',
				'--json',
			])
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toContainEqual({
				field: 'projects',
				blocking: false,
				message: `The publishing manifest at ${target} reaches application or journey suites from test or prepublishOnly: test:app:browser, test:journey. Reached invocations: test:app:browser: vitest run --config vite.config.ts --no-cache --project app:browser; test:journey: vitest run --config configs/app/vite.journey.config.ts --no-cache. Remove their invocations from the gate chains and run them on demand.`,
			})
			expect(workspace.read('fresh/package.json')).toBe(manifest)
			const repaired = createSink()
			expect(
				await new CLI(repaired.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const repair: RepairResult = JSON.parse(repaired.output[0] ?? '')
			expect(repair.audit.questions).toContainEqual(
				audit.questions.find(({ field }) => field === 'projects'),
			)
			expect(workspace.read('fresh/package.json')).toBe(manifest)
			workspace.write(
				'fresh/package.json',
				generated.replace(
					'"prepublishOnly": "',
					'"prepublishOnly": "vitest run --config vite.config.ts --project app:browser && ',
				),
			)
			const direct = createSink()
			await new CLI(direct.options).execute([
				'audit',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				target,
				'--groups',
				'configs',
				'--json',
			])
			const publication: Audit = JSON.parse(direct.output[0] ?? '')
			expect(publication.questions).toContainEqual({
				field: 'projects',
				blocking: false,
				message: expect.stringContaining(
					`The publishing manifest at ${target} reaches application or journey suites from test or prepublishOnly: test:app:browser. Reached invocations: prepublishOnly: vitest run --config vite.config.ts --project app:browser`,
				),
			})
		} finally {
			workspace.destroy()
		}
	})

	it('reports base helper wrappers with their caller and invocation in a publishing gate', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			await new CLI(createSink().options).execute([
				'new',
				'sample',
				'--src',
				'core',
				'--app',
				'browser',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				target,
			])
			const generated = requireValue(workspace.read('fresh/package.json'))
			for (const wrapper of ['journey', 'browser']) {
				const invocation = `vitest run --config configs/app/vite.${wrapper}.config.ts`
				workspace.write(
					'fresh/package.json',
					generated.replace(
						'"test": "',
						`"test:interface": ${JSON.stringify(invocation)},\n\t\t"test": "npm run test:interface && `,
					),
				)
				const sink = createSink()
				await new CLI(sink.options).execute([
					'audit',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
				])
				const audit: Audit = JSON.parse(sink.output[0] ?? '')
				expect.soft(audit.questions).toContainEqual(
					expect.objectContaining({
						field: 'projects',
						message: expect.stringContaining(`test:interface: ${invocation}`),
					}),
				)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('adopts an exact former publishing chain and preserves an authored chain through writing verbs', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			await new CLI(createSink().options).execute([
				'new',
				'sample',
				'--src',
				'core',
				'--app',
				'browser',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				target,
			])
			const generated = requireValue(workspace.read('fresh/package.json'))
			const planned = /"test": "([^"]*)"/u.exec(generated)?.[1]
			const chain =
				'npm run test:src && npm run test:app && npm run test:journey && npm run test:policy && npm run test:config'
			const former = generated.replace(`"test": "${planned}"`, `"test": "${chain}"`)
			expect(planned).toMatch(
				/^vitest run --config vite\.config\.ts --no-cache --project src:core /u,
			)
			expect(former).not.toBe(generated)
			createRepository(target)
			for (const verb of ['repair', 'overwrite']) {
				workspace.write('fresh/package.json', former)
				const sink = createSink()
				await new CLI(sink.options).execute([
					verb,
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
					...(verb === 'overwrite' ? ['--dirty'] : []),
				])
				const result: RepairResult = JSON.parse(sink.output[0] ?? '')
				expect(result).not.toHaveProperty('error')
				expect(result.audit.questions.filter(({ field }) => field === 'projects')).toStrictEqual([])
				const manifest: unknown = JSON.parse(requireValue(workspace.read('fresh/package.json')))
				expect(manifest).toHaveProperty('scripts.test', planned)
				const authored = former.replace('"test": "', '"test": "npm run check && ')
				workspace.write('fresh/package.json', authored)
				const retained = createSink()
				await new CLI(retained.options).execute([
					verb,
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
					...(verb === 'overwrite' ? ['--dirty'] : []),
				])
				const outcome: RepairResult = JSON.parse(retained.output[0] ?? '')
				expect(outcome).not.toHaveProperty('error')
				expect(outcome.audit.questions).toContainEqual(
					expect.objectContaining({
						field: 'projects',
						message: expect.stringContaining('Remove their invocations from the gate chains'),
					}),
				)
				const preserved: unknown = JSON.parse(requireValue(workspace.read('fresh/package.json')))
				expect(preserved).toHaveProperty('scripts.test', `npm run check && ${chain}`)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('accepts a journey invocation reached through a grouped test script', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'sample',
					'--app',
					'browser',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const manifest = requireValue(workspace.read('fresh/package.json'))
				.replace(' && npm run test:journey', ' && npm run test:gui')
				.replace('"scripts": {', '"scripts": {\n\t\t"test:gui": "npm run test:journey",')
			workspace.write('fresh/package.json', manifest)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'audit',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: Audit = JSON.parse(sink.output[0] ?? '')
			expect(result.questions.filter((question) => question.field === 'projects')).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('ignores a Playwright configuration in a browser target', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'sample',
					'--app',
					'browser',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const manifest = requireValue(workspace.read('fresh/package.json')).replace(
				'"scripts": {',
				'"scripts": {\n\t\t"test:e2e": "playwright test --config playwright.config.ts",',
			)
			workspace.write('fresh/package.json', manifest)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'audit',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: Audit = JSON.parse(sink.output[0] ?? '')
			expect(result.questions.filter((question) => question.field === 'projects')).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('reports a journey invocation missing from a package-owned test chain without rewriting it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const target = workspace.ensure('fresh')
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'sample',
					'--app',
					'browser',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const generated = requireValue(workspace.read('fresh/package.json'))
			// The chain runs a step the plan does not generate in place of the journey
			// step, so the package owns it and a write leaves it as it stands.
			const manifest = generated.replace(' && npm run test:journey', ' && npm run check')
			expect(manifest).not.toBe(generated)
			workspace.write('fresh/package.json', manifest)
			for (const verb of ['repair', 'audit']) {
				const sink = createSink()
				await new CLI(sink.options).execute([
					verb,
					'--offline',
					'--from',
					fleet.host,
					'--target',
					target,
					'--groups',
					'configs',
					'--json',
				])
				const result: Audit | RepairResult = JSON.parse(sink.output[0] ?? '')
				const audit = 'audit' in result ? result.audit : result
				expect(audit.questions).toContainEqual({
					field: 'projects',
					blocking: false,
					message: `The manifest at ${target} does not invoke npm run test:journey from its test chain. Add npm run test:journey after the vitest run step that selects the application projects.`,
				})
				expect(workspace.read('fresh/package.json')).toBe(manifest)
			}

			// The control: the same chain with the journey step dropped runs generated
			// steps only, so repair writes the planned chain back and nothing remains
			// to report.
			const predecessor = generated.replace(' && npm run test:journey', '')
			expect(predecessor).not.toBe(generated)
			workspace.write('fresh/package.json', predecessor)
			const sink = createSink()
			await new CLI(sink.options).execute([
				'repair',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				target,
				'--groups',
				'configs',
				'--json',
			])
			const repaired: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(repaired.audit.questions.filter(({ field }) => field === 'projects')).toStrictEqual([])
			expect(workspace.read('fresh/package.json')).toBe(generated)
		} finally {
			workspace.destroy()
		}
	})

	it('rejects wrong-case structural paths while deriving every exact fact', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.ensure('target/src/bin')
			workspace.ensure('target/tests')
			workspace.write('target/configs/app/other.config.ts', 'export {}\n')
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			const absent = workspace.read('target/vite.config.ts')
			expect(absent).not.toContain("label: 'src:bin'")
			expect(absent).not.toContain("label: 'guides'")
			expect(absent).not.toContain("label: 'integration'")
			expect(absent).not.toContain("label: 'conformance'")
			expect(absent).not.toContain("label: 'tree'")
			expect(absent).not.toContain('export function service')
			expect(absent).not.toContain('globalSetup:')
			expect(absent).not.toContain('appShowcase')

			workspace.write('target/src/bin/Main.ts', 'export {}\n')
			// A centralized kind file is no module, so it plans no `src/bin` build either.
			workspace.write('target/src/bin/helpers.ts', 'export {}\n')
			workspace.write('target/tests/Guides.test.ts', 'export {}\n')
			workspace.write('target/tests/Tree.test.ts', 'export {}\n')
			workspace.write('target/tests/Setup.test.ts', 'export {}\n')
			workspace.write('target/tests/nested/setup.test.ts', 'export {}\n')
			workspace.write('target/tests/Services/ollama/live.test.ts', 'export {}\n')
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read('target/vite.config.ts')).not.toContain("label: 'src:bin'")
			expect(workspace.read('target/vite.config.ts')).not.toContain("label: 'guides'")
			expect(workspace.read('target/vite.config.ts')).not.toContain("label: 'tree'")
			expect(workspace.read('target/vite.config.ts')).not.toContain("label: 'setup'")
			expect(workspace.read('target/vite.config.ts')).not.toContain('export function service')
			workspace.remove('target/src/bin/Main.ts')
			workspace.remove('target/tests/Guides.test.ts')
			workspace.remove('target/tests/Tree.test.ts')
			workspace.remove('target/tests/Setup.test.ts')
			workspace.remove('target/tests/Services')

			workspace.write('target/src/bin/main.ts', 'export {}\n')
			workspace.write('target/src/bin/reporter.ts', 'export {}\n')
			workspace.write('target/tests/setup.test.ts', 'export {}\n')
			workspace.write('target/tests/guides.test.ts', 'export {}\n')
			workspace.write('target/tests/integration.test.ts', 'export {}\n')
			workspace.write('target/tests/conformance.test.ts', 'export {}\n')
			workspace.write('target/tests/tree.test.ts', 'export {}\n')
			workspace.write('target/tests/services/search/nested/live.test.ts', 'export {}\n')
			workspace.write('target/tests/services/ollama/live.test.ts', 'export {}\n')
			// None of these names a service: a proof directly under the root, a directory holding no
			// test file, a proof beneath `node_modules` or `.git`, and a suffix that differs by case.
			workspace.write('target/tests/services/direct.test.ts', 'export {}\n')
			workspace.write('target/tests/services/vector/notes.md', '# Notes\n')
			workspace.write('target/tests/services/cache/node_modules/live.test.ts', 'export {}\n')
			workspace.write('target/tests/services/mirror/.git/hooks/live.test.ts', 'export {}\n')
			workspace.write('target/tests/services/queue/live.Test.ts', 'export {}\n')
			workspace.write('target/tests/setupGlobal.ts', 'export {}\n')
			workspace.write('target/app/browser/main.ts', 'export {}\n')
			workspace.write('target/configs/app/vite.showcase.config.ts', 'export {}\n')
			const blueprint = createBlueprint('sample', {
				src: ['core'],
				app: ['browser'],
				bin: ['main', 'reporter'],
				setup: ['node'],
				guides: true,
				integration: true,
				conformance: true,
				services: ['ollama', 'search'],
				tree: true,
				global: true,
				showcase: true,
			})
			workspace.write('target/package.json', buildAlignedManifest(blueprint))
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			const present = workspace.read('target/vite.config.ts')
			expect(present).toContain("label: 'src:bin'")
			expect(present).toContain("reporter: resolveWorkspacePath('src/bin/reporter.ts'),")
			expect(present).not.toContain("resolveWorkspacePath('src/bin/helpers.ts')")
			expect(present).toContain("label: 'setup'")
			expect(present).toContain("label: 'guides'")
			expect(present).toContain("label: 'integration'")
			expect(present).toContain("label: 'conformance'")
			expect(present).toContain("label: 'tree'")
			expect(
				[...(present ?? '').matchAll(/^export function (service[A-Z]\w*)\(/gmu)].map(
					([, name]) => name,
				),
			).toStrictEqual(['serviceOllama', 'serviceSearch'])
			expect(present).toMatch(/projects: \[[^\]]*\bserviceOllama,\s+serviceSearch\b/u)
			expect(present).toContain("globalSetup: ['./tests/setupGlobal.ts']")
			expect(present).toContain('appShowcase')
		} finally {
			workspace.destroy()
		}
	})

	// The isolation marker selects the fact at exact case alone, and the headers follow the file.
	it('infers isolation from the exact-case guard module and removes it with the marker', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.ensure('target/tests')
			workspace.write('target/app/browser/main.ts', 'export {}\n')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(createBlueprint('sample', { src: ['core'], app: ['browser'] })),
			)
			for (const { files, isolated } of [
				{ files: ['SetupIsolation.ts'], isolated: false },
				{ files: ['setupIsolation.ts'], isolated: true },
				{ files: [], isolated: false },
			]) {
				for (const stale of ['SetupIsolation.ts', 'setupIsolation.ts']) {
					workspace.remove(`target/tests/${stale}`)
				}
				for (const file of files) {
					workspace.write(`target/tests/${file}`, ARTIFACT_TEMPLATES.tests.isolation)
				}
				expect(
					await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
						'repair',
						'--groups',
						'configs',
						'--from',
						fleet.host,
						'--target',
						fleet.target,
					]),
				).toBe(EXIT_CLEAN)
				const root = requireValue(workspace.read('target/vite.config.ts'))
				expect(root.includes('server: { headers: isolation }')).toBe(isolated)
				expect(root.includes("'./tests/setupBrowser.ts', './tests/setupIsolation.ts'")).toBe(
					isolated,
				)
				expect(root.includes("'Cross-Origin-Embedder-Policy': 'require-corp'")).toBe(isolated)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('keeps the isolation headers and the marker bytes through overwrite', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('isolated')
			const args = ['--from', host, '--target', target, '--json']
			expect(
				await new CLI(createSink().options).execute([
					'new',
					'isolated',
					'--app',
					'browser',
					'--offline',
					...args,
				]),
			).toBe(EXIT_CLEAN)
			// The fixture upstream serves no catalog, so each overwrite writes its files and reports the open catalog step.
			const marker = `${ARTIFACT_TEMPLATES.tests.isolation}// kept
`
			workspace.write('isolated/tests/setupIsolation.ts', marker)
			createRepository(target)
			expect(
				await new CLI(buildCLIOptions(createSink(), server.base)).execute([
					'overwrite',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			expect(workspace.read('isolated/vite.config.ts')).toContain('server: { headers: isolation }')
			expect(workspace.read('isolated/tests/setupIsolation.ts')).toBe(marker)

			workspace.remove('isolated/tests/setupIsolation.ts')
			expect(
				await new CLI(buildCLIOptions(createSink(), server.base)).execute([
					'overwrite',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			expect(workspace.read('isolated/vite.config.ts')).not.toContain('headers')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	}, 30_000)

	// The study project follows the exact-case test files beneath `tests/studies`, which is the
	// population its include collects. Each row states its answer before the derivation reads the
	// target, and `globSync` over the include is the second mechanism, filtered through the exclude
	// Vitest declares by default so it reads the population Vitest collects. It follows the host's
	// case folding, so the case-folded row skips it: Windows reads `tests/Studies` as `tests/studies`,
	// which is why the derivation reads stored names instead.
	it.each([
		{ label: 'no studies directory', files: [], studies: false, folds: false },
		{
			label: 'a types module alone',
			files: ['tests/studies/types.ts'],
			studies: false,
			folds: false,
		},
		{
			label: 'the harness module alone',
			files: ['tests/setupStudy.ts'],
			studies: false,
			folds: false,
		},
		{
			label: 'a root studies directory alone',
			files: ['studies/adapter.test.ts'],
			studies: false,
			folds: false,
		},
		{
			label: 'a case-folded directory',
			files: ['tests/Studies/adapter.test.ts'],
			studies: false,
			folds: true,
		},
		{
			label: 'a test of another suffix',
			files: ['tests/studies/adapter.test.js'],
			studies: false,
			folds: false,
		},
		{
			label: 'a studies entry that is a file',
			files: ['tests/studies'],
			studies: false,
			folds: false,
		},
		{
			label: 'a test directly in the directory',
			files: ['tests/studies/adapter.test.ts'],
			studies: true,
			folds: false,
		},
		{
			label: 'a test nested in the directory',
			files: ['tests/studies/memory/deep/adapter.test.ts'],
			studies: true,
			folds: false,
		},
		{
			label: 'a test inside a nested node_modules',
			files: ['tests/studies/fixture/node_modules/kit/index.test.ts'],
			studies: false,
			folds: false,
		},
		{
			label: 'a test inside a .git directory',
			files: ['tests/studies/fixture/.git/hooks/index.test.ts'],
			studies: false,
			folds: false,
		},
	])(
		'selects the studies project only from exact-case tests: $label',
		async ({ files, studies, folds }) => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const fleet = createFleet(workspace)
				for (const file of files) workspace.write(`target/${file}`, 'export {}\n')
				workspace.write(
					'target/package.json',
					buildAlignedManifest(createBlueprint('sample', { src: ['core'], studies })),
				)
				const collected =
					globSync(STUDIES_TEST_INCLUDE, { cwd: fleet.target }).filter(
						(match) => !configDefaults.exclude.some((pattern) => matchesGlob(match, pattern)),
					).length > 0
				expect(folds || collected === studies).toBe(true)
				const sink = createSink()
				expect(
					await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
						'repair',
						'--groups',
						'configs',
						'--from',
						fleet.host,
						'--target',
						fleet.target,
						'--json',
					]),
				).toBe(EXIT_CLEAN)
				const registered = requireValue(workspace.read('target/vite.config.ts'))
				expect(registered.includes("name: { label: 'studies', color: 'red' }")).toBe(studies)
				expect(registered.includes('setupStudy')).toBe(false)
				const repaired: RepairResult = JSON.parse(sink.output[0] ?? '')
				expect(
					repaired.audit.questions.filter(
						({ field }) => field === 'projects' || field === 'scripts',
					),
				).toStrictEqual([])
				const scripts = JSON.parse(requireValue(workspace.read('target/package.json'))).scripts
				expect(isRecord(scripts) && Object.hasOwn(scripts, 'test:studies')).toBe(studies)
			} finally {
				workspace.destroy()
			}
		},
	)

	// An Agent-shaped target holds study tests and a publishing manifest written before scaffold
	// planned them. One repair writes the project and the script, and the next writes
	// nothing, so the target settles instead of oscillating between two plans.
	it('settles an Agent-shaped target with study tests in one repair', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/tests/studies/memory/adapter.test.ts', 'export {}\n')
			workspace.write('target/tests/studies/memory/types.ts', 'export {}\n')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(createBlueprint('sample', { src: ['core'] })),
			)
			const planned = blueprintToScripts(
				createBlueprint('sample', { src: ['core'], studies: true }),
			)
			expect(planned.prepublishOnly).not.toContain('npm run test:studies')

			const invocation = [
				'repair',
				'--groups',
				'configs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			]
			const first = createSink()
			expect(await new CLI({ ...REGISTRY_OPTIONS, ...first.options }).execute(invocation)).toBe(
				EXIT_CLEAN,
			)
			const settled: RepairResult = JSON.parse(first.output[0] ?? '')
			expect(settled.written).toContain('vite.config.ts')
			expect(settled.written).toContain('package.json')
			const manifest = JSON.parse(requireValue(workspace.read('target/package.json')))
			expect(manifest.scripts['test:studies']).toBe(planned['test:studies'])
			expect(manifest.scripts.prepublishOnly).toBe(planned.prepublishOnly)
			expect(manifest.scripts.test).toBe(planned.test)
			expect(requireValue(workspace.read('target/vite.config.ts'))).toContain(
				'projects: [srcCore, policy, config, studies, distribution, probe]',
			)
			expect(requireValue(workspace.read('target/vite.config.ts'))).toContain(
				'export function studies(override?: UserConfig): UserConfig {',
			)

			const bytes = requireValue(workspace.read('target/vite.config.ts'))
			const audit = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...audit.options }).execute([
				'audit',
				'--groups',
				'configs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const read: Audit = JSON.parse(audit.output[0] ?? '')
			expect(
				read.questions.filter(({ field }) => field === 'projects' || field === 'scripts'),
			).toStrictEqual([])

			const second = createSink()
			expect(await new CLI({ ...REGISTRY_OPTIONS, ...second.options }).execute(invocation)).toBe(
				EXIT_CLEAN,
			)
			const quiet: RepairResult = JSON.parse(second.output[0] ?? '')
			expect(quiet.written).toStrictEqual([])
			expect(workspace.read('target/vite.config.ts')).toBe(bytes)
		} finally {
			workspace.destroy()
		}
	})

	it('repairs a private workspace with studies available only on demand', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.remove('target/src')
			workspace.ensure('target/app/core')
			workspace.write('target/tests/studies/session.test.ts', 'export {}\n')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(createBlueprint('sample', { app: ['core'] })).replace(
					'{\n',
					'{\n\t"private": true,\n',
				),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const manifest = JSON.parse(requireValue(workspace.read('target/package.json')))
			expect(manifest.scripts['test:studies']).toBe(
				'vitest run --config vite.config.ts --no-cache --project studies',
			)
			expect(manifest.scripts.test).toBe(
				'vitest run --config vite.config.ts --no-cache --project app:core --project policy --project config',
			)
			expect(manifest.scripts).not.toHaveProperty('prepublishOnly')
			expect(requireValue(workspace.read('target/vite.config.ts'))).toContain(
				'projects: [appCore, policy, config, studies, probe]',
			)
		} finally {
			workspace.destroy()
		}
	})

	// The planned `test:studies` script is a project script like any other, so a value naming
	// another project is a differing planned script, and the same script with the fact absent
	// names a project the plan does not register.
	it('reports a study script that names the wrong project and one that names an unplanned project', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const studied = createBlueprint('sample', { src: ['core'], studies: true })
			const planned = blueprintToScripts(studied)
			workspace.write('target/tests/studies/adapter.test.ts', 'export {}\n')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(studied, undefined, undefined, {
					...planned,
					'test:studies': planned['test:studies']?.replace(
						'--project studies',
						'--project service',
					),
				}),
			)
			const wrong = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...wrong.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const differing: Audit = JSON.parse(wrong.output[0] ?? '')
			expect(differing.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} declares a planned script with a differing value: test:studies. Keep the declared value unchanged or replace it with the planned value: ${JSON.stringify('test:studies')} declares ${JSON.stringify(planned['test:studies']?.replace('--project studies', '--project service'))}; planned ${JSON.stringify(planned['test:studies'])}.`,
					blocking: false,
				},
			])

			workspace.remove('target/tests/studies')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(studied, undefined, undefined, planned),
			)
			const unplanned = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...unplanned.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const absent: Audit = JSON.parse(unplanned.output[0] ?? '')
			expect(absent.questions.filter(({ field }) => field === 'projects')).toStrictEqual([
				{
					field: 'projects',
					message: `The manifest at ${fleet.target} names a Vitest project the planned configuration does not register: studies. Add the project to vite.config.ts or remove the script that names it.`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	// Publishing is what selects the distribution project, and nothing else does.
	// Reading the proof's own presence back off the target was a loop: a target
	// lacking the file was compiled as a workspace that wanted no file, so the
	// artifact could never be written to the targets that needed it.
	it('registers the distribution project for a target that publishes no proof yet', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			expect(workspace.read('target/tests/distribution.test.ts')).toBeUndefined()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read('target/vite.config.ts')).toContain("label: 'distribution'")
		} finally {
			workspace.destroy()
		}
	})

	// The private control. A workspace that packs no published source has nothing
	// for the proof to read, so the project is absent however the target is written.
	it('withholds the distribution project from a target that publishes nothing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.remove('target/src')
			workspace.ensure('target/app/core')
			const blueprint = createBlueprint('sample', { app: ['core'] })
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint).replace('{\n', '{\n\t"private": true,\n'),
			)
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read('target/vite.config.ts')).not.toContain("label: 'distribution'")
			const manifest: unknown = JSON.parse(requireValue(workspace.read('target/package.json')))
			expect(manifest).not.toHaveProperty('scripts.test:distribution')
		} finally {
			workspace.destroy()
		}
	})

	it('reports every unregistered manifest project as one non-blocking question', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = {
				...blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
				test: 'vitest run --project src:core "--project=missing"',
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.findings.length).toBeGreaterThan(0)
			expect(audit.questions).toStrictEqual([
				{
					field: 'projects',
					message: `The manifest at ${fleet.target} names a Vitest project the planned configuration does not register: missing. Add the project to vite.config.ts or remove the script that names it.`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a manifest setup project when no root setup proof selects it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, {
					test: 'npm run test:setup',
					'test:setup': 'vitest run --config vite.config.ts --no-cache --project setup',
				}),
			)
			workspace.write('target/vite.config.ts', 'marker\n')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(sink.output[0] ?? '')).toStrictEqual({
				error: {
					code: 'TARGET',
					message: `The configs group is blocked because the manifest at ${fleet.target} names a Vitest project the planned vite.config.ts does not register: setup. Remove the script that names it before selecting configs, or exclude configs from --groups.`,
				},
			})
			expect(workspace.read('target/vite.config.ts')).toBe('marker\n')
		} finally {
			workspace.destroy()
		}
	})

	it('reports a writable project script missing from the manifest', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = { ...blueprintToScripts(createBlueprint('sample', { src: ['core'] })) }
			delete scripts['test:config']
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toHaveLength(1)
			expect(audit.questions[0]).toMatchObject({ field: 'scripts', blocking: false })
			expect(audit.questions[0]?.message).toContain('test:config')
			expect(audit.questions[0]?.message).toContain(
				'"test:config": "vitest run --config vite.config.ts --no-cache --project config",',
			)
			const repaired = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...repaired.options }).execute([
					'repair',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read('target/package.json')).toContain(
				'"test:config": "vitest run --config vite.config.ts --no-cache --project config"',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('audits and repairs the writable scripts without moving target-owned manifest bytes', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('html', { src: ['core', 'browser'] })
			workspace.ensure('target/src/browser')
			const scripts: Record<string, string> = {
				...blueprintToScripts(blueprint),
				deploy: 'npm run build && npm publish',
			}
			delete scripts['test:probe']
			delete scripts['test:bench']
			delete scripts.prepack
			const manifest = buildAlignedManifest(blueprint, undefined, undefined, scripts)
			workspace.write('target/package.json', manifest)
			const question: Question = {
				field: 'scripts',
				message: `The manifest at ${fleet.target} does not declare planned scripts: test:probe, test:bench, prepack. Add these exact script lines to package.json: "test:probe": "vitest run --config vite.config.ts --no-cache --reporter=verbose --project probe", "test:bench": "vitest bench --config vite.config.ts --no-cache --project \\"probe (bench)\\" --project bench:browser --mode benchmark", "prepack": "npm run build",`,
				blocking: false,
			}

			const before = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...before.options }).execute([
					'audit',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const initial: Audit = JSON.parse(before.output[0] ?? '')
			expect(initial.questions).toStrictEqual([question])

			const repaired = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...repaired.options }).execute([
					'repair',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const outcome: RepairResult = JSON.parse(repaired.output[0] ?? '')
			expect(outcome.audit.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([])
			const written = requireValue(workspace.read('target/package.json'))
			// The qualified pair joins the `test:` family it belongs to. The
			// lifecycle script carries no family, so it closes the section instead.
			const family = [
				',',
				'\t\t"test:probe": "vitest run --config vite.config.ts --no-cache --reporter=verbose --project probe",',
				'\t\t"test:bench": "vitest bench --config vite.config.ts --no-cache --project \\"probe (bench)\\" --project bench:browser --mode benchmark"',
			].join('\n')
			const lifecycle = ',\n\t\t"prepack": "npm run build"'
			// Removing only the appended regions recovers every original byte. This
			// covers the custom script's value and the order of every original key.
			expect(written.replace(family, '').replace(lifecycle, '')).toBe(manifest)
			expect(written).toContain('"deploy": "npm run build && npm publish"')

			const after = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...after.options }).execute([
					'audit',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const terminal: Audit = JSON.parse(after.output[0] ?? '')
			expect(terminal.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('lands the application server barrel scripts over a manifest that predates them', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', {
				src: ['core'],
				app: ['core', 'server'],
				studies: true,
			})
			workspace.ensure('target/app/core')
			workspace.ensure('target/app/server')
			workspace.write('target/tests/studies/adapter.test.ts', '')
			const planned = blueprintToScripts(blueprint)
			const scripts: Record<string, string> = {
				...planned,
				'build:app': 'npm run build:app:server',
				'serve:build': 'npm run build:app:server && npm run serve',
			}
			delete scripts['build:app:barrel']
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, scripts),
			)
			// Offline, so the registry fixture's release evidence decides no exit here.
			const args = [
				'--groups',
				'manifest',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--offline',
				'--json',
			]

			const before = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...before.options }).execute(['audit', ...args]),
			).toBe(EXIT_CLEAN)
			const initial: Audit = JSON.parse(before.output[0] ?? '')
			expect(initial.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} does not declare a planned script: build:app:barrel. Add this exact script line to package.json: "build:app:barrel": "vite build --config configs/app/vite.barrel.config.ts",`,
					blocking: false,
				},
			])

			const repaired = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...repaired.options }).execute(['repair', ...args]),
			).toBe(EXIT_CLEAN)
			const written: unknown = JSON.parse(requireValue(workspace.read('target/package.json')))
			if (!isRecord(written) || !isRecord(written.scripts)) throw new Error('Expected scripts')
			expect(written.scripts['build:app:barrel']).toBe(
				'vite build --config configs/app/vite.barrel.config.ts',
			)
			expect(written.scripts['build:app']).toBe(
				'npm run build:app:server && npm run build:app:barrel',
			)
			expect(written.scripts['serve:build']).toBe('npm run build && npm run serve')

			const after = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...after.options }).execute(['audit', ...args]),
			).toBe(EXIT_CLEAN)
			const terminal: Audit = JSON.parse(after.output[0] ?? '')
			expect(terminal.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('reports a planned barrel that no chain from build reaches, and only for a package-owned build:app', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', {
				src: ['core'],
				app: ['core', 'server'],
				studies: true,
			})
			workspace.ensure('target/app/core')
			workspace.ensure('target/app/server')
			workspace.write('target/tests/studies/adapter.test.ts', '')
			const planned = blueprintToScripts(blueprint)
			const args = [
				'--groups',
				'manifest',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--offline',
				'--json',
			]
			const owned = 'npm run build:app:server && npm run check'
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, { ...planned, 'build:app': owned }),
			)

			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute(['audit', ...args]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} does not reach the planned script build:app:barrel from build, so npm run build does not emit dist/app/server/index.js. Invoke npm run build:app:barrel from the build chain, after npm run build:app:server.`,
					blocking: false,
				},
			])

			// A chain the barrel step follows from another script is reached, so the question stays silent.
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, {
					...planned,
					'build:app': `${owned} && npm run build:app:barrel`,
				}),
			)
			const reached = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...reached.options }).execute(['audit', ...args]),
			).toBe(EXIT_CLEAN)
			const terminal: Audit = JSON.parse(reached.output[0] ?? '')
			expect(terminal.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([])

			// A build command the audit cannot read literally is reported as unread, never as reached or unreached.
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, {
					...planned,
					build: 'npm run clean && echo "unterminated',
				}),
			)
			const unread = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...unread.options }).execute(['audit', ...args]),
			).toBe(EXIT_CLEAN)
			const opaque: Audit = JSON.parse(unread.output[0] ?? '')
			expect(opaque.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} declares a build chain the audit could not read literally, so it cannot confirm that npm run build reaches the planned script build:app:barrel. The unreadable scripts are build, because each command is not a literal sequence of npm run scripts. Replace each with literal npm run script names.`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('reports a missing serve:build script with its exact planned line', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { src: ['core'], app: ['core', 'server'] })
			workspace.ensure('target/app/core')
			workspace.ensure('target/app/server')
			const scripts: Record<string, string> = { ...blueprintToScripts(blueprint) }
			delete scripts['serve:build']
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, scripts),
			)
			const sink = createSink()

			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} does not declare a planned script: serve:build. Add this exact script line to package.json: "serve:build": "npm run build && npm run serve",`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('retains and reports a customized serve:build script, and accepts its generated predecessor', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { src: ['core'], app: ['core', 'server'] })
			workspace.ensure('target/app/core')
			workspace.ensure('target/app/server')
			const planned = blueprintToScripts(blueprint)
			const customized = 'npm run build:app:server && npm run serve -- --port 8080'
			const args = [
				'--groups',
				'manifest',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--offline',
				'--json',
			]
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, {
					...planned,
					'serve:build': customized,
				}),
			)
			const sink = createSink()

			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute(['audit', ...args]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions.filter(({ field }) => field === 'scripts')).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} declares a planned script with a differing value: serve:build. Keep the declared value unchanged or replace it with the planned value: "serve:build" declares ${JSON.stringify(customized)}; planned ${JSON.stringify(planned['serve:build'])}.`,
					blocking: false,
				},
			])

			const repaired = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...repaired.options }).execute(['repair', ...args]),
			).toBe(EXIT_CLEAN)
			const written = requireValue(workspace.read('target/package.json'))
			expect(written).toContain(`"serve:build": ${JSON.stringify(customized)}`)
		} finally {
			workspace.destroy()
		}
	})

	it('appends absent scripts while retaining and reporting a differing html script', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('html', {
				src: ['core', 'browser'],
				guides: true,
			})
			workspace.ensure('target/src/browser')
			workspace.write('target/tests/guides.test.ts', "export const HTML_GUIDE_PROOF = 'html'\n")
			const planned = blueprintToScripts(blueprint)
			const plannedGuides = requireValue(planned['test:guides'])
			const declaredGuides = 'node scripts/custom-guides.mjs'
			const scripts: Record<string, string> = {
				...planned,
				'test:guides': declaredGuides,
			}
			delete scripts['test:probe']
			delete scripts['test:bench']
			delete scripts.prepack
			const manifest = buildAlignedManifest(blueprint, undefined, undefined, scripts)
			workspace.write('target/package.json', manifest)
			const sink = createSink()

			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const outcome: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(outcome.audit.questions).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} declares a planned script with a differing value: test:guides. Keep the declared value unchanged or replace it with the planned value: "test:guides" declares ${JSON.stringify(declaredGuides)}; planned ${JSON.stringify(plannedGuides)}.`,
					blocking: false,
				},
			])
			const written = requireValue(workspace.read('target/package.json'))
			expect(written).toContain(
				'"test:probe": "vitest run --config vite.config.ts --no-cache --reporter=verbose --project probe"',
			)
			expect(written).toContain(
				'"test:bench": "vitest bench --config vite.config.ts --no-cache --project \\"probe (bench)\\" --project bench:browser --mode benchmark"',
			)
			expect(written).toContain('"prepack": "npm run build"')
			expect(written).toContain(`"test:guides": ${JSON.stringify(declaredGuides)}`)
			expect(written).not.toContain(`"test:guides": ${JSON.stringify(plannedGuides)}`)
		} finally {
			workspace.destroy()
		}
	})

	it('keeps the scripts question when the real projection omits a writable script', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('html', { src: ['core', 'browser'] })
			workspace.ensure('target/src/browser')
			const scripts = { ...blueprintToScripts(blueprint) }
			delete scripts['test:probe']
			delete scripts['test:bench']
			const manifest = buildAlignedManifest(blueprint, undefined, undefined, scripts)
			const projection = blueprintToWritableScripts(blueprint).filter(
				(script) => script.name !== 'test:bench',
			)
			const projected = replaceManifestScripts(manifest, projection)
			if (projected === undefined) throw new Error('The script projection was refused')
			workspace.write('target/package.json', projected)
			const sink = createSink()

			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} does not declare a planned script: test:bench. Add this exact script line to package.json: "test:bench": "vitest bench --config vite.config.ts --no-cache --project \\"probe (bench)\\" --project bench:browser --mode benchmark",`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('adopts planned face wrappers and refuses an authored chain that omits them', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('target')
			const cli = new CLI(createSink().options)
			expect(
				await cli.execute([
					'new',
					'sample',
					'--target',
					target,
					'--from',
					host,
					'--src',
					'core,browser',
					'--app',
					'core,browser',
					'--styles',
					'--extend',
					'browser:vue,styles:print',
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const manifest: unknown = JSON.parse(requireValue(workspace.read('target/package.json')))
			if (!isRecord(manifest) || !isRecord(manifest.scripts)) throw new Error('Missing scripts')
			const scripts = {
				...manifest.scripts,
				'test:src':
					'vitest run --config vite.config.ts --project src:core --project src:browser && npm run test:src:styles && npm run test:src:print && npm run test:src:vue',
				'test:app':
					'vitest run --config vite.config.ts --project app:core --project app:browser && npm run test:app:vue',
				'test:src:styles':
					'npm run build:src:styles && vitest run --config configs/src/vite.styles.config.ts --no-cache --reporter=dot',
				'test:src:print':
					'npm run build:src:print && vitest run --config configs/src/vite.print.config.ts --no-cache --reporter=dot',
				'test:src:vue':
					'npm run build:src:browser && npm run build:src:vue && vitest run --config configs/src/vite.vue.config.ts --no-cache --reporter=dot',
				'test:app:vue':
					'vitest run --config configs/app/vite.vue.config.ts --no-cache --reporter=dot',
			}
			workspace.write(
				'target/package.json',
				JSON.stringify({ ...manifest, scripts }, undefined, '\t') + '\n',
			)
			workspace.write('target/configs/src/vite.styles.config.ts', '// stale wrapper\n')
			const repaired = createSink()
			expect(
				await new CLI(repaired.options).execute([
					'repair',
					'--target',
					target,
					'--from',
					host,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: RepairResult = JSON.parse(requireValue(repaired.output[0]))
			expect(result.written).toContain('configs/src/vite.styles.config.ts')
			const audited = createSink()
			expect(
				await new CLI(audited.options).execute([
					'audit',
					'--target',
					target,
					'--from',
					host,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const audit: AuditResult = JSON.parse(requireValue(audited.output[0]))
			expect(audit.findings.every(({ drift }) => drift === 'aligned')).toBe(true)
			expect(audit.questions.some(({ field }) => field === 'projects')).toBe(false)
			expect(workspace.read('target/package.json')).toContain(scripts['test:src:styles'])
			workspace.write(
				'target/package.json',
				JSON.stringify(
					{
						...manifest,
						scripts: {
							...scripts,
							test: 'npm run custom && npm run test:app',
							custom: 'echo retained',
						},
					},
					undefined,
					'\t',
				) + '\n',
			)
			workspace.write('target/configs/src/vite.styles.config.ts', '// retained on refusal\n')
			const refused = createSink()
			expect(
				await new CLI(refused.options).execute([
					'repair',
					'--target',
					target,
					'--from',
					host,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(refused.output.join('\n')).toContain('does not reach Vitest projects')
			expect(refused.output.join('\n')).toContain('src:print, src:styles, src:vue')
			expect(workspace.read('target/configs/src/vite.styles.config.ts')).toBe(
				'// retained on refusal\n',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('accepts every planned project when each is reachable from a gate', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = blueprintToScripts(createBlueprint('sample', { src: ['core'] }))
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('uses only gates the target manifest can run for project reachability', async () => {
		const privateWorkspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(privateWorkspace)
			const blueprint = createBlueprint('sample', { app: ['core'], services: ['ollama'] })
			privateWorkspace.remove('target/src/core')
			privateWorkspace.ensure('target/app/core')
			privateWorkspace.write('target/tests/setupServices.ts', 'export {}\n')
			privateWorkspace.write('target/tests/services/ollama/live.test.ts', 'export {}\n')
			privateWorkspace.write('target/package.json', blueprintToManifest(blueprint))
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			// Reachability is silent, which is the subject here. The service setup
			// module this fixture needs draws its own advisory, and nothing else does.
			expect(audit.questions.filter((question) => question.field === 'projects')).toStrictEqual([])
			expect(audit.questions).toStrictEqual([
				buildSetupQuestion(fleet.target, 'tests/setupServices.ts'),
			])
		} finally {
			privateWorkspace.destroy()
		}

		const publishedWorkspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(publishedWorkspace)
			const blueprint = createBlueprint('sample', { src: ['core'], services: ['ollama'] })
			publishedWorkspace.write('target/tests/setupServices.ts', 'export {}\n')
			publishedWorkspace.write('target/tests/services/ollama/live.test.ts', 'export {}\n')
			publishedWorkspace.write('target/package.json', blueprintToManifest(blueprint))
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				buildSetupQuestion(fleet.target, 'tests/setupServices.ts'),
			])
		} finally {
			publishedWorkspace.destroy()
		}
	})

	it('reports a private project reached only from a dead publish lifecycle', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { app: ['core'], services: ['ollama'] })
			const planned = blueprintToScripts(blueprint)
			const test = planned.test
			if (test === undefined) throw new Error('The private workspace carries no test gate')
			const scripts = {
				...planned,
				// A step the plan does not generate keeps the chain package-owned, so the
				// remedy names the hand edit rather than a write that closes the gap.
				test: `${test.replace(' && npm run test:service:ollama', '')} && npm run lint:check`,
				prepublishOnly: 'npm run test:service:ollama',
			}
			const manifest = buildAlignedManifest(blueprint, undefined, undefined, scripts).replace(
				'"name": "@orkestrel/sample",',
				'"name": "sample",\n\t"private": true,',
			)
			workspace.remove('target/src/core')
			workspace.ensure('target/app/core')
			workspace.write('target/tests/setupServices.ts', 'export {}\n')
			workspace.write('target/tests/services/ollama/live.test.ts', 'export {}\n')
			workspace.write('target/package.json', manifest)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toHaveLength(2)
			expect(audit.questions[1]).toStrictEqual(
				buildSetupQuestion(fleet.target, 'tests/setupServices.ts'),
			)
			expect(audit.questions[0]).toMatchObject({ field: 'projects', blocking: false })
			expect(audit.questions[0]?.message).toContain(
				'does not reach a Vitest project the planned configuration registers: service:ollama. No chain from test invokes it.',
			)
			// The remedy is the half that has to be right. This manifest already
			// declares `test:service:ollama`, so prescribing that script line would name a
			// line already present and leave the question firing forever.
			expect(audit.questions[0]?.message).toContain(
				'test:service:ollama is already declared, so the gate is missing rather than the script: invoke it by name from the test chain.',
			)
			expect(audit.questions[0]?.message).not.toContain('exact script line')
		} finally {
			workspace.destroy()
		}
	})

	it('separates a missing writable script from its ungated project', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { app: ['core'], services: ['ollama'] })
			const planned = blueprintToScripts(blueprint)
			const test = planned.test
			if (test === undefined) throw new Error('The private workspace carries no test gate')
			// The opposite state from the case above: the direct script is gone
			// entirely, so the script line is the repair that closes it.
			const scripts: Record<string, string> = {
				...planned,
				// A step the plan does not generate keeps the chain package-owned, so the
				// remedy names the hand edit rather than a write that closes the gap.
				test: `${test.replace(' && npm run test:service:ollama', '')} && npm run lint:check`,
			}
			delete scripts['test:service:ollama']
			const manifest = buildAlignedManifest(blueprint, undefined, undefined, scripts).replace(
				'"name": "@orkestrel/sample",',
				'"name": "sample",\n\t"private": true,',
			)
			workspace.remove('target/src/core')
			workspace.ensure('target/app/core')
			workspace.write('target/tests/setupServices.ts', 'export {}\n')
			workspace.write('target/tests/services/ollama/live.test.ts', 'export {}\n')
			workspace.write('target/package.json', manifest)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toHaveLength(3)
			expect(audit.questions[2]).toStrictEqual(
				buildSetupQuestion(fleet.target, 'tests/setupServices.ts'),
			)
			expect(audit.questions[0]).toMatchObject({ field: 'scripts', blocking: false })
			expect(audit.questions[0]?.message).toContain('this exact script line to package.json:')
			expect(audit.questions[0]?.message).toContain('"test:service:ollama":')
			expect(audit.questions[1]).toMatchObject({ field: 'projects', blocking: false })
			// The projected region would declare the script, but the manifest the
			// developer is reading does not. The advisory states the manifest's own
			// state, so it never contradicts the `scripts` question beside it.
			expect(audit.questions[1]?.message).toContain(
				'test:service:ollama is not declared, so the script is missing as well as the gate: declare it and invoke it by name from the test chain.',
			)
			expect(audit.questions[1]?.message).not.toContain('already declared')
		} finally {
			workspace.destroy()
		}
	})

	it('names the project flag a package-owned test chain omits when the write is blocked', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			// The proof selects the planned `setup` project. The manifest declares
			// neither `test:setup` nor a chain that reaches the project, and its chain
			// runs a step the plan does not generate, so the package owns that chain
			// and the write leaves the gate to the maintainer. The planned `test`
			// invocation selects `setup`, so the refusal names the flag it omits.
			workspace.write('target/tests/setup.test.ts', 'export {}\n')
			const predecessor = blueprintToScripts(createBlueprint('sample', { src: ['core'] }))
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, {
					...predecessor,
					test: `${requireValue(predecessor.test)} && npm run check`,
				}),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal: { readonly error: { readonly code: string; readonly message: string } } =
				JSON.parse(sink.output[0] ?? '')
			expect(refusal.error.code).toBe('TARGET')
			expect(refusal.error.message).toContain('The configs group is blocked because')
			expect(refusal.error.message).toContain(
				'The test or prepublishOnly chain runs test, which does not pass --project setup: add --project setup to test, or invoke npm run test:setup by name from the test or prepublishOnly chain.',
			)
			expect(refusal.error.message).not.toContain('already declared')
			expect(workspace.read('target/package.json')).not.toContain('"test:setup"')
		} finally {
			workspace.destroy()
		}
	})

	it('accepts an integration project reached by the default test chain', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/tests/integration.test.ts', 'export {}\n')
			const scripts = blueprintToScripts(
				createBlueprint('sample', { src: ['core'], integration: true }),
			)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(
					createBlueprint('sample', { src: ['core'], integration: true }),
					undefined,
					undefined,
					scripts,
				),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			// The target publishes one environment, so the seed this flag registers has
			// nothing to compose across. The gate says so, and the audit still reports
			// drift rather than refusing: the advisory rides the comparison without
			// reaching the exit code.
			expect(audit.questions).toStrictEqual([
				{
					field: 'integration',
					message:
						'integration drives features across environments, and this workspace declares fewer than two, so its seed composes nothing.',
					blocking: false,
				},
			])
			expect(scripts.test).toContain('--project integration')
			expect(scripts.prepublishOnly).not.toContain('npm run test:integration')
		} finally {
			workspace.destroy()
		}
	})

	// The refusal these scripts used to draw is what kept a workspace driving a
	// live service or measuring official tooling out of every writing verb. Each
	// direction is measured: the script alone still draws the question, and the
	// structural file beside it clears the same script.
	it('accepts the conformance and live-service scripts after their structural file is there', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.ensure('target/tests')
			const served = createBlueprint('sample', {
				src: ['core'],
				conformance: true,
				services: ['ollama', 'search'],
			})
			const scripts = blueprintToScripts(served)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(served, undefined, undefined, scripts),
			)
			const refused = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...refused.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const before: Audit = JSON.parse(refused.output[0] ?? '')
			// Before the structural files exist the derived blueprint plans the base
			// chain, so the declared service-bearing prepublishOnly reports as differing.
			expect(before.questions).toStrictEqual([
				{
					field: 'scripts',
					message: `The manifest at ${fleet.target} declares a planned script with a differing value: prepublishOnly. Keep the declared value unchanged or replace it with the planned value: ${JSON.stringify('prepublishOnly')} declares ${JSON.stringify(scripts.prepublishOnly)}; planned ${JSON.stringify(blueprintToScripts(createBlueprint('sample', { src: ['core'] })).prepublishOnly)}.`,
					blocking: false,
				},
				{
					field: 'projects',
					message: `The manifest at ${fleet.target} names Vitest projects the planned configuration does not register: conformance, service:ollama, service:search. Add each project to vite.config.ts or remove the scripts that name them.`,
					blocking: false,
				},
			])

			workspace.write('target/tests/conformance.test.ts', 'export {}\n')
			workspace.write('target/tests/setupServices.ts', 'export {}\n')
			workspace.write('target/tests/services/ollama/live.test.ts', 'export {}\n')
			// The shared readiness module alone registers no service.
			const shared = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...shared.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const partial: Audit = JSON.parse(shared.output[0] ?? '')
			expect(partial.questions.find(({ field }) => field === 'projects')?.message).toContain(
				'does not register: service:search.',
			)
			workspace.write('target/tests/services/search/live.test.ts', 'export {}\n')
			const accepted = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...accepted.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const after: Audit = JSON.parse(accepted.output[0] ?? '')
			expect(after.questions).toStrictEqual([
				buildSetupQuestion(fleet.target, 'tests/setupServices.ts'),
			])
		} finally {
			workspace.destroy()
		}
	})

	// The seed and the filled module are the two sides of this question. Scaffold
	// materializes `tests/setup.ts` and `tests/setupServer.ts` empty and vendors
	// `tests/setupPolicy.ts` with real bytes, so an advisory that fired on either
	// would fire in every workspace and name nothing a maintainer can act on.
	// Both readings are taken against one fresh workspace, so the module's bytes
	// are the only thing that moved between them, and the exit code answers for
	// the advisory being non-blocking.
	it('reports a setup module a maintainer filled and stays silent on the ones scaffold wrote', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'new',
					'widget',
					'--src',
					'core,server',
					'--from',
					fleet.host,
					'--target',
					fresh,
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read('fresh/tests/setup.ts')).toBe('')
			expect(workspace.read('fresh/tests/setupServer.ts')).toBe('')
			expect(requireValue(workspace.read('fresh/tests/setupPolicy.ts')).trim()).not.toBe('')
			const seeded = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...seeded.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fresh,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const before: Audit = JSON.parse(seeded.output[0] ?? '')
			expect(before.questions).toStrictEqual([])

			workspace.write('fresh/tests/setup.ts', FILLED_SETUP_TEXT)
			const filled = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...filled.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fresh,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const after: Audit = JSON.parse(filled.output[0] ?? '')
			expect(after.questions).toStrictEqual([buildSetupQuestion(fresh, 'tests/setup.ts')])
		} finally {
			workspace.destroy()
		}
	})

	it('reports a drifted content-owned harness without requesting a setup proof', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--from',
					fleet.host,
					'--target',
					fresh,
				]),
			).toBe(EXIT_CLEAN)
			const harness = requireValue(workspace.read('fresh/tests/setupDistribution.ts'))
			expect(harness).toContain('export function createDistributionSuite')
			workspace.write(
				'fresh/tests/setupDistribution.ts',
				harness + '\nexport const DISTRIBUTION_EXTRA = 1\n',
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fresh,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.findings).toContainEqual(
				expect.objectContaining({
					path: 'tests/setupDistribution.ts',
					ownership: 'content',
					drift: 'stale',
				}),
			)
			expect(audit.questions.filter(({ field }) => field === 'setup')).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('names every filled setup module no proof covers', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			workspace.write('target/tests/setup.ts', FILLED_SETUP_TEXT)
			workspace.write('target/tests/setupServer.ts', FILLED_SETUP_TEXT)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				{
					field: 'setup',
					message: `The target at ${fleet.target} carries test setup modules that no proof covers: tests/setup.ts, tests/setupServer.ts. Add tests/setup.test.ts, tests/setupServer.test.ts, each covering the module of the same name. The proof's subject is behavior only this workspace can assert, so scaffold does not write it.`,
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('skips an augmentation-only setup module and reports an exporting control', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			const augmentation =
				"import type { JourneyVariant } from '@orkestrel/test'\n\ndeclare module 'vitest' {\n\tinterface ProvidedContext {\n\t\treadonly variant: string\n\t\treadonly variants: readonly JourneyVariant[]\n\t\treadonly capture: boolean\n\t}\n}\n"
			workspace.write('target/tests/setupBrowser.ts', augmentation)
			const skipped = createSink()
			await new CLI(skipped.options).execute([
				'audit',
				'--target',
				fleet.target,
				'--from',
				fleet.host,
				'--offline',
				'--groups',
				'tests',
				'--json',
			])
			const audit: AuditResult = JSON.parse(requireValue(skipped.output[0]))
			expect(audit.questions.filter(({ field }) => field === 'setup')).toStrictEqual([])
			workspace.write(
				'target/tests/setupBrowser.ts',
				augmentation + "export const SAMPLE_FIXTURE = 'sample'\n",
			)
			const exported = createSink()
			await new CLI(exported.options).execute([
				'audit',
				'--target',
				fleet.target,
				'--from',
				fleet.host,
				'--offline',
				'--groups',
				'tests',
				'--json',
			])
			const control: AuditResult = JSON.parse(requireValue(exported.output[0]))
			expect(control.questions.filter(({ field }) => field === 'setup')).toStrictEqual([
				buildSetupQuestion(fleet.target, 'tests/setupBrowser.ts'),
			])
		} finally {
			workspace.destroy()
		}
	})

	it('skips a hook-only setup module with no export', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			workspace.write('target/tests/setup.ts', HOOK_SETUP_TEXT)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	// A target that predates the canon split still carries the copies scaffold once
	// vendored. The release stages those paths for reading, so a copy of one sitting
	// in a target is a file the plan does not own, and the audit reports it the way
	// it reports any other: as drift a verb can act on.
	it('reports each superseded canon copy as a foreign finding in its own group', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			workspace.write('target/.agents/orchestration.md', '# Orchestration\n')
			workspace.write('target/.claude/rules/names.md', '# Names\n')
			workspace.write('target/.claude/agents/planner.md', '# Planner\n')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			const foreign = audit.findings.filter((finding) => finding.drift === 'foreign')
			expect(foreign.map((finding) => finding.path).toSorted()).toStrictEqual([
				'.agents/orchestration.md',
				'.claude/agents/planner.md',
				'.claude/rules/names.md',
			])
			expect(foreign.every((finding) => finding.group === 'orchestration')).toBe(true)
			// The catalog file sits beneath the same canon directory as the role file
			// beside it, and the plan claims it, so it is compared rather than found. A
			// run that deleted it would delete what the next repair restores.
			expect(audit.findings.find((finding) => finding.path === CATALOG_AGENT_PATH)?.drift).toBe(
				'aligned',
			)
			// The advisory this reading replaced is gone, and nothing raises its field.
			expect(audit.questions.map(({ field }) => field)).not.toContain('canon')
		} finally {
			workspace.destroy()
		}
	})

	it('reads no canon path outside the groups the run selects', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			workspace.write('target/.claude/rules/names.md', '# Names\n')
			const scoped = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...scoped.options }).execute([
					'audit',
					'--groups',
					'tests',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const narrow: Audit = JSON.parse(scoped.output[0] ?? '')
			expect(narrow.findings.some((finding) => finding.drift === 'foreign')).toBe(false)
			// The control: the same leftover in the same target, read by a run whose
			// selection admits its group. A silent scoped audit is the selection rather
			// than a reading that never fires.
			const whole = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...whole.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const wide: Audit = JSON.parse(whole.output[0] ?? '')
			expect(
				wide.findings
					.filter((finding) => finding.drift === 'foreign')
					.map((finding) => finding.path),
			).toStrictEqual(['.claude/rules/names.md'])
		} finally {
			workspace.destroy()
		}
	})

	// The verb split, at the one path where it is most often lost: `repair` restores
	// what the plan claims and removes nothing, so a superseded copy survives it and
	// is still reported. Deleting is `overwrite`'s half alone.
	it('deletes no superseded canon copy on a repair and reports it afterwards', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			workspace.write('target/.claude/rules/names.md', '# Names\n')
			const repaired = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...repaired.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: RepairResult = JSON.parse(repaired.output[0] ?? '')
			expect(result.removed).toStrictEqual([])
			expect(
				result.audit.findings
					.filter((finding) => finding.drift === 'foreign')
					.map((finding) => finding.path),
			).toStrictEqual(['.claude/rules/names.md'])
			expect(workspace.read('target/.claude/rules/names.md')).toBe('# Names\n')
			// The control: the paths the same run did restore, which is what separates
			// "removes nothing" from "wrote nothing at all".
			expect(result.written).toContain('AGENTS.md')
		} finally {
			workspace.destroy()
		}
	})

	// Scaffold seeds `tests/setupGlobal.ts` with a `setup` function body rather
	// than with nothing, so a module carrying those exact bytes is a module a
	// maintainer has not written into. The seed is read from the template the
	// materializer writes, so the reading follows the seed if the seed moves.
	it('stays silent on a global setup module carrying the bytes scaffold seeds', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { src: ['core'], global: true, setup: ['node'] })
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, blueprintToScripts(blueprint)),
			)
			workspace.write('target/tests/setupGlobal.ts', ARTIFACT_TEMPLATES.tests.global.module)
			workspace.write('target/tests/setupGlobal.test.ts', ARTIFACT_TEMPLATES.tests.global.proof)
			const seeded = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...seeded.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const before: Audit = JSON.parse(seeded.output[0] ?? '')
			expect(before.questions).toStrictEqual([])

			workspace.remove('target/tests/setupGlobal.test.ts')
			workspace.write(
				'target/tests/setupGlobal.ts',
				`${ARTIFACT_TEMPLATES.tests.global.module}${FILLED_SETUP_TEXT}`,
			)
			const filled = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...filled.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const after: Audit = JSON.parse(filled.output[0] ?? '')
			expect(after.questions).toStrictEqual([
				buildSetupQuestion(fleet.target, 'tests/setupGlobal.ts'),
			])
		} finally {
			workspace.destroy()
		}
	})

	// A proof retires the module it is named for and no other. The maintainer who
	// follows the advice writes one of the proofs it names, and the question has
	// to keep naming what is still uncovered instead of going quiet on the rest.
	it('keeps naming the setup modules the written proof does not cover', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { src: ['core'], setup: ['node'] })
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, blueprintToScripts(blueprint)),
			)
			workspace.write('target/tests/setup.ts', FILLED_SETUP_TEXT)
			workspace.write('target/tests/setupServer.ts', FILLED_SETUP_TEXT)
			workspace.write('target/tests/setup.test.ts', 'export {}\n')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([
				buildSetupQuestion(fleet.target, 'tests/setupServer.ts'),
			])
		} finally {
			workspace.destroy()
		}
	})

	it('stops reporting a filled setup module once a proof covers it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { src: ['core'], setup: ['node'] })
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, blueprintToScripts(blueprint)),
			)
			workspace.write('target/tests/setup.ts', FILLED_SETUP_TEXT)
			workspace.write('target/tests/setup.test.ts', 'export {}\n')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('prints findings and an unregistered-project question in the human report', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = {
				...blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
				test: 'vitest run --project=missing --project "absent"',
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.output.join('\n')).toContain('AGENTS.md')
			expect(sink.diagnostic).toStrictEqual([
				`projects: The manifest at ${fleet.target} names Vitest projects the planned configuration does not register: absent, missing. Add each project to vite.config.ts or remove the scripts that name them.`,
			])
		} finally {
			workspace.destroy()
		}
	})

	it('keeps an aligned audit aligned beside a non-blocking project question', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const created = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...created.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			const scripts = {
				...blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
				test: 'vitest run --project missing',
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			const json = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...json.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(json.output[0] ?? '')
			const planned = audit.findings.filter((finding) => finding.drift !== 'foreign')
			const drifted = planned.filter((finding) => finding.drift !== 'aligned')
			const bytes = planned.filter(
				(finding) => finding.ownership === 'content' && finding.observed !== undefined,
			)
			const existence = planned.filter(
				(finding) =>
					finding.ownership === 'presence' ||
					(finding.ownership === 'content' && finding.drift === 'missing'),
			)
			const nothing = planned.filter((finding) => finding.ownership === 'birth')
			// The membership the counts are drawn from: every finding names a
			// tier, every tier is named, and none is proven by an empty population.
			expect([...new Set(audit.findings.map((finding) => finding.ownership))].sort()).toStrictEqual(
				['birth', 'content', 'presence'],
			)
			expect(bytes.length + existence.length + nothing.length).toBe(planned.length)
			expect(sink.output.at(-1)).toBe(
				`${String(drifted.length)} of ${String(planned.length)} planned paths drifted from the plan. Audit compared bytes at ${String(bytes.length)}, existence at ${String(existence.length)}, and nothing at ${String(nothing.length)}.`,
			)
			expect(sink.diagnostic).toHaveLength(1)
		} finally {
			workspace.destroy()
		}
	})

	it('reports drift against a target that carries none of its planned paths', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.output.join('\n')).toContain('AGENTS.md')
			expect(sink.output.at(-1) ?? '').toContain(`of ${String(FLEET_ARTIFACT_COUNT)} planned`)
		} finally {
			workspace.destroy()
		}
	})

	it('reports one aligned manifest path with one noun inflection', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('fresh')
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'new',
					'sample',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--groups',
					'manifest',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const json = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...json.options }).execute([
					'audit',
					'--groups',
					'manifest',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const audit: Audit = JSON.parse(json.output[0] ?? '')
			const planned = audit.findings.filter((finding) => finding.drift !== 'foreign')
			const bytes = planned.filter(
				(finding) => finding.ownership === 'content' && finding.observed !== undefined,
			)
			const existence = planned.filter(
				(finding) =>
					finding.ownership === 'presence' ||
					(finding.ownership === 'content' && finding.drift === 'missing'),
			)
			const nothing = planned.filter((finding) => finding.ownership === 'birth')
			expect(bytes.length + existence.length + nothing.length).toBe(planned.length)
			expect(bytes).toStrictEqual([])
			expect(existence).toStrictEqual([])
			expect(nothing).toStrictEqual(planned)
			expect(sink.output.at(-1)).toBe(
				'0 of 1 planned path drifted from the plan. Audit compared bytes at 0, existence at 0, and nothing at 1.',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('emits one audit as the machine-readable value, every finding on a hydrated path', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.output).toHaveLength(1)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.findings).toHaveLength(FLEET_ARTIFACT_COUNT)
			expect(audit.findings.some((finding) => finding.drift === 'missing')).toBe(true)
			// Every finding sits on a file the host stores, which is the comparison a
			// repair is about to make. The one path the plan claims inside the canon is
			// reported at that file, and the directory holding it is not a planned path.
			expect(audit.findings.some((finding) => finding.path === CATALOG_AGENT_PATH)).toBe(true)
			expect(audit.findings.some((finding) => finding.path === '.claude/agents')).toBe(false)
			expect(audit.questions).toStrictEqual([
				{
					field: 'dependencies',
					message:
						'vite declares the floor ~8.2.0, while the registry serves 8.4.4 within major 8.',
					blocking: false,
				},
			])
		} finally {
			workspace.destroy()
		}
	})

	it('reports the grounds that decided every verdict in a vacant target', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('target')
			workspace.write('target/package.json', ALIGNED_MANIFEST_TEXT)
			workspace.ensure('target/src/core')
			const report = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...report.options }).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_DRIFT)
			const json = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...json.options }).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(json.output[0] ?? '')
			const planned = audit.findings.filter((finding) => finding.drift !== 'foreign')
			const drifted = planned.filter((finding) => finding.drift !== 'aligned')
			const bytes = planned.filter(
				(finding) => finding.ownership === 'content' && finding.observed !== undefined,
			)
			const existence = planned.filter(
				(finding) =>
					finding.ownership === 'presence' ||
					(finding.ownership === 'content' && finding.drift === 'missing'),
			)
			const nothing = planned.filter((finding) => finding.ownership === 'birth')
			// The membership the counts are drawn from: every finding names a
			// tier, every tier is named, and none is proven by an empty population.
			expect([...new Set(audit.findings.map((finding) => finding.ownership))].sort()).toStrictEqual(
				['birth', 'content', 'presence'],
			)
			expect(bytes).toStrictEqual([])
			expect(existence.length).toBeGreaterThan(planned.length / 2)
			expect(nothing.length).toBeGreaterThan(0)
			expect(bytes.length + existence.length + nothing.length).toBe(planned.length)
			expect(
				planned.every(
					(finding) =>
						bytes.includes(finding) || existence.includes(finding) || nothing.includes(finding),
				),
			).toBe(true)
			expect(report.output.at(-1)).toBe(
				`${String(drifted.length)} of ${String(planned.length)} planned paths drifted from the plan. Audit compared bytes at ${String(bytes.length)}, existence at ${String(existence.length)}, and nothing at ${String(nothing.length)}.`,
			)
		} finally {
			workspace.destroy()
		}
	})

	it('counts a foreign path apart from the planned paths it reports on', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('target/.claude/agents/stray.md', 'stray\n')
			const report = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...report.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_DRIFT)
			const json = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...json.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(json.output[0] ?? '')
			const planned = audit.findings.filter((finding) => finding.drift !== 'foreign')
			const drifted = planned.filter((finding) => finding.drift !== 'aligned')
			const bytes = planned.filter(
				(finding) => finding.ownership === 'content' && finding.observed !== undefined,
			)
			const existence = planned.filter(
				(finding) =>
					finding.ownership === 'presence' ||
					(finding.ownership === 'content' && finding.drift === 'missing'),
			)
			const nothing = planned.filter((finding) => finding.ownership === 'birth')
			const foreign = audit.findings.filter((finding) => finding.drift === 'foreign')
			// The populations by membership rather than by arithmetic: the
			// findings carrying no tier are exactly the foreign ones, and every
			// remaining finding names one of the tiers the counts are drawn from.
			expect(
				audit.findings
					.filter((finding) => finding.ownership === undefined)
					.map((finding) => finding.path),
			).toStrictEqual(['.claude/agents/stray.md'])
			expect([...new Set(planned.map((finding) => finding.ownership))].sort()).toStrictEqual([
				'birth',
				'content',
				'presence',
			])
			expect(planned).toHaveLength(FLEET_ARTIFACT_COUNT)
			expect(bytes.length + existence.length + nothing.length).toBe(planned.length)
			expect(report.output.at(-1)).toBe(
				`${String(drifted.length)} of ${String(planned.length)} planned paths drifted from the plan. Audit compared bytes at ${String(bytes.length)}, existence at ${String(existence.length)}, and nothing at ${String(nothing.length)}. The plan does not own ${String(foreign.length)} further path beneath its groups.`,
			)
			workspace.write('target/.codex/agents/stray.md', 'stray\n')
			const second = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...second.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_DRIFT)
			expect(second.output.at(-1) ?? '').toContain(
				'The plan does not own 2 further paths beneath its groups.',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('agrees with itself about one differing path, count and verb alike', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.remove('target/.editorconfig')
			const report = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...report.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--groups',
					'configs',
				]),
			).toBe(EXIT_DRIFT)
			const json = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...json.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--groups',
					'configs',
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(json.output[0] ?? '')
			const planned = audit.findings.filter((finding) => finding.drift !== 'foreign')
			const drifted = planned.filter((finding) => finding.drift !== 'aligned')
			const bytes = planned.filter(
				(finding) => finding.ownership === 'content' && finding.observed !== undefined,
			)
			const existence = planned.filter(
				(finding) =>
					finding.ownership === 'presence' ||
					(finding.ownership === 'content' && finding.drift === 'missing'),
			)
			const nothing = planned.filter((finding) => finding.ownership === 'birth')
			expect(
				audit.findings
					.filter((finding) => finding.drift !== 'aligned')
					.map((finding) => finding.path),
			).toStrictEqual(['.editorconfig'])
			expect([...new Set(audit.findings.map((finding) => finding.ownership))]).toStrictEqual([
				'content',
				'presence',
			])
			expect(
				planned
					.filter((finding) => finding.ownership === 'presence')
					.map((finding) => finding.path),
			).toStrictEqual(['.gitignore'])
			expect(bytes.length + existence.length + nothing.length).toBe(planned.length)
			expect(report.output.at(-1)).toBe(
				`${String(drifted.length)} of ${String(planned.length)} planned paths drifted from the plan. Audit compared bytes at ${String(bytes.length)}, existence at ${String(existence.length)}, and nothing at ${String(nothing.length)}.`,
			)
		} finally {
			workspace.destroy()
		}
	})

	it('moves deleted content paths from bytes to existence', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const mirrored = await createUpstreamServer({ ...AUDIT_REPLIES, ...FLEET_MIRROR_REPLIES })
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('fresh')
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'new',
					'sample',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const repaired = createSink()
			expect(
				await new CLI(buildCLIOptions(repaired, mirrored.base)).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const repairedJSON = createSink()
			expect(
				await new CLI(buildCLIOptions(repairedJSON, mirrored.base)).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const repairedAudit: Audit = JSON.parse(repairedJSON.output[0] ?? '')
			const repairedPlanned = repairedAudit.findings.filter(
				(finding) => finding.drift !== 'foreign',
			)
			const repairedDrifted = repairedPlanned.filter((finding) => finding.drift !== 'aligned')
			const repairedBytes = repairedPlanned.filter(
				(finding) => finding.ownership === 'content' && finding.observed !== undefined,
			)
			const repairedExistence = repairedPlanned.filter(
				(finding) =>
					finding.ownership === 'presence' ||
					(finding.ownership === 'content' && finding.drift === 'missing'),
			)
			const repairedNothing = repairedPlanned.filter((finding) => finding.ownership === 'birth')
			expect(repairedBytes.length).toBeGreaterThan(0)
			expect(repairedExistence.length).toBeGreaterThan(0)
			expect(repairedBytes.length).toBeGreaterThan(repairedExistence.length)
			expect(repairedNothing.length).toBeGreaterThan(0)
			expect(repairedBytes.length + repairedExistence.length + repairedNothing.length).toBe(
				repairedPlanned.length,
			)
			expect(
				repairedPlanned.every(
					(finding) =>
						repairedBytes.includes(finding) ||
						repairedExistence.includes(finding) ||
						repairedNothing.includes(finding),
				),
			).toBe(true)
			expect(repaired.output.at(-1)).toBe(
				`${String(repairedDrifted.length)} of ${String(repairedPlanned.length)} planned paths drifted from the plan. Audit compared bytes at ${String(repairedBytes.length)}, existence at ${String(repairedExistence.length)}, and nothing at ${String(repairedNothing.length)}.`,
			)

			const deleted = repairedBytes
				.filter((finding) => finding.group === 'orchestration')
				.map((finding) => finding.path)
			expect(deleted.length).toBeGreaterThan(1)
			for (const path of deleted) workspace.remove(`fresh/${path}`)
			const report = createSink()
			expect(
				await new CLI(buildCLIOptions(report, mirrored.base)).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_DRIFT)
			const deletedJSON = createSink()
			expect(
				await new CLI(buildCLIOptions(deletedJSON, mirrored.base)).execute([
					'audit',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const deletedAudit: Audit = JSON.parse(deletedJSON.output[0] ?? '')
			const deletedPlanned = deletedAudit.findings.filter((finding) => finding.drift !== 'foreign')
			const deletedDrifted = deletedPlanned.filter((finding) => finding.drift !== 'aligned')
			const deletedBytes = deletedPlanned.filter(
				(finding) => finding.ownership === 'content' && finding.observed !== undefined,
			)
			const deletedExistence = deletedPlanned.filter(
				(finding) =>
					finding.ownership === 'presence' ||
					(finding.ownership === 'content' && finding.drift === 'missing'),
			)
			const deletedNothing = deletedPlanned.filter((finding) => finding.ownership === 'birth')
			expect(deletedBytes.length + deletedExistence.length + deletedNothing.length).toBe(
				deletedPlanned.length,
			)
			expect(
				deletedPlanned.every(
					(finding) =>
						deletedBytes.includes(finding) ||
						deletedExistence.includes(finding) ||
						deletedNothing.includes(finding),
				),
			).toBe(true)
			expect(report.output.at(-1)).toBe(
				`${String(deletedDrifted.length)} of ${String(deletedPlanned.length)} planned paths drifted from the plan. Audit compared bytes at ${String(deletedBytes.length)}, existence at ${String(deletedExistence.length)}, and nothing at ${String(deletedNothing.length)}.`,
			)

			const removed = new Set(deleted)
			expect(deletedBytes.filter((finding) => removed.has(finding.path))).toStrictEqual([])
			expect(
				deletedExistence
					.filter((finding) => removed.has(finding.path))
					.map((finding) => finding.path)
					.sort(),
			).toStrictEqual([...deleted].sort())
			expect(deletedBytes.length).toBe(repairedBytes.length - deleted.length)
			expect(deletedExistence.length).toBe(repairedExistence.length + deleted.length)
			expect(deletedNothing.map((finding) => finding.path)).toStrictEqual(
				repairedNothing.map((finding) => finding.path),
			)
		} finally {
			await mirrored.destroy()
			workspace.destroy()
		}
	}, 30_000)

	it('reports a clean run against the workspace new just wrote, and writes nothing itself', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'new',
				'widget',
				'--src',
				'core',
				'--from',
				fleet.host,
				'--target',
				fresh,
			])
			workspace.ensure('fresh/src/core')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fresh,
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(sink.output.at(-1) ?? '').toContain(`0 of ${String(FLEET_ARTIFACT_COUNT)}`)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a canon file a consumer edited as stale, and the same file as aligned before the edit', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			const before = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...before.options }).execute([
					'audit',
					'--groups',
					'docs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const aligned: Audit = JSON.parse(before.output[0] ?? '')
			expect(aligned.findings.find((finding) => finding.path === 'AGENTS.md')?.drift).toBe(
				'aligned',
			)
			workspace.write('target/AGENTS.md', 'A line a consumer added.\n')
			const after = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...after.options }).execute([
					'audit',
					'--groups',
					'docs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const drifted: Audit = JSON.parse(after.output[0] ?? '')
			expect(drifted.findings.find((finding) => finding.path === 'AGENTS.md')?.drift).toBe('stale')
		} finally {
			workspace.destroy()
		}
	})

	it('reads the audit host --from names, so one target answers differently against two hosts', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const other = createHostRoot(workspace, 'other', buildFleetManifest())
			workspace.write('other/LICENSE', 'A licence the other host ships.\n')
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			const matched = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...matched.options }).execute([
					'audit',
					'--groups',
					'docs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			const differing = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...differing.options }).execute([
					'audit',
					'--groups',
					'docs',
					'--from',
					other,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(differing.output[0] ?? '')
			expect(audit.findings.find((finding) => finding.path === 'LICENSE')?.drift).toBe('stale')
		} finally {
			workspace.destroy()
		}
	})

	it('reports a file the plan does not own beneath an owned vendored root, and no file at the target root', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			workspace.write('target/.cursor/rules/stray.md', '# A rule nobody planned\n')
			workspace.write('target/NOTES.md', '# Notes a consumer keeps\n')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(
				audit.findings.filter((finding) => finding.drift === 'foreign').map(({ path }) => path),
			).toStrictEqual(['.cursor/rules/stray.md'])
			// The control, drawn from outside the population the finding covers: a
			// root file the selection's own group would admit, which the owned-root
			// bound excludes. Widening the bound to the group would make a
			// consumer's own notes a deletion candidate.
			expect(audit.findings.some((finding) => finding.path === 'NOTES.md')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a target that carries no manifest to read itself out of', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const bare = workspace.ensure('bare')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'audit',
					'--target',
					bare,
				]),
			).toBe(EXIT_DRIFT)
			expect(sink.diagnostic[0] ?? '').toContain('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses to read a target through a vendored host whose manifest does not verify', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const broken = createHostRoot(workspace, 'broken', buildHostManifest())
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				broken,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(JSON.parse(sink.output[0] ?? '')).toHaveProperty('error.code', 'TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('reports the questions that closed the gate and nothing about the target', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const refused = workspace.ensure('refused')
			workspace.write('refused/package.json', REFUSED_MANIFEST_TEXT)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				refused,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(sink.output[0] ?? '')
			expect(audit.findings).toStrictEqual([])
			expect(audit.questions.some((question) => question.blocking)).toBe(true)
			const report = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...report.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					refused,
				]),
			).toBe(EXIT_DRIFT)
			expect(report.output[report.output.length - 1]).toBe(
				'Audit did not compare the target because the blueprint was refused.',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a clean run over the one group the workspace owns its own bytes of', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--groups',
				'manifest',
			])
			expect(code).toBe(EXIT_CLEAN)
		} finally {
			workspace.destroy()
		}
	})
})

describe('CLI repair', () => {
	it('raises a major-zero floor to the newest stable release in its declared major', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			'/oxfmt': {
				status: 200,
				body: JSON.stringify({
					'dist-tags': { latest: '0.65.0' },
					versions: { '0.64.9': {}, '0.65.0': {} },
				}),
			},
		})
		try {
			const fleet = createFleet(workspace)
			workspace.write('target/package.json', buildAlignedManifest())
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(workspace.read('target/package.json')).toContain('"oxfmt": "^0.65.0"')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('reconciles the declared ranges whatever group selection the run names', async () => {
		// A release above every declared pin, so the rewrite stays visible whatever
		// the fleet pins today and a version bump moves no literal here.
		const published = '9.9.9'
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			[FLEET_UPSTREAM_PATHS.packages.scaffold]: { status: 200, body: buildPackument(published) },
		})
		try {
			const fleet = createFleet(workspace)
			// The proof selects the planned `setup` project, so this run has a script
			// to write as well as a range to reconcile.
			workspace.write('target/tests/setup.test.ts', 'export {}\n')
			workspace.write('target/package.json', buildAlignedManifest())
			const before = requireValue(workspace.read('target/package.json'))
			const sink = createSink()

			expect(before).not.toContain('"test:setup"')
			expect(before).not.toContain(`"@orkestrel/scaffold": "^${published}"`)
			expect(
				await new CLI(buildCLIOptions(sink, server.base)).execute([
					'repair',
					'--groups',
					'manifest',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const after = requireValue(workspace.read('target/package.json'))
			const keys = Object.keys(JSON.parse(after).scripts)

			// `package.json` is birth-owned, so no group selection carries it into the
			// plan. The range and the script regions share the manifest write on every repair,
			// whatever the selection names, and a caller scoping a run to the manifest
			// for its script takes the reconciled ranges with it.
			expect(after).toContain(`"@orkestrel/scaffold": "^${published}"`)
			expect(keys).toContain('test:setup')
			expect(keys.indexOf('test:setup')).toBe(keys.indexOf('test:distribution') + 1)

			// The other direction of the same ruling: a selection naming no manifest
			// group reconciles the ranges too, because the selection never reached them.
			workspace.write(
				'target/package.json',
				after.replace(`"@orkestrel/scaffold": "^${published}"`, '"@orkestrel/scaffold": "^0.0.1"'),
			)
			const scoped = createSink()
			await new CLI(buildCLIOptions(scoped, server.base)).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(requireValue(workspace.read('target/package.json'))).toContain(
				`"@orkestrel/scaffold": "^${published}"`,
			)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('writes the publishing rows a target scaffolded before them is missing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer(FLEET_RELEASE_REPLIES)
		try {
			const fleet = createFleet(workspace)
			const previous = buildAlignedManifest()
				.replaceAll(/\t\t"prepack": .*\n/gu, '')
				.replaceAll(/\t\t"test:distribution": .*\n/gu, '')
				.replace(` && ${RELEASE_PROOF_COMMAND}`, '')
			workspace.write('target/package.json', previous)
			const sink = createSink()

			expect(previous).not.toContain('prepack')
			expect(previous).not.toContain('test:distribution')
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])

			// The advisory that used to stop this verb is what the write closes: a
			// target receiving the generated proof needs no hand edit to reach it.
			expect(code).toBe(EXIT_CLEAN)
			const written = workspace.read('target/package.json')
			expect(written).toContain('"prepack": "npm run build"')
			expect(written).toContain(
				'"test:distribution": "vitest run --config vite.config.ts --no-cache --project distribution"',
			)
			expect(written).toContain(RELEASE_PROOF_COMMAND)
			expect(written).toContain('"description": "A sample workspace."')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('consolidates a former test chain that leaves the gate order, which audit raises nothing about', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			for (const name of ['setup', 'guides', 'tree']) {
				workspace.write(`target/tests/${name}.test.ts`, 'export {}\n')
			}
			const blueprint = createBlueprint('sample', {
				src: ['core'],
				setup: ['node'],
				guides: true,
				tree: true,
			})
			const scripts = blueprintToScripts(blueprint)
			const vitest = 'vitest run --config vite.config.ts --no-cache '
			const former = ['src', 'policy', 'config', 'setup', 'tree', 'guides']
				.map((name) => `npm run test:${name}`)
				.join(' && ')
			const planned = buildAlignedManifest(blueprint, undefined, undefined, scripts)
			const legacy = buildAlignedManifest(blueprint, undefined, undefined, {
				...scripts,
				test: former,
			})
			const options = [
				'--offline',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--groups',
				'configs',
			]
			workspace.write('target/package.json', planned)
			expect(await new CLI(createSink().options).execute(['repair', ...options])).toBe(EXIT_CLEAN)

			// The vendored configuration proof requires one Vitest invocation in `test`.
			expect(former.split(' && ').filter((step) => step.startsWith(vitest))).toHaveLength(0)
			workspace.write('target/package.json', legacy)
			const audited = createSink()
			expect(await new CLI(audited.options).execute(['audit', ...options, '--json'])).toBe(
				EXIT_CLEAN,
			)
			const audit: Audit = JSON.parse(audited.output[0] ?? '')
			expect(audit.questions).toStrictEqual([])

			expect(await new CLI(createSink().options).execute(['repair', ...options])).toBe(EXIT_CLEAN)
			const written: unknown = JSON.parse(workspace.read('target/package.json') ?? '')
			expect(written).toHaveProperty('scripts.test', scripts.test)
			expect(
				(scripts.test ?? '').split(' && ').filter((step) => step.startsWith(vitest)),
			).toHaveLength(1)
		} finally {
			workspace.destroy()
		}
	})

	it('repairs other paths while a customized script region stays reported', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			// The customization keeps the release proof so the projected manifest still
			// gates the distribution project: a customization that removed the gate
			// would block the verb at the planned-project boundary instead.
			const customized = buildAlignedManifest()
				.replaceAll(/\t\t"test:distribution": .*\n/gu, '')
				.replace(` && ${RELEASE_PROOF_COMMAND}`, ` && ${RELEASE_PROOF_COMMAND} && npm run verify`)
			workspace.write('target/package.json', customized)
			workspace.write('target/vite.config.ts', 'marker\n')
			const sink = createSink()

			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const outcome: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(outcome.audit.questions).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						field: 'scripts',
						blocking: false,
						message: expect.stringContaining('prepublishOnly'),
					}),
				]),
			)
			// The differing release-proof command stays byte-identical while the absent
			// distribution script appends and the other planned regions repair.
			const written = workspace.read('target/package.json') ?? ''
			expect(written).toContain(
				'"test:distribution": "vitest run --config vite.config.ts --no-cache --project distribution"',
			)
			expect(written).toContain(
				'"prepublishOnly": "npm run format:check && npm run lint:check && npm run check && npm run build && npm test && npm run test:distribution -- --mode release && npm run verify"',
			)
			expect(written).toContain('"vite": "^8.4.4"')
			expect(workspace.read('target/vite.config.ts')).not.toBe('marker\n')

			const audited = createSink()
			// A non-blocking question rides a complete result without drifting the exit,
			// so the standing scripts advisory reports inside a clean audit.
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...audited.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const reported: unknown = JSON.parse(audited.output[0] ?? '')
			expect(reported).toHaveProperty(
				'questions',
				expect.arrayContaining([expect.objectContaining({ field: 'scripts', blocking: false })]),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('admits wrapper-registered sheet projects and refuses an unregistered control', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', {
				src: ['core'],
				styles: true,
				extensions: [{ surface: 'styles', name: 'print' }],
			})
			workspace.write('target/package.json', buildAlignedManifest(blueprint))
			for (const face of ['styles', 'print']) {
				workspace.write(`target/src/${face}/index.scss`, '')
				workspace.write(`target/src/${face}/sheet.ts`, `import './index.scss'\n`)
			}
			workspace.write('target/vite.config.ts', 'marker\n')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const outcome: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(outcome.audit.questions.filter(({ field }) => field === 'projects')).toStrictEqual([])
			const root = workspace.read('target/vite.config.ts')
			for (const face of ['styles', 'print']) {
				expect(root).toContain(`'./configs/src/vite.${face}.config.ts'`)
				expect(root).not.toContain(`name: { label: 'src:${face}',`)
				expect(workspace.read(`target/configs/src/vite.${face}.config.ts`)).toContain(
					`sheetProject('src:${face}'`,
				)
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, {
					...blueprintToScripts(blueprint),
					control: 'vitest run --project src:absent',
				}),
			)
			workspace.write('target/vite.config.ts', 'control\n')
			const refused = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...refused.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--offline',
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal: unknown = JSON.parse(refused.output[0] ?? '')
			expect(refusal).toHaveProperty('error.code', 'TARGET')
			expect(refusal).toHaveProperty(
				'error.message',
				expect.stringContaining('does not register: src:absent.'),
			)
			expect(workspace.read('target/vite.config.ts')).toBe('control\n')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses repair when a manifest script names an unregistered project', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = {
				...blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
				test: 'vitest run "--project=missing"',
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			workspace.write('target/vite.config.ts', 'marker\n')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal: unknown = JSON.parse(sink.output[0] ?? '')
			expect(refusal).toHaveProperty('error.code', 'TARGET')
			expect(refusal).toHaveProperty('error.message', expect.stringContaining('missing'))
			expect(refusal).toHaveProperty('error.message', expect.stringContaining('Remove the script'))
			expect(refusal).toHaveProperty(
				'error.message',
				expect.not.stringContaining('Add the project to vite.config.ts'),
			)
			expect(workspace.read('target/vite.config.ts')).toBe('marker\n')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an unresolved quoted project expression before writing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = {
				...blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
				test: 'vitest run "--project=$ROGUE"',
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			workspace.write('target/vite.config.ts', 'marker\n')
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal: unknown = JSON.parse(sink.output[0] ?? '')
			expect(refusal).toHaveProperty('error.code', 'TARGET')
			expect(refusal).toHaveProperty(
				'error.message',
				expect.stringContaining('cannot be resolved statically'),
			)
			expect(workspace.read('target/vite.config.ts')).toBe('marker\n')

			const audited = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...audited.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(audited.output[0] ?? '')
			expect(audit.questions).toHaveLength(1)
			expect(audit.questions[0]?.message).toContain('cannot be resolved statically')
		} finally {
			workspace.destroy()
		}
	})

	it('gives a writing refusal only remedies that survive the verb', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = {
				...blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
				test: 'vitest --project missing',
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal: unknown = JSON.parse(sink.output[0] ?? '')
			expect(refusal).toHaveProperty('error.message', expect.stringContaining('configs group'))
			expect(refusal).toHaveProperty('error.message', expect.stringContaining('exclude configs'))
			expect(refusal).toHaveProperty(
				'error.message',
				expect.not.stringContaining('Add the project to vite.config.ts'),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('writes each planned path the target is missing, over a group of vendored files', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(workspace.read('target/AGENTS.md')).toContain('AGENTS.md')
			expect(sink.output.at(-1) ?? '').toContain('written')
		} finally {
			workspace.destroy()
		}
	})

	it('emits the write and the audit taken after it as one value', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(sink.output).toHaveLength(1)
			const result: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(result.written.length).toBeGreaterThan(0)
			expect(result.audit.findings.every((finding) => finding.drift === 'aligned')).toBe(true)
			expect(result.provenance).toStrictEqual({ versions: 'live' })
		} finally {
			workspace.destroy()
		}
	})

	it('leaves a repaired group clean on the second run, writing nothing the second time', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			for (const group of ARTIFACT_GROUPS) {
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--groups',
					group,
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				])
				const sink = createSink()
				const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--groups',
					group,
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				])
				expect(code).toBe(EXIT_CLEAN)
				const result: RepairResult = JSON.parse(sink.output[0] ?? '')
				expect(result.written).toStrictEqual([])
			}
		} finally {
			workspace.destroy()
		}
	})

	it('restores a vendored file the target lost, and reports it as written', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			workspace.remove('target/AGENTS.md')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			const result: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(result.written).toContain('AGENTS.md')
			expect(workspace.read('target/AGENTS.md')).toBe(ARTIFACT_TEMPLATES.docs.agents)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a stale content-owned file as replaced with its line delta', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			// The delta is derived from the planned bytes rather than written down, so
			// a wording change in the pointer moves the expectation with it.
			const consumer = 'A consumer line.\nA second consumer line.\n'
			const delta = ARTIFACT_TEMPLATES.docs.agents.split('\n').length - consumer.split('\n').length
			expect(delta).toBeGreaterThan(0)
			workspace.write('target/AGENTS.md', consumer)
			const sink = createSink()

			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--groups',
					'docs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			expect(sink.output).toContain(`AGENTS.md replaced (${String(delta)} lines added).`)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a missing content-owned file as created rather than replaced', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			workspace.remove('target/AGENTS.md')
			const sink = createSink()

			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--groups',
					'docs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_CLEAN)
			expect(sink.output.some((line) => line.includes('AGENTS.md replaced'))).toBe(false)
			expect(sink.output.at(-1) ?? '').toContain('written')
		} finally {
			workspace.destroy()
		}
	})

	it('repairs at its default selection and earns a clean exit, the canon claim included', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			const result: RepairResult = JSON.parse(sink.output[0] ?? '')
			// Every hydrated path but the manifest, which is claimed by birth and
			// therefore never rewritten.
			expect(result.written).toHaveLength(FLEET_ARTIFACT_COUNT - FLEET_BIRTH_COUNT + 1)
			expect(result.skipped).toStrictEqual(FLEET_BIRTH_PATHS)
			expect(result.audit.findings).toHaveLength(FLEET_ARTIFACT_COUNT)
			expect(result.audit.findings.every((finding) => finding.drift === 'aligned')).toBe(true)
			// The one path a plan claims inside the canon is restored like any other
			// vendored file, which is what keeps the catalog verb a file to rewrite.
			expect(workspace.read(`target/${CATALOG_AGENT_PATH}`)).toBe(`${CATALOG_AGENT_PATH}\n`)
		} finally {
			workspace.destroy()
		}
	})

	it('writes nothing when the blueprint the target describes is refused', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const refused = workspace.ensure('refused')
			workspace.write('refused/package.json', REFUSED_MANIFEST_TEXT)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				refused,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic.join('\n')).toContain('Sample')
			expect(readFileHex(refused, 'AGENTS.md')).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('repairs a canon file a consumer edited back to the bytes the host ships', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			workspace.write('target/AGENTS.md', 'A line a consumer added.\n')
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'repair',
				'--groups',
				'docs',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			const result: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(result.written).toStrictEqual(['AGENTS.md'])
			expect(workspace.read('target/AGENTS.md')).toBe(ARTIFACT_TEMPLATES.docs.agents)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a hand-edited skill pointer stale and restores the derived bytes', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			const path = '.agents/skills/orkestrel-harden/SKILL.md'
			const derived = renderSkillPointer(requireValue(SKILL_CANON_FILES[path]), 'orkestrel-harden')
			expect(workspace.read(`target/${path}`)).toBe(derived)
			workspace.write(`target/${path}`, '# Hand-edited pointer\n')
			const audited = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...audited.options }).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: Audit = JSON.parse(audited.output[0] ?? '')
			expect(
				audit.findings
					.filter((finding) => finding.drift !== 'aligned')
					.map((finding) => [finding.path, finding.drift]),
			).toStrictEqual([[path, 'stale']])
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(result.written).toStrictEqual([path])
			expect(workspace.read(`target/${path}`)).toBe(derived)
		} finally {
			workspace.destroy()
		}
	})

	it('plans and writes no skill pointer for a target that ships its own skill canon', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			workspace.write(`target/${SKILLS_CONFIG_PATH}`, '{}\n')
			// The skills fact registers its own project, so the target's chain reaches it.
			workspace.write(
				'target/package.json',
				buildAlignedManifest(createBlueprint('sample', { src: ['core'], skills: true })),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'repair',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: RepairResult = JSON.parse(sink.output[0] ?? '')
			expect(result.written).toContain(SKILLS_CONFIG_PATH)
			expect(
				result.audit.findings.filter(
					(finding) =>
						finding.path.startsWith('.agents/skills/') ||
						finding.path.startsWith('.claude/skills/'),
				),
			).toStrictEqual([])
			expect(workspace.has('target/.agents')).toBe(false)
			expect(workspace.has('target/.claude/skills')).toBe(false)
			// The control: the same fleet without the skills fact receives the pointer set.
			const control = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const plain = createFleet(control)
				await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
					'repair',
					'--from',
					plain.host,
					'--target',
					plain.target,
				])
				expect(control.has('target/.agents/skills/orkestrel-harden/SKILL.md')).toBe(true)
			} finally {
				control.destroy()
			}
		} finally {
			workspace.destroy()
		}
	})
})

describe('CLI overwrite', () => {
	it('lifts declared toolchain majors and reports the written ranges without changing peers', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: { status: 200, body: buildOrganization(FLEET_NAMES) },
			'/vitest': {
				status: 200,
				body: JSON.stringify({
					'dist-tags': { latest: '6.0.0' },
					versions: { '4.1.12': {}, '5.1.0': {}, '5.1.1': {}, '5.1.2': {}, '6.0.0': {} },
				}),
			},
		})
		const unreachable = await createUpstreamServer({})
		try {
			const fleet = createCatalogFleet(workspace)
			const manifest = buildAlignedManifest(undefined, undefined, {
				...TARGET_DEV_DEPENDENCIES,
				vitest: '^4.1.12',
				typescript: '^6.0.3',
				oxlint: '^1.90.0',
			})
			const parsed: unknown = JSON.parse(manifest)
			expect(isRecord(parsed)).toBe(true)
			if (!isRecord(parsed)) throw new Error('Expected a manifest record.')
			const peers = { vitest: '^4.1.12', typescript: '^6.0.3' }
			const original = JSON.stringify({ ...parsed, peerDependencies: peers }, undefined, '\t')
			workspace.write('target/package.json', original)
			createRepository(fleet.target)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--offline',
					'--dirty',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.lifts).toStrictEqual([
				{ name: 'typescript', from: '^6.0.3', to: '^7.1.2' },
				{ name: 'vitest', from: '^4.1.12', to: '^5.1.2' },
			])
			const written: unknown = JSON.parse(workspace.read('target/package.json') ?? '')
			expect(written).toMatchObject({
				devDependencies: { typescript: '^7.1.2', vitest: '^5.1.2', oxlint: '^1.90.0' },
				peerDependencies: peers,
			})
			workspace.write('target/package.json', original)
			const human = createSink()
			await new CLI(human.options).execute([
				'overwrite',
				'--offline',
				'--dirty',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(human.output).toContain(
				'Lifted "vitest" from "^4.1.12" to "^5.1.2". Run npm install to install it.',
			)
			workspace.write('target/package.json', original)
			const online = createSink()
			expect(
				await new CLI(buildCLIOptions(online, server.base)).execute([
					'overwrite',
					'--dirty',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const resolved: OverwriteResult = JSON.parse(online.output[0] ?? '')
			expect(resolved.releases).toContainEqual({
				name: 'vitest',
				range: '^5.1.2',
				lookup: 'found',
				latest: '5.1.2',
				major: 6,
			})
			expect(resolved.lifts).toContainEqual({ name: 'vitest', from: '^4.1.12', to: '^5.1.2' })
			expect(JSON.parse(workspace.read('target/package.json') ?? '')).toMatchObject({
				devDependencies: { vitest: '^5.1.2', typescript: '^7.1.2' },
				peerDependencies: peers,
			})
			workspace.write('target/package.json', original)
			const dark = createSink()
			expect(
				await new CLI(buildCLIOptions(dark, unreachable.base)).execute([
					'overwrite',
					'--dirty',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const stopped: OverwriteResult = JSON.parse(dark.output[0] ?? '')
			expect(stopped.note).toContain('did not complete')
			expect(stopped.lifts).toStrictEqual([])
			expect(JSON.parse(workspace.read('target/package.json') ?? '')).toMatchObject({
				devDependencies: { vitest: '^4.1.12', typescript: '^6.0.3' },
			})
			workspace.write('target/package.json', original)
			const repaired = createSink()
			const code = await new CLI(buildCLIOptions(repaired, server.base)).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(JSON.parse(workspace.read('target/package.json') ?? '')).toMatchObject({
				devDependencies: { vitest: '^4.1.12', typescript: '^6.0.3' },
				peerDependencies: peers,
			})
		} finally {
			await unreachable.destroy()
			await server.destroy()
			workspace.destroy()
		}
	})

	it('holds exact-baseline oxlint during online overwrite even when registry serves 1.97.0', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: { status: 200, body: buildOrganization(FLEET_NAMES) },
			'/oxlint': {
				status: 200,
				body: JSON.stringify({
					'dist-tags': { latest: '1.97.0' },
					versions: { '1.96.0': {}, '1.97.0': {} },
				}),
			},
		})
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, {
					...TARGET_DEV_DEPENDENCIES,
					oxlint: '^1.96.0',
				}),
			)
			createRepository(fleet.target)
			const online = createSink()
			expect(
				await new CLI(buildCLIOptions(online, server.base)).execute([
					'overwrite',
					'--dirty',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			expect(JSON.parse(workspace.read('target/package.json') ?? '')).toMatchObject({
				devDependencies: { oxlint: '1.96.0' },
			})
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	// Overwrite already re-declares the dependency ranges, so it declares a planned
	// dependency the manifest lacks beside them. Repair never edits a dependency
	// map, so it keeps the refusal the same manifest earns.
	it('declares a planned development dependency the manifest lacks and reports it, while repair still refuses', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const range = requireValue(TARGET_DEV_DEPENDENCIES.typescript)
			const manifest = buildAlignedManifest(
				undefined,
				undefined,
				omitDependencies(TARGET_DEV_DEPENDENCIES, ['typescript']),
			)
			workspace.write('target/package.json', manifest)
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)

			const refused = createSink()
			expect(
				await new CLI(refused.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(refused.output[0] ?? '')).toStrictEqual({
				error: {
					code: 'TARGET',
					message: `The manifest at ${fleet.target} does not declare a planned dependency: typescript. The configs and tests groups are blocked. Add this exact dependency line to dependencies or devDependencies in package.json: "typescript": "${range}", Add the dependency before selecting configs or tests, or exclude those groups from --groups.`,
				},
			})
			expect(workspace.read('target/package.json')).toBe(manifest)

			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.additions).toStrictEqual({
				runtime: [],
				development: [{ name: 'typescript', range }],
			})
			// The declaration and the range rewrite both answer for the manifest, which is one path.
			expect(result.written.filter((path) => path === 'package.json')).toStrictEqual([
				'package.json',
			])
			expect(result.note ?? '').toContain('the catalog reads upstream and --offline reads none')
			expect(result.audit.questions.filter(({ field }) => field === 'dependencies')).toStrictEqual(
				[],
			)
			const text = workspace.read('target/package.json') ?? ''
			expect(text).toContain(`\n\t\t"typescript": "${range}",\n`)
			const declared: unknown = JSON.parse(text)
			const development =
				isRecord(declared) && isRecord(declared.devDependencies) ? declared.devDependencies : {}
			// The declaration lands in the map the plan assigns it, at its key-order position.
			expect(Object.keys(development)).toStrictEqual(Object.keys(TARGET_DEV_DEPENDENCIES))
			expect(development.typescript).toBe(range)

			workspace.write('target/package.json', manifest)
			const human = createSink()
			await new CLI(human.options).execute([
				'overwrite',
				'--offline',
				'--dirty',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(human.output).toContain(
				`Declared "typescript": "${range}" in devDependencies. Run npm install to install it.`,
			)
			expect(workspace.read('target/package.json')).toContain(`"typescript": "${range}"`)
		} finally {
			workspace.destroy()
		}
	})

	// A manifest with no devDependencies map gets one from overwrite rather than
	// the hand-edit refusal, while repair keeps refusing the same manifest.
	it('creates the devDependencies map a manifest lacks after dependencies and declares the planned dependencies in it, while repair still refuses', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const dependencies = { '@orkestrel/emitter': '^0.0.5', vite: '~8.4.4' }
			const manifest = `${JSON.stringify(
				{
					name: '@orkestrel/sample',
					description: 'A sample workspace.',
					files: blueprintToEntries(createBlueprint('sample', { src: ['core'] })).files,
					exports: blueprintToEntries(createBlueprint('sample', { src: ['core'] })).exports,
					scripts: blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
					dependencies,
				},
				undefined,
				'\t',
			)}\n`
			const planned = omitDependencies(TARGET_DEV_DEPENDENCIES, Object.keys(dependencies))
			expect(Object.keys(planned)).toContain('typescript')
			workspace.write('target/package.json', manifest)
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)

			const refused = createSink()
			expect(
				await new CLI(refused.options).execute([
					'repair',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal: unknown = JSON.parse(refused.output[0] ?? '')
			const error = isRecord(refusal) && isRecord(refusal.error) ? refusal.error : {}
			expect(error.code).toBe('TARGET')
			expect(error.message).toContain(
				`The manifest at ${fleet.target} does not declare planned dependencies: `,
			)
			expect(error.message).toContain(
				`Add these exact dependency lines to dependencies or devDependencies in package.json: `,
			)
			expect(workspace.read('target/package.json')).toBe(manifest)

			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.additions.runtime).toStrictEqual([])
			expect(
				Object.fromEntries(result.additions.development.map(({ name, range }) => [name, range])),
			).toStrictEqual(planned)
			expect(result.written).toContain('package.json')
			expect(result.audit.questions.filter(({ field }) => field === 'dependencies')).toStrictEqual(
				[],
			)
			const text = workspace.read('target/package.json') ?? ''
			// The bytes through the dependencies map survive, and the created map follows it.
			const prefix = manifest.slice(0, manifest.lastIndexOf('\n}'))
			expect(text.startsWith(`${prefix},\n\t"devDependencies": {\n\t\t"`)).toBe(true)
			const declared: unknown = JSON.parse(text)
			expect(isRecord(declared) ? Object.keys(declared) : []).toStrictEqual([
				'name',
				'description',
				'files',
				'exports',
				'scripts',
				'dependencies',
				'devDependencies',
			])
			const development =
				isRecord(declared) && isRecord(declared.devDependencies) ? declared.devDependencies : {}
			expect(development).toStrictEqual(planned)
			expect(Object.keys(development)).toStrictEqual(Object.keys(planned).toSorted())

			workspace.write('target/package.json', manifest)
			const human = createSink()
			await new CLI(human.options).execute([
				'overwrite',
				'--offline',
				'--dirty',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			for (const [name, range] of Object.entries(planned)) {
				expect(human.output).toContain(
					`Declared ${JSON.stringify(name)}: ${JSON.stringify(range)} in devDependencies. Run npm install to install it.`,
				)
			}
		} finally {
			workspace.destroy()
		}
	})

	// The declaration runs whatever --groups selects, so a devDependencies map
	// overwrite cannot declare into refuses every selection before any write.
	it('refuses a devDependencies map holding a value that is not a version string before writing, under every group selection', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const malformed = buildAlignedManifest(undefined, undefined, {
				...omitDependencies(TARGET_DEV_DEPENDENCIES, ['typescript']),
				'legacy-plugin': { version: '1.0.0' },
			})
			const section = buildAlignedManifest(undefined, undefined, 'none')
			workspace.write('target/package.json', malformed)
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)
			const names = workspace.names('target').toSorted()
			const sources = workspace.names('target/src/core').toSorted()
			const outcomes: Array<readonly [number, unknown, unknown]> = []
			for (const [manifest, groups] of [
				[malformed, []],
				[malformed, ['--groups', 'docs']],
				[section, ['--groups', 'docs']],
			] as const) {
				workspace.write('target/package.json', manifest)
				const sink = createSink()
				const code = await new CLI(sink.options).execute([
					'overwrite',
					'--offline',
					'--dirty',
					...groups,
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				])
				const refusal: unknown = JSON.parse(sink.output[0] ?? '')
				const error = isRecord(refusal) && isRecord(refusal.error) ? refusal.error : {}
				outcomes.push([code, error.code, error.message])
				expect(workspace.read('target/package.json')).toBe(manifest)
				expect(workspace.names('target').toSorted()).toStrictEqual(names)
				expect(workspace.names('target/src/core').toSorted()).toStrictEqual(sources)
			}
			const entry = `The manifest at ${fleet.target} declares the devDependencies entry "legacy-plugin" as a value that is not a version string, so overwrite cannot declare the planned dependency typescript beside it. Replace it with a version range in package.json before running overwrite.`
			expect(outcomes).toStrictEqual([
				[EXIT_DRIFT, 'TARGET', entry],
				[EXIT_DRIFT, 'TARGET', entry],
				[
					EXIT_DRIFT,
					'TARGET',
					expect.stringContaining(
						`The manifest at ${fleet.target} declares devDependencies as a value that is not an object, so overwrite cannot declare the planned dependencies `,
					),
				],
			])
		} finally {
			workspace.destroy()
		}
	})

	it('writes every skill pointer file into a fresh target and sweeps the skill files the plan leaves out', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/.agents/skills/orkestrel-dispatch/references/launch.md', '# Launch\n')
			workspace.write('target/.agents/skills/orkestrel-harden/references/brief.md', '# Brief\n')
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'overwrite',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			// The empty registry fails the catalog half, and that note is what the code carries.
			expect(code).toBe(EXIT_DRIFT)
			expect(result.note ?? '').toContain('The catalog step did not complete')
			const written = result.written.filter(
				(path) => path.startsWith('.agents/skills/') || path.startsWith('.claude/skills/'),
			)
			expect(written).toHaveLength(42)
			expect(written.toSorted()).toStrictEqual(Object.keys(SKILL_CANON_FILES).toSorted())
			expect(result.removed.toSorted()).toStrictEqual([
				'.agents/skills/orkestrel-dispatch/references/launch.md',
				'.agents/skills/orkestrel-harden/references/brief.md',
			])
			for (const name of TARGET_SKILL_NAMES) {
				const path = `.agents/skills/${name}/SKILL.md`
				expect(workspace.read(`target/${path}`)).toBe(
					renderSkillPointer(requireValue(SKILL_CANON_FILES[path]), name),
				)
				for (const copied of [
					`.agents/skills/${name}/agents/openai.yaml`,
					`.claude/skills/${name}/SKILL.md`,
				]) {
					expect(workspace.read(`target/${copied}`)).toBe(SKILL_CANON_FILES[copied])
				}
			}
			expect(
				result.audit.findings
					.filter((finding) => written.includes(finding.path))
					.every((finding) => finding.drift === 'aligned'),
			).toBe(true)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	// The scaffold checkout is the source the vendored host is staged from, so a
	// write from that host into it would replace the canon with the floor copy.
	it('refuses repair and overwrite on the scaffold package before either writes or deletes, while audit still reads it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const manifest = ALIGNED_MANIFEST_TEXT.replace(
				'"name": "@orkestrel/sample"',
				'"name": "@orkestrel/scaffold"',
			)
			expect(manifest).toContain('"name": "@orkestrel/scaffold"')
			workspace.write('target/package.json', manifest)
			workspace.write('target/.agents/skills/orkestrel-dispatch/SKILL.md', '# Dispatch\n')
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)
			const before = workspace.names('target').toSorted()
			const outcomes: Array<readonly [number, unknown, unknown]> = []
			for (const verb of ['overwrite', 'repair']) {
				const sink = createSink()
				const code = await new CLI(sink.options).execute([
					verb,
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				])
				const refusal: unknown = JSON.parse(sink.output[0] ?? '')
				const error = isRecord(refusal) && isRecord(refusal.error) ? refusal.error : {}
				outcomes.push([code, error.code, error.message])
			}
			const message = `The target at ${fleet.target} is the @orkestrel/scaffold package, whose canon the vendored host is staged from. Run repair and overwrite against a workspace that consumes it.`
			expect(outcomes).toStrictEqual([
				[EXIT_DRIFT, 'TARGET', message],
				[EXIT_DRIFT, 'TARGET', message],
			])
			expect(workspace.read('target/.agents/skills/orkestrel-dispatch/SKILL.md')).toBe(
				'# Dispatch\n',
			)
			expect(workspace.names('target').toSorted()).toStrictEqual(before)
			const audited = createSink()
			expect(
				await new CLI(audited.options).execute([
					'audit',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const audit: unknown = JSON.parse(audited.output[0] ?? '')
			expect(isRecord(audit) && Array.isArray(audit.findings) && audit.findings.length > 0).toBe(
				true,
			)
			expect(audit).not.toHaveProperty('error')
		} finally {
			workspace.destroy()
		}
	})

	// A root browser setup proof plans `setup:browser`, its direct script, and a
	// chain step. A manifest whose `test` chain holds generated steps only is the
	// chain an earlier birth left, so overwrite lands the script and the step itself
	// rather than refusing the configs group over bytes its own plan generates.
	it('writes the browser setup script and chain step a generated test chain predates', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const blueprint = createBlueprint('sample', { src: ['core'], setup: ['browser'] })
			const planned = blueprintToScripts(blueprint)
			const predecessor = blueprintToScripts(createBlueprint('sample', { src: ['core'] }))
			expect(predecessor).not.toHaveProperty('test:setup:browser')
			workspace.write('target/tests/setupBrowser.test.ts', 'export {}\n')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(blueprint, undefined, undefined, predecessor),
			)
			createRepository(fleet.target)
			trackFiles(fleet.target)

			const before = createSink()
			expect(
				await new CLI(before.options).execute([
					'audit',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const advised: AuditResult = JSON.parse(before.output[0] ?? '')
			const project = advised.questions.find((question) => question.field === 'projects')
			// The write closes the gap, so the remedy names it and asks for no hand edit.
			expect(project?.message).not.toContain('declare it and invoke it')
			expect(project?.message).toContain(
				'The test chain runs generated steps only, so repair and overwrite write the planned chain and every missing direct script.',
			)

			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--offline',
					'--dirty',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			// The offline catalog note is what the code carries; nothing refused.
			expect(result.note ?? '').toContain('the catalog reads upstream and --offline reads none')
			expect(result.written).toContain('vite.config.ts')
			expect(result.audit.questions).toStrictEqual([])
			expect(workspace.read('target/vite.config.ts')).toContain("label: 'setup:browser'")
			const manifest: unknown = JSON.parse(requireValue(workspace.read('target/package.json')))
			const scripts = isRecord(manifest) && isRecord(manifest.scripts) ? manifest.scripts : {}
			expect(scripts['test:setup:browser']).toBe(planned['test:setup:browser'])
			expect(scripts.test).toBe(planned.test)
			expect(scripts.test).toContain('--project setup:browser')

			const after = createSink()
			expect(
				await new CLI(after.options).execute([
					'audit',
					'--offline',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
		} finally {
			workspace.destroy()
		}
	})

	it('keeps a publishing test chain when an application is added', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const grown = createBlueprint('sample', { src: ['core'], app: ['core'] })
			const born = blueprintToScripts(createBlueprint('sample', { src: ['core'] }))
			expect(born).not.toHaveProperty('test:app')
			expect(blueprintToScripts(grown).test).toBe(born.test)
			workspace.ensure('target/app/core')
			workspace.write(
				'target/package.json',
				buildAlignedManifest(grown, undefined, undefined, born),
			)
			const before = requireValue(workspace.read('target/package.json'))

			const sink = createSink()
			const exit = await new CLI(sink.options).execute([
				'repair',
				'--offline',
				'--groups',
				'tests',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const result: unknown = JSON.parse(sink.output[0] ?? '')
			expect(result).not.toHaveProperty('error')
			expect(exit).toBe(EXIT_CLEAN)
			const manifest: unknown = JSON.parse(requireValue(workspace.read('target/package.json')))
			const scripts = isRecord(manifest) && isRecord(manifest.scripts) ? manifest.scripts : {}
			expect(scripts.test).toBe(born.test)
			expect(scripts).not.toHaveProperty('test:app')
			// The direct app script still lands, so the region wrote rather than refused.
			expect(scripts['test:app:core']).toBe(blueprintToScripts(grown)['test:app:core'])
			expect(workspace.read('target/package.json')).not.toBe(before)
		} finally {
			workspace.destroy()
		}
	})

	it('reports replacements, creations, and file deletions as distinct outcomes', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		try {
			const fleet = createCatalogFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			const previous = '# Custom configuration\n'.repeat(500)
			workspace.write('target/vite.config.ts', previous)
			workspace.remove('target/.oxlintrc.json')
			workspace.write('target/.cursor/rules/stray.md', '# Stray\n')
			createRepository(fleet.target)
			trackFiles(fleet.target)

			const sink = createSink()
			await new CLI(buildCLIOptions(sink, server.base)).execute([
				'overwrite',
				'--dirty',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])

			const current = requireValue(workspace.read('target/vite.config.ts'))
			const removed = previous.split('\n').length - current.split('\n').length
			expect(sink.output.some((line) => line.includes('.oxlintrc.json replaced'))).toBe(false)
			expect(workspace.read('target/.oxlintrc.json')).toBe('.oxlintrc.json\n')
			expect(sink.output.some((line) => line.includes('1 removed in'))).toBe(true)
			expect(readFileHex(fleet.target, '.cursor/rules/stray.md')).toBeUndefined()
			expect(sink.output).toContain(`vite.config.ts replaced (${String(removed)} lines removed).`)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('scopes a custom-project refusal to overwrite selections', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const scripts = {
				...blueprintToScripts(createBlueprint('sample', { src: ['core'] })),
				test: 'vitest run "--project=missing"',
			}
			workspace.write(
				'target/package.json',
				buildAlignedManifest(undefined, undefined, undefined, scripts),
			)
			const sink = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
					'overwrite',
					'--dirty',
					'--groups',
					'configs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const refusal: unknown = JSON.parse(sink.output[0] ?? '')
			expect(refusal).toHaveProperty('error.code', 'TARGET')
			expect(refusal).toHaveProperty('error.message', expect.stringContaining('missing'))
			expect(refusal).toHaveProperty('error.message', expect.stringContaining('Remove the script'))
			expect(refusal).toHaveProperty(
				'error.message',
				expect.not.stringContaining('Add the project to vite.config.ts'),
			)

			createRepository(fleet.target)
			trackFiles(fleet.target)
			const selected = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...selected.options }).execute([
					'overwrite',
					'--dirty',
					'--offline',
					'--groups',
					'docs',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			expect(JSON.parse(selected.output[0] ?? '')).toMatchObject({
				target: fleet.target,
				written: expect.arrayContaining(['AGENTS.md']),
				note: expect.stringContaining('catalog'),
			})
		} finally {
			workspace.destroy()
		}
	})

	it('deletes tracked unplanned scripts without deleting untracked files', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.1.0') },
			[FLEET_UPSTREAM_PATHS.mirrors.guide]: {
				status: 200,
				body: '# Guide\n',
				type: 'text/plain',
			},
		})
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('fresh')
			const created = createSink()
			expect(
				await new CLI(buildCLIOptions(created, server.base)).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('fresh/scripts/docs.ts', 'docs\n')
			workspace.write('fresh/scripts/custom.ts', 'custom\n')
			createRepository(target)
			trackFiles(target)

			const overwritten = createSink()
			expect(
				await new CLI(buildCLIOptions(overwritten, server.base)).execute([
					'overwrite',
					'--dirty',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			const result: OverwriteResult = JSON.parse(overwritten.output[0] ?? '')
			expect(result.removed.toSorted()).toStrictEqual(['scripts/custom.ts', 'scripts/docs.ts'])
			expect(workspace.read('fresh/scripts/custom.ts')).toBeUndefined()
			expect(workspace.read('fresh/scripts/docs.ts')).toBeUndefined()
			expect(result.provenance).toStrictEqual({ versions: 'live', guides: 'live' })

			const controlTarget = workspace.ensure('control')
			const controlCreated = createSink()
			expect(
				await new CLI(buildCLIOptions(controlCreated, server.base)).execute([
					'new',
					'control',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					controlTarget,
				]),
			).toBe(EXIT_CLEAN)
			workspace.write('control/.cursor/rules/untracked.md', '# Untracked\n')
			createRepository(controlTarget)
			const controlled = createSink()
			expect(
				await new CLI(buildCLIOptions(controlled, server.base)).execute([
					'overwrite',
					'--dirty',
					'--from',
					host,
					'--target',
					controlTarget,
					'--json',
				]),
			).toBe(EXIT_DRIFT)
			const control: OverwriteResult = JSON.parse(controlled.output[0] ?? '')
			expect(control.removed).not.toContain('.cursor/rules/untracked.md')
			expect(workspace.read('control/.cursor/rules/untracked.md')).toBe('# Untracked\n')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('refuses a target git cannot recover, because deletion has no other undo', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'overwrite',
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic[0] ?? '').toContain('git')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a tree carrying uncommitted work, and names the waiver that clears it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			createRepository(fleet.target)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'overwrite',
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic[0] ?? '').toContain('--dirty')
			expect(sink.diagnostic[0] ?? '').toContain('uncommitted')
		} finally {
			workspace.destroy()
		}
	})

	it('reports the refusal as one machine-readable value under --json', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			createRepository(fleet.target)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'overwrite',
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic).toStrictEqual([])
			expect(JSON.parse(sink.output[0] ?? '')).toHaveProperty('error.code', 'TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('keeps a refusal it can name out of the uncoded code', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createFleet(workspace)
			const sink = createSink()
			await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'overwrite',
				'--target',
				fleet.target,
				'--json',
			])
			expect(sink.output[0] ?? '').not.toContain(FAILED_CODE)
		} finally {
			workspace.destroy()
		}
	})

	// The destructive verb, driven end to end through both of its halves against a
	// target an earlier release left behind: the pointer drifted, the copies
	// scaffold once vendored still beside it, and a registration the maintainer
	// keeps out of git. One run repairs and sweeps, and the exit code it earns is
	// the fleet visit's success condition. The tree is committed rather than
	// waived, so the ignored file's survival is the dirty set's own answer.
	it('repairs the pointer and sweeps every tracked canon leftover in one run', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
			[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.1.0') },
			[FLEET_UPSTREAM_PATHS.packages.scaffold]: {
				status: 200,
				body: buildPackument('0.0.31'),
			},
			[FLEET_UPSTREAM_PATHS.mirrors.emitter]: {
				status: 200,
				body: '# Emitter\n',
				type: 'text/plain',
			},
			[FLEET_UPSTREAM_PATHS.mirrors.guide]: { status: 200, body: '# Guide\n', type: 'text/plain' },
			[FLEET_UPSTREAM_PATHS.mirrors.scaffold]: {
				status: 200,
				body: '# Scaffold\n',
				type: 'text/plain',
			},
		})
		try {
			const fleet = createCatalogFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			const pointer = requireValue(workspace.read('target/AGENTS.md'))
			workspace.write('target/AGENTS.md', '# The pointer an earlier release wrote\n')
			workspace.write('target/.claude/rules/names.md', '# Superseded rule\n')
			workspace.write('target/.claude/agents/planner.md', '# Superseded role\n')
			workspace.write('target/.cursor/rules/stray.md', '# A rule nobody planned\n')
			workspace.write('target/NOTES.md', '# Notes a consumer keeps\n')
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'overwrite',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.note).toBe(undefined)
			expect(result.removed.toSorted()).toStrictEqual([
				'.claude/agents/planner.md',
				'.claude/rules/names.md',
				'.cursor/rules/stray.md',
			])
			expect(readFileHex(fleet.target, '.cursor/rules/stray.md')).toBeUndefined()
			// The pointer sits at a canon path too, and the same run that deleted its
			// neighbours restored it instead, because the plan claims it.
			expect(result.written).toContain('AGENTS.md')
			expect(result.removed).not.toContain('AGENTS.md')
			expect(workspace.read('target/AGENTS.md')).toBe(pointer)
			// The controls, drawn from outside the population the deletion covers: a
			// tracked root file the plan does not own, and the catalog file the plan
			// claims inside the swept canon directory, whose own prose survives the run
			// that rewrites its table.
			expect(workspace.read('target/NOTES.md')).toContain('Notes a consumer keeps')
			const agent = requireValue(workspace.read(`target/${CATALOG_AGENT_PATH}`))
			expect(agent).toContain('Prose a consumer wrote above the table.')
			expect(agent).toContain('Prose a consumer wrote below the table.')
			expect(agent).toContain('| `@orkestrel/guide`')
			expect(result.audit.findings.every((finding) => finding.drift === 'aligned')).toBe(true)
			// The visit's success condition, taken by a second run rather than by the
			// first run's own report.
			const terminal = createSink()
			expect(
				await new CLI(buildCLIOptions(terminal, server.base)).execute([
					'audit',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	// The maintainer's seam. A target that ignores a canon path and writes its own
	// copy there keeps it through every visit: the deletion draws on what git
	// tracks, and the dirty refusal reads a status that omits an ignored file. The
	// cost is stated here rather than assumed — the copy stays a foreign finding,
	// because membership is a path and git has never seen this one.
	it('leaves a git-ignored registration outside the dirty refusal and outside the deletion', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createCatalogFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			workspace.write('target/.gitignore', '.mcp.json\n')
			workspace.write('target/.mcp.json', '{ "mcpServers": {} }\n')
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)
			const sink = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...sink.options }).execute([
				'overwrite',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			// The run was not refused. A dirty refusal reports an error envelope and
			// writes nothing, so the audit this result carries is the proof it ran.
			expect(sink.output[0] ?? '').not.toContain('"error"')
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			// The exit this offline run earns, read rather than discarded: the catalog
			// half is refused offline and reported as a note, and that refusal is what
			// the code carries.
			expect(code).toBe(EXIT_DRIFT)
			expect(result.note ?? '').toContain('the catalog reads upstream and --offline reads none')
			expect(result.removed).toStrictEqual([])
			expect(workspace.read('target/.mcp.json')).toBe('{ "mcpServers": {} }\n')
			expect(
				result.audit.findings
					.filter((finding) => finding.drift === 'foreign')
					.map((finding) => finding.path),
			).toStrictEqual(['.mcp.json'])
		} finally {
			workspace.destroy()
		}
	})

	// The untracked half of the same law. Git is the recovery mechanism, so a copy
	// git has never seen is never deleted — and an unignored one is uncommitted
	// work, which the verb refuses whole until the waiver clears it.
	it('refuses an untracked canon leftover as uncommitted work and leaves it standing under the waiver', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const fleet = createCatalogFleet(workspace)
			await new CLI({ ...REGISTRY_OPTIONS, ...createSink().options }).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			createRepository(fleet.target)
			trackFiles(fleet.target)
			commitFiles(fleet.target)
			workspace.write('target/.claude/rules/names.md', '# Superseded rule\n')
			const refused = createSink()
			expect(
				await new CLI({ ...REGISTRY_OPTIONS, ...refused.options }).execute([
					'overwrite',
					'--from',
					fleet.host,
					'--target',
					fleet.target,
				]),
			).toBe(EXIT_DRIFT)
			expect(refused.diagnostic[0] ?? '').toContain('uncommitted')
			expect(workspace.read('target/.claude/rules/names.md')).toBe('# Superseded rule\n')

			const waived = createSink()
			const code = await new CLI({ ...REGISTRY_OPTIONS, ...waived.options }).execute([
				'overwrite',
				'--dirty',
				'--offline',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const result: OverwriteResult = JSON.parse(waived.output[0] ?? '')
			// The waiver clears the refusal without clearing the exit: the catalog half
			// is still refused offline, so the code separates a run that proceeded from
			// the `EXIT_DRIFT` the refused run above earned.
			expect(code).toBe(EXIT_DRIFT)
			expect(result.note ?? '').toContain('the catalog reads upstream and --offline reads none')
			expect(result.removed).toStrictEqual([])
			expect(workspace.read('target/.claude/rules/names.md')).toBe('# Superseded rule\n')
			expect(
				result.audit.findings
					.filter((finding) => finding.drift === 'foreign')
					.map((finding) => finding.path),
			).toStrictEqual(['.claude/rules/names.md'])
		} finally {
			workspace.destroy()
		}
	})

	it('rewrites each declared range to the release the registry it was given names', async () => {
		// The rows carrying ranges this repository itself declares move on a fleet
		// bump. The registry here is a fixture, and a rewrite only needs the published
		// release to be greater than the declared one, so each row is served a
		// version above every pin and compared against the declaration that owns it.
		// A literal on either side turns an ordinary version bump into a red gate.
		const published = '9.9.9'
		const pinnedProbe = BASE_DEV_DEPENDENCIES['@orkestrel/probe']
		const pinnedScaffold = BASE_DEV_DEPENDENCIES['@orkestrel/scaffold']
		const pinnedTest = BASE_DEV_DEPENDENCIES['@orkestrel/test']
		if (pinnedProbe === undefined || pinnedScaffold === undefined || pinnedTest === undefined) {
			throw new Error('The base development dependencies carry no probe, scaffold, or test pin')
		}
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
			[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.1.0') },
			[FLEET_UPSTREAM_PATHS.packages.probe]: { status: 200, body: buildPackument(published) },
			[FLEET_UPSTREAM_PATHS.packages.scaffold]: {
				status: 200,
				body: buildPackument(published),
			},
			[FLEET_UPSTREAM_PATHS.mirrors.emitter]: {
				status: 200,
				body: '# Emitter\n',
				type: 'text/plain',
			},
			[FLEET_UPSTREAM_PATHS.mirrors.guide]: { status: 200, body: '# Guide\n', type: 'text/plain' },
			[FLEET_UPSTREAM_PATHS.mirrors.probe]: { status: 200, body: '# Probe\n', type: 'text/plain' },
			[FLEET_UPSTREAM_PATHS.mirrors.scaffold]: {
				status: 200,
				body: '# Scaffold\n',
				type: 'text/plain',
			},
			[FLEET_UPSTREAM_PATHS.packages.test]: { status: 200, body: buildPackument(published) },
			[FLEET_UPSTREAM_PATHS.mirrors.test]: { status: 200, body: '# Test\n', type: 'text/plain' },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			createRepository(fleet.target)
			trackFiles(fleet.target)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'overwrite',
				'--dirty',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.releases).toContainEqual({
				name: '@orkestrel/emitter',
				range: '^0.0.5',
				lookup: 'found',
				latest: '0.0.6',
				major: 0,
			})
			expect(result.releases).toContainEqual({
				name: '@orkestrel/guide',
				range: '^0.0.9',
				lookup: 'found',
				latest: '0.1.0',
				major: 0,
			})
			expect(result.releases).toContainEqual({
				name: '@orkestrel/probe',
				range: pinnedProbe,
				lookup: 'found',
				latest: published,
				major: 9,
			})
			expect(result.releases).toContainEqual({
				name: '@orkestrel/scaffold',
				range: pinnedScaffold,
				lookup: 'found',
				latest: published,
				major: 9,
			})
			expect(result.releases).toContainEqual({
				name: '@orkestrel/test',
				range: pinnedTest,
				lookup: 'found',
				latest: published,
				major: 9,
			})
			expect(result.releases).toContainEqual({
				name: 'vite',
				range: '~8.2.0',
				lookup: 'found',
				latest: '8.4.4',
				major: 8,
			})
			const manifest = workspace.read('target/package.json')
			expect(manifest).toContain('"@orkestrel/emitter": "^0.0.6"')
			expect(manifest).toContain('"@orkestrel/guide": "^0.1.0"')
			expect(manifest).toContain(`"@orkestrel/scaffold": "^${published}"`)
			// Nothing else in the manifest moved, which is the whole promise of
			// rewriting a range in place rather than re-serializing the file.
			expect(manifest).toContain('"vite": "^8.4.4"')
			expect(manifest).toContain('"description": "A sample workspace."')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('persists the offline half and reports the online step it could not complete', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		try {
			const fleet = createCatalogFleet(workspace)
			createRepository(fleet.target)
			trackFiles(fleet.target)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'overwrite',
				'--dirty',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.note ?? '').toContain('The catalog step did not complete')
			expect(result.membership).toBeUndefined()
			expect(result).not.toHaveProperty('entries')
			expect(result).not.toHaveProperty('dropped')
			// The destructive half is the one that already ran, so what it wrote
			// stays written even though the run ends non-zero.
			expect(workspace.read('target/AGENTS.md')).toBe(ARTIFACT_TEMPLATES.docs.agents)
			expect(result.releases.every((release) => release.lookup === 'missing')).toBe(true)
			expect(result.releases.map((release) => release.name)).toContain('vite')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('keeps the floor ranges when one release read does not complete', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			'/vite': { status: 503, body: '{"error":"Unavailable"}' },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			createRepository(fleet.target)
			trackFiles(fleet.target)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'overwrite',
				'--dirty',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.note ?? '').toContain('The versions step used the distributed floor')
			expect(result.provenance).toStrictEqual({ versions: 'floor', guides: 'live' })
			expect(
				requireValue(result.membership).releases.every((release) =>
					release.name.startsWith('@orkestrel/'),
				),
			).toBe(true)
			expect(requireValue(result.membership).releases).toContainEqual({
				name: '@orkestrel/emitter',
				range: '^0.0.5',
				lookup: 'found',
				latest: '0.0.5',
			})
			expect(result.releases).toContainEqual({
				name: 'vite',
				range: '~8.2.0',
				lookup: 'failed',
				note: 'HTTP 503',
			})
			expect(workspace.read('target/package.json')).toContain('"vite": "~8.2.0"')
			expect(workspace.read('target/AGENTS.md')).toBe(ARTIFACT_TEMPLATES.docs.agents)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})
})

describe('CLI wrappers an environment leaves behind', { timeout: 60_000 }, () => {
	it('removes the wrappers of a removed environment and prunes their directory', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			removeEnvironment(workspace, 'app', /(^|:)app(:|$)/u)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--groups',
					'configs',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.removed.toSorted()).toEqual(APP_SERVER_WRAPPERS)
			expect(workspace.has('fixture/configs/app')).toBe(false)
			expect(result.note).toContain('The catalog step did not complete')
			expect(result.audit.findings.filter(({ drift }) => drift === 'foreign')).toEqual([])
			// A repeat finds nothing left to take and no planned configuration to rewrite.
			const repeat = createSink()
			expect(
				await new CLI(repeat.options).execute([
					'overwrite',
					'--groups',
					'configs',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			const repeated: OverwriteResult = JSON.parse(repeat.output[0] ?? '')
			expect(repeated.removed).toEqual([])
			expect(result.written).toContain('tsconfig.json')
			expect(result.written).toContain('vite.config.ts')
			expect(repeated.written).not.toContain('tsconfig.json')
			expect(repeated.written).not.toContain('vite.config.ts')
		} finally {
			workspace.destroy()
		}
	})

	it('reports the leftovers as foreign in the audit, and repair leaves them standing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			removeEnvironment(workspace, 'app', /(^|:)app(:|$)/u)
			const sink = createSink()
			expect(await new CLI(sink.options).execute(['audit', '--groups', 'configs', ...args])).toBe(
				EXIT_DRIFT,
			)
			const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
			const foreign = audit.findings.filter(({ drift }) => drift === 'foreign')
			expect(foreign.map(({ path }) => path).toSorted()).toEqual(APP_SERVER_WRAPPERS)
			expect(foreign.map(({ group }) => group)).toEqual(['configs', 'configs', 'configs'])
			// After repair restores every planned path, the leftovers alone hold the exit at drift.
			const repair = createSink()
			expect(
				await new CLI(repair.options).execute(['repair', '--groups', 'configs', ...args]),
			).toBe(EXIT_DRIFT)
			const repaired: RepairResult = JSON.parse(repair.output[0] ?? '')
			expect(repaired.removed).toEqual([])
			expect(
				repaired.audit.findings
					.filter(({ drift }) => drift !== 'aligned')
					.map(({ path }) => path)
					.toSorted(),
			).toEqual(APP_SERVER_WRAPPERS)
			for (const path of APP_SERVER_WRAPPERS) {
				expect(workspace.has(`fixture/${path}`)).toBe(true)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('leaves an authored neighbor untouched and its directory standing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			const authored = 'export default { mode: "demo" }\n'
			workspace.write('fixture/configs/app/vite.demo.config.ts', authored)
			removeEnvironment(workspace, 'app', /(^|:)app(:|$)/u)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--groups',
					'configs',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.removed.toSorted()).toEqual(APP_SERVER_WRAPPERS)
			expect(workspace.read('fixture/configs/app/vite.demo.config.ts')).toBe(authored)
			expect(result.audit.findings.map(({ path }) => path)).not.toContain(
				'configs/app/vite.demo.config.ts',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('keeps the wrappers the plan claims', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--groups',
					'configs',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.removed).toEqual([])
			expect(
				result.audit.findings
					.filter(({ path }) => path.startsWith('configs/app/'))
					.map(({ path, drift }) => ({ path, drift })),
			).toEqual(
				['tsconfig.core.json', 'vite.server.config.ts', 'tsconfig.server.json'].map((name) => ({
					path: `configs/app/${name}`,
					drift: 'aligned',
				})),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('reports no leftover outside the selected groups', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			removeEnvironment(workspace, 'app', /(^|:)app(:|$)/u)
			const scoped = createSink()
			expect(await new CLI(scoped.options).execute(['audit', '--groups', 'tests', ...args])).toBe(
				EXIT_CLEAN,
			)
			const audit: AuditResult = JSON.parse(scoped.output[0] ?? '')
			expect(audit.findings.map(({ group }) => group)).toContain('tests')
			expect(
				audit.findings.map(({ path }) => path).filter((path) => path.startsWith('configs/')),
			).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('skips an untracked wrapper and keeps reporting it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			const untracked = 'configs/app/vite.server.config.ts'
			const bytes = requireValue(workspace.read(`fixture/${untracked}`))
			workspace.remove(`fixture/${untracked}`)
			removeEnvironment(workspace, 'app', /(^|:)app(:|$)/u)
			workspace.write(`fixture/${untracked}`, bytes)
			const sink = createSink()
			expect(await new CLI(sink.options).execute(['overwrite', '--dirty', ...args])).toBe(
				EXIT_DRIFT,
			)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			// The tracked siblings leaving in the same run prove the run reached the population.
			expect(result.removed.filter((path) => path.startsWith('configs/app/')).toSorted()).toEqual([
				'configs/app/tsconfig.core.json',
				'configs/app/tsconfig.server.json',
			])
			expect(workspace.read(`fixture/${untracked}`)).toBe(bytes)
			expect(
				result.audit.findings
					.filter(({ path }) => path.startsWith('configs/app/'))
					.map(({ path, drift }) => ({ path, drift })),
			).toEqual([{ path: untracked, drift: 'foreign' }])
		} finally {
			workspace.destroy()
		}
	})

	it('covers a browser face on the axis it left and keeps the axis it holds', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,browser', '--app', 'core,browser', '--extend', 'browser:vue'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			removeEnvironment(
				workspace,
				'app/vue',
				/^((check|test|build):app:vue|dev:vue|test:journey:vue)$/u,
			)
			const sink = createSink()
			expect(await new CLI(sink.options).execute(['audit', '--groups', 'configs', ...args])).toBe(
				EXIT_DRIFT,
			)
			const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(
				audit.findings
					.filter(({ drift }) => drift === 'foreign')
					.map(({ path }) => path)
					.toSorted(),
			).toEqual(['configs/app/tsconfig.vue.json', 'configs/app/vite.vue.config.ts'])
			expect(
				audit.findings
					.filter(({ path }) => path.startsWith('configs/src/') && path.includes('.vue.'))
					.map(({ path, drift }) => ({ path, drift })),
			).toEqual([
				{ path: 'configs/src/vite.vue.config.ts', drift: 'aligned' },
				{ path: 'configs/src/tsconfig.vue.json', drift: 'aligned' },
			])
		} finally {
			workspace.destroy()
		}
	})

	it('leaves a named styles wrapper standing without a finding as the stated limit', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core', '--styles', '--extend', 'styles:print'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			const wrappers = ['configs/src/tsconfig.print.json', 'configs/src/vite.print.config.ts']
			// The control: the same paths are planned findings while the face is present.
			const present = createSink()
			expect(
				await new CLI(present.options).execute(['audit', '--groups', 'configs', ...args]),
			).toBe(EXIT_CLEAN)
			const planned: AuditResult = JSON.parse(present.output[0] ?? '')
			expect(planned.findings.map(({ path }) => path)).toEqual(expect.arrayContaining(wrappers))
			removeEnvironment(workspace, 'src/print', /:src:print$/u)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--groups',
					'configs',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.removed).toEqual([])
			for (const path of wrappers) {
				expect(workspace.has(`fixture/${path}`)).toBe(true)
				expect(result.audit.findings.map((finding) => finding.path)).not.toContain(path)
			}
		} finally {
			workspace.destroy()
		}
	})

	it('removes a committed journey variant list that git can still return', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { target, args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core', '--app', 'browser'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			const wrapper = 'configs/app/vite.journey.config.ts'
			workspace.write(`fixture/${wrapper}`, '// adopter variants\n')
			removeEnvironment(
				workspace,
				'app/browser',
				/(^|:)app(:|$)|^dev$|^journey$|^capture$|^test:journey$/u,
			)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute(['overwrite', '--groups', 'configs', ...args]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.removed).toContain(wrapper)
			expect(workspace.has(`fixture/${wrapper}`)).toBe(false)
			expect(readCommitted(target, wrapper)).toBe('// adopter variants\n')
		} finally {
			workspace.destroy()
		}
	})

	it('loses an uncommitted edit to a tracked wrapper under the dirty waiver, and refuses without it', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			removeEnvironment(workspace, 'app', /(^|:)app(:|$)/u)
			const edited = 'configs/app/tsconfig.core.json'
			workspace.write(`fixture/${edited}`, '{ "edited": true }\n')
			const refused = createSink()
			expect(
				await new CLI(refused.options).execute(['overwrite', '--groups', 'configs', ...args]),
			).toBe(EXIT_DRIFT)
			const envelope: ErrorEnvelope = JSON.parse(refused.output[0] ?? '')
			expect(envelope.error.message).toContain('uncommitted change')
			expect(workspace.read(`fixture/${edited}`)).toBe('{ "edited": true }\n')
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--groups',
					'configs',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			const result: OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.removed).toContain(edited)
			expect(workspace.has(`fixture/${edited}`)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('removes nothing when the last environment leaves, because no plan compiles', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--app', 'browser'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			const wrapper = 'configs/app/vite.journey.config.ts'
			workspace.write(`fixture/${wrapper}`, '// adopter variants\n')
			removeEnvironment(
				workspace,
				'app/browser',
				/(^|:)app(:|$)|^dev$|^journey$|^capture$|^test:journey$/u,
			)
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute(['overwrite', '--groups', 'configs', ...args]),
			).toBe(EXIT_DRIFT)
			const blocked: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(blocked.findings).toEqual([])
			expect(blocked.questions.filter(({ blocking }) => blocking)).toMatchObject([
				{ field: 'src', message: 'A workspace declares at least one environment on src or app.' },
			])
			expect(workspace.read(`fixture/${wrapper}`)).toBe('// adopter variants\n')
		} finally {
			workspace.destroy()
		}
	})

	it('blocks the configs group while a script still names the removed project', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server', '--app', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			removeEnvironment(workspace, 'app', /^(?!test:app:server$)(.*:)?app(:.*)?$/u)
			const configuration = workspace.read('fixture/tsconfig.json')
			const sink = createSink()
			expect(
				await new CLI(sink.options).execute([
					'overwrite',
					'--groups',
					'configs',
					'--dirty',
					...args,
				]),
			).toBe(EXIT_DRIFT)
			const refused: ErrorEnvelope = JSON.parse(sink.output[0] ?? '')
			expect(refused.error.code).toBe('TARGET')
			expect(refused.error.message).toContain('The configs group is blocked')
			expect(refused.error.message).toContain('app:server')
			expect(workspace.read('fixture/tsconfig.json')).toBe(configuration)
			for (const path of APP_SERVER_WRAPPERS) {
				expect(workspace.has(`fixture/${path}`)).toBe(true)
			}
		} finally {
			workspace.destroy()
		}
	})
})

describe('CLI entries an existing workspace adds', { timeout: 60_000 }, () => {
	it('writes every manifest row a src/bin module plans and reports each one before the write', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { target, args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			workspace.write('fixture/src/bin/reporter.ts', BIN_MODULE_TEXT)
			const planned = createBlueprint('fixture', { src: ['core', 'server'], bin: ['reporter'] })
			const scripts = blueprintToScripts(planned)
			const sink = createSink()
			expect(await new CLI(sink.options).execute(['audit', ...args])).toBe(EXIT_DRIFT)
			const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toContainEqual({
				field: 'entries',
				blocking: false,
				message: `The manifest at ${target} does not declare planned entries: files[] "dist/bin", exports["./reporter"] {"import":{"types":"./dist/bin/reporter.d.ts","default":"./dist/bin/reporter.js"}}. Run overwrite to insert each one, or add each one to package.json by hand.`,
			})
			expect(audit.questions.find(({ field }) => field === 'scripts')?.message).toContain(
				'does not declare planned scripts: check:src:bin, test:src:bin, build:src:bin.',
			)
			expect(audit.questions.find(({ field }) => field === 'projects')?.message).toContain(
				'The test and test:src chains run generated steps only, so repair and overwrite write the planned chains and every missing direct script.',
			)
			const repair = createSink()
			await new CLI(repair.options).execute(['repair', ...args])
			const repaired: RepairResult = JSON.parse(repair.output[0] ?? '')
			const kept: unknown = JSON.parse(requireValue(workspace.read('fixture/package.json')))
			expect(kept).toMatchObject({
				files: ['dist/src', 'README.md'],
				scripts: { 'check:src:bin': scripts['check:src:bin'] },
			})
			expect(
				isRecord(kept) && isRecord(kept.exports) ? Object.keys(kept.exports) : [],
			).not.toContain('./reporter')
			expect(repaired.audit.questions.map(({ field }) => field)).toContain('entries')
			const human = createSink()
			expect(
				await new CLI(human.options).execute(['overwrite', '--dirty', ...args.slice(0, -1)]),
			).toBe(EXIT_DRIFT)
			expect(human.output).toContain('Inserted files[] "dist/bin" in package.json.')
			const text = requireValue(workspace.read('fixture/package.json'))
			expect(text).toContain('\t\t"dist/src",\n\t\t"dist/bin",\n\t\t"README.md"\n')
			expect(text).toContain(
				'\t\t"./package.json": "./package.json",\n\t\t"./reporter": {\n\t\t\t"import": {\n\t\t\t\t"types": "./dist/bin/reporter.d.ts",\n\t\t\t\t"default": "./dist/bin/reporter.js"\n\t\t\t}\n\t\t}\n\t},\n',
			)
			expect(JSON.parse(text)).toMatchObject({
				files: ['dist/src', 'dist/bin', 'README.md'],
				exports: blueprintToEntries(planned).exports,
				scripts: {
					test: scripts.test,
					'test:src': scripts['test:src'],
					'check:src': scripts['check:src'],
					'build:src': scripts['build:src'],
					'test:src:bin': scripts['test:src:bin'],
					'check:src:bin': scripts['check:src:bin'],
					'build:src:bin': scripts['build:src:bin'],
				},
			})
			// Without `src/bin/main.ts` the plan names no executable, so no `bin` key is written.
			expect(JSON.parse(text)).not.toHaveProperty('bin')
			const after = createSink()
			await new CLI(after.options).execute(['audit', ...args])
			const settled: AuditResult = JSON.parse(after.output[0] ?? '')
			expect(
				settled.questions.filter(({ field }) => ['entries', 'scripts', 'projects'].includes(field)),
			).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('writes every manifest row an executable entry plans, creating the bin key', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { target, args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			workspace.write('fixture/src/bin/main.ts', 'export {}\n')
			const planned = createBlueprint('fixture', { src: ['core', 'server'], bin: ['main'] })
			const scripts = blueprintToScripts(planned)
			const sink = createSink()
			await new CLI(sink.options).execute(['audit', ...args])
			const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toContainEqual({
				field: 'entries',
				blocking: false,
				message: `The manifest at ${target} does not declare planned entries: bin["fixture"] "dist/bin/main.js", files[] "dist/bin". Run overwrite to insert each one, or add each one to package.json by hand.`,
			})
			const effect = {
				field: 'sideEffects',
				blocking: false,
				message: `The manifest at ${target} declares "sideEffects": false, and the plan builds the executable src/bin/main.ts. A bundler that reads that value may drop the imports the executable runs only for their side effects; "sideEffects": ["./src/bin/main.ts","./dist/bin/main.js"] keeps them. Scaffold leaves the value to the package.`,
			}
			expect(audit.questions).toContainEqual(effect)
			const overwrite = createSink()
			expect(await new CLI(overwrite.options).execute(['overwrite', '--dirty', ...args])).toBe(
				EXIT_DRIFT,
			)
			const result: OverwriteResult = JSON.parse(overwrite.output[0] ?? '')
			expect(result.note).toContain('The catalog step did not complete')
			const text = requireValue(workspace.read('fixture/package.json'))
			expect(text).toContain(
				'\t"bin": {\n\t\t"fixture": "dist/bin/main.js"\n\t},\n\t"files": [\n\t\t"dist/src",\n\t\t"dist/bin",\n\t\t"README.md"\n\t],\n',
			)
			expect(result.audit.questions).toContainEqual(effect)
			expect(JSON.parse(text)).toMatchObject({
				sideEffects: false,
				scripts: {
					'test:src': scripts['test:src'],
					'check:src': scripts['check:src'],
					'build:src': scripts['build:src'],
					'test:src:bin': scripts['test:src:bin'],
					'check:src:bin': scripts['check:src:bin'],
					'build:src:bin': scripts['build:src:bin'],
				},
			})
			expect(
				result.audit.questions.filter(({ field }) =>
					['entries', 'scripts', 'projects'].includes(field),
				),
			).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('writes the check and build scripts of an added library environment beside its export', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			workspace.write('fixture/src/browser/index.ts', 'export {}\n')
			const planned = createBlueprint('fixture', { src: ['core', 'browser', 'server'] })
			const scripts = blueprintToScripts(planned)
			const sink = createSink()
			await new CLI(sink.options).execute(['audit', ...args])
			const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions.find(({ field }) => field === 'scripts')?.message).toContain(
				'does not declare planned scripts: check:src:browser, test:src:browser, build:src:browser.',
			)
			const overwrite = createSink()
			await new CLI(overwrite.options).execute(['overwrite', '--dirty', ...args])
			const written: unknown = JSON.parse(requireValue(workspace.read('fixture/package.json')))
			expect(written).toMatchObject({
				exports: { './browser': blueprintToEntries(planned).exports['./browser'] },
				scripts: {
					'check:src': scripts['check:src'],
					'build:src': scripts['build:src'],
					'check:src:browser': scripts['check:src:browser'],
					'build:src:browser': scripts['build:src:browser'],
				},
			})
		} finally {
			workspace.destroy()
		}
	})

	it('names the aggregate an application workspace lacks when it adds an executable', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { target, args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--app', 'core'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			workspace.write('fixture/src/bin/main.ts', 'export {}\n')
			const sink = createSink()
			await new CLI(sink.options).execute(['audit', ...args])
			const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toContainEqual({
				field: 'scripts',
				blocking: false,
				message: `The manifest at ${target} does not reach the planned scripts check:src:bin from check, build:src:bin from build. The manifest declares no check:src script: add "check:src": "npm run check:src:bin" and invoke npm run check:src from the check chain. The manifest declares no build:src script: add "build:src": "npm run build:src:bin" and invoke npm run build:src from the build chain.`,
			})
			// The executable imports no library environment, so it packs dist/bin and no dist/src.
			expect(audit.questions).toContainEqual({
				field: 'entries',
				blocking: false,
				message: `The manifest at ${target} does not declare planned entries: bin["fixture"] "dist/bin/main.js", files[] "dist/bin". Run overwrite to insert each one, or add each one to package.json by hand.`,
			})
		} finally {
			workspace.destroy()
		}
	})

	it('names both missing steps when the check chain skips a check:src that omits the entry', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { target, args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			workspace.write('fixture/src/bin/reporter.ts', BIN_MODULE_TEXT)
			const born = requireValue(workspace.read('fixture/package.json'))
			const skipped = born.replace(
				'"tsc --noEmit --project tsconfig.json && npm run check:src"',
				'"tsc --noEmit --project tsconfig.json"',
			)
			expect(skipped).not.toBe(born)
			const owned = skipped.replace(
				'npm run check:src:server"',
				'npm run check:src:server && npm run format:check"',
			)
			expect(owned).not.toBe(skipped)
			const cases = [
				{
					manifest: owned,
					remedy:
						'The check chain does not run npm run check:src, and check:src does not run npm run check:src:bin: invoke npm run check:src:bin from the check:src chain, and npm run check:src from the check chain.',
				},
				// A generated check:src gains the step from the write, so only the gate step is missing.
				{
					manifest: skipped,
					remedy:
						'The check chain does not run npm run check:src: invoke npm run check:src from the check chain.',
				},
			]
			for (const { manifest, remedy } of cases) {
				workspace.write('fixture/package.json', manifest)
				const sink = createSink()
				await new CLI(sink.options).execute(['audit', ...args])
				const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
				expect(audit.questions).toContainEqual({
					field: 'scripts',
					blocking: false,
					message: `The manifest at ${target} does not reach the planned script check:src:bin from check. ${remedy}`,
				})
			}
		} finally {
			workspace.destroy()
		}
	})

	it('keeps a customized library environment build script and reports it as differing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { target, args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,browser,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			const born = requireValue(workspace.read('fixture/package.json'))
			const customized =
				'vite build --config configs/src/vite.browser.config.ts && npm run copy dist/src/browser/index.d.ts dist/src/browser/index.d.mts'
			const manifest = born.replace(
				'"build:src:browser": "vite build --config configs/src/vite.browser.config.ts"',
				`"build:src:browser": ${JSON.stringify(customized)}`,
			)
			expect(manifest).not.toBe(born)
			workspace.write('fixture/package.json', manifest)
			const overwrite = createSink()
			await new CLI(overwrite.options).execute(['overwrite', '--dirty', ...args])
			const result: OverwriteResult = JSON.parse(overwrite.output[0] ?? '')
			expect(JSON.parse(requireValue(workspace.read('fixture/package.json')))).toMatchObject({
				scripts: { 'build:src:browser': customized },
			})
			expect(result.audit.questions.find(({ field }) => field === 'scripts')?.message).toBe(
				`The manifest at ${target} declares a planned script with a differing value: build:src:browser. Keep the declared value unchanged or replace it with the planned value: "build:src:browser" declares ${JSON.stringify(customized)}; planned "vite build --config configs/src/vite.browser.config.ts".`,
			)
		} finally {
			workspace.destroy()
		}
	})

	it('asks for each step a package-owned aggregate omits and names it in the refusal', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const { target, args } = await createBornTarget(
				workspace,
				new CLI(createSink().options),
				['--src', 'core,server'],
				STAGED_HOST.value.root,
				BORN_TEMPLATES,
			)
			workspace.write('fixture/src/bin/reporter.ts', BIN_MODULE_TEXT)
			const born = requireValue(workspace.read('fixture/package.json'))
			// Each aggregate runs a step or a flag the plan does not generate, so the package owns it.
			const owned = born
				.replace(/("test": "vitest run [^"]*)"/u, '$1 --bail=1"')
				.replace('npm run check:src:server"', 'npm run check:src:server && npm run format:check"')
				.replace('npm run build:src:server"', 'npm run build:src:server && npm run format:check"')
			expect(owned.split('format:check"').length).toBe(born.split('format:check"').length + 2)
			expect(owned).toContain('--bail=1"')
			workspace.write('fixture/package.json', owned)
			const sink = createSink()
			await new CLI(sink.options).execute(['audit', ...args])
			const audit: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(audit.questions).toContainEqual({
				field: 'scripts',
				blocking: false,
				message: `The manifest at ${target} does not reach the planned scripts check:src:bin from check, build:src:bin from build. The check:src chain runs steps the plan does not generate, so invoke npm run check:src:bin from it. The build:src chain runs steps the plan does not generate, so invoke npm run build:src:bin from it.`,
			})
			const step =
				'The test or prepublishOnly chain runs test, which does not pass --project src:bin: add --project src:bin to test, or invoke npm run test:src:bin by name from the test or prepublishOnly chain.'
			expect(audit.questions).toContainEqual({
				field: 'projects',
				blocking: false,
				message: `The manifest at ${target} does not reach a Vitest project the planned configuration registers: src:bin. No chain from test or prepublishOnly invokes it. ${step}`,
			})
			const refused = createSink()
			expect(await new CLI(refused.options).execute(['overwrite', '--dirty', ...args])).toBe(
				EXIT_DRIFT,
			)
			const envelope: ErrorEnvelope = JSON.parse(refused.output[0] ?? '')
			expect(envelope.error.code).toBe('TARGET')
			expect(envelope.error.message).toBe(
				`The configs group is blocked because the manifest at ${target} does not reach a Vitest project the planned configuration registers: src:bin. No chain from test or prepublishOnly invokes it. ${step} Exclude configs from --groups to write another group.`,
			)
			expect(workspace.read('fixture/package.json')).toBe(owned)
		} finally {
			workspace.destroy()
		}
	})
})

describe('CLI catalog', () => {
	afterAll(async () => {
		await AUDIT_REGISTRY.clear()?.destroy()
		try {
			BORN_TEMPLATES.destroy()
		} finally {
			STAGED_HOST.clear()?.destroy()
		}
	}, 30_000)

	it('writes a missing guide from the hosted floor after a guide 404 and reports drift', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: { status: 200, body: buildOrganization(FLEET_NAMES) },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(code).toBe(EXIT_DRIFT)
			expect(result.provenance).toStrictEqual({ versions: 'live', guides: 'floor' })
			expect(result.written).toContain('guides/emitter.md')
			expect(readFileHex(fleet.target, 'guides/emitter.md')).toBe(
				readFileHex(fleet.host, 'guides/emitter.md'),
			)
			expect(result.mirrors).toContainEqual(
				expect.objectContaining({
					path: 'guides/emitter.md',
					lookup: 'missing',
					note: expect.any(String),
				}),
			)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('writes declared guides from the hosted floor after network refusal without catalog or version writes', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		await server.destroy()
		try {
			const fleet = createCatalogFleet(workspace)
			const manifest = workspace.read('target/package.json')
			const catalog = workspace.read(`target/${CATALOG_AGENT_PATH}`)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(code).toBe(EXIT_DRIFT)
			expect(result.provenance).toStrictEqual({ guides: 'floor' })
			expect(result.note).toContain('guide-only')
			expect(result.membership).toBeUndefined()
			expect(result.mirrors.map((mirror) => mirror.name)).toStrictEqual([
				'@orkestrel/emitter',
				'@orkestrel/contract',
				'@orkestrel/guide',
				'@orkestrel/probe',
				'@orkestrel/scaffold',
				'@orkestrel/test',
			])
			expect(result.written).toContain('guides/emitter.md')
			expect(readFileHex(fleet.target, 'guides/emitter.md')).toBe(
				readFileHex(fleet.host, 'guides/emitter.md'),
			)
			expect(workspace.read('target/package.json')).toBe(manifest)
			expect(workspace.read(`target/${CATALOG_AGENT_PATH}`)).toBe(catalog)
		} finally {
			workspace.destroy()
		}
	})

	it('uses hosted catalog membership for all during a registry outage and excludes the target guide', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = workspace.ensure('installed')
			stageHost(checkout, host)
			const target = workspace.ensure('target')
			workspace.write(
				'target/package.json',
				JSON.stringify({
					name: '@orkestrel/contract',
					dependencies: { '@orkestrel/guide': '^0.0.1' },
				}),
			)
			workspace.write('target/guides/contract.md', '# Authored contract\n')
			const manifest = workspace.read('target/package.json')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--all',
				'--from',
				host,
				'--target',
				target,
				'--json',
			])
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(code).toBe(EXIT_DRIFT)
			expect(result.mirrors.map((mirror) => mirror.name)).toStrictEqual(['@orkestrel/emitter'])
			expect(result.provenance).toStrictEqual({ guides: 'floor' })
			expect(result.note).toContain('guide-only')
			expect(result.membership).toBeUndefined()
			expect(result.written).toStrictEqual(['guides/emitter.md'])
			expect(readFileHex(target, 'guides/emitter.md')).toBe(
				readHostFloor(host).bytes['guides/emitter.md'],
			)
			expect(workspace.read('target/guides/contract.md')).toBe('# Authored contract\n')
			expect(workspace.read('target/package.json')).toBe(manifest)
			expect(workspace.has(`target/${CATALOG_AGENT_PATH}`)).toBe(false)
			expect(server.paths).toStrictEqual([
				FLEET_UPSTREAM_PATHS.organization,
				FLEET_UPSTREAM_PATHS.mirrors.emitter,
			])
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('catalogs a freshly scaffolded workspace through the markers the host vendors', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.1.0') },
			[FLEET_UPSTREAM_PATHS.mirrors.guide]: {
				status: 200,
				body: '# Guide\n',
				type: 'text/plain',
			},
		})
		try {
			const host = STAGED_HOST.value.root
			const target = workspace.ensure('fresh')
			const created = createSink()
			expect(
				await new CLI(buildCLIOptions(created, server.base)).execute([
					'new',
					'widget',
					'--src',
					'core',
					'--from',
					host,
					'--target',
					target,
				]),
			).toBe(EXIT_CLEAN)
			const agent = requireValue(workspace.read(`fresh/${CATALOG_AGENT_PATH}`))
			expect(agent.split(CATALOG_START_MARKER)).toHaveLength(2)
			expect(agent.split(CATALOG_END_MARKER)).toHaveLength(2)
			expect(workspace.read('fresh/AGENTS.md')).not.toContain('orkestrel:catalog')

			const sink = createSink()
			expect(
				await new CLI(buildCLIOptions(sink, server.base)).execute([
					'catalog',
					'--from',
					host,
					'--target',
					target,
					'--json',
				]),
			).toBe(EXIT_CLEAN)
			expect(workspace.read(`fresh/${CATALOG_AGENT_PATH}`)).toContain(
				'| `@orkestrel/guide`    | `0.1.0`',
			)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('regenerates the package table and the guide mirrors from the endpoints it was given', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
			[FLEET_UPSTREAM_PATHS.packages.guide]: {
				status: 200,
				// One runtime edge inside the fleet and one development edge, so the
				// order the table prints is proven end to end through the real registry
				// reader rather than only against the helper that derives it.
				body: buildPackument('0.1.0', {
					dependencies: { '@orkestrel/emitter': '^0.0.6' },
					development: { '@orkestrel/scaffold': '^0.0.26' },
				}),
			},
			[FLEET_UPSTREAM_PATHS.mirrors.emitter]: {
				status: 200,
				body: '# Emitter\n',
				type: 'text/plain',
			},
			[FLEET_UPSTREAM_PATHS.mirrors.guide]: { status: 200, body: '# Guide\n', type: 'text/plain' },
			[FLEET_UPSTREAM_PATHS.packages.probe]: { status: 200, body: buildPackument('0.0.1') },
			[FLEET_UPSTREAM_PATHS.mirrors.probe]: { status: 200, body: '# Probe\n', type: 'text/plain' },
			// A fictional release, like every packument this scenario serves, so the
			// table the test pins does not move with scaffold's own version.
			[FLEET_UPSTREAM_PATHS.packages.scaffold]: { status: 200, body: buildPackument('0.0.26') },
			[FLEET_UPSTREAM_PATHS.mirrors.scaffold]: {
				status: 200,
				body: '# Scaffold\n',
				type: 'text/plain',
			},
			[FLEET_UPSTREAM_PATHS.packages.test]: { status: 200, body: buildPackument('0.0.2') },
			[FLEET_UPSTREAM_PATHS.mirrors.test]: { status: 200, body: '# Test\n', type: 'text/plain' },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(result.provenance).toStrictEqual({ versions: 'live', guides: 'live' })
			expect(requireValue(result.membership).entries).toStrictEqual([
				{
					name: '@orkestrel/contract',
					lookup: 'found',
					version: '0.0.32',
					dependencies: [],
					peers: [],
				},
				{
					name: '@orkestrel/emitter',
					lookup: 'found',
					version: '0.0.6',
					dependencies: [],
					peers: [],
				},
				{
					name: '@orkestrel/guide',
					lookup: 'found',
					version: '0.1.0',
					dependencies: [{ name: '@orkestrel/emitter', range: '^0.0.6' }],
					peers: [],
				},
				{
					name: '@orkestrel/probe',
					lookup: 'found',
					version: '0.0.1',
					dependencies: [],
					peers: [],
				},
				{
					name: '@orkestrel/scaffold',
					lookup: 'found',
					version: '0.0.26',
					dependencies: [],
					peers: [],
				},
				{ name: '@orkestrel/test', lookup: 'found', version: '0.0.2', dependencies: [], peers: [] },
			])
			expect(result.mirrors.map((mirror) => mirror.path)).toStrictEqual([
				'guides/emitter.md',
				'guides/contract.md',
				'guides/guide.md',
				'guides/probe.md',
				'guides/scaffold.md',
				'guides/test.md',
			])
			expect(requireValue(result.membership).dropped).toStrictEqual([])
			expect(requireValue(result.membership).releases).toContainEqual({
				name: '@orkestrel/emitter',
				range: '^0.0.5',
				lookup: 'found',
				latest: '0.0.6',
			})
			expect(result).not.toHaveProperty('entries')
			expect(result).not.toHaveProperty('dropped')
			expect(result).not.toHaveProperty('releases')
			expect(workspace.read('target/guides/emitter.md')).toBe('# Emitter\n')
			expect(workspace.read('target/guides/scaffold.md')).toBe('# Scaffold\n')
			const agent = workspace.read(`target/${CATALOG_AGENT_PATH}`)
			expect(agent).toContain('| `@orkestrel/emitter`  | `0.0.6`  | L0    |')
			expect(agent).toContain('| `@orkestrel/guide`    | `0.1.0`  | L1    |')
			expect(agent).toContain('### Dependencies')
			expect(agent).toContain('- `@orkestrel/guide`: runtime `@orkestrel/emitter` `^0.0.6`')
			// Only the marked region moved, so every word a consumer wrote around
			// the table is still there.
			expect(agent).toContain('Prose a consumer wrote above the table.')
			expect(agent).toContain('Prose a consumer wrote below the table.')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('widens the fetch to the organization list under --all, and never to the target itself', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization([...FLEET_NAMES, '@orkestrel/router', '@orkestrel/sample']),
			},
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
			[FLEET_UPSTREAM_PATHS.packages.router]: { status: 200, body: buildPackument('0.0.8') },
			[FLEET_UPSTREAM_PATHS.packages.sample]: { status: 200, body: buildPackument('0.0.1') },
			[FLEET_UPSTREAM_PATHS.mirrors.emitter]: {
				status: 200,
				body: '# Emitter\n',
				type: 'text/plain',
			},
			[FLEET_UPSTREAM_PATHS.mirrors.router]: {
				status: 200,
				body: '# Router\n',
				type: 'text/plain',
			},
		})
		try {
			const fleet = createCatalogFleet(workspace)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--all',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(requireValue(result.membership).entries.map((entry) => entry.name)).toStrictEqual([
				'@orkestrel/contract',
				'@orkestrel/emitter',
				'@orkestrel/guide',
				'@orkestrel/probe',
				'@orkestrel/router',
				'@orkestrel/sample',
				'@orkestrel/scaffold',
				'@orkestrel/test',
			])
			// A package the organization lists and the target never declared is
			// fetched, which is the whole difference `--all` makes.
			expect(workspace.read('target/guides/router.md')).toBe('# Router\n')
			// The target's own guide remains outside the population `--all` covers.
			expect(result.mirrors.some((mirror) => mirror.name === '@orkestrel/sample')).toBe(false)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('reports a guide the host could not answer for as drift, naming the package', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
			[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.1.0') },
			[FLEET_UPSTREAM_PATHS.mirrors.emitter]: { status: 500, body: '{"error":"Internal"}' },
			[FLEET_UPSTREAM_PATHS.mirrors.guide]: { status: 200, body: '# Guide\n', type: 'text/plain' },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/guides/emitter.md', '# Existing emitter\n')
			const existing = readFileHex(fleet.target, 'guides/emitter.md')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(result.provenance).toStrictEqual({ versions: 'live', guides: 'floor' })
			expect(result.mirrors).toContainEqual({
				name: '@orkestrel/emitter',
				path: 'guides/emitter.md',
				lookup: 'failed',
				note: 'HTTP 500',
				observed: existing,
			})
			expect(readFileHex(fleet.target, 'guides/emitter.md')).toBe(existing)
			expect(workspace.read('target/guides/guide.md')).toBe('# Guide\n')
			expect(workspace.read(`target/${CATALOG_AGENT_PATH}`)).toContain('@orkestrel/emitter')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('skips a guide the host does not publish and completes the catalog', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
			[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.1.0') },
			// A published package whose repository is private answers its guide fetch
			// with the same absence a deleted guide answers with. The mirror it could
			// not replace is skipped and reported rather than refusing every other
			// write, because one unreachable package never costs the caller the rest
			// of the fetch.
			[FLEET_UPSTREAM_PATHS.mirrors.emitter]: { status: 404, body: 'Not found' },
			[FLEET_UPSTREAM_PATHS.mirrors.guide]: { status: 200, body: '# Guide\n', type: 'text/plain' },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/guides/emitter.md', '# Existing emitter\n')
			const existing = readFileHex(fleet.target, 'guides/emitter.md')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(result.provenance).toStrictEqual({ versions: 'live', guides: 'floor' })
			expect(result.mirrors).toContainEqual({
				name: '@orkestrel/emitter',
				path: 'guides/emitter.md',
				lookup: 'missing',
				note: 'HTTP 404',
				observed: existing,
			})
			expect(readFileHex(fleet.target, 'guides/emitter.md')).toBe(existing)
			expect(workspace.read('target/guides/guide.md')).toBe('# Guide\n')
			expect(workspace.read(`target/${CATALOG_AGENT_PATH}`)).toContain('@orkestrel/emitter')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('addresses only the endpoint it was given and reports a guide-only run when every request is refused', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({})
		try {
			const fleet = createCatalogFleet(workspace)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: CatalogResult = JSON.parse(sink.output[0] ?? '')
			expect(result.note).toContain('guide-only')
			expect(result.membership).toBeUndefined()
			// The control for every catalog claim above, and for the whole seam: the
			// run addressed the fixture and nothing else, so an option that failed to
			// reach the reader would have been answered by the published registry
			// instead and this list would be empty.
			expect(server.paths).toStrictEqual([
				FLEET_UPSTREAM_PATHS.organization,
				FLEET_UPSTREAM_PATHS.mirrors.emitter,
				FLEET_UPSTREAM_PATHS.mirrors.contract,
				FLEET_UPSTREAM_PATHS.mirrors.guide,
				FLEET_UPSTREAM_PATHS.mirrors.probe,
				FLEET_UPSTREAM_PATHS.mirrors.scaffold,
				FLEET_UPSTREAM_PATHS.mirrors.test,
			])
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	// `--from` is declared repeatable on this verb alone, and only the first entry
	// reaches the materializer, which takes exactly one vendored host. Closing that
	// means a materializer that reads several roots, which is a capability this
	// verb does not have; until it does, the run says so on the diagnostic where a
	// reader meets it, and this is the proof that it does.
	it('warns that a second local root reaches nothing, and reads the first', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			...FLEET_MIRROR_REPLIES,
			[FLEET_UPSTREAM_PATHS.organization]: {
				status: 200,
				body: buildOrganization(FLEET_NAMES),
			},
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			const other = createHostRoot(workspace, 'other', buildFleetManifest())
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--from',
				other,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_CLEAN)
			expect(sink.diagnostic).toHaveLength(1)
			expect(sink.diagnostic[0] ?? '').toContain(fleet.host)
			expect(sink.diagnostic[0] ?? '').toContain('reach nothing this run does')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})
})

describe('CLI new dependencies', () => {
	it('pins each named package to the latest release the registry it was given states', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
			[FLEET_UPSTREAM_PATHS.packages.router]: { status: 200, body: buildPackument('0.0.8') },
		})
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'new',
				'widget',
				'--src',
				'core',
				'--deps',
				'@orkestrel/emitter,@orkestrel/router',
				'--from',
				fleet.host,
				'--target',
				fresh,
			])
			expect(code).toBe(EXIT_CLEAN)
			const manifest = workspace.read('fresh/package.json')
			expect(manifest).toContain('"@orkestrel/emitter": "^0.0.6"')
			expect(manifest).toContain('"@orkestrel/router": "^0.0.8"')
			expect(server.paths).toStrictEqual([
				FLEET_UPSTREAM_PATHS.packages.emitter,
				FLEET_UPSTREAM_PATHS.packages.router,
				FLEET_UPSTREAM_PATHS.packages.contract,
				FLEET_UPSTREAM_PATHS.packages.guide,
				FLEET_UPSTREAM_PATHS.packages.probe,
				FLEET_UPSTREAM_PATHS.packages.scaffold,
				FLEET_UPSTREAM_PATHS.packages.test,
			])
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('refuses a package the registry it was given names no release for', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
		})
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'new',
				'widget',
				'--src',
				'core',
				'--deps',
				'@orkestrel/emitter,@orkestrel/router',
				'--from',
				fleet.host,
				'--target',
				fresh,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic[0] ?? '').toContain('@orkestrel/router')
			// Nothing was written, because a workspace pinned to a range that does
			// not resolve is worse than no workspace at all.
			expect(readFileHex(fresh, 'package.json')).toBeUndefined()
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})
})

describe('CLI new with an unpublished fleet dependency', () => {
	it('refuses with FETCH naming every package the registry could not answer for', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...FLEET_RELEASE_REPLIES,
			[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 404, body: '{"error":"Not found"}' },
			[FLEET_UPSTREAM_PATHS.packages.router]: {
				status: 200,
				body: JSON.stringify({ 'dist-tags': {}, versions: {} }),
			},
		})
		try {
			const fleet = createFleet(workspace)
			const fresh = workspace.ensure('fresh')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'new',
				'widget',
				'--src',
				'core',
				'--deps',
				'@orkestrel/emitter,@orkestrel/router',
				'--from',
				fleet.host,
				'--target',
				fresh,
			])
			expect(code).toBe(EXIT_DRIFT)
			const text = sink.diagnostic.join('\n')
			expect(text).toContain('FETCH')
			expect(text).toContain('@orkestrel/emitter')
			expect(text).toContain('@orkestrel/router')
			expect(readFileHex(fresh, 'package.json')).toBeUndefined()
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})
})

describe('CLI unpublished fleet dependency', () => {
	const learnRange = '^0.0.1'
	const declared = {
		'@orkestrel/learn': learnRange,
		'@orkestrel/emitter': '^0.0.5',
		vite: '~8.2.0',
	}
	const development = { ...TARGET_DEV_DEPENDENCIES, '@orkestrel/guide': '^0.0.9' }
	const learnManifest = buildTargetManifest(undefined, declared, development)
	const replies = {
		...FLEET_RELEASE_REPLIES,
		...FLEET_MIRROR_REPLIES,
		[FLEET_UPSTREAM_PATHS.organization]: { status: 200, body: buildOrganization(FLEET_NAMES) },
		[FLEET_UPSTREAM_PATHS.packages.emitter]: { status: 200, body: buildPackument('0.0.6') },
		[FLEET_UPSTREAM_PATHS.packages.guide]: { status: 200, body: buildPackument('0.1.0') },
	}

	it.each([
		['repair', []],
		['overwrite', ['--dirty']],
	])('keeps the declared range under %s, re-pins the rest, and exits 1', async (verb, extra) => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		// The learn path has no reply, so the fixture answers it with its 404 branch.
		const server = await createUpstreamServer(replies)
		try {
			const fleet = createCatalogFleet(workspace)
			const first = createSink()
			await new CLI(buildCLIOptions(first, server.base)).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			workspace.write('target/package.json', learnManifest)
			workspace.write('target/AGENTS.md', '# Drifted pointer\n')
			const drifted = readFileHex(fleet.target, 'AGENTS.md')
			createRepository(fleet.target)
			trackFiles(fleet.target)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				verb,
				...extra,
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const manifest = requireValue(workspace.read('target/package.json'))
			expect(manifest).toContain(`"@orkestrel/learn": "${learnRange}"`)
			expect(manifest).toContain('"@orkestrel/emitter": "^0.0.6"')
			expect(readFileHex(fleet.target, 'AGENTS.md')).not.toBe(drifted)
			const result: RepairResult | OverwriteResult = JSON.parse(sink.output[0] ?? '')
			expect(result.releases).toContainEqual(
				expect.objectContaining({ name: '@orkestrel/learn', lookup: 'missing' }),
			)
			expect(
				sink.diagnostic.filter((line) => line.startsWith('Kept the declared range')),
			).toStrictEqual([
				`Kept the declared range ${learnRange} for @orkestrel/learn: the registry or the organization catalog names no release of it, so no range was written for it.`,
			])
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('keeps the declared range under catalog when the organization list omits the package', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer(replies)
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/package.json', learnManifest)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'catalog',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(workspace.read(`target/${CATALOG_AGENT_PATH}`)).toContain('@orkestrel/emitter')
			const manifest = requireValue(workspace.read('target/package.json'))
			expect(manifest).toContain(`"@orkestrel/learn": "${learnRange}"`)
			expect(manifest).toContain('"@orkestrel/emitter": "^0.0.6"')
			expect(sink.diagnostic.join('\n')).toContain('Kept the declared range')
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('still reports the missing release and exits 1 under audit', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer(replies)
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/package.json', learnManifest)
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'audit',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
				'--json',
			])
			expect(code).toBe(EXIT_DRIFT)
			const result: AuditResult = JSON.parse(sink.output[0] ?? '')
			expect(result.releases).toContainEqual(
				expect.objectContaining({ name: '@orkestrel/learn', lookup: 'missing' }),
			)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('refuses a fleet packument that admits no version and leaves the manifest unchanged', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const server = await createUpstreamServer({
			...replies,
			[FLEET_UPSTREAM_PATHS.packages.emitter]: {
				status: 200,
				body: JSON.stringify({ 'dist-tags': {}, versions: {} }),
			},
		})
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/package.json', learnManifest)
			const before = readFileHex(fleet.target, 'package.json')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic.join('\n')).toContain('FETCH')
			expect(sink.diagnostic.join('\n')).toContain('@orkestrel/emitter')
			expect(readFileHex(fleet.target, 'package.json')).toBe(before)
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})

	it('refuses a 404 outside the fleet in devDependencies and writes nothing', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		// `oxfmt` is a planned development tool, so the writable set carries it and its 404 refuses.
		const server = await createUpstreamServer({
			...replies,
			'/oxfmt': { status: 404, body: '{"error":"Not found"}' },
		})
		try {
			const fleet = createCatalogFleet(workspace)
			workspace.write('target/package.json', learnManifest)
			const before = readFileHex(fleet.target, 'package.json')
			const sink = createSink()
			const code = await new CLI(buildCLIOptions(sink, server.base)).execute([
				'repair',
				'--from',
				fleet.host,
				'--target',
				fleet.target,
			])
			expect(code).toBe(EXIT_DRIFT)
			expect(sink.diagnostic.join('\n')).toContain('FETCH')
			expect(sink.diagnostic.join('\n')).toContain('oxfmt')
			expect(readFileHex(fleet.target, 'package.json')).toBe(before)
			expect(readFileHex(fleet.target, 'AGENTS.md')).toBeUndefined()
		} finally {
			await server.destroy()
			workspace.destroy()
		}
	})
})
