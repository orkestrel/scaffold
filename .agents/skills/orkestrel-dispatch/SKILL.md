---
name: orkestrel-dispatch
description: >-
  Dispatch one unit of work to a native subagent or an external bench and bring its result back: write the brief, probe the bench, launch under a cap, watch liveness, read the report, check its citations, accept, and delete the launch copies. Use when `.agents/orchestration.md` routes work to a role, when a bench lane is needed, or when a command will outlive the turn that starts it.
---

# Dispatch

`.agents/orchestration.md` decides who runs what and binds the permission floor; this skill runs the dispatch. Read `references/launch.md` before any command that outlives the turn. Run every step a script performs as that script, from the checkout root, with `node`.

## Scripts

Read `references/scripts.md` for each script's arguments, behavior, and exit codes before its first run in a session.

- `scripts/bench.ts` probes a bench and prints whether it is live.
- `scripts/brief.ts` writes a brief from the template and, with `--check`, refuses a malformed one.
- `scripts/launch.ts` runs a command with no shell under a cap, journaled, in the foreground or detached.
- `scripts/login.ts` reads a bench's login and runs the device login when it is absent.
- `scripts/result.ts` reads a bench answer and its run summary from its journal.
- `scripts/watch.ts` follows a journal and prints its milestones.
- `scripts/cite.ts` lists each `file:line` citation in a report that does not resolve.
- `scripts/sweep.ts` lists leftovers under `tmp/` and `.orkestrel/`, and deletes stale launch files or one accepted unit's files.
- `scripts/chain.ts` runs the steps of a JSON plan in order and stops at the first failure.
- `scripts/patch.ts` applies an edit file of exact replacements, all or nothing.
- `scripts/receipt.ts` runs or explains a command using a content-addressed gate receipt store under `tmp/receipts/` when `ORKESTREL_RECEIPT_CACHE` allows it, and inspects or prunes stored receipts.

## Write the brief

