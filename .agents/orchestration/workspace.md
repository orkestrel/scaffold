# Working files, dispatch records, and cleanup

`.agents/orchestration.md` points here for `tmp/` layout, dispatch records, and cleanup rules. Apply this page with that file's authority.

## tmp layout

| Directory                           | Holds                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| `tmp/{claude,codex,cursor,gemini}/` | bench briefs, launch scripts, journals, `.err`, last-message, login logs              |
| `tmp/units/`                        | native unit briefs, reports, claims files, unit records, JSONL receipts               |
| `tmp/probes/`                       | `probe` Vitest project/MCP probes and script scratch (`census/`, `lint/`, `mutate/`)  |
| `tmp/type/`                         | `@orkestrel/probe` type-stage mirror (from probe `0.0.28`, carries `tmp/probes` only) |
| `tmp/captures/`                     | screenshots (`page.screenshot()` under `screenshots/`), style snapshots, portfolios   |
| `tmp/browsers/`                     | `browse` server journeys, runs, captures, and `.profiles/`                            |
| `tmp/studies/`                      | `@orkestrel/study` results, gradings, and consumer data (outside `sweep.ts --tmp`)    |
| `tmp/worktrees/`                    | Orchestrator-created worktrees for parallel writers                                   |
| `tmp/reports/`                      | kept Vitest reports by tree key (outside `sweep.ts --tmp`)                            |
| `tmp/ref/`                          | cloned third-party sources at recorded commits for offline lanes                      |
| `tmp/tarballs/`                     | staged dependency tarballs and `pins.json` managed by `swap.ts` and pre-publish waves |
| `tmp/receipts/`                     | content-addressed gate receipts (`v1/<key>.json`) managed by `receipt.ts`             |

## Dispatch

- Author briefs per `.agents/skills/orkestrel-dispatch/SKILL.md` § Write the brief at `tmp/units/<unit>-brief.md` (native), `tmp/<bench>/<unit>-brief.md` (bench), or `<unit>-brief-<n>.md` (reruns).
- Give each dispatch its own brief file, or explicitly map each served dispatch and subject in a shared brief.
- Validate every brief (including reviews and child tasks) with `node .agents/skills/orkestrel-dispatch/scripts/brief.ts --check <brief> [--deferrals PATH]`; launch none it refuses.
- Capture native unit reports to `tmp/units/<unit>-report.md`, or extract bench answers with `scripts/result.ts`.
- Launch multi-minute commands through `node .agents/skills/orkestrel-dispatch/scripts/launch.ts` under a measured cap (or `--detach` when outliving the harness background cap).
- Read liveness from output artifacts. Kill only recorded PIDs (never patterns) and verify the process and descendants exited before another writer touches its files.
- Probe each bench with `scripts/bench.ts` before first use and re-probe after failures.
- Send changed decisions to every affected session (including idle reused sessions) using a checked successor brief per `.agents/orchestration.md` § Sessions and consultation.
- Commit tracked record edits before any dispatch reading `git status`; edit only ignored files while that unit runs.
- Read `.agents/platforms/<platform>.md` before the first host command; write a measured page first for unlisted host families.

## Cleanup

- Keep every unit's brief, report (including `result.ts --out`), and JSONL gate/bench receipts under `tmp/units/` (naming commit) until acceptance closes across every harness.
- At acceptance, move measurements, open findings, reusable instruments, effective brief, and verbatim deviations/recoveries into the commit, tracked plan, design, or test.
- Delete `tmp/units/<unit>-*` and bench journals only after that transfer is committed or recorded.
- Never delete or move a path named in a live lane's brief. `.claude/rules/campaign.md` owns `.orkestrel/` retention; git history is the archive.
- Run `node .agents/skills/orkestrel-dispatch/scripts/sweep.ts --report` at acceptance to list aged leftovers; run `--tmp` only after the last live unit exits (refuses active journals).
- Store campaign artifacts under `.orkestrel/<package>/`, never inside `src/`, `app/`, `tests/`, or distribution trees.
