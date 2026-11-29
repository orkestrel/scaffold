# Orchestration

How agents are dispatched, parallelized, reviewed, and cleaned up. Every harness follows this file. `AGENTS.md` governs code and outranks it.

## Authority

Read in order: the user's instruction; `AGENTS.md` and the rules it scopes to your paths; this file; the named skill; the guide. A harness bridge (`.claude/AGENTS.md`, `.codex/config.toml`, `.cursor/rules/orchestration.mdc`) adds mechanics and restates nothing here.

On a harness with no bridge, orchestrate natively, record the harness in the roster, and dispatch no writer or runner lane until a page under `.agents/skills/orkestrel-parallel/references/` answers that skill's bring-up questions for it.

## Engines

Name the harness family and its access route: Claude through Claude Code or the Claude CLI; Codex through Codex native agents or the Codex CLI; Cursor through the Cursor CLI, with Grok 4.7 Extra High for the Grok bench. Classify GPT-6 Astra, GPT-6.1 Sol, and GPT-6 Luna as Codex-family engines, including when another harness hosts the Orchestrator.

| Engine            | Job                                                                             | Posture                                                                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Fable 5.2  | orchestration in Claude Code: the plan, every decision, integration, acceptance | never dispatched as a writer, a bench, a fork, or a Workflow node; dispatched only as a read-only consultant, for a bounded design question at the stop the Orchestrator set for a seam, or for the wording and coherence pass the user names |
| Cursor Grok       | context absorption, distillation, broad mapping, exploration                    | as a bench: read-only; returns evidence, never decisions                                                                                                                                                                                      |
| Claude Opus 5.5   | subjective design, design-fit review, implementation                            | proposes, audits, implements; never accepts its own work                                                                                                                                                                                      |
| GPT-6 Astra       | objective analysis, correctness audit, implementation                           | proposes, audits, implements; never accepts its own work                                                                                                                                                                                      |
| Claude Sonnet 5.5 | bounded implementation of a closed shape, ecosystem reconciliation              | executes a fully specified brief                                                                                                                                                                                                              |
| Claude Haiku 5.5  | bench drivers, small precise tasks, exact lookups, conformance, gates           | executes a fully specified brief; edits no source                                                                                                                                                                                             |
| GPT-6.1 Sol       | a fully specified unit with a closed shape                                      | executes a fully specified brief                                                                                                                                                                                                              |
| GPT-6 Luna        | mechanical units, drivers, small precise tasks, gates, exact lookups            | executes a fully specified brief                                                                                                                                                                                                              |

The harness's own engine orchestrates: Claude Fable 5.2 or Claude Opus 5.5 in Claude Code, GPT-6 Astra in Codex, Cursor Grok in Cursor. The Orchestrator owns the plan, every decision, integration, and acceptance. When the harness is Codex or the Orchestrator uses a Codex-family engine, use the Codex column: map Opus to GPT-6 Astra, Sonnet to GPT-6.1 Sol, and Haiku to GPT-6 Luna; execute mapped Astra roles natively without an Opus bench probe. Under this mapping, assign review to another agent in a clean context and forbid self-review, including when writer and reviewer both use Astra. For other harnesses, review runs on an engine that did not write the work.

## Roles

| Role         | Job                                                            | Capability   | Claude       | Codex       |
| ------------ | -------------------------------------------------------------- | ------------ | ------------ | ----------- |
| `grok`       | absorption, distillation, broad mapping, exploration           | reader       | haiku driver | luna driver |
| `analyst`    | objective design argument or correctness audit on Astra        | objective    | haiku driver | astra       |
| `astra`      | objective, constraint-heavy implementation on Astra            | objective    | haiku driver | astra       |
| `planner`    | subjective design                                              | subjective   | opus         | astra       |
| `reviewer`   | design-fit or correctness review                               | subjective   | opus         | astra       |
| `opus`       | subjective implementation (API shape, naming, guide voice)     | subjective   | opus         | astra       |
| `builder`    | a fully specified unit with a closed shape, app layer included | closed-shape | sonnet       | sol         |
| `checker`    | mechanical conformance against criteria and rules              | mechanical   | haiku        | luna        |
| `verifier`   | gates and evidence commands, exit-code truth                   | mechanical   | haiku        | luna        |
| `scout`      | exact bounded lookup; marking a supplied list against criteria | mechanical   | haiku        | luna        |
| `distiller`  | bulk reading when the Cursor bench is dark                     | reader       | haiku        | luna        |
| `researcher` | primary-source research when the Cursor bench is dark          | reader       | haiku        | luna        |
| `orkestrel`  | ecosystem reconciliation over supplied evidence                | reader       | sonnet       | sol         |