1. A small native unit's brief is the dispatch message: scope, law references, expected result. Otherwise run `node .agents/skills/orkestrel-dispatch/scripts/brief.ts --unit <unit> --lane <lane>` and fill every section; write `none` in an empty one. Cite each law by file and section; quote a law the brief carries, never paraphrase it. A re-run takes the `-<n>` file the script writes; never edit a launched brief.
2. Back every fact the unit will act on with the command and output that established it. Check a fact against the tree, not against another artifact. A cross-process or filesystem brief carries a platform-facts table (operation, host, measured code, and the probe that measured it) and marks each unmeasured assumption. An investigation brief names the failing command and state, the candidate layers, the readings that distinguish them, the test that pins the existing behavior, the fix pre-approved for each confirmed reading, and the stop for every other outcome. Class a failure that passes when rerun alone by its cause: contention from a peer session is a host limit; contention from the session's own concurrent lanes breaks `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host, and the step reruns alone within that bound; any other failure that passes alone is an order-dependent defect to diagnose, never a timing miss to record. An unchanged rerun of the sequence that produced the failure adds no evidence. A brief built on an earlier lane's evidence names what that evidence left unproven and schedules the cheapest run that covers the remainder before any long run. A brief carries the failure output it asks the unit to repair inline or under the unit's own checkout, never only as a path the unit may not reach.
3. Scope by what the change makes false: run the `orkestrel-scout` skill's `map.ts --refs` and `--census` for an existing member of any enumerated population the unit extends, and own every file that comes back, with the tests that pin the behavior, the fixtures derived from a constant, and the materialized copy of a template. Name each owned path with the rule that places it, preflight every path the unit will need once before the brief ships, and refuse a catch-all ownership line. A file grant authorizes no package: name each one the unit may add with the user's ruling. A brief that prescribes a mechanism step by step lists the inherited operations that keep their behavior, so its stop line guards only what the prescription changes.
4. Fill the template's installed-primitives row from a census of the capability's terms (for a process stop: kill, tree, terminate). Search the `@orkestrel` package guides `AGENTS.md` § Non-negotiable rules names for each term, and name each matching export with the surface the unit reads first. When a brief hands a unit a tool an earlier unit built under `tmp/`, promote the tool per `.agents/orchestration.md` § Depth, breadth, and machinery before the brief ships; never order a copy.
5. Order acceptance criteria cheap-first, per `AGENTS.md` § Work loop: regenerate, then the format check, lint, and type check, then scoped tests. Name a timing-sensitive or tree-wide gate as an observation, not a criterion. Place a run whose cost outweighs the discrimination it adds after the cheap checks and after the inputs stabilize. Before a brief ships, run every acceptance check it states as a command's expected output against the destination tree and word the row from that reading. A brief that takes up a contract change names the release's whole `npm test`, because `&&` hides every suite after the first failure; after one fails, run the remaining suites independently. A brief on a hot path carries the cost bar `.claude/rules/quality.md` § Performance requires. When a brief schedules a long measured or recorded run, make the full-scale rehearsal that section requires a criterion before that run, with the replay or read path the run uses. When a brief schedules a sealed reading, confirm its conditions are committed per `.claude/rules/quality.md` § Instruments before the brief ships. Stop a sealed reading's unit after it records the answers: it returns their digests and scores nothing until the Orchestrator commits them. When a brief runs the tree-wide gates, name each script the `AGENTS.md` § Work loop test ladder lists, and run it by name through the package manager's JavaScript entry per `references/launch.md` § Launch; a hand-transcribed list of their commands is no tree-wide gate.
6. Fill the template's **Estimate and stop.** row with the unit's estimated cost and the cost at which it stops and reports, which `.agents/orchestration.md` § Dispatch requires in every brief. Fill its **Checkpoint.** item per `AGENTS.md` § Work loop: `A` for a medium or large unit that adds or changes a `*/types.ts` declaration or an exported name, `B after RATIFICATION` with the ratification record for the unit that continues after Checkpoint A, and `none` otherwise. State that the executor performs the work itself and spawns nothing. A bridge driver carries the brief unaltered and returns the journal path and session id.
7. Name the host conditions the unit will hit: shell, sandbox, network, files expected dirty, commands known to fail. When a lane needs a third-party source and its brief withholds the network or its harness holds no fetch tool, clone the source under `tmp/ref/<name>/` at a recorded commit before the launch, and name the path and commit in the brief. Give absolute paths for work outside the session's root; a lane's shell can restart in another directory between calls. A brief that folds prepared work onto a checkout inventories the tracked, staged, and untracked inputs, checks the chosen patch method against the destination's actual state, and names the conflict precedence and a bounded recovery.
8. Word a review brief per `.claude/rules/writing.md` § Substitutions and the review-wording quirk in the `orkestrel-parallel` skill's reference Codex as a lane host.
9. Fill each placeholder at its value sites only; a global replace also rewrites a stop clause that names the placeholder.
10. Run `brief.ts --check <brief>` and fix every missing path, omitted section, executor value, charter path, checkpoint value, missing `*/types.ts` contract citation, and proof-order violation it names before the launch. Read each path it lists under the `declared` key as a file the unit creates, and correct a misspelled one before the launch.

When a unit may attribute a failed command to its baseline, require its pre-edit output, exit code,
and input identity before writing; otherwise report the attribution as unverified.

## Launch

- Select continuation or a fresh session per `.agents/orchestration.md` § Sessions and consultation. Use the message or resume mechanism the harness's live tool descriptions name, and record the session and task identities it returns.
- Start a native unit by the Start row of the session's harness page under `.agents/skills/orkestrel-parallel/references/`; that row also names when a hosting harness's child-task channel replaces the native one.
- Size the cap per `references/launch.md` § Cap. Never let the unit name it.
- Confirm the launch with `result.ts` before the next dispatch: `bytes` past the header and a small `ageMs`. An instantly dead journal is a failed launch; read its errors file.

### Bench lanes

An external engine widens capacity and inherits no authority; treat its output as a proposal until the Orchestrator verifies it against the tree. `.agents/transports/<harness>.md` owns each bench's command, sandbox, and recovery.

