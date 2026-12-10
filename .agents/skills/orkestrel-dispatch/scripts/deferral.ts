// Check a Markdown `## Deferrals` table for valid rows, triggers, dispositions, and closeout rules.
// Run from the checkout root:
//   node .agents/skills/orkestrel-dispatch/scripts/deferral.ts --check PATH [--final] [--json]
// Exit: 0 when valid; 3 when a table is missing, malformed, or violates deferral rules; 64 on
// usage; 75 on an unreadable file.
import type { ParseArgsOptionsConfig } from 'node:util'
import { readFileSync, realpathSync } from 'node:fs'
import { parseArgs } from 'node:util'

/** Lists the admitted deferral dispositions, frozen. */
export const DEFERRAL_DISPOSITIONS = Object.freeze(['PROMOTE', 'HOLD', 'KILL'] as const)

/** Names an admitted deferral disposition. */
export type DeferralDisposition = (typeof DEFERRAL_DISPOSITIONS)[number]

/**
 * Describes one parsed row from a Markdown deferrals table.
 *
 * @remarks
 * `disposition` is undefined when the cell names no admitted disposition, and `raw` then holds the
 * cell text.
 */
export interface DeferralRow {
	readonly id: string
	readonly subject: string
	readonly opened: string
	readonly trigger: string
	readonly reviewed: string
	readonly disposition?: DeferralDisposition
	readonly raw?: string
	readonly count?: number
	readonly evidence: string
	readonly line?: number
}

/** Describes one validation problem found in a deferrals table. */
export interface DeferralProblem {
	readonly id: string
	readonly message: string
	readonly line?: number
}

/** Describes the outcome of checking a Markdown deferrals file. */
export interface DeferralResult {
	readonly path: string
	readonly rows: readonly DeferralRow[]
	readonly problems: readonly DeferralProblem[]
}

/** Holds the usage line printed when a call passes invalid flags. */
export const USAGE = 'usage: deferral.ts --check PATH [--final] [--json]'

/** Declares every CLI flag read by `parseArgs` in strict mode. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	check: Object.freeze({ type: 'string' }),
	final: Object.freeze({ type: 'boolean' }),
	json: Object.freeze({ type: 'boolean' }),
})

/**
 * Extracts deferral rows from Markdown text containing a `## Deferrals` table.
 *
 * @param content - The Markdown document text.
 * @returns The parsed deferral rows in document order, empty when the section or table is absent.
 */
export function extractDeferralRows(content: string): readonly DeferralRow[] {
	const lines = content.split(/\r\n|\n/u)
	const headingIndex = lines.findIndex((line) => line.trim() === '## Deferrals')
	if (headingIndex === -1) return []
	const rows: DeferralRow[] = []
	let seenHeader = false
	let seenSeparator = false
	for (let index = headingIndex + 1; index < lines.length; index++) {
		const line = lines[index] ?? ''
		const trimmed = line.trim()
		if (/^##\s/u.test(trimmed)) break
		if (!trimmed.startsWith('|')) {
			if (seenHeader) break
			continue
		}
		const cells = trimmed
			.replace(/^\|/u, '')
			.replace(/\|$/u, '')
			.split('|')
			.map((cell) => cell.trim())
		if (!seenHeader) {
			if (cells.length >= 7 && cells[0]?.toLowerCase() === 'id') seenHeader = true
			continue
		}
		if (!seenSeparator) {
			if (cells.every((cell) => /^:?-{3,}:?$/u.test(cell))) {
				seenSeparator = true
				continue
			}
			break
		}
		const [
			id = '',
			subject = '',
			opened = '',
			trigger = '',
			reviewed = '',
			rawDisposition = '',
			evidence = '',
		] = cells
		const dispositionUpper = rawDisposition.trim().toUpperCase()
		const disposition =
			dispositionUpper === 'PROMOTE'
				? 'PROMOTE'
				: dispositionUpper === 'KILL'
					? 'KILL'
					: /^HOLD(?:\s*\([^)]*\))?$/u.test(dispositionUpper)
						? 'HOLD'
						: undefined
		const countMatch = disposition === 'HOLD' ? /\bcount\s*=\s*(\d+)/iu.exec(rawDisposition) : null
		const count = countMatch?.[1] === undefined ? undefined : Number(countMatch[1])
		rows.push({
			id,
			subject,
			opened,
			trigger,
			reviewed,
			...(disposition === undefined ? { raw: rawDisposition } : { disposition }),
			...(count === undefined ? {} : { count }),
			evidence,
			line: index + 1,
		})
	}
	return rows
}

