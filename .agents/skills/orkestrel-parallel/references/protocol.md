# Parallel execution and peer-board protocol (Protocol 2)

Detailed store layout, Dekker `--solo` admission, static heavy scheduler, `board.ts` hook contracts, and five-point alert injection reference for `orkestrel-parallel`.

## Zero-rename NTFS-safe store layout

`lane.ts` (`PROTOCOL = 2`) and `board.ts` (`BOARD_PROTOCOL = 2`) avoid `renameSync` and fixed mutable lock files so antivirus scanners and open handles on Windows cannot trigger `STATUS_DELETE_PENDING` or `EPERM`. Every durable record is created exclusively (`{ flag: 'wx', mode: 0o600 }`) or staged under `stages/` and published atomically with `linkSync` to a monotonic 12-digit sequence or `<epochMs>-<uuid>` name. Protocol 1 records are refused with exit `75`.

### Lane store (`~/.orkestrel/lane`)

| Path                                  | Purpose                                                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `limits.json`                         | Calibrated host `slots`, `budget`, and `threshold` written by `lane.ts --calibrate`                  |
| `<12-digit-seq>.ticket`               | Immutable Protocol 2 `Ticket` hard-linked from `stages/<token>.stage`                                |
| `<12-digit-seq>.run`                  | Immutable run-start marker created with `{ flag: 'wx' }`                                             |
| `stages/<token>.stage`                | Transient staging file paired with owner IPC socket or Windows named pipe                            |
| `claims/<12-digit-seq>-<token>.claim` | Sub-2 ms admission critical section; lowest live `seq` proceeds, dead owners reclaimed on probe fail |
| `holds/{heavy,solo,light}-<seq>.hold` | Monotonic active hold markers written inside `claims/` and paired with owner IPC endpoint            |
| `releases/<12-digit-seq>.json`        | Immutable `HeavyState` linked before unlinking heavy or solo hold; pruned best-effort to top 3       |
| `history/<key>/`, `families/<key>/`   | Per-command and per-family run `Outcome` records; pruned to 7 d and 2,048 keys                       |
| `sockets/<token>.sock`                | POSIX Unix socket (`\\.\pipe\orkestrel-lane-<token>` on Windows)                                     |

### Board store (`~/.orkestrel/board`)

| Path                                              | Purpose                                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `stages/<uuid>.stage`                             | Transient stage (`{ flag: 'wx', mode: 0o600 }`, `<= 8,192 B` serialized JSON)            |
| `messages/<12-digit-seq>.json`                    | Immutable `BoardEntry` linked from `stages/<uuid>.stage`                                 |
| `waiters/<uuid>.json`                             | Active `--wait` or `--watch` listener metadata (`{ flag: 'wx' }`)                        |
| `sessions/<sha256(session)>/seen/<seq>.json`      | Immutable per-sequence seen marker (`{ flag: 'wx', mode: 0o600 }`)                       |
| `sessions/<sha256(session)>/acked/<seq>.json`     | Immutable per-sequence critical acknowledgment marker (`{ flag: 'wx', mode: 0o600 }`)    |
| `sessions/<sha256(session)>/checked`              | Timestamp marker for opt-in `PreToolUse` 30,000 ms throttle                              |
| `roster/<sha256(name)>/<15-digit-ms>-<uuid>.json` | Immutable `--join` heartbeat; older heartbeats pruned best-effort                        |
| `sockets/<uuid>.sock`                             | POSIX waiter socket (`os.tmpdir()/ork-b-*` fallback if path > 100 B; Windows named pipe) |

## Calibration, classification, and `lane.json`

