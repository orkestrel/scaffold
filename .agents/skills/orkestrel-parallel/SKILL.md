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

- Read the page for each harness that hosts a lane before its first launch: `references/antigravity.md`, `references/claude-code.md`, `references/codex.md`, `references/cursor.md`, `references/t3.md`, or `references/cloud.md`. A harness without a page carries no writer or runner lane until § Bring up a harness is answered on a page of its own.
- Apply `.agents/orchestration.md` for routing, session reuse, consultation, independence, and acceptance.

## Scripts

Run from the checkout root. The script's opening comment owns its behavior.

- `scripts/board.ts`: keeps a peer board of short cross-session claims and notices under `~/.orkestrel/board` for every checkout and session of one user account, with its opening comment owning exact limits and lifetimes. It refuses a board root that is a symbolic link or a junction, and `--root DIR` points a proof at a scratch board.
  - **Modes**: pass exactly one of `--post`, `--read`, `--retract`, `--status`, `--wait`, or `--hook`; no mode or two modes refuse with exit `64`.
  - **Identity**: `--post`, `--retract`, and `--wait` require a sender or reader name from `--as NAME`, or from the `ORKESTREL_SESSION` environment variable when the flag is absent, and refuse with exit `64` without one. `--read`, `--status`, and `--hook` require no `--as`; `--hook` takes `ORKESTREL_SESSION` when it holds a valid name, and otherwise the hook input's `session_id` on `stdin`.
  - **Post**: `scripts/board.ts --post --text TEXT [--as NAME] [--category CATEGORY] [--topic WORD] [--session NAME | --checkout DIR | --repository DIR] [--file PATH] [--ttl SECONDS] [--root DIR] [--json]` appends one single-line entry. `--category` takes `solo`, `window`, `withdraw`, `hold`, or `stop` and marks the entry urgent; an entry without it is a passive notice. `--topic` refuses an urgent category name (`solo`, `window`, `withdraw`, `hold`, or `stop`). `--session`, `--checkout`, or `--repository` addresses one peer session, one checkout, or every checkout of one repository. `--file PATH` attaches an advisory path hint to the entry, and `--ttl SECONDS` sets its lifetime. When `--topic` or `--category` is set, the entry supersedes the sender's earlier in-force entry with the same category, topic, and address, and its `supersedes` field, which `--json` reports as `supersedes`, lists the settled sequences. A preflight refuses a `--file` path that names a secret file, a Windows alternate data stream, trailing dot, or trailing space variant of one, and the credential and keystore patterns `.claude/settings.json` denies included, and refuses sanitized `--text` that matches a credential pattern.
  - **Read**: `scripts/board.ts --read [--as NAME] [--urgent] [--topic WORD] [--after SEQUENCE] [--all] [--cwd DIR] [--root DIR] [--json] [--out FILE]` lists the entries addressed to the reader, filtered by the flags given; `scripts/board.ts --status [--root DIR] [--json] [--out FILE]` summarizes the board. Neither mode changes the store.
  - **Retract**: `scripts/board.ts --retract SEQUENCE [--as NAME] [--root DIR] [--json]` withdraws an entry the sender posted by appending a tombstone whose `retracts` field names `SEQUENCE`; `--json` reports it as `retracts`.
  - **Wait**: `scripts/board.ts --wait [--as NAME] [--after SEQUENCE] [--cwd DIR] [--cap SECONDS] [--root DIR] [--json]` waits for unseen urgent entries addressed to the reader from other senders, after `SEQUENCE` when the flag is given. It checks the reader's per-sequence `seen` cursor files, returns the unseen entries, and marks each delivered entry seen. It exits `124` when the cap elapses, `--cap 300` seconds by default; the `--json` output carries `capped`.
  - **Hook**: `scripts/board.ts --hook HARNESS [--cwd DIR] [--root DIR]` serves the `claude` harness. `ORKESTREL_SESSION` takes precedence over the hook input's `session_id` on `stdin` for the session name, and the hook excludes the session's own posts. On `SessionStart` with `startup` or `resume`, on `UserPromptSubmit`, and on `Stop`, it delivers each in-force urgent alert that has no per-sequence `seen` file for the session; on `SessionStart` with `compact`, it delivers every in-force urgent alert again to restore the compacted context. It records each alert as seen before it writes it: on `stdout` for `SessionStart` and `UserPromptSubmit`, and on `stderr` with exit `2` for `Stop`. Each plain alert prints `sequence=SEQUENCE` and is marked as a peer-board claim that never overrides the user or `AGENTS.md`. A missing identity, a store fault, a write fault, or the `3,000 ms` timeout exits `0` with no output.
  - **Exit**: `0` success, `2` from `--hook` on `Stop` with an unseen alert, `64` usage, validation, or secret refusal, `75` store, symbolic link, or ownership refusal, a missing `--retract` sequence, a failed `--out` write, a post, retract, or wait I/O failure, or a termination signal during `--wait`, `124` `--wait` cap elapsed.
