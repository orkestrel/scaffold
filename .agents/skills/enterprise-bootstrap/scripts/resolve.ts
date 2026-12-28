// Resolve facts against one or more Markdown decision matrices in order.
// Run from the checkout root:
//   node .agents/skills/enterprise-bootstrap/scripts/resolve.ts MATRIX [MATRIX...] [--fact NAME=VALUE ...] [--json]
// Exit: 0 when every file concludes with no absent facts or a refused outcome ends the chain;
// 3 when an open row has absent facts; 1 when no row matches or two rows conflict; 64 on usage,
// malformed file, unreadable file, or refused value.
import type { ParseArgsOptionsConfig } from 'node:util'
import { readFileSync, realpathSync } from 'node:fs'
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
		const rest = text.slice(4).trim()
		if (rest.includes('|')) {
			const values = parseList(rest)
			return values === undefined ? undefined : { field, comparison: 'none', value: values }
		}
		const value = parseScalar(rest)
		return value === undefined ? undefined : { field, comparison: 'not', value }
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
 * Renders plain terminal output for a concluded or absent-fact chain resolution.
 *
 * @param result - The exit `0` or exit `3` chain resolution.
 * @returns The lines joined with `\n`.
 */
export function renderTextReport(result: ResolvedReport): string {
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
	return [...outcomeLines, ...whyLines, ...assumedLines].join('\n')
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
 * Reads one Markdown decision matrix file from disk and parses it.
 *
 * @param file - The file path to read.
 * @returns The parsed matrix, or an error naming the unreadable or malformed file.
 */
export function readMatrixFile(file: string): ParseResult<ParsedMatrix> {
	try {
		const content = readFileSync(file, 'utf8')
		return parseMatrixText(file, content)
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		return { success: false, error: `cannot read ${JSON.stringify(file)}: ${message}` }
	}
}

/**
 * Runs the script on its arguments.
 *
 * @param argv - The arguments after the script path. Default: `process.argv.slice(2)`.
 * @returns The exit code: `0` when concluded, `3` when facts are absent, `1` on no match or
 * outcome conflict, or `64` on usage, file, or value refusal.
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

	const loaded = positionals.reduce<ParseResult<readonly ParsedMatrix[]>>(
		(acc, file) => {
			if (!acc.success) return acc
			const read = readMatrixFile(file)
			return read.success ? { success: true, value: [...acc.value, read.value] } : read
		},
		{ success: true, value: [] },
	)
	if (!loaded.success) {
		console.error(`resolve: ${loaded.error}`)
		return 64
	}

	const domains = collectDomains(loaded.value)
	if (!domains.success) {
		console.error(`resolve: ${domains.error}`)
		return 64
	}

	const facts = parseFacts(rawFacts, domains.value)
	if (!facts.success) {
		console.error(`resolve: ${facts.error}`)
		return 64
	}

	const result = resolveMatrixChain(loaded.value, facts.value, domains.value)
	if (result.exit === 1 || result.exit === 64) {
		console.error(`resolve: ${result.error}`)
		return result.exit
	}
	console.log(json ? renderJSONReport(result) : renderTextReport(result))
	return result.exit
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
	process.exitCode = main(process.argv.slice(2))
}
