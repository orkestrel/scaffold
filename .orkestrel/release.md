# Release wave: publish wave libraries (opened 2026-12-22)

## Round

- Goal: the registry serves the seven libraries of the publish wave at the commits their `main` holds. `kiln` raises its ranges on `main` and never uploads to the registry.
- Scope ruling (Orchestrator, 2026-12-22, from the user's instruction to publish what the wave holds): this round publishes `contract`, `csv`, `infer`, `markdown`, `train`, `interpret`, and `foundry`.
- Order derives from the runtime edges among the seven, read 2026-12-22 from each manifest on `main`: `contract`; then `csv`; then `markdown` and `infer`; then `interpret` and `train`; then `foundry`. `infer` moved one window later while its browser cases were read on a software adapter.
- Open remainder at this round's close: `contract` is a runtime dependency of the 59 other fleet packages. The 53 outside this round keep `^0.0.31` and owe the re-pin round `.agents/skills/orkestrel-publish/references/release.md` § What a bump obliges names. Until then an install that holds a package of this round beside one of the 53 carries two copies of `contract`.
- Procedure per package: visit through its record step in the primary clone, bump from the served version, self-pin sweep, `scaffold surface`, release commit (unpushed), release chain in a fresh standalone clone outside every `node_modules` ancestor on the lowest Node major the manifest admits, comparison with the served tarball, online `scaffold audit`, tarball inspection, upload from that clone, registry confirmation, push.

## Layers

| Window | Package    | Served | Candidate | Ruling                                              | State                                  |
| ------ | ---------- | ------ | --------- | --------------------------------------------------- | -------------------------------------- |
| 1      | `contract` | 0.0.32 | landed    | bump: 4 of 4 published files differ; no range moved | published; `a4cf27d` on `main`         |
| 2      | `csv`      | 0.0.24 | landed    | bump owed by the `contract` range                   | published; `c4d4129` on `main`         |
| 3      | `markdown` | 0.0.41 | landed    | bump owed by the `contract` and `csv` ranges        | published; `df259d4` on `main`         |
| 3      | `infer`    | 0.0.23 | landed    | bump owed by the `contract` range                   | published; `e778779` on `main`         |
| 4      | `interpret` | 0.0.53 | 0.0.54   | bump owed by the `markdown` range                   | release commit `1d68788`, upload owed  |
| 4      | `train`    | 0.0.14 | 0.0.15    | bump owed by the `csv` and `infer` ranges           | release commit `0738df4`, upload owed  |
| 5      | `foundry`  | 0.0.3  | 0.0.4     | bump owed by every upstream range                   | waits for `interpret@0.0.54`, `train@0.0.15` |

## Readings

- `contract` `a4cf27d`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test` 4074 cases, 4059 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 11 passed. Online `scaffold audit`: 0 of 76 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.31`: 0 hits. Packed tarball: 9 files, no local path, no secret-shaped string.
- `contract` standing reading, no gate of this release: the guide states that a kept artifact leaves its compiler unreachable; the reachability reading in `793fcc0` shows the statement does not hold on 0.0.31 or on `a4cf27d`.
- `csv` `c4d4129`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test` 1295 cases, 1280 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 12 passed. Comparison: 2 of 4 published files differ. Online `scaffold audit`: 0 of 77 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.23`: 0 hits.
- `markdown` `df259d4`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test:distribution -- --mode release` 11 passed. Comparison: 4 of 4 published files differ. Online `scaffold audit`: 0 of 77 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.40`: 0 hits.
- `infer` `e778779`, 2026-12-22, release chain on Node 22.23.5 on a Linux x64 host with no GPU: `format:check`, `lint:check`, `check`, `build`, and `test:distribution -- --mode release` (14 of 14) exit 0. `test` exits 1 under Chromium's launch defaults: 4729 cases, 4384 passed, 222 failed, 127 skipped, and every failing case needs a WebGPU adapter. The release commit quotes the omitted steps.
- `infer` standing reading on a software adapter, same date and tree: with `--enable-unsafe-webgpu` and `--use-webgpu-adapter=swiftshader`, the run finished 136 cases across `tests/setupBrowser.test.ts` and `tests/src/browser/forwards/integration.test.ts` with 127 passed and 9 failed. 3 failures assert a hardware adapter. 6 are numeric parity cases of the forwards file, and each fails with the identical value on `827f62b`. No hardware adapter has read those 6 at `e778779`: the owner's host owes that reading. The training and diffusion files hold cases that pass a 180 s or a 60 s limit on a CPU adapter, so their reading is incomplete.
- `infer` live-service suites: `test:service:llamacpp` and `test:service:ollama` exit 1 before they collect a case on this host. The suites need the binary `STUDY_OLLAMA` names and a hand-placed store of pinned model files; the four registry models alone total 5.0 GB against 6.0 GB free. Owner ruling, 2026-12-22: proceed without them.
- `interpret` `1d68788`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test` 3951 cases, 3936 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 11 passed. Comparison: 4 of 4 published files differ. Online `scaffold audit`: 0 of 77 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.53`: 0 hits.
- `train` `0738df4`, 2026-12-22, release chain on Node 22.23.5 on a Linux x64 host with no GPU: `format:check`, `lint:check`, `check`, `build`, `test:distribution -- --mode release` (12 of 12), and `test:guides` (29 of 29) exit 0. `test` exits 1 under Chromium's launch defaults: 1788 cases, 1770 passed, 6 failed, 12 skipped, and each failing case reads no WebGPU adapter. Comparison: 6 of 10 published files differ. Online `scaffold audit`: 0 of 89 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.14`: 0 hits.
- `train` standing reading on a software adapter, same date and tree: the 6 cases of the WebGPU `GraphicsBackward` suite in `tests/src/browser/integration.test.ts` pass 6 of 6 with `--enable-unsafe-webgpu` and `--use-webgpu-adapter=swiftshader` under a 180 s limit per case. No hardware adapter has read them at `0738df4`.
- `train` live-service suite: `test:service:ollama` exits 1 before it collects a case on this host, under the owner ruling recorded for `infer`.
- `foundry` candidate parent `e038f13` holds no independent review; § Sequence step 10 of `plan.md` carries that review.
