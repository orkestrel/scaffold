import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import {
	existsSync,
	linkSync,
	readdirSync,
	readFileSync,
	rmSync,
	utimesSync,
	writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createScratch } from '@orkestrel/test/server'
import {
	commitFiles,
	createRepository,
	runFlagRefusals,
	runSkillScript,
	trackFiles,
} from '../../../../setupServer.js'
import {
	OPTIONS,
	REFLOG_RESOLUTION,
	buildKey,
	describeName,
	describeRefusal,
	keepPair,
	parseArguments,
	readStart,
	scanStale,
	splitEntries,
} from '../../../../../.agents/skills/orkestrel-harden/scripts/keep.ts'

const KEEP_SCRIPT = '.agents/skills/orkestrel-harden/scripts/keep.ts'

// Git ignores the report fixture and the kept copies, as it ignores `tmp/` in a real checkout.
const SEED = Object.freeze({
	'.gitignore': 'tmp/\nignored/\n',
	'src/app.ts': 'export const answer = 1\n',
	'docs/notes.md': '# Notes\n',
})

const IDENTITY = ['-c', 'user.name=Scaffold Fixture', '-c', 'user.email=fixture@orkestrel.invalid']

const KEEP_ARGUMENTS = ['--report', 'tmp/run.json', '--json']

// A start an hour ahead clears every HEAD move and modification time a case makes before it.
const AHEAD_MS = 3_600_000

// Each step changes the tree the step before it left, then keeps a report.
const KEY_STEPS: ReadonlyArray<{
	readonly label: string
	readonly write: Readonly<Record<string, string>>
	readonly remove: readonly string[]
}> = [
	{ label: 'clean', write: {}, remove: [] },
	{ label: 'untracked added', write: { 'notes.txt': 'first draft\n' }, remove: [] },
	{ label: 'tracked edited', write: { 'src/app.ts': 'export const answer = 2\n' }, remove: [] },
	{ label: 'untracked edited', write: { 'notes.txt': 'second draft\n' }, remove: [] },
	{ label: 'tracked deleted', write: {}, remove: ['docs/notes.md'] },
	{
		label: 'all reverted',
		write: { 'docs/notes.md': SEED['docs/notes.md'], 'src/app.ts': SEED['src/app.ts'] },
		remove: ['notes.txt'],
	},
	{ label: 'untracked added again', write: { 'notes.txt': 'first draft\n' }, remove: [] },
]

const MALFORMED_REPORTS: ReadonlyArray<readonly [string, string]> = [
	['{', 'it does not parse as a JSON object'],
	['[]', 'it does not parse as a JSON object'],
	['{"testResults":[]}', 'it holds no an integer "startTime"'],
	['{"startTime":1795969000000}', 'it holds no a "testResults" array'],
	['{"startTime":1795969000000.5,"testResults":[]}', 'it holds no an integer "startTime"'],
	['{"startTime":-1,"testResults":[]}', 'it holds no an integer "startTime"'],
	['{}', 'it holds no an integer "startTime" and no a "testResults" array'],
]

