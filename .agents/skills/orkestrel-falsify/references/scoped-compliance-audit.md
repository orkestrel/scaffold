# Scoped compliance audit

Run scoped compliance audits in fresh, narrow contexts before accepting a unit diff, and keep objective falsification separate on frontier tiers.

## Lanes and tier routing

| Track                   | Engine tier       | Charters                           | Targets                                                                                    |
| ----------------------- | ----------------- | ---------------------------------- | ------------------------------------------------------------------------------------------ |
| Scoped compliance       | Closed-shape tier | `reviewer` charter                 | Diff compliance: names, structure, doc parity, wording                                     |
| Objective falsification | Frontier tier     | `reviewer` charter, `analyst` role | `*/types.ts` contract files, `*/constants.ts` catalog files, Checkpoint A, numbered claims |

- Assign engine aliases for the closed-shape tier and the frontier tier per `.agents/orchestration/engines.md` § Roles.
- Assign one narrow scope per compliance auditor: one file, one kind group, or one rule family.
- Keep multi-module diffs and cross-file design synthesis out of scoped compliance lanes.
- Never substitute closed-shape compliance passes for frontier objective falsification of numbered claims, Checkpoint A ratification, or contract and catalog audits.
- On hosts whose `reviewer` charter holds the `read_file` tool alone (such as the Gemini `reviewer` charter), run banned-term sweeps through Orchestrator or the `verifier` role and hand the receipt to the auditor.

## Pass order

Every scoped compliance auditor executes these steps in order:

1. Read the `AGENTS.md` file, each matching `.claude/rules/*.md` rule file, and the package guide whole before inspecting the diff or target file.
2. Inspect the supplied diff and full target file context for:
   - naming laws in the `.claude/rules/names.md` rule file;
   - declaration placement, exports, barrels, and kind purity in the `.claude/rules/architecture.md` rule file;
   - option resolution, `@orkestrel/contract` package reuse, and class discipline in the `.claude/rules/patterns.md` rule file;
   - TSDoc completeness and byte-exact table parity with the package guide in the `.claude/rules/documentation.md` rule file;
   - wording rules, code-token noun pairing, and banned terms in the `.claude/rules/writing.md` rule file alongside the supplied sweep receipt.

## Verdict shape

Each compliance auditor returns:

1. Scope audited (line range or kind group) and rules checked.
2. Findings list (`file:line` location, cited rule section, concrete defect, direct fix) or the `None` marker.
3. Banned-term sweep verification (zero hits or exact matching lines) from the supplied receipt or inspected text.
4. One terminal verdict line: the `VERDICT: CLEAN` verdict for zero findings; the `VERDICT: CLEAN WITH CHANGES` verdict for editorial fixes alone; or the `VERDICT: FAIL` verdict for contract, placement, parity, or banned-term defects.

## Rulings and repair

- Write every round's explicit accept, defer, or reject decision to a `tmp/units/<unit>-rulings.md` file before issuing a repair brief.
- Brief each accepted repair with its exact bounded scope and what adjacent behavior must stay intact.
- Prove behavior, refusal, or test repairs red-first through the `scripts/mutate.ts` script (`killed/planted` ratio) before a `VERDICT: PASS` closure check.
