# Audit and trim the fleet's checks

## Goal

An agent lists every test, bench, study, journey, and capture in a package without running it, reads one title grammar, ranks each check by its value and its cost, and spends less time waiting on runs, through scaffold scripts and rules that each package adopts at the user's visit; and scaffold's canon carries learn's debrief rows D1 to D97 (learn `.orkestrel/debrief.md` at learn `daeb23f`).

**Exit criterion:** each unit in § Sequence is accepted; `.claude/rules/tests.md` states the title grammar and the value tiers; each changed script's mirrored proof passes with a negative control per claim; every learn debrief row whose carrier is scaffold is landed with its commit, ruled out with its reason, or returned to its owner; and `verifier`'s tree-wide gates pass.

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
- 2026-11-28, the user, correcting the preceding reading: build scaffold's implementation enforced, as if it applies to every package, and weaken nothing. The user applies it to each package as they touch it, by bumping that package to the scaffold release this campaign ships; no fleet wave carries it.

- 2026-11-28, the user: land learn's debrief rows D1 to D97 as recommended, in batches by carrier, with every row that changes `AGENTS.md` or `.agents/orchestration.md` drafted for the user's wording review before it lands; take the difficult decisions to Claude Fable 5.2 as a read-only consultant, per `.agents/orchestration.md` § Engines.
- 2026-11-29, the user: write every wording change as an instruction an LLM executes: plain, direct, clear, concise, and effective; the root-contract drafts land after one wording and coherence pass on Claude Fable 5.2, per `.agents/orchestration.md` § Engines.
- 2026-11-29, the user: land small, short, focused increments first, the hard parts included, so that each long run builds on parts already proven. U7 splits into U7a (restore safety), U7b (the function-body locator in a list-only mode), and U7c (the sweep loop, on a fixture and then one real file); DB8 splits into DB8a (the settings change and its proof) and DB8b (the root rows); U5 and U6 stay separate units. Writers run in parallel in worktrees under `tmp/worktrees/` (main: U4b, U5, U6; `u7`: U7a to U7c, then DB7; `db8`: DB8a, then DB8b), and the Orchestrator folds each into the default branch as one commit after its gates.
- 2026-11-29, the user: land D41 and the permission-file clauses of D40 and D83 in DB8. `.claude/settings.json` drops its `git checkout -B`, `git switch`, and `git switch -c` allow entries; it denies `git checkout`, `git switch`, and `git stash` (except `list` and `show`), and `python`, `python3`, `py`, and `sed -i`; and a policy proof checks the permission file against § Permission floor and `AGENTS.md` § Non-negotiable rules.

## Findings the design starts from

- Vitest 5's `vitest list --json` parses test files statically and emits each case's `name` (describe path and title joined by ` > `), `file`, `projectName`, and `location` (line and column), measured on `@orkestrel/abort` on 2026-11-28: 256 cases, 33 of them a runtime-built title printed as its template source.
- A census of the `it` and `test` titles in 60 sibling packages on 2026-11-28 read a first word ending in `s` in 72% to 97% of titles in most packages; `toolbox` 46%, `reason` 51%, `taverna` 62%, and `workflow` 63% lead with a subject or a method name; `capture`, `sse`, and `router` carry id prefixes; no package leads with `should` in more than 1% of titles.
- `policy/no-malformed-summary` in `configs/policy.ts` already refuses a TSDoc summary whose first word is not a third-person `-s` verb.
- `.claude/rules/tests.md` § Runner configuration reads coverage as discovery, never proof.

## Claims

1. `discovery.ts` lists each case of a workspace, with its project, file, line, describe path, title, and markers, from Vitest's static list, without running a test.
2. Given a Vitest JSON report, `discovery.ts` attaches each listed case's status and duration, and names each reported case that the list lacks.
3. `policy/no-malformed-title` refuses each title outside the grammar with the clause it breaks, and the register reports that refusal per case; and each case flagged as orphaned (its top-level subject names no export of the mirrored module), duplicated, assertion-free, or fixed-delay names its evidence; a case the static list omits (a skip-mode chain or an unread alias) is listed as unlisted with its reason.
4. `mutate.ts` reports each function whose emptied body fails no test of the command, and restores every file it touched, retrying a refused restore open inside a bounded budget (ROADMAP 199).
5. Given kept reports, the register names each case with mixed outcomes on one commit and each case that failed in none.
6. `.claude/rules/tests.md` states the title grammar, the value tiers with the delete, replace, and demote rule, and the bench, study, and capture measures.

