import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import {
	RESULT_STREAM,
	runSkillScript,
	RESULT_SCRIPT,
	runFlagRefusals,
} from '../../../../setupServer.js'
import {
	MODES,
	OPTIONS,
	SUMMARY_KEYS,
	USAGE,
	collectGeminiSteps,
	countDeniedActions,
	describeEvent,
	describeGeminiEvent,
	extractSummaryTarget,
	findGeminiResult,
	parseArguments,
	parseJSONLine,
	projectGeminiDenial,
	projectGeminiTool,
	readAnswer,
	readCodex,
	readErrors,
	readEvents,
	readGemini,
	readGeminiMetrics,
	readNumber,
	readRecord,
	readStream,
	readString,
	readText,
	sumGeminiUsage,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/result.ts'

describe('result.ts', () => {
	it('reads a stream journal, its errors trailer, and its liveness fields, and writes the answer into a directory it creates', () => {
		const scratch = createScratch({ prefix: 'orkestrel-result-' })
		try {
			scratch.write('tmp/cursor/u.jsonl', RESULT_STREAM)
			scratch.write('tmp/cursor/u.err', '\nexit=0 signal=none capped=false duration_ms=99\n')
			const run = runSkillScript(
				RESULT_SCRIPT,
				['--cursor', 'tmp/cursor/u.jsonl', '--out', 'tmp/cursor/deep/u-result.md'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.json).toMatchObject({
				session: 's1',
				durationMs: 42,
				exit: 0,
				capped: false,
				lastEvent: 'result',
				answerLength: 5,
			})
			expect(typeof run.json?.bytes).toBe('number')
			expect(typeof run.json?.ageMs).toBe('number')
			expect(scratch.read('tmp/cursor/deep/u-result.md')).toBe('READY')
			const claude = runSkillScript(RESULT_SCRIPT, ['--claude', 'tmp/cursor/u.jsonl'], {
				cwd: scratch.path,
			})
			expect(claude.status).toBe(0)
			expect(claude.json?.session).toBe('s1')
		} finally {
			scratch.destroy()
		}
	})

	it('reads the errors trailer when the journal carries no result event yet', () => {
		const scratch = createScratch({ prefix: 'orkestrel-result-live-' })
		try {
			scratch.write(
				'tmp/cursor/live.jsonl',
				'{"type":"system","subtype":"init","session_id":"s1"}\n{"type":"thinking","subtype":"delta"}\n',
			)
			const run = runSkillScript(RESULT_SCRIPT, ['--cursor', 'tmp/cursor/live.jsonl'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(3)
			expect(run.json).toMatchObject({
				session: 's1',
				lastEvent: 'thinking/delta',
				answerLength: 0,
			})
			expect(run.json?.exit).toBeUndefined()
		} finally {
			scratch.destroy()
		}
	})

	it('treats a blank answer as absent and reads a Codex journal from its last-message file', () => {
		const scratch = createScratch({ prefix: 'orkestrel-result-codex-' })
		try {
			scratch.write(
				'tmp/cursor/blank.jsonl',
				'{"type":"system","subtype":"init","session_id":"s1"}\n{"type":"result","result":"  "}\n',
			)
			expect(
				runSkillScript(RESULT_SCRIPT, ['--cursor', 'tmp/cursor/blank.jsonl'], { cwd: scratch.path })
					.status,
			).toBe(3)
			scratch.write(
				'tmp/codex/c.jsonl',
				'{"type":"thread.started","thread_id":"t1"}\n{"type":"turn.completed"}\n',
			)
			expect(
				runSkillScript(RESULT_SCRIPT, ['--codex', 'tmp/codex/c.jsonl'], { cwd: scratch.path })
					.status,
			).toBe(3)
			scratch.write('tmp/codex/c-last.md', 'answer')
			const run = runSkillScript(RESULT_SCRIPT, ['--codex', 'tmp/codex/c.jsonl'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(0)
			expect(run.json).toMatchObject({
				session: 't1',
				answerLength: 6,
				lastEvent: 'turn.completed',
			})
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a missing journal, two modes at once, and a flag with no value', () => {
		const scratch = createScratch({ prefix: 'orkestrel-result-usage-' })
		try {
			scratch.write('tmp/cursor/u.jsonl', RESULT_STREAM)
			scratch.write('tmp/codex/c.jsonl', '{"type":"thread.started","thread_id":"t1"}\n')
			expect(
				runSkillScript(RESULT_SCRIPT, ['--cursor', 'tmp/none.jsonl'], { cwd: scratch.path }).status,
			).toBe(64)
			const two = runSkillScript(
				RESULT_SCRIPT,
				['--cursor', 'tmp/cursor/u.jsonl', '--codex', 'tmp/codex/c.jsonl'],
				{ cwd: scratch.path },
			)
			expect(two.status).toBe(64)
			expect(two.stderr).toContain('usage: result.ts')
			expect(
				runSkillScript(RESULT_SCRIPT, ['--cursor', 'tmp/cursor/u.jsonl', '--out'], {
					cwd: scratch.path,
				}).status,
			).toBe(64)
			expect(runSkillScript(RESULT_SCRIPT, [], { cwd: scratch.path }).status).toBe(64)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unknown flag with the parseArgs message before it reads the journal, and reads the --flag=value form', () => {
		const scratch = createScratch({ prefix: 'orkestrel-result-flags-' })
		try {
			scratch.write('tmp/cursor/u.jsonl', RESULT_STREAM)
			const unknown = runSkillScript(RESULT_SCRIPT, ['--cursor', 'tmp/cursor/u.jsonl', '--bogus'], {
				cwd: scratch.path,
			})
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--bogus'")
			expect(unknown.stderr).toContain('usage: result.ts')
			expect(unknown.stdout).toBe('')
			const equals = runSkillScript(
				RESULT_SCRIPT,
				['--cursor=tmp/cursor/u.jsonl', '--out=tmp/answer.md'],
				{ cwd: scratch.path },
			)
			expect(equals.status).toBe(0)
			expect(equals.json).toMatchObject({ journal: 'tmp/cursor/u.jsonl', out: 'tmp/answer.md' })
			expect(scratch.has('tmp/answer.md')).toBe(true)
			expect(parseArguments(['--codex=c.jsonl'])).toEqual({
				success: true,
				value: { values: { codex: 'c.jsonl' }, positionals: [] },
			})
		} finally {
			scratch.destroy()
		}
	})

	describe('the journal readers', () => {
		it('reads every JSON object line and skips a blank, a malformed, and an array line', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-events-' })
			try {
				const path = scratch.write(
					'j.jsonl',
					'{"type":"a"}\r\n\r\nnot json\r\n[1]\r\n{"type":"b","subtype":"c"}\r\n',
				)
				expect(readEvents(path)).toEqual([{ type: 'a' }, { type: 'b', subtype: 'c' }])
				expect(readEvents(scratch.write('empty.jsonl', ''))).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('reads an answer as present only when it carries something besides whitespace', () => {
			expect(readAnswer(undefined)).toBeUndefined()
			expect(readAnswer('')).toBeUndefined()
			expect(readAnswer(' \n\t')).toBeUndefined()
			expect(readAnswer('READY')).toBe('READY')
			expect(readAnswer(' READY \n')).toBe(' READY \n')
		})

		it('reads the session from the init event and the answer and duration from the result event', () => {
			expect(
				readStream([
					{ type: 'system', subtype: 'init', session_id: 's1' },
					{ type: 'result', result: 'READY', duration_ms: 42 },
				]),
			).toEqual({ session: 's1', answer: 'READY', durationMs: 42 })
			expect(readStream([])).toEqual({
				session: undefined,
				answer: undefined,
				durationMs: undefined,
			})
			expect(readStream([{ type: 'system', subtype: 'init' }]).session).toBeUndefined()
			expect(
				readStream([{ type: 'system', subtype: 'other', session_id: 'x' }]).session,
			).toBeUndefined()
			expect(readStream([{ type: 'result', result: '  ' }]).answer).toBeUndefined()
			expect(
				readStream([{ type: 'result', result: 'x', duration_ms: Number.NaN }]).durationMs,
			).toBe(undefined)
		})

		it('reads a Codex thread id from the journal and the answer from the last-message file beside it', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-codex-reader-' })
			try {
				const path = join(scratch.path, 'c.jsonl')
				const events = [{ type: 'thread.started', thread_id: 't1' }, { type: 'turn.completed' }]
				expect(readCodex(path, events)).toEqual({
					session: 't1',
					answer: undefined,
					durationMs: undefined,
				})
				scratch.write('c-last.md', '  ')
				expect(readCodex(path, events).answer).toBeUndefined()
				scratch.write('c-last.md', 'answer')
				expect(readCodex(path, events).answer).toBe('answer')
				expect(readCodex(path, [{ type: 'turn.completed' }]).session).toBeUndefined()
			} finally {
				scratch.destroy()
			}
		})

		it('reads the exit trailer launch.ts wrote, and nothing from a missing file or a trailer that does not end the file', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-trailer-' })
			try {
				const path = join(scratch.path, 'u.jsonl')
				const none = { exit: undefined, capped: undefined, durationMs: undefined }
				expect(readErrors(path)).toEqual(none)
				scratch.write('u.err', 'warn\n\nexit=0 signal=none capped=false duration_ms=99\n')
				expect(readErrors(path)).toEqual({ exit: 0, capped: false, durationMs: 99 })
				scratch.write('u.err', '\nexit=124 signal=SIGKILL capped=true duration_ms=5\n')
				expect(readErrors(path)).toEqual({ exit: 124, capped: true, durationMs: 5 })
				scratch.write('u.err', '\nexit=null signal=SIGTERM capped=false duration_ms=7\n')
				expect(readErrors(path)).toEqual({ exit: undefined, capped: false, durationMs: 7 })
				scratch.write('u.err', 'exit=0 signal=none capped=false duration_ms=1\nmore output\n')
				expect(readErrors(path)).toEqual(none)
				scratch.write('u.err', 'no trailer at all\n')
				expect(readErrors(path)).toEqual(none)
			} finally {
				scratch.destroy()
			}
		})

		it('describes an event by its type and subtype', () => {
			expect(describeEvent(undefined)).toBeUndefined()
			expect(describeEvent({ type: 'result' })).toBe('result')
			expect(describeEvent({ type: 'system', subtype: 'init' })).toBe('system/init')
			expect(describeEvent({})).toBeUndefined()
		})
	})

	describe('the record readers', () => {
		it('reads the last JSON object line and typed members', () => {
			expect(parseJSONLine('noise\n{"a":1,"b":"x"}\n\n')).toEqual({ a: 1, b: 'x' })
			expect(parseJSONLine('{"a":1}\r\n{"a":2}\r\n')).toEqual({ a: 2 })
			expect(parseJSONLine('{"a":1}\n[1]\n')).toBeUndefined()
			expect(parseJSONLine('{"a":1}\nnot json\n')).toBeUndefined()
			expect(parseJSONLine('')).toBeUndefined()
			expect(readString({ b: 'x' }, 'b')).toBe('x')
			expect(readString({ b: 1 }, 'b')).toBeUndefined()
			expect(readString(undefined, 'b')).toBeUndefined()
			expect(readNumber({ a: 1 }, 'a')).toBe(1)
			expect(readNumber({ a: Number.NaN }, 'a')).toBeUndefined()
			expect(readNumber({ a: Number.POSITIVE_INFINITY }, 'a')).toBeUndefined()
			expect(readNumber({ a: '1' }, 'a')).toBeUndefined()
		})
	})

	describe('the --summary and additive metrics output', () => {
		it('reports additive telemetry and sanitized timeline when --summary is set', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-summary-' })
			try {
				scratch.write(
					'tmp/claude/s.jsonl',
					`${[
						JSON.stringify({
							type: 'system',
							subtype: 'init',
							session_id: 's-sum',
							model: 'claude-fable-5-2',
						}),
						JSON.stringify({
							type: 'assistant',
							message: {
								content: [
									{
										type: 'tool_use',
										id: 't1',
										name: 'Read',
										input: {
											file_path: 'src/core/index.ts?api_key=leak99',
											content: 'SECRET_BODY',
										},
									},
								],
							},
						}),
						JSON.stringify({
							type: 'result',
							subtype: 'success',
							result: 'READY',
							num_turns: 2,
							duration_ms: 85,
							duration_api_ms: 60,
							total_cost_usd: 0.025,
							permission_denials: [
								{
									tool_name: 'Bash',
									tool_use_id: 'd1',
									tool_input: {
										command: 'cat .env',
										description: 'Inspect https://bob:secret@x.test?token=z',
									},
								},
							],
						}),
					].join('\n')}\n`,
				)
				const run = runSkillScript(RESULT_SCRIPT, ['--claude', 'tmp/claude/s.jsonl', '--summary'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(0)
				expect(run.json).toMatchObject({
					session: 's-sum',
					model: 'claude-fable-5-2',
					turns: 2,
					tools: 1,
					toolErrors: 0,
					apiDurationMs: 60,
					costUsd: 0.025,
					denials: 1,
					terminalReason: 'success',
					permissionDenials: [
						{
							tool: 'Bash',
							id: 'd1',
							target: 'Inspect https://<redacted>@x.test?token=<redacted>',
						},
					],
					timeline: [
						{
							id: 't1',
							name: 'Read',
							target: 'src/core/index.ts?api_key=<redacted>',
							isError: false,
						},
					],
				})
				expect(run.stdout).not.toContain('SECRET_BODY')
				expect(run.stdout).not.toContain('cat .env')
				expect(run.stdout).not.toContain('leak99')
				expect(run.stdout).not.toContain('hunter')
				expect(run.stdout).not.toContain('bob:secret')
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the gemini mode', () => {
		it('names --gemini in the mode list, the options, and the usage line', () => {
			expect(MODES).toContain('gemini')
			expect(OPTIONS.gemini).toEqual({ type: 'string' })
			expect(USAGE).toBe(
				'usage: result.ts (--cursor JOURNAL | --claude JOURNAL | --codex JOURNAL | --gemini JOURNAL) [--out PATH] [--summary]; name one mode',
			)
		})

		it('reads the session from the first init event, and from the last result body when the init event carries no id', () => {
			expect(
				readGemini([
					{ event: 'init', conversation_id: 'harbor-1' },
					{ event: 'init', conversation_id: 'harbor-2' },
					{ event: 'result', result: { conversation_id: 'harbor-3' } },
				]).session,
			).toBe('harbor-1')
			expect(
				readGemini([
					{ event: 'init', conversation_id: '' },
					{ event: 'result', result: { conversation_id: 'harbor-3' } },
					{ event: 'result', result: { conversation_id: 'harbor-4' } },
				]).session,
			).toBe('harbor-4')
			expect(
				readGemini([
					{ event: 'init', conversation_id: 7 },
					{ event: 'result', result: { conversation_id: '' } },
				]).session,
			).toBeUndefined()
			expect(readGemini([]).session).toBeUndefined()
		})

		it('reads the answer of the last result body only when it succeeded with no denied action', () => {
			const response = 'Tide table checked.\n'
			expect(
				readGemini([
					{ event: 'result', result: { status: 'SUCCESS', response: 'First draft.' } },
					{ event: 'result', result: { status: 'SUCCESS', response } },
				]).answer,
			).toBe(response)
			expect(
				readGemini([
					{ event: 'result', result: { status: 'SUCCESS', response, denied_actions: [] } },
				]).answer,
			).toBe(response)
			expect(
				readGemini([
					{
						event: 'result',
						result: { status: 'SUCCESS', response, denied_actions: [{ action: 'command' }] },
					},
				]).answer,
			).toBeUndefined()
			expect(
				readGemini([{ event: 'result', result: { status: 'ERROR', response } }]).answer,
			).toBeUndefined()
			expect(readGemini([{ event: 'result', result: { response } }]).answer).toBeUndefined()
			expect(
				readGemini([{ event: 'result', result: { status: 'SUCCESS', response: ' \n' } }]).answer,
			).toBeUndefined()
			expect(readGemini([{ event: 'result', result: 'SUCCESS' }]).answer).toBeUndefined()
		})

		it('reads no duration from the stream, whose duration measures the conversation', () => {
			expect(
				readGemini([
					{ event: 'result', result: { status: 'SUCCESS', response: 'x', duration_seconds: 357 } },
				]).durationMs,
			).toBeUndefined()
		})

		it('counts one turn per distinct response step and reads the model, never the turn count of the conversation', () => {
			const metrics = readGeminiMetrics([
				{ event: 'init', init: { model: 'lantern-2' } },
				{ event: 'step_update', step_update: { step_index: 3, step_type: 'user_input' } },
				{
					event: 'step_update',
					step_update: { step_index: 4, step_type: 'agent_response', state: 'ACTIVE' },
				},
				{
					event: 'step_update',
					step_update: { step_index: 4, step_type: 'agent_response', state: 'DONE' },
				},
				{
					event: 'step_update',
					step_update: { step_index: 6, step_type: 'agent_response', state: 'ACTIVE' },
				},
				{ event: 'step_update', step_update: { step_type: 'agent_response', state: 'DONE' } },
				{ event: 'step_update', step_update: 'agent_response' },
				{ event: 'result', result: { status: 'SUCCESS', num_turns: 9 } },
			])
			expect(metrics.model).toBe('lantern-2')
			expect(metrics.turns).toBe(2)
			expect(readGeminiMetrics([{ event: 'init' }]).model).toBeUndefined()
		})

		it('lists one timeline entry per tool step in first-line order and marks a step that errored', () => {
			const metrics = readGeminiMetrics([
				{
					event: 'step_update',
					step_update: {
						step_index: 5,
						step_type: 'tool',
						state: 'ACTIVE',
						tool_name: 'read_file',
						tool_info: { name: 'other', parameters: { StartLine: 1 } },
					},
				},
				{
					event: 'step_update',
					step_update: {
						step_index: 2,
						step_type: 'tool',
						state: 'ERROR',
						tool_info: { name: 'run_command', parameters: { CommandLine: 'open vault' } },
					},
				},
				{
					event: 'step_update',
					step_update: {
						step_index: 5,
						step_type: 'tool',
						state: 'DONE',
						tool_name: 'read_file',
						tool_info: { parameters: { Path: 'docs/tides.md' }, output: '12 lines' },
					},
				},
				{
					event: 'step_update',
					step_update: {
						step_index: 5,
						step_type: 'tool',
						state: 'DONE',
						tool_info: { parameters: { Path: 'docs/later.md' } },
					},
				},
				{ event: 'step_update', step_update: { step_index: 7, step_type: 'tool' } },
				{ event: 'step_update', step_update: { step_type: 'tool', tool_name: 'unplaced' } },
			])
			expect(metrics.timeline).toEqual([
				{ id: '5', name: 'read_file', target: 'docs/tides.md', isError: false },
				{ id: '2', name: 'run_command', isError: true },
				{ id: '7', name: 'tool', isError: false },
			])
			expect(metrics.tools).toBe(3)
			expect(metrics.toolErrors).toBe(1)
		})

		it('counts every denied action and projects each object entry to its redacted action alone', () => {
			const metrics = readGeminiMetrics([
				{ event: 'result', result: { denied_actions: [{ action: 'stale' }] } },
				{
					event: 'result',
					result: {
						denied_actions: [
							{ action: 'command Bearer quartz77', display_name: 'Bash' },
							{ action: 4 },
							'write_file',
						],
					},
				},
			])
			expect(metrics.denials).toBe(3)
			expect(metrics.permissionDenials).toEqual([{ action: 'command Bearer <redacted>' }, {}])
			const none = readGeminiMetrics([{ event: 'result', result: { status: 'SUCCESS' } }])
			expect(none.denials).toBe(0)
			expect(none.permissionDenials).toEqual([])
		})

		it('reads the terminal reason from the finished reason, else the status', () => {
			expect(
				readGeminiMetrics([
					{ event: 'result', result: { status: 'ERROR', finished_reason: 'print_timeout' } },
				]).terminalReason,
			).toBe('print_timeout')
			expect(
				readGeminiMetrics([{ event: 'result', result: { status: 'SUCCESS', finished_reason: '' } }])
					.terminalReason,
			).toBe('SUCCESS')
			expect(readGeminiMetrics([{ event: 'init' }]).terminalReason).toBeUndefined()
		})

		it('sums the usage of the finished response steps and never reads the usage of the conversation', () => {
			const events = [
				{
					event: 'step_update',
					step_update: {
						step_index: 1,
						step_type: 'agent_response',
						state: 'ACTIVE',
						usage: { input_tokens: 900 },
					},
				},
				{
					event: 'step_update',
					step_update: {
						step_index: 1,
						step_type: 'agent_response',
						state: 'DONE',
						usage: { input_tokens: 40, output_tokens: 5, tier: 'gold' },
					},
				},
				{
					event: 'step_update',
					step_update: {
						step_index: 2,
						step_type: 'tool',
						state: 'DONE',
						usage: { input_tokens: 700 },
					},
				},
				{
					event: 'step_update',
					step_update: {
						step_index: 3,
						step_type: 'agent_response',
						state: 'DONE',
						usage: { input_tokens: 2, thinking_tokens: 8, output_tokens: '6' },
					},
				},
				{ event: 'result', result: { status: 'SUCCESS', usage: { input_tokens: 25_000 } } },
			]
			expect(readGeminiMetrics(events).usage).toEqual({
				input_tokens: 42,
				output_tokens: 5,
				thinking_tokens: 8,
			})
			expect(readGeminiMetrics(events.slice(-1)).usage).toBeUndefined()
		})

		it('previews a redacted error of at most 240 characters only when the run did not succeed', () => {
			const error = `unknown model\nBearer quartz77 ${'x'.repeat(400)}`
			const preview = readGeminiMetrics([
				{ event: 'result', result: { status: 'ERROR', error } },
			]).errorPreview
			expect(preview).toMatch(/^unknown model Bearer <redacted> x+$/u)
			expect(preview).toHaveLength(240)
			expect(
				readGeminiMetrics([{ event: 'result', result: { status: 'SUCCESS', error } }]).errorPreview,
			).toBeUndefined()
			expect(
				readGeminiMetrics([
					{ event: 'result', result: { status: 'ERROR', error: { text: error } } },
				]).errorPreview,
			).toBeUndefined()
		})

		it('omits the members the stream carries no reading for', () => {
			const metrics = readGeminiMetrics([{ event: 'result', result: { status: 'SUCCESS' } }])
			expect(metrics).not.toHaveProperty('subagents')
			expect(metrics).not.toHaveProperty('apiDurationMs')
			expect(metrics).not.toHaveProperty('costUsd')
			expect(metrics).not.toHaveProperty('modelUsage')
		})

		it('describes an event by its name and a step by its category and state', () => {
			expect(describeGeminiEvent({ event: 'init' })).toBe('init')
			expect(describeGeminiEvent({ event: 'result', result: {} })).toBe('result')
			expect(
				describeGeminiEvent({
					event: 'step_update',
					step_update: { step_type: 'tool', state: 'ACTIVE' },
				}),
			).toBe('step_update/tool/ACTIVE')
			expect(
				describeGeminiEvent({ event: 'step_update', step_update: { step_type: 'tool' } }),
			).toBe('step_update/tool')
			expect(describeGeminiEvent({ event: 'step_update', step_update: { state: 'DONE' } })).toBe(
				'step_update/DONE',
			)
			expect(describeGeminiEvent({ event: 'step_update' })).toBe('step_update')
			expect(describeGeminiEvent(undefined)).toBeUndefined()
			expect(describeGeminiEvent({ type: 'result' })).toBeUndefined()
			expect(describeGeminiEvent({ event: 3 })).toBeUndefined()
		})

		it('allowlists Path last and never a command line', () => {
			expect(SUMMARY_KEYS.at(-1)).toBe('Path')
			expect(SUMMARY_KEYS).not.toContain('CommandLine')
			expect(extractSummaryTarget({ Path: 'docs/tides.md', CommandLine: 'open vault' })).toBe(
				'docs/tides.md',
			)
			expect(extractSummaryTarget({ CommandLine: 'open vault' })).toBeUndefined()
		})

		it('reads record members, non-empty text, steps, and denials through total guards', () => {
			expect(readRecord({ a: { b: 1 } }, 'a')).toEqual({ b: 1 })
			expect(readRecord({ a: [1] }, 'a')).toBeUndefined()
			expect(readRecord({ a: null }, 'a')).toBeUndefined()
			expect(readRecord(undefined, 'a')).toBeUndefined()
			expect(readText({ a: 'x' }, 'a')).toBe('x')
			expect(readText({ a: '' }, 'a')).toBeUndefined()
			expect(readText({ a: 1 }, 'a')).toBeUndefined()
			expect(
				collectGeminiSteps(
					[
						{ event: 'step_update', step_update: { step_type: 'tool', step_index: 1 } },
						{ event: 'step_update', step_update: { step_type: 'user_input' } },
						{ event: 'init', step_update: { step_type: 'tool' } },
					],
					'tool',
				),
			).toEqual([{ step_type: 'tool', step_index: 1 }])
			expect(findGeminiResult([{ event: 'init', result: { status: 'x' } }])).toBeUndefined()
			expect(
				findGeminiResult([
					{ event: 'result', result: { status: 'a' } },
					{ event: 'result', result: { status: 'b' } },
				]),
			).toEqual({ status: 'b' })
			expect(projectGeminiDenial({ action: 'command', display_name: 'Bash' })).toEqual({
				action: 'command',
			})
			expect(projectGeminiDenial(null)).toBeUndefined()
			expect(projectGeminiDenial(['command'])).toBeUndefined()
			expect(projectGeminiTool(4, [{ tool_name: 'scan' }, { state: 'ERROR' }])).toEqual({
				id: '4',
				name: 'scan',
				isError: true,
			})
			expect(sumGeminiUsage([])).toBeUndefined()
			expect(sumGeminiUsage([{ a: 1 }, { a: 2, b: Number.NaN }])).toEqual({ a: 3 })
		})

		it('reports an answered run through the script with the run duration from the errors file', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-gemini-' })
			try {
				scratch.write(
					'tmp/gemini/u.jsonl',
					`${[
						{ event: 'init', conversation_id: 'harbor-1', init: { model: 'lantern-2' } },
						{
							event: 'step_update',
							step_update: {
								step_index: 1,
								step_type: 'tool',
								state: 'DONE',
								tool_name: 'run_command',
								tool_info: {
									parameters: { CommandLine: 'open vault' },
									output: 'VAULT_BODY',
									error: { message: 'VAULT_FAULT' },
								},
							},
						},
						{
							event: 'step_update',
							step_update: {
								step_index: 2,
								step_type: 'agent_response',
								state: 'DONE',
								text_delta: 'READY',
								usage: { input_tokens: 11 },
							},
						},
						{
							event: 'result',
							result: {
								conversation_id: 'harbor-1',
								status: 'SUCCESS',
								response: 'READY',
								duration_seconds: 357,
								num_turns: 8,
							},
						},
					]
						.map((event) => JSON.stringify(event))
						.join('\n')}\n`,
				)
				scratch.write('tmp/gemini/u.err', '\nexit=0 signal=none capped=false duration_ms=99\n')
				const run = runSkillScript(
					RESULT_SCRIPT,
					['--gemini', 'tmp/gemini/u.jsonl', '--out', 'tmp/gemini/u-result.md', '--summary'],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(0)
				expect(run.json).toEqual({
					journal: 'tmp/gemini/u.jsonl',
					session: 'harbor-1',
					durationMs: 99,
					exit: 0,
					capped: false,
					bytes: expect.any(Number),
					ageMs: expect.any(Number),
					lastEvent: 'result',
					answerLength: 5,
					out: 'tmp/gemini/u-result.md',
					model: 'lantern-2',
					turns: 1,
					tools: 1,
					toolErrors: 0,
					denials: 0,
					terminalReason: 'SUCCESS',
					usage: { input_tokens: 11 },
					permissionDenials: [],
					timeline: [{ id: '1', name: 'run_command', isError: false }],
				})
				expect(scratch.read('tmp/gemini/u-result.md')).toBe('READY')
				expect(run.stdout).not.toContain('open vault')
				expect(run.stdout).not.toContain('VAULT_')
			} finally {
				scratch.destroy()
			}
		})

		it('exits 3 for a denied turn that carries text, for a run still going, and for a journal of another stream', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-gemini-dark-' })
			try {
				scratch.write(
					'denied.jsonl',
					`${JSON.stringify({ event: 'init', conversation_id: 'harbor-1' })}\n${JSON.stringify({
						event: 'result',
						result: {
							status: 'SUCCESS',
							response: 'Partial.',
							denied_actions: [{ action: 'command' }],
						},
					})}\n`,
				)
				const denied = runSkillScript(
					RESULT_SCRIPT,
					['--gemini', 'denied.jsonl', '--out', 'denied.md'],
					{ cwd: scratch.path },
				)
				expect(denied.status).toBe(3)
				expect(denied.json).toMatchObject({ session: 'harbor-1', answerLength: 0, denials: 1 })
				expect(scratch.has('denied.md')).toBe(false)
				scratch.write(
					'live.jsonl',
					`${JSON.stringify({ event: 'init', conversation_id: 'harbor-1' })}\n${JSON.stringify({
						event: 'step_update',
						step_update: { step_index: 1, step_type: 'agent_response', state: 'ACTIVE' },
					})}\n`,
				)
				const live = runSkillScript(RESULT_SCRIPT, ['--gemini', 'live.jsonl'], {
					cwd: scratch.path,
				})
				expect(live.status).toBe(3)
				expect(live.json).toMatchObject({
					lastEvent: 'step_update/agent_response/ACTIVE',
					turns: 1,
				})
				scratch.write('other.jsonl', RESULT_STREAM)
				const other = runSkillScript(RESULT_SCRIPT, ['--gemini', 'other.jsonl'], {
					cwd: scratch.path,
				})
				expect(other.status).toBe(3)
				expect(other.json).toMatchObject({ answerLength: 0, turns: 0, tools: 0 })
				expect(other.json).not.toHaveProperty('session')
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
			{ shape: 'an object', denied: { action: 'command' } },
			{ shape: 'a string', denied: 'command' },
			{ shape: 'a number', denied: 0 },
			{ shape: 'a boolean', denied: false },
		])('withholds the answer when denied_actions is $shape', ({ denied }) => {
			const scratch = createScratch({ prefix: 'orkestrel-result-gemini-shape-' })
			try {
				scratch.write(
					'u.jsonl',
					`${JSON.stringify({ event: 'init', conversation_id: 'harbor-1' })}\n${JSON.stringify({
						event: 'result',
						result: { status: 'SUCCESS', response: 'Partial.', denied_actions: denied },
					})}\n`,
				)
				const run = runSkillScript(
					RESULT_SCRIPT,
					['--gemini', 'u.jsonl', '--out', 'u.md', '--summary'],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(3)
				expect(run.json).toMatchObject({
					session: 'harbor-1',
					answerLength: 0,
					denials: 1,
					permissionDenials: [],
				})
				expect(scratch.has('u.md')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('reports the answer and no denial when denied_actions is null', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-gemini-null-' })
			try {
				scratch.write(
					'u.jsonl',
					`${JSON.stringify({ event: 'init', conversation_id: 'harbor-1' })}\n${JSON.stringify({
						event: 'result',
						result: { status: 'SUCCESS', response: 'READY', denied_actions: null },
					})}\n`,
				)
				const run = runSkillScript(
					RESULT_SCRIPT,
					['--gemini', 'u.jsonl', '--out', 'u.md', '--summary'],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(0)
				expect(run.json).toMatchObject({ answerLength: 5, denials: 0, permissionDenials: [] })
				expect(scratch.read('u.md')).toBe('READY')
			} finally {
				scratch.destroy()
			}
		})

		it('exits 3 for an answered run that carries no conversation id', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-gemini-nameless-' })
			try {
				scratch.write(
					'u.jsonl',
					`${JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'READY' } })}\n`,
				)
				const run = runSkillScript(RESULT_SCRIPT, ['--gemini', 'u.jsonl'], { cwd: scratch.path })
				expect(run.status).toBe(3)
				expect(run.json).toMatchObject({ answerLength: 5 })
				expect(run.json).not.toHaveProperty('session')
			} finally {
				scratch.destroy()
			}
		})

		it('redacts a secret query value in the Path target of a tool step', () => {
			expect(
				projectGeminiTool(1, [
					{
						tool_name: 'read_file',
						tool_info: { parameters: { Path: 'docs/tides.md?token=quartz77' } },
					},
				]).target,
			).toBe('docs/tides.md?token=<redacted>')
		})

		it('marks a tool step an error when a DONE line follows its ERROR line', () => {
			expect(
				projectGeminiTool(1, [{ tool_name: 'scan', state: 'ERROR' }, { state: 'DONE' }]).isError,
			).toBe(true)
		})

		it('refuses a missing journal and a second mode with exit 64', () => {
			const scratch = createScratch({ prefix: 'orkestrel-result-gemini-usage-' })
			try {
				scratch.write('u.jsonl', '')
				const missing = runSkillScript(RESULT_SCRIPT, ['--gemini', 'none.jsonl'], {
					cwd: scratch.path,
				})
				expect(missing.status).toBe(64)
				expect(missing.stderr).toContain(USAGE)
				const two = runSkillScript(RESULT_SCRIPT, ['--gemini', 'u.jsonl', '--claude', 'u.jsonl'], {
					cwd: scratch.path,
				})
				expect(two.status).toBe(64)
				expect(two.stderr).toContain(USAGE)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(RESULT_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
