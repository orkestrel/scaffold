---
paths:
  - 'src/**/*'
  - 'app/**/*'
  - 'tests/**/*'
  - 'studies/**/*'
  - 'showcase/**/*'
  - 'package.json'
---

# Workspace, environments, and boundaries

Use only the environments a project needs and keep the root dependency model in `AGENTS.md` intact.

## Environments

| Path           | Purpose                                                             |
| -------------- | ------------------------------------------------------------------- |
| `src/core/`    | Published host-independent library                                  |
| `src/browser/` | Published browser-only library                                      |
| `src/server/`  | Published Node-only library                                         |
| `src/styles/`  | Optional styles surface: base sheet producing `index.css`           |
| `src/<name>/`  | Styles extension: named sheet face beside `src/styles/`             |
| `src/vue/`     | Browser extension: published `vue` face over `src/browser/`         |
| `src/bin/`     | Optional executable `main.ts` and host-tool modules; never a barrel |
| `app/core/`    | Shared application logic with an `index.ts` barrel                  |
| `app/browser/` | Browser app; `main.ts` entry, not a barrel                          |
| `app/vue/`     | Browser extension: Vue app beside `app/browser/`; `main.ts`         |
| `app/server/`  | Node server app; `main.ts` entry                                    |
| `tests/`       | Mirrors `src`/`app` environments; root holds cross-cutting proofs   |
| `configs/`     | Thin target wrappers around root configs                            |

- Typical browser-app domains: `components/`, `pages/`, `composables/`, `controllers/`, `services/`, `stores/`.
- Typical server-app domains: `handlers.ts`, `middlewares.ts`, `routes.ts`.
- Build each sheet face (`src/styles/` and `src/<name>/`) from `sheet.ts` importing `./index.scss` alone, with `index.ts` star-exporting `./sheet.js`.
- Build the themes target from `src/styles/themes/sheet.ts` the same way.
- Name a styles extension with a stem `NAME_PATTERN` admits, never `core`, `browser`, `server`, `bin`, `styles`, `themes`, or `vue`.
- Keep `src/bin/main.ts` as the fixed executable entry, built to `dist/bin/main.js` and published through the manifest's `bin` field.
- Set the `package.json` `bin` key to the installed command name and its value to the fixed entry path without repeating that command name.
- Treat any other direct `src/bin/<name>.ts` admitted by `BIN_MODULE_PATTERN` and outside `CENTRAL_FILE_NAMES` as a host-tool module (such as a Vitest reporter).
- Build each host-tool module to ES-only `dist/bin/<name>.js` plus `.d.ts` and publish it as `exports["./<name>"]`.
- Write a host-tool module as two statements: import the value by name through its library environment alias, then `export default` that value.
- That default export is the sole exception to `.claude/rules/architecture.md` § Barrel exports and is admitted in `src/bin/*.ts` by `.oxlintrc.json`.
- Keep the host-tool value exported by name from its library environment barrel; never name a bin module for a subpath another face publishes.
- Keep every ignored output at workspace root (`dist`, `tmp`, `*.log`) or under `tmp/`, with no `.gitignore` pattern reaching into a nested tracked folder.
- Dot-folders such as `.claude/worktrees/` are exempt from the nested ignore ban; configure tools writing inside tracked folders to output under `tmp/`.

## Aliases

| Alias          | Target                 |
| -------------- | ---------------------- |
| `@src/core`    | `src/core/index.ts`    |
| `@src/browser` | `src/browser/index.ts` |
| `@src/server`  | `src/server/index.ts`  |
| `@src/styles`  | `src/styles/index.ts`  |
| `@src/<name>`  | `src/<name>/index.ts`  |
| `@src/vue`     | `src/vue/index.ts`     |
| `@app/core`    | `app/core/index.ts`    |
| `@app/browser` | `app/browser/index.ts` |
| `@app/vue`     | `app/vue/index.ts`     |
| `@app/server`  | `app/server/index.ts`  |

- Give every selected environment and face (`src/styles`, each `src/<name>`, and each `vue` axis) an alias.
- Define aliases in `tsconfig.json` first; `vite.config.ts` derives from `compilerOptions.paths`, so keep both aligned.

## Import boundaries

- `AGENTS.md` § Project model governs environment dependency direction; enforce it through toolchain rules rather than convention.
- Import a sibling environment through its alias, never a relative path.
- In `src/browser`, `src/server`, `src/vue`, and `src/bin`, relative paths to `src/core`, `src/browser`, or `src/server` bundle duplicate copies and `.oxlintrc.json` refuses them.
- Place host-dependent helpers in their host environment (for example, `generateId` reading `node:crypto` belongs in server, not core).
- See `.claude/rules/configuration.md` for `tsconfig`, `vite.config`, builds, and scripts; `.claude/rules/policy.md` for policy instruments and text integrity; `.claude/rules/tests.md` for the Vitest project matrix.
