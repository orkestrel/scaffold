import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import {
	WATCH_SCRIPT,
	WORKSPACE_ROOT,
	runFlagRefusals,
	runSkillScript,
} from '../../../../setupServer.js'
import {
	JournalWatcher,
	OPTIONS,
	extractToolTarget,
	parseArguments,
	redactPreview,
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

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(WATCH_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
