---
paths:
  - 'src/**/*'
  - 'app/**/*'
  - 'tests/**/*'
  - 'studies/**/*'
  - 'guides/**/*'
---

# Evidence, probes, and completion rules

Govern how claims are established: pre-change evidence, probes and instruments, performance measurement, and completion checks.

## Evidence before change

- Read authoritative `types.ts` and decision-bearing implementation first-hand; delegate bulk reading, never the owning decision.
- Treat existing code, tests, `old/`, branches, and sibling projects as evidence, not authority.
- Research primary sources for external capabilities and installed declarations for dependencies when asked or when external behavior alters design; separate verified fact from inference.
- Any brief or ruling changing pinned behavior cites the pinning test and states what that test demands in the updated state.
- When diagnosing by instrumenting a tracked file, prove removal by matching the file's digest before and after.
- For broad API or production-readiness work, fix a capability and defect matrix before editing; every row closes as implement, repair, retain, or exclude with evidence, deferring or blocking out-of-matrix findings by release bar.

## Probes before arguments

- Settle behavioral questions (return values, resolved config, path reachability) by running them before arguing past a few sentences.
- Label unverified assertions explicitly; bound every search before starting by benchmark, population, or closing row.
- A passing negative probe proves nothing until its input reaches the code under test; confirm collection before reading empty or "no tests found" output.
- Reproduce reported defects with the reporter's exact input strength; compiler-rejected inputs refute the input, not the defect.
- Prefer direct observation to derivation; when measurements and arguments disagree, distrust the argument until the measurement is shown broken.
- Compare a candidate with its base by extracting base with `git archive` under `tmp/probes/`, linking `node_modules`, running the same probe in both trees, and reading JSON outputs.

## Instruments

- An instrument counts as evidence only after failing on a negative control drawn outside its passing population and inside the claimed domain.
- For TypeScript claims with a project, case, and breaking control (files, test, failure stage, reason), call `probe` MCP `prove` on a typecheck-clean tree and quote its closing line (`receipt probe:<digest>:…` or `no receipt`).
- When a question lacks a `prove` project, case, or control, write a probe per `.claude/rules/verification.md` § Probes and report its control and coverage.
- For multi-axis decision spaces or state lifecycles, extract `tests/fixtures/matrices/<scope>.md` and verify transitions, reachability, deadlocks, conflicts, and parity per `.agents/skills/orkestrel-matrix/SKILL.md`.
- Pair matrix proofs with planted negative controls and reserve `prove` for TypeScript contracts or isolated transition claims.
- For multi-actor async interleavings (suspension points, leases, teardown or abort races, locks, `Atomics`), model-check `tests/fixtures/tla/<scope>.tla.ts` with `scanTLA` per `.agents/skills/orkestrel-tla/SKILL.md`.
- Register missing `probe` MCP servers in user or local harness scope pointing to `node_modules/@orkestrel/probe/dist/bin/main.js` (never commit `.mcp.json`).
- For rendered-page questions, drive pages through the `browse` MCP server before arguing from source; accept surfaces through journey tests (`.agents/skills/orkestrel-journey/references/recorded.md` rules recorded journeys).
- Register missing `browse` MCP servers (when `@orkestrel/browser` is declared) in user or local scope running `node node_modules/@orkestrel/browser/dist/bin/main.js` from repo root.
- Leave `BROWSE_ROOT` unset (`tmp/browsers/`) and set `BROWSE_HEADLESS=false` only while watched (`guides/browser.md`).
- Preview built showcases with `build:showcase` (or `build:showcase:<framework>`) and `npx vite preview --config configs/app/vite.showcase.config.ts` over `http:`/`https:`, never `file:` URLs.
- When no showcase covers the surface or live edits/routes are needed, start `dev` (or `dev:<framework>`) and start each required API server on its own port (`serve:build` for `app/server`).
- Treat a `prove` receipt as evidence for its claim, never as a gate result.
- For CPU profiles of Vitest `threads` projects, pass joined `--cpu-prof --cpu-prof-dir=<dir>` (split flags fail worker start on Node 22.23.5 and Vitest 5.1.0) and inspect non-0 thread-id profiles.
- Match instrument to question (compiler or parser for declarations and call sites, text search for text only) and state coverage beside results; report unanswered questions rather than using weaker tools.
- Refuse verdicts on empty results or missing/non-finite numbers; never read either as zero or pass.
- Baseline published-artifact claims against packed tarballs or deployed assets; prove module cycles by loading built entries.
- For sealed-label readings, commit pass, fail, control, and stratum sampling conditions before the brief, pilot strata to size yields, and draw at most one sealed top-up if short.
- Commit sealed answers by digest before unsealing, amend seals only before results exist, and keep every seal commit reachable from the default branch.
- Amend a post-result reference-side instrument fault only from reference-side data alone, rerun every planted control, and record the post-result amendment.
- Commit all reading inputs and generator scripts before accepting a reading; promote claim-settling instruments into tests with controls before acceptance.
- Run novel mathematics or algorithms as bounded micro-probes beside a null control and incumbent baseline; track generators before promoting mechanisms that beat the incumbent while failing the null control.
- Record every mechanism a control disproves as a tracked `KILL` ledger row carrying the bar and failing reading, and read that ledger before proposing a mechanism; a git-ignored scratch file is no reading.

