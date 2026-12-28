---
paths:
  - 'tests/**'
---

# Testing rules

Govern test assertions, mirroring, titles, value tiers, absence proofs, shared `setup*.ts` helpers, and the Vitest project matrix. See `.claude/rules/verification.md` for probes, measures, journeys, live-service tests, and `T4` proofs; `.claude/rules/quality.md` § Instruments picks the instrument.

## Test contract

- Mirror source at `tests/{src,app}/[env]/[domain]/[module].test.ts` and skill scripts at `tests/agents/skills/<skill>/scripts/<name>.test.ts`.
- Exclude `configs/` (proved in `tests/config.test.ts`; add no `tests/configs/`) and `tests/studies/**` from mirroring.
- Resolve mirrored modules across `.ts`, `.tsx`, `.mts`, `.cts`, `.vue`, `.scss`, and `.css` (leading `_` for partials).
- Mirror root `tests/setup<Name>.ts` and `tests/setup<Name>.test.ts` bidirectionally (excluding vendored modules and `tests/setupDistribution.ts`); exporting setup modules need a sibling proof or import in `tests/setup.test.ts`.
- Match entrypoint names (`index.test.ts`, `main.test.ts`); update barrel export lists in `index.test.ts` in the same change and brief.
- Keep default suites deterministic, offline, and fast, using shortest real timers to separate asserted orderings on a loaded host.
- Assert every command's exit code (`result.status !== null && result.status > 0` for negative `tsc --noEmit` checks; TypeScript 7.1 exits `2` on diagnostics).
- Use deterministic synchronization gates (TCP, handle, or barrier) rather than file-count wall-clock slowdowns for deadline tests.
- Use real code, recorders, temp scratch, fixture servers, and inert stubs; never mock, fake, replace modules, or spy on project code.
- Allow scripted boundary stubs only to minimally implement a real interface or protocol; update them on dependency wire changes while preserving caller assertions.
- Bind fixture servers to `127.0.0.1` on `listen(0)`, never `::1` or fixed ports.
- Test observable behavior across happy, error, empty, boundary, `NaN`, `+0`/`-0`, cycle, and Map/Set order cases.
- Assert expected membership on discovered sets rather than bare totals; never assert an implementation against itself (compare against declarations, fixtures, or an independent mechanism and drive the real harness).
- Probe host-varying properties (case folding, separators, permissions, renames, error classes) at runtime on the running host.
- Assert runtime-chosen outputs (compression, timing, buffers) by required relationship, not one run's exact number; measure intervals with `performance.now()`, never `Date.now()`.
- Cite the inapplicable mechanism in conditional skips (never bare platform names); never commit `.only` or `.skip`; use `it.todo()` only for out-of-scope roadmap work.
- Create every written directory, ignore unowned git-ignored paths, wait on parsed complete content (never file existence), and restore modified browser globals.
- Pre-build proofs resolve no `dist/` path; built-entry proofs load resolved paths at runtime and refuse stale builds.
- Test every added generator shape before shipping; prove consumer migrations across defaulted branches and unchecked entries.
- Give sync-guard negative controls a bounded fixture that finishes with the guard removed and changes count; narrow claims with an input distinguishing false and true wordings.
- Verify repairs with a clean revert that reddens only the named defect test while keeping collection valid.
- Add no test files solely for `constants.ts`, barrels, error definitions, or `types.ts`.
- Follow the `.oxlintrc.json` `tests/**/*.test.ts` override (`policy/no-malformed-title`, `policy/no-branched-case`, `policy/no-collection-await`, `vitest/*` at `error`).

## Titles

`policy/no-malformed-title` (`configs/policy.ts`) enforces this grammar at `error` over `tests/**/*.test.ts`.

- Open `it`/`test` titles with a third-person present verb completing "SUBJECT TITLE", outcome first, condition after (`returns undefined when the key is absent`).
- Code spans naming a sub-subject and adverbs `again`, `also`, `always`, `never`, `only`, or `still` can precede the verb; refuse code-span-only titles.
- The rule checks `-s` endings outside `POLICY_VOICE_STOPWORDS`; hand-review plural nouns such as `errors`.
- Ban openers `should`, `POLICY_TITLE_CONDITIONS` (`when`, `if`, `with`, `after`, `given`), ids (`H1s`, `[T12]`), calls (`read(key)`), placeholders (`%s`, `$name`), and vague verbs (`does`, `handles`, `works`).
- Write literal or substitution-free template titles; use `.each`/`.for` with `%s` or `$name` for tables; register cases with `it` and suites with `describe` (never alias `it` outside `test*`/`*Test`).

