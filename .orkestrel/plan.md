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

## Extraction

The census (`tmp/units/census-helpers.ts`) counted 81 names exported by two or more packages across 3832 `tests/setup*.ts` exports; none is in the `@orkestrel/test` guide surface. The independent design pass ruled four extractions, each with three or more consumer packages, and the Orchestrator read the consumer bodies at the cited lines.

| Export                   | Environment | Consumers                                                      | Replaces                                                                                      |
| ------------------------ | ----------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `buildMatrixTransitions` | core        | terminal, workspace, pool, queue, sea, sse, mcp                | `buildManagerTransitions`, `buildPoolTransitions`, `buildSSETransitions`, inline equivalents  |
| `collectTexts`           | core        | program, qualifier, reason, rater                              | `collectTexts` (three bodies), `collectStrings` in rater                                      |
| `readCollector`          | server      | middleware, router                                             | `readCollector`                                                                               |
| `replaceMatrixObserved`  | core        | guide, lsp, template                                           | `cloneMatrixCaseWithObserved`                                                                 |

- Keep `settleHeap`, the conformance drift helpers, `drainStream`, wire peers, database fixtures, and path constants local; each has fewer than three consumers or a per-package contract.
- Migrate without a release: `database`, `indexeddb`, `wgsl` bind `WORKSPACE_ROOT` to `resolveRoot(import.meta)`; `mcp` binds `PACKAGE_ROOT` the same way.
- Stop line: extract a name only with three or more consumer packages, because each extraction costs one `@orkestrel/test` release and a re-pin in every consumer.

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

## State

- 2026-12-19: the target release is scaffold `0.0.172`; B1 to B5 wait for A1 to finish in `@orkestrel/test`, because one writer owns each checkout.
- Next action: read `tmp/fleet/*.json` when the adoption workers finish and rule each stopped package.