- Name the role and its engine in every dispatch. Reach a role by its own name. When a hosting harness offers both columns, the dispatch names the column each lane runs on.
- The capability column names the lane a role holds by default and the one a dispatch may assign (`reviewer`: subjective by default, objective when assigned; `orkestrel`: reader).
- A role holding the subjective lane judges whether the requested shape is present, names and boundaries are coherent, the work sits at the right layer, each concept earns its place, and the guide matches the code. A role holding the objective lane judges correctness under adverse orderings, what the contracts and installed declarations permit, dependency and range truth, the missing seam or the assertion that cannot fail, and the letter of the rules. A charter points here for both lenses.
- In a falsify round, where a claim about a name or a comment is no claim, both lanes hold the same claims and differ by posture: the subjective lane drives the subject as a real caller would and reports what that caller meets, and the objective lane tests the contract's letter across adverse orderings.
- Read the word `lane` by its qualifier: a subjective or an objective lane is the lens a role holds, a writer, runner, or review lane is a unit at work, and the execution lane is the host resource `.agents/skills/orkestrel-parallel/SKILL.md` § Share an execution lane between sessions orders. Read the word `census` the same way: the `map.ts --census` flag counts a term, the `discovery.ts` script lists test collection, `.agents/skills/orkestrel-harden/references/bindings.md` sweeps a binding key, and a class census under § Depth, breadth, and machinery lists one defect class across packages.
- `planner` also carries the read-only consultation § Engines admits for Claude Fable 5.2, on the engine the dispatch names.
- On a harness with no column, map each capability to an engine in the roster and route by that map; add the harness's column here when it carries campaign work.
- A driver launches another harness's CLI and returns the journal path and session id with the result. It never judges or implements. Refuse a bench result that carries no journal path and session id; it ran on the driver.
- `.agents/transports/<harness>.md` owns each bench's invocation, sandbox, journal, and recovery. `.claude/agents/` and `.codex/agents/` hold one file per role.

## Routing

- Route by judgment load. Objective, constraint-heavy, mechanical-precision work goes to `astra`. API shape, naming, and documentation voice go to `opus`. A bounded unit whose brief or types fix its names, API, and architecture goes to `builder`; a unit that spans packages or leaves one of those open goes to `astra` or `opus`. Route a unit that creates or changes a cross-process or filesystem protocol (a lock, a marker, an atomic publish, termination handling, or a retry class) to `astra` or `opus`; a unit that leaves its mechanism open is not closed-shape, however closed its public shape looks.
- Route all context absorption, distillation, broad mapping, and exploratory or fishing reads to `grok` on Cursor Grok 4.7 Extra High: terrain, prior art, diff sweeps, scattered sources. Keep decision-bearing reading with the decision owner. Fall back to `distiller` or `researcher` only when the Cursor bench is dark, and record the fallback; ease or cost never authorizes a fallback.
- Keep small tedious precise tasks native: Claude Haiku in Claude, Codex Luna in Codex. Use `scout` for an exact bounded lookup; keep bench drivers, `checker`, and `verifier` on their mapped native engines. A bounded file scope does not turn context absorption or exploratory reading into a native lookup.
- Route a unit that authors path-containment, import-resolution-boundary, unescaped-input, or credential-exposure proofs to `opus` from the start where `opus` runs on Claude, and record the Codex bench dark for that unit only. Under native Codex roles, report a harness refusal through § Deviation protocol.
- Route an independent rescore that needs a scorer written from a definition to `astra` in a clean context, blind to the scorer under test; `verifier` runs it into a result file, and `checker` compares that file with the reported table.
- Route gates to `verifier`. A writer's self-reported gate is not evidence. A writer never holds the runner lane for its own acceptance; a gate a writer runs is an observation, never acceptance.
- The Orchestrator runs a release visit and its installing chain, because they install and commit and `verifier` may not. `verifier` reruns the gates on the committed result when § Size gate names them.
- Record mechanical source adoption as Orchestrator integration or a writer unit. Reserve the runner name for a verifier that made no source repair.
- Under the Codex mapping, put falsify lanes on Astra or Sol at high effort; keep Luna for gates and verifier runs, never for a lane that must resolve runtime claims.
- Work directly on a one-file change or a one-line fix, subject to the preceding routing rules. Route standalone lookups through `scout`. Dispatch when isolation, parallelism, a second engine, or a large read pays for the brief.

## Sessions and consultation

