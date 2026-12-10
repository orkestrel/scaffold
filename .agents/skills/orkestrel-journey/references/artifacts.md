# Journey execution, capture theme, transport, and artifact recipes

Detailed selection commands, capture theme setup, transport failure fixtures, resolved-style matrix artifacts, and statechart artifact recipes for `orkestrel-journey`.

## Choosing what to run

- Run `npm run journey -- <selector>` (`capture journey`) for owner-selected behavior with capture off, and `npm run capture -- <selector>` (`capture frames`) for capture-bearing runs with `CAPTURE=1`.
- Build the journey wrapper with `buildCaptureWrapper` from `@orkestrel/capture/server` (per the `@orkestrel/capture` guide); declare every owner path in the wrapper and write run records in its final case.
- Select `all` or a colon-delimited declared owner path (`<scope>`, `<scope>:<owner>`, or descendants) from wrapper tags, never inferred from filenames.
- Narrow runs with repeatable `--variant <name>`, `--case <exact-full-name>`, `--state <name>` (frames only), and `--config <path>`; pass `--flag=value` when a value starts with `-` and never pass a second `--`.
- Replace the selector with `--changed <ref>` (`HEAD` for uncommitted edits); inspect `--changed <ref> --plan` first to read `own`, `shared`, and `outside` classifications before executing.
- Refuse bare commands, unknown selectors or variants, invalid or repeated single-value flags, `--changed` with a selector, `--plan` without `--changed`, and empty workloads; follow refusal refresh commands.
- Refuse any selected case declaring a state outside the selected owner (split the case rather than parking outside states) while keeping full behavioral placement proofs when `--state` projects one frame.
- Run behavior variants together in declaration order; for frames, produce the declared first variant in `narrow` before `rest`, stopping after a failed stage without adding unselected owners or variants.

Climb this selection ladder using only declared owner, case, and variant names:

1. One case on one variant: `npm run journey -- pages:mail --case 'mail shows the inbox' --variant light-390`.
2. Changed owners: inspect `npm run journey -- --changed HEAD --plan`, then run `npm run journey -- --changed HEAD` (same `--plan` step before `npm run capture -- --changed HEAD`).
3. One section or page: `npm run journey -- pages:mail:inbox` or `npm run journey -- pages:mail`.
4. One group: `npm run journey -- pages`.
5. Whole suite: `npm run journey -- all`.

## Audit findings on the journey axis

`scaffold audit` reports manifest-wrapper disagreements; settle each before trusting a green run:

- Manifest names a `test:journey` Vitest config the plan does not emit: write the wrapper and run `scaffold repair`, or remove `test:journey` and its chain call.
- Private manifest omits `npm run test:journey` from `test`: add that invocation after `npm run test:app` (inspect literal `npm run` calls through intermediate scripts).
- Publishing manifest keeps application and journey calls in `test`: run `scaffold repair` or `scaffold overwrite` when matching the generated chain, or remove them manually and run helper suites on demand.

## Prepare the capture theme and portfolio

- Where the app ships a theme control, await it through the UI before driving captured states and pass `VARIANTS` directly to `createPortfolio`; never attach async work to `CaptureVariant.apply`.
- Where no theme control exists, use `CaptureVariant.apply` strictly for synchronous document changes (such as setting a theme attribute); `createPortfolio` does not await promises returned from `apply`.
- Keep `applyTheme` in `tests/setupBrowser.ts` driving the real theme control through journey verbs and awaiting settled paint and announced state.
- From `tests/app/browser/integration.test.ts`, pass `../../../tmp/captures/states` as `directory` so the browser provider resolves screenshots into `tmp/captures/states`.

```ts
import { createPortfolio } from '@orkestrel/test/browser'
import { inject } from 'vitest'
import { applyTheme } from '../../setupBrowser.js'

const VARIANT = inject('variant')
const CAPTURE = inject('capture')
const VARIANTS = inject('variants')
const PORTFOLIO = createPortfolio({
	states: ['home'],
	variants: VARIANTS,
	variant: VARIANT,
	directory: '../../../tmp/captures/states',
	enabled: CAPTURE,
})
```

Insert theme setup at the start of the acceptance journey and place the state immediately after the rendered assertion (add no screenshot-only test):

```ts
await applyTheme(VARIANT)
// ... drive and assert rendered home state
await PORTFOLIO.place('home')
```

## Focus and reachability walk

Capture each reachability row's stop set through a single walk and assert both pointer order and reached controls against that walk:

```ts
import { collectTabStops, walkFocus } from '@orkestrel/test/browser'
```

## Transport family recipe

- Name transport blocks for what they prove (persistence, restart, storage failure) and drive them through real session and store contracts.
- Build browser storage conditions with `createStorage`: `reads: false` and `writes: false` withhold access, `quota` caps accepted `setItem` calls, and `permit()` restores permissions without replenishing quota.
- Assert withheld storage exceptions by both `name` and message: `SecurityError` for withheld access and `QuotaExceededError` for quota breaches.
- Prove the visible failure sentence and recovery retry control in a journey; a silent no-op on storage failure is a screen finding.
- Prove restart by launching a second session over the same store and polling restored state; test stalled async reads against the app's own async store contract rather than synchronous `Storage`.

## Resolved-style matrix and statechart artifacts

- **Matrix artifact (`styles.md`):** Loop every declared variant inside one run, read browser-resolved values, and pair each reading with its published control from [styles.md](styles.md).
- **Matrix census:** Report the full population walked by the authored-class census and `extractStyles` beside the variant matrix.
- **Statechart artifact (`statechart.md`):** Declare every transition row, drive reachable transitions through the UI, require zero failed rows, and read the tally from object and markup.
- **Capture artifact (`captures.md`):** Keep filename and placement proofs green, generate frames with `npm run capture -- all` (or prove currency with `npx capture stale all`), and name artifacts by variant.
- **Disagreement rule:** When a captured frame and a green test assertion disagree, treat the capture as truth and the test fixture as defective; route portfolio quality review to `orkestrel-polish`.
