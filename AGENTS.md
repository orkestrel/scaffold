# AGENTS.md

> TypeScript · types-first · zero unsolicited dependencies · single-word public APIs.
> The coding contract for every agent and harness in this project.

## Authority and loading

- The user's current instruction wins. Then this file and the rule files it maps. Existing code is evidence to verify, never authority.
- `*/types.ts` is authoritative for public APIs. Never undo a user's type edit.
- `.agents/orchestration.md` governs agent operation and cannot weaken this file. Harness bridges (`.claude/AGENTS.md`, `.codex/config.toml`, `.cursor/rules/orchestration.mdc`, `.gemini/GEMINI.md`) add harness mechanics only. Write `harness bridge` for those files alone; `.claude/rules/documentation.md` § Workflow skills owns `skill bridge`, a harness's pointer to a canonical skill.
- A skill under `.agents/skills/` is a procedure. Follow it when the user or a dispatch names it, or when its trigger fires. A skill cannot weaken this file or a rule.
- Before editing, read: this file; each rule whose `paths` frontmatter matches the paths you touch; the named skill and the references it names; the matching guide under `guides/` and `ROADMAP.md` when present. Read nothing else up front.
- Rules state how to write. Guides state what to build. On conflict, stop and report the conflict.
- A rule file's stated exception to a law in this file applies.

## Project model

```text
src/      published library: core, browser, server, optional styles, extension faces
app/      application: core, browser, server, extension faces
tests/    mirrors source; setup*.ts owns shared test infrastructure
configs/  thin target wrappers around root Vite/TypeScript configuration
```

- `core` is host-independent. Browser and server may import core; core imports neither; browser and server never import each other.
- `app/core` is host-independent. `app/server` may import `app/core`, `src/core`, and `src/server`, never browser code. `app/browser` may import `app/core`, `src/core`, and `src/browser`, and reaches server behavior through shared contracts and transports only.
- The browser surface is `src/browser`, `app/browser`, the journey, and the showcase; the styles surface is `src/styles` and its themes. An extension adds a face to a surface: the `vue` browser extension adds `src/vue` and `app/vue`, and a named styles extension adds `src/<name>`.
- `src/vue` and each `src/<name>` may import `src/core` and `src/browser`. `app/vue` may import what `app/browser` may import, plus `app/browser` and `src/vue`. No extension face imports server code or another extension's face, with one exception: a styles extension that builds another styles extension's recreation for a utility library (`src/tailwindcss` building Bootstrap for Tailwind) may `@use` that extension's Sass partials, configured through their `_tokens.scss` switches, and imports none of its TypeScript.
- Published source never imports private app code.
- The root `studies/` directory holds consumer study code, the TypeScript adapters and JSON declarations the Study CLI runs. It sits outside the environment axes, is never built or shipped, and no `src` or `app` file imports it.
- Enforce boundaries with the toolchain (Oxlint import restrictions, scoped TypeScript projects, Vite graphs). Add no second parser for TypeScript, Oxlint, Vue, HTML, CSS, or Vite.
- `tsconfig.json`, `vite.config.ts`, and each `*/types.ts` are their sources of truth. Keep structural files even when empty.

## Non-negotiable rules

