import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import { runFlagRefusals, runSkillScript, WORKSPACE_ROOT } from '../../../../setupServer.js'
import {
	DEFERRAL_DISPOSITIONS,
	OPTIONS,
	checkDeferrals,
	extractDeferralRows,
	parseArguments,
	scanDeferralProblems,
	scanDeferralStructure,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/deferral.ts'

const DEFERRAL_SCRIPT = '.agents/skills/orkestrel-dispatch/scripts/deferral.ts'

const TABLE_HEADER =
	'## Deferrals\n\n| Id | Subject | Opened | Trigger | Reviewed | Disposition | Evidence |\n| --- | --- | --- | --- | --- | --- | --- |\n'

describe('deferral.ts', () => {
	it('accepts valid PROMOTE, HOLD, and KILL rows and emits structured JSON when requested', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-valid-' })
		try {
			scratch.write(
				'plan.md',
				[
					'# Plan\n',
					TABLE_HEADER,
					'| D-1 | Promote work | 2026-12-01 | Next milestone opens | R-01 | PROMOTE | Step 4 in plan.md |\n',
					'| D-2 | Hold first pass | 2026-12-01 | Fleet publish wave touches wave.ts | R-01 | HOLD (count=1) | Carried from ROADMAP |\n',
					'| D-3 | Hold second pass | 2026-12-02 | Upstream release lands | R-02 | HOLD (count=2) | Re-checked in R-02 |\n',
					'| D-4 | Kill disproved idea | 2026-12-02 | Replay probe completes | R-02 | KILL | Replay showed 0 ms benefit |\n',
					'\n## State\n\nDone.\n',
				].join(''),
			)
			const plain = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'plan.md'], { cwd: scratch.path })
			expect(plain.status).toBe(0)
			expect(plain.stdout).toContain('deferral: ok plan.md (4 rows)')
			const jsonRun = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'plan.md', '--json'], {
				cwd: scratch.path,
			})
			expect(jsonRun.status).toBe(0)
			expect(jsonRun.json).toMatchObject({
				path: 'plan.md',
				problems: [],
			})
			const parsed = checkDeferrals(join(scratch.path, 'plan.md'))
			expect(parsed.rows).toHaveLength(4)
			expect(parsed.rows.map((row) => [row.id, row.disposition, row.count])).toEqual([
				['D-1', 'PROMOTE', undefined],
				['D-2', 'HOLD', 1],
				['D-3', 'HOLD', 2],
				['D-4', 'KILL', undefined],
			])
			expect(parsed.problems).toEqual([])
		} finally {
			scratch.destroy()
		}
	})

	it('accepts an empty deferrals table with valid header and separator', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-empty-' })
		try {
			scratch.write('empty.md', `# Plan\n\n${TABLE_HEADER}`)
			const run = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'empty.md', '--final', '--json'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(0)
			expect(run.json).toEqual({ path: 'empty.md', rows: [], problems: [] })
		} finally {
			scratch.destroy()
		}
	})

	it('refuses vague and empty triggers on HOLD rows with exit 3', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-vague-' })
		try {
			const triggers = [
				'',
				'later',
				'soon after release',
				'TBD',
				'eventually',
				'someday',
				'pending',
			]
			for (const [index, trigger] of triggers.entries()) {
				const file = `vague-${String(index)}.md`
				scratch.write(
					file,
					`${TABLE_HEADER}| D-V | Deferred item | 2026-12-01 | ${trigger} | R-01 | HOLD (count=1) | Notes |\n`,
				)
				const run = runSkillScript(DEFERRAL_SCRIPT, ['--check', file, '--json'], {
					cwd: scratch.path,
				})
				expect({ trigger, status: run.status }).toEqual({ trigger, status: 3 })
				expect(run.stdout).toContain('HOLD trigger is empty or vague')
			}
		} finally {
			scratch.destroy()
		}
	})

	it('refuses HOLD rows missing count, with count below 1, or with count at or above 3', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-count-' })
		try {
			scratch.write(
				'counts.md',
				[
					TABLE_HEADER,
					'| D-A | Missing count | 2026-12-01 | Next wave opens | R-01 | HOLD | Carried |\n',
					'| D-B | Zero count | 2026-12-01 | Next wave opens | R-01 | HOLD (count=0) | Carried |\n',
					'| D-C | Third hold | 2026-12-01 | Next wave opens | R-03 | HOLD (count=3) | Carried |\n',
					'| D-D | Fourth hold | 2026-12-01 | Next wave opens | R-04 | HOLD (count=4) | Carried |\n',
				].join(''),
			)
			const run = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'counts.md', '--json'], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(3)
			const result = checkDeferrals(join(scratch.path, 'counts.md'))
			expect(result.problems.map((problem) => [problem.id, problem.message])).toEqual([
				['D-A', 'HOLD disposition must include HOLD (count=N) with N >= 1'],
				['D-B', 'HOLD disposition must include HOLD (count=N) with N >= 1'],
				['D-C', 'HOLD count=3 reached 3; rule PROMOTE or KILL'],
				['D-D', 'HOLD count=4 reached 3; rule PROMOTE or KILL'],
			])
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unknown or empty disposition instead of reading it as HOLD', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-unknown-' })
		try {
			scratch.write(
				'unknown.md',
				[
					TABLE_HEADER,
					'| D1 | cache | 2026-12-01 | after M2 | 2026-12-05 | DEFER (count=1) | e |\n',
					'| D2 | blank | 2026-12-01 | after M2 | 2026-12-05 |  | e |\n',
					'| D3 | prefix-hold | 2026-12-01 | after M2 | 2026-12-05 | HOLDOVER (count=1) | e |\n',
					'| D4 | prefix-kill | 2026-12-01 | after M2 | 2026-12-05 | KILLED | e |\n',
					'| D5 | prefix-promote | 2026-12-01 | after M2 | 2026-12-05 | PROMOTED | e |\n',
				].join(''),
			)
			const run = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'unknown.md'], { cwd: scratch.path })
			expect(run.status).toBe(3)
			expect(run.stderr).toContain(
				'[D1] invalid disposition "DEFER (count=1)"; expected PROMOTE, HOLD (count=N), or KILL',
			)
			const result = checkDeferrals(join(scratch.path, 'unknown.md'), true)
			expect(result.rows.map((row) => [row.id, row.disposition, row.raw, row.count])).toEqual([
				['D1', undefined, 'DEFER (count=1)', undefined],
				['D2', undefined, '', undefined],
				['D3', undefined, 'HOLDOVER (count=1)', undefined],
				['D4', undefined, 'KILLED', undefined],
				['D5', undefined, 'PROMOTED', undefined],
			])
			expect(result.problems).toEqual([
				{
					id: 'D1',
					message:
						'invalid disposition "DEFER (count=1)"; expected PROMOTE, HOLD (count=N), or KILL',
					line: 5,
				},
				{
					id: 'D2',
					message: 'invalid disposition ""; expected PROMOTE, HOLD (count=N), or KILL',
					line: 6,
				},
				{
					id: 'D3',
					message:
						'invalid disposition "HOLDOVER (count=1)"; expected PROMOTE, HOLD (count=N), or KILL',
					line: 7,
				},
				{
					id: 'D4',
					message: 'invalid disposition "KILLED"; expected PROMOTE, HOLD (count=N), or KILL',
					line: 8,
				},
				{
					id: 'D5',
					message: 'invalid disposition "PROMOTED"; expected PROMOTE, HOLD (count=N), or KILL',
					line: 9,
				},
			])
		} finally {
			scratch.destroy()
		}
	})

	it('derives problems in row order and, within a row, in check order', () => {
		const problems = scanDeferralProblems(
			[
				{
					id: '',
					subject: 'Vague hold',
					opened: '2026-12-01',
					trigger: 'later',
					reviewed: 'R-03',
					disposition: 'HOLD',
					count: 3,
					evidence: 'Carried',
					line: 5,
				},
				{
					id: 'D-U',
					subject: 'Unknown',
					opened: '2026-12-01',
					trigger: 'Next wave opens',
					reviewed: 'R-01',
					raw: 'DEFER',
					evidence: 'Carried',
					line: 6,
				},
				{
					id: 'D-K',
					subject: 'Refuted item',
					opened: '2026-12-01',
					trigger: 'Probe completes',
					reviewed: 'R-01',
					disposition: 'KILL',
					evidence: '',
					line: 7,
				},
			],
			{ final: true },
		)
		expect(problems).toEqual([
			{ id: '(missing id)', message: 'missing deferral id', line: 5 },
			{ id: '(missing id)', message: 'HOLD trigger is empty or vague: "later"', line: 5 },
			{ id: '(missing id)', message: 'HOLD count=3 reached 3; rule PROMOTE or KILL', line: 5 },
			{
				id: '(missing id)',
				message:
					'open HOLD row remains in final closeout check; execute, refute, or move to ROADMAP.md',
				line: 5,
			},
			{
				id: 'D-U',
				message: 'invalid disposition "DEFER"; expected PROMOTE, HOLD (count=N), or KILL',
				line: 6,
			},
			{ id: 'D-K', message: 'KILL row must record empirical refutation in Evidence', line: 7 },
			{
				id: 'D-K',
				message: 'KILL row must be removed after recording refutation before final closeout',
				line: 7,
			},
		])
	})

	it('refuses open PROMOTE, HOLD, and KILL rows under --final closeout', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-final-' })
		try {
			scratch.write(
				'closeout.md',
				[
					TABLE_HEADER,
					'| D-H | Valid hold | 2026-12-01 | Next fleet wave opens | R-01 | HOLD (count=2) | Carried |\n',
					'| D-P | Unexecuted promote | 2026-12-01 | Phase D opens | R-02 | PROMOTE | Phase D step 2 |\n',
					'| D-K | Unremoved kill | 2026-12-01 | Probe completes | R-02 | KILL | Replay disproved |\n',
				].join(''),
			)
			const normal = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'closeout.md'], {
				cwd: scratch.path,
			})
			expect(normal.status).toBe(0)
			const finalRun = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'closeout.md', '--final'], {
				cwd: scratch.path,
			})
			expect(finalRun.status).toBe(3)
			expect(finalRun.stderr).toContain(
				'[D-P] unexecuted PROMOTE row remains in final closeout check',
			)
			expect(finalRun.stderr).toContain(
				'[D-K] KILL row must be removed after recording refutation before final closeout',
			)
			expect(finalRun.stderr).toContain(
				'[D-H] open HOLD row remains in final closeout check; execute, refute, or move to ROADMAP.md',
			)
			expect(
				checkDeferrals(join(scratch.path, 'closeout.md'), true).problems.map(
					(problem) => problem.id,
				),
			).toEqual(['D-H', 'D-P', 'D-K'])
		} finally {
			scratch.destroy()
		}
	})

	it('refuses missing required fields and missing evidence on PROMOTE or KILL rows', () => {
		const problems = scanDeferralProblems([
			{
				id: '',
				subject: '',
				opened: '',
				trigger: 'Concrete trigger',
				reviewed: 'R-01',
				disposition: 'PROMOTE',
				evidence: '',
				line: 5,
			},
			{
				id: 'D-K',
				subject: 'Refuted item',
				opened: '2026-12-01',
				trigger: 'Probe completes',
				reviewed: 'R-01',
				disposition: 'KILL',
				evidence: '',
				line: 6,
			},
		])
		expect(problems).toEqual([
			{ id: '(missing id)', message: 'missing deferral id', line: 5 },
			{ id: '(missing id)', message: 'missing deferral subject', line: 5 },
			{ id: '(missing id)', message: 'missing opened date', line: 5 },
			{
				id: '(missing id)',
				message: 'PROMOTE row must cite its target step or unit in Evidence',
				line: 5,
			},
			{ id: 'D-K', message: 'KILL row must record empirical refutation in Evidence', line: 6 },
		])
	})

	it('refuses documents missing the Deferrals section or carrying a malformed table with exit 3', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-missing-' })
		try {
			scratch.write('no-section.md', '# Plan\n\n## Goal\n\nBuild things.\n')
			const noSection = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'no-section.md', '--json'], {
				cwd: scratch.path,
			})
			expect(noSection.status).toBe(3)
			expect(noSection.json).toEqual({
				path: 'no-section.md',
				rows: [],
				problems: [{ id: '(section)', message: 'missing "## Deferrals" section' }],
			})
			scratch.write('no-table.md', '# Plan\n\n## Deferrals\n\nNone listed.\n')
			const noTable = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'no-table.md', '--json'], {
				cwd: scratch.path,
			})
			expect(noTable.status).toBe(3)
			expect(noTable.json).toEqual({
				path: 'no-table.md',
				rows: [],
				problems: [{ id: '(table)', message: 'missing or malformed "## Deferrals" table' }],
			})
			scratch.write(
				'bad-sep.md',
				'# Plan\n\n## Deferrals\n\n| Id | Subject | Opened | Trigger | Reviewed | Disposition | Evidence |\n| not | a | sep | line | at | all | here |\n',
			)
			expect(scanDeferralStructure(scratch.read('bad-sep.md') ?? '')).toBe('table')
			expect(extractDeferralRows(scratch.read('bad-sep.md') ?? '')).toEqual([])
		} finally {
			scratch.destroy()
		}
	})

	it('exits 64 on invalid flags or missing --check and exits 75 on unreadable files', () => {
		const scratch = createScratch({ prefix: 'orkestrel-deferral-usage-' })
		try {
			scratch.ensure('folder')
			expect(runSkillScript(DEFERRAL_SCRIPT, [], { cwd: scratch.path }).status).toBe(64)
			expect(runSkillScript(DEFERRAL_SCRIPT, ['--final'], { cwd: scratch.path }).status).toBe(64)
			expect(runSkillScript(DEFERRAL_SCRIPT, ['--check', ''], { cwd: scratch.path }).status).toBe(
				64,
			)
			const unknown = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'a.md', '--bogus'], {
				cwd: scratch.path,
			})
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--bogus'")
			expect(unknown.stderr).toContain('usage: deferral.ts')
			const missing = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'absent.md'], {
				cwd: scratch.path,
			})
			expect(missing.status).toBe(75)
			expect(missing.stderr).toContain('cannot read "absent.md"')
			const directory = runSkillScript(DEFERRAL_SCRIPT, ['--check', 'folder'], {
				cwd: scratch.path,
			})
			expect(directory.status).toBe(75)
			expect(parseArguments(['--check=plan.md', '--final', '--json'])).toEqual({
				success: true,
				value: { values: { check: 'plan.md', final: true, json: true }, positionals: [] },
			})
			expect(DEFERRAL_DISPOSITIONS).toEqual(['PROMOTE', 'HOLD', 'KILL'])
		} finally {
			scratch.destroy()
		}
	})

	it('validates the live campaign plan deferrals table and refuses only its open HOLD rows under --final', () => {
		const live = checkDeferrals(join(WORKSPACE_ROOT, '.orkestrel', 'scaffold', 'plan.md'))
		expect(live.rows.every((row) => row.disposition === 'HOLD')).toBe(true)
		const holds = live.rows.map((row) => ({
			id: row.id,
			message:
				'open HOLD row remains in final closeout check; execute, refute, or move to ROADMAP.md',
			line: row.line,
		}))
		const normal = runSkillScript(
			DEFERRAL_SCRIPT,
			['--check', '.orkestrel/scaffold/plan.md', '--json'],
			{ cwd: WORKSPACE_ROOT },
		)
		expect(normal.status).toBe(0)
		expect(normal.json).toMatchObject({
			path: '.orkestrel/scaffold/plan.md',
			problems: [],
		})
		const finalRun = runSkillScript(
			DEFERRAL_SCRIPT,
			['--check', '.orkestrel/scaffold/plan.md', '--final', '--json'],
			{ cwd: WORKSPACE_ROOT },
		)
		expect(finalRun.status).toBe(Math.sign(holds.length) * 3)
		expect(finalRun.json).toMatchObject({ problems: holds })
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source and a linked directory, and leaves the directory untouched', () => {
			expect(runFlagRefusals(DEFERRAL_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
