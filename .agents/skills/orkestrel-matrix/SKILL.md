---
name: orkestrel-matrix
description: Scan codebases for implicit state machines and author, audit, and verify explicit state-transition models and multi-axis domain specifications as Markdown decision matrices under tests/fixtures/matrices/, using @orkestrel/test's matrix parser, evaluator, scanners, StateScenario runner, and optional @orkestrel/reason parity bridge. Use when extracting scattered boolean flags, nullable phase fields, or guarded lifecycles into explicit state machines, or when designing, changing, or reviewing multi-axis domain rules (statuses, relations, permissions, entry doors, entity lifecycles, or ranking consequences), rather than single-axis unit assertions or multi-actor asynchronous interleavings, which orkestrel-tla owns.
---

# Prove domain rules through Markdown matrices

Extract implicit state machines and multi-axis rules into Markdown decision matrices under `tests/fixtures/matrices/<scope>.md`, verifying every cell, transition, and invariant programmatically against real implementations.

## Read

Load the files `AGENTS.md` § Authority and loading names together with these matrix sources:

1. `.claude/rules/tests.md` § Cross-cutting proofs for fixture placement (`tests/fixtures/matrices/<scope>.md`) and suite location (`tests/tree.test.ts` or `integration.test.ts`).
2. `guides/test.md` § Surface for `@orkestrel/test` and `@orkestrel/test/server` matrix APIs (`parseMatrix`, `resolveMatrix`, `traceMatrix`, `scanMatrix*`, `readMatrix`, `buildMatrixDefinition`, `scanMatrixReason`).

## When to use

- **Use** for implicit state machines or multi-axis rules where flag combinations hide defects: lifecycles, relations, status flows, permissions, multi-entry doors, and ranking.
- **Route** multi-actor async interleavings (`await`, timers, leases, worker/`MessagePort`, disconnect, locks, `Atomics`) to `.agents/skills/orkestrel-tla/SKILL.md`.
- **Keep `matrix-only`:** Sequential `(from, event)` tables, sync callback re-entry, stateless one-shot `async` with local cleanup, and `0`-`await` `async` methods stay here.
- **Boundary note:** Static tables miss async timer, re-entry, abort, disconnect, and partial-write races (for example `close()` vs `create()`/`seal()` or `open()`/`disconnect()`); treat matrix and TLA-ts coverage as disjoint proofs.
- **Refuse** for trivial single-input helpers, low-level parsers, or isolated UI rendering; cover those in mirrored unit tests.
- **Hot paths:** On tight loops (validators, tokenizers, parsers, hot dispatch), write a test-only matrix under `tests/fixtures/matrices/<scope>.md` without adding runtime state-machine tables or allocations to `src/`.
- **Runtime tables:** When a ruling or § Runtime promotion gate admits a runtime dispatch table, evaluate it one time over its finite subject domain at construction, answer calls by lookup, and refuse unbounded domains.

## Extract implicit state machines

Scan every file touching a workflow before editing behavior, convert scattered coordination into an explicit discriminated state union and transition matrix, and verify programmatically:

| Signal                      | Pattern in code                                                        | Hidden defect class                                                 |
| --------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Flag cluster                | Co-occurring booleans (`loading`, `saving`, `error`, `cancelled`)      | Impossible flag states, stale flags, mutual-exclusion failures      |
| Phase and nullable sentinel | Phase string paired with nullable data or error fields                 | Missing active data, orphaned fields after reset                    |
| Cross-handler mutation      | Multiple doors, timers, or callbacks mutating status variables         | Race conditions, illegal transitions, divergent validation rules    |
| Protocol or loop state      | Loop-carried flags, stream framing cursors, retry or recovery counters | Deadlocks, unclosed sinks, partial-failure hangs                    |
| Guard-heavy conditionals    | Repeated multi-variable `if`/`else` guards gating one operation        | Silent no-ops, unreachable branches, contradictory guard precedence |

1. **Two-pass scan:** Audit `*/types.ts` and `*/constants.ts` for status unions and multi-boolean contracts, then scan `[Entity].ts`, handlers, helpers, loops, and composables (route wide sweeps to `orkestrel-scout` or `grok`).
2. **Promote unions and catalogs:** Off hot paths, declare discriminated state unions in `*/types.ts` and frozen state/event catalogs in `*/constants.ts`, exporting only when public per `AGENTS.md` § Design laws (**Minimal public API**).
3. **Hot-path catalogs:** On hot paths, keep `src/` runtime structures direct and freeze verification state/event catalogs in `tests/setup*.ts` to feed `scanMatrixUnlisted` and `scanMatrixTransitions`.
4. **Model transitions:** Author `tests/fixtures/matrices/<scope>.md` with `from`, `event`, guard `condition`, and `to`/refusal `outcome` columns; mark every cell as transition, unchanged stay, refusal, or `owed <unit>`.
5. **Verify programmatically:** Run `scanMatrix`, `scanMatrixTransitions`, `scanMatrixUnlisted`, `scanMatrixCases`/`scanMatrixSilent`, `scanMatrixIdle`, `scanMatrixSpoken`, and negative controls; diagnose with `traceMatrix`.
6. **Drive sequential doors:** Pair the matrix with `StateTransition` and `StateScenario` (`executeScenarios` from `@orkestrel/test`, or `orkestrel-journey` statecharts for browser UI) against real entities.

