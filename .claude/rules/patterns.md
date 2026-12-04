---
paths:
  - 'src/**/*.ts'
  - 'app/**/*.{ts,vue}'
  - 'tests/**/*.ts'
  - 'studies/**/*.ts'
---

# API pattern rules

These rules govern the shape of options, managers, emitters, and contracts, and the reuse check that precedes a new primitive. `.claude/rules/architecture.md` places the files; `.claude/rules/names.md` names the members.

## Declared ecosystem capabilities

`AGENTS.md` § Non-negotiable rules owns the reuse law. Before writing a guard, parser, combinator, outcome, safe exception boundary, contract shape/compiler, schema utility, error narrower, emitter helper, or other general primitive:

1. Check the stable `node:` modules and ECMAScript built-ins at the declared `engines.node` floor, and use the one whose semantics match, such as `parseArgs` from `node:util` for command-line flags.
2. Inspect `package.json`, the lockfile, vendored dependency guides, and exact installed declarations/exports.
3. Build a semantic overlap map between the proposed/local behavior and declared `@orkestrel/*` capabilities.
4. Keep local behavior only when it adds a real domain invariant, composition, projection, translation, or intentionally different contract.
5. Test the difference. Similar names are not proof of equivalent semantics.

## Options

- Top-level keys are single words.
- Group related settings beneath the configured entity noun; every leaf is one word.
- Never encode grouping through prefixes such as `serverPort` or `databasePath`.
- Reserve `on` exclusively for initial `EmitterHooks`.
- Explain short option keys in TSDoc `@remarks`, not through longer names.
- Give an entity class's constructor one `{Entity}Options` object, after at most one primary input or dependency the entity cannot exist without: `new Template(options)`, `new Agent(provider, options?)`. Never take a second positional value or a positional boolean; put each such setting in the options object.
- Give a value class built over one input that input alone, as a parsed document takes its source text.
- Give a `create{Entity}` factory the constructor's parameters when it passes them through. When it reads or derives the constructor's options first, give it the constructor shape over its own input: that input, then one options object, an `AbortSignal` included as its `signal` option. Keep the `create` verb either way; `.claude/rules/architecture.md` § Kind purity places every function returning a live entity in `factories.ts`.
- Give an error class its message first, then one options object carrying its `code` and `context`.
- When `@orkestrel/contract` `0.0.29` or later is declared, resolve constructor and factory option bags through `resolveOptions` (or `resolveOptionFields` when no cross-field `check` or `compute` runs) with `requiredOption`, `optionalOption`, `defaultOption`, `lazyOption`, `groupOption`, and `optionalGroupOption`, map refusals through `refuse` or `optionFaultToError`, and forward defined-only optional keys through `pickDefined` instead of writing per-implementation key-checking, defaulting, or `undefined`-stripping loops.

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

Managers expose one item and all items through singular/plural domain nouns:

```ts
entity(key): EntityInterface | undefined
entities(): readonly EntityInterface[]
```

Examples: `timeout(id)`/`timeouts()`, `agent(id)`/`agents()`.

### Batch operations

One single-word verb carries these overloads:

```ts
method(): void
method(id: string): boolean
method(ids: readonly string[]): boolean
```

- No argument applies to all.
- One id applies to one.
- An id list applies to those items and returns true only when all succeed.
- Never split into `methodAll`, `methodOne`, or `methodMany`.
- A manager that owns `clear` and a batch verb keeps both: `clear` resets the entity's state and emits one `clear`, and the no-argument batch verb applies the verb to every item and emits per item. They are different observable operations.
- When a single item type can itself be a list/open record, declare the array overload first and document how callers express one list-valued item.

## Stateful emitters

An entity with lifecycle transitions, constraints, or observable operations owns an emitter by composition:

1. Define `{Entity}EventMap` in `types.ts`.
2. Add `readonly on?: EmitterHooks<{Entity}EventMap>` and `readonly error?: EmitterErrorHandler` to options.
3. Add `readonly emitter: EmitterInterface<{Entity}EventMap>` to the interface.
4. Store `readonly #emitter: Emitter<{Entity}EventMap>` and expose it through `get emitter()`.
5. Initialize with both hooks and error handling: `new Emitter({ on: options?.on, error: options?.error })`. Positional constructors thread both values equivalently.
6. Emit directly with `this.#emitter.emit(...)`; do not add a guarded `#notify`.
7. Call `this.#emitter.destroy()` last in the entity's `destroy()`.

Never inherit from `Emitter`, write delegation boilerplate, or use `Omit` to reshape it.

### Listener isolation

- The emitter isolates each listener; one throw never prevents sibling listeners.
- It reports every listener throw to its own `(error, event)` error handler.
- It never rethrows a listener error.
- A throwing error handler is swallowed to prevent recursion.
- Never add `observerError` or another listener-failure event to a domain `EventMap`.
- A genuine domain I/O/transport `error` event is distinct and remains valid.

### Browser/DOM variant

In a pure browser-DOM environment where each entity already owns a host `Element`, the element may be the event host:

- emit a typed bubbling `CustomEvent` through shared dispatch helpers;
- subscribe with shared listener helpers;
- bind `options.on` through one `bindEventMap` helper.

Choose one event model per environment. `Emitter<TMap>` remains the default outside exclusively DOM-bound environments.

### Event maps

- Event names are single present-tense verbs or nouns: `start`, `connect`, `expire`, `exhaust`, `drain`, `chunk`.
- Never publish a generic `status` event carrying a transition value; publish each transition as its own event.
- Type errors as `unknown`.
- Use empty tuples for signals and labeled tuple elements for IDE clarity.
- Keep an entity's event map focused on the transitions and operations a consumer observes.

## Validation and contracts

Use these orthogonal contract mechanisms:

| Surface          | Contract                                                                      |
| ---------------- | ----------------------------------------------------------------------------- |
| `validators.ts`  | Total `is*` guards: `(unknown) => value is T`; no coercion/side effects       |
| `combinators.ts` | Build guards from guards: `arrayOf`, `recordOf`, `unionOf`                    |
| `parsers.ts`     | Flat coercers returning `T \| undefined`                                      |
| Shape DSL        | One `ContractShape` compiled into schema, guard, parser, and seeded generator |

- Use plain guards/parsers for small contracts.
- Use the shape DSL only when validation, serialization, and generation parity earns its complexity.
- When `@orkestrel/contract` is declared, use its exact installed guards, parsers, combinators, outcomes, `attempt` boundary, constructor option resolvers (`resolveOptions`, `pickDefined`, and option field builders), and shape DSL wherever their semantics match.
- A guard never throws for any input, including cycles, deep nesting, revoked proxies, throwing accessors, or exotic prototypes; return false.
- Recursive guards track ancestors and cap depth.
- Recursion enters only through an explicit lazy gate.
- Non-lazy structural cycles fail at build time, not runtime.
- Parse/guard soundness is mandatory:
  - guard-valid input is never rejected by its parser;
  - every parsed result satisfies its guard.
- Derive parser and guard from one source or test the round trip.

### Admission and refusal

- Choose a hand guard or a shape-derived guard by how often the check runs and the representation it reads: a hand guard with a directional parity test on a per-element path, a derived guard at a once-per-entity door, and a diagnostic computed only after a refusal.
- Admit an owned record from its raw form before any projection or fallback, so that corrupt-present stays apart from absent.
- When a person, a model, or a client authored a value, admit it whole against the contract this package owns for it: refuse the value when it omits a member the contract requires or carries a member the contract does not declare, and never remove a member to admit the rest. Apply § Foreign contracts, not this bullet, to a value another package publishes.
- When that contract is a compiled `@orkestrel/contract` contract, then from `@orkestrel/contract` 0.0.24 on, admit through the strict `admitValue` function and return its faults in the refusal, and admit through the `repairValue` function only at a door the repair exception in `.claude/rules/documentation.md` § Agent-facing surfaces covers; call the contract's `parse` method only to project an owned value outward.
- State shape soundness, lossless repair, and authoring validity as separate claims, and prove each at its own door.
- Treat persistence canonicalization as part of the declared identity round trip: when a store reorders or rewrites a value, compare identity by the value the declaration states.
- Make a refusal bound cover the ownership and capture work paid before validation: read the limit during capture, with one counter per door call.
- Report unread or unavailable evidence as unread, never as a false predicate or an empty success.
- Bind admission and approval to the exact operation and instance, and recheck that binding across every suspension and callback before dispatch.
- Name the actual commit boundary in a restore or continuation claim, partial commits included.
- Declare a parser's whole admitted language and its adjacent refusals, and prove them with a table of the class; never tune the parser example by example. On a parser change, run a seeded differential against its parent build, and read a passing suite as no evidence of what the change moved.
- Derive a decision from validated inputs; an editable prior result never substitutes for them.
- Project a value outward by its authorship and trust origin, and accept no authority channel from a client.
- When a handler acts on a resource a run selects, take the resource from the execution context that run supplies, accept it only as the instance the handler's own registry holds, and never read a pointer other runs share.
- When a list bounds what a run reads from a resource, hold every handler that reaches that resource to the same list at the call: refuse a member outside it with one text whether or not it exists, and pass the list into any operation that walks the resource.

### Foreign contracts

A value returned by an interface another package publishes is FOREIGN data. Own it, validate what you dereference, and narrow nothing.

- Enforce the published contract and no more: accept unknown members, accept any implementation the interface admits including a class instance, and check each member as its published type declares it. A member typed `number` is not checked as an integer.
- Reserve the exact-record guard for a record this package owns. Over a foreign interface it refuses values the interface permits and fails closed on a valid implementation.
- Narrow nothing in an ownership transform. Where the published contract is wider than the copy mechanism, seal the value in place rather than refusing it.
- Own a foreign value at arrival, validate the owned copy, and read the foreign object exactly once. Read count is this package's decision, so no result may depend on it.
- Validate only what the package dereferences from a union it must narrow. Own a wide foreign record it merely carries and leave it unvalidated. State that asymmetry on the option that admits the implementation.
