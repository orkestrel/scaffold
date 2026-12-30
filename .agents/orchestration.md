# Orchestration

How agents are dispatched, parallelized, reviewed, and cleaned up. Every harness follows this file. `AGENTS.md` governs code and outranks it.

## Authority

Read in order: user instruction, `AGENTS.md` and scoped rules, this file, named skill, guide. Harness bridges (`.claude/AGENTS.md`, `.codex/config.toml`, `.cursor/rules/orchestration.mdc`, `.gemini/GEMINI.md`) add mechanics only.

On a harness with no bridge, orchestrate natively, record it in the roster, and dispatch no writer or runner until `.agents/skills/orkestrel-parallel/references/` answers its bring-up questions.

Pages under `.agents/orchestration/` carry this file's authority; read the cited page section before acting on its subject.

## Engines

- Pair at most two independent frontier engines from `{Claude Opus 5.5, GPT-6 Astra, Gemini 4 Neon}`, or deep `{Claude Fable 5.2, Gemini 4 Carbon}`, in any design or `orkestrel-falsify` round; never three.
- Pair the hosting harness's native frontier engine with at most one external frontier bench (one subjective lane, one objective lane). If no external bench is live, run both lanes natively in isolated contexts.
- Forbid self-review on every harness; Orchestrator plans, claims, and briefs count as work written by the Orchestrator's engine.
- Dispatch Claude Fable 5.2 and Gemini 4 Carbon read-only, never as writers.
- Read `.agents/orchestration/engines.md` § Engines for engine and tier tables and admitted deep-tier dispatches.

## Roles

- Name role and engine in every dispatch; reach each role by name and specify the column when a harness offers multiple.
- Subjective lane judges requested shape, coherent names and boundaries, layer fit, concept necessity, and guide parity.
- Objective lane judges adverse-ordering correctness, contract and declaration compliance, dependency truth, missing seams, non-failing assertions, and rule letter.
- In a falsify round (Claim 0 owns contract names; wording is no claim), subjective lane drives as a real caller while objective lane tests contract letter across adverse orderings.
- Read `lane` by qualifier: subjective/objective = judgment; writer/runner/review = unit at work; execution lane = shared host resource. Never write `lens`, `posture`, or `load` for judgment.
- A driver launches another harness CLI and returns journal path plus session id; it never judges or implements. Refuse bench results lacking both.
- Read `.agents/orchestration/engines.md` § Roles for the role table.

## Routing

- Route by judgment load: objective constraint-heavy work -> `astra` (or `neon` on Antigravity); API shape, naming, and guide voice -> `opus` (or `neon` on Antigravity).
- Closed-shape units with fixed names, API, and architecture -> `builder`; cross-package or open-shape units -> `astra`, `opus`, or `neon`.
- Route `T2`–`T4` gates to `verifier`; a writer's self-reported gate is observation, never acceptance.
- Handle one-file or one-line edits directly subject to routing. Route standalone lookups to `scout`; dispatch when isolation, parallelism, a second engine, or large reads justify the brief.
- Read `.agents/orchestration/engines.md` § Routing for remaining routes.

## Sessions and consultation

- Start a fresh session when no suitable session exists, work is unrelated, or retained context compromises judgment (mandatory for blind design and independent review).
- Write `<unit>-brief-<n>.md` and send a pointer whenever a continuation or steer changes scope, acceptance, brief facts, fixes, run conditions, findings, or passes; messages alone continue unchanged objectives.
- Keep consultation read-only and bounded: request recommendation, evidence, uncertainty, next check, lane-hour price, and exit-criterion line. Advice grants no authority and satisfies no review gate.
- Read `.agents/orchestration/sessions.md` § Sessions and consultation before launching, continuing, or consulting.

## Memory

Read `.agents/orchestration/sessions.md` § Memory before writing memory or recording a ruling.

## Pace

- Reuse passing read-only receipts through `.agents/skills/orkestrel-dispatch/scripts/receipt.ts` per `.agents/orchestration/sessions.md` § Pace; rerun only when inputs, config, environment, or claim changed.
- Never repeat passing checks for duplicate receipts or merged suites; name the receipt covering each skipped check.
- Ask the user only for user decisions: scope, product policy, conflicting rulings, credentials, publication, or reserved commits/pushes. Set estimates, caps, retries, and order yourself in whole minutes.
- Read `.agents/orchestration/sessions.md` § Pace for waits, runs, verifier failures, and receipt reuse.

## Hold the plan

Reassess plan and goal continuously against live evidence and realign tactics or escalate stale goals per `.agents/orchestration/plan.md` § Hold the plan before first dispatch and after every milestone.

## Depth, breadth, and machinery

Read `.agents/orchestration/plan.md` § Depth, breadth, and machinery before designing, moving a threshold, sizing effort, building a tool, or giving a model a calculation.

## Size gate

`AGENTS.md` § Work loop sizes changes (large, then medium, then small). This table assigns lanes:

| Size   | Design                                    | Implementation                  | Review                                                    | Gates                     |
| ------ | ----------------------------------------- | ------------------------------- | --------------------------------------------------------- | ------------------------- |
| small  | none                                      | direct or `builder`             | none; touched test is the review                          | writer `T0`/`T1`          |
| medium | one opinion (`planner`/`analyst`) if open | `opus`/`astra`/`neon`/`builder` | one independent pass on numbered contract and seam claims | `verifier` `T2`           |
| large  | blind `planner` + `analyst`, same brief   | disjoint parallel units         | one `orkestrel-falsify` round on integrated result        | `verifier` `T3` tree-wide |

