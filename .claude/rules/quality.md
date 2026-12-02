---
paths:
  - 'src/**/*'
  - 'app/**/*'
  - 'tests/**/*'
  - 'studies/**/*'
  - 'guides/**/*'
---

# Evidence, probes, and completion rules

These rules govern how a claim is established: the evidence read before a change, the probes and instruments that settle a question, performance measurement, and the completion check.

## Evidence before change

- Read the authoritative `types.ts` and the decision-bearing implementation first-hand. Delegate bulk reading, never the owning decision.
- Treat existing code, tests, `old/`, branches, and copied projects as evidence, not authority.
- Research when the user asks, when comparing an upstream or legacy implementation, or when current external behavior changes the design. Use primary sources for external capabilities and the installed declarations for dependencies. Separate verified fact from inference.
- A brief or ruling that restates or changes a pinned behavior cites the test that pins it and states what that test demands in the new state.
- A diagnosis that instruments a tracked file proves the instrumentation is gone by matching the file's digest before and after.
- For a broad API or production-readiness change, build a capability/defect matrix before editing. Every row ends as implement, repair, retain, or exclude with evidence. The matrix is the definition of done; fix it when the change starts. Record a finding outside it for the next matrix, or block on it when it stands above the change's release bar.

## Probes before arguments

- Settle a question about behavior by running it: what a function returns, what a config resolves to, whether a path is reached. Run before stating the belief.
- When the argument about a behavior grows past a few sentences, stop and run it.
- Label an unverified assertion as unverified. An unverified claim in a brief becomes the premise of every downstream unit.
- Bound a search before starting it: the benchmark, the population, or the row that ends it.
- A passing negative probe proves nothing until its input is shown to reach the code under test.
- A clean reproduction of a reported defect means your input was weaker than the reporter's; get theirs before ruling. An input the compiler rejects refutes that input, not the finding.
- "No tests found", an empty match, or a runner that resolved nothing reports on the harness. Confirm the probe was collected before reading a result.
- Prefer an observation to a derivation. When a measurement and an argument disagree, the argument is wrong until the measurement is shown broken.
- When a probe compares a candidate with its base, extract the base with the `git archive` command into its own tree under `tmp/probes/`, link the checkout's `node_modules` directory into that tree, run the same probe in both trees, and read each arm from the JSON file it writes.

## Instruments

- An instrument counts as evidence only after it has failed: pair every probe, comparison, or matrix with a negative control that must fail under the same conditions, drawn from outside the population the instrument covers and inside the domain the claim promises. A control that leaves that domain proves nothing about the instrument; prove that behavior under its own claim.
- When a TypeScript question can name a workspace project, a case (files plus a test), and a control (files, test, the stage it must fail at, and why), call the `prove` tool the `probe` MCP server registers. Quote its closing line (`receipt probe:<digest>:…` or `no receipt`) where the claim is reported. A `no receipt` line leaves the claim unproved; report the stage that refused.
- Call the `prove` tool only on a tree whose typecheck passes. When a contract edit leaves a consumer failing, call it after the consumers move.
- When the question supplies no project, no case, or no control, write a probe per `.claude/rules/tests.md` § Probes and report the probe's control and coverage.
- When a claim spans a multi-axis decision space or state-transition lifecycle, extract its explicit matrix under `tests/fixtures/matrices/<scope>.md` and verify transitions, reachability, deadlocks, conflicts, and parity programmatically per `.agents/skills/orkestrel-matrix/SKILL.md` with planted negative controls; reserve `prove` for the TypeScript contract or one isolated transition claim.
- When no `probe` server is registered, register one outside the repository in the harness's user or local MCP scope, pointing at `node_modules/@orkestrel/probe/dist/bin/main.js`, and start it in the repository whose projects the question names. A scaffold target holds no `.mcp.json`.
- When a question concerns what a rendered page shows or does, drive the page through the tools the `browse` MCP server registers and read what they return before arguing from source. Accept a surface through journey tests, never through a `browse` session; `.agents/skills/orkestrel-journey/references/recorded.md` rules how a recorded journey counts.
- When no `browse` server is registered and the workspace declares `@orkestrel/browser`, register one outside the repository in the harness's user or local MCP scope, running `node` with the argument `node_modules/@orkestrel/browser/dist/bin/main.js`, and start it in the repository root. Leave `BROWSE_ROOT` unset so the server writes under `tmp/browsers/`, and set `BROWSE_HEADLESS=false` only while a person watches the window. `guides/browser.md` § Register the browse binary with Claude Code lists every `BROWSE_*` variable.
- When the workspace builds the surface into a `showcase/<application>.html` page, serve that page before navigating: run the `build:showcase` script, or the `build:showcase:<framework>` script for a framework mode, then serve the `showcase/` directory with `npx vite preview --config configs/app/vite.showcase.config.ts` and navigate to the page by its file name. Never navigate to a `file:` URL; `browse` refuses every scheme but `http:` and `https:`.
- When the workspace builds no showcase page for the surface, or the question needs what one HTML file does not carry (a second route, a separately requested asset, or a source edit shown without a rebuild), start the `dev` script, or the `dev:<framework>` script for a framework face, and navigate to the address the script prints.
- When the surface calls an API, start every server it calls before navigating, each on a port apart from the page's server: a third-party backend by its own start command, and the project's `src/server` or `app/server` surface by the script that starts it, which is the `serve:build` script for `app/server`.
- Read a receipt as evidence about its claim, never as a gate result.
- When a question needs a CPU profile of code a Vitest `threads` project runs, such as the `probe` project, run Node with `--cpu-prof --cpu-prof-dir=<dir>` in the joined form and read the profile whose thread id, the segment before the sequence number in its file name, is not 0. Node writes one profile per thread and the main thread's holds none of the test code; Vitest passes `process.execArgv` to its workers, where a split `--cpu-prof-dir <dir>` fails the worker's start (read 2026-11-19 on Node 22.23.5 and Vitest 5.1.0).
- State the instrument's coverage beside its result. Match the instrument to the question: a text search reports on text; a claim about declarations or call sites needs the compiler or a parser.
- Report a question unanswered rather than answering it with a weaker instrument.
- When a verdict reads rows or numbers, refuse the verdict on an empty result or on a missing or non-finite number; never read either as zero or as a pass.
- Baseline a published-artifact claim against the published artifact (the tarball, the deployed asset). Prove a module cycle by loading the built entry points.
- When a reading grades answers against sealed labels, commit its pass, fail, and control conditions before its brief. Size it for its rarest class by enriching recorded strata, and seal each stratum's sampling rate with the labels. Commit the answers by digest before unsealing, and amend the seal only before a result exists. Keep every seal commit reachable from the default branch.
- Before sealing a stratified set, pilot each stratum outside the set to read how many of the units its floor counts one item yields, and size the stratum from that yield.
- When a stratum stays short of its floor after its reserve, draw one sealed top-up by the stratum's construction rule before the subject reads it. Then report the stratum as it reads.
- When a fault on the reference side surfaces after a result exists, amend the instrument only by a change decided from the reference side's data alone. Rerun every planted control under the amended instrument, and record the change as a post-result amendment.
- Before accepting a reading, commit its inputs and every script that drew, recorded, or rendered them.
- Promote an instrument that settled a claim into a test, with its control, before accepting the work it settled.
- Before novel mathematics, an algorithm, or a numerical change enters source, run it as a bounded micro-probe, short enough to rerun at every change to the mechanism, beside a null control and the incumbent method as a baseline control, and promote it only when the null control fails and the mechanism beats the incumbent.
- When a unit opens to promote a probe's mechanism, track the probe's generator in the repository first, and keep every generator whose numbers a record cites.
- Record each mechanism a control disproved in a tracked `KILL` ledger with that control's failing reading, and read the ledger before proposing a mechanism.

