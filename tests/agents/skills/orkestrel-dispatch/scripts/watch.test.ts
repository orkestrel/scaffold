import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import {
	RESULT_SCRIPT,
	WATCH_SCRIPT,
	WORKSPACE_ROOT,
	runFlagRefusals,
	runSkillScript,
} from '../../../../setupServer.js'
import {
	ALLOWLISTED_KEYS,
	JournalWatcher,
	MODES,
	OPTIONS,
	TEXT_PREVIEW_LIMIT,
	USAGE,
	countDeniedActions,
	extractToolTarget,
	parseArguments,
	readRecord,
	readText,
	redactPreview,
	renderHeldText,
	resolveErrorsPath,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/watch.ts'

describe('watch.ts', () => {
	it('resolves sibling errors paths and extracts only allowlisted redacted tool targets', () => {
		expect(resolveErrorsPath('tmp/claude/u.jsonl')).toBe('tmp/claude/u.err')
		expect(resolveErrorsPath('tmp/units/run.log')).toBe('tmp/units/run.log.err')
		expect(
			extractToolTarget({
				command: 'cat .env',
				content: 'secret body',
				new_string: 'secret replacement',
			}),
		).toBeUndefined()
		expect(
			extractToolTarget({
				file_path: 'src/core/index.ts',
				content: 'ignored body',
			}),
		).toBe('src/core/index.ts')
		expect(
			redactPreview(
				'GET https://alice:hunter2@x.test/a?api_key=abc&access_token=def&ok=1 Bearer topsecret sk-ant-secret123 npm_tok456',
			),
		).toBe(
			'GET https://<redacted>@x.test/a?api_key=<redacted>&access_token=<redacted>&ok=1 Bearer <redacted> <redacted> <redacted>',
		)
	})

	it('replays a finished Claude stream-json journal to completion', () => {
		const scratch = createScratch({ prefix: 'orkestrel-watch-claude-' })
		try {
			scratch.write(
				'run.jsonl',
				`${[
					JSON.stringify({
						type: 'system',
						subtype: 'init',
						session_id: 's-1',
						model: 'claude-fable-5-2',
						tools: ['Read', 'Grep'],
						mcp_servers: [],
					}),
					JSON.stringify({
						type: 'assistant',
						message: {
							content: [
								{
									type: 'tool_use',
									id: 't1',
									name: 'Read',
									input: { file_path: 'src/index.ts', content: 'SECRET_CONTENT' },
								},
								{ type: 'text', text: 'Done reading source.\nSecond line omitted.' },
							],
						},
					}),
					JSON.stringify({
						type: 'result',
						subtype: 'success',
						num_turns: 2,
						duration_ms: 420,
						total_cost_usd: 0.0123,
						permission_denials: [],
					}),
				].join('\n')}\n`,
			)
			const run = runSkillScript(WATCH_SCRIPT, ['--claude', 'run.jsonl'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.stdout).toContain('init session=s-1 model=claude-fable-5-2 tools=2 mcp=0')
			expect(run.stdout).toContain('tool=Read target="src/index.ts"')
			expect(run.stdout).not.toContain('SECRET_CONTENT')
			expect(run.stdout).toContain('result=success turns=2 tools=1 durationMs=420 cost=$0.0123')
		} finally {
			scratch.destroy()
		}
	})

	it('follows live appends and stops when the sibling errors trailer lands', async () => {
		const scratch = createScratch({ prefix: 'orkestrel-watch-live-' })
		try {
			const journal = scratch.write('live.log', 'booting\n')
			const errors = resolveErrorsPath(journal)
			scratch.write('live.log.err', '')
			const child = spawn(
				process.execPath,
				[
					join(WORKSPACE_ROOT, WATCH_SCRIPT),
					'--text',
					'live.log',
					'--quiet',
					'0.1',
					'--interval',
					'50',
				],
				{ cwd: scratch.path, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
			)
			const closed = once(child, 'close')
			const chunks: string[] = []
			child.stdout.on('data', (chunk: Buffer) => {
				chunks.push(chunk.toString('utf8'))
			})
			const deadline = AbortSignal.timeout(10_000)
			while (!chunks.join('').includes('booting')) {
				await once(child.stdout, 'data', { signal: deadline })
			}
			appendFileSync(journal, 'second milestone\n')
			while (!chunks.join('').includes('quiet bytes=')) {
				await once(child.stdout, 'data', { signal: deadline })
			}
			appendFileSync(errors, '\nexit=0 signal=none capped=false duration_ms=300\n')
			const closedResult: readonly unknown[] = await closed
			const output = chunks.join('')
			expect(closedResult[0]).toBe(0)
			expect(output).toContain('booting')
			expect(output).toContain('second milestone')
			expect(output).toContain('quiet bytes=')
			expect(output).toContain('process exit=0 signal=none capped=false durationMs=300')
		} finally {
			scratch.destroy()
		}
	}, 15_000)

	it('refuses missing journals, two modes, and out-of-range intervals with exit 64', async () => {
		const scratch = createScratch({ prefix: 'orkestrel-watch-usage-' })
		try {
			expect(runSkillScript(WATCH_SCRIPT, [], { cwd: scratch.path }).status).toBe(64)
			expect(
				runSkillScript(WATCH_SCRIPT, ['--claude', 'missing.jsonl'], { cwd: scratch.path }).status,
			).toBe(64)
			scratch.write('a.jsonl', '')
			expect(
				runSkillScript(WATCH_SCRIPT, ['--claude', 'a.jsonl', '--codex', 'a.jsonl'], {
					cwd: scratch.path,
				}).status,
			).toBe(64)
			expect(
				runSkillScript(WATCH_SCRIPT, ['--text', 'a.jsonl', '--interval', '5'], {
					cwd: scratch.path,
				}).status,
			).toBe(64)
			expect(parseArguments(['--claude', 'a.jsonl']).success).toBe(true)
			expect(await new JournalWatcher('text', join(scratch.path, 'missing.log'), 1, 50).run()).toBe(
				64,
			)
		} finally {
			scratch.destroy()
		}
	})

	describe('the gemini mode', () => {
		it('names --gemini in the mode list, the options, and the usage line', () => {
			expect(MODES).toContain('gemini')
			expect(OPTIONS.gemini).toEqual({ type: 'string' })
			expect(USAGE).toBe(
				'usage: watch.ts (--claude | --cursor | --codex | --gemini | --text) JOURNAL [--errors PATH] [--quiet SECONDS] [--interval MS]',
			)
		})

		it('allowlists Path last and never a command line', () => {
			expect(ALLOWLISTED_KEYS.at(-1)).toBe('Path')
			expect(ALLOWLISTED_KEYS).not.toContain('CommandLine')
			expect(extractToolTarget({ Path: 'docs/tides.md', CommandLine: 'open vault' })).toBe(
				'docs/tides.md',
			)
			expect(extractToolTarget({ CommandLine: 'open vault' })).toBeUndefined()
		})

		it('reads record members and non-empty text through total guards', () => {
			expect(readRecord({ a: { b: 1 } }, 'a')).toEqual({ b: 1 })
			expect(readRecord({ a: [1] }, 'a')).toBeUndefined()
			expect(readRecord({ a: null }, 'a')).toBeUndefined()
			expect(readRecord(undefined, 'a')).toBeUndefined()
			expect(readText({ a: 'x' }, 'a')).toBe('x')
			expect(readText({ a: '' }, 'a')).toBeUndefined()
			expect(readText({ a: 1 }, 'a')).toBeUndefined()
		})

		it('masks a credential that the preview bound cuts before its closing mark', () => {
			const lead = 'x'.repeat(TEXT_PREVIEW_LIMIT - 'https://ana:quartz'.length - 1)
			const held = `${lead} https://ana:quartz`
			expect(held).toHaveLength(TEXT_PREVIEW_LIMIT)
			expect(renderHeldText(held)).toBe(`${lead} https://<redacted>`)
			expect(renderHeldText('see https://ana:quartz@x.test')).toBe('see https://<redacted>@x.test')
			expect(renderHeldText('see http://localhost:8080')).toBe('see http://localhost:8080')
			expect(renderHeldText('y'.repeat(TEXT_PREVIEW_LIMIT))).toBe('y'.repeat(TEXT_PREVIEW_LIMIT))
		})

		it('prints one milestone per response step, tool step, tool error, and result, and tallies them as result.ts does', () => {
			const scratch = createScratch({ prefix: 'orkestrel-watch-gemini-' })
			try {
				scratch.write(
					'run.jsonl',
					`${[
						{
							event: 'init',
							conversation_id: 'harbor-1',
							init: { model: 'lantern-2', tools: ['read_file', 'run_command'] },
						},
						{
							event: 'step_update',
							step_update: { step_index: 0, step_type: 'user_input', state: 'DONE' },
						},
						{
							event: 'step_update',
							step_update: { step_index: 1, step_type: 'agent_response', state: 'DONE' },
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 2,
								step_type: 'tool',
								state: 'ACTIVE',
								tool_name: 'read_file',
								tool_info: { parameters: { Path: 'docs/tides.md?token=quartz77' } },
							},
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 2,
								step_type: 'tool',
								state: 'DONE',
								tool_name: 'read_file',
								tool_info: { parameters: { Path: 'docs/tides.md' }, output: 'VAULT_BODY' },
							},
						},
						{
							event: 'step_update',
							step_update: { step_index: 3, step_type: 'system_message', state: 'DONE' },
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 4,
								step_type: 'agent_response',
								state: 'ACTIVE',
								text_delta: 'Tides read.\nBearer qua',
							},
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 4,
								step_type: 'agent_response',
								state: 'DONE',
								text_delta: 'rtz77 next',
							},
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 4,
								step_type: 'agent_response',
								state: 'DONE',
								text_delta: 'late',
							},
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 5,
								step_type: 'tool',
								state: 'ERROR',
								tool_info: {
									name: 'run_command',
									parameters: { CommandLine: 'open vault' },
									error: { message: 'VAULT_FAULT open vault' },
								},
							},
						},
						{
							event: 'step_update',
							step_update: { step_index: 5, step_type: 'tool', state: 'ERROR' },
						},
						{ event: 'step_update', step_update: { step_type: 'tool', state: 'DONE' } },
						{
							event: 'result',
							result: {
								status: 'SUCCESS',
								num_turns: 9,
								duration_seconds: 357,
								denied_actions: [{ action: 'command' }],
							},
						},
					]
						.map((event) => JSON.stringify(event))
						.join('\n')}\n`,
				)
				const run = runSkillScript(WATCH_SCRIPT, ['--gemini', 'run.jsonl'], { cwd: scratch.path })
				expect(run.status).toBe(0)
				expect(
					run.stdout
						.trimEnd()
						.split(/\r\n|\n/u)
						.map((line) => line.replace(/^watch: \+\d+\.\ds /u, '')),
				).toEqual([
					'init session=harbor-1 model=lantern-2 tools=2',
					'turn=1 start',
					'tool=read_file target="docs/tides.md?token=<redacted>"',
					'turn=2 start',
					'text="Tides read. Bearer <redacted> next"',
					'tool=run_command',
					'tool_error=run_command',
					'result=SUCCESS turns=2 tools=2 denials=1',
				])
				const report = runSkillScript(RESULT_SCRIPT, ['--gemini', 'run.jsonl'], {
					cwd: scratch.path,
				})
				expect(report.json).toMatchObject({ turns: 2, tools: 2, denials: 1 })
			} finally {
				scratch.destroy()
			}
		})

		it('prints the fallbacks for absent members and holds a streamed text to the preview bound', () => {
			const scratch = createScratch({ prefix: 'orkestrel-watch-gemini-bare-' })
			try {
				scratch.write(
					'run.jsonl',
					`${[
						{ event: 'init', conversation_id: '' },
						...Array.from({ length: 90 }, () => ({
							event: 'step_update',
							step_update: {
								step_index: 1,
								step_type: 'agent_response',
								state: 'ACTIVE',
								text_delta: 'wave',
							},
						})),
						{
							event: 'step_update',
							step_update: { step_index: 1, step_type: 'agent_response', state: 'DONE' },
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 2,
								step_type: 'agent_response',
								state: 'DONE',
								text_delta: ' \n',
							},
						},
						{ event: 'step_update', step_update: { step_index: 3, step_type: 'tool' } },
						{ event: 'result', result: { denied_actions: [] } },
					]
						.map((event) => JSON.stringify(event))
						.join('\n')}\n`,
				)
				const run = runSkillScript(WATCH_SCRIPT, ['--gemini', 'run.jsonl'], { cwd: scratch.path })
				expect(run.status).toBe(0)
				expect(
					run.stdout
						.trimEnd()
						.split(/\r\n|\n/u)
						.map((line) => line.replace(/^watch: \+\d+\.\ds /u, '')),
				).toEqual([
					'init session=unknown model=default tools=0',
					'turn=1 start',
					`text="${'wave'.repeat(30)}"`,
					'turn=2 start',
					'tool=tool',
					'result=done turns=2 tools=1',
				])
			} finally {
				scratch.destroy()
			}
		})

		it('prefers the finished reason to the status and replaces characters outside printable ASCII', () => {
			const scratch = createScratch({ prefix: 'orkestrel-watch-gemini-reason-' })
			try {
				scratch.write(
					'run.jsonl',
					`${JSON.stringify({
						event: 'result',
						result: { status: 'ERROR', finished_reason: 'print\u001b[31m_timeout\u2028' },
					})}\n`,
				)
				const run = runSkillScript(WATCH_SCRIPT, ['--gemini', 'run.jsonl'], { cwd: scratch.path })
				expect(run.status).toBe(0)
				expect(run.stdout).toMatch(/^watch: \+\d+\.\ds result=print_timeout\? turns=0 tools=0\n$/u)
			} finally {
				scratch.destroy()
			}
		})

		it('prints no password of a URL credential that the preview bound cuts in a finished response', () => {
			const lead = 'x'.repeat(TEXT_PREVIEW_LIMIT - 'https://ana:quartz'.length - 1)
			const scratch = createScratch({ prefix: 'orkestrel-watch-gemini-cut-' })
			try {
				scratch.write(
					'run.jsonl',
					`${JSON.stringify({
						event: 'step_update',
						step_update: {
							step_index: 1,
							step_type: 'agent_response',
							state: 'DONE',
							text_delta: `${lead} https://ana:quartz77@x.test/charts`,
						},
					})}\n${JSON.stringify({ event: 'result', result: { status: 'SUCCESS' } })}\n`,
				)
				const run = runSkillScript(WATCH_SCRIPT, ['--gemini', 'run.jsonl'], { cwd: scratch.path })
				expect(run.status).toBe(0)
				expect(run.stdout).toMatch(/ text="x+ https:\/\/<redacted>"\r?\n/u)
				expect(run.stdout).not.toContain('quartz')
			} finally {
				scratch.destroy()
			}
		})

		it('counts an array of denied actions by its length, an absent or null member as 0, and any other value as 1', () => {
			expect(countDeniedActions({ denied_actions: [{ action: 'command' }, 'write_file'] })).toBe(2)
			expect(countDeniedActions({ denied_actions: [] })).toBe(0)
			expect(countDeniedActions({ denied_actions: null })).toBe(0)
			expect(countDeniedActions({})).toBe(0)
			expect(countDeniedActions(undefined)).toBe(0)
			expect(countDeniedActions({ denied_actions: {} })).toBe(1)
			expect(countDeniedActions({ denied_actions: '' })).toBe(1)
			expect(countDeniedActions({ denied_actions: 0 })).toBe(1)
			expect(countDeniedActions({ denied_actions: false })).toBe(1)
		})

		it.each([
			{ shape: 'an object', denied: { action: 'command' }, count: 1, suffix: ' denials=1' },
			{ shape: 'a string', denied: 'command', count: 1, suffix: ' denials=1' },
			{ shape: 'a number', denied: 0, count: 1, suffix: ' denials=1' },
			{ shape: 'a boolean', denied: false, count: 1, suffix: ' denials=1' },
			{ shape: 'null', denied: null, count: 0, suffix: '' },
		])('reads $count denials when denied_actions is $shape', ({ denied, suffix }) => {
			const scratch = createScratch({ prefix: 'orkestrel-watch-gemini-shape-' })
			try {
				scratch.write(
					'run.jsonl',
					`${JSON.stringify({
						event: 'result',
						result: { status: 'SUCCESS', denied_actions: denied },
					})}\n`,
				)
				const run = runSkillScript(WATCH_SCRIPT, ['--gemini', 'run.jsonl'], { cwd: scratch.path })
				expect(run.status).toBe(0)
				expect(run.stdout.replace(/^watch: \+\d+\.\ds /u, '').trimEnd()).toBe(
					`result=SUCCESS turns=0 tools=0${suffix}`,
				)
			} finally {
				scratch.destroy()
			}
		})

		it('labels the quiet pulse with the milestone each gemini line recorded', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-watch-gemini-label-' })
			const journal = scratch.write('live.jsonl', '')
			const child = spawn(
				process.execPath,
				[
					join(WORKSPACE_ROOT, WATCH_SCRIPT),
					'--gemini',
					'live.jsonl',
					'--quiet',
					'0.1',
					'--interval',
					'50',
				],
				{ cwd: scratch.path, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
			)
			const closed = once(child, 'close')
			try {
				const chunks: string[] = []
				child.stdout.on('data', (chunk: Buffer) => {
					chunks.push(chunk.toString('utf8'))
				})
				const deadline = AbortSignal.timeout(20_000)
				for (const [label, event] of [
					['init', { event: 'init' }],
					[
						'turn:1',
						{ event: 'step_update', step_update: { step_index: 1, step_type: 'agent_response' } },
					],
					[
						'text',
						{
							event: 'step_update',
							step_update: {
								step_index: 1,
								step_type: 'agent_response',
								state: 'DONE',
								text_delta: 'Moored.',
							},
						},
					],
					[
						'tool:scan',
						{
							event: 'step_update',
							step_update: { step_index: 2, step_type: 'tool', tool_name: 'scan' },
						},
					],
					[
						'error:scan',
						{
							event: 'step_update',
							step_update: { step_index: 2, step_type: 'tool', state: 'ERROR' },
						},
					],
				] as const) {
					appendFileSync(journal, `${JSON.stringify(event)}\n`)
					while (!chunks.join('').includes(`last="${label}"`)) {
						await once(child.stdout, 'data', { signal: deadline })
					}
				}
				appendFileSync(journal, `${JSON.stringify({ event: 'result', result: {} })}\n`)
				const closedResult: readonly unknown[] = await closed
				expect(closedResult[0]).toBe(0)
				expect(chunks.join('')).toContain('result=done turns=1 tools=1')
			} finally {
				child.kill()
				await closed
				scratch.destroy()
			}
		}, 25_000)
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(WATCH_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
