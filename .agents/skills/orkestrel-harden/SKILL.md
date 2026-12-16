---
name: orkestrel-harden
description: Research, audit, refactor, implement, centralize, test, document, and locally verify an individual Orkestrel TypeScript package to enterprise-grade production readiness of its own contract on its supported hosts under the repository's current AGENTS.md. Use when asked to fill missing or deferred capabilities, compare upstream or legacy implementations, salvage prior art, centralize source or test declarations, eliminate nested functions or superfluous wrappers, maximize declared @orkestrel dependencies—especially @orkestrel/contract—or add rigorous real-implementation and live-service tests. Select only the phases required by a narrow request; run the full workflow for production readiness or comprehensive hardening. A guide, README, or TSDoc pass on one package runs the document phase alone.
---

# Harden an Orkestrel package

## Read

Load the files `AGENTS.md` § Authority and loading names together with the references for selected phases, required contracts, barrels, manifest, config, and user-named decision files read first-hand by the decision owner. Delegate bulk reconnaissance rather than design decisions, and preserve dirty user-owned work.

## Scripts

Run from the checkout root with `node`. Read `references/scripts.md` and each script's opening comment for arguments and exit codes before its first run in a session.

- `scripts/discovery.ts` maps test files to Vitest projects and gates, and with `--cases` joins JSON reports onto the case register and history.
- `scripts/keep.ts` stores one Vitest JSON report under `tmp/reports/` by tree key.
- `scripts/titles.ts` flags test titles missing or moved relative to a base revision.
- `scripts/measure.ts` counts one lint rule's hits over named paths before enabling the rule.
- `scripts/interleave.ts` compares two commands sample by sample in one run.
- `scripts/census.ts` reports `implements`, `arity`, `state`, and `compound` readings over named TypeScript files for Checkpoint A ratification.

## Select the phases

Run the smallest selection of phases that satisfies the request:

- **Structural:** centralization, nested-function removal, wrapper cleanup, or test-infrastructure consolidation; authorizes no unrelated API redesign.
- **Capability:** research and implement named missing behavior or upstream parity.
- **Hardening:** complete production-readiness workflow, authorizing repair of verified in-scope defects and completion of deferred in-scope capabilities.
- **Documentation:** guide, README, or TSDoc pass on one package (step 10 alone).

Load only the references matching the selected phases:

- [research.md](references/research.md) for upstream comparison, legacy/`old/` salvage, or capability discovery.
- [contract.md](references/contract.md) whenever `@orkestrel/contract` is declared or local code overlaps validation, parsing, outcomes, safe exceptions, or schemas.
- [centralization.md](references/centralization.md) for every structural selection and mandatory cleanup after capability or hardening work.
- [hardening.md](references/hardening.md) for concurrency, lifecycle pressure, security boundaries, live services, test discovery, package inspection, or seam repairs.
- [document.md](references/document.md) for documentation selections and step 10 of every other selection.
- [bindings.md](references/bindings.md) and [equivalence.md](references/equivalence.md) for `.claude/rules/typescript.md` § Bindings sweeps (count hits with `scripts/measure.ts` before adding a lint rule) or behavior-preserving rewrites.
- [methods.md](references/methods.md) for capability or hardening selections to pick methods by package kind and scenario.

## Run a real consumer

Before the first review round of a capability or hardening selection, execute one real consumer end to end and include in its brief:

- a real consumer goal rather than the package's own test scenario;
- exact installed build identities (a packed build isolated per [hardening.md](references/hardening.md) § Isolate fresh clones and packed consumers);
- one reused instance across requests so cross-request state surfaces;
- quoted observed outputs and anything unreachable.

When an exit criterion names a specific consumer, run the package on its real inputs during the design round and record whether each output clears the bar.

## Run the perfection cycle

For a hardening selection, run § Execute the workflow inside these stages; where the two orders differ, follow the stages:

1. **Converge scaffold.** Run **Bound the campaign**, commit, run `scaffold overwrite`, and commit its writes after `scaffold audit` reports no drift outside held ranges; skip the overwrite in the `@orkestrel/scaffold` checkout.
2. **Audit blind.** Run one deep round per `.agents/orchestration/engines.md` § Engines, then reconcile both reports into `plan.md` as the defect matrix, per-file rule rubric, decision-matrix list, and disjoint writer slices.
3. **Lock contracts.** Run **Design types first** over the whole defect matrix, and dispatch no implementation writer until a non-author ratifies every public name and contract.
4. **Swarm the rubric.** Dispatch parallel writers per `orkestrel-parallel`, each brief carrying one slice, its rubric rows, its decision matrices per `orkestrel-matrix`, and every vendored `HOST_PATHS` file as off-limits.
5. **Verify every gate.** After the last writer stops, run **Verify tree-wide** through one `verifier`, adding `scaffold audit` and `scaffold surface` without `--offline` and the § Run a real consumer proof.
6. **Falsify the green commit.** Run one deep `orkestrel-falsify` round as **Review independently**, handing both blind lanes the commit and its **Verify every gate** receipts.
7. **Converge the verdict.** Repair every blocking finding, repeat **Verify every gate**, and re-audit per `.agents/orchestration/rounds.md` § Size gate until both lanes return `VERDICT: PASS` or a recorded stop condition fires.

## Execute the workflow

Reassess planned units against live evidence at every milestone, probe, audit ruling, and phase boundary per `.agents/orchestration/plan.md` § Hold the plan, stopping superseded runs before dispatching dependent work.

1. **Bound the campaign.** Record scope, exclusions, supported hosts, dirty files, contract bounds, external dependencies, and stop conditions with reasons in `.orkestrel/<package>/plan.md`.
2. **Baseline release chain.** As soon as a candidate commit exists, run the release chain in an isolated fresh clone per reachable host ([hardening.md](references/hardening.md)) before review, rerunning only invalidated checks later.
3. **Map before editing.** Trace public types, implementations, callers, tests, guides, exports, runtime boundaries, installed Orkestrel deps, and upstream references.
4. **Fix claims, bar, and deferrals.** Record claims, blocking bar, and deferrals (`.claude/rules/campaign.md`) in `plan.md` from [hardening.md](references/hardening.md), marking rows implement, repair, retain, or exclude.
5. **Design types first.** Update `*/types.ts` with zero shims, land contract plus forced consumer edits in one shared-checkout commit (or one `orkestrel-parallel` round), and stop at Checkpoint A per `AGENTS.md` § Work loop.
6. **Implement and prove defects.** Finish every in-scope branch reusing installed Orkestrel primitives; record red-then-green proof for every defect repair per `AGENTS.md` § Work loop.
7. **Consolidate.** Run centralization and wrapper sweeps per [centralization.md](references/centralization.md), updating all callers directly to canonical symbols.
8. **Challenge seams within bounds.** Add real-implementation tests for failures, lifecycle, cleanup, cancellation, concurrency, malformed input, and pressure per [hardening.md](references/hardening.md) and `.claude/rules/tests.md`.
9. **Use live services deliberately.** Keep real external services or models in dedicated projects with readiness checks and minimal behaviorally meaningful requests.
10. **Document final behavior.** Update guides, README, and TSDoc per [document.md](references/document.md).
11. **Audit completion.** Run `scripts/discovery.ts`, audit security and destructive paths ([hardening.md](references/hardening.md)), and check helper duplication, exports, isolation, text integrity, and full diff.
12. **Verify scoped.** Run touched-project gates in package chain order per `.agents/orchestration.md` § Size gate, keeping receipts until acceptance closes.
13. **Review independently.** After § Run a real consumer, run the `.agents/orchestration.md` § Size gate review: repair claim defects, escalate above-bar outside findings to user rescoping, and defer the rest.
14. **Hold the bounds.** When a seam hits its stop or targets unowned host behavior, open one design question, record the ruling in its commit and `plan.md`, and defer outside-contract findings without reopening closed claims.
15. **Verify tree-wide.** After review closes, run tree-wide gates and the isolated fresh-clone release chain on each reachable host per `.agents/orchestration.md` § Campaign and § Acceptance.

## Accept the result

Completion requires:

- every matrix row closed (implemented, repaired red-then-green, retained, or excluded with reason) with zero unrecorded rescoping;
- zero unresolved findings above the release bar, and every other finding tracked in the deferral list;
- every step 1 stop honored and every step 14 design ruling recorded in commit and `plan.md`;
- public contract, implementation, tests, guides, and generated artifacts aligned;
- centralization, wrapper, reuse, discovery, lifecycle, security, and text-integrity sweeps complete;
- green fresh-clone release chain on each reachable supported host with independent `verifier` receipts.

Passing tests without an adequacy review and author self-reports are never completion evidence. When every row is closed, no above-bar finding remains, and gates are green, stop per `AGENTS.md` § Work loop. Report changes, evidence, exact gate outputs, deferrals, and residual risk.
