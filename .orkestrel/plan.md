# Audit and trim the fleet's checks

## Goal

An agent lists every test, bench, study, journey, and capture in a package without running it, reads one title grammar, ranks each check by its value and its cost, and spends less time waiting on runs, through scaffold scripts and rules that each package adopts at the user's visit.

**Exit criterion:** each unit in § Sequence is accepted; `.claude/rules/tests.md` states the title grammar and the value tiers; each changed script's mirrored proof passes with a negative control per claim; and `verifier`'s tree-wide gates pass.

## Repositories

- `@orkestrel/scaffold`, `https://github.com/orkestrel/scaffold`: the scripts, the rules, and the policy rule.
- Each fleet package adopts the result at the user's visit, per § Deferred.

## Governing skills

- `orkestrel-dispatch`: each unit's brief, launch, and acceptance.
- `orkestrel-harden`: `discovery.ts`, `measure.ts`, and the test audit in its hardening reference.
- `orkestrel-falsify`: `mutate.ts`, and the audit round on the integrated result.
- `orkestrel-journey`: the journey and capture measures.

## Rulings

- 2026-11-28, the user: adopt the research round's four recommendations, and start in this session.
  - Titles: a `describe` block names the subject under test; each `it` or `test` title is a present-tense, third-person verb phrase that completes the sentence "SUBJECT TITLE", outcome first and condition after.
  - Mutation evidence: extend `.agents/skills/orkestrel-falsify/scripts/mutate.ts` with a mode that deletes one function body at a time; add no mutation-testing package.
  - Run history: keep each run's Vitest JSON report under the checkout's ignored `tmp/`.
  - Start the campaign in this session.
- 2026-11-28, the user: enforce nothing across the fleet in this campaign; the user enforces the result in each package as they work on it. No gate fails a package across the fleet on the title grammar or a value flag; scaffold ships them as reports and rules, and a package conforms at the user's visit.

## Findings the design starts from

- Vitest 5's `vitest list --json` parses test files statically and emits each case's `name` (describe path and title joined by ` > `), `file`, `projectName`, and `location` (line and column), measured on `@orkestrel/abort` on 2026-11-28: 256 cases, 33 of them a runtime-built title printed as its template source.
- A census of the `it` and `test` titles in 60 sibling packages on 2026-11-28 read a first word ending in `s` in 72% to 97% of titles in most packages; `toolbox` 46%, `reason` 51%, `taverna` 62%, and `workflow` 63% lead with a subject or a method name; `capture`, `sse`, and `router` carry id prefixes; no package leads with `should` in more than 1% of titles.
- `policy/no-malformed-summary` in `configs/policy.ts` already refuses a TSDoc summary whose first word is not a third-person `-s` verb.
- `.claude/rules/tests.md` § Runner configuration reads coverage as discovery, never proof.

## Claims

1. `discovery.ts` lists each case of a workspace, with its project, file, line, describe path, title, and markers, from Vitest's static list, without running a test.
2. Given a Vitest JSON report, `discovery.ts` attaches each listed case's status and duration, and names each reported case that the list lacks.
3. Each title outside the grammar is flagged with the clause it breaks, and each case flagged as orphaned, duplicated, assertion-free, or fixed-delay names its evidence.
4. `mutate.ts` reports each function whose emptied body fails no test of the command, and restores every file it touched, retrying a refused restore open inside a bounded budget (ROADMAP 199).
5. Given kept reports, the register names each case with mixed outcomes on one commit and each case that failed in none.
6. `.claude/rules/tests.md` states the title grammar, the value tiers with the delete, replace, and demote rule, and the bench, study, and capture measures.

## Release bar

Every claim has a mirrored proof under `tests/agents/skills/` with a negative control that fails when its load-bearing line is disabled; every changed script obeys `.claude/rules/documentation.md` § Workflow skills; the `SKILL.md` row of each changed script matches what shipped.

## Sequence

1. **Design.** One independent round on one brief: `planner` holding the subjective lane and `planner` holding the objective lane, in clean contexts, blind to each other. It returns the units, each unit's owned files, contracts, flags, exit codes, and acceptance criteria, and a stop per seam.

## Stops

- Title grammar: the rule flags; it never fails a gate. Reopen: the user's ruling after the fleet conforms.
- Mutation sweep: one emptied body per function, never a mutant catalog. Reopen: a pseudo-tested count that the extreme mode cannot separate from a real gap.

## Deferred

- Each fleet package conforms its titles and runs the audit at the user's visit. Trigger: the user's visit. Owner: that package.
- Enabling the title rule as a lint error. Trigger: the user's ruling. Owner: scaffold.
- ROADMAP 200 stays at scaffold's next release, per its own ruling.
- The idle-time items other packages own stay with them: ROADMAP 130 (test), 149 (capture), and 161, 162, and 173 (study).

## State

- 2026-11-28: the research round and the four rulings closed; the findings sit in § Findings the design starts from.

Next action: dispatch the design round.
