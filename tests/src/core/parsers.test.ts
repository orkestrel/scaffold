import { describe, expect, it } from 'vitest'
import {
	isExtension,
	parseExtension,
	parseBlueprint,
	parseCompilerOptions,
	parseArtifactGroups,
	parseSnapshot,
} from '@src/core'
import { buildBlueprint, buildHostileCases, buildParserCases, buildSnapshot } from '../../setup.js'

describe('parseExtension', () => {
	it('parses surface selections and preserves guard-valid records', () => {
		const browser = parseExtension('browser:vue')
		const sheet = parseExtension('styles:print')
		expect(browser).toStrictEqual({ surface: 'browser', name: 'vue', axes: [] })
		expect(sheet).toStrictEqual({ surface: 'styles', name: 'print' })
		expect(isExtension(browser)).toBe(true)
		expect(isExtension(sheet)).toBe(true)
		expect(parseExtension(browser)).toBe(browser)
		expect(parseExtension(sheet)).toBe(sheet)
	})

	it('refuses malformed, reserved, and unsupported selections', () => {
		expect(parseExtension('themes:print')).toBeUndefined()
		expect(parseExtension('server:vue')).toBeUndefined()
		expect(parseExtension('browser:react')).toBeUndefined()
		expect(parseExtension('styles:core')).toBeUndefined()
		expect(parseExtension('styles:')).toBeUndefined()
		expect(parseExtension('styles:print:extra')).toBeUndefined()
		expect(parseExtension('styles:print,styles:print')).toBeUndefined()
		for (const hostile of buildHostileCases()) expect(parseExtension(hostile.value)).toBeUndefined()
	})
})

describe('parsers parser soundness', () => {
	describe.for(buildParserCases())('$name', (parserCase) => {
		it('returns the identical reference for every value its guard accepts', () => {
			expect(parserCase.accepted.length).toBeGreaterThan(0)
			for (const value of parserCase.accepted) {
				expect(parserCase.guard(value)).toBe(true)
				expect(parserCase.parse(value)).toBe(value)
			}
		})

		it('refuses every value its guard rejects', () => {
			expect(parserCase.refused.length).toBeGreaterThan(0)
			for (const value of parserCase.refused) {
				expect(parserCase.guard(value)).toBe(false)
				expect(parserCase.parse(value)).toBeUndefined()
			}
		})

		it('answers every hostile value with undefined and never throws', () => {
			for (const hostile of buildHostileCases()) {
				expect(() => parserCase.parse(hostile.value)).not.toThrow()
				expect(parserCase.parse(hostile.value)).toBeUndefined()
			}
		})

		it('produces nothing its guard would reject', () => {
			const pool: readonly unknown[] = [
				...parserCase.accepted,
				...parserCase.refused,
				...buildHostileCases().map((hostile) => hostile.value),
			]
			// The violations are the values whose parse is defined and either fails the guard or is not
			// the value itself; one assertion reads every value in the pool.
			expect(
				pool.filter((value) => {
					const parsed = parserCase.parse(value)
					return parsed !== undefined && (!parserCase.guard(parsed) || !Object.is(parsed, value))
				}),
			).toEqual([])
		})
	})
})

describe('parseArtifactGroups', () => {
	it('preserves the caller order and repetition it was given', () => {
		const requested: readonly string[] = ['tests', 'manifest', 'tests']
		expect(parseArtifactGroups(requested)).toStrictEqual(['tests', 'manifest', 'tests'])
	})

	it('refuses a selection carrying an unknown group', () => {
		const requested: readonly string[] = ['manifest', 'readme']
		expect(parseArtifactGroups(requested)).toBeUndefined()
	})
})

describe('parseBlueprint absent input', () => {
	it('reads absence as a refusal rather than as defaults', () => {
		expect(parseBlueprint(undefined)).toBeUndefined()
		expect(parseArtifactGroups(undefined)).toBeUndefined()
		expect(parseSnapshot(undefined)).toBeUndefined()
		expect(parseCompilerOptions(undefined)).toBeUndefined()
	})
})

describe('parseBlueprint field-level refusals', () => {
	it('refuses a blueprint whose one field under test is off contract', () => {
		const emptyName = buildBlueprint({ name: '' })
		const wrongEnvironment: Record<string, unknown> = { ...buildBlueprint(), src: ['worker'] }
		const wrongOverride: Record<string, unknown> = {
			...buildBlueprint(),
			overrides: [{ path: '../secrets', content: 'x' }],
		}
		expect(parseBlueprint(emptyName)).toBeUndefined()
		expect(parseBlueprint(wrongEnvironment)).toBeUndefined()
		expect(parseBlueprint(wrongOverride)).toBeUndefined()
		expect(parseBlueprint(buildBlueprint())).toStrictEqual(buildBlueprint())
	})

	it('refuses a snapshot whose one entry under test is off contract', () => {
		const snapshot = buildSnapshot()
		const stray: Record<string, unknown> = { ...snapshot, '../secrets': '68690a' }
		const text: Record<string, unknown> = { ...snapshot, 'README.md': 'hi' }
		expect(parseSnapshot(snapshot)).toBe(snapshot)
		expect(parseSnapshot(stray)).toBeUndefined()
		expect(parseSnapshot(text)).toBeUndefined()
	})
})
