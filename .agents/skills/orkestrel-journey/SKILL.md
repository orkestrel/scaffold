---
name: orkestrel-journey
description: Prove a browser application the way a person uses it — real keystrokes, clicks, and Tab/Enter against only what is visible and reachable — through the journey layer @orkestrel/test/browser publishes, and generate the capture portfolio, the resolved-style matrix, and the statechart outcome from those same journeys. Use when accepting a UI build, proving an application end to end, deciding whether a screen is reachable by keyboard alone, proving what a screen refuses as well as what it does, proving the styles a browser actually resolved under each theme and viewport, driving a transition table through the interface and watching it run, auditing whether the interface speaks the user's vocabulary rather than the engine's, producing the screenshots a design review judges, routing a rendered question to an artifact a model can read, or whenever the only evidence a screen works is a test that drove it through JavaScript instead of through the interface.
---

# Prove an application through human journeys

## Read

Load the files `AGENTS.md` § Authority and loading names together with these journey references:

1. [layer.md](references/layer.md) before importing, extending, or debugging the journey layer.
2. [captures.md](references/captures.md) before registering a state or placing a capture.
3. [styles.md](references/styles.md) before asserting resolved browser styles.
4. [statechart.md](references/statechart.md) before declaring a transition or mounting the harness.
5. [decide.md](references/decide.md) before routing a question to an instrument.
6. [recorded.md](references/recorded.md) before judging a browser recording as evidence.
7. [artifacts.md](references/artifacts.md) for selection ladders, capture theme setup, transport fixtures, and matrix or statechart artifact recipes.
8. Every driven environment's `*/types.ts`, plus the app's root component, route entry, and store contract.

## Declare the families

Declare in the browser environment's `integration.test.ts` which families the screen owes, and assert in always-on proofs that every declared family is present.

| Family     | Declared                                                                       | Proves                                                                |
| ---------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Journey    | Always                                                                         | Each user intent reaches its outcome through the interface            |
| Refusal    | Always                                                                         | Each withheld control fails with one exact failure voice              |
| Matrix     | Where the journey wrapper declares more than one variant                       | Browser-resolved style values under each declared variant             |
| Statechart | Where a journey drives transitions of an entity with its own state/event model | Each declared transition driven through the interface where reachable |
| Transport  | Where the screen persists or restarts                                          | Persistence, restart, and storage failure with real implementations   |
| Capture    | Under the capture flag                                                         | Registry times variants, every registered file written to disk        |

- Prove Matrix in the seeded arrival journey whenever the wrapper declares multiple variants by reading one resolved value per variant.
- Refuse any declaration omitting a triggered family; report the omission as a scope finding and stop.
- Assert the declaration itself so a listed family without a proof, or a proof outside listed families, fails the run.
- Bind journey laws to every family: navigate routes and themes through the UI in Matrix and Transport runs rather than calling router APIs.
- Construct the store fixture for Transport, then drive the app strictly through the UI; use storage reads only to corroborate rendered assertions.

## Resolve the population

Resolve every target and population by rendered ARIA role and accessible name.

- Admit CSS selectors only where a population has no role (paragraph sets, token census, style walks); declare them in `tests/setupBrowser.ts` with a reason, never in test files.
- Read painted elements with `element.checkVisibility()` and non-zero `getBoundingClientRect()`; reach for `isRendered` and `isReachable` for one element's reachability ([layer.md](references/layer.md)).

## Read the variant once

Use the workspace's journey axis: `configs/app/vite.journey.config.ts`, the root `appJourney` factory, and `test:journey` placed per `.claude/rules/tests.md` § Test project matrix. Read the variant at run start from the Vitest project to drive captures, matrix rows, and statecharts together.

- Read `inject('variant')`, `inject('variants')`, and `inject('capture')` typed through `CaptureProvided` and `CaptureMeta` from `@orkestrel/capture` in `tests/setupBrowser.ts`.
- Declare serializable `JourneyVariant` entries (`name`, `width`, `height`) in `configs/app/vite.journey.config.ts` named per [captures.md](references/captures.md) → Variants.
- Activate or migrate the axis by writing `configs/app/vite.journey.config.ts` with `buildCaptureWrapper` returning `appJourney(variant, mode, override)`, running `scaffold audit`, adding planned deps, then `scaffold repair`.
- Close the journey gate with `npx capture registry` followed by `npm run capture -- all` (or `npx capture stale all` exiting 0); never substitute `npm run test:journey` for the gate.
- Place journeys in `tests/app/browser/integration.test.ts` (or `tests/app/vue/integration.test.ts` for `test:journey:vue`); ordinary browser projects exclude that file while the axis is active.
- Loop all declared variants inside one run for Matrix ([styles.md](references/styles.md)) and render one variant per run for Capture ([captures.md](references/captures.md)).
- Follow [artifacts.md](references/artifacts.md) for `npm run journey` and `npm run capture` selection ladders, `scaffold audit` axis findings, and capture theme setup.

