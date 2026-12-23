import type { Socket } from 'node:net'
import { spawn, spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { hostname } from 'node:os'
import { delimiter, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { isRecord, parseJSON } from '@orkestrel/contract'
import { createRecorder, createTeardown, waitForCondition, waitForEvent } from '@orkestrel/test'
import { createScratch, destroyScratch } from '@orkestrel/test/server'
import {
	buildEnvironment as buildTestEnvironment,
	buildSkillRun,
	createClaudeExecutable,
	createRepository,
	LAUNCH_SCRIPT,
	runSkillScript,
	WORKSPACE_ROOT,
	runFlagRefusals,
} from '../../../../setupServer.js'
import {
	ANTHROPIC_API_KEY_VARIABLE,
	applyClaudeAuthEnvironment,
	BOARD_PROTOCOL,
	CLAUDE_AUTH_MODES,
	CLAUDE_SECRET_VARIABLES,
	hasMaxBudgetUsd,
	isClaudeAuthMode,
	isClaudeCommand,
	isClaudeSecretVariable,
	OPTIONS,
	ORKESTREL_ANTHROPIC_API_KEY_VARIABLE,
	ROLE_VARIABLE,
	SESSION_VARIABLE,
	SUBAGENT_VARIABLE,
	buildChildEnvironment,
	buildEnvironment,
	collectVariables,
	computeCapMilliseconds,
	endRunning,
	forceKillTree,
	HANDOFF_SUFFIX,
	isHandoff,
	isVariables,
	killLauncher,
	matchesRecord,
	matchesSameFile,
	MAX_CAP_SECONDS,
	parseArguments,
	parseCreation,
	parseHandoff,
	parsePositiveBudget,
	POWERSHELL_MS,
	quoteArgument,
	readBoardAlerts,
	readCommandLine,
	readConfirmation,
	readGitStatus,
	readPid,
	readRefusal,
	readRunning,
	REFUSED_SUFFIX,
	releaseErrors,
	renderCommandLine,
	resolveCommand,
	runDetach,
	runPowerShell,
	startCommand,
	stripEnvVariables,
	waitForConfirmation,
	waitForExit,
	writeClosing,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/launch.ts'

describe('launch.ts', () => {
	it('reports a shim that cannot start as exit 127 with its trailer and no pid', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-shim-' })
		try {
			const shim = scratch.write('shim.cmd', '@echo off\r\nexit /b 0\r\n')
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/shim.jsonl',
					'--errors',
					'tmp/units/shim.err',
					'--cap',
					'5',
					'--status',
					'--',
					shim,
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(127)
			expect(run.json?.exit).toBe(127)
			expect(run.json?.error).toEqual(expect.any(String))
			expect(run.json?.error).not.toBe('')
			expect(run.json?.pid).toBeUndefined()
			expect(run.json?.capped).toBe(false)
			expect(run.stdout.split(/\r\n|\n/).filter((line) => line !== '')).toHaveLength(1)
			expect(scratch.read('tmp/units/shim.jsonl')).toBe('')
			expect(scratch.read('tmp/units/shim.err')).toMatch(
				/^launch: the command could not start: .+\n\nexit=127 signal=none capped=false duration_ms=\d+\n$/u,
			)
			expect(scratch.has('tmp/units/shim.jsonl.pid')).toBe(false)
			expect(scratch.has('tmp/units/shim.jsonl.status-before.txt')).toBe(true)
			expect(scratch.has('tmp/units/shim.jsonl.status-after.txt')).toBe(true)
		} finally {
			scratch.destroy()
		}
	})

	it('runs a bare npm through the Node beside it without a shell and exits 0', (context) => {
		context.skip(
			process.platform !== 'win32',
			'Node refuses to spawn a .cmd shim without a shell on Windows alone; any other host runs the npm script itself',
		)
		const scratch = createScratch({ prefix: 'orkestrel-launch-npm-' })
		try {
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/npm.jsonl',
					'--errors',
					'tmp/units/npm.err',
					'--cap',
					'60',
					'--',
					'npm',
					'--version',
				],
				{ cwd: scratch.path },
			)
			expect([run.status, run.json?.error]).toEqual([0, undefined])
			expect(scratch.read('tmp/units/npm.jsonl')).toMatch(/^\d+\.\d+\.\d+\s*$/u)
		} finally {
			scratch.destroy()
		}
	})

	it('journals a command, ends the errors file with the exit trailer, and prints a summary', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-' })
		try {
			scratch.write('say.cjs', "process.stdout.write('hello\\n'); process.stderr.write('warn\\n')")
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/say.jsonl',
					'--errors',
					'tmp/units/say.err',
					'--cap',
					'30',
					'--status',
					'--',
					process.execPath,
					'say.cjs',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(scratch.read('tmp/units/say.jsonl')).toBe('hello\n')
			expect(scratch.read('tmp/units/say.err')).toMatch(
				/^warn\n\nexit=0 signal=none capped=false duration_ms=\d+\n$/u,
			)
			expect(scratch.has('tmp/units/say.jsonl.status-before.txt')).toBe(true)
			expect(scratch.has('tmp/units/say.jsonl.status-after.txt')).toBe(true)
			expect(run.json?.exit).toBe(0)
			expect(run.json?.capped).toBe(false)
			expect(typeof run.json?.pid).toBe('number')
		} finally {
			scratch.destroy()
		}
	})

	it('kills a command at the cap and exits 124', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-cap-' })
		try {
			scratch.write('sleep.cjs', 'setTimeout(() => {}, 20000)')
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/sleep.jsonl',
					'--errors',
					'tmp/units/sleep.err',
					'--cap',
					'1',
					'--',
					process.execPath,
					'sleep.cjs',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(124)
			expect(run.json?.capped).toBe(true)
			expect(scratch.read('tmp/units/sleep.err')).toContain('capped=true')
		} finally {
			scratch.destroy()
		}
	})

	it('returns 124 at the cap while a surviving grandchild still holds the piped stderr', (context) => {
		context.skip(
			process.platform === 'win32',
			'taskkill /T ends the descendants with the command, so none survives to hold the pipe',
		)
		const scratch = createScratch({ prefix: 'orkestrel-launch-held-' })
		try {
			scratch.write(
				'survivor.cjs',
				"process.on('SIGTERM', () => {}); setTimeout(() => require('node:fs').writeFileSync('survivor.done', ''), 20000)",
			)
			scratch.write(
				'hold.cjs',
				"const survivor = require('node:child_process').spawn(process.execPath, ['survivor.cjs'], { stdio: ['ignore', 'ignore', 'inherit'] }); require('node:fs').writeFileSync('survivor.pid', `${survivor.pid}\\n`); setTimeout(() => {}, 20000)",
			)
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/held.jsonl',
					'--errors',
					'tmp/units/held.err',
					'--cap',
					'2',
					'--',
					process.execPath,
					'hold.cjs',
				],
				{ cwd: scratch.path },
			)
			const pid = readPid(join(scratch.path, 'survivor.pid'))
			expect(scratch.has('survivor.done')).toBe(false)
			expect(pid !== undefined && readRunning(pid)).toBe(true)
			expect(run.status).toBe(124)
			expect(run.json?.capped).toBe(true)
			expect(scratch.read('tmp/units/held.err')).toMatch(
				/\nexit=null signal=SIGKILL capped=true duration_ms=\d+\n$/u,
			)
		} finally {
			const survivors = [readPid(join(scratch.path, 'survivor.pid'))]
			for (const survivor of survivors.filter((pid) => pid !== undefined)) forceKillTree(survivor)
			scratch.destroy()
		}
	})

	it('keeps the stderr written before the cap when it closes a pipe a grandchild holds', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-drain-' })
		try {
			const written = 'before-cap\n'.repeat(20_000)
			scratch.write('survivor.cjs', "process.on('SIGTERM', () => {}); setTimeout(() => {}, 20000)")
			scratch.write(
				'write.cjs',
				"const survivor = require('node:child_process').spawn(process.execPath, ['survivor.cjs'], { stdio: ['ignore', 'ignore', 'inherit'] }); require('node:fs').writeFileSync('survivor.pid', `${survivor.pid}\\n`); process.stderr.write('before-cap\\n'.repeat(20000)); setTimeout(() => {}, 20000)",
			)
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/drain.jsonl',
					'--errors',
					'tmp/units/drain.err',
					'--cap',
					'2',
					'--',
					process.execPath,
					'write.cjs',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(124)
			const errors = scratch.read('tmp/units/drain.err') ?? ''
			expect(errors.slice(0, written.length)).toBe(written)
			expect(errors.slice(written.length)).toMatch(
				/^\nexit=\S+ signal=\S+ capped=true duration_ms=\d+\n$/u,
			)
		} finally {
			const survivors = [readPid(join(scratch.path, 'survivor.pid'))]
			for (const survivor of survivors.filter((pid) => pid !== undefined)) forceKillTree(survivor)
			scratch.destroy()
		}
	})

	it('reports a command that cannot start as exit 127 with the reason in the errors file', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-start-' })
		try {
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/none.jsonl',
					'--errors',
					'tmp/units/none.err',
					'--cap',
					'5',
					'--',
					'this-command-does-not-exist-anywhere',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(127)
			expect(run.json?.exit).toBe(127)
			expect(typeof run.json?.error).toBe('string')
			expect(scratch.read('tmp/units/none.err')).toMatch(/could not start[\s\S]*exit=127 /u)
		} finally {
			scratch.destroy()
		}
	})

	it('prints a spawn line and writes the pid file while the command runs, then the summary last', async () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-pid-' })
		const teardown = createTeardown()
		teardown.add(() => scratch.destroy())
		try {
			scratch.write('sleep.cjs', 'setTimeout(() => {}, 20000)')
			const child = spawn(
				process.execPath,
				[
					join(WORKSPACE_ROOT, LAUNCH_SCRIPT),
					'--journal',
					'tmp/units/live.jsonl',
					'--errors',
					'tmp/units/live.err',
					'--cap',
					'3',
					'--',
					process.execPath,
					'sleep.cjs',
				],
				{ cwd: scratch.path, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
			)
			const output: string[] = []
			child.stdout.setEncoding('utf8')
			child.stdout.on('data', (chunk: string) => {
				output.push(chunk)
			})
			const closed = waitForEvent<[number | null]>(
				(listener) => {
					child.on('close', listener)
				},
				'launch.ts exits at the cap',
				{ budget: 30_000 },
			)
			// The launched tree holds files in the scratch directory until the cap ends it, so the
			// teardown awaits the close before it removes the directory.
			teardown.add(async () => {
				await closed.catch(() => undefined)
			})
			await waitForCondition(
				'launch.ts prints its spawn line',
				() => output.join('').includes('\n'),
				{
					budget: 15_000,
				},
			)
			const stdout = output.join('')
			const spawned = parseJSON(stdout.split(/\r\n|\n/)[0] ?? '')
			const pid = isRecord(spawned) ? spawned.pid : undefined
			expect(typeof pid).toBe('number')
			if (typeof pid !== 'number') throw new Error('launch.ts printed no pid')
			expect(spawned).toEqual({
				pid,
				journal: 'tmp/units/live.jsonl',
				errors: 'tmp/units/live.err',
			})
			expect(() => process.kill(pid, 0)).not.toThrow()
			expect(scratch.read('tmp/units/live.jsonl.pid')).toBe(`${pid}\n`)
			const [status] = await closed
			const run = buildSkillRun(status, output.join(''), '')
			expect(run.status).toBe(124)
			expect(run.stdout.split(/\r\n|\n/).filter((line) => line !== '')).toHaveLength(2)
			expect(run.json?.pid).toBe(pid)
			expect(run.json?.capped).toBe(true)
		} finally {
			await teardown.destroy()
		}
	})

	it('removes a pid file an earlier run left on the same journal when the command cannot start', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-stale-' })
		try {
			scratch.write('tmp/units/none.jsonl.pid', '4242\n')
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/none.jsonl',
					'--errors',
					'tmp/units/none.err',
					'--cap',
					'5',
					'--',
					'this-command-does-not-exist-anywhere',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(127)
			expect(scratch.has('tmp/units/none.jsonl.pid')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('prints no spawn line and writes no pid file for a command that cannot start', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-nopid-' })
		try {
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/none.jsonl',
					'--errors',
					'tmp/units/none.err',
					'--cap',
					'5',
					'--',
					'this-command-does-not-exist-anywhere',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(127)
			expect(run.stdout.split(/\r\n|\n/).filter((line) => line !== '')).toHaveLength(1)
			expect(run.json?.pid).toBeUndefined()
			expect(scratch.has('tmp/units/none.jsonl.pid')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('reads its own flags before the separator alone and passes the rest verbatim', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-flags-' })
		try {
			scratch.write('echo.cjs', 'process.stdout.write(process.argv.slice(2).join(" "))')
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/echo.jsonl',
					'--errors',
					'tmp/units/echo.err',
					'--cap',
					'30',
					'--',
					process.execPath,
					'echo.cjs',
					'--cap',
					'1',
					'--journal',
					'other',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(scratch.read('tmp/units/echo.jsonl')).toBe('--cap 1 --journal other')
			expect(run.json?.capped).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a missing separator, a flag with no value, a shared journal path, an empty command, and a cap that is not a number of seconds from 0 to 2147483', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-usage-' })
		try {
			expect(
				runSkillScript(LAUNCH_SCRIPT, ['--journal', 'a', '--errors', 'b'], { cwd: scratch.path })
					.status,
			).toBe(64)
			expect(
				runSkillScript(
					LAUNCH_SCRIPT,
					['--journal', '--errors', 'b', '--', process.execPath, '-v'],
					{
						cwd: scratch.path,
					},
				).status,
			).toBe(64)
			expect(
				runSkillScript(
					LAUNCH_SCRIPT,
					['--journal', 'same', '--errors', 'same', '--', process.execPath, '-v'],
					{ cwd: scratch.path },
				).status,
			).toBe(64)
			expect(
				runSkillScript(LAUNCH_SCRIPT, ['--journal', 'a', '--errors', 'b', '--', ''], {
					cwd: scratch.path,
				}).status,
			).toBe(64)
			expect(
				runSkillScript(
					LAUNCH_SCRIPT,
					['--journal', 'a', '--errors', 'b', '--cap', 'soon', '--', process.execPath, '-v'],
					{ cwd: scratch.path },
				).status,
			).toBe(64)
			expect(
				runSkillScript(
					LAUNCH_SCRIPT,
					['--journal', 'a', '--errors', 'b', '--cap', '--', process.execPath, '-v'],
					{ cwd: scratch.path },
				).status,
			).toBe(64)
			// One second past the longest whole-second wait a Node timer holds.
			const beyond = runSkillScript(
				LAUNCH_SCRIPT,
				['--journal', 'a', '--errors', 'b', '--cap', '2147484', '--', process.execPath, '-v'],
				{ cwd: scratch.path },
			)
			expect(beyond.status).toBe(64)
			expect(beyond.stderr).toContain('--cap takes a number of seconds from 0 to 2147483')
			expect(beyond.stderr).toContain('not "2147484"')
			const empty = runSkillScript(
				LAUNCH_SCRIPT,
				['--journal', 'a', '--errors', 'b', '--cap', '', '--', process.execPath, '-v'],
				{ cwd: scratch.path },
			)
			expect(empty.status).toBe(64)
			expect(empty.stderr).toContain('--cap takes a number of seconds from 0 to 2147483')
			expect(empty.stderr).toContain('not ""')
			const same = runSkillScript(
				LAUNCH_SCRIPT,
				['--journal', 'same', '--errors', 'same', '--', process.execPath, '-v'],
				{ cwd: scratch.path },
			)
			expect(same.stderr).toContain('--journal and --errors name the same file')
			expect(scratch.has('a')).toBe(false)
			expect(scratch.has('b')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('runs a command under the longest cap a Node timer holds', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-bound-' })
		try {
			scratch.write('bound.cjs', "process.stdout.write('bounded\\n')")
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/bound.jsonl',
					'--errors',
					'tmp/units/bound.err',
					'--cap',
					'2147483',
					'--',
					process.execPath,
					'bound.cjs',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(scratch.read('tmp/units/bound.jsonl')).toBe('bounded\n')
			expect(scratch.read('tmp/units/bound.err')).toMatch(
				/\nexit=0 signal=none capped=false duration_ms=\d+\n$/u,
			)
			expect(run.json?.capped).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('runs a command under a cap whose milliseconds are fractional', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-fraction-' })
		try {
			scratch.write('fraction.cjs', "process.stdout.write('fractional\\n')")
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/fraction.jsonl',
					'--errors',
					'tmp/units/fraction.err',
					'--cap',
					'30.0001',
					'--',
					process.execPath,
					'fraction.cjs',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(scratch.read('tmp/units/fraction.jsonl')).toBe('fractional\n')
			expect(scratch.read('tmp/units/fraction.err')).toMatch(
				/\nexit=0 signal=none capped=false duration_ms=\d+\n$/u,
			)
			expect(run.json?.capped).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unknown flag with the parseArgs message before the separator, starts nothing, and reads the --flag=value form', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-unknown-' })
		try {
			const unknown = runSkillScript(
				LAUNCH_SCRIPT,
				['--journal', 'a', '--errors', 'b', '--bogus', '--', process.execPath, '-v'],
				{ cwd: scratch.path },
			)
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--bogus'")
			expect(unknown.stderr).toContain('usage: launch.ts')
			expect(unknown.stdout).toBe('')
			expect(scratch.has('a')).toBe(false)
			expect(scratch.has('b')).toBe(false)
			const equals = runSkillScript(
				LAUNCH_SCRIPT,
				['--journal=a', '--errors=b', '--cap=30', '--', process.execPath, '-v'],
				{ cwd: scratch.path },
			)
			expect(equals.status).toBe(0)
			expect(scratch.read('a')?.trim()).toBe(process.version)
			expect(parseArguments(['--cap=5', '--status'])).toEqual({
				success: true,
				value: { values: { cap: '5', status: true }, positionals: [] },
			})
		} finally {
			scratch.destroy()
		}
	})

	it('keeps an argument of the command that looks like an unknown flag intact after the separator', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-after-' })
		try {
			scratch.write('echo.cjs', 'process.stdout.write(process.argv.slice(2).join(" "))')
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/after.jsonl',
					'--errors',
					'tmp/units/after.err',
					'--cap',
					'30',
					'--',
					process.execPath,
					'echo.cjs',
					'--bogus',
					'--',
					'--journal',
					'--x=1',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(scratch.read('tmp/units/after.jsonl')).toBe('--bogus -- --journal --x=1')
		} finally {
			scratch.destroy()
		}
	})

	describe('the cap decision', () => {
		it('aborts the controller and kills a command that is still running when the cap lands', async () => {
			const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], {
				stdio: 'ignore',
				windowsHide: true,
			})
			const closed = waitForEvent<[number | null]>(
				(listener) => {
					child.on('close', listener)
				},
				'the running command closes after the cap kills it',
				{ budget: 30_000 },
			)
			const ended = new AbortController()
			endRunning(child, ended)
			expect(ended.signal.aborted).toBe(true)
			await closed
			expect(child.exitCode !== null || child.signalCode !== null).toBe(true)
		})

		it('leaves the controller alone for a command that already exited on its own', async () => {
			const child = spawn(process.execPath, ['-e', ''], { stdio: 'ignore', windowsHide: true })
			await waitForEvent<[number | null]>(
				(listener) => {
					child.on('close', listener)
				},
				'the command exits on its own',
				{ budget: 30_000 },
			)
			expect(child.exitCode).toBe(0)
			const ended = new AbortController()
			endRunning(child, ended)
			expect(ended.signal.aborted).toBe(false)
		})

		it('releases nothing for a command with no piped stderr', async () => {
			const child = spawn(process.execPath, ['-e', ''], { stdio: 'ignore', windowsHide: true })
			const closed = waitForEvent<[number | null]>(
				(listener) => {
					child.on('close', listener)
				},
				'the command with no pipe exits on its own',
				{ budget: 30_000 },
			)
			expect(child.stderr).toBeNull()
			expect(() => releaseErrors(child, 0)).not.toThrow()
			await closed
			expect(child.exitCode).toBe(0)
		})

		it('computes whole milliseconds with 1 ms the least', () => {
			expect(computeCapMilliseconds(1)).toBe(1000)
			expect(computeCapMilliseconds(0.5)).toBe(500)
			expect(computeCapMilliseconds(30.0001)).toBe(30_000)
			expect(computeCapMilliseconds(0.0001)).toBe(1)
			expect(computeCapMilliseconds(MAX_CAP_SECONDS)).toBe(MAX_CAP_SECONDS * 1000)
		})

		it('kills a running process tree and tolerates a process that is already gone', async () => {
			const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], {
				stdio: 'ignore',
				windowsHide: true,
			})
			const closed = waitForEvent<[number | null]>(
				(listener) => {
					child.on('close', listener)
				},
				'the process closes after the force kill',
				{ budget: 30_000 },
			)
			const pid = child.pid
			expect(typeof pid).toBe('number')
			if (pid === undefined) throw new Error('The child carries no pid')
			forceKillTree(pid)
			await closed
			expect(() => {
				forceKillTree(pid)
			}).not.toThrow()
		})
	})

	describe('the command start', () => {
		it('starts a command into the journal and errors files and waits for its exit code', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-start-fd-' })
			try {
				const journal = openSync(join(scratch.path, 'out.txt'), 'w')
				const errors = openSync(join(scratch.path, 'err.txt'), 'w')
				const started = startCommand(
					process.execPath,
					['-e', 'process.stdout.write("out"); process.stderr.write("err"); process.exit(3)'],
					journal,
					errors,
				)
				if ('error' in started) throw new Error('The command did not start')
				expect(await waitForExit(started)).toEqual({ code: 3, signal: null, error: undefined })
				closeSync(journal)
				closeSync(errors)
				expect(scratch.read('out.txt')).toBe('out')
				expect(scratch.read('err.txt')).toBe('err')
			} finally {
				scratch.destroy()
			}
		})

		it('reports a command that cannot start as an error exit', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-start-missing-' })
			try {
				const journal = openSync(join(scratch.path, 'out.txt'), 'w')
				const errors = openSync(join(scratch.path, 'err.txt'), 'w')
				const started = startCommand('this-command-does-not-exist-anywhere', [], journal, errors)
				const exit = 'error' in started ? started : await waitForExit(started)
				closeSync(journal)
				closeSync(errors)
				expect(exit.code).toBeNull()
				expect(exit.signal).toBeNull()
				expect(typeof exit.error).toBe('string')
			} finally {
				scratch.destroy()
			}
		})

		// Bare-name resolution along `PATH` runs inside the script's win32 branch alone, so the
		// placement `PATH` decides the spawned entry only where that branch runs.
		it.runIf(process.platform === 'win32')(
			'starts a bare command found on the placement PATH and absent from the process PATH',
			async () => {
				const scratch = createScratch({ prefix: 'orkestrel-launch-start-path-' })
				try {
					scratch.write('placement/tool.js', 'process.stdout.write("placement")')
					scratch.write('placement/orkestrel-placement-tool.cmd', '@node "%~dp0\\tool.js" %*\r\n')
					const journal = openSync(join(scratch.path, 'out.txt'), 'w')
					const errors = openSync(join(scratch.path, 'err.txt'), 'w')
					const started = startCommand('orkestrel-placement-tool', [], journal, errors, {
						cwd: scratch.path,
						env: buildEnvironment(process.env, { PATH: join(scratch.path, 'placement') }),
					})
					const exit = 'error' in started ? started : await waitForExit(started)
					closeSync(journal)
					closeSync(errors)
					expect(exit).toEqual({ code: 0, signal: null, error: undefined })
					expect(scratch.read('out.txt')).toBe('placement')
				} finally {
					scratch.destroy()
				}
			},
		)
	})

	describe('the command resolution', () => {
		it('resolves a bare npm or npx, .cmd or not, to the Node binary over the entry beside it on win32', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-resolve-bare-' })
			try {
				scratch.write('node_modules/npm/bin/npm-cli.js', '')
				scratch.write('node_modules/npm/bin/npx-cli.js', '')
				const npm = join(scratch.path, 'node_modules', 'npm', 'bin', 'npm-cli.js')
				const npx = join(scratch.path, 'node_modules', 'npm', 'bin', 'npx-cli.js')
				const node = join(scratch.path, 'node.exe')
				const cases: ReadonlyArray<readonly [string, string]> = [
					['npm', npm],
					['npm.cmd', npm],
					['NPM.CMD', npm],
					['npx', npx],
					['npx.cmd', npx],
				]
				for (const [command, cli] of cases) {
					expect([command, resolveCommand(command, ['--version'], 'win32', node)]).toEqual([
						command,
						{ command: node, args: [cli, '--version'] },
					])
				}
			} finally {
				scratch.destroy()
			}
		})

		it('resolves a path-qualified npm.cmd to the entry beside it before the entry beside Node', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-resolve-path-' })
			try {
				scratch.write('install/node_modules/npm/bin/npm-cli.js', '')
				scratch.write('runtime/node_modules/npm/bin/npm-cli.js', '')
				const own = join(scratch.path, 'install', 'node_modules', 'npm', 'bin', 'npm-cli.js')
				const shared = join(scratch.path, 'runtime', 'node_modules', 'npm', 'bin', 'npm-cli.js')
				const node = join(scratch.path, 'runtime', 'node.exe')
				expect(
					resolveCommand(join(scratch.path, 'install', 'npm.cmd'), ['view'], 'win32', node),
				).toEqual({ command: node, args: [own, 'view'] })
				expect(
					resolveCommand(join(scratch.path, 'bare', 'npm.cmd'), ['view'], 'win32', node),
				).toEqual({ command: node, args: [shared, 'view'] })
			} finally {
				scratch.destroy()
			}
		})

		it('returns an npm command unchanged when no entry sits beside it or beside Node', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-resolve-missing-' })
			try {
				const node = join(scratch.path, 'node.exe')
				const shim = join(scratch.path, 'npm.cmd')
				expect(resolveCommand('npx', ['-v'], 'win32', node)).toEqual({
					command: 'npx',
					args: ['-v'],
				})
				expect(resolveCommand(shim, ['-v'], 'win32', node)).toEqual({ command: shim, args: ['-v'] })
			} finally {
				scratch.destroy()
			}
		})

		it('returns a command unchanged off win32 and for an unknown bare command', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-resolve-other-' })
			try {
				scratch.write('node_modules/npm/bin/npm-cli.js', '')
				scratch.write('node_modules/npm/bin/git-cli.js', '')
				const node = join(scratch.path, 'node.exe')
				expect(resolveCommand('npm', ['-v'], 'linux', node, scratch.path)).toEqual({
					command: 'npm',
					args: ['-v'],
				})
				expect(
					resolveCommand('orkestrel-absent-tool-xyz', ['status'], 'win32', node, scratch.path),
				).toEqual({
					command: 'orkestrel-absent-tool-xyz',
					args: ['status'],
				})
				expect(resolveCommand('npmx.cmd', [], 'win32', node, scratch.path)).toEqual({
					command: 'npmx.cmd',
					args: [],
				})
			} finally {
				scratch.destroy()
			}
		})

		it('resolves a bare executable along the given PATH instead of the process PATH on win32', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-resolve-env-' })
			try {
				scratch.write('placement/orkestrel-placement-tool.exe', '')
				const node = join(scratch.path, 'node.exe')
				const placement = join(scratch.path, 'placement')
				const bare = { command: 'orkestrel-placement-tool', args: ['-v'] }
				expect(
					resolveCommand(
						'orkestrel-placement-tool',
						['-v'],
						'win32',
						node,
						scratch.path,
						placement,
					),
				).toEqual({ command: join(placement, 'orkestrel-placement-tool.exe'), args: ['-v'] })
				expect(
					resolveCommand('orkestrel-placement-tool', ['-v'], 'win32', node, scratch.path),
				).toEqual(bare)
				expect(
					resolveCommand('orkestrel-placement-tool', ['-v'], 'win32', node, scratch.path, ''),
				).toEqual(bare)
			} finally {
				scratch.destroy()
			}
		})

		it('resolves workspace developer tools directly to their Node JavaScript entries on win32', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-resolve-tools-' })
			try {
				const node = join(scratch.path, 'node.exe')
				const tools: ReadonlyArray<readonly [string, string]> = [
					['tsc', 'node_modules/typescript/bin/tsc'],
					['vitest', 'node_modules/vitest/vitest.mjs'],
					['oxlint', 'node_modules/oxlint/bin/oxlint'],
					['oxfmt', 'node_modules/oxfmt/bin/oxfmt'],
					['pnpm', 'node_modules/pnpm/bin/pnpm.cjs'],
					['scaffold', 'dist/bin/main.js'],
				]
				for (const [tool, relPath] of tools) {
					scratch.write(relPath, '')
					const expected = join(scratch.path, ...relPath.split('/'))
					expect([tool, resolveCommand(tool, ['--version'], 'win32', node, scratch.path)]).toEqual([
						tool,
						{ command: node, args: [expected, '--version'] },
					])
				}
				for (const protoKey of ['constructor', 'toString', '__proto__']) {
					expect(resolveCommand(protoKey, ['--version'], 'win32', node, scratch.path, '')).toEqual({
						command: protoKey,
						args: ['--version'],
					})
				}
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the git status reader', () => {
		it('reads the porcelain status of a repository and names git failure outside one', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-status-' })
			try {
				expect(readGitStatus(scratch.path)).toMatch(/^git status failed: /u)
				createRepository(scratch.path)
				scratch.write('new.txt', 'x')
				expect(readGitStatus(scratch.path)).toContain('?? new.txt')
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the detach', () => {
		it('quotes each argument the way CommandLineToArgvW reads it back', () => {
			expect(quoteArgument('plain')).toBe('"plain"')
			expect(quoteArgument('')).toBe('""')
			expect(quoteArgument('with space')).toBe('"with space"')
			expect(quoteArgument('a"b')).toBe('"a\\"b"')
			expect(quoteArgument('a\\"b')).toBe('"a\\\\\\"b"')
			expect(quoteArgument('a\\b')).toBe('"a\\b"')
			expect(quoteArgument('C:\\dir\\')).toBe('"C:\\dir\\\\"')
			expect(renderCommandLine(['C:\\node.exe', '--handoff', 'x y'])).toBe(
				'"C:\\node.exe" "--handoff" "x y"',
			)
		})

		it('round-trips quoted arguments with spaces, quotes, and backslashes through a real node child', (context) => {
			context.skip(
				process.platform !== 'win32',
				'windowsVerbatimArguments is a Windows spawn option: any other host passes an argument array and parses no command line',
			)
			const args = [
				'with space',
				'a"quote',
				'trail\\',
				'C:\\dir with space\\',
				'back\\\\"slash',
				'',
				'plain',
				'\\\\server\\share',
			]
			const result = spawnSync(
				process.execPath,
				[
					quoteArgument('-e'),
					quoteArgument('process.stdout.write(JSON.stringify(process.argv.slice(1)))'),
					...args.map(quoteArgument),
				],
				{ encoding: 'utf8', windowsHide: true, windowsVerbatimArguments: true },
			)
			expect(result.status).toBe(0)
			expect(parseJSON(result.stdout)).toEqual(args)
		})

		it('exits 69 on a host whose platform page records no detach procedure, and writes nothing', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-host-' })
			try {
				const code = await runDetach(
					{
						command: [process.execPath, '-v'],
						cwd: scratch.path,
						cap: 5,
						status: false,
						journal: join(scratch.path, 'tmp', 'units', 'host.jsonl'),
						errors: join(scratch.path, 'tmp', 'units', 'host.err'),
						variables: { PATH: 'lead' },
					},
					'linux',
				)
				expect(code).toBe(69)
				expect(scratch.names('')).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it.each([
			[
				'--detach with no cap',
				['--journal', 'j', '--errors', 'e', '--detach', '--', process.execPath, '-v'],
				'--detach takes --cap above 0',
			],
			[
				'--detach with a cap of 0',
				['--journal', 'j', '--errors', 'e', '--cap', '0', '--detach', '--', process.execPath, '-v'],
				'--detach takes --cap above 0',
			],
			[
				'--handoff beside another flag',
				['--handoff', `j${HANDOFF_SUFFIX}`, '--journal', 'j'],
				'--handoff takes no other flag and no `--`, not --journal',
			],
			[
				'--handoff beside a bare --',
				['--handoff', `j${HANDOFF_SUFFIX}`, '--', process.execPath],
				'--handoff takes no other flag and no `--`, not --',
			],
			[
				'--env without --detach',
				['--journal', 'j', '--errors', 'e', '--cap', '5', '--env', 'PATH', '--', process.execPath],
				'--env belongs to --detach',
			],
			[
				'--env naming no variable',
				[
					...['--journal', 'j', '--errors', 'e', '--cap', '5', '--detach', '--env', 'A=B'],
					...['--', process.execPath, '-v'],
				],
				'"A=B" is no name',
			],
			[
				'--env naming an unset variable',
				[
					...['--journal', 'j', '--errors', 'e', '--cap', '5', '--detach'],
					...['--env', 'ORKESTREL_DETACH_UNSET_MARKER', '--', process.execPath, '-v'],
				],
				'"ORKESTREL_DETACH_UNSET_MARKER" is unset',
			],
			[
				'--detach with one file for the journal and the errors',
				['--journal', 'j', '--errors', './j', '--cap', '5', '--detach', '--', process.execPath],
				'--journal and --errors name the same file',
			],
		])('exits 64 and writes nothing on %s', (_name, args, text) => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-detach-usage-' })
			try {
				const run = runSkillScript(LAUNCH_SCRIPT, args, {
					cwd: scratch.path,
					env: { ORKESTREL_LANE: '' },
				})
				expect(run.status).toBe(64)
				expect(run.stderr).toContain(text)
				expect(run.stderr).toContain('usage: launch.ts')
				expect(run.stdout).toBe('')
				expect(scratch.names('')).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('exits 64 on --detach inside a lane ticket, naming the ticket, and writes nothing', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-detach-lane-' })
			try {
				const run = runSkillScript(
					LAUNCH_SCRIPT,
					[
						'--journal',
						'j',
						'--errors',
						'e',
						'--cap',
						'5',
						'--detach',
						'--',
						process.execPath,
						'-v',
					],
					{ cwd: scratch.path, env: { ORKESTREL_LANE: 'peer-run' } },
				)
				expect(run.status).toBe(64)
				expect(run.stderr).toContain('--detach refuses a run inside the lane ticket "peer-run"')
				expect(run.stderr).toContain('outside lane.ts')
				expect(scratch.names('')).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('exits 75 while the launcher pid file names a live process, and touches no file', (context) => {
			context.skip(
				process.platform !== 'win32',
				'--detach exits 69 before it reads the launcher pid file on a host whose platform page records no detach procedure',
			)
			const scratch = createScratch({ prefix: 'orkestrel-launch-detach-held-' })
			try {
				scratch.write('tmp/units/held.jsonl.launcher.pid', `${process.pid}\n`)
				scratch.write('tmp/units/held.err', 'earlier\n')
				const run = runSkillScript(
					LAUNCH_SCRIPT,
					[
						...['--journal', 'tmp/units/held.jsonl', '--errors', 'tmp/units/held.err'],
						...['--cap', '5', '--detach', '--', process.execPath, '-v'],
					],
					{ cwd: scratch.path, env: { ORKESTREL_LANE: '' } },
				)
				expect(run.status).toBe(75)
				expect(run.stderr).toContain(`the launcher ${String(process.pid)}`)
				expect(run.stderr).toContain('still runs')
				expect(scratch.names('tmp/units')).toEqual(['held.err', 'held.jsonl.launcher.pid'])
				expect(scratch.read('tmp/units/held.err')).toBe('earlier\n')
			} finally {
				scratch.destroy()
			}
		})

		it('exits 75 on a missing handoff record and creates no journal', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-handoff-gone-' })
			try {
				const run = runSkillScript(
					LAUNCH_SCRIPT,
					['--handoff', `tmp/units/gone.jsonl${HANDOFF_SUFFIX}`],
					{
						cwd: scratch.path,
					},
				)
				expect(run.status).toBe(75)
				expect(run.stderr).toContain('cannot be read')
				expect(run.stderr).toContain('nothing ran')
				expect(scratch.names('')).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('exits 75 on a malformed record or a file that is no handoff record, keeps each, and runs nothing', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-handoff-bad-' })
			try {
				scratch.write(
					`tmp/units/bad.jsonl${HANDOFF_SUFFIX}`,
					JSON.stringify({ command: [process.execPath, '-v'] }),
				)
				const malformed = runSkillScript(
					LAUNCH_SCRIPT,
					['--handoff', `tmp/units/bad.jsonl${HANDOFF_SUFFIX}`],
					{ cwd: scratch.path },
				)
				expect(malformed.status).toBe(75)
				expect(malformed.stderr).toContain('is not a handoff record')
				expect(scratch.names('tmp/units')).toEqual([
					`bad.jsonl${HANDOFF_SUFFIX}`,
					`bad.jsonl${HANDOFF_SUFFIX}${REFUSED_SUFFIX}`,
				])
				expect(scratch.read(`tmp/units/bad.jsonl${HANDOFF_SUFFIX}${REFUSED_SUFFIX}`)).toMatch(
					/is not a handoff record[^\n]*\n$/u,
				)
				scratch.write('notes.txt', 'kept\n')
				const other = runSkillScript(LAUNCH_SCRIPT, ['--handoff', 'notes.txt'], {
					cwd: scratch.path,
				})
				expect(other.status).toBe(75)
				expect(other.stderr).toContain(`takes the <journal>${HANDOFF_SUFFIX} record`)
				expect(scratch.read('notes.txt')).toBe('kept\n')
				expect(scratch.has(`notes.txt${REFUSED_SUFFIX}`)).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('runs a handoff record in its working directory under its variables, deletes the record before the spawn, and writes the summary file', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-handoff-' })
			try {
				const work = scratch.ensure('work')
				const lead = scratch.ensure('lead')
				const record = join(scratch.path, 'tmp', 'units', `hand.jsonl${HANDOFF_SUFFIX}`)
				const code = `const fs=require('node:fs');process.stdout.write(JSON.stringify({marker:process.env.LAUNCH_MARKER??null,lead:(process.env.PATH??'').split(${JSON.stringify(delimiter)})[0],cwd:process.cwd(),ppid:process.ppid,record:fs.existsSync(${JSON.stringify(record)})}))`
				scratch.write(
					`tmp/units/hand.jsonl${HANDOFF_SUFFIX}`,
					JSON.stringify({
						command: [process.execPath, '-e', code],
						cwd: work,
						cap: 30,
						status: true,
						journal: join(scratch.path, 'tmp', 'units', 'hand.jsonl'),
						errors: join(scratch.path, 'tmp', 'units', 'hand.err'),
						variables: {
							PATH: `${lead}${delimiter}${process.env.PATH ?? ''}`,
							LAUNCH_MARKER: 'handed',
						},
					}),
				)
				const run = runSkillScript(LAUNCH_SCRIPT, ['--handoff', record], {
					cwd: scratch.path,
					env: { LAUNCH_MARKER: 'inherited' },
				})
				expect(run.status).toBe(0)
				const seen = parseJSON(scratch.read('tmp/units/hand.jsonl') ?? '')
				const ppid = isRecord(seen) ? seen.ppid : undefined
				expect(seen).toEqual({ marker: 'handed', lead, cwd: work, ppid, record: false })
				expect(typeof ppid).toBe('number')
				expect(scratch.read('tmp/units/hand.jsonl.launcher.pid')).toBe(`${String(ppid)}\n`)
				expect(scratch.has(`tmp/units/hand.jsonl${HANDOFF_SUFFIX}`)).toBe(false)
				expect(scratch.read('tmp/units/hand.err')).toMatch(
					/^\nexit=0 signal=none capped=false duration_ms=\d+\n$/u,
				)
				expect(scratch.read('tmp/units/hand.jsonl.pid')).toMatch(/^\d+\n$/u)
				expect(scratch.has('tmp/units/hand.jsonl.status-before.txt')).toBe(true)
				expect(scratch.has('tmp/units/hand.jsonl.status-after.txt')).toBe(true)
				const summary = parseJSON(scratch.read('tmp/units/hand.jsonl.summary.json') ?? '')
				expect(isRecord(summary) ? summary.exit : undefined).toBe(0)
				expect(run.json?.exit).toBe(0)
			} finally {
				scratch.destroy()
			}
		})

		it('parses the return value and the process id the detach command prints', () => {
			expect(parseCreation('0 11432\r\n')).toEqual({ code: 0, pid: 11432 })
			expect(parseCreation('\r\n9 \r\n')).toEqual({ code: 9, pid: undefined })
			expect(parseCreation('Access is denied.')).toBeUndefined()
			expect(parseCreation('')).toBeUndefined()
		})

		it('reads a confirmation from a complete pid file or the exit line, and waits for one on the directory', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-confirm-' })
			try {
				const units = scratch.ensure('units')
				const journal = join(units, 'wait.jsonl')
				const errors = join(units, 'wait.err')
				expect(readConfirmation(journal, errors)).toBeUndefined()
				writeFileSync(errors, 'warn\n')
				expect(readConfirmation(journal, errors)).toBeUndefined()
				writeFileSync(`${journal}.pid`, '12')
				expect(readPid(`${journal}.pid`)).toBeUndefined()
				expect(readConfirmation(journal, errors)).toBeUndefined()
				writeFileSync(errors, 'warn\n\nexit=127 signal=none capped=false duration_ms=3\n')
				expect(readConfirmation(journal, errors)).toEqual({ pid: undefined, refusal: undefined })
				writeFileSync(`${journal}.pid`, '4242\n')
				expect(readConfirmation(journal, errors)).toEqual({ pid: 4242, refusal: undefined })
				const refused = `${journal}${HANDOFF_SUFFIX}${REFUSED_SUFFIX}`
				writeFileSync(refused, 'the record is malformed')
				expect(readRefusal(refused)).toBeUndefined()
				writeFileSync(refused, 'the record is malformed\n')
				expect(readConfirmation(journal, errors)).toEqual({
					pid: undefined,
					refusal: 'the record is malformed',
				})
				expect(
					await waitForConfirmation(join(units, 'none.jsonl'), join(units, 'none.err'), 200),
				).toBeUndefined()
				const later = join(units, 'later.jsonl')
				const waited = waitForConfirmation(later, join(units, 'later.err'), 30_000)
				// Schedules the producer's write after the wait starts, so the wait observes a file that arrives late.
				setTimeout(() => writeFileSync(`${later}.pid`, '777\n'), 50)
				expect(await waited).toEqual({ pid: 777, refusal: undefined })
				const declined = join(units, 'declined.jsonl')
				const refusal = waitForConfirmation(declined, join(units, 'declined.err'), 30_000)
				// Schedules the producer's refusal after the wait starts, so the wait observes a refusal that arrives late.
				setTimeout(
					() => writeFileSync(`${declined}${HANDOFF_SUFFIX}${REFUSED_SUFFIX}`, 'declined\n'),
					50,
				)
				expect(await refusal).toEqual({ pid: undefined, refusal: 'declined' })
			} finally {
				await destroyScratch(scratch)
			}
		})

		it('guards a handoff record and refuses each member the record does not hold whole', () => {
			const valid = {
				command: [process.execPath, '-v'],
				cwd: WORKSPACE_ROOT,
				cap: 5,
				status: false,
				journal: join(WORKSPACE_ROOT, 'tmp', 'units', 'guard.jsonl'),
				errors: join(WORKSPACE_ROOT, 'tmp', 'units', 'guard.err'),
				variables: { PATH: 'lead', LAUNCH_MARKER: 'x' },
			}
			expect(isHandoff(valid)).toBe(true)
			expect(parseHandoff(JSON.stringify(valid))).toEqual(valid)
			expect(parseHandoff('not json')).toBeUndefined()
			expect(
				isHandoff(Object.fromEntries(Object.entries(valid).filter(([key]) => key !== 'variables'))),
			).toBe(false)
			for (const refused of [
				{ ...valid, extra: 1 },
				{ ...valid, command: [] },
				{ ...valid, command: [''] },
				{ ...valid, command: ['node', 3] },
				{ ...valid, cwd: 'relative' },
				{ ...valid, cap: 0 },
				{ ...valid, cap: MAX_CAP_SECONDS + 1 },
				{ ...valid, cap: Number.NaN },
				{ ...valid, status: 'yes' },
				{ ...valid, journal: 'relative.jsonl' },
				{ ...valid, errors: valid.journal },
				{ ...valid, variables: { PATH: 3 } },
				{ ...valid, variables: [] },
			]) {
				expect(isHandoff(refused)).toBe(false)
			}
			expect(
				isHandoff({
					...valid,
					get variables(): unknown {
						throw new Error('the read throws')
					},
				}),
			).toBe(false)
			expect(isHandoff(null)).toBe(false)
			expect(isHandoff([])).toBe(false)
			expect(isHandoff('record')).toBe(false)
			expect(isVariables({ PATH: 'lead' })).toBe(true)
			expect(isVariables({ '': 'x' })).toBe(false)
			expect(isVariables({ 'A=B': 'x' })).toBe(false)
			expect(isVariables(null)).toBe(false)
		})

		it('collects PATH and each set variable once by case-folded name, and merges by case-folded name', () => {
			expect(
				collectVariables(['A', 'a', 'B', 'GONE'], { PATH: 'lead', A: '1', a: '2', B: '3' }),
			).toEqual({ PATH: 'lead', A: '1', B: '3' })
			expect(collectVariables(['path'], { PATH: 'lead', path: 'other' })).toEqual({ PATH: 'lead' })
			expect(
				buildEnvironment(
					{ Path: 'old', KEEP: 'kept', orkestrel_lane: 'stale' },
					{ PATH: 'new', ORKESTREL_LANE: 'run' },
				),
			).toEqual({ KEEP: 'kept', PATH: 'new', ORKESTREL_LANE: 'run' })
		})

		it('writes the summary, then the status after, then the exit trailer last', () => {
			const recorder = createRecorder<[path: string, text: string, flag: 'w' | 'a']>()
			writeClosing(
				{ journal: 'j', errors: 'e', summary: 'S\n', status: 'T', trailer: '\nexit=0\n' },
				recorder.handler,
			)
			expect(recorder.calls).toEqual([
				['j.summary.json', 'S\n', 'w'],
				['j.status-after.txt', 'T', 'w'],
				['e', '\nexit=0\n', 'a'],
			])
			recorder.clear()
			writeClosing(
				{ journal: 'j', errors: 'e', summary: undefined, status: undefined, trailer: 'x' },
				recorder.handler,
			)
			expect(recorder.calls).toEqual([['e', 'x', 'a']])
		})

		it('compares the journal and errors paths as resolved paths, case-folded on Windows alone', () => {
			expect(matchesSameFile('j', './j', 'linux')).toBe(true)
			expect(matchesSameFile('J', 'j', 'linux')).toBe(false)
			expect(matchesSameFile('tmp/J.jsonl', 'tmp/j.jsonl', 'win32')).toBe(true)
			expect(matchesSameFile('tmp/a.jsonl', 'tmp/b.jsonl', 'win32')).toBe(false)
		})

		it('exits 64 on one file under two spellings in the attached form', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-spelling-' })
			try {
				const run = runSkillScript(
					LAUNCH_SCRIPT,
					['--journal', './j', '--errors', 'j', '--cap', '5', '--', process.execPath, '-v'],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(64)
				expect(run.stderr).toContain('--journal and --errors name the same file')
				expect(scratch.names('')).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('exits 64 on one file under two cases with --detach and without it', async (context) => {
			context.skip(
				process.platform !== 'win32',
				'only a Windows file system folds names by case, so tmp/J.jsonl and tmp/j.jsonl name two files elsewhere',
			)
			const scratch = createScratch({ prefix: 'orkestrel-launch-case-' })
			try {
				for (const detach of [[], ['--detach']]) {
					const run = runSkillScript(
						LAUNCH_SCRIPT,
						[
							...['--journal', 'tmp/J.jsonl', '--errors', 'tmp/j.jsonl', '--cap', '5'],
							...detach,
							...['--', process.execPath, '-v'],
						],
						{ cwd: scratch.path, env: { ORKESTREL_LANE: '' } },
					)
					expect(run.status).toBe(64)
					expect(run.stderr).toContain('--journal and --errors name the same file')
				}
				expect(scratch.names('')).toEqual([])
			} finally {
				await destroyScratch(scratch)
			}
		})

		it('ends a PowerShell call at its bound and reports that the bound ended it', (context) => {
			context.skip(
				process.platform !== 'win32',
				'powershell.exe is the Windows detach path, and no other host has it',
			)
			const result = runPowerShell('Start-Sleep -Seconds 5', {}, 200)
			expect(result.timedOut).toBe(true)
			expect(result.status).toBeNull()
		})

		it('reads the run record as a whole argument of a command line', () => {
			const record = 'C:\\runs\\work.jsonl.handoff.json'
			expect(matchesRecord(`"node.exe" "launch.ts" "--handoff" "${record}"`, record)).toBe(true)
			expect(matchesRecord(`node.exe launch.ts --handoff ${record}`, record)).toBe(true)
			expect(matchesRecord(record, record)).toBe(true)
			expect(matchesRecord(`"node.exe" "--handoff" "${record}.extra.handoff.json"`, record)).toBe(
				false,
			)
			expect(matchesRecord(`"node.exe" "--handoff" "D:${record}"`, record)).toBe(false)
			expect(
				matchesRecord('"node.exe" "--handoff" "C:\\runs\\workXjsonl.handoff.json"', record),
			).toBe(false)
		})

		it('kills a launcher only when its command line names the run record', async (context) => {
			context.skip(
				process.platform !== 'win32',
				'the check reads a command line through WMI, which Windows alone has',
			)
			const other = join(WORKSPACE_ROOT, 'tmp', 'units', `other.jsonl${HANDOFF_SUFFIX}`)
			const mine = join(WORKSPACE_ROOT, 'tmp', 'units', `mine.jsonl${HANDOFF_SUFFIX}`)
			const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)', other], {
				stdio: 'ignore',
				windowsHide: true,
			})
			const closed = waitForEvent<[number | null]>(
				(listener) => {
					child.on('close', listener)
				},
				'the stand-in launcher closes',
				{ budget: 45_000 },
			)
			try {
				const pid = child.pid ?? 0
				await waitForCondition(
					'the stand-in launcher names its record',
					() => (readCommandLine(pid, POWERSHELL_MS) ?? '').includes(other),
					{ budget: 15_000 },
				)
				expect(killLauncher(pid, mine, POWERSHELL_MS)).toBe(false)
				expect(readRunning(pid)).toBe(true)
				expect(killLauncher(process.pid, mine, POWERSHELL_MS)).toBe(false)
				expect(readRunning(process.pid)).toBe(true)
				expect(killLauncher(pid, other, POWERSHELL_MS)).toBe(true)
				await closed
			} finally {
				child.kill()
				await closed.catch(() => undefined)
			}
		}, 60_000)

		it('exits 75 with the next step when Win32_Process Create refuses a working directory that does not exist', (context) => {
			context.skip(
				process.platform !== 'win32',
				'runDetach exits 69 before it reaches WMI on a host other than Windows',
			)
			const scratch = createScratch({ prefix: 'orkestrel-launch-create-' })
			try {
				const entry = scratch.write(
					'detach.mjs',
					`import { runDetach } from ${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, LAUNCH_SCRIPT)).href)}\nprocess.exitCode = await runDetach(JSON.parse(process.argv[2]), process.platform, Number(process.argv[3]))\n`,
				)
				const units = join(scratch.path, 'tmp', 'units')
				const handoff = {
					command: [process.execPath, '-v'],
					cwd: join(scratch.path, 'missing'),
					cap: 5,
					status: false,
					journal: join(units, 'create.jsonl'),
					errors: join(units, 'create.err'),
					variables: { PATH: process.env.PATH ?? '' },
				}
				const run = spawnSync(process.execPath, [entry, JSON.stringify(handoff), '30000'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				})
				expect(run.status).toBe(75)
				expect(run.stderr).toMatch(/ReturnValue \d+|PowerShell could not run/u)
				expect(run.stderr).toContain(
					'and rerun, or run the command attached and keep the session in its turn',
				)
				expect(scratch.names('tmp/units')).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('exits 75 with the next step when the confirmation wait ends, and kills the launcher it created', async (context) => {
			context.skip(
				process.platform !== 'win32',
				'runDetach exits 69 before it reaches WMI on a host other than Windows',
			)
			const scratch = createScratch({ prefix: 'orkestrel-launch-late-' })
			const units = join(scratch.path, 'tmp', 'units')
			try {
				const entry = scratch.write(
					'detach.mjs',
					`import { runDetach } from ${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, LAUNCH_SCRIPT)).href)}\nprocess.exitCode = await runDetach(JSON.parse(process.argv[2]), process.platform, Number(process.argv[3]))\n`,
				)
				const handoff = {
					command: [process.execPath, '-e', 'setTimeout(() => {}, 60000)'],
					cwd: scratch.path,
					cap: 60,
					status: false,
					journal: join(units, 'late.jsonl'),
					errors: join(units, 'late.err'),
					variables: { PATH: process.env.PATH ?? '' },
				}
				const run = spawnSync(process.execPath, [entry, JSON.stringify(handoff), '1'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				})
				expect(run.status).toBe(75)
				expect(run.stderr).toContain('within 1 ms; its tree was killed')
				expect(run.stderr).toContain(`late.jsonl.launcher.pid`)
				expect(run.stderr).toContain('then rerun')
				const launcher = Number(/the detached launcher (\d+)/u.exec(run.stderr)?.[1])
				await waitForCondition('the timed-out launcher ends', () => !readRunning(launcher), {
					budget: 15_000,
				})
				expect(existsSync(join(units, `late.jsonl${HANDOFF_SUFFIX}`))).toBe(false)
			} finally {
				for (const pid of ['late.jsonl.pid', 'late.jsonl.launcher.pid']
					.map((name) => readPid(join(units, name)))
					.filter((entry): entry is number => entry !== undefined && readRunning(entry))) {
					forceKillTree(pid)
				}
				await destroyScratch(scratch)
			}
		}, 60_000)

		it('reports the launcher refusal of a malformed record at once and removes the refusal file', async (context) => {
			context.skip(
				process.platform !== 'win32',
				'runDetach exits 69 before it reaches WMI on a host other than Windows',
			)
			const scratch = createScratch({ prefix: 'orkestrel-launch-refused-' })
			const units = join(scratch.path, 'tmp', 'units')
			try {
				const entry = scratch.write(
					'detach.mjs',
					`import { runDetach } from ${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, LAUNCH_SCRIPT)).href)}\nprocess.exitCode = await runDetach(JSON.parse(process.argv[2]), process.platform, Number(process.argv[3]))\n`,
				)
				const handoff = {
					command: [process.execPath, '-v'],
					cwd: scratch.path,
					cap: 0,
					status: false,
					journal: join(units, 'declined.jsonl'),
					errors: join(units, 'declined.err'),
					variables: { PATH: process.env.PATH ?? '' },
				}
				const run = spawnSync(process.execPath, [entry, JSON.stringify(handoff), '15000'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				})
				expect(run.status).toBe(75)
				expect(run.stderr).toContain('refused the handoff and ran nothing')
				expect(run.stderr).toContain('is not a handoff record')
				expect(scratch.names('tmp/units')).toEqual([])
			} finally {
				await destroyScratch(scratch)
			}
		}, 60_000)

		it('exits 75 and writes its refusal when the record cannot be deleted, and creates no journal', (context) => {
			context.skip(
				process.platform !== 'win32',
				'the deny-delete entries this case sets are Windows access-control entries',
			)
			const scratch = createScratch({ prefix: 'orkestrel-launch-undeletable-' })
			const held = scratch.ensure('held')
			const record = join(held, `x.jsonl${HANDOFF_SUFFIX}`)
			try {
				scratch.write(
					`held/x.jsonl${HANDOFF_SUFFIX}`,
					JSON.stringify({
						command: [process.execPath, '-v'],
						cwd: scratch.path,
						cap: 5,
						status: false,
						journal: join(held, 'x.jsonl'),
						errors: join(held, 'x.err'),
						variables: { PATH: 'lead' },
					}),
				)
				expect(
					spawnSync('icacls', [record, '/deny', '*S-1-1-0:(DE)'], { windowsHide: true }).status,
				).toBe(0)
				expect(
					spawnSync('icacls', [held, '/deny', '*S-1-1-0:(DC)'], { windowsHide: true }).status,
				).toBe(0)
				const run = runSkillScript(LAUNCH_SCRIPT, ['--handoff', record], { cwd: scratch.path })
				expect(run.status).toBe(75)
				expect(run.stderr).toContain('cannot be deleted')
				expect(scratch.has('held/x.jsonl')).toBe(false)
				expect(scratch.has(`held/x.jsonl${HANDOFF_SUFFIX}`)).toBe(true)
				expect(scratch.read(`held/x.jsonl${HANDOFF_SUFFIX}${REFUSED_SUFFIX}`)).toMatch(
					/cannot be deleted[^\n]*\n$/u,
				)
			} finally {
				spawnSync('icacls', [held, '/remove:d', '*S-1-1-0'], { windowsHide: true })
				spawnSync('icacls', [record, '/remove:d', '*S-1-1-0'], { windowsHide: true })
				scratch.destroy()
			}
		})

		it('detaches a run that outlives the caller tree with its cwd, PATH lead, and named variable, and records exit= when stopped through its pid file', async (context) => {
			context.skip(
				process.platform !== 'win32',
				'--detach exits 69 off Windows: WMI Win32_Process Create is the one detach procedure a platform page records',
			)
			const scratch = createScratch({ prefix: 'orkestrel-launch-detach-' })
			const teardown = createTeardown()
			teardown.add(() => destroyScratch(scratch))
			const sockets: Socket[] = []
			const observations: string[] = []
			const server = createServer((socket) => {
				sockets.push(socket)
				socket.setEncoding('utf8')
				socket.on('data', (chunk: string) => {
					observations.push(chunk)
				})
				socket.on('error', () => undefined)
			})
			teardown.add(
				() =>
					new Promise<void>((resolve) => {
						for (const socket of sockets) socket.destroy()
						server.close(() => resolve())
					}),
			)
			const work = scratch.ensure('work')
			const lead = scratch.ensure('lead')
			const units = join(work, 'tmp', 'units')
			teardown.add(async () => {
				for (const name of ['first', 'second']) {
					const launcher = readPid(join(units, `${name}.jsonl.launcher.pid`))
					if (launcher === undefined) continue
					if (readRunning(launcher)) forceKillTree(launcher)
					await waitForCondition(`the ${name} launcher ends`, () => !readRunning(launcher), {
						budget: 15_000,
					})
				}
			})
			try {
				await new Promise<void>((resolve) => {
					server.listen(0, '127.0.0.1', () => resolve())
				})
				const address = server.address()
				const port = typeof address === 'object' && address !== null ? address.port : 0
				const fixture = `const s=require('node:net').connect(${String(port)},'127.0.0.1',()=>s.write(JSON.stringify({marker:process.env.LAUNCH_MARKER??null,lead:(process.env.PATH??'').split(';')[0],cwd:process.cwd()})+'\\n'));s.on('data',()=>process.exit(0));s.on('error',()=>process.exit(3))`
				const parent = spawn(
					process.execPath,
					[
						'-e',
						"const c=require('node:child_process').spawn(process.execPath,process.argv.slice(1),{stdio:['ignore','inherit','inherit'],windowsHide:true});process.stdout.write(JSON.stringify({caller:c.pid})+'\\n')",
						join(WORKSPACE_ROOT, LAUNCH_SCRIPT),
						...['--journal', 'tmp/units/first.jsonl', '--errors', 'tmp/units/first.err'],
						...['--cap', '60', '--detach', '--env', 'LAUNCH_MARKER'],
						...['--', process.execPath, '-e', fixture],
					],
					{
						cwd: work,
						env: buildTestEnvironment({
							ORKESTREL_LANE: '',
							LAUNCH_MARKER: 'seen',
							PATH: `${lead};${process.env.PATH ?? ''}`,
						}),
						stdio: ['ignore', 'pipe', 'pipe'],
						windowsHide: true,
					},
				)
				const output: string[] = []
				for (const stream of [parent.stdout, parent.stderr]) {
					stream.setEncoding('utf8')
					stream.on('data', (chunk: string) => {
						output.push(chunk)
					})
				}
				const closed = waitForEvent<[number | null]>(
					(listener) => {
						parent.on('close', listener)
					},
					'the parent of the caller closes',
					{ budget: 60_000 },
				)
				await waitForCondition(
					'the caller prints its spawn line',
					() => output.join('').includes('"launcher"'),
					{ budget: 45_000 },
				)
				forceKillTree(parent.pid ?? 0)
				await closed
				const lines = output
					.join('')
					.split(/\r\n|\n/u)
					.filter((line) => line.startsWith('{'))
					.map((line) => parseJSON(line))
				const callerLine = lines.find((line) => isRecord(line) && 'caller' in line)
				const spawned = lines.find((line) => isRecord(line) && 'launcher' in line)
				const caller = isRecord(callerLine) ? callerLine.caller : undefined
				const launcher = isRecord(spawned) ? spawned.launcher : undefined
				const command = isRecord(spawned) ? spawned.pid : undefined
				expect(typeof caller).toBe('number')
				expect(typeof launcher).toBe('number')
				expect(typeof command).toBe('number')
				if (typeof launcher !== 'number') throw new Error('launch.ts printed no launcher pid')
				expect(spawned).toEqual({
					launcher,
					pid: command,
					journal: join(units, 'first.jsonl'),
					errors: join(units, 'first.err'),
				})
				expect(readPid(join(units, 'first.jsonl.launcher.pid'))).toBe(launcher)
				expect(readRunning(launcher)).toBe(true)
				const query = spawnSync(
					'powershell.exe',
					[
						'-NoProfile',
						'-NonInteractive',
						'-Command',
						`(Get-CimInstance Win32_Process -Filter 'ProcessId=${String(launcher)}').ParentProcessId`,
					],
					{ encoding: 'utf8', windowsHide: true },
				)
				expect(query.status).toBe(0)
				const launcherParent = Number(query.stdout.trim())
				expect(launcherParent).toBeGreaterThan(0)
				expect(launcherParent).not.toBe(caller)
				expect(launcherParent).not.toBe(parent.pid)
				await waitForCondition(
					'the detached command reports what it sees',
					() => observations.join('').includes('\n'),
					{ budget: 30_000 },
				)
				expect(parseJSON(observations.join('').trim())).toEqual({ marker: 'seen', lead, cwd: work })
				for (const socket of sockets) socket.write('go')
				await waitForCondition(
					'the detached launcher records exit=0',
					() =>
						/\nexit=0 signal=none capped=false duration_ms=\d+\n$/u.test(
							scratch.read('work/tmp/units/first.err') ?? '',
						),
					{ budget: 30_000 },
				)
				expect(existsSync(join(units, `first.jsonl${HANDOFF_SUFFIX}`))).toBe(false)
				const summary = parseJSON(scratch.read('work/tmp/units/first.jsonl.summary.json') ?? '')
				expect(isRecord(summary) ? summary.exit : undefined).toBe(0)
				const second = runSkillScript(
					LAUNCH_SCRIPT,
					[
						...['--journal', 'tmp/units/second.jsonl', '--errors', 'tmp/units/second.err'],
						...[
							'--cap',
							'60',
							'--detach',
							'--',
							process.execPath,
							'-e',
							'setTimeout(() => {}, 60000)',
						],
					],
					{ cwd: work, env: { ORKESTREL_LANE: '' } },
				)
				expect(second.status).toBe(0)
				const stopped = readPid(join(units, 'second.jsonl.pid'))
				expect(typeof stopped).toBe('number')
				if (stopped === undefined) throw new Error('The second run wrote no pid file')
				expect(second.json?.pid).toBe(stopped)
				forceKillTree(stopped)
				await waitForCondition(
					'the second launcher records exit=',
					() =>
						/\nexit=\S+ signal=\S+ capped=false duration_ms=\d+\n$/u.test(
							scratch.read('work/tmp/units/second.err') ?? '',
						),
					{ budget: 30_000 },
				)
			} finally {
				await teardown.destroy()
			}
		}, 120_000)
	})

	it('streams watch milestones to stderr on --watch with custom --errors and refuses --watch paired with --detach', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-watch-' })
		try {
			scratch.write('stream.cjs', "console.log('first line'); console.log('second line')\n")
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/watched.jsonl',
					'--errors',
					'tmp/units/custom-name.log',
					'--cap',
					'30',
					'--watch',
					'text',
					'--',
					process.execPath,
					'stream.cjs',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.stderr).toContain('first line')
			expect(run.stderr).toContain('second line')
			expect(run.stderr).toContain('process exit=0')
			const refused = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/detached.jsonl',
					'--errors',
					'tmp/units/detached.err',
					'--cap',
					'30',
					'--watch',
					'text',
					'--detach',
					'--',
					process.execPath,
					'-e',
					'0',
				],
				{ cwd: scratch.path },
			)
			expect(refused.status).toBe(64)
			expect(refused.stderr).toContain('--watch')
		} finally {
			scratch.destroy()
		}
	})

	it('streams the milestones of a Gemini journal under --watch gemini and names every mode in the refusal of another', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-watch-gemini-' })
		try {
			scratch.write(
				'stream.cjs',
				[
					{ event: 'init', conversation_id: 'conversation-1', init: { model: 'm', tools: ['t'] } },
					{ event: 'result', result: { status: 'SUCCESS', response: 'done' } },
				]
					.map((event) => `console.log(${JSON.stringify(JSON.stringify(event))})\n`)
					.join(''),
			)
			const files = ['--journal', 'tmp/gemini/unit.jsonl', '--errors', 'tmp/gemini/unit.err']
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[...files, '--cap', '30', '--watch', 'gemini', '--', process.execPath, 'stream.cjs'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.stderr).toContain('init session=conversation-1 model=m tools=1')
			expect(run.stderr).toContain('result=SUCCESS turns=0 tools=0')
			const refused = runSkillScript(
				LAUNCH_SCRIPT,
				[...files, '--cap', '30', '--watch', 'agy', '--', process.execPath, 'stream.cjs'],
				{ cwd: scratch.path },
			)
			expect(refused.status).toBe(64)
			expect(refused.stderr).toContain(
				'launch: --watch takes one of claude, cursor, codex, gemini, text, not "agy"',
			)
		} finally {
			scratch.destroy()
		}
	})

	it('streams attached child stderr lines live to stderr while writing raw bytes to --errors and keeping stdout JSON-only', () => {
		const scratch = createScratch({ prefix: 'orkestrel-launch-stderr-mirror-' })
		try {
			scratch.write(
				'noisy.cjs',
				"process.stdout.write('stdout-line\\n'); process.stderr.write('\\u001b[33mstderr-alpha\\u001b[0m\\nstderr-beta\\n')\n",
			)
			const run = runSkillScript(
				LAUNCH_SCRIPT,
				[
					'--journal',
					'tmp/units/mirror.jsonl',
					'--errors',
					'tmp/units/mirror.err',
					'--cap',
					'30',
					'--',
					process.execPath,
					'noisy.cjs',
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.stderr).toContain('stderr-alpha')
			expect(run.stderr).toContain('stderr-beta')
			const stdoutLines = run.stdout
				.trim()
				.split(/\r\n|\n/u)
				.map((line) => JSON.parse(line))
			expect(stdoutLines).toHaveLength(2)
			expect(stdoutLines[1]).toMatchObject({ exit: 0, capped: false })
			const errorsText = scratch.read('tmp/units/mirror.err')
			expect(errorsText).toContain('\u001b[33mstderr-alpha\u001b[0m\nstderr-beta\n')
			expect(errorsText).toMatch(/exit=0 signal=none capped=false duration_ms=\d+/u)
		} finally {
			scratch.destroy()
		}
	})

	describe('board alerts and child environment propagation', () => {
		it('propagates ORKESTREL_SESSION, ORKESTREL_ROLE, and ORKESTREL_SUBAGENT into spawned children', () => {
			const built = buildChildEnvironment({
				PATH: 'x',
				orkestrel_session: 'sess-alpha',
				orkestrel_role: 'builder',
			})
			expect(built[SESSION_VARIABLE]).toBe('sess-alpha')
			expect(built[ROLE_VARIABLE]).toBe('builder')
			expect(built[SUBAGENT_VARIABLE]).toBe('1')
			const scratch = createScratch({ prefix: 'orkestrel-launch-env-' })
			try {
				scratch.write(
					'env.cjs',
					'process.stdout.write(JSON.stringify({session:process.env.ORKESTREL_SESSION??null,role:process.env.ORKESTREL_ROLE??null,subagent:process.env.ORKESTREL_SUBAGENT??null}))\n',
				)
				const run = runSkillScript(
					LAUNCH_SCRIPT,
					[
						'--journal',
						'tmp/units/env.jsonl',
						'--errors',
						'tmp/units/env.err',
						'--cap',
						'30',
						'--',
						process.execPath,
						'env.cjs',
					],
					{
						cwd: scratch.path,
						env: {
							ORKESTREL_BOARD_ROOT: join(scratch.path, 'absent-board'),
							ORKESTREL_SESSION: 'sess-live',
							ORKESTREL_ROLE: 'verifier',
						},
					},
				)
				expect(run.status).toBe(0)
				expect(parseJSON(scratch.read('tmp/units/env.jsonl') ?? '')).toEqual({
					session: 'sess-live',
					role: 'verifier',
					subagent: '1',
				})
			} finally {
				scratch.destroy()
			}
		})

		it('refuses with exit 75 on a matching board stop before spawning and prints active alerts pre-run and post-run', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-board-' })
			try {
				const boardRoot = join(scratch.path, 'board')
				const messagesDir = join(boardRoot, 'messages')
				mkdirSync(messagesDir, { recursive: true })
				const now = Date.now()
				writeFileSync(
					join(messagesDir, '000000000001.json'),
					JSON.stringify({
						protocol: BOARD_PROTOCOL,
						sender: 'coord',
						host: hostname(),
						platform: process.platform,
						cwd: scratch.path,
						posted: now - 1000,
						expiry: now + 60_000,
						priority: 'critical',
						category: 'directive',
						text: 'keep runs scoped',
						targets: [{ checkout: scratch.path }],
					}),
				)
				writeFileSync(
					join(messagesDir, '000000000002.json'),
					JSON.stringify({
						protocol: BOARD_PROTOCOL,
						sender: 'peer',
						host: hostname(),
						platform: process.platform,
						cwd: scratch.path,
						posted: now - 500,
						expiry: now + 60_000,
						priority: 'active',
						category: 'handoff',
						text: 'ready for review',
						targets: [{ session: 'launch-sess' }],
					}),
				)
				scratch.write('ok.cjs', "process.stdout.write('ran\\n')\n")
				const allowed = runSkillScript(
					LAUNCH_SCRIPT,
					[
						'--journal',
						'tmp/units/ok.jsonl',
						'--errors',
						'tmp/units/ok.err',
						'--cap',
						'30',
						'--',
						process.execPath,
						'ok.cjs',
					],
					{
						cwd: scratch.path,
						env: { ORKESTREL_BOARD_ROOT: boardRoot, ORKESTREL_SESSION: 'launch-sess' },
					},
				)
				expect(allowed.status).toBe(0)
				expect(scratch.read('tmp/units/ok.jsonl')).toBe('ran\n')
				const alertLines = allowed.stderr
					.split(/\r\n|\n/u)
					.filter((line) => line.startsWith('launch: alert '))
				expect(alertLines.filter((line) => line.includes('sequence=1'))).toHaveLength(2)
				expect(alertLines.filter((line) => line.includes('sequence=2'))).toHaveLength(2)

				writeFileSync(
					join(messagesDir, '000000000003.json'),
					JSON.stringify({
						protocol: BOARD_PROTOCOL,
						sender: 'coord',
						host: hostname(),
						platform: process.platform,
						cwd: scratch.path,
						posted: now - 100,
						expiry: now + 60_000,
						priority: 'critical',
						category: 'stop',
						text: 'stop launches immediately',
						targets: [{ session: 'launch-sess' }],
					}),
				)
				expect(
					readBoardAlerts(boardRoot, { session: 'launch-sess', cwd: scratch.path }, now).stop
						?.sequence,
				).toBe(3)
				const blocked = runSkillScript(
					LAUNCH_SCRIPT,
					[
						'--journal',
						'tmp/units/blocked.jsonl',
						'--errors',
						'tmp/units/blocked.err',
						'--cap',
						'30',
						'--',
						process.execPath,
						'ok.cjs',
					],
					{
						cwd: scratch.path,
						env: { ORKESTREL_BOARD_ROOT: boardRoot, ORKESTREL_SESSION: 'launch-sess' },
					},
				)
				expect(blocked.status).toBe(75)
				expect(blocked.stderr).toContain('launch: refused by active board stop sequence=3')
				expect(scratch.has('tmp/units/blocked.jsonl')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the Claude auth mode', () => {
		it('guards auth modes, secret names, claude binaries, and positive budget flags', () => {
			expect(CLAUDE_AUTH_MODES).toEqual(['subscription', 'api'])
			expect(CLAUDE_SECRET_VARIABLES).toEqual([
				ANTHROPIC_API_KEY_VARIABLE,
				ORKESTREL_ANTHROPIC_API_KEY_VARIABLE,
			])
			expect(isClaudeAuthMode('subscription')).toBe(true)
			expect(isClaudeAuthMode('api')).toBe(true)
			expect(isClaudeAuthMode('both')).toBe(false)
			expect(isClaudeAuthMode(undefined)).toBe(false)
			expect(isClaudeSecretVariable('ANTHROPIC_API_KEY')).toBe(true)
			expect(isClaudeSecretVariable('anthropic_api_key')).toBe(true)
			expect(isClaudeSecretVariable('ORKESTREL_ANTHROPIC_API_KEY')).toBe(true)
			expect(isClaudeSecretVariable('orkestrel_anthropic_api_key')).toBe(true)
			expect(isClaudeSecretVariable('PATH')).toBe(false)
			expect(isClaudeCommand('claude')).toBe(true)
			expect(isClaudeCommand('Claude.EXE')).toBe(true)
			expect(isClaudeCommand('C:\\tools\\claude.cmd')).toBe(true)
			expect(isClaudeCommand('/usr/local/bin/claude')).toBe(true)
			expect(isClaudeCommand(process.execPath)).toBe(false)
			expect(parsePositiveBudget('0.25')).toBe(0.25)
			expect(parsePositiveBudget('0')).toBeUndefined()
			expect(parsePositiveBudget('-1')).toBeUndefined()
			expect(parsePositiveBudget('Infinity')).toBeUndefined()
			expect(parsePositiveBudget('abc')).toBeUndefined()
			expect(parsePositiveBudget('')).toBeUndefined()
			expect(hasMaxBudgetUsd(['--max-budget-usd', '0.25'])).toBe(true)
			expect(hasMaxBudgetUsd(['--max-budget-usd=1.5'])).toBe(true)
			expect(hasMaxBudgetUsd(['-p', 'hi'])).toBe(false)
			expect(hasMaxBudgetUsd(['--max-budget-usd', '0'])).toBe(false)
			expect(hasMaxBudgetUsd(['--max-budget-usd=-1'])).toBe(false)
			expect(hasMaxBudgetUsd(['--max-budget-usd', '0.25', '--max-budget-usd', '0'])).toBe(false)
			expect(hasMaxBudgetUsd(['--', '--max-budget-usd', '0.25'])).toBe(false)
			expect(
				stripEnvVariables(
					{
						PATH: 'x',
						anthropic_api_key: 'a',
						ORKESTREL_ANTHROPIC_API_KEY: 'b',
						KEEP: '1',
					},
					CLAUDE_SECRET_VARIABLES,
				),
			).toEqual({ PATH: 'x', KEEP: '1' })
		})

		it('builds in-memory environments for subscription and api modes and drops secret variables from collectVariables', () => {
			expect(
				applyClaudeAuthEnvironment(
					{
						PATH: 'x',
						anthropic_api_key: 'stale',
						orkestrel_anthropic_api_key: 'secret-val',
					},
					'subscription',
				),
			).toEqual({ ok: true, env: { PATH: 'x' } })
			expect(
				applyClaudeAuthEnvironment(
					{
						PATH: 'x',
						anthropic_api_key: 'old-key',
						orkestrel_anthropic_api_key: 'fresh-api-key',
					},
					'api',
				),
			).toEqual({ ok: true, env: { PATH: 'x', ANTHROPIC_API_KEY: 'fresh-api-key' } })
			const missing = applyClaudeAuthEnvironment({ PATH: 'x', ANTHROPIC_API_KEY: 'ambient' }, 'api')
			expect(missing.ok).toBe(false)
			expect(JSON.stringify(missing)).not.toContain('ambient')
			expect(applyClaudeAuthEnvironment({ ORKESTREL_ANTHROPIC_API_KEY: '   ' }, 'api').ok).toBe(
				false,
			)
			expect(
				collectVariables(['KEEP', 'ANTHROPIC_API_KEY', 'orkestrel_anthropic_api_key'], {
					PATH: 'lead',
					KEEP: 'kept',
					ANTHROPIC_API_KEY: 'k1',
					orkestrel_anthropic_api_key: 'k2',
				}),
			).toEqual({ PATH: 'lead', KEEP: 'kept' })
		})

		it('validates optional claudeAuth and refuses secret variables in handoff records', () => {
			const base = {
				command: [process.execPath, '-v'],
				cwd: WORKSPACE_ROOT,
				cap: 5,
				status: false,
				journal: join(WORKSPACE_ROOT, 'tmp', 'units', 'auth-guard.jsonl'),
				errors: join(WORKSPACE_ROOT, 'tmp', 'units', 'auth-guard.err'),
				variables: { PATH: 'lead' },
			}
			const validSub = { ...base, claudeAuth: 'subscription' }
			const validApi = {
				...base,
				command: ['C:\\tools\\claude.exe', '-p', 'hi', '--max-budget-usd', '0.25'],
				claudeAuth: 'api',
			}
			expect(isHandoff(validSub)).toBe(true)
			expect(parseHandoff(JSON.stringify(validSub))).toEqual(validSub)
			expect(isHandoff(validApi)).toBe(true)
			expect(parseHandoff(JSON.stringify(validApi))).toEqual(validApi)
			for (const refused of [
				{ ...base, claudeAuth: 'bogus' },
				{ ...base, claudeAuth: undefined },
				{ ...base, claudeAuth: 'api' },
				{ ...base, command: ['claude', '-p', 'hi'], claudeAuth: 'api' },
				{ ...base, command: ['claude', '-p', 'hi', '--max-budget-usd', '0'], claudeAuth: 'api' },
				{ ...base, variables: { PATH: 'lead', ANTHROPIC_API_KEY: 'secret' } },
				{ ...base, variables: { PATH: 'lead', orkestrel_anthropic_api_key: 'secret' } },
			]) {
				expect(isHandoff(refused)).toBe(false)
			}
		})

		it('strips ANTHROPIC_API_KEY and ORKESTREL_ANTHROPIC_API_KEY in default and explicit subscription runs', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-sub-strip-' })
			try {
				scratch.write(
					'env-check.cjs',
					'process.stdout.write(JSON.stringify({anthropic:process.env.ANTHROPIC_API_KEY??null,ork:process.env.ORKESTREL_ANTHROPIC_API_KEY??null}))\n',
				)
				for (const flag of [[], ['--claude-auth', 'subscription']]) {
					const run = runSkillScript(
						LAUNCH_SCRIPT,
						[
							'--journal',
							'tmp/units/sub.jsonl',
							'--errors',
							'tmp/units/sub.err',
							'--cap',
							'30',
							...flag,
							'--',
							process.execPath,
							'env-check.cjs',
						],
						{
							cwd: scratch.path,
							env: {
								ORKESTREL_BOARD_ROOT: join(scratch.path, 'absent-board'),
								ANTHROPIC_API_KEY: 'ambient-secret',
								ORKESTREL_ANTHROPIC_API_KEY: 'ork-secret',
							},
						},
					)
					expect(run.status).toBe(0)
					expect(parseJSON(scratch.read('tmp/units/sub.jsonl') ?? '')).toEqual({
						anthropic: null,
						ork: null,
					})
				}
			} finally {
				scratch.destroy()
			}
		})

		it('maps ORKESTREL_ANTHROPIC_API_KEY to ANTHROPIC_API_KEY in memory under --claude-auth api and leaks no secret', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-api-mode-' })
			try {
				const claudeExe = createClaudeExecutable(scratch)
				const childScript = scratch.write(
					'claude-child.cjs',
					'process.stdout.write(JSON.stringify({anthropic:process.env.ANTHROPIC_API_KEY??null,ork:process.env.ORKESTREL_ANTHROPIC_API_KEY??null,args:process.argv.slice(2)}))\n',
				)
				const sentinel = 'sk-ant-test-inmemory-only-token'
				const run = runSkillScript(
					LAUNCH_SCRIPT,
					[
						'--journal',
						'tmp/units/api.jsonl',
						'--errors',
						'tmp/units/api.err',
						'--cap',
						'30',
						'--claude-auth',
						'api',
						'--',
						claudeExe,
						childScript,
						'--max-budget-usd',
						'0.25',
					],
					{
						cwd: scratch.path,
						env: {
							ORKESTREL_BOARD_ROOT: join(scratch.path, 'absent-board'),
							ANTHROPIC_API_KEY: 'stale-ambient-value',
							ORKESTREL_ANTHROPIC_API_KEY: sentinel,
						},
					},
				)
				expect(run.status).toBe(0)
				expect(parseJSON(scratch.read('tmp/units/api.jsonl') ?? '')).toEqual({
					anthropic: sentinel,
					ork: null,
					args: ['--max-budget-usd', '0.25'],
				})
				expect(run.stdout).not.toContain(sentinel)
				expect(run.stderr).not.toContain(sentinel)
				expect(scratch.read('tmp/units/api.err')).not.toContain(sentinel)
			} finally {
				scratch.destroy()
			}
		})

		it.each([
			[
				'invalid --claude-auth mode',
				[
					'--journal',
					'j',
					'--errors',
					'e',
					'--cap',
					'5',
					'--claude-auth',
					'bogus',
					'--',
					process.execPath,
					'-v',
				],
				'--claude-auth takes one of subscription, api',
			],
			[
				'--claude-auth api with a non-claude executable',
				[
					'--journal',
					'j',
					'--errors',
					'e',
					'--cap',
					'5',
					'--claude-auth',
					'api',
					'--',
					process.execPath,
					'--max-budget-usd',
					'0.25',
				],
				'--claude-auth api requires a claude command',
			],
			[
				'--claude-auth api without --max-budget-usd',
				[
					'--journal',
					'j',
					'--errors',
					'e',
					'--cap',
					'5',
					'--claude-auth',
					'api',
					'--',
					'claude',
					'-p',
					'hi',
				],
				'--claude-auth api requires a positive --max-budget-usd',
			],
			[
				'--claude-auth api with zero --max-budget-usd',
				[
					'--journal',
					'j',
					'--errors',
					'e',
					'--cap',
					'5',
					'--claude-auth',
					'api',
					'--',
					'claude',
					'--max-budget-usd=0',
				],
				'--claude-auth api requires a positive --max-budget-usd',
			],
			[
				'attached --claude-auth api without ORKESTREL_ANTHROPIC_API_KEY',
				[
					'--journal',
					'j',
					'--errors',
					'e',
					'--cap',
					'5',
					'--claude-auth',
					'api',
					'--',
					'claude',
					'--max-budget-usd',
					'0.25',
				],
				'--claude-auth api requires ORKESTREL_ANTHROPIC_API_KEY',
			],
			[
				'--detach --env naming ANTHROPIC_API_KEY',
				[
					'--journal',
					'j',
					'--errors',
					'e',
					'--cap',
					'5',
					'--detach',
					'--env',
					'ANTHROPIC_API_KEY',
					'--',
					process.execPath,
					'-v',
				],
				'--env refuses secret variables',
			],
			[
				'--detach --env naming orkestrel_anthropic_api_key',
				[
					'--journal',
					'j',
					'--errors',
					'e',
					'--cap',
					'5',
					'--detach',
					'--env',
					'orkestrel_anthropic_api_key',
					'--',
					process.execPath,
					'-v',
				],
				'--env refuses secret variables',
			],
			[
				'--handoff beside --claude-auth',
				['--handoff', `j${HANDOFF_SUFFIX}`, '--claude-auth', 'subscription'],
				'--handoff takes no other flag and no `--`, not --claude-auth',
			],
		])('exits 64 and creates nothing for %s', (_name, args, text) => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-auth-usage-' })
			try {
				const run = runSkillScript(LAUNCH_SCRIPT, args, {
					cwd: scratch.path,
					env: {
						ORKESTREL_LANE: '',
						ANTHROPIC_API_KEY: 'ambient-key',
						ORKESTREL_ANTHROPIC_API_KEY: '',
					},
				})
				expect(run.status).toBe(64)
				expect(run.stderr).toContain(text)
				expect(run.stderr).toContain('usage: launch.ts')
				expect(run.stdout).toBe('')
				expect(scratch.names('')).toEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('reads ORKESTREL_ANTHROPIC_API_KEY from the launcher environment for api handoff records and refuses when missing or when records carry secrets', () => {
			const scratch = createScratch({ prefix: 'orkestrel-launch-auth-handoff-' })
			try {
				const claudeExe = createClaudeExecutable(scratch)
				const childScript = scratch.write(
					'handoff-child.cjs',
					'process.stdout.write(JSON.stringify({anthropic:process.env.ANTHROPIC_API_KEY??null,ork:process.env.ORKESTREL_ANTHROPIC_API_KEY??null}))\n',
				)
				const okRecord = join(scratch.path, 'tmp', 'units', `api-ok.jsonl${HANDOFF_SUFFIX}`)
				scratch.write(
					`tmp/units/api-ok.jsonl${HANDOFF_SUFFIX}`,
					JSON.stringify({
						command: [claudeExe, childScript, '--max-budget-usd=0.25'],
						cwd: scratch.path,
						cap: 30,
						status: false,
						journal: join(scratch.path, 'tmp', 'units', 'api-ok.jsonl'),
						errors: join(scratch.path, 'tmp', 'units', 'api-ok.err'),
						variables: { PATH: process.env.PATH ?? '' },
						claudeAuth: 'api',
					}),
				)
				const sentinel = 'sk-ant-handoff-registry-secret'
				const okRun = runSkillScript(LAUNCH_SCRIPT, ['--handoff', okRecord], {
					cwd: scratch.path,
					env: {
						ORKESTREL_BOARD_ROOT: join(scratch.path, 'absent-board'),
						ORKESTREL_ANTHROPIC_API_KEY: sentinel,
					},
				})
				expect(okRun.status).toBe(0)
				expect(parseJSON(scratch.read('tmp/units/api-ok.jsonl') ?? '')).toEqual({
					anthropic: sentinel,
					ork: null,
				})
				expect(okRun.stdout).not.toContain(sentinel)
				expect(scratch.read('tmp/units/api-ok.err')).not.toContain(sentinel)

				const missingRecord = join(
					scratch.path,
					'tmp',
					'units',
					`api-missing.jsonl${HANDOFF_SUFFIX}`,
				)
				scratch.write(
					`tmp/units/api-missing.jsonl${HANDOFF_SUFFIX}`,
					JSON.stringify({
						command: [claudeExe, childScript, '--max-budget-usd', '0.25'],
						cwd: scratch.path,
						cap: 30,
						status: false,
						journal: join(scratch.path, 'tmp', 'units', 'api-missing.jsonl'),
						errors: join(scratch.path, 'tmp', 'units', 'api-missing.err'),
						variables: { PATH: process.env.PATH ?? '' },
						claudeAuth: 'api',
					}),
				)
				const missingRun = runSkillScript(LAUNCH_SCRIPT, ['--handoff', missingRecord], {
					cwd: scratch.path,
					env: { ORKESTREL_ANTHROPIC_API_KEY: '' },
				})
				expect(missingRun.status).toBe(75)
				expect(missingRun.stderr).toContain('ORKESTREL_ANTHROPIC_API_KEY')
				expect(
					scratch.read(`tmp/units/api-missing.jsonl${HANDOFF_SUFFIX}${REFUSED_SUFFIX}`),
				).toContain('ORKESTREL_ANTHROPIC_API_KEY')
				expect(scratch.has('tmp/units/api-missing.jsonl')).toBe(false)

				const leakRecord = join(scratch.path, 'tmp', 'units', `api-leak.jsonl${HANDOFF_SUFFIX}`)
				scratch.write(
					`tmp/units/api-leak.jsonl${HANDOFF_SUFFIX}`,
					JSON.stringify({
						command: [claudeExe, childScript, '--max-budget-usd', '0.25'],
						cwd: scratch.path,
						cap: 30,
						status: false,
						journal: join(scratch.path, 'tmp', 'units', 'api-leak.jsonl'),
						errors: join(scratch.path, 'tmp', 'units', 'api-leak.err'),
						variables: { PATH: process.env.PATH ?? '', ANTHROPIC_API_KEY: 'forbidden' },
						claudeAuth: 'api',
					}),
				)
				const leakRun = runSkillScript(LAUNCH_SCRIPT, ['--handoff', leakRecord], {
					cwd: scratch.path,
				})
				expect(leakRun.status).toBe(75)
				expect(leakRun.stderr).toContain('is not a handoff record')
				expect(scratch.has('tmp/units/api-leak.jsonl')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(LAUNCH_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
