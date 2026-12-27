---
paths:
  - '**/*.{ts,tsx,mts,cts,vue}'
---

# Naming and API-shape rules

Names are public API; consumers must be able to predict them without documentation.

## Entity-scoped names: one word

Properties, getters, methods, option keys, and event names inherit context from their owning entity; use one descriptive word:

```ts
interface AgentInterface {
	readonly id: string
	readonly context: AgentContextInterface
	readonly status: AgentStatus
	generate(): Promise<string>
	stream(options?: AgentStreamOptions): AsyncGenerator<string, string>
	abort(): void
}
```

- Public properties and ungrouped option keys: one word.
- Public methods: one word (two only when no single verb is accurate).
- Grouped option keys: the configured entity noun, with one-word leaves.
- Events: one present-tense verb or noun.
- Private methods: as many words as name the step unambiguously, and no more.
- Standalone helpers, role-suffixed type names, and qualified constants are exempt from the one-word rule.

## Split instead of compounding

Compound entity members (`addTool`, `removeDocument`, `databasePath`, `serverTimeout`) indicate multiple entities or behaviors.

### Group options by entity

```ts
interface ServerOptions {
	readonly server?: { readonly port?: number; readonly timeout?: number }
	readonly database?: { readonly path?: string; readonly timeout?: number }
}
```

Never flatten grouped options into prefixed keys.

### Extract sub-entities

Move prefixed method families to a manager exposed as a noun (`context.instructions.add(input)`, never `context.addInstruction(input)`):

```ts
interface AgentContextInterface {
	readonly instructions: InstructionManagerInterface
	readonly documents: DocumentManagerInterface
	readonly tools: ToolManagerInterface
}
```

### Split behavioral variants

Split distinct algorithms into separate functions (`parseJSON(input)`, `parseYAML(input)`, `parseTOML(input)`) instead of a magic-mode parameter (`parse(input, format)`).

- Different value selects a different algorithm or work shape -> split.
- Different value selects data for the same operation (discriminants, error codes, uniform enums, key selectors) -> keep as data.

## Standalone helpers

Default module helpers to `{verb}{Noun}` (`generateId`, `computeHash`, `extractColumns`, `derivePhaseStatus`, `inferLanguage`, `normalizePath`, `sanitizeFilename`, `matchesGlobPattern`, `belongsTo`, `hasMany`).

- Permit a one-word helper only when meaning and arguments are unmistakable (`delay`, `clamp`, `tokenize`, `similarity`); reject vague names (`process`, `handle`).
- Promote a helper family growing around one shape into a class with one-word entity methods.
- Reserve each helper prefix for one project-wide meaning:
  - `extract*`: extracts structure.
  - `infer*`: derives.
  - `compute*`: calculates deterministically.
  - `matches*`: boolean predicate.
  - `build*`: assembles a composite value from parts (neither a `create*` factory nor a `*Of` combinator).
  - `read*`: reads from a live host object, stream position, or byte layout without coercing (returns or throws; coercers use `parse*`).
  - `resolve*`: picks effective value from options and defaults.
  - `scan*`: walks a structure and returns findings.
  - `describe*`: converts a finding into a human-readable message.
  - `normalize*`: returns canonical form of the same type.
  - `collect*`: gathers members into a collection.
  - `filter*`: returns matching collection members in order without mutating input.
  - `render*`: produces text or markup from a non-finding value.
  - `supports*`: capability predicate that narrows no type.

## General vocabulary

`AGENTS.md` § Design laws binds one term per concept, boolean switches, `undefined` absence, derived state, real domain states, and named discriminants.

- Describe what a thing is, not its implementation; prefer short common English without jargon or non-universal acronyms.
- Name properties as nouns, methods as verbs, accessors as bare nouns (never `get*`/`set*`), and booleans as assertions (`aborted`, `exhausted`, `expired`).
- Never alternate `count`/`length`/`size`/`total` or `abort`/`cancel`.
- Name the varying discriminant axis (`operation` and `via` beside those in `AGENTS.md`).
- Keep binary switches boolean (never `'continue' | 'halt'`); keep genuine discriminants, multi-state lifecycles, conventional pairs (`forward`/`reverse`, `and`/`or`), and external-spec literals as unions.
- Never end a word of a declared name in `ing` (exports, types, members, options, parameters, locals, private members, events, attributes, classes, files, and union string values).
- Name the outcome, the state, or the thing (`final`, `idle`, `active`, `FrameResult`), except:
  - a name that mirrors an outside format; cite that format in TSDoc where the name is public (`encoding`, `CONNECTING`);
  - an ordinary noun with no plain substitute (`string`, `binding`, `finding`, `heading`, `padding`, `warning`).
