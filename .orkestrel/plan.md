# Fleet scaffold, test, and matrix campaign

## Goal and exit criterion

Run a full release-wave campaign across every remaining catalog package (`L0`–`L7`) in `wave.ts --visit` mode: retain foreign dev-tool upgrades (`vite ^8.4.0`, `vitest ^5.1.2`, `oxlint ^1.96.0`, `oxfmt ^0.81.0`, `@types/node ^24.19.4`, `@microsoft/api-extractor ^7.60.2`), repair any `scaffold` `0.0.149` test-lint diagnostics (`policy/no-malformed-title`, `policy/no-branched-case`, `vitest/*`) per package, adopt `@orkestrel/scaffold` `^0.0.149` and `@orkestrel/test` `^0.0.46` (plus published upstream layers), extract explicit state-transition or multi-axis Markdown matrices (`tests/fixtures/matrices/<scope>.md`) where stateful lifecycles or multi-door logic gain correctness without penalizing hot paths, and publish every moved layer (`L0` -> `L7`) on npm.

Exit criterion: every catalog package passes `scaffold audit` exit `0`, `lint:check`, `check`, `build`, `test`, and `test:distribution -- --mode release`; every selected stateful package passes structural, transition-model (`scanMatrixTransitions`), catalog (`scanMatrixUnlisted`), case-parity (`scanMatrixCases`), idle-row (`scanMatrixIdle`), and planted-control proofs; every moved layer publishes and serves on npm and pushes to `main`.

## Rulings

- `2026-11-30`: User ruled full `wave.ts --visit` release wave (including foreign tool upgrades forcing downstream publishes from `L0` `@orkestrel/contract` `0.0.28` upward through `L7`), pausing per layer for OTP upload approval.
- `2026-11-30`: Always run `git fetch origin && git pull --ff-only origin main` on a repository before visiting or editing it.
- `2026-11-30`: Inspect the actual `compare.ts` diff whenever `compare.ts` exits `3` with no `src/` or runtime dependency change; publish only for material semantic or dependency changes, never for cosmetic bundler literal formatting (such as Vite `8.4.0` hex vs decimal integer literals).
- `2026-11-30`: Keep hot paths free of runtime state-machine overhead; evaluate stateful and multi-axis packages for test-only Markdown decision and transition matrices under `tests/fixtures/matrices/`. Documented across `scaffold` doctrine in local commit `98e9a30da`.
- `2026-11-30`: Centralize and deduplicate test helpers in `tests/setup*.ts`, cover every exported helper in its matching `tests/setup*.test.ts`, extract general-use helpers into `@orkestrel/test`, and track all extractions and pending consumer replacements in [helpers.md](helpers.md) without forcing republishes of already-published packages.

## Governing skills

- Fleet alignment and live-state checks: `.agents/skills/orkestrel-align/SKILL.md`, `.agents/skills/orkestrel-align/references/fleet.md`
- Topological adoption, overwrite, self-pin sweep, and bump ruling: `.agents/skills/orkestrel-publish/SKILL.md`, `.agents/skills/orkestrel-publish/references/wave.md`
- Implicit state-machine extraction and matrix verification: `.agents/skills/orkestrel-matrix/SKILL.md`

## Layer order and matrix triage

Baseline already published (`2026-11-30`): `@orkestrel/test` `0.0.46` (plus local unreleased helpers commits `a294ed5` and `53f35d1` adding `dropMatrixRow`, `replaceMatrixRow`, `replaceMatrixOutcome`, `replaceMatrixWhy`, `appendMatrixConflict`, `buildMatrixSubjects`, and `filterMatrixRows`, tracked in [helpers.md](helpers.md)), `@orkestrel/scaffold` `0.0.149` (local unpushed doctrine commit `98e9a30da`; post-release adoption queued in `L3`).

### Layer 0 and Layer 1 scope

