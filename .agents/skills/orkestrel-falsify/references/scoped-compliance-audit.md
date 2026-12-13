# Scoped compliance audit

| Track                   | Engine tier  | Charter               | Targets                                                       |
| ----------------------- | ------------ | --------------------- | ------------------------------------------------------------- |
| Scoped compliance       | closed-shape | `reviewer`            | diff names, structure, doc parity, wording                    |
| Objective falsification | frontier     | `reviewer`, `analyst` | `*/types.ts`, `*/constants.ts`, Checkpoint A, numbered claims |

- Assign each compliance auditor one fresh context and one scope: one file, one kind group, or one rule family.
- Keep multi-module diffs, cross-file design, numbered claims, Checkpoint A, and contract or catalog audits on the frontier track.
- For a shell-free auditor, run the banned-term sweep through `verifier` and hand over the receipt.

## Pass order

1. Read `AGENTS.md`, each matching `.claude/rules/*.md`, and the package guide before the diff.
2. Check the diff and full target file against `.claude/rules/{names,architecture,patterns,documentation,writing}.md`.
3. On modified control flow, report each missing empty-input, boundary-length, or count-mismatch guard as a finding for the objective lane.

## Verdict shape

1. Scope audited and rules checked.
2. Findings (`file:line`, rule section, defect, fix) or `None`.
3. Banned-term sweep result: zero hits or the matching lines.
4. `VERDICT: PASS` for zero findings or wording-only findings; `VERDICT: FAIL <finding ids>` for contract, placement, parity, guard, or banned-term defects.

## Rulings and repair

- Record each accept, defer, or reject ruling per `SKILL.md` § Write the verdict before briefing a repair.
