# Fleet test campaign: layers 1 to 4

## Goal

Adopt the published `@orkestrel/scaffold` release in every layer 1 to 4 package, harden each package's tests with the methods the scaffold test campaign measured, and move helpers duplicated across packages into `@orkestrel/test`.

**Exit criterion:** Every layer 1 to 4 package passes its declared gate chain on the scaffold release recorded in § State, carries one adoption commit and a baseline reading under `tmp/fleet/`, and has a case audit with no unexplained `title`, `orphan`, `unasserted`, `duplicate`, or `drift` row. `@orkestrel/test` publishes the four helpers in § Extraction, and each consumer listed there deletes its local copy. `deferral.ts --check --final` passes.

## Repositories

`@orkestrel/*` layers 1 to 4, 46 packages; `@orkestrel/test` is the destination of shared helpers. Layers 5 and later are out of scope until the user names them; recheck the registry and the default branches when the user reports another layer ready.

| Layer | Packages                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------- |
| 1     | abort, budget, codec, emitter, html, indexeddb, intake, jsonrpc, ndjson, sqlite, timeout, wgsl          |
| 2     | brief, console, csv, database, form, image, msg, pool, process, reason, router, sse, table, tool, websocket |
| 3     | lsp, markdown, qualifier, queue, rater, relation, sea, server, terminal, workspace                      |
| 4     | guide, mcp, memory, middleware, program, template, test, worker, workflow                               |

## Governing skills

- `orkestrel-publish`: `references/adopt.md` steps for each consumer; the `@orkestrel/test` release.
- `orkestrel-harden`: case audit (`discovery.ts --cases`), titles, mutation parity, and timing per package.
- `orkestrel-dispatch`: each unit's brief, launch, and acceptance.
- `orkestrel-falsify`: independent review of the `@orkestrel/test` additions.
- `orkestrel-parallel`: lane serialization for every gate on this host.

## Rulings

- 2026-12-19, user: adopt the published scaffold in layers 1 to 4, improve tests with the scaffold campaign's lessons, extract general-use test helpers into `@orkestrel/test`, and treat an `orkestrel-tla` skill found in a package but absent from scaffold as information only.
- 2026-12-19, adoption method: `tmp/units/adopt-fleet.ts` runs `adopt.md` steps 2 to 10 per package through the lane, stops a package at its first failing gate or at a changed runtime dependency range, and commits by explicit paths. No push happens before the user's go-ahead.
- 2026-12-19, tla: no `orkestrel-tla` skill exists on any default branch of scaffold or of the 47 package checkouts; `@orkestrel/test` already exports `TLACase`, `readTLASpec`, `listTLASpecs`, and `scanTLA`.
- 2026-12-20, user: work the remaining library repos on origin `main` (`ollama`, `train`, `foundry`); skip `kiln`, `veneer`, and every application repository, so the campaign adopts and hardens libraries only.

## Extraction

The census (`tmp/units/census-helpers.ts`) counted 81 names exported by two or more packages across 3832 `tests/setup*.ts` exports; none is in the `@orkestrel/test` guide surface. The independent design pass ruled four extractions, each with three or more consumer packages, and the Orchestrator read the consumer bodies at the cited lines.

| Export                   | Environment | Consumers                                                      | Replaces                                                                                      |
| ------------------------ | ----------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `buildMatrixTransitions` | core        | terminal, workspace, pool, queue, sea, sse, mcp                | `buildManagerTransitions`, `buildPoolTransitions`, `buildSSETransitions`, inline equivalents  |
| `collectTexts`           | core        | program, qualifier, reason, rater                              | `collectTexts` (three bodies), `collectStrings` in rater                                      |
| `readCollector`          | server      | middleware, router                                             | `readCollector`                                                                               |
| `replaceMatrixObserved`  | core        | guide, lsp, template                                           | `cloneMatrixCaseWithObserved`                                                                 |
| `createRefusingFetch`    | core        | agent, ollama                                                  | `createRefusingTransport`, `RefusingTransportInterface`, the `RefusingTransport` class        |
| `createStreamingFetch`   | core        | agent, ollama                                                  | `createStreamingTransport`                                                                    |

