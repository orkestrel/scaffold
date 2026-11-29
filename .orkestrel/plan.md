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
3. Each title outside the grammar is flagged with the clause it breaks, and each case flagged as orphaned (its top-level subject names no export of the mirrored module), duplicated, assertion-free, or fixed-delay names its evidence; a case the static list omits (a skip-mode chain or an unread alias) is listed as unlisted with its reason.
4. `mutate.ts` reports each function whose emptied body fails no test of the command, and restores every file it touched, retrying a refused restore open inside a bounded budget (ROADMAP 199).
5. Given kept reports, the register names each case with mixed outcomes on one commit and each case that failed in none.
6. `.claude/rules/tests.md` states the title grammar, the value tiers with the delete, replace, and demote rule, and the bench, study, and capture measures.

## Release bar

Claims 1 to 5 each have a mirrored proof under `tests/agents/skills/` with a negative control that fails when its load-bearing line is disabled; claim 6 passes the prose sweep and a `checker` read of each § Sequence U6 bullet; every changed script obeys `.claude/rules/documentation.md` § Workflow skills; the `SKILL.md` row of each changed script matches what shipped.

## Design

- The title check lives in `discovery.ts --cases`, never in `configs/policy.ts`: `tests/config.test.ts:4904` requires every declared policy rule enabled at `error`, so a policy rule cannot ship report-only. The script copies the `POLICY_VOICE_STOPWORDS` test, as `.claude/rules/documentation.md` § Workflow skills requires of a self-contained script.
- Oxlint parses for every script in this campaign: a script writes a JS plugin and a variant config under `tmp/probes/`, the way `measure.ts` builds its variant, spawns the installed Oxlint with `--format json`, and imports no parser. Plugin ranges are UTF-16 string offsets (`configs/policy.ts:1004`).
- Vitest's static list omits every case in skip mode (`.todo`, `.skip`, `.skipIf`, `.runIf`), lists one row per `.each` table with the raw template as its name, and reads only `describe`, `suite`, `it`, `test`, and names that start with `test` or end in `Test`. The register's reader rows fill each gap and say which.
- A case flag exits 3, as a census flag does; no `package.json` chain names `--cases`, so no gate reads it.

## Sequence

One writer at a time, in this order; every unit runs on `opus`:

1. **U1, probes.** Under `tmp/probes/tq/`: P1 lists a fixture holding a literal title, `it.each` in both forms, `test.for`, `describe.each`, a `test.extend` result, `const spec = it`, `.todo`, `.skipIf`, and `.runIf`, statically and with `--staticParse=false`; P2 compares the list's `(line, column)` with a reader plugin's location over scaffold's `tests/`; P3 compares a locator plugin's function-body ranges with the TypeScript compiler API over `src/**/*.ts`, with a regex holding `{`, a `): { a: number } {` return type, a `${ {} }` template, and non-ASCII text as negative controls; P4 reads where Oxlint's JSON output carries a JS plugin's message. A probe that answers no opens a design question before U2 or U5.
2. **U2, `discovery.ts --cases`.** Sections combine with the census; `--out FILE.json` writes one case per line. A row carries project, file, line, column, describe path, title, form (`literal`, `template`, `runtime`, `each`), markers, `listed`, and flags: `title` (clauses `verb`, `condition`, `id`, `method`, `vague`, `runtime`, `alias`), `orphan`, `duplicate`, `unasserted`, and `delay`, each with its evidence. Join reader rows to list rows by exact `(file, line, column)` and raw name; a mismatch reads `unjoined`.
3. **U3, `discovery.ts --report FILE.json`.** Join a Vitest JSON report by file and exact full name, `(file, line)` for `each` and runtime rows when the report carries locations; each row gains `status`, `duration`, and `runs`; a report row with no list row reads `extra`, a list row with no report row reads `unreported`, and a file reported under two projects reads `ambiguous`.
4. **U4, `keep.ts` and `discovery.ts --history`.** `keep.ts --report FILE.json` copies a report to `tmp/reports/<commit>[-<digest>]/<startTime>.json` with a sidecar holding the commit and the dirty flag, and refuses a report older than the last `HEAD` move or than a changed path's modification time. `--history` reads every kept report and marks `mixed` (pass and fail under one tree key), the never-failed set with its run and commit counts, and `ran:0`.
5. **U5, `mutate.ts --sweep PATH ... [--budget MS] -- COMMAND`.** A locator plugin finds each function body; a green baseline runs first and the estimated cost prints before the first mutant; each body becomes `{}` or `undefined` in turn, under a time budget that terminates the process tree, with a proven restore before the next. Every restore write retries `UNKNOWN`, `EBUSY`, and `EPERM` inside a bounded budget (ROADMAP 199). A survivor is uncovered or pseudo-tested, and its row says the sweep cannot tell which.
6. **U6, rule text and records.** `.claude/rules/tests.md` gains § Titles (the ruling's grammar; no `should`, condition opener, id, method name alone, or `handles`, `does`, or `works`; literal or `.each` titles; registration names the static list reads; conform a flagged title at the package's visit), § Value tiers (rank by the cheapest signal; delete an orphan, a duplicate whose twin kills every mutant it kills, or a stale probe; replace a survivor's, an unasserted, or a fixed-delay test's assertions; demote a costly never-failed test; treat a `mixed` case as a defect; never decide on coverage alone), and § Bench, study, and capture measures; § Discovery and adequacy audit points at them. The harden and falsify `SKILL.md` rows, `references/hardening.md` § Audit the tests themselves, `.agents/orchestration.md` § tmp layout (`tmp/reports/`), `.agents/platforms/windows.md`, and `ROADMAP.md` follow what shipped.
7. **Audit.** One `orkestrel-falsify` round on the integrated result.
8. **U7, gates.** `verifier` runs the tree-wide gates once and regenerates `host.json` through `build`.

## Stops

- Title grammar: the register flags; no gate reads it. Reopen: the user's ruling after the fleet conforms.
- Register join: exact joins only. Reopen: P2 shows rows whose list and reader locations agree but the join reads `unjoined`.
- Mutation sweep: one emptied body per function, and the exit code alone rules a kill. Reopen: false kills outnumber the survivors a reader can rule.
- History: identity by exact title, no rename tracking. Reopen: the user's ruling for a tracked ledger.
- Restore retry: one bounded budget. Reopen: a refusal recorded after the budget runs out.

## Deferred

- Each fleet package conforms its titles and runs the audit at the user's visit. Trigger: the user's visit. Owner: that package.
- Enabling the title grammar as a lint error, with `vitest/valid-title`, `vitest/consistent-test-it`, `vitest/expect-expect`, and `vitest/max-nested-describe`, each measured with `measure.ts`. Trigger: the user's ruling. Owner: scaffold.
- A fleet driver that writes one register per checkout. Trigger: a visit that spans packages. Owner: scaffold.
- `--cases` over runtime collection. Trigger: a package whose runtime titles dominate its flags. Owner: scaffold.
- Moving the lexers in `discovery.ts` and `titles.ts` onto the plugin reader. Trigger: the next defect in either lexer. Owner: scaffold.
- ROADMAP 200 stays at scaffold's next release, per its own ruling.
- The idle-time items other packages own stay with them: ROADMAP 130 (test), 149 (capture), and 161, 162, and 173 (study).

## State

- 2026-11-28: the research round and the four rulings closed; the findings sit in § Findings the design starts from.
- 2026-11-28: the design round closed; § Design and § Sequence hold the reconciled units.

Next action: dispatch U1.