## Apply the journey laws

- Write every journey per `.claude/rules/verification.md` § Journey tests.
- Generate the portfolio from acceptance journeys, placing each registered state in the journey that reaches it and registering no unreachable state.

## Import the journey layer

- Write custom verbs, readers, or waits only when `@orkestrel/test/browser` publishes none ([layer.md](references/layer.md) → Import, never implement).
- Place required helpers in `tests/setupBrowser.ts`, prove them in `tests/setupBrowser.test.ts` (`setup:browser`), and never declare resolvers inside test files.
- Drive actions through published verbs without synthetic events, and re-verify targets after markup edits ([layer.md](references/layer.md)).

## Derive journeys from intents

Write one journey per user intent in `integration.test.ts`, carrying replaced values in `absent` per [layer.md](references/layer.md) → The waits. Take expected copy, redirects, and titles from the product guide; report missing product outcomes as product findings rather than inventing copy.

| Intent            | The journey proves                                                            |
| ----------------- | ----------------------------------------------------------------------------- |
| Arrival           | Entry route renders its screen, read through a named region                   |
| An unknown route  | How the app handles an unknown route and what copy it displays                |
| An empty result   | What an empty query renders in product copy                                   |
| The document name | `document.title` matches the product guide per screen                         |
| A render failure  | What a person reads when a component throws rather than an unexplained screen |

## Prove the refusals

- Give every screen a refusal family covering withheld controls (collapsed panels, foreign verbs, precondition-disabled actions), asserting one exact failure voice ([layer.md](references/layer.md)).
- Read a changed refusal voice after markup edits as a role or reachability shift before treating the element as absent.
- State the starting screen state for every census phase, check pointer order before keys, and prove focus-presented states (skip links, tooltips) in dedicated cases.
- Capture a reachability row's stops in one call to `collectTabStops` or `walkFocus` ([artifacts.md](references/artifacts.md)), asserting pointer order, reached set, and stable fixed-chrome geometry.

## Prove the styles

Follow [styles.md](references/styles.md) and [artifacts.md](references/artifacts.md) for browser-resolved readings, per-variant loops, composited contrast controls, authored-class census, `extractStyles`, and token checks.

## Prove the statechart

Follow [statechart.md](references/statechart.md) and [artifacts.md](references/artifacts.md) for the transition table, per-transition scenarios, runner, mounted harness, and tally gate.

## Generate the portfolio

Follow [captures.md](references/captures.md) and [artifacts.md](references/artifacts.md) for registry placement, variant matrices, always-on filename proofs, transient-state capture, and reduced-motion navigation. Where capture and suite disagree, trust the capture and fix the fixture; route portfolio review to `orkestrel-polish`.

## Route the question

Follow [decide.md](references/decide.md) before spending a round so each claim uses the right instrument and artifact.

## Mutate each assertion class

Mutate each assertion class once, record red, restore, and record green (`.claude/rules/quality.md` § Instruments).

| Assertion class | The mutation                                                         | What must change                  |
| --------------- | -------------------------------------------------------------------- | --------------------------------- |
| Journey         | Omit the act the journey performs, keeping collection valid          | The destination assertion reddens |
| Refusal         | Make the withheld control reachable, or present, without renaming it | The asserted voice changes        |

- Omit the act rather than weakening assertions so missing behavior never stays green.
- Change reachability rather than renaming controls so the refusal voice itself shifts.

## Accept

Completion requires:

- every in-scope intent (including owed screen intents) proven end to end through the interface with keyboard-only reachability;
- a refusal family per screen asserting exact failure voices;
- every declared family proven, the declaration asserted, and Transport driven through real implementations ([artifacts.md](references/artifacts.md));
- Matrix read across all declared variants with published controls, authored-class census, and `extractStyles` populations reported;
- Statechart driven to terminal status with zero failed rows and tally verified from object and markup;
- always-on filename and placement proofs green, journey gate green (`capture registry` plus frames or `capture stale all`), and variant-named artifacts written;
- `tests/setupBrowser.test.ts` green under `setup:browser`, each assertion class mutated red-then-green, and repository gates green per `.agents/orchestration.md` § Acceptance.

State the engine bound with the verdict per [styles.md](references/styles.md) → The engine bound. Report each journey's intents, refusals, placed states, read variants, statechart outcome, and screen findings.