| Package     | Layer | Strategy                               | Reason                                                               |
| ----------- | ----- | -------------------------------------- | -------------------------------------------------------------------- |
| `contract`  | L0    | Adopt + `compiler.md`, `lazy.md`, `shape-pass.md` | Compile-time lifecycles and refusal precedence off hot paths; surfaced uncaptured `.pop()` defect fixed in `3d9ef8d` |
| `abort`     | L1    | Adopt + `abort.md`                     | Test-only `Abort` lifecycle, signal state, reason propagation, and disposal |
| `codec`     | L1    | Adopt `scaffold` + `test`              | Pure stateless mark/string helpers                                          |
| `emitter`   | L1    | Adopt + `emitter.md`                   | Test-only `active`/`destroyed` transitions across listeners and emit       |
| `html`      | L1    | Adopt + `html.md`                      | Test-only `HTMLStream` / `HTMLParse` streaming state and sanitization rules |
| `jsonrpc`   | L1    | Adopt + `jsonrpc.md`                   | Test-only JSON-RPC 2.0 message classification matrix                        |
| `ndjson`    | L1    | Adopt + `ndjson.md`                    | Test-only `NDJSONParser` chunk framing, newline, blank-line, flush matrix   |
| `timeout`   | L1    | Adopt + `timeout.md` transition matrix | Test-only timer lifecycle (`idle`, `armed`, `expired`, `parent-aborted`)    |
| `budget`    | L1    | Adopt + `budget.md` transition matrix  | Test-only charge/exhaustion lifecycle (`open`, `exhausted`, `parent-aborted`) |
| `sqlite`    | L1    | Adopt + `sqlite.md` transition matrix  | Test-only connection/transaction lifecycle (`disconnected`, `connected`, `transacting`) |
| `indexeddb` | L1    | Adopt + `indexeddb.md` matrix          | Test-only database open/upgrade/close and transaction lifecycle             |

### Layer 2 triage (COMPLETE — published and pushed)

All 14 true Layer 2 packages published, confirmed served on npm, and pushed to `origin/main` (`template` moved to Layer 3 because it runtime-depends on `@orkestrel/markdown`):

- **Stateful / multi-axis (`L2` test-only matrices implemented):** `console` (`console.md` 64 rows), `csv` (`csv.md` 36 rows), `database` (`database.md` 23 rows + `cursor.md` 14 rows), `form` (`form.md` 71 rows), `markdown` (`markdown.md` 37 rows), `msg` (`msg.md` 32 rows), `pool` (`pool.md` 26 rows), `process` (`process.md` 29 rows), `reason` (`reason.md` 29 rows), `router` (`router.md` 40 rows + `navigator.md` 32 rows), `sse` (`sse.md` 25 rows), `table` (`table.md` 116 rows), `tool` (`tool.md` 24 rows), `websocket` (`websocket.md` 35 rows; surfaced RFC 6455 closing-state `PING` auto-pong fix in `src/server/NodeWebSocket.ts`).

Higher layers (`L3`–`L7`, including `template`, `@orkestrel/test@0.0.47`, and `@orkestrel/scaffold` in `L4`) are queued next.

## State

