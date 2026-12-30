# Rounds, parallelism, and acceptance

`.agents/orchestration.md` points here for seam rounds, parallel writers and validation, and acceptance records. Apply this page with that file's authority.

## Size gate

- Reviews judge types, names, placement, tests, and implementation; `AGENTS.md` § Work loop Document pass governs wording findings.
- Give the reviewer each ruling a brief restates verbatim and make any discrepancy a claim; after a ruling recalibrates a bar, update the claims brief before dispatching falsification.
- Classify every repair before dispatch as correction, design question, or deferral. Remedies adding mechanisms (file ops, states, protocol steps, retry classes) need a measured `planner`/`analyst` pass before acceptance.
- Error-channel plumbing that surfaces an existing failure can land in the repair round without a separate design pass.
- A fix round re-audits repaired claims through one single-purpose closure check by a non-author in a fresh context, which also checks for introduced defects.
- When a repair closes a defect class, have the closure check rerun the supplied census and negative control, bounded to the named findings, that class's population, and introduced defects.
- Lock every `CONFIRMED` claim across fix rounds; reopen one only when a repair changes its inputs or a reproduced failure falsifies it.
- Return an `OPEN` closure finding to its repair row and repeat the closure check on that finding and its class alone; when the finding recurs, apply the seam stop.
- When `VERDICT: FAIL` rests only on wording, `ADVISORY`, or non-blocking findings, leave the verdict unedited, rule the round passed on its evidence, and record each finding in `## Deferrals`.
- When a review brief carries a non-blocking Part 2, return its rulings before the terminal line and derive that line from Part 1 alone.
- Fixes departing from the reviewer's prescription take one independent review pass per `.agents/orchestration.md` § Engines.
- Before repeating a seam round, set and re-examine its stop per `plan.md` § Depth, breadth, and machinery; switch to a design question when defects stop converging, repairs add mechanisms, or cost exceeds value.
- Scope seam repair rounds strictly to rows serving that seam; route unrelated findings to later rounds or `## Deferrals`. An all-confirmed round ends the audit.

## Parallelism

- Parallelize independent work when overlap pays; reuse suitable sessions per `sessions.md`, bound objectives, and account for coordination and `sessions.md` § Cache costs.
- Keep every lane across this session and peer sessions within `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host limits.
- Outside `orkestrel-parallel`, assign disjoint files; use `tmp/worktrees/` (or harness child worktrees) only when two units must edit the same file concurrently.
- Commit before writing dispatches except paired contract and consumer edits, which land together.
- Fold agent branches, clones, copies, or worktrees back into main uncommitted; after size-gate checks pass, Orchestrator commits one fold, tags cited commits, removes worktrees, and leaves branch deletion to the user.
- In shared checkouts, inspect branch and `git status` before writing; stop and ask the user if another session's uncommitted work exists.
- Under `orkestrel-parallel`, writers edit owned regions of shared files directly; briefs name disjoint declarations and exported names per kind file. Keep both sides on import conflicts.
- Worktree writers return guide-table rows as `patch.ts` edit files instead of editing the guide table. Writers needing unbriefed names stop per § Deviation protocol; serialize units when declarations cannot be pre-named.
- Writers execute only `T0` (scoped format, lint, typecheck, `prove`/probe) and `T1` (touched test file or `npm run test:guides`), through `lane.ts` on shared hosts, then stop; assign no writer `T2` or `T3` suites.
- `verifier` owns every `T2` (project), `T3` (tree-wide chunked through `lane.json`), `T4` (live/expensive), and build gate plus write holds.
- Run every gate step through `lane.ts` with `--journal` and `--errors` paths no earlier step used, and keep each file until acceptance closes.
- Never run tree-wide `format`, lint `--fix`, or `build` beside live writers, or `build`, `clean`, or `npm pack` beside a test, journey, or dev-server process in the same checkout.
- Run one Grok lane at a time and queue the rest; an empty lane beside a live probe is starvation, not darkness. Run Orchestrator sweeps before or after writer units, never concurrently.

## Acceptance

- Close every size-gate review before acceptance; never defer a required review.
- Every accepted claim or gate row cites its independent receipt (command, input identity, exit code); writer reports state implementation status, never closure.
- Close a medium or large unit only after a `verifier` evidence audit returns `AUDIT: PASS`; `AUDIT: FAIL` names each failed check and reopens the unit.
- Brief that audit to check firsthand: the diff and `git status --porcelain` against scope, lint and policy gates, each repair's red-then-green proof, each planted negative control, and each cited receipt and journal on disk.
- Report every figure that lacks a preserved journal as quoted, never as verified.
- `receipt.ts` gate rows record stored leaf receipt `key`, `commit`/`dirty` state, and `recorded` timestamp (never synthetic composite keys). Doc-only runtime reuse cites the reused receipt and commit.
- Try the shipped result on the user's build before calling work ready, and report what did not run.
- Substitute an engine only when the same session recorded its bench dark; name the fallback in brief and carrying commit.
- Commit by explicit paths. Before pushing, inspect `git log @{upstream}..`; hold pushes importing unpublished or local-pin-only names, and push only gated commits (or record ungated).
- Publication requires user approval and credentials; `orkestrel-publish` owns release order, bump rulings, and tarball rules.
