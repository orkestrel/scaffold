# Harden scripts

Run each script from the checkout root with `node`. Each script's opening comment owns its behavior; this reference states its arguments, what it does, and its exit codes.

## Discovery

`.agents/skills/orkestrel-harden/scripts/discovery.ts [--config vite.config.ts] [--projects a,b] [--cases [--report FILE.json [--bound MS]] [--history]] [--json] [--out FILE.json]` censuses which project collects each test file and which root script chain (a gate) reaches each project. It needs `npm ci` first.

- It flags a project whose tests no gate lists (ungated), a chained project that collects nothing (empty), and a test or spec file under `tests/` that no project collects and no `node` command runs (undiscovered). It reports without a flag the marker counts per file (`.todo`, `.skipIf`, `.runIf`, `.fails`, a `retry` or timeout option, a numeric timeout argument; `vitest/no-focused-tests` and `vitest/no-disabled-tests` refuse `.only` and `.skip`) and each workbench, an empty project no chain names. The reader rules every marker and reads the chain behind every workbench. Full collection passes `--staticParse=false` to evaluate runtime titles, setup modules, and shard selection.
- `--projects` lists only the named projects (an exact name never lists another; a name holding `*` or opening with `!` is a Vitest pattern and may reach beyond the names), exits 64 for a name no project matches without listing any other project, and skips the undiscovered scan.
- `--cases` adds the case register without running a test: one row per case and project, read by a reader plugin the script runs in the installed Oxlint, with its place, describe path, title, form (`literal`, `template`, `runtime`, or `each`), markers, and `listed`, with a `reason` (`alias`, `title`, or `skip`) where Vitest's static list omits the case. A helper call the static list counts as a case, such as `tester.run(…)`, reads as a list-only row with its `call`. It needs `.oxlintrc.json` with the policy plugin.
- The register flags `title` (each `policy/no-malformed-title` diagnostic), `orphan` (a top-level subject that names no export of the mirrored module and holds no word equal to the module's file stem; a file with no mirror, or a mirror with an `export *`, is never flagged), `duplicate` (a literal full name another file of the project registers), `unasserted` (an inline callback with no `expect*`, `assert*`, or `expectTypeOf` call; a callback passed by reference reads the `unread` marker), `delay` (a fixed-delay call in the callback, with its line; a `// delay-control: REASON` comment with a non-empty `REASON`, on the call's line or the line before it, admits the call as an intentional control, which the row lists under `controls` with its call, line, and reason and never flags), and `drift` (a file whose listed rows and static-list rows differ in count), each with its evidence.
- `--report FILE.json` joins a `vitest run --reporter=json` report onto the register: a literal case by file and full name, and a table or runtime case by its `anchor`, the place a run with `--includeTaskLocation` reports it at, or, at that column, a later line of its call or the line after a tagged-template table. A joined row reads `join: "joined"` with its `status` (the worst of `failed`, `skipped`, and `passed`), summed `duration`, and `runs`; a row no report case joins reads `unreported`, with a `note` on a table or runtime row where the report carries no location; every row of a file the report holds twice, or holds once while the register lists it under two projects, and the rows of one project that share a full name or an anchor read `ambiguous`; and each report case no row joins lists under `extras`, with reason `skip` when it did not run.
- `--bound MS` flags `long` each row of a file whose report cases' summed duration passes `MS` milliseconds, apart from a list-only row.
- `--history` reads every report `scripts/keep.ts` kept under `tmp/reports/` and joins each through the same join: a literal row by file and full name, with no rename tracking, and a table, template, or runtime row by its anchor only while the file's text is the text the report ran on (for a clean key, the commit holds the file and `git diff COMMIT` lists no change to it; for a dirty key, the key equals the working tree's key). A case of a register file whose anchors do not hold that joins no literal row is unjoined, counted per file. A report runs a row when one of the row's joined cases passed or failed in it, and counts the row `failed` when one of them failed and `passed` when one passed and none failed; a report that joins the row with every case skipped counts it `skipped`. Each row other than a list-only row gains `history` with `ran` (the reports that ran it), `passed`, `failed`, `skipped`, `commits`, and `trees`; a row no kept report ran reads `ran: 0`. The never-failed set, rows with a run and no failure, prints one line per row with its run and commit counts, and the `history` line counts the reports, the rows with a run, `mixed`, never-failed, and `ran: 0` rows, and the unjoined cases. It flags `mixed` a row that passed in one kept report and failed in another under one tree key, naming each key. A `mixed` row can also come from either limit § Keep states. An absent or empty store reads every row as `ran: 0`. `--history` combines with `--report` and `--bound`.
- `--json` prints the report as one line, and `--out FILE.json` writes it with one case per line, so `rg` can search it; with `--history`, each row other than a list-only row carries its `history`, and the report carries `history` with the count of `reports` and the `unjoined` cases per file.
- Exit 0 no flag, 3 a census or case flag, 2 tool, listing, lint, option-table, or report failure, test files that change again during the retry of a collection, a kept report that is no Vitest JSON report, one without its tree file, with a malformed tree file, or under a key its tree file does not name, or a git failure reading its tree or the working tree's key, 64 usage, `--report` or `--history` without `--cases`, and `--bound` without `--report` or with no number.

