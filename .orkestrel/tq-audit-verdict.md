# Audit verdict — the check audit campaign, integrated at `ae3f21be9`

The campaign's `orkestrel-falsify` round, 2026-11-29. Delete this file when the round's fix round closes.

## Lanes

| Lane | Role and engine | Terminal line |
| --- | --- | --- |
| objective | `reviewer`, Claude Sonnet 5.5, objective lane; the Codex bench read dark (`bench.ts --codex`: `"live":false`) | `VERDICT: FAIL 1, 4, 6, 7` |
| subjective | `reviewer`, Claude Opus 5.5, subjective lane, told its engine wrote most of the subject | `VERDICT: FAIL 1, 2, 3, 4, 5, 6, 7` |
| wording | `planner`, Claude Fable 5.2, read-only wording pass on U8's text | `WORDING: 15 edits` |

The lanes read the commit's files and five readings the Orchestrator ran at `31d9da9b1`. Between `31d9da9b1` and `ae3f21be9` only Markdown and `tests/src/core/helpers.test.ts` changed, so the readings stand for the subject's scripts.

## Rulings

| Claim | Ruling | Evidence |
| --- | --- | --- |
| 1. Listing without a run | CONFIRMED | Vitest's static list (`vitest list --staticParse --json`, all projects) and the register's listed rows match by project, file, and full name. The only two differences are the two `srcToRoot` cases `0693a3845` added after the register ran, and those serve as the comparison's control. All 108 unlisted rows carry a reason, and none is in the list. |
| 2. The report join | CONFIRMED | Emptying the held-twice clause of the ambiguity rule fails exactly "reads a file the report holds twice as ambiguous while the register lists it under one project", and the restored run passes. Per-file sums over the `src:core` report put only `tests/src/core/compilers.test.ts` (62.9 s) past 3000 ms, matching the one `long` flag. |
| 3. Titles and flags | CONFIRMED | The `config` project passes 662 tests with 15 skipped; `npm run lint:check` exits 0. The adverb openers have one accepted case (`never`), carried as F10. |
| 4. The sweep | Claim overstated, no change | Both lanes break "never writes over that writer's bytes" on the read-then-write window. The script header and the falsify `SKILL.md` row state that window, and plan claim 4 promises no more. |
| 5. History | BROKEN on the stated limit | An edit reverted before the keep files the report under the key of the remaining changes, whenever the edit was made; the stated limit names only an edit made after the run started. Repair: F2. |
| 6. Rules match instruments | BROKEN | Repairs F1 to F8 and the 15 wording edits. |
| 7. The write law | BROKEN on the permission file | Prefix matching passes `git -C`, `git -c`, and `sed` flag clusters, and the bare `git reset`, `py`, and `py.exe` have no entry; the proof reads each forbidden command, not each deny entry. Repair: F9. |

## Fix round

One `opus` unit carries F1 to F10 and the wording edits, then a fresh re-audit of the repaired claims and a closure check.

## Deferred

- A run-start record in `keep.ts`, so a reverted edit cannot share a key with the run it changed. Trigger: a `mixed` row ruled to that limit on a fleet package. Owner: scaffold.
- A deny entry for every `git` global-option spelling and every `sed` flag cluster: a prefix match cannot express them without denying reads. Trigger: a recorded run of one of those spellings. Owner: scaffold.
