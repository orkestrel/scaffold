# Writing the claims brief

Write every claim sharply enough to be shown false. A claim too vague to test returns a confirmation that proves nothing.

## Rows

Give every claims brief these rows.

- **Subject.** The whole chain, not the last commit: the tip, the branch, and one line per prior round on what it claimed to close.
- **What the round decides.** One sentence, such as "this decides whether the package is bumped and consumed downstream" or "this decides whether the fix is accepted".
- **Already established.** What the Orchestrator verified directly, so no lane re-derives it or re-reports it. State that the Orchestrator verified each item itself.
- **Rulings.** The text of each ruling the subject's briefs restate, per `.agents/orchestration.md` § Size gate.
- **Review evidence.** The actual diff and the actual `git status --porcelain` output, by path. For a rendered or externally driven surface, the capture; source is corroboration.
- **Numbered falsifiable claims.** Written to `tmp/units/<unit>-claims.md`, one file both lanes read. Each claim names a property a concrete input, state, or interleaving could show false, and the settling row `SKILL.md` § Write the claims requires. A claim that restates a claim of the campaign's `plan.md` quotes that claim and the line that fixes its standard; when that standard lives only in a unit brief, move it into `plan.md` before the round. Assign a primary lane where the lanes differ in strength; no lane skips a claim. The claim set is the round's scope: cover what the subject owns, then hold it closed. A finding against something no claim names enters the verdict only when substantiated to the `BROKEN` standard; otherwise it is a claim for the successor brief.
- **Claim 0.** When the subject adds or changes a public name, a `*/types.ts` declaration, or a class, write the contract-conformance claim `SKILL.md` § Write the claims states as Claim 0, before claim 1, with its settling rows: the `scaffold surface` output, the `policy/*` diagnostics of `npm run lint:check`, the `census.ts` readings, and `npm run test:guides`. Both lanes hold it; the subjective lane judges each name as a caller meets it, and the objective lane judges each placement and each class's method set against its interface. Write `none` with the reason when the subject changes no public contract.
- **Release bar.** The observable consequences that make a finding outside the claims enter the terminal line, or `none`; a brief that names none puts every substantiated outside finding there. In a harden campaign, the plan's bar.
- **Unknowns.** What the Orchestrator does not know that the round needs, and how the lane reports on it.

## The lane's brief

- Give a lane every row of § Rows plus the `## Role and engine` section of `.agents/templates/brief.md` (the role, its engine, and the lane it holds) and its `## Output` section (the verdict shape and its single terminal line from `SKILL.md` § Verdict shape).
- Omit the writer rows: owned, shared, and off-limits files; acceptance criteria stated as gate commands. Keep the sentence that the lane performs the assignment itself and spawns nothing.
- Supply each receipt a claim needs (the command, its input identity, and its exit) that the lane cannot produce: every receipt for a lane with no shell, and for any lane each receipt its rules forbid it to produce, such as a solo run, a live model, or a source no checkout holds. Give a lane with a shell the probe folder `SKILL.md` § Write the claims names. Hand no lane a gate criterion.
- Keep the verdict shape `SKILL.md` § Verdict shape fixes; replace it only when a skill the dispatch names fixes another.

## The successor brief

A re-run takes a successor brief named per `.agents/orchestration.md` § Dispatch. It never restates the round from scratch and never edits the brief that ran.

- Add the successor round to the chain table.
- Move the closed findings into "already established".
- State what changed in the brief itself.
- Add a claim for each ruling the previous round made: an input refused rather than carried, a widening called deliberate, a site called sound and unchanged. Test those first.
- When a re-audit needs a control, withhold a known defect from its brief and require the lanes to find it.

## Claims that find defects

- "The containment covers every entry point." Require the lane to enumerate the surface itself, never a registry, table, or sweep the writer produced.
- "No refusal was widened into a regression." Require the broken legitimate caller pattern to be named.
- "The instruments bind." Test the instrument's rule: name a change it would not catch.
- "No instrument is vacuous." Require a control that cannot produce its failing verdict; name a tautology a previous round shipped.
- "The guide is true." Ask whether a false universal was replaced by an unfalsifiable one.
- "The self-declared sound-and-unchanged verdicts are sound." Require the lane to test the ones it judges most likely wrong.
- "The rewrite preserves behavior." Judge it by `.agents/skills/orkestrel-harden/references/equivalence.md`, and require a differential row for each class it names that the changed code admits.

## Sentences that change lane behavior

- "CONFIRMED requires naming the falsification you tried that failed."
- "A claim you cannot decide is UNRESOLVED, not CONFIRMED; say what would settle it."
- Write no sentence that presses a lane toward a finding. Test the adequacy of an all-confirmed round afterwards, against the brief.

## Keep out of a brief

- A law already binding from `AGENTS.md` and the rule files: reference it. Where the executor's tree holds a vendored copy the canon has superseded, quote the landed text with its canonical path and mark the quotation as superseding the copy.
- Any hint of what the other lane is finding or has found.
- Your own hypothesis about where the defect is, beyond what the claims state.