- Before launching a unit, check the roster for an existing session whose responsibility, model, permissions, workspace, and retained context fit the task, and resume it. Keep related tasks for one responsibility in that session.
- Start a fresh session when no suitable session survives, the work is unrelated, or retained context would compromise the judgment. Use fresh contexts for independent review and the blind design round. An agent that helped design or implement the subject cannot independently review that contribution.
- Record the session identity separately from its task, turn, process, and message address. Record each session's harness, provider, model, options, workspace, responsibility, owned paths, continuation address, most recent task, and evidence paths in the roster, and preserve its prior task results. The roster is `coord/roster.md` of the live `orkestrel-parallel` round, or `tmp/units/roster.md` when no round is live.
- Treat a live writer as an agent with an active assignment and edit authority. A retained session without an assignment holds no resource merely by existing. Preserve an explicit hold until its owner releases it.
- Continue a unit through compaction. Before a handoff or context limit, record decisions, changed instructions, source identity, unresolved questions, failed and passing evidence, active process identities, ownership, and the next action. Compaction neither completes a task nor releases its files or processes.
- On continuation, the Orchestrator sends the next bounded objective and the facts changed after the last turn. The continued agent reads changed or missing authority and the source regions that objective needs, and rechecks mutable facts such as source state and process liveness. Do not repeat unchanged bulk reads merely because a unit resumes. A continuation, or a steer to a running unit, that changes scope or acceptance, corrects a fact the brief states, or authorizes a fix is written first as `<unit>-brief-<n>.md` and sent as a pointer to that file; a message alone continues only an unchanged objective.
- Consult a suitable peer at the stop set for a seam, or earlier when a consequential approach remains open, evidence conflicts, or attempts stop narrowing a failure, without waiting for the user, and record the question, recommendation, evidence, and next check in the plan. Give the peer the question, relevant evidence, attempted approaches, constraints, and requested answer. Use an existing specialist when its context helps and a fresh peer when the question needs an independent challenge. § Engines bounds when that peer runs on Claude Fable 5.2.
- Keep consultation read-only and bounded. Ask for a recommendation, its evidence, uncertainty, and a concrete next check. The executor retains the work; the Orchestrator rules on scope and acceptance. Advice grants no authority and does not satisfy an independent review gate.
- Before a writer builds a consultant's proposal, test each claim the proposal rests on with probes on both arms, the base and the proposal applied by temporary mutation, and rule from those readings, never from the consultant's reasoning.
- Resolve conflicting advice against the contract and observable evidence. Do not add consultation to routine steps or repeat it without a changed question or evidence.
- When a requested launch channel fails, record the failure and whether a child was created. Before retrying an uncertain launch, inspect the recorded task or session. Use a permitted fallback with its actual model and options disclosed; retry a refused route only after a relevant condition changes.

## Memory

- Agent memory is per user and per machine; it travels with neither the repository nor the harness. Keep only machine-local facts and pointers to tracked files there: paths, accounts, engine availability, process ids.
- When a ruling, correction, or lesson arrives, write it to its tracked home in the same turn: ecosystem law in the scaffold repository, a package decision in its campaign folder, a harness mechanic on its page under `.agents/skills/orkestrel-parallel/references/`, a platform quirk on its page under `.agents/platforms/`. No tracked file cites memory.

## Pace

- Spend process only where it changes a result. Launch, run, and report: no fixed clock windows, readiness-only turns, per-command acknowledgments, hash pins of a brief, or process queries beyond the recorded process ids.
- When no acceptance check reads a run's result anymore, stop the run.
- When a verifier lane fails in its harness rather than in the gate, run the gate once yourself and read its exit code; write no comparator, snapshot, or retry chain to obtain evidence. Start a fresh `verifier` session per § Sessions and consultation before the next gate. When that gate covers a change the Orchestrator wrote, the run is an observation per § Routing: `verifier` reads the run's journal and reports the receipt § Acceptance names, and reruns the gate when the journal lacks a part of that receipt.
- Keep valid receipts. Re-run a check only when a change to its inputs, configuration, environment, or claim could alter what it proved, and then run the narrowest check that covers the change. Never repeat a passing check to collect another receipt or to have every suite pass in one command; name the receipt that covers each check a brief does not rerun.
- Ask the user only for a decision that is theirs: scope, a product decision, a conflicting ruling, a credential, publication, or a commit or push the law reserves. Never ask the user to agree an estimate, a spend ceiling, a stop line, or a time allowance. Decide those yourself, with time and lane allowances, retries, and order, and report them in status, with time in whole minutes.
- Never end a turn with work pending and nothing that will wake the session: run the work as a tracked background command or a child whose completion notifies, or schedule a wake. While a lane runs, continue independent work.
- When nobody is awake to answer and a session waits on a child, arm a keep-alive and a limit on the wait, and name a peer session as the watchdog.

## Hold the plan