`2026-11-30`:
- `scaffold` doctrine updated with the hot-path test-only matrix rule in local `main` commit `98e9a30da`.
- `test` expanded with 7 general-use matrix helpers (`dropMatrixRow`, `replaceMatrixRow`, `replaceMatrixOutcome`, `replaceMatrixWhy`, `appendMatrixConflict`, `buildMatrixSubjects`, `filterMatrixRows`) across local `main` commits `a294ed5` and `53f35d1`; replacement map recorded in [helpers.md](helpers.md).
- `L0`: `@orkestrel/contract` `0.0.28` published, served on npm, and pushed to `origin/main`.
- `L1`: all 10 packages (`abort@0.0.21` `390a37f`, `budget@0.0.22` `da60a51`, `codec@0.0.14` `529f63a`, `emitter@0.0.20` `b287617`, `html@0.0.20` `727ef52`, `indexeddb@0.0.22` `fa66f7d`, `jsonrpc@0.0.7` `571c792`, `ndjson@0.0.21` `fb10be1`, `sqlite@0.0.22` `de55b41`, `timeout@0.0.21` `aad8d33`) published, confirmed served on npm, and pushed to `origin/main`.
- `L2`: all 14 packages (`console@0.0.24` `c1f0ec4`, `csv@0.0.18` `cce41f7`, `database@0.0.30` `e1cc966`, `form@0.0.22` `880b6fa`, `markdown@0.0.25` `1325cb7`, `msg@0.0.21` `e74fbea`, `pool@0.0.25` `1df2833`, `process@0.0.24` `a63ba81`, `reason@0.0.23` `3247459`, `router@0.0.26` `902fa14`, `sse@0.0.18` `56f1a63`, `table@0.0.21` `2e10a92`, `tool@0.0.27` `ac16912`, `websocket@0.0.23` `c96be3d`) published, confirmed served on npm, and pushed to `origin/main`.
- `L3A`: `@orkestrel/test@0.0.47` (`82291d5`) published, confirmed served on npm, and pushed to `origin/main` after fixing all 57 `scaffold@0.0.149` test-lint diagnostics (`63c2e6d`) and covering 100% of `tests/setup*.ts` exports (`setup.ts` 23, `setupServer.ts` 54, `setupBrowser.ts` 26).
- `L0–L2 cleanup`: all 24 published `L0`–`L2` consumer packages repinned to `@orkestrel/test@^0.0.47`, deduplicated against `@orkestrel/test`'s matrix helpers, verified at `0` missing `tests/setup*.test.ts` exports and `npm test` green, and pushed to `origin/main`.
- `L3B`: all 11 packages (`guide@0.0.35` `8208890`, `lsp@0.0.19` `9ab3970`, `qualifier@0.0.27` `36aece8`, `queue@0.0.27` `2c6bcce`, `rater@0.0.27` `6b1cf33`, `relation@0.0.29` `1366db7`, `sea@0.0.27` `7f5593b`, `server@0.0.32` `9d931fd` including `Server.ts` `starting` + `destroy` hang fix, `template@0.0.19` `498e814`, `terminal@0.0.30` `cdd4d88`, `workspace@0.0.23` `d92b62f`) published, confirmed `served: true` on npm, and pushed to `origin/main`.
- `L4A` (`2026-12-01` — published, confirmed `served: true` on npm, and pushed to `origin/main`): all 7 non-scaffold L4 packages (`capture@0.0.13` `97a2a07`, `interpret@0.0.29` `1a8f986`, `mcp@0.0.47` `048c5e9`, `middleware@0.0.38` `45973fe`, `program@0.0.26` `52dad6e`, `worker@0.0.27` `7ad9392`, `workflow@0.0.33` `5ccda2c`).
- `L4B` (`2026-12-01` — staged locally on `main`, awaiting OTP): `@orkestrel/scaffold@0.0.150` verified cleanly via `steps.ts --journal tmp\units\release-0.0.150` (`exit: 0`, including `test`, `test-templates`, and `test-distribution -- --mode release`), `scaffold surface` `0` collisions, `pins.ts` `0` hits, and `compare.ts` `material: true` (`286` entries compared).
- `L5` (`2026-12-01` — prepared offline against local tarballs in `tmp/packs/`): `agent@0.0.50` (`eea16455`), `brief@0.0.23` (`ef25218`), `browser@0.0.37` (`a17c3d2`), `probe@0.0.34` (`518808f`).
- `L6` (`2026-12-01` — prepared offline against local tarballs in `tmp/packs/`): `ollama@0.0.47` (`531f67b7`), `toolbox@0.0.38` (`05e8572c`, including `@orkestrel/relation@^0.0.29` `RepositoryInterface`/`.repository()` fix in `src/core/helpers.ts`).
- Remaining published catalog layers (`8` packages across `L4B`–`L7`; `veneer`, `learn`, `supervisor`, `tactica`, and `train` are unpublished local repos):
  - `L4B` (`1`, staged): `scaffold@0.0.150`
  - `L5` (`4`, prepared offline): `agent@0.0.50`, `brief@0.0.23`, `browser@0.0.37`, `probe@0.0.34`
  - `L6` (`2`, prepared offline): `ollama@0.0.47`, `toolbox@0.0.38`
  - `L7` (`1`, next offline prep): `study@0.0.30`

## Sequence

1. Publish `@orkestrel/scaffold@0.0.150` (`L4B`) with OTP, confirm `served: true`, and push `origin/main`.
2. Prepare `L7` (`study`) offline against `tmp/packs/` (if not yet prepared), then clean up local `file:` pins and repin `@orkestrel/scaffold@^0.0.150` layer by layer as `L5` -> `L6` -> `L7` publish with OTPs.
