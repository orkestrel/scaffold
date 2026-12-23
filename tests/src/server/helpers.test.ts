import type { HostFile } from '@src/core'
import { createRequire } from 'node:module'
import {
	chmodSync,
	existsSync,
	globSync,
	linkSync,
	lstatSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { once } from 'node:events'
import { dirname, join, parse } from 'node:path'
import { Worker } from 'node:worker_threads'
import { arrayOf, isError, isRecord, isString, parseJSON } from '@orkestrel/contract'
import { executeSync } from '@orkestrel/process/server'
import { captureError, createRecorder, requireValue } from '@orkestrel/test'
import {
	ARTIFACT_GROUPS,
	ARTIFACT_TEMPLATES,
	BASE_DEV_DEPENDENCIES,
	CANON_PATHS,
	CATALOG_AGENT_PATH,
	contentToHex,
	EXECUTABLE_PATHS,
	HOST_INVENTORY_PATH,
	HOST_PATHS,
	isCanonPath,
	isDeferredPath,
	MAX_ARTIFACT_BYTES,
	MAX_COLLECTION_ITEMS,
	SURFACE_TRANSFERS,
} from '@src/core'
import {
	climbRealPath,
	collectIndexed,
	computeDigest,
	computeFileDigest,
	computeManifestDigest,
	filesToHost,
	decodeHexText,
	hexToDigest,
	isHost,
	isSurfaceModule,
	isPhysicalDirectory,
	isExactCaseFile,
	isPhysicalFile,
	isVacant,
	listCanonPaths,
	listDirectories,
	listAncestors,
	listFiles,
	listWrapperPaths,
	Materializer,
	matchesAnchor,
	matchesExpectation,
	matchesGitPath,
	matchesMissingPath,
	matchesPrecondition,
	matchesExecutablePath,
	matchesProtectedPath,
	matchesSensitivePath,
	MAX_PATH_DEPTH,
	pathToStorage,
	pruneEmptiedDirectories,
	readAnchor,
	readExpectation,
	readFileHex,
	readFileText,
	readHostFloor,
	readHostManifest,
	readHostManifestEntry,
	readSnapshot,
	readSurfaceBaseline,
	readSurfaceCollisions,
	readSurfaceModule,
	readSurfaceClaims,
	readSurfaceCandidate,
	readSurfaceFile,
	readSurfaceGuide,
	readSurfaceRecord,
	resolveContainedPath,
	resolveRealPath,
	resolveSurfaceLoader,
	stageBytes,
	stageHost,
	stageInventory,
} from '@src/server'
import { afterAll, describe, expect, it } from 'vitest'
import {
	buildHostArtifact,
	buildHostileCases,
	buildLazyCase,
	buildMissingCase,
	buildPlan,
	buildSparse,
	createClosableList,
	createServedList,
	readLazily,
	refuseClose,
	refuseObject,
	refuseText,
} from '../../setup.js'
import {
	ANTIGRAVITY_FAILURE_CASES,
	ANTIGRAVITY_INSTALLER,
	buildCheckoutManifest,
	buildDeclaredEntry,
	buildFoundFile,
	buildLiveFiles,
	buildMissingFile,
	buildVendoredPlan,
	buildHostManifestEntry,
	buildHostManifest,
	buildStagedManifest,
	buildVendoredManifest,
	CASE_INSENSITIVE,
	createCheckout,
	CATALOG_AGENT_ROWS_TEXT,
	createHostRoot,
	createOllamaServer,
	DIGEST_CASES,
	executeAntigravityHook,
	executeNpmHook,
	executeOllamaHook,
	executeOllamaSetup,
	GIT_PATH_CASES,
	GUIDE_CHECKOUT_FILES,
	listExecutablePaths,
	normalizeBashPath,
	PROTECTED_PATH_CASES,
	readSpecifiers,
	captureScaffoldCode,
	resolveOllamaShell,
	resolveTool,
	SCRATCH_PREFIX,
	selectHostManifestEntry,
	SENSITIVE_PATH_CASES,
	STORAGE_PATH_CASES,
	STAGE_SURFACE_FILES,
	STAGE_SURFACE_TEXT,
	STAGE_TRANSFERS,
	supportsMappedLoopback,
	WORKSPACE_ROOT,
	WRAPPER_POPULATION,
} from '../../setupServer.js'
import { createScratch, supportsFileLinks, supportsMode } from '@orkestrel/test/server'

describe('helpers Ollama setup', () => {
	it("uses the running host's Bash path form", () => {
		const path = 'directory\\literal'
		expect(normalizeBashPath(path)).toBe(process.platform === 'win32' ? 'directory/literal' : path)
	})

	it('selects a POSIX shell only on a POSIX host', () => {
		const expected =
			process.platform === 'win32' ? undefined : (resolveTool('bash') ?? resolveTool('sh'))
		expect(resolveOllamaShell()).toBe(expected)
	})
})

// scripts/ollama.sh requires a POSIX shell and POSIX process-group termination through
// setsid. resolveOllamaShell refuses Windows, where Git Bash cannot terminate a daemon tree.
describe.skipIf(resolveOllamaShell() === undefined)('helpers Ollama POSIX setup', () => {
	it('invokes the registered hook only in Claude Code cloud', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const project = join(workspace.path, 'missing-project')
			const absent = await executeOllamaHook(project, undefined)
			const local = await executeOllamaHook(project, 'false')
			const cloud = await executeOllamaHook(project, 'true')
			expect(absent.failed).toBe(false)
			expect(local.failed).toBe(false)
			expect(cloud.failed).toBe(true)
			expect(cloud.stderr).toMatch(/scripts\/ollama\.sh/u)
		} finally {
			workspace.destroy()
		}
	})
})

// SessionStart runs scripts/npm.sh only on the Claude Code Cloud Linux host, and win32 resolves
// no bash this proof can treat as that host's. Every case declares a floor the ambient npm meets,
// or none, so no case installs anything.
describe.skipIf(process.platform === 'win32' || resolveTool('bash') === undefined)(
	'helpers npm floor hook',
	() => {
		it('stays silent outside Claude Code cloud and in a checkout with no manifest', () => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const project = workspace.ensure('project')
				workspace.write(
					'project/package.json',
					JSON.stringify({ devEngines: { packageManager: { name: 'npm', version: '>=1.0.0' } } }),
				)
				expect(executeNpmHook(project, undefined)).toEqual({ status: 0, output: '' })
				expect(executeNpmHook(project, 'false')).toEqual({ status: 0, output: '' })
				expect(executeNpmHook(workspace.ensure('empty'), 'true')).toEqual({ status: 0, output: '' })
			} finally {
				workspace.destroy()
			}
		})

		it('reads the npm entry from one record or from an array of named entries', () => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const declarations = [
					{ name: 'npm', version: '>=1.0.0' },
					[
						{ name: 'pnpm', version: '>=9.0.0' },
						{ name: 'npm', version: '>=1.0.0' },
					],
				]
				for (const [index, packageManager] of declarations.entries()) {
					const project = workspace.ensure(`project-${String(index)}`)
					workspace.write(
						`project-${String(index)}/package.json`,
						JSON.stringify({ devEngines: { packageManager } }),
					)
					const run = executeNpmHook(project, 'true')
					expect(run.status).toBe(0)
					expect(run.output).toMatch(
						/^npm\.sh: npm \d+\.\d+\.\d+ meets the floor 1\.0\.0 — skipped\.$/u,
					)
				}
			} finally {
				workspace.destroy()
			}
		})

		it('refuses a declaration whose npm floor it cannot read', () => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const manifests = [
					'{"name":',
					JSON.stringify({ devEngines: 'npm' }),
					JSON.stringify({ devEngines: { packageManager: 'npm@1.0.0' } }),
					JSON.stringify({ devEngines: { packageManager: { version: '>=1.0.0' } } }),
					JSON.stringify({ devEngines: { packageManager: [{ version: '>=1.0.0' }] } }),
					JSON.stringify({ devEngines: { packageManager: { name: 'npm', version: '^1.0.0' } } }),
					JSON.stringify({ devEngines: { packageManager: { name: 'npm', version: '>=01.0.0' } } }),
					JSON.stringify({ devEngines: { packageManager: { name: 'npm', version: '>=1.0' } } }),
				]
				for (const [index, manifest] of manifests.entries()) {
					const project = workspace.ensure(`project-${String(index)}`)
					workspace.write(`project-${String(index)}/package.json`, manifest)
					expect(executeNpmHook(project, 'true')).toEqual({
						status: 0,
						output: 'npm.sh: could not read the npm floor — skipped.',
					})
				}
			} finally {
				workspace.destroy()
			}
		})

		it('reports no floor where no npm entry is declared and never imports a target source', () => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const plain = workspace.ensure('plain')
				workspace.write('plain/package.json', JSON.stringify({ name: 'plain' }))
				const pnpm = workspace.ensure('pnpm')
				workspace.write(
					'pnpm/package.json',
					JSON.stringify({ devEngines: { packageManager: { name: 'pnpm', version: '>=9.0.0' } } }),
				)
				const target = workspace.ensure('target')
				workspace.write('target/package.json', JSON.stringify({ name: 'target', type: 'module' }))
				workspace.write(
					'target/src/core/constants.ts',
					"throw new Error('a target source was imported')\nexport const MINIMUM_NPM_VERSION = '1.0.0'\n",
				)
				for (const project of [plain, pnpm, target]) {
					expect(executeNpmHook(project, 'true')).toEqual({
						status: 0,
						output: 'npm.sh: the checkout declares no npm floor — skipped.',
					})
				}
			} finally {
				workspace.destroy()
			}
		})

		it('reads the scaffold checkout floor from the core constants it exports', () => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const exact = workspace.ensure('exact')
				workspace.write(
					'exact/package.json',
					JSON.stringify({ name: '@orkestrel/scaffold', type: 'module' }),
				)
				workspace.write(
					'exact/src/core/constants.ts',
					"export const MINIMUM_NPM_VERSION: string = '1.0.0'\n",
				)
				const run = executeNpmHook(exact, 'true')
				expect(run.status).toBe(0)
				expect(run.output).toMatch(
					/^npm\.sh: npm \d+\.\d+\.\d+ meets the floor 1\.0\.0 — skipped\.$/u,
				)
				const partial = workspace.ensure('partial')
				workspace.write(
					'partial/package.json',
					JSON.stringify({ name: '@orkestrel/scaffold', type: 'module' }),
				)
				workspace.write(
					'partial/src/core/constants.ts',
					"export const MINIMUM_NPM_VERSION = '1.0'\n",
				)
				expect(executeNpmHook(partial, 'true')).toEqual({
					status: 0,
					output: 'npm.sh: could not read the npm floor — skipped.',
				})
			} finally {
				workspace.destroy()
			}
		})
	},
)

describe.skipIf(resolveTool('bash') === undefined)('helpers Antigravity hook', () => {
	it('reports a signed-in agy on PATH without a download', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, { agy: 'exit 0' })
			expect(run.status).toBe(0)
			expect(run.output).toBe('antigravity.sh: bench detected; authentication ready.')
			expect(run.agy).toStrictEqual(['login --status'])
			expect(run.curl).toStrictEqual([])
			expect(run.profile).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reports a signed-out agy and starts no sign-in without a terminal', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, { agy: 'exit 1' })
			expect(run.status).toBe(0)
			expect(run.output).toBe(
				'antigravity.sh: bench detected; authentication unavailable.\n' +
					'antigravity.sh: to recover, run `agy login --no-browser` in a terminal.',
			)
			expect(run.agy).toStrictEqual(['login --status'])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('keeps the account agy prints off both streams', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, {
				agy: 'echo person@example.com\necho person@example.com >&2',
			})
			expect(run.output).not.toContain('example.com')
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('installs an absent agy over HTTPS and records its directory on PATH', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, { installer: ANTIGRAVITY_INSTALLER })
			expect(run.status).toBe(0)
			expect(run.output).toBe('antigravity.sh: bench detected; authentication ready.')
			expect(run.agy).toStrictEqual(['login --status'])
			expect(run.curl).toStrictEqual([
				expect.stringContaining('https://antigravity.google/cli/install.sh'),
			])
			expect(run.curl[0]).toContain('--proto =https')
			expect(run.curl[0]).toContain('/temporary/')
			expect(run.profile).toStrictEqual(['export PATH="$HOME/.local/bin:$PATH"'])
			expect(run.leftovers).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reuses the installed agy and writes the PATH line only once', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			executeAntigravityHook(workspace, { installer: ANTIGRAVITY_INSTALLER })
			const run = executeAntigravityHook(workspace, { installer: ANTIGRAVITY_INSTALLER })
			expect(run.agy).toStrictEqual(['login --status', 'login --status'])
			expect(run.curl).toHaveLength(1)
			expect(run.profile).toStrictEqual(['export PATH="$HOME/.local/bin:$PATH"'])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('keeps one PATH line on its own line after an unterminated profile', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			chmodSync(workspace.write('home/.local/bin/agy', '#!/bin/sh\nexit 0\n'), 0o755)
			executeAntigravityHook(workspace, { profile: 'export A=1' })
			executeAntigravityHook(workspace)
			expect(workspace.read('profile.sh')).toBe(
				'export A=1\nexport PATH="$HOME/.local/bin:$PATH"\n',
			)
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reports the API key route and runs no agy command when the settings select it', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, {
				agy: 'exit 1',
				settings: '{\n\t"theme": "dark",\n\t"modelProvider" :\n\t\t"gemini"\n}\n',
				variables: { GEMINI_API_KEY: 'fictional-key-value' },
			})
			expect(run.status).toBe(0)
			expect(run.output).toBe('antigravity.sh: bench detected; API key set.')
			expect(run.agy).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('reports a signed-in agy and creates no settings file beside an API key', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, {
				agy: 'exit 0',
				variables: { GEMINI_API_KEY: 'fictional-key-value' },
			})
			expect(run.output).toBe('antigravity.sh: bench detected; authentication ready.')
			expect(workspace.read('home/.gemini/antigravity-cli/settings.json')).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('selects the API key route for a signed-out agy that has no settings file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, {
				agy: 'echo "$GEMINI_API_KEY"\necho "$GEMINI_API_KEY" >&2\nexit 1',
				variables: { GEMINI_API_KEY: 'fictional-key-value' },
			})
			const settings = workspace.read('home/.gemini/antigravity-cli/settings.json') ?? ''
			expect(run.status).toBe(0)
			expect(run.output).toBe('antigravity.sh: bench detected; API key set.')
			expect(run.output).not.toContain('fictional-key-value')
			expect(parseJSON(settings)).toStrictEqual({ modelProvider: 'gemini' })
			expect(settings).toBe('{"modelProvider": "gemini"}\n')
			expect(run.agy).toStrictEqual(['login --status'])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('selects the API key route over a settings file the status read creates', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, {
				agy: 'mkdir -p "$HOME/.gemini/antigravity-cli"\nprintf \'{}\' >"$HOME/.gemini/antigravity-cli/settings.json"\nexit 1',
				variables: { GEMINI_API_KEY: 'fictional-key-value' },
			})
			const settings = workspace.read('home/.gemini/antigravity-cli/settings.json') ?? ''
			expect(run.status).toBe(0)
			expect(run.output).toBe('antigravity.sh: bench detected; API key set.')
			expect(parseJSON(settings)).toStrictEqual({ modelProvider: 'gemini' })
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('leaves settings that select no API key route unchanged and reports the edit', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, {
				agy: 'exit 1',
				settings: '{"theme": "dark"}',
				variables: { GEMINI_API_KEY: 'fictional-key-value' },
			})
			expect(run.status).toBe(0)
			expect(run.output).toBe(
				'antigravity.sh: bench detected; authentication unavailable.\n' +
					'antigravity.sh: to recover, set `"modelProvider": "gemini"` in `~/.gemini/antigravity-cli/settings.json`.',
			)
			expect(workspace.read('home/.gemini/antigravity-cli/settings.json')).toBe('{"theme": "dark"}')
			expect(run.agy).toStrictEqual(['login --status'])
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it('names the API key variable as the recovery on a Claude Code cloud host', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const run = executeAntigravityHook(workspace, {
				agy: 'exit 1',
				variables: { CLAUDE_CODE_REMOTE: 'true' },
			})
			expect(run.output).toBe(
				'antigravity.sh: bench detected; authentication unavailable.\n' +
					'antigravity.sh: to recover, set `GEMINI_API_KEY` in the cloud environment.',
			)
		} finally {
			workspace.destroy()
		}
	}, 30_000)

	it.for(ANTIGRAVITY_FAILURE_CASES)(
		'reports the recovery command for $label',
		{ timeout: 30_000 },
		(fixture) => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const run = executeAntigravityHook(workspace, fixture)
				expect(run.status).toBe(0)
				expect(run.output).toBe(
					'antigravity.sh: bench unavailable; install failed.\n' +
						'antigravity.sh: to recover, run `curl -fsSL https://antigravity.google/cli/install.sh | bash`.',
				)
				expect(run.agy).toStrictEqual([])
				expect(run.leftovers).toStrictEqual([])
			} finally {
				workspace.destroy()
			}
		},
	)

	it('registers the script behind the Claude Code cloud gate', () => {
		const command =
			'if [ "${CLAUDE_CODE_REMOTE:-}" = "true" ]; then "$CLAUDE_PROJECT_DIR"/scripts/antigravity.sh; fi'
		expect(parseJSON(readFileText(WORKSPACE_ROOT, '.claude/settings.json') ?? '')).toMatchObject({
			hooks: {
				SessionStart: expect.arrayContaining([
					expect.objectContaining({
						matcher: 'startup|resume',
						hooks: expect.arrayContaining([{ type: 'command', command, timeout: 300 }]),
					}),
				]),
			},
		})
	})
})

