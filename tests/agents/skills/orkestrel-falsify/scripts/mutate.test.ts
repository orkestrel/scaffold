import { spawnSync } from 'node:child_process'
import { closeSync, writeFileSync } from 'node:fs'
import { constants } from 'node:os'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createRecorder } from '@orkestrel/test'
import { createScratch } from '@orkestrel/test/server'
import {
	MUTATE_BREAK_EDIT,
	MUTATE_CASES_SCRIPT,
	MUTATE_CHECK_SCRIPT,
	MUTATE_SCRIPT,
	WORKSPACE_ROOT,
	renderEditFile,
	runSkillScript,
	runFlagRefusals,
} from '../../../../setupServer.js'
import {
	OPTIONS,
	RESTORE_ATTEMPTS,
	RESTORE_CODES,
	RESTORE_DELAY_MS,
	TAIL_LINES,
	applyEdits,
	closeRun,
	countOccurrences,
	digestBytes,
	digestFile,
	foldPath,
	isInside,
	isManifestEntry,
	keyEdit,
	matchesRetry,
	openLog,
	parseArguments,
	parseEdits,
	quote,
	readFileProblem,
	readLeftovers,
	readManifest,
	readSignals,
	readStrays,
	readTail,
	renderRefusal,
	resolveMutations,
	restoreFile,
	restoreSaved,
	retryWrite,
	runCommand,
	writeMutations,
	saveOriginals,
	waitDelay,
} from '../../../../../.agents/skills/orkestrel-falsify/scripts/mutate.ts'