## Release bar

Claims 1 to 5 each have a mirrored proof, under `tests/agents/skills/` for a script and in `tests/config.test.ts` for the policy rule, with a negative control that fails when its load-bearing line is disabled; claim 6 passes the prose sweep and a `checker` read of each § Sequence U6 bullet; every changed script obeys `.claude/rules/documentation.md` § Workflow skills; the `SKILL.md` row of each changed script matches what shipped.

## Design

- The title grammar has one home, `policy/no-malformed-title` in `configs/policy.ts`, enabled at `error` over the test globs in `.oxlintrc.json`; `tests/config.test.ts:4904` requires every declared policy rule enabled at `error`. It reuses `isPolicyVoiced` (`configs/policy.ts:974`). `discovery.ts --cases` reads its diagnostics through the variant config and never restates the grammar.
- Enforce each check a rule can decide: the grammar, `vitest/prefer-lowercase-title` (top-level `describe` ignored), `vitest/consistent-test-it`, `vitest/expect-expect`, `vitest/max-nested-describe`, `vitest/require-top-level-describe`, `vitest/valid-describe-callback`, `vitest/require-hook`, and `vitest/no-conditional-expect` (learn's async `describe` bodies loaded real models at collection, learn `.orkestrel/debrief.md` D92), each counted with `measure.ts` before it is enabled. Two `policy` rules carry what no built-in decides: `policy/no-branched-case` refuses control flow in a case body (an `if` other than a guard whose one statement is a `throw`, a `switch`, and a conditional or logical expression statement), and `policy/no-collection-await` refuses an `await` or `for await` outside every function and an `async` `describe` callback, except the module-scope `await new GuideCommand(…).execute(…)` shape `.claude/rules/documentation.md` § Parity prescribes, so collecting a file awaits nothing. `vitest/no-conditional-in-test` stays off: on 2026-11-28 it read 1675 hits in scaffold and 46315 across the fleet, mostly the narrowing guards `AGENTS.md` requires, and a rewrite to throwing helpers moves each branch out of its view without changing an assertion path. Report what needs a reader's ruling: `orphan`, `duplicate`, `delay`, a value-position conditional, a loop around assertions, synchronous work at collection, and the history and mutation signals.
- Oxlint parses for every script in this campaign: a script writes a JS plugin and a variant config under `tmp/probes/`, the way `measure.ts` builds its variant, spawns the installed Oxlint with `--format json`, and imports no parser. Plugin ranges are UTF-16 string offsets (`configs/policy.ts:1004`).
- Vitest's static list omits every case in skip mode (`.todo`, `.skip`, `.skipIf`, `.runIf`), lists one row per `.each` table with the raw template as its name, and reads only `describe`, `suite`, `it`, `test`, and names that start with `test` or end in `Test`. The register's reader rows fill each gap and say which.
- The register reads each case's place, title, form, and mode from the reader plugin, takes each file's projects from Vitest's file collection, and flags `drift` where a file's run-mode reader rows and its static-list rows differ in count. It joins no row by position: on 2026-11-28 Vitest's static list placed 104 of scaffold's 2645 cases off their source position (a column counted in code points after an astral character, and U+2028 and U+2029 counted as line breaks) and reprinted single quotes in 4 non-literal titles, while the two populations matched, 2645 rows each.
- Oxlint's JSON output carries a plugin message verbatim in `diagnostics[].message`, and its label spans count UTF-8 bytes; a script reads places from the parsed message and filters rows by `code`. An Oxlint exit 1 with no rows is a refusal.
- An expression body mutates to `undefined` inside its parentheses: on 2026-11-28 the locator's ranges matched the compiler's on 1177 of 1242 bodies over `src/`, and the other 65 were parenthesized arrow bodies whose parentheses the ESTree range leaves out.
- A case flag exits 3, as a census flag does; the harden skill's audit step rules on every flag.

## Sequence

One writer at a time, in this order; each brief names its role:

1. **Fleet adoption.** Each package adopts 0.0.146 at its own visit, per § Deferred; learn first, on the user's instruction.

## Debrief landing

Each batch is one `opus` unit carrying the full text of its rows, a `checker` pass that reads each row against the diff, and the `host.json` regeneration; a row that is a design question, gives one rule two homes, or names no carrier goes to one `planner` consultation on Claude Fable 5.2 before its batch, and the batch builds only what the consultation's probes support. Learn's own rows (D29, D39, D61 to D66, D90, D91, D93 to D96) and its ROADMAP rows (D23, D24, D37, D38, D92, D97) stay with learn.

- **DB0, the user's rows, drafted.** A read-only `opus` unit drafts the wording of D1, D2, D3, D7, D8, D14, D16, D20, D28, D32, D34, D40, D42, D44 to D47, D50 to D53, and the item 4 rows whose carrier is an `.agents/orchestration.md` section (D68, D69, D71, D73, D74, D77, D86), for the user's review. It writes only under `tmp/`, so it runs beside the writer.
- **DB1, `orkestrel-dispatch`, the brief template, and `brief.ts`:** D12, D18, D25, D26, D27, D33, D43, D54, D59, D75, D82, D84.
- **DB2, `orkestrel-parallel`:** D4, D5, D48, D49, D56, and learn's 2026-11-28 lesson: a mutation of a file a live writer owns runs in the runner lane while no writer holds that file.
- **DB3, `orkestrel-debrief`:** D11, D33, D55, D60, D79.
- **DB4, the rule files and the studies template:** D15, D19, D30, D31, D35, D36, D57, D85, D89.
- **DB5, the role charters:** D6, D10, D55, D57, D63, D72, D74, D81.
- **DB6, the harness and platform pages:** D6, D15, D17, D54.
- **DB7, `orkestrel-falsify`:** D9, D13, D21, D22, D58, D68, D70, D87, after U7, which carries the `mutate.ts` half of D21, D58, D68, D70, and D67.
- **DB8, the user's rows, landed** after the user's review of DB0. It also adds a `tmp/reports/` row to `.agents/orchestration.md` § tmp layout (kept Vitest reports by tree key, outside the directories `sweep.ts --tmp` deletes from, for U6) and a `tmp/ref/` row (a third-party source cloned at a recorded commit for a lane with no fetch tool) and lands D54's pinning clause in the dispatch skill: "When a lane needs a third-party source and its brief withholds the network or its harness holds no fetch tool, clone the source under `tmp/ref/<name>/` at a recorded commit before the launch, and name the path and commit in the brief." DB8 also carries the clauses DB2 to DB6 left for root or unowned files: D76's step 6 in `.claude/rules/campaign.md` (D60's campaign-start half), D54's researcher clause in `.claude/agents/researcher.md` and its mirror (stop and report when the lane holds no fetch tool), D72's role clause (a measurement unit that writes its instrument routes to a writer role), and the `bridge` term's two senses in `AGENTS.md` and `.claude/rules/documentation.md` (D57).
- **Consultation, 2026-11-28.** `planner` on Claude Fable 5.2 answered D52 (land a contract with its consumers as one unit; carriers `orkestrel-harden` step 4 and `.claude/rules/quality.md` § Instruments), D71 (a consultation never stands in for the design round; `.agents/orchestration.md` § Campaign step 2 and `.claude/agents/planner.md`), D73 (split a claim both Claude writers built; else a `reviewer` on `model: haiku` with each claim's probe named; else the user; § Benches), and D78 (`lane` is the one term; § Roles and the charters). Next checks, not run: a `prove` call with a contract and its consumers in one case (D52), and a Haiku `reviewer` on learn's claims 7 and 11 at the pre-fix commit (D73). The Orchestrator adopted all four, D73 dated as measured; the root edits wait on the user's review with DB0.
- **Consultation, 2026-11-28, on U3.** `planner` on Claude Fable 5.2 answered tq-u3's three questions; the Orchestrator adopted all three: the branch rule and `vitest/no-conditional-expect` in place of `vitest/no-conditional-in-test`, the collection-await rule with the `GuideCommand` shape excepted and a runtime skip in the discovery proof, and one fixture server per consuming `describe` in `tests/src/bin/CLI.test.ts`. A probe read one `createUpstreamServer` start and stop pair at 0.77 ms median over 30 pairs (max 6.6 ms), so six added starts sit far inside the file's spread.
- **Rows that name no carrier** (D76, D78, D80, D83, D88) go to the Fable consultation, which names a carrier or rules each out.

Order: DB0 beside U2; then U3, DB1 to DB6, U4 to U7, DB7, U8, DB8, the audit, U9, and the release.

## Stops

- Title grammar: the clauses U2 names, enforced at `error`; the `verb` clause shares `isPolicyVoiced` with `no-malformed-summary`, so a plural-noun opener such as `errors surface` passes. Reopen: a measured class of conforming titles the `verb` clause refuses, or a census of accepted openers that names a plural-noun class.
- Register join: the file-level join and the per-file count of § Design. Reopen: a `drift` row on a file whose registrations the reader and Vitest's static list read alike.
- Mutation sweep: one emptied body per function, and the exit code alone rules a kill. Reopen: false kills outnumber the survivors a reader can rule.
- History: identity by exact title, no rename tracking. Reopen: the user's ruling for a tracked ledger.
- Restore retry: one bounded budget. Reopen: a refusal recorded after the budget runs out.

## Deferred

- Each fleet package bumps to the release that carries this campaign, conforms its tests to the enforced rules, and runs the audit. Trigger: the user touches the package. Owner: that package.
- U3b's two cases that run on Linux only: the lane's released split inside its Linux `describe.runIf` block in `tests/agents/skills/orkestrel-parallel/scripts/lane.test.ts`, and the `skipIf(win32)` escape case in `tests/src/server/helpers.test.ts`. Trigger: a Linux host. Owner: scaffold.
- The configuration case over a face-only workspace's real config loads: it needs `@vitejs/plugin-vue`, `@orkestrel/capture`, and `vite-plugin-singlefile`, which scaffold does not install, so U3c proved its declaration on compiled face-only and base workspaces. Trigger: the first face-only package's bump to the release this campaign ships. Owner: that package, reporting to scaffold.
- `mutate.ts --sweep`'s POSIX tree kill (`ps`, then `SIGKILL` to each member): unit cases over a fixture listing only; the outcomes case's detached grandchild proves the kill on Windows. Trigger: a Linux host. Owner: scaffold.
- `--report` and `--history` under `--projects`: a report names no project, so a file that an unlisted project also collects reads unambiguous, and a run under that project credits the listed project's rows. Trigger: a package that joins reports under `--projects`. Owner: scaffold.
- The re-audit's advisories: a mutated write the host refuses part way leaves the file neither original nor mutated, and the restore names it; a link failure in one `keep.ts` can remove a concurrent keep's identical tree; `keep.ts` needs a filesystem that supports hard links. Trigger: a reported loss on any of them. Owner: scaffold.
- A run-start record in `keep.ts`, so an edit reverted before the keep cannot share a key with the run it changed. Trigger: a `mixed` row ruled to that limit on a fleet package. Owner: scaffold.
- A deny entry for every `git` global-option spelling and every `sed` flag cluster: a prefix match cannot express them without denying reads, so the `AGENTS.md` write law and § Permission floor bind those spellings. Trigger: a recorded run of one of them. Owner: scaffold.
- `lane.test.ts` › "measures a run shorter than the sample interval" failed once under release-chain load on 2026-11-30 (chain 4c) and passed alone and in the other chains: the case expects a count from a sampler whose first process query, measured at about 140 ms on this host on 2026-11-12, can outlast a run of about 150 ms. Rule it as `mixed` under `.claude/rules/tests.md` § Value tiers: make the case independent of the sampler's latency, or wait on the sampler's answer. Trigger: its next failure, or the next lane change. Owner: scaffold.
- A fleet driver that writes one register per checkout. Trigger: a visit that spans packages. Owner: scaffold.
- `--cases` over runtime collection. Trigger: a package whose runtime titles dominate its flags. Owner: scaffold.
- Moving the lexers in `discovery.ts` and `titles.ts` onto the plugin reader. Trigger: the next defect in either lexer. Owner: scaffold.
- ROADMAP 200 stays at scaffold's next release, per its own ruling.
- The idle-time items other packages own stay with them: ROADMAP 130 (test), 149 (capture), and 161, 162, and 173 (study).

## State

- 2026-11-28: the research round and the four rulings closed; the findings sit in § Findings the design starts from.
- 2026-11-28: the design round closed; § Design and § Sequence hold the reconciled units.
- 2026-11-28: U1 closed: the static list, the reader plugin, the function locator, and Oxlint's JSON output read as § Design states; its probes sit under the ignored `tmp/probes/tq/` for U2, U4, and U7 to adopt.

- 2026-11-28: U2 closed in `0192c5cb9`: `policy/no-malformed-title` at `error` over `tests/**/*.test.ts`, scaffold's 104 refused titles conformed, two fix rounds, a re-audit, and a closure check.

- 2026-11-28: U3 closed in `a70f1ebad`: seven `vitest/*` rules at `error` over `tests/**/*.test.ts`, scaffold conformed, one review.

- 2026-11-29: U3b closed in `b9279b34e`: `policy/no-branched-case`, `policy/no-collection-await`, and `vitest/no-conditional-expect` at `error`, scaffold conformed, options bound, one review, one fix round, a re-audit, and a closure check.

- 2026-11-29: DB1 to DB6 landed as three units: DBa in `01dcd3571` (the dispatch skill, the brief template, and `brief.ts --check`), DBb in `7a5b5af0b` (the parallel and debrief skills, the charters, and the harness pages), and DBc in `acc5e9b50` (the rule files and the studies project's group, D35). Their clauses for root or unowned files carry to DB7 and DB8.

- 2026-11-29: U3c closed in `ea0475663`: `readPolicyApplicability` and `readPolicyWrapperDeclaration` in `tests/setupPolicy.ts`, and every member of the six populations asserted against a declaration its own read does not produce; one review, two fix rounds, a re-audit, and a closure check.

- 2026-11-29: U4 closed in `2f22cd4a9`: `discovery.ts --cases` registers every case without running one; one review, one fix round, and a re-audit. `fa2cf848a` states the title rule's alias reason truthfully, after U4 measured that Vitest's static list counts an `{ it as spec }` import alias.

- 2026-11-29: U4b closed in `359d7a676`: every top-level `describe` in scaffold's tests names its subject; the register reads 0 `orphan` rows, and every file keeps its case count.

- 2026-11-29: DB8a closed in `1714b3324`: `.claude/settings.json` denies the permission floor's commands, and the policy sweep proves it.

- 2026-11-29: U5 closed in `97eac4786`: `discovery.ts --report` joins a Vitest JSON report onto the register, and `--bound` flags long files; one review, whose one defect (one report case joined two same-named rows) the Orchestrator repaired with its case and mutation probe.

- 2026-11-29: U7a closed in `32ddc4fe3`: `mutate.ts` retries a refused write, restores only its own bytes, refuses a file changed after resolve, and restores on exit and on each signal; `lane.ts` keys a `mutate.ts` run heavy; ROADMAP 199 closed. One review, one fix round.

- 2026-11-29: DB8 closed in `d4e43685c`: the root-contract debrief rows, the `AGENTS.md` write law with its harness, platform, and charter pointers (DB8c), the two `bridge` terms, the `tmp/reports/` and `tmp/ref/` rows, and the `sed -i` permission proof. The bridge driver's third sense of `bridge` stays unnamed.

- 2026-11-29: U6a closed in `859b9d7cd`: `keep.ts` keeps each Vitest report under its tree key with a sidecar, refuses a stale report, and keeps a whole pair or none; one review, one fix round.

- 2026-11-29: U7b closed in `5e1fc4b36`: `mutate.ts --sweep … --list` lists each function body the sweep empties, with its range, form, and skip; one review, one fix round.

- 2026-11-29: U6b closed in `cb06f063e`: `discovery.ts --cases --history` reads every kept report into the register, flags `mixed` with its key, and lists the never-failed and unrun rows; one review, one fix round.

- 2026-11-29: U7c closed in `13a14ece2`: `mutate.ts --sweep … -- COMMAND` runs a green baseline, then empties each body under a budget that ends the process tree, and refuses a sweep in which no mutant ran to an exit; one review, one fix round. Its real reading killed all 5 bodies of `src/core/parsers.ts`.

- 2026-11-29: the re-audit of the U5, U6a, U7b, U7c, and U6b fix rounds confirmed all 16 repaired claims with no change required, so those rounds close without a closure check. Its advisories are deferred.

- 2026-11-29: DB7 closed in `31d9da9b1`: learn's falsify-skill rows D9, D13, D21, D22, D58, D68, D70, and D87; one row check.

- 2026-11-29: `0693a3845` tests `srcToRoot` directly, the one survivor of `mutate.ts --sweep src/core/helpers.ts` (44 of 45 bodies killed).

- 2026-11-29: U8 closed in `ae3f21be9`: `.claude/rules/tests.md` § Titles, § Value tiers, § Absence proofs, and § Bench, study, and capture measures, with the records that follow what shipped. The design round's "records host and engine beside a digest" clause is dropped, because no row or instrument backs it.

- 2026-11-29: the campaign's falsify round closed. Its objective lane (`reviewer` on Claude Sonnet 5.5; the Codex bench read dark) and its subjective lane (`reviewer` on Claude Opus 5.5) confirmed claims 1 to 3 after settling runs. Claim 4 was overstated; the script already states its write window. Claims 5 to 7 broke on the stated `keep.ts` limit, eight `tests.md` sentences, and the permission file's prefix reach. `0bc6c48e2` repaired them with the 15 wording edits of the Claude Fable 5.2 wording pass, and `cb2a64ed5` and `ddffc9816` repaired the re-audit's one sentence and its closure check's one line. `0693a3845` killed the sweep's one survivor in `src/core/helpers.ts`.

- 2026-11-29: R200 folded in `5dcc4bc92`: ROADMAP 200's per-service layout. One review confirmed claims 1 to 6 and 8 and broke claim 7 on stale single-project sentences; the fold repairs those, proves the registration read's `.git` exclusion with a mutation probe, and asserts each service project's `hookTimeout` and sequence group. A fleet package moves its live suites in the visit that bumps it to this release.

- 2026-11-29: R200's re-audit confirmed its three repairs, so R200 closed.

- 2026-11-29: the release gate's distribution proof found that the test files scaffold generates broke the rules this release enforces. `0c13fe1f4` conformed the distribution proof, and `16e7c6156` conformed the journey suite and added a lint proof over every selection class; one review passed. `01edcee65` froze the 0.0.146 proof bytes.

- 2026-11-29: scaffold 0.0.146 released in `0b24e5157`. The `prepublishOnly` chain ran green on Windows with Node 22.23.5 and npm 11.21.1, and served as U9's tree-wide gate run. The upload used the user's one-time code, and the registry served the version and its tarball before the push.

- 2026-11-30: scaffold 0.0.147 released in `4365402da`. Tactica's adoption of 0.0.146 read `eslint(no-shadow)` in the generated `vite.config.ts`: the service factory's local `setup` shadowed the setup project factory. `303a2a5fb` renamed the local `own` and extended the seed lint proof to the generated configuration, and `d3d074bdd` moved the digest the rename changed. The chain's one flaky `lane.test.ts` case passed in its suite's single-command rerun and is deferred. The upload used the user's one-time code, and the registry served the version before the push.

Next action: tell learn and tactica that 0.0.147 is served; each fleet package adopts it at its own visit, learn first. Run `orkestrel-debrief` on this campaign when the user asks.