/** Describes optional enforcement switches passed when scanning deferral rows. */
export interface DeferralOptions {
	readonly final?: boolean
}

/**
 * Scans extracted deferral rows for invalid dispositions, vague triggers, exceeded hold counts, unscheduled promotions, and closeout violations.
 *
 * @remarks
 * Under `final`, every open `PROMOTE`, `HOLD`, or `KILL` row is a problem.
 *
 * @param rows - The parsed deferral rows to inspect.
 * @param options - Optional check switches, including closeout enforcement.
 * @returns The validation problems found, in row order.
 */
export function scanDeferralProblems(
	rows: readonly DeferralRow[],
	options?: DeferralOptions,
): readonly DeferralProblem[] {
	const vagueTrigger = /\b(?:later|soon|tbd|eventually|someday|pending)\b/iu
	const isFinal = options?.final === true
	return rows.flatMap((row) => {
		const id = row.id === '' ? '(missing id)' : row.id
		const position = row.line === undefined ? {} : { line: row.line }
		const messages = [
			row.id === '' ? 'missing deferral id' : undefined,
			row.subject === '' ? 'missing deferral subject' : undefined,
			row.opened === '' ? 'missing opened date' : undefined,
			row.disposition === undefined
				? `invalid disposition ${JSON.stringify(row.raw ?? '')}; expected PROMOTE, HOLD (count=N), or KILL`
				: undefined,
			row.disposition === 'HOLD' && (row.trigger === '' || vagueTrigger.test(row.trigger))
				? `HOLD trigger is empty or vague: ${JSON.stringify(row.trigger)}`
				: undefined,
			row.disposition !== 'HOLD'
				? undefined
				: row.count === undefined || !Number.isInteger(row.count) || row.count < 1
					? 'HOLD disposition must include HOLD (count=N) with N >= 1'
					: row.count >= 3
						? `HOLD count=${String(row.count)} reached 3; rule PROMOTE or KILL`
						: undefined,
			row.disposition === 'HOLD' && isFinal
				? 'open HOLD row remains in final closeout check; execute, refute, or move to ROADMAP.md'
				: undefined,
			row.disposition === 'PROMOTE' && row.evidence === ''
				? 'PROMOTE row must cite its target step or unit in Evidence'
				: undefined,
			row.disposition === 'PROMOTE' && isFinal
				? 'unexecuted PROMOTE row remains in final closeout check'
				: undefined,
			row.disposition === 'KILL' && row.evidence === ''
				? 'KILL row must record empirical refutation in Evidence'
				: undefined,
			row.disposition === 'KILL' && isFinal
				? 'KILL row must be removed after recording refutation before final closeout'
				: undefined,
		]
		return messages.flatMap((message) =>
			message === undefined ? [] : [{ id, message, ...position }],
		)
	})
}

/**
 * Checks whether Markdown text carries a `## Deferrals` heading with a 7-column header and separator.
 *
 * @param content - The Markdown document text.
 * @returns `'ok'` when the heading and table header/separator exist, `'section'` when the heading is absent, or `'table'` when the table is missing or malformed.
 */
