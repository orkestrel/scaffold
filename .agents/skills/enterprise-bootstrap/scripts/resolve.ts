// Resolve facts against one or more Markdown decision matrices in order.
// Run from the checkout root:
//   node .agents/skills/enterprise-bootstrap/scripts/resolve.ts MATRIX [MATRIX...] [--fact NAME=VALUE ...] [--json]
// Exit: 0 when every file concludes with no absent facts or a refused outcome ends the chain;
// 3 when an open row has absent facts; 1 when no row matches, two rows conflict, a catalog holds
// no heading for a concluded value, a route file holds zero or several rows for a task, or a
// referenced file holds zero or several headings for a section; 64 on usage, malformed file,
// unreadable file, or refused value.
import type { ParseArgsOptionsConfig } from 'node:util'
import { readFileSync, realpathSync } from 'node:fs'
import { posix } from 'node:path'
import { parseArgs } from 'node:util'

/** Represents one scalar value a matrix cell, default, or fact holds. */
export type ScalarValue = string | number | boolean

/** Names the comparison one condition cell applies against a fact value. */
export type CheckComparison =
	| 'equals'
	| 'not'
	| 'any'
	| 'none'
	| 'above'
	| 'below'
	| 'from'
	| 'to'
	| 'between'

/** Describes one parsed condition cell bound to its column name. */
export interface CellCheck {
	readonly field: string
	readonly comparison: CheckComparison
	readonly value: ScalarValue | readonly ScalarValue[]
}

/** Names whether a declared matrix column is a condition or an outcome. */
export type AxisPart = 'condition' | 'outcome'

/** Describes one column declared by a matrix axes table. */
export interface MatrixAxis {
	readonly column: string
	readonly part: AxisPart
	readonly from: string
}

/** Describes one default value declared by a matrix defaults table. */
export interface MatrixDefault {
	readonly column: string
	readonly value: ScalarValue
}

/** Describes one outcome cell asserted by a matrix rule row. */
export interface MatrixOutcome {
	readonly key: string
	readonly value: ScalarValue
}

/** Names the lifecycle state of a matrix rule row. */
export type RowState = 'holds' | 'owed' | 'out'

/** Describes one parsed rule row from a matrix rule table. */
export interface MatrixRow {
	readonly id: string
	readonly checks: readonly CellCheck[]
	readonly outcomes: readonly MatrixOutcome[]
	readonly why: string
	readonly state: RowState
}

/** Describes one Markdown table extracted outside fenced code blocks. */
export interface MarkdownTable {
	readonly header: readonly string[]
	readonly rows: ReadonlyArray<readonly string[]>
}

/** Holds intermediate state while scanning lines for Markdown tables outside fences. */
export interface TableScanState {
	readonly fence: string | undefined
	readonly skipLine: number
	readonly active: MarkdownTable | undefined
	readonly tables: readonly MarkdownTable[]
}

/** Describes one parsed Markdown decision matrix file. */
export interface ParsedMatrix {
	readonly file: string
	readonly axes: readonly MatrixAxis[]
	readonly defaults: readonly MatrixDefault[]
	readonly rows: readonly MatrixRow[]
}

/** Describes the closed domain of one declared condition column across all files. */
export interface FactDomain {
	readonly name: string
	readonly numeric: boolean
	readonly values: readonly ScalarValue[]
	readonly from: string
}

/** Names the three-valued verdict of evaluating a condition check or rule row. */
export type CheckVerdict = 'met' | 'unmet' | 'unread'

/** Describes one concluded outcome alongside its row identifier and rationale. */
export interface ConcludedOutcome {
	readonly name: string
	readonly value: ScalarValue
	readonly row: string
	readonly why: string
}

/** Describes one absent fact needed by an open rule row. */
export interface AbsentFact {
	readonly name: string
	readonly values: readonly ScalarValue[] | 'a whole number'
	readonly from: string
}

/** Describes two concluded rows that disagree on one outcome key. */
export interface OutcomeConflict {
	readonly key: string
	readonly firstRow: string
	readonly firstValue: ScalarValue
	readonly secondRow: string
	readonly secondValue: ScalarValue
}

/** Describes the evaluation outcome of one matrix file in a chain. */
export type FileResolution =
	| {
			readonly status: 'concluded'
			readonly outcomes: readonly ConcludedOutcome[]
			readonly refused: boolean
			readonly assumed: Readonly<Record<string, ScalarValue>>
	  }
	| {
			readonly status: 'absent'
			readonly outcomes: readonly ConcludedOutcome[]
			readonly absent: readonly AbsentFact[]
			readonly assumed: Readonly<Record<string, ScalarValue>>
	  }
	| { readonly status: 'unmatched'; readonly file: string }
	| { readonly status: 'conflict'; readonly file: string; readonly conflict: OutcomeConflict }
	| {
			readonly status: 'contradiction'
			readonly file: string
			readonly name: string
			readonly callerValue: ScalarValue
			readonly outcomeValue: ScalarValue
			readonly row: string
	  }

/** Describes a concluded or absent-fact report ready for terminal or JSON rendering. */
export interface ResolvedReport {
	readonly exit: 0 | 3
	readonly outcomes: readonly ConcludedOutcome[]
	readonly defaults: Readonly<Record<string, ScalarValue>>
	readonly absent: readonly AbsentFact[]
}

/** Describes the outcome of evaluating an ordered chain of matrix files. */
export type ChainResolution =
	| ResolvedReport
	| { readonly exit: 1; readonly error: string }
	| { readonly exit: 64; readonly error: string }

/** Carries a typed parsed value or an error diagnostic. */
export type ParseResult<T> =
	| { readonly success: true; readonly value: T }
	| { readonly success: false; readonly error: string }

/** Describes parsed CLI flag values and positional matrix file paths. */
export interface Arguments {
	readonly values: Readonly<
		Record<string, string | boolean | ReadonlyArray<string | boolean> | undefined>
	>
	readonly positionals: readonly string[]
}

/** Describes one Markdown ATX heading located outside fenced code blocks. */
export interface MarkdownHeading {
	readonly level: number
	readonly text: string
	readonly line: number
}

/** Holds intermediate state while scanning lines for Markdown headings outside fences. */
export interface HeadingScanState {
	readonly fence: string | undefined
	readonly headings: readonly MarkdownHeading[]
}

/** Describes one resolved Markdown section printed under a `recipe:` header. */
export interface RecipeSection {
	readonly path: string
	readonly heading: string
	readonly body: string
}

/** Describes one parsed row from a route table holding `Task`, `Take`, `Layer`, and `Open` cells. */
export interface RouteRow {
	readonly task: string
	readonly take: string
	readonly layer: string
	readonly open: string
}

/** Describes one parsed entry from a route table `Open` cell. */
export interface OpenReference {
	readonly name: string
	readonly file: boolean
	readonly headings: readonly string[]
}

/** Describes one unresolved reference printed as an `open:` line. */
export interface OpenEntry {
	readonly name: string
	readonly heading: string
}

/** Describes the optional `take:`, `open:`, and `recipe:` entries appended to a text report. */
export interface RecipeBlock {
	readonly take: string | undefined
	readonly opens: readonly OpenEntry[]
	readonly recipes: readonly RecipeSection[]
}

/** Pairs one parsed matrix file with its raw Markdown source text. */
export interface MatrixDocument {
	readonly file: string
	readonly content: string
	readonly matrix: ParsedMatrix
}

/** Describes one sibling Markdown document cached with its headings outside fences. */
export interface SiblingDocument {
	readonly content: string
	readonly headings: readonly MarkdownHeading[]
}

/** Pairs one catalog matrix document with its level-one heading title. */
export interface CatalogTitleEntry {
	readonly document: MatrixDocument
	readonly title: string
}

/** Describes the outcome of resolving route and recipe sections for a concluded text report. */
export type RecipeResolution =
	| { readonly exit: 0; readonly block: RecipeBlock }
	| { readonly exit: 1 | 64; readonly error: string }

/** Holds intermediate state while resolving ordered `Open` cell references for one route row. */
export type RouteScanState =
	| {
			readonly exit: 0
			readonly opens: readonly OpenEntry[]
			readonly recipes: readonly RecipeSection[]
			readonly printed: readonly MatrixDocument[]
			readonly siblings: Readonly<Record<string, SiblingDocument>>
	  }
	| { readonly exit: 1 | 64; readonly error: string }

/** Describes one verbatim table or fenced code block collected from a Markdown section. */
export type SectionPart =
	| {
			readonly shape: 'table'
			readonly header: string
			readonly separator: string
			readonly rows: readonly string[]
	  }
	| {
			readonly shape: 'fence'
			readonly lines: readonly string[]
			readonly inner: readonly string[]
	  }

/** Holds intermediate state while scanning a section body for verbatim tables and fences. */
export interface SectionScanState {
	readonly fence:
		| {
				readonly marker: string
				readonly openLine: string
				readonly inner: readonly string[]
		  }
		| undefined
	readonly skipLine: number
	readonly table:
		| {
				readonly header: string
				readonly separator: string
				readonly rows: readonly string[]
		  }
		| undefined
	readonly parts: readonly SectionPart[]
}

/** Carries the rendered filtered body and matched row tally for a section token search. */
export interface SectionMatchResult {
	readonly rows: number
	readonly body: string
}

/** Holds intermediate state while resolving every heading listed by one file reference. */
export type HeadingMatchState =
	| {
			readonly exit: 0
			readonly opens: readonly OpenEntry[]
			readonly recipes: readonly RecipeSection[]
	  }
	| { readonly exit: 1; readonly error: string }

