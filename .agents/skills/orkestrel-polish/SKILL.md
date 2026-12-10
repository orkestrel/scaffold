---
name: orkestrel-polish
description: Drive a rendered or externally driven surface to shipped quality through one capture-evidence verdict round and its fix units. Use when asked to polish an interface, bring a rendered surface to enterprise grade, judge what actually renders rather than what the source claims, or reconcile design, state-truth, and inventory findings into fix units on captured proof. Run a verdict alone for a narrow request; run the round with its fix units for a polish or production-readiness request.
---

# Polish a rendered surface

## Read

Load the files `AGENTS.md` § Authority and loading names together with [capture-harness.md](references/capture-harness.md) before building or trusting a portfolio, the surface's `*/types.ts`, its components and partials, and every loaded stylesheet's resolved cascade. Preserve dirty user-owned work.

## Judge the rendering, not the source

Claims about rendered surfaces rest on captures, never on source reading alone.

- Generate the portfolio from the journey suite's capture family whenever Vitest Browser Mode can drive the surface, and from a spawned harness only otherwise ([capture-harness.md](references/capture-harness.md)).
- Supply the complete portfolio to every review: captures across declared viewports and themes, an accessibility snapshot, and an interaction log.
- Use source to corroborate mechanisms, never to prove rendered output; mark any claim the portfolio cannot show as unproven.
- Prove externally driven compatibility claims per the `orkestrel-harden` skill's Production hardening → Use real implementations.

## Select the scope

Choose the smallest scope that satisfies the request:

- **Verdict:** one portfolio, one lane, no fixes; authorizes no edits.
- **Round:** portfolio → independent verdicts → reconciliation → fix units → recapture → one re-verdict on repaired items → independent gates; authorizes fixing confirmed in-scope findings and harness gaps.

## Execute the round

1. **Build the portfolio.** Generate all required captures per [capture-harness.md](references/capture-harness.md) and inspect every artifact yourself before launching a verdict round.
2. **Seed candidates.** Convert mid-integration observations into numbered confirm-or-refute candidates in the verdict brief.
3. **Run independent verdicts.** Dispatch two clean blind lanes on the same portfolio per `.agents/orchestration.md` § Parallelism and § Size gate (subjective design fit, objective state truth), plus `checker` for mechanical inventory.
4. **Stop narrow requests.** A narrow verdict request runs its selected lane once and stops; never drop a lane because an engine is dark.
5. **Reconcile.** Give confirmed findings carriers, close refuted items with evidence, rule conflicts on the record, and map every finding to a fix-brief item.
6. **Dispatch serialized fixes.** Run objective fixes first (they shift ground truth); require pre-edit failing proof and post-edit green proof for each unit, committing each before the next.
7. **Defer fix review to re-verdict.** Run no separate cross-audit per fix; verbatim verdict prescriptions close on recapture alone.
8. **Recapture.** Fix every harness gap exposed by verdicts and recapture so the re-verdict reads fresh artifacts rather than prior ones.
9. **Re-verdict repaired items.** Point lanes at the recaptured portfolio for repaired items and regressions only; log fresh preferences for the user without blocking, report still-open items, and close the round.
10. **Verify independently.** Run repository gates through an independent `verifier`; fixer self-reports never establish green.

## Fix the treatment, not the symptom

- Resolve every visual treatment in the shipped cascade before editing; dependency defaults determine how bare elements render.
- Prove each defect with a failing test before fixing it, and never narrow selectors or add local exceptions while the underlying rule stays wrong.
- When a repository law genuinely conflicts with required surface anatomy, stop and report both horns with evidence instead of improvising a local exception.

## Return the fixed verdict shape

Every verdict returns:

- one line per brief item in order:
  - `RENDERED-PROVEN(<capture>)` — the artifact shows it;
  - `REGRESSED(<capture>, <what regressed>)` — the artifact shows degradation;
  - `REFUTED(<capture>, <what it shows>)` — the artifact disproves a seeded candidate;
  - `NOT-EVIDENCED(<what the portfolio lacks>)` — the portfolio cannot decide it;
- referrals to another lane carrying specific evidence and no verdict;
- one final line: `CONVERGED` or `ANOTHER ROUND(<item list>)`.

Triage every `NOT-EVIDENCED` line against [capture-harness.md](references/capture-harness.md) as a harness question before logging a product defect.

## Accept the result

Accept per `.agents/orchestration.md` § Acceptance. Refuse source-only verdicts, self-audited fixes, and rounds missing a terminal line. Completion requires:

- every confirmed finding fixed or ruled out of scope on the record;
- a final recaptured portfolio proving the accepted state;
- red-then-green proof for every defect fix unit;
- every repaired item converged in the re-verdict against the final portfolio, with any open item named;
- independent gate evidence from `verifier`.

Report changes, proving captures, exact test and gate results, and any residual risk the portfolio cannot settle.
