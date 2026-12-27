import type {
	CensusHit,
	CensusNode,
	CensusReport,
} from '../../../../../.agents/skills/orkestrel-harden/scripts/census.ts'
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import { runFlagRefusals, runSkillScript } from '../../../../setupServer.js'
import {
	CENSUS_CODE,
	OPTIONS,
	READINGS,
	USAGE,
	buildConfig,
	collectReadings,
	compareHits,
	findOwner,
	hitToRow,
	parseArguments,
	parseHit,
	parseJSON,
	readClassName,
	readDiagnostics,
	readName,
	renderCensus,
	renderPlugin,
	renderSummary,
	reportHit,
	resolveLinter,
} from '../../../../../.agents/skills/orkestrel-harden/scripts/census.ts'

/** Names the checkout-relative path of the harden skill's `census` script. */
const CENSUS_SCRIPT = '.agents/skills/orkestrel-harden/scripts/census.ts'

/** Holds a workspace whose `src/core` draws every reading and whose `src/clean` draws none. */
const CENSUS_FILES: Readonly<Record<string, string>> = Object.freeze({
	'src/core/Session.ts': [
		'export class Session {',
		'\t#hiddenValue = 1',
		'\tprivate guardedValue = 2',
		'\tprotected sideValue = 3',
		"\t['computedValue'] = 4",
		'\tmaxCount = 5',
		'\tconstructor(first: string, second: string, third: string) {',
		'\t\tvoid [first, second, third]',
		'\t}',
		'\treadValue(): number {',
		'\t\treturn this.#hiddenValue + this.guardedValue + this.sideValue',
		'\t}',
		'\tgetItem(): string {',
		"\t\treturn 'item'",
		'\t}',
		'\tgetInstance(): null {',
		'\t\treturn null',
		'\t}',
		'\tget totalValue(): number {',
		'\t\treturn 0',
		'\t}',
		'}',
		'',
	].join('\n'),
	'src/core/types.ts': [
		"export type JobStatus = 'queued' | 'in-progress'",
		"export type JobPhase = 'ready'",
		"export type JobLabel = 'Not-A-State'",
		'',
	].join('\n'),
	'src/core/constants.ts': [
		"export const JOB_STATUSES = Object.freeze(['queued', 'on_hold'])",
		"export const JOB_LABELS = Object.freeze(['Not-A-State'])",
		"export const JOB_PHASES = ['ready', 'done'] as const",
		'',
	].join('\n'),
	'src/clean/Clean.ts': [
		'export class Clean implements CleanInterface {',
		'\t#value = 1',
		'\tconstructor(input: string, options: object) {',
		'\t\tvoid [input, options]',
		'\t}',
		'\tread(): number {',
		'\t\treturn this.#value',
		'\t}',
		'\tgetItem(): string {',
		"\t\treturn 'item'",
		'\t}',
		'}',
		'class Local {}',
		'void Local',
		'',
	].join('\n'),
	'src/clean/types.ts': [
		"export type CleanStatus = 'ready' | 'done'",
		"export type CleanLabel = 'Mixed-Case'",
		'',
	].join('\n'),
	'src/clean/constants.ts': [
		"export const CLEAN_STATES = Object.freeze(['ready', 'done'])",
		"export const CLEAN_LABELS = Object.freeze(['Mixed-Case'])",
		'',
	].join('\n'),
})

/** Holds the readings the census reports over `src/core` of `CENSUS_FILES`. */
const CENSUS_READINGS = Object.freeze([
	{
		reading: 'census/implements',
		hits: [{ path: 'src/core/Session.ts', line: 1, name: 'Session' }],
	},
	{
		reading: 'census/arity',
		hits: [{ path: 'src/core/Session.ts', line: 7, name: 'Session.constructor' }],
	},
	{
		reading: 'census/state',
		hits: [
			{ path: 'src/core/constants.ts', line: 1, name: 'JOB_STATUSES "on_hold"' },
			{ path: 'src/core/types.ts', line: 1, name: 'JobStatus "in-progress"' },
		],
	},
	{
		reading: 'census/compound',
		hits: [
			{ path: 'src/core/Session.ts', line: 6, name: 'Session.maxCount' },
			{ path: 'src/core/Session.ts', line: 10, name: 'Session.readValue' },
		],
	},
])