/** Holds the usage line printed on CLI usage refusals. */
export const USAGE = 'usage: resolve.ts MATRIX [MATRIX...] [--fact NAME=VALUE ...] [--json]'

/** Declares every CLI flag accepted by `parseArgs` in strict mode. */
export const OPTIONS: ParseArgsOptionsConfig = Object.freeze({
	fact: Object.freeze({ type: 'string', multiple: true }),
	json: Object.freeze({ type: 'boolean' }),
})

/** Lists fixed metadata column names permitted on rule tables alongside declared axes. */
export const FIXED_COLUMNS: readonly string[] = Object.freeze([
	'id',
	'effect',
	'scope',
	'message',
	'why',
	'state',
	'today',
])

/** Maps numeric bound prefixes to their check comparison operators. */
export const BOUND_OPERATORS: Readonly<Record<string, CheckComparison>> = Object.freeze({
	'>=': 'from',
	'<=': 'to',
	'>': 'above',
	'<': 'below',
})

/** Lists reserved operator keywords disallowed as unquoted bare scalar values. */
export const RESERVED_WORDS: readonly string[] = Object.freeze(['not', 'none', 'outside'])

/** Names the closed-set text printed for numeric condition columns. */
export const WHOLE_NUMBER_LABEL = 'a whole number'

/** Lists both boolean values in canonical order, frozen. */
export const BOOLEAN_VALUES: readonly boolean[] = Object.freeze([true, false])

/**
 * Extracts the opening marker when a line opens a Markdown fenced code block.
 *
 * @param line - One line of Markdown text.
 * @returns The run of backticks or tildes that opened the fence, or `undefined`.
 */
export function extractFenceMarker(line: string): string | undefined {
	const backtick = /^ {0,3}(`{3,})[^`]*$/u.exec(line)
	if (backtick?.[1] !== undefined) return backtick[1]
	const tilde = /^ {0,3}(~{3,}).*$/u.exec(line)
	return tilde?.[1]
}

/**
 * Checks whether a line closes an open Markdown fenced code block.
 *
 * @param line - One line of Markdown text.
 * @param marker - The opening fence marker run.
 * @returns True if the line closes the fence; false otherwise.
 */