## Performance

- Keep runtime cost measurable; name the instrument and cite the run behind every speed claim.
- Optimize only when measurements under realistic heavy load show a worthwhile gain; refuse unmeasured micro-optimizations while keeping measured algorithmic fixes.
- Declare fixtures, sample counts, and worth-keeping thresholds before running; set quality or cost floors outside measured noise spread under small unrelated edits.
- Compare method differences against reported uncertainty, ignore gains below pre-stated thresholds, and report host load (memory and console counts) beside every measurement.
- Set a measured cost bar at the input limit when changing hot paths so superlinear terms surface before acceptance.
- Rehearse long measured runs at full scale on real inputs with models or services removed to measure rehearsal cost before spending the window.
- Compare two builds interleaved in one run under one host load using `.agents/skills/orkestrel-harden/scripts/interleave.ts`, reading published sides from artifacts, calibrating identical sides, and barring relative change.
- Price cost across the caller's whole lifecycle (construction, restoration, transfer, decision) beside warm savings, separating responsiveness from throughput.
- Treat cost findings without realistic-load proof as advisory (`.agents/skills/orkestrel-falsify/SKILL.md` § Verdict shape), never mandatory fix-brief items.
- Write decision-record revert triggers as relative bars against the same-run baseline, reserving absolute limits for hard hardware or protocol ceilings; apply recalibrations per `.agents/orchestration/rounds.md` § Size gate.

## Ecosystem reuse

- Prove a semantic difference before keeping a local variant of an installed primitive per `.claude/rules/patterns.md` § Declared ecosystem capabilities.
- Fix reusable defects in the lowest owning package; keep product policy downstream.

## Production hardening

- Translate production-ready requirements into a seam matrix covering inputs, states, failures, cleanup, cancellation, concurrency, resource ownership, untrusted boundaries, isolation, serialization, and package consumption.
- Grade matrices on seam coverage rather than redundant interleavings on already-proven seams; prove observable invariants with real implementations and dedicated real-service projects.
- Treat external-client claims as unproven until one representative real client drives the surface end to end.
- Audit test discovery, counts, skips, todos, cleanup, and assertion adequacy before acceptance (coverage is not adequacy).
- Extract multi-flag or multi-door lifecycles into explicit state unions and transition matrices (or hot-path test-only matrices) per `.agents/skills/orkestrel-matrix/SKILL.md`, proving transitions and sinks programmatically.

## Completion

- After implementation and before gates, sweep owned files: centralize duplicates, cut wrappers and local test helpers, and check text integrity.
- In that sweep, write `abort` never `cancel`, split compound entity members, and clear `writing.md` § Substitutions terms.
