---
name: orkestrel-falsify
description: >-
  Run one skeptical audit round against finished work: write the subject as numbered falsifiable claims, dispatch independent auditors instructed to falsify them, reconcile their evidence, and rule. Use when the size gate in `.agents/orchestration.md` names a review, before a fix round is accepted, before a version bump or publication, or when a defect has recurred across rounds. Do not use it for a small change, a mechanical rename, or a round with no added or repaired claim to test.
---

# Falsify

One round ending with a ruling. `.agents/orchestration.md` § Size gate decides when a round runs, what a fix round re-audits, and when an all-confirmed round ends the audit.

## Scripts

Run from the checkout root with `node`. Read `references/scripts.md` (and `--help` or opening comments) before its first run in a session, including how a review lane runs the script in a copy of the commit under review.

- `scripts/mutate.ts` runs a mutation probe from an edit file (`--edits`), restores a run left by a forced kill (`--restore`), and lists or runs function-body sweeps (`--sweep`).

## Run a round the size gate does not name when

- a version is about to be bumped, packed, or published;
- the same defect class appeared across multiple rounds.

Before a release-candidate round, run fresh-clone and packed-consumer smoke checks per the `orkestrel-harden` skill's reference Production hardening § Isolate fresh clones and packed consumers and pass their receipts to the lanes.

## Write the claims

For a one-lane review, carry claims inline in the brief or write `tmp/units/<unit>-claims.md`; for multi-lane reviews, write that claims file and point every lane at it. Read `references/brief.md` for claim format.

- State the subject as numbered falsifiable claims that concrete inputs, states, or interleavings could disprove; never write "review this diff".
- Derive claims from adverse conditions: cancellation, restart, concurrency, partial failure, malformed input, resource exhaustion, and non-happy-path orderings.
- Extract implicit lifecycles or multi-flag state into a transition matrix or probe (`.agents/skills/orkestrel-matrix/SKILL.md`) instead of tracing branches in prose.
- Limit claims to public contracts and risky seams; omit prose or wording claims (deferred to `AGENTS.md` § Work loop Document pass).
- Open every public-API, `*/types.ts`, or class change with Claim 0: names (`.claude/rules/names.md`), placement (`.claude/rules/architecture.md`), interface parity, and clean `scaffold surface`.
- Supply required evidence: actual diff and `git status --porcelain` for code; capture portfolio plus source for rendered surfaces; proposal, canon, and motivation for designs.
- Name each claim's concrete settling row (Claim 0 settles on `scaffold surface`, `npm run lint:check` `policy/*`, `.agents/skills/orkestrel-harden/scripts/census.ts`, and `npm run test:guides`).
- Name a `tmp/probes/` folder for shell-equipped lanes (edit no source, obey `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host, delete before return), state stakes, and carry prior rulings into successor briefs.

## Dispatch the lanes

- Medium: one independent reviewer per `.agents/orchestration.md` § Engines. Large: objective and subjective lanes on the same claims file in clean blind contexts (plus `checker` for mechanical criteria).
- Run narrow closed-shape compliance audits beside objective frontier lanes per [Scoped compliance audit](references/scoped-compliance-audit.md).
- Tell any lane when its own engine authored the half it audits.
- Run required shell probes yourself for shell-free lanes (using `scripts/mutate.ts` for mutation probes) and hand them controls and logs.
- Auditors edit no source and spawn nothing; reports stay immutable and receipts stay until acceptance closes per `.agents/orchestration.md` § Cleanup.

## Verdict shape

Every review lane returns:

1. Numbered verdicts in claim order: `CONFIRMED` (with attempt), `BROKEN` (failing input/state and minimal non-mechanism fix or design question), `UNRESOLVED` (missing settling evidence), or `NOT-EVIDENCED` (missing capture).
2. Substantiated outside findings to the `BROKEN` standard, followed by advisory cost findings marked `ADVISORY` per `.claude/rules/quality.md` § Performance (advisories never enter the terminal line).
3. Tested and held: passing checks outside verdicts and adjacent behaviors confirmed correct.
4. One terminal line: `VERDICT: PASS` (every claim `CONFIRMED`, zero blocking outside findings) or `VERDICT: FAIL <claim numbers>; outside the claims: <finding ids or none>`.

An outside finding enters the terminal line only above the brief's bar (or all substantiated outside findings if no bar is named). Before confirming a proof claim, name the mutation that makes the proof fail and verify assertions distinguish it. Re-audits also report introduced defects and dropped requirements without process diaries.

A closure check returns instead:

1. One line per named finding in brief order: `CLOSED` with receipt (command, input identity, exit, decisive assertion line) or `OPEN` with the still-failing input.
2. One terminal line: `VERDICT: PASS` when all read `CLOSED`, or `VERDICT: FAIL <finding ids>`.

When a fix round repaired only outside findings, its closure check serves as its re-audit and also checks for introduced defects or dropped requirements. Dispatch closure checks, second passes, and stops per `.agents/orchestration.md` § Sessions and consultation.

## Reconcile and rule

Read `references/reconcile.md`.

- Dispatch one shell settling lane (`verifier`) for `UNRESOLVED` claims with exact settling rows; it collects evidence only without adding a third judgment lane.
- Reproduce every `BROKEN` and outside finding before acting, and verify citations with `.agents/skills/orkestrel-dispatch/scripts/cite.ts <verdict>`, discarding verdicts with unresolved citations or drifted claims.
- Treat lane disagreement as distinct questions, drop unsubstantiated findings on the record, and bound every accepted fix in its brief (what is not broken and what over-correcting would harm).
- Put an all-confirmed round's claims on trial: sharpen for one successor round if the evidence could not have falsified them, otherwise accept the pass and close the audit.

## Write the verdict

For one-lane reviews, log rulings in the ledger row or `.orkestrel/<package>/<unit>-audit-verdict.md`. For multi-lane reviews, write that verdict file recording lanes, engines, per-claim rulings, carried findings, and skipped lanes with reasons; delete separate claims and verdict files when the seam closes.

## End the depth search

Enter at the stop `.agents/orchestration.md` § Size gate set or when its signals trigger, ending with a design decision rather than another repair row. Name the goal, dispatch blind auditors per stream station to locate the source, and plan from the source; drop claims that reprice on every edit (counts or censuses).
