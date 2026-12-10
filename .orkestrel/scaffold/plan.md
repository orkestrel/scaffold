# Debrief Redesign: Protocol 2 Lane, Board, Work Loop, Deferrals, and Policy Gates

## Goal

Move every host coordination, chunking, scoping, and deferral rule into mechanical CLI and policy refusals across `lane.ts`, `board.ts`, `brief.ts`, `launch.ts`, `receipt.ts`, `deferral.ts`, and `tests/setupPolicy.ts`, and compress standing instruction files under every automated byte and bullet ceiling.

**Exit criterion:** Protocol 2 lane, board, brief, launch, receipt, and deferral behaviors pass mirrored suites plus the `1,250`-key telemetry replay harness, every policy byte and prose gate passes, independent skeptical closure returns pass, and `@orkestrel/scaffold` builds cleanly for release rollout.

## Repository

`@orkestrel/scaffold`, `https://github.com/orkestrel/scaffold`.

## Governing skills

- `orkestrel-dispatch`: each unit's brief, launch, receipt, and acceptance.
- `orkestrel-falsify`: independent review of contracts and risky seams.
- `orkestrel-parallel`: lane serialization, host board protocol, and two-tier work loop.
- `orkestrel-publish`: release preparation and multi-repo adoption wave.

## Rulings

- 2026-12-09, synthesized Fable 5.2, Carbon, probes, and user A1–A3 rulings:
  - **NTFS zero-`renameSync` store:** Replace `heavy-last.json`, `cursor.json`, fixed `heavy.hold`, and fixed `light-alloc.lock` with monotonic `{ flag: 'wx' }` / `linkSync` sequence files (`claims/`, `holds/`, `releases/`, `sessions/<sha256>/{seen,acked}/`, `roster/<sha256>/`) and kernel-closed IPC reclamation.
  - **Protocol 2 cutover:** Bump `PROTOCOL = 2` and `BOARD_PROTOCOL = 2` with zero v1 shims; use `tmp/v1/lane.ts` for scaffold dev until quiescent cutover; preserve `limits.json` and `history/`; calibrate `16`-CPU/`127.73 GiB` host (`slots: 4`, `budget: 12c / 32 GiB / 80p`, `threshold: 90s / 3c / 8 GiB / 20p`) and `computeUnprovenFootprint`.
  - **Board surface & hooks (A3):** `lane.ts` auto-posts/retracts host `solo` notices (`board.ts` refuses agent `solo` exit `64`); full modes (`--watch`, `--peek`, `--origin`, `--supersede`, `--hook claude|gemini|generic`); keep `SessionStart`/`UserPromptSubmit`/`Stop` hooks (`PreToolUse` opt-in at `30_000 ms` inside `board.ts`, omitted from `.claude/settings.json`); 4-script inline `readBoardAlerts` (`lane.ts`, `launch.ts`, `brief.ts`, `receipt.ts`) verified byte-equal in `tests/tree.test.ts` over `tests/fixtures/boards/`.
  - **Deferrals (A1):** Standalone `.agents/skills/orkestrel-dispatch/scripts/deferral.ts` (`--check PATH [--final] [--json]`) + `brief.ts --check BRIEF --deferrals PATH` enforcing `## Deferrals` (`PROMOTE | HOLD (count<3) | KILL`).
  - **Instruction policy gates & catalog (A2):** Enforce `POLICY_CEILINGS` (`20 KB` rules/`orkestrel.md`/references, `16 KB` skills, `12 KB` `AGENTS.md`/`orchestration.md`, `8 KB` orchestration subpages), `240`-char bullets, date ban outside `.agents/platforms/*.md`, filler/duplicate gates, and `Materializer.#recatalog` 3-column table + `### Dependencies` bullet list (`~13.5 KB` formatted under `oxfmt`).

## Sequence

1. **Phase A (Baseline & Synthesis — DONE):** Host calibration, `tests/fixtures/lanes/history.json` (`1,250` keys, `2,126` records), baseline `surface --offline`, initial Checkpoint A naming audit, and blind Fable 5.2 + Carbon synthesis (`A1–A3`).
2. **Phase B (Replay Probe & Checkpoint A):** Beat 1 `history.json` 4-arm replay probe pricing `Limits.reserve` and inter-chunk cooldown; Beat 2 real-code Checkpoint A declarations checked by `check:skills`, `check`, `surface --offline`, and independent Claude Opus `checker`.
3. **Phase C (Parallel Checkpoint B Implementation):** 4 disjoint `/swarm` writers (`lane-worker`, `board-worker`, `dispatch-worker`, `policy-worker`), verified at `T0`/`T1` only.
4. **Phase D (Canon Compression, Splits & Build):** 3 disjoint instruction/skill writers + `tests/distribution.test.ts` and `npm run build` (`host.json` + `dist/` sync).
5. **Phase E (Falsify & Chunked T3):** Blind `orkestrel-falsify` audit + mutation proofs + chunked `verifier` `T3` `lane.json` parts (`<= 180 s` each).
6. **Phase F (Release & Cutover):** Publish `@orkestrel/scaffold@0.0.162`, Protocol 1 `hold` + quiescent cutover (archive v1 board store, `lane.js --calibrate`), upgrade `train -> infer -> memory -> agent`, then fleet `L0`–`L7`, and close via `deferral.ts --check .orkestrel/scaffold/plan.md --final`.

## Deferrals

| Id | Subject | Opened | Trigger | Reviewed | Disposition | Evidence |
| --- | --- | --- | --- | --- | --- | --- |

## State

- Phases A–E complete: blind Claude Opus closure audits returned `VERDICT: PASS` (with `5/5` targeted `mutate.ts` kills), and core, bin, server, policy, config, setup, tree, guides, and skills suites passed.
- Carried fleet rows `D-69U4` through `D-69U9` remain tracked in `ROADMAP.md` item 69, clearing `.orkestrel/scaffold/plan.md` for final closeout (`0` open deferrals).
- `@orkestrel/scaffold@0.0.162` staged and committed on `main` for release cutover.
