import type { ScratchInterface } from '@orkestrel/test/server'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSync } from 'vite'
import { describe, expect, it } from 'vitest'
import {
	appendMatrixConflict,
	buildMatrixSubjects,
	dropMatrixRow,
	executeScenarios,
	filterMatrixDistinct,
	filterMatrixRows,
	replaceMatrixOutcome,
	replaceMatrixWhy,
	resolveMatrix,
	scanMatrix,
	scanMatrixCases,
	scanMatrixIdle,
	scanMatrixSilent,
	scanMatrixSpoken,
	scanMatrixTransitions,
	scanMatrixUnlisted,
	traceMatrix,
} from '@orkestrel/test'
import { readMatrix } from '@orkestrel/test/server'
import { ARTIFACT_DRIFTS, LOOKUPS, OWNERSHIPS } from '@src/core'
import { WRITE_EXPECTATION_FORMS, WRITE_TRANSACTION_PHASES } from '@src/server'
import { BASELINES, GIT_QUERY_EVENTS, GIT_QUERY_PHASES } from '../src/bin/constants.js'
import {
	BASES,
	HISTORY_STATES,
	LANE_TICKET_STATES,
} from '../.agents/skills/orkestrel-parallel/scripts/lane.ts'
import { MODES } from '../.agents/skills/orkestrel-publish/scripts/swap.ts'
import { extractCatalogSections } from '../.agents/skills/enterprise-bootstrap/scripts/resolve.ts'
import {
	INPUTS_ANSWERS,
	INPUTS_NO_AUTOCOMPLETE_ANSWERS,
	INPUTS_PLACES,
	LANE_CLASSIFICATION_LANES,
	LANE_FOOTPRINTS,
	LANE_SEEDS,
	LISTS_HOLDS_VALUES,
	LISTS_MEMBERS,
	MATRIX_ROOT,
	MATRIX_SCOPES,
	MATERIALIZER_VERBS,
	MIRROR_OBSERVED_STATES,
	OVERLAYS_CONTENTS,
	OVERLAYS_LOSSES,
	PLACES_PLACE_VALUES,
	SIGNALS_ABOUT_VALUES,
	SIGNALS_TELLS_VALUES,
	SKILL_MATRIX_ROOT,
	SKILL_RESOLVE_SCRIPT,
	SWAP_LEDGER_STATES,
	SWAP_MANIFEST_STATES,
	SWAP_TARBALL_STATES,
	WAVE_ATTRIBUTIONS,
	WAVE_EVENTS,
	WAVE_STATES,
	WORKSPACE_ROOT,
	WRITE_PATH_OPERATIONS,
	WRITE_TRANSACTION_EVENTS,
	buildInputsSubjects,
	buildListsSubjects,
	buildOverlaysSubjects,
	buildPlacesSubjects,
	buildSignalsSubjects,
	buildWriteTransactionScenarios,
	createWriteTransactionScenarioBuilder,
	extractSkillCatalog,
	extractSkillDefaults,
	observeCliOverwriteCases,
	observeGitQueryCases,
	observeLaneClassificationCases,
	observeMaterializerCases,
	observeSkillsCases,
	observeWaveCases,
	observeWriteTransactionCases,
	runSkillScript,
	scanInputsCoverage,
	scanSkillCatalog,
	scanSkillDefaults,
	scanSkillScriptParity,
} from './setupServer.js'