// Windows protocol cases run the in-process HTTP helper and need no installed executable.
// POSIX cases execute scripts/ollama.sh through their resolved shell.
describe.skipIf(process.platform !== 'win32' && resolveOllamaShell() === undefined)(
	'helpers Ollama setup protocol',
	() => {
		it('reuses a reachable daemon and serializes the selected model as JSON data', async () => {
			const server = await createOllamaServer()
			const model = 'model "quoted" \\ path'
			try {
				const result = await executeOllamaSetup(server.url.replace('http://', ''), model)
				expect(result.failed).toBe(false)
				expect(server.requests).toStrictEqual([
					{ method: 'GET', path: '/api/version', body: undefined },
					{ method: 'POST', path: '/api/show', body: { model } },
					{
						method: 'POST',
						path: '/api/chat',
						body: {
							model,
							messages: [{ role: 'user', content: 'hi' }],
							stream: false,
							think: false,
							keep_alive: '30m',
							options: { num_predict: 1 },
						},
					},
				])
			} finally {
				await server.destroy()
			}
		})

		it('pulls an absent model before completing the warm request', async () => {
			const server = await createOllamaServer({ present: false })
			const model = 'fixture-model'
			try {
				const result = await executeOllamaSetup(server.url, model)
				expect(result.failed).toBe(false)
				expect(server.requests).toStrictEqual([
					{ method: 'GET', path: '/api/version', body: undefined },
					{ method: 'POST', path: '/api/show', body: { model } },
					{ method: 'POST', path: '/api/pull', body: { model, stream: false } },
					{
						method: 'POST',
						path: '/api/chat',
						body: {
							model,
							messages: [{ role: 'user', content: 'hi' }],
							stream: false,
							think: false,
							keep_alive: '30m',
							options: { num_predict: 1 },
						},
					},
				])
			} finally {
				await server.destroy()
			}
		})

		it('fails when the warm response does not report completion', async () => {
			const server = await createOllamaServer({ warm: false })
			try {
				const result = await executeOllamaSetup(server.url, 'fixture-model')
				expect(result.failed).toBe(true)
				expect(server.requests.map((request) => request.path)).toStrictEqual([
					'/api/version',
					'/api/show',
					'/api/chat',
				])
			} finally {
				await server.destroy()
			}
		})

		it('fails when the pull response does not report completion', async () => {
			const server = await createOllamaServer({ present: false, pull: false })
			try {
				const result = await executeOllamaSetup(server.url, 'fixture-model')
				expect(result.failed).toBe(true)
				expect(server.requests.map((request) => request.path)).toStrictEqual([
					'/api/version',
					'/api/show',
					'/api/pull',
				])
			} finally {
				await server.destroy()
			}
		})

		it('classifies a numeric-prefix DNS hostname as non-loopback', async () => {
			const result = await executeOllamaSetup('http://127.example.invalid:11434', 'fixture-model')
			expect(result.failed).toBe(true)
			expect(result.stderr).toContain(
				'the configured endpoint is unreachable; local startup is limited to HTTP loopback',
			)
			expect(result.stderr).not.toContain('starting Ollama from Git Bash is unsupported')
		})

		// The fixture answers the readiness probe with a server error, so the script reads a
		// reachable loopback endpoint as unready and enters its local-startup branch. That is
		// the one branch that launches a daemon, and this case is what proves the helper's
		// `PATH` reaches no real `ollama`: the branch refuses at once with exit 127 instead of
		// starting a host daemon and holding the suite for the script's startup deadline.
		it('refuses an unready loopback endpoint rather than starting a host daemon', async () => {
			const server = await createOllamaServer({ status: { version: 503 } })
			try {
				const result = await executeOllamaSetup(server.url, 'fixture-model')
				expect(result.code).toBe(127)
				expect(result.expired).toBe(false)
				expect(result.stderr).toContain(
					'ollama is required to start an unreachable loopback endpoint',
				)
				expect(server.requests.map((request) => request.path)).toStrictEqual(['/api/version'])
			} finally {
				await server.destroy()
			}
		})

		// The case rewrites the fixture's address into the `::ffff:` form so the script reads a
		// non-loopback endpoint and refuses without launching a daemon, and it then asserts the
		// fixture answered. A host with no IPv6 stack refuses that `AF_INET6` connect with
		// `EAFNOSUPPORT`, so the request never arrives and the assertion measures the host, which
		// is what supportsMappedLoopback reports on.
		it('refuses redirected version readiness without starting a local daemon', async (context) => {
			context.skip(
				!(await supportsMappedLoopback()),
				'the host refuses an AF_INET6 connect with EAFNOSUPPORT, so the rewritten address reaches nothing',
			)
			const server = await createOllamaServer({ status: { version: 302 } })
			try {
				const host = server.url.replace('127.0.0.1', '[::ffff:127.0.0.1]')
				const result = await executeOllamaSetup(host, 'fixture-model')
				expect(result.failed).toBe(true)
				expect(result.stderr).toContain(
					'the configured endpoint is unreachable; local startup is limited to HTTP loopback',
				)
				expect(server.requests.map((request) => request.path)).toStrictEqual(['/api/version'])
			} finally {
				await server.destroy()
			}
		})

		it('refuses a redirected pull with a completed protocol body', async () => {
			const server = await createOllamaServer({ present: false, status: { pull: 302 } })
			try {
				const result = await executeOllamaSetup(server.url, 'fixture-model')
				expect(result.failed).toBe(true)
				expect(server.requests.map((request) => request.path)).toStrictEqual([
					'/api/version',
					'/api/show',
					'/api/pull',
				])
			} finally {
				await server.destroy()
			}
		})

		it('refuses a redirected warm response with a completed protocol body', async () => {
			const server = await createOllamaServer({ status: { warm: 302 } })
			try {
				const result = await executeOllamaSetup(server.url, 'fixture-model')
				expect(result.failed).toBe(true)
				expect(server.requests.map((request) => request.path)).toStrictEqual([
					'/api/version',
					'/api/show',
					'/api/chat',
				])
			} finally {
				await server.destroy()
			}
		})

		it('refuses malformed endpoint and model inputs before making a request', async () => {
			const server = await createOllamaServer()
			const credential = 'fixture-credential'
			try {
				const nested = await executeOllamaSetup(`${server.url}/nested`, 'fixture-model')
				const secured = await executeOllamaSetup(
					server.url.replace('http://', `http://${credential}@`),
					'fixture-model',
				)
				const emptyHost = await executeOllamaSetup('', 'fixture-model')
				const emptyModel = await executeOllamaSetup(server.url, '')
				expect(nested.failed).toBe(true)
				expect(secured.failed).toBe(true)
				expect(emptyHost.failed).toBe(true)
				expect(emptyModel.failed).toBe(true)
				expect(secured.stderr).not.toContain(credential)
				expect(server.requests).toStrictEqual([])
			} finally {
				await server.destroy()
			}
		})
	},
)

describe('matchesMissingPath', () => {
	it('reads only an ENOENT error as absence', () => {
		expect(matchesMissingPath(Object.assign(new Error('gone'), { code: 'ENOENT' }))).toBe(true)
		expect(matchesMissingPath(Object.assign(new Error('denied'), { code: 'EACCES' }))).toBe(false)
		expect(matchesMissingPath(new Error('gone'))).toBe(false)
		expect(matchesMissingPath('ENOENT')).toBe(false)
		expect(matchesMissingPath(undefined)).toBe(false)
	})

	it('answers every hostile value with false and never throws', () => {
		for (const hostile of buildHostileCases()) {
			expect(() => matchesMissingPath(hostile.value)).not.toThrow()
			expect(matchesMissingPath(hostile.value)).toBe(false)
		}
	})
})

describe('matchesProtectedPath path classification', () => {
	it.for(GIT_PATH_CASES)('`matchesGitPath` answers $matched for $label', (matchCase) => {
		expect(matchesGitPath(matchCase.path)).toBe(matchCase.matched)
	})

	it.for(PROTECTED_PATH_CASES)(
		'`matchesProtectedPath` answers $matched for $label',
		(matchCase) => {
			expect(matchesProtectedPath(matchCase.path)).toBe(matchCase.matched)
		},
	)

	it.for(SENSITIVE_PATH_CASES)(
		'`matchesSensitivePath` answers $matched for $label',
		(matchCase) => {
			expect(matchesSensitivePath(matchCase.path)).toBe(matchCase.matched)
		},
	)

	it('protects and refuses to vendor every path repository metadata owns', () => {
		for (const matchCase of GIT_PATH_CASES.filter((entry) => entry.matched)) {
			expect(matchesProtectedPath(matchCase.path)).toBe(true)
			expect(matchesSensitivePath(matchCase.path)).toBe(true)
		}
	})

	it('never protects or refuses a path this package plans and vendors', () => {
		for (const path of ['AGENTS.md', '.claude/rules/names.md', 'configs/src/tsconfig.core.json']) {
			expect(matchesProtectedPath(path)).toBe(false)
			expect(matchesSensitivePath(path)).toBe(false)
		}
	})
})

describe('matchesExecutablePath', () => {
	it('answers true for a declared path under either separator', () => {
		for (const path of EXECUTABLE_PATHS) {
			expect(matchesExecutablePath(path)).toBe(true)
			expect(matchesExecutablePath(path.replaceAll('/', '\\'))).toBe(true)
		}
	})

	it('answers false for every path the declaration does not name', () => {
		// Drawn from outside the declared set, including the shapes a predicate that
		// guessed from the directory or the extension would admit.
		for (const path of ['AGENTS.md', 'scripts', 'scripts/plain.sh', 'scripts/deps.sh.bak', '']) {
			expect(matchesExecutablePath(path)).toBe(false)
		}
	})

	it('declares exactly the vendored paths this repository records as executable', () => {
		// The drift guard. A new hook vendored without a declaration ships at 0644
		// into every target and dies when the target invokes it, which is the defect
		// this declaration exists to stop. Read from git's index, so the assertion
		// holds on a host that carries no executable bit as well as on one that does.
		const tracked = listExecutablePaths().filter((path) =>
			HOST_PATHS.some((vendored) => path === vendored || path.startsWith(`${vendored}/`)),
		)
		expect(tracked).toEqual([...EXECUTABLE_PATHS].sort())
		expect(tracked.length).toBeGreaterThan(0)
	})
})

describe('helpers vendored imports', () => {
	// A vendored module resolves in every workspace or it dies in the target that
	// received it, and what resolves everywhere is a `node:` module or a package
	// `BASE_DEV_DEPENDENCIES` declares. A declared Orkestrel package resolves in its
	// own checkout too, through the `exports` map its manifest publishes, so the set
	// this reads against is the declaration rather than the scope. Any other
	// `@orkestrel/*` package is undeclared wherever it lands.
	it('imports only Orkestrel packages every workspace declares from each vendored module', () => {
		const paths = HOST_PATHS.flatMap((path) => {
			const source = join(WORKSPACE_ROOT, path)
			if (!existsSync(source)) return []
			if (lstatSync(source).isDirectory()) {
				// A host directory contributes every module beneath it.
				return globSync('**/*.{ts,mts,cts,js,mjs,cjs}', { cwd: source }).map((nested) =>
					join(path, nested),
				)
			}
			// Only JavaScript and TypeScript module extensions can carry resolvable imports.
			return /\.[cm]?[jt]s$/u.test(path) ? [path] : []
		}).sort()
		// The controls, drawn from outside the vendored set, carry the specifier forms a
		// module writes, the form no reading resolves, and both sides of the ruling.
		// Without them a reader that extracts nothing and an allowlist that admits
		// everything each report the same clean vendored list. `control/quoted.ts` is
		// the rival reading: a text pattern matches the specifier its fixture quotes
		// and its comment names, and reports two imports a module that imports nothing
		// makes.
		const controls = [
			{ path: 'control/from.ts', content: "import { value } from '@orkestrel/test/server'" },
			{ path: 'control/dynamic.ts', content: 'await import(`@orkestrel/test/server`)' },
			{ path: 'control/guide.ts', content: "import { findDrift } from '@orkestrel/guide'" },
			{ path: 'control/contract.ts', content: "import { isRecord } from '@orkestrel/contract'" },
			{ path: 'control/console.ts', content: "import { render } from '@orkestrel/console'" },
			{
				path: 'control/quoted.ts',
				content:
					"const fixture = 'import { render } from \"@orkestrel/console\"'\n// import { render } from '@orkestrel/console'\nvoid fixture\n",
			},
			{ path: 'control/expression.ts', content: 'await import(`@orkestrel/${part}`)' },
		]
		expect(paths.length).toBeGreaterThan(0)
		expect(paths).toContain('tests/config.test.ts')
		expect(paths).not.toContain('tests/guides.test.ts')
		const modules = [
			...paths.map((path) => ({
				path,
				content: readFileSync(join(WORKSPACE_ROOT, path), 'utf8'),
				vendored: true,
			})),
			...controls.map((control) => ({ ...control, vendored: false })),
		]
		// Each import the parser reads is a line and whether its module reports it: a control
		// reports every import it makes, and a vendored module reports only one it cannot rule on.
		const rows = modules.flatMap((module) =>
			// The parser reads the imports the module makes. A pattern reads its text, so
			// it reports a specifier a string literal or a comment carries as an import,
			// and the vendored set holds both of those.
			readSpecifiers(module.content, module.path).flatMap((specifier) => {
				if (specifier === undefined) {
					// An argument assembled at runtime names no package to rule on, so the
					// proof reports the import rather than passing over it.
					return [
						{
							vendored: module.vendored,
							line: `${module.path}: unreadable import`,
							reported: true,
						},
					]
				}
				if (!specifier.startsWith('@orkestrel/')) return []
				// A subpath names no package of its own, so the ruling reads the scope and
				// the first segment: `@orkestrel/test/server` is declared when
				// `@orkestrel/test` is.
				const declared = Object.hasOwn(
					BASE_DEV_DEPENDENCIES,
					specifier.split('/').slice(0, 2).join('/'),
				)
				return module.vendored
					? [{ vendored: true, line: `${module.path}: ${specifier}`, reported: !declared }]
					: [
							{
								vendored: false,
								line: `${module.path}: ${specifier} ${declared ? 'declared' : 'undeclared'}`,
								reported: true,
							},
						]
			}),
		)
		const imported = rows
			.filter(({ vendored, reported }) => vendored && reported)
			.map(({ line }) => line)
		const controlled = rows.filter(({ vendored }) => !vendored).map(({ line }) => line)
		expect(controlled).toStrictEqual([
			'control/from.ts: @orkestrel/test/server declared',
			'control/dynamic.ts: @orkestrel/test/server declared',
			'control/guide.ts: @orkestrel/guide declared',
			'control/contract.ts: @orkestrel/contract declared',
			'control/console.ts: @orkestrel/console undeclared',
			'control/expression.ts: unreadable import',
		])
		expect(imported).toEqual([])
	})
})

describe('helpers vendored inventory', () => {
	// A target receives one canon path, the catalog agent file, and reads the rest
	// out of the installed package. The committed inventory is where the whole
	// canon's arrival in the published root is visible.
	// `tests/config.test.ts` holds this file equal to a fresh stage, which
	// makes a storage name here a statement about what a release ships. The names are
	// storage spellings: `pathToStorage` strips the dot that opens each segment.
	it('records every instruction-canon root the published fallback serves', () => {
		const inventory: unknown = JSON.parse(
			readFileSync(join(WORKSPACE_ROOT, HOST_INVENTORY_PATH), 'utf8'),
		)
		if (!isRecord(inventory) || !arrayOf(isRecord)(inventory.entries)) {
			throw new Error('The committed host inventory carries no entry list')
		}
		const storage = inventory.entries.flatMap((entry) =>
			isString(entry.storage) ? [entry.storage] : [],
		)
		expect(storage.length).toBe(inventory.entries.length)
		for (const name of [
			'AGENTS.md',
			'claude/AGENTS.md',
			'agents/orchestration.md',
			'agents/orchestration/engines.md',
			'agents/orchestration/plan.md',
			'agents/orchestration/rounds.md',
			'agents/orchestration/sessions.md',
			'agents/orchestration/workspace.md',
			'agents/skills/orkestrel-falsify/SKILL.md',
			'agents/templates/brief.md',
			'agents/transports/codex.md',
			'claude/rules/names.md',
			'claude/skills/orkestrel-falsify/SKILL.md',
		]) {
			expect(storage).toContain(name)
		}
		// The controls, drawn from outside the staged population: a manifest this
		// checkout carries at its root and an operator's own harness settings beside a
		// vendored file of nearly the same name. Neither is staged, so the membership
		// above is the inventory's selection rather than every path in the checkout.
		expect(existsSync(join(WORKSPACE_ROOT, 'package.json'))).toBe(true)
		expect(storage).not.toContain('package.json')
		expect(storage).toContain('claude/settings.json')
		expect(storage).not.toContain('claude/settings.local.json')
	})
})

describe('pathToStorage', () => {
	it.for(STORAGE_PATH_CASES)('maps $label to its storage name', (storageCase) => {
		expect(pathToStorage(storageCase.path)).toBe(storageCase.storage)
	})

	it('produces a name npm packs, never a leading-dot entry', () => {
		for (const storageCase of STORAGE_PATH_CASES) {
			for (const segment of storageCase.storage.split('/')) {
				expect(segment.startsWith('.')).toBe(false)
			}
		}
	})

	it('keeps a dotted root file apart from its undotted sibling', () => {
		expect(pathToStorage('.gitignore')).not.toBe(pathToStorage('gitignore'))
	})

	// The pointer sends a reader without a sibling checkout into the installed
	// package, where each canon file sits under its storage name rather than under
	// the path a target used to carry. The spelling is pinned by the projection
	// that decides it, so a change to that projection reddens the pointer instead
	// of leaving a reader following a path nothing resolves.
	it('spells the installed fallback the pointer body sends a reader to', () => {
		const installed = 'node_modules/@orkestrel/scaffold/dist/host'
		const agents = ARTIFACT_TEMPLATES.docs.agents
		expect(agents).toContain(`${installed}/${pathToStorage('AGENTS.md')}`)
		expect(agents).toContain(`${installed}/${pathToStorage('.agents/orchestration.md')}`)
		expect(agents).toContain(`${installed}/${pathToStorage('.claude/rules')}/`)
		// The control the claim needs: the target-relative spelling is a different
		// string, and a pointer carrying it would send the reader nowhere.
		expect(pathToStorage('.agents/orchestration.md')).not.toBe('.agents/orchestration.md')
		expect(agents).not.toContain(`${installed}/.agents/orchestration.md`)
	})
})

describe('computeDigest', () => {
	it.for(DIGEST_CASES)('answers the published digest of $label', (digestCase) => {
		expect(computeDigest(digestCase.content)).toBe(digestCase.digest)
	})

	it('answers the same digits on every call and different digits for different text', () => {
		expect(computeDigest('scaffold')).toBe(computeDigest('scaffold'))
		expect(computeDigest('scaffold')).not.toBe(computeDigest('scaffolds'))
	})
})

describe('hexToDigest', () => {
	it('digests the exact bytes represented by hexadecimal text', () => {
		expect(hexToDigest('')).toBe(computeDigest(''))
		expect(hexToDigest('68690a')).toBe(computeDigest('hi\n'))
	})

	it('refuses text that does not state exact lowercase hexadecimal bytes', () => {
		expect(captureScaffoldCode(() => hexToDigest('0'))).toBe('INVALID')
		expect(captureScaffoldCode(() => hexToDigest('FF'))).toBe('INVALID')
	})
})

describe('decodeHexText', () => {
	it('decodes single-byte and multi-byte UTF-8 to the text it encodes', () => {
		expect(decodeHexText('68690a')).toBe('hi\n')
		expect(decodeHexText('e282ac0a')).toBe('€\n')
	})

	it('decodes empty hex as empty text rather than as absence', () => {
		expect(decodeHexText('')).toBe('')
	})

	it('answers undefined for bytes that are not strict UTF-8', () => {
		expect(decodeHexText('fffe00')).toBeUndefined()
		expect(decodeHexText('e282')).toBeUndefined()
		expect(decodeHexText('c0af')).toBeUndefined()
	})

	it('throws INVALID for input that is not exact lowercase hexadecimal', () => {
		expect(captureScaffoldCode(() => decodeHexText('0'))).toBe('INVALID')
		expect(captureScaffoldCode(() => decodeHexText('FF'))).toBe('INVALID')
		expect(captureScaffoldCode(() => decodeHexText('zz'))).toBe('INVALID')
	})
})

