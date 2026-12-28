import { describe, expect, it } from 'vitest'
import {
	buildMatrixSubjects,
	parseMatrix,
	requireValue,
	resolveMatrix,
	scanMatrix,
} from '@orkestrel/test'
import { createScratch } from '@orkestrel/test/server'
import { runFlagRefusals, runSkillScript } from '../../../../setupServer.js'
import {
	OPTIONS,
	collectDomains,
	extractTableCells,
	extractTables,
	parseArguments,
	parseCheck,
	parseFact,
	parseFacts,
	parseList,
	parseMatrixText,
	parseRange,
	parseScalar,
	readCheckVerdict,
	readRowVerdict,
	resolveMatrixChain,
} from '../../../../../.agents/skills/enterprise-bootstrap/scripts/resolve.ts'

const RESOLVE_SCRIPT = '.agents/skills/enterprise-bootstrap/scripts/resolve.ts'

const CHOICE_MATRIX = [
	'# Question control',
	'',
	'Decides the control for a single form question.',
	'',
	'## Reading',
	'',
	'- Each row is one rule.',
	'',
	'## Axes',
	'',
	'| column  | part      | from                            |',
	'| ------- | --------- | ------------------------------- |',
	'| shape   | condition | choice, text, or secret         |',
	'| choices | condition | count of options                |',
	'| density | condition | compact or room                 |',
	'| control | outcome   | radios, select, input, refused  |',
	'',
	'## Defaults',
	'',
	'| column  | default |',
	'| ------- | ------- |',
	'| density | room    |',
	'| shape   | choice  |',
	'',
	'## Unrelated notes',
	'',
	'| note    | author |',
	'| ------- | ------ |',
	'| ignored | lead   |',
	'',
	'```markdown',
	'| id      | shape  | control | why         | state |',
	'| ------- | ------ | ------- | ----------- | ----- |',
	'| fake-1  | choice | bogus   | Inside code | holds |',
	'```',
	'',
	'## Rules',
	'',
	'| id        | shape  | choices | density | control  | why                                         | state      | today |',
	'| --------- | ------ | ------- | ------- | -------- | ------------------------------------------- | ---------- | ----- |',
	'| choice-1  | choice | 2..5    | room    | `radios` | Few visible options fit as radios.          | holds      |       |',
	'| choice-2  | choice | 2..5    | compact | select   | Compact layout keeps few options in select. | holds      |       |',
	'| choice-3  | choice | >= 6    |         | select   | Six or more options collapse into select.   | holds      |       |',
	'| choice-4  | choice | < 2     |         | refused  | Fewer than two options is not a choice.     | holds      |       |',
	'| choice-5  | text   |         |         | input    | Open text uses a plain input.               | owed next  | plain |',
	'| choice-6  | secret |         |         | refused  | Secret questions are refused here.          | holds      |       |',
	'| choice-7  | legacy |         |         | retired  | Retired rule must stay out.                 | out        |       |',
	'',
].join('\n')

const LAYOUT_MATRIX = [
	'# Control layout',
	'',
	'Decides the markup wrapper from a concluded control and surface.',
	'',
	'## Reading',
	'',
	'- Each row is one rule.',
	'',
	'## Axes',
	'',
	'| column  | part      | from                       |',
	'| ------- | --------- | -------------------------- |',
	'| control | condition | radios, select, or input   |',
	'| surface | condition | card or table              |',
	'| wrapper | outcome   | fieldset, group, or inline |',
	'',
	'## Defaults',
	'',
	'| column  | default |',
	'| ------- | ------- |',
	'| surface | card    |',
	'',
	'## Rules',
	'',
	'| id       | control | surface | wrapper  | why                             | state |',
	'| -------- | ------- | ------- | -------- | ------------------------------- | ----- |',
	'| layout-1 | radios  | card    | fieldset | Radios on a card use fieldset.  | holds |',
	'| layout-2 | radios  | table   | inline   | Radios in a table stay inline.  | holds |',
	'| layout-3 | select  |         | group    | Select sits in a field group.   | holds |',
	'| layout-4 | input   |         | group    | Input sits in a field group.    | holds |',
	'',
].join('\n')

