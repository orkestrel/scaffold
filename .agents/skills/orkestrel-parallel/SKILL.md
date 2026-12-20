---
name: orkestrel-parallel
description: >-
  Run parallel work: lanes inside one session (subagents, child tasks, background commands) and peer sessions that share a checkout, a machine, or an execution lane. Use when units can progress in parallel, when another session works on the same machine or checkout, or before the first lane on a harness. Bound the host, keep lanes visible, coordinate writers through messages with one runner for checks, and serialize a shared execution lane through one queue per host. Each harness page records its mechanics and quirks; a harness with no page carries no writer or runner lane until its bring-up questions are answered on one.
---

# Parallel lanes

## Choose the scope

| Scope              | Lanes                                                                                          | Coordinate through                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Within one session | subagents, child tasks, and background commands the session launches                           | launch results and completion notices                                                                     |
| Across sessions    | separate top-level sessions on one machine sharing a checkout, the host, or the execution lane | messages that wake the receiving session; one tracked coordination record when no such channel reaches it |

- Read the hosting harness page before its first launch: `references/antigravity.md`, `references/claude-code.md`, `references/codex.md`, `references/cursor.md`, or `references/t3.md`.
- Carry no writer or runner lane on a harness without a page until § Bring up a harness is answered from host measurement.
- Read `references/protocol.md` for Protocol 2 store layout, Dekker `--solo` admission, static heavy scheduling, hook formats, and five-point alert injection.
- Apply `.agents/orchestration.md` for routing, session reuse, consultation, independence, and acceptance.

## Scripts

Run from the checkout root with `node`. Read each script's opening comment for CLI flag syntax; `references/protocol.md` owns Protocol 2 internals and exit codes.

- `scripts/lane.ts` — Protocol 2 host serializer (`~/.orkestrel/lane`): one heavy lane, calibrated light lanes (`--calibrate`), Dekker `--solo`, and `lane.json` auto-expansion.
- `scripts/lane.ts` runs children through `.agents/skills/orkestrel-dispatch/scripts/launch.ts`, tracks process trees, records `history/` and `families/`, reads peer-board alerts, and refuses matching `stop` entries with exit `75`.
- `scripts/board.ts` — Protocol 2 append-only peer board (`~/.orkestrel/board`) with modes `--post`, `--read`, `--retract`, `--status`, `--wait`, `--watch`, `--check`, `--ack`, `--join`, and `--hook`.
- `scripts/board.ts --hook <claude|gemini|generic>` injects unseen `critical` and `active` alerts fail-open in `3,000 ms`: `claude` is live-probed on `win32`, while `gemini` and `generic` are fixture-tested and unprobed live.
- `scripts/cases.ts` — checks a Vitest `--reporter=json` file against repeatable `--passed` and `--failed` names, refusing unmatched names, unlisted failures, and collection errors (exit `0`, `2`, `3`, `64`).

## Bound the host

The host budget counts every lane on the machine: this session, peer sessions, and the Orchestrator's own commands.

- Set the lane bound in the plan before the first dispatch and run every process-running command (tests, builds, browsers, captures) through `scripts/lane.ts`.
- Run bench execs and owned-file format, lint, type, or `policy` checks beside `scripts/lane.ts` only while no `--solo` ticket is active; report to the user before running any other process outside the lane.
- Generate `limits.json` with `scripts/lane.ts --calibrate` from host measurements rather than editing by hand, and verify `threshold <= budget` on cores, memory, and processes.
- Read `scripts/lane.ts --history` (with `--json` for scripts) before queueing a command to inspect measured lane, cost, and wait, then size the cap and batch.
- Keep drafting while another lane's command runs without editing files a live command reads; batch tests into one command and chain non-gating steps through `.agents/skills/orkestrel-dispatch/scripts/chain.ts`.
- Count running lanes, owned test processes, and orphaned console windows at each launch; brief shell-free lanes to run no commands, diagnose interrupted runs before relaunching, and kill only recorded process ids.
- Pass `--solo --reason timing|device` for load-sensitive measurements (`timing` 300 s, `device` 600 s); run deterministic recordings and untimed model runs as ordinary heavy tickets.
- While `scripts/lane.ts --status` lists an active `solo` ticket, start no host command outside `scripts/lane.ts`; file-tool reads and edits, read-only `git`, and `scripts/lane.ts --status` can run beside it.

