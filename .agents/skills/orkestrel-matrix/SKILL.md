---
name: orkestrel-matrix
description: Scan codebases for implicit state machines and author, audit, and verify explicit state-transition models and multi-axis domain specifications as Markdown decision matrices under tests/fixtures/matrices/, using @orkestrel/test's matrix parser, evaluator, scanners, StateScenario runner, and optional @orkestrel/reason parity bridge. Use when extracting scattered boolean flags, nullable phase fields, or guarded lifecycles into explicit state machines, or when designing, changing, or reviewing multi-axis domain rules (statuses, relations, permissions, entry doors, entity lifecycles, concurrent interleavings, or ranking consequences), rather than single-axis unit assertions.
---

# Prove domain rules through Markdown matrices

Extract implicit state machines and multi-axis rules into Markdown decision matrices under `tests/fixtures/matrices/<scope>.md`, and verify every cell, transition, and invariant programmatically against real implementations.

## Read

`AGENTS.md` § Authority and loading names the files every unit reads. This skill adds:

1. `.claude/rules/tests.md` § Cross-cutting proofs for fixture placement (`tests/fixtures/matrices/<scope>.md`) and suite location (`tests/tree.test.ts` or `integration.test.ts`).
2. `guides/test.md` § Surface for `@orkestrel/test` and `@orkestrel/test/server` matrix APIs (`parseMatrix`, `resolveMatrix`, `traceMatrix`, `scanMatrix*`, `findMatrixWitness`, `renderMatrixFindings`, `readMatrix`, `buildMatrixDefinition`, `scanMatrixReason`).

## When to use

- **Use** for implicit state machines or multi-axis rules where unmapped branches or flag combinations hide defects: lifecycles, resource schemas/relations, status flows, permissions, multi-entry doors (`form`, `act`, `menu`, `undo`, `assistant`, HTTP handlers), concurrency interleavings, and option ranking.
- **Refuse** for trivial single-input helpers, low-level parsers, or standalone UI rendering details; test those directly in mirrored module tests.
- **Hot paths**: when a stateful or multi-axis module sits on a performance-sensitive hot path (for example, a validator loop, tokenizer, parser, or tight event dispatch), author and verify a test-only Markdown matrix under `tests/fixtures/matrices/<scope>.md` without adding runtime state-machine objects, lookup tables, or extra allocations to `src/`.

## Extract implicit state machines

Scan every file touching a workflow or lifecycle before changing behavior, convert scattered coordination logic into an explicit discriminated state union and transition matrix, and verify the state space programmatically:

| Signal                      | Pattern in code                                                        | Hidden defect class                                                 |
| --------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Flag cluster                | Co-occurring booleans (`loading`, `saving`, `error`, `cancelled`)      | Impossible flag states, stale flags, mutual-exclusion failures      |
| Phase and nullable sentinel | Phase string paired with nullable payload or error fields              | Missing payload in active state, orphaned data after reset          |
| Cross-handler mutation      | Multiple doors, timers, or callbacks mutating status variables         | Race conditions, illegal transitions, divergent validation rules    |
| Protocol or loop state      | Loop-carried flags, stream framing cursors, retry or recovery counters | Deadlocks, unclosed sinks, partial-failure hangs                    |
| Guard-heavy conditionals    | Repeated multi-variable `if`/`else` guards gating one operation        | Silent no-ops, unreachable branches, contradictory guard precedence |

