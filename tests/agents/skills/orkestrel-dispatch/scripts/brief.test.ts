import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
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
	BOARD_PROTOCOL,
	CANON,
	CHARTER,
	CHECKPOINT_LABEL,
	CONTRACT_TOKEN,
	EXECUTORS,
	OPTIONS,
	ROLES,
	extractAcceptanceItems,
	extractCheckpoint,
	extractDeclared,
	extractDeferralRows,
	extractItem,
	extractPaths,
	extractSection,
	isRecord,
	LANES,
	LAW,
	LINT,
	MARKER,
	matchesCanon,
	matchesSource,
	parseArguments,
	parseConfig,
	readBoardAlerts,
	readCanon,
	readNamespaces,
	readsAsPath,
	readsAsRule,
	REQUIREMENTS,
	resolveBriefPath,
	resolveLaw,
	scanCharter,
	scanCheckpoint,
	scanContract,
	scanDeferralProblems,
	scanExecutor,
	scanLadder,
	scanOmissions,
	scanRole,
	scanVerifierChunk,
	scanWriterGate,
	SCOPED_PROOF,
	SOURCE_PATTERN,
	TEMPLATE,
	TYPECHECK_PROOF,
	WIDE_GATE,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/brief.ts'

const ROLE =
	'## Role and engine\n\n`opus` on Opus 5.5. Executor: NATIVE_SUBAGENT.\n\n## Execution\n\nPerform the assignment yourself and spawn nothing.\n'

const VERIFIER_ROLE =
	'## Role and engine\n\n`verifier` on Sonnet 5.5. Executor: NATIVE_SUBAGENT.\n\n## Execution\n\nPerform the assignment yourself and spawn nothing.\n'

const ROLE_ABSENT = `an admitted role under "## Role and engine": one of ${ROLES.join(', ')}`

const SECTIONS = `${ROLE}\n## Acceptance criteria\n\n**Checkpoint.** none.\n`

const CHARTERED =
	'## Role and engine\n\n`reviewer` on Sonnet 5.5. Executor: CHILD_TASK.\n\n**Charter.** `.claude/agents/reviewer.md`.\n\n## Execution\n\nPerform the assignment yourself and spawn nothing.\n\n## Acceptance criteria\n\n**Checkpoint.** none.\n'

const DECLARED =
	'## Context\n\n- **Law.** `src/types.ts`.\n\n## Scope\n\n- **Owned.**\n  - `src/created.ts`.\n  - `src/present.ts`.\n- **Off-limits.** `src/forbidden.ts`.\n\n## Output\n\nWrite `tmp/units/demo-report.md`.\n\n## Acceptance criteria\n\n1. `npx vitest run --project src:core tests/src/created.test.ts` exits 0.\n'

const IMPLEMENTATION =
	'## Context\n\n- **Law.** `src/types.ts`.\n\n## Scope\n\n- **Owned.** `src/greeter.ts`.\n\n## Acceptance criteria\n\n1. `npx vitest run --project src:core tests/src/greeter.test.ts` exits 0.\n2. `npm test` exits 0.\n\n**Checkpoint.** B after the ratification recorded in tmp/units/greeter-ratified.md.\n'

const RATIFYING =
	'## Context\n\n- **Law.** `src/types.ts`.\n\n## Scope\n\n- **Owned.** `src/types.ts` and `src/greeter.ts`.\n\n## Acceptance criteria\n\n1. `npx tsc --noEmit -p configs/src/tsconfig.core.json` and `scaffold surface` report no diagnostic.\n\n**Checkpoint.** A. The unit stops after Types.\n'

const CHECKPOINT_ABSENT = 'a "**Checkpoint.**" line: A, B after <ratification record>, or none'

const CONTRACT_ABSENT =
	'a types.ts contract path for a brief whose Owned item names src/ or app/ source'

const SCOPED_ABSENT =
	'a scoped proof in the numbered "## Acceptance criteria" items of a brief whose Owned item names src/ or app/ source: vitest run, a .test.ts file, or npm run test:<project>'