describe('computeManifestDigest', () => {
	it('changes when membership changes and holds when it does not', () => {
		const entries = [buildHostManifestEntry()]
		const first = computeManifestDigest(entries, ['.claude'], [])
		expect(computeManifestDigest([buildHostManifestEntry()], ['.claude'], [])).toBe(first)
		expect(computeManifestDigest(entries, [], [])).not.toBe(first)
		expect(computeManifestDigest([], ['.claude'], [])).not.toBe(first)
		expect(
			computeManifestDigest([buildHostManifestEntry({ executable: true })], ['.claude'], []),
		).not.toBe(first)
		expect(
			computeManifestDigest(
				[buildHostManifestEntry({ digest: computeDigest('changed') })],
				['.claude'],
				[],
			),
		).not.toBe(first)
	})

	it('reads order as part of the membership it authenticates', () => {
		const first = buildHostManifestEntry({ storage: 'a', destination: 'a' })
		const second = buildHostManifestEntry({ storage: 'b', destination: 'b' })
		expect(computeManifestDigest([first, second], [], [])).not.toBe(
			computeManifestDigest([second, first], [], []),
		)
		expect(computeManifestDigest([], ['a', 'b'], [])).not.toBe(
			computeManifestDigest([], ['b', 'a'], []),
		)
	})

	it('reads exactly the declared fields and nothing a caller added', () => {
		// Built through a variable so the extra field survives to the runtime call
		// instead of being refused by the excess-property check at the literal.
		const extended = { ...buildHostManifestEntry(), note: 'added' }
		expect(computeManifestDigest([extended], [], [])).toBe(
			computeManifestDigest([buildHostManifestEntry()], [], []),
		)
	})

	it('leaves the lists it was handed exactly as it found them', () => {
		const entries = [buildHostManifestEntry()]
		const roots = ['.claude']
		computeManifestDigest(entries, roots, [])
		expect(entries).toEqual([buildHostManifestEntry()])
		expect(roots).toEqual(['.claude'])
	})
})

describe('isPhysicalFile physical shape', () => {
	it('requires every file path segment to match its on-disk case exactly', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const exact = workspace.write('src/bin/main.ts', 'export {}\n')
			const folded = join(workspace.path, 'src/bin/Main.ts')
			const absent = join(workspace.path, 'src/bin/absent.ts')
			expect(existsSync(exact)).toBe(true)
			expect(isExactCaseFile(exact)).toBe(true)
			expect(isExactCaseFile(folded)).toBe(false)
			expect(isExactCaseFile(absent)).toBe(false)
			// The limit, executable rather than stated in prose, and stated against the
			// host this run measured rather than the host the suite was written on.
			// Where the directory folds case the recased name resolves, so the refusal
			// above is a case verdict no existence check could produce. Where it does
			// not, that name is absent, the refusals are one condition, and
			// the assertions above would equally hold for a guard that only called
			// `existsSync` — the gap a case-folding host closes.
			expect(existsSync(folded)).toBe(CASE_INSENSITIVE)
			expect(existsSync(absent)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('accepts a plain file and a plain directory and refuses each other', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const file = workspace.write('AGENTS.md', 'hi\n')
			const directory = workspace.ensure('guides')
			expect(isPhysicalFile(file)).toBe(true)
			expect(isPhysicalDirectory(file)).toBe(false)
			expect(isPhysicalDirectory(directory)).toBe(true)
			expect(isPhysicalFile(directory)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an absent path without throwing', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(isPhysicalFile(join(workspace.path, 'absent.md'))).toBe(false)
			expect(isPhysicalDirectory(join(workspace.path, 'absent'))).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a file that shares its bytes with a second name', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const file = workspace.write('AGENTS.md', 'hi\n')
			expect(isPhysicalFile(file)).toBe(true)
			linkSync(file, join(workspace.path, 'CLAUDE.md'))
			expect(isPhysicalFile(file)).toBe(false)
			expect(isPhysicalFile(join(workspace.path, 'CLAUDE.md'))).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a redirected directory rather than following it', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const real = workspace.ensure('guides')
			const link = workspace.link('mirror', real)
			expect(isPhysicalDirectory(real)).toBe(true)
			expect(isPhysicalDirectory(link)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})
})

describe('computeFileDigest', () => {
	it('digests exact file bytes and agrees with the text digest', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const file = workspace.write('AGENTS.md', 'hi\n')
			expect(computeFileDigest(file)).toBe(computeDigest('hi\n'))
		} finally {
			workspace.destroy()
		}
	})

	it('answers undefined for an absent path, a directory, and a linked file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(computeFileDigest(join(workspace.path, 'absent.md'))).toBeUndefined()
			expect(computeFileDigest(workspace.ensure('guides'))).toBeUndefined()
			const file = workspace.write('AGENTS.md', 'hi\n')
			linkSync(file, join(workspace.path, 'CLAUDE.md'))
			expect(computeFileDigest(file)).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('digests content larger than one read buffer', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const content = 'a'.repeat(200_000)
			const file = workspace.write('big.md', content)
			expect(computeFileDigest(file)).toBe(computeDigest(content))
		} finally {
			workspace.destroy()
		}
	})
})

describe('resolveRealPath', () => {
	it('resolves an existing directory to a path that resolves to itself', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const resolved = resolveRealPath(workspace.path)
			expect(resolved).toBeDefined()
			expect(resolveRealPath(resolved ?? '')).toBe(resolved)
		} finally {
			workspace.destroy()
		}
	})

	it('keeps the segments that do not exist yet', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(resolveRealPath(join(workspace.path, 'packages', 'new'))).toBe(
				join(resolveRealPath(workspace.path) ?? '', 'packages', 'new'),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('follows a link in the existing prefix to where it really points', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const real = workspace.ensure('real')
			workspace.link('mirror', real)
			expect(resolveRealPath(join(workspace.path, 'mirror', 'new.md'))).toBe(
				join(resolveRealPath(real) ?? '', 'new.md'),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('resolves the target of a dangling link and keeps its absent suffix', () => {
		const outside = createScratch({ prefix: SCRATCH_PREFIX })
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.link('mirror', join(outside.path, 'absent'))
			expect(resolveRealPath(join(workspace.path, 'mirror'))).toBe(
				join(resolveRealPath(outside.path) ?? '', 'absent'),
			)
			expect(resolveRealPath(join(workspace.path, 'mirror', 'new.md'))).toBe(
				join(resolveRealPath(outside.path) ?? '', 'absent', 'new.md'),
			)
			// The control is a plain absent name, outside the redirected population.
			// It proves the same suffix preservation without exercising a link.
			expect(resolveRealPath(join(workspace.path, 'absent', 'new.md'))).toBe(
				join(resolveRealPath(workspace.path) ?? '', 'absent', 'new.md'),
			)
		} finally {
			workspace.destroy()
			outside.destroy()
		}
	})

	it('refuses text that is not a host path', () => {
		expect(resolveRealPath('')).toBeUndefined()
		expect(resolveRealPath('project/nul')).toBeUndefined()
		expect(resolveRealPath('project/a>b')).toBeUndefined()
	})
})

describe('climbRealPath', () => {
	it('climbs at every depth through the ceiling and refuses the next', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const real = realpathSync(workspace.path)
			expect(climbRealPath(workspace.path, [], 0)).toBe(real)
			expect(climbRealPath(workspace.path, [], MAX_PATH_DEPTH)).toBe(real)
			expect(climbRealPath(workspace.path, [], MAX_PATH_DEPTH + 1)).toBeUndefined()
			// Each absent segment is one step, so two absent segments need two steps of depth left.
			const absent = join(workspace.path, 'a', 'b')
			expect(climbRealPath(absent, [], MAX_PATH_DEPTH - 2)).toBe(join(real, 'a', 'b'))
			expect(climbRealPath(absent, [], MAX_PATH_DEPTH - 1)).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('joins the absent segments it climbs past and the pending ones it was given', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const real = realpathSync(workspace.path)
			expect(climbRealPath(join(workspace.path, 'a', 'b'), [], 0)).toBe(join(real, 'a', 'b'))
			expect(climbRealPath(workspace.path, ['x', 'y'], 0)).toBe(join(real, 'x', 'y'))
			expect(climbRealPath(join(workspace.path, 'a'), ['y'], 0)).toBe(join(real, 'a', 'y'))
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a depth that is not a safe integer from 0 through the ceiling', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(climbRealPath(workspace.path, [], -1)).toBeUndefined()
			expect(climbRealPath(workspace.path, [], 0.5)).toBeUndefined()
			expect(climbRealPath(workspace.path, [], Number.NaN)).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})
})

describe('collectIndexed', () => {
	it('places each result at its index and leaves an index no entry names a hole', () => {
		const result = collectIndexed([
			[2, 'C'],
			[0, 'A'],
		])
		expect(result).toStrictEqual(Object.assign([], { 0: 'A', 2: 'C' }))
		expect(result).toHaveLength(3)
		expect(1 in result).toBe(false)
		expect(collectIndexed([])).toStrictEqual([])
	})
})

describe('resolveContainedPath', () => {
	it('answers the path the caller named, not a resolved form', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(resolveContainedPath(workspace.path, 'guides/router.md')).toBe(
				join(workspace.path, 'guides', 'router.md'),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a lexical escape and every off-contract argument', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(resolveContainedPath(workspace.path, '../secrets')).toBeUndefined()
			expect(resolveContainedPath(workspace.path, 'guides/../../secrets')).toBeUndefined()
			expect(resolveContainedPath(workspace.path, '/etc/passwd')).toBeUndefined()
			expect(resolveContainedPath(workspace.path, 'guides\\router.md')).toBeUndefined()
			expect(resolveContainedPath(workspace.path, '')).toBeUndefined()
			expect(resolveContainedPath('', 'guides/router.md')).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a real link that points out of the root', () => {
		const outside = createScratch({ prefix: SCRATCH_PREFIX })
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			outside.write('secrets.md', 'secret\n')
			workspace.link('escape', outside.path)
			expect(resolveContainedPath(workspace.path, 'escape/secrets.md')).toBeUndefined()
			// The control: the same file reads perfectly well through its own root,
			// so the refusal above is containment rather than an unreadable file.
			expect(readFileHex(outside.path, 'secrets.md')).toBeDefined()
		} finally {
			workspace.destroy()
			outside.destroy()
		}
	})

	it('decides dangling links by their target containment', () => {
		const outside = createScratch({ prefix: SCRATCH_PREFIX })
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.link('escape', join(outside.path, 'absent'))
			expect(resolveContainedPath(workspace.path, 'escape/router.md')).toBeUndefined()
			expect(resolveContainedPath(workspace.path, 'escape')).toBeUndefined()
			workspace.link('future', join(workspace.path, 'inside/future.md'))
			expect(resolveContainedPath(workspace.path, 'future')).toBe(join(workspace.path, 'future'))
			// The control is a plain absent path, outside the link population.
			expect(resolveContainedPath(workspace.path, 'guides/router.md')).toBe(
				join(workspace.path, 'guides', 'router.md'),
			)
		} finally {
			workspace.destroy()
			outside.destroy()
		}
	})

	// A relative link target is the one vector this suite cannot build on Windows.
	// Node resolves a junction's target with `path.resolve(linkPath, '..', target)`
	// and that collapse is lexical: it eats `..` as a string without following the
	// link the segment sits behind. `hop/../secret` therefore names a sibling of the
	// link on Windows and the traversal never crosses `hop` at all, so the escape
	// this refusal answers cannot be expressed there. The containment law itself is
	// measured on every host by the test below it.
	it.skipIf(process.platform === 'win32')(
		'refuses a dangling link whose target crosses a link with parent traversal',
		() => {
			const outside = createScratch({ prefix: SCRATCH_PREFIX })
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				workspace.link('hop', outside.ensure('deep'))
				workspace.link('link', 'hop/../secret')
				// The refusal returns no path, so no caller can write through it; the existence fields read
				// that resolving the link created nothing on either side.
				const admitted = resolveContainedPath(workspace.path, 'link')
				expect({
					admitted,
					inside: existsSync(join(workspace.path, 'secret')),
					outside: existsSync(join(outside.path, 'secret')),
					bytes: existsSync(join(outside.path, 'secret')) ? outside.read('secret') : undefined,
				}).toEqual({ admitted: undefined, inside: false, outside: false, bytes: undefined })
			} finally {
				workspace.destroy()
				outside.destroy()
			}
		},
	)

	it('refuses a dangling link that leaves the root and admits one that stays inside', () => {
		const outside = createScratch({ prefix: SCRATCH_PREFIX })
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.link('straight', join(outside.path, 'absent'))
			expect(resolveContainedPath(workspace.path, 'straight')).toBeUndefined()
			workspace.link('future', join(workspace.path, 'inside/future.md'))
			expect(resolveContainedPath(workspace.path, 'future')).toBe(join(workspace.path, 'future'))
		} finally {
			workspace.destroy()
			outside.destroy()
		}
	})

	it('admits a real link that stays inside the root', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const real = workspace.ensure('real')
			workspace.link('mirror', real)
			workspace.write('real/router.md', '# Router\n')
			expect(resolveContainedPath(workspace.path, 'mirror/router.md')).toBe(
				join(workspace.path, 'mirror', 'router.md'),
			)
		} finally {
			workspace.destroy()
		}
	})
})

