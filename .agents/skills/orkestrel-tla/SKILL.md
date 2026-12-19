---
name: orkestrel-tla
description: Model multi-actor asynchronous protocols as bounded const-state TLA-ts specifications under tests/fixtures/tla/ and model-check every interleaving with @orkestrel/test's scanTLASource, scanTLACitations, and scanTLA against the opt-in tla engine, pairing each invariant with a planted negative control. Use when abort, teardown, or a second caller can interleave between a check and its effect across a suspension point (await, generator leases, worker or MessagePort calls, FIFO queues, retry journals, locks, or Atomics), rather than for synchronous decision tables or single-step transition catalogs, which orkestrel-matrix owns.
---

# Model async interleavings as TLA-ts specifications

Model each multi-actor protocol as one bounded specification at `tests/fixtures/tla/<scope>.tla.ts`, check every interleaving, invariant, and planted control in `tests/tree.test.ts`, and repair each reproduced race in real code.

## Read

Load `AGENTS.md` § Authority and loading files, then:

1. `.claude/rules/tests.md` § Cross-cutting proofs for `TLA_CASES`, `tests/tree.test.ts`, and `tla` rules.
2. `.claude/rules/typescript.md` § Bindings (**Call slots**) for the repair shapes § Remediate defects applies.
3. `guides/test.md` § Surface for the following fence, and § Check TLA-ts state models.

```ts
import type {
	TLACase,
	TLACitationSet,
	TLAConfig,
	TLAControl,
	TLAEngineInterface,
	TLAFinding,
	TLAResult,
	TLARule,
	TLASource,
	TLASpec,
	TLATier,
} from '@orkestrel/test'
import {
	describeTLAFinding,
	extractTLACitations,
	renderTLAFindings,
	scanTLASource,
	TLA_DEFAULT_HEAP,
	TLA_DEFAULT_STORED,
	TLA_MUTATOR_METHODS,
	TLA_RULES,
	TLA_UNBOUNDED_TYPES,
} from '@orkestrel/test'
import { listTLASpecs, readTLASpec, scanTLA, scanTLACitations } from '@orkestrel/test/server'
```

## When to use

- **Use** when abort, teardown, or a second caller can interleave between a check and its effect across `await`, generator leases, worker or `MessagePort` calls, FIFO queues, retry journals, locks, or `Atomics`.
- **Refuse** synchronous decision tables and single-step transition catalogs (`.agents/skills/orkestrel-matrix/SKILL.md` owns both), pure data transforms, and UI-only rendering.
- **Rule `matrix-only`:** When a package has no suspension-point race, record a `matrix-only` ruling in the unit report and add neither a `tla` dependency nor `tests/fixtures/tla/`.
- **Dependency:** Add exact `"tla": "0.0.22"` to `devDependencies` only on explicit user request when the first spec lands; refuse `dependencies`, `peerDependencies`, `BASE_DEV_DEPENDENCIES`, `@orkestrel/scaffold`, and `^`/`~` ranges.
- **Project:** Keep the gate in the `tree` project; open a design question before adding a Vitest project or editing `vite.config.ts`.

## Author const-state models