/** Holds the text report the census prints over `src/core` of `CENSUS_FILES`. */
const CENSUS_TEXT = [
	'reading=census/implements hits=1 files=1',
	'reading=census/arity hits=1 files=1',
	'reading=census/state hits=2 files=2',
	'reading=census/compound hits=2 files=1',
	'census/implements\tsrc/core/Session.ts:1\tSession',
	'census/arity\tsrc/core/Session.ts:7\tSession.constructor',
	'census/state\tsrc/core/constants.ts:1\tJOB_STATUSES "on_hold"',
	'census/state\tsrc/core/types.ts:1\tJobStatus "in-progress"',
	'census/compound\tsrc/core/Session.ts:6\tSession.maxCount',
	'census/compound\tsrc/core/Session.ts:10\tSession.readValue',
].join('\n')

describe('census.ts', () => {
	it('reports a hit for each reading and removes its directory below tmp', () => {
		const scratch = createScratch({ prefix: 'census-hits-', files: CENSUS_FILES })
		try {
			const run = runSkillScript(CENSUS_SCRIPT, ['--json', 'src/core'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json).toEqual({ readings: CENSUS_READINGS })
			expect(scratch.names('tmp')).toEqual([])
		} finally {
			scratch.destroy()
		}
	}, 60_000)

	it('reports no hit for the clean control of every reading', () => {
		const scratch = createScratch({ prefix: 'census-clean-', files: CENSUS_FILES })
		try {
			const run = runSkillScript(CENSUS_SCRIPT, ['--json', 'src/clean'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.json).toEqual({
				readings: READINGS.map((reading) => ({ reading, hits: [] })),
			})
		} finally {
			scratch.destroy()
		}
	}, 60_000)

	it('prints the summary lines and then one row per hit', () => {
		const scratch = createScratch({ prefix: 'census-text-', files: CENSUS_FILES })
		try {
			const run = runSkillScript(CENSUS_SCRIPT, ['src/core'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.stdout).toBe(`${CENSUS_TEXT}\n`)
		} finally {
			scratch.destroy()
		}
	}, 60_000)

	it('writes the report to --out and prints the summary lines alone', () => {
		const scratch = createScratch({ prefix: 'census-out-', files: CENSUS_FILES })
		try {
			const text = runSkillScript(CENSUS_SCRIPT, ['--out', 'reports/census.txt', 'src/core'], {
				cwd: scratch.path,
			})
			expect(text.status).toBe(0)
			expect(text.stdout).toBe(`${CENSUS_TEXT.split('\n').slice(0, 4).join('\n')}\n`)
			expect(scratch.read('reports/census.txt')).toBe(`${CENSUS_TEXT}\n`)
			const json = runSkillScript(
				CENSUS_SCRIPT,
				['--json', '--out', 'reports/census.json', 'src/core'],
				{ cwd: scratch.path },
			)
			expect(json.status).toBe(0)
			expect(JSON.parse(scratch.read('reports/census.json') ?? '')).toEqual({
				readings: CENSUS_READINGS,
			})
		} finally {
			scratch.destroy()
		}
	}, 60_000)

	it('exits 2 when the linter reports a diagnostic that is no hit', () => {
		const scratch = createScratch({
			prefix: 'census-broken-',
			files: { 'src/broken/Broken.ts': 'export class {{{\n' },
		})
		try {
			const run = runSkillScript(CENSUS_SCRIPT, ['src/broken'], { cwd: scratch.path })
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('census: ')
			expect(run.stdout).toBe('')
			expect(scratch.names('tmp')).toEqual([])
		} finally {
			scratch.destroy()
		}
	}, 60_000)

	it.each([
		[[]],
		[['--json']],
		[['--out', 'report.json', 'src/core']],
		[['--json', '--out', 'report.txt', 'src/core']],
		[['src/nowhere']],
	])(
		'exits 64 and writes nothing for the arguments %j',
		(args) => {
			const scratch = createScratch({ prefix: 'census-usage-', files: CENSUS_FILES })
			try {
				const run = runSkillScript(CENSUS_SCRIPT, args, { cwd: scratch.path })
				expect(run.status).toBe(64)
				expect(run.stderr).toContain(USAGE)
				expect(run.stdout).toBe('')
				expect(scratch.has('tmp')).toBe(false)
				expect(scratch.has('report.json')).toBe(false)
				expect(scratch.has('report.txt')).toBe(false)
			} finally {
				scratch.destroy()
			}
		},
		30_000,
	)

	it('refuses every malformed flag with exit 64 and names it', () => {
		expect(runFlagRefusals(CENSUS_SCRIPT, OPTIONS)).toEqual([])
	}, 60_000)
})

describe('parseArguments', () => {
	it('reads the flags and keeps the paths as positionals', () => {
		expect(parseArguments(['--json', '--out', 'census.json', 'src', 'app'])).toEqual({
			success: true,
			value: { values: { json: true, out: 'census.json' }, positionals: ['src', 'app'] },
		})
	})

	it('returns the refusal parseArgs states for an unknown flag', () => {
		const parsed = parseArguments(['--deep', 'src'])
		expect(parsed.success).toBe(false)
		expect(JSON.stringify(parsed)).toContain("'--deep'")
	})
})

describe('parseHit', () => {
	it('reads a hit from a census diagnostic', () => {
		expect(
			parseHit({
				code: CENSUS_CODE,
				file: 'src/core/Session.ts',
				message: '{"reading":"census/arity","line":7,"name":"Session.constructor"}',
			}),
		).toEqual({
			reading: 'census/arity',
			path: 'src/core/Session.ts',
			line: 7,
			name: 'Session.constructor',
		})
	})

	it('returns undefined for another code, an unknown reading, a bad line, and no JSON', () => {
		const message = '{"reading":"census/arity","line":7,"name":"Session.constructor"}'
		expect(parseHit({ code: 'eslint(no-debugger)', file: 'a.ts', message })).toBeUndefined()
		expect(
			parseHit({ code: CENSUS_CODE, file: 'a.ts', message: message.replace('arity', 'width') }),
		).toBeUndefined()
		expect(
			parseHit({ code: CENSUS_CODE, file: 'a.ts', message: message.replace('7', '0') }),
		).toBeUndefined()
		expect(parseHit({ code: CENSUS_CODE, file: 'a.ts', message: 'Session' })).toBeUndefined()
	})
})

describe('parseJSON', () => {
	it('returns the parsed value for JSON text and undefined for anything else', () => {
		expect(parseJSON('{"reading":"census/arity"}')).toEqual({ reading: 'census/arity' })
		expect(parseJSON('null')).toBeNull()
		expect(parseJSON('{')).toBeUndefined()
		expect(parseJSON('')).toBeUndefined()
	})
})

describe('collectReadings', () => {
	it('groups hits by reading in report order and orders each by path, line, and name', () => {
		const hits: readonly CensusHit[] = [
			{ reading: 'census/compound', path: 'src/b.ts', line: 2, name: 'B.readValue' },
			{ reading: 'census/compound', path: 'src/a.ts', line: 9, name: 'A.maxCount' },
			{ reading: 'census/compound', path: 'src/a.ts', line: 3, name: 'A.readValue' },
			{ reading: 'census/implements', path: 'src/b.ts', line: 1, name: 'B' },
		]
		expect(collectReadings(hits)).toEqual([
			{ reading: 'census/implements', hits: [{ path: 'src/b.ts', line: 1, name: 'B' }] },
			{ reading: 'census/arity', hits: [] },
			{ reading: 'census/state', hits: [] },
			{
				reading: 'census/compound',
				hits: [
					{ path: 'src/a.ts', line: 3, name: 'A.readValue' },
					{ path: 'src/a.ts', line: 9, name: 'A.maxCount' },
					{ path: 'src/b.ts', line: 2, name: 'B.readValue' },
				],
			},
		])
	})

	it('returns every reading with no hit for an empty population', () => {
		expect(collectReadings([])).toEqual(READINGS.map((reading) => ({ reading, hits: [] })))
	})
})

describe('compareHits', () => {
	it('orders by path, then line, then symbol', () => {
		const base: CensusHit = { reading: 'census/arity', path: 'src/a.ts', line: 2, name: 'B' }
		expect(compareHits(base, { ...base, path: 'src/b.ts' })).toBeLessThan(0)
		expect(compareHits(base, { ...base, line: 1 })).toBeGreaterThan(0)
		expect(compareHits(base, { ...base, name: 'C' })).toBeLessThan(0)
		expect(compareHits(base, { ...base })).toBe(0)
	})
})

describe('hitToRow', () => {
	it('drops the reading and keeps the path, line, and symbol', () => {
		expect(hitToRow({ reading: 'census/state', path: 'src/a.ts', line: 4, name: 'X' })).toEqual({
			path: 'src/a.ts',
			line: 4,
			name: 'X',
		})
	})
})

describe('renderSummary', () => {
	it('counts the hits and the distinct files of each reading', () => {
		expect(renderSummary(CENSUS_READINGS)).toEqual(CENSUS_TEXT.split('\n').slice(0, 4))
	})
})

describe('renderCensus', () => {
	it('renders the summary lines and then one tab-separated row per hit', () => {
		expect(renderCensus(CENSUS_READINGS)).toBe(CENSUS_TEXT)
	})
})

describe('renderPlugin', () => {
	it('imports the census rule from the entry and names the plugin census', () => {
		const text = renderPlugin('file:///scripts/census.ts')
		expect(text).toContain('import { CENSUS_RULE } from "file:///scripts/census.ts"')
		expect(text).toContain("meta: { name: 'census' }, rules: { readings: CENSUS_RULE }")
	})
})

describe('buildConfig', () => {
	it('enables the census rule alone and writes the plugin path with forward slashes', () => {
		expect(buildConfig('C:\\work\\tmp\\census-1\\plugin.mjs')).toEqual({
			plugins: ['typescript'],
			jsPlugins: [{ name: 'census', specifier: 'C:/work/tmp/census-1/plugin.mjs' }],
			categories: { correctness: 'off', suspicious: 'off' },
			rules: { 'census/readings': 'error' },
		})
	})
})

describe('resolveLinter', () => {
	it('resolves the linter from the working directory and from the script location', () => {
		const scratch = createScratch({ prefix: 'census-linter-' })
		try {
			expect(existsSync(resolveLinter(process.cwd()) ?? '')).toBe(true)
			expect(existsSync(resolveLinter(scratch.path) ?? '')).toBe(true)
		} finally {
			scratch.destroy()
		}
	})
})

describe('readDiagnostics', () => {
	it('reads each diagnostic code, relative file, and message', () => {
		const output = JSON.stringify({
			diagnostics: [{ code: CENSUS_CODE, filename: 'src/a.ts', message: '{}' }, 'stray'],
		})
		expect(readDiagnostics(output)).toEqual([
			{ code: CENSUS_CODE, file: 'src/a.ts', message: '{}' },
		])
	})

	it('returns undefined for output that is no report', () => {
		expect(readDiagnostics('Found 0 warnings')).toBeUndefined()
		expect(readDiagnostics('{"diagnostics":{}}')).toBeUndefined()
	})
})

describe('reportHit', () => {
	it('reports the hit as JSON with the line its node starts on, across both line endings', () => {
		const reports: CensusReport[] = []
		const node: CensusNode = { type: 'Literal', range: [10, 15] }
		reportHit(
			{
				sourceCode: { text: 'one\r\ntwo\nthree' },
				report: (diagnostic) => {
					reports.push(diagnostic)
				},
			},
			node,
			'census/state',
			'JobStatus "in-progress"',
		)
		expect(reports).toEqual([
			{
				node,
				message: '{"reading":"census/state","line":3,"name":"JobStatus \\"in-progress\\""}',
			},
		])
	})
})

describe('findOwner', () => {
	it('returns the nearest type alias or variable declarator, and nothing past the program', () => {
		const alias: CensusNode = { type: 'TSTypeAliasDeclaration', range: [0, 0] }
		const literal: CensusNode = {
			type: 'Literal',
			range: [0, 0],
			parent: { type: 'TSLiteralType', range: [0, 0], parent: alias },
		}
		const stray: CensusNode = {
			type: 'Literal',
			range: [0, 0],
			parent: { type: 'Program', range: [0, 0] },
		}
		expect(findOwner(literal)).toBe(alias)
		expect(findOwner(stray)).toBeUndefined()
	})
})

describe('readName', () => {
	it('reads an identifier name and names anything else anonymous', () => {
		expect(readName({ type: 'Identifier', range: [0, 0], name: 'Session' })).toBe('Session')
		expect(readName(null)).toBe('(anonymous)')
		expect(readName({ type: 'Literal', range: [0, 0], value: 'Session' })).toBe('(anonymous)')
	})
})

describe('readClassName', () => {
	it('reads the class a member belongs to through its class body', () => {
		const member: CensusNode = {
			type: 'MethodDefinition',
			range: [0, 0],
			parent: {
				type: 'ClassBody',
				range: [0, 0],
				parent: {
					type: 'ClassExpression',
					range: [0, 0],
					id: { type: 'Identifier', range: [0, 0], name: 'Session' },
				},
			},
		}
		expect(readClassName(member)).toBe('Session')
	})
})
