# Release wave: publish wave libraries (opened 2026-12-22)

## Round

- Goal: the registry serves the seven libraries of the publish wave at the commits their `main` holds. `kiln` raises its ranges on `main` and never uploads to the registry.
- Scope ruling (Orchestrator, 2026-12-22, from the user's instruction to publish what the wave holds): this round publishes `contract`, `csv`, `infer`, `markdown`, `train`, `interpret`, and `foundry`.
- Order derives from the runtime edges among the seven, read 2026-12-22 from each manifest on `main`: `contract`; then `csv` and `infer`; then `markdown` and `train`; then `interpret`; then `foundry`.
- Open remainder at this round's close: `contract` is a runtime dependency of the 59 other fleet packages. The 53 outside this round keep `^0.0.31` and owe the re-pin round `.agents/skills/orkestrel-publish/references/release.md` § What a bump obliges names. Until then an install that holds a package of this round beside one of the 53 carries two copies of `contract`.
- Procedure per package: visit through its record step in the primary clone, bump from the served version, self-pin sweep, `scaffold surface`, release commit (unpushed), release chain in a fresh standalone clone outside every `node_modules` ancestor on the lowest Node major the manifest admits, comparison with the served tarball, online `scaffold audit`, tarball inspection, upload from that clone, registry confirmation, push.

## Layers

| Window | Package    | Served | Candidate | Ruling                                              | State                                  |
| ------ | ---------- | ------ | --------- | --------------------------------------------------- | -------------------------------------- |
| 1      | `contract` | 0.0.31 | 0.0.32    | bump: 4 of 4 published files differ; no range moved | release commit `a4cf27d`, upload owed  |
| 2      | `csv`      | 0.0.23 | 0.0.24    | bump owed by the `contract` range                   | waits for `contract@0.0.32`            |
| 2      | `infer`    | 0.0.22 | 0.0.23    | bump owed by the `contract` range                   | waits for `contract@0.0.32`            |
| 3      | `markdown` | 0.0.40 | 0.0.41    | bump owed by the `contract` and `csv` ranges        | waits for `csv@0.0.24`                 |
| 3      | `train`    | 0.0.14 | 0.0.15    | bump owed by the `csv` and `infer` ranges           | waits for `csv@0.0.24`, `infer@0.0.23` |
| 4      | `interpret` | 0.0.53 | 0.0.54   | bump owed by the `markdown` range                   | waits for `markdown@0.0.41`            |
| 5      | `foundry`  | 0.0.3  | 0.0.4     | bump owed by every upstream range                   | waits for `interpret@0.0.54`           |

## Readings

- `contract` `a4cf27d`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test` 4074 cases, 4059 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 11 passed. Online `scaffold audit`: 0 of 76 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.31`: 0 hits. Packed tarball: 9 files, no local path, no secret-shaped string.
- `contract` standing reading, no gate of this release: the guide states that a kept artifact leaves its compiler unreachable; the reachability reading in `793fcc0` shows the statement does not hold on 0.0.31 or on `a4cf27d`.
- `foundry` candidate parent `e038f13` holds no independent review; § Sequence step 10 of `plan.md` carries that review.