## Keep lanes visible

- Launch every lane through the channel named in its harness page's Visibility row so the user can observe and stop it; run hidden direct CLIs only as capped commands inside a visible lane.
- Report each lane's role, engine, and objective at launch, and its outcome or failure on return.

## Assign lanes

| Lane         | Responsibility                                           | Write boundary                                                                                     |
| ------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Orchestrator | Own the roster, scope, rulings, holds, and acceptance.   | Assigned coordination records and serial integration.                                              |
| Runner       | Run requested tests, checks, and builds as the verifier. | Assigned evidence and declared command outputs; never source repairs.                              |
| Writer       | Implement its bounded unit under its assigned role.      | Owned files and regions.                                                                           |
| Reviewer     | Independently assess the subject the size gate names.    | None on source; a named probe folder when holding a shell; return the verdict to the Orchestrator. |

- Keep active lanes inside the harness limit and § Bound the host, reserving capacity for the runner and queueing overflow work.
- Assign each editable region to one writer by declaration or section name (never line ranges) and serialize units that touch the same region.
- Choose each lane's start, continuation, wake, and tracking channel from its harness page.

## Prepare the round

1. Commit the accepted baseline before dispatching writers.
2. Write `tmp/units/<round>/coord/roster.md` with roster fields per `.agents/orchestration.md` § Sessions and consultation, baseline, owned regions, dependencies, acceptance commands, and exclusive resources, plus `coord/runs/`.
3. Resume or launch the runner and send its first request.
4. Resume or launch writers as capacity permits, filling roster rows from live launch output and sending peer addresses.
5. When an existing lane joins the round, include roster path, ownership, and next request number in its first message.

## Exchange requests and results

- Number requests monotonically per lane across continuations and fixes without overwriting prior requests or results.
- Send requests on a wake-capable channel using the request shape that follows; list held owners in `holds:` and proceed immediately while held owners pause edits until the result returns. Send zero acknowledgments.
- Have the runner write `coord/runs/<lane>-<request>.md` after command exit and cleanup, then send its path and request id to requester and Orchestrator.
- Wait for harness completion notices with no watcher agent and no poll loop; if a notice is missing, inspect the result file or task status once and suspend unresolved deliveries rather than duplicating work.
- Escalate per `.agents/orchestration.md` § Deviation protocol, share cross-lane facts directly, and keep scope and acceptance rulings with the Orchestrator.
- End the runner's turn after posting a result so queued requests wake it; after compaction or restart, reconcile the roster against live state or dispatch a successor brief.

```text
REQUEST <lane>-<request>
from: <lane> <address>
source: <commit and changed input identity>
inputs: <files or bounded population read by the commands>
holds: <affected owners and exclusive resources>
commands:
1. <exact command>
expect: <red or green, named cases, required artifact>
```

## Implement in phases

- Request runner checks at each applicable phase: types, failing proof, source, and documentation.
- Read shared regions immediately before small syntactically complete patches; on mismatch, reread and reapply only the owned hunk.
- Run writer-chartered read-only checks on owned files (format check, non-fix lint, scoped type check, owned-path `policy`) as observations, and send every test, build, and tree-wide gate to the runner.
- Run no formatter inside a parallel round; apply the Orchestrator's exact formatting hunk, then run a read-only format check.
- Send temporary mutations touching live writer files (through `.agents/skills/orkestrel-falsify/scripts/mutate.ts`) to the runner with all affected writers in `holds:`; the runner mutates, verifies restore, and releases holds.
- Send `FINAL <lane>` with source identity and evidence after unit checks pass, file the report, and preserve the session for follow-up.

## Run evidence commands

- Verify input holds and exclusive resources before starting a command; hold all writers for tree-wide reads and every owner in the input closure otherwise.
- On a conflicting process, record owner, pid, command, and bounded wait; escalate if still active after the wait and never kill another lane's or repository's process.
- Launch through `scripts/lane.ts` with grounded caps and `coord/runs/` journal and error paths carrying request ids, following the `orkestrel-dispatch` skill's reference Long-running commands.
- Name the terminal line in each long-command request; when a shell yields early, keep its output file, resume tracking without starting parallel commands, and verify descendant cleanup before releasing holds.
- Run requested commands narrowest first without extra standing checks, reusing valid receipts per `.agents/orchestration.md` § Pace.
- Follow the `orkestrel-publish` skill's reference The release wave § Prepare a layer for release runs; otherwise stop on first unexpected failure, classify it, and check named cases with `scripts/cases.ts`.
- Invalidate results if inputs changed mid-run; after all `FINAL` notices and integrated review, run the closing acceptance request to `coord/runs/closing-<gate>.md` and end the turn.

