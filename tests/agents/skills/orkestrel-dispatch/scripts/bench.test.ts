import { spawnSync } from 'node:child_process'
import { linkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { isString } from '@orkestrel/contract'
import { createScratch } from '@orkestrel/test/server'
import {
	BENCH_SCRIPT,
	buildEnvironment as buildTestEnvironment,
	createClaudeExecutable,
	runFlagRefusals,
	runSkillScript,
	WORKSPACE_ROOT,
} from '../../../../setupServer.js'
import {
	AUTH_MODES,
	buildClaudeArgs,
	CLAUDE_API_BUDGET,
	OPTIONS,
	DEFAULT_CAP,
	GEMINI_MODEL,
	MAX_CAP_SECONDS,
	isLive,
	parseArguments,
	parseCap,
	parseJSONLine,
	probeClaude,
	probeCodex,
	probeGemini,
	quote,
	readNumber,
	readString,
	readVersion,
	redactAccount,
	redactKey,
	runCommand,
	runRoundTrip,
	SANDBOX_MODES,
	selectProbe,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/bench.ts'

const GEMINI_SESSION = '11111111-2222-4333-8444-555555555555'

// Holds the milliseconds a probe call may run while the fixture holds one of them for STALL_MS.
const STALL_BOUND_MS = 4000

// Ends a held fixture call, so a probe that lost its bound fails its assertion instead of hanging.
const STALL_MS = 12_000

// Holds a fictional key in no real key format.
const GEMINI_KEY = 'fictional-placeholder-for-tests'

// Stands in for `agy` under `node -e`: it appends each call but `--version` to FIXTURE_LOG as JSON,
// FIXTURE_STALL names the call it holds for STALL_MS, and the other FIXTURE_ variables choose its
// exits, version, stderr note, conversation id, answer, and denied action. It prints its
// GEMINI_API_KEY in place of each `{key}` a FIXTURE_ variable holds.
const GEMINI_PROGRAM = `
const args = process.argv.slice(1)
const env = Object.fromEntries(Object.entries(process.env).map(([name, value]) => [name, name.startsWith('FIXTURE_') ? value.replaceAll('{key}', process.env.GEMINI_API_KEY) : value]))
setTimeout(() => {
	if (args[0] === '--version') {
		process.stdout.write((env.FIXTURE_VERSION ?? '1.6.3') + '\\n')
		process.exitCode = Number(env.FIXTURE_VERSION_EXIT ?? 0)
	} else {
		require('node:fs').appendFileSync(env.FIXTURE_LOG, JSON.stringify(args) + '\\n')
		if (args[0] === 'login') {
			process.stdout.write('Signed in as ada@example.com (Google OAuth).\\n')
			process.stderr.write(env.FIXTURE_NOTE ?? '')
			process.exitCode = Number(env.FIXTURE_LOGIN_EXIT ?? 0)
		} else if (args[0] === 'conversations') {
			process.exitCode = Number(env.FIXTURE_CLEAN_EXIT ?? 0)
		} else {
			const id = env.FIXTURE_SESSION ?? '${GEMINI_SESSION}'
			const denied = env.FIXTURE_DENIED === undefined ? {} : { denied_actions: [{ action: env.FIXTURE_DENIED }] }
			process.stderr.write(env.FIXTURE_NOTE ?? '')
			console.log(JSON.stringify({ event: 'init', conversation_id: id, init: { model: 'm', tools: [] } }))
			console.log(JSON.stringify({ event: 'result', result: { conversation_id: id, status: 'SUCCESS', response: env.FIXTURE_ANSWER ?? 'READY', ...denied } }))
		}
	}
}, args[0] === env.FIXTURE_STALL ? ${String(STALL_MS)} : 0)
`

describe('bench.ts', () => {
	it('refuses a call that names no bench or gives a flag with no value', () => {
		expect(runSkillScript(BENCH_SCRIPT, []).status).toBe(64)
		expect(runSkillScript(BENCH_SCRIPT, ['--cursor', '--resolve', '--cap']).status).toBe(64)
		expect(runSkillScript(BENCH_SCRIPT, ['--codex', '--model']).status).toBe(64)
	})

	it('refuses an unknown flag with the parseArgs message and two benches before any probe runs', () => {
		const dark = { PATH: '', Path: '' }
		const unknown = runSkillScript(BENCH_SCRIPT, ['--claude', '--bogus'], { env: dark })
		expect(unknown.status).toBe(64)
		expect(unknown.stderr).toContain("'--bogus'")
		expect(unknown.stderr).toContain('usage: bench.ts')
		expect(unknown.stdout).toBe('')
		const two = runSkillScript(BENCH_SCRIPT, ['--claude', '--codex'], { env: dark })
		expect(two.status).toBe(64)
		expect(two.stderr).toContain('usage: bench.ts')
		expect(two.stdout).toBe('')
	})

	it('reads the --flag=value form alike with --flag value', () => {
		const dark = { PATH: '', Path: '' }
		const equals = runSkillScript(BENCH_SCRIPT, ['--claude', '--model=opus', '--cap=5'], {
			env: dark,
		})
		expect(equals.status).toBe(3)
		expect(equals.json).toMatchObject({ bench: 'claude', live: false })
		const parsed = parseArguments(['--codex', '--sandbox=read-only', '--cap', '5'])
		expect(parsed).toEqual({
			success: true,
			value: { values: { codex: true, sandbox: 'read-only', cap: '5' }, positionals: [] },
		})
		expect(parseArguments(['--claude', 'stray']).success).toBe(false)
	})

	it('refuses a cap that is not a number of seconds above 0 as a usage fault, not as a dark bench', () => {
		const dark = { PATH: '', Path: '' }
		for (const cap of ['abc', '0', '-5', '', 'Infinity', String(MAX_CAP_SECONDS + 1)]) {
			const run = runSkillScript(BENCH_SCRIPT, ['--claude', `--cap=${cap}`], { env: dark })
			expect({ cap, status: run.status }).toEqual({ cap, status: 64 })
			expect(run.stderr).toContain(`--cap takes a number of seconds above 0 and at most`)
			expect(run.stderr).toContain(`not ${JSON.stringify(cap)}`)
			expect(run.stdout).toBe('')
		}
		const negative = runSkillScript(BENCH_SCRIPT, ['--claude', '--cap', '-5'], { env: dark })
		expect(negative.status).toBe(64)
		expect(negative.stderr).toContain("'--cap'")
		expect(runSkillScript(BENCH_SCRIPT, ['--claude', '--cap', '5'], { env: dark }).status).toBe(3)
	})

	it('refuses a sandbox outside the three modes and --resolve without --cursor as usage faults', () => {
		const dark = { PATH: '', Path: '' }
		for (const sandbox of ['sudo', 'READ-ONLY', 'workspace', '']) {
			const run = runSkillScript(BENCH_SCRIPT, ['--codex', '--sandbox', sandbox], { env: dark })
			expect({ sandbox, status: run.status }).toEqual({ sandbox, status: 64 })
			expect(run.stderr).toContain('--sandbox takes one of read-only, workspace-write')
			expect(run.stdout).toBe('')
		}
		for (const sandbox of SANDBOX_MODES) {
			const run = runSkillScript(BENCH_SCRIPT, ['--codex', '--sandbox', sandbox], { env: dark })
			expect({ sandbox, status: run.status }).toEqual({ sandbox, status: 3 })
		}
		for (const bench of ['--codex', '--claude']) {
			const run = runSkillScript(BENCH_SCRIPT, [bench, '--resolve'], { env: dark })
			expect({ bench, status: run.status }).toEqual({ bench, status: 64 })
			expect(run.stderr).toContain('--resolve belongs to --cursor')
			expect(run.stdout).toBe('')
		}
	})

	it('refuses --auth off --claude and invalid --auth values as usage faults', () => {
		const dark = { PATH: '', Path: '' }
		expect(AUTH_MODES).toEqual(['subscription', 'api', 'both'])
		expect(CLAUDE_API_BUDGET).toBe('0.25')
		for (const bench of ['--cursor', '--codex']) {
			const run = runSkillScript(BENCH_SCRIPT, [bench, '--auth', 'subscription'], { env: dark })
			expect({ bench, status: run.status }).toEqual({ bench, status: 64 })
			expect(run.stderr).toContain('--auth belongs to --claude')
			expect(run.stdout).toBe('')
		}
		for (const mode of ['bogus', 'API', '']) {
			const run = runSkillScript(BENCH_SCRIPT, ['--claude', '--auth', mode], { env: dark })
			expect({ mode, status: run.status }).toEqual({ mode, status: 64 })
			expect(run.stderr).toContain('--auth takes one of subscription, api, both')
			expect(run.stdout).toBe('')
		}
		for (const mode of AUTH_MODES) {
			const run = runSkillScript(BENCH_SCRIPT, ['--claude', '--auth', mode], { env: dark })
			expect({ mode, status: run.status }).toEqual({ mode, status: 3 })
		}
	})

	it('reports a Claude CLI that cannot start as a dark bench', () => {
		const run = runSkillScript(BENCH_SCRIPT, ['--claude'], { env: { PATH: '', Path: '' } })
		expect(run.status).toBe(3)
		expect(run.json).toMatchObject({ bench: 'claude', live: false })
		expect(run.json?.session).toBeUndefined()
	})

	it('reports a Codex CLI that cannot start as a dark bench', () => {
		const run = runSkillScript(BENCH_SCRIPT, ['--codex'], { env: { PATH: '', Path: '' } })
		expect(run.status).toBe(3)
		expect(run.json).toMatchObject({ bench: 'codex', live: false })
		expect(run.json?.session).toBeUndefined()
	})

	// The Cursor entry is read from LOCALAPPDATA inside the script's win32 branch alone, so the
	// resolution refusals are observable only where that branch runs.
	it.runIf(process.platform === 'win32')(
		'reports a missing or malformed versioned Cursor install as dark',
		() => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-' })
			try {
				const absent = runSkillScript(BENCH_SCRIPT, ['--cursor', '--resolve'], {
					cwd: scratch.path,
					env: { LOCALAPPDATA: scratch.path },
				})
				expect(absent.status).toBe(3)
				expect(absent.json?.live).toBe(false)
				expect(
					isString(absent.json?.error) && absent.json.error.includes('is not a directory'),
				).toBe(true)
				scratch.write('cursor-agent/versions', 'not a directory')
				const file = runSkillScript(BENCH_SCRIPT, ['--cursor', '--resolve'], {
					cwd: scratch.path,
					env: { LOCALAPPDATA: scratch.path },
				})
				expect(file.status).toBe(3)
				expect(isString(file.json?.error) && file.json.error.includes('is not a directory')).toBe(
					true,
				)
				scratch.remove('cursor-agent/versions')
				scratch.ensure('cursor-agent/versions/2026.01.01-abcdef0')
				const bare = runSkillScript(BENCH_SCRIPT, ['--cursor', '--resolve'], {
					cwd: scratch.path,
					env: { LOCALAPPDATA: scratch.path },
				})
				expect(bare.status).toBe(3)
				expect(
					isString(bare.json?.error) && bare.json.error.includes('lacks node.exe or index.js'),
				).toBe(true)
				scratch.write('cursor-agent/versions/2026.01.01-abcdef0/node.exe', '')
				scratch.write('cursor-agent/versions/2026.01.01-abcdef0/index.js', '')
				const mute = runSkillScript(BENCH_SCRIPT, ['--cursor', '--resolve'], {
					cwd: scratch.path,
					env: { LOCALAPPDATA: scratch.path },
				})
				expect(mute.status).toBe(3)
				expect(mute.json?.live).toBe(false)
			} finally {
				scratch.destroy()
			}
		},
	)

	// A Node program run with `-e` stands in for the CLI: the `--` after the program keeps the CLI
	// arguments the probe appends (`-p`, `--json`) from reaching Node as its own options, and the
	// program reads them from `process.argv.slice(1)`.
	describe('the Claude probe', () => {
		it.each([
			{ answer: 'READY', values: {}, model: 'opus', exit: 0, live: true },
			{
				answer: 'I cannot help with that.',
				values: { model: 'sonnet' },
				model: 'sonnet',
				exit: 3,
				live: false,
			},
		])(
			'reports live $live for a CLI that streams the answer $answer through launch and result',
			({ answer, values, model, exit, live }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-claude-' })
				try {
					const program = `if (process.argv[1] === '--version') { process.stdout.write('9.9.9 (fixture)\\n') } else { process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init', session_id: 'fixture-session' }) + '\\n'); process.stdout.write(JSON.stringify({ type: 'result', result: ${JSON.stringify(answer)}, duration_ms: 7 }) + '\\n') }`
					const probe = probeClaude(
						[process.execPath, '-e', program, '--'],
						values,
						60,
						scratch.path,
					)
					expect(probe.exit).toBe(exit)
					expect(probe.report).toMatchObject({
						bench: 'claude',
						version: '9.9.9 (fixture)',
						model,
						session: 'fixture-session',
						answer,
						exit: 0,
						capped: false,
						live,
						journal: 'tmp/claude/bench.jsonl',
					})
					expect(scratch.read('tmp/claude/bench-answer.md')).toBe(answer)
					expect(scratch.read('tmp/claude/bench.jsonl')).toContain('fixture-session')
					expect(scratch.read('tmp/claude/bench.err')).toMatch(/exit=0 signal=none capped=false/u)
				} finally {
					scratch.destroy()
				}
			},
		)

		it('passes the prompt, the output format, and the model to the CLI as its arguments', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-claude-args-' })
			try {
				const program = `if (process.argv[1] === '--version') { process.stdout.write('1.0.0\\n') } else { process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init', session_id: 's' }) + '\\n'); process.stdout.write(JSON.stringify({ type: 'result', result: process.argv.slice(1).join(' '), duration_ms: 1 }) + '\\n') }`
				const probe = probeClaude([process.execPath, '-e', program, '--'], {}, 60, scratch.path)
				expect(probe.report.answer).toBe(
					'-p Reply with the single word READY and nothing else. --output-format stream-json --verbose --strict-mcp-config --no-session-persistence --model opus',
				)
				expect(probe.exit).toBe(3)
			} finally {
				scratch.destroy()
			}
		})

		it('reports a CLI that cannot answer --version as dark without a round trip', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-claude-mute-' })
			try {
				const probe = probeClaude(
					[process.execPath, '-e', 'process.exitCode = 1', '--'],
					{},
					60,
					scratch.path,
				)
				expect(probe).toEqual({ report: { bench: 'claude', live: false }, exit: 3 })
				expect(scratch.has('tmp')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('builds subscription arguments without budget flags and api arguments with --bare and --max-budget-usd 0.25', () => {
			expect(buildClaudeArgs(['claude'], 'opus', 'subscription')).toEqual([
				'claude',
				'-p',
				'Reply with the single word READY and nothing else.',
				'--output-format',
				'stream-json',
				'--verbose',
				'--strict-mcp-config',
				'--no-session-persistence',
				'--model',
				'opus',
			])
			expect(buildClaudeArgs(['claude'], 'sonnet', 'api')).toEqual([
				'claude',
				'-p',
				'Reply with the single word READY and nothing else.',
				'--output-format',
				'stream-json',
				'--verbose',
				'--strict-mcp-config',
				'--no-session-persistence',
				'--model',
				'sonnet',
				'--bare',
				'--max-budget-usd',
				'0.25',
			])
		})

		it('probes subscription, api, and both modes using isolated journals and in-memory API auth', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-dual-auth-' })
			try {
				const claudeExe = createClaudeExecutable(scratch)
				const childScript = join(scratch.path, 'claude-fixture.cjs')
				scratch.write(
					'claude-fixture.cjs',
					[
						'const args = process.argv.slice(2);',
						"if (args[0] === '--version') { process.stdout.write('2.1.0 (fixture)\\n'); process.exit(0); }",
						"const apiOk = args.includes('--bare') && args[args.indexOf('--max-budget-usd') + 1] === '0.25' && process.env.ANTHROPIC_API_KEY === 'fixture-api-secret' && process.env.ORKESTREL_ANTHROPIC_API_KEY === undefined;",
						"const subOk = !args.includes('--bare') && process.env.ANTHROPIC_API_KEY === undefined && process.env.ORKESTREL_ANTHROPIC_API_KEY === undefined;",
						"const ok = args.includes('--bare') ? apiOk : subOk;",
						"process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init', session_id: args.includes('--bare') ? 'sess-api' : 'sess-sub' }) + '\\n');",
						"process.stdout.write(JSON.stringify({ type: 'result', result: ok ? 'READY' : 'BAD_ENV', duration_ms: 5 }) + '\\n');",
					].join('\n'),
				)
				const baseEnv = buildTestEnvironment({
					ANTHROPIC_API_KEY: 'ambient-must-strip',
					ORKESTREL_ANTHROPIC_API_KEY: 'fixture-api-secret',
				})
				const sub = probeClaude([claudeExe, childScript], {}, 60, scratch.path, baseEnv)
				expect(sub.exit).toBe(0)
				expect(sub.report).toMatchObject({
					bench: 'claude',
					auth: 'subscription',
					version: '2.1.0 (fixture)',
					model: 'opus',
					session: 'sess-sub',
					answer: 'READY',
					live: true,
					journal: 'tmp/claude/bench.jsonl',
				})

				const api = probeClaude(
					[claudeExe, childScript],
					{ auth: 'api' },
					60,
					scratch.path,
					baseEnv,
				)
				expect(api.exit).toBe(0)
				expect(api.report).toMatchObject({
					bench: 'claude',
					auth: 'api',
					version: '2.1.0 (fixture)',
					model: 'opus',
					session: 'sess-api',
					answer: 'READY',
					live: true,
					journal: 'tmp/claude/bench-api.jsonl',
				})
				expect(scratch.read('tmp/claude/bench-api-answer.md')).toBe('READY')
				expect(scratch.read('tmp/claude/bench-api.err')).not.toContain('fixture-api-secret')

				const bothOk = probeClaude(
					[claudeExe, childScript],
					{ auth: 'both' },
					60,
					scratch.path,
					baseEnv,
				)
				expect(bothOk.exit).toBe(0)
				expect(bothOk.report).toMatchObject({
					bench: 'claude',
					auth: 'both',
					live: true,
					subscription: { auth: 'subscription', live: true, journal: 'tmp/claude/bench.jsonl' },
					api: { auth: 'api', live: true, journal: 'tmp/claude/bench-api.jsonl' },
				})

				const bothNoKey = probeClaude(
					[claudeExe, childScript],
					{ auth: 'both' },
					60,
					scratch.path,
					buildTestEnvironment({ ANTHROPIC_API_KEY: 'ambient', ORKESTREL_ANTHROPIC_API_KEY: '' }),
				)
				expect(bothNoKey.exit).toBe(3)
				expect(bothNoKey.report).toMatchObject({
					bench: 'claude',
					auth: 'both',
					live: false,
					subscription: { auth: 'subscription', live: true },
					api: { auth: 'api', live: false, answer: undefined },
				})
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the Codex probe', () => {
		it('reads the version and login, runs the exec through launch and result, and reports live', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-codex-' })
			try {
				const program = `const args = process.argv.slice(1); if (args[0] === '--version') { process.stdout.write('codex 9.9.9\\n') } else if (args[0] === 'login' && args[1] === 'status') { process.stdout.write('Logged in using the fixture\\n') } else if (args[0] === 'exec') { require('node:fs').writeFileSync(args[args.indexOf('--output-last-message') + 1], 'READY'); process.stdout.write(JSON.stringify({ type: 'thread.started', thread_id: 'thread-1' }) + '\\n') } else { process.exitCode = 2 }`
				const probe = probeCodex(
					[process.execPath, '-e', program, '--'],
					{ model: 'm', sandbox: 'read-only' },
					60,
					scratch.path,
				)
				expect(probe.exit).toBe(0)
				expect(probe.report).toMatchObject({
					bench: 'codex',
					version: 'codex 9.9.9',
					login: 'Logged in using the fixture',
					model: 'm',
					sandbox: 'read-only',
					session: 'thread-1',
					answer: 'READY',
					exit: 0,
					capped: false,
					live: true,
					journal: 'tmp/codex/bench.jsonl',
				})
			} finally {
				scratch.destroy()
			}
		})

		it('reports a CLI that is not logged in as dark without a round trip', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-codex-out-' })
			try {
				const program = `if (process.argv[1] === '--version') { process.stdout.write('codex 9.9.9\\n') } else { process.stderr.write('Not logged in\\n'); process.exitCode = 1 }`
				const probe = probeCodex([process.execPath, '-e', program, '--'], {}, 60, scratch.path)
				expect(probe.exit).toBe(3)
				expect(probe.report).toEqual({
					bench: 'codex',
					version: 'codex 9.9.9',
					login: 'Not logged in',
					live: false,
				})
				expect(scratch.has('tmp')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('reports an empty command as dark', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-codex-empty-' })
			try {
				expect(probeCodex([], {}, 60, scratch.path)).toEqual({
					report: { bench: 'codex', version: undefined, login: '', live: false },
					exit: 3,
				})
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the Gemini probe', () => {
		it('reads the version and masked login, runs one plan-mode prompt, deletes its conversation, and reports live', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-' })
			try {
				const probe = probeGemini(
					[process.execPath, '-e', GEMINI_PROGRAM, '--'],
					{},
					60,
					scratch.path,
					buildTestEnvironment({ FIXTURE_LOG: join(scratch.path, 'calls.log') }),
				)
				expect(probe).toEqual({
					report: {
						bench: 'gemini',
						version: '1.6.3',
						login: 'Signed in as <account> (Google OAuth).',
						model: GEMINI_MODEL,
						session: GEMINI_SESSION,
						answer: 'READY',
						exit: 0,
						capped: false,
						durationMs: expect.any(Number),
						live: true,
						cleaned: true,
						journal: 'tmp/gemini/bench.jsonl',
					},
					exit: 0,
				})
				expect(scratch.read('tmp/gemini/bench.jsonl')).toContain(GEMINI_SESSION)
				const calls = scratch.read('calls.log') ?? ''
				expect(calls.trim().split('\n')).toEqual([
					'["login","--status"]',
					JSON.stringify([
						'-p',
						'Reply with the single word READY and nothing else.',
						'--model',
						GEMINI_MODEL,
						'--output-format',
						'stream-json',
						'--mode',
						'plan',
					]),
					JSON.stringify(['conversations', 'clean', '--yes', GEMINI_SESSION]),
				])
			} finally {
				scratch.destroy()
			}
		})

		it.each([
			{ title: 'another answer', fixture: { FIXTURE_ANSWER: 'I cannot help with that.' } },
			{ title: 'a denied action', fixture: { FIXTURE_DENIED: 'write_file' } },
		])(
			'reports dark with the named model and still deletes the conversation after $title',
			({ fixture }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-dark-' })
				try {
					const log = join(scratch.path, 'calls.log')
					const probe = probeGemini(
						[process.execPath, '-e', GEMINI_PROGRAM, '--'],
						{ model: 'gemini-4-carbon' },
						60,
						scratch.path,
						buildTestEnvironment({ FIXTURE_LOG: log, ...fixture }),
					)
					expect(probe.exit).toBe(3)
					expect(probe.report).toMatchObject({
						bench: 'gemini',
						model: 'gemini-4-carbon',
						session: GEMINI_SESSION,
						live: false,
						cleaned: true,
					})
					expect(scratch.read('calls.log')).toContain('"--model","gemini-4-carbon"')
				} finally {
					scratch.destroy()
				}
			},
		)

		it('reports cleaned false for a refused delete and stays live with exit 0', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-kept-' })
			try {
				const probe = probeGemini(
					[process.execPath, '-e', GEMINI_PROGRAM, '--'],
					{},
					60,
					scratch.path,
					buildTestEnvironment({
						FIXTURE_LOG: join(scratch.path, 'calls.log'),
						FIXTURE_CLEAN_EXIT: '1',
					}),
				)
				expect(probe.exit).toBe(0)
				expect(probe.report).toMatchObject({ live: true, cleaned: false })
			} finally {
				scratch.destroy()
			}
		})

		it.each([
			{
				stall: '--version',
				version: undefined,
				login: 'Signed in as <account> (Google OAuth).',
				calls: '["login","--status"]\n',
			},
			{ stall: 'login', version: '1.6.3', login: '', calls: undefined },
		])(
			'reports a CLI that never returns from $stall as dark inside the bound and without a round trip',
			({ stall, version, login, calls }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-stall-' })
				try {
					const probe = probeGemini(
						[process.execPath, '-e', GEMINI_PROGRAM, '--'],
						{},
						60,
						scratch.path,
						buildTestEnvironment({
							FIXTURE_LOG: join(scratch.path, 'calls.log'),
							FIXTURE_STALL: stall,
							GEMINI_API_KEY: '',
						}),
						STALL_BOUND_MS,
					)
					expect(probe).toEqual({
						report: { bench: 'gemini', version, login, live: false },
						exit: 3,
					})
					expect(scratch.read('calls.log')).toBe(calls)
					expect(scratch.has('tmp')).toBe(false)
				} finally {
					scratch.destroy()
				}
			},
		)

		it('reports cleaned false for a delete that never returns and stays live with exit 0', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-stall-clean-' })
			try {
				const probe = probeGemini(
					[process.execPath, '-e', GEMINI_PROGRAM, '--'],
					{},
					60,
					scratch.path,
					buildTestEnvironment({
						FIXTURE_LOG: join(scratch.path, 'calls.log'),
						FIXTURE_STALL: 'conversations',
					}),
					STALL_BOUND_MS,
				)
				expect(probe.exit).toBe(0)
				expect(probe.report).toMatchObject({ live: true, cleaned: false })
			} finally {
				scratch.destroy()
			}
		})

		it.each([
			{
				title: 'a short answer',
				answer: 'Signed in as ada@example.com',
				masked: 'Signed in as <account>',
			},
			{
				title: 'an answer cut inside the address',
				answer: `${'x'.repeat(196)} ada@example.com`,
				masked: `${'x'.repeat(196)} <ac`,
			},
		])(
			'masks the address the round trip prints on stderr and answers with, for $title',
			({ answer, masked }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-mask-' })
				try {
					const run = spawnSync(
						process.execPath,
						[
							'--input-type=module',
							'-e',
							`const { probeGemini } = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, BENCH_SCRIPT)).href)}); console.log(JSON.stringify(probeGemini(${JSON.stringify([process.execPath, '-e', GEMINI_PROGRAM, '--'])}, {}, 60, process.cwd()).report))`,
						],
						{
							cwd: scratch.path,
							encoding: 'utf8',
							env: buildTestEnvironment({
								FIXTURE_LOG: join(scratch.path, 'calls.log'),
								FIXTURE_NOTE: 'Token of grace@example.com read\n',
								FIXTURE_ANSWER: answer,
							}),
							windowsHide: true,
						},
					)
					expect(run.status).toBe(0)
					expect(parseJSONLine(run.stdout)).toMatchObject({ answer: masked, live: false })
					expect(run.stdout).not.toContain('example.com')
					expect(run.stderr).toContain('Token of <account> read')
					expect(run.stderr).not.toContain('example.com')
				} finally {
					scratch.destroy()
				}
			},
		)

		it.each(['conversation-1', '--all', `${GEMINI_SESSION}0`, `conversation-${GEMINI_SESSION}`])(
			'runs no delete and omits cleaned for the malformed conversation id %s',
			(session) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-id-' })
				try {
					const probe = probeGemini(
						[process.execPath, '-e', GEMINI_PROGRAM, '--'],
						{},
						60,
						scratch.path,
						buildTestEnvironment({
							FIXTURE_LOG: join(scratch.path, 'calls.log'),
							FIXTURE_SESSION: session,
						}),
					)
					expect(probe.exit).toBe(0)
					expect(probe.report).toMatchObject({ session, live: true })
					expect(probe.report).not.toHaveProperty('cleaned')
					expect(scratch.read('calls.log')).not.toContain('conversations')
				} finally {
					scratch.destroy()
				}
			},
		)

		it.each([
			{ title: 'is signed out', fixture: { FIXTURE_LOGIN_EXIT: '1' }, version: '1.6.3' },
			{
				title: 'cannot answer --version',
				fixture: { FIXTURE_VERSION_EXIT: '1' },
				version: undefined,
			},
		])(
			'reports a CLI that $title as dark with its masked login and without a round trip',
			({ fixture, version }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-out-' })
				try {
					const probe = probeGemini(
						[process.execPath, '-e', GEMINI_PROGRAM, '--'],
						{},
						60,
						scratch.path,
						buildTestEnvironment({
							FIXTURE_LOG: join(scratch.path, 'calls.log'),
							FIXTURE_NOTE: 'Token of grace@example.com read\n',
							GEMINI_API_KEY: '',
							...fixture,
						}),
					)
					expect(probe).toEqual({
						report: {
							bench: 'gemini',
							version,
							login: 'Signed in as <account> (Google OAuth).\nToken of <account> read',
							live: false,
						},
						exit: 3,
					})
					expect(scratch.read('calls.log')).toBe('["login","--status"]\n')
					expect(scratch.has('tmp')).toBe(false)
				} finally {
					scratch.destroy()
				}
			},
		)

		it.each([
			{
				title: 'a refused login read',
				fixture: { FIXTURE_LOGIN_EXIT: '1' },
				answer: 'READY',
				live: true,
				exit: 0,
			},
			{
				title: 'a login read that never returns',
				fixture: { FIXTURE_STALL: 'login' },
				answer: 'READY',
				live: true,
				exit: 0,
			},
			{
				title: 'a refused login read and another answer',
				fixture: { FIXTURE_LOGIN_EXIT: '1', FIXTURE_ANSWER: 'No.' },
				answer: 'No.',
				live: false,
				exit: 3,
			},
		])(
			'reports live $live from the round trip and the GEMINI_API_KEY login after $title with the key set',
			({ fixture, answer, live, exit }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-key-' })
				try {
					const probe = probeGemini(
						[process.execPath, '-e', GEMINI_PROGRAM, '--'],
						{},
						60,
						scratch.path,
						buildTestEnvironment({
							FIXTURE_LOG: join(scratch.path, 'calls.log'),
							GEMINI_API_KEY: GEMINI_KEY,
							...fixture,
						}),
						STALL_BOUND_MS,
					)
					expect(probe.exit).toBe(exit)
					expect(probe.report).toMatchObject({
						version: '1.6.3',
						login: 'GEMINI_API_KEY',
						session: GEMINI_SESSION,
						answer,
						live,
						cleaned: true,
					})
				} finally {
					scratch.destroy()
				}
			},
		)

		it.each([
			{ title: 'empty', keys: { GEMINI_API_KEY: '' } },
			{ title: 'absent', keys: {} },
		])(
			'reports a refused login read as dark with no round trip when the key is $title',
			({ keys }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-keyless-' })
				try {
					const inherited = Object.entries(process.env).filter(
						([name]) => name.toUpperCase() !== 'GEMINI_API_KEY',
					)
					const probe = probeGemini(
						[process.execPath, '-e', GEMINI_PROGRAM, '--'],
						{},
						60,
						scratch.path,
						{
							...Object.fromEntries(inherited),
							FIXTURE_LOG: join(scratch.path, 'calls.log'),
							FIXTURE_LOGIN_EXIT: '1',
							...keys,
						},
					)
					expect(probe).toEqual({
						report: {
							bench: 'gemini',
							version: '1.6.3',
							login: 'Signed in as <account> (Google OAuth).',
							live: false,
						},
						exit: 3,
					})
					expect(scratch.read('calls.log')).toBe('["login","--status"]\n')
					expect(scratch.has('tmp')).toBe(false)
				} finally {
					scratch.destroy()
				}
			},
		)

		it.each([
			{ title: 'a short answer', answer: 'Key {key}', masked: 'Key <key>' },
			{
				title: 'an answer cut inside the key',
				answer: `${'x'.repeat(190)} {key}`,
				masked: `${'x'.repeat(190)} <key>`,
			},
		])(
			'masks the key a child prints on stderr, in its login text, version, and id, and in $title',
			({ answer, masked }) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-secret-' })
				try {
					const run = spawnSync(
						process.execPath,
						[
							'--input-type=module',
							'-e',
							`const { probeGemini } = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, BENCH_SCRIPT)).href)}); console.log(JSON.stringify(probeGemini(${JSON.stringify([process.execPath, '-e', GEMINI_PROGRAM, '--'])}, {}, 60, process.cwd()).report))`,
						],
						{
							cwd: scratch.path,
							encoding: 'utf8',
							env: buildTestEnvironment({
								FIXTURE_LOG: join(scratch.path, 'calls.log'),
								FIXTURE_VERSION: '1.6.3 {key}',
								FIXTURE_NOTE: 'Key {key} read\n',
								FIXTURE_SESSION: 'id-{key}',
								FIXTURE_ANSWER: answer,
								GEMINI_API_KEY: GEMINI_KEY,
							}),
							windowsHide: true,
						},
					)
					expect(run.status).toBe(0)
					expect(parseJSONLine(run.stdout)).toMatchObject({
						version: '1.6.3 <key>',
						login: 'Signed in as <account> (Google OAuth).\nKey <key> read',
						session: 'id-<key>',
						answer: masked,
					})
					expect(run.stdout).not.toContain(GEMINI_KEY)
					expect(run.stderr).toContain('Key <key> read')
					expect(run.stderr).not.toContain(GEMINI_KEY)
				} finally {
					scratch.destroy()
				}
			},
		)

		it('stays live after a signed-in login read when the answer holds the short key', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-short-' })
			try {
				const probe = probeGemini(
					[process.execPath, '-e', GEMINI_PROGRAM, '--'],
					{},
					60,
					scratch.path,
					buildTestEnvironment({
						FIXTURE_LOG: join(scratch.path, 'calls.log'),
						GEMINI_API_KEY: 'E',
					}),
				)
				expect(probe.exit).toBe(0)
				expect(probe.report).toMatchObject({
					login: 'Signed in as <account> (Google OAuth).',
					answer: 'READY',
					live: true,
				})
			} finally {
				scratch.destroy()
			}
		})

		it.each(['test', 'test.com'])(
			'masks every address a child prints as an account when the address holds the key %s',
			(key) => {
				const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-overlap-' })
				try {
					const run = spawnSync(
						process.execPath,
						[
							'--input-type=module',
							'-e',
							`const { probeGemini } = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, BENCH_SCRIPT)).href)}); console.log(JSON.stringify(probeGemini(${JSON.stringify([process.execPath, '-e', GEMINI_PROGRAM, '--'])}, {}, 60, process.cwd()).report))`,
						],
						{
							cwd: scratch.path,
							encoding: 'utf8',
							env: buildTestEnvironment({
								FIXTURE_LOG: join(scratch.path, 'calls.log'),
								FIXTURE_VERSION: '1.6.3 tester@test.com',
								FIXTURE_NOTE: 'Token of tester@test.com read\n',
								FIXTURE_SESSION: 'tester@test.com',
								FIXTURE_ANSWER: 'Signed in as tester@test.com',
								GEMINI_API_KEY: key,
							}),
							windowsHide: true,
						},
					)
					expect(run.status).toBe(0)
					expect(parseJSONLine(run.stdout)).toMatchObject({
						version: '1.6.3 <account>',
						login: 'Signed in as <account> (Google OAuth).\nToken of <account> read',
						session: '<account>',
						answer: 'Signed in as <account>',
					})
					expect(run.stdout).not.toContain('tester@test.com')
					expect(run.stderr).toContain('Token of <account> read')
					expect(run.stderr).not.toContain('tester@test.com')
				} finally {
					scratch.destroy()
				}
			},
		)

		it('reports an empty command as dark', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-empty-' })
			try {
				expect(probeGemini([], {}, 60, scratch.path)).toEqual({
					report: { bench: 'gemini', version: undefined, login: '', live: false },
					exit: 3,
				})
			} finally {
				scratch.destroy()
			}
		})

		// Node linked under the name `agy` stands in for the CLI on PATH: `login` is a script in the
		// working directory, and Node refuses the prompt arguments, so the round trip reads dark.
		it('runs agy from PATH for --gemini with the model ANTIGRAVITY_NEON_MODEL names', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-gemini-path-' })
			try {
				const node = createClaudeExecutable(scratch)
				linkSync(node, join(dirname(node), process.platform === 'win32' ? 'agy.exe' : 'agy'))
				scratch.write(
					'login',
					"process.stdout.write('Signed in as ada@example.com (Google OAuth).\\n')\n",
				)
				const run = runSkillScript(BENCH_SCRIPT, ['--gemini', '--cap', '30'], {
					cwd: scratch.path,
					env: { PATH: dirname(node), ANTIGRAVITY_NEON_MODEL: 'gemini-fixture' },
				})
				expect(run.status).toBe(3)
				expect(run.json).toMatchObject({
					bench: 'gemini',
					version: process.version,
					login: 'Signed in as <account> (Google OAuth).',
					model: 'gemini-fixture',
					live: false,
					journal: 'tmp/gemini/bench.jsonl',
				})
				expect(run.stdout).not.toContain('example.com')
			} finally {
				scratch.destroy()
			}
		})

		it('defaults the model to gemini-4-neon when ANTIGRAVITY_NEON_MODEL is absent', () => {
			const { ANTIGRAVITY_NEON_MODEL: _, ...env } = process.env
			const run = spawnSync(
				process.execPath,
				[
					'--input-type=module',
					'-e',
					`const { GEMINI_MODEL } = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, BENCH_SCRIPT)).href)}); process.stdout.write(GEMINI_MODEL)`,
				],
				{ encoding: 'utf8', env, windowsHide: true },
			)
			expect(run.status).toBe(0)
			expect(run.stdout).toBe('gemini-4-neon')
		})

		it('refuses the flags of another bench and a second bench beside --gemini as usage faults', () => {
			const dark = { PATH: '', Path: '' }
			for (const [args, reason] of [
				[['--resolve'], 'bench: --resolve belongs to --cursor'],
				[['--auth', 'api'], 'bench: --auth belongs to --claude'],
				[
					['--sandbox', 'read-only'],
					'bench: --sandbox belongs to --codex and reads nothing for another bench',
				],
				[['--codex'], '| --gemini [--model ID] [--cap SECONDS]; name one bench'],
			] as const) {
				const run = runSkillScript(BENCH_SCRIPT, ['--gemini', ...args], { env: dark })
				expect({ args, status: run.status }).toEqual({ args, status: 64 })
				expect(run.stderr).toContain(reason)
				expect(run.stdout).toBe('')
			}
			const alone = runSkillScript(BENCH_SCRIPT, ['--gemini'], { env: dark })
			expect(alone.status).toBe(3)
			expect(alone.json).toEqual({ bench: 'gemini', login: '', live: false })
		})

		it('refuses --sandbox without --codex for every other bench', () => {
			for (const bench of ['--cursor', '--claude', '--gemini']) {
				const run = runSkillScript(BENCH_SCRIPT, [bench, '--sandbox', 'read-only'], {
					env: { PATH: '', Path: '' },
				})
				expect({ bench, status: run.status }).toEqual({ bench, status: 64 })
				expect(run.stderr.trim()).toBe(
					'bench: --sandbox belongs to --codex and reads nothing for another bench',
				)
				expect(run.stdout).toBe('')
			}
		})
	})

	describe('the probe selection', () => {
		it('throws the usage line for flag values that name no bench', () => {
			expect(() => selectProbe({}, 1, '.')).toThrow('name one bench')
		})
	})

	describe('the bounded command', () => {
		it('ends a command still running at its timeout and reports no exit code', () => {
			const run = runCommand([process.execPath, '-e', 'setTimeout(() => {}, 60000)'], '.', 200)
			expect(run).toEqual({ status: undefined, text: '' })
		})

		it('reports the exit code and the trimmed text of both streams', () => {
			const program =
				"process.stdout.write('out\\n'); process.stderr.write('err\\n'); process.exitCode = 4"
			expect(runCommand([process.execPath, '-e', program], '.', 60_000)).toEqual({
				status: 4,
				text: 'out\nerr',
			})
			expect(runCommand([], '.', 60_000)).toEqual({ status: undefined, text: '' })
		})
	})

	describe('the account mask', () => {
		it('replaces every email address and keeps every other character', () => {
			expect(redactAccount('Signed in as ada@example.com (Google OAuth).')).toBe(
				'Signed in as <account> (Google OAuth).',
			)
			expect(
				redactAccount(
					'a.b+tag@mail.example.com, <GRACE@EXAMPLE.COM>\n"ada l"@example.com adé@bücher.example.com.',
				),
			).toBe('<account>, <<account>>\n<account> <account>.')
			expect(redactAccount('Not signed in @ 10:00; run agy login')).toBe(
				'Not signed in @ 10:00; run agy login',
			)
		})

		it('masks an address whose domain is an address literal', () => {
			expect(redactAccount('Signed in as ada@[192.0.2.1] (Google OAuth).')).toBe(
				'Signed in as <account> (Google OAuth).',
			)
		})

		it.each([
			['ada@example.com/grace@example.com', '<account>/<account>'],
			['ada@example.com\u0007grace@example.com', '<account>\u0007<account>'],
			['ada@example.com/grace@example.com/joan@example.com', '<account>/<account>/<account>'],
			['ada@example.com...grace@example.com', '<account>.<account>'],
			['ada@example.com-grace@example.com', '<account><account>'],
			['ada@[192.0.2.1]/grace@example.com', '<account>/<account>'],
		])('masks every address of the adjoining run %j', (text, masked) => {
			expect(redactAccount(text)).toBe(masked)
		})

		it.each([
			['ada@?xample.com', '<account>'],
			['ada@b?cher.example.com', '<account>'],
			['ada@b?.example.com', '<account>'],
			['ada@??.???', '<account>'],
			['Is it ada@example.com?', 'Is it <account>?'],
			['Is it ada@example.com?.', 'Is it <account>?.'],
		])('masks the replaced domain characters and keeps the closing mark of %j', (text, masked) => {
			expect(redactAccount(text)).toBe(masked)
		})

		it('reads a long run that holds no address in linear time', () => {
			const text = `${'a.'.repeat(100_000)} @${'a.'.repeat(100_000)} ada@${'?'.repeat(100_000)}`
			expect(redactAccount(text)).toBe(text)
		})
	})

	describe('the key mask', () => {
		it('replaces every copy of the trimmed key and keeps the text for a key with no visible value', () => {
			expect(redactKey('a passcode, b passcode', 'passcode\n')).toBe('a <key>, b <key>')
			expect(redactKey('a secret', undefined)).toBe('a secret')
			expect(redactKey('a secret', ' ')).toBe('a secret')
		})

		it('masks a key of 8 characters and keeps a key of 7', () => {
			expect(redactKey('Key 12345678 read', '12345678')).toBe('Key <key> read')
			expect(redactKey('Key 1234567 read', '1234567')).toBe('Key 1234567 read')
			expect(redactKey('Key 1234567 read', '1234567\n')).toBe('Key 1234567 read')
		})
	})

	describe('the round trip', () => {
		it('ends a command still running at the cap and reports it capped, with no session or answer', () => {
			const scratch = createScratch({ prefix: 'orkestrel-bench-capped-' })
			try {
				const summary = runRoundTrip(
					'claude',
					[process.execPath, '-e', 'setTimeout(() => {}, 60000)'],
					1,
					scratch.path,
				)
				expect(summary.capped).toBe(true)
				expect(summary.session).toBeUndefined()
				expect(summary.answer).toBeUndefined()
				expect(isLive(summary)).toBe(false)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the cap reader', () => {
		it('defaults an absent cap and accepts a finite number of seconds up to the longest cap', () => {
			expect(parseCap(undefined)).toBe(DEFAULT_CAP)
			expect(parseCap('1')).toBe(1)
			expect(parseCap('0.5')).toBe(0.5)
			expect(parseCap(String(MAX_CAP_SECONDS))).toBe(MAX_CAP_SECONDS)
		})

		it('refuses zero, a negative, a non-number, a blank, an infinity, and a cap past the longest', () => {
			for (const text of [
				'0',
				'-1',
				'abc',
				'',
				' ',
				'Infinity',
				'NaN',
				String(MAX_CAP_SECONDS + 1),
			]) {
				expect({ text, cap: parseCap(text) }).toEqual({ text, cap: undefined })
			}
		})
	})

	describe('the liveness reading', () => {
		const live = { session: 's', answer: 'READY', exit: 0, capped: false, durationMs: 1 }

		it('is live for a session, a clean exit, no cap, and a READY answer with an optional full stop', () => {
			expect(isLive(live)).toBe(true)
			expect(isLive({ ...live, answer: 'READY.' })).toBe(true)
			expect(isLive({ ...live, answer: '  READY\n' })).toBe(true)
		})

		it('is dark when any one of the four conditions fails', () => {
			expect(isLive({ ...live, session: undefined })).toBe(false)
			expect(isLive({ ...live, exit: 1 })).toBe(false)
			expect(isLive({ ...live, exit: undefined })).toBe(false)
			expect(isLive({ ...live, capped: true })).toBe(false)
			expect(isLive({ ...live, answer: undefined })).toBe(false)
			expect(isLive({ ...live, answer: 'READY now' })).toBe(false)
			expect(isLive({ ...live, answer: 'ready' })).toBe(false)
		})
	})

	describe('the version reader', () => {
		it('reads the output of a command that answers --version and nothing from one that cannot', () => {
			expect(readVersion([process.execPath])).toBe(process.version)
			expect(readVersion([])).toBeUndefined()
			expect(readVersion(['this-command-does-not-exist-anywhere'])).toBeUndefined()
		})
	})

	describe('the quoter', () => {
		it('encodes an untrusted text as JSON and cuts a long one inside the quotes', () => {
			expect(quote('a"b')).toBe('"a\\"b"')
			expect(quote('x'.repeat(100))).toBe(`"${'x'.repeat(80)}…"`)
			expect(SANDBOX_MODES).toEqual(['read-only', 'workspace-write', 'danger-full-access'])
		})
	})

	describe('the record readers', () => {
		it('reads the last JSON object line and typed members', () => {
			expect(parseJSONLine('noise\n{"a":1,"b":"x"}\n\n')).toEqual({ a: 1, b: 'x' })
			expect(parseJSONLine('{"a":1}\r\n{"a":2}\r\n')).toEqual({ a: 2 })
			expect(parseJSONLine('{"a":1}\n[1]\n')).toBeUndefined()
			expect(parseJSONLine('{"a":1}\nnot json\n')).toBeUndefined()
			expect(parseJSONLine('')).toBeUndefined()
			expect(parseJSONLine('\n  \n')).toBeUndefined()
			expect(readString({ b: 'x' }, 'b')).toBe('x')
			expect(readString({ b: 1 }, 'b')).toBeUndefined()
			expect(readString(undefined, 'b')).toBeUndefined()
			expect(readNumber({ a: 1 }, 'a')).toBe(1)
			expect(readNumber({ a: Number.NaN }, 'a')).toBeUndefined()
			expect(readNumber({ a: Number.POSITIVE_INFINITY }, 'a')).toBeUndefined()
			expect(readNumber({ a: '1' }, 'a')).toBeUndefined()
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(BENCH_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
