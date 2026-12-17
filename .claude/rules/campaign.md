---
paths:
  - '.orkestrel/**/*'
---

# Campaign folder rules

`.orkestrel/` is the tracked record of a live campaign for cross-machine, cross-harness resumption. `.agents/orchestration.md` governs execution; this file governs folder layout, content, deferrals, and handoff.

## Layout

| Path                    | Holds                                                                |
| ----------------------- | -------------------------------------------------------------------- |
| `.orkestrel/<package>/` | one package's live campaign                                          |
| `.orkestrel/plan.md`    | fleet plan: goal, exit criterion, packages, layers, owed units       |
| `.orkestrel/ledger.md`  | fleet campaign ledger                                                |
| `.orkestrel/release.md` | live release wave: layers, bump rulings, landing rounds, readings    |
| `.orkestrel/debrief.md` | debrief record: retrospective, instruction audit, findings, carriers |

A package directory holds:

| File                    | Holds                                                                                          | When         |
| ----------------------- | ---------------------------------------------------------------------------------------------- | ------------ |
| `plan.md`               | goal, exit criterion, repos, skills, `§ State`, decisions, `## Deferrals`, `§ Sequence`        | always       |
| `ledger.md`             | one row per dispatched unit and user scope/routing ruling: date, unit, role, duration, carrier | always       |
| `README.md`             | file map, read order, id law                                                                   | >2 files     |
| `tenets.md`             | standing campaign directives                                                                   | if any       |
| `ideas.md`, `gaps.md`   | numbered ideas set aside and library gaps with reason and reopen trigger                       | if any       |
| `kills.md`              | `KILL` ledger per `.claude/rules/quality.md` § Instruments: mechanism, bar, failing reading    | if any       |
| `designs/`, `research/` | one design or research record per subject                                                      | if needed    |
| verdict file            | open-seam verdict                                                                              | until closed |

- Place single-package files under `.orkestrel/<package>/` and multi-package files at `.orkestrel/`.
- Fill each ledger `role` cell with a `.agents/orchestration.md` § Roles name plus engine, `user`, `Orchestrator`, or the peer Orchestrator package name; omit Orchestrator commits.

## Content

- Track every `.orkestrel/` file. Cite only tracked files, commits, or published URLs; never cite gitignored paths, agent memory, or paths outside the repo (name sibling repos by package and internal path).
- Keep unpromoted probe commands in the roster, never in `.orkestrel/`; cite the promoted test after promotion per `.claude/rules/quality.md` § Instruments.
- Name no harness, model, provider, tool, OS, shell, or machine as host/engine except the engine in ledger role cells and verdict lanes; refer to lanes by role.
- Product statements about host families follow `.claude/rules/portability.md` § Claims.
- Write every line as a directive, fact, or table cell per `.claude/rules/writing.md` § Instruction files: absolute dates, one home per fact, locations by symbol and file, decisions cited by commit.
- `plan.md` holds campaign claims, release bar, seam stops with reopen triggers, governing skills per unit kind (for example `orkestrel-harden`), and `## Deferrals`.
- Keep live state out of `.orkestrel/` (engine availability, sessions, PIDs, installed versions, sibling repo state belong in roster, `package.json`, or that repo).
- Keep unit briefs, reports, journals, and drafts under checkout `tmp/` per `.agents/orchestration/workspace.md`. Record prepared unapplied edits as text in `plan.md` or a commit, never a scratch pointer.
- Keep every record identifier prefix unique within its campaign folder; reserve `D<n>` for `.orkestrel/debrief.md`.

## Deferrals

Record every deferred claim, bar, skill step, or capability in `plan.md` under `## Deferrals` with exact columns:

| Id  | Subject | Opened | Trigger | Reviewed | Disposition | Evidence |
| --- | ------- | ------ | ------- | -------- | ----------- | -------- |

- Validate `## Deferrals` with `node .agents/skills/orkestrel-dispatch/scripts/deferral.ts --check PATH [--final]` and pass `--deferrals PATH` to `brief.ts --check`.
- Every `Trigger` must be a concrete verifiable condition; `deferral.ts` refuses vague tokens (`later`, `soon`, `tbd`, `eventually`).
- Valid `Disposition` values: `PROMOTE` (must appear scheduled in `§ Sequence`), `HOLD (count=N)` (`N < 3`; `N >= 3` is refused and forces `PROMOTE` or `KILL`), or `KILL` (dropped with user ruling or evidence).
- Within one perfection cycle, raise a row's `HOLD` count at most one time; on every other in-cycle review, update `Reviewed` and `Evidence` alone.
- For a deferral waiting on an upstream wave, write the trigger as `<package>@<version>` published and re-rule the row when that version lands.
- At campaign close, run `deferral.ts --check PATH --final`; every `HOLD` must resolve and every `KILL` row must be removed before acceptance.

## Start a session

1. Read package `README.md` if present, then `plan.md` § State, governing skills for the first open `§ Sequence` chunk, and that chunk.
2. Run `git status --porcelain -b`, `git log @{upstream}..`, and `node .agents/skills/orkestrel-dispatch/scripts/sweep.ts --report`; reconcile differences with `plan.md` § State before acting.
3. Act strictly on `.orkestrel/`, tree, and git state; assume cross-machine agent memory is absent.
4. On campaign open without `ROADMAP.md` when end goals are stated, write `ROADMAP.md` and keep it updated.
5. List every `ROADMAP.md` item whose reopen trigger the campaign meets, and plan or rule it out in `plan.md`.
6. If `.orkestrel/debrief.md` ends `DEBRIEF: OPEN`, list open carriers and brief stopgaps in `plan.md` and ask the user whether to start before carriers land.

## Hand off and close

- Trigger autonomous Reassess/Realign (`.agents/orchestration/plan.md` § Hold the plan) on every unit return, milestone, probe ruling, audit finding, upstream release, commit, or user message.
- Update `plan.md` § State, § Sequence, assumptions, open decisions, unit scopes, and `## Deferrals` immediately; keep the last line of § State as the next action.
- Strike completed or obsolete chunks before dispatching the next unit; surface stale or blocked goals to the user before running obsolete work.
- Before session end or context compaction, write all rulings, decisions, and next actions into `.orkestrel/`.
- Remove closed chunks from `plan.md` § Sequence (citing the closing commit in § State) and delete closed seam verdict files.
- At acceptance, pass `deferral.ts --check PATH --final`, move surviving files to root homes with retargeted citations, and delete the package folder per `.agents/skills/orkestrel-debrief/references/retention.md`.