describe('mutate.ts', () => {
	it('names a target the host cannot stat as a problem with its error code, and touches nothing', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-unreadable-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			expect(readFileProblem(join(scratch.path, 'target.txt'))).toBeUndefined()
			expect(readFileProblem(join(scratch.path, 'absent.txt'))).toBe('no such file')
			expect(readFileProblem(join(scratch.path, 't\u0000.txt'))).toMatch(/^cannot be read: \S+$/u)
			scratch.write(
				'edits.md',
				renderEditFile([{ path: 't\u0000.txt', reason: 'r', before: 'GOOD', after: 'BAD' }]),
			)
			const run = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, '-e', '0'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(64)
			expect(run.stderr).toContain(': cannot be read: ')
			expect(run.stderr).toContain('no file was touched and no command ran')
			expect(scratch.has('tmp')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('parses blocks in order and finds a line that opens no complete block', () => {
		const text = renderEditFile([
			{ path: 'a', reason: 'r', before: 'x', after: 'y' },
			{ path: 'b', reason: 'r', before: '```\nfenced\n```', after: '' },
		])
		expect(parseEdits(text)).toStrictEqual([
			{ number: 1, path: 'a', before: 'x', after: 'y' },
			{ number: 2, path: 'b', before: '```\nfenced\n```', after: '' },
		])
		expect(readStrays(text)).toStrictEqual([])
		expect(readStrays(`${text}\nold:\n`)).toStrictEqual(['old:'])
		expect(parseEdits('nothing')).toStrictEqual([])
	})

	it('applies a file’s edits in order, counts overlapping places, and names each edit that cannot apply', () => {
		expect(countOccurrences('aaa', 'aa')).toBe(2)
		expect(countOccurrences('a', '')).toBe(0)
		expect(countOccurrences('a.b', '.')).toBe(1)
		const edits = parseEdits(
			renderEditFile([
				{ path: 'f', reason: 'r', before: 'one', after: 'two' },
				{ path: 'f', reason: 'r', before: 'two', after: 'three' },
				{ path: 'f', reason: 'r', before: 'x', after: 'y' },
			]),
		)
		expect(applyEdits('one x x', edits)).toStrictEqual({
			text: 'three x x',
			problems: ['#3 f: old text occurs 2 times'],
		})
	})

	it('reads flags, positionals, containment, digests, and quotes at their edges', () => {
		expect(isInside('/root', '/root/a')).toBe(true)
		expect(isInside('/root', '/root')).toBe(false)
		expect(isInside('/root', '/other')).toBe(false)
		expect(digestBytes(Buffer.from('abc'))).toBe(
			'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
		)
		expect(quote('x'.repeat(90))).toBe(`"${'x'.repeat(80)}…"`)
	})

	it('resolves every edit before any write and names a missing file, an escaping path, and an ambiguous text', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-resolve-' })
		try {
			scratch.write('a.txt', 'alpha beta')
			scratch.write('b.txt', 'dup dup')
			const good = resolveMutations(
				scratch.path,
				parseEdits(
					renderEditFile([
						{ path: 'a.txt', reason: 'r', before: 'alpha', after: 'A' },
						{ path: 'a.txt', reason: 'r', before: 'beta', after: 'B' },
					]),
				),
			)
			expect(good.problems).toStrictEqual([])
			expect(good.mutations).toHaveLength(1)
			expect(good.mutations[0]?.mutated).toBe('A B')
			expect(good.mutations[0]?.original.toString('utf8')).toBe('alpha beta')
			const bad = resolveMutations(
				scratch.path,
				parseEdits(
					renderEditFile([
						{ path: 'a.txt', reason: 'r', before: 'alpha', after: 'A' },
						{ path: 'b.txt', reason: 'r', before: 'dup', after: 'x' },
						{ path: 'none.txt', reason: 'r', before: 'x', after: 'y' },
						{ path: '../outside.txt', reason: 'r', before: 'x', after: 'y' },
					]),
				),
			)
			expect(bad.problems).toStrictEqual([
				'#2 b.txt: old text occurs 2 times',
				'none.txt: no such file',
				'../outside.txt: path leaves the working directory',
			])
			expect(bad.mutations.map((mutation) => mutation.path)).toStrictEqual(['a.txt'])
			expect(scratch.read('a.txt')).toBe('alpha beta')
		} finally {
			scratch.destroy()
		}
	})

	it('saves the original bytes with a manifest of the original and mutated digests, and writes each original back over the mutated bytes', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-restore-' })
		try {
			scratch.write('a.txt', 'one')
			scratch.write('b.txt', 'two')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(
					renderEditFile([
						{ path: 'a.txt', reason: 'r', before: 'one', after: '1' },
						{ path: 'b.txt', reason: 'r', before: 'two', after: '2' },
					]),
				),
			)
			const { directory, entries } = saveOriginals(scratch.path, mutations)
			expect(scratch.names(directory)).toStrictEqual(['0.bak', '1.bak', 'manifest.json'])
			expect(scratch.read(join(directory, '1.bak'))).toBe('two')
			expect(entries).toStrictEqual([
				{
					path: 'a.txt',
					backup: '0.bak',
					digest: digestBytes(Buffer.from('one')),
					mutated: digestBytes(Buffer.from('1')),
				},
				{
					path: 'b.txt',
					backup: '1.bak',
					digest: digestBytes(Buffer.from('two')),
					mutated: digestBytes(Buffer.from('2')),
				},
			])
			expect(readManifest(directory)).toStrictEqual(entries)
			scratch.write('a.txt', '1')
			scratch.write('b.txt', '2')
			expect(restoreSaved(scratch.path, directory, entries)).toStrictEqual({
				restores: [
					{ path: 'a.txt', state: 'written', error: undefined },
					{ path: 'b.txt', state: 'written', error: undefined },
				],
				damaged: [],
				drift: [],
			})
			expect(scratch.read('a.txt')).toBe('one')
			expect(scratch.read('b.txt')).toBe('two')
			expect(digestFile(join(scratch.path, 'gone.txt'))).toBeUndefined()
			expect(digestFile(scratch.path)).toBeUndefined()
		} finally {
			scratch.destroy()
		}
	})

	it('restores only the mutated bytes: leaves a file that holds its original, and never overwrites a file another writer changed or removed', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-peer-' })
		try {
			scratch.write('a.txt', 'one')
			scratch.write('b.txt', 'two')
			scratch.write('c.txt', 'three')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(
					renderEditFile([
						{ path: 'a.txt', reason: 'r', before: 'one', after: '1' },
						{ path: 'b.txt', reason: 'r', before: 'two', after: '2' },
						{ path: 'c.txt', reason: 'r', before: 'three', after: '3' },
					]),
				),
			)
			const { directory, entries } = saveOriginals(scratch.path, mutations)
			scratch.write('a.txt', 'peer edit')
			scratch.remove('b.txt')
			const writes = createRecorder<readonly [string]>()
			const settlement = restoreSaved(scratch.path, directory, entries, (path, bytes) => {
				writes.handler(path)
				writeFileSync(path, bytes)
			})
			expect(settlement).toStrictEqual({
				restores: [
					{ path: 'a.txt', state: 'changed', error: undefined },
					{ path: 'b.txt', state: 'changed', error: undefined },
					{ path: 'c.txt', state: 'original', error: undefined },
				],
				damaged: [],
				drift: [],
			})
			expect(writes.count).toBe(0)
			expect(scratch.read('a.txt')).toBe('peer edit')
			expect(scratch.has('b.txt')).toBe(false)
			expect(scratch.read('c.txt')).toBe('three')
			const refusal = renderRefusal(scratch.path, directory, entries, settlement)
			expect(refusal).toContain('a.txt no longer holds the mutated bytes')
			expect(refusal).toContain('b.txt no longer holds the mutated bytes')
			expect(refusal).not.toContain('c.txt')
			expect(refusal).toContain(join(directory, '0.bak'))
			expect(refusal).toContain(`--restore tmp/probes/mutate/${basename(directory)}`)
			expect(closeRun(scratch.path, directory, entries)).toBe(refusal)
			expect(scratch.names(directory)).toStrictEqual(['0.bak', '1.bak', '2.bak', 'manifest.json'])
			scratch.write('a.txt', '1')
			scratch.write('b.txt', '2')
			expect(closeRun(scratch.path, directory, entries)).toBeUndefined()
			expect([scratch.read('a.txt'), scratch.read('b.txt')]).toStrictEqual(['one', 'two'])
			expect(scratch.has(directory)).toBe(false)
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('other.txt', 'KEEP\n')
			scratch.write(
				'edits.md',
				renderEditFile([
					{ path: 'target.txt', reason: 'r', before: 'GOOD', after: 'BAD' },
					{ path: 'other.txt', reason: 'r', before: 'KEEP', after: 'LOSE' },
				]),
			)
			const run = runSkillScript(
				MUTATE_SCRIPT,
				[
					'--edits',
					'edits.md',
					'--',
					process.execPath,
					'-e',
					"require('node:fs').writeFileSync('target.txt', 'PEER\\n'); process.exit(1)",
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(2)
			expect(run.json).toBeUndefined()
			expect(run.stderr).toContain('target.txt no longer holds the mutated bytes')
			expect(run.stderr).not.toContain('other.txt no longer')
			expect(run.stderr).toMatch(/--restore tmp\/probes\/mutate\/run-\S+/u)
			expect(scratch.read('target.txt')).toBe('PEER\n')
			expect(scratch.read('other.txt')).toBe('KEEP\n')
			const [kept] = scratch.names('tmp/probes/mutate')
			expect(kept).toMatch(/^run-/u)
			expect(scratch.read(join('tmp/probes/mutate', kept ?? '', '0.bak'))).toBe('GOOD\n')
			const again = runSkillScript(
				MUTATE_SCRIPT,
				['--restore', `tmp/probes/mutate/${kept ?? ''}`],
				{
					cwd: scratch.path,
				},
			)
			expect(again.status).toBe(2)
			expect(again.stderr).toContain('target.txt no longer holds the mutated bytes')
			expect(scratch.read('target.txt')).toBe('PEER\n')
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual([kept])
			scratch.write('swap/target.txt', 'GOOD\n')
			scratch.write(
				'swap/swap.cjs',
				"const fs = require('node:fs')\nfs.rmSync('target.txt')\nfs.mkdirSync('target.txt')",
			)
			scratch.write('swap/edits.md', MUTATE_BREAK_EDIT)
			const swapped = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, 'swap.cjs'],
				{ cwd: join(scratch.path, 'swap') },
			)
			expect(swapped.status).toBe(2)
			expect(swapped.stderr).toContain(
				'restore not proven: target.txt no longer holds the mutated bytes',
			)
			const [swapKept] = scratch.names('swap/tmp/probes/mutate')
			expect(swapped.stderr).toContain(`--restore tmp/probes/mutate/${swapKept ?? ''}`)
			expect(scratch.names('swap/target.txt')).toStrictEqual([])
			expect(scratch.read(join('swap/tmp/probes/mutate', swapKept ?? '', '0.bak'))).toBe('GOOD\n')
		} finally {
			scratch.destroy()
		}
	})

	it('writes nothing when a saved file no longer matches its manifest digest', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-damaged-' })
		try {
			scratch.write('a.txt', 'one')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }])),
			)
			const { directory, entries } = saveOriginals(scratch.path, mutations)
			scratch.write('a.txt', '1')
			scratch.write(join(directory, '0.bak'), 'tampered')
			const settlement = restoreSaved(scratch.path, directory, entries)
			expect(settlement).toStrictEqual({ restores: [], damaged: ['a.txt'], drift: [] })
			expect(renderRefusal(scratch.path, directory, entries, settlement)).toContain(
				'the saved bytes of a.txt no longer match manifest.json',
			)
			expect(scratch.read('a.txt')).toBe('1')
		} finally {
			scratch.destroy()
		}
	})

	it('retries a restore write the host refuses with UNKNOWN, EBUSY, or EPERM, waiting between attempts, until it lands', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-retry-' })
		try {
			expect(RESTORE_CODES).toStrictEqual(['UNKNOWN', 'EBUSY', 'EPERM'])
			expect(RESTORE_ATTEMPTS).toBeGreaterThan(1)
			const held = digestBytes(Buffer.from('MUTATED'))
			for (const code of RESTORE_CODES) {
				scratch.write(`${code}.txt`, 'MUTATED')
				const target = join(scratch.path, `${code}.txt`)
				const writes = createRecorder<readonly [string]>()
				const started = performance.now()
				const landed = retryWrite(target, Buffer.from(code), held, (path, bytes) => {
					writes.handler(path)
					if (writes.count < RESTORE_ATTEMPTS) {
						throw Object.assign(new Error(`${code}: refused, open`), { code })
					}
					writeFileSync(path, bytes)
				})
				expect.soft(landed, code).toBe(true)
				expect.soft(writes.count, code).toBe(RESTORE_ATTEMPTS)
				expect
					.soft(performance.now() - started, code)
					.toBeGreaterThanOrEqual((RESTORE_ATTEMPTS - 1) * RESTORE_DELAY_MS)
				expect.soft(scratch.read(`${code}.txt`), code).toBe(code)
			}
			scratch.write('x.txt', 'MUTATED')
			const exhausted = createRecorder<readonly [string]>()
			expect(() =>
				retryWrite(join(scratch.path, 'x.txt'), Buffer.from('x'), held, (path) => {
					exhausted.handler(path)
					throw Object.assign(new Error('UNKNOWN: refused'), { code: 'UNKNOWN' })
				}),
			).toThrow('UNKNOWN: refused')
			expect(exhausted.count).toBe(RESTORE_ATTEMPTS)
			expect(scratch.read('x.txt')).toBe('MUTATED')
			scratch.write('a.txt', 'one')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }])),
			)
			const { directory, entries } = saveOriginals(scratch.path, mutations)
			const [entry] = entries
			if (entry === undefined) throw new Error('saveOriginals wrote no entry')
			scratch.write('a.txt', '1')
			const flaky = createRecorder<readonly [string]>()
			expect(
				restoreFile(scratch.path, entry, Buffer.from('one'), (path, bytes) => {
					flaky.handler(path)
					if (flaky.count === 1)
						throw Object.assign(new Error('UNKNOWN: open'), { code: 'UNKNOWN' })
					writeFileSync(path, bytes)
				}),
			).toStrictEqual({ path: 'a.txt', state: 'written', error: undefined })
			expect(flaky.count).toBe(2)
			expect(scratch.read('a.txt')).toBe('one')
			expect(scratch.names(directory)).toContain('manifest.json')
		} finally {
			scratch.destroy()
		}
	})

	it('ends a restore write at once on any refusal it does not retry, ENOENT included, and keeps the mutated file', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-refuse-' })
		try {
			expect(matchesRetry(Object.assign(new Error('x'), { code: 'EBUSY' }))).toBe(true)
			expect(matchesRetry(Object.assign(new Error('x'), { code: 'ENOENT' }))).toBe(false)
			expect(matchesRetry(new Error('x'))).toBe(false)
			expect(matchesRetry({ code: 'EBUSY' })).toBe(false)
			scratch.write('x.txt', 'MUTATED')
			for (const code of ['ENOENT', 'EACCES']) {
				const writes = createRecorder<readonly [string]>()
				expect(() =>
					retryWrite(
						join(scratch.path, 'x.txt'),
						Buffer.from('x'),
						digestBytes(Buffer.from('MUTATED')),
						(path) => {
							writes.handler(path)
							throw Object.assign(new Error(`${code}: refused`), { code })
						},
					),
				).toThrow(`${code}: refused`)
				expect.soft(writes.count, code).toBe(1)
			}
			scratch.write('a.txt', 'one')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }])),
			)
			const { directory, entries } = saveOriginals(scratch.path, mutations)
			scratch.write('a.txt', '1')
			const settlement = restoreSaved(scratch.path, directory, entries, () => {
				throw Object.assign(new Error('EBUSY: resource busy'), { code: 'EBUSY' })
			})
			expect(settlement.restores).toStrictEqual([
				{ path: 'a.txt', state: 'refused', error: 'EBUSY: resource busy' },
			])
			expect(renderRefusal(scratch.path, directory, entries, settlement)).toContain(
				'the host refused the write of a.txt',
			)
			expect(scratch.read('a.txt')).toBe('1')
			const started = performance.now()
			waitDelay(20)
			expect(performance.now() - started).toBeGreaterThanOrEqual(19)
		} finally {
			scratch.destroy()
		}
	})

	it('re-reads a file before each retried restore write, and keeps the bytes another writer landed while the host refused the first write', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-retry-peer-' })
		try {
			scratch.write('a.txt', 'one')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }])),
			)
			const { entries } = saveOriginals(scratch.path, mutations)
			const [entry] = entries
			if (entry === undefined) throw new Error('saveOriginals wrote no entry')
			scratch.write('a.txt', '1')
			const writes = createRecorder<readonly [string]>()
			const restore = restoreFile(scratch.path, entry, Buffer.from('one'), (path, bytes) => {
				writes.handler(path)
				if (writes.count === 1) {
					writeFileSync(path, 'PEER')
					throw Object.assign(new Error('EBUSY: held by a peer'), { code: 'EBUSY' })
				}
				writeFileSync(path, bytes)
			})
			expect(restore).toStrictEqual({ path: 'a.txt', state: 'changed', error: undefined })
			expect(writes.count).toBe(1)
			expect(scratch.read('a.txt')).toBe('PEER')
		} finally {
			scratch.destroy()
		}
	})

	it('writes the mutated files only while each holds the bytes the edits resolved against, and writes none when a peer edit landed after resolve', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-stale-' })
		try {
			scratch.write('a.txt', 'one')
			scratch.write('b.txt', 'two')
			const edits = parseEdits(
				renderEditFile([
					{ path: 'a.txt', reason: 'r', before: 'one', after: '1' },
					{ path: 'b.txt', reason: 'r', before: 'two', after: '2' },
				]),
			)
			const { mutations } = resolveMutations(scratch.path, edits)
			scratch.write('b.txt', 'two, edited by a peer')
			expect(writeMutations(scratch.path, mutations)).toStrictEqual({
				stale: ['b.txt'],
				error: undefined,
			})
			expect([scratch.read('a.txt'), scratch.read('b.txt')]).toStrictEqual([
				'one',
				'two, edited by a peer',
			])
			scratch.write('b.txt', 'two')
			expect(writeMutations(scratch.path, mutations)).toStrictEqual({ stale: [], error: undefined })
			expect([scratch.read('a.txt'), scratch.read('b.txt')]).toStrictEqual(['1', '2'])
		} finally {
			scratch.destroy()
		}
	})

	it('runs a command with no shell and reports a refused write or a missing command as a run that never exited', async () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-run-' })
		try {
			const log = join(scratch.path, 'run.log')
			expect(await runCommand(process.execPath, ['-e', 'process.exit(4)'], log)).toStrictEqual({
				exit: 4,
				error: undefined,
			})
			expect((await runCommand(process.execPath, ['-e', '0'], log)).exit).toBe(0)
			expect(
				(
					await runCommand(
						process.execPath,
						['-e', "console.log('to-out'); console.error('to-err')"],
						log,
					)
				).exit,
			).toBe(0)
			expect(scratch.read('run.log')).toContain('to-out')
			expect(scratch.read('run.log')).toContain('to-err')
			const unwritable = await runCommand(
				process.execPath,
				['-e', '0'],
				join(scratch.path, 'gone', 'x.log'),
			)
			expect(typeof openLog(join(scratch.path, 'gone', 'x.log'))).toBe('string')
			const opened = openLog(join(scratch.path, 'opened.log'))
			expect(typeof opened).toBe('number')
			if (typeof opened !== 'number') throw new Error('openLog opened no descriptor')
			closeSync(opened)
			expect(scratch.has('opened.log')).toBe(true)
			expect(unwritable.exit).toBeUndefined()
			expect(unwritable.error).toBeDefined()
			expect(readTail(join(scratch.path, 'gone', 'x.log'), TAIL_LINES)).toBe('')
			scratch.write('three.log', ['a', 'b', 'c', ''].join('\n'))
			expect(readTail(join(scratch.path, 'three.log'), 2)).toBe(['b', 'c', ''].join('\n'))
			expect(readTail(join(scratch.path, 'three.log'), TAIL_LINES)).toBe(
				['a', 'b', 'c', ''].join('\n'),
			)
			const missing = await runCommand('orkestrel-no-such-command', [], log)
			expect(missing.exit).toBeUndefined()
			expect(missing.error).toContain('ENOENT')
			scratch.write('a.txt', 'one')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }])),
			)
			expect(
				writeMutations(scratch.path, mutations, () => {
					throw new Error('EACCES: refused, open')
				}),
			).toStrictEqual({ stale: [], error: 'EACCES: refused, open' })
			expect(scratch.read('a.txt')).toBe('one')
		} finally {
			scratch.destroy()
		}
	})

	it('fails the mutated run, passes the restored run, restores the bytes, and prints both exits as one JSON line', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-ok-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('check.cjs', MUTATE_CHECK_SCRIPT)
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			const run = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, 'check.cjs', '--verbose'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.json).toStrictEqual({
				edits: 1,
				files: [{ path: 'target.txt', digest: digestBytes(Buffer.from('GOOD\n')) }],
				mutatedExit: 1,
				restoredExit: 0,
				mutatedLog: 'edits.md.mutated.log',
				restoredLog: 'edits.md.restored.log',
				restored: true,
			})
			expect(scratch.read('target.txt')).toBe('GOOD\n')
			expect(scratch.read('runs.txt')).toBe('xx')
			expect(run.stderr).toContain('child-ran --verbose')
			expect(run.stderr).toContain('originals saved under')
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual([])
		} finally {
			scratch.destroy()
		}
	})

	it('writes each run’s output to its own log beside the edit file and names both logs in the receipt', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-logs-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('cases.cjs', MUTATE_CASES_SCRIPT)
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			const run = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, 'cases.cjs'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(run.json).toMatchObject({
				mutatedExit: 1,
				restoredExit: 0,
				mutatedLog: 'edits.md.mutated.log',
				restoredLog: 'edits.md.restored.log',
			})
			expect(scratch.has('edits.md.mutated.log')).toBe(true)
			expect(scratch.has('edits.md.restored.log')).toBe(true)
			const mutatedLog = scratch.read('edits.md.mutated.log')
			const restoredLog = scratch.read('edits.md.restored.log')
			expect(mutatedLog).toContain('case-save: FAILED under the mutation')
			expect(mutatedLog).toContain('case-load: ok\n')
			expect(mutatedLog).not.toContain('case-save: ok')
			expect(restoredLog).toContain('case-load: ok; case-save: ok')
			expect(restoredLog).not.toContain('FAILED')
			expect(run.stderr).toContain('case-save: FAILED under the mutation')
			expect(run.stderr).not.toContain('case-save: ok')
			expect(scratch.read('target.txt')).toBe('GOOD\n')
		} finally {
			scratch.destroy()
		}
	})

	it('overwrites the logs of an earlier run and cuts the printed tail of the mutated run to its last lines', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-tail-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			scratch.write('edits.md.mutated.log', 'stale mutated\n')
			scratch.write('edits.md.restored.log', 'stale restored\n')
			const total = TAIL_LINES * 2
			const run = runSkillScript(
				MUTATE_SCRIPT,
				[
					'--edits',
					'edits.md',
					'--',
					process.execPath,
					'-e',
					`for (let i = 1; i <= ${String(total)}; i++) console.log('line-' + i)\nprocess.exit(require('node:fs').readFileSync('target.txt', 'utf8').includes('BAD') ? 1 : 0)`,
				],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(0)
			expect(scratch.read('edits.md.mutated.log')).not.toContain('stale')
			expect(scratch.read('edits.md.restored.log')).not.toContain('stale')
			expect(scratch.read('edits.md.mutated.log')).toContain('line-1\n')
			expect(run.stderr).toContain(`line-${String(total)}\n`)
			expect(run.stderr).toContain(`line-${String(total - TAIL_LINES + 1)}\n`)
			expect(run.stderr).not.toContain(`line-${String(total - TAIL_LINES)}\n`)
		} finally {
			scratch.destroy()
		}
	})

	it('exits 3 when the mutation survives or the restored run fails', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-three-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('pass.cjs', "console.log('pass')")
			scratch.write('fail.cjs', 'process.exit(1)')
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			const survived = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, 'pass.cjs'],
				{ cwd: scratch.path },
			)
			expect(survived.status).toBe(3)
			expect(survived.json).toMatchObject({ mutatedExit: 0, restoredExit: 0, restored: true })
			const broken = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, 'fail.cjs'],
				{ cwd: scratch.path },
			)
			expect(broken.status).toBe(3)
			expect(broken.json).toMatchObject({ mutatedExit: 1, restoredExit: 1 })
			expect(scratch.read('target.txt')).toBe('GOOD\n')
		} finally {
			scratch.destroy()
		}
	})

	it('touches no file and runs no command when an edit does not resolve, exiting 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-unresolved-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('check.cjs', MUTATE_CHECK_SCRIPT)
			scratch.write(
				'edits.md',
				renderEditFile([{ path: 'target.txt', reason: 'r', before: 'NOPE', after: 'x' }]),
			)
			const run = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, 'check.cjs'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(64)
			expect(run.stderr).toContain('no file was touched and no command ran')
			expect(run.stderr).toContain('#1 target.txt: old text occurs 0 times')
			expect(scratch.has('runs.txt')).toBe(false)
			expect(scratch.has('tmp')).toBe(false)
			expect(scratch.read('target.txt')).toBe('GOOD\n')
		} finally {
			scratch.destroy()
		}
	})

	it('restores the file and exits 2 when the command cannot start', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-spawn-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			const run = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', 'orkestrel-no-such-command'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('the command did not exit')
			expect(scratch.read('target.txt')).toBe('GOOD\n')
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual([])
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a missing edit file, a missing command, a stray positional, and an edit file with no block with exit 64', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-usage-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			scratch.write('stray.md', `${MUTATE_BREAK_EDIT}\n### b\nreason: half a block\n`)
			scratch.write('empty.md', 'nothing\n')
			const cwd = { cwd: scratch.path }
			const node = process.execPath
			expect(runSkillScript(MUTATE_SCRIPT, [], cwd).status).toBe(64)
			expect(runSkillScript(MUTATE_SCRIPT, ['--edits', 'edits.md'], cwd).status).toBe(64)
			expect(runSkillScript(MUTATE_SCRIPT, ['--edits', 'edits.md', '--'], cwd).status).toBe(64)
			expect(runSkillScript(MUTATE_SCRIPT, ['--', node, '-e', '0'], cwd).status).toBe(64)
			expect(
				runSkillScript(MUTATE_SCRIPT, ['--edits', 'edits.md', 'extra', '--', node, '-e', '0'], cwd)
					.status,
			).toBe(64)
			const gone = runSkillScript(MUTATE_SCRIPT, ['--edits', 'gone.md', '--', node, '-e', '0'], cwd)
			expect(gone.status).toBe(64)
			expect(gone.stderr).toContain('"gone.md"')
			const stray = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'stray.md', '--', node, '-e', '0'],
				cwd,
			)
			expect(stray.status).toBe(64)
			expect(stray.stderr).toContain('"### b"')
			const empty = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'empty.md', '--', node, '-e', '0'],
				cwd,
			)
			expect(empty.status).toBe(64)
			expect(empty.stderr).toContain('no complete edit block')
			expect(scratch.read('target.txt')).toBe('GOOD\n')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses an unknown flag before the bare --, reads the --flag=value form, and passes everything after the first bare -- on unchanged', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-flags-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			const cwd = { cwd: scratch.path }
			const node = process.execPath
			const unknown = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--no-such-flag', '--', node, '-e', '0'],
				cwd,
			)
			expect(unknown.status).toBe(64)
			expect(unknown.stderr).toContain("'--no-such-flag'")
			expect(unknown.stderr).toContain('usage: mutate.ts')
			const bare = runSkillScript(MUTATE_SCRIPT, ['--edits', '--', node, '-e', '0'], cwd)
			expect(bare.status).toBe(64)
			expect(bare.stderr).toContain("'--edits")
			const both = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', '--no-such-flag', '--', node, '-e', '0'],
				cwd,
			)
			expect(both.status).toBe(64)
			expect(both.stderr).toContain("'--edits'")
			expect(scratch.has('tmp')).toBe(false)
			const passed = runSkillScript(
				MUTATE_SCRIPT,
				[
					'--edits',
					'edits.md',
					'--',
					node,
					'-e',
					'process.exit(process.argv.includes("--after") ? 0 : 9)',
					'--',
					'--after',
				],
				cwd,
			)
			expect(passed.json).toMatchObject({ mutatedExit: 0, restoredExit: 0 })
			expect(scratch.read('target.txt')).toBe('GOOD\n')
			const echoed = runSkillScript(
				MUTATE_SCRIPT,
				[
					'--edits=edits.md',
					'--',
					node,
					'-e',
					'console.log(JSON.stringify(process.argv.slice(1))); process.exit(require("node:fs").readFileSync("target.txt", "utf8").includes("GOOD") ? 0 : 1)',
					'--',
					'--edits',
					'--x=1',
				],
				cwd,
			)
			expect(echoed.status).toBe(0)
			expect(echoed.json).toMatchObject({ mutatedExit: 1, restoredExit: 0 })
			expect(scratch.read('edits.md.mutated.log')).toContain('["--edits","--x=1"]')
			expect(parseArguments(['--edits=e.md'])).toEqual({
				success: true,
				value: { values: { edits: 'e.md' }, positionals: [] },
			})
		} finally {
			scratch.destroy()
		}
	})

	it('folds case only where the host folds it, and names one file once whatever its spelling', () => {
		expect(foldPath('A/B.TS', 'win32')).toBe('a/b.ts')
		expect(foldPath('A/B.TS', 'darwin')).toBe('a/b.ts')
		expect(foldPath('A/B.TS', 'linux')).toBe('A/B.TS')
		const root = join('root', 'dir')
		const [first, second, third] = parseEdits(
			renderEditFile([
				{ path: 'src/a.ts', reason: 'r', before: 'x', after: 'y' },
				{ path: './src/a.ts', reason: 'r', before: 'x', after: 'y' },
				{ path: 'src/b.ts', reason: 'r', before: 'x', after: 'y' },
			]),
		)
		expect(first === undefined ? '' : keyEdit(root, first)).toBe(
			second === undefined ? '-' : keyEdit(root, second),
		)
		expect(first === undefined ? '' : keyEdit(root, first)).not.toBe(
			third === undefined ? '' : keyEdit(root, third),
		)
	})

	it('applies edits that spell one file two ways in order, so an edit to text an earlier edit removed does not resolve', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-spelling-' })
		try {
			scratch.write('src/a.txt', 'alpha')
			scratch.write('check.cjs', MUTATE_CHECK_SCRIPT)
			const aliased = renderEditFile([
				{ path: 'src/a.txt', reason: 'r', before: 'alpha', after: 'beta' },
				{ path: './src/a.txt', reason: 'r', before: 'alpha', after: 'gamma' },
			])
			const refused = resolveMutations(scratch.path, parseEdits(aliased))
			expect(refused.problems).toStrictEqual(['#2 ./src/a.txt: old text occurs 0 times'])
			expect(refused.mutations).toStrictEqual([])
			const chained = resolveMutations(
				scratch.path,
				parseEdits(
					renderEditFile([
						{ path: 'src/a.txt', reason: 'r', before: 'alpha', after: 'beta' },
						{ path: './src/a.txt', reason: 'r', before: 'beta', after: 'gamma' },
					]),
				),
			)
			expect(chained.problems).toStrictEqual([])
			expect(chained.mutations.map((mutation) => [mutation.path, mutation.mutated])).toStrictEqual([
				['src/a.txt', 'gamma'],
			])
			scratch.write('aliased.md', aliased)
			const run = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'aliased.md', '--', process.execPath, 'check.cjs'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(64)
			expect(run.stderr).toContain('#2 ./src/a.txt: old text occurs 0 times')
			expect(scratch.read('src/a.txt')).toBe('alpha')
			expect(scratch.has('runs.txt')).toBe(false)
			expect(scratch.has('tmp')).toBe(false)
		} finally {
			scratch.destroy()
		}
	})

	it('reads the run directories an earlier run left, the manifest they keep, and writes the saved bytes back', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-manifest-' })
		try {
			expect(readLeftovers(scratch.path)).toStrictEqual([])
			scratch.write('tmp/probes/mutate/run-b/manifest.json', '[]')
			scratch.write('tmp/probes/mutate/run-a/manifest.json', '[]')
			scratch.write('tmp/probes/mutate/other/manifest.json', '[]')
			expect(readLeftovers(scratch.path)).toStrictEqual(['run-a', 'run-b'])
			const entry = {
				path: 'a.txt',
				backup: '0.bak',
				digest: digestBytes(Buffer.from('saved')),
				mutated: digestBytes(Buffer.from('changed')),
			}
			expect(isManifestEntry(entry)).toBe(true)
			expect(isManifestEntry({ ...entry, backup: 'x/0.bak' })).toBe(false)
			expect(isManifestEntry({ ...entry, backup: '' })).toBe(false)
			expect(isManifestEntry({ path: 'a.txt', backup: '0.bak', digest: 'abc' })).toBe(false)
			expect(isManifestEntry({ ...entry, mutated: 1 })).toBe(false)
			expect(isManifestEntry({ ...entry, path: 1 })).toBe(false)
			expect(isManifestEntry(null)).toBe(false)
			scratch.write('tmp/probes/mutate/run-a/manifest.json', JSON.stringify([entry]))
			expect(readManifest(join(scratch.path, 'tmp/probes/mutate/run-a'))).toStrictEqual([entry])
			scratch.write('tmp/probes/mutate/run-a/manifest.json', JSON.stringify([entry, 'x']))
			expect(readManifest(join(scratch.path, 'tmp/probes/mutate/run-a'))).toBeUndefined()
			scratch.write('tmp/probes/mutate/run-a/manifest.json', '{')
			expect(readManifest(join(scratch.path, 'tmp/probes/mutate/run-a'))).toBeUndefined()
			scratch.write('tmp/probes/mutate/run-a/manifest.json', '{}')
			expect(readManifest(join(scratch.path, 'tmp/probes/mutate/run-a'))).toBeUndefined()
			expect(readManifest(join(scratch.path, 'tmp/probes/mutate/run-none'))).toBeUndefined()
			scratch.write('tmp/probes/mutate/run-a/0.bak', 'saved')
			scratch.write('a.txt', 'changed')
			const directory = join(scratch.path, 'tmp/probes/mutate/run-a')
			expect(restoreSaved(scratch.path, directory, [entry]).restores).toStrictEqual([
				{ path: 'a.txt', state: 'written', error: undefined },
			])
			expect(scratch.read('a.txt')).toBe('saved')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a new run while a run directory remains, names the --restore line, and touches nothing', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-leftover-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('check.cjs', MUTATE_CHECK_SCRIPT)
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			scratch.write('tmp/probes/mutate/run-left/manifest.json', '[]')
			const run = runSkillScript(
				MUTATE_SCRIPT,
				['--edits', 'edits.md', '--', process.execPath, 'check.cjs'],
				{ cwd: scratch.path },
			)
			expect(run.status).toBe(64)
			expect(run.stderr).toContain('--restore tmp/probes/mutate/run-left')
			expect(run.stderr).toContain('no file was touched and no command ran')
			expect(scratch.read('target.txt')).toBe('GOOD\n')
			expect(scratch.has('runs.txt')).toBe(false)
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual(['run-left'])
		} finally {
			scratch.destroy()
		}
	})

	it('restores the saved originals of a killed run, proves each digest from the manifest, and deletes the run directory', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-restore-run-' })
		try {
			scratch.write('a.txt', 'one')
			scratch.write('sub/b.txt', 'two')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(
					renderEditFile([
						{ path: 'a.txt', reason: 'r', before: 'one', after: '1' },
						{ path: 'sub/b.txt', reason: 'r', before: 'two', after: '2' },
					]),
				),
			)
			const name = basename(saveOriginals(scratch.path, mutations).directory)
			// The run was killed after its first mutated write, so b.txt still holds its original.
			scratch.write('a.txt', '1')
			const run = runSkillScript(MUTATE_SCRIPT, ['--restore', `tmp/probes/mutate/${name}`], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(0)
			expect(run.json).toStrictEqual({
				files: [
					{ path: 'a.txt', digest: digestBytes(Buffer.from('one')) },
					{ path: 'sub/b.txt', digest: digestBytes(Buffer.from('two')) },
				],
				restored: true,
			})
			expect(scratch.read('a.txt')).toBe('one')
			expect(scratch.read('sub/b.txt')).toBe('two')
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual([])
		} finally {
			scratch.destroy()
		}
	})

	it('writes nothing and keeps the run directory when a saved file no longer matches the manifest', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-restore-damaged-' })
		try {
			scratch.write('a.txt', 'one')
			const { mutations } = resolveMutations(
				scratch.path,
				parseEdits(renderEditFile([{ path: 'a.txt', reason: 'r', before: 'one', after: '1' }])),
			)
			const name = basename(saveOriginals(scratch.path, mutations).directory)
			scratch.write('a.txt', '1')
			scratch.write(join('tmp/probes/mutate', name, '0.bak'), 'tampered')
			const run = runSkillScript(MUTATE_SCRIPT, ['--restore', `tmp/probes/mutate/${name}`], {
				cwd: scratch.path,
			})
			expect(run.status).toBe(2)
			expect(run.stderr).toContain('a.txt')
			expect(run.stderr).toContain('no longer match')
			expect(scratch.read('a.txt')).toBe('1')
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual([name])
		} finally {
			scratch.destroy()
		}
	})

	it('lists SIGINT, SIGTERM, and SIGBREAK on Windows and SIGHUP in its place elsewhere', () => {
		expect(readSignals('win32')).toStrictEqual(['SIGINT', 'SIGTERM', 'SIGBREAK'])
		expect(readSignals('linux')).toStrictEqual(['SIGINT', 'SIGTERM', 'SIGHUP'])
		expect(readSignals('darwin')).toStrictEqual(['SIGINT', 'SIGTERM', 'SIGHUP'])
	})

	it('restores a guarded run on its own exit, exits 2 when that restore is refused, and leaves the tree mutated once the guard is released', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-guard-exit-' })
		try {
			const opening = [
				`const m = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)})`,
				"const fs = await import('node:fs')",
				'const root = process.cwd()',
				"const { mutations } = m.resolveMutations(root, m.parseEdits(fs.readFileSync('edits.md', 'utf8')))",
				'const saved = m.saveOriginals(root, mutations)',
				'for (const mutation of mutations) fs.writeFileSync(mutation.path, mutation.mutated)',
				'const guard = new AbortController()',
				'm.guardRun(root, saved.directory, saved.entries, guard)',
			]
			const cases = [
				{
					name: 'exit',
					action: 'process.exit(5)',
					status: 5,
					target: 'GOOD\n',
					kept: false,
					stderr: /exit 5 ended the run before its restore/u,
				},
				{
					name: 'released',
					action: 'guard.abort(); process.exit(5)',
					status: 5,
					target: 'BAD\n',
					kept: true,
					stderr: /^(?![\s\S]*(?:ended the run|restore not proven))/u,
				},
				{
					name: 'refused',
					action:
						"fs.writeFileSync(saved.directory + '/' + saved.entries[0].backup, 'tampered'); process.exit(5)",
					status: 2,
					target: 'BAD\n',
					kept: true,
					stderr:
						/the saved bytes of target\.txt no longer match[\s\S]*--restore tmp\/probes\/mutate\/run-/u,
				},
			]
			for (const { name, action, status, target, kept, stderr } of cases) {
				scratch.remove('tmp')
				scratch.write('target.txt', 'GOOD\n')
				scratch.write('edits.md', MUTATE_BREAK_EDIT)
				const run = spawnSync(
					process.execPath,
					['--input-type=module', '-e', [...opening, action].join('\n')],
					{ cwd: scratch.path, encoding: 'utf8', windowsHide: true },
				)
				expect.soft(run.status, `${name}: ${run.stderr}`).toBe(status)
				expect.soft(scratch.read('target.txt'), name).toBe(target)
				expect.soft(scratch.names('tmp/probes/mutate').length, name).toBe(kept ? 1 : 0)
				expect.soft(run.stderr, name).toMatch(stderr)
			}
		} finally {
			scratch.destroy()
		}
	})

	it('restores a guarded run on each signal its host lists and exits 128 plus the signal number, or 2 when that restore is refused', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-guard-signal-' })
		try {
			// Node's process.kill terminates a Windows process without running a listener, so a Windows
			// run emits the signal to its listeners; a console control event delivers it for real.
			const deliver =
				process.platform === 'win32'
					? 'process.emit(SIGNAL, SIGNAL)'
					: 'process.kill(process.pid, SIGNAL)'
			const signals = readSignals(process.platform)
			const cases = [
				...signals.map((signal) => ({ signal, refused: false })),
				{ signal: signals[0] ?? 'SIGINT', refused: true },
			]
			for (const { signal, refused } of cases) {
				const name = `${signal}${refused ? ' refused' : ''}`
				scratch.remove('tmp')
				scratch.write('target.txt', 'GOOD\n')
				scratch.write('edits.md', MUTATE_BREAK_EDIT)
				const code = [
					`const m = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)})`,
					"const fs = await import('node:fs')",
					'const root = process.cwd()',
					"const { mutations } = m.resolveMutations(root, m.parseEdits(fs.readFileSync('edits.md', 'utf8')))",
					'const saved = m.saveOriginals(root, mutations)',
					'for (const mutation of mutations) fs.writeFileSync(mutation.path, mutation.mutated)',
					refused
						? "fs.writeFileSync(saved.directory + '/' + saved.entries[0].backup, 'tampered')"
						: '',
					'm.guardRun(root, saved.directory, saved.entries, new AbortController())',
					'setTimeout(() => process.exit(9), 10000)',
					`const SIGNAL = ${JSON.stringify(signal)}`,
					deliver,
				].join('\n')
				const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				})
				expect
					.soft(run.status, `${name}: ${run.stderr}`)
					.toBe(refused ? 2 : 128 + constants.signals[signal])
				expect.soft(scratch.read('target.txt'), name).toBe(refused ? 'BAD\n' : 'GOOD\n')
				expect.soft(scratch.names('tmp/probes/mutate').length, name).toBe(refused ? 1 : 0)
				expect
					.soft(run.stderr, name)
					.toContain(
						refused
							? 'the saved bytes of target.txt no longer match'
							: `${signal} ended the run before its restore`,
					)
			}
		} finally {
			scratch.destroy()
		}
	})

	it('guards the run mode from its mutated write: an exit while the command runs restores the tree', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-guard-run-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			const code = [
				`const m = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)})`,
				"const fs = await import('node:fs')",
				"const edits = m.parseEdits(fs.readFileSync('edits.md', 'utf8'))",
				// runEdits writes the mutation and starts the command before its first await.
				`void m.runEdits(process.cwd(), 'edits.md', edits, [process.execPath, '-e', '0'])`,
				"fs.writeFileSync('seen.txt', fs.readFileSync('target.txt', 'utf8'))",
				'process.exit(7)',
			].join('\n')
			const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
				cwd: scratch.path,
				encoding: 'utf8',
				windowsHide: true,
			})
			expect.soft(run.status, run.stderr).toBe(7)
			expect(scratch.read('seen.txt')).toBe('BAD\n')
			expect(scratch.read('target.txt')).toBe('GOOD\n')
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual([])
			expect(run.stderr).toContain('exit 7 ended the run before its restore')
		} finally {
			scratch.destroy()
		}
	})

	it('guards --restore from its first write: an exit inside the restore restores the tree again', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-guard-restore-' })
		try {
			scratch.write('target.txt', 'GOOD\n')
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			const code = [
				`const m = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)})`,
				"const fs = await import('node:fs')",
				'const root = process.cwd()',
				"const { mutations } = m.resolveMutations(root, m.parseEdits(fs.readFileSync('edits.md', 'utf8')))",
				'const saved = m.saveOriginals(root, mutations)',
				'for (const mutation of mutations) fs.writeFileSync(mutation.path, mutation.mutated)',
				// The restore's own writer ends the process before it writes a byte.
				'm.restoreRun(root, saved.directory, () => process.exit(7))',
			].join('\n')
			const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
				cwd: scratch.path,
				encoding: 'utf8',
				windowsHide: true,
			})
			expect.soft(run.status, run.stderr).toBe(7)
			expect(scratch.read('target.txt')).toBe('GOOD\n')
			expect(scratch.names('tmp/probes/mutate')).toStrictEqual([])
			expect(run.stderr).toContain('exit 7 ended the run before its restore')
		} finally {
			scratch.destroy()
		}
	})

	it('refuses a --restore that names no run directory, a manifest path that escapes, and a --restore beside a run', () => {
		const scratch = createScratch({ prefix: 'orkestrel-mutate-restore-usage-' })
		try {
			scratch.write('edits.md', MUTATE_BREAK_EDIT)
			scratch.write('tmp/probes/mutate/other/manifest.json', '[]')
			scratch.write('tmp/probes/mutate/run-bare/note.txt', 'no manifest')
			scratch.write(
				'tmp/probes/mutate/run-evil/manifest.json',
				JSON.stringify([{ path: '../escape.txt', backup: '0.bak', digest: 'abc', mutated: 'def' }]),
			)
			scratch.write('tmp/probes/mutate/run-evil/0.bak', 'x')
			const cwd = { cwd: scratch.path }
			const node = process.execPath
			for (const argument of ['tmp/probes/mutate/run-gone', 'tmp/probes/mutate/other', '..', '.']) {
				const run = runSkillScript(MUTATE_SCRIPT, ['--restore', argument], cwd)
				expect.soft(run.status, argument).toBe(64)
			}
			const bare = runSkillScript(MUTATE_SCRIPT, ['--restore', 'tmp/probes/mutate/run-bare'], cwd)
			expect(bare.status).toBe(64)
			expect(bare.stderr).toContain('holds no readable manifest.json')
			const evil = runSkillScript(MUTATE_SCRIPT, ['--restore', 'tmp/probes/mutate/run-evil'], cwd)
			expect(evil.status).toBe(64)
			expect(evil.stderr).toContain('outside the working directory')
			expect(evil.stderr).toContain('nothing was written')
			const beside = runSkillScript(
				MUTATE_SCRIPT,
				['--restore', 'tmp/probes/mutate/run-evil', '--edits', 'edits.md'],
				cwd,
			)
			expect(beside.status).toBe(64)
			const command = runSkillScript(
				MUTATE_SCRIPT,
				['--restore', 'tmp/probes/mutate/run-evil', '--', node, '-e', '0'],
				cwd,
			)
			expect(command.status).toBe(64)
			const stray = runSkillScript(
				MUTATE_SCRIPT,
				['--restore', 'tmp/probes/mutate/run-evil', 'extra'],
				cwd,
			)
			expect(stray.status).toBe(64)
			const missing = runSkillScript(MUTATE_SCRIPT, ['--restore'], cwd)
			expect(missing.status).toBe(64)
			expect(missing.stderr).toContain("'--restore")
		} finally {
			scratch.destroy()
		}
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(MUTATE_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
