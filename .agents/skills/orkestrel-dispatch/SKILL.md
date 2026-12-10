---
name: orkestrel-dispatch
description: >-
  Dispatch one unit of work to a native subagent or an external bench and bring its result back: write the brief, probe the bench, launch under a cap, watch liveness, read the report, check its citations, accept, and delete the launch copies. Use when `.agents/orchestration.md` routes work to a role, when a bench lane is needed, or when a command will outlive the turn that starts it.
---

# Dispatch

`.agents/orchestration.md` decides who runs what and binds the permission floor; this skill runs the dispatch. Read `references/launch.md` before any command that outlives the turn. Run every step a script performs as that script, from the checkout root, with `node`.

## Scripts

Read `references/scripts.md` (and each script's opening comment or `--help`) for arguments, behavior, and exit codes before its first run in a session.

- `scripts/bench.ts` probes an external bench and prints whether it is live.
- `scripts/brief.ts` writes a brief from the template and, with `--check [--deferrals PATH]`, refuses malformed briefs, role/scoping violations, deferral defects, or active board `stop` (exit `4`).
- `scripts/deferral.ts` checks a `## Deferrals` table (`--check PATH [--final] [--json]`) for `PROMOTE | HOLD (count=N) | KILL`, refusing other dispositions, vague triggers, and `count >= 3` (exit `0`, `3`, `64`, `75`).
- With `--final`, `scripts/deferral.ts` refuses every open `PROMOTE`, `HOLD`, and `KILL` row; execute, refute, or move each `HOLD` row to `ROADMAP.md` before closeout.
- `scripts/launch.ts` runs a command without a shell under a cap, journaled, foreground or detached, exporting `ORKESTREL_SESSION`, `ORKESTREL_ROLE`, and `ORKESTREL_SUBAGENT` (exit `75` on board `stop`).
- `scripts/login.ts` reads a bench login and runs device login when absent.
- `scripts/result.ts` extracts a bench answer and run summary from its journal.
- `scripts/watch.ts` follows a journal and prints milestones.
- `scripts/cite.ts` lists unresolved `file:line` citations in a report.
- `scripts/sweep.ts` lists leftovers under `tmp/` and `.orkestrel/` and removes stale or accepted unit files.
- `scripts/chain.ts` runs steps from a JSON plan in order and stops at the first failure.
- `scripts/patch.ts` applies an edit file of exact replacements all or nothing.
- `scripts/receipt.ts` caches passing read-only gate receipts under `tmp/receipts/` when `ORKESTREL_RECEIPT_CACHE` allows it, printing `critical` board alerts and treating a matching `stop` as a miss.

## Write the brief

For a small native unit, send scope, law references, and expected result directly in the dispatch message. For every other unit, generate a brief with `scripts/brief.ts --unit <unit> --lane <lane>` and fill every section (`none` when empty). Cite laws by file and section (quote verbatim, never paraphrase). Reruns take the numbered `-<n>` brief file; never edit a launched brief.

### Scope and facts

- Back every brief fact with the command and output that proved it against the tree, carrying failure outputs inline or inside the unit checkout; never copy facts from another artifact.
- Include a platform-facts table (operation, host, measured code, probe) in cross-process or filesystem briefs and mark unmeasured assumptions explicitly.
- In an investigation brief, name failing command, candidate layers, distinguishing readings, pinning test, pre-approved fixes per reading, and stops for other outcomes.
- Classify pass-alone failures: peer contention is a host limit; own concurrent-lane contention breaks `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host; other pass-alone cases are order-dependent defects.
- Scope changes with `.agents/skills/orkestrel-scout/scripts/map.ts --refs` and `--census` for extended populations, naming each owned path and placing rule with no catch-all ownership lines.
- Authorize added npm packages explicitly with the user's ruling, list inherited operations that remain unchanged beside prescribed mechanisms, and promote `tmp/` tools before handing them to a unit.
- Search installed `@orkestrel` package guides (`AGENTS.md` § Non-negotiable rules) for matching primitives and fill the installed-primitives row with exact exports and entry surfaces.
- Name host conditions (shell, sandbox, network, dirty files, baseline failures), use absolute paths outside root, clone offline refs under `tmp/ref/<name>/`, and fill placeholders at value sites only.
- Word review briefs per `.claude/rules/writing.md` § Substitutions and the review-wording quirk in the `orkestrel-parallel` skill's reference Codex as a lane host.

### Role-scoped verification (`T0`–`T4`) and preflight

- **Writers (`T0`–`T1` only):** Order criteria cheap-first (regenerate, owned-file format, lint, typecheck, single-file `vitest run`).
- **Writer gate ban:** `scripts/brief.ts --check` refuses wide gates (`npm test`, `npm run build`, `prepublishOnly`, project `test:*` except `test:guides` or single-file `-- <file>.test.ts`, `journey`, `capture`) on non-runner briefs.
- **Verifier (`T2`–`T4`):** Assign touched-project gates (`T2`), chunked `lane.json` tree-wide gates (`T3`), and browser, journey, study, capture, or release suites (`T4`) to `verifier` (or `orchestrator`).
- **Verifier chunking:** Require `--shard`, `subset`, or `--window`/`window` in any `verifier` brief naming `journey`, `study`, `capture`, `browser`, or `prepublishOnly`.
- **Tree-wide invocation:** Run tree-wide scripts by name through npm's JavaScript entry per `references/launch.md` § Launch rather than hand-transcribed commands.
- **Special runs:** Put cost bars on hot paths (`.claude/rules/quality.md` § Performance), rehearse long runs at full scale, commit sealed conditions first, and stop sealed units after digest capture.
- **Estimate and checkpoint:** Record estimated cost, stop cost, `Checkpoint` (`A`, `B after RATIFICATION`, or `none`), and the spawn-nothing sentence.
- **Preflight check:** Run `scripts/brief.ts --check <brief> [--deferrals PATH]` before launch, resolving every refusal and verifying every `declared` output path.

Require pre-edit output, exit code, and input identity before editing whenever a unit may attribute a failure to its baseline; otherwise treat baseline attribution as unverified.

## Launch

- Choose continuation or fresh context per `.agents/orchestration.md` § Sessions and consultation and record returned session and task ids.
- Start native units through the Start row of the hosting harness page under `.agents/skills/orkestrel-parallel/references/`.
- Size caps per `references/launch.md` § Cap without letting the unit pick its own cap.
- Confirm launch with `scripts/result.ts` before dispatching the next unit (`bytes` past header, small `ageMs`); read the errors file immediately on an instant dead journal.

### Bench lanes

External engines widen capacity without inheriting authority; verify their proposals against the tree. `.agents/transports/<harness>.md` owns each bench's command, sandbox, and recovery.

- Probe each bench with `scripts/bench.ts --<bench>` before its first lane and after any failure (`live: false` marks it dark), then launch through `scripts/launch.ts` with `--status`.
- Write bench briefs with `scripts/brief.ts --lane <bench>` (never pass briefs as shell arguments); read-only drivers return brief text, intended path, command, and journal paths for the Orchestrator to launch.
- State transport host restrictions in the brief; run restricted proofs on the host yourself while the unit logs them as observations naming exact commands.
- Restrict bench writes to owned files and checkout `tmp/`, record subject, journal path, and session id in the roster, and read answers only through `scripts/result.ts` (refuse results missing journal path or session id).

## Watch

- Read liveness from owned-file mtimes, `scripts/result.ts` on the journal, and reported test counts; silence proves nothing.
- Confirm a run is dead before relaunching per `references/launch.md` § Kill and relaunch.
- Resume stalled or cap-killed runs using the session id from `scripts/result.ts` or launch a successor brief, triaging per `.agents/orchestration.md` § Deviation protocol.

## Accept

1. Save native reports to `tmp/units/<unit>-report.md` (or run `scripts/result.ts --<bench> <journal> --out <path>`), noting observed cost beside estimate; retain artifacts per `.agents/orchestration.md` § Cleanup.
2. Run `scripts/cite.ts <report>` and confirm claim numbers and texts match verbatim; discard any verdict with unresolved citations or drifted claims.
3. Verify directly with `git status --porcelain`, the diff, and scoped gates; record stored `key`, `commit`, and `dirty` provenance for `scripts/receipt.ts` hits per `.agents/orchestration/rounds.md` § Acceptance.
4. Ratify Checkpoint A names before Checkpoint B (`.agents/orchestration.md` § Size gate); otherwise run the review, apply shared patches with `scripts/patch.ts`, and route added mechanisms to successor units.
5. Record what changed, measurements, observed wall time beside estimate, and cap-informing `durationMs` in the acceptance commit message.
6. After acceptance, run `scripts/sweep.ts --unit <unit> --delete`, remove probes, update `.orkestrel/<package>/plan.md` and ledger (`scripts/deferral.ts --check`), and delete closed seam verdicts.

## Refuse

- A brief contradicting a recorded campaign measurement: reconcile first.
- A unit requesting unowned edits: stop and re-scope.
- A concurrent writer outside an `orkestrel-parallel` ownership assignment: queue it.
- A tree-wide source-mutating command in a unit brief: strike it (apply `.agents/orchestration.md` § Permission floor for verifier outputs).
- A brief resting on an invalidated premise or superseded plan step: realign per `.agents/orchestration/plan.md` § Hold the plan first.