- **Path:** One protocol per flat file; `<scope>` (`[a-z][A-Za-z0-9]*`) equals `TLACase.name`.
- **Header:** Open with one contiguous comment block: `// Traces: src/<path>:<start>-<end>` per modeled site, then optional `// Contract boundary: <path>:<line>`.
- **Citations:** `extractTLACitations` returns a `TLACitationSet` of `src/`, `app/`, `tests/`, or `studies/` paths only; a blank or code line after the first label ends the block.
- **State:** Declare `const state: <Scope>State = { ... }` and mutate its fields; write zero `let`.
- **Hermetic source:** Write `import type` only; refuse a value `import`, `import()`, `require()`, `as`, and a nested function.
- **Exports:** Declare every action and invariant check as a top-level `export function`, at least two per file; actions return `void`, checks take no parameter and return `boolean`.
- **Bounds:** Type every action parameter as an inline finite literal union; `TLA_UNBOUNDED_TYPES` lists the refused open types, and `scanTLASource` resolves no alias, so never alias one.
- **Fields:** Read and write every `state.<field>`; `TLA_MUTATOR_METHODS` lists the method calls `scanTLASource` counts as a write.
- **Deadlock:** Set `TLACase.deadlock` explicitly: `true` with a bounded reset action when every reachable state must enable an action, `false` when a terminal state is the contract.
- **Size:** Model one race per file with the fewest actors and values that reach it, and set `TLACase.states` close to the clean `TLAResult.distinct` so growth trips `budget`.
- **Ceilings:** Leave `TLACase.stored` and `TLACase.heap` unset to inherit `TLA_DEFAULT_STORED` and `TLA_DEFAULT_HEAP`; shrink the model before raising either.
- **Controls:** Give every invariant, and `'deadlock'` when `deadlock: true`, one `TLAControl` `{ target, from, to }` whose `to` removes the guard under test.
- **Mutant text:** Write `from` as a substring occurring exactly one time in the file; `scanTLA` applies each mutant in memory, so commit no red specification.
- **Liveness:** Refuse temporal tags (`@fair`, `@eventually`, `@leadsTo`); check safety invariants and deadlock only.

## Wire and verify

- **Cases:** Freeze one `TLACase` per file in `TLA_CASES` (`tests/setupServer.ts`): `name`, `subjects`, `deadlock`, `invariants`, `states`, `controls`, and optional `contract`, `stored`, `heap`.
- **Suite:** Wire `tests/tree.test.ts` as the following fence shows, with one case per `TLA_CASES` entry and a 1:1 listing proof.

```ts
import type { TLACase } from '@orkestrel/test'
import { join } from 'node:path'
import * as tla from 'tla'
import { renderTLAFindings } from '@orkestrel/test'
import { listTLASpecs, readTLASpec, scanTLA, scanTLACitations } from '@orkestrel/test/server'
import { TLA_CASES } from './setupServer.js'

const TLA_DIRECTORY = join(import.meta.dirname, 'fixtures', 'tla')
const PACKAGE_ROOT = join(import.meta.dirname, '..')

describe('TLA-ts concurrency models', () => {
	it('lists every tracked TLA-ts specification 1:1 with TLA_CASES', () => {
		const names = TLA_CASES.map((entry: TLACase) => entry.name)
		expect(listTLASpecs(TLA_DIRECTORY)).toStrictEqual(
			names.toSorted((left, right) => left.localeCompare(right, 'en')),
		)
	})

	it.for(TLA_CASES)(
		'verifies $name TLA-ts model and negative controls',
		{ timeout: 60_000 },
		async (entry) => {
			const source = readTLASpec(TLA_DIRECTORY, entry.name)
			expect(renderTLAFindings(scanTLACitations(PACKAGE_ROOT, entry, source))).toBe('')
			const result = await scanTLA(tla, entry, source)
			expect(renderTLAFindings(result.findings)).toBe('')
			expect(result.distinct).toBeGreaterThan(0)
		},
	)
})
```