## Layout and grammar

Store one scope per file at `tests/fixtures/matrices/<scope>.md`:

1. **Title and question:** `# <Scope>` plus one opening paragraph stating the exact question answered.
2. **`## Reading`:** Invariant legend defining row matching and row states consistently across all matrix files in the repository.
3. **`## Axes`:** Exact header `| column | part | from |` declaring every `condition` and `outcome` column and its live system source.
4. **`## Rulings`** _(optional)_: Provenance table mapping policy rulings to briefs or commits.
5. **Rule tables:** `id`, declared `condition` columns, declared `outcome` columns, optional qualifiers (`effect`, `scope`, `message`), then `why`, `state`, and `today`.

Where an agent executes a matrix from a skill, keep it at the head of that skill's reference, with the same grammar and the same proofs, and keep no copy under `tests/`.

### Cell operators and row semantics

- **Row ids:** `<scope>-<n>` with unique safe integers never reused after removal.
- **Condition cells:** Blank (`any`), `x`, `not x`, `a | b`, `none a | b`, `> n`, `< n`, `>= n`, `<= n`, `a..b`, `outside a..b`. Quote operator keywords; model absent states as explicit booleans.
- **Outcome cells:** One positive scalar per cell (`yes`, `kept`, `blocked`; never `false` or pipe lists); overlapping rows disagreeing on an outcome key fail static conflict checks.
- **Row state `holds`:** True today; verified on both `'today'` and `'ruled'`.
- **Row state `owed <unit>`:** Ruled target not yet shipped; leave `today` blank when unimplemented or record current fallback for `'today'` CI runs, reporting gaps with `collectMatrixOwed` and `renderMatrixOwed`.
- **Row state `out`:** Retired or inapplicable rule kept with `why` stating the reason.

## Proofs

Verify every applicable proof in `tests/tree.test.ts` (activating canonical `blueprint.tree` from `src/core/templates.ts` when missing) or runtime `integration.test.ts` where live execution is required (for example `lsp`, `server`, or `pdf` suites). Matrices and TLA-ts specs coexist cleanly in `tests/tree.test.ts`. Centralize `WORKSPACE_ROOT` and matrix directory constants in `tests/setupServer.ts` with consistent exports:

1. **Structure and conflicts (`scanMatrix`):** Valid headings, unique axes and ids, valid cell syntax and states, and zero pairwise conflicts across `'ruled'` and `'today'`.
2. **State-machine checks (`scanMatrixTransitions`):** Complete `(state × event × guard)` cells, deterministic `to` targets, terminal immutability, forward reachability from `initial`, and zero unintended deadlocks.
3. **Catalog completeness (`scanMatrixUnlisted`):** Every real enum, kind, verb, door, state, or event appears in its matching condition column.
4. **Case and silent parity (`scanMatrixCases` / `scanMatrixSilent`):** Real deduplicated `MatrixCase` records (`filterMatrixDistinct`) match every outcome key with zero uncovered subjects or `unread` fields.
5. **Dead-row check (`scanMatrixIdle`):** Every active row (`holds`, or `owed` carrying `today`) matches at least one real subject.
6. **Prose grounding (`scanMatrixSpoken`):** Every domain concept invoked in `why` prose checks its corresponding condition columns.
7. **Planted negative controls:** Mutate an in-memory copy to drop a row, conflict an outcome, introduce a deadlock or unreachable state, or omit a catalog entry and assert each scanner detects its fault.

## Unit and audit discipline

- Update or add matrix rows in the same commit as any covered domain change, flip closed `owed <unit>` rows to `holds` (clearing `today`), and list touched row ids in the unit report.
- Confirm the owed summary shrinks cleanly on integration and audit matrices during reviews or `orkestrel-falsify` rounds for missing axes, stale `owed` entries, and unproved `today` values.
- Across published layers, when an upper package peer-pins an older lower range (for example `study` pinning `agent`), hold bumping that lower range in sibling packages until the upper package publishes.

## Runtime promotion gate

Keep domain rules in ordinary code backed by test matrices until runtime evaluation is justified:

1. Prove parity with `buildMatrixDefinition` and `scanMatrixReason` from `@orkestrel/test` against `@orkestrel/reason` over representative subjects (`met`/`unmet`/`unread`).
2. Promote rules into runtime `@orkestrel/reason` or `@orkestrel/qualifier` only after parity passes and consumer requirements warrant the runtime dependency.
