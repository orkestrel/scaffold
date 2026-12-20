---
name: orkestrel-tla
description: Model multi-actor asynchronous protocols as bounded const-state TLA-ts specifications under tests/fixtures/tla/ and model-check every interleaving with @orkestrel/test's scanTLASource, scanTLACitations, and scanTLA against the opt-in tla engine, pairing each invariant with a planted negative control. Use when abort, teardown, or a second caller can interleave between a check and its effect across a suspension point (await, generator leases, worker or MessagePort calls, FIFO queues, retry journals, locks, or Atomics), rather than for synchronous decision tables or single-step transition catalogs, which orkestrel-matrix owns.
---

# Model async interleavings as TLA-ts specifications

Model each multi-actor protocol as one bounded specification at `tests/fixtures/tla/<scope>.tla.ts`, check every interleaving, invariant, and planted control in `tests/tree.test.ts`, and repair each reproduced race in real code.

## Read

Load `AGENTS.md` § Authority and loading, then:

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

- **Use** when abort, teardown, disconnect, or a second caller can interleave across `await`, leases, worker/`MessagePort` calls, FIFO queues, retry journals, locks, or `Atomics`.
- **Refuse** sync decision tables, single-step transitions (`.agents/skills/orkestrel-matrix/SKILL.md`), pure transforms, and UI-only rendering.
- **Rule `matrix-only`:** Classify sync callback re-entry, stateless one-shot `async` with local cleanup, and `0`-`await` `async` methods as `matrix-only`; add neither `tla` nor `tests/fixtures/tla/`.
- **Dependency:** Add exact `"tla": "0.0.22"` in `devDependencies` on explicit user request (`--no-save` on `0.0.x` caret probes; refuse `dependencies`, `peerDependencies`, `BASE_DEV_DEPENDENCIES`, `scaffold`, `^`/`~`).
- **Project:** Keep the gate in `tree`; activating canonical `blueprint.tree` (`src/core/templates.ts`) for `tests/tree.test.ts` is permitted, escalating only non-canonical Vitest projects.

## Author const-state models

- **Path:** One protocol per flat file; `<scope>` (`[a-z][A-Za-z0-9]*`) equals `TLACase.name`.
- **Header:** Open with one contiguous block: exact single-protocol `// Traces: src/<path>:<start>-<end>` spans (no split/overshooting ranges), then optional `// Contract boundary: <path>:<line>`.
- **Citations:** `extractTLACitations` accepts `src/`, `app/`, `tests/`, or `studies/` paths only; any blank or code line after the first label ends the block.
- **State:** Declare `const state: <Scope>State = { ... }` and mutate its fields; write zero `let`, zero synthetic history latches, and zero TS2367 dead-ternary latches.
- **Hermetic source:** Write `import type` only; refuse value `import`, `import()`, `require()`, `as`, and nested functions.
- **Exports:** Declare actions and checks as top-level `export function` (at least two); actions return `void`, checks take no parameters and return `boolean`.
- **Bounds:** Type action parameters as inline finite literal unions (`TLA_UNBOUNDED_TYPES` lists refused open types; `scanTLASource` resolves no alias).
- **Fields:** Read and write every `state.<field>` (`TLA_MUTATOR_METHODS` counts as a write); under TS7 narrowing, use `*At` shadow fields for post-event invariants instead of redundant comparisons.
- **Deadlock:** Set `TLACase.deadlock` explicitly: `true` with a bounded reset action when every state enables an action, `false` when terminal states are the contract.
- **Size:** Model one race with minimal actors/values; pre-pass `scanTLA` to set `TLACase.states` near `1.4x-1.6x` `distinct` so growth trips `budget`.
- **Ceilings:** Leave `TLACase.stored` and `TLACase.heap` unset to inherit `TLA_DEFAULT_STORED` and `TLA_DEFAULT_HEAP`; shrink the model first.
- **Controls:** Pair each invariant (and `'deadlock'` when `true`) with one pure-deletion `TLAControl` `{ target, from, to }` removing the guard with no swaps or overwriting checked fields.
- **Mutant text:** Match `from` verbatim exactly once; re-run `test:tree` after `npm run format` because `oxfmt` wraps long lines and can break `from`. Commit no red spec.
- **Liveness:** Refuse temporal tags (`@fair`, `@eventually`, `@leadsTo`); check safety invariants and deadlock only.

