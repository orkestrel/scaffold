import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { isArray, isRecord } from '@orkestrel/contract'
import { createScratch } from '@orkestrel/test/server'
import { runFlagRefusals, runSkillScript } from '../../../../setupServer.js'
import {
	buildFtsQuery,
	extractClaudeText,
	OPTIONS,
	parseArguments,
} from '../../../../../.agents/skills/orkestrel-scout/scripts/salvage.ts'

const SALVAGE_SCRIPT = '.agents/skills/orkestrel-scout/scripts/salvage.ts'

describe('salvage.ts', () => {
	it('queries T3 FTS5 and Claude JSONL text blocks while excluding tool blobs and noise by default', () => {
		const scratch = createScratch({ prefix: 'orkestrel-salvage-' })
		try {
			const dbPath = join(scratch.path, 'statev2.sqlite')
			const db = new DatabaseSync(dbPath)
			try {
				db.exec(`
					CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT);
					CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT);
					CREATE TABLE orchestration_v2_projection_messages (
						message_id TEXT PRIMARY KEY,
						thread_id TEXT,
						role TEXT,
						created_at TEXT,
						payload_json TEXT
					);
					CREATE VIRTUAL TABLE orchestration_v2_message_search USING fts5(text);
				`)
				db.prepare('INSERT INTO projection_projects VALUES (?, ?, ?)').run(
					'p1',
					'brokerage',
					'C:/repos/brokerage',
				)
				db.prepare('INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?)').run(
					't1',
					'p1',
					'Matrices discussion',
				)
				const insertMessage = db.prepare(
					'INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?)',
				)
				const insertFts = db.prepare(
					'INSERT INTO orchestration_v2_message_search(rowid, text) VALUES (?, ?)',
				)
				insertMessage.run(
					'm1',
					't1',
					'user',
					'2026-11-30T10:00:00.000Z',
					JSON.stringify({ text: 'Use matrices as scenario checklists for statuses.' }),
				)
				insertFts.run(1, 'Use matrices as scenario checklists for statuses.')
				insertMessage.run(
					'm2',
					't1',
					'assistant',
					'2026-11-30T10:01:00.000Z',
					JSON.stringify({ text: 'Delegated task node: noise mentioning matrices.' }),
				)
				insertFts.run(2, 'Delegated task node: noise mentioning matrices.')
			} finally {
				db.close()
			}

			const claudeRoot = join(scratch.path, 'claude-projects')
			scratch.write(
				'claude-projects/C--Users-mikes-WebstormProjects-tactica/session-a.jsonl',
				[
					JSON.stringify({
						type: 'user',
						timestamp: '2026-11-30T11:00:00.000Z',
						message: {
							role: 'user',
							content: [
								{ type: 'tool_result', content: 'huge tool blob mentioning matrices' },
								{ type: 'text', text: 'Adopt matrices for unit state rules.' },
							],
						},
					}),
					JSON.stringify({
						type: 'assistant',
						timestamp: '2026-11-30T11:02:00.000Z',
						message: {
							role: 'assistant',
							content: [
								{ type: 'tool_use', name: 'Bash', input: { command: 'grep matrices' } },
								{ type: 'text', text: '<task-notification>matrices ignored</task-notification>' },
							],
						},
					}),
				].join('\n'),
			)

			const run = runSkillScript(SALVAGE_SCRIPT, [
				'--t3-db',
				dbPath,
				'--claude-dir',
				claudeRoot,
				'--query',
				'matrices',
				'--json',
			])
			expect(run.status).toBe(0)
			const hits = run.json?.hits
			if (!isArray(hits)) throw new Error('Expected hits array')
			expect(hits).toHaveLength(2)
			expect(hits.map((row) => (isRecord(row) ? `${row.harness}:${row.role}` : ''))).toEqual([
				'claude:user',
				't3:user',
			])
			expect(
				hits.every(
					(row) =>
						isRecord(row) && typeof row.text === 'string' && !row.text.includes('huge tool blob'),
				),
			).toBe(true)

			const filtered = runSkillScript(SALVAGE_SCRIPT, [
				'--t3-db',
				dbPath,
				'--claude-dir',
				claudeRoot,
				'--query',
				'matrices',
				'--project',
				'tactica',
				'--include-delegated',
				'--limit',
				'1',
				'--json',
			])
			expect(filtered.status).toBe(0)
			const filteredHits = filtered.json?.hits
			if (!isArray(filteredHits)) throw new Error('Expected filtered hits array')
			expect(filteredHits).toHaveLength(1)
			expect(isRecord(filteredHits[0]) ? filteredHits[0].role : '').toBe('assistant')
		} finally {
			scratch.destroy()
		}
	})

	it('writes text reports via --out and rejects missing stores or invalid arguments', () => {
		const scratch = createScratch({ prefix: 'orkestrel-salvage-err-' })
		try {
			const missing = runSkillScript(SALVAGE_SCRIPT, [
				'--t3-db',
				join(scratch.path, 'missing.sqlite'),
				'--query',
				'matrices',
			])
			expect(missing.status).toBe(2)

			const noSource = runSkillScript(SALVAGE_SCRIPT, ['--query', 'matrices'])
			expect(noSource.status).toBe(64)

			const badLimit = runSkillScript(SALVAGE_SCRIPT, ['--claude', '--query', 'x', '--limit', '0'])
			expect(badLimit.status).toBe(64)

			scratch.write(
				'claude/proj/s1.jsonl',
				JSON.stringify({
					type: 'assistant',
					timestamp: '2026-11-30T12:00:00.000Z',
					message: { role: 'assistant', content: 'Verified release table.' },
				}),
			)
			const outFile = join(scratch.path, 'out', 'report.txt')
			const written = runSkillScript(SALVAGE_SCRIPT, [
				'--claude-dir',
				join(scratch.path, 'claude'),
				'--query',
				'release | table',
				'--max-chars',
				'10',
				'--out',
				outFile,
			])
			expect(written.status).toBe(0)
			expect(existsSync(outFile)).toBe(true)
			expect(readFileSync(outFile, 'utf8')).toContain('(claude/assistant) proj | s1')
		} finally {
			scratch.destroy()
		}
	})

	it('exposes clean parser helpers and passes strict flag refusals', () => {
		expect(parseArguments(['--t3', '--query', 'matrices']).success).toBe(true)
		expect(buildFtsQuery('alpha beta | gamma')).toBe('("alpha" AND "beta") OR ("gamma")')
		expect(extractClaudeText({ type: 'user', message: { content: 'plain' } })).toStrictEqual({
			role: 'user',
			text: 'plain',
		})
		expect(
			extractClaudeText({
				type: 'user',
				message: { content: [{ type: 'tool_result', content: 'ignored' }] },
			}),
		).toBeUndefined()
		expect(runFlagRefusals(SALVAGE_SCRIPT, OPTIONS)).toStrictEqual([])
	})
})