const PARITY_SHARED_MATRIX = [
	'# Parity',
	'',
	'Exercises every cell form shared with parseMatrix.',
	'',
	'## Reading',
	'',
	'- Each row is one rule.',
	'',
	'## Axes',
	'',
	'| column | part      | from                                  |',
	'| ------ | --------- | ------------------------------------- |',
	'| mode   | condition | direct, bulk, or draft                |',
	'| flag   | condition | true or false                         |',
	'| count  | condition | whole number                          |',
	'| answer | outcome   | alpha, beta, gamma, delta, eps, omega |',
	'',
	'## Rules',
	'',
	'| id       | mode           | flag  | count | answer | why                                | state | today |',
	'| -------- | -------------- | ----- | ----- | ------ | ---------------------------------- | ----- | ----- |',
	'| parity-1 | `direct`       | true  | <= 1  | alpha  | Direct flagged low count.          | holds |       |',
	'| parity-2 | `direct`       | true  | 2..5  | beta   | Direct flagged middle range.       | holds |       |',
	'| parity-3 | `direct`       | true  | > 5   | gamma  | Direct flagged high count.         | holds |       |',
	'| parity-4 | `direct`       | false | < 3   | delta  | Direct unflagged under three.      | holds |       |',
	'| parity-5 | `direct`       | false | >= 3  | eps    | Direct unflagged three or more.    | holds |       |',
	'| parity-6 | bulk \\| draft | true  |       | beta   | Bulk or draft flagged.             | holds |       |',
	'| parity-7 | not direct     | false |       | omega  | Non-direct unflagged.              | holds |       |',
	'',
].join('\n')

const PARITY_NEGATED_LIST_SCRIPT = [
	'# Negated list',
	'',
	'Exercises not a | b beside a | b.',
	'',
	'## Reading',
	'',
	'- Each row is one rule.',
	'',
	'## Axes',
	'',
	'| column | part      | from                       |',
	'| ------ | --------- | -------------------------- |',
	'| tier   | condition | gold, silver, bronze, iron |',
	'| lane   | outcome   | fast or slow               |',
	'',
	'## Rules',
	'',
	'| id      | tier               | lane | why                         | state | today |',
	'| ------- | ------------------ | ---- | --------------------------- | ----- | ----- |',
	'| tiers-1 | gold \\| silver     | fast | Top tiers take fast lane.   | holds |       |',
	'| tiers-2 | not gold \\| silver | slow | Other tiers take slow lane. | holds |       |',
	'',
].join('\n')

const PARITY_NEGATED_LIST_TEST = PARITY_NEGATED_LIST_SCRIPT.replace(
	'not gold \\| silver',
	'none gold \\| silver',
)

const ESCAPED_PIPE_AXES_MATRIX = [
	'# Escaped pipe prose',
	'',
	'Checks escaped pipes in axes from prose.',
	'',
	'## Reading',
	'',
	'- Each row is one rule.',
	'',
	'## Axes',
	'',
	'| column | part      | from                        |',
	'| ------ | --------- | --------------------------- |',
	'| color  | condition | one of red \\| blue \\| green |',
	'| badge  | outcome   | warm or cool                |',
	'',
	'## Rules',
	'',
	'| id       | color        | badge | why                | state | today |',
	'| -------- | ------------ | ----- | ------------------ | ----- | ----- |',
	'| colors-1 | red          | warm  | Red is warm.       | holds |       |',
	'| colors-2 | blue \\| green | cool  | Others are cool.   | holds |       |',
	'',
].join('\n')

const CONFLICT_MATRIX = [
	'# Conflict',
	'',
	'Two rows conclude different values for one outcome.',
	'',
	'## Axes',
	'',
	'| column | part      | from         |',
	'| ------ | --------- | ------------ |',
	'| shape  | condition | text or note |',
	'| result | outcome   | one or two   |',
	'',
	'## Rules',
	'',
	'| id         | shape | result | why          | state |',
	'| ---------- | ----- | ------ | ------------ | ----- |',
	'| conflict-1 | text  | one    | First rule.  | holds |',
	'| conflict-2 |       | two    | Second rule. | holds |',
	'',
].join('\n')