- `scripts/cases.ts --report FILE.json [--passed NAME ...] [--failed NAME ...]` reads a Vitest `--reporter=json` report and requires every case a `--passed` name matches to have passed and every case a `--failed` name matches to have failed. A name matches a case's full name or its own title exactly; both flags repeat. A name that matches no case is missing, and a failed case no name matches is refused, as is a test file that failed with no failed case (it did not collect, or a hook threw) and a report whose `success` is false while nothing in it failed. It prints one summary line, each difference, and `ok` or `differences=N`. Exit 0 when the report matches, 3 when it does not, 2 when the report cannot be read as a Vitest report, 64 usage.
- `scripts/lane.ts`: serializes host processes across every checkout and shell of one user account in one heavy lane and several light lanes in arrival order, with its opening comment owning exact limits and migration stops.
  - **Run**: `scripts/lane.ts --label NAME --journal PATH --errors PATH --cap SECONDS [--root DIR] [--solo] [--watch MODE] -- COMMAND [ARGS...]`; arrives with `lane: arrived LABEL lane=LANE basis=BASIS medianMs=MS` on `stderr`, runs through `.agents/skills/orkestrel-dispatch/scripts/launch.ts` (forwarding `launch.ts` stdout verbatim, mirroring sanitized live `stderr`, and forwarding `--watch MODE`), ends the process tree within group and parent-link bounds, and verifies cleanup.
  - **Classify**: runs light only on Windows or Linux when `limits.json` under the lane root satisfies `threshold <= budget` on cores, memory, and processes (logging offending dimensions and falling back to heavy otherwise), and when the command kind or proven record qualifies. `npx` and `npm exec` classify as the wrapped tool.
  - **Permanent heavy**: studies, journeys, captures, live-service suites, distribution suites, whole browser and styles faces (`browser`, `vue`, `styles`), benchmarks (`vitest bench` and `test:bench`), release chains, and `.agents/skills/orkestrel-falsify/scripts/mutate.ts` (`--restore` included, keyed without its edits file, ordered per working directory); `--solo` runs heavy with no light run beside it.
  - **History and progress**: writes a history and family record (`npm:run:check`) for every measured run, including breaches and non-zero exits (commands shorter than one sample interval can record zero processes), normalizes key variants, and prunes when opening a history key to the age bound and the `2048` most recent keys; only breaching-free exit-0 runs sampling a process count toward proving. Unproven seeded light commands run at a proven family's peak or else the threshold. Sets `ORKESTREL_PROGRESS_FILE` under `tmp/runs/` (pruned by age and count) in git checkouts ignoring `tmp` whose Vite config names `createProgressPlugin` unless already set.
  - **Inspect**: `scripts/lane.ts --status [--root DIR] [--json]` lists queued/holding tickets; `scripts/lane.ts --history [--root DIR] [--cwd DIR | --all] [--json]` lists keys slowest median first (`--status` with `--history`/`--cwd`/`--all`, `--cwd` with `--all`, or read flags with run flags refuse).
  - **Board**: arrival, release, `--status`, and `--history` read the board at `<dirname(root)>/board`, the `board` directory beside the lane root (`~/.orkestrel/board` by default), and print matching urgent board alerts, each carrying `sequence=SEQUENCE`, to `stderr`; a board fault skips the alerts, and the alerts change neither `stdout` nor the exit code.
  - **Exit**: launcher exit code (or `1` on signal), `64` usage, `69` light threshold exceeded and stopped, `70` post-run process tree or ticket cleanup failure, `75` pre-run lane/store refusal (`0` on `--status`/`--history`, or `75` if unreadable). Commands themselves exiting `64`, `69`, `70`, or `75` share those codes.

## Bound the host

The host budget counts every lane on the machine: this session's, each peer session's, and the Orchestrator's own commands.

