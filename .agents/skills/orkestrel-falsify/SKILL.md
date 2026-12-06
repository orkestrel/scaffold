---
name: orkestrel-falsify
description: >-
  Run one skeptical audit round against finished work: write the subject as numbered falsifiable claims, dispatch independent auditors instructed to falsify them, reconcile their evidence, and rule. Use when the size gate in `.agents/orchestration.md` names a review, before a fix round is accepted, before a version bump or publication, or when a defect has recurred across rounds. Do not use it for a small change, a mechanical rename, or a round with no added or repaired claim to test.
---

# Falsify

One round. It ends with a ruling. `.agents/orchestration.md` § Size gate decides when a round runs, what a fix round re-audits, and when an all-confirmed round ends the audit.

## Scripts

Run from the checkout root. Read `references/scripts.md` for each mode's arguments, behavior, and exit codes, and for how a review lane runs the script in a copy of the commit under review, before its first run in a session.

- `scripts/mutate.ts` runs a mutation probe from an edit file (`--edits`), restores a run a forced kill left (`--restore`), and lists or runs the function-body sweep (`--sweep`).

## Run a round the size gate does not name when

- a version is about to be bumped, packed, or published;
- the same defect class appeared in more than one round.

Before a round on a version about to be packed or published, run its fresh-clone and packed-consumer smoke checks per the `orkestrel-harden` skill's reference Production hardening § Isolate fresh clones and packed consumers, and hand their receipts to the lanes.

## Write the claims

For a one-lane review, carry the claims inline in its brief or write `tmp/units/<unit>-claims.md`.
For a review with separate lanes, write that claims file and point every lane at it.
Read `references/brief.md` for the claim form.