- Probe once per session before the first lane with `bench.ts --<bench>`, and again at any dispatch after a failure. `live: false` records the bench dark. Then launch the transport's command through `launch.ts` in the background with `--status`.
- A driver writes the brief with `brief.ts --lane <bench>`, resolves the command, runs the lane itself only where its transport allows, and otherwise returns the brief path, the command, and the journal path for the Orchestrator to launch. A driver pinned read-only writes nothing: it returns the brief text, its intended path, the resolved command, and the journal paths, and the Orchestrator writes the brief. Briefs never travel as shell arguments.
- Name in the brief the host restrictions the transport records that the unit will meet. The Orchestrator takes a proof that needs a restricted capability on the host, and the unit records it as an observation naming the exact command.
- A bench unit writes only its owned files and its checkout's `tmp/`. Name its report path there, or take the report from the last-message file.
- Record the lane in the roster (`.agents/orchestration.md` § Sessions and consultation) with subject, journal path, and session id. The Orchestrator owns the cap and the watch; nothing polls the bench from inside the driver.
- Read the answer with `result.ts`, never from stdout, and refuse a result with no journal path and session id.

## Watch

- Read liveness from the artifact the work produces: owned-file mtimes, `result.ts` on the journal, the counts a suite reports. A wrapper's silence proves nothing.
- Prove a run dead before relaunching, per `references/launch.md` § Kill and relaunch.
- A stalled or cap-killed run: resume with the session id from `result.ts`, or relaunch with a successor brief. Triage per `.agents/orchestration.md` § Deviation protocol.

## Accept

1. Capture a native report to `tmp/units/<unit>-report.md`, or read a bench answer with `result.ts --<bench> <journal> --out <path>`. The unit's report records the observed cost beside the brief's estimate. Keep the brief, the report, and every receipt the unit produced per `.agents/orchestration.md` § Cleanup, whatever harness ran the unit.
2. Run `cite.ts <report>` and verify that claim numbers and claim text match the brief or claims file verbatim; discard any verdict carrying unresolved citations or drifted claims before reading further.
3. Verify with direct evidence: `git status --porcelain`, the diff, and the scoped validation the brief named. A writer's self-report is not evidence. A receipt counts for every claim its input coverage proves, whatever command produced it; a passing part of an aborted run is not a receipt. Record stored leaf receipt `key` entries and `commit`/`dirty` provenance for any gate satisfied through `scripts/receipt.ts`, per `.agents/orchestration/rounds.md` § Acceptance.
4. When the unit stopped at Checkpoint A, ratify its names per `.agents/orchestration.md` § Size gate and record the ratification in the roster before any Checkpoint B brief launches. Otherwise run the review the size gate names, then integrate: apply shared-file patches serially, each an edit file in the shape `patch.ts` reads, with `patch.ts EDITS.md --plan`, then `--apply`; route an added type, mechanism, or criterion to a successor unit.
5. Write the acceptance commit message with what changed, what the unit measured, and the unit's observed wall time beside the brief's estimate; record `durationMs` when it informs a cap or a performance claim.
6. After acceptance closes, and never before, run `sweep.ts --unit <unit> --delete` to remove the unit's brief, report, claims, journal, errors, status, pid, and last-message files. Delete any probe the unit left in the tree. In a campaign, update `.orkestrel/<package>/plan.md` and the ledger, and delete a closed seam's verdict. `.agents/orchestration.md` § Cleanup owns the `--report` and `--tmp` runs.

## Refuse

- A brief that contradicts a measurement the campaign already recorded: reconcile first.
- A unit that asks for an unowned edit: stop it and re-scope.
- A concurrent writer outside an `orkestrel-parallel` ownership assignment: queue it.
- A tree-wide source-mutating command from a unit: strike it from the brief. For verifier command outputs, apply `.agents/orchestration.md` § Permission floor.
- A brief built on an invalidated premise or superseded plan step: realign the plan per `.agents/orchestration/plan.md` § Hold the plan before launching.