- Keep the conformance drift helpers, `drainStream`, wire peers, database fixtures, and path constants local; each has a per-package contract.
- Migrate without a release: `database`, `indexeddb`, `wgsl` bind `WORKSPACE_ROOT` to `resolveRoot(import.meta)`; `mcp` binds `PACKAGE_ROOT` the same way.
- Stop line: extract a name when two packages hold independent copies and the `@orkestrel/test` guide § Limits admission test passes (`architecture.md` § Centralize any pattern repeated twice); two copies that share one implementation through a runtime dependency count as one, and same-name helpers with different contracts never count.
- Layers 5 to 8 (census of 59 checkouts, 159 shared names, 89 touching those layers): extract `createStreamingFetch`, `createRefusingFetch`, and `RefusingFetchInterface` (core; consumers `agent`, `ollama`; Checkpoint A amended the consumer names `Transport` to `Fetch` because the helpers return a `fetch` function, and ratified a plain closure factory with a live `signals` list and no `init` parameter). Replace local copies with installed exports: `resolveRoot` (`infer`, `study`), `supportsDirectoryLinks` (`probe`, `test`), `createResourceFactory` for `CallCounter` (`budget`, `ollama`), `readHostLoad` and `computeHostBusy` (`agent`, `contract`). Move the `ollama` export-map helpers onto the vendored `tests/setupDistribution.ts`. Keep local: `reservePort`, `createFixtureServer`, `ScriptedProvider`, `EXTREME_NUMBERS`, `TRICKY_KEYS`, `expectSymbolic`, `createTestDatabase`, the study fixtures, the tiny-model fixtures, the WebMCP double, and the conformance drift helpers. `TLA_*` names stay out of scope while the TLA skill is hardened elsewhere.

## Sequence

1. **A1 adopt.** Run the adoption workers over layers 1 to 4; read `tmp/fleet/<package>.json` for each package.
2. **A2 triage.** Rule each stopped package; read the baseline durations and the case audit flags to rank hardening units.
3. **B1 types.** Edit `@orkestrel/test` types and signatures for § Extraction; stop at Checkpoint A with the scoped typecheck and `scaffold surface` reading.
4. **B2 implement.** After ratification, implement the four helpers with tests and guide rows; run `T2` for `@orkestrel/test`.
5. **B3 review.** One independent pass on the integrated `@orkestrel/test` change.
6. **B4 release.** Publish `@orkestrel/test` on the user's login approval and one-time code.
7. **B5 migrate.** Re-pin `@orkestrel/test` per consumer, delete the local copies, run each consumer's gate chain, commit by explicit paths.
8. **C1 harden.** Run the case audit units ranked by A2, heaviest packages first.
9. **D close.** Report to the user; push on the user's go-ahead per layer.

## Deferrals