describe('decision matrices under tests/fixtures/matrices', () => {
	it.for(MATRIX_SCOPES)(
		'parses %s with zero structural or inter-row conflict findings',
		(scope) => {
			const matrix = readMatrix(MATRIX_ROOT, scope)
			expect(matrix.rows.length).toBeGreaterThan(0)
			expect(scanMatrix(matrix)).toStrictEqual([])
		},
	)

	describe.each([
		{
			scope: 'inputs',
			file: 'inputs.md',
			outcome: 'control',
			defaulted: true,
			unlisted: [
				['answer', INPUTS_ANSWERS],
				['multiple', [true, false]],
				// `refused` is covered by `not free` cells and verified through `## Defaults` and `## Axes`.
				['unlisted', ['stated', 'free']],
				['fetched', [true, false]],
				['place', INPUTS_PLACES],
				['instant', [true, false]],
				['rough', [true, false]],
				['paired', [true, false]],
				['own', [true, false]],
				['fresh', [true, false]],
			] as const,
			buildSubjects: buildInputsSubjects,
			example: {
				facts: ['answer=choice', 'count=3', 'longest=6', 'multiple=false', 'own=false'],
				subject: {
					answer: 'choice',
					count: 3,
					longest: 6,
					multiple: false,
					unlisted: 'refused',
					fetched: false,
					place: 'form',
					own: false,
				},
				expected: {
					control: 'segmented',
					build: 'composed',
					group: 'named',
					type: 'radio',
					autocomplete: 'off',
				},
			},
			absent: {
				facts: ['answer=choice'],
				mention: 'count:',
			},
			fault: {
				row: 'inputs-25',
				conflictValue: 'radios',
				conflictId: 'inputs-999',
			},
		},
		{
			scope: 'overlays',
			file: 'overlays.md',
			outcome: 'surface',
			defaulted: true,
			unlisted: [
				['content', OVERLAYS_CONTENTS],
				['asked', [true, false]],
				['long', [true, false]],
				['local', [true, false]],
				['beside', [true, false]],
				['waits', [true, false]],
				['repeated', [true, false]],
				['loss', OVERLAYS_LOSSES],
			] as const,
			buildSubjects: buildOverlaysSubjects,
			example: {
				facts: ['content=form', 'asked=true', 'waits=true'],
				subject: {
					content: 'form',
					asked: true,
					long: false,
					beside: false,
					waits: true,
				},
				expected: { surface: 'modal' },
			},
			absent: {
				facts: ['content=form'],
				mention: 'asked:',
			},
			fault: {
				row: 'overlays-9',
				conflictValue: 'page',
				conflictId: 'overlays-999',
			},
		},
		{
			scope: 'signals',
			file: 'signals.md',
			outcome: 'signal',
			defaulted: true,
			unlisted: [
				['tells', SIGNALS_TELLS_VALUES],
				['about', SIGNALS_ABOUT_VALUES],
				['owed', [true, false]],
				['known', [true, false]],
				['vacant', [true, false]],
				['late', [true, false]],
			] as const,
			buildSubjects: buildSignalsSubjects,
			example: {
				facts: ['tells=result', 'about=one', 'owed=false'],
				subject: {
					tells: 'result',
					about: 'one',
					owed: false,
				},
				expected: { signal: 'line', announcement: 'status' },
			},
			absent: {
				facts: ['tells=result', 'owed=false'],
				mention: 'about:',
			},
			fault: {
				row: 'signals-2',
				conflictValue: 'toast',
				conflictId: 'signals-999',
			},
		},
		{
			scope: 'lists',
			file: 'lists.md',
			outcome: 'list',
			defaulted: true,
			unlisted: [
				['member', LISTS_MEMBERS],
				['holds', LISTS_HOLDS_VALUES],
				['asked', [true, false]],
				['compared', [true, false]],
			] as const,
			buildSubjects: buildListsSubjects,
			example: {
				facts: ['member=record', 'holds=values', 'compared=true'],
				subject: {
					member: 'record',
					depth: 0,
					holds: 'values',
					compared: true,
				},
				expected: { list: 'table' },
			},
			absent: {
				facts: ['member=record'],
				mention: 'holds:',
			},
			fault: {
				row: 'lists-7',
				conflictValue: 'group',
				conflictId: 'lists-999',
			},
		},
		{
			scope: 'places',
			file: 'places.md',
			outcome: 'way',
			defaulted: false,
			unlisted: [
				['place', PLACES_PLACE_VALUES],
				['address', [true, false]],
			] as const,
			buildSubjects: buildPlacesSubjects,
			example: {
				facts: ['place=page', 'count=12'],
				subject: {
					place: 'page',
					count: 12,
				},
				expected: { way: 'sidebar' },
			},
			absent: {
				facts: ['place=view', 'count=3'],
				mention: 'address:',
			},
			fault: {
				row: 'places-8',
				conflictValue: 'navbar',
				conflictId: 'places-999',
			},
		},
	])(
		'enterprise-bootstrap $file',
		({ scope, file, outcome, defaulted, unlisted, buildSubjects, example, absent, fault }) => {
			it('reads with zero structural, conflict, or unlisted findings', () => {
				const matrix = readMatrix(SKILL_MATRIX_ROOT, scope)
				expect(matrix.rows.length).toBeGreaterThan(0)
				expect(scanMatrix(matrix)).toStrictEqual([])
				expect(
					unlisted.flatMap(([column, values]) => scanMatrixUnlisted(matrix, column, values)),
				).toStrictEqual([])
			})

			it('concludes one outcome for every subject without conflict and fires every active row', () => {
				const matrix = readMatrix(SKILL_MATRIX_ROOT, scope)
				const subjects = buildSubjects()

				expect(scanMatrixSilent(matrix, subjects, outcome, 'today')).toStrictEqual([])
				expect(
					subjects.flatMap((subject) => traceMatrix(matrix, subject, 'ruled').conflicts),
				).toStrictEqual([])
				expect(scanMatrixIdle(matrix, subjects, 'today')).toStrictEqual([])
			})

			it('matches non-refused outcomes to catalog headings and validates defaults', () => {
				const matrix = readMatrix(SKILL_MATRIX_ROOT, scope)
				const markdown = readFileSync(join(SKILL_MATRIX_ROOT, file), 'utf8')
				const catalog = extractSkillCatalog(markdown)
				const defaults = extractSkillDefaults(markdown)

				expect(catalog.length).toBeGreaterThan(0)
				expect(defaults.length > 0).toBe(defaulted)
				expect(scanSkillCatalog(matrix, catalog, outcome)).toStrictEqual([])
				expect(scanSkillDefaults(matrix, defaults)).toStrictEqual([])
			})

			it('agrees between resolve.ts and resolveMatrix on every subject and in a child process', () => {
				const matrix = readMatrix(SKILL_MATRIX_ROOT, scope)
				const markdown = readFileSync(join(SKILL_MATRIX_ROOT, file), 'utf8')
				const subjects = buildSubjects()

				expect(scanSkillScriptParity(matrix, markdown, subjects, file)).toStrictEqual([])

				const child = runSkillScript(
					SKILL_RESOLVE_SCRIPT,
					[
						`.agents/skills/enterprise-bootstrap/references/${file}`,
						...example.facts.flatMap((fact) => ['--fact', fact]),
						'--json',
					],
					{ cwd: WORKSPACE_ROOT },
				)
				expect(child.status).toBe(0)
				expect(child.stderr).toBe('')
				const childOutcomes = Array.isArray(child.json?.outcomes)
					? Object.fromEntries(
							child.json.outcomes.flatMap((entry: unknown) =>
								typeof entry === 'object' &&
								entry !== null &&
								'name' in entry &&
								'value' in entry &&
								typeof entry.name === 'string'
									? [[entry.name, entry.value]]
									: [],
							),
						)
					: {}
				expect(childOutcomes).toStrictEqual(example.expected)
				expect(childOutcomes).toStrictEqual(resolveMatrix(matrix, example.subject, 'ruled'))
			})

			it('exits 3 from resolve.ts when a required fact with no default is absent', () => {
				const child = runSkillScript(
					SKILL_RESOLVE_SCRIPT,
					[
						`.agents/skills/enterprise-bootstrap/references/${file}`,
						...absent.facts.flatMap((fact) => ['--fact', fact]),
					],
					{ cwd: WORKSPACE_ROOT },
				)
				expect(child.status).toBe(3)
				expect(child.stderr).toBe('')
				expect(child.stdout).toContain(absent.mention)
			})

			it('prints one recipe section for the example outcome with its markup fence', () => {
				const markdown = readFileSync(join(SKILL_MATRIX_ROOT, file), 'utf8')
				const catalog = extractSkillCatalog(markdown)
				const path = `.agents/skills/enterprise-bootstrap/references/${file}`
				const child = runSkillScript(
					SKILL_RESOLVE_SCRIPT,
					[path, ...example.facts.flatMap((fact) => ['--fact', fact])],
					{ cwd: WORKSPACE_ROOT },
				)
				expect(child.status).toBe(0)
				expect(child.stderr).toBe('')
				const recipeLines = child.stdout.split('\n').filter((line) => line.startsWith('recipe: '))
				const expectedOutcome = String(
					Object.entries(example.expected).find(([key]) => key === outcome)?.[1] ?? '',
				)
				const catalogEntry = catalog.find((entry) => entry.outcome === expectedOutcome)
				expect(catalogEntry).toBeDefined()
				const headingLine = `recipe: ${path} § ${catalogEntry?.heading ?? ''}`
				expect(recipeLines).toStrictEqual([headingLine])
				const body = child.stdout.slice(
					child.stdout.indexOf(`${headingLine}\n`) + headingLine.length + 1,
				)
				expect(catalogEntry?.fence === undefined || body.includes(catalogEntry.fence.trim())).toBe(
					true,
				)
			})

			it('resolves every non-refused outcome to a catalog section with at most one delegate step', () => {
				const matrix = readMatrix(SKILL_MATRIX_ROOT, scope)
				const markdown = readFileSync(join(SKILL_MATRIX_ROOT, file), 'utf8')
				const path = `.agents/skills/enterprise-bootstrap/references/${file}`
				const outcomes = [
					...new Set(
						matrix.rows.flatMap((row) =>
							row.outcomes
								.filter((entry) => entry.key === outcome && entry.value !== 'refused')
								.map((entry) => String(entry.value)),
						),
					),
				]
				const resolved = outcomes.map((value) => ({
					value,
					result: extractCatalogSections(path, markdown, value),
				}))
				expect(resolved.every(({ result }) => result.success && result.value.length >= 1)).toBe(
					true,
				)
				const chainedDelegates = resolved.flatMap(({ value, result }) => {
					const delegate = result.success ? result.value[1] : undefined
					const second =
						delegate === undefined
							? undefined
							: extractCatalogSections(path, markdown, delegate.heading)
					return delegate !== undefined &&
						second !== undefined &&
						second.success &&
						second.value.length > 1
						? [`${value} -> ${delegate.heading} -> ${second.value[1]?.heading ?? ''}`]
						: []
				})
				expect(chainedDelegates).toStrictEqual([])
				const oneStepDelegates = resolved.flatMap(({ value, result }) =>
					result.success && result.value.length > 1
						? [`${value} -> ${result.value[1]?.heading ?? ''}`]
						: [],
				)
				expect(oneStepDelegates).toStrictEqual(
					scope === 'inputs' ? ['autocomplete -> Combobox'] : [],
				)
			})

			it('catches planted faults for a dropped row, a conflict, and an unnamed catalog heading', () => {
				const matrix = readMatrix(SKILL_MATRIX_ROOT, scope)
				const markdown = readFileSync(join(SKILL_MATRIX_ROOT, file), 'utf8')
				const subjects = buildSubjects()
				const catalog = extractSkillCatalog(markdown)

				expect(
					scanMatrixSilent(dropMatrixRow(matrix, fault.row), subjects, outcome, 'today').length,
				).toBeGreaterThan(0)
				expect(
					scanMatrix(
						appendMatrixConflict(matrix, fault.row, outcome, fault.conflictValue, fault.conflictId),
					).some((finding) => finding.rule === 'conflict'),
				).toBe(true)
				expect(
					scanSkillCatalog(
						matrix,
						[
							...catalog,
							{
								heading: 'Phantom',
								outcome: 'phantom',
								fence: undefined,
								types: [],
								delegate: undefined,
							},
						],
						outcome,
					).some((finding) => finding.includes('phantom')),
				).toBe(true)
			})
		},
	)

	it('proves inputs.md covers build, group, and autocomplete rules for every subject', () => {
		const matrix = readMatrix(SKILL_MATRIX_ROOT, 'inputs')
		const subjects = buildInputsSubjects()
		const nonRefused = subjects.filter(
			(subject) => resolveMatrix(matrix, subject, 'ruled').control !== 'refused',
		)
		const withAutocomplete = subjects.filter(
			(subject) =>
				typeof subject.answer === 'string' &&
				!INPUTS_NO_AUTOCOMPLETE_ANSWERS.some((value) => value === subject.answer),
		)

		expect(scanMatrixSilent(matrix, nonRefused, 'build', 'today')).toStrictEqual([])
		expect(scanMatrixSilent(matrix, nonRefused, 'group', 'today')).toStrictEqual([])
		expect(scanMatrixSilent(matrix, withAutocomplete, 'autocomplete', 'today')).toStrictEqual([])
		expect(scanInputsCoverage(matrix, subjects)).toStrictEqual([])
	}, 15_000)

	it('proves transaction.md transitions, form admissions, and live statechart scenarios', async () => {
		const matrix = readMatrix(MATRIX_ROOT, 'transaction')
		const lifecycle = filterMatrixRows(matrix, (row) => row.section === 'Lifecycle transitions')
		const admission = filterMatrixRows(
			matrix,
			(row) => row.section === 'Path expectation admissions',
		)

		expect(
			scanMatrixTransitions(lifecycle, {
				states: WRITE_TRANSACTION_PHASES,
				events: WRITE_TRANSACTION_EVENTS,
				initial: ['open'],
				terminal: ['committed', 'reverted', 'discarded'],
				guards: buildMatrixSubjects({ intact: [true, false] }),
			}),
		).toStrictEqual([])
		expect(scanMatrixUnlisted(lifecycle, 'from', WRITE_TRANSACTION_PHASES)).toStrictEqual([])
		expect(scanMatrixUnlisted(lifecycle, 'event', WRITE_TRANSACTION_EVENTS)).toStrictEqual([])
		expect(scanMatrixUnlisted(admission, 'form', WRITE_EXPECTATION_FORMS)).toStrictEqual([])
		expect(scanMatrixUnlisted(admission, 'operation', WRITE_PATH_OPERATIONS)).toStrictEqual([])

		const lifecycleSubjects = buildMatrixSubjects({
			from: WRITE_TRANSACTION_PHASES,
			event: WRITE_TRANSACTION_EVENTS,
			intact: [true, false],
		})
		expect(scanMatrixSilent(lifecycle, lifecycleSubjects, 'to', 'today')).toStrictEqual([])
		expect(scanMatrixSilent(lifecycle, lifecycleSubjects, 'outcome', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(lifecycle, lifecycleSubjects, 'today')).toStrictEqual([])

		const admissionSubjects = buildMatrixSubjects({
			form: WRITE_EXPECTATION_FORMS,
			operation: WRITE_PATH_OPERATIONS,
		})
		expect(scanMatrixSilent(admission, admissionSubjects, 'admission', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(admission, admissionSubjects, 'today')).toStrictEqual([])

		expect(
			scanMatrixSpoken(matrix, [
				[/\bcommitted\b/iu, ['from', 'intact']],
				[/\breverted\b/iu, ['from']],
				[/\bdiscarded\b/iu, ['from', 'event']],
			]),
		).toStrictEqual([])

		const observed = observeWriteTransactionCases()
		expect(
			scanMatrixCases(lifecycle, filterMatrixDistinct(observed.lifecycle), 'today'),
		).toStrictEqual([])
		expect(
			scanMatrixCases(admission, filterMatrixDistinct(observed.admission), 'today'),
		).toStrictEqual([])

		const cleanups: ScratchInterface[] = []
		try {
			await executeScenarios(
				buildWriteTransactionScenarios(),
				createWriteTransactionScenarioBuilder(cleanups),
			)
		} finally {
			for (const scratch of cleanups) scratch.destroy()
		}
	})

	it('proves query.md transitions and exit precedence against real GitQuery runs', async () => {
		const matrix = readMatrix(MATRIX_ROOT, 'query')
		const lifecycle = filterMatrixRows(matrix, (row) => row.section === 'Lifecycle transitions')
		const exitPrecedence = filterMatrixRows(matrix, (row) => row.section === 'Exit precedence')

		expect(
			scanMatrixTransitions(lifecycle, {
				states: GIT_QUERY_PHASES,
				events: GIT_QUERY_EVENTS,
				initial: ['idle'],
				terminal: ['completed', 'failed'],
				guards: buildMatrixSubjects({ healthy: [true, false] }),
			}),
		).toStrictEqual([])
		expect(scanMatrixUnlisted(lifecycle, 'from', GIT_QUERY_PHASES)).toStrictEqual([])
		expect(scanMatrixUnlisted(lifecycle, 'event', GIT_QUERY_EVENTS)).toStrictEqual([])

		const lifecycleSubjects = buildMatrixSubjects({
			from: GIT_QUERY_PHASES,
			event: GIT_QUERY_EVENTS,
			healthy: [true, false],
		})
		expect(scanMatrixSilent(lifecycle, lifecycleSubjects, 'to', 'today')).toStrictEqual([])
		expect(scanMatrixSilent(lifecycle, lifecycleSubjects, 'outcome', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(lifecycle, lifecycleSubjects, 'today')).toStrictEqual([])

		const exitSubjects = buildMatrixSubjects({
			aborted: [true, false],
			signaled: [true, false],
			code: [0, 1, 128],
			drained: [true, false],
			pending: [true, false],
		})
		expect(scanMatrixSilent(exitPrecedence, exitSubjects, 'verdict', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(exitPrecedence, exitSubjects, 'today')).toStrictEqual([])

		expect(
			scanMatrixSpoken(matrix, [
				[/\baborted controller signal\b/iu, ['aborted']],
				[/\bkilled by a signal\b/iu, ['signaled']],
				[/\bnonzero exit\b/iu, ['code', 'healthy']],
			]),
		).toStrictEqual([])

		const observed = await observeGitQueryCases()
		expect(
			scanMatrixCases(lifecycle, filterMatrixDistinct(observed.lifecycle), 'today'),
		).toStrictEqual([])
		expect(
			scanMatrixCases(exitPrecedence, filterMatrixDistinct(observed.exitPrecedence), 'today'),
		).toStrictEqual([])
	})

	it('proves materializer.md repair, mirror, and remove rules against real Materializer', () => {
		const matrix = readMatrix(MATRIX_ROOT, 'materializer')
		const repair = filterMatrixRows(matrix, (row) => row.section === 'Repair actions')
		const mirror = filterMatrixRows(matrix, (row) => row.section === 'Mirror actions')
		const remove = filterMatrixRows(matrix, (row) => row.section === 'Remove actions')

		expect(scanMatrixUnlisted(matrix, 'verb', MATERIALIZER_VERBS)).toStrictEqual([])
		expect(scanMatrixUnlisted(repair, 'ownership', OWNERSHIPS)).toStrictEqual([])
		expect(scanMatrixUnlisted(repair, 'drift', ARTIFACT_DRIFTS)).toStrictEqual([])
		expect(scanMatrixUnlisted(mirror, 'lookup', LOOKUPS)).toStrictEqual([])
		expect(scanMatrixUnlisted(mirror, 'observed', MIRROR_OBSERVED_STATES)).toStrictEqual([])
		expect(scanMatrixUnlisted(remove, 'drift', ARTIFACT_DRIFTS)).toStrictEqual([])

		const repairSubjects = buildMatrixSubjects({
			verb: ['repair'],
			ownership: OWNERSHIPS,
			drift: ARTIFACT_DRIFTS,
		})
		expect(scanMatrixSilent(repair, repairSubjects, 'action', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(repair, repairSubjects, 'today')).toStrictEqual([])

		const mirrorSubjects = buildMatrixSubjects({
			verb: ['mirror'],
			lookup: LOOKUPS,
			observed: MIRROR_OBSERVED_STATES,
			hosted: [true, false],
		})
		expect(scanMatrixSilent(mirror, mirrorSubjects, 'action', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(mirror, mirrorSubjects, 'today')).toStrictEqual([])

		const removeSubjects = buildMatrixSubjects({
			verb: ['remove'],
			drift: ARTIFACT_DRIFTS,
			tracked: [true, false],
			dirty: [true, false],
			waived: [true, false],
		})
		expect(scanMatrixSilent(remove, removeSubjects, 'action', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(remove, removeSubjects, 'today')).toStrictEqual([])
		expect(
			scanMatrixSpoken(matrix, [
				[/\b(?:aligned|foreign|stale|missing)\b/iu, ['drift', 'observed']],
				[/\b(?:content-owned|presence-owned|birth-owned)\b/iu, ['ownership']],
				[/\b(?:found|unfetched|upstream lookup)\b/iu, ['lookup']],
				[/\bhosted\b/iu, ['hosted']],
				[/\b(?:tracked|untracked)\b/iu, ['tracked']],
				[/\bdirty\b/iu, ['dirty']],
				[/\b(?:waiver|waived|unwaived)\b/iu, ['waived']],
			]),
		).toStrictEqual([])

		const observed = observeMaterializerCases()
		expect(observed.repair.length).toBeGreaterThan(0)
		expect(scanMatrixCases(repair, filterMatrixDistinct(observed.repair), 'today')).toStrictEqual(
			[],
		)
		expect(scanMatrixCases(mirror, filterMatrixDistinct(observed.mirror), 'today')).toStrictEqual(
			[],
		)
		expect(scanMatrixCases(remove, filterMatrixDistinct(observed.remove), 'today')).toStrictEqual(
			[],
		)
	}, 60_000)

	it('proves overwrite.md provenance and exit rules against real CLI overwrite runs', async () => {
		const matrix = readMatrix(MATRIX_ROOT, 'overwrite')
		expect(scanMatrixUnlisted(matrix, 'host', BASELINES)).toStrictEqual([])
		expect(scanMatrixUnlisted(matrix, 'versions', BASELINES)).toStrictEqual([])
		expect(scanMatrixUnlisted(matrix, 'guides', BASELINES)).toStrictEqual([])

		const subjects = buildMatrixSubjects({
			offline: [true, false],
			drifted: [true, false],
			host: BASELINES,
			versions: BASELINES,
			guides: BASELINES,
			cataloged: [true, false],
		})
		expect(scanMatrixSilent(matrix, subjects, 'exit', 'today')).toStrictEqual([])
		expect(scanMatrixSilent(matrix, subjects, 'note', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(matrix, subjects, 'today')).toStrictEqual([])
		expect(scanMatrixSpoken(matrix, [[/\boffline\b/iu, ['offline']]])).toStrictEqual([])

		const observed = await observeCliOverwriteCases()
		expect(observed.length).toBeGreaterThan(0)
		expect(scanMatrixCases(matrix, filterMatrixDistinct(observed), 'today')).toStrictEqual([])
	}, 60_000)

	it('proves wave.md step progression and record handling against real wave.ts functions', async () => {
		const matrix = readMatrix(MATRIX_ROOT, 'wave')
		expect(
			scanMatrixTransitions(matrix, {
				from: 'step',
				states: WAVE_STATES,
				events: WAVE_EVENTS,
				initial: ['pin'],
				terminal: ['done', 'halted'],
				guards: buildMatrixSubjects({
					offline: [true, false],
					attribution: WAVE_ATTRIBUTIONS,
				}),
			}),
		).toStrictEqual([])
		expect(scanMatrixUnlisted(matrix, 'step', WAVE_STATES)).toStrictEqual([])
		expect(scanMatrixUnlisted(matrix, 'event', WAVE_EVENTS)).toStrictEqual([])
		expect(scanMatrixUnlisted(matrix, 'attribution', WAVE_ATTRIBUTIONS)).toStrictEqual([])

		const subjects = buildMatrixSubjects({
			step: WAVE_STATES,
			event: WAVE_EVENTS,
			offline: [true, false],
			attribution: WAVE_ATTRIBUTIONS,
		})
		expect(scanMatrixSilent(matrix, subjects, 'outcome', 'today')).toStrictEqual([])
		expect(scanMatrixSilent(matrix, subjects, 'to', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(matrix, subjects, 'today')).toStrictEqual([])
		expect(
			scanMatrixSpoken(matrix, [
				[/\b(?:offline|online)\b/iu, ['offline']],
				[/\b(?:receipt|attributed|clean worktree)\b/iu, ['attribution']],
				[/\bfailed step\b/iu, ['event']],
			]),
		).toStrictEqual([])

		const observed = await observeWaveCases()
		expect(observed.length).toBeGreaterThan(0)
		expect(scanMatrixCases(matrix, filterMatrixDistinct(observed), 'today')).toStrictEqual([])
	}, 60_000)

	it('proves skills.md lane ticket states and swap mode exits against real skill scripts', async () => {
		const matrix = readMatrix(MATRIX_ROOT, 'skills')
		const lane = filterMatrixRows(matrix, (row) => row.section === 'Lane ticket states')
		const swap = filterMatrixRows(matrix, (row) => row.section === 'Swap modes')

		expect(scanMatrixUnlisted(swap, 'mode', MODES)).toStrictEqual([])
		expect(scanMatrixUnlisted(swap, 'ledger', SWAP_LEDGER_STATES)).toStrictEqual([])
		expect(scanMatrixUnlisted(swap, 'manifest', SWAP_MANIFEST_STATES)).toStrictEqual([])
		expect(scanMatrixUnlisted(swap, 'tarball', SWAP_TARBALL_STATES)).toStrictEqual([])

		const laneStatuses = lane.rows.flatMap((row) =>
			row.outcomes.filter((outcome) => outcome.key === 'status').map((outcome) => outcome.value),
		)
		expect(LANE_TICKET_STATES.filter((state) => !laneStatuses.includes(state))).toStrictEqual([])

		const laneSubjects = buildMatrixSubjects({
			staged: [true, false],
			ticketed: [true, false],
			alive: [true, false],
			readable: [true, false],
		})
		expect(scanMatrixSilent(lane, laneSubjects, 'status', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(lane, laneSubjects, 'today')).toStrictEqual([])

		const swapSubjects = buildMatrixSubjects({
			mode: MODES,
			ledger: SWAP_LEDGER_STATES,
			manifest: SWAP_MANIFEST_STATES,
			tarball: SWAP_TARBALL_STATES,
		})
		expect(scanMatrixSilent(swap, swapSubjects, 'exit', 'today')).toStrictEqual([])
		expect(scanMatrixIdle(swap, swapSubjects, 'today')).toStrictEqual([])
		expect(
			scanMatrixSpoken(matrix, [
				[/\bstage\b/iu, ['staged']],
				[/\bticket record\b/iu, ['staged', 'ticketed']],
				[/\b(?:readable|unreadable)\b/iu, ['readable']],
				[/\bqueue endpoint\b/iu, ['alive']],
				[/\bmanifest\b/iu, ['manifest']],
				[/\b(?:empty ledger|ledger fails|recorded pin)\b/iu, ['ledger']],
				[/\btarballs?\b/iu, ['tarball', 'manifest']],
			]),
		).toStrictEqual([])

		const observed = await observeSkillsCases()
		expect(observed.swap.length).toBeGreaterThan(0)
		expect(scanMatrixCases(lane, filterMatrixDistinct(observed.lane), 'today')).toStrictEqual([])
		expect(
			scanMatrixCases(
				filterMatrixRows(matrix, (row) => row.section === 'Lane classification'),
				filterMatrixDistinct(observed.classification),
				'today',
			),
		).toStrictEqual([])
		expect(scanMatrixCases(swap, filterMatrixDistinct(observed.swap), 'today')).toStrictEqual([])
	}, 60_000)

	it('proves skills.md lane classification against real classifyTicket calls, and catches planted faults', () => {
		const matrix = readMatrix(MATRIX_ROOT, 'skills')
		const classification = filterMatrixRows(matrix, (row) => row.section === 'Lane classification')
		expect(scanMatrix(classification)).toStrictEqual([])
		expect(scanMatrixUnlisted(classification, 'seed', LANE_SEEDS)).toStrictEqual([])
		expect(scanMatrixUnlisted(classification, 'keyState', HISTORY_STATES)).toStrictEqual([])
		const said = new Set(
			classification.rows.flatMap((row) =>
				row.outcomes.map((outcome) => `${outcome.key}=${String(outcome.value)}`),
			),
		)
		expect(BASES.filter((basis) => !said.has(`basis=${basis}`))).toStrictEqual([])
		expect(LANE_CLASSIFICATION_LANES.filter((lane) => !said.has(`lane=${lane}`))).toStrictEqual([])
		expect(
			LANE_FOOTPRINTS.filter((footprint) => !said.has(`footprint=${footprint}`)),
		).toStrictEqual([])

		const subjects = buildMatrixSubjects({
			solo: [true, false],
			edits: [true, false],
			seed: LANE_SEEDS,
			keyState: HISTORY_STATES,
			familyState: HISTORY_STATES,
		})
		for (const key of ['lane', 'basis', 'footprint']) {
			expect(scanMatrixSilent(classification, subjects, key, 'today')).toStrictEqual([])
		}
		expect(scanMatrixIdle(classification, subjects, 'today')).toStrictEqual([])
		expect(
			scanMatrixSpoken(classification, [
				[/\bsolo\b/iu, ['solo']],
				[/\b(?:mutation|edits source)\b/iu, ['edits']],
				[/\b(?:seed|unseeded)\b/iu, ['seed']],
				[/\bkey\b/iu, ['keyState']],
				[/\bfamily(?:'s)?\b/iu, ['familyState']],
			]),
		).toStrictEqual([])

		const observed = filterMatrixDistinct(observeLaneClassificationCases())
		expect(observed.length).toBe(subjects.length)
		expect(scanMatrixCases(classification, observed, 'today')).toStrictEqual([])

		// The planted controls: each scanner reports the fault the same matrix and cases carry.
		expect(
			scanMatrixSilent(dropMatrixRow(classification, 'skills-27'), subjects, 'basis', 'today')
				.length,
		).toBeGreaterThan(0)
		expect(
			scanMatrixCases(
				replaceMatrixOutcome(classification, 'skills-26', 'basis', 'threshold'),
				observed,
				'today',
			).some((finding) => finding.rule === 'outcome'),
		).toBe(true)
		expect(
			scanMatrixSpoken(
				replaceMatrixWhy(classification, 'skills-21', 'A family proves nothing here.'),
				[[/\bfamily\b/iu, ['familyState']]],
			).length,
		).toBeGreaterThan(0)
		expect(
			scanMatrixUnlisted(classification, 'seed', [...LANE_SEEDS, 'phantom']).map(
				(finding) => finding.id,
			),
		).toContain('phantom')
	})

	it('catches planted matrix faults across dropped rows, conflicts, mismatches, spoken drift, unreachable states, and unlisted values', () => {
		const transactionMatrix = readMatrix(MATRIX_ROOT, 'transaction')
		const lifecycle = filterMatrixRows(
			transactionMatrix,
			(row) => row.section === 'Lifecycle transitions',
		)
		const dropped = dropMatrixRow(lifecycle, 'transaction-4')
		expect(
			scanMatrixTransitions(dropped, {
				states: WRITE_TRANSACTION_PHASES,
				events: WRITE_TRANSACTION_EVENTS,
				initial: ['open'],
				terminal: ['committed', 'reverted', 'discarded'],
				guards: buildMatrixSubjects({ intact: [true, false] }),
			}).length,
		).toBeGreaterThan(0)

		const conflicted = appendMatrixConflict(
			lifecycle,
			'transaction-2',
			'to',
			'discarded',
			'transaction-999',
		)
		expect(scanMatrix(conflicted).some((finding) => finding.rule === 'conflict')).toBe(true)

		const observed = observeWriteTransactionCases()
		const mismatched = replaceMatrixOutcome(lifecycle, 'transaction-2', 'to', 'discarded')
		expect(
			scanMatrixCases(mismatched, observed.lifecycle, 'today').some(
				(finding) => finding.rule === 'outcome',
			),
		).toBe(true)

		const brokenWhy = replaceMatrixWhy(
			readMatrix(MATRIX_ROOT, 'overwrite'),
			'overwrite-2',
			'Online overwrite fell back to distributed guides.',
		)
		expect(scanMatrixSpoken(brokenWhy, [[/\bguides\b/iu, ['guides']]]).length).toBeGreaterThan(0)

		expect(
			scanMatrixTransitions(lifecycle, {
				states: [...WRITE_TRANSACTION_PHASES, 'phantom'],
				events: WRITE_TRANSACTION_EVENTS,
				initial: ['open'],
				terminal: ['committed', 'reverted', 'discarded'],
				guards: buildMatrixSubjects({ intact: [true, false] }),
			}).some((finding) => finding.detail.includes('unreachable')),
		).toBe(true)

		expect(
			scanMatrixTransitions(lifecycle, {
				states: WRITE_TRANSACTION_PHASES,
				events: WRITE_TRANSACTION_EVENTS,
				initial: ['open'],
				terminal: ['committed', 'reverted'],
				guards: buildMatrixSubjects({ intact: [true, false] }),
			}).some((finding) => finding.detail.includes('no outgoing exit')),
		).toBe(true)

		expect(
			scanMatrixUnlisted(lifecycle, 'from', [...WRITE_TRANSACTION_PHASES, 'phantom']).map(
				(finding) => finding.id,
			),
		).toContain('phantom')
	})
})

describe('the always-loaded orchestration canon', () => {
	// Cross-references cite these sections by heading, so the root page keeps each one in order.
	it('keeps every level-two heading of .agents/orchestration.md in order', () => {
		const headings = readFileSync(join(WORKSPACE_ROOT, '.agents', 'orchestration.md'), 'utf8')
			.split(/\r\n|\n/u)
			.filter((line) => line.startsWith('## '))
			.map((line) => line.slice(3).trim())
		expect(headings).toEqual([
			'Authority',
			'Engines',
			'Roles',
			'Routing',
			'Sessions and consultation',
			'Memory',
			'Pace',
			'Hold the plan',
			'Depth, breadth, and machinery',
			'Size gate',
			'Campaign',
			'Parallelism',
			'Permission floor',
			'tmp layout',
			'.orkestrel layout',
			'Dispatch',
			'Deviation protocol',
			'Benches',
			'Cleanup',
			'Cache',
			'Acceptance',
		])
	})

	// A harness loads these files whole, so each byte is a cost every session pays.
	it('holds each canon page within 24,000 bytes and .agents/orchestration.md under 20,000 bytes', () => {
		const pages = readdirSync(join(WORKSPACE_ROOT, '.agents', 'orchestration'))
			.filter((name) => name.endsWith('.md'))
			.sort()
		expect(pages).toEqual(['engines.md', 'plan.md', 'rounds.md', 'sessions.md', 'workspace.md'])
		const sizes = [
			'AGENTS.md',
			'.gemini/GEMINI.md',
			'.agents/orchestration.md',
			...pages.map((name) => `.agents/orchestration/${name}`),
		].map((path) => ({
			path,
			bytes: Buffer.byteLength(readFileSync(join(WORKSPACE_ROOT, path), 'utf8'), 'utf8'),
		}))
		expect(sizes.filter((size) => size.bytes > 24_000)).toEqual([])
		const root = sizes.find((size) => size.path === '.agents/orchestration.md')
		expect(root?.bytes).toBeLessThan(20_000)
	})
})

describe('shared skill-script helpers', () => {
	it.for([
		{
			symbol: 'readBoardAlerts',
			canonical: '.agents/skills/orkestrel-parallel/scripts/lane.ts',
			copies: [
				'.agents/skills/orkestrel-dispatch/scripts/brief.ts',
				'.agents/skills/orkestrel-dispatch/scripts/launch.ts',
				'.agents/skills/orkestrel-dispatch/scripts/receipt.ts',
			],
		},
		{
			symbol: 'resolveCommand',
			canonical: '.agents/skills/orkestrel-parallel/scripts/lane.ts',
			copies: ['.agents/skills/orkestrel-dispatch/scripts/launch.ts'],
		},
		{
			symbol: 'buildEnvironment',
			canonical: '.agents/skills/orkestrel-parallel/scripts/lane.ts',
			copies: ['.agents/skills/orkestrel-dispatch/scripts/launch.ts'],
		},
		{
			symbol: 'extractDeferralRows',
			canonical: '.agents/skills/orkestrel-dispatch/scripts/deferral.ts',
			copies: ['.agents/skills/orkestrel-dispatch/scripts/brief.ts'],
		},
		{
			symbol: 'scanDeferralProblems',
			canonical: '.agents/skills/orkestrel-dispatch/scripts/deferral.ts',
			copies: ['.agents/skills/orkestrel-dispatch/scripts/brief.ts'],
		},
		...['BOARD_PRIORITIES', 'BOARD_CATEGORIES'].map((symbol) => ({
			symbol,
			canonical: '.agents/skills/orkestrel-parallel/scripts/lane.ts',
			copies: [
				'.agents/skills/orkestrel-parallel/scripts/board.ts',
				'.agents/skills/orkestrel-dispatch/scripts/brief.ts',
				'.agents/skills/orkestrel-dispatch/scripts/launch.ts',
				'.agents/skills/orkestrel-dispatch/scripts/receipt.ts',
			],
		})),
	])(
		'keeps $symbol byte-identical across its skill-script copies',
		({ symbol, canonical, copies }) => {
			const sources = [canonical, ...copies].map((path) => {
				const text = readFileSync(join(WORKSPACE_ROOT, path), 'utf8').replaceAll('\r\n', '\n')
				const parsed = parseSync(path, text)
				const declaration = parsed.program.body.find(
					(statement) =>
						statement.type === 'ExportNamedDeclaration' &&
						((statement.declaration?.type === 'FunctionDeclaration' &&
							statement.declaration.id?.name === symbol) ||
							(statement.declaration?.type === 'VariableDeclaration' &&
								statement.declaration.declarations.some(
									(declarator) =>
										declarator.id.type === 'Identifier' && declarator.id.name === symbol,
								))),
				)
				if (declaration === undefined) {
					throw new Error(`Missing exported declaration ${symbol} in ${path}`)
				}
				return {
					path,
					errors: parsed.errors,
					source: text.slice(declaration.start, declaration.end),
				}
			})
			const [reference, ...peers] = sources
			if (reference === undefined) throw new Error(`Missing canonical source for ${symbol}`)
			expect(sources.map(({ errors }) => errors)).toEqual(sources.map(() => []))
			expect(reference.source.length).toBeGreaterThan(0)
			expect(peers.map(({ path, source }) => ({ path, source }))).toEqual(
				peers.map(({ path }) => ({ path, source: reference.source })),
			)
		},
	)
})