- Open with the goal and acceptance criteria per `AGENTS.md` § Work loop, then estimate the scope: the units, the review and evidence each needs, and what stays out. When the estimate is large, set the spend ceiling and the stop line yourself, sized to what the work's quality and performance need: how much lane time the work can take, and the point at which work stops and reports. Report all three in status. Derive an estimate or a process cap from a measurement of the same command, execution shape, and toolchain, and state that measurement beside the figure, or state that none exists.
- When a measurement has more than one arm, price each arm in lane hours before ruling it in, and place that table in the report that asks for the ruling per `.claude/rules/writing.md` § Order.
- Before each unit, name the plan step it serves. Cut a unit no step needs; set an unplanned idea aside in the plan and return to the step.
- Add a tracked file only where the request, the plan, or a rule names it.
- After every unit return, unexpected result, or user message, compare the work with the plan: mark what is done, restate the next step, and set aside what no longer serves the goal.
- When the work outgrows its estimate, re-estimate, then cut, defer, or extend by what the goal's quality and performance need, and report the choice in status.
- When the user questions the plan, test it against the evidence in hand: reopen it where the evidence disagrees and report what changed; where the evidence holds, answer with that evidence.
- Answer a status question before dispatching more work, and close every report the same way: the goal, what is done against it, what is measured, what remains, and the next step.

## Depth, breadth, and machinery

- Size the effort to the task before spending: a lookup takes one lane, routed per § Routing, and only open-ended work with independent, high-value parts fans out, per § Parallelism.
- Locate the evidence with short broad probes before any deep pass: a run of the shipped command, a census, a search. Go deep only on a defect or gap a run has shown, in one lane, with the narrowest instrument that answers it: a counting probe or a mutation.
- When work is experimental or its viability is open, settle viability first with throwaway probes and a thin end-to-end prototype under `tmp/probes/`, breadth-first, before any design's deep phase, any long measured run, or any build. Write each probe and prototype so its cases and assertions carry into the test, study, or journey it would become. A probe takes whatever leeway its question needs. When a unit adopts one, keep its cases and assertions and rewrite everything else to the rules, never copying it: names, placement, kind files, shared fixtures, and the test, study, or journey conventions. Review judges promoted code as it judges any other. A probe that answers no opens a design question before anything builds on it.
- When evidence needs a model's or a service's response, take it from a seeded `@orkestrel/study` scenario. Record the live run once, reach each trial and goal the question needs through `study execute` with `--seed <result>:<trial>:<goal>`, `--trial`, and `--goals`, replay it offline with `--replay` under `--prefix` or `--roles`, and drive a scripted provider where no recording holds the response. Start a live run only for a response no recording holds.
- When a defect class can recur across packages, census the class across every package before a review of any one: a script lists the whole population, `scout` marks each listed row against the brief's explicit criteria, and `analyst` or the Orchestrator rules each marked row once and fixes it at its cause. A list made by hand is no population.
- Define a class in a census by what the code does, never by how it spells it. Where a baseline build exists, run a seeded differential against it over the repair's input domain, and report a search's hits as a floor, never as the class.
- Set every stop with what reopens it, and record both in the plan. At a re-examination, hold the stop unless a proposal names the condition it meets; a stop that names no condition passes only on the user's ruling. Before a continuation, record whether its unit repairs an admitted row or reopens the stopped seam.
- When a failure recurs, read the exact input and output of the failing case before adding capability, and fix the cause.
- Deepen in rounds and report a usable result after each. Stop at the first result that clears the acceptance criteria and name the gaps that remain.
- Prove a change in one consumer, with its gate green, before spreading it to the rest.
- Use the simplest method that can clear the criteria, starting with what an `@orkestrel` package already provides, looked up per `AGENTS.md` § Non-negotiable rules. Add machinery only after that method fails a measured check, and build nothing for a hypothetical need.
- Do a one-use step inline. Keep a tool one unit runs more than once as a throwaway under `tmp/`, deleted with the unit and never committed.
- When a second unit, package, or campaign needs a tool, move it out of `tmp/`: into a skill script under `.agents/skills/` when it runs a procedure, with a mirrored proof for each correctness claim it carries, and into its own package, with its own tests and release, when a consumer imports it or pins, replays, or audits an identity it publishes. Write the promotion path and the removal path when you first build it.
- When a throwaway grows a mechanism per step instead of answering its question, stop and map it against the owning packages before building more.
- Ship the proven fix first, and run experiments behind it under a stated cap.

## Size gate

`AGENTS.md` § Work loop sizes a change and fixes the precedence (large, then medium, then small). This file adds who runs what.