describe('keep.ts', () => {
	describe('the tree key', () => {
		it('keeps a clean tree under the HEAD commit and writes the commit and the dirty flag beside the copy', () => {
			const scratch = createScratch({ prefix: 'keep-clean-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				const start = Date.now() + AHEAD_MS
				const text = JSON.stringify({ numTotalTests: 0, startTime: start, testResults: [] })
				scratch.write('tmp/run.json', text)
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(run.status).toBe(0)
				expect(run.stderr).toBe('')
				expect(run.json).toStrictEqual({
					kept: `tmp/reports/${commit}/${String(start)}.json`,
					tree: `tmp/reports/${commit}/${String(start)}.tree.json`,
					key: commit,
					commit,
					dirty: false,
					start,
				})
				expect(scratch.read(`tmp/reports/${commit}/${String(start)}.json`)).toBe(text)
				expect(
					JSON.parse(String(scratch.read(`tmp/reports/${commit}/${String(start)}.tree.json`))),
				).toStrictEqual({ commit, dirty: false })
				scratch.write('tmp/run.json', JSON.stringify({ startTime: start + 1, testResults: [] }))
				const plain = runSkillScript(KEEP_SCRIPT, ['--report', 'tmp/run.json'], {
					cwd: scratch.path,
				})
				expect(plain.status).toBe(0)
				expect(plain.stdout).toBe(
					`keep: kept tmp/reports/${commit}/${String(start + 1)}.json (commit ${commit}, clean) with tmp/reports/${commit}/${String(start + 1)}.tree.json\n`,
				)
			} finally {
				scratch.destroy()
			}
		})

		it('gives two checkouts of one commit with the same changed content one key', () => {
			const origin = createScratch({ prefix: 'keep-origin-', files: SEED })
			const parent = createScratch({ prefix: 'keep-clone-' })
			try {
				createRepository(origin.path)
				trackFiles(origin.path)
				commitFiles(origin.path)
				execFileSync('git', ['clone', '--quiet', origin.path, join(parent.path, 'clone')], {
					windowsHide: true,
					stdio: 'ignore',
				})
				const start = Date.now() + AHEAD_MS
				const report = JSON.stringify({ startTime: start, testResults: [] })
				origin.write('src/app.ts', 'export const answer = 2\n')
				origin.write('notes.txt', 'a draft the tree does not commit\n')
				origin.write('tmp/run.json', report)
				parent.write('clone/src/app.ts', 'export const answer = 2\n')
				parent.write('clone/notes.txt', 'a draft the tree does not commit\n')
				parent.write('clone/tmp/run.json', report)
				const left = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: origin.path })
				const right = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, {
					cwd: join(parent.path, 'clone'),
				})
				expect(left.status).toBe(0)
				expect(right.status).toBe(0)
				expect(left.json?.dirty).toBe(true)
				expect(right.json?.key).toBe(left.json?.key)
				expect(String(left.json?.key)).toMatch(/^[0-9a-f]{40}-[0-9a-f]{64}$/u)
				expect(String(left.json?.key).startsWith(`${String(left.json?.commit)}-`)).toBe(true)
			} finally {
				parent.destroy()
				origin.destroy()
			}
		})

		it('moves the key for each tracked and untracked content change and returns to it for the same content', () => {
			const scratch = createScratch({ prefix: 'keep-changes-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const base = Date.now() + AHEAD_MS
				const runs = KEY_STEPS.map((step, index) => {
					for (const [path, text] of Object.entries(step.write)) scratch.write(path, text)
					for (const path of step.remove) scratch.remove(path)
					scratch.write(
						'tmp/run.json',
						JSON.stringify({ startTime: base + index, testResults: [] }),
					)
					const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
					return {
						label: step.label,
						status: run.status,
						key: run.json?.key,
						dirty: run.json?.dirty,
					}
				})
				const commit = String(runs[0]?.key)
				expect(runs.map((run) => [run.label, run.status, run.dirty])).toStrictEqual([
					['clean', 0, false],
					['untracked added', 0, true],
					['tracked edited', 0, true],
					['untracked edited', 0, true],
					['tracked deleted', 0, true],
					['all reverted', 0, false],
					['untracked added again', 0, true],
				])
				expect(new Set(runs.slice(0, 5).map((run) => run.key)).size).toBe(5)
				expect(runs[5]?.key).toBe(commit)
				expect(runs[6]?.key).toBe(runs[1]?.key)
			} finally {
				scratch.destroy()
			}
		})

		it('leaves the key alone for an ignored path and its own kept copies, and moves it for the same file unignored', () => {
			const scratch = createScratch({ prefix: 'keep-ignored-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const base = Date.now() + AHEAD_MS
				scratch.write('tmp/run.json', JSON.stringify({ startTime: base, testResults: [] }))
				const first = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				scratch.write('ignored/cache.bin', 'cached bytes\n')
				scratch.write('tmp/run.json', JSON.stringify({ startTime: base + 1, testResults: [] }))
				const ignored = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				scratch.write('cache.bin', 'cached bytes\n')
				scratch.write('tmp/run.json', JSON.stringify({ startTime: base + 2, testResults: [] }))
				const unignored = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect([first.status, ignored.status, unignored.status]).toStrictEqual([0, 0, 0])
				expect(existsSync(join(scratch.path, String(first.json?.kept)))).toBe(true)
				expect(ignored.json).toMatchObject({ key: first.json?.key, dirty: false })
				expect(unignored.json?.dirty).toBe(true)
				expect(unignored.json?.key).not.toBe(first.json?.key)
			} finally {
				scratch.destroy()
			}
		})

		it('keeps the clean key and refuses nothing when only a modification time moved', () => {
			const scratch = createScratch({ prefix: 'keep-touched-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const start = Math.ceil((Date.now() + AHEAD_MS) / 1000) * 1000
				const later = (start + AHEAD_MS) / 1000
				utimesSync(join(scratch.path, 'docs/notes.md'), later, later)
				scratch.write('tmp/run.json', JSON.stringify({ startTime: start, testResults: [] }))
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(run.status).toBe(0)
				expect(run.json).toMatchObject({ key: run.json?.commit, dirty: false })
			} finally {
				scratch.destroy()
			}
		})

		it('moves the key for a same-path, same-length content change of a tracked and of an untracked file', () => {
			const scratch = createScratch({ prefix: 'keep-length-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const base = Date.now() + AHEAD_MS
				const texts = [
					['export const answer = 2\n', 'draft A\n'],
					['export const answer = 3\n', 'draft A\n'],
					['export const answer = 3\n', 'draft B\n'],
				]
				const keys = texts.map(([tracked, untracked], index) => {
					scratch.write('src/app.ts', String(tracked))
					scratch.write('notes.txt', String(untracked))
					scratch.write(
						'tmp/run.json',
						JSON.stringify({ startTime: base + index, testResults: [] }),
					)
					const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
					return [run.status, run.json?.key]
				})
				expect(new Set(texts.map(([tracked]) => String(tracked).length)).size).toBe(1)
				expect(new Set(texts.map(([, untracked]) => String(untracked).length)).size).toBe(1)
				expect(keys.map(([status]) => status)).toStrictEqual([0, 0, 0])
				expect(new Set(keys.map(([, key]) => key)).size).toBe(3)
			} finally {
				scratch.destroy()
			}
		})

		it('moves the key for a staged-only change and writes a dirty tree beside its copy', () => {
			const scratch = createScratch({ prefix: 'keep-staged-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				scratch.write('src/app.ts', 'export const answer = 2\n')
				scratch.write('src/added.ts', 'export const added = true\n')
				trackFiles(scratch.path)
				const unstaged = execFileSync('git', ['diff', '--name-only'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				})
				scratch.write(
					'tmp/run.json',
					JSON.stringify({ startTime: Date.now() + AHEAD_MS, testResults: [] }),
				)
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(unstaged).toBe('')
				expect(run.status).toBe(0)
				expect(run.json?.key).not.toBe(commit)
				expect(String(run.json?.key).startsWith(`${commit}-`)).toBe(true)
				expect(
					JSON.parse(readFileSync(join(scratch.path, String(run.json?.tree)), 'utf8')),
				).toStrictEqual({
					commit,
					dirty: true,
				})
			} finally {
				scratch.destroy()
			}
		})

		it('copies the report bytes unchanged where a re-serializer or a text round trip would change them', () => {
			const scratch = createScratch({ prefix: 'keep-bytes-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const start = Date.now() + AHEAD_MS
				const text = `{ "startTime" :  ${String(start)} ,\r\n\t"testResults": [ ],\r\n  "note": "naïve café – 日本語 \u{1F9EA}"\r\n}\r\n`
				scratch.write('tmp/run.json', text)
				const input = readFileSync(join(scratch.path, 'tmp/run.json'))
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(input.includes('\r\n')).toBe(true)
				expect(input.equals(Buffer.from(JSON.stringify(JSON.parse(text)), 'utf8'))).toBe(false)
				expect(run.status).toBe(0)
				expect(readFileSync(join(scratch.path, String(run.json?.kept)))).toStrictEqual(input)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the pair', () => {
		it('leaves neither file after a write that fails during the tree, and a second keep holds the exact pair', () => {
			const scratch = createScratch({ prefix: 'keep-pair-tree-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				const start = Date.now() + AHEAD_MS
				const text = JSON.stringify({ startTime: start, testResults: [] })
				const directory = join(scratch.path, 'tmp', 'reports', commit)
				expect(() =>
					keepPair(
						directory,
						start,
						Buffer.from(text, 'utf8'),
						{ commit, dirty: false },
						(path, bytes) => {
							writeFileSync(path, bytes.subarray(0, 4))
							throw new Error('the host refused the rest of the tree')
						},
					),
				).toThrow('the host refused the rest of the tree')
				const remnant = readdirSync(directory)
				scratch.write('tmp/run.json', text)
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(remnant).toStrictEqual([])
				expect(run.status).toBe(0)
				expect(readdirSync(directory).sort()).toStrictEqual([
					`${String(start)}.json`,
					`${String(start)}.tree.json`,
				])
				expect(scratch.read(String(run.json?.kept))).toBe(text)
				expect(scratch.read(String(run.json?.tree))).toBe(
					`${JSON.stringify({ commit, dirty: false })}\n`,
				)
			} finally {
				scratch.destroy()
			}
		})

		it('leaves neither file after a write that fails during the copy, and a second keep holds the exact pair', () => {
			const scratch = createScratch({ prefix: 'keep-pair-copy-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				const start = Date.now() + AHEAD_MS
				const text = JSON.stringify({ startTime: start, testResults: [] })
				const directory = join(scratch.path, 'tmp', 'reports', commit)
				expect(() =>
					keepPair(
						directory,
						start,
						Buffer.from(text, 'utf8'),
						{ commit, dirty: false },
						(path, bytes) => {
							writeFileSync(path, path.includes('.tree.json.') ? bytes : bytes.subarray(0, 4))
							if (!path.includes('.tree.json.'))
								throw new Error('the host refused the rest of the copy')
						},
					),
				).toThrow('the host refused the rest of the copy')
				const remnant = readdirSync(directory)
				scratch.write('tmp/run.json', text)
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(remnant).toStrictEqual([])
				expect(run.status).toBe(0)
				expect(readdirSync(directory).sort()).toStrictEqual([
					`${String(start)}.json`,
					`${String(start)}.tree.json`,
				])
				expect(scratch.read(String(run.json?.kept))).toBe(text)
				expect(scratch.read(String(run.json?.tree))).toBe(
					`${JSON.stringify({ commit, dirty: false })}\n`,
				)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a copy a concurrent keep linked first, and leaves its bytes', () => {
			const scratch = createScratch({ prefix: 'keep-pair-race-' })
			try {
				const record = { commit: 'c0ffee', dirty: false }
				const directory = join(scratch.path, 'key')
				const kept = keepPair(
					directory,
					7,
					Buffer.from('ours', 'utf8'),
					record,
					writeFileSync,
					(existing, target) => {
						writeFileSync(target, 'theirs')
						linkSync(existing, target)
					},
				)
				expect(kept).toBe(false)
				expect(readdirSync(directory).sort()).toStrictEqual(['7.json', '7.tree.json'])
				expect(readFileSync(join(directory, '7.json'), 'utf8')).toBe('theirs')
				expect(keepPair(directory, 7, Buffer.from('again', 'utf8'), record)).toBe(false)
				expect(readFileSync(join(directory, '7.json'), 'utf8')).toBe('theirs')
			} finally {
				scratch.destroy()
			}
		})

		it('removes the tree again when the link fails on another error', () => {
			const scratch = createScratch({ prefix: 'keep-pair-link-' })
			try {
				const directory = join(scratch.path, 'key')
				expect(() =>
					keepPair(
						directory,
						7,
						Buffer.from('ours', 'utf8'),
						{ commit: 'c0ffee', dirty: false },
						writeFileSync,
						() => {
							throw Object.assign(new Error('the host refused the link'), { code: 'EPERM' })
						},
					),
				).toThrow('the host refused the link')
				expect(readdirSync(directory)).toStrictEqual([])
				expect(
					keepPair(directory, 7, Buffer.from('ours', 'utf8'), { commit: 'c0ffee', dirty: false }),
				).toBe(true)
				expect(readFileSync(join(directory, '7.json'), 'utf8')).toBe('ours')
				expect(readFileSync(join(directory, '7.tree.json'), 'utf8')).toBe(
					'{"commit":"c0ffee","dirty":false}\n',
				)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the HEAD move refusal', () => {
		it('refuses a report that started before the last HEAD move, read from the reflog rather than the commit date', () => {
			const scratch = createScratch({ prefix: 'keep-move-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				// The committer date also stamps the reflog entry the commit writes, so the move that
				// the case reads is the later real-time ref update back to this commit.
				execFileSync(
					'git',
					[...IDENTITY, 'commit', '--quiet', '--no-gpg-sign', '--message', 'Back-dated'],
					{
						cwd: scratch.path,
						windowsHide: true,
						stdio: 'ignore',
						env: {
							...process.env,
							GIT_AUTHOR_DATE: '2001-01-01T00:00:00Z',
							GIT_COMMITTER_DATE: '2001-01-01T00:00:00Z',
						},
					},
				)
				const first = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				execFileSync(
					'git',
					[
						...IDENTITY,
						'commit',
						'--quiet',
						'--no-gpg-sign',
						'--allow-empty',
						'--message',
						'Later',
					],
					{ cwd: scratch.path, windowsHide: true, stdio: 'ignore' },
				)
				execFileSync(
					'git',
					[
						'update-ref',
						'--no-deref',
						'-m',
						'checkout: moving to the back-dated commit',
						'HEAD',
						first,
					],
					{ cwd: scratch.path, windowsHide: true, stdio: 'ignore' },
				)
				const dates = execFileSync('git', ['log', '-1', '--format=%ct', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				})
				expect(Number(dates) * 1000).toBe(Date.parse('2001-01-01T00:00:00Z'))
				const selector = execFileSync(
					'git',
					['log', '--walk-reflogs', '-1', '--format=%gd', '--date=unix', 'HEAD'],
					{ cwd: scratch.path, encoding: 'utf8', windowsHide: true },
				)
				const moved = Number(/\d+/u.exec(selector)?.[0]) * 1000
				const dated = Date.parse('2001-01-02T00:00:00Z')
				const starts = [dated, moved - 1, moved + 999, moved + 1000]
				const runs = starts.map((start) => {
					scratch.write('tmp/run.json', JSON.stringify({ startTime: start, testResults: [] }))
					return runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				})
				expect(runs.map((run) => run.status)).toStrictEqual([3, 3, 3, 0])
				expect(runs[0]?.stdout).toBe('')
				expect(runs[0]?.stderr).toBe(
					`keep: refused "tmp/run.json" (started 2001-01-02T00:00:00.000Z): HEAD moved at ${new Date(moved).toISOString()} by this checkout's reflog, and a kept report starts after the second of the last HEAD move ends, because the reflog records whole seconds\n`,
				)
				expect(runs[2]?.stderr).toContain(`HEAD moved at ${new Date(moved).toISOString()}`)
				expect(runs[3]?.json).toMatchObject({ commit: first, dirty: false, start: moved + 1000 })
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a report that started before HEAD moved to an older commit', () => {
			const scratch = createScratch({ prefix: 'keep-older-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const first = execFileSync('git', ['rev-parse', 'HEAD'], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				}).trim()
				scratch.write('src/app.ts', 'export const answer = 2\n')
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const past = (Date.now() - 600_000) / 1000
				utimesSync(join(scratch.path, 'src/app.ts'), past, past)
				const before = Date.now() - 1000
				execFileSync(
					'git',
					['update-ref', '--no-deref', '-m', 'checkout: moving to the first commit', 'HEAD', first],
					{
						cwd: scratch.path,
						windowsHide: true,
						stdio: 'ignore',
					},
				)
				scratch.write('tmp/run.json', JSON.stringify({ startTime: before, testResults: [] }))
				const stale = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				scratch.write(
					'tmp/run.json',
					JSON.stringify({ startTime: Date.now() + AHEAD_MS, testResults: [] }),
				)
				const fresh = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(stale.status).toBe(3)
				expect(stale.stderr).toContain('HEAD moved at')
				expect(stale.stderr).not.toContain('changed at')
				expect(fresh.status).toBe(0)
				expect(fresh.json).toMatchObject({ commit: first, dirty: true })
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the modification time refusal', () => {
		it('refuses a report that started before a changed path was modified, naming each path', () => {
			const scratch = createScratch({ prefix: 'keep-modified-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const time = Math.ceil((Date.now() + AHEAD_MS) / 1000) * 1000
				scratch.write('src/app.ts', 'export const answer = 2\n')
				scratch.write('notes.txt', 'a draft\n')
				scratch.remove('docs/notes.md')
				scratch.write('ignored/cache.bin', 'cached\n')
				utimesSync(join(scratch.path, 'docs'), time / 1000, time / 1000)
				utimesSync(join(scratch.path, 'notes.txt'), (time + 1000) / 1000, (time + 1000) / 1000)
				utimesSync(join(scratch.path, 'src/app.ts'), (time + 2000) / 1000, (time + 2000) / 1000)
				utimesSync(
					join(scratch.path, 'ignored/cache.bin'),
					(time + 9000) / 1000,
					(time + 9000) / 1000,
				)
				const starts = [time - 1, time + 1999, time + 2000]
				const runs = starts.map((start) => {
					scratch.write('tmp/run.json', JSON.stringify({ startTime: start, testResults: [] }))
					return runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				})
				const head = `keep: refused "tmp/run.json" (started ${new Date(time - 1).toISOString()})`
				const rule =
					'and a kept report starts at or after the modification time of every changed path'
				expect(runs.map((run) => run.status)).toStrictEqual([3, 3, 0])
				expect(runs[0]?.stdout).toBe('')
				expect(runs[0]?.stderr).toBe(
					[
						`${head}: "docs/notes.md" changed at ${new Date(time).toISOString()}, ${rule}`,
						`${head}: "notes.txt" changed at ${new Date(time + 1000).toISOString()}, ${rule}`,
						`${head}: "src/app.ts" changed at ${new Date(time + 2000).toISOString()}, ${rule}`,
						'',
					].join('\n'),
				)
				expect(runs[1]?.stderr).toContain('"src/app.ts" changed at')
				expect(runs[1]?.stderr).not.toContain('"notes.txt" changed at')
				expect(runs[2]?.json).toMatchObject({ dirty: true, start: time + 2000 })
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the report refusals', () => {
		it.each(MALFORMED_REPORTS)(
			'refuses a report outside the Vitest JSON shape: %s',
			(text, reason) => {
				const scratch = createScratch({ prefix: 'keep-malformed-', files: SEED })
				try {
					createRepository(scratch.path)
					trackFiles(scratch.path)
					commitFiles(scratch.path)
					scratch.write('tmp/run.json', text)
					const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
					expect(run.status).toBe(2)
					expect(run.stdout).toBe('')
					expect(run.stderr).toBe(
						`keep: --report "tmp/run.json" is no Vitest JSON report: ${reason}; write it with vitest run --reporter=json\n`,
					)
					expect(existsSync(join(scratch.path, 'tmp/reports'))).toBe(false)
				} finally {
					scratch.destroy()
				}
			},
		)

		it('refuses a report path that cannot be read', () => {
			const scratch = createScratch({ prefix: 'keep-absent-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(run.status).toBe(2)
				expect(run.stderr).toBe('keep: --report "tmp/run.json" cannot be read: ENOENT\n')
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a report already kept under the same key and start, leaves the kept bytes, and replaces a remnant tree', () => {
			const scratch = createScratch({ prefix: 'keep-kept-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				const start = Date.now() + AHEAD_MS
				const original = JSON.stringify({ startTime: start, testResults: [] })
				scratch.write('tmp/run.json', original)
				const first = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				const kept = String(first.json?.kept)
				const tree = String(first.json?.tree)
				const sidecar = scratch.read(tree)
				scratch.write(
					'tmp/run.json',
					JSON.stringify({ startTime: start, testResults: [], rerun: true }),
				)
				const again = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				const held = scratch.read(kept)
				scratch.remove(kept)
				scratch.write(tree, '{"comm')
				const orphan = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(first.status).toBe(0)
				expect(again.status).toBe(3)
				expect(again.stdout).toBe('')
				expect(again.stderr).toBe(
					`keep: refused "tmp/run.json" (started ${new Date(start).toISOString()}): ${JSON.stringify(kept)} already holds a report kept under this tree key and start, and a kept report is never overwritten\n`,
				)
				expect(held).toBe(original)
				expect(orphan.status).toBe(0)
				expect(scratch.read(kept)).toBe(scratch.read('tmp/run.json'))
				expect(scratch.read(tree)).toBe(sidecar)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the checkout refusals', () => {
		it('refuses a checkout where git does not ignore the copy path, and writes nothing', () => {
			const scratch = createScratch({
				prefix: 'keep-unignored-',
				files: { 'src/app.ts': SEED['src/app.ts'], '.gitignore': 'run.json\n' },
			})
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				scratch.write(
					'run.json',
					JSON.stringify({ startTime: Date.now() + AHEAD_MS, testResults: [] }),
				)
				const run = runSkillScript(KEEP_SCRIPT, ['--report', 'run.json'], { cwd: scratch.path })
				expect(run.status).toBe(2)
				expect(run.stderr).toContain('keep: git does not ignore "tmp/reports/')
				expect(run.stderr).toContain('ignore tmp/reports/ in this checkout')
				expect(existsSync(join(scratch.path, 'tmp'))).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a directory outside every git checkout', () => {
			const scratch = createScratch({ prefix: 'keep-bare-' })
			try {
				scratch.write(
					'run.json',
					JSON.stringify({ startTime: Date.now() + AHEAD_MS, testResults: [] }),
				)
				const run = runSkillScript(KEEP_SCRIPT, ['--report', 'run.json'], { cwd: scratch.path })
				expect(run.status).toBe(2)
				expect(run.stderr).toContain(
					'keep: git --no-optional-locks rev-parse --show-toplevel --verify HEAD exited',
				)
				expect(run.stderr).toContain('run keep.ts inside a git checkout whose HEAD names a commit')
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a checkout whose HEAD reflog holds no entry', () => {
			const scratch = createScratch({ prefix: 'keep-reflog-', files: SEED })
			try {
				createRepository(scratch.path)
				trackFiles(scratch.path)
				commitFiles(scratch.path)
				rmSync(join(scratch.path, '.git', 'logs'), { recursive: true, force: true })
				scratch.write(
					'tmp/run.json',
					JSON.stringify({ startTime: Date.now() + AHEAD_MS, testResults: [] }),
				)
				const run = runSkillScript(KEEP_SCRIPT, KEEP_ARGUMENTS, { cwd: scratch.path })
				expect(run.status).toBe(2)
				expect(run.stderr).toContain('reflog')
				expect(existsSync(join(scratch.path, 'tmp/reports'))).toBe(false)
			} finally {
				scratch.destroy()
			}
		})
	})

	describe('the usage refusals', () => {
		it('refuses a call that names no report with the usage line', () => {
			const run = runSkillScript(KEEP_SCRIPT, ['--json'])
			expect(run.status).toBe(64)
			expect(run.stderr).toBe(
				'keep: --report names the report to keep; usage: keep.ts --report FILE.json [--json]\n',
			)
			expect(parseArguments(['extra']).success).toBe(false)
		})

		it('refuses each malformed flag with exit 64 and the flag it names', () => {
			expect(runFlagRefusals(KEEP_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})

	describe('the pure helpers', () => {
		it('scans a start against the end of the move second and each modification time', () => {
			const moved = 1_795_969_000_000
			const changes = [
				{ path: 'a.ts', modified: moved + 5000 },
				{ path: 'b.ts', modified: moved + 500.5 },
			]
			expect(REFLOG_RESOLUTION).toBe(1000)
			expect(scanStale(moved + 999, moved, [])).toStrictEqual([{ rule: 'move', moved }])
			expect(scanStale(moved + 1000, moved, [])).toStrictEqual([])
			expect(scanStale(moved + 1000, moved, changes)).toStrictEqual([
				{ rule: 'modified', path: 'a.ts', modified: moved + 5000 },
			])
			expect(scanStale(moved + 500, moved + 0, changes.slice(1))).toStrictEqual([
				{ rule: 'move', moved },
				{ rule: 'modified', path: 'b.ts', modified: moved + 500.5 },
			])
			expect(scanStale(moved + 5000, moved, changes)).toStrictEqual([])
		})

		it('builds the key, splits a NUL listing, and reads the start', () => {
			expect(buildKey('c0ffee', undefined)).toBe('c0ffee')
			expect(buildKey('c0ffee', 'd1e5')).toBe('c0ffee-d1e5')
			expect(splitEntries('a.ts\0b c.ts\0')).toStrictEqual(['a.ts', 'b c.ts'])
			expect(splitEntries('')).toStrictEqual([])
			expect(readStart('{"startTime":7,"testResults":[]}')).toStrictEqual({
				success: true,
				value: 7,
			})
			expect(readStart('{"startTime":"7","testResults":[]}').success).toBe(false)
		})

		it('describes each refusal with the report, the rule, and its time or path', () => {
			expect(describeName('x'.repeat(100))).toBe(`"${'x'.repeat(80)}…"`)
			expect(describeRefusal('r.json', 0, { rule: 'kept', path: 'tmp/reports/k/0.json' })).toBe(
				'keep: refused "r.json" (started 1970-01-01T00:00:00.000Z): "tmp/reports/k/0.json" already holds a report kept under this tree key and start, and a kept report is never overwritten',
			)
			expect(
				describeRefusal('r.json', 0, { rule: 'kept', path: `${'k'.repeat(105)}/0.json` }),
			).toContain(`"${'k'.repeat(105)}/0.json" already holds`)
			expect(describeRefusal('r.json', 0, { rule: 'modified', path: 'a.ts', modified: 1000 })).toBe(
				'keep: refused "r.json" (started 1970-01-01T00:00:00.000Z): "a.ts" changed at 1970-01-01T00:00:01.000Z, and a kept report starts at or after the modification time of every changed path',
			)
		})
	})
})
