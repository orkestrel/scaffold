---
paths:
  - 'src/browser/**/*.ts'
  - 'src/vue/**/*.ts'
  - 'app/browser/**/*.{ts,vue}'
  - 'app/vue/**/*.{ts,vue}'
  - 'tests/{src,app}/browser/**/*'
  - 'tests/{src,app}/vue/**/*'
  - 'tests/setupBrowser.ts'
---

# Vue and browser rules

Govern Vue and browser code: placement, reactivity, composables, styling classes, and native platform APIs. `AGENTS.md` § Project model owns face import boundaries.

- Publish only TypeScript composables and contracts from `src/vue`; place Vue single-file components in `app/vue` and keep `.vue` files and `vue` imports out of `src/browser` and `app/browser`.
- Declare `vue` as an optional peer only for the `./vue` export; without it the `./vue` build refuses `vue`, `vue/*`, and `@vue/*`, and with it the build externalizes `vue` and `vue/*` while still refusing `@vue/*`.
- Never use Vue `$emit`; coordinate reactivity through props, controllers, stores, services, and composables.
- Expose readonly refs plus methods from composables so consumers never mutate returned refs directly:

```ts
function useTheme(): {
	readonly mode: Readonly<Ref<ThemeMode>>
	toggle(): void
}
```

- Use utility classes for layout (flex, gap, spacing, sizing) and token-backed semantic classes (`.surface`, `.button`, `.muted`, `.accent`) for color and chrome.
- Theme changes must retheme the whole interface through tokens: `[data-bs-theme]` on Bootstrap or Veneer pages (with `VeneerMode` and `<meta name="color-scheme">` in step), or `[data-theme]` on custom token sheets.
- Add custom SCSS only when no utility provides the behavior, following `.claude/rules/styles.md` (which owns literal colors and pinned recreations).
- Prefer native platform APIs (Popover, `<dialog>`, `hashchange` routing, native events, storage, observers) over custom replacements or added dependencies.