| Id | Subject                                                  | Opened     | Trigger                                                               | Reviewed   | Disposition | Evidence                                                                                          |
| --- | -------------------------------------------------------- | ---------- | --------------------------------------------------------------------- | ---------- | ----------- | ------------------------------------------------------------------------------------------------- |
| F1 | `readFileDigest` in lsp and mcp reuses `readCapture`     | 2026-12-19 | the C1 hardening unit for lsp or mcp opens                            | 2026-12-19 | HOLD (count=1) | `readCapture` is async, refuses relative paths, and documents a screenshot; both packages read their model at import |
| F2 | `upgradeRequest` in mcp and server reuses `requestUpgrade` | 2026-12-19 | a design round rules request headers and a claimed-arm status for `UpgradeOptions` | 2026-12-19 | HOLD (count=1) | mcp `tests/src/server/factories.test.ts` reads `Sec-WebSocket-Key`, which `requestUpgrade` does not expose |
| F3 | `checkBrandedErrorsAcrossCopies` in qualifier, rater, relation | 2026-12-19 | a scaffold design round on `tests/setupDistribution.ts` opens         | 2026-12-19 | HOLD (count=1) | the helper reads `DistributionStage`, which only the scaffold-owned distribution module declares |
| F5 | `infer` holds `@orkestrel/agent` at `^0.0.64` while the fleet publishes `0.0.65` | 2026-12-19 | `@orkestrel/study` publishes a release whose `peerDependencies` range for `@orkestrel/agent` accepts `0.0.65` | 2026-12-20 | HOLD (count=1) | `@orkestrel/infer` `0.0.22` (`f0205b7`) publishes the same `^0.0.64` range; `@orkestrel/study` `0.0.44` declares the optional peer `@orkestrel/agent` `^0.0.64`; `npm install` with `@orkestrel/agent` `^0.0.65` beside `@orkestrel/study` `^0.0.44` exits with ERESOLVE |
| F8 | `browser` `holdDirectoryRemoval` rung `chmod 0o500` on the parent is unmeasured for a non-root user | 2026-12-20 | a run of `tests/src/server/BrowserMCPServer.test.ts` as a non-root user succeeds, with `tmp/runs` and the `node_modules` caches writable by that user | 2026-12-20 | HOLD (count=1) | the root run holds through `chattr +i`; the helper keeps a rung only when a throwaway sibling probe refuses removal, so an ineffective rung skips the case and never passes it |
| F9 | `probe` `reports a missing workspace compiler from start` skips on a host that resolves `typescript` through `NODE_PATH` | 2026-12-20 | the stage resolves the workspace compiler through a child process that drops `NODE_PATH`, or a host without a global `typescript` runs the case | 2026-12-20 | HOLD (count=1) | `TypeStage` resolves in-process and Node reads `NODE_PATH` once at start, so the test cannot drop it; the case skips through `context.skip` with a stated reason |

## State