const TYPECHECK_ABSENT =
	'a type check in the numbered "## Acceptance criteria" items of a Checkpoint A brief whose Owned item names src/ or app/ source: scaffold surface, tsc, or npm run check'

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
					CHECKPOINT_ABSENT,
				],
			})
			expect(bare.stderr).toContain('omits the "## Role and engine" section')
			scratch.write(
				'spawn.md',
				'## Role and engine\n\n`opus`. Executor: BENCH_ENGINE.\n\n## Execution\n\nDelegate the work.\n\n## Output\n\nPerform the assignment yourself and spawn nothing.\n\n**Checkpoint.** none.\n',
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
			scratch.write('src/types.ts', '')
			scratch.write('b.md', `${ROLE}\n${DECLARED}\n**Checkpoint.** none.\n`)
			const check = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(check.status).toBe(3)
			expect(check.json).toMatchObject({
				checked: 5,
				missing: ['src/forbidden.ts'],
				declared: ['src/created.ts', 'tmp/units/demo-report.md'],
				omitted: [],
			})
			scratch.write('src/forbidden.ts', '')
			scratch.write('src/created.ts', '')
			const later = runSkillScript(BRIEF_SCRIPT, ['--check', 'b.md'], { cwd: scratch.path })
			expect(later.status).toBe(0)
			expect(later.json).toMatchObject({
				missing: [],
				declared: ['tmp/units/demo-report.md'],
				omitted: [],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('accepts a brief written from the template on its sections after one role, one executor, and one checkpoint are chosen', () => {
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
					ROLE_ABSENT,
					'one checkpoint after "**Checkpoint.**": A, B after <ratification record>, or none, not "A | B after RATIFICATION | none"',
				],
			})
			const written = scratch.read('tmp/units/demo-brief.md') ?? ''
			scratch.write(
				'tmp/units/demo-brief.md',
				written
					.replace('ROLE on ENGINE', '`reviewer` on ENGINE')
					.replace(/Executor: [A-Z_ |]+\./u, 'Executor: CHILD_TASK.'),
			)
			const executor = runSkillScript(BRIEF_SCRIPT, ['--check', 'tmp/units/demo-brief.md'], {
				cwd: scratch.path,
			})
			expect(executor.status).toBe(3)
			expect(executor.json).toMatchObject({
				omitted: [
					'one checkpoint after "**Checkpoint.**": A, B after <ratification record>, or none, not "A | B after RATIFICATION | none"',
				],
			})
			scratch.write(
				'tmp/units/demo-brief.md',
				(scratch.read('tmp/units/demo-brief.md') ?? '').replace(
					'**Checkpoint.** A | B after RATIFICATION | none.',
					'**Checkpoint.** none.',
				),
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

	it('refuses a brief with no checkpoint line or with the template placeholder, and accepts each chosen checkpoint', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-checkpoint-' })
		try {
			scratch.write('absent.md', ROLE)
			const absent = runSkillScript(BRIEF_SCRIPT, ['--check', 'absent.md'], { cwd: scratch.path })
			expect(absent.status).toBe(3)
			expect(absent.json).toMatchObject({ missing: [], omitted: [CHECKPOINT_ABSENT] })
			expect(absent.stderr).toContain('omits a "**Checkpoint.**" line')
			for (const choice of [
				'A | B after RATIFICATION | none.',
				'B after RATIFICATION.',
				'B.',
				'B after .',
				'Undecided.',
			]) {
				scratch.write('unchosen.md', `${ROLE}\n**Checkpoint.** ${choice}\n`)
				const unchosen = runSkillScript(BRIEF_SCRIPT, ['--check', 'unchosen.md'], {
					cwd: scratch.path,
				})
				expect({ choice, status: unchosen.status }).toEqual({ choice, status: 3 })
			}
			for (const choice of ['A.', 'none.', 'B after the round log.']) {
				scratch.write('chosen.md', `${ROLE}\n**Checkpoint.** ${choice}\n`)
				const chosen = runSkillScript(BRIEF_SCRIPT, ['--check', 'chosen.md'], {
					cwd: scratch.path,
				})
				expect({ choice, status: chosen.status, json: chosen.json }).toMatchObject({
					choice,
					status: 0,
					json: { omitted: [] },
				})
			}
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an implementation brief with no contract path, no scoped proof, or a tree-wide gate before its scoped proof', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-ladder-' })
		try {
			scratch.write('src/types.ts', '')
			scratch.write('whole.md', `${VERIFIER_ROLE}\n${IMPLEMENTATION}`)
			const whole = runSkillScript(BRIEF_SCRIPT, ['--check', 'whole.md'], { cwd: scratch.path })
			expect(whole.status).toBe(0)
			expect(whole.json).toMatchObject({
				missing: [],
				declared: ['src/greeter.ts'],
				omitted: [],
			})
			scratch.write(
				'contract.md',
				VERIFIER_ROLE +
					IMPLEMENTATION.replace('- **Law.** `src/types.ts`.', '- **Law.** `AGENTS.md`.'),
			)
			const contract = runSkillScript(BRIEF_SCRIPT, ['--check', 'contract.md'], {
				cwd: scratch.path,
			})
			expect(contract.status).toBe(3)
			expect(contract.json).toMatchObject({ missing: [], omitted: [CONTRACT_ABSENT] })
			expect(contract.stderr).toContain('omits a types.ts contract path')
			scratch.write(
				'unscoped.md',
				VERIFIER_ROLE + IMPLEMENTATION.replace(/^1\. `npx vitest[^\n]*\n/mu, ''),
			)
			const unscoped = runSkillScript(BRIEF_SCRIPT, ['--check', 'unscoped.md'], {
				cwd: scratch.path,
			})
			expect(unscoped.status).toBe(3)
			expect(unscoped.json).toMatchObject({ missing: [], omitted: [SCOPED_ABSENT] })
			scratch.write(
				'wide.md',
				VERIFIER_ROLE + IMPLEMENTATION.replace('1. `npx', '0. `npm test` exits 0.\n1. `npx'),
			)
			const wide = runSkillScript(BRIEF_SCRIPT, ['--check', 'wide.md'], { cwd: scratch.path })
			expect(wide.status).toBe(3)
			expect(wide.json).toMatchObject({
				missing: [],
				omitted: ['a scoped proof before the tree-wide gate "npm test"'],
			})
			scratch.write(
				'build.md',
				VERIFIER_ROLE + IMPLEMENTATION.replace('1. `npx', '0. `npm run build` exits 0.\n1. `npx'),
			)
			const build = runSkillScript(BRIEF_SCRIPT, ['--check', 'build.md'], { cwd: scratch.path })
			expect(build.status).toBe(3)
			expect(build.json).toMatchObject({
				omitted: ['a scoped proof before the tree-wide gate "npm run build"'],
			})
		} finally {
			scratch.destroy()
		}
	})

	it('reads the proofs from the numbered acceptance criteria alone, past template boilerplate, an owned test path, and a Context mention', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-items-' })
		try {
			scratch.write('src/types.ts', '')
			const line = readFileSync(TEMPLATE, 'utf8')
				.split(/\r\n|\n/u)
				.find((entry) => entry.startsWith(CHECKPOINT_LABEL))
			const boilerplate = (line ?? '').replace('A | B after RATIFICATION | none.', 'A.')
			expect(boilerplate).toMatch(/^\*\*Checkpoint\.\*\* A\. .*`scaffold surface`/u)
			const ratify = `${ROLE}\n## Context\n\n- **Law.** \`src/types.ts\`.\n\n## Scope\n\n- **Owned.** \`src/core/Greeter.ts\`.\n\n## Acceptance criteria\n\n1. \`npx vitest run tests/a.test.ts\` exits 0.\n\n${boilerplate}\n`
			scratch.write('ratify.md', ratify)
			const unchecked = runSkillScript(BRIEF_SCRIPT, ['--check', 'ratify.md'], {
				cwd: scratch.path,
			})
			expect(unchecked.status).toBe(3)
			expect(unchecked.json).toMatchObject({ missing: [], omitted: [TYPECHECK_ABSENT] })
			scratch.write('checked.md', ratify.replace('npx vitest run tests/a.test.ts', 'npx tsc'))
			const checked = runSkillScript(BRIEF_SCRIPT, ['--check', 'checked.md'], { cwd: scratch.path })
			expect(checked.status).toBe(0)
			const owned =
				'## Context\n\n- **Law.** `src/types.ts`.\n\n## Scope\n\n- **Owned.** `src/core/Greeter.ts` and `tests/src/core/Greeter.test.ts`.\n\n## Acceptance criteria\n\n'
			scratch.write(
				'wide.md',
				`${VERIFIER_ROLE}\n${owned}1. \`npm test\` exits 0.\n\n**Checkpoint.** none.\n`,
			)
			const wide = runSkillScript(BRIEF_SCRIPT, ['--check', 'wide.md'], { cwd: scratch.path })
			expect(wide.status).toBe(3)
			expect(wide.json).toMatchObject({ missing: [], omitted: [SCOPED_ABSENT] })
			scratch.write(
				'ordered.md',
				`${VERIFIER_ROLE}\n${owned.replace('- **Law.**', '- **Evidence.** `npm test` exits 1.\n- **Law.**')}1. \`npx vitest run --project src:core tests/src/core/Greeter.test.ts\` exits 0.\n2. \`npm test\` exits 0.\n\n**Checkpoint.** none.\n`,
			)
			const ordered = runSkillScript(BRIEF_SCRIPT, ['--check', 'ordered.md'], { cwd: scratch.path })
			expect(ordered.status).toBe(0)
			expect(ordered.json).toMatchObject({ missing: [], omitted: [] })
		} finally {
			scratch.destroy()
		}
	})

	it('admits a Checkpoint A implementation brief that names a type check and no Vitest run, and refuses one that names no type check', () => {
		const scratch = createScratch({ prefix: 'orkestrel-brief-ratify-' })
		try {
			scratch.write('ratify.md', `${ROLE}\n${RATIFYING}`)
			const ratify = runSkillScript(BRIEF_SCRIPT, ['--check', 'ratify.md'], { cwd: scratch.path })
			expect(ratify.status).toBe(0)
			expect(ratify.json).toMatchObject({
				missing: [],
				declared: ['src/greeter.ts', 'src/types.ts'],
				omitted: [],
			})
			expect(RATIFYING).not.toContain('vitest')
			scratch.write(
				'unchecked.md',
				ROLE + RATIFYING.replace(/`npx tsc[^\n]*report/u, 'The contract reports'),
			)
			const unchecked = runSkillScript(BRIEF_SCRIPT, ['--check', 'unchecked.md'], {
				cwd: scratch.path,
			})
			expect(unchecked.status).toBe(3)
			expect(unchecked.json).toMatchObject({ omitted: [TYPECHECK_ABSENT] })
			scratch.write(
				'guide.md',
				`${SECTIONS}\n## Scope\n\n- **Owned.** \`guides/greeter.md\` and \`tests/src/greeter.test.ts\`.\n`,
			)
			const guide = runSkillScript(BRIEF_SCRIPT, ['--check', 'guide.md'], { cwd: scratch.path })
			expect(guide.status).toBe(0)
			expect(guide.json).toMatchObject({ omitted: [] })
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
			expect(extractCheckpoint(template)).toBe('A | B after RATIFICATION | none')
			expect(scanCheckpoint(template)).toEqual([
				'one checkpoint after "**Checkpoint.**": A, B after <ratification record>, or none, not "A | B after RATIFICATION | none"',
			])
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

	describe('the checkpoint and proof readers', () => {
		it('reads the first sentence after the first checkpoint label, across line endings, and nothing without a label', () => {
			expect(extractCheckpoint('**Checkpoint.** A. Under `A`, stop.\n')).toBe('A')
			expect(extractCheckpoint('x\r\n  **Checkpoint.** none.\r\n**Checkpoint.** A.\r\n')).toBe(
				'none',
			)
			expect(extractCheckpoint('**Checkpoint.** B after `tmp/x.md`. Start at Implement.')).toBe(
				'B after `tmp/x.md`',
			)
			expect(extractCheckpoint('**Checkpoint.**\n')).toBe('')
			expect(extractCheckpoint('Checkpoint: A.\n')).toBeUndefined()
			expect(extractCheckpoint('')).toBeUndefined()
		})

		it('admits A, none, and B after a ratification record, and refuses every other choice', () => {
			for (const line of [
				'**Checkpoint.** A.',
				'**Checkpoint.** none.',
				'**Checkpoint.** B after the record in tmp/units/x-ratified.md.',
			]) {
				expect({ line, omitted: scanCheckpoint(line) }).toEqual({ line, omitted: [] })
			}
			expect(scanCheckpoint('Executor: CHILD_TASK.\n')).toEqual([CHECKPOINT_ABSENT])
			for (const [line, choice] of [
				['**Checkpoint.** A | B after RATIFICATION | none.', 'A | B after RATIFICATION | none'],
				['**Checkpoint.** B after RATIFICATION.', 'B after RATIFICATION'],
				['**Checkpoint.** B after the record | none.', 'B after the record | none'],
				['**Checkpoint.** B.', 'B'],
				['**Checkpoint.** a.', 'a'],
				['**Checkpoint.** None.', 'None'],
				['**Checkpoint.**', ''],
			] as const) {
				expect({ line, omitted: scanCheckpoint(line) }).toEqual({
					line,
					omitted: [
						`one checkpoint after "**Checkpoint.**": A, B after <ratification record>, or none, not ${JSON.stringify(choice)}`,
					],
				})
			}
		})

		it('reads implementation source from the Owned item alone', () => {
			for (const path of [
				'src/core/types.ts',
				'src/a.tsx',
				'src/a.mts',
				'src/a.cts',
				'app/vue/App.vue',
			]) {
				expect({ path, source: SOURCE_PATTERN.test(path) }).toEqual({ path, source: true })
			}
			for (const path of [
				'tests/src/a.test.ts',
				'src/styles/index.scss',
				'guides/a.md',
				'configs/policy.ts',
				'.agents/skills/x/scripts/a.ts',
				'srcs/a.ts',
			]) {
				expect({ path, source: SOURCE_PATTERN.test(path) }).toEqual({ path, source: false })
			}
			expect(matchesSource(IMPLEMENTATION)).toBe(true)
			expect(matchesSource(DECLARED)).toBe(true)
			expect(matchesSource(DECLARED.replace('- **Owned.**', '- **Shared (report-only).**'))).toBe(
				false,
			)
			expect(matchesSource('## Context\n\n- **Law.** `src/a.ts`.\n')).toBe(false)
		})

		it('requires a types.ts contract path of an implementation brief alone', () => {
			expect(scanContract(IMPLEMENTATION, extractPaths(IMPLEMENTATION))).toEqual([])
			const owned = ['src/greeter.ts']
			expect(scanContract(IMPLEMENTATION, owned)).toEqual([CONTRACT_ABSENT])
			expect(scanContract(`${IMPLEMENTATION}\`types.ts:4\``, owned)).toEqual([])
			expect(scanContract(`${IMPLEMENTATION}\`src/types.tsx\``, owned)).toEqual([CONTRACT_ABSENT])
			expect(scanContract(SECTIONS, [])).toEqual([])
			for (const text of ['`types.ts`', '`types.ts:4`', '`types.ts:4-9`', '`types.ts:4–9`']) {
				expect({ text, token: CONTRACT_TOKEN.test(text) }).toEqual({ text, token: true })
			}
			for (const text of ['types.ts', '`src/types.tsx`', '`types.ts:`', '`types.tsx`']) {
				expect({ text, token: CONTRACT_TOKEN.test(text) }).toEqual({ text, token: false })
			}
		})

		it('extracts the numbered acceptance criteria and their continuations, and nothing after them', () => {
			expect(extractAcceptanceItems(IMPLEMENTATION)).toBe(
				'1. `npx vitest run --project src:core tests/src/greeter.test.ts` exits 0.\n2. `npm test` exits 0.',
			)
			expect(
				extractAcceptanceItems(
					'## Acceptance criteria\r\n\r\nRun these.\r\n\r\n1. First\r\n   indented `npm test`\r\nlazy line\r\n\r\n2. Second\r\n\r\n**Observations, not criteria.** `npm test`.\r\n\r\n**Checkpoint.** A.\r\n',
				),
			).toBe('1. First\n   indented `npm test`\nlazy line\n\n2. Second')
			expect(
				extractAcceptanceItems(
					'## Acceptance criteria\n\n1. One\n\n## Review evidence\n\n2. Two\n',
				),
			).toBe('1. One')
			expect(extractAcceptanceItems(SECTIONS)).toBe('')
			expect(extractAcceptanceItems('## Context\n\n1. `npm test` exits 0.\n')).toBe('')
			expect(extractAcceptanceItems('')).toBe('')
		})

		it('requires a type check under Checkpoint A and a scoped proof before any tree-wide gate otherwise', () => {
			expect(scanLadder(RATIFYING, 'A')).toEqual([])
			expect(scanLadder(RATIFYING, 'none')).toEqual([SCOPED_ABSENT])
			expect(scanLadder(IMPLEMENTATION, 'A')).toEqual([TYPECHECK_ABSENT])
			expect(scanLadder(IMPLEMENTATION, undefined)).toEqual([])
			expect(scanLadder(`${IMPLEMENTATION}Run \`npm run test:src:core\`.\n`, 'none')).toEqual([])
			expect(
				scanLadder(IMPLEMENTATION.replace('## Scope', 'Run `npm test`.\n\n## Scope'), 'none'),
			).toEqual([])
			expect(
				scanLadder(IMPLEMENTATION.replace('1. `npx', '0. `npm test` exits 0.\n1. `npx'), 'none'),
			).toEqual(['a scoped proof before the tree-wide gate "npm test"'])
			expect(
				scanLadder(IMPLEMENTATION.replace(/^1\. `npx[^\n]*\n/mu, ''), 'B after the record'),
			).toEqual([SCOPED_ABSENT])
			expect(
				scanLadder(RATIFYING.replace(/`npx tsc[^\n]*report/u, 'The contract reports'), 'A'),
			).toEqual([TYPECHECK_ABSENT])
			expect(scanLadder(SECTIONS, 'none')).toEqual([])
			expect(scanLadder(SECTIONS, 'A')).toEqual([])
			for (const text of [
				'npx tsc --noEmit',
				'npm run check',
				'npm run check:skills',
				'scaffold surface',
			]) {
				expect({ text, check: TYPECHECK_PROOF.test(text) }).toEqual({ text, check: true })
			}
			for (const text of ['tsconfig.json', 'npm run checkout', 'scaffold surfaces']) {
				expect({ text, check: TYPECHECK_PROOF.test(text) }).toEqual({ text, check: false })
			}
			for (const text of ['npx vitest run', 'tests/a.test.ts', 'npm run test:src:core']) {
				expect({ text, scoped: SCOPED_PROOF.test(text) }).toEqual({ text, scoped: true })
			}
			for (const text of ['npx vitest', 'tests/a.spec.ts', 'npm test', 'a.test.js']) {
				expect({ text, scoped: SCOPED_PROOF.test(text) }).toEqual({ text, scoped: false })
			}
			for (const text of ['npm test', 'npm run build', '`npm test`', 'npm test -- --run']) {
				expect({ text, wide: WIDE_GATE.test(text) }).toEqual({ text, wide: true })
			}
			for (const text of ['npm run test:src', 'npm run build:skills', 'npm tests', 'pnpm test']) {
				expect({ text, wide: WIDE_GATE.test(text) }).toEqual({ text, wide: false })
			}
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

	describe('role, writer gate, verifier chunking, deferrals, and board alerts', () => {
		it('refuses a brief with an unlisted role in Role and engine and extracts admitted roles case-sensitively', () => {
			expect(
				scanRole(
					'## Role and engine\n\n`builder` on Opus 5.5. Executor: NATIVE_SUBAGENT.\n',
					ROLES,
				),
			).toEqual({
				roles: ['builder'],
				errors: [],
			})
			expect(
				scanRole(
					'## Role and engine\n\n`unknown` on Opus 5.5. Executor: NATIVE_SUBAGENT.\n',
					ROLES,
				),
			).toEqual({
				roles: [],
				errors: [ROLE_ABSENT],
			})
			expect(scanRole('## Execution\n\nNo role heading.\n', ROLES)).toEqual({
				roles: [],
				errors: [],
			})
			const scratch = createScratch({ prefix: 'orkestrel-brief-role-' })
			try {
				scratch.write(
					'unlisted.md',
					'## Role and engine\n\n`ghost` on Opus 5.5. Executor: NATIVE_SUBAGENT.\n\n## Execution\n\nPerform the assignment yourself and spawn nothing.\n\n**Checkpoint.** none.\n',
				)
				const run = runSkillScript(BRIEF_SCRIPT, ['--check', 'unlisted.md'], { cwd: scratch.path })
				expect(run.status).toBe(3)
				expect(run.json).toMatchObject({ omitted: [ROLE_ABSENT] })
			} finally {
				scratch.destroy()
			}
		})

		it('reads the role from the role line alone, so runner prose elsewhere never clears the writer gate', () => {
			const reporting =
				'## Role and engine\n\n**Role.** `builder`, executor CHILD_TASK, `.claude/agents/builder.md`; reports to the orchestrator.\n\n**Continuity.** Report to the verifier and the orchestrator.\n\n## Acceptance criteria\n\n1. `npm test` exits 0.\n\n**Checkpoint.** none.\n'
			expect(scanRole(reporting, ROLES)).toEqual({ roles: ['builder'], errors: [] })
			expect(scanWriterGate(reporting, scanRole(reporting, ROLES).roles)).toEqual([
				'a non-runner (builder) brief forbids wide gate "npm test"',
			])
			const unlabeled =
				'## Role and engine\n\n`builder` on Sonnet 5.5. Executor: CHILD_TASK.\n\nThe orchestrator reads the report.\n'
			expect(scanRole(unlabeled, ROLES)).toEqual({ roles: ['builder'], errors: [] })
			expect(
				scanRole('## Role and engine\n\n**Role.** `builder` or `reviewer` on Sonnet 5.5.\n', ROLES),
			).toEqual({
				roles: [],
				errors: ['one role under "## Role and engine", not reviewer, builder'],
			})
			expect(
				scanRole(
					'## Role and engine\n\n**Charter.** `.claude/agents/builder.md`; the `builder` role.\n',
					ROLES,
				),
			).toEqual({ roles: [], errors: [ROLE_ABSENT] })
			const scratch = createScratch({ prefix: 'orkestrel-brief-role-prose-' })
			try {
				scratch.write('reporting.md', reporting)
				const run = runSkillScript(BRIEF_SCRIPT, ['--check', 'reporting.md'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(3)
				expect(run.stderr).toContain('forbids wide gate "npm test"')
			} finally {
				scratch.destroy()
			}
		})

		it('refuses wide gates in non-runner briefs and permits scoped checks and runner briefs', () => {
			for (const gate of [
				'npm test',
				'npm run prepublishOnly',
				'npm run build',
				'npm run test:distribution',
				'npm run test:tree',
				'npm run test:policy',
				'npm run test:skills',
				'npm run test',
				'npm t',
				'node --run test',
				'npx vitest run --config vite.config.ts',
				'npx vitest run --config vite.config.ts --project skills',
				'journey',
				'study',
				'capture',
			]) {
				const content = `${ROLE}\n## Acceptance criteria\n\n1. \`${gate}\` exits 0.\n\n**Checkpoint.** none.\n`
				expect({ gate, writer: scanWriterGate(content, ['opus']).length }).toEqual({
					gate,
					writer: 1,
				})
				expect({ gate, verifier: scanWriterGate(content, ['verifier']) }).toEqual({
					gate,
					verifier: [],
				})
				expect({ gate, orchestrator: scanWriterGate(content, ['orchestrator']) }).toEqual({
					gate,
					orchestrator: [],
				})
			}
			const scopedContent = `${ROLE}\n## Acceptance criteria\n\n1. \`npm run check:skills\` exits 0.\n2. \`npx vitest run --project skills tests/a.test.ts\` exits 0.\n3. \`npx vitest run --config vite.config.ts --project skills tests/agents/a.test.ts\` exits 0.\n4. \`npx vitest run --config vite.config.ts --project src:core tests/src/a.spec.ts\` exits 0.\n5. \`node --experimental-strip-types tests/guides.test.ts\` exits 0.\n6. \`npm run test:guides\` exits 0.\n7. \`npm run test:skills -- tests/a.test.ts\` exits 0.\n8. The writer reports to the orchestrator.\n\n**Checkpoint.** none.\n`
			expect(scanWriterGate(scopedContent, ['builder'])).toEqual([])
			const scratch = createScratch({ prefix: 'orkestrel-brief-writer-gate-' })
			try {
				scratch.write(
					'writer-wide.md',
					`${ROLE}\n## Acceptance criteria\n\n1. \`npm run build\` exits 0.\n\n**Checkpoint.** none.\n`,
				)
				const run = runSkillScript(BRIEF_SCRIPT, ['--check', 'writer-wide.md'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(3)
				expect(run.stderr).toContain('forbids wide gate "npm run build"')
			} finally {
				scratch.destroy()
			}
		})

		it('requires a chunking bound when a verifier brief names a monolithic suite', () => {
			for (const suite of ['journey', 'study', 'capture', 'browser', 'prepublishOnly']) {
				const unchunked = `${VERIFIER_ROLE}\n## Acceptance criteria\n\n1. Run \`${suite}\` suite.\n\n**Checkpoint.** none.\n`
				expect(scanVerifierChunk(unchunked, ['verifier'])).toHaveLength(1)
				expect(scanVerifierChunk(unchunked, ['orchestrator'])).toEqual([])
				expect(scanVerifierChunk(`${unchunked}\nUse \`--shard 1/4\`.\n`, ['verifier'])).toEqual([])
				expect(scanVerifierChunk(`${unchunked}\nRun subset A only.\n`, ['verifier'])).toEqual([])
				expect(
					scanVerifierChunk(`${unchunked}\nApproved under window 42.\n`, ['verifier']),
				).toEqual([])
			}
			const scratch = createScratch({ prefix: 'orkestrel-brief-verifier-chunk-' })
			try {
				scratch.write(
					'unchunked.md',
					`${VERIFIER_ROLE}\n## Acceptance criteria\n\n1. \`npm run prepublishOnly\` exits 0.\n\n**Checkpoint.** none.\n`,
				)
				const refused = runSkillScript(BRIEF_SCRIPT, ['--check', 'unchunked.md'], {
					cwd: scratch.path,
				})
				expect(refused.status).toBe(3)
				expect(refused.stderr).toContain('chunking bound (--shard, subset, or window)')
				scratch.write(
					'chunked.md',
					`${VERIFIER_ROLE}\n## Acceptance criteria\n\n1. \`npm run prepublishOnly\` runs inside window 12.\n\n**Checkpoint.** none.\n`,
				)
				const accepted = runSkillScript(BRIEF_SCRIPT, ['--check', 'chunked.md'], {
					cwd: scratch.path,
				})
				expect(accepted.status).toBe(0)
			} finally {
				scratch.destroy()
			}
		})

		it('validates an optional --deferrals file alongside --check and refuses --deferrals alone', () => {
			const scratch = createScratch({ prefix: 'orkestrel-brief-deferrals-' })
			try {
				scratch.write('ok.md', SECTIONS)
				scratch.write(
					'valid-plan.md',
					'## Deferrals\n\n| Id | Subject | Opened | Trigger | Reviewed | Disposition | Evidence |\n| --- | --- | --- | --- | --- | --- | --- |\n| D-1 | Item | 2026-12-01 | Next wave opens | R-01 | HOLD (count=1) | Carried |\n',
				)
				scratch.write(
					'bad-plan.md',
					'## Deferrals\n\n| Id | Subject | Opened | Trigger | Reviewed | Disposition | Evidence |\n| --- | --- | --- | --- | --- | --- | --- |\n| D-2 | Item | 2026-12-01 | later | R-01 | HOLD (count=3) | Carried |\n',
				)
				expect(extractDeferralRows(scratch.read('valid-plan.md') ?? '')).toHaveLength(1)
				expect(
					scanDeferralProblems(extractDeferralRows(scratch.read('bad-plan.md') ?? '')),
				).toHaveLength(2)
				const ok = runSkillScript(
					BRIEF_SCRIPT,
					['--check', 'ok.md', '--deferrals', 'valid-plan.md'],
					{ cwd: scratch.path },
				)
				expect(ok.status).toBe(0)
				expect(ok.json).toMatchObject({ deferrals: [] })
				const bad = runSkillScript(
					BRIEF_SCRIPT,
					['--check', 'ok.md', '--deferrals', 'bad-plan.md'],
					{ cwd: scratch.path },
				)
				expect(bad.status).toBe(3)
				expect(bad.stderr).toContain('HOLD trigger is empty or vague')
				expect(bad.stderr).toContain('HOLD count=3 reached 3')
				const missingFile = runSkillScript(
					BRIEF_SCRIPT,
					['--check', 'ok.md', '--deferrals', 'absent.md'],
					{ cwd: scratch.path },
				)
				expect(missingFile.status).toBe(3)
				const alone = runSkillScript(BRIEF_SCRIPT, ['--deferrals', 'valid-plan.md'], {
					cwd: scratch.path,
				})
				expect(alone.status).toBe(64)
				expect(alone.stderr).toContain('--deferrals requires --check')
			} finally {
				scratch.destroy()
			}
		})

		it('surfaces active critical board alerts in JSON and stderr and exits 4 on a matching stop directive', () => {
			const scratch = createScratch({ prefix: 'orkestrel-brief-board-' })
			try {
				scratch.write('ok.md', SECTIONS)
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
						text: 'freeze edits on src',
						targets: [{ checkout: scratch.path }],
					}),
				)
				const direct = readBoardAlerts(boardRoot, { cwd: scratch.path }, now)
				expect(direct.alerts).toHaveLength(1)
				expect(direct.stop).toBeUndefined()
				const advisory = runSkillScript(BRIEF_SCRIPT, ['--check', 'ok.md'], {
					cwd: scratch.path,
					env: { ORKESTREL_BOARD_ROOT: boardRoot },
				})
				expect(advisory.status).toBe(0)
				expect(advisory.stderr).toContain('brief: alert sequence=1 priority=critical')
				expect(advisory.json).toMatchObject({
					alerts: [{ sequence: 1, priority: 'critical', category: 'directive' }],
				})
				writeFileSync(
					join(messagesDir, '000000000002.json'),
					JSON.stringify({
						protocol: BOARD_PROTOCOL,
						sender: 'coord',
						host: hostname(),
						platform: process.platform,
						cwd: scratch.path,
						posted: now - 500,
						expiry: now + 60_000,
						priority: 'critical',
						category: 'stop',
						text: 'halt dispatch now',
						targets: [{ session: 'brief-session' }],
					}),
				)
				const stopped = runSkillScript(BRIEF_SCRIPT, ['--check', 'ok.md'], {
					cwd: scratch.path,
					env: { ORKESTREL_BOARD_ROOT: boardRoot, ORKESTREL_SESSION: 'brief-session' },
				})
				expect(stopped.status).toBe(4)
				expect(stopped.stderr).toContain('brief: refused by active board stop sequence=2')
				expect(stopped.json).toMatchObject({
					stop: { sequence: 2, category: 'stop' },
				})
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(BRIEF_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
