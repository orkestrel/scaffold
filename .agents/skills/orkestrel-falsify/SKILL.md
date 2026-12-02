---
name: orkestrel-falsify
description: >-
  Run one skeptical audit round against finished work: write the subject as numbered falsifiable claims, dispatch independent auditors instructed to falsify them, reconcile their evidence, and rule. Use when the size gate in `.agents/orchestration.md` names a review, before a fix round is accepted, before a version bump or publication, or when a defect has recurred across rounds. Do not use it for a small change, a mechanical rename, or a round with no added or repaired claim to test.
---

# Falsify

One round. It ends with a ruling. `.agents/orchestration.md` § Size gate decides when a round runs, what a fix round re-audits, and when an all-confirmed round ends the audit.

## Scripts

Run from the checkout root. The script's opening comment owns its behavior.

- `scripts/mutate.ts --edits EDITS.md -- COMMAND [ARGS...]` runs the mutation probe. It resolves an edit file, the `### <path>` block shape that `.agents/skills/orkestrel-dispatch/scripts/patch.ts` reads, before it touches a file; saves the originals under `tmp/probes/mutate/`; writes the mutated files; runs the command with no shell and its output in `<edits>.mutated.log` beside the edit file, then prints that log's last 40 lines on standard error; restores the bytes and proves each file's SHA-256 digest; runs the command again with its output in `<edits>.restored.log`; and prints one JSON line with both exits and both log paths, `mutatedLog` and `restoredLog`. The mutated write runs only while every file still holds the bytes the edits resolved against; a file another writer changed after resolve stops the run with nothing written and exit 64. The restore writes a file back only while it holds the mutated bytes, and retries a write the host refuses with `UNKNOWN`, `EBUSY`, or `EPERM` inside a bounded budget, reading the file again before each retry. A file another writer changed or removed during the run is left as found: the restore names it and its saved original, keeps the run directory, prints the `--restore` line, and exits 2. Each check reads a file and then writes it, so a write another writer lands between that read and the script's write is overwritten. From the save to its own restore, each mode restores on its process's `exit` and on `SIGINT`, `SIGTERM`, and `SIGBREAK` on Windows or `SIGHUP` elsewhere, then exits 128 plus the signal's number, or 2 when that restore is refused. Each run overwrites the logs of an earlier run over the same edit file, so run a second pass over copies of its edit files. A mutation that leaves the suite uncollected also reads as a failing run, so read the command's own test count in `mutatedLog`. A command that selects no case passes in both arms and exits 3, which reads like a surviving mutant: select the cases by test file, confirm that the file holds the case the claim names in the case register `node .agents/skills/orkestrel-harden/scripts/discovery.ts --cases` prints, read that case in both logs, and never select with `-t` against a `describe.each` title. To confirm a probe is red for the intended reason, read the failing cases in `mutatedLog` and the passing run in `restoredLog` rather than a shared journal. When the probe compares two arms rather than proving a kill, read the `mutatedExit` and `restoredExit` fields from the JSON line: exit 3 reports a passing mutated run. A forced kill mid-command (`taskkill /F` or a job's end on Windows, `SIGKILL` on any host) runs no handler and leaves the tree mutated: the next run refuses to start while a run directory remains and names the `--restore` line that restores it. Exit 0 when the mutated run failed and the restored run passed, 3 when either did not, 2 when a restore is not proven, the command cannot start, or a log cannot be opened, 64 usage, an edit that does not resolve, a file that changed after resolve, or a run directory left behind, 128 plus a signal's number when that signal ended the run after a proven restore.
- `scripts/mutate.ts --restore tmp/probes/mutate/run-NAME` restores the run directory a forced kill left: it writes each saved original back under the `--edits` restore rule, proves each file's SHA-256 digest against the run's manifest, deletes the directory, and prints one JSON line with the files and `restored`. Exit 0 when the restore is proven, 2 when it is not, 64 on usage, a path that is no run directory under `tmp/probes/mutate/`, or a manifest the script cannot read or that names a path outside the working directory.
- `scripts/mutate.ts --sweep PATH [--sweep PATH ...] --list` lists each function body the sweep empties, one JSON line per body with `path`, `name`, `line`, `column`, `range` (UTF-16 offsets into the file's text), `form` (`block` empties to `{}`, `expression` to `undefined`, inside any parentheses around it), and `skip` with its reason where the sweep leaves the body (`super` for a constructor whose body calls `super(`, `empty` for a body that holds nothing). It writes no source file and runs no command: it writes its locator plugin under `tmp/probes/mutate/`, runs the installed Oxlint, and deletes the plugin. It leaves out a function passed as an argument to a call or a `new`, which emptying the function around it covers. Exit 0 with the rows printed, 64 on usage or a `.vue` path, a declaration file, a path that is no module, a missing file, a path outside the working directory, or a file named twice, 2 when the locator fails or a block span does not begin with `{` and end with `}`.
- `scripts/mutate.ts --sweep PATH [--sweep PATH ...] [--budget MS] -- COMMAND [ARGS...]` runs the function-body sweep. It locates the bodies `--list` lists and refuses as `--list` refuses, refuses while a run directory remains, and runs the command once on the unmutated tree; a baseline that does not exit 0, or that runs past `--budget`, refuses the sweep before any write. It prints on standard error the count of bodies it empties and an estimate from the baseline's duration, then empties each body without `skip` in file and offset order, `{}` for a `block` and `undefined` for an `expression`, under the `--edits` guard, write, and restore rules, runs the command under the budget, ends the command's whole process tree when the budget runs out, and proves the file's digest before the next body. Each row prints the `--list` row plus `outcome` (`killed`, `survived`, `timeout`, or `skipped`), `duration`, `log` on every row but a `skipped` one, which ran no command, and on a survivor a `note` that the body is uncovered or pseudo-tested and the sweep cannot tell which; one summary line follows. The logs stay in a `sweep-` directory under `tmp/probes/mutate/`. `--budget MS` bounds the baseline and each mutant; without it the baseline runs unbounded and each mutant's budget is 3 times the baseline's duration plus 30000 ms, at most 2147483647 ms. A sweep is one lane ticket. Read a killed row's log before ruling a kill: the exit code alone decides it. Exit 0 when a mutant read `killed` and no row survived, 3 when one survived, 2 when the locator fails, the baseline is red or runs past `--budget`, a restore is not proven (with the `--restore` line), a file changed after the locate, a write is refused, the command cannot start, or no mutant ran the command to an exit (every row `skipped`, no body located, or every emptied body `timeout`), which reads no test verdict and names the counts by outcome, 64 on usage, a `--budget` outside 1 to 2147483647, or a run directory left behind.
- A review lane edits no source, so it runs each `mutate.ts` mode in a copy of the commit under review inside its probe folder, `PROBE_DIR`: write `git archive --output PROBE_DIR/base.tar COMMIT`, create `PROBE_DIR/base`, extract with `tar -xf PROBE_DIR/base.tar -C PROBE_DIR/base`, link the checkout's `node_modules` into `PROBE_DIR/base` (a directory junction on Windows), and run the script with `PROBE_DIR/base` as the working directory. Remove that link without recursing into its target before deleting the probe folder.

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
- Limit claims to the public contract and the risky seams. A claim about a comment or a name is not a claim.
- Supply the evidence the subject type requires: a code change carries the actual diff and `git status --porcelain`; a rendered surface carries its capture portfolio with source as corroboration; a proposal carries the proposal, the canon it must satisfy, and its motivation.
- Name each claim's settling row: a concrete input through a public call whose output decides the claim.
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
- Run `node .agents/skills/orkestrel-dispatch/scripts/cite.ts <verdict>` and discard a verdict whose citation does not resolve, then sample that lane's other citations.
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