- Generate `limits.json` with `lane.ts --calibrate`; `scanLimitsProblems` requires `threshold <= budget` on cores, memory, and processes and warns when `threshold * slots > budget`.
- Unproven light runs reserve `min(threshold, floor(budget / slots))` per dimension (cores, memory, processes).
- `lane.ts` seeds read-only `scaffold audit` and `scaffold surface` (`SCAFFOLD_LIGHT_VERBS`) as light alongside format, lint, type checks, and single-file tests.
- Studies, journeys, captures, live-service suites, distribution suites, whole `browser`/`vue`/`styles` faces, benchmarks, release chains, and `mutate.ts` (`--restore` included) always classify heavy.
- Mapped monolithic commands declared in `lane.json` auto-expand into sequential `LanePart` steps without a separate CLI flag; individual unit caps default to `300 s`, windows to `900 s`.
- When `ORKESTREL_PROGRESS_FILE` is unset in a git checkout ignoring `tmp` whose Vite config names `createProgressPlugin`, `lane.ts` injects `tmp/runs/lane-<started>-<token>.jsonl` and prunes past 7 d or 128 files.

## Dekker two-phase `--solo` and static scheduler

- **Directory-blocked light ticket:** Parks on an earlier live ticket sharing its real `cwd` when either carries `edits: true` before entering `claims/`, consuming zero host light slots.
- **Dekker light admission:** Inside `claims/`, verifies zero live `holds/solo-*.hold`, checks `fitsBudget` and `liveLightHolds < limits.slots`, writes `holds/light-<seq>.hold` (`wx`), and releases `.claim`.
- **Dekker solo admission:** Queues in the heavy scheduler while light lanes keep running; after winning `holds/solo-<seq>.hold`, drains all existing `holds/light-*.hold` IPC endpoints before spawning.
- **Solo caps and cooldown:** `--solo` requires `--reason timing` (`300 s` cap) or `--reason device` (`600 s` cap), enforces a `1,800 s` cooldown (`SOLO_COOLDOWN_MS`), and auto-posts a `solo` board notice.
- **Static cycle-free heavy scheduler:** Evaluates queued heavy tickets against fixed `last?: HeavyState` (`MAX_WAIT_PROMOTE_MS = 120_000`, `BATON_GRACE_MS = 3_000`):
  - `isStarving`: `last !== undefined && (last.ended - ticket.published) >= 120_000`
  - `isSameSession`: `last !== undefined && ticket.session === last.session ? 1 : 0`
  - `spanRank`: `{ short: 0, standard: 1, long: 2 }[span] + (solo !== undefined ? 3 : 0)` (solo sorts after non-solo within the same starvation tier)
  - Winner minimizes `(isStarving ? 0 : 1, isStarving ? seq : isSameSession, spanRank, seq)`.

## Board protocol, priorities, and TTLs

- Priorities: `critical` (default for `stop`, `hold`, `directive`), `active` (default for `solo`, `window`, `withdraw`, `handoff`, `request`, `alert`, and `@mention` posts unless `--plain`), and `passive`.
- `--post --category solo` is refused with exit `64` unless both `ORKESTREL_LANE_SOLO=1` is set and a valid live `solo-*.hold` JSON record exists.
- The `solo-*.hold` record sits in the lane holds directory under `ORKESTREL_LANE_ROOT` (or the sibling `lane` holds folder); `lane.ts` posts `solo` notices.
- Single-line sanitized `--text` caps at `1,024 B`; serialized stage JSON caps at `8,192 B`. Secret files, alternate data streams, credential paths, and credential patterns in text refuse with exit `64`.
- Default TTLs: `900 s` for `solo` and `withdraw`; `7,200 s` for `stop`, `hold`, `directive`, `window`, `handoff`, `request`, and `alert`; `86,400 s` uncategorized; `604,800 s` (7 d) ceiling.
- `--to NAME` (repeatable), `--checkout DIR`, `--repository DIR`, and `@mentions` scope delivery; `--strict` refuses unknown `--to` names not in `roster/`; `--supersede SEQ` settles an earlier entry explicitly.
- `--peek` reads or waits without writing `seen/`; `--watch` streams matching entries until `--cap`; `--check` exits `2` on unseen alerts.
- `--ack SEQ` records `acked/` for `critical` entries; `--join` writes a roster heartbeat.
- Write-side pruning retains up to 512 entries (keeping all unexpired `critical`/`active` entries and settled lock pairs), deletes orphaned `.stage` files older than `60 s`, and prunes idle session directories after 7 d.