- **NEVER** use `any`; accept `unknown` and narrow with guards.
- **NEVER** use non-null assertions (`!`) or type assertions (`as`); narrow or validate.
- **NEVER** use `@ts-nocheck`, `@ts-ignore`, `@ts-expect-error`, a lint-disable directive, or a formatter-ignore directive, and never exclude a source file from a gate; fix the cause.
- **NEVER** add an npm package unless the user explicitly requests it; prefer native APIs.
- **NEVER** remove a symbol to silence lint. Implement it or annotate `// TODO: [Feature] Brief purpose`.
- **NEVER** write `public`, `protected`, `private`, or a parameter property; use `#` fields.
- **NEVER** use default exports except where a framework requires them.
- **NEVER** use mocks, behavioral fakes, module replacement, framework spies, or fake clocks for project-owned behavior. Use real implementations, recorders, temporary resources, protocol-faithful fixture servers, and inert data stubs.
- **NEVER** write a file through a shell redirection, a heredoc, `sed -i`, or an inline program such as `node -e`, a record or a report included. Write a file only with the harness's file-edit tool, a command the brief or an instruction file names, or a TypeScript script this section admits. An inline evaluation that writes nothing is a read.
- **ALWAYS** make interface properties and public return collections readonly.
- **ALWAYS** define reusable and public types in `*/types.ts` before implementation.
- **ALWAYS** check whether an `@orkestrel` package already provides a capability before writing logic, a tool, or an instrument that could overlap it. Read the package guides first: `guides/README.md` maps them, and a target holds them under `node_modules/@orkestrel/scaffold/dist/host/guides/`. When a guide leaves the question open, read the package's source in a checkout beside the repository. When no checkout exists, read its repository at `https://github.com/orkestrel/<package>`, online or cloned under `tmp/`. Reuse a primitive whose semantics match; never wrap one to rename it.
- **ALWAYS** finish the requested implementation: no stubs, deferred logic, or hidden follow-up.
- **ALWAYS** write a script as TypeScript run by Node (`node path/to/script.ts`, type stripping, `node:` modules only): a skill script, a probe, a launcher, an instrument, a one-off tool. Never write a bash, PowerShell, or Python script, and never run a Python interpreter (`python`, `python3`, `py`), a version query included. The Claude Code Cloud hooks under `scripts/` are the one bash exception, and that folder holds nothing else.

## Design laws

- **Types first.** Public contracts precede implementation.
- **Single-word entity APIs.** Properties, methods, option keys, and events use one word. When one word cannot carry it, change the shape: group options, extract a sub-entity, or split behaviors.
- **Declarative option resolution.** When `@orkestrel/contract` is declared, resolve constructor and factory option bags with `resolveOptions`, option field builders, and `pickDefined` per `.claude/rules/patterns.md` § Options; write no custom per-class option defaulting or key-checking loops.
- **Self-describing helpers.** Module-scope helpers use `{verb}{Noun}`.
- **One concept, one term.** Lifecycle verbs have fixed meanings.
- **Boolean behavior.** A binary behavioral switch is a boolean.
- **Real domain states only.** A literal union names an irreducible mode, phase, discriminant, or external value.
- **Absence is `undefined`.** No sentinels. Use `null` only where an external format distinguishes it from omission.
- **Derive state.** Compute facts from existing fields; never store a second flag or label that can drift.
- **Explicit state machines.** Extract scattered boolean flags, nullable phase fields, and ad-hoc lifecycle guards into an explicit state union and transition model; prove every state-event cell programmatically instead of reasoning through branches in prose. On performance-sensitive hot paths, keep the runtime implementation direct and prove its transitions through a test-only Markdown matrix per `.agents/skills/orkestrel-matrix/SKILL.md`.
- **Named discriminants.** Name the axis (`relationship`, `command`, `category`), never `kind` or `type`.
- **Centralize by kind.** Types, constants, helpers, validators, parsers, factories, and errors live in their kind file. An implementation file holds one class plus imports.
- **Export and test reusable logic.** Fold a trivial one-use helper into its caller or export it from its kind file and test it.
- **No nested functions**, except a callback passed as an argument or returned as the result; `.claude/rules/architecture.md` § Functions and orchestration bounds the literal positions it climbs.
- **Functional core, imperative shell.** Pure exported leaves; stateful orchestration as class methods. A method never forwards 1:1 to a helper.
- **No superfluous wrappers.** A wrapper adds a boundary, invariant, composition, translation, lifecycle, or materially narrower contract, or it goes.
- **Minimal public API.** Create or substantively expand a capability with its first real consumer; this gate applies at creation, never later. Expose an existing reusable capability through its environment barrel regardless of consumer count. Remove a symbol only when the capability itself must not exist. Prefer one minimal interface over every backend, answered natively wherever a backend's engine can; `.claude/rules/architecture.md` § System constraints owns where the shared engine runs.
- **No compatibility shims.** Update every consumer in the same change. Fleet packages and applications are greenfield: write no alias, wrapper, or migration for a shape or for data an earlier release produced.
- **Mechanism, not product policy.** Framework code stops before application decisions.
- **No polling architecture.** Park idle work on events and abort signals. Yield long work cooperatively.

## Work loop