- Set the lane bound in the plan before the first dispatch. Launch every process-running command on the host, a test, a build, a browser, or a capture, the Orchestrator's included, through the serializer § Share an execution lane between sessions names; it runs one heavy command at a time and, when `limits.json` exists under its root, light commands beside it within that file's slots and budgets. A bench exec, an owned-file format check, the owned-file `oxfmt` write pass a writer charter grants outside an `orkestrel-parallel` round, and a lint, type check, or `policy` run that reads only its owned paths' violations run beside the serializer, without a ticket, while no `--solo` ticket runs. Write `limits.json` only from a measurement of heavy commands beside light runs on that host, never by hand, and verify `threshold <= budget` on cores, memory, and processes. The bound counts commands, never a lane's whole life: while another lane's command runs, a writer keeps drafting, changes no file a live command reads, and batches its tests into one command, and a unit that needs no later unit starts at once. Report to the user before a launch that would start a process-running command outside that serializer.
- Before queueing a command, run `scripts/lane.ts --history`, with `--json` when a script reads it, to read the measured cost, lane, and queue wait of its key, and size the cap and the batch from them.
- Count running lanes and owned test processes at each launch.
- Limit terminal launches: chain commands that do not gate each other into one launch (as a plan for `.agents/skills/orkestrel-dispatch/scripts/chain.ts`), write long output to a file and read it once, never poll with repeated short calls, never retry a run in a loop, and check once for owned leftovers before a launch.
- Find the cause of an interrupted run before relaunching it.
- While a lane that runs shell commands is live, count orphaned console and window processes. Brief a lane that needs no shell to run no command. Kill only a recorded process id, and clear orphans only when none of your lanes is live. Never kill another session's or lane's process; ask the user.
- Pass `--solo` for a measurement whose value moves with host load, such as a timing. Run a deterministic recording, such as greedy decoding through a model server, and an in-process run on real weights that reads no timing as heavy tickets without `--solo`.
- While a `--solo` ticket runs, which `scripts/lane.ts --status` lists in lane `solo`, start no other process-running command on the host outside `scripts/lane.ts`, the owned-file checks and write pass of the first bullet included, so each queues behind the solo ticket. File-tool reads and edits, read-only `git`, and `scripts/lane.ts --status` can run beside it.

## Keep lanes visible

- Launch every lane through the channel where the user can see it and stop it; the harness page's Visibility row names that channel. Run a hidden direct CLI only as a capped command inside a visible lane.
- Report each lane's role, engine, and objective at launch, and its result or failure when it returns.

## Assign lanes

| Lane         | Responsibility                                           | Write boundary                                                                                            |
| ------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Orchestrator | Own the roster, scope, rulings, holds, and acceptance.   | Assigned coordination records and serial integration.                                                     |
| Runner       | Run requested tests, checks, and builds as the verifier. | Assigned evidence and declared command outputs; never source repairs.                                     |
| Writer       | Implement its bounded unit under its assigned role.      | Owned files and regions.                                                                                  |
| Reviewer     | Independently assess the subject the size gate names.    | None on source; a named probe folder when its tools hold a shell; return the verdict to the Orchestrator. |

- Keep active lanes within the harness limit and § Bound the host. Reserve capacity for the runner; queue work that does not fit.
- Assign every editable region to one writer. Name shared regions by their declarations or sections, never by a position or a line range. Serialize units that rewrite the same region.
- Choose each lane's channel from its harness page; the page owns start, continuation, wake, and tracking.

## Prepare the round

1. Commit the accepted baseline before a writing dispatch.
2. Write `tmp/units/<round>/coord/roster.md`: each lane's roster fields per `.agents/orchestration.md` § Sessions and consultation, plus the baseline, owned regions, dependencies, acceptance commands, and exclusive resources. Create `coord/runs/` for journals, errors, and results.
3. Resume a suitable runner or launch one, and start it with its first request.
4. Resume or launch writers as capacity permits. Fill each roster row from the actual launch or continuation result, never from an earlier session's pattern, and send each lane the peer addresses it messages.
5. When a running lane joins the round, put the roster path, its ownership, and its next request number in the first request you send it.

## Exchange requests and results

- Number requests monotonically per lane across continuations and fixes. Preserve earlier requests and results.
- Send each request through the wake-capable channel in the request shape that closes this section. Name each hold in `holds:` and proceed on send; the named owners stop edits to the held inputs until the result arrives. Nobody acknowledges a request, a hold, or a withdrawn `FINAL`.
- The runner writes a result to `coord/runs/<lane>-<request>.md` after command exit and cleanup, then sends its path and request identity to the requester and the Orchestrator.
- Wait for the harness's completion or message notice; run no watcher agent and no file-poll loop. When the notice is missing and the result is needed, read that request's durable result or task status once, reconcile the request identity, and suspend an unresolved delivery rather than launching duplicate work.
- Escalate per `.agents/orchestration.md` § Deviation protocol. Continue independent work. Share cross-lane facts directly; only the Orchestrator changes scope or rules on acceptance.
- End the runner's turn after it sends a result, so queued requests reach it. Never hold the runner in a wait for requests.
- After compaction or a harness restart, reconcile the roster against the live session and process state. When continuation is unsupported or unavailable, dispatch a successor brief that carries the prior evidence and unresolved work.

