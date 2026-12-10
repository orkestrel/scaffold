---
paths:
  - '**/*.{ts,tsx,mts,cts,vue}'
---

# TypeScript rules

The non-negotiables and design laws in `AGENTS.md` apply without exception; this file adds TypeScript-specific laws.

## Syntax and imports

- Indent with tabs, use single quotes, and omit semicolons unless ASI requires one.
- Use explicit `.js` extensions on local ESM TypeScript imports.
- Place `import type` declarations before value imports with no blank lines between consecutive imports of the same kind.
- Narrow accepted `unknown` inputs with total guards rather than conditional property access.
- Avoid constructor parameter properties (any accessibility or `readonly` modifier on parameters); declare `#` fields and assign them in the constructor body.

## Types

- Define every reusable or public interface or type alias in the nearest authoritative `*/types.ts`.
- Type public collection properties and return values as `readonly T[]`, `ReadonlyMap<K, V>`, or `ReadonlySet<T>`.
- Mark every property of an interface or type-alias object literal `readonly` (`policy/no-mutable-property` enforces this in `src/` and `app/`, leaving inline parameter types alone).
- `as const` annotates a literal without overriding types: use it for literal unions, fixed tuples, and single-literal class fields (`readonly code = 'ABORT' as const` per `prefer-as-const`).
- Do not write `as const` on values whose contract is already declared (including union-typed fields); annotate the declaration instead.

## Immutability

- Never mutate caller-owned inputs (except § Bindings immutability exceptions for owning-operation logs and memos).
- Use copy-on-write for internal state; return copies or readonly views without leaking mutable internal references.

## Bindings

