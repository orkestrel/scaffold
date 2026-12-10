---
paths:
  - 'configs/**'
  - 'vite.config.*'
  - 'tsconfig*.json'
  - 'package.json'
---

# Configuration, builds, and scripts

Shared configuration lives at workspace root; target wrappers under `configs/` stay thin.

## Configuration authority

- `tsconfig.json` owns shared compiler options, all-tree types, and path aliases.
- `vite.config.ts` owns shared builds, test projects, environment loading and mapping, and derived aliases.
- `*/types.ts` owns public API contracts.
- `configs/agents/tsconfig.skills.json` scopes typechecking for skill scripts; its presence selects the `skills` blueprint fact.
- `configs/src/` and `configs/app/` hold thin per-target wrappers (including optional `configs/src/*bin*`); keep shared composition in root configs.
- Permitted leaves under `configs/` are `configs/helpers.ts`, `configs/browsers.ts`, `configs/commands.ts`, and `configs/policy.ts`.
- Each permitted leaf imports nothing from the workspace and holds its own types, data, and functions; no `configs/types.ts` exists and kind-file placement stops at leaves.
- `configs/src/*.config.ts` wrappers import the root config and permitted leaves only.
- Register package Vitest browser commands in the `commands` record of `configs/commands.ts` beside `configs/browsers.ts`.
- In `configs/commands.ts`, import only `node:` modules or declared `dependencies`/`devDependencies`; load workspace source inside command bodies through `context.project.vitest.import`, never statically.
- Keep `fsModuleCache: false` in root `test` config: Vitest hashes `package-lock.json` instead of installed lockfile state, missing `--no-save` staging, and warm runs in Vitest 5.1.2 match cold wall time.
- Revisit `fsModuleCache` only when a future Vitest hashes installed lockfile state, passes parallel-lane concurrency checks, and materially reduces wall time.
- Add shared environment variables in `vite.config.ts` first, preferring a minimal set (`APP_NAME`, `APP_API_PATH`, `APP_HOST`, `APP_PORT`).
- Expose extra browser runtime environment values only for a concrete need.

## Build outputs

| Output                        | Content                                      | Format                              |
| ----------------------------- | -------------------------------------------- | ----------------------------------- |
| `dist/src/core`               | Core library + declarations                  | ES and CJS                          |
| `dist/src/browser`            | Browser library + declarations               | ES                                  |
| `dist/src/server`             | Server library + declarations                | ES and CJS                          |
| `dist/src/vue`                | Vue face + declarations                      | ES                                  |
| `dist/src/styles`             | Compiled `index.css`                         | CSS                                 |
| `dist/src/styles/themes`      | Compiled themes `index.css`                  | CSS                                 |
| `dist/src/<name>`             | Compiled `index.css`                         | CSS                                 |
| `dist/bin`                    | Executable `main.js`; modules + declarations | ES; shebang on `main.js` alone      |
| `dist/app/browser`            | Browser application                          | Target-defined                      |
| `dist/app/vue`                | Vue application                              | Target-defined                      |
| `dist/app/server`             | Server application                           | CJS entry; ES barrel with `studies` |
| `showcase/<application>.html` | Single-file page per application             | Self-contained, committed           |

- Roll up each published TypeScript face's declarations in its Vite wrapper, rewriting `@src/core` and `@src/browser` specifiers to published subpaths.
- Build every `src/bin` module ES-only with `@src/*` external, rewritten through `output.paths` to `../src/<environment>/index.js`, with `#!/usr/bin/env node` on `main.js` alone.
- Roll up `dist/bin/<name>.d.ts` for every non-`main` bin module with `rewriteSourceSpecifier` mapping `@src/<environment>` to `../src/<environment>/index.js`.
- Sheet faces ship CSS without declarations and exclude their JavaScript build stubs from `files`.
- Build each sheet face with `cssMinify: false`, bounded to its own output directory.
- Build `dist/src/styles/themes` after `dist/src/styles`; the themes build empties only its own directory.
- Build each selected showcase through `appShowcase(mode)`, `configs/app/vite.showcase.config.ts`, and `vite-plugin-singlefile` into root `showcase/<application>.html`, preserving sibling pages.
- Use `app/browser/index.html` producing `browser.html` for base modes, and `app/vue/index.html` producing `vue.html` for `--mode vue`.
- Stamp each showcase page after inlining with a `build-id` meta line carrying the SHA-256 digest of the final page without that line.
- Keep showcases outside the default build and unread by tests; minify showcase JS with Oxc and CSS with Lightning CSS.

## Typechecking and environment isolation

`npm run check` typechecks the whole tree and then runs configured scoped checks proving environment isolation.