## Wire and verify

- **Cases:** Deep-freeze each `TLACase` in `TLA_CASES` (`tests/setupServer.ts`) and reuse `WORKSPACE_ROOT` for `TLA_DIRECTORY`: `name`, `subjects`, `deadlock`, `invariants`, `states`, `controls`, optional `contract`/`stored`/`heap`.
- **Suite:** Wire `tests/tree.test.ts` per this fence, with one case per `TLA_CASES` entry and a 1:1 listing proof; matrices and TLA-ts specs coexist cleanly.

```ts
import type { TLACase } from '@orkestrel/test'
import * as tla from 'tla'
import { renderTLAFindings } from '@orkestrel/test'
import { listTLASpecs, readTLASpec, scanTLA, scanTLACitations } from '@orkestrel/test/server'
import { TLA_CASES, TLA_DIRECTORY, WORKSPACE_ROOT } from './setupServer.js'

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
			expect(renderTLAFindings(scanTLACitations(WORKSPACE_ROOT, entry, source))).toBe('')
			const result = await scanTLA(tla, entry, source)
			expect(renderTLAFindings(result.findings)).toBe('')
			expect(result.distinct).toBeGreaterThan(0)
		},
	)
})
```

- **Assertion:** Assert `expect(renderTLAFindings(...)).toBe('')` (`vitest(valid-expect)` forbids 2-arg `expect`); the string prints diagnostics and traces.
- **Engine:** Pass `import * as tla from 'tla'` directly as `TLAEngineInterface` (write no adapter). Raw `compile` defaults `CHECK_DEADLOCK` to `FALSE` (`isContinued: false` for controls).
- **Hermetic compile:** `scanTLA` compiles at virtual `/<name>.tla.ts` with `files: new Map()`, keeping Windows paths out of `tla`; pass `readTLASpec` text only.
- **Text only:** Read specs through `readTLASpec` with a single-segment stem; never import `*.tla.ts`.
- **Line ranges:** `scanTLACitations` resolves `subjects`, `contract`, and citations inside the package root; update ranges when moving cited lines.
- **Tier:** `TLAResult.tier` (`TLATier`) is report-only (`tla` can report `'canonical'` without `ESNative`); gate lowering on `import`, `note`, and `skipped`.
- **Gates:** Run `npm run format`, then `npm run test:tree`, `AGENTS.md` § Work loop gates, and `scaffold audit`; `.claude/rules/verification.md` § Expensive proofs sets race repeat counts.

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

1. Treat each trace as a hypothesis until a mirrored `*.test.ts` reproduces it red on real code; centralize boundary collaborators in `tests/setup*.ts` (`policy/no-nested-functions`, including `[Symbol.asyncDispose]`).
2. Repair the class per `.claude/rules/typescript.md` § Bindings (**Call slots**) at the suspension point (`readonly #` `Set`/`Map`, `#epoch`, or `Atomics.compareExchange`; no one-slot cells).
3. On Windows Node 24, `fork` + `disconnect()` + `taskkill` omits `'close'` (await `'exit'`/`exitCode`), and `.unref()` gated poll timers expose early `execute()` exit when disconnect races `open()`.
4. Turn the test green, then delete the guard with `.agents/skills/orkestrel-falsify/scripts/mutate.ts --edits EDITS.md`; on Windows (`shell: false`), invoke `node node_modules/vitest/vitest.mjs`, never `npm.cmd`/`npx`.
5. Align spec and `src/` in one commit (zero base findings, every fault in `TLAControl`); sweep per `orkestrel-harden` (Production hardening § Sweep a defect class), or record disproof without editing `src/`.

## Intentional contract boundaries

- Refuse an allowlist, an ignored invariant, a filtered `violation` finding, and a `TLACase` that omits an invariant the file exports.
- Express a documented boundary as an implication invariant, `!state.<outcome> || state.<boundary>`, so the base model stays at zero findings.
- Cite the documenting line in the header `// Contract boundary: <path>:<line>` and in `TLACase.contract`; `scanTLACitations` reports `header` when either fails to resolve.
- Give the implication invariant its own `TLAControl` and pin the documented behavior in a companion mirrored test.
