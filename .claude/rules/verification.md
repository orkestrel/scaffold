---
paths:
  - 'tests/**'
---

# Verification, probes, browser journeys, and expensive proofs

Govern throwaway probes, benchmarks, host-bounded measures, real-browser and journey proofs, live-service tests, expensive `T4` proofs, and Vitest runner configuration. See `.claude/rules/tests.md` for test contracts, titles, shared setup helpers, and the project matrix.

## Probes

A probe is a throwaway instrument settling one question; it is not a test and never ships.

- Route every question before writing a probe: TypeScript claims with a project, case, and breaking control go to the `probe` MCP `prove` tool per `.claude/rules/quality.md` § Instruments.
- Write a probe when no falsifiable TypeScript claim exists yet, the subject sits outside workspace TypeScript projects, or the proof requires process trees, sockets, installed tarballs, built CLIs, or live services.
- Promote any multi-axis decision space or implicit state machine uncovered by a probe into `tests/fixtures/matrices/<scope>.md` per `.agents/skills/orkestrel-matrix/SKILL.md`.
- Promote any suspension-point race or multi-actor interleaving uncovered by a probe into `tests/fixtures/tla/<scope>.tla.ts` per `.agents/skills/orkestrel-tla/SKILL.md`.
- Put a **type probe** beside its target in source so scoped `tsc` reads it; delete it before returning (leaked probes fail `policy` placement rules).
- Put a **runtime probe** under git-ignored `tmp/probes/` and run it through the `probe` Vitest project.
- Compose the `probe` Vitest project (`tmp/probes/**/*.test.ts`) inline in root `vite.config.ts` (never as a path string, which breaks `probe` MCP arming).
- Put a **bench** in `*.bench.ts` under `tests/` or `tmp/probes/` and run `test:bench` (excluded from `*.test.ts` and every gate); read `import.meta.env.MODE` with `--mode benchmark`.
- `test:bench` runs Node `*.bench.ts` plus `bench:browser` over browser-hosted faces (`src:browser`, `app:browser`, `src:vue`, `app:vue`, sheet faces, themes) when present; keep `probe` and `test:bench` outside every gate.
- In Vitest 5 benches, use a regular `test` or `it` callback with the `bench` fixture: `await bench(name, options, fn).run()` or `await bench.compare(...)`, passing options before the function.
- Run a cheap probe before arguing about unverified behavior (return values, resolved config, reachability).
- Size bench fixtures, declare thresholds, and evaluate results per `.claude/rules/quality.md` § Performance; never commit baseline output.
- Keep a settled implementation-choice bench in the mirrored suite while that choice stands; promote deterministic relationships as normal tests and delete the bench file.
- Prove every probe can fail by pairing it with an out-of-population negative control.
- Promote probes that settle claims into mirrored tests over real source and delete every other probe; never commit a probe.
- Load a browser probe as a Vite-served `.ts` module under `tmp/probes/`; never `import()` a bare specifier inside `page.evaluate`, and import the leaf module when a barrel re-exports Node-only code.

## Bench, study, and capture measures

