import type { ReusedReceipt } from '../../../../../.agents/skills/orkestrel-publish/scripts/steps.ts'
import { spawn, spawnSync } from 'node:child_process'
import {
	chmodSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} from 'node:fs'
import { basename, delimiter, dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { attempt, isArray, isRecord, isString } from '@orkestrel/contract'
import { createRecorder, waitForCondition, waitForEvent } from '@orkestrel/test'
import { createScratch } from '@orkestrel/test/server'
import {
	commitFiles,
	createRepository,
	runSkillScript,
	trackFiles,
	WORKSPACE_ROOT,
	runFlagRefusals,
} from '../../../../setupServer.js'
import {
	OPTIONS,
	parseArguments,
	buildEnvironment,
	buildPlan,
	CHAIN,
	collectNative,
	deriveSegments,
	extractReusedFromReport,
	formatOmission,
	formatReusedLine,
	formatReusedSummary,
	formatSegment,
	matchesReceiptStep,
	mergeEnv,
	OPENERS,
	parseJSON,
	parseOmission,
	parseSegment,
	quote,
	readCiOmissions,
	readEntry,
	readNpmVersion,
	readDerivation,
	readHolders,
	readOmissionProblems,
	readOmissions,
	readReusedReceipts,
	readUsageProblem,
	RECEIPT,
	RESERVED,
	resolveNpm,
	selectSegments,
	STEP_NAME,
	writeJournal,
	writeResult,
	writeReused,
} from '../../../../../.agents/skills/orkestrel-publish/scripts/steps.ts'

describe('steps.ts', () => {
	const script = '.agents/skills/orkestrel-publish/scripts/steps.ts'
	// A step that runs npm stays hermetic: no audit, no funding notice, no update check.
	const env = {
		npm_config_audit: 'false',
		npm_config_fund: 'false',
		npm_config_update_notifier: 'false',
	}

	it('derives exactly the seven steps of this manifest in script order', () => {
		const derivation = readDerivation(WORKSPACE_ROOT)
		expect(derivation.problems).toStrictEqual([])
		expect(derivation.segments).toStrictEqual([
			{ name: 'format-check', args: ['run', 'format:check'] },
			{ name: 'lint-check', args: ['run', 'lint:check'] },
			{ name: 'check', args: ['run', 'check'] },
			{ name: 'build', args: ['run', 'build'] },
			{ name: 'test', args: ['test'] },
			{ name: 'test-templates', args: ['run', 'test:templates'] },
			{
				name: 'test-distribution',
				args: ['run', 'test:distribution', '--', '--mode', 'release'],
			},
		])
	})

	it('prints this manifest as ci, clean, and its seven steps through --dry-run --json', () => {
		const run = runSkillScript(script, [
			'--journal',
			'tmp/units/sp-steps/none',
			'--dry-run',
			'--json',
			'--no-ci',
		])
		expect(run.status).toBe(0)
		const value = parseJSON(run.stdout)
		expect(value).toMatchObject({ omitted: [{ name: 'ci', reason: '--no-ci' }] })
		expect(run.stdout.match(/"name":"[^"]+","command"/gu)).toStrictEqual(
			[
				'clean',
				'format-check',
				'lint-check',
				'check',
				'build',
				'test',
				'test-templates',
				'test-distribution',
			].map((name) => `"name":"${name}","command"`),
		)
	})

	it('names a step with the pattern the sibling chain script declares', () => {
		expect(readFileSync(CHAIN, 'utf8')).toContain(`/${STEP_NAME.source}/u`)
		expect(basename(CHAIN)).toBe('chain.ts')
	})

	it('reads the admitted language of a segment and refuses its neighbours', () => {
		expect(parseSegment('npm test')).toStrictEqual({ name: 'test', args: ['test'] })
		expect(parseSegment('  npm \t run  a:b  ')).toStrictEqual({ name: 'a-b', args: ['run', 'a:b'] })
		expect(parseSegment('npm run a:b -- --mode release')).toStrictEqual({
			name: 'a-b',
			args: ['run', 'a:b', '--', '--mode', 'release'],
		})
		expect(parseSegment('npm run a -- --mode=release')?.args).toContain('--mode=release')
		for (const refused of [
			'',
			'   ',
			'npm',
			'npm run',
			'npm install',
			'npm test -- x',
			'npm test x',
			'npm run a b',
			'npm run a --',
			'npm run -- a',
			'npm run --silent a',
			'npx vitest run',
			'node x',
			'FOO=1 npm test',
			'npm run a; npm run b',
			'npm run a || npm run b',
			'npm run a | cat',
			'npm run a > out.txt',
			'npm run a -- < in.txt',
			'npm run a &',
			'npm run "a"',
			"npm run 'a'",
			'npm run a -- `b`',
			'npm run a -- $HOME',
			'npm run a -- %PATH%',
			'npm run a -- ^b',
			'npm run a -- (b)',
			'npm run a -- b\nrm c',
			'npm run a\r\nnpm run b',
		]) {
			expect({ refused, segment: parseSegment(refused) }).toStrictEqual({
				refused,
				segment: undefined,
			})
		}
	})

	it('names every refused segment, repeat, and unnameable script in one derivation', () => {
		const derivation = deriveSegments(
			'npm test && node x && npm run a; b && npm test && npm run _x',
		)
		expect(derivation.segments).toStrictEqual([])
		expect(derivation.problems.join('\n')).toContain('"node x"')
		expect(derivation.problems.join('\n')).toContain('"npm run a; b"')
		expect(derivation.problems.join('\n')).toContain('the step name "test" repeats')
		expect(derivation.problems.join('\n')).toContain('the step name "_x"')
		expect(derivation.problems).toHaveLength(4)
		expect(deriveSegments('npm run :x').problems.join('\n')).toContain('the step name "-x"')
		expect(deriveSegments('npm test &&').problems.join('\n')).toContain('segment ""')
		expect(deriveSegments('').problems.join('\n')).toContain('segment ""')
	})

	it('refuses a repeat by its step name, across argument forms, separators, and case', () => {
		for (const repeated of [
			'npm run a -- x && npm run a -- y',
			'npm run a:b && npm run a-b',
			'npm run Build && npm run build',
			'npm run clean',
			'npm run ci',
			'npm run omitted',
		]) {
			const derivation = deriveSegments(repeated)
			expect({ repeated, problems: derivation.problems.length }).toStrictEqual({
				repeated,
				problems: 1,
			})
			expect(derivation.problems.join('\n')).toContain('repeats or is reserved')
		}
	})

	it.for([
		['npm test ; npm run two', 'npm test ; npm run two'],
		['npm test || npm run two', 'npm test || npm run two'],
		['npm run "two"', 'npm run \\"two\\"'],
		['node x', 'node x'],
	])('exits 65 on the segment %j, names it, and writes nothing', ([segment, named]) => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-refuse-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({ scripts: { prepublishOnly: `npm run one && ${segment}` } }),
			)
			const run = runSkillScript(script, ['--journal', 'j'], { cwd: scratch.path })
			expect(run.status).toBe(65)
			expect(run.stderr).toContain(named)
			expect(run.stderr).toContain('no complete step list')
			expect(scratch.has('j')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('exits 65 on a missing manifest, a missing script, and a manifest that is not JSON', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-manifest-' })
		try {
			const cwd = { cwd: scratch.path }
			const absent = runSkillScript(script, ['--journal', 'j'], cwd)
			expect(absent.status).toBe(65)
			expect(absent.stderr).toContain('no package.json')
			for (const text of ['{', '{}', '{"scripts":{}}', '{"scripts":{"prepublishOnly":7}}']) {
				scratch.write('package.json', text)
				const run = runSkillScript(script, ['--journal', 'j'], cwd)
				expect({ text, status: run.status }).toStrictEqual({ text, status: 65 })
				expect(run.stderr).toContain('scripts.prepublishOnly')
			}
			expect(scratch.has('j')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an --omit that matches no derived step, listing the valid names, and writes nothing', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-typo-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({ scripts: { prepublishOnly: 'npm run format:check && npm test' } }),
			)
			for (const name of ['format:check', 'tset', 'ci', 'clean']) {
				const run = runSkillScript(script, ['--journal', 'j', '--omit', `${name}=reason`], {
					cwd: scratch.path,
				})
				expect({ name, status: run.status }).toStrictEqual({ name, status: 65 })
				expect(run.stderr).toContain(`--omit ${JSON.stringify(name)} matches no derived step`)
				expect(run.stderr).toContain('the valid names are format-check, test')
				expect(scratch.has('j')).toBe(false)
			}
			expect(
				readOmissionProblems([{ name: 'test', reason: 'r' }], [{ name: 'test', args: ['test'] }]),
			).toStrictEqual([])
		} finally {
			scratch.destroy()
		}
	})

	it('reads --omit values and refuses a malformed or repeated one with 64', () => {
		expect(parseOmission('a=why')).toStrictEqual({ name: 'a', reason: 'why' })
		expect(parseOmission('a=b=c')).toStrictEqual({ name: 'a', reason: 'b=c' })
		expect(parseOmission('a')).toBeUndefined()
		expect(parseOmission('=why')).toBeUndefined()
		expect(parseOmission('a=')).toBeUndefined()
		expect(parseOmission('a=  ')).toBeUndefined()
		expect(parseOmission('a=one\ntwo')).toBeUndefined()
		expect(readOmissions({ omit: ['a=1', 'b=2'], 'no-ci': true })).toStrictEqual([
			{ name: 'a', reason: '1' },
			{ name: 'b', reason: '2' },
		])
		const scratch = createScratch({ prefix: 'orkestrel-steps-omit-' })
		try {
			for (const [args, named] of [
				[['--omit', 'test'], '"test"'],
				[['--omit', 'test='], '"test="'],
				[['--omit', 'test=a', '--omit', 'test=b'], 'more than once: "test"'],
				[['--omit', 'test=a', '--omit'], "'--omit"],
			] as const) {
				const run = runSkillScript(script, ['--journal', 'j', ...args], { cwd: scratch.path })
				expect({ args, status: run.status }).toStrictEqual({ args, status: 64 })
				expect(run.stderr).toContain(named)
			}
			expect(scratch.has('j')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('reads flags with parseArgs and refuses an unknown flag, a stray argument, a bare -- before an argument, and a missing journal', () => {
		expect(
			readUsageProblem({ journal: 'd', omit: ['a=b'], 'no-ci': true, 'dry-run': true }),
		).toBeUndefined()
		expect(readUsageProblem({ 'dry-run': true })).toContain('usage: steps.ts --journal DIR')
		expect(parseArguments(['--journal=d', '--omit=a=b', '--omit', 'c=d'])).toEqual({
			success: true,
			value: { values: { journal: 'd', omit: ['a=b', 'c=d'] }, positionals: [] },
		})
		const scratch = createScratch({ prefix: 'orkestrel-steps-usage-' })
		try {
			scratch.write('package.json', JSON.stringify({ scripts: { prepublishOnly: 'npm test' } }))
			const cwd = { cwd: scratch.path }
			expect(runSkillScript(script, [], cwd).status).toBe(64)
			const stray = runSkillScript(script, ['--journal', 'j', 'test=why'], cwd)
			expect(stray.status).toBe(64)
			expect(stray.stderr).toContain("'test=why'")
			const bare = runSkillScript(script, ['--journal', 'j', '--', '--dry-run'], cwd)
			expect(bare.status).toBe(64)
			const unknown = runSkillScript(script, ['--journal', 'j', '--bogus'], cwd)
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--bogus'")
			expect(unknown.stderr).toContain('usage: steps.ts')
			const equals = runSkillScript(
				script,
				['--journal=j', '--dry-run', '--json', '--omit=test=the fixture runs no tests'],
				cwd,
			)
			expect(equals.status).toBe(0)
			expect(equals.json?.omitted).toEqual(
				expect.arrayContaining([{ name: 'test', reason: 'the fixture runs no tests' }]),
			)
			const json = runSkillScript(script, ['--journal', 'j', '--json'], cwd)
			expect(json.status).toBe(64)
			expect(json.stderr).toContain('--json reads only with --dry-run')
			expect(scratch.has('j')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('quotes an untrusted segment JSON-encoded and cut to a bounded length', () => {
		expect(quote('a"b')).toBe('"a\\"b"')
		expect(quote('x'.repeat(200))).toBe(`"${'x'.repeat(80)}…"`)
	})

	it('leaves an omitted step out of plan.json, writes it to omitted.txt, and prints it on its own line', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-omitted-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run one && npm run test:distribution -- --mode release',
						clean: 'node -e 0',
						one: 'node -e 0',
					},
				}),
			)
			const run = runSkillScript(
				script,
				['--journal', 'j', '--no-ci', '--omit', 'test-distribution=this host refuses the registry'],
				{ cwd: scratch.path, env },
			)
			expect(run.status).toBe(0)
			const lines = run.stdout.split(/\r\n|\n/u)
			expect(lines).toContain('omitted ci: --no-ci')
			expect(lines).toContain('omitted test-distribution: this host refuses the registry')
			const plan = parseJSON(scratch.read('j/plan.json') ?? '')
			expect(plan).toMatchObject([{ name: 'clean' }, { name: 'one' }])
			expect(plan).toHaveLength(2)
			expect(scratch.read('j/omitted.txt')).toBe(
				'omitted ci: --no-ci\nomitted test-distribution: this host refuses the registry\n',
			)
			expect(scratch.has('j/test-distribution.txt')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('runs a clean reinstall, the clean, and two trivial scripts through the chain and exits 0', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-run-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({
					name: 'fixture-steps',
					version: '0.0.0',
					scripts: {
						prepublishOnly: 'npm run one && npm run two',
						clean: 'node -e 0',
						one: 'node -e "console.log(\'ran one\')"',
						two: 'node -e "console.log(\'ran two\')"',
					},
				}),
			)
			scratch.write(
				'package-lock.json',
				JSON.stringify({
					name: 'fixture-steps',
					version: '0.0.0',
					lockfileVersion: 3,
					requires: true,
					packages: { '': { name: 'fixture-steps', version: '0.0.0' } },
				}),
			)
			const run = runSkillScript(script, ['--journal', 'tmp/j'], { cwd: scratch.path, env })
			expect(run.status).toBe(0)
			expect(
				run.stdout
					.split(/\r\n|\n/u)
					.filter((line) => line !== '')
					.map((line) => line.replace(/ durationMs=\d+$/u, '')),
			).toStrictEqual(['ci exit=0', 'clean exit=0', 'one exit=0', 'two exit=0'])
			expect(scratch.read('tmp/j/one.txt')).toContain('ran one')
			expect(scratch.read('tmp/j/two.txt')).toContain('ran two')
			expect(scratch.read('tmp/j/omitted.txt')).toBe('')
			expect(parseJSON(scratch.read('tmp/j/plan.json') ?? '')).toMatchObject(
				['ci', 'clean', 'one', 'two'].map((name) => ({ name })),
			)
		} finally {
			scratch.destroy()
		}
	})

	it('exits with the code of the step that fails and runs no later step', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-stop-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run one && npm run two && npm run three',
						clean: 'node -e 0',
						one: 'node -e 0',
						two: 'node -e "process.exit(7)"',
						three: 'node -e 0',
					},
				}),
			)
			const run = runSkillScript(script, ['--journal', 'j', '--no-ci'], { cwd: scratch.path, env })
			expect(run.status).toBe(7)
			expect(run.stdout).toContain('two exit=7')
			expect(run.stdout).not.toContain('three')
			expect(scratch.has('j/two.txt')).toBe(true)
			expect(scratch.has('j/three.txt')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('hands each step npm_config_prefer_online=true over an inherited spelling in another case', () => {
		expect(
			mergeEnv(
				{ NPM_CONFIG_PREFER_ONLINE: 'false', KEEP: 'k' },
				{ npm_config_prefer_online: 'true' },
			),
		).toStrictEqual({
			KEEP: 'k',
			npm_config_prefer_online: 'true',
		})
		const scratch = createScratch({ prefix: 'orkestrel-steps-online-' })
		try {
			scratch.write(
				'report.js',
				"console.log('online=' + Object.keys(process.env).filter((name) => name.toLowerCase() === 'npm_config_prefer_online').map((name) => process.env[name]).join(','))",
			)
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run report',
						clean: 'node -e 0',
						report: 'node report.js',
					},
				}),
			)
			const run = runSkillScript(script, ['--journal', 'j', '--no-ci'], {
				cwd: scratch.path,
				env: { ...env, NPM_CONFIG_PREFER_ONLINE: 'false' },
			})
			expect(run.status).toBe(0)
			expect(scratch.read('j/report.txt')).toContain('online=true')
		} finally {
			scratch.destroy()
		}
	})

	it('leads PATH with the running Node, folding an inherited Path, and keeps every other variable', () => {
		const lead = dirname(process.execPath)
		const built = buildEnvironment(
			{ Path: 'one', pAtH: 'two', KEEP: 'k', NPM_CONFIG_PREFER_ONLINE: 'false' },
			process.execPath,
		)
		expect(built).toStrictEqual({
			KEEP: 'k',
			PATH: `${lead}${delimiter}one`,
			npm_config_prefer_online: 'true',
		})
		expect(buildEnvironment({ PATH: 'exact', Path: 'folded' }, process.execPath)).toStrictEqual({
			PATH: `${lead}${delimiter}exact`,
			npm_config_prefer_online: 'true',
		})
		expect(buildEnvironment({}, process.execPath).PATH).toBe(lead)
		expect(buildEnvironment({ PATH: '' }, process.execPath).PATH).toBe(lead)
		expect(buildEnvironment({ Path: '' }, process.execPath).PATH).toBe(lead)
		expect(readEntry({ file: 'node', prefix: ['cli.js'] })).toBe('cli.js')
		expect(readEntry({ file: 'npm', prefix: [] })).toBe('npm')
	})

	it('runs every step under the running Node when a decoy node leads the inherited PATH', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-decoy-' })
		try {
			const decoy = process.platform === 'win32' ? 'node.cmd' : 'node'
			scratch.write(
				`decoy/${decoy}`,
				process.platform === 'win32' ? '@echo decoy\r\n' : '#!/bin/sh\necho decoy\n',
			)
			chmodSync(join(scratch.path, 'decoy', decoy), 0o755)
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run probe',
						clean: 'node -e 0',
						probe: 'node -p process.execPath',
					},
				}),
			)
			const inherited = process.env.PATH ?? process.env.Path ?? ''
			const run = runSkillScript(script, ['--journal', 'j', '--no-ci'], {
				cwd: scratch.path,
				env: { ...env, PATH: `${join(scratch.path, 'decoy')}${delimiter}${inherited}` },
			})
			expect(run.status).toBe(0)
			const journal = scratch.read('j/probe.txt') ?? ''
			expect(journal).toContain(process.execPath)
			expect(journal).not.toContain('decoy')
		} finally {
			scratch.destroy()
		}
	})

	it('records the chain in result.json after a green chain and a failing one, and none on --dry-run', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-result-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run one && npm run two',
						clean: 'node -e 0',
						one: 'node -e 0',
						two: 'node -e 0',
					},
				}),
			)
			const cwd = { cwd: scratch.path, env }
			const dry = runSkillScript(script, ['--journal', 'dry', '--dry-run', '--no-ci'], cwd)
			expect(dry.status).toBe(0)
			expect(scratch.has('dry/result.json')).toBe(false)
			const green = runSkillScript(script, ['--journal', 'green', '--no-ci'], cwd)
			expect(green.status).toBe(0)
			const entry = readEntry(resolveNpm())
			const record = parseJSON(scratch.read('green/result.json') ?? '')
			expect(record).toMatchObject({
				exit: 0,
				node: process.version,
				binary: process.execPath,
				cli: entry,
			})
			expect(record).toHaveProperty('npm', expect.stringMatching(/^\d+\.\d+\.\d+/u))
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run one && npm run two',
						clean: 'node -e 0',
						one: 'node -e "process.exit(7)"',
						two: 'node -e 0',
					},
				}),
			)
			const red = runSkillScript(script, ['--journal', 'red', '--no-ci'], cwd)
			expect(red.status).toBe(7)
			expect(parseJSON(scratch.read('red/result.json') ?? '')).toMatchObject({ exit: 7 })
		} finally {
			scratch.destroy()
		}
	})

	it('removes an earlier result.json before the first step and records the failing code', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-stale-' })
		try {
			const stale = JSON.stringify({ exit: 0, node: 'v0.0.0', binary: 'old', cli: 'old' })
			scratch.write('j/result.json', stale)
			scratch.write(
				'seen.js',
				"require('node:fs').writeFileSync('seen.txt', String(require('node:fs').existsSync('j/result.json')))",
			)
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run seen && npm run fail',
						clean: 'node -e 0',
						seen: 'node seen.js',
						fail: 'node -e "process.exit(7)"',
					},
				}),
			)
			const run = runSkillScript(script, ['--journal', 'j', '--no-ci'], {
				cwd: scratch.path,
				env,
			})
			expect(run.status).toBe(7)
			expect(scratch.read('seen.txt')).toBe('false')
			const record = parseJSON(scratch.read('j/result.json') ?? '')
			expect(record).toMatchObject({ exit: 7, binary: process.execPath })
			expect(record).not.toMatchObject({ node: 'v0.0.0' })
		} finally {
			scratch.destroy()
		}
	})

	it('omits npm from the record when the entry reports no version, and never writes a placeholder', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-noversion-' })
		try {
			expect(
				readNpmVersion(
					{ file: process.execPath, prefix: ['-e', 'process.exit(1)', '--'] },
					process.env,
				),
			).toBeUndefined()
			expect(
				readNpmVersion(
					{ file: process.execPath, prefix: ['-e', 'process.stdout.write("")', '--'] },
					process.env,
				),
			).toBeUndefined()
			expect(
				readNpmVersion({ file: process.execPath, prefix: ['-p', '"9.8.7"', '--'] }, process.env),
			).toBe('9.8.7')
			expect(
				writeResult(scratch.path, {
					exit: 0,
					node: process.version,
					npm: undefined,
					binary: process.execPath,
					cli: 'npm',
				}),
			).toBeUndefined()
			const record = parseJSON(scratch.read('result.json') ?? '')
			expect(record).toStrictEqual({
				exit: 0,
				node: process.version,
				binary: process.execPath,
				cli: 'npm',
			})
		} finally {
			scratch.destroy()
		}
	})

	it('exits 2 and names the reason when an icacls deny entry blocks the record write', ({
		skip,
	}) => {
		skip(
			process.platform !== 'win32',
			'a read-only directory blocks no write on Windows, so the step denies the write to Everyone with icacls, which Windows alone has',
		)
		const scratch = createScratch({ prefix: 'orkestrel-steps-deny-' })
		const journal = join(scratch.path, 'j')
		try {
			scratch.write(
				'deny.js',
				"const { execFileSync } = require('node:child_process'); execFileSync('icacls', [process.argv[2], '/deny', '*S-1-1-0:(WD)'], { stdio: 'ignore', windowsHide: true })",
			)
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run deny',
						clean: 'node -e 0',
						deny: 'node deny.js j',
					},
				}),
			)
			const run = runSkillScript(script, ['--journal', 'j', '--no-ci'], {
				cwd: scratch.path,
				env,
			})
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('cannot write result.json in "j"')
			expect(scratch.has('j/result.json')).toBe(false)
		} finally {
			spawnSync('icacls', [journal, '/remove:d', '*S-1-1-0'], { windowsHide: true })
			scratch.destroy()
		}
	})

	it('exits 2 and names the reason when a read-only mode blocks the record write', (context) => {
		context.skip(
			process.platform === 'win32',
			'Windows ignores a directory mode on write, so the icacls case denies the write there',
		)
		const scratch = createScratch({ prefix: 'orkestrel-steps-deny-' })
		context.onTestFinished(() => scratch.destroy())
		const journal = join(scratch.path, 'j')
		// A process that ignores directory mode bits, such as root, writes through chmod 0o500, so
		// probe it first.
		const probe = join(scratch.path, 'probe')
		mkdirSync(probe)
		chmodSync(probe, 0o500)
		const written = attempt(() => writeFileSync(join(probe, 'write.txt'), 'x')).success
		chmodSync(probe, 0o700)
		context.skip(
			written,
			'chmod 0o500 did not block a write in a probe directory, so this host cannot deny the record write',
		)
		try {
			scratch.write('deny.js', "require('node:fs').chmodSync(process.argv[2], 0o500)")
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run deny',
						clean: 'node -e 0',
						deny: 'node deny.js j',
					},
				}),
			)
			const run = runSkillScript(script, ['--journal', 'j', '--no-ci'], {
				cwd: scratch.path,
				env,
			})
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('cannot write result.json in "j"')
			expect(scratch.has('j/result.json')).toBe(false)
		} finally {
			// The journal exists after the deny step and is absent before it; either way the destroy
			// needs its write bit back.
			mkdirSync(journal, { recursive: true })
			chmodSync(journal, 0o700)
		}
	})

	it('prints the steps and omissions on --dry-run and writes and runs nothing', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-dry-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({
					scripts: {
						prepublishOnly: 'npm run one && npm run two -- --flag',
						clean: "node -e \"require('node:fs').writeFileSync('ran.txt','x')\"",
						one: 'node -e 0',
						two: 'node -e 0',
					},
				}),
			)
			const args = ['--journal', 'j', '--dry-run', '--omit', 'one=why']
			const run = runSkillScript(script, args, { cwd: scratch.path, env })
			expect(run.status).toBe(0)
			expect(run.stdout.split(/\r\n|\n/u)).toStrictEqual([
				'step ci: npm ci --ignore-scripts',
				'step clean: npm run clean',
				'step two: npm run two -- --flag',
				'omitted one: why',
				'',
			])
			const json = runSkillScript(script, [...args, '--json'], { cwd: scratch.path, env })
			expect(json.status).toBe(0)
			expect(parseJSON(json.stdout)).toMatchObject({
				steps: [{ name: 'ci' }, { name: 'clean' }, { name: 'two' }],
				omitted: [{ name: 'one', reason: 'why' }],
			})
			expect(scratch.has('j')).toBe(false)
			expect(scratch.has('ran.txt')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('exits 2 and runs nothing when the journal cannot be written', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-journal-' })
		try {
			scratch.write(
				'package.json',
				JSON.stringify({ scripts: { prepublishOnly: 'npm test', clean: 'node -e 0' } }),
			)
			scratch.write('taken', 'a file')
			const run = runSkillScript(script, ['--journal', 'taken', '--no-ci'], {
				cwd: scratch.path,
				env,
			})
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('cannot write the journal "taken"')
			expect(run.stdout).not.toContain('clean exit')
			expect(writeJournal(join(scratch.path, 'taken', 'deep'), [], [])).toBeTypeOf('string')
		} finally {
			scratch.destroy()
		}
	})

	it('reads a held native file from the opener and opens only regular native files', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-open-' })
		try {
			scratch.write('node_modules/a/one.node', 'x')
			scratch.write('node_modules/a/nested/node_modules/b/two.EXE', 'x')
			scratch.write('node_modules/a/three.node.txt', 'x')
			scratch.write('node_modules/a/index.js', 'x')
			scratch.write('node_modules/dir.node/inner.txt', 'x')
			const root = join(scratch.path, 'node_modules')
			const opened = createRecorder<[path: string]>()
			const held = readHolders(
				root,
				(path) => {
					opened.handler(path)
					if (path.endsWith('one.node')) throw Object.assign(new Error('held'), { code: 'EBUSY' })
					if (path.endsWith('two.EXE')) throw new Error('no code')
				},
				'win32',
			)
			const one = join(root, 'a', 'one.node')
			const two = join(root, 'a', 'nested', 'node_modules', 'b', 'two.EXE')
			expect(opened.calls.map(([path]) => path).toSorted()).toStrictEqual([one, two].toSorted())
			expect(held.toSorted((left, right) => left.path.localeCompare(right.path))).toStrictEqual(
				[
					{ path: one, code: 'EBUSY' },
					{ path: two, code: 'unknown' },
				].toSorted((left, right) => left.path.localeCompare(right.path)),
			)
			expect(readHolders(root, () => undefined, 'win32')).toStrictEqual([])
			expect(readHolders(join(scratch.path, 'absent'), () => undefined, 'win32')).toStrictEqual([])
			expect(collectNative(join(scratch.path, 'absent'))).toStrictEqual([])
			scratch.write('tree/nested/binding.DLL', '')
			expect(
				collectNative(join(scratch.path, 'tree')).some((path) => path.endsWith('binding.DLL')),
			).toBe(true)
		} finally {
			scratch.destroy()
		}
	})

	it('opens no file off win32, because another host unlinks a mapped file', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-posix-' })
		try {
			scratch.write('node_modules/a/one.node', 'x')
			const opened = createRecorder<[path: string]>()
			expect(
				readHolders(join(scratch.path, 'node_modules'), opened.handler, 'linux'),
			).toStrictEqual([])
			expect(opened.calls).toHaveLength(0)
		} finally {
			scratch.destroy()
		}
	})

	it('leaves ci out for --no-ci without reading a holder, and for the held paths otherwise', () => {
		const read = createRecorder<[]>()
		expect(
			readCiOmissions(true, () => {
				read.handler()
				return [{ path: 'x.node', code: 'EBUSY' }]
			}),
		).toStrictEqual([{ name: 'ci', reason: '--no-ci' }])
		expect(read.calls).toHaveLength(0)
		expect(readCiOmissions(false, () => [])).toStrictEqual([])
		expect(
			readCiOmissions(false, () => [
				{ path: 'a.node', code: 'EBUSY' },
				{ path: 'b.exe', code: 'EPERM' },
			]),
		).toStrictEqual([
			{ name: 'ci', reason: 'held by a running process: a.node (EBUSY), b.exe (EPERM)' },
		])
	})

	it('selects the openers then the derived steps and builds the plan shape the chain reads', () => {
		const segments = [{ name: 'one', args: ['run', 'one'] }]
		expect(selectSegments(segments, [])).toStrictEqual([...OPENERS, ...segments])
		const selected = selectSegments(segments, [{ name: 'ci', reason: 'r' }])
		expect(selected.map((segment) => segment.name)).toStrictEqual(['clean', 'one'])
		expect(buildPlan(selected, { file: 'node', prefix: ['cli.js'] })).toStrictEqual([
			{ name: 'clean', command: 'node', args: ['cli.js', 'run', 'clean'] },
			{ name: 'one', command: 'node', args: ['cli.js', 'run', 'one'] },
		])
		expect(formatSegment({ name: 'one', args: ['run', 'one'] })).toBe('step one: npm run one')
		expect(formatOmission({ name: 'ci', reason: 'r' })).toBe('omitted ci: r')
	})

	it('resolves npm to the entry beside the binary, else to the shim rule of the host', () => {
		const scratch = createScratch({ prefix: 'orkestrel-steps-npm-' })
		try {
			scratch.write('with/node_modules/npm/bin/npm-cli.js', '')
			const binary = join(scratch.path, 'with', 'node')
			const cli = join(scratch.path, 'with', 'node_modules', 'npm', 'bin', 'npm-cli.js')
			expect(resolveNpm(binary, 'win32')).toStrictEqual({ file: binary, prefix: [cli] })
			expect(resolveNpm(binary, 'linux')).toStrictEqual({ file: binary, prefix: [cli] })
			const bare = join(scratch.path, 'node')
			expect(resolveNpm(bare, 'linux')).toStrictEqual({ file: 'npm', prefix: [] })
			expect(resolveNpm(bare, 'win32')).toStrictEqual({
				file: 'cmd.exe',
				prefix: ['/d', '/s', '/c', 'npm'],
			})
		} finally {
			scratch.destroy()
		}
	})

	// `cmd.exe` is a Windows image and a `.cmd` file runs only through it, so no other host can start this form.
	it.skipIf(process.platform !== 'win32')(
		'starts a shim through the fallback form with no shell option',
		() => {
			const scratch = createScratch({ prefix: 'orkestrel-steps-shim-' })
			try {
				scratch.write('npm.cmd', '@exit /b 9\r\n')
				const npm = resolveNpm(join(scratch.path, 'node'), 'win32')
				const run = spawnSync(npm.file, [...npm.prefix, 'run', 'one'], {
					cwd: scratch.path,
					env: mergeEnv(process.env, {
						PATH: `${scratch.path}${delimiter}${process.env.PATH ?? ''}`,
					}),
					shell: false,
					windowsHide: true,
				})
				expect(run.status).toBe(9)
			} finally {
				scratch.destroy()
			}
		},
	)

	// Windows maps a loaded image with a sharing mode that refuses a write-mode open with `EBUSY`; another host opens the file and unlinks it while mapped, so the reading applies to `win32` alone.
	it.skipIf(process.platform !== 'win32')(
		'reads a real native copy held while a child has it loaded, and released after the child ends',
		async () => {
			const source = collectNative(join(WORKSPACE_ROOT, 'node_modules')).find((path) =>
				basename(path).startsWith('lightningcss'),
			)
			expect(source).toBeDefined()
			if (source === undefined) throw new Error('node_modules holds no lightningcss native copy')
			const scratch = createScratch({ prefix: 'orkestrel-steps-held-' })
			scratch.write('package.json', JSON.stringify({ scripts: { prepublishOnly: 'npm test' } }))
			scratch.write('node_modules/held/seed.txt', 'x')
			const root = join(scratch.path, 'node_modules')
			const copy = join(root, 'held', 'held.node')
			copyFileSync(source, copy)
			expect(readHolders(root)).toStrictEqual([])
			// The child ends when its standard input closes, and its own timer bounds its life if this test dies first.
			const child = spawn(
				process.execPath,
				[
					'-e',
					`require(${JSON.stringify(copy)}); console.log('loaded'); process.stdin.on('end', () => process.exit(0)); process.stdin.resume(); setTimeout(() => process.exit(3), 30000)`,
				],
				{ stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true },
			)
			try {
				const [chunk] = await waitForEvent<[unknown]>(
					(listener) => {
						child.stdout.once('data', listener)
					},
					'the child reports the native copy loaded',
					{ budget: 20_000 },
				)
				expect(String(chunk).trim()).toBe('loaded')
				expect(readHolders(root)).toStrictEqual([{ path: copy, code: 'EBUSY' }])
				const dry = runSkillScript(script, ['--journal', 'j', '--dry-run'], { cwd: scratch.path })
				expect(dry.status).toBe(0)
				expect(dry.stdout).not.toContain('step ci:')
				expect(dry.stdout).toContain('omitted ci: held by a running process:')
				expect(dry.stdout).toContain('held.node (EBUSY)')
				const closed = waitForEvent<[number | null]>(
					(listener) => {
						child.on('close', listener)
					},
					'the child ends after its standard input closes',
					{ budget: 20_000 },
				)
				child.stdin.end()
				const [code] = await closed
				expect(code).toBe(0)
				await waitForCondition(
					'the native copy opens after the child ended',
					() => readHolders(root).length === 0,
					{ budget: 20_000 },
				)
				const free = runSkillScript(script, ['--journal', 'j', '--dry-run'], { cwd: scratch.path })
				expect(free.stdout).toContain('step ci:')
			} finally {
				child.kill()
				scratch.destroy()
			}
		},
	)

	describe('the receipt integration', () => {
		it('refuses the reserved step name reused regardless of case and writes nothing', () => {
			expect(RESERVED).toContain('reused')
			expect(deriveSegments('npm run reused').problems.join('\n')).toContain(
				'repeats or is reserved',
			)
			expect(deriveSegments('npm run REUSED').problems.join('\n')).toContain(
				'repeats or is reserved',
			)
			const scratch = createScratch({ prefix: 'orkestrel-steps-reused-reserved-' })
			try {
				for (const name of ['reused', 'REUSED']) {
					scratch.write(
						'package.json',
						JSON.stringify({ scripts: { prepublishOnly: `npm run ${name}`, [name]: 'node -e 0' } }),
					)
					const run = runSkillScript(script, ['--journal', 'j'], { cwd: scratch.path })
					expect({ name, status: run.status }).toStrictEqual({ name, status: 65 })
					expect(run.stderr).toContain('"reused"')
					expect(run.stderr).toContain('repeats or is reserved')
					expect(scratch.has('j')).toBe(false)
				}
			} finally {
				scratch.destroy()
			}
		})

		it('resolves the sibling receipt script and wraps only eligible read-only derived steps', () => {
			expect(basename(RECEIPT)).toBe('receipt.ts')
			expect(existsSync(RECEIPT)).toBe(true)
			for (const name of [
				'format-check',
				'lint-check',
				'check',
				'check-src',
				'test',
				'test-templates',
			]) {
				expect([name, matchesReceiptStep(name)]).toStrictEqual([name, true])
			}
			for (const name of [
				'ci',
				'clean',
				'build',
				'build-src',
				'test-distribution',
				'test-service-ollama',
				'custom',
			]) {
				expect([name, matchesReceiptStep(name)]).toStrictEqual([name, false])
			}
			const segments = [
				...OPENERS,
				{ name: 'format-check', args: ['run', 'format:check'] },
				{ name: 'lint-check', args: ['run', 'lint:check'] },
				{ name: 'check', args: ['run', 'check'] },
				{ name: 'check-skills', args: ['run', 'check:skills'] },
				{ name: 'build', args: ['run', 'build'] },
				{ name: 'build-src', args: ['run', 'build:src'] },
				{ name: 'test', args: ['test'] },
				{ name: 'test-templates', args: ['run', 'test:templates'] },
				{
					name: 'test-distribution',
					args: ['run', 'test:distribution', '--', '--mode', 'release'],
				},
				{ name: 'test-service-ollama', args: ['run', 'test:service:ollama'] },
			]
			const npm = { file: 'node', prefix: ['npm-cli.js'] }
			expect(buildPlan(segments, npm, 'j', false)).toStrictEqual(
				segments.map((segment) => ({
					name: segment.name,
					command: 'node',
					args: ['npm-cli.js', ...segment.args],
				})),
			)
			const wrapped = buildPlan(segments, npm, 'j', true)
			for (const entry of wrapped) {
				const expectedWrapped = matchesReceiptStep(entry.name)
				expect(entry.command).toBe(expectedWrapped ? process.execPath : 'node')
				expect(entry.args[0]).toBe(expectedWrapped ? RECEIPT : 'npm-cli.js')
			}
			const checkStep = wrapped.find((entry) => entry.name === 'check')
			expect(checkStep).toStrictEqual({
				name: 'check',
				command: process.execPath,
				args: [
					RECEIPT,
					'--out',
					join('j', '.receipts', 'check.json'),
					'--',
					'node',
					'npm-cli.js',
					'run',
					'check',
				],
			})
			expect(formatSegment({ name: 'check', args: ['run', 'check'] }, false)).toBe(
				'step check: npm run check',
			)
			expect(formatSegment({ name: 'check', args: ['run', 'check'] }, true)).toBe(
				'step check: receipt -- npm run check',
			)
			expect(formatSegment({ name: 'build', args: ['run', 'build'] }, true)).toBe(
				'step build: npm run build',
			)
		})

		it('supports --receipts with --dry-run and keeps --json gated on --dry-run', () => {
			const scratch = createScratch({ prefix: 'orkestrel-steps-receipts-dry-' })
			try {
				scratch.write(
					'package.json',
					JSON.stringify({
						scripts: {
							prepublishOnly:
								'npm run format:check && npm run build && npm test && npm run test:distribution -- --mode release',
							clean: 'node -e 0',
							'format:check': 'node -e 0',
							build: 'node -e 0',
							test: 'node -e 0',
							'test:distribution': 'node -e 0',
						},
					}),
				)
				const textDry = runSkillScript(
					script,
					['--journal', 'j', '--no-ci', '--receipts', '--dry-run'],
					{ cwd: scratch.path, env },
				)
				expect(textDry.status).toBe(0)
				expect(textDry.stdout.split(/\r\n|\n/u)).toStrictEqual([
					'step clean: npm run clean',
					'step format-check: receipt -- npm run format:check',
					'step build: npm run build',
					'step test: receipt -- npm test',
					'step test-distribution: npm run test:distribution -- --mode release',
					'omitted ci: --no-ci',
					'',
				])
				const jsonDry = runSkillScript(
					script,
					['--journal', 'j', '--no-ci', '--receipts', '--dry-run', '--json'],
					{ cwd: scratch.path, env },
				)
				expect(jsonDry.status).toBe(0)
				const steps = jsonDry.json?.steps
				if (!isArray(steps)) throw new Error('Expected steps in dry-run JSON output')
				const formatCheck = steps.find((entry) => isRecord(entry) && entry.name === 'format-check')
				const testStep = steps.find((entry) => isRecord(entry) && entry.name === 'test')
				const buildStep = steps.find((entry) => isRecord(entry) && entry.name === 'build')
				const distStep = steps.find(
					(entry) => isRecord(entry) && entry.name === 'test-distribution',
				)
				if (
					!isRecord(formatCheck) ||
					!isRecord(testStep) ||
					!isRecord(buildStep) ||
					!isRecord(distStep)
				) {
					throw new Error('Expected dry-run steps')
				}
				expect(formatCheck.args).toContain(RECEIPT)
				expect(formatCheck.args).toContain(join('j', '.receipts', 'format-check.json'))
				expect(testStep.args).toContain(RECEIPT)
				expect(buildStep.args).not.toContain(RECEIPT)
				expect(distStep.args).not.toContain(RECEIPT)
				expect(scratch.has('j')).toBe(false)
				const missingDry = runSkillScript(script, ['--journal', 'j', '--receipts', '--json'], {
					cwd: scratch.path,
					env,
				})
				expect(missingDry.status).toBe(64)
				expect(missingDry.stderr).toContain('--json reads only with --dry-run')
			} finally {
				scratch.destroy()
			}
		})

		it('keeps strict fresh default result.json keys without receipts or reused metadata', () => {
			const scratch = createScratch({ prefix: 'orkestrel-steps-fresh-keys-' })
			try {
				scratch.write(
					'package.json',
					JSON.stringify({
						scripts: {
							prepublishOnly: 'npm run check',
							clean: 'node -e 0',
							check: 'node -e 0',
						},
					}),
				)
				const run = runSkillScript(script, ['--journal', 'j', '--no-ci'], {
					cwd: scratch.path,
					env,
				})
				expect(run.status).toBe(0)
				const plan = parseJSON(scratch.read('j/plan.json') ?? '')
				if (!isArray(plan)) throw new Error('Expected plan array')
				const checkStep = plan.find((entry) => isRecord(entry) && entry.name === 'check')
				expect(
					isRecord(checkStep) && isArray(checkStep.args) && checkStep.args.includes(RECEIPT),
				).toBe(false)
				expect(scratch.has('j/.receipts')).toBe(false)
				expect(scratch.has('j/reused.txt')).toBe(false)
				const record = parseJSON(scratch.read('j/result.json') ?? '')
				if (!isRecord(record)) throw new Error('Expected result record')
				expect(Object.keys(record).sort()).toStrictEqual(['binary', 'cli', 'exit', 'node', 'npm'])
			} finally {
				scratch.destroy()
			}
		})

		it('extracts top-level and segment hits from sidecar reports and manages reused.txt', () => {
			const scratch = createScratch({ prefix: 'orkestrel-steps-sidecars-' })
			try {
				const topHit = {
					reused: true,
					key: 'a'.repeat(64),
					commit: 'b'.repeat(40),
					recorded: 1700000000000,
					segments: [{ gate: 'check', outcome: 'hit', key: 'a'.repeat(64) }],
				}
				expect(extractReusedFromReport('check', topHit)).toStrictEqual([
					{ step: 'check', key: 'a'.repeat(64), commit: 'b'.repeat(40), recorded: 1700000000000 },
				])
				const partial = {
					reused: false,
					commit: 'c'.repeat(40),
					recorded: 1700000000500,
					segments: [
						{
							gate: 'test:core',
							outcome: 'hit',
							key: 'd'.repeat(64),
							receipt: { commit: 'e'.repeat(40), recorded: 1700000000100 },
						},
						{ gate: 'test:server', outcome: 'miss', key: 'f'.repeat(64) },
					],
				}
				expect(extractReusedFromReport('test', partial)).toStrictEqual([
					{
						step: 'test:test:core',
						key: 'd'.repeat(64),
						commit: 'e'.repeat(40),
						recorded: 1700000000100,
					},
				])
				expect(extractReusedFromReport('build', { reused: false, segments: [] })).toStrictEqual([])
				const compositeFullHit = {
					reused: true,
					key: '0'.repeat(64),
					commit: 'b'.repeat(40),
					dirty: true,
					recorded: 1700000009999,
					segments: [
						{
							gate: 'check:root',
							outcome: 'hit',
							key: '1'.repeat(64),
							receipt: { commit: 'a'.repeat(40), dirty: false, recorded: 1700000000001 },
						},
						{
							gate: 'check:skills',
							outcome: 'hit',
							key: '2'.repeat(64),
							receipt: { commit: 'a'.repeat(40), dirty: false, recorded: 1700000000002 },
						},
					],
				}
				expect(extractReusedFromReport('check', compositeFullHit)).toStrictEqual([
					{
						step: 'check:check:root',
						key: '1'.repeat(64),
						commit: 'a'.repeat(40),
						dirty: false,
						recorded: 1700000000001,
					},
					{
						step: 'check:check:skills',
						key: '2'.repeat(64),
						commit: 'a'.repeat(40),
						dirty: false,
						recorded: 1700000000002,
					},
				])
				const mixedCompositeFullHit = {
					reused: true,
					key: '0'.repeat(64),
					commit: 'f'.repeat(40),
					dirty: true,
					segments: [
						{
							gate: 'check:root',
							outcome: 'hit',
							key: '3'.repeat(64),
							receipt: { commit: 'c'.repeat(40), dirty: true, recorded: 10 },
						},
						{
							gate: 'check:skills',
							outcome: 'hit',
							key: '4'.repeat(64),
							receipt: { dirty: false, recorded: 20 },
						},
					],
				}
				expect(extractReusedFromReport('check', mixedCompositeFullHit)).toStrictEqual([
					{
						step: 'check:check:root',
						key: '3'.repeat(64),
						commit: 'c'.repeat(40),
						dirty: true,
						recorded: 10,
					},
					{
						step: 'check:check:skills',
						key: '4'.repeat(64),
						commit: undefined,
						dirty: false,
						recorded: 20,
					},
				])
				expect(
					extractReusedFromReport('check', {
						reused: true,
						key: '5'.repeat(64),
						commit: 'a'.repeat(40),
						dirty: true,
						recorded: 55,
						segments: [],
					}),
				).toStrictEqual([
					{
						step: 'check',
						key: '5'.repeat(64),
						commit: 'a'.repeat(40),
						dirty: true,
						recorded: 55,
					},
				])
				const entry: ReusedReceipt = {
					step: 'check',
					key: '1234567890ab'.padEnd(64, '0'),
					commit: undefined,
					recorded: 42,
				}
				expect(formatReusedLine(entry)).toBe(`check\t${entry.key}\tnone\t42`)
				expect(formatReusedSummary(entry)).toBe('reused check: key=1234567890ab commit=none')
				const dirtyEntry: ReusedReceipt = {
					step: 'check:root',
					key: '567890abcdef'.padEnd(64, '0'),
					commit: 'a'.repeat(40),
					dirty: true,
					recorded: 99,
				}
				expect(formatReusedLine(dirtyEntry)).toBe(`check:root\t${dirtyEntry.key}\tdirty\t99`)
				expect(formatReusedSummary(dirtyEntry)).toBe(
					'reused check:root: key=567890abcdef commit=dirty',
				)
				const journal = scratch.ensure('j')
				scratch.write('j/.receipts/check.json', JSON.stringify(topHit))
				scratch.write('j/.receipts/test.json', JSON.stringify(partial))
				const read = readReusedReceipts(journal, ['check', 'test'])
				expect(read).toHaveLength(2)
				expect(writeReused(journal, read)).toBeUndefined()
				expect(scratch.read('j/reused.txt')).toBe(
					`check\t${'a'.repeat(64)}\t${'b'.repeat(40)}\t1700000000000\ntest:test:core\t${'d'.repeat(64)}\t${'e'.repeat(40)}\t1700000000100\n`,
				)
				expect(writeReused(journal, [])).toBeUndefined()
				expect(scratch.has('j/reused.txt')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('reuses eligible receipts with --receipts, runs build fresh, writes reused.txt and metadata, and clears stale artifacts', () => {
			mkdirSync(join(WORKSPACE_ROOT, 'tmp', 'units'), { recursive: true })
			const scratch = createScratch({
				parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
				prefix: 'orkestrel-steps-receipts-run-',
			})
			try {
				scratch.write('.gitignore', 'tmp/\nnode_modules/\ndist/\n')
				scratch.write(
					'node_modules/.package-lock.json',
					JSON.stringify({ lockfileVersion: 3, packages: {} }),
				)
				scratch.write(
					'tests/guides.test.ts',
					"const fs = require('node:fs'); fs.appendFileSync('tmp/check-runs.log', 'check\\n');\n",
				)
				scratch.write(
					'build.js',
					"const fs = require('node:fs'); fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/out.txt', 'ok\\n'); fs.appendFileSync('tmp/build-runs.log', 'build\\n');\n",
				)
				scratch.write(
					'package.json',
					JSON.stringify({
						name: '@fixture/steps-receipts',
						version: '0.0.1',
						scripts: {
							prepublishOnly: 'npm run check && npm run build',
							clean: 'node -e 0',
							check: 'node tests/guides.test.ts',
							build: 'node build.js',
						},
					}),
				)
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const head = spawnSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
				}).stdout.trim()
				// Seed dist/ to match build.js so Run 1 check and Run 2 check share the same output digest.
				scratch.write('dist/out.txt', 'ok\n')
				const runEnv = { ...env, ORKESTREL_RECEIPT_CACHE: 'on' }

				const first = runSkillScript(script, ['--journal', 'tmp/j1', '--no-ci', '--receipts'], {
					cwd: scratch.path,
					env: runEnv,
				})
				expect({ status: first.status, stderr: first.stderr }).toMatchObject({ status: 0 })
				expect(scratch.read('tmp/check-runs.log')).toBe('check\n')
				expect(scratch.read('tmp/build-runs.log')).toBe('build\n')
				expect(scratch.has('tmp/j1/.receipts/check.json')).toBe(true)
				expect(scratch.has('tmp/j1/.receipts/build.json')).toBe(false)
				expect(scratch.has('tmp/j1/reused.txt')).toBe(false)
				const firstResult = parseJSON(scratch.read('tmp/j1/result.json') ?? '')
				expect(firstResult).toMatchObject({ exit: 0, receipts: true, reused: [] })

				const second = runSkillScript(script, ['--journal', 'tmp/j2', '--no-ci', '--receipts'], {
					cwd: scratch.path,
					env: runEnv,
				})
				expect({ status: second.status, stderr: second.stderr }).toMatchObject({ status: 0 })
				expect(scratch.read('tmp/check-runs.log')).toBe('check\n')
				expect(scratch.read('tmp/build-runs.log')).toBe('build\nbuild\n')
				expect(scratch.has('tmp/j2/reused.txt')).toBe(true)
				const reusedLine = (scratch.read('tmp/j2/reused.txt') ?? '').trim()
				const [stepField, keyField, commitField, recordedField] = reusedLine.split('\t')
				expect(stepField).toBe('check')
				expect(keyField).toMatch(/^[0-9a-f]{64}$/u)
				expect(commitField).toBe(head)
				expect(recordedField).toMatch(/^\d+$/u)
				expect(second.stdout).toContain(
					`reused check: key=${String(keyField).slice(0, 12)} commit=${head.slice(0, 12)}`,
				)
				const secondResult = parseJSON(scratch.read('tmp/j2/result.json') ?? '')
				if (!isRecord(secondResult) || !isArray(secondResult.reused)) {
					throw new Error('Expected reused array in result.json')
				}
				expect(secondResult.receipts).toBe(true)
				expect(secondResult.reused).toStrictEqual([
					{
						step: 'check',
						key: keyField,
						commit: head,
						dirty: false,
						recorded: Number(recordedField),
					},
				])

				// Re-run into tmp/j2 with --receipts and ORKESTREL_RECEIPT_CACHE=fresh: stale reused.txt clears when nothing hits.
				scratch.write(
					'tmp/j2/.receipts/stale.json',
					'{"reused":true,"key":"' + 'a'.repeat(64) + '"}',
				)
				const refreshed = runSkillScript(script, ['--journal', 'tmp/j2', '--no-ci', '--receipts'], {
					cwd: scratch.path,
					env: { ...env, ORKESTREL_RECEIPT_CACHE: 'fresh' },
				})
				expect({ status: refreshed.status, stderr: refreshed.stderr }).toMatchObject({ status: 0 })
				expect(scratch.has('tmp/j2/reused.txt')).toBe(false)
				expect(scratch.has('tmp/j2/.receipts/stale.json')).toBe(false)
				expect(scratch.read('tmp/check-runs.log')).toBe('check\ncheck\n')
				expect(scratch.read('tmp/build-runs.log')).toBe('build\nbuild\nbuild\n')
				expect(parseJSON(scratch.read('tmp/j2/result.json') ?? '')).toMatchObject({
					exit: 0,
					receipts: true,
					reused: [],
				})

				// Re-run into tmp/j2 without --receipts after seeding stale artifacts: reused.txt and .receipts must clear.
				scratch.write('tmp/j2/reused.txt', 'stale\n')
				scratch.write(
					'tmp/j2/.receipts/stale.json',
					'{"reused":true,"key":"' + 'a'.repeat(64) + '"}',
				)
				const cleared = runSkillScript(script, ['--journal', 'tmp/j2', '--no-ci'], {
					cwd: scratch.path,
					env: runEnv,
				})
				expect({ status: cleared.status, stderr: cleared.stderr }).toMatchObject({ status: 0 })
				expect(scratch.has('tmp/j2/reused.txt')).toBe(false)
				expect(scratch.has('tmp/j2/.receipts')).toBe(false)
				const clearedResult = parseJSON(scratch.read('tmp/j2/result.json') ?? '')
				if (!isRecord(clearedResult)) throw new Error('Expected cleared result record')
				expect(isString(clearedResult.cli)).toBe(true)
				expect('receipts' in clearedResult).toBe(false)
				expect('reused' in clearedResult).toBe(false)
			} finally {
				scratch.destroy()
			}
		}, 60_000)

		it('records real stored leaf receipts and clean commit provenance across doc commits and dirty doc trees', () => {
			mkdirSync(join(WORKSPACE_ROOT, 'tmp', 'units'), { recursive: true })
			const scratch = createScratch({
				parent: join(WORKSPACE_ROOT, 'tmp', 'units'),
				prefix: 'orkestrel-steps-composite-',
			})
			try {
				scratch.write('.gitignore', 'tmp/\nnode_modules/\ndist/\n')
				scratch.write(
					'node_modules/.package-lock.json',
					JSON.stringify({
						lockfileVersion: 3,
						packages: { '': { version: '1.0.0' }, 'node_modules/typescript': { version: '1.0.0' } },
					}),
				)
				scratch.write(
					'node_modules/typescript/package.json',
					JSON.stringify({
						name: 'typescript',
						version: '1.0.0',
						type: 'module',
						bin: { tsc: 'bin/tsc.mjs' },
					}),
				)
				scratch.write(
					'node_modules/typescript/bin/tsc.mjs',
					"import { appendFileSync, mkdirSync } from 'node:fs'\nmkdirSync('tmp', { recursive: true })\nappendFileSync('tmp/tsc-runs.log', `${process.argv.slice(2).join(' ')}\\n`)\n",
				)
				scratch.write('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true } }))
				scratch.write(
					'configs/agents/tsconfig.skills.json',
					JSON.stringify({ extends: '../../tsconfig.json' }),
				)
				scratch.write('src/index.ts', 'export const value = 1\n')
				scratch.write('.agents/skills/demo/scripts/helper.ts', 'export const helper = 1\n')
				scratch.write('guides/intro.md', '# Guide\n')
				scratch.write(
					'package.json',
					JSON.stringify({
						name: '@fixture/steps-composite',
						version: '0.0.1',
						scripts: {
							prepublishOnly: 'npm run check',
							clean: 'node -e 0',
							check: 'npm run check:root && npm run check:skills',
							'check:root': 'tsc --noEmit --project tsconfig.json',
							'check:skills': 'tsc --noEmit --project configs/agents/tsconfig.skills.json',
						},
					}),
				)
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commitA = spawnSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
				}).stdout.trim()
				const runEnv = { ...env, ORKESTREL_RECEIPT_CACHE: 'on' }

				const first = runSkillScript(script, ['--journal', 'tmp/j1', '--no-ci', '--receipts'], {
					cwd: scratch.path,
					env: runEnv,
				})
				expect({ status: first.status, stderr: first.stderr }).toMatchObject({ status: 0 })
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(2)

				// Commit an excluded guide edit at B and add an uncommitted guide edit to dirty the tree.
				scratch.write('guides/intro.md', '# Commit B guide\n')
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commitB = spawnSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
				}).stdout.trim()
				expect(commitB).not.toBe(commitA)
				scratch.write('guides/intro.md', '# Dirty guide\n')

				const second = runSkillScript(script, ['--journal', 'tmp/j2', '--no-ci', '--receipts'], {
					cwd: scratch.path,
					env: runEnv,
				})
				expect({ status: second.status, stderr: second.stderr }).toMatchObject({ status: 0 })
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(2)
				const sidecar = parseJSON(scratch.read('tmp/j2/.receipts/check.json') ?? '')
				if (!isRecord(sidecar) || !isString(sidecar.key)) {
					throw new Error('Expected composite sidecar key')
				}
				expect(sidecar.reused).toBe(true)
				expect(existsSync(join(scratch.path, 'tmp', 'receipts', 'v1', `${sidecar.key}.json`))).toBe(
					false,
				)

				const secondResult = parseJSON(scratch.read('tmp/j2/result.json') ?? '')
				if (!isRecord(secondResult) || !isArray(secondResult.reused)) {
					throw new Error('Expected reused array in second result.json')
				}
				expect(secondResult.reused).toHaveLength(2)
				for (const entry of secondResult.reused) {
					if (!isRecord(entry) || !isString(entry.key)) throw new Error('Expected reused entry')
					expect(entry.key).not.toBe(sidecar.key)
					expect(existsSync(join(scratch.path, 'tmp', 'receipts', 'v1', `${entry.key}.json`))).toBe(
						true,
					)
					expect(entry.commit).toBe(commitA)
					expect(entry.dirty).toBe(false)
				}
				const reusedLines = (scratch.read('tmp/j2/reused.txt') ?? '').trim().split(/\r?\n/u)
				expect(reusedLines).toHaveLength(2)
				for (const line of reusedLines) {
					const [stepField, keyField, commitField] = line.split('\t')
					expect(stepField).toMatch(/^check:check:(?:root|skills)$/u)
					expect(existsSync(join(scratch.path, 'tmp', 'receipts', 'v1', `${keyField}.json`))).toBe(
						true,
					)
					expect(commitField).toBe(commitA)
				}
				expect(second.stdout).toContain(`commit=${commitA.slice(0, 12)}`)
				expect(second.stdout).not.toContain(commitB.slice(0, 12))
				expect(second.stdout).not.toContain('commit=dirty')

				// Dirty src/index.ts so check:root records a dirty leaf while check:skills keeps clean A.
				scratch.write('src/index.ts', 'export const value = 2\n')
				const third = runSkillScript(script, ['--journal', 'tmp/j3', '--no-ci', '--receipts'], {
					cwd: scratch.path,
					env: runEnv,
				})
				expect(third.status).toBe(0)
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(3)

				const fourth = runSkillScript(script, ['--journal', 'tmp/j4', '--no-ci', '--receipts'], {
					cwd: scratch.path,
					env: runEnv,
				})
				expect(fourth.status).toBe(0)
				expect((scratch.read('tmp/tsc-runs.log') ?? '').trim().split(/\r?\n/u)).toHaveLength(3)
				const fourthLines = (scratch.read('tmp/j4/reused.txt') ?? '').trim().split(/\r?\n/u)
				expect(fourthLines).toHaveLength(2)
				expect(fourthLines[0]?.split('\t')[2]).toBe('dirty')
				expect(fourthLines[1]?.split('\t')[2]).toBe(commitA)
				expect(fourth.stdout).toContain('commit=dirty')
				expect(fourth.stdout).toContain(`commit=${commitA.slice(0, 12)}`)
			} finally {
				scratch.destroy()
			}
		}, 60_000)
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(
				runFlagRefusals('.agents/skills/orkestrel-publish/scripts/steps.ts', OPTIONS),
			).toStrictEqual([])
		})
	})
})