- **Variables.** Never use `var`, never reassign parameters or `catch` bindings (by `=`, compound operators, `++`/`--`, or destructuring), and declare bindings with `const` except where **Counted loops** admits `let`.
- Enforced by `no-var`, `prefer-const`, `policy/no-let`, `no-param-reassign`, and `no-ex-assign`.
- **Counted loops.** Declare a `for (…; …; …)` index with `let` in the head when only the update clause writes it; an unwritten bound can sit beside it.
- Declare a loop accumulator with `let` and an initializer directly before an unlabeled counted loop (only variable declarations between), written only in that loop body and read only in or after it.
- Never write an index or accumulator inside a nested function or class, never write an accumulator inside `while`, `do…while`, or `try`, and never read an accumulator from a nested function or class.
- Write a counted loop only when its body indexes a typed array, an array, or a string; iterate everything else with `for…of` (over `entries()` or an iterable).
- **Derivation.** Outside counted-loop accumulators, derive values with expressions (`some`, `every`, `find`, `filter`, `map`, `reduce`, conditionals) or `{verb}{Noun}` helpers.
- Build text with `join` or template literals, never incremental string folds.
- **Try results.** Return a value produced inside `try` through a helper function; treat a log appended inside `try` under **Lists and logs**.
- **Running values.** Never carry a flag, counter, sum, most recent value, one-slot cell, or incremental text by mutating a record, array, `Map`, `Set`, or recorder (including through a parameter or `reduce` accumulator).
- Treat single-entry positional reads (`cell[0]`, `cell.at(-1)`, `const [entry] = cell`, `values().next()`, `keys().next()`) as one-slot cells; derive them or place them under **Per-call state** or **Entity state**.
- **Lists and logs.** Derive lists with `map`, `filter`, or `flatMap`, and lookups with `new Map(…)` or `new Set(…)`.
- When a loop awaits, yields, or depends on prior steps, append each step's readonly result to a loop-owned log and derive aggregates from the log:
  - Allow only the loop's own ordered steps or one event source's callbacks to append; concurrent async paths require **Per-call state**.
  - Steps can read the preceding record and carry an aggregate derived from it, appending each record final (never replace, remove, or extend an earlier record's text).
  - Never treat a log or step-keyed `Map` read only for its last entry or length as a log (trace reads through aliases and callers; passing or returning the log is not a history read).
- **Exemptions** from **Running values**, **Lists and logs**, and **Per-call state**:
  - Traversal worklist (`Array`, `Set`, `Map`) where visiting a node can enqueue multiple successors (directories, dependencies, amendments, child processes).
  - A single-successor chain is a cursor, not a worklist; walk it with bounded recursion or a per-call iterator `#` field.
  - Traversal visited-membership `Set` or `Map` preventing revisits or tracking reachability.
  - Memo `Map` caching results by input or identity key within one operation, writing each key once and never mutating stored values (never keyed by step index).
  - Straight-line non-loop branch appends to a list or record writing each entry once.
  - Required platform-API writes (`process.exitCode`, DOM properties, Vue `ref` values) and single-write construction of cyclic or sparse fixtures.
  - Preallocated typed arrays written once per index in order for byte APIs (`zlib`, PNG, `Buffer`) or counted-loop outputs.
  - Null-prototype records (`{ __proto__: null }`) created and filled once per key in a function-owned counted loop before returning or freezing (never caller-passed records).
  - Cyclic traversal copies created before visiting members, with each own property written once by its owning step.
  - Counted-loop indices and accumulators admitted under **Counted loops**.
- **Per-call state.** Keep non-log state mutated across awaits or callbacks of one call in `#` fields of a short-lived call entity, or collect concurrent pool paths with `Promise.all`/`Promise.allSettled`.
- Treat call-owned iterators and `AbortController` instances as per-call entities for their protocols, cursors, and aborts, never plain collections.
- Judge lifetime against the call or bound unit: an owner serving multiple calls or units is long-lived.
- **Entity state.** Keep state outliving one call in `#` fields on its owning class, never in closure-captured mutable collections (see `browser.md` for composables and `architecture.md` § Middleware for middleware).
- **Call slots.** In long-lived entities, never store an in-flight call's entity, context, promise, or scratch value in a `#` field set on start and cleared on settle, even with overlap refusals.
- Reach in-flight call entities through **Registries** instead; bound values and latches are distinct from call slots.
- **Unit resets.** Never let a bind or release method reset another `#` field (by reassignment or clearing a collection) to hold the next unit's state; keep unit-lifetime state in `#` fields of the bound value.
- **Bound values.** When a long-lived entity binds one unit at a time (goal, session, lease) stored nowhere else, hold it in one `#` field typed `T | undefined`:
  - Throw if already set and publish the incoming value before the first suspension (keep async init in the bound value); on `start` restart, end the old value and publish before awaiting its end.
  - Clear back to `undefined` only in a later independent call (`clear`, unit end, teardown), never in the binding call's own settle path or registered cleanup.
  - Narrow `T | undefined` before present use (throw, branch, optional chain) or forward through an absence-admitting contract.
  - Hold multiple concurrent bound units in a keyed registry; selections of existing entries and one-time latches are not bound values.
- **Registries.** Track in-flight calls, streams, tickets, or concurrent bound units in a `readonly` `#` `Set` or `Map`: add on start, delete on every settling path (even when emptying), and bulk-clear only in teardown.
- Apply **Registries** only to in-flight operations or bound units, never to manager populations, subscriptions, caches, or persisted records.
- Read a registry by `size`, iteration, or key; take an entry by position only when add-refusals cap size at one and empty reads are handled.
- **Immutability exceptions.** Mutating membership of an admitted `readonly` `#` registry, appending to an owning operation's log, and inserting into its memo are permitted exceptions to § Immutability.

## Errors and outcomes

| Condition                            | Required strategy                           |
| ------------------------------------ | ------------------------------------------- |
| Programmer error or invalid argument | Throw an `AppError`                         |
| I/O, network, or external operation  | Return `Result<T, E>` or throw consistently |
| Optional missing lookup              | Return `undefined`                          |
| Invalid input inside a guard         | Return `false`; never throw                 |

Write agent-facing refusal messages per `.claude/rules/documentation.md` § Agent-facing surfaces. Reuse declared outcome contracts; define `Result` once in `types.ts` only when no declared contract exists:

```ts
interface Success<T> {
	readonly success: true
	readonly value: T
}

interface Failure<E> {
	readonly success: false
	readonly error: E
}

type Result<T, E = Error> = Success<T> | Failure<E>
```

- Construct and narrow local `Result` values through centralized environment helpers; expose a machine-readable `code` and optional `context` on error classes.
- Ship every public error class with a cross-copy guard (such as `isAppError`) matching branded instances and subclasses across copies, formats, or bundles, and rejecting non-matches and transparent `Proxy` wrappers.
- Never implement an error guard with `instanceof` or `isInstance` against the class; treat the brand as recognition, not proof the constructor ran.
- Brand public error classes with `Symbol.for('<package>.<ClassName>')` (rename key atomically with the class, keeping no legacy key).
- In the constructor, define an own non-enumerable, non-writable brand property whose value is `this` (preserving subclass identity and rejecting transparent `Proxy` forwarding).
- In the guard, require an `Error` instance whose prototype is not `Error.prototype`, the own brand equal to the tested value, and a declared `code` when defined (never check `name`).
- Validate every other declared error member per `.claude/rules/patterns.md` § Validation and contracts across all admitted values (class instances and callables included).
- Check `@orkestrel/contract` member types (JSON values, faults, arrays) through that package's guards (accepting any valid `number`), reading `INTRINSICS` inside `holds` when declared.
- Prove each error guard in `tests/distribution.test.ts` across two distinct packed copies (`require` vs `import` when both ship, and installed vs copied path) with pairwise-distinct constructors.
- In that distribution proof, assert subclass pass and refusals for unbranded look-alikes, transparent `Proxy` wrappers, and plain branded objects.

## TSDoc

- Document every public export with TSDoc (package guides derive from it): one-sentence summary, `@param`/`@returns`/thrown lines only where signatures leave meaning open, and a short `@example` showing call and result.
- Open the first sentence with a third-person `-s` verb (`Creates`, `Returns`, `Checks whether`) without repeating the symbol's name.
- `policy/no-malformed-summary` enforces that opener over exported doc blocks; review plural nouns such as `Files` by hand.
- Write boolean parameters as "If `true`, …; if `false`, …", boolean returns as "True if …; false otherwise", defaults as "Default: …", and throws as "Thrown when …".
- State prerequisites and failure behavior where present; write `@deprecated` with replacement first, then reason.
- Document an options object as one `@param` and describe its short keys under `@remarks`.
- Use single-line `//` comments for private methods and overload notes; never document speculative behavior and never use `@internal` (use `#` fields and methods).