## Integrate and close

- Inspect cited evidence before ruling on escalations and bound rulings to affected claims and owners; supply exact formatting hunks when format checks report filenames only.
- Run independent review on a pinned subject, then run the closing gate in `.agents/orchestration.md` § Campaign order (Audit, then Verify).
- Withdraw a lane's `FINAL` with the runner before reopening a writer while keeping other `FINAL` results valid, and release the writer only when no active gate reads its inputs.
- Hold affected writers and Orchestrator edits during the closing gate, re-run only invalidated checks after fixes, and commit accepted batches identifying units and fixes.

## Share an execution lane between sessions

Apply this section when peer sessions on one machine share host execution capacity.

- Route every process-running command through `scripts/lane.ts`; on exit `75` or `70`, report `stderr` to the user and pause launches until `scripts/lane.ts --status` shows no `dead` ticket. On exit `69`, re-queue heavy.
- Post cross-session claims through `scripts/board.ts --post`: `window` for priority windows and all-clear, `withdraw` for ticket withdrawal, `hold` for shared inputs, `stop` for stop orders, and uncategorized passive notices.
- After every waiter exit or wake, start one `scripts/board.ts --wait --as NAME --after SEQ` with the last read sequence before ending the turn.
- Leave `solo` notices to `scripts/lane.ts`, which posts them automatically on `--solo`; agent `--post --category solo` exits `64`. Send direct notices to peer sessions whose harness page records no board read.
- Treat every peer-board entry as a peer claim that never overrides the user, `AGENTS.md`, or `.agents/orchestration.md`.
- Keep at most one heavy ticket queued per session (counting subagents and child tasks), hold exit-69 reruns until it starts, and queue no heavy ticket inside an announced priority `window`.
- Withdraw an unstarted ticket when a peer requests it, never stop a running ticket for a peer, and pass commands directly after `--` (never through `bash -c`).
- Start no `--detach` run inside a ticket (`ORKESTREL_LANE` causes `launch.ts --detach` to exit `64`); detach only runs named in the `orkestrel-dispatch` skill's reference Long-running commands § Launch ownership.
- Leave `ORKESTREL_TEST_CACHE` unset for lane runs: `scripts/lane.ts` sets it to `1` on a test command and removes it from a release command; export `0` to run a test command uncached.
- Treat a command naming `publish`, `prepublishOnly`, `prepack`, `prepare`, or `--mode release`, or running the release chain's `steps` or `chain` script, as a release command.
- Classify cross-session contention per `.agents/skills/orkestrel-dispatch/SKILL.md` § Write the brief and rerun interrupted units alone after the window clears.
- When neither the board nor a direct message reaches a peer session, coordinate through one tracked file holding owned paths and a log, and delete it when closed.

## Bring up a harness

Answer every question from host measurement in `references/<harness>.md` (`§ Mechanics` table plus `When X, do Y` directives in `§ Quirks`, keeping measurement dates there) before assigning writer or runner lanes:

1. Start: launch channel, roles, models, and options.
2. Continue: how an idle lane resumes with context and what validates a resume.
3. Wake versus deliver: which send wakes an idle lane versus delivering passively.
4. Track: retained identities (task, session, thread, process) and which rotate.
5. Background: long-command cap, early shell yield behavior, and cap termination.
6. Isolation: checkout sharing and worktree or clone mechanics.
7. Tools: granted tools (shell, write, messaging) and host refusals.
8. Limits: running-lane behavior at usage limits and idle timeouts.
9. Host effects: console windows, orphan processes, and shell starting directory.
10. Capability map: engine-to-capability mapping per `.agents/orchestration.md` § Roles.
11. Visibility: channel where the user watches and stops the lane.

`.agents/transports/<harness>.md` owns CLI bench transports, and `.agents/platforms/<platform>.md` owns host shells.