| Scope                                 | `lib`                             | `types`                 | Permitted host globals                                                                                                                                     |
| ------------------------------------- | --------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src:core`, `app:core`                | `["ESNext","WebWorker"]`          | `[]`                    | Web interop (fetch, streams, URL, Abort, crypto, timers, MessageChannel, performance, console, DOMException, structuredClone, WebAssembly); no DOM or Node |
| `src:browser`, `app:browser`          | `["ESNext","DOM","DOM.Iterable"]` | `["vite/client"]`       | DOM; no Node                                                                                                                                               |
| `src:server`, `app:server`, `src:bin` | `["ESNext","WebWorker"]`          | `["node"]`              | Node plus core web interop; no DOM                                                                                                                         |
| `src:styles`, `src:<name>`            | `["ESNext"]`                      | `["vite/client"]`       | Vite SCSS module declaration only                                                                                                                          |
| `src:vue`                             | `["ESNext","DOM","DOM.Iterable"]` | `["vite/client"]`       | DOM; no Node                                                                                                                                               |
| `app:vue`                             | `["ESNext","DOM","DOM.Iterable"]` | `["vite/client","vue"]` | DOM and Vue; no Node                                                                                                                                       |

- Use plain `tsc` for TypeScript-only trees; use `vue-tsc` only for scopes containing `.vue` internals.
- `check:src` mirrors configured `src:*` test projects (`src:bin` is its own scope); `check:app` mirrors configured `app:*` projects.
- `check:skills` typechecks `.agents/skills/*/scripts/*.ts` through `configs/agents/tsconfig.skills.json` when present, because root wildcards skip dot-prefixed directories.
- `build:skills` emits `.js` twins of `.agents/skills/*/scripts/*.ts` into `dist/agents/skills/`, rewrites relative imports to `.js`, and copies `.agents/templates/brief.md` into `dist/agents/templates/`.
- The `build` chain runs `build:skills` after `build:host`, and `dist/agents` ships in the package.
- Run the narrowest granular scope covering a change during development; lint and root typecheck never replace isolation checks.
- Core declares `WebWorker` for web interop, not worker hosts; `src:server`, `app:server`, and `src:bin` inherit core's library while browser scopes keep DOM.
- `.oxlintrc.json` fences worker-only unresolved globals out of `src/core`, `app/core`, `src/server`, `app/server`, and `src/bin` through `no-restricted-globals` (not `globalThis` members).
- Restricted worker globals (event and lifecycle): `name`, `onrtctransform`, `close`, `postMessage`, `dispatchEvent`, `location`, `onerror`, `onlanguagechange`, `onoffline`, `ononline`, `onrejectionhandled`, `onunhandledrejection`.
- Restricted worker globals (APIs and listeners): `self`, `importScripts`, `fonts`, `caches`, `crossOriginIsolated`, `indexedDB`, `isSecureContext`, `origin`, `scheduler`, `createImageBitmap`, `reportError`.
- Restricted worker globals (frames and handlers): `cancelAnimationFrame`, `requestAnimationFrame`, `onmessage`, `onmessageerror`, `addEventListener`, `removeEventListener`.
- `configs/src/tsconfig.{core,browser,vue,server}.json` serve emit and scoped checks; `configs/src/tsconfig.styles.json`, `configs/src/tsconfig.<name>.json`, and all `configs/app/tsconfig.*.json` files are check-only.
- Root `tsconfig.json` keeps all libs and types for IDE and comprehensive checking while scoped configs tighten each environment.

## Script intent

| Script                                          | Contract                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| `dev`                                           | Browser development entry                                           |
| `build`                                         | Build configured library and application targets                    |
| `serve` / `serve:build`                         | Run built server / build then run                                   |
| `showcase` / `showcase:<framework>`             | Showcase dev server for base or framework mode                      |
| `build:showcase` / `build:showcase:<framework>` | Build `showcase/browser.html` or `showcase/<framework>.html`        |
| `lint` / `lint:check`                           | `oxlint --config .oxlintrc.json --fix .` / non-mutating lint gate   |
| `check` / `check:<scope>`                       | Comprehensive root typecheck plus isolation scopes / single scope   |
| `format` / `format:check`                       | Format all files / non-mutating format gate                         |
| `test`                                          | Environment projects plus non-isolated cross-cutting proofs         |
| `clean`                                         | Remove `dist/`                                                      |
| `copy <from> <to>`                              | Copy while creating parent directories                              |
| `prepublishOnly`                                | Publishing workspaces only: gate chain then isolated release proofs |
| `prepack`                                       | Publishing workspaces only: rebuild `dist/` before packing          |

- In publishing workspaces, `prepublishOnly` runs `build:showcase` (when base entry exists) and every `build:showcase:<framework>` after `npm run build`.
- List `showcase/` and `*.min.*` in `.prettierignore` so formatting skips committed showcases and compact generated inventories over 1 MB.
- Give the `.min` suffix only to generated records read through guarded readers, never authored source; never list a source file in `.prettierignore`.

## Tooling

- Use `vue-tsc` only where Vue SFCs are checked and `tsc` elsewhere; run Oxlint (`.oxlintrc.json`) independently from typechecking.
- Permit computed `import()` in every module and refuse dynamic `require`; name ordinary dependencies statically and document computed selection in module TSDoc.
- Format with Oxfmt (`.oxfmtrc.json`), bundle with Vite, test with Vitest and `@vitest/browser-playwright`, and use `vue` where selected.
- Derive Node build targets from declared `engines.node`; keep `engines`, bundler targets, scoped configs, tests, and guides aligned without hard-coding one Node version line-wide.