- 2026-12-19: the target release is scaffold `0.0.172`; A1 closed with every layer 1 to 4 package adopted and committed locally (`wgsl` and `test` already carried `0.0.172`); `server` carries one `test` failure that predates adoption; it is a Node-version dependence, not a race, and sits in deferral F4.
- Rulings: adoption raised runtime `dependencies` ranges in `rater`, `guide`, `program`, `msg`, and `template` to current fleet releases; ruled routine. `database` needed `await teardown.destroy()` in `tests/setupServer.test.ts` for `@orkestrel/test` `0.0.63`.
- B1 closed: the Checkpoint A reviewer amended the signatures (required `time`, one aggregate refusal, `keyed`, worklist with a visited set, `isFunction` narrowing). The Orchestrator added `settleHeap` as a fifth export because `middleware` and `router` carry the same body; `architecture.md` § Centralize any pattern repeated twice sets the stop line, so two consumer packages qualify.
- B2 closed: `buildMatrixTransitions`, `replaceMatrixObserved`, `collectTexts`, `readCollector`, `settleHeap`, and `TextCollectionOptions` landed in `@orkestrel/test` with tests and `guides/test.md` rows; seven single-point mutations each reddened the mirrored test file.
- B3 closed: the independent reviewer amended the migration notes and the test and wording gaps; the amendments are applied, and three previously surviving mutants now redden their mirrored tests. Migration rulings: `reason` calls `collectTexts(rest, { keyed })` without `exclude`; `rater` passes `{ exclude: ['trace'] }`; `program` and `qualifier` drop their copies and accept that the helper skips a repeated array or record reference.
- Gate chain closed: `format:check`, `lint:check`, `check`, `build`, `test:policy`, `test:config`, `test:setup`, `test:guides`, `test:tree`, and `test:src` each exited 0 in `@orkestrel/test`.
- `@orkestrel/test` release commit `10b2e18` (`Release 0.0.64`) carried the five helpers, their tests, the guide rows, and the version bump; it is local and unpushed, and `test:distribution -- --mode release` exited 0 on it (11 passed, 4 skipped). The fetch doubles amended it into `7bd33fc`.
- Ruling 2026-12-19: the user reported layers 5 and 6 and part of layer 7 complete, but origin `main` showed `agent` and `capture` on scaffold `0.0.172` with `tests/fixtures/tla/*.tla.ts` and no change in the other layer 5 to 8 packages; the user ruled that the Orchestrator adopts scaffold `0.0.172` in `browser`, `interpret`, `pdf`, `probe`, `infer`, `ollama`, `toolbox`, `study`, and `train`. `foundry` (layer 8) stays out of scope. Hardening and helper migration stay on layers 1 to 4. No `orkestrel-tla` skill exists under `.agents/skills/` in scaffold or any checked package.
- Layer 5 to 7 adoption of scaffold `0.0.172`: `interpret`, `ollama`, `pdf`, `infer`, `toolbox`, `train`, and `study` are committed locally; `infer` and `train` carry a tolerated `test` gate because the host offers no WebGPU adapter; `study` passed on a second run after one load-sensitive failure; `infer` carries the hold in deferral F5.
- Reconcile 2026-12-19: the user published `browser` `0.0.46`, `pdf` `0.0.15`, and `probe` `0.0.39` on scaffold `0.0.172`; the superseded local adoption of those three was replaced by fresh clones of origin `main`, `pdf` took one catalog refresh commit, and `browser` and `probe` need no commit; deferral F7 holds their Linux-only test failures. The six other layer 5 to 7 packages each took a second local commit that moves their dependency floors and guide mirrors to the three releases; every tree is clean.
- Reconcile 2026-12-20: the user published the layer 1 to 6 releases listed in the 2026-12-20 message; every published package other than `infer` and `toolbox` stands one or two local commits ahead of origin `main` and none behind, and those commits carry catalog refreshes and the `@orkestrel/test` `^0.0.63` floor. `infer` `0.0.22` (`f0205b7`) and `toolbox` `0.0.45` (`a61123e`) stood behind origin, so each took a fresh clone. `toolbox` passes the five gates (`test` 647, 216, 701, 36, and 14 tests) with no commit, and its `@orkestrel/workflow` `^0.0.39` migration closed deferral F6. `infer` took one local commit (`b671bab`) that refreshes the catalog and three guide mirrors; origin `0.0.22` publishes the same agent `^0.0.64` range as deferral F5, and `test` fails 209 WebGPU cases on this host.
- Fetch doubles 2026-12-20: Checkpoint A ruled `amended`; `createRefusingFetch`, `createStreamingFetch`, and `RefusingFetchInterface` joined `@orkestrel/test` `0.0.64` (release commit `5b40753` in the `test` checkout, local and unpublished). The integrated review ruled `amended` because `typescript.md` § Bindings (Entity state) outranks the Checkpoint A closure form. A class form failed `test:guides` on the barrel and inventory lists, so `createRefusingFetch` records each request init signal through `createRecorder` and `signals` returns a fresh list on every read. The summaries state that only a request init signal is read, and a pin records that a `Request` input signal is not read. The guide has three Surface rows and one Limits row; six mutations over four rounds on the final form reddened mirrored tests; the verifier gate chain on `5b40753` exited 0 for all 11 gates (`test:src` 1328 passed, `test:guides` 57 passed, `test:distribution` release 11 passed).
- Linux ruling 2026-12-20 (user: fix the Linux issues): platform-neutral rewrites replaced the Windows-only holds and Node-version dependences; no unconditional skip landed. `foundry` `5ab5640` writes a `0o600` key file for `SealGuard` and an encoded-slash `file:` locator for `LakePipeline` (full `test` gate exit 0). `server` `42aa971` reads the queued pipelined body failure as the Node parser reports it and passes on Node 22.18.0, 22.23.5, 24.0.0, 24.15.0, 24.16.0, and 24.18.0; deferral F4 closed. `probe` `9fdda54` drops `NODE_PATH` for spawned children, uses absolute scratch paths in the FIFO case, and skips the in-process missing-compiler case only where the host resolves `typescript` globally (deferral F9). `browser` `47cf03e` holds a directory against removal through `holdDirectoryRemoval` (child working directory, read-only parent, then `chattr +i`, each proven by a sibling probe; deferral F8). Deferral F7 closed.
- Next action: ask the user for the npm login approval before B4 (publish `@orkestrel/test` `0.0.64`), then finish the layer 5 to 7 performance audit; after publish, refresh the scaffold mirrors of `guides/test.md` and start B5 consumer migrations, where `ollama` also deletes the `RefusingTransport` import in `tests/setupServer.test.ts` and its `toBeInstanceOf` case.