describe('resolve.ts', () => {
	it('prints outcomes, rationales, and assumed defaults in text and JSON on exit 0', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-ok-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			const plain = runSkillScript(RESOLVE_SCRIPT, ['choice.md', '--fact', 'choices=3'], {
				cwd: scratch.path,
			})
			expect(plain.status).toBe(0)
			expect(plain.stderr).toBe('')
			expect(plain.stdout).toBe(
				[
					'control: radios (choice-1)',
					'why (choice-1): Few visible options fit as radios.',
					'assumed: shape=choice',
					'assumed: density=room',
					'',
				].join('\n'),
			)
			const jsonRun = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', '--fact', 'choices=3', '--json'],
				{ cwd: scratch.path },
			)
			expect(jsonRun.status).toBe(0)
			expect(jsonRun.stderr).toBe('')
			expect(jsonRun.stdout.trim().split('\n')).toHaveLength(1)
			expect(jsonRun.json).toEqual({
				outcomes: [
					{
						name: 'control',
						value: 'radios',
						row: 'choice-1',
						why: 'Few visible options fit as radios.',
					},
				],
				defaults: { shape: 'choice', density: 'room' },
				absent: [],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('exits 3 on absent facts and prints each closed set and from text on stdout', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-absent-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			const plain = runSkillScript(RESOLVE_SCRIPT, ['choice.md'], { cwd: scratch.path })
			expect(plain.status).toBe(3)
			expect(plain.stderr).toBe('')
			expect(plain.stdout).toContain('choices: a whole number — count of options')
			expect(plain.stdout).toContain('assumed: shape=choice')
			expect(plain.stdout).toContain('assumed: density=room')
			const jsonRun = runSkillScript(RESOLVE_SCRIPT, ['choice.md', '--json'], {
				cwd: scratch.path,
			})
			expect(jsonRun.status).toBe(3)
			expect(jsonRun.stderr).toBe('')
			expect(jsonRun.json).toEqual({
				outcomes: [],
				defaults: { shape: 'choice', density: 'room' },
				absent: [
					{
						name: 'choices',
						values: 'a whole number',
						from: 'count of options',
					},
				],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('passes over tables inside fences and unrelated tables', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-fence-' })
		try {
			const withTilde = `${CHOICE_MATRIX}\n~~~\n| id | shape | control | why | state |\n| --- | --- | --- | --- | --- |\n| tilde-1 | choice | wrong | Inside tilde | holds |\n~~~\n`
			scratch.write('choice.md', withTilde)
			const parsed = parseMatrixText('choice.md', withTilde)
			expect(parsed.success).toBe(true)
			const tables = extractTables(withTilde)
			expect(tables.every((table) => !table.rows.some((row) => row[0] === 'fake-1'))).toBe(true)
			expect(tables.every((table) => !table.rows.some((row) => row[0] === 'tilde-1'))).toBe(true)
			const run = runSkillScript(RESOLVE_SCRIPT, ['choice.md', '--fact', 'choices=7', '--json'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(0)
			expect(run.json).toMatchObject({
				outcomes: [{ name: 'control', value: 'select', row: 'choice-3' }],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('reads an escaped pipe in the axes table from prose without splitting the cell', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-pipe-' })
		try {
			scratch.write('colors.md', ESCAPED_PIPE_AXES_MATRIX)
			expect(extractTableCells('| color | condition | one of red \\| blue \\| green |')).toEqual([
				'color',
				'condition',
				'one of red | blue | green',
			])
			const reference = parseMatrix('colors', ESCAPED_PIPE_AXES_MATRIX)
			expect(scanMatrix(reference)).toEqual([])
			expect(reference.axes[0]?.source).toBe('one of red | blue | green')
			const absentRun = runSkillScript(RESOLVE_SCRIPT, ['colors.md'], { cwd: scratch.path })
			expect(absentRun.status).toBe(3)
			expect(absentRun.stdout).toContain('color: red, blue, green — one of red | blue | green')
			const jsonRun = runSkillScript(RESOLVE_SCRIPT, ['colors.md', '--json'], {
				cwd: scratch.path,
			})
			expect(jsonRun.status).toBe(3)
			expect(jsonRun.json).toEqual({
				outcomes: [],
				defaults: {},
				absent: [
					{
						name: 'color',
						values: ['red', 'blue', 'green'],
						from: 'one of red | blue | green',
					},
				],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('passes over out rows and concludes owed rows by their ruled outcome', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-states-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			const owedRun = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', '--fact', 'shape=text', '--json'],
				{ cwd: scratch.path },
			)
			expect(owedRun.status).toBe(0)
			expect(owedRun.json).toEqual({
				outcomes: [
					{
						name: 'control',
						value: 'input',
						row: 'choice-5',
						why: 'Open text uses a plain input.',
					},
				],
				defaults: {},
				absent: [],
			})
			const retiredRun = runSkillScript(RESOLVE_SCRIPT, ['choice.md', '--fact', 'shape=legacy'], {
				cwd: scratch.path,
			})
			expect(retiredRun.status).toBe(64)
			expect(retiredRun.stderr).toContain('legacy')
			expect(retiredRun.stderr).toContain('choice, text, secret')
		} finally {
			scratch.destroy()
		}
	})

	it('applies defaults from their file onward and lists only defaults read by concluded or open rows', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-defaults-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			scratch.write('layout.md', LAYOUT_MATRIX)
			const unreadDefault = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', '--fact', 'choices=8', '--json'],
				{ cwd: scratch.path },
			)
			expect(unreadDefault.status).toBe(0)
			expect(unreadDefault.json).toEqual({
				outcomes: [
					{
						name: 'control',
						value: 'select',
						row: 'choice-3',
						why: 'Six or more options collapse into select.',
					},
				],
				defaults: { shape: 'choice' },
				absent: [],
			})
			const overridden = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', '--fact', 'choices=3', '--fact', 'density=compact', '--json'],
				{ cwd: scratch.path },
			)
			expect(overridden.status).toBe(0)
			expect(overridden.json).toEqual({
				outcomes: [
					{
						name: 'control',
						value: 'select',
						row: 'choice-2',
						why: 'Compact layout keeps few options in select.',
					},
				],
				defaults: { shape: 'choice' },
				absent: [],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('chains matrix files in order and feeds earlier outcomes into later files', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-chain-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			scratch.write('layout.md', LAYOUT_MATRIX)
			const run = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', 'layout.md', '--fact', 'choices=4', '--json'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.json).toEqual({
				outcomes: [
					{
						name: 'control',
						value: 'radios',
						row: 'choice-1',
						why: 'Few visible options fit as radios.',
					},
					{
						name: 'wrapper',
						value: 'fieldset',
						row: 'layout-1',
						why: 'Radios on a card use fieldset.',
					},
				],
				defaults: { shape: 'choice', density: 'room', surface: 'card' },
				absent: [],
			})
			const plain = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', 'layout.md', '--fact', 'choices=4', '--fact', 'surface=table'],
				{ cwd: scratch.path },
			)
			expect(plain.status).toBe(0)
			expect(plain.stdout).toBe(
				[
					'control: radios (choice-1)',
					'wrapper: inline (layout-2)',
					'why (choice-1): Few visible options fit as radios.',
					'why (layout-2): Radios in a table stay inline.',
					'assumed: shape=choice',
					'assumed: density=room',
					'',
				].join('\n'),
			)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a caller fact that differs from a concluded outcome of the same name with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-contradict-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			scratch.write('layout.md', LAYOUT_MATRIX)
			const differ = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', 'layout.md', '--fact', 'choices=4', '--fact', 'control=select'],
				{ cwd: scratch.path },
			)
			expect(differ.status).toBe(64)
			expect(differ.stdout).toBe('')
			expect(differ.stderr).toContain('control')
			expect(differ.stderr).toContain('select')
			expect(differ.stderr).toContain('radios')
			const agree = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', 'layout.md', '--fact', 'choices=4', '--fact', 'control=radios', '--json'],
				{ cwd: scratch.path },
			)
			expect(agree.status).toBe(0)
			expect(agree.json).toMatchObject({
				outcomes: [
					{ name: 'control', value: 'radios', row: 'choice-1' },
					{ name: 'wrapper', value: 'fieldset', row: 'layout-1' },
				],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('concludes a refused outcome with exit 0, prints its rationale, and stops the chain', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-refused-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			scratch.write('layout.md', LAYOUT_MATRIX)
			const plain = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', 'layout.md', '--fact', 'shape=secret'],
				{ cwd: scratch.path },
			)
			expect(plain.status).toBe(0)
			expect(plain.stderr).toBe('')
			expect(plain.stdout).toBe(
				[
					'control: refused (choice-6)',
					'why (choice-6): Secret questions are refused here.',
					'',
				].join('\n'),
			)
			const numericRefusal = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', 'layout.md', '--fact', 'choices=1', '--json'],
				{ cwd: scratch.path },
			)
			expect(numericRefusal.status).toBe(0)
			expect(numericRefusal.json).toEqual({
				outcomes: [
					{
						name: 'control',
						value: 'refused',
						row: 'choice-4',
						why: 'Fewer than two options is not a choice.',
					},
				],
				defaults: { shape: 'choice' },
				absent: [],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('exits 1 when no row of a file matches', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-unmatched-' })
		try {
			scratch.write(
				'sparse.md',
				[
					'# Sparse',
					'',
					'| column | part | from |',
					'| --- | --- | --- |',
					'| mode | condition | fast or slow |',
					'| size | condition | small or large |',
					'| out | outcome | yes |',
					'',
					'| id | mode | size | out | why | state |',
					'| --- | --- | --- | --- | --- | --- |',
					'| sparse-1 | fast | small | yes | Only fast small matches. | holds |',
					'| sparse-2 | slow | large | yes | Only slow large matches. | holds |',
					'',
				].join('\n'),
			)
			const run = runSkillScript(
				RESOLVE_SCRIPT,
				['sparse.md', '--fact', 'mode=fast', '--fact', 'size=large'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(1)
			expect(run.stdout).toBe('')
			expect(run.stderr).toContain('sparse.md')
			expect(run.stderr).toContain('no row matches')
		} finally {
			scratch.destroy()
		}
	})

	it('exits 1 when two rows conclude different values for one outcome and names both rows', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-conflict-' })
		try {
			scratch.write('conflict.md', CONFLICT_MATRIX)
			const run = runSkillScript(RESOLVE_SCRIPT, ['conflict.md', '--fact', 'shape=text'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(1)
			expect(run.stdout).toBe('')
			expect(run.stderr).toContain('conflict-1')
			expect(run.stderr).toContain('conflict-2')
			expect(run.stderr).toContain('result')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a fact name that no axes table declares as a condition with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-unknown-fact-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			const unknown = runSkillScript(RESOLVE_SCRIPT, ['choice.md', '--fact', 'mystery=yes'], {
				cwd: scratch.path,
			})
			expect(unknown.status).toBe(64)
			expect(unknown.stdout).toBe('')
			expect(unknown.stderr).toContain('mystery')
			expect(unknown.stderr).toContain('shape')
			const outcomeOnly = runSkillScript(
				RESOLVE_SCRIPT,
				['choice.md', '--fact', 'control=radios'],
				{ cwd: scratch.path },
			)
			expect(outcomeOnly.status).toBe(64)
			expect(outcomeOnly.stderr).toContain('control')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a value outside a discrete closed set with exit 64 and prints the set', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-bad-value-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			const run = runSkillScript(RESOLVE_SCRIPT, ['choice.md', '--fact', 'shape=calendar'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(64)
			expect(run.stdout).toBe('')
			expect(run.stderr).toContain('calendar')
			expect(run.stderr).toContain('choice, text, secret')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a negative, fractional, or non-numeric value beside a numeric column with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-bad-number-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			for (const bad of ['-1', '2.5', 'many', 'true']) {
				const run = runSkillScript(RESOLVE_SCRIPT, ['choice.md', '--fact', `choices=${bad}`], {
					cwd: scratch.path,
				})
				expect({ bad, status: run.status }).toEqual({ bad, status: 64 })
				expect(run.stdout).toBe('')
				expect(run.stderr).toContain('choices')
				expect(run.stderr).toContain('a whole number')
			}
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a call with no matrix file and prints usage on stderr', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-no-matrix-' })
		try {
			const run = runSkillScript(RESOLVE_SCRIPT, ['--fact', 'a=1'], { cwd: scratch.path })
			expect(run.status).toBe(64)
			expect(run.stdout).toBe('')
			expect(run.stderr).toContain('usage: resolve.ts')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a malformed or conflicting --fact argument with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-bad-fact-' })
		try {
			scratch.write('choice.md', CHOICE_MATRIX)
			for (const argv of [
				['choice.md', '--fact', 'noequals'],
				['choice.md', '--fact', '=value'],
				['choice.md', '--fact', 'shape='],
				['choice.md', '--fact', 'shape=choice', '--fact', 'shape=text'],
			]) {
				const run = runSkillScript(RESOLVE_SCRIPT, argv, { cwd: scratch.path })
				expect({ argv, status: run.status }).toEqual({ argv, status: 64 })
				expect(run.stdout).toBe('')
				expect(run.stderr).not.toBe('')
			}
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an absent or unreadable matrix file with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-unreadable-' })
		try {
			scratch.ensure('folder')
			const absent = runSkillScript(RESOLVE_SCRIPT, ['absent.md'], { cwd: scratch.path })
			expect(absent.status).toBe(64)
			expect(absent.stderr).toContain('absent.md')
			const directory = runSkillScript(RESOLVE_SCRIPT, ['folder'], { cwd: scratch.path })
			expect(directory.status).toBe(64)
			expect(directory.stderr).toContain('folder')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a malformed matrix structure with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-structure-' })
		try {
			const cases: ReadonlyArray<readonly [string, string, string]> = [
				[
					'no-axes.md',
					'# Missing axes\n\n| id | x | out | why | state |\n| --- | --- | --- | --- | --- |\n| r-1 | a | b | Why. | holds |\n',
					'axes',
				],
				[
					'no-rules.md',
					'# Missing rules\n\n| column | part | from |\n| --- | --- | --- |\n| x | condition | a |\n',
					'rule',
				],
				[
					'bad-part.md',
					'# Bad part\n\n| column | part | from |\n| --- | --- | --- |\n| x | bogus | a |\n\n| id | x | why | state |\n| --- | --- | --- | --- |\n| r-1 | a | Why. | holds |\n',
					'bogus',
				],
				[
					'unknown-col.md',
					'# Unknown column\n\n| column | part | from |\n| --- | --- | --- |\n| x | condition | a |\n| out | outcome | b |\n\n| id | x | stray | out | why | state |\n| --- | --- | --- | --- | --- | --- |\n| r-1 | a | z | b | Why. | holds |\n',
					'stray',
				],
				[
					'bad-state.md',
					'# Bad state\n\n| column | part | from |\n| --- | --- | --- |\n| x | condition | a |\n| out | outcome | b |\n\n| id | x | out | why | state |\n| --- | --- | --- | --- | --- |\n| r-1 | a | b | Why. | active |\n',
					'r-1',
				],
				[
					'bad-default.md',
					'# Bad default\n\n| column | part | from |\n| --- | --- | --- |\n| x | condition | a |\n| out | outcome | b |\n\n| column | default |\n| --- | --- |\n| ghost | a |\n\n| id | x | out | why | state |\n| --- | --- | --- | --- | --- |\n| r-1 | a | b | Why. | holds |\n',
					'ghost',
				],
			]
			for (const [file, content, mention] of cases) {
				scratch.write(file, content)
				const run = runSkillScript(RESOLVE_SCRIPT, [file], { cwd: scratch.path })
				expect({ file, status: run.status }).toEqual({ file, status: 64 })
				expect(run.stderr).toContain(file)
				expect(run.stderr).toContain(mention)
			}
		} finally {
			scratch.destroy()
		}
	})

	it('refuses each unsupported cell form with exit 64 and names file, row, and column', () => {
		const scratch = createScratch({ prefix: 'orkestrel-resolve-bad-cells-' })
		try {
			const badCells = [
				'outside 1..5',
				'none a \\| b',
				'== 5',
				'>= abc',
				'5..2',
				'a \\| ',
				'not',
				'1 \\| two',
				'``',
				'a, b',
				'two words',
			]
			for (const [index, cell] of badCells.entries()) {
				const file = `bad-${String(index)}.md`
				scratch.write(
					file,
					[
						'# Bad cell',
						'',
						'| column | part | from |',
						'| --- | --- | --- |',
						'| x | condition | values |',
						'| out | outcome | result |',
						'',
						'| id | x | out | why | state |',
						'| --- | --- | --- | --- | --- |',
						`| bad-${String(index)} | ${cell} | ok | Bad form. | holds |`,
						'',
					].join('\n'),
				)
				const run = runSkillScript(RESOLVE_SCRIPT, [file], { cwd: scratch.path })
				expect({ cell, status: run.status }).toEqual({ cell, status: 64 })
				expect(run.stderr).toContain(file)
				expect(run.stderr).toContain(`bad-${String(index)}`)
				expect(run.stderr).toContain('x')
			}
			scratch.write(
				'bad-outcome.md',
				[
					'# Bad outcome',
					'',
					'| column | part | from |',
					'| --- | --- | --- |',
					'| x | condition | a |',
					'| out | outcome | result |',
					'',
					'| id | x | out | why | state |',
					'| --- | --- | --- | --- | --- |',
					'| out-1 | a | one \\| two | Pipe in outcome. | holds |',
					'',
				].join('\n'),
			)
			const outcomeRun = runSkillScript(RESOLVE_SCRIPT, ['bad-outcome.md'], { cwd: scratch.path })
			expect(outcomeRun.status).toBe(64)
			expect(outcomeRun.stderr).toContain('bad-outcome.md')
			expect(outcomeRun.stderr).toContain('out-1')
			expect(outcomeRun.stderr).toContain('out')
		} finally {
			scratch.destroy()
		}
	})

	it('agrees with resolveMatrix of @orkestrel/test on every subject of a scratch matrix using every cell form', () => {
		const reference = parseMatrix('parity', PARITY_SHARED_MATRIX)
		expect(scanMatrix(reference)).toEqual([])
		const parsed = parseMatrixText('parity.md', PARITY_SHARED_MATRIX)
		expect(parsed.success).toBe(true)
		const matrix = requireValue(parsed.success ? parsed.value : undefined)
		const collected = collectDomains([matrix])
		expect(collected.success).toBe(true)
		const domains = requireValue(collected.success ? collected.value : undefined)
		const subjects = buildMatrixSubjects({
			mode: ['direct', 'bulk', 'draft'],
			flag: [true, false],
			count: [0, 1, 2, 3, 5, 6, 10],
		})
		expect(subjects.length).toBe(42)
		for (const subject of subjects) {
			const expected = resolveMatrix(reference, subject, 'ruled')
			const actual = resolveMatrixChain([matrix], subject, domains)
			expect({ subject, exit: actual.exit }).toEqual({ subject, exit: 0 })
			const concluded = Object.fromEntries(
				actual.exit === 0 ? actual.outcomes.map(({ name, value }) => [name, value]) : [],
			)
			expect({ subject, concluded }).toEqual({ subject, concluded: expected })
		}

		const negatedRef = parseMatrix('tiers', PARITY_NEGATED_LIST_TEST)
		expect(scanMatrix(negatedRef)).toEqual([])
		const negatedParsed = parseMatrixText('tiers.md', PARITY_NEGATED_LIST_SCRIPT)
		expect(negatedParsed.success).toBe(true)
		const negatedMatrix = requireValue(negatedParsed.success ? negatedParsed.value : undefined)
		const negatedDomainsResult = collectDomains([negatedMatrix])
		expect(negatedDomainsResult.success).toBe(true)
		const negatedDomains = requireValue(
			negatedDomainsResult.success ? negatedDomainsResult.value : undefined,
		)
		const tierSubjects = buildMatrixSubjects({ tier: ['gold', 'silver', 'bronze', 'iron'] })
		for (const subject of tierSubjects) {
			const expected = resolveMatrix(negatedRef, subject, 'ruled')
			const actual = resolveMatrixChain([negatedMatrix], subject, negatedDomains)
			expect({ subject, exit: actual.exit }).toEqual({ subject, exit: 0 })
			const concluded = Object.fromEntries(
				actual.exit === 0 ? actual.outcomes.map(({ name, value }) => [name, value]) : [],
			)
			expect({ subject, concluded }).toEqual({ subject, concluded: expected })
		}
	})

	describe('the pure parsers and evaluators', () => {
		it('parses scalars, lists, ranges, checks, facts, and arguments without spawning Node', () => {
			expect(parseScalar('true')).toBe(true)
			expect(parseScalar('false')).toBe(false)
			expect(parseScalar('42')).toBe(42)
			expect(parseScalar('3.5')).toBe(3.5)
			expect(parseScalar('radios')).toBe('radios')
			expect(parseScalar('`not a`')).toBe('not a')
			expect(parseScalar('`true`')).toBe('true')
			expect(parseScalar('`1..5`')).toBe('1..5')
			expect(parseScalar('``')).toBeUndefined()
			expect(parseList('a | b | c')).toEqual(['a', 'b', 'c'])
			expect(parseList('1 | two')).toBeUndefined()
			expect(parseRange('2..5')).toEqual([2, 5])
			expect(parseRange('5..2')).toBeUndefined()
			expect(parseCheck('n', '>= 3')).toEqual({ field: 'n', comparison: 'from', value: 3 })
			expect(parseCheck('n', 'not a | b')).toEqual({
				field: 'n',
				comparison: 'none',
				value: ['a', 'b'],
			})
			expect(parseCheck('n', '`not a`')).toEqual({
				field: 'n',
				comparison: 'equals',
				value: 'not a',
			})
			expect(parseCheck('n', '`a` | `b`')).toEqual({
				field: 'n',
				comparison: 'any',
				value: ['a', 'b'],
			})
			expect(parseCheck('n', 'outside 1..5')).toBeUndefined()
			expect(parseFact('count=5')).toEqual({ success: true, value: ['count', 5] })
			expect(parseFact('bad')).toMatchObject({ success: false })
			expect(parseArguments(['a.md', '--fact', 'x=1', '--json'])).toEqual({
				success: true,
				value: { values: { fact: ['x=1'], json: true }, positionals: ['a.md'] },
			})
			const check = requireValue(parseCheck('n', '2..5'))
			expect(readCheckVerdict(check, { n: 3 })).toBe('met')
			expect(readCheckVerdict(check, { n: 6 })).toBe('unmet')
			expect(readCheckVerdict(check, {})).toBe('unread')
			expect(
				readRowVerdict(
					{
						id: 'r-1',
						checks: [check, requireValue(parseCheck('flag', 'true'))],
						outcomes: [{ key: 'out', value: 'yes' }],
						why: 'Test.',
						state: 'holds',
					},
					{ n: 3 },
				),
			).toBe('unread')
			const parsed = parseMatrixText('choice.md', CHOICE_MATRIX)
			const matrix = requireValue(parsed.success ? parsed.value : undefined)
			const domainsResult = collectDomains([matrix])
			const domains = requireValue(domainsResult.success ? domainsResult.value : undefined)
			expect(parseFacts(['choices=3', 'shape=choice'], domains)).toEqual({
				success: true,
				value: { choices: 3, shape: 'choice' },
			})
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source and a linked directory, and leaves the directory untouched', () => {
			expect(runFlagRefusals(RESOLVE_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
