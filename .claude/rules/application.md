---
paths:
  - 'app/**/*'
  - 'tests/app/**/*'
  - 'configs/app/**/*'
  - 'package.json'
  - 'tsconfig.json'
  - 'vite.config.ts'
  - '.oxlintrc.json'
---

# Application composition

Govern application environment composition: selections, entries, manifests, and the server runner. `AGENTS.md` § Project model owns environment boundaries.

- Select only needed app environments; app-only, src-only, and mixed workspaces are first-class (`guides/scaffold.md` § Select at creation owns valid `scaffold new` selections).
- Core-only, browser-only, and server-only apps are valid; combined browser+server apps include `app/core` for shared contracts.
- Every selected environment has an `index.ts` barrel; `main.ts` is an executable entry owning no reusable declarations.
- Keep `app/core` check-and-test-only.
- Keep `app/browser` framework-independent: uses `app/core` contracts, `index.html`, DOM-rendering `main.ts`, `check:app:browser` (`tsc`), and Chromium tests.
- Place the Vue app in `app/vue`: `main.ts`, `index.html`, `App.vue`, `check:app:vue` (`vue-tsc`), `dev:vue`, and Chromium tests; move any `.vue` file in `app/browser` to `app/vue` (flagged by `repair`).
- Build one showcase page per application (`app/browser` and each app-side browser extension) into root `showcase/` with the final-page SHA-256 stamp per `.claude/rules/configuration.md` § Build outputs.
- In `app/server`, use `app/core` contracts, parse env values before binding, default to loopback, emit `dist/app/server/main.cjs`, and keep only `node:*` external.
- Parse server options containers, host, and port before mutation; reject wrong shapes, empty hosts, and invalid ports with a coded error and guard.
- Enforce environment boundaries through `.oxlintrc.json` `no-restricted-imports`, scoped `tsconfig` globals, Vite builds (Vue, assets, CSS, workers), and generated-consumer tests.
- Generated consumers must pass lint, scoped typecheck, production builds, and real integration tests.
- Include `.ts`, `.tsx`, `.mts`, and `.cts` in scoped checks; put CSS in browser code and compile SCSS through the `sass` dependency declared by the styles surface.
- Apply the environment law to `@orkestrel/<package>/browser` and `/server` exports; a package's bare export is its core API.
- Make app-only manifests unscoped and `private: true` with no `main`, `module`, `types`, `exports`, or `publishConfig`.
- Make mixed manifests publish only `dist/src` and exported SCSS sources (never app output); keep `vue` in `devDependencies` apart from the optional peer `.claude/rules/browser.md` admits.
- Hand `app/server` process signals to a tested, explicitly stoppable, generation-safe runner whose stale failures cannot release a later run, and return the runner from convenience startup.
- Place `startApplicationServer` in `handlers.ts` (not `factories.ts`, which admits only `create*` constructors); `main.ts` invokes it without duplicating signal handling or reusable declarations.
- Add no showcase, auth, storage, proxy, CSS framework, or other product policy unless requested.
- Test repeated lifecycles, concurrent calls, malformed env input, protocol rejection, abort cleanup, and cross-environment contract parity against real hosts.
