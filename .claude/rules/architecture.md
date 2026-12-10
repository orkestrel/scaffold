---
paths:
  - 'src/**/*.ts'
  - 'app/**/*.{ts,vue}'
  - 'tests/**/*.ts'
  - 'configs/**/*.ts'
  - 'studies/**/*.ts'
---

# Architecture and placement rules

Govern where each declaration lives and how classes, functions, plugins, stores, and barrels are shaped. See `.claude/rules/workspace.md` for environment placement and `.claude/rules/policy.md` for instrument coverage.

## Centralized-file pattern

| Content                       | Sole location                                               |
| ----------------------------- | ----------------------------------------------------------- |
| Interfaces and types          | `*/types.ts`                                                |
| Constants and data            | `*/constants.ts`                                            |
| Template definitions          | `*/templates.ts`                                            |
| Pure helpers                  | `*/helpers.ts`                                              |
| Guards                        | `*/validators.ts`                                           |
| Guard combinators             | `*/combinators.ts`                                          |
| Owned snapshots               | `*/cloners.ts`                                              |
| Coercers                      | `*/parsers.ts`                                              |
| Shape values                  | `*/shapers.ts`                                              |
| Value inferers                | `*/inferers.ts`                                             |
| Shape and algorithm compilers | `*/compilers.ts`                                            |
| Entity and value factories    | `*/factories.ts`                                            |
| Middleware factories          | `*/middlewares.ts`                                          |
| Plugin factories              | `*/plugins.ts`                                              |
| Request handlers              | `*/handlers.ts`                                             |
| Route tables                  | `*/routes.ts`                                               |
| Seeders                       | `*/seeders.ts`                                              |
| Schemas                       | `*/schemas.ts`                                              |
| Compiled contracts            | `*/contracts.ts`                                            |
| Relations                     | `*/relations.ts`                                            |
| Error classes and guards      | `*/errors.ts`                                               |
| Public exports                | `*/index.ts`                                                |
| Implementations               | `*/[domain]/[Entity].ts` (one class per file)               |
| Function modules              | Registered folder's `[function].ts` (one function per file) |

Use only the centralized files an environment needs.

## Declaration placement

- An implementation file contains imports and one class implementation using `#` private fields, with no module-scope type, constant, or free function.
- A function module contains imports and one exported function named for its file; extract every other declaration by kind.
- Extract local declarations by kind regardless of visibility or caller count; export every declaration in a centralized file or fold trivial single-use logic into its caller.
- Self-contained runtime entries that cannot import siblings (such as raw worker entries) import only installed packages and `node:` modules with a one-line comment explaining why.
- Keep self-contained entry declarations in their file's kind: inline sibling callbacks as arguments and hold per-run state in call entities such as `AbortController`.
- Treat `src/bin/main.ts`, `app/browser/main.ts`, `app/vue/main.ts`, and `app/server/main.ts` as fixed entries declaring no module-scope constants or functions.
- Run a cleanup pass after implementation to remove stray declarations, non-exported or misfiled items, nested functions, duplicates, shims, wrappers, stale exports, and untested helpers.

## Kind purity

- Each centralized file holds only its named kind; the kind table binds regardless of whether a lint instrument detects a violation (see `.claude/rules/policy.md` § Instrument coverage and limits).
- Place module-scope constants only in `constants.ts` using `UPPER_SNAKE_CASE` and `Object.freeze` for objects and arrays.
- Place a camelCase namespace of functions in `helpers.ts`, not `constants.ts`.
- Keep one exported implementation in `helpers.ts` for each reusable regex, parser, flattener, or signer across source, tests, and fixtures.
- Fold trivial single-use helpers into their caller; extract, export, and unit-test every non-trivial or reusable helper.
- Extract factory glue from `factories.ts` into `helpers.ts`; keep pure compiler or parser recursion exported in `compilers.ts` or `parsers.ts`.
- Name exported functions in `parsers.ts` as `parse*`, in `factories.ts` as `create*`, and in `plugins.ts` as `create{Entity}Plugin` or `create{Name}Plugins`.
- Placement follows what a function is, not its name (`createWriteDirectory` and `isVacant` belong in `helpers.ts`).
- Repair name-form violations by judging role first: move a misplaced pure leaf (such as `scan*` in `parsers.ts`) to `helpers.ts`, or rename a correctly placed entity factory in `factories.ts` in place.
- Never move an entity factory into `helpers.ts` to avoid renaming, which would force `helpers.ts` to import an implementation class.
- Keep `helpers.ts` and `validators.ts` class-free at the bottom of the module graph (they import types, constants, errors, and each other only); class-importing kind files depend on them, never the reverse.
- Keep `templates.ts` and `contracts.ts` data-only; put builders in the kind file for what they build.
- Keep `handlers.ts` for request-handler functions and `routes.ts` for data-only `{ method, path, handler }` tables referencing named handlers, never inline function expressions.

## Wrapper test

`AGENTS.md` § Design laws owns the wrapper test.

- Delete one-line delegates, pass-through factories, rename-only helpers or getters, compatibility aliases, and wrappers over identical platform or dependency primitives.
- Import or rename the real symbol and update every consumer atomically; audit callers and callees after extraction so no old path or duplicate remains.

## Functions and orchestration