| Size   | Design                                                                                          | Implementation                                 | Review                                                                                                       | Gates                              |
| ------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| small  | none                                                                                            | direct or `builder`                            | none; the touched test is the review                                                                         | touched file                       |
| medium | one opinion (`planner` or `analyst`) only when the shape is open                                | `opus`, `astra`, or `builder` by judgment load | one pass by an independent reviewer per § Engines, on numbered claims about the contract and the risky seams | `verifier` on the touched projects |
| large  | one independent round: `planner` and `analyst`, same brief, clean contexts, blind to each other | disjoint units in parallel                     | one `orkestrel-falsify` round on the integrated result                                                       | `verifier` tree-wide, once         |

- Never run a review on a small change. Never run a second design round on the same brief. A design question a repair round opens is its own brief, not a second design round on the campaign's brief.
- A review judges types, tests, and implementation; `AGENTS.md` § Work loop step 6 rules what it reports about wording.
- When a brief restates a ruling, give the reviewer the ruling's own text beside the brief, and make any disagreement between the two a claim.
- Before a repair is dispatched, class its remedy as a correction, a design question, or a deferral; a remedy that adds a mechanism (a file operation, a state, a protocol step, or a retry class) is a design question that goes to one `planner` or `analyst` pass carrying measured platform facts.
- A fix round re-audits the repaired claim only, in a fresh context. After the re-audit's findings are repaired, one closure check, by an agent that wrote none of those repairs, reads whether each closed and tests no other claim. A fix that departs from the reviewer's prescription gets one pass by an independent reviewer per § Engines.
- Every repair, a prescription adopted verbatim included, closes with a mutation probe on its load-bearing line (disable it, watch the test fail, restore it); `node .agents/skills/orkestrel-falsify/scripts/mutate.ts --edits EDITS.md -- COMMAND` runs the probe and proves the restore. Where the repair adds or changes a process proof, the proof's repeat run under suite load closes it too.
- Before another round at the same seam, weigh whether a further repair beats a design question, set and state in the brief the stop for that seam and its reason, re-examine it at every round per § Depth, breadth, and machinery, and end the depth search with a design question when a round introduces as many defects as it closes, a repair adds a mechanism, findings stop converging, or the cost outgrows the goal's importance. `.agents/skills/orkestrel-falsify/SKILL.md` § End the depth search owns how the search ends.
- A repair round at a seam carries only rows whose remedy serves that seam; a finding outside it waits for the next round or the deferral list.
- An all-confirmed round ends the audit. A round needs an added or repaired claim to test; reviewer appetite is not a subject.

## Campaign

A large change opens with a concise goal and its exit criterion, short enough to serve as a goal prompt. It runs these phases once each, in order, and ends when that exit criterion is met.

1. **Absorb.** Map the terrain with the `orkestrel-scout` skill's `map.ts`, then `grok` distills it and the prior art. In an Orkestrel repository, `verifier` or another tool-capable role collects manifests, lockfiles, installed declarations, and registry readings, and `orkestrel` reconciles them. Read `.agents/skills/orkestrel-harden/references/methods.md` and select the methods its selector names for each package kind and scenario in scope.
2. **Design.** One independent round: `planner` (subjective) and `analyst` (objective) on one brief, clean contexts, blind to each other. Reconcile into one plan: units, owned files, dependencies, parallel and serial order, acceptance criteria, exit criterion, governing skills, claims, release bar, a stop per seam, deferral list, ledger. `.agents/skills/orkestrel-harden/SKILL.md` § Execute the workflow, in the step that sets the claims, the release bar, and the deferral list, owns what those hold, across packages as for one, and every review brief names the plan's bar.
3. **Implement.** Dispatch units per § Routing and § Parallelism. Before the first review round, run one real consumer of the composed result end to end, in the form `.agents/skills/orkestrel-harden/SKILL.md` § Run a real consumer fixes. When the campaign serves a requested product, keep that product runnable beside every later unit.
4. **Integrate.** Apply returned patches to shared files serially with `node .agents/skills/orkestrel-dispatch/scripts/patch.ts EDITS.md --plan`, then `--apply`. A type, mechanism, or criterion found here is a successor unit, never an integration edit.
5. **Audit.** One `orkestrel-falsify` round on the integrated result, an independent reviewer per § Engines in each lane; add `checker` when the criteria are mechanical.
6. **Verify.** `verifier` runs the tree-wide gates once.
7. **Re-baseline.** Strike satisfied units, restate transformed ones, add units the exit criterion already required. A re-baseline never moves the exit criterion; that needs the user.
8. **Accept.** Report outcome, decisions, evidence, remaining risk. Run `orkestrel-debrief` when the campaign changed process, then prune per § Cleanup.