## Value tiers

Rank cases by cheapest signal: case register, joined report, kept history, mutation sweep (`orkestrel-harden` Harden scripts; `orkestrel-falsify` Falsify scripts).

- Run `discovery.ts --cases` first (no test run); fix `title` rows per § Titles and settle `drift` rows before trusting counts.
- `orphan`: rename top-level `describe` for the tested export, or delete if testing no mirrored export; `unasserted`: add defect-failing assertions.
- `duplicate` (same module): run `mutate.ts --sweep` per file and delete any twin whose partner kills every mutant it kills; rule cross-module pairs by hand.
- `delay`: replace external waits with § Recorder, Delay, Condition, Scratch, Style primitives (**Condition**), or keep admitted absence windows and scheduled-time cases with a one-line comment.
- Join `vitest run --config vite.config.ts --project NAME --reporter=json --outputFile=FILE.json --includeTaskLocation` with `discovery.ts --projects NAME --cases --report FILE.json --bound MS` to flag `long` files.
- Track history with `keep.ts` and `discovery.ts --cases --history`; triage `mixed` rows against reverted edits and submodules, rerun alone, and fix unexplained defects.
- Demote `long` files only if never-failed across commits changing covered code, isolating per `.claude/rules/verification.md` § Expensive proofs under a gate.
- Treat `ran: 0` as no evidence, strengthen assertions on `survived` mutants, delete idle probes, and never rank on coverage alone.

## Absence proofs

- Wait on the writer-ending event (`exit`, spawn return) before asserting absence. On Windows Node 24, `fork` + `disconnect()` + `taskkill /T /F` omits `'close'`, so await `'exit'`/`exitCode` (`.unref()` gated poll timers).
- When no ending event exists, wait the shortest bounded window separating absence from late writes and state why in a one-line comment.

## Cross-cutting proofs

- Put `tests/setupBrowser.test.ts` and `tests/setupStyles.test.ts` in `setup:browser` and all other root `tests/setup*.test.ts` in Node `setup`, testing only exported test infrastructure.
- Put unvendored real-tree assertions in `tests/tree.test.ts` calling exported `tests/setup*.ts` helpers (tested over fixtures in `tests/setup*.test.ts`).
- Store implicit state machines and decision matrices in `tests/fixtures/matrices/<scope>.md` per `.agents/skills/orkestrel-matrix/SKILL.md`.
- Apply the skill-reference exception in `.agents/skills/orkestrel-matrix/SKILL.md` § Layout and grammar where an agent executes a matrix from a skill.
- Prove `scanMatrix`, `scanMatrixTransitions`, `scanMatrixUnlisted`, `scanMatrixIdle`, `scanMatrixCases`, and `scanMatrixSilent` in `tests/tree.test.ts` (runtime parity in `integration.test.ts`).
- Feed `scanMatrixUnlisted` and `scanMatrixTransitions` from owning `*/constants.ts` (or `tests/setup*.ts` for hot-path test-only matrices), pairing with `StateTransition`/`StateScenario` for sequential doors.
- Store async interleaving models flat at `tests/fixtures/tla/<scope>.tla.ts` (camelCase stem) per `.agents/skills/orkestrel-tla/SKILL.md`.
- Declare `TLA_CASES` and `TLA_DIRECTORY` (reusing `WORKSPACE_ROOT`) in `tests/setupServer.ts`.
- Prove `listTLASpecs`, `readTLASpec`, `scanTLACitations`, and `scanTLA` in `tests/tree.test.ts` (activate `blueprint.tree` if missing).
- Declare exact `"tla": "0.0.22"` in `devDependencies` when `tests/fixtures/tla/` exists; never declare `tla` in `dependencies` or `peerDependencies`, or for a package ruled `matrix-only`.
- Write specification state as `const state`; add no `.oxlintrc.json` override, `policy/no-let` exemption, or lint-disable directive for `tests/fixtures/tla/`.
- Run `guides` in Node without browser: verify documented names resolve and transcribe flagship fences to assert return values (render checks belong in `integration.test.ts`).
- Reserve `integration.test.ts` at any depth (exempt from mirroring) for public-API end-to-end composition (root = cross-environment; nested = single environment; no pack/install/distribution).
- Move mirror-flagged tests to their scoped path; widen mirror populations only for a missing mandated module kind, never for one file.