export function matchesFenceClose(line: string, marker: string): boolean {
	const trimmed = line.replace(/^ {0,3}/u, '')
	if (trimmed.length < marker.length) return false
	const char = marker.charAt(0)
	const match = char === '`' ? /^(`+)[ \t]*$/u.exec(trimmed) : /^(~+)[ \t]*$/u.exec(trimmed)
	return match?.[1] !== undefined && match[1].length >= marker.length
}

/**
 * Checks whether a line contains at least one unescaped pipe character.
 *
 * @param line - One line of Markdown text.
 * @returns True if the line carries an unescaped pipe; false otherwise.
 */
export function matchesTableLine(line: string): boolean {
	return /(?:^|[^\\])(?:\\\\)*\|/u.test(line)
}

/**
 * Splits one Markdown table line on unescaped pipes and unescapes literal pipes inside cells.
 *
 * @param line - One table row line.
 * @returns The trimmed cell strings in column order.
 */
export function extractTableCells(line: string): readonly string[] {
	const trimmed = line.trim()
	const withoutLead = trimmed.startsWith('|') ? trimmed.slice(1) : trimmed
	const withoutTail = /(?:^|[^\\])(?:\\\\)*\|$/u.test(withoutLead)
		? withoutLead.slice(0, -1)
		: withoutLead
	return [...withoutTail.matchAll(/(?:^|\|)((?:\\[\s\S]|[^|\\])*\\?)/gu)].map((match) =>
		(match[1] ?? '').replace(/\\\|/gu, '|').trim(),
	)
}

/**
 * Checks whether a row is a valid GFM table separator matching the header column count.
 *
 * @param cells - The parsed cells of the candidate separator line.
 * @param width - The header column count.
 * @returns True if every cell is a GFM delimiter cell and counts match; false otherwise.
 */
export function matchesSeparator(cells: readonly string[], width: number): boolean {
	return cells.length === width && width > 0 && cells.every((cell) => /^:?-+:?$/u.test(cell))
}

/**
 * Extracts all Markdown GFM tables outside fenced code blocks.
 *
 * @param content - The raw Markdown file content.
 * @returns Every table outside code fences in document order.
 */
export function extractTables(content: string): readonly MarkdownTable[] {
	const lines = content.split(/\r\n|\n/u)
	const initial: TableScanState = {
		fence: undefined,
		skipLine: -1,
		active: undefined,
		tables: [],
	}
	const scanned = lines.reduce<TableScanState>((state, line, index) => {
		if (state.fence !== undefined) {
			return matchesFenceClose(line, state.fence) ? { ...state, fence: undefined } : state
		}
		const marker = extractFenceMarker(line)
		if (marker !== undefined) {
			const flushed = state.active === undefined ? state.tables : [...state.tables, state.active]
			return { fence: marker, skipLine: -1, active: undefined, tables: flushed }
		}
		if (index === state.skipLine) return { ...state, skipLine: -1 }
		if (state.active !== undefined) {
			if (line.trim() !== '' && matchesTableLine(line)) {
				return {
					...state,
					active: {
						header: state.active.header,
						rows: [...state.active.rows, extractTableCells(line)],
					},
				}
			}
			const flushed = [...state.tables, state.active]
			const nextLine = lines[index + 1]
			if (
				line.trim() !== '' &&
				matchesTableLine(line) &&
				nextLine !== undefined &&
				matchesTableLine(nextLine)
			) {
				const header = extractTableCells(line)
				const separator = extractTableCells(nextLine)
				if (matchesSeparator(separator, header.length)) {
					return {
						fence: undefined,
						skipLine: index + 1,
						active: { header, rows: [] },
						tables: flushed,
					}
				}
			}
			return { fence: undefined, skipLine: -1, active: undefined, tables: flushed }
		}
		const nextLine = lines[index + 1]
		if (
			line.trim() !== '' &&
			matchesTableLine(line) &&
			nextLine !== undefined &&
			matchesTableLine(nextLine)
		) {
			const header = extractTableCells(line)
			const separator = extractTableCells(nextLine)
			if (matchesSeparator(separator, header.length)) {
				return {
					fence: undefined,
					skipLine: index + 1,
					active: { header, rows: [] },
					tables: state.tables,
				}
			}
		}
		return state
	}, initial)
	return scanned.active === undefined ? scanned.tables : [...scanned.tables, scanned.active]
}

/**
 * Strips one enclosing pair of single backticks from a header or axis name when present.
 *
 * @param raw - The raw cell text.
 * @returns The unwrapped text, or the trimmed original text.
 */
export function normalizeToken(raw: string): string {
	const trimmed = raw.trim()
	const match = /^`([^`]+)`$/u.exec(trimmed)
	return match?.[1] === undefined ? trimmed : match[1].trim()
}

/**
 * Parses a decimal number token into a finite JavaScript number.
 *
 * @param text - The candidate decimal figure.
 * @returns The finite number, or `undefined` when the token is not a decimal figure.
 */
export function parseDecimal(text: string): number | undefined {
	if (!/^-?\d+(?:\.\d+)?$/u.test(text)) return undefined
	const value = Number(text)
	return Number.isFinite(value) ? value : undefined
}

/**
 * Parses one cell or list element into a scalar boolean, decimal number, or string.
 *
 * @remarks
 * A token enclosed in single backticks reads literally as its inner text. Unquoted scalars reject
 * whitespace, operator punctuation, and reserved operator keywords.
 *
 * @param raw - The raw scalar text.
 * @returns The parsed scalar value, or `undefined` when blank or malformed.
 */
export function parseScalar(raw: string): ScalarValue | undefined {
	const trimmed = raw.trim()
	if (trimmed === '') return undefined
	if (trimmed.startsWith('`') || trimmed.endsWith('`')) {
		const match = /^`([^`]+)`$/u.exec(trimmed)
		const inner = match?.[1]?.trim()
		return inner === undefined || inner === '' ? undefined : inner
	}
	if (trimmed === 'true') return true
	if (trimmed === 'false') return false
	const decimal = parseDecimal(trimmed)
	if (decimal !== undefined) return decimal
	if (RESERVED_WORDS.includes(trimmed)) return undefined
	return /^[A-Za-z0-9_/-]+(?:\.[A-Za-z0-9_/-]+)*$/u.test(trimmed) ? trimmed : undefined
}

/**
 * Parses a pipe-separated list of two or more homogeneous scalar values.
 *
 * @param raw - The raw `a | b` text.
 * @returns The parsed values in order, or `undefined` when malformed or mixed-type.
 */
export function parseList(raw: string): readonly ScalarValue[] | undefined {
	const parts = raw.split('|')
	if (parts.length < 2) return undefined
	const values = parts.map((part) => parseScalar(part))
	const present = values.filter((value): value is ScalarValue => value !== undefined)
	if (present.length !== parts.length) return undefined
	const firstType = typeof present[0]
	return present.every((value) => typeof value === firstType) ? present : undefined
}

/**
 * Parses an inclusive numeric range written as `a..b`.
 *
 * @param raw - The raw range text.
 * @returns The `[low, high]` tuple when both bounds are finite decimals with `low <= high`, or
 * `undefined`.
 */
export function parseRange(raw: string): readonly [number, number] | undefined {
	const parts = raw.split('..')
	if (parts.length !== 2) return undefined
	const low = parseDecimal((parts[0] ?? '').trim())
	const high = parseDecimal((parts[1] ?? '').trim())
	return low !== undefined && high !== undefined && low <= high ? [low, high] : undefined
}

/**
 * Parses one non-blank condition cell into a typed check.
 *
 * @param field - The condition column name.
 * @param raw - The trimmed cell text.
 * @returns The parsed check, or `undefined` when the cell form is unsupported.
 */
export function parseCheck(field: string, raw: string): CellCheck | undefined {
	const text = raw.trim()
	if (text === '') return undefined
	if (/^`[^`]*`$/u.test(text)) {
		const value = parseScalar(text)
		return value === undefined ? undefined : { field, comparison: 'equals', value }
	}
	const boundMatch = /^(>=|<=|>|<)\s+(\S+)$/u.exec(text)
	if (boundMatch !== null) {
		const operator = boundMatch[1]
		const operand = boundMatch[2]
		const comparison =
			operator !== undefined && Object.hasOwn(BOUND_OPERATORS, operator)
				? BOUND_OPERATORS[operator]
				: undefined
		const value = operand === undefined ? undefined : parseDecimal(operand)
		return comparison !== undefined && value !== undefined
			? { field, comparison, value }
			: undefined
	}
	if (text.startsWith('not ')) {
		const value = parseScalar(text.slice(4).trim())
		return value === undefined ? undefined : { field, comparison: 'not', value }
	}
	if (text.startsWith('none ')) {
		const values = parseList(text.slice(5).trim())
		return values === undefined ? undefined : { field, comparison: 'none', value: values }
	}
	if (text.includes('..')) {
		const bounds = parseRange(text)
		return bounds === undefined ? undefined : { field, comparison: 'between', value: bounds }
	}
	if (text.includes('|')) {
		const values = parseList(text)
		return values === undefined ? undefined : { field, comparison: 'any', value: values }
	}
	const value = parseScalar(text)
	return value === undefined ? undefined : { field, comparison: 'equals', value }
}

/**
 * Parses a row state cell into its normalized lifecycle state.
 *
 * @param raw - The raw `state` cell text.
 * @returns `'holds'`, `'owed'`, or `'out'`, or `undefined` when invalid.
 */
export function parseRowState(raw: string): RowState | undefined {
	const trimmed = raw.trim()
	if (trimmed === 'holds') return 'holds'
	if (trimmed === 'out') return 'out'
	const tokens = trimmed.split(/\s+/u)
	return tokens[0] === 'owed' && tokens.length <= 2 ? 'owed' : undefined
}

/**
 * Parses one Markdown decision matrix file into axes, defaults, and active rule rows.
 *
 * @param file - The file path named in diagnostics.
 * @param content - The raw Markdown file content.
 * @returns The parsed matrix, or an error naming the file, row, and column on any syntax fault.
 */
export function parseMatrixText(file: string, content: string): ParseResult<ParsedMatrix> {
	const tables = extractTables(content)
	const axesTables = tables.filter(
		(table) =>
			table.header.length === 3 &&
			table.header[0] === 'column' &&
			table.header[1] === 'part' &&
			table.header[2] === 'from',
	)
	if (axesTables.length === 0) {
		return { success: false, error: `${file}: missing axes table (column | part | from)` }
	}
	const parsedAxes = axesTables.reduce<ParseResult<readonly MatrixAxis[]>>(
		(acc, table) => {
			if (!acc.success) return acc
			return table.rows.reduce<ParseResult<readonly MatrixAxis[]>>((inner, cells) => {
				if (!inner.success) return inner
				if (cells.length > 3) {
					return { success: false, error: `${file}: axes row has extra columns` }
				}
				const column = normalizeToken(cells[0] ?? '')
				const rawPart = normalizeToken(cells[1] ?? '')
				const from = (cells[2] ?? '').trim()
				if (column === '') {
					return { success: false, error: `${file}: axes table declares an empty column name` }
				}
				if (rawPart !== 'condition' && rawPart !== 'outcome') {
					return {
						success: false,
						error: `${file}: axis ${column} has invalid part ${JSON.stringify(rawPart)}; expected condition or outcome`,
					}
				}
				if (from === '') {
					return { success: false, error: `${file}: axis ${column} has an empty from cell` }
				}
				if (inner.value.some((axis) => axis.column === column)) {
					return { success: false, error: `${file}: duplicate axis ${column}` }
				}
				return { success: true, value: [...inner.value, { column, part: rawPart, from }] }
			}, acc)
		},
		{ success: true, value: [] },
	)
	if (!parsedAxes.success) return parsedAxes
	const axes = parsedAxes.value
	const conditionSet = new Set(
		axes.filter((axis) => axis.part === 'condition').map((axis) => axis.column),
	)
	const outcomeSet = new Set(
		axes.filter((axis) => axis.part === 'outcome').map((axis) => axis.column),
	)

	const defaultTables = tables.filter(
		(table) =>
			table.header.length === 2 && table.header[0] === 'column' && table.header[1] === 'default',
	)
	const parsedDefaults = defaultTables.reduce<ParseResult<readonly MatrixDefault[]>>(
		(acc, table) => {
			if (!acc.success) return acc
			return table.rows.reduce<ParseResult<readonly MatrixDefault[]>>((inner, cells) => {
				if (!inner.success) return inner
				if (cells.length > 2) {
					return { success: false, error: `${file}: defaults row has extra columns` }
				}
				const column = normalizeToken(cells[0] ?? '')
				const rawValue = (cells[1] ?? '').trim()
				if (column === '' || !conditionSet.has(column)) {
					return {
						success: false,
						error: `${file}: defaults table names undeclared condition ${JSON.stringify(column)}`,
					}
				}
				if (inner.value.some((entry) => entry.column === column)) {
					return { success: false, error: `${file}: duplicate default for ${column}` }
				}
				const value = parseScalar(rawValue)
				if (value === undefined) {
					return {
						success: false,
						error: `${file}: column ${column}: invalid default value ${JSON.stringify(rawValue)}`,
					}
				}
				return { success: true, value: [...inner.value, { column, value }] }
			}, acc)
		},
		{ success: true, value: [] },
	)
	if (!parsedDefaults.success) return parsedDefaults

	const ruleTables = tables.filter((table) => table.header[0] === 'id')
	if (ruleTables.length === 0) {
		return { success: false, error: `${file}: missing rule table (starting with id)` }
	}
	const parsedRows = ruleTables.reduce<ParseResult<readonly MatrixRow[]>>(
		(acc, table) => {
			if (!acc.success) return acc
			const header = table.header.map(normalizeToken)
			const duplicateHeader = header.find((column, index) => header.indexOf(column) !== index)
			if (duplicateHeader !== undefined) {
				return {
					success: false,
					error: `${file}: rule table repeats column ${JSON.stringify(duplicateHeader)}`,
				}
			}
			const unknownHeader = header.find(
				(column) =>
					!FIXED_COLUMNS.includes(column) && !conditionSet.has(column) && !outcomeSet.has(column),
			)
			if (unknownHeader !== undefined) {
				return {
					success: false,
					error: `${file}: rule table names undeclared column ${JSON.stringify(unknownHeader)}`,
				}
			}
			const hasState = header.includes('state')
			return table.rows.reduce<ParseResult<readonly MatrixRow[]>>((inner, cells) => {
				if (!inner.success) return inner
				const id = normalizeToken(cells[0] ?? '')
				if (id === '') {
					return { success: false, error: `${file}: rule row has an empty id cell` }
				}
				if (cells.length > header.length) {
					return {
						success: false,
						error: `${file}: row ${id}: cell count exceeds table header`,
					}
				}
				if (inner.value.some((row) => row.id === id)) {
					return { success: false, error: `${file}: duplicate row id ${id}` }
				}
				const cellMap = new Map(
					header.map((column, index) => [column, (cells[index] ?? '').trim()]),
				)
				const state = hasState ? parseRowState(cellMap.get('state') ?? '') : 'holds'
				if (state === undefined) {
					return {
						success: false,
						error: `${file}: row ${id}, column state: invalid state ${JSON.stringify(cellMap.get('state') ?? '')}`,
					}
				}
				if (state === 'out') return inner

				const checksResult = header
					.filter((column) => conditionSet.has(column))
					.reduce<ParseResult<readonly CellCheck[]>>(
						(checkAcc, column) => {
							if (!checkAcc.success) return checkAcc
							const rawCell = cellMap.get(column) ?? ''
							if (rawCell === '') return checkAcc
							const check = parseCheck(column, rawCell)
							if (check === undefined) {
								return {
									success: false,
									error: `${file}: row ${id}, column ${column}: invalid cell ${JSON.stringify(rawCell)}`,
								}
							}
							return { success: true, value: [...checkAcc.value, check] }
						},
						{ success: true, value: [] },
					)
				if (!checksResult.success) return checksResult

				const outcomesResult = header
					.filter((column) => outcomeSet.has(column))
					.reduce<ParseResult<readonly MatrixOutcome[]>>(
						(outAcc, column) => {
							if (!outAcc.success) return outAcc
							const rawCell = cellMap.get(column) ?? ''
							if (rawCell === '') return outAcc
							const value = parseScalar(rawCell)
							if (value === undefined) {
								return {
									success: false,
									error: `${file}: row ${id}, column ${column}: invalid outcome cell ${JSON.stringify(rawCell)}`,
								}
							}
							return { success: true, value: [...outAcc.value, { key: column, value }] }
						},
						{ success: true, value: [] },
					)
				if (!outcomesResult.success) return outcomesResult

				const row: MatrixRow = {
					id,
					checks: checksResult.value,
					outcomes: outcomesResult.value,
					why: cellMap.get('why') ?? '',
					state,
				}
				return { success: true, value: [...inner.value, row] }
			}, acc)
		},
		{ success: true, value: [] },
	)
	if (!parsedRows.success) return parsedRows

	return {
		success: true,
		value: {
			file,
			axes,
			defaults: parsedDefaults.value,
			rows: parsedRows.value,
		},
	}
}

/**
 * Checks whether a scalar value is a non-negative integer.
 *
 * @param value - The scalar value to check.
 * @returns True if `value` is a safe whole number (`>= 0`); false otherwise.
 */
export function matchesWholeNumber(value: ScalarValue): boolean {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

/**
 * Collects the closed domain for every condition column declared across all matrix files.
 *
 * @param matrices - The parsed matrix files in chain order.
 * @returns A map from condition column name to its closed domain, or an error when a default
 * violates a numeric domain.
 */
export function collectDomains(
	matrices: readonly ParsedMatrix[],
): ParseResult<ReadonlyMap<string, FactDomain>> {
	const conditionAxes = matrices.flatMap((matrix) =>
		matrix.axes.filter((axis) => axis.part === 'condition'),
	)
	const names = [...new Set(conditionAxes.map((axis) => axis.column))]
	const entriesResult = names.reduce<ParseResult<ReadonlyArray<readonly [string, FactDomain]>>>(
		(acc, name) => {
			if (!acc.success) return acc
			const from = conditionAxes.find((axis) => axis.column === name)?.from ?? ''
			const checks = matrices.flatMap((matrix) =>
				matrix.rows.flatMap((row) => row.checks.filter((check) => check.field === name)),
			)
			const defaultEntries = matrices.flatMap((matrix) =>
				matrix.defaults
					.filter((entry) => entry.column === name)
					.map((entry) => ({ file: matrix.file, value: entry.value })),
			)
			const rawValues = [
				...checks.flatMap((check) => (Array.isArray(check.value) ? check.value : [check.value])),
				...defaultEntries.map((entry) => entry.value),
			]
			const unique = rawValues.filter((value, index) => rawValues.indexOf(value) === index)
			const hasNumericCheck = checks.some(
				(check) =>
					check.comparison === 'above' ||
					check.comparison === 'below' ||
					check.comparison === 'from' ||
					check.comparison === 'to' ||
					check.comparison === 'between',
			)
			const numeric =
				hasNumericCheck || (unique.length > 0 && unique.every((value) => typeof value === 'number'))
			if (numeric) {
				const badDefault = defaultEntries.find((entry) => !matchesWholeNumber(entry.value))
				if (badDefault !== undefined) {
					return {
						success: false,
						error: `${badDefault.file}: column ${name}: invalid numeric default ${JSON.stringify(badDefault.value)}; expected ${WHOLE_NUMBER_LABEL}`,
					}
				}
			}
			const isBooleanDomain =
				!numeric && unique.length > 0 && unique.every((value) => typeof value === 'boolean')
			const values = isBooleanDomain
				? [...unique, ...BOOLEAN_VALUES.filter((flag) => !unique.includes(flag))]
				: unique
			return {
				success: true,
				value: [...acc.value, [name, { name, numeric, values, from }]],
			}
		},
		{ success: true, value: [] },
	)
	if (!entriesResult.success) return entriesResult
	return { success: true, value: new Map(entriesResult.value) }
}

/**
 * Formats one fact domain as `a whole number` or a comma-separated closed set.
 *
 * @param domain - The condition column domain.
 * @returns The human-readable closed set text.
 */
export function describeDomain(domain: FactDomain): string {
	return domain.numeric ? WHOLE_NUMBER_LABEL : domain.values.map(String).join(', ')
}

/**
 * Parses one `--fact NAME=VALUE` argument into a name and scalar value.
 *
 * @param raw - The raw `--fact` argument string.
 * @returns The `[name, value]` pair, or an error when malformed.
 */
export function parseFact(raw: string): ParseResult<readonly [string, ScalarValue]> {
	const eq = raw.indexOf('=')
	if (eq <= 0) {
		return {
			success: false,
			error: `invalid --fact ${JSON.stringify(raw)}; expected NAME=VALUE; ${USAGE}`,
		}
	}
	const name = raw.slice(0, eq)
	const valueText = raw.slice(eq + 1).trim()
	if (name !== name.trim() || name === '' || /\s/u.test(name) || valueText === '') {
		return {
			success: false,
			error: `invalid --fact ${JSON.stringify(raw)}; expected NAME=VALUE; ${USAGE}`,
		}
	}
	if (valueText === 'true') return { success: true, value: [name, true] }
	if (valueText === 'false') return { success: true, value: [name, false] }
	const decimal = parseDecimal(valueText)
	if (decimal !== undefined) return { success: true, value: [name, decimal] }
	return { success: true, value: [name, valueText] }
}

/**
 * Parses and validates all caller `--fact` arguments against declared condition domains.
 *
 * @param rawFacts - The `--fact` strings from the command line.
 * @param domains - The closed condition domains collected across all matrices.
 * @returns A validated fact record, or a refusal naming the rejected fact and its closed set.
 */
export function parseFacts(
	rawFacts: readonly string[],
	domains: ReadonlyMap<string, FactDomain>,
): ParseResult<Readonly<Record<string, ScalarValue>>> {
	const declared = [...domains.keys()]
	return rawFacts.reduce<ParseResult<Readonly<Record<string, ScalarValue>>>>(
		(acc, raw) => {
			if (!acc.success) return acc
			const parsed = parseFact(raw)
			if (!parsed.success) return parsed
			const [name, parsedValue] = parsed.value
			const domain = domains.get(name)
			if (domain === undefined) {
				const known = declared.length === 0 ? '(none)' : declared.join(', ')
				return {
					success: false,
					error: `unknown fact ${JSON.stringify(name)}; declared conditions: ${known}`,
				}
			}
			const rawValueText = raw.slice(raw.indexOf('=') + 1).trim()
			const effectiveValue =
				!domain.numeric &&
				!domain.values.includes(parsedValue) &&
				domain.values.includes(rawValueText)
					? rawValueText
					: parsedValue
			if (domain.numeric) {
				if (!matchesWholeNumber(effectiveValue)) {
					return {
						success: false,
						error: `invalid value ${JSON.stringify(rawValueText)} for ${name}; expected: ${WHOLE_NUMBER_LABEL}`,
					}
				}
			} else if (!domain.values.includes(effectiveValue)) {
				return {
					success: false,
					error: `invalid value ${JSON.stringify(rawValueText)} for ${name}; expected one of: ${describeDomain(domain)}`,
				}
			}
			if (Object.hasOwn(acc.value, name) && acc.value[name] !== effectiveValue) {
				return {
					success: false,
					error: `conflicting --fact for ${name}: ${String(acc.value[name])} and ${String(effectiveValue)}`,
				}
			}
			return { success: true, value: { ...acc.value, [name]: effectiveValue } }
		},
		{ success: true, value: {} },
	)
}

/**
 * Checks whether a concrete scalar value satisfies one condition check.
 *
 * @param check - The condition check.
 * @param held - The scalar fact value.
 * @returns True if `held` satisfies `check`; false otherwise.
 */
export function matchesCheckValue(check: CellCheck, held: ScalarValue): boolean {
	const values = Array.isArray(check.value) ? check.value : [check.value]
	const first = values[0]
	const second = values[1]
	switch (check.comparison) {
		case 'equals':
			return typeof held === typeof first && held === first
		case 'not':
			return typeof held === typeof first && held !== first
		case 'any':
			return values.includes(held)
		case 'none':
			return values.every((value) => typeof value === typeof held) && !values.includes(held)
		case 'above':
			return typeof held === 'number' && typeof first === 'number' && held > first
		case 'below':
			return typeof held === 'number' && typeof first === 'number' && held < first
		case 'from':
			return typeof held === 'number' && typeof first === 'number' && held >= first
		case 'to':
			return typeof held === 'number' && typeof first === 'number' && held <= first
		case 'between':
			return (
				typeof held === 'number' &&
				typeof first === 'number' &&
				typeof second === 'number' &&
				held >= first &&
				held <= second
			)
	}
}

/**
 * Evaluates one condition check against a fact record under three-valued semantics.
 *
 * @param check - The condition check.
 * @param facts - The effective fact record.
 * @returns `'met'`, `'unmet'`, or `'unread'` when the fact is absent or type-incompatible.
 */
export function readCheckVerdict(
	check: CellCheck,
	facts: Readonly<Record<string, ScalarValue>>,
): CheckVerdict {
	if (!Object.hasOwn(facts, check.field)) return 'unread'
	const held = facts[check.field]
	if (held === undefined) return 'unread'
	if (typeof held === 'number' && !Number.isFinite(held)) return 'unread'
	if (typeof held === 'string' && (held.trim() === '' || held !== held.trim())) return 'unread'
	const values = Array.isArray(check.value) ? check.value : [check.value]
	const first = values[0]
	if (
		check.comparison === 'above' ||
		check.comparison === 'below' ||
		check.comparison === 'from' ||
		check.comparison === 'to' ||
		check.comparison === 'between'
	) {
		if (typeof held !== 'number' || typeof first !== 'number') return 'unread'
		return matchesCheckValue(check, held) ? 'met' : 'unmet'
	}
	if (check.comparison === 'equals' || check.comparison === 'not') {
		if (typeof held !== typeof first) return 'unread'
		return matchesCheckValue(check, held) ? 'met' : 'unmet'
	}
	if (values.includes(held)) return check.comparison === 'any' ? 'met' : 'unmet'
	if (values.some((value) => typeof value !== typeof held)) return 'unread'
	return check.comparison === 'any' ? 'unmet' : 'met'
}

/**
 * Evaluates all condition checks of one rule row under strong Kleene conjunction.
 *
 * @param row - The rule row to evaluate.
 * @param facts - The effective fact record.
 * @returns `'unmet'` when any check fails, `'unread'` when none fails and any is unread, or `'met'`.
 */
export function readRowVerdict(
	row: MatrixRow,
	facts: Readonly<Record<string, ScalarValue>>,
): CheckVerdict {
	const verdicts = row.checks.map((check) => readCheckVerdict(check, facts))
	if (verdicts.includes('unmet')) return 'unmet'
	return verdicts.includes('unread') ? 'unread' : 'met'
}

/**
 * Resolves one parsed matrix file against caller facts, prior outcomes, and active defaults.
 *
 * @param matrix - The parsed matrix file.
 * @param callerFacts - Facts supplied explicitly by the caller.
 * @param derivedFacts - Outcomes concluded by earlier files in the chain.
 * @param activeDefaults - Active defaults for facts supplied by neither caller nor prior files.
 * @param domains - The closed condition domains across all files.
 * @returns The file resolution: concluded, absent, unmatched, conflict, or caller contradiction.
 */
export function resolveMatrixFile(
	matrix: ParsedMatrix,
	callerFacts: Readonly<Record<string, ScalarValue>>,
	derivedFacts: Readonly<Record<string, ScalarValue>>,
	activeDefaults: Readonly<Record<string, ScalarValue>>,
	domains: ReadonlyMap<string, FactDomain>,
): FileResolution {
	const effectiveFacts: Readonly<Record<string, ScalarValue>> = {
		...activeDefaults,
		...derivedFacts,
		...callerFacts,
	}
	const classified = matrix.rows.map((row) => ({
		row,
		verdict: readRowVerdict(row, effectiveFacts),
	}))
	const matched = classified.filter((entry) => entry.verdict === 'met').map((entry) => entry.row)
	const open = classified.filter((entry) => entry.verdict === 'unread').map((entry) => entry.row)

	const rawOutcomes = matched.flatMap((row) =>
		row.outcomes.map((outcome) => ({
			name: outcome.key,
			value: outcome.value,
			row: row.id,
			why: row.why,
		})),
	)
	const conflict = rawOutcomes.reduce<OutcomeConflict | undefined>((found, entry) => {
		if (found !== undefined) return found
		const prior = rawOutcomes.find(
			(candidate) => candidate.name === entry.name && candidate.value !== entry.value,
		)
		return prior === undefined
			? undefined
			: {
					key: entry.name,
					firstRow: prior.row,
					firstValue: prior.value,
					secondRow: entry.row,
					secondValue: entry.value,
				}
	}, undefined)
	if (conflict !== undefined) {
		return { status: 'conflict', file: matrix.file, conflict }
	}

	const outcomes = rawOutcomes.filter(
		(entry, index) => rawOutcomes.findIndex((other) => other.name === entry.name) === index,
	)
	const contradiction = outcomes.find(
		(outcome) =>
			Object.hasOwn(callerFacts, outcome.name) && callerFacts[outcome.name] !== outcome.value,
	)
	if (contradiction !== undefined) {
		const callerValue = callerFacts[contradiction.name]
		if (callerValue !== undefined) {
			return {
				status: 'contradiction',
				file: matrix.file,
				name: contradiction.name,
				callerValue,
				outcomeValue: contradiction.value,
				row: contradiction.row,
			}
		}
	}

	const readDefaultNames = [...matched, ...open]
		.flatMap((row) => row.checks.map((check) => check.field))
		.filter((field) => Object.hasOwn(activeDefaults, field))
		.filter((field, index, list) => list.indexOf(field) === index)
	const assumed: Readonly<Record<string, ScalarValue>> = Object.fromEntries(
		readDefaultNames.flatMap((field) => {
			const value = activeDefaults[field]
			return value === undefined ? [] : [[field, value]]
		}),
	)

	const absentNames = open
		.flatMap((row) =>
			row.checks
				.filter(
					(check) =>
						readCheckVerdict(check, effectiveFacts) === 'unread' &&
						!Object.hasOwn(effectiveFacts, check.field),
				)
				.map((check) => check.field),
		)
		.filter((field, index, list) => list.indexOf(field) === index)
	const absent: readonly AbsentFact[] = absentNames.map((name) => {
		const domain = domains.get(name)
		return {
			name,
			values: domain === undefined ? [] : domain.numeric ? WHOLE_NUMBER_LABEL : domain.values,
			from: domain?.from ?? '',
		}
	})
	if (absent.length > 0) {
		return { status: 'absent', outcomes, absent, assumed }
	}
	if (matched.length === 0 || outcomes.length === 0) {
		return { status: 'unmatched', file: matrix.file }
	}
	return {
		status: 'concluded',
		outcomes,
		refused: outcomes.some((outcome) => outcome.value === 'refused'),
		assumed,
	}
}

/** Holds intermediate state while evaluating an ordered chain of matrix files. */
export interface ChainState {
	readonly stopped: boolean
	readonly result: ChainResolution
	readonly derived: Readonly<Record<string, ScalarValue>>
	readonly tableDefaults: Readonly<Record<string, ScalarValue>>
}

/**
 * Evaluates an ordered chain of matrix files, feeding concluded outcomes into later files.
 *
 * @param matrices - The parsed matrix files in chain order.
 * @param callerFacts - Validated facts supplied by the caller.
 * @param domains - Closed condition domains across all files.
 * @returns The combined chain resolution with its exit status.
 */
export function resolveMatrixChain(
	matrices: readonly ParsedMatrix[],
	callerFacts: Readonly<Record<string, ScalarValue>>,
	domains: ReadonlyMap<string, FactDomain>,
): ChainResolution {
	const initial: ChainState = {
		stopped: false,
		result: { exit: 0, outcomes: [], defaults: {}, absent: [] },
		derived: {},
		tableDefaults: {},
	}

	const settled = matrices.reduce<ChainState>((state, matrix): ChainState => {
		const current = state.result
		if (state.stopped || (current.exit !== 0 && current.exit !== 3)) return state
		const nextTableDefaults: Readonly<Record<string, ScalarValue>> = {
			...state.tableDefaults,
			...Object.fromEntries(matrix.defaults.map((entry) => [entry.column, entry.value])),
		}
		const activeDefaults: Readonly<Record<string, ScalarValue>> = Object.fromEntries(
			Object.entries(nextTableDefaults).filter(
				([key]) => !Object.hasOwn(callerFacts, key) && !Object.hasOwn(state.derived, key),
			),
		)
		const step = resolveMatrixFile(matrix, callerFacts, state.derived, activeDefaults, domains)
		if (step.status === 'unmatched') {
			return {
				...state,
				stopped: true,
				result: { exit: 1, error: `${step.file}: no row matches` },
			}
		}
		if (step.status === 'conflict') {
			const { key, firstRow, firstValue, secondRow, secondValue } = step.conflict
			return {
				...state,
				stopped: true,
				result: {
					exit: 1,
					error: `${step.file}: conflict on ${key}: ${firstRow} (${String(firstValue)}) and ${secondRow} (${String(secondValue)})`,
				},
			}
		}
		if (step.status === 'contradiction') {
			return {
				...state,
				stopped: true,
				result: {
					exit: 64,
					error: `${step.file}: fact ${step.name}=${String(step.callerValue)} differs from outcome ${step.name}=${String(step.outcomeValue)} (${step.row})`,
				},
			}
		}
		const crossConflict = step.outcomes.reduce<OutcomeConflict | undefined>((found, entry) => {
			if (found !== undefined) return found
			const prior = current.outcomes.find(
				(candidate) => candidate.name === entry.name && candidate.value !== entry.value,
			)
			return prior === undefined
				? undefined
				: {
						key: entry.name,
						firstRow: prior.row,
						firstValue: prior.value,
						secondRow: entry.row,
						secondValue: entry.value,
					}
		}, undefined)
		if (crossConflict !== undefined) {
			const { key, firstRow, firstValue, secondRow, secondValue } = crossConflict
			return {
				...state,
				stopped: true,
				result: {
					exit: 1,
					error: `${matrix.file}: conflict on ${key}: ${firstRow} (${String(firstValue)}) and ${secondRow} (${String(secondValue)})`,
				},
			}
		}
		const combinedOutcomes = [
			...current.outcomes,
			...step.outcomes.filter(
				(entry) => !current.outcomes.some((prior) => prior.name === entry.name),
			),
		]
		const combinedDefaults: Readonly<Record<string, ScalarValue>> = {
			...current.defaults,
			...step.assumed,
		}
		const nextDerived: Readonly<Record<string, ScalarValue>> = {
			...state.derived,
			...Object.fromEntries(step.outcomes.map((entry) => [entry.name, entry.value])),
		}
		if (step.status === 'absent') {
			return {
				stopped: true,
				derived: nextDerived,
				tableDefaults: nextTableDefaults,
				result: {
					exit: 3,
					outcomes: combinedOutcomes,
					defaults: combinedDefaults,
					absent: step.absent,
				},
			}
		}
		return {
			stopped: step.refused,
			derived: nextDerived,
			tableDefaults: nextTableDefaults,
			result: {
				exit: 0,
				outcomes: combinedOutcomes,
				defaults: combinedDefaults,
				absent: [],
			},
		}
	}, initial)
	return settled.result
}

/**
 * Formats one absent fact line with its closed set and `from` source text.
 *
 * @param fact - The absent fact entry.
 * @returns One single-line prompt naming the fact, closed set, and source.
 */
export function describeAbsentLine(fact: AbsentFact): string {
	const setText = typeof fact.values === 'string' ? fact.values : fact.values.map(String).join(', ')
	return `${fact.name}: ${setText} — ${fact.from}`
}

/**
 * Lists every Markdown ATX heading outside fenced code blocks in document order.
 *
 * @param content - The raw Markdown file content.
 * @returns Headings outside code fences with their level, trimmed text, and zero-based line index.
 */
export function extractHeadings(content: string): readonly MarkdownHeading[] {
	const lines = content.split(/\r\n|\n/u)
	const initial: HeadingScanState = { fence: undefined, headings: [] }
	const scanned = lines.reduce<HeadingScanState>((state, line, index) => {
		if (state.fence !== undefined) {
			return matchesFenceClose(line, state.fence) ? { ...state, fence: undefined } : state
		}
		const marker = extractFenceMarker(line)
		if (marker !== undefined) {
			return { ...state, fence: marker }
		}
		const match = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/u.exec(line)
		if (match?.[1] === undefined || match[2] === undefined) return state
		const text = match[2].replace(/[ \t]+#+$/u, '').trim()
		if (text === '') return state
		return {
			...state,
			headings: [...state.headings, { level: match[1].length, text, line: index }],
		}
	}, initial)
	return scanned.headings
}

/**
 * Extracts the verbatim body of one Markdown section up to the next heading of the same or a
 * higher level, dropping leading and trailing empty lines.
 *
 * @param content - The raw Markdown file content.
 * @param headings - Headings outside code fences returned by {@link extractHeadings}.
 * @param target - The heading whose section body to extract.
 * @returns The section body joined with `\n`, or `''` when the section holds no non-empty lines.
 */
export function extractSectionBody(
	content: string,
	headings: readonly MarkdownHeading[],
	target: MarkdownHeading,
): string {
	const lines = content.split(/\r\n|\n/u)
	const boundary = headings.find(
		(candidate) => candidate.line > target.line && candidate.level <= target.level,
	)
	const rawLines = lines.slice(target.line + 1, boundary?.line ?? lines.length)
	const first = rawLines.findIndex((line) => line.trim() !== '')
	if (first < 0) return ''
	const last = rawLines.findLastIndex((line) => line.trim() !== '')
	return rawLines.slice(first, last + 1).join('\n')
}

/**
 * Finds the catalog section and optional one-level delegate for a concluded outcome value.
 *
 * @param path - The matrix path printed in `recipe:` headers and diagnostics.
 * @param content - The raw Markdown file content.
 * @param value - The concluded value of the catalog column, or `undefined` when not concluded.
 * @returns Zero, one, or two sections, or an error when a non-refused value matches no catalog
 * heading.
 */
export function extractCatalogSections(
	path: string,
	content: string,
	value: ScalarValue | undefined,
): ParseResult<readonly RecipeSection[]> {
	const headings = extractHeadings(content)
	const catalogIndex = headings.findIndex(
		(heading) => heading.level === 2 && heading.text === 'The catalog',
	)
	if (catalogIndex < 0 || value === undefined || value === 'refused') {
		return { success: true, value: [] }
	}
	const afterCatalog = headings.slice(catalogIndex + 1)
	const nextTop = afterCatalog.findIndex((heading) => heading.level <= 2)
	const catalogScope = nextTop < 0 ? afterCatalog : afterCatalog.slice(0, nextTop)
	const levelThree = catalogScope.filter((heading) => heading.level === 3)
	const valueText = String(value)
	const primary = levelThree.find(
		(heading) => heading.text.toLowerCase() === valueText.toLowerCase(),
	)
	if (primary === undefined) {
		return {
			success: false,
			error: `${path}: The catalog holds no heading "${valueText}"`,
		}
	}
	const primaryBody = extractSectionBody(content, headings, primary)
	const primarySection: RecipeSection = { path, heading: primary.text, body: primaryBody }
	const hasFence = primaryBody.split('\n').some((line) => extractFenceMarker(line) !== undefined)
	if (hasFence) {
		return { success: true, value: [primarySection] }
	}
	const anchors = [...primaryBody.replace(/`[^`]*`/gu, '').matchAll(/\]\(#([^)\s]+)\)/gu)]
		.map((match) => match[1]?.toLowerCase())
		.filter((anchor): anchor is string => anchor !== undefined)
	const delegate = anchors
		.map((anchor) =>
			levelThree.find(
				(candidate) =>
					candidate.line !== primary.line &&
					candidate.text.toLowerCase().replaceAll(' ', '-') === anchor,
			),
		)
		.find((candidate): candidate is MarkdownHeading => candidate !== undefined)
	if (delegate === undefined) {
		return { success: true, value: [primarySection] }
	}
	return {
		success: true,
		value: [
			primarySection,
			{ path, heading: delegate.text, body: extractSectionBody(content, headings, delegate) },
		],
	}
}

/**
 * Parses every Markdown table whose header holds `Task`, `Take`, `Layer`, and `Open` cells.
 *
 * @param content - The raw Markdown content of a route file.
 * @returns Every route row across matching tables in document order.
 */
export function extractRouteRows(content: string): readonly RouteRow[] {
	return extractTables(content).flatMap((table) => {
		const taskIndex = table.header.indexOf('Task')
		const takeIndex = table.header.indexOf('Take')
		const layerIndex = table.header.indexOf('Layer')
		const openIndex = table.header.indexOf('Open')
		if (taskIndex < 0 || takeIndex < 0 || layerIndex < 0 || openIndex < 0) return []
		return table.rows.map((cells) => ({
			task: (cells[taskIndex] ?? '').trim(),
			take: (cells[takeIndex] ?? '').trim(),
			layer: normalizeToken(cells[layerIndex] ?? ''),
			open: (cells[openIndex] ?? '').trim(),
		}))
	})
}

/**
 * Splits a route table `Open` cell into ordered references with their file flag and headings.
 *
 * @param cell - The raw `Open` cell text.
 * @returns Parsed references in cell order.
 */
export function extractOpenReferences(cell: string): readonly OpenReference[] {
	return cell
		.split(';')
		.map((part) => part.trim())
		.filter((part) => part !== '')
		.flatMap((part) => {
			const marker = part.indexOf('§')
			if (marker < 0) return []
			const rawName = part.slice(0, marker).trim()
			const rawHeadings = part.slice(marker + 1).trim()
			if (rawName === '' || rawHeadings === '') return []
			const fileMatch = /^`([^`]+\.md)`$/u.exec(rawName)
			const file = fileMatch !== null
			const name = fileMatch?.[1] === undefined ? normalizeToken(rawName) : fileMatch[1].trim()
			const headings = rawHeadings
				.split(/,\s*§\s*/u)
				.map((heading) => heading.trim())
				.filter((heading) => heading !== '')
			return headings.length === 0 ? [] : [{ name, file, headings }]
		})
}

/**
 * Joins the directory of a matrix path to a sibling file name with `/` separators.
 *
 * @param matrixPath - The matrix path as passed on the command line.
 * @param fileName - The sibling file name.
 * @returns The sibling path with `/` separators.
 */
export function buildSiblingPath(matrixPath: string, fileName: string): string {
	const directory = posix.dirname(matrixPath.replaceAll('\\', '/'))
	if (directory === '.' || directory === '') return fileName
	return directory.endsWith('/') ? `${directory}${fileName}` : `${directory}/${fileName}`
}

/**
 * Renders the `take:`, `open:`, and `recipe:` lines appended to a concluded text report.
 *
 * @param block - The resolved route and recipe payload.
 * @returns Formatted lines in contract order, ready to append after `assumed:` lines.
 */
export function renderRecipeLines(block: RecipeBlock): readonly string[] {
	const takeLines = block.take !== undefined && block.take !== '' ? [`take: ${block.take}`] : []
	const openLines = block.opens.map((entry) => `open: ${entry.name} § ${entry.heading}`)
	const recipeLines = block.recipes.flatMap((section) =>
		section.body === ''
			? ['', `recipe: ${section.path} § ${section.heading}`]
			: ['', `recipe: ${section.path} § ${section.heading}`, section.body],
	)
	return [...takeLines, ...openLines, ...recipeLines]
}

/**
 * Reads an optional UTF-8 sibling file from disk, returning `undefined` when it does not exist.
 *
 * @param path - The sibling file path to read.
 * @returns The file text, `undefined` when absent (`ENOENT`), or an error on read failure.
 */
export function readOptionalFile(path: string): ParseResult<string | undefined> {
	try {
		return { success: true, value: readFileSync(path, 'utf8') }
	} catch (error) {
		if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
			return { success: true, value: undefined }
		}
		const message = error instanceof Error ? error.message : String(error)
		return { success: false, error: `cannot read ${JSON.stringify(path)}: ${message}` }
	}
}

/**
 * Loads one sibling Markdown document from cache or disk and lists its headings outside fences.
 *
 * @param path - The sibling path to load.
 * @param cache - Previously loaded sibling documents keyed by path.
 * @param readSibling - Reader for optional sibling files.
 * @returns The sibling document with its headings, or an error when absent or unreadable.
 */
export function loadSiblingDocument(
	path: string,
	cache: Readonly<Record<string, SiblingDocument>>,
	readSibling: (target: string) => ParseResult<string | undefined>,
): ParseResult<SiblingDocument> {
	const cached = Object.hasOwn(cache, path) ? cache[path] : undefined
	if (cached !== undefined) return { success: true, value: cached }
	const siblingRead = readSibling(path)
	if (!siblingRead.success) return siblingRead
	if (siblingRead.value === undefined) {
		return { success: false, error: `cannot read ${JSON.stringify(path)}: file not found` }
	}
	return {
		success: true,
		value: {
			content: siblingRead.value,
			headings: extractHeadings(siblingRead.value),
		},
	}
}

/**
 * Lists every space-separated word inside code spans in order, without duplicates.
 *
 * @param text - The cell text to scan for inline code spans.
 * @returns Unique non-empty words extracted from code spans in appearance order.
 */
export function extractCodeTokens(text: string): readonly string[] {
	const words = [...text.matchAll(/`([^`]+)`/gu)].flatMap((match) =>
		(match[1] ?? '')
			.trim()
			.split(/\s+/u)
			.filter((word) => word !== ''),
	)
	return words.filter((word, index) => words.indexOf(word) === index)
}

/**
 * Checks whether text holds a token as a whole name with no letter, digit, `_`, or `-` directly
 * before or after it.
 *
 * @param text - The text to inspect.
 * @param token - The token to locate.
 * @returns True if `token` stands as a whole name in `text`; false otherwise.
 */
export function matchesWholeToken(text: string, token: string): boolean {
	if (token === '') return false
	const escaped = token.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
	return new RegExp(`(?<![\\p{L}\\p{N}_-])${escaped}(?![\\p{L}\\p{N}_-])`, 'u').test(text)
}

/**
 * Extracts every Markdown table outside fences and every fenced code block from a section body
 * in document order, keeping source lines verbatim.
 *
 * @param body - The verbatim section body.
 * @returns Verbatim table and fence parts in document order.
 */
export function extractSectionParts(body: string): readonly SectionPart[] {
	const lines = body.split(/\r\n|\n/u)
	const initial: SectionScanState = {
		fence: undefined,
		skipLine: -1,
		table: undefined,
		parts: [],
	}
	const scanned = lines.reduce<SectionScanState>((state, line, index) => {
		if (state.fence !== undefined) {
			if (matchesFenceClose(line, state.fence.marker)) {
				const closed: SectionPart = {
					shape: 'fence',
					lines: [state.fence.openLine, ...state.fence.inner, line],
					inner: state.fence.inner,
				}
				return { ...state, fence: undefined, parts: [...state.parts, closed] }
			}
			return {
				...state,
				fence: { ...state.fence, inner: [...state.fence.inner, line] },
			}
		}
		const marker = extractFenceMarker(line)
		if (marker !== undefined) {
			const flushed: readonly SectionPart[] =
				state.table === undefined
					? state.parts
					: [
							...state.parts,
							{
								shape: 'table',
								header: state.table.header,
								separator: state.table.separator,
								rows: state.table.rows,
							},
						]
			return {
				fence: { marker, openLine: line, inner: [] },
				skipLine: -1,
				table: undefined,
				parts: flushed,
			}
		}
		if (index === state.skipLine) return { ...state, skipLine: -1 }
		if (state.table !== undefined) {
			if (line.trim() !== '' && matchesTableLine(line)) {
				return {
					...state,
					table: { ...state.table, rows: [...state.table.rows, line] },
				}
			}
			const flushed: readonly SectionPart[] = [
				...state.parts,
				{
					shape: 'table',
					header: state.table.header,
					separator: state.table.separator,
					rows: state.table.rows,
				},
			]
			return { fence: undefined, skipLine: -1, table: undefined, parts: flushed }
		}
		const nextLine = lines[index + 1]
		if (
			line.trim() !== '' &&
			matchesTableLine(line) &&
			nextLine !== undefined &&
			matchesTableLine(nextLine)
		) {
			const header = extractTableCells(line)
			const separator = extractTableCells(nextLine)
			if (matchesSeparator(separator, header.length)) {
				return {
					fence: undefined,
					skipLine: index + 1,
					table: { header: line, separator: nextLine, rows: [] },
					parts: state.parts,
				}
			}
		}
		return state
	}, initial)
	const withTable: readonly SectionPart[] =
		scanned.table === undefined
			? scanned.parts
			: [
					...scanned.parts,
					{
						shape: 'table',
						header: scanned.table.header,
						separator: scanned.table.separator,
						rows: scanned.table.rows,
					},
				]
	return scanned.fence === undefined
		? withTable
		: [
				...withTable,
				{
					shape: 'fence',
					lines: [scanned.fence.openLine, ...scanned.fence.inner],
					inner: scanned.fence.inner,
				},
			]
}

/**
 * Collects matched table rows and whole-token code fences from a section body in document order.
 *
 * @param body - The verbatim section body.
 * @param tokens - Space-separated words extracted from code spans of the route `Take` cell.
 * @returns The count of collected table rows and the rendered body when rows were collected.
 */
export function filterSectionByTokens(body: string, tokens: readonly string[]): SectionMatchResult {
	if (tokens.length === 0) return { rows: 0, body: '' }
	const tokenSet = new Set(tokens)
	const parts = extractSectionParts(body)
	const collected = parts.flatMap(
		(part): ReadonlyArray<{ readonly rows: number; readonly text: string }> => {
			if (part.shape === 'table') {
				const matchedRows = part.rows.filter((rowLine) => {
					const firstCell = extractTableCells(rowLine)[0] ?? ''
					return extractCodeTokens(firstCell).some((word) => tokenSet.has(word))
				})
				if (matchedRows.length === 0) return []
				return [
					{
						rows: matchedRows.length,
						text: [part.header, part.separator, ...matchedRows].join('\n'),
					},
				]
			}
			const fenceText = part.inner.join('\n')
			return tokens.some((token) => matchesWholeToken(fenceText, token))
				? [{ rows: 0, text: part.lines.join('\n') }]
				: []
		},
	)
	const rowCount = collected.reduce((sum, entry) => sum + entry.rows, 0)
	return {
		rows: rowCount,
		body: rowCount === 0 ? '' : collected.map((entry) => entry.text).join('\n\n'),
	}
}

/**
 * Resolves every listed heading of one file reference against a loaded sibling Markdown document.
 *
 * @param siblingPath - The display path printed in `recipe:` headers and diagnostics.
 * @param reference - The parsed file reference from the route `Open` cell.
 * @param siblingDoc - The loaded sibling document with its headings outside fences.
 * @param layer - The normalized `Layer` cell of the matched route row.
 * @param tokens - Space-separated words extracted from code spans of the route `Take` cell.
 * @returns Collected `open:` and `recipe:` entries in heading order, or an exit `1` error.
 */
export function resolveFileReference(
	siblingPath: string,
	reference: OpenReference,
	siblingDoc: SiblingDocument,
	layer: string,
	tokens: readonly string[],
): HeadingMatchState {
	const initial: HeadingMatchState = { exit: 0, opens: [], recipes: [] }
	return reference.headings.reduce<HeadingMatchState>((acc, headingName) => {
		if (acc.exit !== 0) return acc
		const found = siblingDoc.headings.filter((heading) => heading.text === headingName)
		const target = found[0]
		if (found.length !== 1 || target === undefined) {
			return {
				exit: 1,
				error: `${siblingPath}: ${String(found.length)} headings "${headingName}"`,
			}
		}
		const sectionBody = extractSectionBody(siblingDoc.content, siblingDoc.headings, target)
		if (layer === 'engine') {
			return {
				...acc,
				recipes: [...acc.recipes, { path: siblingPath, heading: target.text, body: sectionBody }],
			}
		}
		const matched = filterSectionByTokens(sectionBody, tokens)
		if (matched.rows > 0) {
			return {
				...acc,
				recipes: [...acc.recipes, { path: siblingPath, heading: target.text, body: matched.body }],
			}
		}
		if (layer === 'class' || layer === 'element') {
			return {
				...acc,
				recipes: [...acc.recipes, { path: siblingPath, heading: target.text, body: sectionBody }],
			}
		}
		return {
			...acc,
			opens: [...acc.opens, { name: reference.name, heading: headingName }],
		}
	}, initial)
}

/**
 * Resolves the `take:`, `open:`, and `recipe:` entries for a concluded text-mode chain.
 *
 * @param documents - The parsed matrix documents in chain order.
 * @param result - The concluded exit `0` resolution report.
 * @param readSibling - Reader for optional sibling files. Default: {@link readOptionalFile}.
 * @returns The resolved recipe block, or an exit `1` or `64` error diagnostic.
 */
export function resolveRecipes(
	documents: readonly MatrixDocument[],
	result: ResolvedReport,
	readSibling: (path: string) => ParseResult<string | undefined> = readOptionalFile,
): RecipeResolution {
	const taskOutcome = result.outcomes.find((outcome) => outcome.name === 'task')
	const taskDocument =
		taskOutcome === undefined
			? undefined
			: documents.find((document) =>
					document.matrix.rows.some(
						(row) =>
							row.id === taskOutcome.row &&
							row.outcomes.some(
								(outcome) => outcome.key === 'task' && outcome.value === taskOutcome.value,
							),
					),
				)
	const routePath =
		taskDocument === undefined ? undefined : buildSiblingPath(taskDocument.file, 'selection.md')
	const routeRead: ParseResult<string | undefined> =
		routePath === undefined ? { success: true, value: undefined } : readSibling(routePath)
	if (!routeRead.success) {
		return { exit: 64, error: routeRead.error }
	}
	if (taskOutcome === undefined || taskDocument === undefined || routeRead.value === undefined) {
		const initial: ParseResult<readonly RecipeSection[]> = { success: true, value: [] }
		const collected = documents.reduce<ParseResult<readonly RecipeSection[]>>((acc, document) => {
			if (!acc.success) return acc
			const catalogColumn = document.matrix.axes.find((axis) => axis.part === 'outcome')?.column
			const concluded =
				catalogColumn === undefined
					? undefined
					: result.outcomes.find((outcome) => outcome.name === catalogColumn)?.value
			const sections = extractCatalogSections(document.file, document.content, concluded)
			return sections.success
				? { success: true, value: [...acc.value, ...sections.value] }
				: sections
		}, initial)
		if (!collected.success) {
			return { exit: 1, error: collected.error }
		}
		return { exit: 0, block: { take: undefined, opens: [], recipes: collected.value } }
	}

	const taskValue = String(taskOutcome.value)
	const matchedRows = extractRouteRows(routeRead.value).filter((row) => row.task === taskValue)
	const routeRow = matchedRows[0]
	if (matchedRows.length !== 1 || routeRow === undefined) {
		return {
			exit: 1,
			error: `${routePath ?? 'selection.md'}: ${String(matchedRows.length)} rows for task "${taskValue}"`,
		}
	}

	const catalogs: readonly CatalogTitleEntry[] = documents.flatMap((document) => {
		const headings = extractHeadings(document.content)
		if (!headings.some((heading) => heading.level === 2 && heading.text === 'The catalog')) {
			return []
		}
		const title = headings.find((heading) => heading.level === 1)?.text
		return title === undefined ? [] : [{ document, title }]
	})

	const tokens = extractCodeTokens(routeRow.take)
	const initialRoute: RouteScanState = {
		exit: 0,
		opens: [],
		recipes: [],
		printed: [],
		siblings: {},
	}
	const settled = extractOpenReferences(routeRow.open).reduce<RouteScanState>(
		(state, reference) => {
			if (state.exit !== 0) return state
			if (reference.file) {
				const siblingPath = buildSiblingPath(taskDocument.file, reference.name)
				const loadedSibling = loadSiblingDocument(siblingPath, state.siblings, readSibling)
				if (!loadedSibling.success) {
					return { exit: 64, error: loadedSibling.error }
				}
				const siblingDoc = loadedSibling.value
				const nextSiblings: Readonly<Record<string, SiblingDocument>> = Object.hasOwn(
					state.siblings,
					siblingPath,
				)
					? state.siblings
					: { ...state.siblings, [siblingPath]: siblingDoc }
				const resolved = resolveFileReference(
					siblingPath,
					reference,
					siblingDoc,
					routeRow.layer,
					tokens,
				)
				if (resolved.exit !== 0) return resolved
				return {
					...state,
					opens: [...state.opens, ...resolved.opens],
					recipes: [...state.recipes, ...resolved.recipes],
					siblings: nextSiblings,
				}
			}
			const catalogEntry = catalogs.find((entry) => entry.title === reference.name)
			if (catalogEntry !== undefined) {
				if (state.printed.includes(catalogEntry.document)) return state
				const catalogColumn = catalogEntry.document.matrix.axes.find(
					(axis) => axis.part === 'outcome',
				)?.column
				const concluded =
					catalogColumn === undefined
						? undefined
						: result.outcomes.find((outcome) => outcome.name === catalogColumn)?.value
				const sections = extractCatalogSections(
					catalogEntry.document.file,
					catalogEntry.document.content,
					concluded,
				)
				if (!sections.success) {
					return { exit: 1, error: sections.error }
				}
				return {
					...state,
					recipes: [...state.recipes, ...sections.value],
					printed: [...state.printed, catalogEntry.document],
				}
			}
			return {
				...state,
				opens: [
					...state.opens,
					...reference.headings.map((heading) => ({ name: reference.name, heading })),
				],
			}
		},
		initialRoute,
	)
	if (settled.exit !== 0) return settled
	return {
		exit: 0,
		block: {
			take: routeRow.take,
			opens: settled.opens,
			recipes: settled.recipes,
		},
	}
}

/**
 * Renders plain terminal output for a concluded or absent-fact chain resolution.
 *
 * @param result - The exit `0` or exit `3` chain resolution.
 * @param recipe - Optional route and recipe entries appended after `assumed:` lines on exit `0`.
 * @returns The lines joined with `\n`.
 */
export function renderTextReport(result: ResolvedReport, recipe?: RecipeBlock): string {
	const assumedLines = Object.entries(result.defaults).map(
		([name, value]) => `assumed: ${name}=${String(value)}`,
	)
	if (result.exit === 3) {
		return [...result.absent.map(describeAbsentLine), ...assumedLines].join('\n')
	}
	const outcomeLines = result.outcomes.map(
		(outcome) => `${outcome.name}: ${String(outcome.value)} (${outcome.row})`,
	)
	const seenRows = result.outcomes.filter(
		(outcome, index) => result.outcomes.findIndex((other) => other.row === outcome.row) === index,
	)
	const whyLines = seenRows.flatMap((outcome) =>
		outcome.why === '' ? [] : [`why (${outcome.row}): ${outcome.why}`],
	)
	const extraLines = recipe === undefined ? [] : renderRecipeLines(recipe)
	return [...outcomeLines, ...whyLines, ...assumedLines, ...extraLines].join('\n')
}

/**
 * Renders single-line JSON output containing `outcomes`, `defaults`, and `absent`.
 *
 * @param result - The exit `0` or exit `3` chain resolution.
 * @returns The serialized JSON line.
 */
export function renderJSONReport(result: ResolvedReport): string {
	return JSON.stringify({
		outcomes: result.outcomes,
		defaults: result.defaults,
		absent: result.absent,
	})
}

/**
 * Parses CLI arguments in strict mode against `OPTIONS`.
 *
 * @param argv - The arguments after the script path.
 * @returns The parsed flag values and matrix paths, or an error message on failure.
 */
export function parseArguments(argv: readonly string[]): ParseResult<Arguments> {
	try {
		const { values, positionals } = parseArgs({
			args: [...argv],
			options: OPTIONS,
			strict: true,
			allowPositionals: true,
		})
		return { success: true, value: { values, positionals } }
	} catch (error) {
		return { success: false, error: error instanceof Error ? error.message : String(error) }
	}
}

/**
 * Reads one Markdown decision matrix file from disk, retaining both raw text and parsed structure.
 *
 * @param file - The file path to read.
 * @returns The loaded document, or an error naming the unreadable or malformed file.
 */
export function readMatrixDocument(file: string): ParseResult<MatrixDocument> {
	try {
		const content = readFileSync(file, 'utf8')
		const parsed = parseMatrixText(file, content)
		return parsed.success
			? { success: true, value: { file, content, matrix: parsed.value } }
			: parsed
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		return { success: false, error: `cannot read ${JSON.stringify(file)}: ${message}` }
	}
}

/**
 * Reads one Markdown decision matrix file from disk and parses it.
 *
 * @param file - The file path to read.
 * @returns The parsed matrix, or an error naming the unreadable or malformed file.
 */
export function readMatrixFile(file: string): ParseResult<ParsedMatrix> {
	const document = readMatrixDocument(file)
	return document.success ? { success: true, value: document.value.matrix } : document
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path. Default: `process.argv.slice(2)`.
 * @returns The exit code: `0` when concluded, `3` when facts are absent, `1` on no match,
 * outcome conflict, absent catalog heading, ambiguous route row, or ambiguous referenced heading,
 * or `64` on usage, file, or value refusal.
 */
export function main(argv: readonly string[] = process.argv.slice(2)): number {
	const parsed = parseArguments(argv)
	if (!parsed.success) {
		console.error(`resolve: ${parsed.error}; ${USAGE}`)
		return 64
	}
	const { values, positionals } = parsed.value
	if (positionals.length === 0) {
		console.error(`resolve: at least one matrix file is required; ${USAGE}`)
		return 64
	}
	const json = values.json === true
	const rawFacts = Array.isArray(values.fact)
		? values.fact.filter((entry): entry is string => typeof entry === 'string')
		: []

	const loaded = positionals.reduce<ParseResult<readonly MatrixDocument[]>>(
		(acc, file) => {
			if (!acc.success) return acc
			const read = readMatrixDocument(file)
			return read.success ? { success: true, value: [...acc.value, read.value] } : read
		},
		{ success: true, value: [] },
	)
	if (!loaded.success) {
		console.error(`resolve: ${loaded.error}`)
		return 64
	}
	const matrices = loaded.value.map((document) => document.matrix)

	const domains = collectDomains(matrices)
	if (!domains.success) {
		console.error(`resolve: ${domains.error}`)
		return 64
	}

	const facts = parseFacts(rawFacts, domains.value)
	if (!facts.success) {
		console.error(`resolve: ${facts.error}`)
		return 64
	}

	const result = resolveMatrixChain(matrices, facts.value, domains.value)
	if (result.exit === 1 || result.exit === 64) {
		console.error(`resolve: ${result.error}`)
		return result.exit
	}
	if (json || result.exit === 3) {
		console.log(json ? renderJSONReport(result) : renderTextReport(result))
		return result.exit
	}
	const recipes = resolveRecipes(loaded.value, result)
	if (recipes.exit !== 0) {
		console.error(`resolve: ${recipes.error}`)
		return recipes.exit
	}
	console.log(renderTextReport(result, recipes.block))
	return 0
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