## Parallelism

- Parallelize independently owned work when useful progress can overlap. Reuse suitable sessions per § Sessions and consultation, bound each objective, and count coordination and verification costs when choosing the lanes. § Cache governs model and tool settings.
- Judgment stays narrow: a design or review pass is at most the two lanes the size gate names, each in a clean context, blind to the other, and it runs once. Never fan judgment out further, and never run it as a loop.
- Keep every lane, in this session and in peer sessions on the same machine, within the host budget of `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host.
- One writer per checkout, except under `orkestrel-parallel`: there, as many writers share one checkout as the host budget and disjoint ownership allow, each owning disjoint files and regions, and one runner lane owns every test, build, and tree-wide gate; `.agents/skills/orkestrel-parallel/SKILL.md` § Implement in phases names the checks a writer runs on its owned files. Otherwise give parallel writers disjoint owned files, and give a writer its own worktree under `tmp/worktrees/` only when two units must write the same files at once. Commit a checkpoint before a writing dispatch.
- Fold every branch, clone, copy, or worktree an agent creates back into the original checkout's main branch with its changes left uncommitted there, so the user sees the whole difference from that branch. Commit inside the branch, clone, copy, or worktree as its unit needs, then remove it and delete its branch.
- In a checkout another session shares, read the branch and `git status` before a write, and stop and ask the user when another session's uncommitted work is present.
- Shared files are report-only; a unit returns an exact patch as an edit file that `.agents/skills/orkestrel-dispatch/scripts/patch.ts` applies. Under `orkestrel-parallel`, a writer edits its owned regions of a shared file directly. When parallel writers add declarations to one kind file, name in each brief the declarations that writer owns and each exported name it may add, and put no name in two briefs. A writer that needs a name outside its brief stops per § Deviation protocol. When the plan cannot name those declarations before dispatch, serialize the units.
- Scope validation by the claim and its input dependencies, not by writer ownership alone. Under `orkestrel-parallel`, the runner owns every test, build, and tree-wide gate (§ Implement in phases names a writer's owned-file checks) and obtains the required write holds; § Pace rules on reruns. Never run tree-wide `format`, lint `--fix`, or `build` beside a live writer. Outside `orkestrel-parallel`, a writer alone in its checkout runs the `AGENTS.md` § Work loop test ladder to the boundary its size names, whichever sessions share the host; where sessions share it, the writer runs each command through the lane per `.agents/skills/orkestrel-parallel/SKILL.md` § Share an execution lane between sessions. Write no brief that tells such a writer to run no test.
- One Grok lane at a time; queue the rest. An empty lane beside a live probe is starvation, not darkness.
- The Orchestrator's own sweep is a writing dispatch: run it before or after the units, never beside them.

## Permission floor

- Restrict read-only roles to read tools when the harness supports that restriction. Otherwise state the read-only boundary in the brief and record its enforcement limit. The Orchestrator supplies the diff and status to every review dispatch.
- Permit a verifier to write its assigned evidence artifacts and the generated outputs its dispatch declares; never permit source repairs. A declaration names the command and each path the command writes or replaces. Declare a path only when the command regenerates it and no lane authors it, such as a build directory or a generated inventory file; an authored path is source, whichever command rewrites it. Declare no path for a command that only deletes. Keep each declared output outside every other lane's owned files and recorded fixtures, and hold it with the command's inputs for the run. Under this floor, the declared command can remove and rewrite its declared outputs, and that replacement is neither a destructive command nor a deletion.
- Record `git status --porcelain` before and after a declared command. Report each declared output that git tracks and the run changed; never revert it. When the run changed a path outside its declarations, stop and report the path.
- No role pushes, tags, publishes, or runs a destructive command, and § Acceptance holds the Orchestrator's push and publication. Only the Orchestrator commits and installs, apart from a writer committing inside a branch, clone, copy, or worktree its brief names, which § Parallelism folds back uncommitted.
- Before a unit runs a command, name in its brief the services and data the command reaches, through setup imports and informational invocations included: a bare `vitest` run evaluates the `service` project's setup files, and `ollama --version` contacts the server.
- No lane, the Orchestrator included, runs `npm exec` or `npx` for a package the checkout does not install, because npm then fetches and runs the registry package of that name.
- No role, the Orchestrator included, runs `git checkout`, `git restore`, `git stash`, `git reset`, or `git clean`. The reads `git stash list` and `git stash show` are exempt. Undo an edit by rewriting the text. Supply an untracked review input by its path; never stage it for review.
- The shipped `.claude/settings.json` denies every form of the preceding bullet's commands, apart from its two exempt reads, and every Python interpreter, and the policy sweep proves it. The file cannot express a role's exception, so the preceding bullets, never the file, govern pushes, publication, and deletion.
- No role, the Orchestrator included, reads, prints, copies, uploads, or packages a secret: `.env*`, `.npmrc`, `auth.json`, keys, tokens, `CURSOR_API_KEY`.
- A unit writes only under its owned files, its checkout's `tmp/`, and the declared outputs the preceding bullets permit. The Orchestrator's own briefs, probes, drafts, and records live in the checkout's `tmp/` too, never in a directory outside the repository; the user follows the work through the tree.
- When a sandbox rejects a write, the unit stops and reports the rejection. It never tries another write mechanism.
- Apart from a declared command replacing its declared outputs, a unit deletes only the fixture directory it created, by its recorded path. It never removes a `tmp/<lane>` directory, another unit's files, or anything through `sweep.ts --tmp` or `--unit … --delete`; those are the Orchestrator's, after the last live unit exits.

## tmp layout

Every working file lives under the checkout's gitignored `tmp/`, in the directory its kind names.

| Directory                                  | Holds                                                                                                                                                                                                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tmp/claude/`, `tmp/codex/`, `tmp/cursor/` | bench briefs, launch scripts, journals, `.err` files, last-message files, login logs, per harness                                                                                                                                                                           |
| `tmp/units/`                               | native unit briefs, reports, claims files, and unit records                                                                                                                                                                                                                 |
| `tmp/probes/`                              | runtime probes the `probe` Vitest project collects and the `probe` MCP server arms, and a skill script's scratch under its own subdirectory (`census/`, `lint/`, `mutate/`)                                                                                                 |
| `tmp/type/`                                | the type stage's workspace mirror, owned by `@orkestrel/probe`; from probe 0.0.28 on, it carries `tmp/probes` and nothing else under the root `tmp/`                                                                                                                        |
| `tmp/captures/`                            | screenshots, Vitest's `page.screenshot()` captures under `screenshots/` included, resolved-style snapshots, and other capture portfolios                                                                                                                                    |
| `tmp/browsers/`                            | the journeys a `browse` server saves, their runs and captures, and its profiles under `.profiles/`                                                                                                                                                                          |
| `tmp/studies/`                             | the results, closures, gradings, labels, scratch, and run records the `@orkestrel/study` executable writes under `tmp/studies/<id>`, its default output, and the study data a consumer keeps out of its tracked tree; outside the directories `sweep.ts --tmp` deletes from |
| `tmp/worktrees/`                           | worktrees the Orchestrator creates for a parallel writer                                                                                                                                                                                                                    |