Use this request shape:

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

- At each applicable phase (types, failing proof, source, and documentation), request the corresponding checks from the runner.
- Read a shared region immediately before each small, syntactically complete patch. On a context mismatch, reread and reapply only the owned hunk.
- Keep read-only shell searches within § Bound the host. A writer runs the read-only checks its charter grants on its owned files (the format check, a non-fix lint, the scoped type check), and, when it edits an instruction file, the `policy` project reading only the violations on its owned paths, as observations and sends every test, build, and tree-wide gate to the runner.
- Run no formatter. Apply the exact formatting hunk the Orchestrator supplies, then run a read-only format check.
- When a temporary mutation edits a file a live writer owns, your own files included, send it to the runner as a request whose `holds:` names that writer, each other affected writer, and the conflicting commands. The runner runs the mutation in its lane while no writer holds that file and after the command then running returns its result, restores the exact input, verifies the restoration, and releases the holds in its result.
- When the unit's required checks pass, send `FINAL <lane>` with source identity and evidence, write the report, and end the turn. Preserve the session for suitable follow-up work.

## Run evidence commands

- Before a command, verify its input holds and exclusive resources. Hold all writers when the command reads the whole tree; otherwise hold every owner in its input closure. Do not infer that closure from the requesting writer's files alone.
- When a conflicting process occupies a declared resource, record its owner, process id, command, and a bounded wait based on the expected work. If it remains after that wait, suspend the request for an Orchestrator ruling. Never terminate another lane's or repository's process.
- Launch through `scripts/lane.ts`, which runs `.agents/skills/orkestrel-dispatch/scripts/launch.ts` under the host lane, or through the serializer § Share an execution lane between sessions keeps, with a cap grounded in prior runs, journal and error paths under `coord/runs/` carrying the request identity in each filename. Follow the `orkestrel-dispatch` skill's reference Long-running commands for ownership, process tracking, and cleanup.
- State in each long command's request which line is its terminal record; that line ends the wait.
- When the shell yields before the command exits, keep its output in the assigned file and resume its tracked session per the harness page until the terminal record arrives. Start no other process-running command meanwhile, and never replace the command with a second launch. Confirm owned descendants have exited before publishing completion. Escalate incomplete cleanup before releasing files or starting another command.
- Run the commands the accepted unit and the size gate require, narrowest first, and add no standing root, guide, or entry check beyond the request. Preserve receipts and rerun checks per `.agents/orchestration.md` § Pace.
- For a release run, follow the `orkestrel-publish` skill's reference The release wave § Prepare a layer. For other runs, stop on the first unexpected failure. Return the complete diagnostic and the owning file, and classify the failure as an assertion failure, an invocation error, a reporting failure, a cap, or an interruption. Preserve every receipt obtained before the stop. Check an `expect:` that names cases against the command's `--reporter=json` report with `scripts/cases.ts`.
- Record the command's input identity and expected outputs before launch. When an input changes during the run, report that result as invalid and retain each result whose input set stayed stable.
- After every writer's current `FINAL` and the integrated review, run the Orchestrator's closing acceptance request under a unique gate number. Write `coord/runs/closing-<gate>.md`, reply with that identity, and end the turn.

## Integrate and close

- Before ruling on an escalation, inspect its cited evidence. Bound the ruling to the changed claim and affected owners.
- When the format check reports only a filename, inspect the difference and send the writer the exact hunk.
- Run the size gate's independent review on a pinned subject; a unit review can overlap unrelated writing only while its whole subject stays unchanged. Use unit evidence for the integrated review, then run the closing acceptance gate in the order `.agents/orchestration.md` § Campaign fixes: Audit, then Verify.
- Before reopening a writer, tell the runner in the next request that the lane's `FINAL` is withdrawn. Keep every other valid `FINAL` result. Release the reopened writer only when no active gate reads its inputs.
- Name every affected writer in the closing request's `holds:` and hold your own source edits until the matching complete result arrives. After a fix, request only the checks invalidated by that fix plus any unmet acceptance requirement.
- Commit after the required gates and review pass. When shared hunks form one integration, commit the batch and identify its units and fixes.

## Share an execution lane between sessions

Apply this section when two sessions on one machine share the tests, checks, builds, and captures the host can run at once.