## Shared test infrastructure

Import `createRecorder`, `waitForDelay`, `waitForCondition`, `waitForEvent`, `waitForAbort`, and `retryUntil` from `@orkestrel/test`, and `createScratch` from `@orkestrel/test/server`. Check `guides/test.md` § Surface before declaring helpers in `tests/setup*.ts`; duplicating an installed export is a defect.

- Keep scaffold-owned helpers inside scaffold modules (`policy.md` § Host staging).
- In `tests/setupDistribution.ts`, import only `node:`, `@orkestrel/contract`, `vitest`, and `vite` (plus `playwright`, `@vitest/browser-playwright`, `../configs/browsers.js` in its browser variant).
- Extract and export reusable fixtures, recorders, waits, renderers, builders, and data tables in root setup files.
- Lint bans `describe`/`it`/`test`/`expect` in `setup*.ts`, and `policy/no-test-helper` bans local helper definitions in mirrored tests and setup proofs.
- `policy/no-nested-functions` also covers inline object-literal methods (including `[Symbol.asyncDispose]`); extract boundary collaborators to `tests/setup*.ts`.
- Use `async_hooks` with a backpressured `Duplex` for `.unref()` timer-leak proofs, and compare class instances with `#private` fields explicitly rather than trusting Vitest `toMatchObject` diffs.
- Name setup helpers `{verb}{Noun}`, never reimplement framework helpers, read live host objects inside functions (not at import), re-prove setup import edits without `dist/`, and copy owning proofs for platform fixtures.
- Allowed root setup modules (plus vendored `tests/setupPolicy.ts`; add no other setup or helper files under `tests/`):
  - `setup.ts` (host-independent; no `node:*`, DOM, `window`, Vue) and `setupServer.ts` (Node, `WORKSPACE_ROOT` loaders, cross-cutting Node helpers).
  - `setupBrowser.ts` (DOM/Vue/CSS; no `node:`) and `setupStyles.ts` (CSSOM per `styles.md`; no `node:`).
  - `setupServices.ts`/`setup<Service>.ts` (live readiness), `setupGlobal.ts` (`globalSetup`), and `setupIsolation.ts` (COOP/COEP; exports nothing, no proof owed).
  - `setupStudy.ts` (imported by study tests, never `setupFiles`) and `setupDistribution.ts` (scaffold-owned, imported directly, never `setupFiles`).
- Restrict `fixtures/` to data, standalone test entries, or required raw-runtime support beside entries; never import fixture helpers from test files.
- In `@orkestrel/scaffold`, never rename or remove an export, read member, or `./setupDistribution.js` specifier of `tests/setupDistribution.ts`; add beside frozen names.

### Recorder, Delay, Condition, Scratch, Style primitives

- **Recorder:** use `createRecorder` (`@orkestrel/test`) instead of framework spies.
- **Delay:** use `waitForDelay` (`@orkestrel/test`) only to yield, never to wait on another process.
- **Condition:** use `waitForCondition`, `waitForEvent`, `waitForAbort`, and `retryUntil` (`@orkestrel/test`) with a timeout `description`; ban local poll loops and deferreds (except transcribed guide fences).
- Inspect intermediate poll values on failure and propagate background-start rejections through the signal instead of empty `catch` blocks.
- **Scratch:** use `createScratch` (`@orkestrel/test/server`) and call `destroy`.
- **Style primitives:** browser/style setup expose `mount`, `render`, `build`, `readStyle`, `readToken`, `readRootToken`, `readPixels`, `parseCSSColor`, `matchesColor`, and `findStyleRule`.
- Use `findStyleRule` to prove cascade declarations and `readStyle()` to read resolved output.

## Test project matrix

| Project                               | Files                                           | Environment                 | Setup                                                       |
| ------------------------------------- | ----------------------------------------------- | --------------------------- | ----------------------------------------------------------- |
| `src:core`, `app:core`                | `tests/{src,app}/core/**`                       | Node                        | `setup.ts`                                                  |
| `src:browser`, `app:browser`          | `tests/{src,app}/browser/**`                    | Chromium                    | `setup.ts`, `setupBrowser.ts`, optional `setupIsolation.ts` |
| `src:vue`, `app:vue`                  | `tests/{src,app}/vue/**`                        | Chromium                    | `setup.ts`, `setupBrowser.ts`                               |
| `src:server`, `app:server`, `src:bin` | `tests/{src,app}/server/**`, `tests/src/bin/**` | Node                        | `setup.ts`, `setupServer.ts`                                |
| `src:styles`, `src:<name>`            | `tests/src/{styles,<name>}/**`                  | Chromium (`isolate: false`) | `setup.ts`, `setupBrowser.ts`, optional `setupStyles.ts`    |

