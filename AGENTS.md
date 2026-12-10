# AGENTS.md

> TypeScript · types-first · zero unsolicited deps · single-word public APIs.

## Authority and loading

- User instruction wins, then this file and mapped rules. Verify existing code; never treat it as authority.
- `*/types.ts` owns public APIs; never undo user type edits. `.agents/orchestration.md` governs operation and cannot weaken this file.
- Harness bridges (`.claude/AGENTS.md`, `.codex/config.toml`, `.cursor/rules/orchestration.mdc`, `.gemini/GEMINI.md`) add mechanics only.
- Use `harness bridge` for those files; `.claude/rules/documentation.md` § Workflow skills owns `skill bridge`.
- Skills under `.agents/skills/` are procedures; follow when named or triggered; none weakens this file or a rule.
- Read this file, path-matched rules, named skill plus references, and the matching guide or `ROADMAP.md` before editing.
- Rules say how to write; guides say what to build. Stop on conflict. A rule file's stated exception to a law here applies.

## Project model

```text
src/      published library: core, browser, server, styles, extension faces
app/      application: core, browser, server, extension faces
tests/    mirrors source; setup*.ts owns shared test infrastructure
configs/  thin wrappers around root Vite/TypeScript config
```

- `core` is host-independent. Browser and server can import core; core imports neither; browser and server never cross-import.
- `app/core` is host-independent; `app/server` imports `app/core`, `src/core`, `src/server` only; `app/browser` imports `app/core`, `src/core`, `src/browser` only.
- Browser surface: `src/browser`, `app/browser`, journey, showcase. Styles: `src/styles`, themes. Extensions: `src/vue`, `app/vue`, `src/<name>`.
- `src/vue` and `src/<name>` import `src/core` and `src/browser`; `app/vue` also imports `app/core`, `app/browser`, `src/vue`.
- Extension faces import no server code or sibling face, except `src/tailwindcss` `@use`-ing Sass partials through `_tokens.scss` switches.
- Published source never imports `app/`. Root `studies/` holds consumer adapters; never build, ship, or import it from `src/` or `app/`.
- Enforce boundaries with Oxlint, scoped `tsconfig`, and Vite; add no second parser. `tsconfig.json`, `vite.config.ts`, and `*/types.ts` are truth; keep empty structural files.

## Non-negotiable rules

- **NEVER** use `any`; accept `unknown` and narrow with guards.
- **NEVER** use `!` non-null assertions or `as` type assertions; narrow or validate.
- **NEVER** use `@ts-nocheck`, `@ts-ignore`, `@ts-expect-error`, lint-disable, or formatter-ignore, or exclude source from gates.
- **NEVER** add npm packages unless explicitly requested; prefer native APIs.
- **NEVER** delete a symbol to silence lint; implement it or mark `// TODO: [Feature] Brief purpose`.
- **NEVER** write `public`, `protected`, `private`, or parameter properties; use `#` fields.
- **NEVER** use default exports unless required by a framework.
- **NEVER** mock, fake, spy, replace modules, or fake clocks for project code; use real code, recorders, temp resources, and fixture servers.
- **NEVER** write files through shell redirection, heredoc, `sed -i`, or `node -e`; use harness file tools, named commands, or admitted `.ts` scripts.
- **ALWAYS** make interface properties and public return collections `readonly`, and define reusable/public types in `*/types.ts` first.
- **ALWAYS** check `@orkestrel` packages before writing overlapping code (`guides/README.md`, `node_modules/@orkestrel/scaffold/dist/host/guides/`).
- When guides leave reuse open, check a sibling checkout or `github.com/orkestrel/<pkg>` under `tmp/`; reuse directly without renaming wrappers.
- **ALWAYS** finish requested work: no stubs, deferred logic, or hidden follow-ups.
- **ALWAYS** write scripts as Node TypeScript (`node path/to/script.ts`, type stripping, `node:` imports only); never write bash/PowerShell/Python or run Python (`scripts/` Cloud hooks are the sole bash exception).

## Design laws

- **Types first.** Contracts precede implementation.
- **Single-word entity APIs.** One word for properties, methods, options, events; reshape or extract when one word cannot fit.
- **Declarative options.** With `@orkestrel/contract`, use `resolveOptions`, option builders, and `pickDefined` per `.claude/rules/patterns.md` § Options. Write no custom per-class option defaulting or key-checking loops.
- **Self-describing helpers.** Module helpers use `{verb}{Noun}`. **One concept, one term.** Fixed lifecycle verbs.
- **Boolean behavior.** Binary switches are booleans. **Real domain states.** Literal unions name irreducible modes/phases/discriminants.
- **Absence is `undefined`.** No sentinels; `null` only for external format distinction.
- **Derive state.** Compute facts from existing fields; never store drifting duplicate flags or labels.
- **Explicit state machines.** Replace scattered flags/guards with state unions and transitions; prove hot paths with `.agents/skills/orkestrel-matrix/SKILL.md`.
- **Named discriminants.** Name the axis (`relationship`, `command`, `category`), never `kind` or `type`.
- **Centralize by kind.** Put types, constants, helpers, validators, parsers, factories, errors in kind files; one class per implementation file.
- **Export and test reusable logic.** Inline trivial one-use helpers or export from kind files and test them.
- **No nested functions**, except callbacks passed or returned (`.claude/rules/architecture.md` § Functions and orchestration).
- **Functional core, imperative shell.** Pure exported leaves; stateful orchestration in class methods (no 1:1 helper forwarding).
- **No superfluous wrappers.** Keep a wrapper only for a boundary, invariant, composition, translation, lifecycle, or narrower contract.
- **Minimal public API.** Add/expand with first consumer; export reusable items in barrels; prefer one native-backed interface (`.claude/rules/architecture.md` § System constraints).
- **Creation gate.** The first-consumer gate applies at creation, never later; remove a symbol only when the capability must not exist.
- **No compatibility shims.** Greenfield fleet: update all consumers together; zero aliases, wrappers, or legacy migrations.
- **Mechanism, not policy.** Stop before app decisions. **No polling.** Park idle work on events/abort signals; yield long work.