describe('isVacant', () => {
	it('accepts an absent target and an empty one', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(isVacant(join(workspace.path, 'absent'))).toBe(true)
			expect(isVacant(workspace.ensure('empty'))).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('accepts a target holding nothing but its own repository metadata', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('checkout')
			workspace.ensure('checkout/.git')
			expect(isVacant(target)).toBe(true)
			workspace.write('checkout/README.md', '# Sample\n')
			expect(isVacant(target)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a target holding one unrelated dotted entry', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('checkout')
			workspace.ensure('checkout/.github')
			expect(isVacant(target)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a metadata name that is a file rather than a directory', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('checkout')
			workspace.write('checkout/.git', 'gitdir: elsewhere\n')
			expect(isVacant(target)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a file, a redirected directory, and text that is not a host path', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(isVacant(workspace.write('AGENTS.md', 'hi\n'))).toBe(false)
			expect(isVacant(workspace.link('mirror', workspace.ensure('empty')))).toBe(false)
			expect(isVacant('')).toBe(false)
			expect(isVacant('project/nul')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})
})

describe('listFiles', () => {
	it('answers every descendant file as a sorted root-relative path', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('b.md', 'b\n')
			workspace.write('a/deep/c.md', 'c\n')
			workspace.write('a/b.md', 'b\n')
			workspace.ensure('empty')
			expect(listFiles(workspace.path)).toEqual(['a/b.md', 'a/deep/c.md', 'b.md'])
		} finally {
			workspace.destroy()
		}
	})

	it('answers an absent root with the empty list', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(listFiles(join(workspace.path, 'absent'))).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('answers an existing empty root with the empty list', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(listFiles(workspace.ensure('empty'))).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('throws INVALID for a root that is not a host path', () => {
		expect(captureScaffoldCode(() => listFiles('project/nul'))).toBe('INVALID')
	})

	it('throws TARGET for a root that is a file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const file = workspace.write('AGENTS.md', 'hi\n')
			expect(captureScaffoldCode(() => listFiles(file))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('throws rather than truncating past the depth one path may carry', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const shallow = Array.from({ length: MAX_PATH_DEPTH - 2 }, () => 'a').join('/')
			workspace.write(`${shallow}/leaf.md`, 'leaf\n')
			expect(listFiles(workspace.path)).toEqual([`${shallow}/leaf.md`])
			workspace.write(`${shallow}/a/a/a/leaf.md`, 'leaf\n')
			expect(captureScaffoldCode(() => listFiles(workspace.path))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('lists a redirected directory as one entry rather than walking through it', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const real = workspace.ensure('real')
			workspace.write('real/router.md', '# Router\n')
			workspace.link('mirror', real)
			expect(listFiles(workspace.path)).toEqual(['mirror', 'real/router.md'])
		} finally {
			workspace.destroy()
		}
	})
})

describe('listDirectories', () => {
	it('answers every descendant directory as a sorted root-relative path', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('b/leaf.md', 'leaf\n')
			workspace.ensure('a/deep/deeper')
			workspace.write('root.md', 'root\n')
			expect(listDirectories(workspace.path)).toEqual(['a', 'a/deep', 'a/deep/deeper', 'b'])
		} finally {
			workspace.destroy()
		}
	})

	it('reports the directory holding no file that a file walk cannot see', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('filled/leaf.md', 'leaf\n')
			workspace.ensure('empty')
			// The bijection: a file inventory reports only the filled branch, so the
			// empty one exists in the tree and nowhere in `listFiles`.
			expect(listFiles(workspace.path)).toEqual(['filled/leaf.md'])
			expect(listDirectories(workspace.path)).toEqual(['empty', 'filled'])
		} finally {
			workspace.destroy()
		}
	})

	it('answers an absent root and an existing empty root with the empty list', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(listDirectories(join(workspace.path, 'absent'))).toEqual([])
			expect(listDirectories(workspace.ensure('empty'))).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('throws INVALID for a root that is not a host path', () => {
		expect(captureScaffoldCode(() => listDirectories('project/nul'))).toBe('INVALID')
	})

	it('throws TARGET for a root that is a file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const file = workspace.write('AGENTS.md', 'hi\n')
			expect(captureScaffoldCode(() => listDirectories(file))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('throws rather than truncating past the depth one path may carry', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const shallow = Array.from({ length: MAX_PATH_DEPTH - 2 }, () => 'a').join('/')
			workspace.ensure(shallow)
			expect(listDirectories(workspace.path).length).toBe(MAX_PATH_DEPTH - 2)
			workspace.ensure(`${shallow}/a/a/a`)
			expect(captureScaffoldCode(() => listDirectories(workspace.path))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('leaves a redirected directory unlisted and unwalked', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const real = workspace.ensure('real')
			workspace.ensure('real/nested')
			workspace.link('mirror', real)
			// The control: the same directories read perfectly well through the path
			// they really sit at, so the omission is the link rather than an unread
			// tree.
			expect(listDirectories(workspace.path)).toEqual(['real', 'real/nested'])
		} finally {
			workspace.destroy()
		}
	})
})

describe('listCanonPaths', () => {
	it('lists a held canon file and expands a held canon directory by file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('.agents/orchestration.md', 'contract\n')
			workspace.write('.claude/agents/orkestrel.md', 'catalog\n')
			workspace.write('.claude/agents/planner.md', 'role\n')
			workspace.write('.claude/rules/names.md', 'rule\n')
			// The control sits outside the canon membership while inside the group the
			// call selects, so a filter reading the group alone would list it. Its
			// absence is what proves the membership rule and not the group filter
			// decided the answer.
			workspace.write('.claude/settings.json', '{}\n')
			expect(listCanonPaths(workspace.path, ['orchestration'])).toEqual([
				'.agents/orchestration.md',
				'.claude/agents/orkestrel.md',
				'.claude/agents/planner.md',
				'.claude/rules/names.md',
			])
			expect(isCanonPath('.claude/settings.json')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('lists only the held canon paths whose group the caller selects', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('AGENTS.md', 'pointer\n')
			workspace.write('.agents/orchestration.md', 'contract\n')
			expect(listCanonPaths(workspace.path, ['docs'])).toEqual(['AGENTS.md'])
			expect(listCanonPaths(workspace.path, ['orchestration'])).toEqual([
				'.agents/orchestration.md',
			])
			expect(listCanonPaths(workspace.path, ['tests'])).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('answers the empty list for a target holding no canon path and for an absent one', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('guides/scaffold.md', 'guide\n')
			workspace.ensure('.claude/agents')
			expect(listCanonPaths(workspace.path, [...ARTIFACT_GROUPS])).toEqual([])
			expect(listCanonPaths(join(workspace.path, 'absent'), [...ARTIFACT_GROUPS])).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	// A file symbolic link needs the symbolic-link privilege on Windows, and the junction fallback
	// points only at a directory, so the case runs where supportsFileLinks reports the host grants it.
	it.skipIf(!supportsFileLinks())(
		'lists a canon path a target really holds and not one it redirects to',
		() => {
			const workspace = createScratch({ prefix: SCRATCH_PREFIX })
			try {
				const real = workspace.write('kept/orchestration.md', 'contract\n')
				workspace.ensure('.agents')
				workspace.link('.agents/orchestration.md', real)
				expect(listCanonPaths(workspace.path, ['orchestration'])).toEqual([])
				// The control: the same bytes written at the same path rather than linked
				// to it are listed, so the omission is the redirection and not an unread
				// member.
				workspace.remove('.agents/orchestration.md')
				workspace.write('.agents/orchestration.md', 'contract\n')
				expect(listCanonPaths(workspace.path, ['orchestration'])).toEqual([
					'.agents/orchestration.md',
				])
			} finally {
				workspace.destroy()
			}
		},
	)
})

describe('listWrapperPaths', () => {
	it('lists exactly the wrappers scaffold names and no authored neighbor', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			for (const path of WRAPPER_POPULATION) workspace.write(path, 'export {}\n')
			// Each control sits under a read directory or shares the configs group, so a directory
			// listing or a group filter alone would answer it.
			for (const path of [
				'configs/app/vite.demo.config.ts',
				'configs/app/other.config.ts',
				'configs/src/vite.print.config.ts',
				'configs/src/tsconfig.print.json',
				'configs/agents/tsconfig.skills.json',
				'configs/helpers.ts',
				'configs/browsers.ts',
				'tsconfig.json',
				'vite.config.ts',
			]) {
				workspace.write(path, 'export {}\n')
			}
			expect(listWrapperPaths(workspace.path, ['configs']).toSorted()).toEqual(WRAPPER_POPULATION)
		} finally {
			workspace.destroy()
		}
	})

	it('lists only the wrappers a target holds, and nothing when the plan skips their group', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('configs/app/tsconfig.server.json', '{}\n')
			workspace.write('configs/src/vite.core.config.ts', 'export {}\n')
			expect(listWrapperPaths(workspace.path, ['configs']).toSorted()).toEqual([
				'configs/app/tsconfig.server.json',
				'configs/src/vite.core.config.ts',
			])
			expect(listWrapperPaths(workspace.path, ['tests', 'orchestration'])).toEqual([])
			expect(listWrapperPaths(workspace.path, [])).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('answers the empty list for a target holding no wrapper and for an absent one', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.ensure('configs/app')
			expect(listWrapperPaths(workspace.path, [...ARTIFACT_GROUPS])).toEqual([])
			expect(listWrapperPaths(join(workspace.path, 'absent'), [...ARTIFACT_GROUPS])).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('reads a name only in its exact case, and a directory in place of a wrapper as no wrapper', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('configs/app/vite.Journey.config.ts', 'export {}\n')
			workspace.ensure('configs/app/tsconfig.core.json')
			expect(listWrapperPaths(workspace.path, ['configs'])).toEqual([])
			// The control: the exact spelling is listed from the same directory.
			workspace.remove('configs/app/vite.Journey.config.ts')
			workspace.write('configs/app/vite.journey.config.ts', 'export {}\n')
			expect(listWrapperPaths(workspace.path, ['configs'])).toEqual([
				'configs/app/vite.journey.config.ts',
			])
		} finally {
			workspace.destroy()
		}
	})

	// A directory link resolves on every host through the junction fallback, and the resolved
	// directory sits outside the target, so the containment law decides the answer.
	it('lists no wrapper the target reaches through a directory link out of itself', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('outside/app/tsconfig.core.json', '{}\n')
			workspace.ensure('target')
			const target = join(workspace.path, 'target')
			workspace.link('target/configs', join(workspace.path, 'outside'))
			expect(listWrapperPaths(target, ['configs'])).toEqual([])
			// The control: the same file held inside the target is listed.
			workspace.remove('target/configs')
			workspace.write('target/configs/app/tsconfig.core.json', '{}\n')
			expect(listWrapperPaths(target, ['configs'])).toEqual(['configs/app/tsconfig.core.json'])
		} finally {
			workspace.destroy()
		}
	})
})

describe('listAncestors', () => {
	it('lists a relative path, then each directory above it, ending at the dot', () => {
		expect(listAncestors('notes/entry/file.md')).toEqual([
			'notes/entry/file.md',
			'notes/entry',
			'notes',
			'.',
		])
		expect(listAncestors('file.md')).toEqual(['file.md', '.'])
		expect(listAncestors('.')).toEqual(['.'])
	})

	it('ends an absolute path at its filesystem root, whichever host reads it', () => {
		const root = parse(process.cwd()).root
		const path = join(root, 'a', 'b')
		expect(listAncestors(path)).toEqual([path, join(root, 'a'), root])
		expect(listAncestors(root)).toEqual([root])
	})

	it('derives each entry from the one before it with no filesystem read', () => {
		const ancestors = listAncestors(join('absent', 'segment', 'deeper', 'file.md'))
		expect(ancestors.slice(1)).toEqual(ancestors.slice(0, -1).map((ancestor) => dirname(ancestor)))
		expect(dirname(ancestors.at(-1) ?? '')).toBe(ancestors.at(-1))
	})

	it('stops at the limit it is given and lists the path alone for a limit below two', () => {
		expect(listAncestors('a/b/c/d', 3)).toEqual(['a/b/c/d', 'a/b/c', 'a/b'])
		expect(listAncestors('a/b/c/d', 1)).toEqual(['a/b/c/d'])
		expect(listAncestors('a/b/c/d', 0)).toEqual(['a/b/c/d'])
		expect(listAncestors('a/b', 10)).toEqual(['a/b', 'a', '.'])
	})
})

describe('pruneEmptiedDirectories', () => {
	it('refuses a hole in the removed paths as the path it reads as', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.ensure('notes')
			const removed = buildSparse(2, new Map([[1, 'notes/entry.md']]))
			expect(() => pruneEmptiedDirectories(workspace.path, removed)).toThrow(TypeError)
			expect(listDirectories(workspace.path)).toEqual(['notes'])
		} finally {
			workspace.destroy()
		}
	})

	it('takes an emptied chain deepest first', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('skills/falsify/references/brief.md', 'brief\n')
			workspace.remove('skills/falsify/references/brief.md')
			expect(
				pruneEmptiedDirectories(workspace.path, ['skills/falsify/references/brief.md']),
			).toEqual(['skills/falsify/references', 'skills/falsify', 'skills'])
			expect(listDirectories(workspace.path)).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('leaves a directory still holding an unrelated file standing', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('rules/kept.md', 'kept\n')
			workspace.write('rules/gone.md', 'gone\n')
			workspace.remove('rules/gone.md')
			expect(pruneEmptiedDirectories(workspace.path, ['rules/gone.md'])).toEqual([])
			expect(listFiles(workspace.path)).toEqual(['rules/kept.md'])
		} finally {
			workspace.destroy()
		}
	})

	it('leaves a directory holding a surviving subdirectory standing', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('agents/roles/planner.md', 'role\n')
			workspace.write('agents/skills/falsify/brief.md', 'brief\n')
			workspace.remove('agents/skills/falsify/brief.md')
			// `agents` is an ancestor of the emptied chain and holds `roles`, so the
			// chain goes and the branch outside it stops the walk there.
			expect(pruneEmptiedDirectories(workspace.path, ['agents/skills/falsify/brief.md'])).toEqual([
				'agents/skills/falsify',
				'agents/skills',
			])
			expect(listDirectories(workspace.path)).toEqual(['agents', 'agents/roles'])
		} finally {
			workspace.destroy()
		}
	})

	it('leaves a candidate that escapes the target standing', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('project')
			workspace.ensure('outside')
			expect(pruneEmptiedDirectories(target, ['../outside/entry.md'])).toEqual([])
			// The control: the same empty directory named from inside the target is
			// taken, so the omission is the escape and not an unread candidate.
			workspace.ensure('project/inside')
			expect(pruneEmptiedDirectories(target, ['inside/entry.md'])).toEqual(['inside'])
			expect(listDirectories(workspace.path)).toEqual(['outside', 'project'])
		} finally {
			workspace.destroy()
		}
	})

	it('answers the empty list for an absent target', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(pruneEmptiedDirectories(join(workspace.path, 'absent'), ['notes/entry.md'])).toEqual(
				[],
			)
		} finally {
			workspace.destroy()
		}
	})
})

describe('readFileHex and readFileText', () => {
	it('reads exact bytes and the text they decode to', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('AGENTS.md', 'hi\n')
			expect(readFileHex(workspace.path, 'AGENTS.md')).toBe('68690a')
			expect(readFileText(workspace.path, 'AGENTS.md')).toBe('hi\n')
		} finally {
			workspace.destroy()
		}
	})

	it('reads multi-byte content as its exact UTF-8 bytes', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('AGENTS.md', '€\n')
			expect(readFileHex(workspace.path, 'AGENTS.md')).toBe('e282ac0a')
			expect(readFileText(workspace.path, 'AGENTS.md')).toBe('€\n')
		} finally {
			workspace.destroy()
		}
	})

	it('reads every byte value as its two lowercase digits', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const values = Array.from({ length: 256 }, (_, value) => value)
			writeFileSync(workspace.write('values.bin', ''), Buffer.from(values))
			expect(readFileHex(workspace.path, 'values.bin')).toBe(
				values.map((value) => value.toString(16).padStart(2, '0')).join(''),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('reads an empty file as empty bytes rather than as absence', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('empty.md', '')
			expect(readFileHex(workspace.path, 'empty.md')).toBe('')
			expect(readFileText(workspace.path, 'empty.md')).toBe('')
		} finally {
			workspace.destroy()
		}
	})

	it('answers undefined for an absent path, a directory, and a linked file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.ensure('guides')
			const file = workspace.write('AGENTS.md', 'hi\n')
			linkSync(file, join(workspace.path, 'CLAUDE.md'))
			expect(readFileHex(workspace.path, 'absent.md')).toBeUndefined()
			expect(readFileHex(workspace.path, 'guides')).toBeUndefined()
			expect(readFileHex(workspace.path, 'AGENTS.md')).toBeUndefined()
			expect(readFileText(workspace.path, 'absent.md')).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('reads at the limit it was given and answers undefined one byte past it', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('AGENTS.md', 'hi\n')
			expect(readFileHex(workspace.path, 'AGENTS.md', 3)).toBe('68690a')
			expect(readFileHex(workspace.path, 'AGENTS.md', 2)).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('reads bytes that are not valid UTF-8 and refuses to decode them', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = workspace.write('broken.md', '')
			writeFileSync(path, Buffer.from([0xff, 0xfe, 0x00]))
			expect(readFileHex(workspace.path, 'broken.md')).toBe('fffe00')
			expect(readFileText(workspace.path, 'broken.md')).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('throws INVALID for a path that leaves its root or a limit outside the ceiling', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(captureScaffoldCode(() => readFileHex(workspace.path, '../secrets'))).toBe('INVALID')
			expect(
				captureScaffoldCode(() => readFileHex(workspace.path, 'AGENTS.md', MAX_ARTIFACT_BYTES + 1)),
			).toBe('INVALID')
			expect(captureScaffoldCode(() => readFileHex(workspace.path, 'AGENTS.md', -1))).toBe(
				'INVALID',
			)
			expect(captureScaffoldCode(() => readFileHex(workspace.path, 'AGENTS.md', 1.5))).toBe(
				'INVALID',
			)
			expect(captureScaffoldCode(() => readFileText(workspace.path, '../secrets'))).toBe('INVALID')
		} finally {
			workspace.destroy()
		}
	})
})

describe('readSnapshot', () => {
	it('refuses a hole in the paths as a path that leaves the target', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('AGENTS.md', 'hi\n')
			const paths = buildSparse(2, new Map([[1, 'AGENTS.md']]))
			expect(captureScaffoldCode(() => readSnapshot(workspace.path, paths))).toBe('INVALID')
		} finally {
			workspace.destroy()
		}
	})

	it('maps a file to its bytes, a directory to presence, and omits what is absent', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('AGENTS.md', 'hi\n')
			workspace.ensure('guides')
			expect(readSnapshot(workspace.path, ['AGENTS.md', 'guides', 'absent.md'])).toEqual({
				'AGENTS.md': '68690a',
				guides: '',
			})
		} finally {
			workspace.destroy()
		}
	})

	it('answers the empty snapshot for no paths and for an absent target', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(readSnapshot(workspace.path, [])).toEqual({})
			expect(readSnapshot(join(workspace.path, 'absent'), ['AGENTS.md'])).toEqual({})
		} finally {
			workspace.destroy()
		}
	})

	it('tells an empty file apart from an absent one', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('empty.md', '')
			const snapshot = readSnapshot(workspace.path, ['empty.md', 'absent.md'])
			expect(Object.keys(snapshot)).toEqual(['empty.md'])
			expect(snapshot['empty.md']).toBe('')
		} finally {
			workspace.destroy()
		}
	})

	it('throws TARGET rather than omitting a path it cannot read', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const file = workspace.write('AGENTS.md', 'hi\n')
			linkSync(file, join(workspace.path, 'CLAUDE.md'))
			expect(captureScaffoldCode(() => readSnapshot(workspace.path, ['AGENTS.md']))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('throws INVALID for an off-contract target or path list', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(captureScaffoldCode(() => readSnapshot('', ['AGENTS.md']))).toBe('INVALID')
			expect(captureScaffoldCode(() => readSnapshot(workspace.path, ['../secrets']))).toBe(
				'INVALID',
			)
			expect(captureScaffoldCode(() => readSnapshot(workspace.path, ['guides/']))).toBe('INVALID')
			expect(
				captureScaffoldCode(() =>
					readSnapshot(
						workspace.path,
						Array.from({ length: MAX_COLLECTION_ITEMS + 1 }, () => 'AGENTS.md'),
					),
				),
			).toBe('INVALID')
		} finally {
			workspace.destroy()
		}
	})

	it('leaves the path list it was handed exactly as it found it', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('AGENTS.md', 'hi\n')
			const paths = ['AGENTS.md', 'absent.md']
			readSnapshot(workspace.path, paths)
			expect(paths).toEqual(['AGENTS.md', 'absent.md'])
		} finally {
			workspace.destroy()
		}
	})
})

describe('readHostManifest', () => {
	it('reads a staged host that agrees with itself', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildStagedManifest()
			const host = createHostRoot(workspace, 'host', manifest)
			expect(readHostManifest(host)).toEqual(manifest)
		} finally {
			workspace.destroy()
		}
	})

	it('reads an empty membership as a valid manifest', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildStagedManifest({ entries: [], roots: [] })
			const host = createHostRoot(workspace, 'host', manifest)
			expect(readHostManifest(host)).toEqual(manifest)
		} finally {
			workspace.destroy()
		}
	})

	it('answers undefined for a raw root carrying no manifest', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			workspace.write('raw/AGENTS.md', 'hi\n')
			expect(readHostManifest(join(workspace.path, 'raw'))).toBeUndefined()
			expect(readHostManifest(join(workspace.path, 'absent'))).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('throws rather than degrading to a raw root when membership was edited', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildStagedManifest()
			const host = createHostRoot(workspace, 'host', manifest)
			expect(readHostManifest(host)).toEqual(manifest)
			workspace.write(
				'host/manifest.json',
				JSON.stringify({ ...manifest, entries: [...manifest.entries, buildHostManifestEntry()] }),
			)
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('throws when the digest was replaced with one matching nothing', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildStagedManifest()
			const host = createHostRoot(workspace, 'host', manifest)
			workspace.write(
				'host/manifest.json',
				JSON.stringify({ ...manifest, digest: computeDigest('') }),
			)
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('throws for text that is not JSON and for JSON that is not the declared shape', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = createHostRoot(workspace, 'host', buildStagedManifest())
			workspace.write('host/manifest.json', '{')
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
			workspace.write('host/manifest.json', '{"entries":[],"roots":[]}')
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
			workspace.write('host/manifest.json', '[]')
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('throws TARGET rather than degrading when the manifest is not valid UTF-8', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const host = createHostRoot(workspace, 'host', buildStagedManifest())
			writeFileSync(join(host, 'manifest.json'), Buffer.from([0xff, 0xfe, 0x00]))
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('throws INVALID for a root that is not a host path', () => {
		expect(captureScaffoldCode(() => readHostManifest('project/nul'))).toBe('INVALID')
	})
})

describe('readSurfaceBaseline', () => {
	it('reads a recorded collision set and distinguishes absence from corrupt text', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = workspace.path
			expect(readSurfaceBaseline(path)).toBeUndefined()
			const manifest = buildStagedManifest({
				surface: [{ name: 'Shared', owners: ['alpha', 'beta'] }],
			})
			workspace.write('host.json', JSON.stringify(manifest))
			expect(readSurfaceBaseline(path)).toStrictEqual(manifest.surface)
			workspace.write('host.json', '{')
			expect(captureScaffoldCode(() => readSurfaceBaseline(path))).toBe('TARGET')
			workspace.remove('host.json')
			workspace.ensure('host.json')
			expect(captureScaffoldCode(() => readSurfaceBaseline(path))).toBe('TARGET')
			expect(captureScaffoldCode(() => readSurfaceBaseline(''))).toBe('INVALID')
		} finally {
			workspace.destroy()
		}
	})
})

describe('readHostFloor', () => {
	it('reads the default host floor and hydrates as the default materializer does', () => {
		const floor = readHostFloor()
		expect(isHost(floor)).toBe(true)
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		const packaged = new Materializer()
		const valued = new Materializer({ host: floor })
		try {
			const plan = buildVendoredPlan()
			expect(valued.audit(plan, workspace.path)).toEqual(packaged.audit(plan, workspace.path))
		} finally {
			packaged.destroy()
			valued.destroy()
			workspace.destroy()
		}
	}, 10_000)

	it('refuses an unreadable root, manifest, or declared file with TARGET', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(captureScaffoldCode(() => readHostFloor(join(workspace.path, 'absent')))).toBe(
				'TARGET',
			)
			expect(captureScaffoldCode(() => readHostFloor(workspace.ensure('raw')))).toBe('TARGET')

			const malformed = createHostRoot(workspace, 'malformed', buildVendoredManifest())
			workspace.write('malformed/manifest.json', '{')
			expect(captureScaffoldCode(() => readHostFloor(malformed))).toBe('TARGET')

			const missing = createHostRoot(workspace, 'missing', buildVendoredManifest())
			rmSync(join(missing, 'AGENTS.md'))
			expect(captureScaffoldCode(() => readHostFloor(missing))).toBe('TARGET')

			const changed = createHostRoot(workspace, 'changed', buildVendoredManifest())
			workspace.write('changed/AGENTS.md', 'changed\n')
			expect(captureScaffoldCode(() => readHostFloor(changed))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})
})

describe('readHostManifestEntry', () => {
	it('maps a destination to its storage name and its declared executable bit', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const source = workspace.write('.gitignore', 'dist\n')
			expect(readHostManifestEntry('.gitignore', source)).toEqual({
				storage: 'dotfiles/gitignore',
				destination: '.gitignore',
				executable: false,
				digest: computeDigest('dist\n'),
			})
		} finally {
			workspace.destroy()
		}
	})

	it('reads the executable bit from the declaration rather than from the host mode', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			// A declared path staged from a source carrying no executable bit still
			// answers true. This is the Windows publish, where every mode reads 0644:
			// reading the mode here declared the hooks dead and shipped them.
			const declared = workspace.write('scripts/deps.sh', '#!/bin/sh\n')
			chmodSync(declared, 0o644)
			expect((lstatSync(declared).mode & 0o111) !== 0).toBe(false)
			expect(readHostManifestEntry('scripts/deps.sh', declared)?.executable).toBe(true)
			// The control, drawn from outside the declared set rather than from
			// another declared path: an undeclared script carrying the bit answers
			// false, so the helper is reading the declaration and not the extension,
			// the directory, or the mode.
			const undeclared = workspace.write('scripts/plain.sh', '#!/bin/sh\n')
			chmodSync(undeclared, 0o755)
			expect(readHostManifestEntry('scripts/plain.sh', undeclared)?.executable).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('answers the same entry for one path on every host', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const source = workspace.write('scripts/deps.sh', '#!/bin/sh\n')
			chmodSync(source, 0o644)
			const restrictive = readHostManifestEntry('scripts/deps.sh', source)
			chmodSync(source, 0o755)
			// The entry a checkout stages is a function of the path alone, so the same
			// checkout produces the same manifest on a host with executable bits and
			// on one without. Nothing below the mode changed between these reads.
			expect(readHostManifestEntry('scripts/deps.sh', source)).toEqual(restrictive)
		} finally {
			workspace.destroy()
		}
	})

	it('answers undefined for an absent path, a directory, and a shared-byte file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(readHostManifestEntry('absent.md', join(workspace.path, 'absent.md'))).toBeUndefined()
			expect(readHostManifestEntry('guides', workspace.ensure('guides'))).toBeUndefined()
			const source = workspace.write('AGENTS.md', 'hi\n')
			linkSync(source, join(workspace.path, 'CLAUDE.md'))
			expect(readHostManifestEntry('AGENTS.md', source)).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('answers undefined one byte past the artifact ceiling and reads the ceiling itself', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const source = workspace.write('big.md', '')
			writeFileSync(source, Buffer.alloc(MAX_ARTIFACT_BYTES))
			expect(readHostManifestEntry('big.md', source)?.storage).toBe('big.md')
			writeFileSync(source, Buffer.alloc(MAX_ARTIFACT_BYTES + 1))
			expect(readHostManifestEntry('big.md', source)).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})
})