1. **Two-pass scan**: audit `*/types.ts` and `*/constants.ts` for declared status unions, catalogs, and under-constrained multi-boolean or multi-optional contracts, then scan implementation code (`[Entity].ts` `#` private fields and methods, `*/handlers.ts`, `*/helpers.ts`, async/stream loops, UI composables) for unextracted lifecycles, guards, side effects, and terminal states; route broad codebase sweeps through `orkestrel-scout` or `grok`.
2. **Promote to `types.ts` and `constants.ts` (off hot paths)**: extract each discovered state machine into an explicit discriminated state union in `*/types.ts` and frozen state/event catalogs (plus static transition tables where fixed) in `*/constants.ts`, deriving union types from the frozen catalogs so illegal states cannot compile; feed those exact catalogs into `scanMatrixUnlisted` and `scanMatrixTransitions`, and export through the environment barrel only when public per `AGENTS.md` § Minimal public API. On hot paths, leave the runtime representation in `src/` unchanged and keep the verification state/event catalogs frozen in `tests/setup*.ts`.
3. **Model transitions**: author `tests/fixtures/matrices/<scope>.md` with `from`, `event`, and guard `condition` columns and `to`, `effect`, or refusal `outcome` columns. Classify every `(state × event)` cell as a transition, an intentional unchanged stay, or a refusal. Record discovered illegal transitions or defects as `owed <unit>` rows with observed `today` values.
4. **Verify programmatically**: run `scanMatrix` (parse + witnessed conflicts), `scanMatrixTransitions` (`(state × event × guard)` completeness, determinism, declared targets, terminal immutability, forward reachability from `initial`, unintended sink/deadlock detection), `scanMatrixUnlisted`, `scanMatrixCases`/`scanMatrixSilent`, `scanMatrixIdle`, `scanMatrixSpoken`, and planted negative controls. Use `traceMatrix` and `renderMatrixFindings` to diagnose mismatches. Refuse prose traversal of state spaces.
5. **Drive sequential doors**: pair the matrix with typed `StateTransition` and `StateScenario` execution (`executeScenarios` from `@orkestrel/test`, or the `orkestrel-journey` skill's statechart family for browser doors) when transitions run sequentially against live entities or UI.

## Layout and grammar

Store one scope per file at `tests/fixtures/matrices/<scope>.md`. Keep matrices the single source of rule truth for that scope:

1. **Title and question**: `# <Scope>` followed by one opening paragraph stating the question the file answers.
2. **`## Reading`**: invariant legend describing how rows match and what states mean (consistent across all matrix files in a repository).
3. **`## Axes`**: table with exact headers `| column | part | from |` declaring every `condition` and `outcome` column and where its real values come from in the system under test.
4. **`## Rulings`** _(optional)_: provenance table mapping policy decisions to their brief or date.
5. **Rule tables**: columns starting with `id`, then declared `condition` columns, declared `outcome` columns, optional qualifier columns (`effect`, `scope`, `message`), and trailing `why`, `state`, `today`.

### Cell operators and row semantics

- **Row ids**: `<scope>-<n>` using unique safe integers never reused after removal.
- **Condition cells**: blank cell imposes no check ("any"); scalar `x` (`equals`); `not x` (`not`); `a | b` (`any`); `none a | b` (`none`); `> n` (`above`); `< n` (`below`); `>= n` (`from`); `<= n` (`to`); `a..b` (`between`); `outside a..b` (`outside`). Quote scalars containing operator symbols or keywords with `"..."` or `` `...` ``. Represent absent/derived states explicitly as boolean subject fields (`expirationFilled: true`).
- **Outcome cells**: single positive scalar per cell (`yes`, `kept`, `blocked`; never `false`, never a pipe list). Every matching row fires; overlapping rows that disagree on an outcome key fail static conflict checks.
- **Row states**:
  - `holds`: true of the system today; evaluated against live behavior and verified on `'today'` and `'ruled'`.
  - `owed <unit>`: ruled target state not yet delivered. Leave `today` blank when unimplemented, set `today` to the current fallback value when testable against current code, or record `message` words for message-only gaps. Run against `'today'` in CI and print remaining work with `collectMatrixOwed` / `renderMatrixOwed`.
  - `out`: explicitly retired or inapplicable rule, kept with `why` explaining why.

## Proofs

Every repository using matrices verifies every applicable proof in `tests/tree.test.ts` (and runtime/server `integration.test.ts` where live execution is needed) using `@orkestrel/test` and `@orkestrel/test/server`:

1. **Structure and static conflicts (`scanMatrix`)**: valid headings, non-duplicate axes, valid cell syntax, unique `<scope>-<n>` ids, valid `state`/`today`, and zero pairwise conflicts (reported with concrete witnesses) across `'ruled'` and `'today'`.
2. **State-machine model checks (`scanMatrixTransitions`)**: complete `(state × event × guard)` cells, deterministic `to` transitions, declared targets, terminal immutability, forward reachability from `initial`, and zero unintended sink/deadlock states.
3. **Catalog completeness (`scanMatrixUnlisted`)**: every real enum, resource kind, verb, door, state, or event in the system appears in the matching condition column.
4. **Exhaustive case and silent parity (`scanMatrixCases` / `scanMatrixSilent`)**: real subjects and observed behaviors (`MatrixCase` records deduplicated with `filterMatrixDistinct`) match every outcome key with zero uncovered subjects and zero `unread` fields.
5. **Dead-row check (`scanMatrixIdle`)**: every active row (`holds`, or `owed` carrying `today`) matches at least one real subject supplied by the system.
6. **Prose grounding (`scanMatrixSpoken`)**: when `why` prose invokes domain concepts (for example, `score`, `assistant`, `connection`), verify the row checks the corresponding condition column(s).
7. **Planted-fault negative controls**: mutate a copied matrix or subject population in memory to drop a row, conflict an outcome, create a deadlock or unreachable state, or omit a catalog entry, and assert that each scanner catches its fault.

## Unit and audit discipline

- Any unit that changes domain behavior covered by a matrix updates or adds rows in the same commit, flips closed `owed <unit>` rows to `holds` (clearing `today`), and lists the touched row ids in its report.
- On integration, verify the owed summary shrinks cleanly and all matrix proofs stay green.
- During wave reviews or `orkestrel-falsify` rounds, audit matrices for missing axes, stale `owed` entries, and unproved `today` values.

## Runtime promotion gate

Keep domain rules in ordinary application code backed by test matrices until runtime rule evaluation is warranted:

1. Use `buildMatrixDefinition` and `scanMatrixReason` from `@orkestrel/test` with `@orkestrel/reason` (installed as a `devDependency` or peer test proof) to prove that a real reasoning engine validates the compiled definition and matches every row's `met`/`unmet`/`unread` reading over representative subjects.
2. Promote rules into runtime `@orkestrel/reason` or `@orkestrel/qualifier` only after the matrix suite proves parity AND consumer requirements justify the runtime dependency.