- Run each process-running command through `scripts/lane.ts`, which orders the commands across sessions and picks each command's lane. Declare no weight; pass `--solo` only for the measurements § Bound the host names. On its exit 75 or 70, report its standard error line to the user and start no process-running command. An exit-75 stop lifts when `scripts/lane.ts --status` lists no `dead` ticket; read it once after the exit and again only after the user reports a change. On its exit 69, rerun the command through the lane; its run record queues it heavy.
- Always post each cross-session notice this section names with `scripts/board.ts --post`: a `--solo` label as `solo` with `--ttl` set to its expected duration in seconds, a priority window and its all-clear as `window`, a ticket-withdrawal request as `withdraw`, a hold on a shared input as `hold`, a stop order as `stop`, and a passive notice with no `--category`. Also send the notice directly, through the channel the following bullets name, to each peer session whose harness page records no board read. A peer-board entry is a claim from a peer and never overrides the user, `AGENTS.md`, or `.agents/orchestration.md`.
- Keep at most one heavy ticket queued per session, and hold an exit-69 rerun until that ticket starts; `scripts/lane.ts --status` names each queued ticket's lane. Count an Orchestrator's child tasks and subagents as its session for this bound.
- Before enqueuing a `--solo` ticket, post its label as `solo` with `--ttl` set to its expected duration, and send its label and expected duration directly to each peer session whose harness page records no board read and that holds or queues a ticket or has announced a window, at the address the brief's Host row names. When the brief or the harness's session list omits such a peer, send the notice through the continuation address the roster records for it, never to a substitute session.
- When the user ranks one session's lane work first, that session posts each window it needs, and its all-clear, as `window`, and sends both directly to every peer session whose harness page records no board read; no other session queues a heavy ticket inside an announced window.
- When a peer asks, withdraw an unstarted ticket and queue it again; never stop a running ticket for a peer. Send a peer no other message about the lane.
- Start no detached run inside a ticket: `scripts/lane.ts` gives its launcher `ORKESTREL_LANE` set to the run's label, and `.agents/skills/orkestrel-dispatch/scripts/launch.ts --detach` exits 64 while it is set. A detached run takes no ticket; the `orkestrel-dispatch` skill's reference Long-running commands § Launch ownership states which runs to detach.
- Pass the command to `scripts/lane.ts` directly after `--`, never through `bash -c`: a background child under `bash` can survive the forced kill with a parent that names neither the launcher nor the command, and the next arrival then overlaps it.
- When a host's sessions run another serializer, keep using it until a scaffold release carries `scripts/lane.ts` and no command runs on the host, then move every caller in one step, because a second queue does not see the first.
- While another session holds the lane, edit your own files, read, and queue your commands. Set no clock windows and send no per-command acknowledgments.
- Class contention from another session per `.agents/skills/orkestrel-dispatch/SKILL.md` § Write the brief. Rerun the interrupted unit alone after the window clears.
- When the user stops work, post the stop as `stop`, and send it directly to every affected session whose harness page records no board read. Withdraw queued work by its id and preserve finished evidence.
- When neither the board nor a message channel reaches a peer session, coordinate through one tracked record holding owned paths and a dated log. Read its latest entry before each unit, log each landing, and delete the record when the shared work closes.
- A session that finds another session's hand-off record without the user's go-ahead reads it for context only.

## Bring up a harness

Answer each question on the harness's page under `references/`, from measurement on the host, before the harness carries a writer or runner lane:

1. Start: how does a lane start, and which role, model, and options does it accept?
2. Continue: how does an idle lane resume with its context, and what makes a resume valid?
3. Wake versus deliver: which send wakes an idle lane, and which only delivers?
4. Track: which identities must be retained (task, session, thread, process), and which change between launches?
5. Background: how does a long command run, what is its cap, and what happens at the cap and when the shell yields early?
6. Isolation: does a lane share the checkout, and how does it get its own?
7. Tools: which tools does a lane hold (shell, file write, messaging), and which actions does the harness refuse?
8. Limits: what happens to running lanes at a usage limit and after an idle period?
9. Host effects: does a lane's shell open windows or leave processes behind, and where does each shell call start?
10. Capability map: which engine serves each capability of `.agents/orchestration.md` § Roles? Record the map where that section's bullets direct.
11. Visibility: which launch channel shows the lane to the user, and can the user stop it there?

`references/cloud.md` holds the answers for a cloud sandbox host. A page holds the answers in its § Mechanics table, one row per question, and the field lessons under § Quirks, one "When X, do Y" directive per lesson; a measurement keeps its date. `.agents/transports/<harness>.md` owns a harness's CLI as a bench, and `.agents/platforms/<platform>.md` owns the host shell.
