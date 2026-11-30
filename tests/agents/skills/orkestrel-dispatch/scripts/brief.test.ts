import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import {
	runSkillScript,
	BRIEF_SCRIPT,
	runFlagRefusals,
	runScriptFile,
	WORKSPACE_ROOT,
} from '../../../../setupServer.js'
import {
	CANON,
	CHARTER,
	EXECUTORS,
	OPTIONS,
	extractDeclared,
	extractItem,
	extractPaths,
	extractSection,
	isRecord,
	LANES,
	LAW,
	LINT,
	MARKER,
	matchesCanon,
	parseArguments,
	parseConfig,
	readCanon,
	readNamespaces,
	readsAsPath,
	readsAsRule,
	REQUIREMENTS,
	resolveBriefPath,
	resolveLaw,
	scanCharter,
	scanExecutor,
	scanOmissions,
	TEMPLATE,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/brief.ts'

const SECTIONS =
	'## Role and engine\n\n`opus` on Opus 5.5. Executor: NATIVE_SUBAGENT.\n\n## Execution\n\nPerform the assignment yourself and spawn nothing.\n'

const CHARTERED =
	'## Role and engine\n\n`reviewer` on Sonnet 5.5. Executor: CHILD_TASK.\n\n**Charter.** `.claude/agents/reviewer.md`.\n\n## Execution\n\nPerform the assignment yourself and spawn nothing.\n'

const DECLARED =
	'## Scope\n\n- **Owned.**\n  - `src/created.ts`.\n  - `src/present.ts`.\n- **Off-limits.** `src/forbidden.ts`.\n\n## Output\n\nWrite `tmp/units/demo-report.md`.\n'

describe('brief.ts', () => {
	it('refuses an unknown flag with the parseArgs message before it writes or reads anything, and reads the --flag=value form', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-flags-' })
		try {
			scratch.write('b.md', 'Read `src/present.ts`.\n')
			const unknown = runSkillScript(
				BRIEF_SCRIPT,
				['--unit', 'demo', '--lane', 'units', '--bogus'],
				{ cwd: scratch.path },
			)
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--bogus'")
			expect(unknown.stderr).toContain('usage: brief.ts')
			expect(scratch.has('tmp')).toBe(false)
			const check = runSkillScript(BRIEF_SCRIPT, ['--check=b.md'], { cwd: scratch.path })
			expect(check.status).toBe(3)
			expect(check.stdout).toContain('src/present.ts')
			const equals = runSkillScript(BRIEF_SCRIPT, ['--unit=demo', '--lane=units'], {
				cwd: scratch.path,
			})
			expect(equals.status).toBe(0)
			expect(scratch.has('tmp/units/demo-brief.md')).toBe(true)
			expect(parseArguments(['--unit=a', '--unit', 'b'])).toEqual({
				success: true,
				value: { values: { unit: 'b' }, positionals: [] },
			})
		} finally {
			scratch.destroy()
		}
	})

	it('writes a brief from the template and numbers a successor instead of overwriting', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-' })
		try {
			const first = runSkillScript(
				BRIEF_SCRIPT,
				['--unit', 'demo', '--lane', 'units', '--subject', 'a subject'],
				{ cwd: scratch.path },
			)
			expect(first.status).toBe(0)
			expect(scratch.read('tmp/units/demo-brief.md')).toContain('# Unit demo — a subject')
			expect(scratch.read('tmp/units/demo-brief.md')).not.toContain('UNIT_ID')
			const second = runSkillScript(BRIEF_SCRIPT, ['--unit', 'demo', '--lane', 'units'], {
				cwd: scratch.path,
			})
			expect(second.status).toBe(0)
			expect(scratch.has('tmp/units/demo-brief-2.md')).toBe(true)
			expect(scratch.read('tmp/units/demo-brief.md')).toContain('a subject')
			const bench = runSkillScript(BRIEF_SCRIPT, ['--unit', 'lane', '--lane', 'codex'], {
				cwd: scratch.path,
			})
			expect(bench.status).toBe(0)
			expect(scratch.has('tmp/codex/lane-brief.md')).toBe(true)
		} finally {
			scratch.destroy()
		}
	})

	it('checks the slash-bearing paths a brief names, reading a backslash as a slash and stripping a line suffix', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-check-' })
		try {
			scratch.write('src/present.ts', '')
			scratch.write('src/other.ts', '')
			scratch.write(
				'b.md',
				`${SECTIONS}\nRead \`src/present.ts:3\`, \`src\\other.ts\`, and \`src/missing.ts:12–14\`, not \`https://example.test/a/b\`, \`tmp/<lane>/x.md\`, \`OWNED_FILES/x\`, or \`README.md\`.\n`,
			)
			const check = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(check.status).toBe(3)
			expect(check.json).toMatchObject({ checked: 3, missing: ['src/missing.ts'], omitted: [] })
			scratch.write('src/missing.ts', '')
			expect(runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path }).status).toBe(
				0,
			)
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a brief that omits the role section or the spawn-nothing sentence, naming each omission', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-sections-' })
		try {
			scratch.write('bare.md', '# Unit x\n\n## Objective\n\nOne outcome.\n')
			const bare = runSkillScript(BRIEF_SCRIPT, ['--check', 'bare.md'], { cwd: scratch.path })
			expect(bare.status).toBe(3)
			expect(bare.json).toMatchObject({
				checked: 0,
				missing: [],
				omitted: [
					'the "## Role and engine" section',
					'the "## Execution" section with the sentence "Perform the assignment yourself and spawn nothing."',
				],
			})
			expect(bare.stderr).toContain('omits the "## Role and engine" section')
			scratch.write(
				'spawn.md',
				'## Role and engine\n\n`opus`. Executor: BENCH_ENGINE.\n\n## Execution\n\nDelegate the work.\n\n## Output\n\nPerform the assignment yourself and spawn nothing.\n',
			)
			const spawn = runSkillScript(BRIEF_SCRIPT, ['--check', 'spawn.md'], { cwd: scratch.path })
			expect(spawn.status).toBe(3)
			expect(spawn.json).toMatchObject({
				omitted: [
					'the sentence "Perform the assignment yourself and spawn nothing." under "## Execution"',
				],
			})
			scratch.write('whole.md', SECTIONS.replace(/\n/gu, '\r\n'))
			const whole = runSkillScript(BRIEF_SCRIPT, ['--check', 'whole.md'], { cwd: scratch.path })
			expect(whole.status).toBe(0)
			expect(whole.json).toMatchObject({ checked: 0, missing: [], omitted: [] })
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a brief whose role section names no executor value, and accepts a child task', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-executor-' })
		try {
			scratch.write('none.md', SECTIONS.replace(' Executor: NATIVE_SUBAGENT.', ''))
			const none = runSkillScript(BRIEF_SCRIPT, ['--check', 'none.md'], { cwd: scratch.path })
			expect(none.status).toBe(3)
			expect(none.json).toMatchObject({
				omitted: [
					'an executor under "## Role and engine": one of NATIVE_SUBAGENT, CHILD_TASK, BENCH_ENGINE, BRIDGE_DRIVER',
				],
			})
			expect(none.stderr).toContain('omits an executor under "## Role and engine"')
			scratch.write('child.md', CHARTERED)
			const child = runSkillScript(BRIEF_SCRIPT, ['--check', 'child.md'], { cwd: scratch.path })
			expect(child.status).toBe(0)
			expect(child.json).toMatchObject({ omitted: [] })
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a child-task brief that names no charter path, and accepts a native brief without one', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-charter-' })
		try {
			scratch.write('bare.md', SECTIONS.replace('NATIVE_SUBAGENT', 'CHILD_TASK'))
			const bare = runSkillScript(BRIEF_SCRIPT, ['--check', 'bare.md'], { cwd: scratch.path })
			expect(bare.status).toBe(3)
			expect(bare.json).toMatchObject({
				missing: [],
				omitted: [
					'a charter path under "## Role and engine" for CHILD_TASK: .claude/agents/<role>.md, .codex/agents/<role>.toml, or .gemini/agents/<role>.md',
				],
			})
			expect(bare.stderr).toContain('omits a charter path under "## Role and engine"')
			scratch.write(
				'elsewhere.md',
				`${SECTIONS.replace('NATIVE_SUBAGENT', 'CHILD_TASK')}\n## Output\n\nFollow \`.claude/agents/reviewer.md\`.\n`,
			)
			const elsewhere = runSkillScript(BRIEF_SCRIPT, ['--check', 'elsewhere.md'], {
				cwd: scratch.path,
			})
			expect(elsewhere.status).toBe(3)
			scratch.write('native.md', SECTIONS)
			const native = runSkillScript(BRIEF_SCRIPT, ['--check', 'native.md'], { cwd: scratch.path })
			expect(native.status).toBe(0)
			expect(native.json).toMatchObject({ missing: [], omitted: [] })
		} finally {
			scratch.destroy()
		}
	})

	it('resolves a law path against the canon beside the script, never against a pointer copy in the working directory', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-law-' })
		try {
			scratch.write('.agents/skills/orkestrel-ghost/SKILL.md', 'A pointer copy.\n')
			scratch.write(
				'b.md',
				`${CHARTERED}\nRead \`.agents/orchestration.md\` and \`.agents/skills/orkestrel-ghost/SKILL.md\`.\n`,
			)
			const check = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(check.status).toBe(3)
			expect(check.json).toMatchObject({
				checked: 3,
				missing: ['.agents/skills/orkestrel-ghost/SKILL.md'],
				canon: resolve(WORKSPACE_ROOT),
			})
		} finally {
			scratch.destroy()
		}
	})

	it('reads a rule id of a namespace the lint configuration names as no path, and refuses it with no configuration', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-rules-' })
		try {
			scratch.write(
				'b.md',
				`${SECTIONS}\nKeep \`policy/no-test-helper\`, \`vitest/expect-expect\`, \`policy/no-test-helper/x\`, and \`src/core-thing\`.\n`,
			)
			const bare = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(bare.status).toBe(3)
			expect(bare.json).toMatchObject({
				checked: 4,
				missing: [
					'policy/no-test-helper',
					'policy/no-test-helper/x',
					'src/core-thing',
					'vitest/expect-expect',
				],
			})
			scratch.write(
				LINT,
				JSON.stringify({
					plugins: ['vitest'],
					jsPlugins: [{ name: 'policy', specifier: './configs/policy.ts' }],
				}),
			)
			const configured = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(configured.status).toBe(3)
			expect(configured.json).toMatchObject({
				checked: 2,
				missing: ['policy/no-test-helper/x', 'src/core-thing'],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('refuses with exit 2, naming the root, when a brief names a law path and the canon root holds no canon', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-canon-' })
		try {
			scratch.write(
				'copy/skills/orkestrel-dispatch/scripts/brief.ts',
				readFileSync(join(WORKSPACE_ROOT, BRIEF_SCRIPT), 'utf8'),
			)
			const copy = join(scratch.path, 'copy', 'skills', 'orkestrel-dispatch', 'scripts', 'brief.ts')
			scratch.write('law.md', `${CHARTERED}\nRead \`.agents/orchestration.md\`.\n`)
			scratch.write('plain.md', `${SECTIONS}\nRead \`src/present.ts\`.\n`)
			scratch.write('src/present.ts', '')
			const absent = runScriptFile(copy, ['--check', 'law.md'], { cwd: scratch.path })
			expect(absent.status).toBe(2)
			expect(absent.stdout).toBe('')
			expect(absent.stderr).toContain(`brief: no canon at ${realpathSync(scratch.path)}: `)
			expect(absent.stderr).toContain(`${join('.agents', 'orchestration.md')} is absent`)
			const plain = runScriptFile(copy, ['--check', 'plain.md'], { cwd: scratch.path })
			expect(plain.status).toBe(0)
			scratch.write('.agents/orchestration.md', '# Orchestration\n')
			scratch.write('.claude/agents/reviewer.md', '# Reviewer\n')
			const present = runScriptFile(copy, ['--check', 'law.md'], { cwd: scratch.path })
			expect(present.status).toBe(0)
			expect(present.json).toMatchObject({ missing: [], canon: realpathSync(scratch.path) })
		} finally {
			scratch.destroy()
		}
	})

	it('reads an absent path after the end of the Owned item as missing, not declared', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-owned-' })
		try {
			scratch.write(
				'b.md',
				`${SECTIONS}\n## Scope\n\n- **Owned.** \`src/created.ts\`.\n\n**Off-limits.** \`src/typo.ts\`.\n* **Shared.** \`src/shared.ts\`.\n`,
			)
			const check = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(check.status).toBe(3)
			expect(check.json).toMatchObject({
				missing: ['src/shared.ts', 'src/typo.ts'],
				declared: ['src/created.ts'],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('admits an absent path the Output section or the Owned item declares, listing it as declared, and refuses any other absent path', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-declared-' })
		try {
			scratch.write('src/present.ts', '')
			scratch.write('b.md', `${SECTIONS}\n${DECLARED}`)
			const check = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(check.status).toBe(3)
			expect(check.json).toMatchObject({
				checked: 4,
				missing: ['src/forbidden.ts'],
				declared: ['src/created.ts', 'tmp/units/demo-report.md'],
			})
			scratch.write('src/forbidden.ts', '')
			scratch.write('src/created.ts', '')
			const later = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(later.status).toBe(0)
			expect(later.json).toMatchObject({ missing: [], declared: ['tmp/units/demo-report.md'] })
		} finally {
			scratch.destroy()
		}
	})

	it('accepts a brief written from the template on its sections once one executor is chosen', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-template-' })
		try {
			expect(
				runSkillScript(BRIEF_SCRIPT, ['--unit', 'demo', '--lane', 'units'], { cwd: scratch.path })
					.status,
			).toBe(0)
			const unchosen = runSkillScript(BRIEF_SCRIPT, ['--check', 'tmp/units/demo-brief.md'], {
				cwd: scratch.path,
			})
			expect(unchosen.status).toBe(3)
			expect(unchosen.json).toMatchObject({
				omitted: [
					'one executor under "## Role and engine", not NATIVE_SUBAGENT, CHILD_TASK, BENCH_ENGINE, BRIDGE_DRIVER',
				],
			})
			const written = scratch.read('tmp/units/demo-brief.md') ?? ''
			scratch.write(
				'tmp/units/demo-brief.md',
				written.replace(/Executor: [A-Z_ |]+\./u, 'Executor: CHILD_TASK.'),
			)
			const check = runSkillScript(BRIEF_SCRIPT, ['--check', 'tmp/units/demo-brief.md'], {
				cwd: scratch.path,
			})
			expect(check.json).toMatchObject({ omitted: [] })
			expect(check.stdout).toContain('.claude/agents/ROLE.md')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unknown lane, a malformed unit, a directory as the check target, a flag with no value, and two modes', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-usage-' })
		try {
			scratch.ensure('adir')
			const moon = runSkillScript(BRIEF_SCRIPT, ['--unit', 'demo', '--lane', 'moon'], {
				cwd: scratch.path,
			})
			expect(moon.status).toBe(64)
			expect(moon.stderr).toContain(
				'--lane takes units, cursor, codex, claude, or gemini, not "moon"',
			)
			const slash = runSkillScript(BRIEF_SCRIPT, ['--unit', 'no/slash', '--lane', 'units'], {
				cwd: scratch.path,
			})
			expect(slash.status).toBe(64)
			expect(slash.stderr).toContain(
				'--unit takes letters, digits, dots, underscores, and hyphens, not "no/slash"',
			)
			expect(runSkillScript(BRIEF_SCRIPT, ['--check', 'adir'], { cwd: scratch.path }).status).toBe(
				64,
			)
			expect(
				runSkillScript(BRIEF_SCRIPT, ['--check', 'absent.md'], { cwd: scratch.path }).status,
			).toBe(64)
			expect(
				runSkillScript(BRIEF_SCRIPT, ['--unit', '--lane', 'units'], { cwd: scratch.path }).status,
			).toBe(64)
			expect(runSkillScript(BRIEF_SCRIPT, [], { cwd: scratch.path }).status).toBe(64)
			const two = runSkillScript(
				BRIEF_SCRIPT,
				['--check', 'absent.md', '--unit', 'demo', '--lane', 'units'],
				{ cwd: scratch.path },
			)
			expect(two.status).toBe(64)
			expect(two.stderr).toContain('--check and --unit are two modes')
			expect(scratch.has('tmp/units')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	describe('the path reader', () => {
		it('reads a slash-bearing repository path and refuses a URL, a placeholder, a glob, and a flag form', () => {
			for (const token of ['src/a.ts', 'tmp/units/x-brief.md', '.agents/skills/x', '~/a/b']) {
				expect({ token, path: readsAsPath(token) }).toEqual({ token, path: true })
			}
			for (const token of [
				'https://example.test/a/b',
				'tmp/<lane>/x.md',
				'src/*.ts',
				'a/{b}',
				'with space/x',
				'OWNED_FILES/x',
				'@orkestrel/contract/server',
				'-x/y',
				'$HOME/x',
				'README.md',
				'a/b:c',
				'',
			]) {
				expect({ token, path: readsAsPath(token) }).toEqual({ token, path: false })
			}
		})

		it('extracts each distinct path once, sorted, reading a backslash as a slash and dropping a line suffix', () => {
			const content =
				'Read `src/b.ts`, `src\\a.ts:3`, `src/b.ts:1-2`, `src/c.ts:4–6`, `plain`, and `https://x.test/y/z`.\n'
			expect(extractPaths(content)).toEqual(['src/a.ts', 'src/b.ts', 'src/c.ts'])
			expect(extractPaths('no backticks src/a.ts here')).toEqual([])
			expect(extractPaths('')).toEqual([])
		})
	})

	describe('the section reader', () => {
		it('reads a level-two section up to the next one, across line endings, and nothing for an absent heading', () => {
			const content =
				'# T\r\n## Execution  \r\nfirst\r\n### Sub\r\nsecond\r\n## Output\r\nlater\r\n'
			expect(extractSection(content, '## Execution')).toBe('first\n### Sub\nsecond')
			expect(extractSection(content, '## Output')).toBe('later\n')
			expect(extractSection(content, '## Role and engine')).toBeUndefined()
			expect(extractSection('## Executions\n', '## Execution')).toBeUndefined()
			expect(extractSection('', '## Execution')).toBeUndefined()
		})

		it('names each omission in requirement order and reads a sentence wrapped across lines', () => {
			expect(scanOmissions(SECTIONS, REQUIREMENTS)).toEqual([])
			expect(
				scanOmissions(
					'## Role and engine\n\n## Execution\n\nPerform the assignment\nyourself and spawn nothing.\n',
					REQUIREMENTS,
				),
			).toEqual([])
			expect(scanOmissions('## Execution\n', REQUIREMENTS)).toEqual([
				'the "## Role and engine" section',
				'the sentence "Perform the assignment yourself and spawn nothing." under "## Execution"',
			])
			expect(scanOmissions('anything', [])).toEqual([])
		})

		it('requires the sections the template carries, with the sentence written as the template writes it', () => {
			const template = readFileSync(TEMPLATE, 'utf8')
			expect(scanOmissions(template, REQUIREMENTS)).toEqual([])
			const role = extractSection(template, '## Role and engine') ?? ''
			expect(EXECUTORS.filter((executor) => !role.includes(executor))).toEqual([])
			expect(scanExecutor(template, EXECUTORS)).toEqual([
				`one executor under "## Role and engine", not ${EXECUTORS.join(', ')}`,
			])
			expect(extractPaths(role).filter((path) => CHARTER.test(path))).toEqual([
				'.claude/agents/ROLE.md',
				'.codex/agents/ROLE.toml',
				'.gemini/agents/ROLE.md',
			])
			expect(scanCharter(template)).toEqual([])
		})

		it('reads an executor value as a whole word inside the role section alone', () => {
			const omission = [
				'an executor under "## Role and engine": one of NATIVE_SUBAGENT, CHILD_TASK, BENCH_ENGINE, BRIDGE_DRIVER',
			]
			for (const executor of EXECUTORS) {
				expect(scanExecutor(`## Role and engine\n\nExecutor: ${executor}.\n`, EXECUTORS)).toEqual(
					[],
				)
			}
			expect(scanExecutor('## Role and engine\n\nExecutor: CHILD_TASKS.\n', EXECUTORS)).toEqual(
				omission,
			)
			expect(scanExecutor('## Role and engine\n\nExecutor: MY_CHILD_TASK.\n', EXECUTORS)).toEqual(
				omission,
			)
			expect(
				scanExecutor('## Role and engine\n\n`opus`.\n\n## Output\n\nCHILD_TASK\n', EXECUTORS),
			).toEqual(omission)
			expect(
				scanExecutor('## Role and engine\n\nExecutor: CHILD_TASK or BENCH_ENGINE.\n', EXECUTORS),
			).toEqual(['one executor under "## Role and engine", not CHILD_TASK, BENCH_ENGINE'])
			expect(scanExecutor('## Execution\n', EXECUTORS)).toEqual([])
			expect(scanExecutor('## Role and engine\n', [])).toEqual([])
		})

		it('requires a charter path in the role section of a child-task brief alone', () => {
			const omission = [
				'a charter path under "## Role and engine" for CHILD_TASK: .claude/agents/<role>.md, .codex/agents/<role>.toml, or .gemini/agents/<role>.md',
			]
			expect(scanCharter(CHARTERED)).toEqual([])
			expect(
				scanCharter(CHARTERED.replace('.claude/agents/reviewer.md', '.codex/agents/reviewer.toml')),
			).toEqual([])
			expect(
				scanCharter(CHARTERED.replace('.claude/agents/reviewer.md', '.gemini/agents/reviewer.md')),
			).toEqual([])
			expect(scanCharter(CHARTERED.replace('`.claude/agents/reviewer.md`', 'none'))).toEqual(
				omission,
			)
			expect(
				scanCharter(
					CHARTERED.replace('.claude/agents/reviewer.md', '.claude/agents/x/reviewer.md'),
				),
			).toEqual(omission)
			expect(
				scanCharter(CHARTERED.replace('.claude/agents/reviewer.md', '.claude/rules/tests.md')),
			).toEqual(omission)
			expect(scanCharter(SECTIONS)).toEqual([])
			expect(scanCharter('## Execution\n\nCHILD_TASK\n')).toEqual([])
			expect(
				[
					'.claude/agents/opus.md',
					'.codex/agents/opus.toml',
					'.gemini/agents/opus.md',
					'.gemini/agents/neon.md',
				].map((path) => CHARTER.test(path)),
			).toEqual([true, true, true, true])
			expect(
				['.claude/agents/opus.toml', '.gemini/agents/opus.toml', 'claude/agents/opus.md'].map(
					(path) => CHARTER.test(path),
				),
			).toEqual([false, false, false])
		})

		it('reads the Owned item through its nested list or on its own line, and stops at the next item', () => {
			const scope = extractSection(DECLARED, '## Scope') ?? ''
			expect(extractItem(scope, '**Owned.**')).toBe(
				'- **Owned.**\n  - `src/created.ts`.\n  - `src/present.ts`.',
			)
			expect(
				extractItem('- **Owned.** `src/a.ts`.\n- **Off-limits.** `src/b.ts`.', '**Owned.**'),
			).toBe('- **Owned.** `src/a.ts`.')
			expect(extractItem('- **Off-limits.** `src/b.ts`.', '**Owned.**')).toBe('')
			expect(extractDeclared(DECLARED)).toEqual([
				'src/created.ts',
				'src/present.ts',
				'tmp/units/demo-report.md',
			])
			expect(extractDeclared(DECLARED.replace(/\n/gu, '\r\n'))).toEqual([
				'src/created.ts',
				'src/present.ts',
				'tmp/units/demo-report.md',
			])
			expect(extractDeclared('Write `tmp/units/x-report.md`.\n')).toEqual([])
		})

		it('ends the Owned item at a list item of any marker and at an unindented block after a blank line', () => {
			const owned = '- **Owned.** `src/a.ts`.'
			for (const next of [
				'* **Off-limits.** `src/typo.ts`.',
				'+ **Off-limits.** `src/typo.ts`.',
				'1. **Off-limits.** `src/typo.ts`.',
				'- **Off-limits.** `src/typo.ts`.',
			]) {
				expect({ next, item: extractItem(`${owned}\n${next}`, '**Owned.**') }).toEqual({
					next,
					item: owned,
				})
			}
			expect(extractItem(`${owned}\n\n**Off-limits.** \`src/typo.ts\`.`, '**Owned.**')).toBe(
				`${owned}\n`,
			)
			expect(
				extractItem(
					'- **Owned.**\n\n  - `src/a.ts`.\n\n  - `src/b.ts`.\n  continued `src/c.ts`.\n- **Off-limits.** `src/typo.ts`.',
					'**Owned.**',
				),
			).toBe('- **Owned.**\n\n  - `src/a.ts`.\n\n  - `src/b.ts`.\n  continued `src/c.ts`.')
			expect(extractItem(`${owned}\nlazy \`src/d.ts\`.`, '**Owned.**')).toBe(
				`${owned}\nlazy \`src/d.ts\`.`,
			)
		})
	})

	describe('the canon marker', () => {
		it('matches a canon root that holds the marker file, in the checkout form and the host-tree form', () => {
			const scratch = createScratch({ prefix: 'orkestrel-brief-marker-' })
			try {
				scratch.write(`checkout/${MARKER}`, '# Orchestration\n')
				scratch.write('host/agents/orchestration.md', '# Orchestration\n')
				scratch.ensure(`folder/${MARKER}`)
				const checkout = join(scratch.path, 'checkout')
				const host = join(scratch.path, 'host')
				expect([
					matchesCanon({ root: checkout, dotted: true }),
					matchesCanon({ root: host, dotted: false }),
				]).toEqual([true, true])
				expect([
					matchesCanon({ root: checkout, dotted: false }),
					matchesCanon({ root: host, dotted: true }),
					matchesCanon({ root: join(scratch.path, 'folder'), dotted: true }),
					matchesCanon({ root: join(scratch.path, 'absent'), dotted: true }),
				]).toEqual([false, false, false, false])
				expect(MARKER.startsWith(LAW[0] ?? '')).toBe(true)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the rule reader', () => {
		it('reads each namespace a plugins list, a named js plugin, or a rule key names, overrides included', () => {
			const text = JSON.stringify({
				plugins: ['import', 7],
				jsPlugins: [
					{ name: 'policy', specifier: './p.ts' },
					'./unnamed.ts',
					{ specifier: './x.ts' },
				],
				rules: { '@typescript-eslint/no-explicit-any': 'error', 'no-var': 'error' },
				overrides: [{ plugins: ['vitest'], rules: { 'unicorn/no-null': 'off' } }, 'stray'],
			})
			expect([...readNamespaces(text)].sort()).toEqual([
				'@typescript-eslint',
				'import',
				'policy',
				'unicorn',
				'vitest',
			])
			expect([...readNamespaces(undefined)]).toEqual([])
			expect([...readNamespaces('{ "plugins": [')]).toEqual([])
			expect([...readNamespaces('["vitest"]')]).toEqual([])
			expect([...readNamespaces('{ "plugins": "vitest", "rules": [] }')]).toEqual([])
		})

		it('parses a JSON object and nothing else', () => {
			expect(parseConfig('{"a":1}')).toEqual({ a: 1 })
			for (const text of [undefined, '', 'null', '[]', '3', '{']) {
				expect({ text, config: parseConfig(text) }).toEqual({ text, config: undefined })
			}
			expect([{}, { a: 1 }].map(isRecord)).toEqual([true, true])
			expect([null, [], 'a', 1, undefined].map(isRecord)).toEqual([
				false,
				false,
				false,
				false,
				false,
			])
		})

		it('reads one namespace and one kebab-case rule name as a rule id', () => {
			const namespaces = new Set(['policy', 'vitest'])
			for (const token of ['policy/no-test-helper', 'vitest/expect-expect', 'policy/a1']) {
				expect({ token, rule: readsAsRule(token, namespaces) }).toEqual({ token, rule: true })
			}
			for (const token of [
				'policy/no-test-helper/x',
				'src/core',
				'policy/No-Test',
				'policy/a.ts',
				'policy/',
				'policy/-a',
				'vitest/a--b',
			]) {
				expect({ token, rule: readsAsRule(token, namespaces) }).toEqual({ token, rule: false })
			}
			expect(readsAsRule('policy/no-test-helper', new Set())).toBe(false)
		})
	})

	describe('the law resolver', () => {
		it('resolves a law path under the canon root, dropping each opening dot for the host tree, and leaves any other path alone', () => {
			const checkout = { root: join('r'), dotted: true }
			const host = { root: join('r', 'dist', 'host'), dotted: false }
			expect(resolveLaw('.agents/orchestration.md', checkout)).toBe(
				join('r', '.agents', 'orchestration.md'),
			)
			expect(resolveLaw('.claude/agents/reviewer.md', host)).toBe(
				join('r', 'dist', 'host', 'claude', 'agents', 'reviewer.md'),
			)
			expect(resolveLaw('.agents/skills/orkestrel-dispatch/agents/openai.yaml', host)).toBe(
				join(
					'r',
					'dist',
					'host',
					'agents',
					'skills',
					'orkestrel-dispatch',
					'agents',
					'openai.yaml',
				),
			)
			for (const path of [
				'src/a.ts',
				'.claude/settings.json',
				'tmp/units/x.md',
				'../scaffold/AGENTS.md',
			]) {
				expect({ path, law: resolveLaw(path, checkout) }).toEqual({ path, law: undefined })
			}
			expect(LAW.every((prefix) => prefix.startsWith('.'))).toBe(true)
		})

		it('reads the checkout above the source script, and the host tree beside the built twin', () => {
			expect(
				readCanon(resolve('r', '.agents', 'skills', 'orkestrel-dispatch', 'scripts', 'brief.ts')),
			).toEqual({ root: resolve('r'), dotted: true })
			expect(
				readCanon(
					resolve('r', 'dist', 'agents', 'skills', 'orkestrel-dispatch', 'scripts', 'brief.js'),
				),
			).toEqual({ root: resolve('r', 'dist', 'host'), dotted: false })
			expect(CANON).toEqual({ root: resolve(WORKSPACE_ROOT), dotted: true })
		})
	})

	describe('the brief path', () => {
		it('names the first brief, then numbers each successor, and keeps the lane directories and template real', () => {
			const scratch = createScratch({ prefix: 'orkestrel-brief-path-' })
			try {
				expect(resolveBriefPath(scratch.path, 'u')).toBe(join(scratch.path, 'u-brief.md'))
				scratch.write('u-brief.md', '')
				expect(resolveBriefPath(scratch.path, 'u')).toBe(join(scratch.path, 'u-brief-2.md'))
				scratch.write('u-brief-2.md', '')
				expect(resolveBriefPath(scratch.path, 'u')).toBe(join(scratch.path, 'u-brief-3.md'))
				expect(resolveBriefPath(scratch.path, 'other')).toBe(join(scratch.path, 'other-brief.md'))
			} finally {
				scratch.destroy()
			}
			expect(Object.keys(LANES)).toEqual(['units', 'cursor', 'codex', 'claude', 'gemini'])
			expect(existsSync(TEMPLATE)).toBe(true)
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(BRIEF_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