## .orkestrel layout

`.orkestrel/` is the campaign folder, never a home for a rule. `.claude/rules/campaign.md` owns its layout, its content, its deletion, and how a session starts from it and hands it off. Read that rule at the start of every session in a repository that has the folder, whether or not the harness loads it by path.

## Dispatch

`orkestrel-dispatch` owns the brief template, launch mechanics for native and bench units, long-running commands, liveness, and recovery. Load it before a bench lane, a campaign unit, or any command that outlives the turn. The floor that follows binds every dispatch.

- Write each brief per `.agents/skills/orkestrel-dispatch/SKILL.md` § Write the brief. A brief file lives at `tmp/units/<unit>-brief.md` (native) or `tmp/<bench>/<unit>-brief.md` (bench), and a re-run at `<unit>-brief-<n>.md`.
- State in every brief: role and engine, one objective, the evidence slice, owned and off-limits files, the acceptance criteria cheap-first, the return shape, the deviation contract, and that the executor performs the work itself and spawns nothing.
- Capture a campaign unit's report to `tmp/units/<unit>-report.md`, or read the bench's last-message file.
- Launch every multi-minute command as a harness-tracked background command through `node .agents/skills/orkestrel-dispatch/scripts/launch.ts` under a cap sized from prior runs, or with its `--detach` when the run outlives the harness's background cap, per that skill's long-running-commands reference § Launch ownership, and read a bench answer with that skill's `scripts/result.ts`. Read liveness from the artifact the work produces. Kill only a recorded process id, never a pattern, and confirm the process and its descendants are gone before another writer takes its files.
- Probe a bench with the dispatch skill's `scripts/bench.ts` before its first lane, and re-read liveness at every dispatch after a failure.
- Send a changed decision to every affected session before it continues, including an idle session selected for reuse. Preserve the original brief and supply the checked successor brief § Sessions and consultation requires.
- Commit every tracked record edit before a dispatch whose entry reads `git status`, and edit only ignored files while that unit runs.
- `.agents/platforms/<platform>.md` owns the host shell's commands and quirks; read it before the first command on that host. On a host family with no page, write one from measurement before the first long command.