## Performance

- Keep runtime cost reasonable and measurable. When a change claims a cost or a gain in speed, name the instrument that reads it and report each reading with its run.
- Change code for speed only when a measurement shows a gain worth having under the heavy load that real pages or callers produce. Never justify a change with an invented load.
- Refuse a micro optimization (hoisting a small array, caching one cheap read, shaving a constant) unless its own measurement shows a gain worth having.
- Keep an algorithmic repair (a superlinear term, a repeated layout) when the measurement shows it.
- Before the run, size the fixtures, the sample count, and the threshold to the case, and state the reasoning and the result that makes the change worth keeping.
- Before setting a floor on a quality or cost reading, read the spread its setting shows under a small unrelated change, and set the floor outside that spread.
- Read the difference between methods against each side's reported uncertainty, and record no difference smaller than the result stated before the run.
- Report every measurement with the host's other load during the run, its memory and console counts included.
- When a brief changes a hot path, name a measured cost bar at the input limit, and read the cost there before acceptance: an ordinary-length test cannot read a superlinear term.
- Before a long measured run, rehearse it at full scale on its real inputs with the model or service taken out, and read the rehearsal's own cost, before spending the window. A review or a hand fixture does not stand in for that rehearsal.
- Compare two builds interleaved in one run under one host load, with `.agents/skills/orkestrel-harden/scripts/interleave.ts`. Read a published side from the published artifact, calibrate the run with identical sides, and bar the relative change, never an absolute reading from another moment.
- Price a cost over the caller's whole lifecycle and workload: construction, restoration, transfer, and decision beside the warm saving.
- Derive a cost stop from what the consumer spends around the cost, and state responsiveness and throughput as separate claims.
- Rule a cost finding advisory unless it shows its effect under a realistic load, and never carry an advisory into a fix brief as a required change; `.agents/skills/orkestrel-falsify/SKILL.md` § Verdict shape places it in a review lane's return.

## Ecosystem reuse

- Prove a semantic difference before keeping a local variant of an installed primitive, per `.claude/rules/patterns.md` § Declared ecosystem capabilities.
- Fix a reusable defect in the lowest package that owns the mechanism; keep product policy downstream.

## Production hardening

- Translate "enterprise-grade" or "production-ready" into a risk and seam matrix: inputs, states, failures, cleanup, cancellation, concurrency, resource ownership, untrusted boundaries, environment isolation, serialization, package consumption.
- Grade the matrix on coverage of applicable seams, not on further interleavings against a seam already proven.
- Test observable invariants at each seam with real implementations; use a dedicated real-service project for external behavior.
- Treat "works with an external client" as unproven until one representative real client has driven it end to end.
- Audit test discovery, counts, skipped and todo tests, cleanup, and assertion adequacy before acceptance. Coverage is not adequacy.
- Extract any lifecycle coordinated across boolean flags, nullable phase fields, statuses, or multiple doors into an explicit state union and transition matrix — or a test-only matrix on performance-sensitive hot paths — (`.agents/skills/orkestrel-matrix/SKILL.md`), and verify every state-event cell, reachability bound, and sink guard programmatically instead of tracing branches in prose.

## Completion

- Sweep centralization, wrappers, test helpers, and text integrity after implementation and before gates.