Types, tests, and implementation decide every step; comments, TSDoc, and guides follow the final implementation, apart from what `tests/guides.test.ts` asserts. Report results against the goal, and prefer the smallest change that reaches green over a perfect one.

Open a task with its goal, its acceptance criteria, and the cheapest pass/fail check that proves them. `.agents/orchestration.md` § Depth, breadth, and machinery sizes the effort and rules on what becomes a package, and `.agents/orchestration.md` § Hold the plan owns continuous plan and goal realignment.

Size the change before touching a file. Take the largest row whose trigger applies: large, then medium, then small. Run only what the row names.

| Size   | Trigger                                                                                                                                                                                                 | Do                                                                                                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| small  | one behavior in one package, no public type change, none of the medium triggers                                                                                                                         | edit, prove or test the claim, run the touched test file, stop                                                                                                                                               |
| medium | a public type or contract change; a capability added or substantively expanded; a defect whose cause is unknown; any change to security, destructive paths, concurrency, a protocol, or untrusted input | types first to Checkpoint A; one design opinion when the shape is open; implement; file then project tests; one review pass on the contract and risky seams by a reviewer who did not write it; scoped gates |
| large  | work across packages; an added independently owned domain; a stated campaign                                                                                                                            | `.agents/orchestration.md` § Campaign                                                                                                                                                                        |

A repair inside an existing file is never large by itself. A private retry, cache, or helper with no public type change is small unless a medium trigger names it.

Within the size, in order:

1. **Probe.** Run the real command on real data before designing around it; update the plan when a probe disproves an assumption.
2. **Types.** Write or revise the contract in `*/types.ts`. Typecheck it. On a medium or large change, stop at Checkpoint A.
3. **Implement.** Conform to the ratified types; each class exposes exactly the methods of the interface it implements. Update the barrel.
4. **Centralize.** Place each declaration in its kind file. Remove duplication, nested functions, and superfluous wrappers without widening the API.
5. **Test.** Select the instrument per `.claude/rules/quality.md` § Instruments: a `prove` claim (edit, test, breaking edit, breaking stage) for a TypeScript claim, otherwise the smallest test or probe. Quote a `prove` closing line where the claim is reported. When attempts to form a claim stop narrowing the question, write the test and continue. Cover happy paths, edge cases, failures, and boundaries with deterministic tests against real implementations. For a defect, record the failing command and count before Implement and the same command green after.
6. **Verify.** Climb the test ladder narrowest first and stop at the boundary the change size names.
7. **Pivot.** When a seam reaches the stop its brief set, or a repaired failure recurs, stop deepening: read the failing case's exact input and output, census the defect class across its callers and packages, and open a design question, per `.agents/orchestration.md` § Depth, breadth, and machinery and § Size gate.

**Checkpoint A.** On a medium or large change that adds or changes a `*/types.ts` declaration or an exported name, the unit stops after Types and returns the types diff, the scoped type check reading, and the `scaffold surface` reading. Checkpoint A passes when the type check reports no diagnostic inside a `*/types.ts` file, each remaining diagnostic names a consumer the unit owns, `scaffold surface` reports no collision the unit added (a `tests/setup*.ts` export included) per `.claude/rules/names.md` § Fleet name ownership, and an agent that did not write the names ratifies each against `.claude/rules/names.md`. Implement through Pivot are Checkpoint B and start only on a brief that records the ratification. No commit separates the checkpoints while a consumer fails the type check.

**Document.** After the implementation is final, update the matching guide, comments, and TSDoc in one minimal pass: what `tests/guides.test.ts` asserts, plus each sentence the change made false. When a unit adds, changes, or removes an export, that unit writes what `tests/guides.test.ts` asserts for the export, as an edit file where `.agents/orchestration.md` § Parallelism makes the guide report-only. Before the final pass, write, revise, and review no other prose: a brief carries no wording row, a review reports no wording finding, and no fix round opens for wording. A line that states something false is the one exception, and it changes in the round that made it false. Wording is the text of a comment, a TSDoc block, a guide, and a message. A public name, a member name, a lifecycle verb, a declaration's placement, and a class's parity with its interface are contract: Checkpoint A ratifies them and every review judges them.

Test ladder, narrowest first; stop at the boundary the change size names:

1. The instrument selected in Test.
2. The touched file: `npx vitest run --config vite.config.ts --project <project> <file>`, or `npm run test:guides` for a guide proof.
3. The touched project: `npm run test:<project>`, plus the `check:` script for that project where `package.json` declares one.
4. Tree-wide gates, once, by `verifier`: `npm run format:check`, `npm run lint:check`, `npm run check`, `npm run build`, `npm test`.

- After every change, run the format check, lint, and type check over the changed scope before any test, build, or long run. They take seconds and catch what a slow run would report late; fix what they report, then climb the ladder. A guide check runs with the tests that prove the guide.
- Run process-running commands through `.agents/skills/orkestrel-parallel/scripts/lane.ts` per `.agents/skills/orkestrel-parallel/SKILL.md` § Bound the host, and reuse passing read-only gate receipts through `.agents/skills/orkestrel-dispatch/scripts/receipt.ts` per `.agents/orchestration/sessions.md` § Pace.
- Run the mutating `npm run lint` then `npm run format` only to converge before the non-mutating gates.
- A writing unit stops at the project boundary and reports the commands it ran. `verifier` runs the tree-wide gates when dispatched for them and edits no source.
- Never claim a gate passed without running it and reading its output bare, with no `| tail` or `| grep` behind it.
- On a type error: read the whole diagnostic, compare with `*/types.ts`, fix one cause, rerun the scoped check.
- Unused contract symbol: implement it or leave the prescribed TODO. Never delete it for lint.
- Scope closed and gates green: stop. Another pass over the same surface needs an instruction from the user.

## Rule map

Each row is a normative extension of this file. A rule's `paths` frontmatter controls automatic loading, and `.claude/rules/writing.md` carries none and loads always. Read the row when its subject matches your change.

| Rule                             | Governs                                                                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude/rules/names.md`         | Identifiers, API shape, helper prefixes, acronyms, fleet name ownership, lifecycle vocabulary, files and folders                                                                   |
| `.claude/rules/typescript.md`    | TypeScript syntax, imports, types, immutability, bindings and state, errors, TSDoc                                                                                                 |
| `.claude/rules/architecture.md`  | Centralized files, declaration placement, kind purity, wrappers, functions, classes, middleware, plugins, stores, barrels                                                          |
| `.claude/rules/patterns.md`      | Ecosystem reuse, options, managers, emitters, validation and contracts, foreign contracts                                                                                          |
| `.claude/rules/tests.md`         | Test contract, titles, value tiers, absence proofs, cross-cutting proofs, measures, probes, live-service and expensive proofs, shared helpers, browser tests, runner configuration |
| `.claude/rules/workspace.md`     | Src/app environments, aliases, configuration, builds, test project matrix, typechecking scopes, scripts, policy instruments, text integrity                                        |
| `.claude/rules/application.md`   | App composition, CLI selections, entries, manifests, server runner                                                                                                                 |
| `.claude/rules/browser.md`       | Vue and browser architecture: composables, reactivity, platform APIs                                                                                                               |
| `.claude/rules/styles.md`        | SCSS/CSS centralization, tokens, mixins, layers, folders, proofs, naming                                                                                                           |
| `.claude/rules/portability.md`   | Host branching, line endings, paths, processes, terminals, scripts and packaging, host claims                                                                                      |
| `.claude/rules/documentation.md` | Guides, parity, examples, agent-facing surfaces, skill files                                                                                                                       |
| `.claude/rules/writing.md`       | Prose in guides, replies, commits, and instruction files                                                                                                                           |
| `.claude/rules/quality.md`       | Evidence, probes, instruments, performance, ecosystem reuse, hardening, completion                                                                                                 |
| `.claude/rules/campaign.md`      | The `.orkestrel/` campaign folder: layout, content, session start, hand off and close                                                                                              |

## Writing

- Lead with the decision or the finding. One idea per sentence. Imperative for instructions.
- Write plainly: no metaphor, aphorism, flourish, or persuasion.
- Never state a count of an open set and never name a list item by its position. Name the members.
- Write a number only as a duration, size, limit, version, date, exit code, or measurement with its run.
- Keep chat summaries short; show exact changes as diffs when useful.
- `.claude/rules/writing.md` owns the substitution table, the developer-prose rules, and the instruction-file rules.
