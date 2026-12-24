import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import {
	PATCH_SCRIPT,
	renderEditFile,
	runSkillScript,
	runFlagRefusals,
} from '../../../../setupServer.js'
import {
	OPTIONS,
	applyEdits,
	countOccurrences,
	isInside,
	parseArguments,
	parseEdits,
	quote,
	readFileKey,
	readFileProblem,
	readInvalidSkips,
	readStrays,
	readTargetProblem,
	resolveEdits,
} from '../../../../../.agents/skills/orkestrel-dispatch/scripts/patch.ts'

describe('patch.ts', () => {
	it('names a target the host cannot stat as a problem with its error code, and writes nothing', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-unreadable-' })
		try {
			scratch.write('a.txt', 'one\n')
			expect(readFileProblem(resolve(scratch.path, 'a.txt'))).toBeUndefined()
			expect(readFileProblem(resolve(scratch.path, 'absent.txt'))).toBe('no such file')
			expect(readFileProblem(resolve(scratch.path, 'a\u0000.txt'))).toMatch(
				/^cannot be read: \S+$/u,
			)
			scratch.write(
				'edits.md',
				renderEditFile([{ path: 'a\u0000.txt', reason: 'r', before: 'one', after: '1' }]),
			)
			const run = runSkillScript(PATCH_SCRIPT, ['edits.md', '--apply'], { cwd: scratch.path })
			expect(run.status).toBe(1)
			expect(run.stdout).toContain(': cannot be read: ')
			expect(run.stdout).toContain('nothing written')
			expect(run.stderr).toBe('')
			expect(scratch.read('a.txt')).toBe('one\n')
		} finally {
			scratch.destroy()
		}
	})

	it('parses blocks in order, with a longer fence, CRLF line breaks, and an empty replacement', () => {
		const text = [
			'Notes before the first block are ignored.',
			'',
			'### src/a.ts',
			'reason: rename the helper',
			'old:',
			'```ts',
			'const a = 1',
			'```',
			'new:',
			'```ts',
			'const b = 1',
			'```',
			'',
			'### docs/b.md',
			'reason: show a fence',
			'old:',
			'````md',
			'```ts',
			'x',
			'```',
			'````',
			'new:',
			'````md',
			'````',
			'',
		].join('\r\n')
		expect(parseEdits(text)).toStrictEqual([
			{
				number: 1,
				path: 'src/a.ts',
				reason: 'rename the helper',
				before: 'const a = 1',
				after: 'const b = 1',
			},
			{ number: 2, path: 'docs/b.md', reason: 'show a fence', before: '```ts\nx\n```', after: '' },
		])
		expect(parseEdits('no block here')).toStrictEqual([])
	})

	it('keeps a fence that follows other text on its line inside the new text', () => {
		const text = [
			'### src/a.ts',
			'reason: add an example',
			'old:',
			'```ts',
			' * @example',
			'```',
			'new:',
			'```ts',
			' * @example',
			' * ```ts',
			' * read()',
			' * ```',
			'```',
			'',
		].join('\n')
		expect(parseEdits(text).map((edit) => edit.after)).toStrictEqual([
			' * @example\n * ```ts\n * read()\n * ```',
		])
	})

	it('flags a line that opens no complete block and ignores a heading inside a fence', () => {
		const complete = renderEditFile([
			{ path: 'a.md', reason: 'r', before: '### not a block\nreason: nor this', after: 'x' },
		])
		expect(parseEdits(complete)).toHaveLength(1)
		expect(readStrays(complete)).toStrictEqual([])
		expect(readStrays(`${complete}\n### b.md\nreason: no old or new\n`)).toStrictEqual([
			'### b.md',
			'reason: no old or new',
		])
		expect(readStrays('old:\nnew:\n')).toStrictEqual(['old:', 'new:'])
	})

	it('counts every start position of a text, overlapping ones too, and treats regex characters literally', () => {
		expect(countOccurrences('aaa', 'aa')).toBe(2)
		expect(countOccurrences('abc', 'd')).toBe(0)
		expect(countOccurrences('abc', '')).toBe(0)
		expect(countOccurrences('a.b a+b a(b', '.')).toBe(1)
		expect(countOccurrences('a.b a+b a(b', '+')).toBe(1)
		expect(countOccurrences('a.b a+b a(b', '(')).toBe(1)
		expect(countOccurrences('x[0] x[0]', 'x[0]')).toBe(2)
		const long = 'const row = [1, 2, 3]\n'.repeat(20_000)
		expect(countOccurrences(`${long}end`, `${long}end`)).toBe(1)
	})

	it('applies a file’s edits in order against the earlier edits’ text and leaves a failing edit out', () => {
		const edits = parseEdits(
			renderEditFile([
				{ path: 'f', reason: 'first', before: 'one', after: 'two' },
				{ path: 'f', reason: 'second reads the first', before: 'two', after: 'three $& done' },
				{ path: 'f', reason: 'repeated', before: 'x', after: 'y' },
				{ path: 'f', reason: 'absent', before: 'nothing', after: 'z' },
			]),
		)
		const resolution = applyEdits('one x x', edits)
		expect(resolution.text).toBe('three $& done x x')
		expect(resolution.outcomes.map((outcome) => outcome.problem)).toStrictEqual([
			undefined,
			undefined,
			'old text occurs 2 times',
			'old text occurs 0 times',
		])
	})

	it('checks skips, containment, and quoting at their edges', () => {
		expect(readInvalidSkips(['0', '1', '3', '4', '01', 'x', '-1', '1.5'], 3)).toStrictEqual([
			'0',
			'4',
			'01',
			'x',
			'-1',
			'1.5',
		])
		const root = resolve('root')
		expect(isInside(root, resolve(root, 'a/b.ts'))).toBe(true)
		expect(isInside(root, root)).toBe(false)
		expect(isInside(root, resolve(root, '..', 'other.ts'))).toBe(false)
		expect(isInside(root, resolve(root, '..sibling', 'x'))).toBe(true)
		expect(quote('a"b')).toBe('"a\\"b"')
		expect(quote('x'.repeat(100))).toBe(`"${'x'.repeat(80)}…"`)
	})

	it('resolves edits across files, naming a missing file and an escaping path, and writes nothing', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-resolve-' })
		try {
			scratch.write('a.txt', 'alpha beta')
			scratch.write('b.txt', 'gamma')
			const edits = parseEdits(
				renderEditFile([
					{ path: 'a.txt', reason: 'a', before: 'alpha', after: 'ALPHA' },
					{ path: 'b.txt', reason: 'b', before: 'gamma', after: 'GAMMA' },
					{ path: 'none.txt', reason: 'c', before: 'x', after: 'y' },
					{ path: '../outside.txt', reason: 'd', before: 'x', after: 'y' },
				]),
			)
			const resolution = resolveEdits(scratch.path, edits)
			expect(resolution.outcomes.map((outcome) => [outcome.number, outcome.problem])).toStrictEqual(
				[
					[1, undefined],
					[2, undefined],
					[3, 'no such file'],
					[4, 'path leaves the working directory'],
				],
			)
			expect(resolution.files.map((file) => [file.path, file.text])).toStrictEqual([
				['a.txt', 'ALPHA beta'],
				['b.txt', 'GAMMA'],
			])
			expect(scratch.read('a.txt')).toBe('alpha beta')
			expect(readTargetProblem(scratch.path, scratch.path)).toBe(
				'path leaves the working directory',
			)
			scratch.write('dir/keep.txt', 'x')
			expect(readTargetProblem(scratch.path, resolve(scratch.path, 'dir'))).toBe('no such file')
		} finally {
			scratch.destroy()
		}
	})

	it('applies every block for one file in sequence however the blocks spell its path', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-spellings-' })
		try {
			scratch.write('src/a.ts', 'alpha beta')
			const edits = parseEdits(
				renderEditFile([
					{ path: 'src/a.ts', reason: 'first', before: 'alpha', after: 'ALPHA' },
					{ path: './src/a.ts', reason: 'second', before: 'beta', after: 'BETA' },
				]),
			)
			const resolution = resolveEdits(scratch.path, edits)
			expect(resolution.outcomes.map((outcome) => outcome.problem)).toStrictEqual([
				undefined,
				undefined,
			])
			expect(resolution.files.map((file) => [file.path, file.text])).toStrictEqual([
				['src/a.ts', 'ALPHA BETA'],
			])
			expect(readFileKey(resolve(scratch.path, 'src/none.ts'))).toBe(
				resolve(scratch.path, 'src/none.ts'),
			)
		} finally {
			scratch.destroy()
		}
	})

	it('reads a later block of one file against the text an earlier block of another spelling left', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-consumed-' })
		try {
			scratch.write('src/a.ts', 'one\n')
			const consumed = resolveEdits(
				scratch.path,
				parseEdits(
					renderEditFile([
						{ path: 'src/a.ts', reason: 'consumes', before: 'one', after: 'two' },
						{ path: './src/a.ts', reason: 'reads the original', before: 'one', after: 'three' },
					]),
				),
			)
			expect(consumed.outcomes.map((outcome) => outcome.problem)).toStrictEqual([
				undefined,
				'old text occurs 0 times',
			])
			expect(consumed.files).toStrictEqual([])
			scratch.write(
				'edits.md',
				renderEditFile([
					{ path: 'src/a.ts', reason: 'first', before: 'one', after: 'two' },
					{ path: './src/a.ts', reason: 'second', before: 'two', after: 'three' },
				]),
			)
			const run = runSkillScript(PATCH_SCRIPT, ['edits.md', '--apply'], { cwd: scratch.path })
			expect(run.status).toBe(0)
			expect(run.stdout).toContain('applied edits to 1 file(s)')
			expect(scratch.read('src/a.ts')).toBe('three\n')
		} finally {
			scratch.destroy()
		}
	})

	// Windows resolves a path without regard to case on NTFS, so `SRC/A.TS` opens the file `src/a.ts`
	// names; a host that tells the two apart keeps them two files, which this case does not describe.
	it.runIf(process.platform === 'win32')(
		'groups spellings of one path that differ only in case where the host folds case',
		() => {
			const scratch = createScratch({ prefix: 'orkestrel-patch-case-' })
			try {
				scratch.write('src/a.ts', 'alpha beta')
				const resolution = resolveEdits(
					scratch.path,
					parseEdits(
						renderEditFile([
							{ path: 'src/a.ts', reason: 'first', before: 'alpha', after: 'ALPHA' },
							{ path: 'SRC/A.TS', reason: 'second', before: 'beta', after: 'BETA' },
						]),
					),
				)
				expect(resolution.files.map((file) => [file.path, file.text])).toStrictEqual([
					['src/a.ts', 'ALPHA BETA'],
				])
			} finally {
				scratch.destroy()
			}
		},
	)

	it('plans without writing, applies after every edit resolved, and honors a repeated skip', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-apply-' })
		try {
			scratch.write('a.txt', 'one\ntwo\n')
			scratch.write('b.txt', 'three\n')
			scratch.write(
				'edits.md',
				renderEditFile([
					{ path: 'a.txt', reason: 'first', before: 'one', after: '1' },
					{ path: 'a.txt', reason: 'second', before: 'two', after: '2' },
					{ path: 'b.txt', reason: 'third', before: 'three', after: '3' },
				]),
			)
			const plan = runSkillScript(PATCH_SCRIPT, ['edits.md', '--plan'], { cwd: scratch.path })
			expect(plan.status).toBe(0)
			expect(plan.stdout).toContain('#1 ok a.txt — first')
			expect(plan.stdout).toContain('planned edits to 2 file(s)')
			expect(scratch.read('a.txt')).toBe('one\ntwo\n')
			const skipped = runSkillScript(
				PATCH_SCRIPT,
				['--apply', 'edits.md', '--skip', '2', '--skip', '3'],
				{ cwd: scratch.path },
			)
			expect(skipped.status).toBe(0)
			expect(skipped.stdout).toContain('#2 skipped a.txt')
			expect(skipped.stdout).toContain('applied edits to 1 file(s)')
			expect(scratch.read('a.txt')).toBe('1\ntwo\n')
			expect(scratch.read('b.txt')).toBe('three\n')
			const rest = runSkillScript(PATCH_SCRIPT, ['edits.md', '--apply', '--skip', '1'], {
				cwd: scratch.path,
			})
			expect(rest.status).toBe(0)
			expect(scratch.read('a.txt')).toBe('1\n2\n')
			expect(scratch.read('b.txt')).toBe('3\n')
		} finally {
			scratch.destroy()
		}
	})

	it('exits 1 and writes no file when one edit in another file does not occur exactly once', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-fail-' })
		try {
			scratch.write('a.txt', 'one\n')
			scratch.write('b.txt', 'dup dup\n')
			scratch.write(
				'edits.md',
				renderEditFile([
					{ path: 'a.txt', reason: 'fine', before: 'one', after: '1' },
					{ path: 'b.txt', reason: 'ambiguous', before: 'dup', after: 'x' },
				]),
			)
			const run = runSkillScript(PATCH_SCRIPT, ['edits.md', '--apply'], { cwd: scratch.path })
			expect(run.status).toBe(1)
			expect(run.stdout).toContain('#2 FAIL b.txt: old text occurs 2 times')
			expect(run.stdout).toContain('nothing written')
			expect(scratch.read('a.txt')).toBe('one\n')
			expect(scratch.read('b.txt')).toBe('dup dup\n')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a missing edit file, no mode, two modes, a stray line, and an empty file with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-usage-' })
		try {
			scratch.write('a.txt', 'one\n')
			const edits = renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }])
			scratch.write('edits.md', edits)
			scratch.write('stray.md', `${edits}\n### b.txt\nreason: half a block\n`)
			scratch.write('empty.md', 'nothing\n')
			const cwd = { cwd: scratch.path }
			expect(runSkillScript(PATCH_SCRIPT, [], cwd).status).toBe(64)
			expect(runSkillScript(PATCH_SCRIPT, ['edits.md'], cwd).status).toBe(64)
			const two = runSkillScript(PATCH_SCRIPT, ['edits.md', '--plan', '--apply'], cwd)
			expect(two.status).toBe(64)
			expect(two.stderr).toContain('usage: patch.ts')
			const files = runSkillScript(PATCH_SCRIPT, ['edits.md', 'edits.md', '--plan'], cwd)
			expect(files.status).toBe(64)
			expect(files.stderr).toContain('usage: patch.ts')
			expect(runSkillScript(PATCH_SCRIPT, ['--plan'], cwd).status).toBe(64)
			const gone = runSkillScript(PATCH_SCRIPT, ['gone.md', '--plan'], cwd)
			expect(gone.status).toBe(64)
			expect(gone.stderr).toContain('"gone.md"')
			const stray = runSkillScript(PATCH_SCRIPT, ['stray.md', '--plan'], cwd)
			expect(stray.status).toBe(64)
			expect(stray.stderr).toContain('"### b.txt"')
			const empty = runSkillScript(PATCH_SCRIPT, ['empty.md', '--plan'], cwd)
			expect(empty.status).toBe(64)
			expect(empty.stderr).toContain('no complete edit block')
			expect(scratch.read('a.txt')).toBe('one\n')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unknown flag, a skip with no value, and a skip naming no edit, and reads the --flag=value form', () => {
		const scratch = createScratch({ prefix: 'orkestrel-patch-flags-' })
		try {
			scratch.write('a.txt', 'one\n')
			scratch.write(
				'edits.md',
				renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }]),
			)
			const cwd = { cwd: scratch.path }
			const unknown = runSkillScript(PATCH_SCRIPT, ['edits.md', '--apply', '--no-such-flag'], cwd)
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--no-such-flag'")
			expect(unknown.stderr).toContain('usage: patch.ts')
			const bare = runSkillScript(PATCH_SCRIPT, ['edits.md', '--skip', '--apply'], cwd)
			expect(bare.status).toBe(64)
			expect(bare.stderr).toContain("'--skip")
			const range = runSkillScript(PATCH_SCRIPT, ['edits.md', '--apply', '--skip', '2'], cwd)
			expect(range.status).toBe(64)
			expect(range.stderr).toContain('--skip "2" names no edit; the file holds edits 1 to 1')
			expect(scratch.read('a.txt')).toBe('one\n')
			const joined = runSkillScript(PATCH_SCRIPT, ['edits.md', '--apply', '--skip=1'], cwd)
			expect(joined.status).toBe(0)
			expect(joined.stdout).toContain('#1 skipped a.txt')
			expect(scratch.read('a.txt')).toBe('one\n')
			expect(parseArguments(['e.md', '--plan', '--skip=1', '--skip', '3'])).toEqual({
				success: true,
				value: { values: { plan: true, skip: ['1', '3'] }, positionals: ['e.md'] },
			})
		} finally {
			scratch.destroy()
		}
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(PATCH_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
