# Plan, depth, and campaign

Applies `.agents/orchestration.md` authority to plan alignment, deferrals, depth, machinery, and campaign phases.

## Hold the plan

- Open with goal, acceptance criteria, and scope estimate (units, reviews, evidence, exclusions). For large work, set spend ceiling and stop line yourself and report both with time available.
- Derive estimates and process caps from a measurement of the same command, execution shape, and toolchain, citing that run or stating none exists.
- Price multi-arm measurements in lane hours before ruling them in; place the table in the ruling report per `.claude/rules/writing.md` § Order.
- Name the plan step each unit serves; cut units no step needs and log unplanned ideas in the plan. Add tracked files only where request, plan, or rule names them.
- Keep `.orkestrel/<package>/plan.md` (§ State, § Sequence) and `ROADMAP.md` aligned at every milestone. Answer status questions before dispatching, closing with goal, done, measured, remaining, next.

Autonomous Reassess/Realign loop (execute after every unit return, milestone, probe result, audit ruling, upstream release, or user message):

1. **Reassess:** Compare live evidence against plan premises, active estimates, open decisions, and exit criterion; test user questions against evidence in hand.
2. **Realign:** Mark done work, strike obsolete steps, invalidate disproved premises, update downstream briefs, stop superseded runs per `sessions.md` § Pace, and adjust tactics inside the goal on your own.
3. **Escalate:** When live evidence makes the stated goal or exit criterion stale, blocked, or mis-framed, surface the evidence immediately and ask the user to realign before running obsolete work.

## Deferrals

- Before cutting or deferring any claim, bar, governing-skill step, or capability, record it in `plan.md` `## Deferrals` (`Id | Subject | Opened | Trigger | Reviewed | Disposition | Evidence`) or cite a user ruling.
- State a concrete reopen trigger for every row; vague triggers (`later`, `soon`, `tbd`, `eventually`) are refused. Take dropped goal-unsettled capabilities to the user.
- Validate deferrals with `node .agents/skills/orkestrel-dispatch/scripts/deferral.ts --check PATH [--final]` and pass `--deferrals PATH` to `brief.ts --check`.
- On review, assign each row `PROMOTE` (schedule in `§ Sequence`), `HOLD` (`count < 3`; `count >= 3` fails check and forces `PROMOTE` or `KILL`), or `KILL` (drop with ruling/evidence; remove before `--final`).
- Close every `PROMOTE`, `HOLD`, and `KILL` row before `deferral.ts --check --final`, which refuses each open row; execute, refute, or move each remaining `HOLD` row to `ROADMAP.md`.

## Depth, breadth, and machinery

- Size effort before spending: one lane for lookups per `.agents/orchestration.md` § Routing; fan out only independent high-value work per § Parallelism.
- Probe broadly and cheaply first (shipped command, census, search); go deep in one lane with the narrowest instrument (counting probe or mutation) only on observed gaps.
- Before designing, editing, or moving a threshold, run read-only probes on real inputs, weights, tokenizers, or evaluation rows. Move a threshold or loosen an assertion only after measuring the root cause.
- While a long run is live, keep its frozen scorer and pinned `dist` snapshot unchanged, and read no output file that the run is still writing.
- Prove uncertain viability breadth-first with throwaway `tmp/probes/` prototypes before deep design or builds. Update the plan immediately when a probe answers no.
- Structure probes so cases and assertions promote cleanly into tests, studies, or journeys; rewrite surrounding code to rules on promotion.
- Take model/service responses from seeded `@orkestrel/study` recordings (`--seed`, `--trial`, `--goals`, `--replay`) or scripted providers; run live only when no recording holds the response.
- Census cross-package defect classes by behavior (not spelling) before per-package review: script lists full population, `scout` marks criteria, `analyst`/Orchestrator fixes cause. Hand lists are invalid.
- Where a baseline build exists, run a seeded differential over the repair's input domain; report grep hits as a floor, never the full class.
- Record every seam stop with its reopen condition in the plan; hold stops unless a proposal meets that condition or the user rules otherwise. Record whether continuations repair or reopen.
- On recurring failures, read exact failing input/output and fix the cause before adding capability. Deepen in rounds, report usable results, and stop at the first green result naming gaps.
- Prove changes in one consumer with green gates before spreading. Start with existing `@orkestrel` primitives per `AGENTS.md`; add machinery only after simpler methods fail a measured check.
- Route calculation, unit conversion, numeric extraction, validation, narration, and clarification through declared `@orkestrel/reason`, `@orkestrel/interpret`, and `@orkestrel/intake` before an ad-hoc regex or a model guess.
- Run table and multi-axis rule checks through `orkestrel-matrix`. Log every miss or limit of this machinery in the plan as an upstream hardening item with a concrete counterexample.
- Inline one-use steps; keep single-unit tools under `tmp/` and delete with the unit. Move multi-unit tools to `.agents/skills/*/scripts/` (with mirrored proof) or a dedicated package if imported/pinned.
- Write promotion and removal paths when creating a tool. If a throwaway grows mechanisms per step, stop and map against owning packages. Ship proven fixes before capped experiments.

## Campaign

Run large-change phases in order:

1. **Absorb.** Map terrain with `orkestrel-scout` `map.ts`, distill with `grok`, collect manifests/declarations/registry readings with a tool lane, reconcile with `orkestrel`, select `methods.md` methods.
2. **Design.** One blind round (`planner` subjective, `analyst` objective) on one brief. Reconcile units, ownership, order, criteria, claims, release bar, seam stops, deferrals, ledger. Consult only open questions after.
3. **Implement.** Dispatch per `.agents/orchestration.md` § Routing and § Parallelism. Run one real end-to-end consumer before first review; keep requested products runnable beside later units.
4. **Integrate.** Apply shared-file patches serially with `patch.ts --plan` then `--apply`. Open successor units for missed types or criteria. Scan diffs for forbidden dependency surfaces before folding.
5. **Audit.** One `orkestrel-falsify` round on the integrated result with independent frontier reviewers per § Engines.
6. **Verify.** `verifier` runs `T3` tree-wide gates one time (chunked through `lane.json`).
7. **Re-baseline.** Run final Reassess/Realign after verification: strike done units, restate transformed ones, validate deferrals with `deferral.ts --check --final`. Moving exit criteria requires the user.
8. **Accept.** Report outcome, decisions, evidence, remaining risk. Run `orkestrel-debrief` when process changed, then clean up per `.agents/orchestration.md` § Cleanup.

For package hardening, order and repeat these phases per `orkestrel-harden` § Run the perfection cycle.