describe('filesToHost', () => {
	const manifest = buildVendoredManifest()
	const floor = {
		manifest,
		bytes: Object.fromEntries(
			manifest.entries.map((entry) => [entry.destination, contentToHex(`${entry.destination}\n`)]),
		),
	}

	it('refuses a hole in the files as the row it reads as', () => {
		const files = buildSparse<HostFile>(
			2,
			new Map([
				[1, { path: 'scripts/deps.sh', lookup: 'found', hex: contentToHex('live script\n') }],
			]),
		)

		expect(() => filesToHost(files, floor)).toThrow(TypeError)
	})

	it('overlays host-owned live files while keeping deferred and canon floor bytes', () => {
		const files: readonly HostFile[] = [
			{ path: 'AGENTS.md', lookup: 'found', hex: contentToHex('live agents\n') },
			{ path: '.claude/rules/names.md', lookup: 'found', hex: contentToHex('live names\n') },
			{ path: 'scripts/deps.sh', lookup: 'found', hex: contentToHex('live script\n') },
		]
		const assembled = filesToHost(files, floor)
		expect(assembled?.manifest.entries.map((entry) => entry.destination)).toEqual(
			manifest.entries.map((entry) => entry.destination),
		)
		expect(assembled?.bytes['scripts/deps.sh']).toBe(contentToHex('live script\n'))
		expect(assembled?.bytes['guides/guide.md']).toBe(floor.bytes['guides/guide.md'])
		expect(assembled?.bytes['.claude/agents/orkestrel.md']).toBe(
			floor.bytes['.claude/agents/orkestrel.md'],
		)
		// A canon destination keeps the installed floor's bytes even when a live row
		// for it arrives: those bytes belong to the package a target reads, and no
		// target receives them.
		expect(assembled?.bytes['AGENTS.md']).toBe(floor.bytes['AGENTS.md'])
		expect(assembled?.bytes['.claude/rules/names.md']).toBe(floor.bytes['.claude/rules/names.md'])
	})

	it('assembles a whole host from an all-found fill', () => {
		const files: readonly HostFile[] = manifest.entries.map((entry) => ({
			path: entry.destination,
			lookup: 'found',
			hex: contentToHex(`${entry.destination}\n`),
		}))
		const assembled = filesToHost(files, floor)
		expect(assembled).toEqual({
			manifest,
			bytes: Object.fromEntries(
				manifest.entries.map((entry) => [
					entry.destination,
					contentToHex(`${entry.destination}\n`),
				]),
			),
		})
		// The emitted membership digests itself, so a reader can verify the value
		// against the same law a staged root is verified against.
		expect(assembled?.manifest.digest).toBe(
			computeManifestDigest(
				assembled?.manifest.entries ?? [],
				assembled?.manifest.roots ?? [],
				assembled?.manifest.surface ?? [],
			),
		)
	})

	it('keeps the release order and the storage and executable declarations it fixed', () => {
		const files: readonly HostFile[] = [...manifest.entries]
			.reverse()
			.map((entry) => ({ path: entry.destination, lookup: 'found', hex: contentToHex('moved\n') }))
		const assembled = filesToHost(files, floor)
		expect(assembled?.manifest.entries.map((entry) => entry.storage)).toEqual(
			manifest.entries.map((entry) => entry.storage),
		)
		expect(assembled?.manifest.entries.map((entry) => entry.executable)).toEqual(
			manifest.entries.map((entry) => entry.executable),
		)
		// Host-owned digests follow the live fill. Deferred and canon digests follow
		// the floor bytes that their owning surfaces replace later.
		for (const entry of assembled?.manifest.entries ?? []) {
			expect(entry.digest).toBe(
				isDeferredPath(entry.destination) || isCanonPath(entry.destination)
					? floor.manifest.entries.find((one) => one.destination === entry.destination)?.digest
					: computeDigest('moved\n'),
			)
		}
	})

	it('answers undefined for a row that produced no answer', () => {
		const found: readonly HostFile[] = manifest.entries.map((entry) => ({
			path: entry.destination,
			lookup: 'found',
			hex: contentToHex(`${entry.destination}\n`),
		}))
		expect(filesToHost(found, floor)).toBeDefined()
		for (const lookup of ['missing', 'unmatched', 'failed'] as const) {
			const spoiled: readonly HostFile[] = [
				{ path: 'AGENTS.md', lookup, note: 'the read produced no answer' },
				...found.slice(1),
			]
			expect(filesToHost(spoiled, floor)).toBeUndefined()
		}
	})

	it('answers undefined for a path the release never declared', () => {
		const smuggled: readonly HostFile[] = [
			{ path: 'AGENTS.md', lookup: 'found', hex: contentToHex('AGENTS.md\n') },
			{ path: 'smuggled.md', lookup: 'found', hex: contentToHex('smuggled\n') },
		]
		expect(filesToHost(smuggled, floor)).toBeUndefined()
	})

	it('answers undefined when a host-owned path is absent from the fill', () => {
		const partial: readonly HostFile[] = [
			{ path: 'AGENTS.md', lookup: 'found', hex: contentToHex('AGENTS.md\n') },
		]
		expect(filesToHost(partial, floor)).toBeUndefined()
	})

	// The live overlay stops requesting a canon destination, so no row ever arrives
	// for one. A fill missing those rows is complete rather than spoiled, and the
	// canon keeps the installed floor's bytes.
	it('assembles a host from a fill carrying no canon row', () => {
		const requested = manifest.entries
			.map((entry) => entry.destination)
			.filter((destination) => !isDeferredPath(destination) && !isCanonPath(destination))
		expect(requested.length).toBeGreaterThan(0)
		const files: readonly HostFile[] = requested.map((destination) => ({
			path: destination,
			lookup: 'found',
			hex: contentToHex('live\n'),
		}))
		const assembled = filesToHost(files, floor)
		expect(assembled?.manifest.entries.map((entry) => entry.destination)).toEqual(
			manifest.entries.map((entry) => entry.destination),
		)
		for (const entry of manifest.entries) {
			expect(assembled?.bytes[entry.destination]).toBe(
				isDeferredPath(entry.destination) || isCanonPath(entry.destination)
					? floor.bytes[entry.destination]
					: contentToHex('live\n'),
			)
		}
	})

	// The negative control the preceding claim needs: dropping a planned row that
	// is neither deferred nor canon still refuses the whole fill, so the acceptance
	// is about the canon rather than about a relaxed rule.
	it('answers undefined when a planned non-canon row is dropped from the fill', () => {
		const requested = manifest.entries
			.map((entry) => entry.destination)
			.filter((destination) => !isDeferredPath(destination) && !isCanonPath(destination))
		const files: readonly HostFile[] = requested
			.slice(1)
			.map((destination) => ({ path: destination, lookup: 'found', hex: contentToHex('live\n') }))
		expect(filesToHost(files, floor)).toBeUndefined()
	})
})

describe('stageBytes', () => {
	it('refuses a hole in the destinations as a destination the host declares no bytes for', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildVendoredManifest()
			const host = {
				manifest,
				bytes: Object.fromEntries(
					manifest.entries.map((entry) => [
						entry.destination,
						contentToHex(`${entry.destination}\n`),
					]),
				),
			}
			const root = workspace.ensure('filled')
			const destinations = buildSparse(2, new Map([[1, 'AGENTS.md']]))
			expect(captureScaffoldCode(() => stageBytes(host, root, destinations))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('fills a root under the storage names the manifest declares', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildVendoredManifest()
			const host = {
				manifest,
				bytes: Object.fromEntries(
					manifest.entries.map((entry) => [
						entry.destination,
						contentToHex(`${entry.destination}\n`),
					]),
				),
			}
			const root = workspace.ensure('filled')
			const staged = stageBytes(
				host,
				root,
				manifest.entries.map((entry) => entry.destination),
			)
			expect(staged).toEqual(manifest.entries)
			expect([...listFiles(root)].sort()).toEqual(
				manifest.entries.map((entry) => entry.storage).sort(),
			)
			expect(readFileSync(join(root, 'claude/rules/names.md'), 'utf8')).toBe(
				'.claude/rules/names.md\n',
			)
			for (const entry of manifest.entries) {
				expect(computeFileDigest(join(root, entry.storage))).toBe(entry.digest)
			}
		} finally {
			workspace.destroy()
		}
	})

	// Skipped where `supportsMode` reports that a written mode does not round-trip
	// through `stat`, because a host that cannot store the bit reports the same
	// mode whatever `stageBytes` wrote, so the assertion would measure the host
	// rather than the helper.
	it.skipIf(!supportsMode())('gives an entry the bit its manifest declares', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildVendoredManifest()
			const host = {
				manifest,
				bytes: Object.fromEntries(
					manifest.entries.map((entry) => [
						entry.destination,
						contentToHex(`${entry.destination}\n`),
					]),
				),
			}
			const root = workspace.ensure('filled')
			stageBytes(host, root, ['scripts/deps.sh', 'AGENTS.md'])
			expect(lstatSync(join(root, 'scripts/deps.sh')).mode & 0o111).toBe(0o111)
			expect(lstatSync(join(root, 'AGENTS.md')).mode & 0o111).toBe(0)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a destination the host does not declare or does not carry', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildVendoredManifest()
			const bytes = Object.fromEntries(
				manifest.entries.map((entry) => [
					entry.destination,
					contentToHex(`${entry.destination}\n`),
				]),
			)
			const root = workspace.ensure('filled')
			expect(
				captureScaffoldCode(() => stageBytes({ manifest, bytes }, root, ['smuggled.md'])),
			).toBe('TARGET')
			const rest = Object.fromEntries(
				Object.entries(bytes).filter(([destination]) => destination !== 'AGENTS.md'),
			)
			expect(
				captureScaffoldCode(() => stageBytes({ manifest, bytes: rest }, root, ['AGENTS.md'])),
			).toBe('TARGET')
			expect(listFiles(root)).toEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses bytes that miss the digest their entry declares, and a root off contract', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildVendoredManifest()
			const bytes = Object.fromEntries(
				manifest.entries.map((entry) => [
					entry.destination,
					contentToHex(`${entry.destination}\n`),
				]),
			)
			const root = workspace.ensure('filled')
			// The control: the same call with the declared bytes stages the file, so
			// the refusal below is a digest verdict rather than a staging failure.
			expect(stageBytes({ manifest, bytes }, root, ['AGENTS.md'])).toEqual([manifest.entries[0]])
			expect(
				captureScaffoldCode(() =>
					stageBytes(
						{ manifest, bytes: { ...bytes, 'AGENTS.md': contentToHex('AGENTS.md \n') } },
						workspace.ensure('other'),
						['AGENTS.md'],
					),
				),
			).toBe('TARGET')
			expect(
				captureScaffoldCode(() => stageBytes({ manifest, bytes }, 'project/nul', ['AGENTS.md'])),
			).toBe('INVALID')
		} finally {
			workspace.destroy()
		}
	})
})