| Project                  | Files                                     | Gate and scope                                                 |
| ------------------------ | ----------------------------------------- | -------------------------------------------------------------- |
| `policy`, `config`       | `tests/{policy,config}.test.ts`           | `test`: policy laws, `dist/` leaks; root config & `configs/`   |
| `setup`, `setup:browser` | `tests/setup*.test.ts`                    | `test`: Node root setup / `setupBrowser`, `setupStyles`        |
| `journey:<variant>`      | `tests/app/<app>/integration.test.ts`     | On demand (`test` if private): app journeys (`vue()` if Vue)   |
| `guides`, `skills`       | `tests/guides.test.ts`, `tests/agents/**` | `test`: doc parity & fences; skill scripts & `bindings.md`     |
| `conformance`, `tree`    | `tests/{conformance,tree}.test.ts`        | `test`: tool drift (own server); real-tree laws (no build/svc) |
| `integration`            | `tests/integration.test.ts`               | `test`: cross-env public-API composition (no pack/install/svc) |
| `distribution`           | `tests/distribution.test.ts`              | `prepublishOnly` (omitted if private): tarball install/exports |
| `service:<service>`      | `tests/services/<service>/**/*.test.ts`   | `prepublishOnly` (`test` if private): live external service    |
| `studies`                | `tests/studies/**/*.test.ts`              | `test:studies` on demand only: `@orkestrel/study` (`setup.ts`) |

- Compose `src:styles` and `src:<name>` through root `sheetProject` and run through `test:src:<face>` (builds face first).
- Give browser projects `optimizeDeps.include` of `@orkestrel/test`, `@orkestrel/test/browser`, declared `@orkestrel/contract`, declared `@orkestrel/*/browser` entries, and `vue` if rendering Vue; give Node projects none.
- Give browser projects `test.browser.commands` (`configs/commands.ts`) and `test.browser.screenshotDirectory` (root `screenshots` -> `tmp/captures/screenshots`), preserving both on spread.
- Register `setup` (non-browser `tests/setup*.test.ts` or `global`) and `setup:browser` (`setupBrowser`/`setupStyles` proofs) with matching `test:setup*` scripts in `test`.
- Attach `tests/setupGlobal.ts` as `globalSetup` only on `src:browser`, `setup:browser`, and `integration`.
- Attach `tests/setupIsolation.ts` with COOP `same-origin` and COEP `require-corp` `server.headers` to `src:browser` and `app:browser` (`app:vue`, journeys, and showcase inherit from `appBrowser`).
- Publishing workspaces run `test:app*` and `test:journey*` on demand outside release gates and run `distribution` then each `test:service:<service>` in `prepublishOnly`.
- `private: true` workspaces omit `prepublishOnly` and `distribution`, run `test:app`, `test:journey*`, and each `test:service:<service>` in `test`, and declare no aggregate `test:service`.
- Define cross-cutting projects only when present; load only required setup assets (`tailwindcss` only when declared); scope with `test:src*`, `test:app*`, and per-project `test:<project>` scripts.
- See `.claude/rules/verification.md` for `probe`, `bench`/`bench:browser`, `journey:<variant>`, and `studies` project registration.

## Untestable usually means missing seam

- Treat hard-coded globals (stream, clock, spawn, fetch) as missing injection seams; an injected minimal real collaborator is a sanctioned boundary stub, not a mock.
- Strip run-local identity from replayed wire recordings when peers treat it as an opaque label, mapping deterministic keys back at the caller.
- Add missing seams whenever sibling collaborators are injected; document irreducible gaps at the site; treat coverage strictly as branch discovery, never adequacy or a target.

## Discovery and adequacy audit

- Before accepting medium or large changes (`AGENTS.md` § Work loop), run `orkestrel-harden` reference Audit the tests themselves and rule cases per § Titles, § Value tiers, § Absence proofs, and `.claude/rules/verification.md`.
