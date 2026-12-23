import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, closeSync, openSync, readdirSync, writeFileSync } from 'node:fs'
import { constants } from 'node:os'
import { basename, delimiter, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createRecorder, waitForEvent } from '@orkestrel/test'
import { createScratch } from '@orkestrel/test/server'
import {
	MUTATE_BREAK_EDIT,
	MUTATE_CASES_SCRIPT,
	MUTATE_CHECK_SCRIPT,
	MUTATE_SCRIPT,
	WORKSPACE_ROOT,
	isProcessRunning,
	readTreeDigest,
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
	buildRows,
	closeRun,
	collectTree,
	countOccurrences,
	describeBaseline,
	describeListing,
	digestBytes,
	digestFile,
	extractProcessPairs,
	foldPath,
	guardRun,
	inferBudget,
	indexLines,
	isInside,
	isKillable,
	isLocatorRecord,
	isManifestEntry,
	keyEdit,
	killTree,
	matchesRetry,
	matchesSpan,
	matchesTable,
	openLog,
	parseArguments,
	parseBudget,
	parseEdits,
	quote,
	readDiagnostics,
	readFileProblem,
	readLeftovers,
	readManifest,
	readPlace,
	readSignals,
	readStrays,
	readTail,
	renderMutant,
	renderRefusal,
	resolveMutations,
	restoreFile,
	restoreSaved,
	retryWrite,
	runCommand,
	writeMutations,
	saveOriginals,
	sweepBody,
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
				started: true,
				timeout: false,
				duration: expect.any(Number),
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
			expect(run.stderr).toContain('mutate: case-save: FAILED under the mutation')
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

	describe('the --sweep --list mode', () => {
		it('lists each located form with its name, place, range, and form, a range slicing to the body exactly', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-forms-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const text = [
					'export function declared(): string {',
					"\treturn 'declared'",
					'}',
					'export default function () {',
					"\treturn 'default'",
					'}',
					'export const bound = (value: number): number => value * 2',
					'export const expressed = function named(): string {',
					"\treturn 'expressed'",
					'}',
					'class Base {',
					'\tconstructor() {',
					"\t\tthis.ready = 'constructed'",
					'\t}',
					"\tready = 'field'",
					"\tfield = (): string => 'class field'",
					'\tstatic #hidden = function (): string {',
					"\t\treturn 'hidden'",
					'\t}',
					'\tread(): string {',
					"\t\treturn 'method'",
					'\t}',
					'\tget size(): string {',
					"\t\treturn 'getter'",
					'\t}',
					'\tset size(value: string) {',
					'\t\tthis.ready = value',
					'\t}',
					'\t[Symbol.iterator](): Iterator<string> {',
					"\t\treturn ['computed'].values()",
					'\t}',
					'}',
					'export const api = {',
					'\twrite() {',
					"\t\treturn 'object method'",
					'\t},',
					'\ttotal: (value: number): number => value - 3,',
					'\tget count(): string {',
					"\t\treturn 'object getter'",
					'\t},',
					'}',
					'export let assigned: () => string',
					"assigned = () => 'assigned'",
					"export const nested = (): (() => string) => () => 'returned'",
					"export const invoked = ((): string => 'invoked')()",
					'',
				].join('\n')
				scratch.write('forms.ts', text)
				const table: ReadonlyArray<readonly [string, number, number, string, string, string]> = [
					['declared', 1, 8, 'block', 'function declared', "{\n\treturn 'declared'\n}"],
					['default', 4, 16, 'block', 'default function', "{\n\treturn 'default'\n}"],
					['bound', 7, 14, 'expression', 'const bound', 'value * 2'],
					['expressed', 8, 14, 'block', 'const expressed', "{\n\treturn 'expressed'\n}"],
					[
						'Base.constructor',
						12,
						2,
						'block',
						'constructor()',
						"{\n\t\tthis.ready = 'constructed'\n\t}",
					],
					['Base.field', 16, 2, 'expression', 'field =', "'class field'"],
					['Base.#hidden', 17, 2, 'block', '#hidden', "{\n\t\treturn 'hidden'\n\t}"],
					['Base.read', 20, 2, 'block', 'read()', "{\n\t\treturn 'method'\n\t}"],
					['Base.size', 23, 2, 'block', 'get size', "{\n\t\treturn 'getter'\n\t}"],
					['Base.size', 26, 2, 'block', 'set size', '{\n\t\tthis.ready = value\n\t}'],
					[
						'Base.[Symbol.iterator]',
						29,
						2,
						'block',
						'[Symbol.iterator]',
						"{\n\t\treturn ['computed'].values()\n\t}",
					],
					['api.write', 34, 2, 'block', 'write()', "{\n\t\treturn 'object method'\n\t}"],
					['api.total', 37, 2, 'expression', 'total:', 'value - 3'],
					['api.count', 38, 2, 'block', 'get count', "{\n\t\treturn 'object getter'\n\t}"],
					['assigned', 43, 1, 'expression', 'assigned =', "'assigned'"],
					['nested', 44, 14, 'expression', 'const nested', "() => 'returned'"],
					['anonymous', 44, 45, 'expression', 'const nested', "'returned'"],
					['anonymous', 45, 25, 'expression', 'const invoked', "'invoked'"],
				]
				const run = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'forms.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(run.stderr).toContain('listed 18 bodies in 1 files')
				expect(run.status).toBe(0)
				expect(
					run.stdout
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toStrictEqual(
					table.map(([name, line, column, form, from, body]) => ({
						path: 'forms.ts',
						name,
						line,
						column,
						range: [
							text.indexOf(body, text.indexOf(from)),
							text.indexOf(body, text.indexOf(from)) + body.length,
						],
						form,
					})),
				)
				expect(table.filter(([, , , , from]) => text.indexOf(from) === -1)).toStrictEqual([])
				expect(scratch.read('forms.ts')).toBe(text)
				expect(readdirSync(join(scratch.path, 'tmp/probes/mutate'))).toStrictEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('marks a constructor whose body calls super( and a body already empty as skipped, and no other body', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-skips-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const text = [
					'class Base {',
					'\tconstructor() {',
					'\t\tthis.ready = true',
					'\t}',
					'\tready = false',
					'\tmethod(): string {',
					"\t\treturn 'base'",
					'\t}',
					'}',
					'export class Derived extends Base {',
					'\tconstructor() {',
					'\t\tsuper()',
					'\t}',
					'\tmethod(): string {',
					'\t\treturn super.method()',
					'\t}',
					'}',
					'export class Deferred extends Base {',
					'\tconstructor() {',
					'\t\tconst call = (): void => {',
					'\t\t\tsuper()',
					'\t\t}',
					'\t\tcall()',
					'\t}',
					'}',
					'export function none(): void {}',
					'export const nothing = (): undefined => undefined',
					'export function commented(): void {',
					'\t// a comment and no statement',
					'}',
					'',
				].join('\n')
				scratch.write('skips.ts', text)
				const table: ReadonlyArray<
					readonly [string, number, number, string, string, string, string]
				> = [
					[
						'Base.constructor',
						2,
						2,
						'block',
						'constructor()',
						'{\n\t\tthis.ready = true\n\t}',
						'none',
					],
					['Base.method', 6, 2, 'block', 'method()', "{\n\t\treturn 'base'\n\t}", 'none'],
					['Derived.constructor', 11, 2, 'block', 'class Derived', '{\n\t\tsuper()\n\t}', 'super'],
					[
						'Derived.method',
						14,
						2,
						'block',
						'class Derived',
						'{\n\t\treturn super.method()\n\t}',
						'none',
					],
					[
						'Deferred.constructor',
						19,
						2,
						'block',
						'class Deferred',
						'{\n\t\tconst call = (): void => {\n\t\t\tsuper()\n\t\t}\n\t\tcall()\n\t}',
						'super',
					],
					['call', 20, 9, 'block', 'const call', '{\n\t\t\tsuper()\n\t\t}', 'none'],
					['none', 26, 8, 'block', 'function none', '{}', 'empty'],
					['nothing', 27, 14, 'expression', '=> undefined', 'undefined', 'empty'],
					[
						'commented',
						28,
						8,
						'block',
						'function commented',
						'{\n\t// a comment and no statement\n}',
						'empty',
					],
				]
				const run = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'skips.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(0)
				expect(
					run.stdout
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toStrictEqual(
					table.map(([name, line, column, form, from, body, skip]) => ({
						path: 'skips.ts',
						name,
						line,
						column,
						range: [
							text.indexOf(body, text.indexOf(from)),
							text.indexOf(body, text.indexOf(from)) + body.length,
						],
						form,
						...(skip === 'none' ? {} : { skip }),
					})),
				)
				expect(run.stderr).toContain('the sweep empties 4 and skips 5')
			} finally {
				scratch.destroy()
			}
		})

		it('leaves out a function passed as an argument to a call or a new, bare or wrapped in parentheses, as, satisfies, !, or <T>, and lists the invoked and returned functions', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-callbacks-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				scratch.write(
					'callbacks.ts',
					[
						'export function caller(values: readonly number[]): readonly number[] {',
						'\treturn values.map((value) => value * 2).filter(function (value) {',
						'\t\treturn value > 2',
						'\t})',
						'}',
						"export const built = new Promise<string>((settle) => settle('built'))",
						'export const wrapped = [1].map(((value: number) => value + 1) as (value: number) => number)',
						'export const later = setTimeout(() => undefined, 0)',
						"export const invoked = ((): string => 'invoked')()",
						'export function outer(): () => string {',
						"\treturn () => 'returned'",
						'}',
						'export const parenthesized = [1].map(((value: number) => value + 1))',
						'export const satisfied = [1].map(((value: number) => value + 2) satisfies Step)',
						'export const asserted = [1].map(((value: number) => value + 3)!)',
						'export const angled = [1].map(<Step>((value: number) => value + 4))',
						'type Step = (value: number) => number',
						'',
					].join('\n'),
				)
				const run = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'callbacks.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(0)
				expect(
					run.stdout
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toMatchObject([
					{ name: 'caller', line: 1 },
					{ name: 'anonymous', line: 9 },
					{ name: 'outer', line: 10 },
					{ name: 'anonymous', line: 11 },
				])
			} finally {
				scratch.destroy()
			}
		})

		it('slices each body of the brace-defeating control fixture exactly, and empties an expression body inside its parentheses', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-controls-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const text = [
					'// Each function body here defeats a brace-counting locator.',
					"const greeting = 'café — naïve 😀 𝒜𝒷𝒸'",
					'',
					'export function matchBrace(text: string): boolean {',
					'\treturn /\\{[a-z]+\\}|[{]/u.test(text)',
					'}',
					'',
					'export function shape(): { a: number } {',
					'\treturn { a: 1 }',
					'}',
					'',
					'export function render(): string {',
					"\treturn `value ${ {} } and ${ { b: '}' }.b } end`",
					'}',
					'',
					'export function unicode(): string {',
					'\treturn `${greeting} 😀 ünïcode {`',
					'}',
					'',
					'export const twice = (value: number): number => value * 2',
					'',
					'export const pair = (): { a: number } => ({ a: 1 })',
					'',
					'export class Holder {',
					'\t#value: { readonly a: number }',
					'\tconstructor(value: { readonly a: number }) {',
					'\t\tthis.#value = value',
					'\t}',
					'\tget value(): { readonly a: number } {',
					'\t\treturn this.#value',
					'\t}',
					"\tread(this: Holder, key: '}'): string {",
					'\t\treturn `${key}😀`',
					'\t}',
					'}',
					'',
					'export function overloaded(value: string): string',
					'export function overloaded(value: number): number',
					'export function overloaded(value: string | number): string | number {',
					'\treturn value',
					'}',
					'',
					'export const nested = function outer(): () => string {',
					"\treturn () => '{'",
					'}',
					'',
				].join('\n')
				scratch.write('controls.ts', text)
				const table: ReadonlyArray<readonly [string, number, number, string, string, string]> = [
					[
						'matchBrace',
						4,
						8,
						'block',
						'function matchBrace',
						'{\n\treturn /\\{[a-z]+\\}|[{]/u.test(text)\n}',
					],
					['shape', 8, 8, 'block', 'function shape', '{\n\treturn { a: 1 }\n}'],
					[
						'render',
						12,
						8,
						'block',
						'function render',
						"{\n\treturn `value ${ {} } and ${ { b: '}' }.b } end`\n}",
					],
					[
						'unicode',
						16,
						8,
						'block',
						'function unicode',
						'{\n\treturn `${greeting} 😀 ünïcode {`\n}',
					],
					['twice', 20, 14, 'expression', 'const twice', 'value * 2'],
					['pair', 22, 14, 'expression', '=> (', '{ a: 1 }'],
					['Holder.constructor', 26, 2, 'block', 'constructor(', '{\n\t\tthis.#value = value\n\t}'],
					['Holder.value', 29, 2, 'block', 'get value', '{\n\t\treturn this.#value\n\t}'],
					['Holder.read', 32, 2, 'block', 'read(this', '{\n\t\treturn `${key}😀`\n\t}'],
					[
						'overloaded',
						39,
						8,
						'block',
						'string | number): string | number',
						'{\n\treturn value\n}',
					],
					['nested', 43, 14, 'block', 'const nested', "{\n\treturn () => '{'\n}"],
					['anonymous', 44, 9, 'expression', '() => ', "'{'"],
				]
				const expected = table.map(([name, line, column, form, from, body]) => ({
					path: 'controls.ts',
					name,
					line,
					column,
					range: [
						text.indexOf(body, text.indexOf(from)),
						text.indexOf(body, text.indexOf(from)) + body.length,
					],
					form,
				}))
				const run = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'controls.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(0)
				expect(
					run.stdout
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toStrictEqual(expected)
				const pair = expected[5]?.range ?? [0, 0]
				expect(text.slice((pair[0] ?? 0) - 1, (pair[1] ?? 0) + 1)).toBe('({ a: 1 })')
				expect(`${text.slice(0, pair[0])}undefined${text.slice(pair[1])}`).toContain(
					'export const pair = (): { a: number } => (undefined)\n',
				)
				expect(
					['matchBrace', 'render', 'unicode'].map((name) => {
						const body = table.find((row) => row[0] === name)?.[5] ?? ''
						return [name, body.split('{').length === body.split('}').length]
					}),
				).toStrictEqual([
					['matchBrace', false],
					['render', false],
					['unicode', false],
				])
				const shape = expected[1]?.range[0] ?? 0
				expect(text.indexOf('{', text.indexOf('function shape'))).toBeLessThan(shape)
				const unicode = expected[3]?.range[0] ?? 0
				expect(Buffer.byteLength(text.slice(0, unicode), 'utf8')).toBeGreaterThan(unicode)
				expect([...text.slice(0, unicode)].length).toBeLessThan(unicode)
			} finally {
				scratch.destroy()
			}
		})

		it('places each range in the file’s own text past a byte-order mark and counts lines across CRLF endings', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-bom-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const text =
					"\uFEFFexport function marked(): string {\r\n\treturn 'marked'\r\n}\r\nexport const second = (): string => 'second'\r\n"
				scratch.write('marked.ts', text)
				const run = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'marked.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(0)
				const body = "{\r\n\treturn 'marked'\r\n}"
				expect(
					run.stdout
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toStrictEqual([
					{
						path: 'marked.ts',
						name: 'marked',
						line: 1,
						column: 9,
						range: [text.indexOf(body), text.indexOf(body) + body.length],
						form: 'block',
					},
					{
						path: 'marked.ts',
						name: 'second',
						line: 4,
						column: 14,
						range: [text.indexOf("'second'"), text.indexOf("'second'") + 8],
						form: 'expression',
					},
				])
				expect(text.indexOf(body)).toBe(34)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a .vue path, a declaration file, a non-module, a missing file, an outside path, and a file named twice with exit 64, writing nothing', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-paths-' })
			try {
				scratch.write('component.vue', '<script setup lang="ts">\nconst x = 1\n</script>\n')
				scratch.write('types.d.ts', 'export declare function typed(): void\n')
				scratch.write('types.d.mts', 'export declare function typed(): void\n')
				scratch.write('notes.md', '# notes\n')
				scratch.write('module.ts', 'export function kept(): number {\n\treturn 1\n}\n')
				const before = readTreeDigest(scratch.path)
				const run = runSkillScript(
					MUTATE_SCRIPT,
					[
						...['component.vue', 'types.d.ts', 'types.d.mts', 'notes.md', 'absent.ts'],
						...['../outside.ts', 'module.ts', './module.ts'],
					].flatMap((path) => ['--sweep', path, '--list']),
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(64)
				expect(run.stdout).toBe('')
				for (const part of [
					'"component.vue": a .vue file is not swept',
					'"types.d.ts": a declaration file holds no function body',
					'"types.d.mts": a declaration file holds no function body',
					'"notes.md": not a TypeScript or JavaScript module',
					'"absent.ts": no such file',
					'"../outside.ts": path leaves the working directory',
					'"./module.ts": names a file an earlier --sweep names',
				]) {
					expect.soft(run.stderr, part).toContain(part)
				}
				expect(run.stderr).not.toContain('"module.ts":')
				const vue = runSkillScript(
					MUTATE_SCRIPT,
					['--sweep', 'module.ts', '--sweep', 'component.vue', '--list'],
					{ cwd: scratch.path },
				)
				expect(vue.status).toBe(64)
				expect(vue.stdout).toBe('')
				expect(readTreeDigest(scratch.path)).toBe(before)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses --sweep without --list, --list without --sweep, a command after --list, and a second mode with exit 64', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-usage-' })
			try {
				scratch.write('module.ts', 'export function kept(): number {\n\treturn 1\n}\n')
				scratch.write('edits.md', MUTATE_BREAK_EDIT)
				const before = readTreeDigest(scratch.path)
				const cases: ReadonlyArray<readonly [readonly string[], string]> = [
					[['--sweep', 'module.ts'], '--sweep needs --list, or a command after --'],
					[['--list'], '--list needs at least one --sweep PATH'],
					[
						['--sweep', 'module.ts', '--list', '--', process.execPath, '-e', '0'],
						'--list runs no command',
					],
					[['--sweep', 'module.ts', '--list', '--edits', 'edits.md'], '--edits is another'],
					[
						['--sweep', 'module.ts', '--list', '--restore', 'tmp/probes/mutate/run-x'],
						'--restore is another',
					],
					[['--sweep', 'module.ts', '--list=yes'], "'--list'"],
				]
				for (const [args, part] of cases) {
					const run = runSkillScript(MUTATE_SCRIPT, args, { cwd: scratch.path })
					expect.soft(run.status, args.join(' ')).toBe(64)
					expect.soft(run.stderr, args.join(' ')).toContain(part)
					expect.soft(run.stdout, args.join(' ')).toBe('')
				}
				expect(readTreeDigest(scratch.path)).toBe(before)
			} finally {
				scratch.destroy()
			}
		})

		it('exits 2 when the locator fails: a file Oxlint cannot parse, and a checkout with no Oxlint', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-locator-' })
			try {
				scratch.write('broken.ts', 'export function broken( {\n')
				scratch.write('module.ts', 'export function kept(): number {\n\treturn 1\n}\n')
				const missing = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'module.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(missing.status).toBe(2)
				expect(missing.stderr).toContain('--sweep needs "node_modules/oxlint/bin/oxlint"')
				expect(missing.stdout).toBe('')
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const broken = runSkillScript(
					MUTATE_SCRIPT,
					['--sweep', 'module.ts', '--sweep', 'broken.ts', '--list'],
					{ cwd: scratch.path },
				)
				expect(broken.status).toBe(2)
				expect(broken.stderr).toContain('a diagnostic outside mutate(bodies)')
				expect(broken.stderr).toContain('broken.ts')
				expect(broken.stdout).toBe('')
				expect(readdirSync(join(scratch.path, 'tmp/probes/mutate'))).toStrictEqual([])
			} finally {
				scratch.destroy()
			}
		})

		it('exits 2 naming tmp/probes/mutate, with no stack trace, when the locator directory cannot be created', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-setup-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				scratch.write('module.ts', 'export function kept(): number {\n\treturn 1\n}\n')
				scratch.write('tmp', 'a regular file where the tmp directory belongs\n')
				const run = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'module.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(run.status).toBe(2)
				expect(run.stderr).toContain(
					"mutate: the locator failed, so no body was listed: the locator's files under tmp/probes/mutate cannot be written or removed: ",
				)
				expect(run.stderr).not.toMatch(/^\s+at /mu)
				expect(run.stdout).toBe('')
				expect(scratch.read('tmp')).toBe('a regular file where the tmp directory belongs\n')
			} finally {
				scratch.destroy()
			}
		})

		it('exits 2 with nothing on standard output when the locator reports a span or a length the text disagrees with', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-disagree-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const text = 'export function kept(): number {\n\treturn 1\n}\n'
				scratch.write('module.ts', text)
				const range = [text.indexOf('{'), text.lastIndexOf('}') + 1]
				const runs = [
					['agrees', text.length, range],
					['span', text.length, [(range[0] ?? 0) + 1, (range[1] ?? 0) + 1]],
					['length', text.length + 1, range],
				].map(([label, length, body]) => {
					const records = [
						{ record: 'file', length },
						{ record: 'body', name: 'kept', start: 0, range: body, form: 'block' },
					]
					const code = [
						`const m = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)})`,
						"const path = await import('node:path')",
						'const root = process.cwd()',
						`const records = ${JSON.stringify(records)}`,
						"process.exitCode = m.listSweep(root, ['module.ts'], () => ({ success: true, value: new Map([[path.resolve(root, 'module.ts'), records]]) }))",
					].join('\n')
					const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
						cwd: scratch.path,
						encoding: 'utf8',
						windowsHide: true,
					})
					return { label, status: run.status, stdout: run.stdout, stderr: run.stderr }
				})
				expect(runs.map(({ label, status }) => [label, status])).toStrictEqual([
					['agrees', 0],
					['span', 2],
					['length', 2],
				])
				expect(runs[0]?.stdout).toBe(
					`${JSON.stringify({ path: 'module.ts', name: 'kept', line: 1, column: 1, range, form: 'block' })}\n`,
				)
				expect(runs.slice(1).map((run) => run.stdout)).toStrictEqual(['', ''])
				expect(runs[1]?.stderr).toContain(
					`mutate: the locator's ranges disagree with the text: the block span [${String((range[0] ?? 0) + 1)},${String((range[1] ?? 0) + 1)}] of kept`,
				)
				expect(runs[2]?.stderr).toContain(
					`mutate: the locator's ranges disagree with the text: the locator read ${String(text.length + 1)} characters of "module.ts"`,
				)
			} finally {
				scratch.destroy()
			}
		})

		it('orders rows by the --sweep path arguments and then by offset, an arrow in a default parameter before its function', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-order-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const second = [
					'export function f(a = () => 0) {',
					'\treturn a()',
					'}',
					'export function g(): number {',
					'\treturn 2',
					'}',
					'',
				].join('\n')
				const first = 'export function h(): number {\n\treturn 3\n}\n'
				scratch.write('b.ts', second)
				scratch.write('a.ts', first)
				const run = runSkillScript(
					MUTATE_SCRIPT,
					['--sweep', 'b.ts', '--sweep', 'a.ts', '--list'],
					{ cwd: scratch.path },
				)
				expect(run.status).toBe(0)
				const table: ReadonlyArray<
					readonly [string, string, number, number, string, string, string]
				> = [
					['b.ts', 'anonymous', 1, 23, 'expression', '=> ', '0'],
					['b.ts', 'f', 1, 8, 'block', 'function f', '{\n\treturn a()\n}'],
					['b.ts', 'g', 4, 8, 'block', 'function g', '{\n\treturn 2\n}'],
					['a.ts', 'h', 1, 8, 'block', 'function h', '{\n\treturn 3\n}'],
				]
				expect(
					run.stdout
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toStrictEqual(
					table.map(([path, name, line, column, form, from, body]) => {
						const text = path === 'b.ts' ? second : first
						const start = text.indexOf(body, text.indexOf(from))
						return { path, name, line, column, range: [start, start + body.length], form }
					}),
				)
				expect(second.indexOf('0')).toBeLessThan(second.indexOf('{'))
				expect(run.stderr).toContain('listed 4 bodies in 2 files')
			} finally {
				scratch.destroy()
			}
		})

		it('lists a file whose name opens with a dash, which Oxlint reads as a path after its bare --', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-list-dash-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const text = 'export function dashed(): number {\n\treturn 1\n}\n'
				scratch.write('-c.ts', text)
				const run = runSkillScript(MUTATE_SCRIPT, ['--sweep=-c.ts', '--list'], {
					cwd: scratch.path,
				})
				expect(run.stderr).toContain('listed 1 bodies in 1 files')
				expect(run.status).toBe(0)
				expect(run.stdout).toBe(
					`${JSON.stringify({
						path: '-c.ts',
						name: 'dashed',
						line: 1,
						column: 8,
						range: [text.indexOf('{'), text.lastIndexOf('}') + 1],
						form: 'block',
					})}\n`,
				)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a block span that does not begin with { and end with }, a span outside the text, and a text of another length', () => {
			expect(matchesSpan('a {b} c', 'block', [2, 5])).toBe(true)
			expect(matchesSpan('a {b} c', 'block', [1, 5])).toBe(false)
			expect(matchesSpan('a {b} c', 'block', [2, 4])).toBe(false)
			expect(matchesSpan('a {b} c', 'block', [2, 9])).toBe(false)
			expect(matchesSpan('a {b} c', 'expression', [0, 1])).toBe(true)
			expect(matchesSpan('a {b} c', 'expression', [1, 1])).toBe(false)
			const text = 'function f() {\n\treturn 1\n}\n'
			const file = { record: 'file', length: text.length } as const
			const body = {
				record: 'body',
				name: 'f',
				start: 0,
				range: [13, 26],
				form: 'block',
			} as const
			expect(buildRows('f.ts', '/root', text, [file, body])).toStrictEqual({
				rows: [{ path: 'f.ts', name: 'f', line: 1, column: 1, range: [13, 26], form: 'block' }],
				problems: [],
			})
			const shifted = buildRows('f.ts', '/root', text, [file, { ...body, range: [14, 27] }])
			expect(shifted.problems).toStrictEqual([
				'the block span [14,27] of f in "f.ts" reads "\\n\\treturn 1\\n}\\n", which is no block body',
			])
			expect(
				buildRows('f.ts', '/root', `\uFEFF${text}`, [file, body]).rows.map((row) => row.range),
			).toStrictEqual([[14, 27]])
			expect(
				buildRows('f.ts', '/root', `${text}\n`, [file, body]).problems.map((problem) =>
					problem.startsWith(`the locator read ${String(text.length)} characters`),
				),
			).toStrictEqual([true])
		})

		it('reads a locator record and an Oxlint report only in their declared shapes', () => {
			expect(isLocatorRecord({ record: 'file', length: 3 })).toBe(true)
			expect(isLocatorRecord({ record: 'file', length: 1.5 })).toBe(false)
			const body = { record: 'body', name: 'f', start: 0, range: [1, 2], form: 'block' }
			expect(isLocatorRecord(body)).toBe(true)
			expect(isLocatorRecord({ ...body, skip: 'super' })).toBe(true)
			expect(isLocatorRecord({ ...body, skip: 'other' })).toBe(false)
			expect(isLocatorRecord({ ...body, range: [2, 1] })).toBe(false)
			expect(isLocatorRecord({ ...body, form: 'arrow' })).toBe(false)
			expect(isLocatorRecord({ ...body, name: 1 })).toBe(false)
			expect(isLocatorRecord('body')).toBe(false)
			expect(readDiagnostics('not json')).toBeUndefined()
			expect(readDiagnostics('{"rows":[]}')).toBeUndefined()
			expect(
				readDiagnostics('{"diagnostics":[{"message":"m","filename":"f.ts"},7]}'),
			).toStrictEqual([{ code: '', file: 'f.ts', message: 'm' }])
			expect(readPlace(indexLines('ab\ncd\r\nef'), 7)).toStrictEqual({ line: 3, column: 1 })
		})
	})

	describe('the --sweep run mode', () => {
		it('empties each body in turn and reads it killed, survived, timed out, or skipped, and ends a hung command’s whole process tree', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-outcomes-' })
			const started: number[] = []
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const subject = [
					'export function double(value) {',
					'\treturn value * 2',
					'}',
					'export const shout = (text) => text.toUpperCase()',
					'export function settle() {',
					'\treturn true',
					'}',
					'export const nothing = () => undefined',
					'',
				].join('\n')
				scratch.write('subject.mjs', subject)
				scratch.write(
					'check.mjs',
					[
						"import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'",
						"import { spawn } from 'node:child_process'",
						"import { double, shout, settle } from './subject.mjs'",
						"const estimate = readFileSync('sweep.err', 'utf8').includes('the sweep empties')",
						"appendFileSync('seen.jsonl', JSON.stringify({ subject: readFileSync('subject.mjs', 'utf8'), estimate }) + '\\n')",
						'if (double(2) !== 4) process.exit(1)',
						"shout('quiet')",
						'if (settle() !== true) {',
						// Detached, so the job object libuv ends with its parent on Windows leaves it to the tree kill.
						"\tconst grandchild = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true, detached: true })",
						"\twriteFileSync('tree.json', JSON.stringify({ child: process.pid, grandchild: grandchild.pid }))",
						'\tsetInterval(() => {}, 1000)',
						'}',
					].join('\n'),
				)
				const errors = openSync(join(scratch.path, 'sweep.err'), 'w')
				const run = spawnSync(
					process.execPath,
					[
						join(WORKSPACE_ROOT, MUTATE_SCRIPT),
						'--sweep',
						'subject.mjs',
						'--budget',
						'6000',
						'--',
						process.execPath,
						'check.mjs',
					],
					{
						cwd: scratch.path,
						encoding: 'utf8',
						stdio: ['ignore', 'pipe', errors],
						windowsHide: true,
					},
				)
				closeSync(errors)
				const stderr = scratch.read('sweep.err')
				const tree: unknown = scratch.has('tree.json')
					? JSON.parse(scratch.read('tree.json') ?? 'null')
					: undefined
				const pids =
					typeof tree === 'object' && tree !== null && 'child' in tree && 'grandchild' in tree
						? [tree.child, tree.grandchild].filter((pid): pid is number => typeof pid === 'number')
						: []
				const alive = pids.filter((pid) => isProcessRunning(pid))
				started.push(...alive)
				expect(pids, 'the hung command recorded itself and its child').toHaveLength(2)
				expect(alive, 'every process of the hung tree is gone').toStrictEqual([])
				expect.soft(run.status, stderr).toBe(3)
				const lines = run.stdout
					.split(/\r\n|\n/u)
					.filter((line) => line !== '')
					.map((line): unknown => JSON.parse(line))
				const [double, shout, settle, nothing] = [
					['{\n\treturn value * 2\n}', 'double'],
					['text.toUpperCase()', 'shout'],
					['{\n\treturn true\n}', 'settle'],
					['undefined', 'nothing'],
				].map(([body = '', from = '']) => [
					subject.indexOf(body, subject.indexOf(from)),
					subject.indexOf(body, subject.indexOf(from)) + body.length,
				])
				expect(lines.slice(0, 4)).toStrictEqual([
					{
						path: 'subject.mjs',
						name: 'double',
						line: 1,
						column: 8,
						range: double,
						form: 'block',
						outcome: 'killed',
						duration: expect.any(Number),
						log: expect.stringMatching(/^tmp\/probes\/mutate\/sweep-[^/]+\/0\.log$/u),
					},
					{
						path: 'subject.mjs',
						name: 'shout',
						line: 4,
						column: 14,
						range: shout,
						form: 'expression',
						outcome: 'survived',
						duration: expect.any(Number),
						note: expect.stringMatching(/uncovered[\s\S]*pseudo-tested[\s\S]*cannot tell which/u),
						log: expect.stringMatching(/^tmp\/probes\/mutate\/sweep-[^/]+\/1\.log$/u),
					},
					{
						path: 'subject.mjs',
						name: 'settle',
						line: 5,
						column: 8,
						range: settle,
						form: 'block',
						outcome: 'timeout',
						duration: expect.any(Number),
						log: expect.stringMatching(/^tmp\/probes\/mutate\/sweep-[^/]+\/2\.log$/u),
					},
					{
						path: 'subject.mjs',
						name: 'nothing',
						line: 8,
						column: 14,
						range: nothing,
						form: 'expression',
						skip: 'empty',
						outcome: 'skipped',
						duration: 0,
					},
				])
				expect(
					[double, shout, settle, nothing].flat().filter((offset) => (offset ?? -1) < 0),
				).toStrictEqual([])
				const timed = lines[2]
				expect(
					typeof timed === 'object' && timed !== null && 'duration' in timed
						? timed.duration
						: undefined,
				).toBeGreaterThanOrEqual(5990)
				const summary = lines[4]
				expect(lines).toHaveLength(5)
				expect(summary).toStrictEqual({
					bodies: 4,
					killed: 1,
					survived: 1,
					timeout: 1,
					skipped: 1,
					baseline: expect.any(Number),
					budget: 6000,
					derived: false,
					duration: expect.any(Number),
					logs: expect.stringMatching(/^tmp\/probes\/mutate\/sweep-[^/]+$/u),
				})
				const baseline =
					typeof summary === 'object' && summary !== null && 'baseline' in summary
						? summary.baseline
						: undefined
				expect(stderr).toContain(
					`mutate: the baseline passed in ${String(baseline)} ms; the sweep empties 3 of 4 bodies, about ${String(3 * Number(baseline))} ms at the baseline's pace, each bounded at 6000 ms (--budget)`,
				)
				expect(
					(scratch.read('seen.jsonl') ?? '')
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toStrictEqual([
					{ subject, estimate: false },
					{ subject: subject.replace('{\n\treturn value * 2\n}', '{}'), estimate: true },
					{ subject: subject.replace('text.toUpperCase()', 'undefined'), estimate: true },
					{ subject: subject.replace('{\n\treturn true\n}', '{}'), estimate: true },
				])
				expect(scratch.read('subject.mjs')).toBe(subject)
				expect(scratch.names('tmp/probes/mutate')).toStrictEqual([
					expect.stringMatching(/^sweep-/u),
				])
			} finally {
				for (const pid of started) process.kill(pid)
				scratch.destroy()
			}
		})

		it('exits 0 when no row survives, with each mutant’s budget derived from the baseline', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-derived-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const subject = 'export function double(value) {\n\treturn value * 2\n}\n'
				scratch.write('subject.mjs', subject)
				scratch.write(
					'check.mjs',
					"import { double } from './subject.mjs'\nprocess.exit(double(2) === 4 ? 0 : 1)\n",
				)
				const run = runSkillScript(
					MUTATE_SCRIPT,
					['--sweep', 'subject.mjs', '--', process.execPath, 'check.mjs'],
					{ cwd: scratch.path },
				)
				expect.soft(run.status, run.stderr).toBe(0)
				const lines = run.stdout
					.split(/\r\n|\n/u)
					.filter((line) => line !== '')
					.map((line): unknown => JSON.parse(line))
				expect(lines).toHaveLength(2)
				expect(lines[0]).toMatchObject({ name: 'double', outcome: 'killed' })
				const summary = lines[1]
				expect(summary).toMatchObject({ bodies: 1, killed: 1, survived: 0, derived: true })
				const [budget, baseline] =
					typeof summary === 'object' &&
					summary !== null &&
					'budget' in summary &&
					'baseline' in summary
						? [summary.budget, summary.baseline]
						: []
				expect(typeof baseline).toBe('number')
				expect(budget).toBe(Math.ceil(Number(baseline) * 3) + 30_000)
				expect(run.stderr).toContain('(3 times the baseline plus 30000 ms)')
				expect(scratch.read('subject.mjs')).toBe(subject)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses the sweep with exit 2 before any write when the baseline fails, cannot start, or runs past --budget', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-red-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const subject = 'export function double(value) {\n\treturn value * 2\n}\n'
				scratch.write('subject.mjs', subject)
				scratch.write(
					'red.mjs',
					"import { appendFileSync } from 'node:fs'\nappendFileSync('runs.txt', 'x')\nprocess.exit(1)\n",
				)
				scratch.write(
					'slow.mjs',
					"import { appendFileSync } from 'node:fs'\nappendFileSync('runs.txt', 'x')\nsetInterval(() => {}, 1000)\n",
				)
				const cases: ReadonlyArray<readonly [readonly string[], string]> = [
					[['--', process.execPath, 'red.mjs'], 'exited 1'],
					[['--', 'orkestrel-no-such-command'], 'could not start: '],
					[
						['--budget', '1500', '--', process.execPath, 'slow.mjs'],
						'ran past the --budget of 1500 ms',
					],
				]
				for (const [args, part] of cases) {
					scratch.remove('runs.txt')
					scratch.remove('tmp')
					const run = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'subject.mjs', ...args], {
						cwd: scratch.path,
					})
					expect.soft(run.status, part).toBe(2)
					expect
						.soft(run.stderr, part)
						.toContain(`mutate: the baseline run on the unmutated tree ${part}`)
					expect.soft(run.stderr, part).toContain('so every mutant would read killed')
					expect.soft(run.stdout, part).toBe('')
					expect
						.soft(scratch.has('runs.txt') ? scratch.read('runs.txt') : '', part)
						.toBe(part === 'could not start: ' ? '' : 'x')
					expect.soft(scratch.read('subject.mjs'), part).toBe(subject)
					expect
						.soft(scratch.names('tmp/probes/mutate'), part)
						.toStrictEqual([expect.stringMatching(/^sweep-/u)])
				}
			} finally {
				scratch.destroy()
			}
		})

		it('stops at once with exit 2, naming the file and the --restore line, when a restore is not proven', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-unproven-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const subject = 'export function first() {\n\treturn 1\n}\n'
				const other = 'export function second() {\n\treturn 2\n}\n'
				scratch.write('subject.mjs', subject)
				scratch.write('other.mjs', other)
				scratch.write(
					'check.mjs',
					[
						"import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'",
						"appendFileSync('runs.txt', 'x')",
						"if (readFileSync('subject.mjs', 'utf8').includes('first() {}')) {",
						"\twriteFileSync('subject.mjs', 'peer edit\\n')",
						'\tprocess.exit(1)',
						'}',
						"process.exit(readFileSync('other.mjs', 'utf8').includes('second() {}') ? 1 : 0)",
					].join('\n'),
				)
				const run = runSkillScript(
					MUTATE_SCRIPT,
					['--sweep', 'subject.mjs', '--sweep', 'other.mjs', '--', process.execPath, 'check.mjs'],
					{ cwd: scratch.path },
				)
				expect.soft(run.status, run.stderr).toBe(2)
				expect(run.stderr).toContain('mutate: the sweep stopped at first in subject.mjs')
				expect(run.stderr).toContain(
					'mutate: restore not proven: subject.mjs no longer holds the mutated bytes',
				)
				expect(run.stderr).toMatch(
					/restore with: node \.agents\/skills\/orkestrel-falsify\/scripts\/mutate\.ts --restore tmp\/probes\/mutate\/run-\S+$/mu,
				)
				expect(run.stdout).toBe('')
				expect(scratch.read('runs.txt')).toBe('xx')
				expect(scratch.read('subject.mjs')).toBe('peer edit\n')
				expect(scratch.read('other.mjs')).toBe(other)
				expect(
					scratch
						.names('tmp/probes/mutate')
						.filter((name) => !name.startsWith('sweep-'))
						.map((name) => name.startsWith('run-')),
				).toStrictEqual([true])
			} finally {
				scratch.destroy()
			}
		})

		it('stops with exit 2 and writes nothing into a file another writer changed after the locate', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-stale-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const subject = 'export function first() {\n\treturn 1\n}\n'
				scratch.write('subject.mjs', subject)
				scratch.write('other.mjs', 'export function second() {\n\treturn 2\n}\n')
				scratch.write(
					'check.mjs',
					[
						"import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'",
						"appendFileSync('runs.txt', 'x')",
						"if (readFileSync('subject.mjs', 'utf8').includes('first() {}')) {",
						"\twriteFileSync('other.mjs', 'peer edit\\n')",
						'\tprocess.exit(1)',
						'}',
					].join('\n'),
				)
				const run = runSkillScript(
					MUTATE_SCRIPT,
					['--sweep', 'subject.mjs', '--sweep', 'other.mjs', '--', process.execPath, 'check.mjs'],
					{ cwd: scratch.path },
				)
				expect.soft(run.status, run.stderr).toBe(2)
				expect(run.stderr).toContain(
					'mutate: other.mjs no longer holds the bytes the locate read, so second was not emptied and the sweep stopped',
				)
				const lines = run.stdout.split(/\r\n|\n/u).filter((line) => line !== '')
				expect(lines.map((line): unknown => JSON.parse(line))).toStrictEqual([
					expect.objectContaining({ name: 'first', outcome: 'killed' }),
				])
				expect(scratch.read('runs.txt')).toBe('xx')
				expect(scratch.read('subject.mjs')).toBe(subject)
				expect(scratch.read('other.mjs')).toBe('peer edit\n')
				expect(scratch.names('tmp/probes/mutate')).toStrictEqual([
					expect.stringMatching(/^sweep-/u),
				])
			} finally {
				scratch.destroy()
			}
		})

		it('guards each mutant: an exit while the command runs on an emptied body restores the file', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-guard-' })
			const started: number[] = []
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const subject = 'export function first() {\n\treturn 1\n}\n'
				scratch.write('subject.mjs', subject)
				scratch.write(
					'hold.mjs',
					[
						"import { readFileSync, writeFileSync } from 'node:fs'",
						"const text = readFileSync('subject.mjs', 'utf8')",
						"if (text.includes('first() {}')) {",
						"\twriteFileSync('seen.txt', text)",
						"\twriteFileSync('marker', String(process.pid))",
						'\tsetInterval(() => {}, 1000)',
						'}',
					].join('\n'),
				)
				const code = [
					`const m = await import(${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)})`,
					"const fs = await import('node:fs')",
					"fs.watch('.', (event, name) => { if (name === 'marker') process.exit(7) })",
					`void m.runSweep(process.cwd(), ['subject.mjs'], 20000, [${JSON.stringify(process.execPath)}, 'hold.mjs'])`,
				].join('\n')
				const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
					cwd: scratch.path,
					encoding: 'utf8',
					windowsHide: true,
				})
				started.push(...(scratch.has('marker') ? [Number(scratch.read('marker'))] : []))
				expect(started).toHaveLength(1)
				expect.soft(run.status, run.stderr).toBe(7)
				expect(scratch.read('seen.txt')).toBe('export function first() {}\n')
				expect(scratch.read('subject.mjs')).toBe(subject)
				expect(
					scratch.names('tmp/probes/mutate').filter((name) => name.startsWith('run-')),
				).toStrictEqual([])
				expect(run.stderr).toContain('exit 7 ended the run before its restore')
			} finally {
				for (const pid of started) {
					try {
						process.kill(pid)
					} catch {}
				}
				scratch.destroy()
			}
		})

		it('removes every listener the guard added when the guard aborts', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-release-' })
			const guard = new AbortController()
			try {
				const events = ['exit', ...readSignals(process.platform)]
				const before = events.map((event) => process.listenerCount(event))
				guardRun(scratch.path, join(scratch.path, 'run-none'), [], guard)
				const during = events.map((event) => process.listenerCount(event))
				guard.abort()
				const after = events.map((event) => process.listenerCount(event))
				expect(during).toStrictEqual(before.map((count) => count + 1))
				expect(after).toStrictEqual(before)
			} finally {
				guard.abort()
				scratch.destroy()
			}
		})

		it('stops with exit 2 and leaves the file at its original digest when the command cannot start or the host refuses the mutated write', async () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-body-' })
			try {
				const text = 'export function first() {\n\treturn 1\n}\n'
				scratch.write('subject.mjs', text)
				const original = Buffer.from(text, 'utf8')
				const row = {
					path: 'subject.mjs',
					name: 'first',
					line: 1,
					column: 8,
					range: [text.indexOf('{'), text.lastIndexOf('}') + 1],
					form: 'block',
				} as const
				const missing = await sweepBody(
					scratch.path,
					row,
					original,
					['orkestrel-no-such-command'],
					5000,
					join(scratch.path, 'missing.log'),
				)
				expect(missing).toStrictEqual({ success: false, error: 2 })
				expect(digestFile(join(scratch.path, 'subject.mjs'))).toBe(digestBytes(original))
				expect(scratch.names('tmp/probes/mutate')).toStrictEqual([])
				const refused = await sweepBody(
					scratch.path,
					row,
					original,
					[process.execPath, '-e', '0'],
					5000,
					join(scratch.path, 'refused.log'),
					() => {
						throw new Error('EACCES: refused, open')
					},
				)
				expect(refused).toStrictEqual({ success: false, error: 2 })
				expect(digestFile(join(scratch.path, 'subject.mjs'))).toBe(digestBytes(original))
				expect(scratch.names('tmp/probes/mutate')).toStrictEqual([])
				expect(scratch.has('refused.log')).toBe(false)
			} finally {
				scratch.destroy()
			}
		})

		it('exits 2 with no test verdict when every row is skipped or no body is located', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-skipped-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				scratch.write('skipped.mjs', 'export function none() {}\n')
				scratch.write('bare.mjs', 'export const value = 1\n')
				const cases: ReadonlyArray<readonly [string, number, readonly unknown[]]> = [
					['skipped.mjs', 1, [expect.objectContaining({ name: 'none', outcome: 'skipped' })]],
					['bare.mjs', 0, []],
				]
				for (const [path, skipped, rows] of cases) {
					const run = runSkillScript(
						MUTATE_SCRIPT,
						['--sweep', path, '--', process.execPath, '-e', '0'],
						{ cwd: scratch.path },
					)
					expect.soft(run.status, `${path}: ${run.stderr}`).toBe(2)
					expect
						.soft(run.stderr, path)
						.toContain(
							`mutate: the sweep read no test verdict: no emptied body ran the command to an exit (killed 0, survived 0, timeout 0, skipped ${String(skipped)})`,
						)
					expect
						.soft(
							run.stdout
								.split(/\r\n|\n/u)
								.filter((line) => line !== '')
								.map((line): unknown => JSON.parse(line)),
							path,
						)
						.toStrictEqual([
							...rows,
							expect.objectContaining({ bodies: skipped, killed: 0, survived: 0, skipped }),
						])
				}
			} finally {
				scratch.destroy()
			}
		})

		it('exits 2 with no test verdict when every emptied body reads timeout, and restores the file', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-timeouts-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				const subject = 'export function settle() {\n\treturn true\n}\n'
				scratch.write('subject.mjs', subject)
				scratch.write(
					'hang.mjs',
					"import { settle } from './subject.mjs'\nif (settle() !== true) setInterval(() => {}, 1000)\n",
				)
				const run = runSkillScript(
					MUTATE_SCRIPT,
					['--sweep', 'subject.mjs', '--budget', '3000', '--', process.execPath, 'hang.mjs'],
					{ cwd: scratch.path },
				)
				expect.soft(run.status, run.stderr).toBe(2)
				expect(run.stderr).toContain(
					'mutate: the sweep read no test verdict: no emptied body ran the command to an exit (killed 0, survived 0, timeout 1, skipped 0)',
				)
				expect(
					run.stdout
						.split(/\r\n|\n/u)
						.filter((line) => line !== '')
						.map((line): unknown => JSON.parse(line)),
				).toStrictEqual([
					expect.objectContaining({ name: 'settle', outcome: 'timeout' }),
					expect.objectContaining({ bodies: 1, killed: 0, survived: 0, timeout: 1 }),
				])
				expect(scratch.read('subject.mjs')).toBe(subject)
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a --budget out of range, a --budget beside --list or with no --sweep, a sweep with no command, and a run directory left behind, with exit 64', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-sweep-usage-' })
			try {
				scratch.link('node_modules', join(WORKSPACE_ROOT, 'node_modules'))
				scratch.write('module.ts', 'export function kept(): number {\n\treturn 1\n}\n')
				scratch.write('runs.cjs', "require('node:fs').appendFileSync('runs.txt', 'x')\n")
				const command = ['--', process.execPath, 'runs.cjs']
				const cases: ReadonlyArray<readonly [readonly string[], string]> = [
					...['0', 'abc', '1.5', '2147483648', ''].map(
						(value): readonly [readonly string[], string] => [
							['--sweep', 'module.ts', `--budget=${value}`, ...command],
							`--budget MS takes a whole number of milliseconds from 1 to 2147483647, not ${JSON.stringify(value)}`,
						],
					),
					[['--sweep', 'module.ts', '--list', '--budget', '5'], 'drop --budget'],
					[['--budget', '5', ...command], '--budget needs at least one --sweep PATH'],
					[['--sweep', 'module.ts', '--'], '--sweep needs --list, or a command after --'],
				]
				for (const [args, part] of cases) {
					const run = runSkillScript(MUTATE_SCRIPT, args, { cwd: scratch.path })
					expect.soft(run.status, args.join(' ')).toBe(64)
					expect.soft(run.stderr, args.join(' ')).toContain(part)
				}
				scratch.write('tmp/probes/mutate/run-left/manifest.json', '[]')
				const left = runSkillScript(MUTATE_SCRIPT, ['--sweep', 'module.ts', ...command], {
					cwd: scratch.path,
				})
				expect(left.status).toBe(64)
				expect(left.stderr).toContain('mutate.ts --restore tmp/probes/mutate/run-left')
				expect(scratch.has('runs.txt')).toBe(false)
				expect(scratch.names('tmp/probes/mutate')).toStrictEqual(['run-left'])
			} finally {
				scratch.destroy()
			}
		})

		it('parses a budget, derives one, writes a mutant, describes a red baseline, and collects a process tree from a ps listing', () => {
			expect(
				['1', '2147483647', '0', '01', '-1', '1e3', '2147483648'].map(parseBudget),
			).toStrictEqual([1, 2_147_483_647, undefined, undefined, undefined, undefined, undefined])
			expect(inferBudget(1000)).toBe(33_000)
			expect(inferBudget(0.4)).toBe(30_002)
			expect(inferBudget(1e12)).toBe(2_147_483_647)
			const row = {
				path: 'a.ts',
				name: 'f',
				line: 1,
				column: 1,
				range: [4, 9],
				form: 'block',
			} as const
			expect(renderMutant('abc {xyz} z', row)).toBe('abc {} z')
			expect(renderMutant('x => (a + b)', { ...row, range: [6, 11], form: 'expression' })).toBe(
				'x => (undefined)',
			)
			const run = { exit: 0, error: undefined, started: true, timeout: false, duration: 5 }
			expect(describeBaseline(run, undefined)).toBeUndefined()
			expect(describeBaseline({ ...run, exit: 4 }, undefined)).toBe('exited 4')
			expect(describeBaseline({ ...run, exit: undefined, timeout: true }, 50)).toBe(
				'ran past the --budget of 50 ms',
			)
			expect(
				describeBaseline({ ...run, exit: undefined, started: false, error: 'spawn x ENOENT' }, 50),
			).toBe('could not start: spawn x ENOENT')
			expect(describeBaseline({ ...run, exit: undefined, error: 'ended by SIGKILL' }, 50)).toBe(
				'did not exit: ended by SIGKILL',
			)
			const pairs = extractProcessPairs(
				'  10     1\r\n  11    10\n 12 11\n13 1\nPID PPID\n 14 12 \n0 0\n',
			)
			expect(pairs).toStrictEqual([
				[10, 1],
				[11, 10],
				[12, 11],
				[13, 1],
				[14, 12],
				[0, 0],
			])
			expect(collectTree(10, pairs)).toStrictEqual([10, 11, 12, 14])
			expect(collectTree(13, pairs)).toStrictEqual([13])
			expect(collectTree(0, pairs)).toStrictEqual([0])
			expect(collectTree(10, [...pairs, [10, 14], [12, 12]])).toStrictEqual([10, 11, 12, 14])
		})
	})

	describe('the budget kill', () => {
		it.for([
			{
				name: 'the whole tree and neither the id 0 nor this process when a trusted listing names both as descendants',
				rows: 'rows.concat([[0, command], [self, command]])',
				exit: '0',
				alive: false,
				message: /^$/u,
			},
			{
				name: 'the whole tree when a trusted listing names the grandchild as the parent of the command',
				rows: 'rows.concat([[command, rows.find(([, parent]) => parent === command)[0]]])',
				exit: '0',
				alive: false,
				message: /^$/u,
			},
			{
				name: 'the listed processes and ends the run when a trusted listing omits a descendant that holds stderr',
				rows: 'rows.filter(([, parent]) => parent !== command)',
				exit: '0',
				alive: true,
				message:
					/^mutate: a process that outlived the budget kill still held the standard error of the command \d+ 2000 ms later, so the run ended without it\n$/u,
			},
			{
				name: 'the command alone when the listing ends inside its last row',
				rows: 'rows',
				end: '',
				exit: '0',
				alive: true,
				message: /not walked, because the ps listing ends inside a row;/u,
			},
			{
				name: 'the command alone when the listing omits this process',
				rows: 'rows.filter(([pid]) => pid !== self)',
				exit: '0',
				alive: true,
				message: /alone and its process tree was not walked, because the ps listing does not show/u,
			},
			{
				name: 'the command alone when the listing gives this process another parent',
				rows: 'rows.map(([pid, parent]) => [pid, pid === self ? parent + 1 : parent])',
				exit: '0',
				alive: true,
				message: /alone and its process tree was not walked, because the ps listing does not show/u,
			},
			{
				name: 'the command alone when the listing gives the command another parent',
				rows: 'rows.map(([pid, parent]) => [pid, pid === command ? 1 : parent])',
				exit: '0',
				alive: true,
				message: /alone and its process tree was not walked, because the ps listing does not show/u,
			},
			{
				name: 'the command alone when ps prints a whole listing and exits 3',
				rows: 'rows',
				exit: '3',
				alive: true,
				message: /not walked, because ps did not list the processes \(exit 3, signal null\)/u,
			},
			{
				name: 'the command alone when ps prints a whole listing and never exits',
				rows: 'rows',
				exit: 'undefined',
				alive: true,
				message: /not walked, because ps did not list the processes \(.*ETIMEDOUT\)/u,
			},
		])('kills $name', async ({ rows, end = '\n', exit, alive, message }, context) => {
			context.skip(
				process.platform === 'win32',
				'taskkill walks the tree on Windows, so the budget kill reads no ps listing there',
			)
			const scratch = createScratch({ prefix: 'orkestrel-mutate-budget-kill-' })
			const started: number[] = []
			try {
				scratch.write(
					'bin/ps',
					[
						`#!${process.execPath}`,
						"const { spawnSync } = require('node:child_process')",
						'const env = { ...process.env, PATH: process.env.HOST_PATH }',
						"const listing = spawnSync('ps', process.argv.slice(2), { encoding: 'utf8', env })",
						"const rows = listing.stdout.trim().split('\\n').map((line) => line.trim().split(/\\s+/u).map(Number))",
						'const self = process.ppid',
						'const command = Number(process.env.COMMAND_PID)',
						`const edited = ${rows}`,
						`require('node:fs').writeSync(1, edited.map((row) => row.join(' ')).join('\\n') + ${JSON.stringify(end)})`,
						`const exit = ${exit}`,
						'if (exit === undefined) setTimeout(() => {}, 60000)',
						'else process.exitCode = exit',
					].join('\n'),
				)
				chmodSync(join(scratch.path, 'bin/ps'), 0o755)
				scratch.write(
					'hang.mjs',
					[
						"import { spawn } from 'node:child_process'",
						// The grandchild holds the command's stderr, so a run that waits for that pipe never ends.
						"const grandchild = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: ['ignore', 'ignore', 'inherit'], detached: true })",
						"process.stdout.write(String(grandchild.pid) + '\\n')",
						'setTimeout(() => {}, 60000)',
					].join('\n'),
				)
				scratch.write(
					'budget.mjs',
					[
						"import { spawn } from 'node:child_process'",
						"import { once } from 'node:events'",
						"import { writeFileSync } from 'node:fs'",
						`import { endTree, waitForChild } from ${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)}`,
						"const child = spawn(process.execPath, ['hang.mjs'], { stdio: ['ignore', 'pipe', 'pipe'] })",
						"const [line] = await once(child.stdout, 'data')",
						"writeFileSync('tree.json', JSON.stringify([child.pid, Number(line)]))",
						'process.env.COMMAND_PID = String(child.pid)',
						'const finish = waitForChild(child)',
						'const ended = new AbortController()',
						'child.stderr.resume()',
						'endTree(child, ended)',
						"writeFileSync('finish.json', JSON.stringify({ ...(await finish), aborted: ended.signal.aborted }))",
					].join('\n'),
				)
				const errors = openSync(join(scratch.path, 'budget.err'), 'w')
				// Detached, so an unguarded signal to the id 0 ends this runner's group and not the suite's.
				const runner = spawn(process.execPath, ['budget.mjs'], {
					cwd: scratch.path,
					stdio: ['ignore', 'ignore', errors],
					detached: true,
					env: {
						...process.env,
						HOST_PATH: process.env.PATH,
						PATH: `${join(scratch.path, 'bin')}${delimiter}${process.env.PATH ?? ''}`,
					},
				})
				closeSync(errors)
				const [status, signal] = await waitForEvent<[number | null, NodeJS.Signals | null]>(
					(listener) => {
						runner.on('exit', listener)
					},
					'the runner ends after the budget kill',
					{ budget: 45_000 },
				)
				const tree: unknown = JSON.parse(scratch.read('tree.json') ?? '[]')
				const pids = Array.isArray(tree)
					? tree.filter((pid): pid is number => typeof pid === 'number' && pid > 1)
					: []
				const running = pids.map((pid) => isProcessRunning(pid))
				started.push(...pids.filter((_pid, index) => running[index]))
				expect({ status, signal, stderr: scratch.read('budget.err') }).toStrictEqual({
					status: 0,
					signal: null,
					stderr: expect.stringMatching(message),
				})
				expect(running, 'the command, then the grandchild in its own session').toStrictEqual([
					false,
					alive,
				])
				expect(JSON.parse(scratch.read('finish.json') ?? 'null')).toStrictEqual({
					error: 'ended by SIGKILL',
					aborted: true,
				})
			} finally {
				for (const pid of started) process.kill(pid, 'SIGKILL')
				scratch.destroy()
			}
		})

		it.for([
			{
				name: 'the command alone when /proc belongs to an outer PID namespace and the listing matches',
				flags: [],
				message:
					/^mutate: [^\n]* alone and its process tree was not walked, because \/proc does not name this process by its own id alone[^\n]*\nmutate: a process that outlived the budget kill still held [^\n]*\n$/u,
			},
			{
				name: 'the whole tree when /proc belongs to its own PID namespace and the listing matches',
				flags: ['--mount-proc'],
				message: /^$/u,
			},
		])('ends $name', ({ flags, message }, context) => {
			const unshare = [
				'--user',
				'--map-root-user',
				'--fork',
				'--pid',
				'--kill-child',
				...flags,
				process.execPath,
			]
			context.skip(
				spawnSync('unshare', [...unshare, '-e', '0'], { stdio: 'ignore' }).status !== 0,
				'the host starts no process in a PID namespace of its own',
			)
			const scratch = createScratch({ prefix: 'orkestrel-mutate-budget-namespace-' })
			try {
				// The script is id 1 with parent 0 in its namespace, a row every outer table also holds.
				scratch.write(
					'bin/ps',
					'#!/bin/sh\nprintf \'1 0\\n%s 1\\n%s %s\\n\' "$COMMAND_PID" "$SLEEPER_PID" "$COMMAND_PID"\n',
				)
				chmodSync(join(scratch.path, 'bin/ps'), 0o755)
				scratch.write(
					'budget.mjs',
					[
						"import { spawn } from 'node:child_process'",
						"import { once } from 'node:events'",
						`import { endTree, waitForChild } from ${JSON.stringify(pathToFileURL(join(WORKSPACE_ROOT, MUTATE_SCRIPT)).href)}`,
						// The sleeper holds the command's stderr, so the run reports it while it lives.
						"const child = spawn('sh', ['-c', 'sleep 60 > /dev/null & echo $!; wait'], { stdio: ['ignore', 'pipe', 'pipe'] })",
						"const [line] = await once(child.stdout, 'data')",
						'process.env.COMMAND_PID = String(child.pid)',
						'process.env.SLEEPER_PID = String(line).trim()',
						'child.stderr.resume()',
						'const finish = waitForChild(child)',
						'endTree(child, new AbortController())',
						'process.stdout.write(JSON.stringify([process.pid, process.ppid, await finish]))',
					].join('\n'),
				)
				const run = spawnSync('unshare', [...unshare, 'budget.mjs'], {
					cwd: scratch.path,
					encoding: 'utf8',
					timeout: 45_000,
					env: {
						...process.env,
						PATH: `${join(scratch.path, 'bin')}${delimiter}${process.env.PATH ?? ''}`,
					},
				})
				expect({ status: run.status, stdout: run.stdout, stderr: run.stderr }).toStrictEqual({
					status: 0,
					stdout: JSON.stringify([1, 0, { error: 'ended by SIGKILL' }]),
					stderr: expect.stringMatching(message),
				})
			} finally {
				scratch.destroy()
			}
		})

		it('matches a process table that names this process by its own id alone', () => {
			const scratch = createScratch({ prefix: 'orkestrel-mutate-table-' })
			try {
				const own = String(process.pid)
				const table = join(scratch.path, 'table')
				expect(matchesTable(table)).toBe(false)
				const readings = [
					`Pid:\t${own}\nNSpid:\t${own}\n`,
					`Pid:\t${own}\nNSpid:\t${own}\t7\n`,
					`Pid:\t900001\nNSpid:\t900001\t${own}\n`,
					`Name:\tself\r\nPid:\t${own}\r\n`,
					'Pid:\t900001\n',
					'Name:\tself\n',
				].map((text) => {
					scratch.write('table/self/status', text)
					return matchesTable(table)
				})
				expect(readings).toStrictEqual([true, false, false, true, false, false])
			} finally {
				scratch.destroy()
			}
		})

		it('refuses a listing that spawnSync cut at its buffer limit beside exit 0, and one with no row', () => {
			const child = process.pid + 1
			const stdout = `${String(process.pid)} ${String(process.ppid)}\n${String(child)} ${String(process.pid)}\n`
			const listing = { pid: 2, output: [null, stdout, ''], stdout, stderr: '', signal: null }
			expect(describeListing(child, { ...listing, status: 0 })).toBeUndefined()
			// Whether `spawnSync` reports exit 0 or a signal beside ENOBUFS depends on timing.
			expect(
				describeListing(child, {
					...listing,
					status: 0,
					error: new Error('spawnSync ps ENOBUFS'),
				}),
			).toBe('ps did not list the processes (spawnSync ps ENOBUFS)')
			expect(describeListing(child, { ...listing, stdout: '', status: 0 })).toBe(
				'the ps listing does not show this process and the command as its child',
			)
		})

		it('refuses 0, 1, a negative id, a number that is no id, and its own id as the process to kill', () => {
			const refused = [0, 1, -1, -process.pid, Number.NaN, 1.5, process.pid]
			expect(refused.map(isKillable)).toStrictEqual(refused.map(() => false))
			expect(isKillable(process.pid + 1)).toBe(true)
			expect(killTree(process.pid, process.platform)).toBe(
				`${String(process.pid)} is not the id of another process`,
			)
		})
	})

	describe('the parseArgs refusals', () => {
		it('names the flag parseArgs refuses through the source, a linked directory, and the built twin, and leaves the directory untouched', () => {
			expect(runFlagRefusals(MUTATE_SCRIPT, OPTIONS)).toStrictEqual([])
		})
	})
})
