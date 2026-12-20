# Ledger: fleet test campaign

| Date       | Unit                                                                 | Role                         | Carrier              |
| ---------- | -------------------------------------------------------------------- | ---------------------------- | -------------------- |
| 2026-12-19 | Ruling: adopt scaffold in layers 1 to 4, harden tests, extract helpers | user                         | `plan.md` § Rulings  |
| 2026-12-19 | Census of exported setup helpers across 47 checkouts                 | Orchestrator                 | `plan.md` § Extraction |
| 2026-12-19 | Design ruling: which census clusters extract, delete, or stay local  | `planner`, Claude Opus 5.5   | `plan.md` § Extraction |
| 2026-12-19 | Checkpoint A review of the `@orkestrel/test` helper signatures       | `reviewer`, Claude Opus 5.5  | `plan.md` § State      |
| 2026-12-19 | Review of the integrated `@orkestrel/test` helper change             | `reviewer`, Claude Opus 5.5  | `plan.md` § State      |
| 2026-12-19 | Gate chain for `@orkestrel/test` (format through `test:src`)         | `verifier`, Claude Haiku 5.5 | `plan.md` § State      |
| 2026-12-19 | Ruling: the Orchestrator adopts scaffold `0.0.172` in layers 5 to 7  | user                         | `plan.md` § State      |
| 2026-12-19 | Design ruling: layer 5 to 8 helper clusters and the extraction stop line | `planner`, Claude Opus 5.5 | `plan.md` § Extraction |
| 2026-12-19 | Checkpoint A review of the fetch doubles for `@orkestrel/test` | `reviewer`, Claude Opus 5.5 | `plan.md` § Extraction |
| 2026-12-19 | Integrated review of the fetch doubles | `reviewer`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-19 | Gate chain for `@orkestrel/test` with the fetch doubles (format through `test:distribution`) | `verifier`, Claude Haiku 5.5 | `plan.md` § State |
| 2026-12-20 | Ruling: work the remaining library repos on origin `main`; skip `kiln`, `veneer`, and every app | user | `plan.md` § Rulings |
| 2026-12-20 | Ruling: fix the Linux test failures in the library repos | user | `plan.md` § State |
| 2026-12-20 | Ruling: adopt scaffold `0.0.173` in every repo; work `kiln` on Linux to production grade | user | `plan.md` § Rulings |
| 2026-12-20 | Ruling: allow Python for `kiln`'s tests | user | `plan.md` § Rulings |
| 2026-12-20 | Ruling: push `kiln` `26e0163` and `96c3f3f` to origin `main` | user | `plan.md` § State |
| 2026-12-20 | Ruling: push the rest of the adopted packages to origin `main` | user | `plan.md` § State |
| 2026-12-20 | Ruling: push `infer` and `train` with the GPU browser projects unrun | user | `plan.md` § State |
| 2026-12-20 | Ruling: approve the npm login and upload of `@orkestrel/test` `0.0.64` | user | `plan.md` § State |
| 2026-12-20 | Deferral F5 closed: `infer` `0.0.173` adoption installs `@orkestrel/agent` `^0.0.65` beside `@orkestrel/study` `^0.0.45` | Orchestrator | `plan.md` § State |
| 2026-12-20 | Unit: `server` queued pipelined body failure case, portable across Node parsers | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: `probe` five Linux-failing cases | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: `browser` failed-download removal hold on POSIX hosts | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Ruling: start migrating the consumers to the `@orkestrel/test` `0.0.64` helpers | user | `plan.md` § State |
| 2026-12-20 | Ruling: push the migrated packages | user | `plan.md` § State |
| 2026-12-20 | Unit: B5 `buildMatrixTransitions` in `terminal`, `workspace`, `pool`, `sse` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: B5 `buildMatrixTransitions` and `resolveRoot` in `queue`, `sea`, `mcp` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: B5 `collectTexts` in `program`, `qualifier`, `reason`, `rater` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: B5 `readCollector`, `settleHeap`, and `replaceMatrixObserved` in `middleware`, `router`, `guide`, `lsp`, `template` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: B5 `createStreamingFetch` and `createRefusingFetch` in `agent`, `ollama` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: B5 `resolveRoot` in `database`, `indexeddb`, `wgsl`, `study`, `infer` and `createResourceFactory` in `budget` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: B5 `ollama` `createResourceFactory` and vendored export-map helpers | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Ruling: harden the two load-sensitive cases, then finish the performance audit | user | `plan.md` § State |
| 2026-12-20 | Unit: H1 `websocket` `measureLeakedTimeouts` scope | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: H1 `middleware` `measureStoreGrowth` adaptive batches | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Ruling: push the `websocket` and `middleware` hardening commits | user | `plan.md` § State |
| 2026-12-20 | Ruling: release and re-adopt a consolidated `test` script across the fleet when the evidence holds | user | `plan.md` § Rulings |
| 2026-12-20 | Unit: consolidated `test` template in `blueprintToScripts`, `blueprintToGate`, and the `repair` predecessor rule | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Ruling: audit setup files, test helpers, and `@orkestrel/test` for cache and keep-warm strategies, then plan with Opus, then implement in parallel | user | `plan.md` § Rulings |
| 2026-12-20 | Units: cache audit lanes A1, A2, B1, B2, B3, C1, C2, D1, D2, E1, E2 over 60 package checkouts | `distiller`, Claude Haiku 5.5 | `plan.md` § State |
| 2026-12-20 | Units: cache audit lanes T (`@orkestrel/test`) and S (scaffold tests) | `distiller`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: cache audit lane V (Vitest 5.1.0 cache and worker semantics from installed sources) | `researcher`, Claude Sonnet 5.5 | `plan.md` § State |
