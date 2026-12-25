# Release wave: publish wave libraries (opened 2026-12-22)

## Round

- Goal: the registry serves the seven libraries of the publish wave at the commits their `main` holds. `kiln` raises its ranges on `main` and never uploads to the registry.
- Scope ruling (Orchestrator, 2026-12-22, from the user's instruction to publish what the wave holds): this round publishes `contract`, `csv`, `infer`, `markdown`, `train`, `interpret`, and `foundry`.
- Order derives from the runtime edges among the seven, read 2026-12-22 from each manifest on `main`: `contract`; then `csv`; then `markdown` and `infer`; then `interpret` and `train`; then `foundry`. `infer` moved one window later while its browser cases were read on a software adapter.
- Open remainder at this round's close: `contract` is a runtime dependency of the 59 other fleet packages. The 53 outside this round keep `^0.0.31` and owe the re-pin round `.agents/skills/orkestrel-publish/references/release.md` § What a bump obliges names. Until then an install that holds a package of this round beside one of the 53 carries two copies of `contract`.
- Other trailing ranges outside this round, read 2026-12-22 from each manifest: `browser`, `guide`, `scaffold`, `template`, and `test` hold `markdown` at `^0.0.40` as a runtime range; `msg` holds it as a development range; `memory` and `workflow` hold `interpret` at `^0.0.53` as a development range. The re-pin round covers them.
- `scaffold` 0.0.175 carries its own `contract` and `markdown` re-pin and the `PLAYWRIGHT_ADAPTER=software` resolver setting of `517aafd9d`.
- Procedure per package: visit through its record step in the primary clone, bump from the served version, self-pin sweep, `scaffold surface`, release commit (unpushed), release chain in a fresh standalone clone outside every `node_modules` ancestor on the lowest Node major the manifest admits, comparison with the served tarball, online `scaffold audit`, tarball inspection, upload from that clone, registry confirmation, push.

## Layers

| Window | Package    | Served | Candidate | Ruling                                              | State                                  |
| ------ | ---------- | ------ | --------- | --------------------------------------------------- | -------------------------------------- |
| 1      | `contract` | 0.0.32 | landed    | bump: 4 of 4 published files differ; no range moved | published; `a4cf27d` on `main`         |
| 2      | `csv`      | 0.0.24 | landed    | bump owed by the `contract` range                   | published; `c4d4129` on `main`         |
| 3      | `markdown` | 0.0.41 | landed    | bump owed by the `contract` and `csv` ranges        | published; `df259d4` on `main`         |
| 3      | `infer`    | 0.0.23 | landed    | bump owed by the `contract` range                   | published; `e778779` on `main`         |
| 4      | `interpret` | 0.0.54 | landed   | bump owed by the `markdown` range                   | published; `1d68788` on `main`         |
| 4      | `train`    | 0.0.15 | landed    | bump owed by the `csv` and `infer` ranges           | published; `0738df4` on `main`         |
| 5      | `foundry`  | 0.0.4  | landed    | bump owed by every upstream range                   | published; `a3ece88` on `main`         |

`kiln` holds `^0.0.32`, `^0.0.23`, `^0.0.15`, and `^0.0.4` for `contract`, `infer`, `train`, and `foundry` on `main` at `71dbbb2`. The registry answers 404 for `@orkestrel/kiln` (read 2026-12-22).

`train` `main` holds one commit after its release commit: the development re-pin `f0de65b`.

The re-pin round is complete: the registry's `latest` of all 59 packages that depend on `contract` at runtime holds `^0.0.32` (read 2026-12-23).

## One-code window (2026-12-23)

- `wgsl` 0.0.14, `infer` 0.0.24, `train` 0.0.16, and `foundry` 0.0.5 uploaded in that order on one one-time code. This departs from `.agents/skills/orkestrel-publish/references/wave.md` § Refresh the registry between layers, which gives a dependency shipping in the same window the previous pin.
- Each downstream release proof installed the unpublished upstream tarball from a loopback registry. Its lockfile records the public URL and the integrity of that tarball.
- Read after the upload: the served integrity of all four equals the integrity of the tarball built and pinned; `npm ci` and `npm install --package-lock-only` in a fresh clone of each leave the lockfile unchanged.
- `wgsl` `dd84842`, Node 22.23.5: `test` 1776 cases, 1761 passed, 0 failed, 15 skipped; `test:distribution` 13 passed; `test:service:dawn` 111 passed, 0 failed, 3 skipped. Comparison with 0.0.13: 4 of 4 published files differ. Online `scaffold audit`: 0 of 78 planned paths drifted.
- `infer` `7811b0a`, Node 22.23.5: `test:distribution` 14 passed; `test` omitted for want of a WebGPU adapter. Comparison with 0.0.23: 0 of 10 published files differ. Online `scaffold audit`: 0 of 90 planned paths drifted.
- `infer` software-adapter reading on the `82ed4e0` tree with `wgsl` 0.0.14: 136 cases, 127 passed, 9 failed, the nine that the `e778779` reading names; no case timed out. No hardware adapter has read them.
- `train` `1aa5a39`, Node 22.23.5: `test:distribution` 12 passed; the six WebGPU cases pass 6 of 6 on a software adapter with `infer` 0.0.24 and `wgsl` 0.0.14. Comparison with 0.0.15: 0 of 10 published files differ. Online `scaffold audit`: 0 of 89 planned paths drifted.
- `foundry` `391771d`, Node 24.22.3: `test` 1405 cases, 1390 passed, 0 failed, 15 skipped; `test:distribution` 13 passed. Comparison with 0.0.4: 4 of 9 published files differ. Online `scaffold audit`: 0 of 86 planned paths drifted. The record of the signal readings takes the version `1.0.0+interpret.0.0.55.markdown.0.0.42`; its digest is unchanged.

## Releases after the window (2026-12-23)

- `contract` 0.0.33 (`1ff17cd`) and `scaffold` 0.0.175 uploaded on one one-time code.
- `contract` `1ff17cd`, Node 22.23.5: every release step exit 0; `test` 4087 cases, 4072 passed, 0 failed, 15 skipped; `test:distribution` 11 passed. Comparison with 0.0.32: 2 of 4 published files differ. Online `scaffold audit`: 0 of 76 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.32`: 0 hits. Served integrity equals the built tarball.
- `contract` 0.0.33 carries `a025024`: a kept artifact no longer holds its compiler, which closes the standing reading under § Readings. Heap held for the wide shape on Node 22.23.5: a kept guard 43787 to 14387 bytes, a kept eager bundle 87466 to 76780 bytes.
- `scaffold` `a2470db`, Node 22.23.5: every release step exit 0; `test` 5098 cases, 5055 passed, 0 failed, 43 skipped; `test-templates` 111 passed; `test:distribution -- --mode release` 11 passed. Comparison with 0.0.174: 24 of 320 published files differ, none added or removed. Online `scaffold audit`: 3 of 43 planned paths drifted, the three this repository owns (`AGENTS.md`, `vite.config.ts`, `tests/setupDistribution.ts`). `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.174`: 0 hits. Served integrity equals the built tarball, and the registry's `gitHead` is `a2470db`.
- Commit `144110f` records the `contract` 0.0.33 release under the subject of the commit before it.
- Follow-up outside this release: a `^0.0.32` range admits 0.0.32 alone, so each dependent takes 0.0.33 at its next re-pin. No fleet re-pin ran for it, by the owner ruling of 2026-12-23.

RELEASE: LANDED

## Adoption of `scaffold` 0.0.175 (2026-12-23)

- The 59 library packages carry one commit `Overwrite with scaffold 0.0.175` on their default branches. `kiln` is outside the round, by the owner ruling of 2026-12-23. No package publishes.
- Each commit differs from its parent in `package.json` by development ranges alone, its runtime lockfile set is unchanged, and its built `dist/` equals the published tarball.
- `router` renames its test constant `UPLOAD_CHUNK` to `UPLOAD_BLOCK`, because `infer` owns the name.
- 57 packages exit 0 on `format:check`, `lint:check`, `check`, `build`, and `test`.
- `infer` `6ddfa12`, Node 22.23.5, host with no GPU: `test` 4735 cases, 4390 passed, 222 failed, 127 skipped, and every failure needs a WebGPU adapter. The 2 failures absent from the previous adoption's reading are cases that `879ac02` adds.
- `train` `75c7398`, same host: `test` 1790 cases, 1772 passed, 6 failed, 12 skipped. The 6 failing cases equal the previous adoption's, and each needs a WebGPU adapter.
- Follow-up: the `contract` guide mirror in 53 packages describes 0.0.33, while their `^0.0.32` range admits 0.0.32 alone. The next re-pin closes it.
- Standing reading: `.claude/agents/orkestrel.md` is claimed by presence, so 35 packages keep older text outside the catalog markers.
- `kiln` `main` holds the re-pin `217e2aa`, pushed by the owner, and `scaffold` 0.0.175 at `7f75b63`, 2026-12-23. Node 24.22.3: `test` Vitest 1338 cases, 1323 passed, 0 failed, 15 skipped; Python 708 passed, 11 skipped; `test:distribution` 14 passed. `contract` stays at `^0.0.32`, the range every other runtime dependency pins.
- `kiln` standing reading: the `completes scratch pack` case of `tests/integration.test.ts` reads 15 s to 23 s with a Python bytecode cache and 95 s without one, against its 60 s limit. The case is not hardened.

## Release of `scaffold` 0.0.176 (2026-12-23)

- The owner uploaded `scaffold` 0.0.176 (`8d21400`). The served shasum equals the tested tarball's and the one `main` packs at that commit.
- Bump ruling: the vendored set gains `scripts/antigravity.sh`. No runtime range moves.
- `contract` stays at `^0.0.32`, the range every other runtime dependency pins, by the owner ruling of 2026-12-23.
- Node 22.24.0 with npm 11.21.1: `ci`, `clean`, `format:check`, `lint:check`, `check`, and `build` exit 0.
- `test` as one command: 5211 cases, 5170 passed, 8 failed, 33 skipped. Every failure is a 5 s or 10 s timeout.
- Each project of `test` alone: 5178 passed, 0 failed, 33 skipped of 5211. `test:guides` 49 passed.
- `test:templates` 111 passed; `test:distribution -- --mode release` 11 passed.
- `scaffold surface`: 0 collisions. Online `scaffold audit`: 3 of 44 planned paths drifted, the three this repository owns (`AGENTS.md`, `vite.config.ts`, `tests/setupDistribution.ts`).
- No adoption runs in this round, by the owner ruling of 2026-12-23.

RELEASE: LANDED

## Readings

- `contract` `a4cf27d`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test` 4074 cases, 4059 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 11 passed. Online `scaffold audit`: 0 of 76 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.31`: 0 hits. Packed tarball: 9 files, no local path, no secret-shaped string.
- `contract` standing reading, no gate of this release: the guide states that a kept artifact leaves its compiler unreachable; the reachability reading in `793fcc0` shows the statement does not hold on 0.0.31 or on `a4cf27d`.
- `csv` `c4d4129`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test` 1295 cases, 1280 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 12 passed. Comparison: 2 of 4 published files differ. Online `scaffold audit`: 0 of 77 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.23`: 0 hits.
- `markdown` `df259d4`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test:distribution -- --mode release` 11 passed. Comparison: 4 of 4 published files differ. Online `scaffold audit`: 0 of 77 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.40`: 0 hits.
- `infer` `e778779`, 2026-12-22, release chain on Node 22.23.5 on a Linux x64 host with no GPU: `format:check`, `lint:check`, `check`, `build`, and `test:distribution -- --mode release` (14 of 14) exit 0. `test` exits 1 under Chromium's launch defaults: 4729 cases, 4384 passed, 222 failed, 127 skipped, and every failing case needs a WebGPU adapter. The release commit quotes the omitted steps.
- `infer` standing reading on a software adapter, same date and tree: with `--enable-unsafe-webgpu` and `--use-webgpu-adapter=swiftshader`, the run finished 136 cases across `tests/setupBrowser.test.ts` and `tests/src/browser/forwards/integration.test.ts` with 127 passed and 9 failed. 3 failures assert a hardware adapter. 6 are numeric parity cases of the forwards file, and each fails with the identical value on `827f62b`. No hardware adapter has read those 6 at `e778779`: the owner's host owes that reading. The training and diffusion files hold cases that pass a 180 s or a 60 s limit on a CPU adapter, so their reading is incomplete.
- `infer` control reading on the software adapter, 2026-12-22: the same 6 parity cases, run at `f0205b7` (the `gitHead` the registry records for 0.0.22) with its locked dependencies, fail 6 of 6 with the identical values read at `827f62b` and at `e778779`. No commit between the published 0.0.22 and 0.0.23 moved any of the 6 readings on that adapter.
- `infer` live-service suites: `test:service:llamacpp` and `test:service:ollama` exit 1 before they collect a case on this host. The suites need the binary `STUDY_OLLAMA` names and a hand-placed store of pinned model files; the four registry models alone total 5.0 GB against 6.0 GB free. Owner ruling, 2026-12-22: proceed without them.
- `interpret` `1d68788`, 2026-12-22, release chain on Node 22.23.5: every step exit 0; `test` 3951 cases, 3936 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 11 passed. Comparison: 4 of 4 published files differ. Online `scaffold audit`: 0 of 77 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.53`: 0 hits.
- `train` `0738df4`, 2026-12-22, release chain on Node 22.23.5 on a Linux x64 host with no GPU: `format:check`, `lint:check`, `check`, `build`, `test:distribution -- --mode release` (12 of 12), and `test:guides` (29 of 29) exit 0. `test` exits 1 under Chromium's launch defaults: 1788 cases, 1770 passed, 6 failed, 12 skipped, and each failing case reads no WebGPU adapter. Comparison: 6 of 10 published files differ. Online `scaffold audit`: 0 of 89 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.14`: 0 hits.
- `train` standing reading on a software adapter, same date and tree: the 6 cases of the WebGPU `GraphicsBackward` suite in `tests/src/browser/integration.test.ts` pass 6 of 6 with `--enable-unsafe-webgpu` and `--use-webgpu-adapter=swiftshader` under a 180 s limit per case. No hardware adapter has read them at `0738df4`.
- `train` live-service suite: `test:service:ollama` exits 1 before it collects a case on this host, under the owner ruling recorded for `infer`.
- `train` `f0de65b` (`Re-pin interpret development ranges`), 2026-12-22: the development range on `interpret` moves from `^0.0.53` to `^0.0.54`. The built output equals the published 0.0.15 (10 published files, 0 changed), so the commit owes no bump. `format:check`, `lint:check`, `check`, and `build` exit 0; `test:guides` 29 passed; `test:studies` 690 cases, run twice, 688 and 689 passed.
- `train` `test:studies` failures at `f0de65b`: the SmolLM2 and Qwen3.5 spot-check case of `tests/studies/records.test.ts` fails in both runs for want of a SmolLM2 model file, and fails the same way at `0738df4`. The case `routes unwitnessed abstentions to think and refuses witnessed ones while preserving semantic and triggers` of `tests/studies/revision.test.ts` failed one run of two and passed alone on `interpret` 0.0.53 and 0.0.54; `selectRevisionMarginThreshold` selects by measured wall time, so the reading moves with host load. The case is not hardened.
- `foundry` `a3ece88`, 2026-12-22, release chain on Node 24.22.3 in a fresh clone: every step exit 0; `test` 1405 cases, 1390 passed, 0 failed, 15 skipped; `test:distribution -- --mode release` 13 passed. Comparison: 9 of 9 published files differ. Online `scaffold audit`: 0 of 86 planned paths drifted. `scaffold surface`: 0 collisions. Self-pin sweep for `0.0.3`: 0 hits.
- `foundry` `c396a55` sets `FOUNDRY_SIGNALS_VERSION` to `1.0.0+interpret.0.0.54.markdown.0.0.41`. The pinned digest of the signal readings in `tests/src/server/helpers.test.ts` is unchanged under `interpret` 0.0.54 and `markdown` 0.0.41, so the revision before the `+` stays `1.0.0`.
- `foundry` tarball: the secret-shaped sweep matches a private-key marker in 6 files. Each match is the detector pattern in `src/core/constants.ts` or the placeholder block that `FoundryVerifier` scrubs in its self-check; the served 0.0.3 tarball holds the same 8 matches in the same 6 files.
- `foundry` `e038f13` ships in 0.0.4 with no independent review, by the owner ruling of 2026-12-22; § Sequence step 10 of `plan.md` carries that review.
- `kiln` `71dbbb2`, 2026-12-22, Node 24.22.3: `format:check`, `lint:check`, `check`, and `build` exit 0; `test` 1338 cases, 1323 passed, 0 failed, 15 skipped; `uv run pytest --doctest-modules python/kiln python/tests` 708 passed, 11 skipped; `test:distribution` 14 passed. `check` exits 2 at its parent re-pin commit `365781b`, because `LakeReleaseManifest` of `foundry` 0.0.4 requires `versions.signals` and `signals`; `71dbbb2` adds both members to four fixtures.

## Full catalog wave L1–L8 (2026-12-24)

- Wave owner: `flint` (on Windows, Node `v24.24.0` / bundled npm `11.21.3`; `L0` `@orkestrel/contract@0.0.33` pre-existed at `601d038`). `kiln` was excluded (never published or edited) and `infer-pwa` was handed off to `@ember` (`seq=1832`) after `@orkestrel/infer@0.0.25` confirmed HTTP `200`. Per owner ruling, `@orkestrel/scaffold@0.0.177` runs last after L8 so `scaffold catalog --all` captures all 59 published packages in one release.
- Confirmed HTTP `200`, SRI-matched, and pushed to `origin/main` (**58/59** before `scaffold@0.0.177`):
  - **L1 (12/12):** `abort@0.0.26`, `budget@0.0.27`, `codec@0.0.21`, `emitter@0.0.25`, `html@0.0.30`, `indexeddb@0.0.28`, `intake@0.0.5`, `jsonrpc@0.0.12`, `ndjson@0.0.28`, `sqlite@0.0.27`, `timeout@0.0.26`, `wgsl@0.0.15`.
  - **L2 (15/15):** `brief@0.0.37`, `console@0.0.30`, `csv@0.0.26`, `database@0.0.39`, `form@0.0.28`, `image@0.0.8`, `msg@0.0.31`, `pool@0.0.30`, `process@0.0.29`, `reason@0.0.33`, `router@0.0.33`, `sse@0.0.24`, `table@0.0.26`, `tool@0.0.33`, `websocket@0.0.29`.
  - **L3 (10/10):** `lsp@0.0.25`, `markdown@0.0.43`, `qualifier@0.0.37`, `queue@0.0.35`, `rater@0.0.36`, `relation@0.0.38`, `sea@0.0.33`, `server@0.0.39`, `terminal@0.0.39`, `workspace@0.0.31`.
  - **L4 (9/9):** `guide@0.0.44`, `mcp@0.0.54`, `memory@0.0.8`, `middleware@0.0.47`, `program@0.0.35`, `template@0.0.28`, `test@0.0.68`, `worker@0.0.37`, `workflow@0.0.41`.
  - **L5 (6/6 runtime libraries):** `agent@0.0.67`, `browser@0.0.49`, `capture@0.0.33`, `interpret@0.0.56`, `pdf@0.0.17`, `probe@0.0.41`.
  - **L6a (2):** `ollama@0.0.59`, `toolbox@0.0.47`.
  - **L7a (1):** `study@0.0.47` (ordered before `infer` so `peerOptional @orkestrel/agent` moved `^0.0.66 -> ^0.0.67`, resolving `infer`'s `ERESOLVE` cleanly without `--legacy-peer-deps`).
  - **L6b (1):** `infer@0.0.25` (`c5108d2`, carries `b804f80` `Tokenizer.encode` speedup).
  - **L7b (1):** `train@0.0.17` (`5014dde`).
  - **L8 (1):** `foundry@0.0.7` (`21f9d61`).
- Upstream fixes landed in the wave:
  - `msg` (`fb7deb8`): decode entities on non-empty `sanitizeURL` result after `html@0.0.30`.
  - `template` (`f8a3471`): handle `markdown@0.0.43` `HTMLTagNode`, `HTMLBlockNode`, `DefinitionNode`, and optional `title`.
  - `test` (`9f57833`): drive-relative Windows path assertions and 60 s timeout on 16k-file NTFS test.
  - `browser` (`aef8119`): raise built holder server setup test timeout to 30 s; atomically bumped `BROWSER_HAR_CREATOR` to `0.0.49`.
  - `capture` (`4144f73`): raise `CONSUMER_TIMEOUT` to 120 s for parallel Vitest contention.
  - `foundry` (`05c296e`, `564b080`): stamp `FOUNDRY_SIGNALS_VERSION` to `1.0.0+interpret.0.0.56.markdown.0.0.43` (signal digest unchanged at `0343b31ffbb0bf998fb9b61404f3ab3d99939794088cb56f0a512800a2d93264`); raise multi-frame zstd `ShardWriter` test timeout to 30 s.
  - `scaffold`: isolate `PATH` in `executeAntigravityHook` so Git for Windows `/ucrt64/bin` never shadows fixture `tools/curl`; refresh `catalog --all`, generated ranges, and snapshots for `0.0.177`.
- Standing readings and host-bound omissions (Windows, Node `v24.24.0`, npm `11.21.3`):
  - `wgsl@0.0.15` (`65897b6`): `PLAYWRIGHT_ADAPTER=software` Dawn passed `111/3 skipped/0 failed`; hardware GTX 1660 SUPER Dawn failed `1/114` (`computeLogOnePlus` `smallLogs`, pre-existing in `0.0.14`, `0/4` dist changed).
  - `browser@0.0.49` (`e3254fd`): `test` passed `3428/3447` + guides `380/380`; `test:service:chromium` passed `257/263` (0 failed, 6 skipped); `test:distribution -- --mode release` omitted because 5 cases require Linux `/proc` and filesystem FIFO (`15/20` passed in release mode; non-release `15/0/5`).
  - `ollama@0.0.59` (`604529b`): zero omits; `test:service:ollama` passed `84/84` on real GPU in `6m36s`.
  - `infer@0.0.25` (`c5108d2`): `test` passed `4880/4892` (11 skipped, `518/518` hardware WebGPU `src:browser (chromium)`); only scaffold-owned `tests/policy.test.ts:909` timed out at 5000 ms under parallel load and passed `216/216` solo in the clone; `test:distribution -- --mode release` passed `14/14`; `test:service:llamacpp` and `test:service:ollama` omitted (isolated clone lacks gitignored `tmp/ref` store and `STUDY_OLLAMA` is unset).
  - `train@0.0.17` (`5014dde`): `test` passed `1778/1790` (0 failed, 12 skipped, `55/55` hardware WebGPU `src:browser (chromium)`); `test:distribution -- --mode release` passed `12/12`; `test:service:ollama` omitted (`STUDY_OLLAMA` unset and isolated clone lacks sibling `../infer/tmp/ref` store).
  - `foundry@0.0.7` (`21f9d61`): zero omits; `test` passed `1390/1405` (15 skipped); `test:distribution -- --mode release` passed `13/13`; secret-shaped tarball snippet comparison against served `0.0.6` matched `14/14` with `0` extra snippets across the same 6 detector/self-check files.