describe('readSurfaceCollisions', () => {
	it('refuses an unreadable candidate guide even when its source directory exists', () => {
		const workspace = createScratch({ files: { 'package.json': '{"name":"@orkestrel/alpha"}' } })
		try {
			workspace.ensure('src')
			writeFileSync(join(workspace.ensure('guides'), 'alpha.md'), new Uint8Array([255]))
			expect(() => readSurfaceCandidate(workspace.path)).toThrow(
				JSON.stringify(join(workspace.path, 'guides/alpha.md')),
			)
			workspace.write('guides/alpha.md', 'x'.repeat(MAX_ARTIFACT_BYTES + 1))
			expect(() => readSurfaceCandidate(workspace.path)).toThrow('alpha.md')
		} finally {
			workspace.destroy()
		}
	})
	it('refuses a candidate with neither guide nor source by naming that it publishes no surface', () => {
		const workspace = createScratch({ files: { 'package.json': '{"name":"@orkestrel/taverna"}' } })
		try {
			expect(captureError(() => readSurfaceCandidate(workspace.path))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining(
					'publishes no surface: it has neither "guides/taverna.md" nor src/, as an app-only workspace has neither. Its test:policy surface rule enforces fleet name ownership over its exports',
				),
			})
		} finally {
			workspace.destroy()
		}
	})
	it('refuses a missing guide module with the scaffold failure vocabulary', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(isSurfaceModule(readSurfaceModule())).toBe(true)
			expect(isSurfaceModule({})).toBe(false)
			expect(isSurfaceModule(undefined)).toBe(false)
			expect(isSurfaceModule(Proxy.revocable({}, {}).proxy)).toBe(false)
			const loader = createRequire(join(workspace.path, 'loader.cjs'))
			expect(captureError(() => readSurfaceClaims(workspace.path, loader))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining('@orkestrel/guide'),
			})
			workspace.write('package.json', '{"name":"@orkestrel/alpha"}')
			workspace.ensure('src')
			expect(captureError(() => readSurfaceCandidate(workspace.path, loader))).toMatchObject({
				code: 'TARGET',
			})
			workspace.write('node_modules/@orkestrel/guide/package.json', '{"main":"index.cjs"}')
			workspace.write('node_modules/@orkestrel/guide/index.cjs', 'module.exports = {}')
			expect(captureError(() => readSurfaceCandidate(workspace.path, loader))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining('createSource'),
			})
			workspace.write('members/node_modules/@orkestrel/guide/package.json', '{"main":"index.cjs"}')
			workspace.write(
				'members/node_modules/@orkestrel/guide/index.cjs',
				[
					'exports.createGuide = () => ({ surface: () => [] })',
					'exports.createSource = () => ({ surface: () => [] })',
					'exports.extractSourceLines = () => []',
					'',
				].join('\n'),
			)
			const members = createRequire(join(workspace.path, 'members', 'loader.cjs'))
			expect(captureError(() => readSurfaceModule(members))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining('isGuideError'),
			})
		} finally {
			workspace.destroy()
		}
	})
	it('resolves the guide loader from the one guide candidate checkout', () => {
		const workspace = createScratch({
			prefix: SCRATCH_PREFIX,
			files: { 'alpha/package.json': '{"name":"@orkestrel/alpha"}' },
		})
		try {
			const alpha = join(workspace.path, 'alpha')
			const guide = workspace.ensure('guide')
			const second = workspace.ensure('second')
			for (const [path, text] of Object.entries(GUIDE_CHECKOUT_FILES)) {
				workspace.write(`guide/${path}`, text)
				workspace.write(`second/${path}`, text)
			}
			expect(
				readSurfaceModule(resolveSurfaceLoader([alpha, workspace.ensure('empty')]))
					.createGuide('# Sample')
					.surface(),
			).toEqual([])
			expect(
				readSurfaceModule(resolveSurfaceLoader([alpha, guide]))
					.createGuide('# Sample')
					.surface(),
			).toEqual([{ name: 'Checkout' }])
			expect(captureError(() => resolveSurfaceLoader([guide, second]))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining(
					`${JSON.stringify([guide, second])} each name @orkestrel/guide, and one run loads one guide module. Name one @orkestrel/guide checkout.`,
				),
			})
			workspace.remove('guide/dist')
			expect(captureError(() => resolveSurfaceLoader([alpha, guide]))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining(
					`${JSON.stringify(guide)} is @orkestrel/guide, and its own exports do not resolve. Run npm run build in that checkout before checking its claims.`,
				),
			})
		} finally {
			workspace.destroy()
		}
	})
	it('reflects a candidate barrel through the guide module its loader serves', () => {
		const workspace = createScratch({
			prefix: SCRATCH_PREFIX,
			files: {
				...GUIDE_CHECKOUT_FILES,
				'src/core/index.ts': "export * from './types.js'\n",
				'src/core/types.ts': 'export interface Sourced {}\n',
			},
		})
		try {
			expect(readSurfaceCandidate(workspace.path).names).toEqual(['Sourced'])
			expect(
				readSurfaceCandidate(workspace.path, resolveSurfaceLoader([workspace.path])).names,
			).toEqual(['Checkout', 'Reflected'])
		} finally {
			workspace.destroy()
		}
	})
	it('ignores binary assets and refuses unsupported barrel statements and unreadable source paths', () => {
		const workspace = createScratch({
			files: {
				'package.json': '{"name":"@orkestrel/alpha"}',
				'src/core/index.ts': "export * from './types.js'\n",
				'src/core/types.ts': 'export interface Visible {}\n',
			},
		})
		try {
			writeFileSync(join(workspace.path, 'src/core/asset.bin'), new Uint8Array([255]))
			expect(readSurfaceCandidate(workspace.path).names).toEqual(['Visible'])
			for (const statement of [
				"export { Visible } from './types.js'",
				"export type * from './types.js'",
				"export * as names from './types.js'",
				'export const Missing = 1',
			]) {
				workspace.write('src/core/index.ts', `${statement}\n`)
				expect(captureError(() => readSurfaceCandidate(workspace.path))).toMatchObject({
					code: 'TARGET',
					message: expect.stringContaining(JSON.stringify(statement)),
				})
			}
			workspace.write('src/core/index.ts', "export * from './types.js'\n")
			writeFileSync(join(workspace.path, 'src/core/types.ts'), new Uint8Array([255]))
			expect(() => readSurfaceCandidate(workspace.path)).toThrow('"src/core/types.ts"')
		} finally {
			workspace.destroy()
		}
	})
	it('reads candidate barrels before their guide rows and accepts either claim source', () => {
		const workspace = createScratch({
			files: {
				'package.json': '{"name":"@orkestrel/alpha"}',
				'guides/alpha.md':
					'# Alpha\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Documented` | interface | `{}` | Describes a value. |\n',
				'src/core/index.ts': "export * from './types.js'\n",
				'src/core/types.ts': 'export interface Unwritten {}\n',
				'src/server/index.ts': "export * from './types.js'\n",
				'src/server/types.ts': 'export interface ServerOnly {}\n',
			},
		})
		try {
			expect(readSurfaceCandidate(workspace.path)).toEqual({
				owner: 'alpha',
				names: ['Documented', 'ServerOnly', 'Unwritten'],
				signatures: new Map([['Documented', '`{}`']]),
				conflicts: [],
			})
			expect(readSurfaceClaims(join(workspace.path, 'guides'))).toEqual([
				{ owner: 'alpha', names: ['Documented'], signatures: new Map([['Documented', '`{}`']]) },
			])
			workspace.remove('guides/alpha.md')
			expect(readSurfaceCandidate(workspace.path).names).toEqual(['ServerOnly', 'Unwritten'])
			workspace.write('src/server/types.ts', 'export interface Unwritten {}\n')
			expect(readSurfaceCandidate(workspace.path)).toEqual({
				owner: 'alpha',
				names: ['Unwritten'],
				signatures: new Map(),
				conflicts: [{ name: 'Unwritten', owner: 'alpha', environments: ['core', 'server'] }],
			})
			workspace.write('guideonly/package.json', '{"name":"@orkestrel/beta"}')
			workspace.write(
				'guideonly/guides/beta.md',
				'# Beta\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Documented` | function | `() => void` | Returns a value. |\n',
			)
			expect(readSurfaceCandidate(join(workspace.path, 'guideonly'))).toEqual({
				owner: 'beta',
				names: ['Documented'],
				signatures: new Map([['Documented', '`() => void`']]),
				conflicts: [],
			})
		} finally {
			workspace.destroy()
		}
	})

	it('reads a nested module through its environment and never as an environment of its own', () => {
		const workspace = createScratch({
			files: {
				'package.json': '{"name":"@orkestrel/alpha"}',
				'src/core/index.ts': "export * from './types.js'\nexport * from './sources/index.js'\n",
				'src/core/types.ts': 'export interface Session {}\n',
				'src/core/sources/index.ts': "export * from './types.js'\n",
				'src/core/sources/types.ts': 'export interface Source {}\n',
			},
		})
		try {
			expect(readSurfaceCandidate(workspace.path)).toEqual({
				owner: 'alpha',
				names: ['Session', 'Source'],
				signatures: new Map(),
				conflicts: [],
			})
		} finally {
			workspace.destroy()
		}
	})

	it('refuses candidates without a manifest or either claim source and names their path', () => {
		const workspace = createScratch()
		try {
			expect(() => readSurfaceCandidate(workspace.path)).toThrow('package.json')
			workspace.write('package.json', '{"name":"@orkestrel/alpha"}')
			expect(captureError(() => readSurfaceCandidate(workspace.path))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining(JSON.stringify(workspace.path)),
			})
			workspace.ensure('src')
			expect(readSurfaceCandidate(workspace.path)).toEqual({
				owner: 'alpha',
				names: [],
				signatures: new Map(),
				conflicts: [],
			})
		} finally {
			workspace.destroy()
		}
	})

	it('reads the built record before the committed one and refuses a root with neither', () => {
		const workspace = createScratch()
		try {
			const committed = [{ name: 'Committed', owners: ['alpha', 'beta'] }]
			const built = [{ name: 'Built', owners: ['alpha', 'gamma'] }]
			workspace.write('host.json', JSON.stringify(buildHostManifest({ surface: committed })))
			expect(readSurfaceRecord(workspace.path)).toEqual(committed)
			workspace.write('manifest.json', JSON.stringify(buildHostManifest({ surface: built })))
			expect(readSurfaceRecord(workspace.path)).toEqual(built)
			workspace.remove('manifest.json')
			workspace.remove('host.json')
			expect(captureError(() => readSurfaceRecord(workspace.path))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining('manifest.json or host.json'),
			})
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a guide its parser refuses with the owner, the source, the parser message, and the guide code', () => {
		const text =
			'## Surface\n\n| Name | Kind | Summary |\n| --- | --- | --- |\n| `Alpha` | interface | Describes a claim. |\n'
		const workspace = createScratch({
			files: { 'package.json': '{"name":"@orkestrel/alpha"}', 'guides/alpha.md': text },
		})
		try {
			const guide = join(workspace.path, 'guides', 'alpha.md')
			const refusals = [
				captureError(() => readSurfaceGuide(text, 'alpha', 'live guides/alpha.md')),
				captureError(() => readSurfaceFile(workspace.path, 'alpha', 'floor')),
				captureError(() => readSurfaceCandidate(workspace.path)),
			]
			for (const [index, source] of [
				'live guides/alpha.md',
				`floor ${guide}`,
				`candidate ${guide}`,
			].entries()) {
				const error = refusals[index]
				expect(error).toMatchObject({
					code: 'TARGET',
					context: { owner: 'alpha', source, code: 'header' },
				})
				expect(isError(error) ? error.message : '').toContain(
					`Surface guide for "alpha" from ${JSON.stringify(source)} was refused: ## Surface table 1 has header "Name | Kind | Summary"`,
				)
			}
			expect(readSurfaceFile(workspace.path, 'absent', 'floor')).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})
	it('propagates a parser error its module guard does not accept unchanged', () => {
		const workspace = createScratch({
			files: {
				'node_modules/@orkestrel/guide/package.json': '{"main":"index.cjs"}',
				'node_modules/@orkestrel/guide/index.cjs': [
					'exports.thrown = new TypeError("createGuide received a malformed table")',
					'exports.createGuide = () => { throw exports.thrown }',
					'exports.createSource = () => ({ surface: () => [] })',
					'exports.extractSourceLines = () => []',
					'exports.isGuideError = (value) => value instanceof Error && "code" in value',
					'',
				].join('\n'),
			},
		})
		try {
			const loader = createRequire(join(workspace.path, 'loader.cjs'))
			const fixture = loader('@orkestrel/guide')
			const thrown = isRecord(fixture) ? fixture.thrown : undefined
			expect(thrown).toBeInstanceOf(TypeError)
			expect(
				captureError(() => readSurfaceGuide('# Alpha', 'alpha', 'live guides/alpha.md', loader)),
			).toBe(thrown)
		} finally {
			workspace.destroy()
		}
	})
	it('leaves the decision to the module guard, propagating a coded error it refuses', () => {
		const workspace = createScratch({
			files: {
				'node_modules/@orkestrel/guide/package.json': '{"main":"index.cjs"}',
				'node_modules/@orkestrel/guide/index.cjs': [
					'exports.thrown = Object.assign(new Error("createGuide refused the header"), { code: "header" })',
					'exports.createGuide = () => { throw exports.thrown }',
					'exports.createSource = () => ({ surface: () => [] })',
					'exports.extractSourceLines = () => []',
					'exports.isGuideError = () => false',
					'',
				].join('\n'),
			},
		})
		try {
			const loader = createRequire(join(workspace.path, 'loader.cjs'))
			const fixture = loader('@orkestrel/guide')
			const thrown = isRecord(fixture) ? fixture.thrown : undefined
			expect(thrown).toMatchObject({ code: 'header' })
			expect(
				captureError(() => readSurfaceGuide('# Alpha', 'alpha', 'live guides/alpha.md', loader)),
			).toBe(thrown)
		} finally {
			workspace.destroy()
		}
	})
	it('keeps each row Signature cell and leaves out a missing cell and a cell that is not text', () => {
		expect(
			readSurfaceGuide(
				'# Alpha\n\n## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Route` | interface | `{ path, handler }` | Describes a route. |\n',
				'alpha',
				'live guides/alpha.md',
			),
		).toEqual({
			owner: 'alpha',
			names: ['Route'],
			signatures: new Map([['Route', '`{ path, handler }`']]),
		})
		const workspace = createScratch({
			files: {
				'node_modules/@orkestrel/guide/package.json': '{"main":"index.cjs"}',
				'node_modules/@orkestrel/guide/index.cjs': [
					'exports.createGuide = () => ({ surface: () => [{ name: "Route", signature: 42 }, { name: "Limit" }, { name: "Path", signature: "`{ name }`" }] })',
					'exports.createSource = () => ({ surface: () => [] })',
					'exports.extractSourceLines = () => []',
					'exports.isGuideError = () => false',
					'',
				].join('\n'),
			},
		})
		try {
			const loader = createRequire(join(workspace.path, 'loader.cjs'))
			expect(readSurfaceGuide('# Alpha', 'alpha', 'live guides/alpha.md', loader)).toEqual({
				owner: 'alpha',
				names: ['Route', 'Limit', 'Path'],
				signatures: new Map([['Path', '`{ name }`']]),
			})
		} finally {
			workspace.destroy()
		}
	})
	it('reads a guide from a host value by destination and refuses bytes that are not UTF-8', () => {
		const host = {
			manifest: buildHostManifest({}),
			bytes: {
				'guides/alpha.md': contentToHex(
					'## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Alpha` | interface | `{}` | Describes a claim. |\n',
				),
				'guides/beta.md': 'ff',
			},
		}
		expect(readSurfaceFile(host, 'alpha', 'floor')).toEqual({
			owner: 'alpha',
			names: ['Alpha'],
			signatures: new Map([['Alpha', '`{}`']]),
		})
		expect(readSurfaceFile(host, 'absent', 'floor')).toBeUndefined()
		expect(captureError(() => readSurfaceFile(host, 'beta', 'floor'))).toMatchObject({
			code: 'TARGET',
			message: expect.stringContaining('"guides/beta.md"'),
		})
	})
	it('reads distinct owners from immediate guide name columns in sorted order', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			workspace.write('checkout/guides/README.md', STAGE_SURFACE_TEXT)
			workspace.write('checkout/guides/nested/gamma.md', STAGE_SURFACE_TEXT)
			workspace.write('checkout/guides/gamma.txt', STAGE_SURFACE_TEXT)
			expect([...readSurfaceCollisions(join(workspace.path, 'checkout/guides'))]).toStrictEqual([
				['Another', ['alpha', 'beta']],
				['Shared', ['alpha', 'beta']],
			])
			workspace.remove('checkout/guides/beta.md')
			expect([...readSurfaceCollisions(join(workspace.path, 'checkout/guides'))]).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an absent guide directory and accepts a physical empty directory', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(captureScaffoldCode(() => readSurfaceCollisions(join(workspace.path, 'absent')))).toBe(
				'TARGET',
			)
			expect([...readSurfaceCollisions(workspace.ensure('guides'))]).toStrictEqual([])
		} finally {
			workspace.destroy()
		}
	})
})