- Replace a lifecycle or condition word: `pending` -> `queued` or `unsettled`, `running` -> `active`, `stopping` -> `closed` or a flag for the owed step, `missing` -> `absent`, `remaining` -> `left`, `existing` -> `incumbent` or `previous`.
- Read the declaration before choosing the word. A replacement that states something false is worse than the old name.
- Transliterate mirrored external protocol fields, format fields, or engine pragmas into project casing and cite the source in TSDoc (`foreignKeys` -> `PRAGMA foreign_keys`, `keepAlive` -> Ollama `keep_alive`).
- Outside declared wire bodies, never use `kind`, `type`, or § Rejected naming words (for example, a CFB directory entry's object-type byte takes a named discriminant).
- A declared wire body transliterating an external format field-for-field keeps external field names (`type` and `kind` included) with the format cited in TSDoc; project into a separate domain type without those words.
- When a class replaces a published third-party class, keep every member, option, event, default, and value form that class documents, compound words included.
- Give an addition to such a class the form of its nearest documented member, and apply this file to every name the third party leaves open.

## Fleet name ownership

Every bare exported name (identifier alone, case-sensitive, across environments and declaration kinds) has one owning package across the `@orkestrel` fleet.

- Export each bare name from one environment per package; resolve intra-package duplicates by sharing in `src/core` or assigning distinct environment-specific names.
- Check added public names against the fleet with `scaffold surface` (enforced by `.claude/rules/policy.md` § Policy instruments).
- The `surface` rule grandfathers source names claimed by the target's own hosted guide or installed collision record (`manifest.json` in targets; `host.json` in scaffold).
- `surface` never grandfathers root `tests/setup*.ts` exports (vendored setup modules sit outside the inspected population).
- Resolve collisions in order:
  1. **Reuse before renaming:** if contracts match, delete the duplicate and import from the owner (declaring the dependency, or stop and report if unauthorized).
  2. **Subject keeps the name:** if contracts differ, leave the name with the owning domain package and rename the other for its specific contract (never vaguer).
  3. **Qualify rather than extract:** extract a shared package only with an interchangeability proof and authorized dependency; otherwise qualify in place and route extraction to a design round.
  4. **Close in code:** never suppress or edit vendored policy instruments; in scaffold, shrink `host.json` collisions and widen only for a declared rule-5 transfer keeper.
  5. **Transfer through a declared keeper:** register `{ name, keeper, item }` in `SURFACE_TRANSFERS` (`src/core/constants.ts`, one keeper per name) one scaffold release ahead.
- Under rule 5, the keeper exports the name, each giver migrates under rule 1, and scaffold deletes the transfer after the last giver publishes (refusing transfers whose keeper's guide alone claims the name).

## Acronyms

- Keep canonical initialisms (`JSON`, `HTTP`, `NDJSON`, `SSE`, `URL`, `URI`, `SQL`, `API`, `DB`, `TTL`, `UUID`, `RFC`, `JWT`) and proper brands (`SQLite`, `IndexedDB`, `GitHub`, `OAuth`).
- Preserve acronyms in PascalCase (`JSONSchema`, `HTTPServer`, `SQLiteDriver`); lowercase only leading acronyms in camelCase (`jsonValue`, `urlPath`, `parseJSON`, `compileSQL`).
- Keep `id`, leading `url`/`uri`, and domain folders (`http/`, `sqlite/`, `indexeddb/`, `websocket/`) lowercase; never title-fold acronyms (`Json`, `Http`, `Sqlite`).

## Type-level identifiers

| Kind                      | Required form                           |
| ------------------------- | --------------------------------------- |
| Behavioral interface      | `{Entity}Interface`                     |
| Options or config         | `{Entity}Options`                       |
| Creation input            | `{Entity}Input`                         |
| Outcome or output         | `{Entity}Result`                        |
| Execution context         | `{Entity}Context`                       |
| Event map                 | `{Entity}EventMap`                      |
| Union or enum-like        | `{Entity}{Noun}`                        |
| Plain non-behavioral data | `{Entity}`                              |
| Function type             | `{Entity}Handler` or `{Entity}Function` |
| Manager interface         | `{Entity}ManagerInterface`              |

- Never prefix interfaces with `I`, never pluralize type names, and reserve `Handler` for function types (never classes).

## Value-level identifiers

| Kind              | Required form                                             |
| ----------------- | --------------------------------------------------------- |
| Class             | PascalCase `{Entity}`                                     |
| Manager class     | PascalCase `{Entity}Manager`                              |
| Factory           | camelCase `create{Entity}`                                |
| Plugin factory    | camelCase `create{Entity}Plugin` or `create{Name}Plugins` |
| Guard             | camelCase `is{Condition}`                                 |
| Helper            | camelCase `{verb}{Noun}`                                  |
| Constant          | `UPPER_SNAKE_CASE` `{QUALIFIER}_{NOUN}`                   |
| Property or field | camelCase bare noun                                       |
| Method            | camelCase bare verb                                       |
| Boolean           | camelCase adjective or past participle                    |

## Fixed derivation/construction forms

- Every added name obeys its form's contract (`.claude/rules/architecture.md` § Kind purity notes retained exceptions `createWriteDirectory` and `isVacant`).
- `is*`: total `Guard<T>`; never throws; returns `false` off-shape.
- `parse*`: coercer returning `T | undefined` (never coerce in a guard).
- `create*`: entity or value factory per `.claude/rules/architecture.md` § Kind purity.
- `create*Plugin` / `create*Plugins`: plugin factory per `.claude/rules/architecture.md` § Plugins (never `register*` or `install*`).
- `*Of`: combinator named for its constituents (`arrayOf(guard)`, `boundsOf(min, max)`).
- `{noun}To{Noun}`: projection to a derived view (`definitionToSnapshot`).
- `*Shape`: `ContractShape` blueprint value, not a function or type.
- Leading `_`: intentionally unused binding only (callback conformance, rest omission, swallowed catch, unused loop variable), never privacy; remove unused parameters when signatures allow and justify rare `_` uses in `src/`.

## Tallies

- Use `count` for a lone unambiguous tally; when multiple tallies coexist, name each fact (`size`, `idle`, `active` or `count`, `active`) without exposing ambiguous `count` properties.

## Files and folders

| Kind            | Pattern                                                                            |
| --------------- | ---------------------------------------------------------------------------------- |
| Domain folder   | lowercase plural entity: `agents/`, `tools/`                                       |
| Implementation  | PascalCase entity: `Agent.ts`                                                      |
| Function module | camelCase function: `renderGrid.ts`                                                |
| Test            | source stem + `.test`: `Agent.test.ts`, `useTheme.test.ts`                         |
| Guide           | lowercase domain: `agents.md`                                                      |
| JSON file       | one lowercase word, optional dotted qualifier: `host.json`, `tsconfig.core.json`   |
| Fixture         | one lowercase word, else camelCase: `sourceManifest.txt`                           |
| Other file      | one lowercase word, optional dotted qualifier: `deps.sh`, `vite.journey.config.ts` |

- Name tracked files and folders without hyphens using the table's forms, except external conventions (`orkestrel-*` skills, `package-lock.json`), tool-fixed generated names, vendored mirrors, and `tmp/`.
- Paths under dot-folders (`.agents/`, `.claude/`, `.codex/`, `.cursor/`) follow harness naming rules instead (for example, `.agents/transports/claude-cli.md` avoids Claude Code's `claude.md` memory load).

## Fixed lifecycle vocabulary

| Verb      | Exact meaning                             |
| --------- | ----------------------------------------- |
| `start`   | Begin or restart                          |
| `stop`    | End permanently                           |
| `pause`   | Suspend resumably                         |
| `resume`  | Continue after pause                      |
| `skip`    | Mark intentionally unexecuted             |
| `abort`   | Cancel with signal propagation            |
| `clear`   | Reset state without destroying the entity |
| `destroy` | Tear down and release resources           |
| `execute` | Run primary work to completion            |

Never introduce synonyms (`cancel`, `reset`, `run`) for these meanings.

## Rejected naming

- Generic words: `data`, `info`, `item`, `thing`, `obj`.
- Type-encoded names: `nameString`, `countNumber`.
- Abbreviations: `cfg`, `doc`, `msg` (write `config`, `document`, `message`).
- `@internal` methods (use `#` privacy), compound entity members, and behavior-selecting magic strings.