## Keep

`.agents/skills/orkestrel-harden/scripts/keep.ts --report FILE.json [--json]` copies one `vitest run --reporter=json` report to `tmp/reports/KEY/START.json` and writes `START.tree.json` beside it with the commit and the dirty flag.

- `START` is the report's `startTime`. `KEY` is the `HEAD` commit for a clean tree, and otherwise the commit, a `-`, and a SHA-256 digest of each changed path's content: each tracked path that differs from `HEAD` and each untracked path git does not ignore. Equal content gives one key, and an ignored path or a moved modification time leaves it alone.
- It refuses a report that started before the end of the second of the last `HEAD` move in this checkout's reflog, a report that started before a changed path's modification time (a deleted path's nearest existing directory), and a key and start already kept; each refusal names the report, the rule, and the time or path.
- A keep stages both files, renames the tree into place, and hard-links the copy, so a copy never exists without its tree, a failed keep leaves the whole pair or neither file, and a later concurrent keep exits 3. Any edit reverted before the keep, whenever it was made, files the report under the key of the remaining changes; a submodule's content does not enter the key.
- `--json` prints the kept copy as one line.
- Exit 0 kept, 3 stale or already kept, 2 a git failure, an unreadable report, one with no integer `startTime` or no `testResults` array, or a copy path git does not ignore, 64 usage.

## Titles

`.agents/skills/orkestrel-harden/scripts/titles.ts --base REV [--root DIR] [--json] [--out FILE.json|FILE.txt]` compares the `describe`, `it`, `test`, and `suite` titles of `tests/**/*.test.ts` against `REV`.

- It flags a title registered fewer times than at `REV` as missing, or as moved when another string literal in `tests/**/*.ts` spells it; the reader rules each moved row by reading its holder.
- It reports each registration whose title is no literal (dynamic), which the comparison cannot follow, and flags a file that registers fewer of them than at `REV` (lost dynamic). It cannot see a removed `.each` table row or a title registered through an alias such as a `test.extend` result.
- `--root` defaults to the working directory and may sit below the repository top; `REV` may not open with `-`.
- Exit 0 no missing or moved title and no lost-dynamic file, 3 any of them, 2 git, filesystem, or lexical refusal, 64 usage.

## Measure

`.agents/skills/orkestrel-harden/scripts/measure.ts --rule ID [--options JSON] PATH...` counts one lint rule's hits over the named paths before the rule is enabled.

- It writes a variant config under `tmp/probes/lint/` that enables only that rule as an error beside the workspace's `plugins` and `jsPlugins` (so a `policy/` rule loads), runs the installed oxlint from the checkout root, and prints the total and the hits per file.
- A hit is a diagnostic whose code names the rule; another diagnostic, a parse error included, or a linter status other than a clean 0 or 1 refuses the count. `--options` is the rule's JSON options, an array spread after `error` or one value.
- The variant carries no `ignorePatterns` and no override, so it reads exactly the named paths. It needs `npm ci` first.
- Exit 0 no hit, 3 a hit, 2 the config or the linter cannot run or reports another diagnostic, 64 usage.

## Interleave

`.agents/skills/orkestrel-harden/scripts/interleave.ts --plan FILE.json --rounds N [--json] [--out FILE.json|FILE.txt]` compares two commands sample by sample in one run, so a comparison reads a relative change under one host load.

- The plan is `{ "baseline": SIDE, "candidate": SIDE }`, each side `command` and `args` with an optional `cwd` and `env`; identical sides are a supported A/A comparison. `N` is even and at least 2.
- `baseline` runs first in each odd round and `candidate` in each even round, each sample a fresh process with no shell. A sample's reading is the number the child prints as its last non-empty standard output line. A sample that cannot start, ends by a signal, exits nonzero, or prints no reading fails the run: the script names the side and the round and prints no report.
- The report carries each side's samples, median, median absolute deviation, minimum, and maximum, then the difference and the relative change. It rules nothing, so the reader bars the change and reports the host's other load.
- Exit 0 every sample read, 2 a sample failed or `--out` could not be written, 64 usage.

## Census

`.agents/skills/orkestrel-harden/scripts/census.ts [--json] [--out FILE] PATH...` reads the named TypeScript files through the installed Oxlint with a temporary plugin under `tmp/`, which it removes before it exits, and reports four readings for the Checkpoint A ratification and the Claim 0 review.

- `census/implements` lists an exported class that declares no `implements` clause.
- `census/arity` lists a class constructor that takes more than two parameters.
- `census/state` lists a string literal outside `/^[a-z]+$/u` inside a type alias named `*Status`, `*State`, or `*Phase`, or inside the array initializer of a `*_STATUSES`, `*_STATES`, or `*_PHASES` constant.
- `census/compound` lists a public class method or property whose key matches `/^[a-z]+[A-Z]/u`, apart from `getItem` and `setItem`.
- It prints one `reading=NAME hits=N files=N` line per reading and one row per hit carrying the reading, `path:line`, and the symbol, separated by tabs; `--json` prints `{ readings: [{ reading, hits: [{ path, line, name }] }] }`, and `--out FILE` writes the report to `FILE`.
- Exit 0 when the readings print, 2 when the linter fails or reports an unexpected diagnostic, 64 usage.
