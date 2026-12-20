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
| 2026-12-20 | Units: cache audit residual lanes R1 to R10 over the packages the first round left partial | `distiller`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: cache audit plan, design, and decisions over all lane reports | `planner`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: P1 probe of root `globalSetup` and `provide` across two browser projects in `mcp` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: TP1 verdict cache types in `@orkestrel/test` (stops at Checkpoint A) | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: TP2 per-file server fixture build and one matrix case list in `@orkestrel/test` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: SC4 shared staged host, audit server, born template, and fleet manifest in scaffold CLI tests | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: SC1 non-release npm cache and batched `tsc` in the scaffold distribution module | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Units: PK-A to PK-E matrix-case hoists in 19 packages | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Units: PK-F, PK-G, PK-H, PK-I, PK-J, PK-L, PK-M hoists and import-time reads in `router`, `browser`, `mcp`, `lsp`, `codec`, `ollama`, `indexeddb`, `timeout`, `sqlite`, `jsonrpc` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: PK-K per-file build template in `study` | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: SC2 root `test.globalSetup` emission and rule line in scaffold | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: TP3 shared chooser browser per `describe` in `@orkestrel/test` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: SC5 vendored gate assertions and scaffold own `test` script for the consolidated gate | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: P2 probe of root `globalSetup` under `--project` selection in `mcp` | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: independent falsify review of the verdict cache in `@orkestrel/test` | `reviewer`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: TP1 fix round for the review's defects (release guard, tool key, source key, advisory writes, eviction ownership, entry key) | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: second independent falsify review of the verdict cache after the fix round | `reviewer`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: TP1 fix round 2 (tool tree refusal, advisory identity, tool identity completeness, one identity per call, `cache` rename, tautology proofs, prose) | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: third independent falsify review of the result cache after fix round 2 | `reviewer`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: TP1 fix round 3 (transitive dependency key, real-path roots, file limit, regular-file read gate, temporary-file cleanup, prose, planted-fault tests) | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: Bar-V readings of the result cache in `queue` and `router` | `Orchestrator`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: SC3 lane runner sets and removes `ORKESTREL_TEST_CACHE` per child command | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: Bar-F wall readings of the file units, reverts, and `KILL` rows | `Orchestrator`, Claude Sonnet 5.5 | `.orkestrel/kills.md` |
| 2026-12-20 | Unit: fourth independent falsify review of the result cache after fix round 3 | `reviewer`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: TP1 fix round 4 (layout-complete integrity, descriptor read gate, stored-control rule, exact stale pattern, prose, missing proofs) | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: independent review of the kept file units, SC3, and SC5 | `reviewer`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: SC5 gate case refuses a required label under any spelling | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: review fixes in `ollama`, `process`, and `timeout` (digest memo removal, start in hooks, browser cleanup) | `builder`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: SC3 release step runner match and Bar-D rig for SC1 | `Orchestrator`, Claude Sonnet 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: verify the `skills`, `config`, and `policy` projects after the `host.json` refresh | `verifier`, Claude Haiku 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: result cache fix round 4 (lockfile integrity, entry gate, no-control store rule, stale pattern, prose) | `opus`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: independent falsification of result cache fix round 4 | `reviewer`, Claude Opus 5.5 | `plan.md` § State |
| 2026-12-20 | Unit: result cache fix round 5 (prose and test rulings of the review) | `opus`, Claude Opus 5.5 | `plan.md` § State |