describe('stageHost', () => {
	it('refuses a stage with no inventory unless establishment is asked for', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.remove('checkout/host.json')
			const host = join(workspace.path, 'host')
			expect(captureError(() => stageHost(checkout, host))).toMatchObject({
				code: 'TARGET',
				message: expect.stringContaining(join(checkout, 'host.json')),
			})
			expect(() => stageHost(checkout, host, { establish: false })).toThrow('establish')
			expect(workspace.has('host')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})
	it('refuses a stage whose guides add a collision the inventory lacks', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/guides/gamma.md', STAGE_SURFACE_TEXT)
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'beta'] },
						],
					}),
				),
			)
			const report = createRecorder<readonly [message: string]>()
			const error = captureError(() =>
				stageHost(checkout, join(workspace.path, 'host'), { report: report.handler }),
			)
			expect(error).toMatchObject({
				code: 'TARGET',
				message:
					'Staged Surface collisions differ from the inventory: Another staged (alpha, beta, gamma), recorded (alpha, beta); Shared staged (alpha, beta, gamma), recorded (alpha, beta)',
			})
			expect(workspace.has('host/manifest.json')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('stages when a recorded collision loses an owner', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta', 'gamma'] },
							{ name: 'Shared', owners: ['alpha', 'beta', 'gamma'] },
						],
					}),
				),
			)
			const report = createRecorder<readonly [message: string]>()
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host, { report: report.handler })
			expect(readHostFloor(host).manifest.entries).toStrictEqual(entries)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses when a recorded collision gains an owner', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'gamma'] },
						],
					}),
				),
			)
			const error = captureError(() => stageHost(checkout, join(workspace.path, 'host')))
			expect(error).toMatchObject({
				code: 'TARGET',
				message:
					'Staged Surface collisions differ from the inventory: Shared staged (alpha, beta), recorded (alpha, gamma)',
			})
		} finally {
			workspace.destroy()
		}
	})

	it('records the declared keeper of a transferred name beside its owners', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const table =
				'## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n'
			workspace.write(
				'checkout/guides/harbor.md',
				`${table}| \`Waybill\` | interface | \`{ cargo }\` | Describes. |\n`,
			)
			workspace.write(
				'checkout/guides/ledger.md',
				`${table}| \`Waybill\` | interface | \`{ cargo }\` | Describes. |\n`,
			)
			workspace.write(
				'checkout/guides/docket.md',
				`${table}| \`formatTariff\` | function | \`(rate: number) => string\` | Formats. |\n`,
			)
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'beta'] },
							{ name: 'Waybill', owners: ['harbor', 'ledger'] },
						],
					}),
				),
			)
			const host = join(workspace.path, 'host')
			stageHost(checkout, host, { transfers: STAGE_TRANSFERS })
			expect(readHostFloor(host).manifest.surface).toStrictEqual([
				{ name: 'Another', owners: ['alpha', 'beta'] },
				{ name: 'Shared', owners: ['alpha', 'beta'] },
				{ name: 'Waybill', owners: ['freight', 'harbor', 'ledger'] },
				{ name: 'formatTariff', owners: ['customs', 'docket'] },
			])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an owner a transfer adds beside its keeper', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const table =
				'## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n'
			const rows = `${table}| \`Waybill\` | interface | \`{ cargo }\` | Describes. |\n| \`formatTariff\` | function | \`(rate: number) => string\` | Formats. |\n`
			workspace.write('checkout/guides/harbor.md', rows)
			workspace.write('checkout/guides/ledger.md', rows)
			workspace.write(
				'checkout/guides/quay.md',
				`${table}| \`Waybill\` | interface | \`{ cargo }\` | Describes. |\n`,
			)
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'beta'] },
							{ name: 'Waybill', owners: ['harbor', 'ledger'] },
						],
					}),
				),
			)
			expect(
				captureError(() =>
					stageHost(checkout, join(workspace.path, 'host'), { transfers: STAGE_TRANSFERS }),
				),
			).toMatchObject({
				code: 'TARGET',
				message:
					'Staged Surface collisions differ from the inventory: Waybill staged (freight, harbor, ledger, quay), recorded (harbor, ledger), transferred to freight; formatTariff staged (customs, harbor, ledger), recorded (absent), transferred to customs',
			})
			expect(workspace.has('host/manifest.json')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('stages a transfer while its keeper and a giver both claim the name', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const row =
				'## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Waybill` | interface | `{ cargo }` | Describes. |\n'
			workspace.write('checkout/guides/freight.md', row)
			workspace.write('checkout/guides/harbor.md', row)
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'beta'] },
							{ name: 'Waybill', owners: ['freight', 'harbor', 'ledger'] },
						],
					}),
				),
			)
			const host = join(workspace.path, 'host')
			stageHost(checkout, host, { transfers: STAGE_TRANSFERS })
			expect(readHostFloor(host).manifest.surface).toStrictEqual([
				{ name: 'Another', owners: ['alpha', 'beta'] },
				{ name: 'Shared', owners: ['alpha', 'beta'] },
				{ name: 'Waybill', owners: ['freight', 'harbor'] },
			])
		} finally {
			workspace.destroy()
		}
	})

	it('declares one keeper per transferred name', () => {
		expect(new Set(SURFACE_TRANSFERS.map(({ name }) => name)).size).toBe(SURFACE_TRANSFERS.length)
	})

	it('refuses a spent transfer whose keeper alone claims the name', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write(
				'checkout/guides/freight.md',
				'## Surface\n\n| Name | Kind | Signature | Summary |\n| --- | --- | --- | --- |\n| `Waybill` | interface | `{ cargo }` | Describes. |\n',
			)
			expect(
				captureError(() =>
					stageHost(checkout, join(workspace.path, 'host'), { transfers: STAGE_TRANSFERS }),
				),
			).toMatchObject({
				code: 'TARGET',
				message:
					'Surface transfers are spent, so remove them from SURFACE_TRANSFERS: Waybill to freight under item 7',
			})
			expect(workspace.has('host/manifest.json')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('stages when the collision set matches the inventory', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/guides/README.md', STAGE_SURFACE_TEXT)
			workspace.write('checkout/guides/nested/gamma.md', STAGE_SURFACE_TEXT)
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'beta'] },
						],
					}),
				),
			)
			const report = createRecorder<readonly [message: string]>()
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host, { report: report.handler })
			expect(readHostFloor(host).manifest.entries).toStrictEqual(entries)
			expect(report.calls).toStrictEqual([
				[`Inventory Surface baseline: ${join(checkout, 'host.json')}`],
			])
		} finally {
			workspace.destroy()
		}
	})

	it('stages when a collision the inventory carried is gone', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.remove('checkout/guides/beta.md')
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'beta'] },
						],
					}),
				),
			)
			const report = createRecorder<readonly [message: string]>()
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host, { report: report.handler })
			expect(readHostFloor(host).manifest.entries).toStrictEqual(entries)
			expect(requireValue(report.calls[0])[0]).toBe(
				`Inventory Surface baseline: ${join(checkout, 'host.json')}`,
			)
		} finally {
			workspace.destroy()
		}
	})

	it('establishes the baseline when establishment is asked for', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.remove('checkout/host.json')
			const report = createRecorder<readonly [message: string]>()
			const host = join(workspace.path, 'host')
			expect(() => stageHost(checkout, host)).toThrow('establish')
			const entries = stageHost(checkout, host, { establish: true, report: report.handler })
			expect(readHostFloor(host).manifest.entries).toStrictEqual(entries)
			expect(report.calls).toStrictEqual([
				[
					`Inventory Surface baseline absent at ${join(checkout, 'host.json')}; this stage establishes the baseline`,
				],
			])
		} finally {
			workspace.destroy()
		}
	})

	it('uses the selected checkout-relative inventory and refuses an escaping path', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/baseline.json', JSON.stringify(buildStagedManifest()))
			expect(() =>
				stageHost(checkout, join(workspace.path, 'host'), { inventory: 'baseline.json' }),
			).toThrow('Staged Surface collisions differ from the inventory')
			expect(
				captureScaffoldCode(() =>
					stageHost(checkout, join(workspace.path, 'escaped'), { inventory: '../baseline.json' }),
				),
			).toBe('INVALID')
			expect(workspace.has('escaped')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses collisions introduced over a collision-free inventory', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/host.json', JSON.stringify(buildStagedManifest({ surface: [] })))
			expect(() => stageHost(checkout, join(workspace.path, 'host'))).toThrow(
				'Another staged (alpha, beta), recorded (absent); Shared staged (alpha, beta), recorded (absent)',
			)
			expect(workspace.has('host/manifest.json')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('compares owner sets by subset rather than collision names or owner totals', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.remove('checkout/guides/beta.md')
			workspace.write('checkout/guides/gamma.md', STAGE_SURFACE_TEXT)
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta'] },
							{ name: 'Shared', owners: ['alpha', 'beta'] },
						],
					}),
				),
			)
			expect(() => stageHost(checkout, join(workspace.path, 'replaced'))).toThrow(
				'Another staged (alpha, gamma), recorded (alpha, beta); Shared staged (alpha, gamma), recorded (alpha, beta)',
			)
			workspace.write(
				'checkout/host.json',
				JSON.stringify(
					buildStagedManifest({
						surface: [
							{ name: 'Another', owners: ['alpha', 'beta', 'gamma'] },
							{ name: 'Shared', owners: ['alpha', 'beta', 'gamma'] },
						],
					}),
				),
			)
			const host = join(workspace.path, 'widened')
			const entries = stageHost(checkout, host)
			expect(readHostFloor(host).manifest.entries).toStrictEqual(entries)
			expect(workspace.has('replaced/manifest.json')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an inventory without a recorded surface', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write(
				'checkout/host.json',
				JSON.stringify({ ...buildStagedManifest(), surface: undefined }),
			)
			const report = createRecorder<readonly [message: string]>()
			expect(() =>
				stageHost(checkout, join(workspace.path, 'host'), { report: report.handler }),
			).toThrow('Host manifest is malformed')
			expect(report.calls).toStrictEqual([])
			expect(workspace.has('host')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an inventory whose surface is malformed', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write(
				'checkout/host.json',
				JSON.stringify({
					...buildStagedManifest(),
					surface: [{ name: 'Shared', owners: ['alpha'] }],
				}),
			)
			expect(captureScaffoldCode(() => stageHost(checkout, join(workspace.path, 'host')))).toBe(
				'TARGET',
			)
			expect(workspace.has('host')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('records the staged collision set in the manifest', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX, files: STAGE_SURFACE_FILES })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			stageHost(checkout, host)
			expect(requireValue(readHostManifest(host)).surface).toStrictEqual([
				{ name: 'Another', owners: ['alpha', 'beta'] },
				{ name: 'Shared', owners: ['alpha', 'beta'] },
			])
			expect(
				stageInventory(checkout, join(workspace.path, 'inventory.json')).surface,
			).toStrictEqual([
				{ name: 'Another', owners: ['alpha', 'beta'] },
				{ name: 'Shared', owners: ['alpha', 'beta'] },
			])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a manifest whose surface moved without its digest', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const manifest = buildStagedManifest({ surface: [] })
			const host = createHostRoot(workspace, 'host', manifest)
			expect(readHostManifest(host)).toStrictEqual(manifest)
			workspace.write(
				'host/manifest.json',
				JSON.stringify({ ...manifest, surface: [{ name: 'Shared', owners: ['alpha', 'beta'] }] }),
			)
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})

	it('stages every reference guide with verified bytes and installed floor membership', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/guides/router.md', '# Router\n')
			workspace.write('checkout/guides/README.md', '# Guide index\n')
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host)
			const floor = readHostFloor(host)
			for (const name of listFiles(join(checkout, 'guides'))) {
				const path = `guides/${name}`
				expect(entries).toContainEqual({
					storage: path,
					destination: path,
					executable: false,
					digest: computeFileDigest(join(checkout, path)),
				})
				expect(floor.bytes[path]).toBe(readFileHex(checkout, path))
			}
			expect(floor.manifest.roots).toContain('guides')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a catalog package without its staged guide and accepts the restored guide', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write(`checkout/${CATALOG_AGENT_PATH}`, CATALOG_AGENT_ROWS_TEXT)
			workspace.write('checkout/guides/contract.md', '# Contract\n')
			workspace.write('checkout/guides/emitter.md', '# Emitter\n')
			workspace.remove('checkout/guides/emitter.md')
			const host = join(workspace.path, 'host')
			expect(() => stageHost(checkout, host)).toThrow('@orkestrel/emitter')
			expect(workspace.has('host/manifest.json')).toBe(false)
			workspace.write('checkout/guides/emitter.md', '# Emitter\n')
			expect(stageHost(checkout, host).map(({ destination }) => destination)).toContain(
				'guides/emitter.md',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses reference storage collisions before publishing a manifest', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/guides/router.md', '# Router\n')
			workspace.write('checkout/guides/.router.md', '# Other\n')
			expect(() => stageHost(checkout, join(workspace.path, 'host'))).toThrow(
				'storage name guides/router.md',
			)
			expect(workspace.has('host/manifest.json')).toBe(false)
		} finally {
			workspace.destroy()
		}
	})
	it('declares the digest of the bytes staged after the source changes', async () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			for (const index of Array.from({ length: 256 }).keys()) {
				workspace.write(
					`checkout/.claude/rules/interleave-${String(index).padStart(3, '0')}.md`,
					`${String(index)}\n`,
				)
			}
			const host = join(workspace.path, 'host')
			const target = join(checkout, 'tests', 'setupPolicy.ts')
			const staged = join(host, 'AGENTS.md')
			const worker = new Worker(
				`const { existsSync, watch, writeFileSync } = require('node:fs')
const { parentPort, workerData } = require('node:worker_threads')
const watcher = watch(workerData.root, { recursive: true }, () => {
	if (!existsSync(workerData.staged)) return
	watcher.close()
	writeFileSync(workerData.target, workerData.content)
	parentPort.postMessage('changed')
})
parentPort.postMessage('ready')`,
				{
					eval: true,
					workerData: {
						root: workspace.path,
						staged,
						target,
						content: 'changed after digest\n',
					},
				},
			)
			try {
				expect(await once(worker, 'message')).toStrictEqual(['ready'])
				const changed = once(worker, 'message')
				const entries = stageHost(checkout, host)
				expect(await changed).toStrictEqual(['changed'])
				const entry = entries.find((candidate) => candidate.destination === 'tests/setupPolicy.ts')
				expect(entry?.digest).toBe(computeFileDigest(join(host, entry?.storage ?? 'absent')))
			} finally {
				await worker.terminate()
			}
		} finally {
			workspace.destroy()
		}
	})

	// The canon left `HOST_PATHS`, and a target receives one path out of it, so the
	// only proof that the whole canon still reaches the published root is a real
	// stage of this repository. The committed inventory is the comparison, because a
	// release ships that file and a different call produced it.
	it('stages the canon beside the vendored set from this checkout', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const entries = stageHost(WORKSPACE_ROOT, join(workspace.path, 'host'))
			const destinations = entries.map((entry) => entry.destination)
			const held = new Set(destinations)
			// A canon member the checkout no longer holds stays owned so a target's copy reports
			// foreign, and the stage ships nothing for it, so only present members reach the root.
			for (const path of CANON_PATHS.filter((member) => existsSync(join(WORKSPACE_ROOT, member)))) {
				expect(held.has(path) || destinations.some((one) => one.startsWith(`${path}/`))).toBe(true)
			}
			expect(held.has('CLAUDE.md')).toBe(false)
			for (const path of ['.claude/settings.json', 'scripts/deps.sh', 'LICENSE']) {
				expect(held.has(path)).toBe(true)
			}
			const inventory: unknown = JSON.parse(
				readFileSync(join(WORKSPACE_ROOT, HOST_INVENTORY_PATH), 'utf8'),
			)
			if (!isRecord(inventory) || !arrayOf(isRecord)(inventory.entries)) {
				throw new Error('The committed host inventory carries no entry list')
			}
			const declared = inventory.entries.flatMap((entry) =>
				isString(entry.destination) ? [entry.destination] : [],
			)
			expect(declared.length).toBe(inventory.entries.length)
			expect(destinations.toSorted()).toStrictEqual(declared.toSorted())
			expect(requireValue(readHostManifest(join(workspace.path, 'host')))).toStrictEqual(inventory)
		} finally {
			workspace.destroy()
		}
	}, 10_000)

	it('stages no file that git diff --check reports', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const entries = stageHost(WORKSPACE_ROOT, join(workspace.path, 'host'))
			const paths = entries.map((entry) => entry.destination)
			expect(paths).toEqual(
				expect.arrayContaining([
					'.editorconfig',
					'.gitattributes',
					'.gitignore',
					'guides/scaffold.md',
				]),
			)
			const tracked = executeSync(
				{ file: 'git', arguments: ['ls-files', '--error-unmatch', '-z', '--', ...paths] },
				{ workspace: WORKSPACE_ROOT },
			)
			expect(tracked.stdout.split('\0').filter(Boolean).toSorted()).toStrictEqual(paths.toSorted())
			const empty = executeSync(
				{ file: 'git', arguments: ['hash-object', '-t', 'tree', '--stdin'] },
				{ workspace: WORKSPACE_ROOT, input: '' },
			).stdout.trim()
			const check = executeSync(
				{ file: 'git', arguments: ['diff', '--check', empty, '--', ...paths] },
				{ workspace: WORKSPACE_ROOT, strict: false },
			)
			expect(check.stdout).toBe('')
			expect(check.code).toBe(0)
		} finally {
			workspace.destroy()
		}
	}, 10000)

	it('records the exact digest of every staged file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const entries = stageHost(checkout, join(workspace.path, 'host'))
			for (const entry of entries) {
				expect(entry.digest).toBe(computeFileDigest(join(checkout, entry.destination)))
			}
		} finally {
			workspace.destroy()
		}
	})

	it('stages every vendored path and writes the membership it staged', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			const expected = buildCheckoutManifest()
			expect(stageHost(checkout, host)).toEqual(expected.entries)
			expect(readHostManifest(host)).toEqual(expected)
		} finally {
			workspace.destroy()
		}
	})

	it('stores exactly the files its manifest declares, and nothing else', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host)
			expect(listFiles(host)).toEqual(
				[...entries.map((entry) => entry.storage), 'manifest.json'].sort(),
			)
			expect(readFileText(host, 'dotfiles/editorconfig')).toBe('.editorconfig\n')
			expect(readFileText(host, 'claude/rules/sample.md')).toBe('.claude/rules/sample.md\n')
		} finally {
			workspace.destroy()
		}
	})

	it('declares the directory holding no file, which no entry can record', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host)
			const manifest = readHostManifest(host)
			expect(manifest?.roots).toContain('.claude/skills')
			expect(entries.some((entry) => entry.destination.startsWith('.claude/skills/'))).toBe(false)
			// The control: a vendored directory that does carry a file is declared as
			// a root and carries an entry, so the empty one is told apart by its
			// entries rather than by its absence from the roots.
			expect(manifest?.roots).toContain('.claude/rules')
			expect(entries.some((entry) => entry.destination.startsWith('.claude/rules/'))).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('declares every directory nested beneath a vendored directory as a root', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.ensure('checkout/.claude/skills/orkestrel-falsify/references')
			const host = join(workspace.path, 'host')
			stageHost(checkout, host)
			expect(readHostManifest(host)?.roots).toEqual(
				expect.arrayContaining([
					'.claude/skills',
					'.claude/skills/orkestrel-falsify',
					'.claude/skills/orkestrel-falsify/references',
				]),
			)
		} finally {
			workspace.destroy()
		}
	})

	it('sorts entries by storage name and roots as paths', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host)
			const storage = entries.map((entry) => entry.storage)
			expect(storage).toEqual([...storage].sort())
			const roots = readHostManifest(host)?.roots ?? []
			expect(roots).toEqual([...roots].sort())
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a checkout missing a vendored path, names every one, and creates nothing', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			workspace.remove('checkout/LICENSE')
			workspace.remove('checkout/.cursor/rules')
			expect(captureScaffoldCode(() => stageHost(checkout, host))).toBe('TARGET')
			expect(isPhysicalDirectory(host)).toBe(false)
			// The control: the same checkout stages cleanly after both paths are back,
			// so the refusal is the missing membership rather than the fixture.
			workspace.write('checkout/LICENSE', 'LICENSE\n')
			workspace.write('checkout/.cursor/rules/sample.md', '.cursor/rules/sample.md\n')
			expect(stageHost(checkout, host).length).toBeGreaterThan(0)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a host root that is not vacant and leaves what it holds', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = workspace.ensure('host')
			workspace.write('host/existing.md', 'existing\n')
			expect(captureScaffoldCode(() => stageHost(checkout, host))).toBe('TARGET')
			expect(listFiles(host)).toEqual(['existing.md'])
		} finally {
			workspace.destroy()
		}
	})

	it('refuses an argument that is not a host path and a checkout that is not a directory', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			expect(captureScaffoldCode(() => stageHost('project/nul', host))).toBe('INVALID')
			expect(captureScaffoldCode(() => stageHost(checkout, 'project/nul'))).toBe('INVALID')
			expect(captureScaffoldCode(() => stageHost(join(workspace.path, 'absent'), host))).toBe(
				'TARGET',
			)
			expect(captureScaffoldCode(() => stageHost(workspace.write('file.md', 'hi\n'), host))).toBe(
				'TARGET',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('skips a credential found beneath a vendored directory and stages its sibling', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/.claude/rules/.npmrc', '//registry:_authToken=secret\n')
			workspace.write('checkout/.claude/rules/names.md', '.claude/rules/names.md\n')
			workspace.write('checkout/.claude/rules/.aws/credentials', 'key\n')
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host)
			const destinations = entries.map((entry) => entry.destination)
			expect(destinations).not.toContain('.claude/rules/.npmrc')
			expect(destinations).not.toContain('.claude/rules/.aws/credentials')
			expect(readHostManifest(host)?.roots).not.toContain('.claude/rules/.aws')
			// The control: the sibling written in the same directory in the same test
			// is staged, so the omission is the deny-list rather than a directory the
			// walk never reached.
			expect(destinations).toContain('.claude/rules/names.md')
		} finally {
			workspace.destroy()
		}
	})

	it('refuses two vendored files that claim one storage name', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			workspace.write('checkout/.claude/rules/names.md', 'plain\n')
			workspace.write('checkout/.claude/rules/.names.md', 'dotted\n')
			expect(pathToStorage('.claude/rules/names.md')).toBe(pathToStorage('.claude/rules/.names.md'))
			expect(captureScaffoldCode(() => stageHost(checkout, join(workspace.path, 'host')))).toBe(
				'TARGET',
			)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a vendored path that is not a plain file and one that leaves the checkout', () => {
		const outside = createScratch({ prefix: SCRATCH_PREFIX })
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const shared = workspace.write('checkout/.claude/rules/shared.md', 'shared\n')
			linkSync(shared, join(workspace.path, 'checkout', '.claude', 'rules', 'twin.md'))
			expect(captureScaffoldCode(() => stageHost(checkout, join(workspace.path, 'host')))).toBe(
				'TARGET',
			)
			workspace.remove('checkout/.claude/rules/shared.md')
			workspace.remove('checkout/.claude/rules/twin.md')
			workspace.link('checkout/.claude/rules/escape', outside.path)
			expect(captureScaffoldCode(() => stageHost(checkout, join(workspace.path, 'host2')))).toBe(
				'INVALID',
			)
		} finally {
			workspace.destroy()
			outside.destroy()
		}
	})

	it('produces a host a materializer accepts and writes every vendored shape from', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			stageHost(checkout, host)
			const target = join(workspace.path, 'target')
			const materializer = new Materializer({ host })
			try {
				const result = materializer.materialize(
					buildPlan({
						groups: ['docs', 'orchestration', 'configs'],
						artifacts: [
							buildHostArtifact({ path: 'AGENTS.md', group: 'docs' }),
							buildHostArtifact({ path: '.claude/rules', group: 'orchestration' }),
							buildHostArtifact({ path: '.claude/skills', group: 'orchestration' }),
							buildHostArtifact({ path: '.editorconfig', group: 'configs' }),
						],
					}),
					target,
				)
				expect(result.written).toContain('AGENTS.md')
				expect(readFileText(target, 'AGENTS.md')).toBe('AGENTS.md\n')
				expect(readFileText(target, '.claude/rules/sample.md')).toBe('.claude/rules/sample.md\n')
				expect(readFileText(target, '.editorconfig')).toBe('.editorconfig\n')
				expect(isPhysicalDirectory(join(target, '.claude', 'skills'))).toBe(true)
				expect(listFiles(join(target, '.claude', 'skills'))).toEqual([])
			} finally {
				materializer.destroy()
			}
		} finally {
			workspace.destroy()
		}
	})

	it('writes a manifest whose membership a reader refuses after it is edited', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const host = join(workspace.path, 'host')
			const entries = stageHost(checkout, host)
			const manifest = readHostManifest(host)
			expect(manifest).toBeDefined()
			// The control on the verification itself: the reader that accepted the
			// staged manifest above refuses the same manifest with one entry added,
			// so acceptance is a check rather than a shape the reader cannot fail.
			workspace.write(
				'host/manifest.json',
				JSON.stringify({ ...manifest, entries: [...entries, buildHostManifestEntry()] }),
			)
			expect(captureScaffoldCode(() => readHostManifest(host))).toBe('TARGET')
		} finally {
			workspace.destroy()
		}
	})
})

describe('stageInventory', () => {
	it('writes the same validated inventory that host staging derives', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const path = join(workspace.path, 'host.json')
			const expected = buildCheckoutManifest()
			expect(stageInventory(checkout, path)).toEqual(expected)
			expect(readFileSync(path, 'utf8')).toBe(`${JSON.stringify(expected, null, '\t')}\n`)
		} finally {
			workspace.destroy()
		}
	})

	it('replaces an earlier inventory and refuses an invalid path', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const checkout = createCheckout(workspace, 'checkout')
			const path = workspace.write('host.json', 'stale\n')
			expect(stageInventory(checkout, path)).toEqual(buildCheckoutManifest())
			expect(captureScaffoldCode(() => stageInventory(checkout, 'project/nul'))).toBe('INVALID')
		} finally {
			workspace.destroy()
		}
	})
})

