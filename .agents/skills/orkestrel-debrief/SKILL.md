---
name: orkestrel-debrief
description: Look back at a long campaign to learn from its mistakes and successes and improve the agents, rules, skills, and processes that ran it. Use after a campaign or milestone closes to run the retrospective - field evidence, layer and boundary audits, package promotion, an independent audit of the instruction set itself, process doctrine - and to land every learning as a refinement that propagates, then retire the campaign folder.
---

# Debrief a closed campaign

## Read

Load the files `AGENTS.md` § Authority and loading names together with the debrief references needed: [instruction-audit.md](references/instruction-audit.md) before auditing agents, rules, skills, and process; [field-testing.md](references/field-testing.md) before live field passes; [retention.md](references/retention.md) before retiring the campaign folder.

The debrief judges both the delivered artifact and the process that produced it, recording working practices as refinements.

## The debrief laws

- **Campaign record is primary.** Quote dispatches, deviations, verdicts, gate outputs, commits, and transcripts verbatim; recollection is not evidence.
- **Use before judging.** Drive any consumable package, app, or agent surface with real consumers before filing findings ([field-testing.md](references/field-testing.md) for agent surfaces).
- **Bucket every finding:** immediate fix, verbatim class from [instruction-audit.md](references/instruction-audit.md) § Refinement classes, package promotion, guide truth, roadmap, stays as-is, or dropped with evidence.
- **Re-prove by defect class.** Close live-use defects with live use, and process failures when the next round runs the corrected process.
- **Portable versus resident.** Land reusable canon (charters, rules, skills, process) in scaffold's host inventory, repo truth in guides, and future work in `ROADMAP.md`; leave nothing load-bearing only in `.orkestrel/`.
- **Campaign folder is ephemeral.** Fold surviving truth to its home, then retire `.orkestrel/` through [retention.md](references/retention.md) (checks first, then owner go-ahead).

## Run the round

1. **Scope and gather.** Name target campaigns and collect `.orkestrel/` files (`.claude/rules/campaign.md` § Layout), roster, deviations, recoveries, gate history, and transcripts, noting what needs fresh evidence.
2. **Field evidence.** Drive consumable surfaces with real consumers and record every pass verbatim.
3. **Layer and promotion audit.** Audit `app` vs `src` boundaries, ecosystem reuse, and promotion candidates using `.agents/orchestration.md` § Depth, breadth, and machinery mapped dependency-first.
4. **Test-infrastructure sweep.** Flag local helpers covered by installed shared packages and instruments duplicated across two or more packages; mark every row implement, repair, retain, or exclude with evidence.
5. **Process retrospective.** Audit deviations, effective recoveries, estimate-versus-observed durations (in one debrief table), productive vs churning audits, and misrouted orchestrator work.
6. **Instruction-set audit.** Run blind passes on agents, rules, skills, and orchestration per [instruction-audit.md](references/instruction-audit.md); treat executor confusion as an instruction defect.
7. **Reconcile.** Number findings in the campaign folder with verbatim evidence and buckets, ruling any lane divergence on the record.
8. **Land refinements.** Dispatch immediate fixes as bounded units, apply canon edits with owner direction on root contracts, and re-prove per § The debrief laws.
9. **Propagate.** Land portable updates in scaffold's host inventory, gate and commit them, push only on user go-ahead (`.agents/orchestration.md` § Acceptance), and verify generated-workspace proofs pass.
10. **Dispose.** Present the disposition map (carriers, canon delta, open stopgaps if `DEBRIEF: OPEN`) and retire `.orkestrel/` per [retention.md](references/retention.md).

## Assign the lanes

- Dispatch steps 3–5 as one read-only `reviewer` lane (subjective, clean context, non-author engine per `.agents/orchestration.md` § Engines) naming `orkestrel-debrief`.
- Require that lane to return numbered findings (most severe first with verbatim evidence), artifact-audit rulings, and one terminal line: `RETRO: <finding ids, or none>`.
- Route mechanical sweeps to `checker` (or `scout` for scripted populations), and dispatch step 6 per [instruction-audit.md](references/instruction-audit.md) § Blind passes.

## Verdict shape

End each round with one report containing the finding table (`id`, `evidence pointer`, `bucket`, `carrier`), canon delta by layer, re-proof evidence, and one terminal line: `DEBRIEF: FOLDED` (all findings carried and propagated in scaffold) or `DEBRIEF: OPEN` with blocking items.
