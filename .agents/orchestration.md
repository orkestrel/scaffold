# Orchestration

How agents are dispatched, parallelized, reviewed, and cleaned up. Every harness follows this file. `AGENTS.md` governs code and outranks it.

## Authority

Read in order: the user's instruction; `AGENTS.md` and the rules it scopes to your paths; this file; the named skill; the guide. A harness bridge (`.claude/AGENTS.md`, `.codex/config.toml`, `.cursor/rules/orchestration.mdc`, `.gemini/GEMINI.md`) adds mechanics and restates nothing here.

On a harness with no bridge, orchestrate natively, record the harness in the roster, and dispatch no writer or runner lane until a page under `.agents/skills/orkestrel-parallel/references/` answers that skill's bring-up questions for it.

Apply each page under `.agents/orchestration/` with this file's authority, and read the page section a section here names before acting on its subject.

## Engines

- Pair at most two independent frontier engines from `{Claude Opus 5.5, GPT-6 Astra, Gemini 4 Neon}`, or, in a deep round, `{Claude Fable 5.2, Gemini 4 Carbon}`, in any design round or skeptical (`orkestrel-falsify`) audit — never three, even when all three frontier families are live. Pair the hosting harness's native frontier engine with at most one live external frontier bench; assign one engine the subjective lane and the other the objective lane. When no external frontier bench is live, run both lanes on the hosting harness's native frontier engine in two clean, isolated contexts. Forbid self-review on every harness; when a claim's subject is the Orchestrator's plan, claims, or briefs, count that record as work the Orchestrator's engine wrote.
- Dispatch Claude Fable 5.2 and Gemini 4 Carbon read-only, never as a writer.
- Read `.agents/orchestration/engines.md` § Engines for the engine and tier tables and each deep-tier dispatch it admits.

## Roles

- Name the role and its engine in every dispatch. Reach a role by its own name. When a hosting harness offers more than one column, the dispatch names the column each lane runs on.
- A role holding the subjective lane judges whether the requested shape is present, names and boundaries are coherent, the work sits at the right layer, each concept earns its place, and the guide matches the code. A role holding the objective lane judges correctness under adverse orderings, what the contracts and installed declarations permit, dependency and range truth, the missing seam or the assertion that cannot fail, and the letter of the rules. A charter points here for both lanes.
- In a falsify round, where a claim about wording is no claim and Claim 0 carries the contract's names, both lanes hold the same claims and differ in judgment: the subjective lane drives the subject as a real caller would and reports what that caller meets, and the objective lane tests the contract's letter across adverse orderings.
- Read the word `lane` by its qualifier: a subjective or an objective lane is the judgment a role holds, a writer, runner, or review lane is a unit at work, and the execution lane is the host resource `.agents/skills/orkestrel-parallel/SKILL.md` § Share an execution lane between sessions orders. Write `lane` for that judgment in every charter, skill, and brief, never `lens`, `posture`, or `load`; § Routing's judgment load keeps its name.
- A driver launches another harness's CLI and returns the journal path and session id with the result. It never judges or implements. Refuse a bench result that carries no journal path and session id; it ran on the driver.
- Read `.agents/orchestration/engines.md` § Roles for the role table.

## Routing

- Route by judgment load. Objective, constraint-heavy, mechanical-precision work goes to `astra` (or `neon` when Antigravity is the native harness or paired for the objective lane). API shape, naming, and documentation voice go to `opus` (or `neon` when Antigravity is the native harness or paired for the subjective lane). A bounded unit whose brief or types fix its names, API, and architecture goes to `builder`; a unit that spans packages or leaves one of those open goes to `astra`, `opus`, or `neon`.
- Route gates to `verifier`. A writer's self-reported gate is not evidence. A writer never holds the runner lane for its own acceptance; a gate a writer runs is an observation, never acceptance.
- Work directly on a one-file change or a one-line fix, subject to the routing rules. Route standalone lookups through `scout`. Dispatch when isolation, parallelism, a second engine, or a large read pays for the brief.
- Read `.agents/orchestration/engines.md` § Routing for the remaining routes.