- Run every test, bench, study, journey, and capture command through `.agents/skills/orkestrel-parallel/scripts/lane.ts`, recording duration, wait, and peak host metrics.
- `lane.ts` keeps studies, journeys, captures, live-service, distribution, whole browser or styles faces, and benches permanently heavy.
- When root Vite mounts `createProgressPlugin` (`@orkestrel/test/server`), `lane.ts` sets `ORKESTREL_PROGRESS_FILE` under `tmp/runs/` and `ProgressReporter` tees NDJSON progress there.
- Run every speed-bar timing as a `--solo` lane ticket per `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host and report spread and host load per `.claude/rules/quality.md` § Performance.
- Seal study conditions, size strata, and commit inputs and generator scripts per `.claude/rules/quality.md` § Instruments; stop sealed-reading units per `.agents/skills/orkestrel-dispatch/SKILL.md` § Write the brief.
- Measure capture portfolio staleness and journey gates per the `orkestrel-journey` skill.

## Browser tests

Use the real browser as the system under test.

- Never replace DOM events, storage, observers, viewports, layout methods, pointer, or drag APIs unless the browser genuinely lacks them; prefer real nodes, styles, and short timers without replacing the host clock.
- Never load `@vitest/browser-playwright` types in files compiled by browser or Vue scopes; read `cdp()` as `unknown` and narrow `send` and replies with guards.
- Run browser layout, geometry, and visibility proofs with the tester frame unscaled at the declared viewport.
- When moving the real pointer through CDP, reset it to `(-1, -1)` in the case's `finally` block.
- Centralize event factories (`createPointerEvent`, `createDragEvent`, `typeInput`, `fireTransitionEnd`) and DOM builders (`createButtonElement`, `createDropdownElements`, `createModalElement`) in `tests/setupBrowser.ts`.
- Assert DOM state, emitted events, callback records, focus, classes, attributes, and public API state; never assert private state, internal timers, or scheduler internals.

### Journey tests

Drive the application strictly as a person does, through what is visible and reachable.

- Register `journey:<variant>` in `configs/app/vite.journey.config.ts` with `buildCaptureWrapper` (`@orkestrel/capture/server`) and `appJourney(variant, mode?, override?)` (`mergeOverride` last), excluding it from its app project.
- Resolve interactive targets by rendered ARIA role and accessible name; never reach into component instances, stores, transports, copied credentials, or test-only hooks (an unperformable step is an interface finding).
- Assert rendered `innerText` as a person reads it (for example, `TRACE` under `text-uppercase`); entity state reads can corroborate perception assertions but never replace them.
- Assert interface refusals through the resolver's exact failure voice, distinguishing absent controls from present unreachable controls.
- Keep transport and persistence proofs in their own declared block outside journeys; assert async facts by convergence polling whose predicate transitions false-to-true after the action.
- Commit values through human acts (`pressKeys('{Enter}')`, Tab away, or clicking a named button); screens committing on timers or hidden work are screen findings.
- Type only human inputs (non-human inputs belong to parser and transport suites); type keystroke-by-keystroke when keystrokes are the subject, or fill when pasting text.
- Perform every journey step unconditionally; never branch on control existence or `readRefusal`.
- Import journey verbs, readers, waits, and fixtures from `@orkestrel/test/browser` and host-independent waits and table types from `@orkestrel/test`; send all key sequences through `pressKeys`.
- Enter through the real root component mounted with a real store on a real landing route, and reach each screen's controls through forward Tab traversal in at least one journey.
- Assert the final state rather than transient paths; when a value replaces another, assert the arriving text present and the replaced text absent.
- Assert the announced control state beside every drive that sets it and on an unselected sibling; after confirmed destructive actions, assert through trusted input that focus landed on a visible, announced target.
- Assert page perception uses user vocabulary rather than raw engine, schema, or implementation terms.
- Report a bare accessible name matching more than one reachable element on a screen as a screen finding, scoping by role or region until fixed.

## Live-service tests

Live external services and models are the deliberate exception to fast hermetic defaults.

- Place each service's proofs under `tests/services/<service>/` (one lowercase word, such as `ollama`), registering `service:<service>` and `test:service:<service>` (never an aggregate `test:service` script).
- Warm and verify readiness in shared `tests/setupServices.ts`; place single-service setup in `tests/setup<Service>.ts` (capitalized, such as `tests/setupOllama.ts`), loaded after the shared module.
- Follow `.claude/rules/tests.md` § Test project matrix for gate placement (`prepublishOnly` when publishing; `test` when `private: true`).
- Hard-require readiness by throwing loudly; never silently skip or scatter service checks into unrelated unit tests.
- Tune each request to the smallest input, context, and output proving one behavior; prefer bounded semantic assertions over exact generated prose.

## Expensive proofs

A proof that spawns processes, packs, installs, or runs a real build is an expensive (`T4`) proof, not a unit test.

- Give each expensive proof its own Vitest project, setup, and timeout, isolated per `.claude/rules/tests.md` § Test project matrix (`distribution` and `service:<service>` are the fixed expensive projects).
- Run `distribution` before accepting any change altering shipped exports, declarations, or packed paths.
- Register `studies` when exact-case `tests/studies/**/*.test.ts` exists outside `node_modules` and `.git`, keeping `test:studies` outside every gate and chain.
- Place `@orkestrel/study` proofs in `tests/studies/` (`studies` project), separating developmental selection from untouched confirmation populations and withholding expected outputs and membership from runs.
- Keep `studies` short enough to run with study edits using seeded, replayed, or scripted runs; move full-schedule rehearsals to on-demand scripts outside chains per `.claude/rules/quality.md` § Performance.
- Record each sealed study result once before its cases and read it across cases; never re-record per case.
- Place slow non-study end-to-end proofs (such as a built CLI against a fixture workspace) in `tests/integration.test.ts` (cross-environment) or the environment's `integration.test.ts` with a suite `timeout`.
- In `distribution`, read `import.meta.env.MODE` and fail on an unreachable registry under `--mode release` (ordinary local runs can skip).
- Accept process, race, or lock proofs only under shipped suite load at a justified repeat count, checked against `.agents/orchestration.md` § Size gate and reported as passes over runs by `verifier`.
- Slowness decides budget and isolation inside the subject's project, not project identity; size shared-project timeouts from contended full runs rather than isolated runs.

## Runner configuration

Keep Vitest and provider configuration minimal.

- Prefer defaults until a measured problem proves them insufficient; centralize provider setup in one shared helper.
- Add browser, provider, teardown, timeout, parallelism, cache, or launch settings only for a verified need; avoid long browser flag lists and persistent contexts unless required.
- For slow teardown, inspect test cleanup, open handles, file parallelism, and context churn before adding launch flags.
- Remove exploratory settings after fixing the root cause; config comments state the active reason, never experiment history.