## Work loop

Types, tests, and code decide every step; prose follows final code except `tests/guides.test.ts`. Open with goal, criteria, cheapest proof; size first (largest wins):

| Size   | Trigger                                             | Do                                                        |
| ------ | --------------------------------------------------- | --------------------------------------------------------- |
| small  | one behavior, one package, no public/medium trigger | edit, prove/test claim, `T0`/`T1`, stop                   |
| medium | public types; API expansion; unknown bug; risk path | Checkpoint A; opinion; implement; `T0`/`T1`; review; `T2` |
| large  | cross-package; added domain; stated campaign        | `.agents/orchestration.md` § Campaign                     |

Single-file repairs or private helpers with no public type change are small unless a medium trigger applies. A risk path is wire, concurrency, destructive paths, or untrusted input. Steps in order:

1. **Probe.** Run real commands on real data first; update plan when a premise fails.
2. **Types.** Edit `*/types.ts` and typecheck; medium/large stops at Checkpoint A.
3. **Implement.** Match ratified types and interface methods; update barrels.
4. **Centralize.** Place in kind files; cut duplication, nested functions, superfluous wrappers.
5. **Test.** Pick instrument per `.claude/rules/quality.md` § Instruments (`prove` for TS, else smallest test/probe); log failing-first bug command.
6. **Verify.** Climb test ladder narrowest first to role/size stop.
7. **Pivot.** At seam stop or recurrence, read exact failing I/O, census class, open design question per `.agents/orchestration/plan.md`.

**Checkpoint A:** Stop after Types with diff, scoped typecheck, and `scaffold surface`. Pass: zero errors in `*/types.ts`, only owned-consumer errors elsewhere, zero added collisions (`names.md` § Fleet name ownership), peer ratification. Checkpoint B requires ratification; never commit broken consumers.

**Document:** Update matching guide, comments, TSDoc one time after final code for `tests/guides.test.ts` and false lines; export changes update guide rows (edit files if shared). No earlier wording reviews; names, members, verbs, placement, parity are contract.

Test ladder (`T0`–`T4`), narrowest first:

1. **`T0` (writer).** Scoped format check, lint, typecheck, plus `prove`/probe.
2. **`T1` (writer stop).** Touched test file (`npx vitest run --config vite.config.ts --project <project> <file>`) or `npm run test:guides`.
3. **`T2` (`verifier`).** Touched project (`npm run test:<project>`) plus declared `check:` script.
4. **`T3` (`verifier`).** Tree-wide gates one time (chunked through `lane.json`): `format:check`, `lint:check`, `check`, `build`, `test`.
5. **`T4` (`verifier`).** Live-service or expensive proofs per `.claude/rules/verification.md`.

- Run `T0` before tests/builds. Run processes through `lane.ts`; reuse receipts through `receipt.ts`.
- Run mutating `lint`/`format` only to converge. Writers stop at `T1`; `verifier` owns `T2`–`T4` and edits no source.
- Read gate output bare (no `| tail` or `| grep`). On type errors, compare full diagnostic with `*/types.ts`, fix one cause, recheck. Scope closed and green: stop. Another pass over the same surface needs user instruction.

## Rule map

Each row extends this file. `paths` frontmatter scopes loading; `.claude/rules/writing.md` loads always.

| Rule                             | Governs                                         |
| -------------------------------- | ----------------------------------------------- |
| `.claude/rules/names.md`         | Identifiers, API shape, helpers, fleet surface  |
| `.claude/rules/typescript.md`    | Syntax, imports, types, immutability, TSDoc     |
| `.claude/rules/architecture.md`  | Kind files, purity, wrappers, classes, barrels  |
| `.claude/rules/patterns.md`      | Reuse, options, managers, emitters, contracts   |
| `.claude/rules/tests.md`         | Test contract, titles, tiers, `setup*.ts`       |
| `.claude/rules/verification.md`  | Measures, probes, journeys, live `T4` proofs    |
| `.claude/rules/workspace.md`     | Src/app axes, layout, aliases, import bounds    |
| `.claude/rules/configuration.md` | `tsconfig`, `vite.config`, scripts, builds      |
| `.claude/rules/policy.md`        | Oxlint policy, sweep controls, text, staging    |
| `.claude/rules/application.md`   | App composition, CLI, entries, server runner    |
| `.claude/rules/browser.md`       | Vue/browser composables, reactivity, host APIs  |
| `.claude/rules/styles.md`        | SCSS/CSS tokens, mixins, layers, proofs, names  |
| `.claude/rules/portability.md`   | Host branching, paths, processes, packaging     |
| `.claude/rules/documentation.md` | Guides, parity, examples, agent/skill surfaces  |
| `.claude/rules/writing.md`       | Prose in guides, replies, commits, instructions |
| `.claude/rules/quality.md`       | Evidence, probes, instruments, perf, hardening  |
| `.claude/rules/campaign.md`      | `.orkestrel/` layout, deferrals, handoff        |

## Writing

- Lead with decision or finding; one idea per sentence; imperative for instructions; plain language without flourish.
- Name open-set members instead of counting or indexing by position. Use numerals only for durations, sizes, limits, versions, dates, exits, or cited runs.
- Keep chat summaries short; `.claude/rules/writing.md` owns substitutions, developer prose, and instruction directives.