export function scanDeferralStructure(content: string): 'ok' | 'section' | 'table' {
	const lines = content.split(/\r\n|\n/u)
	const headingIndex = lines.findIndex((line) => line.trim() === '## Deferrals')
	if (headingIndex === -1) return 'section'
	let seenHeader = false
	for (let index = headingIndex + 1; index < lines.length; index++) {
		const trimmed = (lines[index] ?? '').trim()
		if (/^##\s/u.test(trimmed)) break
		if (!trimmed.startsWith('|')) {
			if (seenHeader) break
			continue
		}
		const cells = trimmed
			.replace(/^\|/u, '')
			.replace(/\|$/u, '')
			.split('|')
			.map((cell) => cell.trim())
		if (!seenHeader) {
			if (cells.length >= 7 && cells[0]?.toLowerCase() === 'id') seenHeader = true
			continue
		}
		return cells.every((cell) => /^:?-{3,}:?$/u.test(cell)) ? 'ok' : 'table'
	}
	return 'table'
}

/**
 * Reads a Markdown file and checks its `## Deferrals` table.
 *
 * @param path - The Markdown file path to inspect.
 * @param final - When true, enforces final closeout rules on remaining rows.
 * @returns The file path, parsed rows, and validation problems.
 */
export function checkDeferrals(path: string, final?: boolean): DeferralResult {
	const content = readFileSync(path, 'utf8')
	const structure = scanDeferralStructure(content)
	if (structure === 'section') {
		return {
			path,
			rows: [],
			problems: [{ id: '(section)', message: 'missing "## Deferrals" section' }],
		}
	}
	if (structure === 'table') {
		return {
			path,
			rows: [],
			problems: [{ id: '(table)', message: 'missing or malformed "## Deferrals" table' }],
		}
	}
	const rows = extractDeferralRows(content)
	const problems = scanDeferralProblems(rows, final === true ? { final: true } : undefined)
	return { path, rows, problems }
}

/** Describes parsed deferral CLI flag values. */
export interface Arguments {
	readonly values: Readonly<
		Record<string, string | boolean | ReadonlyArray<string | boolean> | undefined>
	>
	readonly positionals: readonly string[]
}

/** Describes the outcome of strict CLI argument parsing. */
export type ArgumentsResult =
	| { readonly success: true; readonly value: Arguments }
	| { readonly success: false; readonly error: string }

/**
 * Parses CLI arguments in strict mode against `OPTIONS`.
 *
 * @param argv - The arguments after the script path.
 * @returns The parsed values and positionals, or the error message on failure.
 */
export function parseArguments(argv: readonly string[]): ArgumentsResult {
	try {
		const { values, positionals } = parseArgs({
			args: [...argv],
			options: OPTIONS,
			strict: true,
			allowPositionals: false,
		})
		return { success: true, value: { values, positionals } }
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : String(error) }
	}
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path. Default: `process.argv.slice(2)`.
 * @returns The exit code: 0 when valid, 3 on deferral problems, 64 on usage, 75 on unreadable file.
 */
export function main(argv: readonly string[] = process.argv.slice(2)): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`deferral: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values } = parsed.value
	const target = typeof values.check === 'string' ? values.check : undefined
	if (target === undefined || target === '') {
		console.error(USAGE)
		return 64
	}
	const final = values.final === true
	const json = values.json === true
	try {
		const result = checkDeferrals(target, final)
		if (json) {
			console.log(JSON.stringify(result))
		} else if (result.problems.length === 0) {
			console.log(`deferral: ok ${result.path} (${String(result.rows.length)} rows)`)
		} else {
			for (const problem of result.problems) {
				const at = problem.line === undefined ? '' : `:${String(problem.line)}`
				console.error(`deferral: ${result.path}${at} [${problem.id}] ${problem.message}`)
			}
		}
		return result.problems.length === 0 ? 0 : 3
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		console.error(`deferral: cannot read ${JSON.stringify(target)}: ${message}`)
		return 75
	}
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
