---
paths:
  - 'src/**/*.ts'
  - 'app/**/*.{ts,vue}'
  - 'tests/**/*.ts'
  - 'studies/**/*.ts'
---

# API pattern rules

Govern the shape of options, managers, emitters, and contracts, and the reuse check preceding an added primitive. See `.claude/rules/architecture.md` for placement and `.claude/rules/names.md` for naming.

## Declared ecosystem capabilities

`AGENTS.md` § Non-negotiable rules owns the reuse law. Before writing a guard, parser, combinator, outcome, safe exception boundary, contract shape or compiler, schema utility, error narrower, emitter helper, or other general primitive:

1. Check stable `node:` modules and ECMAScript built-ins at the declared `engines.node` floor and use matching semantics (such as `parseArgs` from `node:util`).
2. Inspect `package.json`, the lockfile, vendored dependency guides, and installed declarations and exports.
3. Map semantic overlap between the proposed behavior and declared `@orkestrel/*` capabilities.
4. Keep local behavior only when it adds a real domain invariant, composition, projection, translation, or distinct contract.
5. Test the difference; similar names do not prove equivalent semantics.

## Options

- Keep top-level option keys single words and group related settings under the configured entity noun with one-word leaves (never prefixed keys such as `serverPort` or `databasePath`).
- Reserve `on` exclusively for initial `EmitterHooks`; explain short option keys in TSDoc `@remarks` rather than longer names.
- Give an entity class constructor one `{Entity}Options` object after at most one primary required input (`new Template(options)`, `new Agent(provider, options?)`).
- Never take a second positional value or positional boolean in a constructor; place each such setting in the options object.
- Give a value class built over one input that input alone (such as a parsed document taking its source text).
- Give a `create{Entity}` factory the constructor's parameters when passing through, or its own primary input followed by one options object (`AbortSignal` included as `signal`) when deriving options first.
- Keep the `create` verb either way (`.claude/rules/architecture.md` § Kind purity places every entity-returning function in `factories.ts`).
- Give an error class its message first, then one options object carrying `code` and `context`.
- When `@orkestrel/contract` `0.0.29` or later is declared, resolve constructor and factory option bags with `resolveOptions` (or `resolveOptionFields` when no cross-field `check` or `compute` runs).
- Use `requiredOption`, `optionalOption`, `defaultOption`, `lazyOption`, `groupOption`, and `optionalGroupOption`, map refusals with `refuse` or `optionFaultToError`, and forward defined keys with `pickDefined`.

```ts
interface ServerOptions {
	readonly on?: EmitterHooks<ServerEventMap>
	readonly error?: EmitterErrorHandler
	readonly server?: { readonly port?: number; readonly timeout?: number }
	readonly database?: { readonly path?: string }
}
```

## Managers

### Accessors

Expose one item and all items through singular and plural domain nouns (`timeout(id)`/`timeouts()`, `agent(id)`/`agents()`):

```ts
entity(key): EntityInterface | undefined
entities(): readonly EntityInterface[]
```

### Batch operations

One single-word verb carries these overloads:

```ts
method(): void
method(id: string): boolean
method(ids: readonly string[]): boolean
```

- No argument applies to all; one id applies to one; an id list applies to those items and returns `true` only when all succeed (never `methodAll`, `methodOne`, or `methodMany`).
- Keep both `clear` and a batch verb when a manager owns both: `clear` resets state with one `clear` event, while the no-arg batch verb operates per item and emits per item.
- When a single item can itself be a list or open record, declare the array overload first and document how callers pass one list-valued item.

## Stateful emitters

Compose an emitter into entities with lifecycle transitions, constraints, or observable operations:

1. Define `{Entity}EventMap` in `types.ts`.
2. Add `readonly on?: EmitterHooks<{Entity}EventMap>` and `readonly error?: EmitterErrorHandler` to options.
3. Add `readonly emitter: EmitterInterface<{Entity}EventMap>` to the interface.
4. Store `readonly #emitter: Emitter<{Entity}EventMap>` and expose it through `get emitter()`.
5. Initialize with `new Emitter({ on: options?.on, error: options?.error })` (thread both in positional constructors).
6. Emit directly with `this.#emitter.emit(...)`; never add a guarded `#notify`.
7. Call `this.#emitter.destroy()` last in `destroy()`.

Never inherit from `Emitter`, write delegation boilerplate, or reshape it with `Omit`.

### Listener isolation