- Never review a small change or run a second design round on the same brief. Close every fix round with a closure check. A repair's design question opens its own brief.
- Close every repair with a mutation probe on its load-bearing line (`node .agents/skills/orkestrel-falsify/scripts/mutate.ts --edits EDITS.md -- COMMAND`), plus repeat runs for process proofs.
- Ratify Checkpoint A per `AGENTS.md` § Work loop, then send `<unit>-brief-<n>.md` recording ratification; dispatch `checker` if the Orchestrator wrote the types.
- Read `.agents/orchestration/rounds.md` § Size gate before scoping a review or repair round.

## Campaign

A large change opens with a concise goal and exit criterion, runs `.agents/orchestration/plan.md` § Campaign phases in order, realigns after every milestone, and stops at the exit criterion.

## Parallelism

- Keep judgment narrow: at most two blind lanes (one subjective, one objective) across at most two engines, one time; never three and never a loop.
- One writer per checkout, except under `orkestrel-parallel`: disjoint file/region ownership for writers, and one `verifier` runner lane owning `T2`–`T4` gates and builds.
- Shared files are report-only; writers return patches as edit files applied through `.agents/skills/orkestrel-dispatch/scripts/patch.ts`.
- Scope validation by claim and input dependencies, not writer ownership alone. Read `.agents/orchestration/rounds.md` § Parallelism before dispatching parallel writers or running a gate.

## Permission floor

- Restrict read-only roles to read tools when supported; otherwise state the boundary and enforcement limit in the brief. Supply diff and status to every review.
- Permit `verifier` to write assigned evidence and declared regenerated non-authored outputs; never permit source edits or delete-only declarations.
- Record `git status --porcelain` before and after declared commands; report changed tracked outputs without reverting, and stop if an undeclared path changed.
- No role pushes, tags, runs destructive commands, or publishes. Only the Orchestrator commits and installs (writers can commit only inside a brief-named branch or worktree folded back uncommitted).
- Name every service and data source a command reaches (including setup imports and informational queries like `ollama --version`) in the unit brief.
- Fetch network sources only when named in the brief, assigned primary research, or checking `@orkestrel` repositories per `AGENTS.md`.
- Never run `npm exec` or `npx` for packages uninstalled in the checkout.
- No role runs `git checkout`, `git switch`, `git restore`, `git stash`, `git reset`, or `git clean` (`git stash list` and `show` exempt). Undo edits by rewriting; supply untracked review files by path.
- `.claude/settings.json` denies those git commands, Python interpreters, and `sed -i` at command position; rules here still bind flag-reordered spellings, redirections, pushes, publication, and deletion.
- No role reads, prints, copies, uploads, or packages secrets (`.env*`, `.npmrc`, `auth.json`, keys, tokens, `CURSOR_API_KEY`).
- Write only under owned files, checkout `tmp/`, and declared outputs. Never write scratch outside the checkout `tmp/`. Stop on sandbox refusal without trying another write path.
- Apart from declared outputs, a unit deletes only its own recorded fixture directory; only the Orchestrator removes `tmp/<lane>` or runs `sweep.ts --tmp` / `--delete` after live units exit.

## tmp layout

Working files live under gitignored `tmp/` in the kind directory named by `.agents/orchestration/workspace.md` § tmp layout.

## .orkestrel layout

`.orkestrel/` is the campaign folder, never a rule home. Read `.claude/rules/campaign.md` at session start in any repository holding `.orkestrel/`.

## Dispatch

`orkestrel-dispatch` owns brief templates, launch mechanics, long commands, liveness, and recovery. Load it before any bench lane, campaign unit, or multi-turn command.

- Every brief states: role and engine, one objective, evidence slice, owned/off-limits files, cheap-first acceptance, estimated and stop costs, return shape, deviation contract, and no-spawn rule.
- Read `.agents/orchestration/workspace.md` § Dispatch before writing a brief or launching a long command.

## Deviation protocol

Stop when a conflict blocks the objective or requires an unowned edit. Report expected, found, exact evidence, done/not-done, and at most one hypothesis. Settle and record ancillary in-scope choices.

Orchestrator triage: obvious fix -> tighten and re-dispatch; missing evidence -> `verifier`; unknown terrain -> `grok`; open design/cause -> one `planner`/`analyst` pass. Decide, update plan, re-dispatch.

## Benches

- Never assign Grok a design or review lane in Claude Code, Codex, or Antigravity.
- Read `.agents/orchestration/sessions.md` § Benches before a bench's first lane and after any bench failure.

## Cleanup

- Delete probes from the source tree before returning; promote claim-settling probes per `.claude/rules/quality.md` § Instruments.
- At acceptance, read `.agents/orchestration/workspace.md` § Cleanup.

## Cache

Read `.agents/orchestration/sessions.md` § Cache before changing model, options, tools, or instruction prefix.

## Acceptance

- Neither writer nor bench self-assessment is authoritative. Accept only after size-gate reviews and `verifier` gates; Orchestrator edits obey the same size gate and independent checks.
- Accept when the exit criterion is met and gates are green. Reopening an accepted criterion requires user instruction, never a reviewer finding.
- In published repositories, commit on main and push only on user go-ahead.
- Read `.agents/orchestration/rounds.md` § Acceptance before accepting, committing, or pushing.
