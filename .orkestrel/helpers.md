# Extracted test helpers and consumer cleanup tracker

Tracks general-use test helpers added to `@orkestrel/test`, local duplicates slated for removal after the next `@orkestrel/test` release, and setup exports missing coverage in their matching `tests/setup*.test.ts` file.

## Standing campaign rules

- Centralize all local test helpers in `tests/setup.ts`, `tests/setupServer.ts`, or `tests/setupBrowser.ts` and test every exported helper in its matching `tests/setup.test.ts`, `tests/setupServer.test.ts`, or `tests/setupBrowser.test.ts`.
- Extract general-use helpers into `@orkestrel/test` as we go instead of repeating them across packages.
- Repin `devDependencies` and delete local copies in consumers after `@orkestrel/test` releases; never republish already-published packages for test-only helper cleanup.

## Extracted `@orkestrel/test` helpers

| Helper                 | Module                         | Commit    | Release status       |
| ---------------------- | ------------------------------ | --------- | -------------------- |
| `dropMatrixRow`        | `src/core/matrices/helpers.ts` | `a294ed5` | Published (`0.0.47`) |
| `replaceMatrixRow`     | `src/core/matrices/helpers.ts` | `a294ed5` | Published (`0.0.47`) |
| `replaceMatrixOutcome` | `src/core/matrices/helpers.ts` | `a294ed5` | Published (`0.0.47`) |
| `replaceMatrixWhy`     | `src/core/matrices/helpers.ts` | `a294ed5` | Published (`0.0.47`) |
| `appendMatrixConflict` | `src/core/matrices/helpers.ts` | `a294ed5` | Published (`0.0.47`) |
| `buildMatrixSubjects`  | `src/core/matrices/helpers.ts` | `a294ed5` | Published (`0.0.47`) |
| `filterMatrixRows`     | `src/core/matrices/helpers.ts` | `53f35d1` | Published (`0.0.47`) |

## Per-package replacement and setup-test cleanup inventory

All 24 Layer 0–Layer 2 repositories (`contract` `96f07a2`, `abort` `cbcc22d`, `budget` `9e91c72`, `emitter` `efaa6ae`, `html` `09eb5a6`, `indexeddb` `c077387`, `jsonrpc` `caf0403`, `ndjson` `fd69e49`, `sqlite` `0fb3a77`, `timeout` `df31f3f`, `console` `47754f6`, `csv` `6b9e1c0`, `database` `8cf6a21`, `form` `020524b`, `markdown` `25cce93`, `msg` `f740d52`, `pool` `b91137d`, `process` `fe638dd`, `reason` `b83b208`, `router` `cd46407`, `sse` `35da5b7`, `table` `9418b4e`, `tool` `0211ad3`, `websocket` `52f211d`) plus `template` (`06d41bc` / `498e814` in Layer 3B) completed repin to `@orkestrel/test@^0.0.47`, removed local duplicate matrix helpers, closed all remaining `tests/setup*.test.ts` coverage gaps (`0` missing exports), and passed `format:check` / `lint:check` / `check` / `npm test`.

No tracked consumer matrix helper duplicates remain.

## Queued general-use extraction candidates

- Streaming chunk helpers (`feedAll`, `chunkings`, `partition`) duplicated across `ndjson/tests/setup.ts` and `sse/tests/setup.ts` (evaluate during `L3B` / `L4`).
- Node subprocess probes (`runNodeScript` in `console/tests/setupServer.ts`, `runNodeProbe` in `database/tests/setupServer.ts`).
- Child-process cleanup helpers (`killPidIfPositive`, `killChildIfAlive` in `process/tests/setupServer.ts`).