- Never declare or assign a function inside another function or method (bans local `function`, `function*`, and `const fn = () => ...` regardless of caller count).
- Admit function expressions passed as call or constructor arguments, returned as results, or used as arrow bodies, through parentheses, non-computed object-literal values, and array elements.
- Admit methods, getters, and setters on such object literals; refuse climbs out of method or accessor bodies, or through spreads, computed keys, class fields, assignments, or local bindings.
- Keep instance-bound work reaching `#` state or sibling methods as a method, not a free function.

Separate roles cleanly:

1. **Public method:** implements the interface and composes behavior; never forwards 1:1 to a helper.
2. **`#` private method:** stateful orchestration or the class's defining recursive or compositional spine.
3. **Centralized helper:** pure referentially transparent leaf testable without class state.

Apply the leaf test:

1. Reaches `#` state or a sibling method -> private method.
2. Pure self-contained computation (key, format, compare, convert, lookup, projection, unification) -> exported helper.
3. Recursive spine or leaf composition (`solve`, `isolate`, `prove`, chaining, relational join), even when pure -> private method.
4. Keep defining engine internals as methods when extraction would hollow the class into a delegate.

## Class order

1. `#` private fields: context, options, state or result, child managers.
2. Constructor: initialize context and options and instantiate child managers.
3. Public interface: getters, then methods.
4. `#` private methods.

Store child managers in `#` fields and expose readonly getters typed as their interfaces.

## Middleware

- Express middleware as `(context, next) => ...`, never a single-method `handle` class.
- Place middleware factories in `middlewares.ts` as `createX(options): Middleware`, distinct from entity factories.
- Keep immutable resolved options closure-private; apply `.claude/rules/typescript.md` § Bindings to per-request state.
- Keep cross-request mutable state (counts, caches, session tables) in a pluggable class option with an in-memory default.
- Extract cross-middleware machinery into helpers or classes; use `MiddlewareManager` as the sole chain manager.

## Plugins

- Treat a plugin as a value binding one entity class to a host's extension seam while keeping the entity class unaware of it.
- Place plugin factories in `plugins.ts` as `create{Entity}Plugin(options?)` or `create{Name}Plugins()`, distinct from `factories.ts`.
- Return the plugin value without registering, installing, or booting; the host registers the plugin list passed in creation options.
- Drive entities through their public interface; add missing real capabilities to the interface rather than reaching private members.

## Environment/module placement

- Place shared cross-environment logic in `core`; browser and server import core, never each other, and core imports neither.
- In multi-module environments, keep cross-module declarations at the environment root (promote only after two modules use them) and module-specific declarations inside the module.
- Re-export root files and module barrels from the environment barrel; cover root helpers with behavioral tests and each module with guide parity.

### Entity subfolders

- When an entity grows a family (entity plus manager or sibling implementations), nest only its class files in a lowercase plural folder.
- Keep interfaces in module-root `types.ts`, factories in module-root `factories.ts`, and exports in the module barrel; never add centralized files inside entity subfolders.

### Kind or folder

- A name is either a centralized kind file or a domain folder, never both (no `helpers/`, `validators/`, or `handlers/` directories).
- `FUNCTION_DOMAIN_FOLDERS` in `configs/policy.ts` is the sole register of folders admitting direct camelCase single-function `.ts` modules; never infer a function domain from a folder name.
- Register a folder only for direct camelCase single-function modules (never PascalCase SFCs or entity classes) through a fleet-canon change; no workspace-local registration exists.

### Extension categories

- Give each designed extension point (`drivers/`, `stores/`, `transports/`) a category folder even with one concrete class, keeping the contract in module-root `types.ts`.
- Keep co-equal native-object wrapper primitives flat rather than nesting solely by name suffix.

### Stores

Choose one access shape:

- **Point access:** `get`, `set`, `delete`.
- **Bulk restore:** `save`, `load`, `remove`, `clear`.
- **Atomic update:** one verb reading, deciding, and writing a key's entry in one call (`consume(key, now, limits)`) so read-modify-write never interleaves across `await`.

Store invariants:

- Stored values carry their own id (pass no separate id to `set` or `save`); atomic updates take the target key.
- Every primitive is async and returns a `Promise`; deleting or removing a missing key is a no-op.
- Concrete stores live in `stores/`, interfaces in module-root `types.ts`, and `create*Store` factories in `factories.ts`.

## Barrel exports

- `*/index.ts` is the sole public barrel; only `index.ts` may re-export.
- Write barrels strictly as `export * from './module.js'` lines; never use named, default, namespace, or type-only barrel exports.
- Resolve star-export collisions by renaming at the owner and updating consumers, never with selective barrel rows.
- Never re-export symbols from another package; import them from the originating package.
- Export classes directly from their implementation files and expose every intentional top-level export through its environment barrel.
- Barrel every implementation class with constructor options per `.claude/rules/patterns.md` § Options and a runnable `@example`; omit a class only for a documented technical cause (such as a cycle) named in its TSDoc.

```ts
export * from './types.js'
export * from './constants.js'
export * from './errors.js'
export * from './validators.js'
export * from './helpers.js'
export * from './factories.js'
export * from './greeters/Greeter.js'
```

## System constraints

`AGENTS.md` § Design laws owns minimal-API, shim, polling, and product-policy laws.

- Across multiple backends, let each backend answer natively every operation its engine supports (filtering, ordering, paging, counting, aggregating, transactions).
- Run the single shared fallback engine only over parts a backend cannot answer natively, never where a native path exists.
- Centralize any pattern repeated twice; keep code generic and free of unrelated-project logic.
- Framework mechanism covers HMAC, CORS, parsing, sessions, cookies, CSRF, and static serving; product policy covers user models, login flows, and authorization.