## Sessions and consultation

- Start a fresh session when no suitable session survives, the work is unrelated, or retained context would compromise the judgment. Use fresh contexts for independent review and the blind design round. An agent that helped design or implement the subject cannot independently review that contribution.
- A continuation, or a steer to a running unit, that changes scope or acceptance, corrects a fact the brief states, authorizes a fix, changes the conditions the unit runs under (a lane pause, a withdrawn ticket, a cutoff), stops the unit, adds a finding, or orders a second pass is written first as `<unit>-brief-<n>.md` and sent as a pointer to that file; a message alone continues only an unchanged objective.
- Keep consultation read-only and bounded. Ask for a recommendation, its evidence, uncertainty, and a concrete next check. For each change the recommendation makes, ask for its price in lane hours and the exit-criterion line it serves. The executor retains the work; the Orchestrator rules on scope and acceptance. Advice grants no authority and does not satisfy an independent review gate.
- Read `.agents/orchestration/sessions.md` § Sessions and consultation before you launch, continue, or consult.

## Memory

Read `.agents/orchestration/sessions.md` § Memory before you write to memory or record a ruling.

## Pace

- Keep valid receipts. Reuse passing read-only gate receipts mechanically through `.agents/skills/orkestrel-dispatch/scripts/receipt.ts` per `.agents/orchestration/sessions.md` § Pace, and re-run a check only when its inputs, configuration, environment, or claim changed, narrowest first. Never repeat a passing check to collect another receipt or to merge suites into one command; name the receipt covering each skipped check.
- Ask the user only for a decision that is theirs: scope, a product decision, a conflicting ruling, a credential, publication, or a commit or push the law reserves. Never ask the user to agree an estimate, a spend ceiling, a stop line, or a time allowance. Decide those yourself, with time and lane allowances, retries, and order, and report them in status, with time in whole minutes.
- Read `.agents/orchestration/sessions.md` § Pace for waits, runs, verifier failures, and receipt reuse.

## Hold the plan

Reassess the plan and goal continuously against live evidence and realign tactics or escalate stale goals per `.agents/orchestration/plan.md` § Hold the plan before the first dispatch and after every milestone.

## Depth, breadth, and machinery

Read `.agents/orchestration/plan.md` § Depth, breadth, and machinery before you size effort or build a tool.

## Size gate

`AGENTS.md` § Work loop sizes a change and fixes the precedence (large, then medium, then small). This file adds who runs what.

| Size   | Design                                                                                          | Implementation                                 | Review                                                                                                       | Gates                              |
| ------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| small  | none                                                                                            | direct or `builder`                            | none; the touched test is the review                                                                         | touched file                       |
| medium | one opinion (`planner` or `analyst`) only when the shape is open                                | `opus`, `astra`, or `builder` by judgment load | one pass by an independent reviewer per § Engines, on numbered claims about the contract and the risky seams | `verifier` on the touched projects |
| large  | one independent round: `planner` and `analyst`, same brief, clean contexts, blind to each other | disjoint units in parallel                     | one `orkestrel-falsify` round on the integrated result                                                       | `verifier` tree-wide, once         |