## Hook contracts (`--hook claude|gemini|generic`)

- **Identity precedence:** `--as > ORKESTREL_SESSION > stdin.session_id > normalizeDirectory(stdin.cwd ?? process.cwd())`. Never rely on `CLAUDE_ENV_FILE`.
- **Fail-open bound:** Every hook mode runs asynchronously under a `3,000 ms` timeout guard; missing identity, symlinked or unreadable store, or write errors exit `0` (`{}` on stdout for `gemini`).
- **Delivery and replay:** Excludes self-posts and persists `seen/` before output. On `SessionStart` (`compact` or `resume`), replays un-acked `critical` entries and active `solo` or `window` locks.
- **`claude` (live-probed on `win32`, `claude.exe`):** Handles `SessionStart`, `UserPromptSubmit`, `Stop`, and opt-in `PreToolUse`.
- **`claude` channels and defaults:** Writes `stdout` (exit `0`) on start, prompt, and `PreToolUse`, and `stderr` (exit `2`) on `Stop`. Default `.claude/settings.json` omits `PreToolUse` (p95 `66.66 ms > 50 ms`).
- **Opt-in `PreToolUse` throttle:** Throttles checks at `30,000 ms` using `sessions/<sha256>/checked`.
- **`gemini` (fixture-tested in `board.test.ts`; unprobed live):** Emits `{"systemMessage":"..."}` to `stdout` when alerts exist or `{}` when clean, exiting `0`.
- **`generic` (fixture-tested in `board.test.ts`; unprobed live):** Emits plain alert lines to `stdout` when alerts exist or nothing when clean, exiting `0`.

## Five-point alert injection

Peer-board alerts reach active sessions at five integration points; four scripts carry byte-identical fail-open inline `readBoardAlerts` verified by `tests/tree.test.ts` (missing store returns empty `alerts: []` with exit `0`):

1. **`board.ts --hook`** — injects unseen `critical` and `active` alerts at turn boundaries (`SessionStart`, `UserPromptSubmit`, `Stop`, opt-in `PreToolUse`).
2. **`lane.ts`** — prints matching alerts at arrival, release, `--status`, and `--history`; refuses run arrival with exit `75` on an active matching board `stop`.
3. **`.agents/skills/orkestrel-dispatch/scripts/launch.ts`** — reads board alerts before spawning and refuses launch with exit `75` on an active matching `stop`.
4. **`.agents/skills/orkestrel-dispatch/scripts/brief.ts`** — prints active `critical` alerts to `stderr` during `--check` and exits `4` on an active matching `stop`.
5. **`.agents/skills/orkestrel-dispatch/scripts/receipt.ts`** — prints active `critical` alerts to `stderr` before a green cache hit and treats a matching `stop` as a cache miss.

## Script exit codes

| Script     | Exit codes                                                                                                                                                                                                        |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lane.ts`  | Child exit (`1` on signal), `64` usage/role/chain/`--solo` preflight/cap > window, `69` light breach, `70` cleanup failure, `75` board `stop`/foreign protocol/solo cooldown/store fault, `124` cap, `127` ENOENT |
| `board.ts` | `0` clean, fail-open hook, or `--watch` cap, `2` `--check` alerts or `--hook claude` `Stop` alert, `64` usage/secret/agent `solo`/`--strict` target, `75` non-hook store or ownership fault, `124` `--wait` cap   |
| `cases.ts` | `0` report matches, `2` unreadable Vitest JSON report, `3` case mismatch or failed collection, `64` usage                                                                                                         |