- Isolate each listener so one throw never blocks sibling listeners; report listener throws to `(error, event)` and never rethrow them.
- Swallow errors thrown by the error handler to prevent recursion; never add `observerError` to a domain `EventMap` (genuine I/O or transport `error` events remain valid).

### Browser/DOM variant

In exclusively DOM-bound environments where each entity owns a host `Element`, that element can host events (use `Emitter<TMap>` elsewhere):

- Emit typed bubbling `CustomEvent` instances through shared dispatch helpers, subscribe with shared listener helpers, and bind `options.on` through one `bindEventMap` helper.

### Event maps

- Name events as single present-tense verbs or nouns (`start`, `connect`, `expire`, `exhaust`, `drain`, `chunk`); emit each transition separately rather than a generic `status` event.
- Type errors as `unknown`, use empty tuples for bare signals and labeled tuples for arguments, and focus maps on consumer-observable operations.

## Validation and contracts

| Surface          | Contract                                                                        |
| ---------------- | ------------------------------------------------------------------------------- |
| `validators.ts`  | Total `is*` guards: `(unknown) => value is T`; no coercion or side effects      |
| `combinators.ts` | Guard combinators: `arrayOf`, `recordOf`, `unionOf`                             |
| `parsers.ts`     | Flat coercers returning `T \| undefined`                                        |
| Shape DSL        | Single `ContractShape` compiling to schema, guard, parser, and seeded generator |

- Use plain guards and parsers for small contracts; use the shape DSL only when validation, serialization, and generation parity earns its complexity.
- When `@orkestrel/contract` is declared, use its guards, parsers, combinators, outcomes, `attempt` boundary, option resolvers (`resolveOptions`, `pickDefined`), and shape DSL whenever semantics match.
- Guards never throw for any input (cycles, deep nesting, revoked proxies, throwing accessors, exotic prototypes); return `false`.
- Recursive guards track ancestors, cap depth, and enter recursion through an explicit lazy gate so non-lazy cycles fail at build time.
- Enforce parse/guard soundness (derive from one source or test round trips): every guard-valid input parses, and every parsed result satisfies its guard.

### Admission and refusal

- Choose hand guards (with directional parity tests) for per-element hot paths and shape-derived guards for once-per-entity doors; compute diagnostics only after refusal.
- Admit owned records from raw form before projection or fallback so corrupt-present stays distinct from absent.
- Admit authored values (person, model, client) whole against this package's contract: refuse missing required or undeclared extra members without stripping (use § Foreign contracts for other packages' values).
- For compiled `@orkestrel/contract` (`0.0.24`+) contracts, admit through strict `admitValue` returning faults; use `repairValue` only at documented lossless doors (`.claude/rules/documentation.md` § Agent-facing surfaces).
- Enforce identical fail-closed fault-latch, state-zeroing, and option-refusal invariants across sub-threshold inline paths, recycled slots, and proxy forwarders; refuse any unsupported option with an explicit error.
- Call a compiled contract's `parse` method only to project an owned value outward; prove shape soundness, lossless repair, and authoring validity separately at their own doors.
- Treat persistence canonicalization as part of the identity round trip; enforce ownership and capture bounds during capture with one counter per door call.
- Report unread or unavailable evidence as unread, never as `false` or empty success.
- Bind admission and approval to the exact operation and instance, rechecking across every suspension and callback before dispatch; name exact commit boundaries (partial commits included) in restore claims.
- Declare a parser's full admitted language and adjacent refusals and prove them with a class table; run a seeded differential against the parent build on parser changes.
- Derive decisions from validated inputs rather than editable prior results; project values outward by authorship and trust origin without accepting client authority channels.
- Obtain run-selected resources from the run's execution context and verify membership in the handler's own registry rather than shared pointers.
- Enforce resource allowlists uniformly across every handler and traversal call, returning one uniform refusal text for any excluded member whether or not it exists.

### Foreign contracts

Values returned by another package's interface are FOREIGN data: own them, validate only what you dereference, and narrow nothing.

- Enforce only the published contract: accept unknown members and any admitted implementation (including class instances), checking members at their declared types (do not narrow `number` to integer).
- Reserve exact-record guards for records this package owns; over foreign interfaces they reject valid implementations.
- Narrow nothing in ownership transforms; when the contract is wider than the copy mechanism, seal in place instead of refusing.
- Own a foreign value at arrival, validate the owned copy, and read the foreign object exactly once so no result depends on read count.
- Validate only fields dereferenced from narrowed unions; own wide foreign records carried opaquely without validating them, and document that asymmetry on the admitting option.