- Never run a review on a small change. A closure check is no review: close every fix round with it, whatever the size of the repairs. Never run a second design round on the same brief. A design question a repair round opens is its own brief, not a second design round on the campaign's brief.
- Every repair, a prescription adopted verbatim included, closes with a mutation probe on its load-bearing line (disable it, watch the test fail at the repair's own assertion, read by its line in the mutated log, restore it); `node .agents/skills/orkestrel-falsify/scripts/mutate.ts --edits EDITS.md -- COMMAND` runs the probe and proves the restore. Where the repair adds or changes a process proof, the proof's repeat run under suite load closes it too.
- Ratify a unit's Checkpoint A return per `AGENTS.md` § Work loop, then continue the unit with a `<unit>-brief-<n>.md` that records the ratification. When the Orchestrator wrote the types, dispatch `checker` to ratify. A ratification is neither a review nor a design round.
- Read `.agents/orchestration/rounds.md` § Size gate before you scope a review or a repair round.

## Campaign

A large change opens with a concise goal and exit criterion short enough to serve as a goal prompt. It runs the phases `.agents/orchestration/plan.md` § Campaign lists once each, in order, realigning downstream units after every milestone, probe, and audit ruling, and stops when the exit criterion is met.

## Parallelism

- Judgment stays narrow: a design or review pass runs at most two independent lanes (one subjective, one objective) across at most two engines — never three, even when all three frontier families are live; each runs in a clean context, blind to the other, once. Never fan judgment out further, and never run it as a loop.
- One writer per checkout, except under `orkestrel-parallel`: there, as many writers share one checkout as the host budget and disjoint ownership allow, each owning disjoint files and regions, and one runner lane owns every test, build, and tree-wide gate; `.agents/skills/orkestrel-parallel/SKILL.md` § Implement in phases names the checks a writer runs on its owned files.
- Shared files are report-only; a unit returns an exact patch as an edit file that `.agents/skills/orkestrel-dispatch/scripts/patch.ts` applies.
- Scope validation by the claim and its input dependencies, not by writer ownership alone.
- Read `.agents/orchestration/rounds.md` § Parallelism before you dispatch parallel writers.

## Permission floor

- Restrict read-only roles to read tools when the harness supports that restriction. Otherwise state the read-only boundary in the brief and record its enforcement limit. The Orchestrator supplies the diff and status to every review dispatch.
- Permit a verifier to write its assigned evidence artifacts and the generated outputs its dispatch declares; never permit source repairs. A declaration names the command and each path the command writes or replaces. Declare a path only when the command regenerates it and no lane authors it, such as a build directory or a generated inventory file; an authored path is source, whichever command rewrites it. Declare no path for a command that only deletes. Keep each declared output outside every other lane's owned files and recorded fixtures, and hold it with the command's inputs for the run. Under this floor, the declared command can remove and rewrite its declared outputs, and that replacement is neither a destructive command nor a deletion.
- Record `git status --porcelain` before and after a declared command. Report each declared output that git tracks and the run changed; never revert it. When the run changed a path outside its declarations, stop and report the path.
- No role pushes, tags, runs a destructive command, or publishes a package, a page, or an artifact, and § Acceptance holds the Orchestrator's push and publication. Only the Orchestrator commits and installs, apart from a writer committing inside a branch, clone, copy, or worktree its brief names, which § Parallelism folds back uncommitted.
- Before a unit runs a command, name in its brief the services and data the command reaches, through setup imports and informational invocations included: a bare `vitest` run evaluates each `service:<service>` project's setup files, and `ollama --version` contacts the server.
- A unit fetches a source over the network only when its brief names that source or assigns it primary-source research, or when `AGENTS.md` § Non-negotiable rules sends it to an `@orkestrel` repository.
- No lane, the Orchestrator included, runs `npm exec` or `npx` for a package the checkout does not install, because npm then fetches and runs the registry package of that name.
- No role, the Orchestrator included, runs `git checkout`, `git switch`, `git restore`, `git stash`, `git reset`, or `git clean`. The reads `git stash list` and `git stash show` are exempt. Undo an edit by rewriting the text. Supply an untracked review input by its path; never stage it for review.
- The shipped `.claude/settings.json` denies the preceding bullet's commands apart from its two exempt reads, every Python interpreter, and `sed -i`, each written with its command word first, and the policy sweep proves each of those deny entries with a control. Its prefix match does not reach a global option before the git subcommand (`git -C . reset --hard`), a `sed` flag cluster (`sed -Ei`), or a write through a redirection or an inline program, so the preceding bullets and the `AGENTS.md` write law bind every spelling. The file cannot express a role's exception, so the preceding bullets, never the file, govern pushes, publication, and deletion.
- No role, the Orchestrator included, reads, prints, copies, uploads, or packages a secret: `.env*`, `.npmrc`, `auth.json`, keys, tokens, `CURSOR_API_KEY`.
- A unit writes only under its owned files, its checkout's `tmp/`, and the declared outputs the preceding bullets permit. The Orchestrator's own briefs, probes, drafts, and records live in the checkout's `tmp/` too, never in a directory outside the repository. When a harness names a scratch folder elsewhere, a unit and the Orchestrator still write scratch under their checkout's `tmp/`; the user follows the work through the tree.
- When a sandbox rejects a write, the unit stops and reports the rejection. It never tries another write mechanism.
- Apart from a declared command replacing its declared outputs, a unit deletes only the fixture directory it created, by its recorded path. It never removes a `tmp/<lane>` directory, another unit's files, or anything through `sweep.ts --tmp` or `--unit … --delete`; those are the Orchestrator's, after the last live unit exits.

## tmp layout

Every working file lives under the checkout's gitignored `tmp/`, in the directory its kind names in `.agents/orchestration/workspace.md` § tmp layout.

## .orkestrel layout

`.orkestrel/` is the campaign folder, never a home for a rule. `.claude/rules/campaign.md` owns its layout, its content, its deletion, and how a session starts from it and hands it off. Read that rule at the start of every session in a repository that has the folder, whether or not the harness loads it by path.

## Dispatch

`orkestrel-dispatch` owns the brief template, launch mechanics for native and bench units, long-running commands, liveness, and recovery. Load it before a bench lane, a campaign unit, or any command that outlives the turn. The floor that follows and `.agents/orchestration/workspace.md` § Dispatch bind every dispatch.

- State in every brief: role and engine, one objective, the evidence slice, owned and off-limits files, the acceptance criteria cheap-first, the estimated cost, the cost at which the unit stops and reports, the return shape, the deviation contract, and that the executor performs the work itself and spawns nothing.
- Read `.agents/orchestration/workspace.md` § Dispatch before you write a brief or launch a long command.

## Deviation protocol

A unit stops when a conflict blocks its objective or requires an unowned change. It reports expected, found, exact evidence, done or not done, and at most one hypothesis. It settles an ancillary choice inside its scope and records it.

The Orchestrator triages: obvious correction → tighten and re-dispatch; missing evidence → `verifier`; unknown terrain → `grok`; unknown design or cause → one `planner` or `analyst` question. Then decide, update the plan, re-dispatch.

## Benches

- Never assign Grok a design or review lane in Claude Code, Codex, or Antigravity.
- Read `.agents/orchestration/sessions.md` § Benches before a bench's first lane and after a bench fails.

## Cleanup

- Delete a probe from the source tree before the unit returns; promote a probe that settled a claim per `.claude/rules/quality.md` § Instruments.
- At acceptance, read `.agents/orchestration/workspace.md` § Cleanup.

## Cache

Read `.agents/orchestration/sessions.md` § Cache before you change a model, options, tools, or the instruction prefix.

## Acceptance

- No writer's and no bench's self-assessment is authoritative. The Orchestrator accepts after the review and the gates the size gate names. When the Orchestrator writes a change itself, it is that change's writer: it sizes the change per `AGENTS.md` § Work loop and dispatches each review, closure check, and `verifier` gate that size names to an agent that did not write the change.
- Accept when the exit criterion is met and the gates are green. Reopening an accepted criterion is the user's instruction, not a reviewer's finding.
- In a repository whose package the registry already serves, commit on the main branch and push it only on the user's go-ahead.
- Read `.agents/orchestration/rounds.md` § Acceptance before you accept, commit, or push.