describe('readAnchor write anchors', () => {
	it('captures exact native bigint device and inode values', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('project')
			const native = lstatSync(target, { bigint: true })
			const anchor = requireValue(readAnchor(target))
			expect(anchor.device).toBe(native.dev)
			expect(anchor.inode).toBe(native.ino)
			expect(typeof anchor.device).toBe('bigint')
			expect(typeof anchor.inode).toBe('bigint')
		} finally {
			workspace.destroy()
		}
	})

	it('captures a directory identity and matches it while it is untouched', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('project')
			const anchor = readAnchor(target)
			expect(anchor?.path).toBe(target)
			expect(anchor !== undefined && matchesAnchor(anchor)).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses to capture a file, an absent path, and a redirected directory', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			expect(readAnchor(workspace.write('AGENTS.md', 'hi\n'))).toBeUndefined()
			expect(readAnchor(join(workspace.path, 'absent'))).toBeUndefined()
			expect(readAnchor(workspace.link('mirror', workspace.ensure('real')))).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})

	it('reports a directory swapped in by rename', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('project')
			const anchor = readAnchor(target)
			expect(anchor).toBeDefined()
			if (anchor === undefined) throw new Error('readAnchor read no anchor')
			const replacement = workspace.ensure('replacement')
			const originalNative = lstatSync(target, { bigint: true })
			const replacementNative = lstatSync(replacement, { bigint: true })
			expect(
				replacementNative.dev === originalNative.dev &&
					replacementNative.ino === originalNative.ino,
			).toBe(false)
			// The original moves aside rather than being replaced in place. Windows
			// refuses a rename onto an existing directory, and holding the original
			// allocated elsewhere also stops the filesystem reissuing its inode to the
			// replacement, which ext4 does and which would make the anchor match again
			// for a reason that has nothing to do with the swap.
			renameSync(target, join(workspace.path, 'retired'))
			renameSync(replacement, target)
			const currentNative = lstatSync(target, { bigint: true })
			const retiredNative = lstatSync(join(workspace.path, 'retired'), { bigint: true })
			expect(currentNative.dev).toBe(replacementNative.dev)
			expect(currentNative.ino).toBe(replacementNative.ino)
			expect(retiredNative.dev).toBe(originalNative.dev)
			expect(retiredNative.ino).toBe(originalNative.ino)
			expect(matchesAnchor(anchor)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses independent device and inode mismatches', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const anchor = requireValue(readAnchor(workspace.ensure('project')))
			expect(matchesAnchor({ ...anchor, device: anchor.device + 1n })).toBe(false)
			expect(matchesAnchor({ ...anchor, inode: anchor.inode + 1n })).toBe(false)
			expect(matchesAnchor(anchor)).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a path replaced by a file', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const anchor = requireValue(readAnchor(workspace.ensure('project')))
			renameSync(anchor.path, join(workspace.path, 'retired'))
			workspace.write('project', 'replacement\n')
			expect(lstatSync(anchor.path).isFile()).toBe(true)
			expect(matchesAnchor(anchor)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a path replaced by a symlink to a directory', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('project')
			const anchor = readAnchor(target)
			expect(anchor).toBeDefined()
			if (anchor === undefined) throw new Error('readAnchor read no anchor')
			const replacement = workspace.ensure('replacement')
			rmSync(target, { recursive: true })
			workspace.link('project', replacement)
			expect(lstatSync(target).isSymbolicLink()).toBe(true)
			expect(matchesAnchor(anchor)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a directory that is gone', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const target = workspace.ensure('project')
			const anchor = readAnchor(target)
			expect(anchor).toBeDefined()
			if (anchor === undefined) throw new Error('readAnchor read no anchor')
			rmSync(target, { recursive: true })
			expect(matchesAnchor(anchor)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})
})

describe('readExpectation write expectations', () => {
	it('captures absence as a state rather than as a failure', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = join(workspace.path, 'absent.md')
			expect(readExpectation(path)).toEqual({ path, shape: 'absent' })
			expect(matchesExpectation({ path, shape: 'absent' })).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('captures a file with its identity, size, and bytes', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = workspace.write('AGENTS.md', 'hi\n')
			const expectation = readExpectation(path)
			expect(expectation?.shape).toBe('file')
			expect(expectation?.size).toBe(3)
			expect(expectation?.digest).toBe(computeDigest('hi\n'))
			expect(expectation !== undefined && matchesExpectation(expectation)).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('captures a directory without claiming bytes it never read', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = workspace.ensure('guides')
			const expectation = readExpectation(path)
			expect(expectation?.shape).toBe('directory')
			expect(expectation?.digest).toBeUndefined()
			expect(expectation?.size).toBeUndefined()
			expect(expectation !== undefined && matchesExpectation(expectation)).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('reports a file whose bytes moved and one that vanished', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = workspace.write('AGENTS.md', 'hi\n')
			const expectation = readExpectation(path)
			expect(expectation).toBeDefined()
			if (expectation === undefined) throw new Error('readExpectation read no expectation')
			workspace.write('AGENTS.md', 'bye\n')
			expect(matchesExpectation(expectation)).toBe(false)
			rmSync(path)
			expect(matchesExpectation(expectation)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('reports an absence that has since been filled', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = join(workspace.path, 'new.md')
			expect(matchesExpectation({ path, shape: 'absent' })).toBe(true)
			workspace.write('new.md', 'hi\n')
			expect(matchesExpectation({ path, shape: 'absent' })).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses to capture a shape it will not write over', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const file = workspace.write('AGENTS.md', 'hi\n')
			linkSync(file, join(workspace.path, 'CLAUDE.md'))
			expect(readExpectation(file)).toBeUndefined()
			expect(readExpectation(workspace.link('mirror', workspace.ensure('real')))).toBeUndefined()
		} finally {
			workspace.destroy()
		}
	})
})

describe('matchesPrecondition write preconditions', () => {
	it('binds an absent destination to its absence', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = join(workspace.path, 'new.md')
			expect(matchesPrecondition({ path, shape: 'absent' })).toBe(true)
			workspace.write('new.md', 'hi\n')
			expect(matchesPrecondition({ path, shape: 'absent' })).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('binds a file to its bytes, and to presence alone when no digest is stated', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = workspace.write('AGENTS.md', 'hi\n')
			const digest = computeDigest('hi\n')
			expect(matchesPrecondition({ path, shape: 'file', digest })).toBe(true)
			workspace.write('AGENTS.md', 'bye\n')
			expect(matchesPrecondition({ path, shape: 'file', digest })).toBe(false)
			expect(matchesPrecondition({ path, shape: 'file' })).toBe(true)
		} finally {
			workspace.destroy()
		}
	})

	it('accepts a file rewritten to identical bytes, which an expectation refuses', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const path = workspace.write('AGENTS.md', 'hi\n')
			const expectation = readExpectation(path)
			expect(expectation).toBeDefined()
			if (expectation === undefined) throw new Error('readExpectation read no expectation')
			rmSync(path)
			workspace.write('AGENTS.md', 'hi\n')
			expect(matchesPrecondition({ path, shape: 'file', digest: computeDigest('hi\n') })).toBe(true)
			expect(matchesExpectation(expectation)).toBe(false)
		} finally {
			workspace.destroy()
		}
	})

	it('refuses a destination whose shape is not the one stated', () => {
		const workspace = createScratch({ prefix: SCRATCH_PREFIX })
		try {
			const directory = workspace.ensure('guides')
			expect(matchesPrecondition({ path: directory, shape: 'file' })).toBe(false)
			expect(matchesPrecondition({ path: directory, shape: 'absent' })).toBe(false)
		} finally {
			workspace.destroy()
		}
	})
})

// A `for…of` loop reads one entry, works on it, and stops at the first failure, where a copy of the
// list reads every entry first. Each case runs the helper over a list of two recorded entries and
// pins the constructor it raised and the entries it read, as the loop the helper replaced gave them.
describe('server helpers over a caller-supplied list read one entry at a time', () => {
	const workspace = createScratch({ prefix: SCRATCH_PREFIX })
	const manifest = buildVendoredManifest()
	const floor = {
		manifest,
		bytes: Object.fromEntries(
			manifest.entries.map((entry) => [entry.destination, contentToHex(`${entry.destination}\n`)]),
		),
	}

	afterAll(() => {
		workspace.destroy()
	})

	it.each([
		buildLazyCase('the removed paths whose directories are pruned', (shape) =>
			readLazily(
				shape,
				() => 'notes/entry.md',
				(removed) => pruneEmptiedDirectories(workspace.path, removed),
				refuseText,
			),
		),
		buildLazyCase('the rows a host is assembled from', (shape) =>
			readLazily(
				shape,
				buildFoundFile,
				(files) => filesToHost(files, floor),
				refuseObject(buildFoundFile),
			),
		),
		buildLazyCase(
			'the entries a floor host declares',
			(shape) =>
				readLazily(
					shape,
					buildDeclaredEntry,
					(entries) =>
						filesToHost([buildFoundFile()], {
							manifest: { ...manifest, entries },
							bytes: floor.bytes,
						}),
					refuseObject(buildDeclaredEntry),
				),
			{
				hole: { outcome: 'TypeError', reads: [1] },
				refused: { outcome: 'RangeError', reads: [1] },
				dense: { outcome: 'return', reads: [0, 1, 0, 1] },
			},
		),
		buildLazyCase(
			'the paths a snapshot is read over',
			(shape) =>
				readLazily(
					shape,
					() => 'AGENTS.md',
					(paths) => readSnapshot(workspace.path, paths),
					refuseText,
				),
			{
				hole: { outcome: 'ScaffoldError', reads: [1] },
				refused: { outcome: 'RangeError', reads: [1] },
				refusal: { outcome: 'ScaffoldError', reads: [0] },
				dense: { outcome: 'return', reads: [0, 1, 0, 1] },
			},
		),
	])('reads $label one entry at a time', ({ read, hole, refused, refusal, dense }) => {
		expect(read('hole-before-entry')).toStrictEqual(hole)
		expect(read('hole-before-refusal')).toStrictEqual(refused)
		expect(read('refusal-before-entry')).toStrictEqual(refusal)
		expect(read('dense-pair')).toStrictEqual(dense)
	})
})

// A `for…of` loop takes the iterator a list names and refuses a list that names none, where
// `Array.from` and `values()` fall back to the indexes and answer. Each case runs the helper over a
// list whose `Symbol.iterator` is `undefined` and pins the constructor and the entries read before
// the iterator was taken, as the loop the helper replaced gave them.
describe('server helpers over a list without an iterator refuse it as the loop did', () => {
	const workspace = createScratch({ prefix: SCRATCH_PREFIX })
	const manifest = buildVendoredManifest()
	const floor = {
		manifest,
		bytes: Object.fromEntries(
			manifest.entries.map((entry) => [entry.destination, contentToHex(`${entry.destination}\n`)]),
		),
	}

	afterAll(() => {
		workspace.destroy()
	})

	it.each([
		buildMissingCase(
			'the removed paths whose directories are pruned',
			() => 'notes/entry.md',
			(removed) => pruneEmptiedDirectories(workspace.path, removed),
		),
		buildMissingCase('the rows a host is assembled from', buildFoundFile, (files) =>
			filesToHost(files, floor),
		),
		// The declared entries are mapped to their destinations before the iterator is taken.
		buildMissingCase(
			'the entries a floor host declares',
			buildDeclaredEntry,
			(entries) =>
				filesToHost([buildFoundFile()], {
					manifest: { ...manifest, entries },
					bytes: floor.bytes,
				}),
			[0, 1],
		),
		// The paths are checked as plannable before the iterator is taken.
		buildMissingCase(
			'the paths a snapshot is read over',
			() => 'AGENTS.md',
			(paths) => readSnapshot(workspace.path, paths),
			[0, 1],
		),
		buildMissingCase(
			'the destinations a host stages',
			() => 'AGENTS.md',
			(destinations) => stageBytes(floor, workspace.path, destinations),
		),
	])('refuses $label after the reads it names', ({ read, reads }) => {
		expect(read()).toStrictEqual({ outcome: 'TypeError', reads })
	})
})

// A `for…of` loop closes its iterator when it returns early and when its body throws, and it leaves
// an iterator that ended alone. A close that raises surfaces when the loop returned, and gives way to
// the body's own error when the body threw. Each case hands the helper a list whose iterator records
// its steps and its closes, and pins the log and the constructor the loop the helper replaced gave.
describe('filesToHost closes the iterators of the lists it stops reading as the loop did', () => {
	const manifest = buildVendoredManifest()
	const floor = {
		manifest,
		bytes: Object.fromEntries(
			manifest.entries.map((entry) => [entry.destination, contentToHex(`${entry.destination}\n`)]),
		),
	}
	const rows = new Map<number, () => HostFile>([
		[0, () => buildFoundFile('scripts/deps.sh')],
		[1, () => buildFoundFile('guides/guide.md')],
	])

	it.each([
		['a row that is not found', buildMissingFile],
		['a row that names an undeclared path', () => buildFoundFile('smuggled.md')],
	])('closes the files once at %s and answers undefined', (_label, createRefusedFile) => {
		const closable = createClosableList(
			2,
			new Map([
				[0, createRefusedFile],
				[1, () => buildFoundFile('guides/guide.md')],
			]),
		)

		expect(filesToHost(closable.list, floor)).toBeUndefined()
		expect(closable.calls).toStrictEqual(['iter', 'next', 'get:0', 'return'])
	})

	it('closes the files once when a row throws, as the loop closed them for a body that threw', () => {
		const closable = createClosableList(2, new Map([[1, () => buildFoundFile('scripts/deps.sh')]]))

		expect(() => filesToHost(closable.list, floor)).toThrow(TypeError)
		expect(closable.calls).toStrictEqual(['iter', 'next', 'return'])
	})

	it('leaves the files alone when they end and reads the step that finds them done', () => {
		const closable = createClosableList(2, rows)

		expect(filesToHost(closable.list, floor)).toBeDefined()
		expect(closable.calls).toStrictEqual(['iter', 'next', 'get:0', 'next', 'get:1', 'next'])
	})

	it('surfaces the close of the files when the loop returned and drops it when a row threw', () => {
		const stopped = createClosableList(1, new Map([[0, buildMissingFile]]), { close: refuseClose })
		const thrown = createClosableList(1, new Map<number, () => HostFile>(), { close: refuseClose })
		const answered = createClosableList(1, new Map([[0, buildMissingFile]]), { close: () => 5 })

		expect(() => filesToHost(stopped.list, floor)).toThrow(EvalError)
		expect(() => filesToHost(thrown.list, floor)).toThrow(TypeError)
		expect(() => filesToHost(answered.list, floor)).toThrow(TypeError)
		expect(stopped.calls).toStrictEqual(['iter', 'next', 'get:0', 'return'])
		expect(thrown.calls).toStrictEqual(['iter', 'next', 'return'])
	})

	it('closes the floor entries once at an entry with no bytes and answers undefined', () => {
		const closable = createClosableList(
			2,
			new Map([
				[0, () => buildDeclaredEntry('scripts/deps.sh')],
				[1, () => buildDeclaredEntry('scripts/npm.sh')],
			]),
		)

		expect(
			filesToHost([], { manifest: { ...manifest, entries: closable.list }, bytes: floor.bytes }),
		).toBeUndefined()
		// The declared destinations are mapped by index before the iterator is taken.
		expect(closable.calls).toStrictEqual(['get:0', 'get:1', 'iter', 'next', 'get:0', 'return'])
	})

	it('closes the floor entries once when an entry throws and surfaces a close only on a return', () => {
		const thrown = createClosableList(2, new Map([[1, buildDeclaredEntry]]), {
			close: refuseClose,
		})
		const stopped = createClosableList(1, new Map([[0, buildDeclaredEntry]]), {
			close: refuseClose,
		})

		expect(() =>
			filesToHost([], { manifest: { ...manifest, entries: thrown.list }, bytes: floor.bytes }),
		).toThrow(TypeError)
		expect(() =>
			filesToHost([], { manifest: { ...manifest, entries: stopped.list }, bytes: floor.bytes }),
		).toThrow(EvalError)
		expect(thrown.calls).toStrictEqual(['get:1', 'iter', 'next', 'return'])
	})
})

// A `for…of` loop reads every entry the iterator of a list yields, however long the list says it is.
// A list whose iterator is replaced can yield more entries than its `length`, fewer, or the same
// number in another order. Each case hands the helper such a list, whose iterator records its steps
// and its closes, and pins the answer and the log the loop the helper replaced gave.
describe('filesToHost reads the entries the iterators of its lists yield, not the lists’ lengths', () => {
	const manifest = buildVendoredManifest()
	const floor = {
		manifest,
		bytes: Object.fromEntries(
			manifest.entries.map((entry) => [entry.destination, contentToHex(`${entry.destination}\n`)]),
		),
	}

	it('holds the later row of an iterator that yields more rows than the list is long', () => {
		const rows = createServedList<HostFile>([], buildLiveFiles('first\n', 'second\n'))
		const assembled = filesToHost(rows.list, floor)

		expect(assembled?.bytes['scripts/deps.sh']).toBe(contentToHex('second\n'))
		expect(
			assembled?.manifest.entries.find((one) => one.destination === 'scripts/deps.sh')?.digest,
		).toBe(computeDigest('second\n'))
		expect(rows.calls).toStrictEqual(['iter', 'next', 'next', 'next'])
	})

	it('reaches the refusal of an iterator that yields it beyond the list length and closes once', () => {
		const rows = createServedList<HostFile>(
			[],
			[...buildLiveFiles('first\n', 'second\n'), buildMissingFile()],
		)

		expect(filesToHost(rows.list, floor)).toBeUndefined()
		expect(rows.calls).toStrictEqual(['iter', 'next', 'next', 'next', 'return'])
	})

	it('holds the row of an iterator that yields fewer rows than the list is long', () => {
		const rows = createServedList<HostFile>(
			buildLiveFiles('one\n', 'two\n', 'three\n'),
			buildLiveFiles('only\n'),
		)
		const assembled = filesToHost(rows.list, floor)

		expect(assembled?.bytes['scripts/deps.sh']).toBe(contentToHex('only\n'))
		expect(rows.calls).toStrictEqual(['iter', 'next', 'next'])
	})

	it('holds the row an iterator yields last when it yields the rows in another order', () => {
		const rows = createServedList<HostFile>(
			buildLiveFiles('first\n', 'second\n'),
			buildLiveFiles('second\n', 'first\n'),
		)
		const assembled = filesToHost(rows.list, floor)

		expect(assembled?.bytes['scripts/deps.sh']).toBe(contentToHex('first\n'))
		expect(rows.calls).toStrictEqual(['iter', 'next', 'next', 'next'])
	})

	it('digests every floor entry an iterator yields beyond the list length', () => {
		const served = [
			selectHostManifestEntry(manifest, 'AGENTS.md'),
			selectHostManifestEntry(manifest, '.claude/agents/orkestrel.md'),
			selectHostManifestEntry(manifest, '.claude/rules/names.md'),
		]
		const entries = createServedList([selectHostManifestEntry(manifest, 'AGENTS.md')], served)
		const assembled = filesToHost([], {
			manifest: { ...manifest, entries: entries.list },
			bytes: floor.bytes,
		})

		expect(assembled?.manifest.entries.map((one) => one.destination)).toStrictEqual(
			served.map((one) => one.destination),
		)
		expect(Object.keys(assembled?.bytes ?? {})).toStrictEqual(served.map((one) => one.destination))
		expect(entries.calls).toStrictEqual(['iter', 'next', 'next', 'next', 'next'])
	})

	it('reaches the entry with no bytes an iterator yields beyond the list length and closes once', () => {
		const entries = createServedList(
			[],
			[
				selectHostManifestEntry(manifest, 'AGENTS.md'),
				selectHostManifestEntry(manifest, 'scripts/deps.sh'),
			],
		)

		expect(
			filesToHost([], { manifest: { ...manifest, entries: entries.list }, bytes: floor.bytes }),
		).toBeUndefined()
		expect(entries.calls).toStrictEqual(['iter', 'next', 'next', 'return'])
	})

	it('digests the entry an iterator yields when it yields fewer entries than the list is long', () => {
		const entries = createServedList(manifest.entries, [
			selectHostManifestEntry(manifest, 'guides/guide.md'),
		])
		const assembled = filesToHost([], {
			manifest: { ...manifest, entries: entries.list },
			bytes: floor.bytes,
		})

		expect(assembled?.manifest.entries.map((one) => one.destination)).toStrictEqual([
			'guides/guide.md',
		])
		expect(entries.calls).toStrictEqual(['iter', 'next', 'next'])
	})

	it('digests the entries in the order an iterator yields them when it yields another order', () => {
		const forward = manifest.entries.slice(0, 3)
		const entries = createServedList(forward, [...forward].reverse())
		const assembled = filesToHost([], {
			manifest: { ...manifest, entries: entries.list },
			bytes: floor.bytes,
		})

		expect(assembled?.manifest.entries.map((one) => one.destination)).toStrictEqual(
			[...forward].reverse().map((one) => one.destination),
		)
		expect(entries.calls).toStrictEqual(['iter', 'next', 'next', 'next', 'next'])
	})
})

describe('helpers this repository read as a real target', () => {
	it('reads its own checkout through the same helpers a target goes through', () => {
		const snapshot = readSnapshot(WORKSPACE_ROOT, ['package.json', 'AGENTS.md', 'absent.md'])
		expect(Object.keys(snapshot).sort()).toEqual(['AGENTS.md', 'package.json'])
		expect(readFileText(WORKSPACE_ROOT, 'package.json')?.startsWith('{')).toBe(true)
		expect(isVacant(WORKSPACE_ROOT)).toBe(false)
		expect(readHostManifest(WORKSPACE_ROOT)).toBeUndefined()
		expect(listFiles(join(WORKSPACE_ROOT, 'configs', 'src')).length).toBeGreaterThan(0)
	})
})
