---
paths:
  - '**/*.{scss,css}'
  - 'src/styles/**/*'
  - 'src/*/sheet.ts'
  - 'tests/setupStyles.ts'
  - 'tests/setupStyles.test.ts'
  - 'tests/setupBrowser.ts'
---

# SCSS and CSS rules

SCSS mirrors TypeScript centralization; concrete token prefixes are project-specific while these structural laws are universal.

## Centralized files

| File                | Sole responsibility                                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `_mixins.scss`      | `@function` values, `@mixin` emitters, and `!default` switches configured by `_tokens.scss` through `@use … with` |
| `_tokens.scss`      | `:root` public custom-property tokens and cascade-layer order                                                     |
| `_theme.scss`       | Token overrides under theme selectors                                                                             |
| `_reset.scss`       | Face reset declarations when the face owns a reset                                                                |
| `_utilities.scss`   | Utility map and emission schedule on data-driven faces (no `utilities/` folder; emitter lives in `_mixins.scss`)  |
| `themes/index.scss` | Barrel of named theme packs compiled into its own sheet                                                           |
| `index.scss`        | Sole compilation barrel                                                                                           |

- Apply this table and § Folders to every sheet face (`src/styles` and each `src/<name>` styles extension); `.claude/rules/workspace.md` § Environments fixes `sheet.ts`.
- Keep each sheet face independent of other faces; only `src/styles` may load one CSS-free data partial of a recreation face declaring upstream maps with `var(--*)` values (listed alone in the conformance load gate).
- A recreation face loads nothing from `src/styles`, and no face loads another face's CSS-emitting `tokens`, `reset`, `utilities`, `index`, or component partials.
- `_mixins.scss` emits no top-level CSS; consumers load it with `@use '../mixins' as *` and never from `index.scss`.
- `index.scss` loads `tokens`, optional `theme`, and output partials with `@use`, never `themes/`.
- `_tokens.scss` is the token source of truth (adding tokens is allowed; renaming or removing is breaking); `_theme.scss` and `themes/` packs retune tokens only under theme selectors (`[data-theme='…']`).
- Component partials never override global tokens.

## Sass mechanisms

- `@function`: pure calculation returning one CSS value.
- `@mixin`: emits declarations (optionally with `@content`) and owns repeated boilerplate.
- `%placeholder`: sharing inside one partial only (not reachable across `@use`; use mixins across files).

## Prohibitions

- Verify every visual treatment against the shipped resolved cascade (compiled output plus every dependency stylesheet), not documentation or memory.
- Check `_tokens.scss` before inventing a token; place global tokens in `_tokens.scss`, component-scoped custom properties on component selectors, and never bury tokens in unrelated partials.
- Never use literal colors outside `_tokens.scss` or a pinned external recreation; use `var(--token)` or `color-mix()` over tokens.
- Keep pinned external recreation literals, declarations, and order intact, placing tokenization and accessibility additions in a separate authored face.
- Format pinned recreation faces like every other file with zero `prettier-ignore` directives or `.prettierignore` source entries.
- Write verbatim custom-property values in literal partials as Sass string interpolations (`--name: #{'VALUE'};`) so Oxfmt treats them as strings and Sass emits them byte-for-byte.
- Store pinned expected CSS outputs in JSON fixtures rather than CSS files that formatting would canonicalize; byte proofs must hold under `npm run format`.
- Drive repeated per-color or per-variant blocks with one `@each` over a shared list; move patterns shared by at least two partials to `_mixins.scss` and keep one-partial patterns inline.
- Keep coincidentally identical external declaration blocks inline; extract a mixin only when callers share one design decision whose divergence is a defect.
- Never `@extend` across partials; share through tokens and mixins.
- Never write `transition:` without `prefers-reduced-motion: reduce` (use the project transition mixin); include `@include reduced-motion { animation: none }` on animations.
- Never wrap rules in foreign cascade layers; each partial uses its folder's layer.
- A framework-recreation sheet places all normal declarations in one layer named for that framework and every `!important` declaration outside layers.
- A utility-library derived recreation may place reset rules in `reset` under a documented switch (keeping `!important` unlayered) and substitute token literals with utility theme values under a documented switch.
- Any such literal substitution requires a committed mapping record and a proof comparing against the framework's compile from mapped bases with zero selector, order, or count changes.
- Declare cascade-layer order once in consumer entries before `@import 'tailwindcss'`; when publishing multiple sheets, open every sheet with the same full order statement.
- Open `themes/index.scss` with `@use '../tokens'` (emitting the order statement first) followed by `@use 'default'`; never write a literal rule before `@use`.

## Folders

- Give every folder an `_index.scss` barrel loading its partials with `@use` (keep the barrel even when empty).
- Place single-element styles in `elements/`, script-free class skins in `components/`, and single-property classes in `utilities/` (or `_utilities.scss` for map-generated utilities, never both).
- Add another folder only for a role those three do not cover, with its own `_index.scss` barrel and cascade layer.

## Proofs

- Import CSSOM instruments (`adoptSheet`, `readLayerNames`) from `@orkestrel/test/browser`.
- Declare additional sheet readers in `tests/setupStyles.ts` (never in test files) and prove each reader in `tests/setupStyles.test.ts` per `.claude/rules/tests.md`.

## Naming

| Kind            | Form                                                                     |
| --------------- | ------------------------------------------------------------------------ |
| Function        | lowercase kebab-case verb or noun: `tint`, `clamp`                       |
| Mixin           | lowercase kebab-case verb or verb-noun: `transition`, `reduced-motion`   |
| Sass variable   | lowercase kebab-case; `!default` when overridable                        |
| Custom property | project token scheme: `--{scope}-{property}[-modifier]`                  |
| Modifier class  | bare adjective or noun: `.surface`, `.muted`, `.accent`                  |
| Variant class   | component name, hyphen, map key: `.drag-success`                         |
| State class     | bare adjective from shared lifecycle vocabulary (`.active`, `.disabled`) |

- Generate per-key component variant classes (such as `.btn-success`) with `@each` over shared Sass map keys, using `@error` on missing keys and setting only component custom properties.
- Reserve bare modifier classes (`.surface`, `.muted`, `.accent`) for styles shared across components.
- Composables own interaction state, classes, `aria-*`, and timing; partials own visual presentation through stable class names and transition tokens.
- Native browser module partials key chrome on module `data-*` attributes scoped under the host attribute (tested by setting the attribute directly).
- When host descent cannot reach associated elements (`commandfor`, `form`, or hostless modules), compound the `data-*` attribute with the painted class (only if no other module writes that attribute).
- Prove compounded hostless rules in a fixture without a host attribute, asserting both painted state with the class and unchanged paint without the class.