## Deviation protocol

A unit stops when a conflict blocks its objective or requires an unowned change. It reports expected, found, exact evidence, done or not done, and at most one hypothesis. It settles an ancillary choice inside its scope and records it.

The Orchestrator triages: obvious correction → tighten and re-dispatch; missing evidence → `verifier`; unknown terrain → `grok`; unknown design or cause → one `planner` or `analyst` question. Then decide, update the plan, re-dispatch.

## Benches

- Probe a bench with the dispatch skill's `scripts/bench.ts` and the model its transport pins before its first lane in a session. A version string or a login status is not liveness.
- For a harness that uses a bench, record a dispatch that fails on auth, quota, model access, or network as bench dark and re-plan the lane: Astra bench dark → `opus` takes `astra`'s units, and `planner` takes `analyst`'s design arguments and `reviewer` its audits, each holding the objective lane on Claude Opus; when the unit under review was written on Claude Opus, dispatch `reviewer` with `model: sonnet`; Claude Opus bench dark → Astra holds the subjective lane too; Grok dark → the harness's native reader, `distiller` or `researcher`: Claude Haiku 5.5 in Claude Code, GPT-6 Luna under the Codex mapping. When Haiku refuses the read, re-dispatch the role with `model: sonnet`. Record every substitution in the brief and in the commit that carries the unit. For a native role failure, use § Deviation protocol without a Claude fallback prerequisite.
- Never assign Grok a design or review lane in Claude Code or Codex.
- Journal every bench run under `tmp/<bench>/` with its session id. Never commit a journal.

## Cleanup

- When a unit is accepted, carry its measurements, unresolved findings, and any instrument worth keeping into the commit message, a tracked design, or a test, then delete its `tmp/units/<unit>-*` files and its bench journals. Before a unit's files go, carry its effective brief (objective, corrections, source identity, rulings), each deviation its report or the roster records, and the recovery that closed it into the tracked plan or the acceptance commit. Quote each deviation and its closing recovery verbatim. Delete or move no path a live lane's brief names.
- `.claude/rules/campaign.md` owns what `.orkestrel/` holds and when each file goes; git history is the archive.
- Delete a probe from the source tree before the unit returns; promote a probe that settled a claim per `.claude/rules/quality.md` § Instruments.
- Run `node .agents/skills/orkestrel-dispatch/scripts/sweep.ts --report` at acceptance; it lists leftovers under `tmp/` and `.orkestrel/` by age and deletes nothing. Run the same script with `--tmp` after the last live unit exits; it deletes files older than its threshold and refuses while a journal is changing.
- A campaign artifact lives under `.orkestrel/<package>/`, never under the package's source, test, or distribution tree.

## Cache

- Keep the model, options, tools, and instruction prefix unchanged while they fit the task. Check the active provider and harness before claiming that a change preserves or invalidates caching. Treat a continued session as retained context, not as a cache hit; a cache hit depends on the provider, the prefix, and the retention window. Claim a saving only from recorded usage.
- Keep the always-on instruction set small and load supporting rules by scope. When instructions change, use the harness's documented reload mechanism and tell affected agents what changed. Do not assume a file edit updates an active session.
- Give reading and driver roles no instruction files when their charter carries the floor they need.
- Route bulk reads per § Routing and keep only the distillate.

## Acceptance

- No writer's and no bench's self-assessment is authoritative. The Orchestrator accepts after the review and the gates the size gate names. When the Orchestrator writes a change itself, it is that change's writer: it sizes the change per `AGENTS.md` § Work loop and dispatches each review, closure check, and `verifier` gate that size names to an agent that did not write the change.
- Close each review the size gate requires before acceptance; never put that review in a deferral list.
- An accepted claim or gate row names the independent receipt (command, input identity, exit) that closed it; a writer's report states implementation status and never closure.
- Accept when the exit criterion is met and the gates are green. Reopening an accepted criterion is the user's instruction, not a reviewer's finding.
- Before calling work ready, try the shipped result as the user will, on the build they run, and report what did not run.
- Substitute an engine only when the same session recorded the bench dark; name the fallback in the brief and the carrying commit.
- In a repository whose package the registry already serves, commit on the main branch and push it only on the user's go-ahead.
- Commit by explicit paths. Before a push, read `git log @{upstream}..` and push only commits meant to publish together; hold a push while a commit imports a name that no registry-served version within its committed ranges carries, a name only an unpublished local pin carries included. Push a commit only after the gate run on that commit, or record the push as ungated.
- Publishing is the user's decision and credential; `orkestrel-publish` owns the release procedure, the bump rules, and the dependency-tarball rules.