- **Assertion:** Assert `expect(renderTLAFindings(...)).toBe('')`; `vitest(valid-expect)` forbids a 2-argument `expect`, and the rendered string prints every diagnostic and trace on failure.
- **Engine:** Pass `import * as tla from 'tla'` as the `TLAEngineInterface` argument; it matches `compile`, `check`, `parseConfig`, and `formatValue` over `TLASpec` and `TLAConfig`, so write no adapter.
- **Hermetic compile:** `scanTLA` compiles a `TLASource` at virtual `/<name>.tla.ts` with `files: new Map()`, so no Windows host path reaches `tla`; pass `readTLASpec` text and call no `compile` yourself.
- **Text only:** Read each specification through `readTLASpec` with a single-segment stem; never import a `*.tla.ts` file.
- **Line ranges:** `scanTLACitations` resolves `subjects`, `contract`, and every header citation inside the package root; update a range in the commit that moves its cited lines.
- **Tier:** Read `TLAResult.tier` (`TLATier`) as a report only; `tla` can omit `ESNative` and report `'canonical'` on an enum or boolean model with zero value imports.
- **Tier gates:** Gate lowering on the `import`, `note` (compiled `notes`), and `skipped` rules; never assert `tier` alone.
- **Gates:** Run `npm run test:tree`, the gates `AGENTS.md` § Work loop names, and `scaffold audit`; `.claude/rules/verification.md` § Expensive proofs owns the repeat count for a race proof.

Every `TLARule` in `TLA_RULES` fails closed. Repair the cause its row names; never filter a finding.

| Rule           | Fails when                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------- |
| `compile`      | `compile` threw, returned a non-record, or its config failed `parseConfig`                        |
| `note`         | Compiled `notes` is non-empty                                                                     |
| `skipped`      | `exportCounts` is missing, `functions < 2`, `called !== functions`, or `calledOnLiterals > 0`     |
| `unbounded`    | An exported parameter is untyped or holds a `TLA_UNBOUNDED_TYPES` member, bare or in a collection |
| `unused`       | A `state` field is unread, unwritten, or both                                                     |
| `import`       | A value `import`, `import()`, or `require()` appears                                              |
| `exit`         | `process.exit(0)` runs unconditionally, which turns deadlock checking off                         |
| `header`       | No `// Traces:` citation exists, or a subject, contract, or citation fails to resolve in range    |
| `invariants`   | Compiled invariant names differ from `TLACase.invariants`                                         |
| `violation`    | An invariant fails; the finding carries the shortest trace                                        |
| `deadlock`     | The base check deadlocks while `deadlock: true`                                                   |
| `failure`      | The engine fails, a check throws, or an export throws                                             |
| `warning`      | The engine emits a runtime warning                                                                |
| `incomplete`   | The check reports success with states still queued                                                |
| `budget`       | `TLAResult.distinct` exceeds `TLACase.states`                                                     |
| `control`      | `from` does not occur exactly one time, or the mutant does not trip its `target`                  |
| `uncontrolled` | An invariant, or `'deadlock'` when enabled, has no `TLAControl`                                   |

## Remediate defects

1. Treat each trace as a hypothesis until a mirrored `*.test.ts` reproduces it red on real code.
2. Repair the owning class per `.claude/rules/typescript.md` § Bindings (**Call slots**), at the suspension point the trace names.
3. Pick the slot shape: a `readonly #` `Set` or `Map` of per-call tokens in place of one boolean, a monotonic `#epoch` rechecked after each `await`, or `Atomics.compareExchange` gating `Atomics.notify`.
4. Turn the test green, then remove the added guard with `.agents/skills/orkestrel-falsify/scripts/mutate.ts`; the reproduced test must fail on that mutant.
5. Align the committed specification with shipped `src/` in the same commit: zero findings on the base model, every planted fault inside `TLAControl` only.
6. Census sibling classes for the same race per the `orkestrel-harden` skill's Production hardening reference § Sweep a defect class.
7. When a trace does not reproduce, correct the model and record the disproof; change no `src/` file.

## Intentional contract boundaries

- Refuse an allowlist, an ignored invariant, a filtered `violation` finding, and a `TLACase` that omits an invariant the file exports.
- Express a documented boundary as an implication invariant, `!state.<outcome> || state.<boundary>`, so the base model stays at zero findings.
- Cite the documenting line in the header `// Contract boundary: <path>:<line>` and in `TLACase.contract`; `scanTLACitations` reports `header` when either fails to resolve.
- Give the implication invariant its own `TLAControl` and pin the documented behavior in a companion mirrored test.