- State the subject as numbered falsifiable claims: properties a concrete input, state, or interleaving could show false. Never "review this diff".
- Derive claims from adverse conditions: cancellation, restart, concurrency, partial failure, malformed or unexpected input, resource exhaustion, orderings the happy path never reaches.
- When the subject coordinates a lifecycle, status flow, or multi-flag state, extract its implicit state machine and prove every state-event cell and impossible flag combination programmatically through a matrix or probe (`.agents/skills/orkestrel-matrix/SKILL.md`) instead of tracing branches in prose.
- Limit claims to the public contract and the risky seams. Open every claims file whose subject adds or changes a public name, a `*/types.ts` declaration, or a class with Claim 0, the contract-conformance claim: each added or changed public name meets `.claude/rules/names.md`, each declaration sits in the kind file `.claude/rules/architecture.md` § Centralized-file pattern names, each class exposes exactly the methods of the interface it implements per `.claude/rules/documentation.md` § Parity, and `scaffold surface` reports no collision the change added. A claim about the wording of a comment, a TSDoc block, a guide sentence, or a message is no claim; `AGENTS.md` § Work loop defers wording to its Document pass.
- Supply the evidence the subject type requires: a code change carries the actual diff and `git status --porcelain`; a rendered surface carries its capture portfolio with source as corroboration; a proposal carries the proposal, the canon it must satisfy, and its motivation.
- Name each claim's settling row: a concrete input through a public call whose output decides the claim. Claim 0 settles on the `scaffold surface` output, the `policy/*` diagnostics of `npm run lint:check`, the readings of `.agents/skills/orkestrel-harden/scripts/census.ts`, and `npm run test:guides` for interface parity.
- Name the folder under `tmp/probes/` where a lane with a shell writes its probes. It edits no source, runs each probe under `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host, and deletes the folder before returning.
- Name the stakes: what this round decides.
- A successor brief carries what the previous round closed and adds claims against that round's rulings.

## Dispatch the lanes

- Medium: one lane, with an independent reviewer per `.agents/orchestration.md` § Engines. Large: the objective lane and the subjective lane, same claims file, each in a clean context, neither shown the other's answer before reconciliation. Add `checker` when criteria are mechanical.
- Tell a lane when its own engine wrote the half it audits.
- Give a lane with no shell the evidence a read-only allowlist cannot produce: run the probe yourself, record its control and output, and hand it over. Run a mutation probe with `scripts/mutate.ts`; its JSON line carries both exits and the paths of both logs.
- Auditors edit no source and spawn nothing. Their reports are immutable after they return. Keep each report and each JSONL gate and bench receipt until acceptance closes, per `.agents/orchestration.md` § Cleanup.

## Verdict shape

Every lane returns exactly this:

1. Numbered verdicts in claim order, one value each: `CONFIRMED` (held against a falsification attempt, with the attempt), `BROKEN` (the failing input, state, or interleaving), `UNRESOLVED` (what would settle it; a claim whose only evidence is the writer's report), `NOT-EVIDENCED` (the capture that is missing). `BROKEN` carries the smallest correct fix only where that fix adds no mechanism; otherwise it carries the violated property and the design question it opens.
2. Findings outside the claims, each substantiated to the `BROKEN` standard. After them, list each cost finding that `.claude/rules/quality.md` § Performance rules advisory, marked `ADVISORY`; an advisory never enters the terminal line.
3. Tested and held: tests no verdict line carries, and the adjacent behavior that looks like the defect and is correct.
4. One terminal line: `VERDICT: PASS` or `VERDICT: FAIL <claim numbers>; outside the claims: <finding ids or none>`. `PASS` needs every claim `CONFIRMED` and no outside finding in the terminal line. An outside finding enters the terminal line only above the bar the brief names, and no severity word moves a finding across that bar; a brief that names no bar puts every substantiated outside finding in the terminal line.

Before confirming a claim about a proof, the lane names the mutation that would make the proof fail and states whether the assertions distinguish it. A re-audit of a repair reports, beside its re-verdicts, every defect the repair introduced and every requirement it dropped. No process diary.

A closure check returns this shape in place of the preceding one:

1. One line per finding its brief names, in the brief's order: the finding id and `CLOSED` with the receipt that shows the repair closed it (the command, its input identity, its exit, and the line of the assertion that decides it), or `OPEN` with the input that still fails.
2. One terminal line: `VERDICT: PASS` when every line reads `CLOSED`, or `VERDICT: FAIL <finding ids>`.

When a fix round repaired only findings outside the claims, its closure check is its re-audit, and it also reports every defect the repairs introduced and every requirement they dropped. Dispatch a closure check, a second pass, and a stop order per `.agents/orchestration.md` § Sessions and consultation.

## Reconcile and rule

Read `references/reconcile.md`.

- Dispatch one settling lane, `verifier` or another lane with a shell, when a claim stays `UNRESOLVED`, with exactly the claim's settling rows. It runs each input through its public call and reports each output. It collects evidence, so it is no further judgment lane under `.agents/orchestration.md` § Parallelism, and you still rule.
- Reproduce every `BROKEN` and every outside finding yourself before acting on it.
- Run `node .agents/skills/orkestrel-dispatch/scripts/cite.ts <verdict>` and check that claim numbers and texts match the claims file verbatim; discard any verdict with unresolved citations, fabricated claims, or unauthorized tool use, then sample a passing verdict's other citations.
- Treat lane disagreement as answers to different questions; find each question.
- Drop, on the record, any finding no lane substantiates.
- Bound every accepted finding: what is not broken and what over-correcting would break. Put each bound in the fix brief.
- An all-confirmed round puts the claims on trial: if none could have been falsified by evidence the round had, sharpen them for one successor round; if they could have been, the pass stands and the audit ends.

## Write the verdict

For a one-lane review, record its per-claim rulings and findings in the ledger row or write
`.orkestrel/<package>/<unit>-audit-verdict.md`. For a review with separate lanes, write that verdict
file with the lanes that ran, their engines, the per-claim rulings, the findings carried into fix
units, and any lane the round did not run with the reason. Delete any separate claims file and
verdict when the seam closes.

## End the depth search

Enter the depth search at the stop § Size gate set for the seam or when its signals appear, and end it with a design decision, never a repair row. Name what the audit is for, dispatch one blind auditor per station of the stream the defect moves along, locate the source, and plan from the source. A subject that reprices on every edit (a count, a census) is not a seam; drop the claim.
