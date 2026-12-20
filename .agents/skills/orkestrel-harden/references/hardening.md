# Production hardening

This reference governs a hardening selection: the package's bounds, the risk and seam matrix, sweep plans, claim classes, slice briefs, class sweeps, deferral trigger reviews, real-implementation testing, live-service tests, lifecycle pressure, holding the bounds, security paths, the test audit, and generated outputs.

## Build the risk and seam matrix

Draw the matrix inside the package's bounds: the contract its types and guide promise and the hosts it supports. A boundary the package crosses but does not own (the host filesystem's locking and handle semantics, a runtime's scheduling, a harness's sandbox, a scanner's hold on a file) enters the matrix only as the contract's promise about it: what the package does when that boundary fails, never how the boundary behaves.

List every boundary where the contract's assumptions can fail:

- public inputs and option combinations;
- empty, missing, minimum, maximum, overflow, `NaN`, infinity, and signed-zero values;
- invalid state transitions and repeated lifecycle operations;
- partial work, abort, timeout, retry, pause/resume, stop/destroy, and cleanup;
- concurrency, reentrancy, ordering, idempotency, fairness, and backpressure;
- filesystem, process, socket, protocol, browser, model, and network boundaries, each marked owned or not owned;
- malformed or unexpected strings, paths, headers, frames, JSON, prototypes, getters, and proxies;
- resource ownership, leaks, teardown, and pressure;
- environment isolation, and the contract's refusal or degradation on an unsupported host;
- serialization, restore, public exports, and consumer ergonomics.

For each applicable seam, state the invariant, the failure mode, the observable result, the proving test, and whether the package owns the boundary. Omit irrelevant generic cases rather than creating meaningless tests. Where a module coordinates a lifecycle across co-occurring boolean flags, nullable phase fields, status fields across handlers, or multiple entry doors, extract that implicit state machine into an explicit state-transition matrix per `.agents/skills/orkestrel-matrix/SKILL.md` and run `scanMatrixTransitions`, `traceMatrix`, and case parity checks so every `(state × event)` cell is verified programmatically.

## Plan each sweep

- Record in `plan.md` the defect and capability matrix, per-file rubric, claim classes, decision-matrix list, release bar, `## Deferrals`, and file-disjoint slices drawn from open rows.
- Compose each file's rubric from `AGENTS.md`, its matching `.claude/rules/*`, its governing skills, and the evidence, performance, and hardening rules of `.claude/rules/quality.md`.
- Size each slice so one closed-shape writer reads every owned file, rubric row, and matrix row in one context; split a slice that exceeds it.
- Set the release bar before the first sweep: a finding blocks when it falsifies a contract promise, leaves that promise's proof unable to fail, violates a rubric rule beyond wording, or misses a declared performance bar.
- Read `.orkestrel/<package>/kills.md` before scheduling a mechanism, and list its matching rows in the slice brief as refused proposals.

## Class each claim

- Class a claim as closed-world when its domain partitions into enumerable input, state, or ordering classes: contracts, types, path and trust boundaries, protocols, lifecycles, and resource ownership.
- Settle a closed-world claim on a complete boundary table or `orkestrel-matrix` state matrix, a case for every cell, and a mutation probe its proof catches on each load-bearing line.
- Class a claim as open-ended when its domain cannot be enumerated: natural-language phrasing, table and layout heuristics, ranking, and model output.
- Settle an open-ended claim on a committed fixed corpus, an independent oracle, negative controls, and a pass bar declared before the reading; report the baseline's reading beside it.
- State an open-ended claim as the corpus reading meeting its bar, never as a universal over the domain; an imagined input outside the corpus falsifies nothing.
- Split an open-ended subject's deterministic promises (totality, refusal, bounded cost, text integrity) into closed-world claims.
- Add an input to the corpus only when a real consumer, an oracle source, or a defect report supplies it; then rerun the baseline and the candidate over the amended corpus.

## Brief each slice

- Carry in each brief one slice, its open rubric and matrix rows, its `orkestrel-matrix` decision matrices, its locked rows, and every vendored `HOST_PATHS` file as off-limits.
- Audit before editing: read every owned file in full against every assigned row, following the `orkestrel-falsify` skill's reference Scoped compliance audit § Pass order.
- Repair each defect inside the ratified contract with red-then-green proof, and measure cost per `.claude/rules/quality.md` § Performance before any optimization.
- Return one line per assigned row: compliant with evidence, repaired with its receipt, or escalated with the failing input; read a missing line as an open row.
- Escalate instead of editing when a row needs a contract change, an added mechanism, a seam ruling, or a file outside the slice; route it per `.agents/orchestration/engines.md` § Routing.

## Sweep a defect class

- When a finding's pattern can recur in a sibling, stop per-file repair and define the class by the violated invariant, covering every input family, state field, and entry door that reaches it.
- In the same run, census the whole target with an AST query for a code-shaped class, or with `.agents/skills/orkestrel-scout/scripts/map.ts --census` for a text-shaped class, and certify the census with a negative control.
- Record every census member in `plan.md` as repair, retain, or exclude with a reason, and repair the population in one sweep at its lowest shared owner.
- Assign a class sweep that crosses slices to one unit owning every member file.
- Close the class only when a rerun census reports no unruled member and the proof catches a mutation of the shared repair.
- When a closed class yields another sibling, correct the membership rule and rerun the census; never patch that sibling alone.

## Review deferral triggers

- Before each reassessment, falsification, and closure round, run `node .agents/skills/orkestrel-dispatch/scripts/deferral.ts --check PATH` on `plan.md` and repair every refusal.
- Put contract claims and blocking findings in Part 1, and the full `## Deferrals` table plus research, receipts, and consumer readings gathered since the last review in Part 2.
- Hand Part 2 to both deep lanes: in the same brief as Part 1 on a reassessment or falsification, and in its own brief beside the closure check on a closure round.
- Have each lane test every open row's trigger against the Part 2 evidence and return one ruling line per row citing that evidence; read a missing line as an unruled row.
- Rule `PROMOTE` when the trigger fired, `KILL` when evidence disproves or obsoletes the subject, and `HOLD` when the trigger is unmet; revise the trigger or scope when evidence sharpens or reframes the row.
- When Part 2 evidence falsifies a contract claim, report it as a Part 1 finding; keep every other Part 2 ruling out of `SETTLED`, `SWEEP`, and `VERDICT`.
- When the lanes split on a row, run its trigger condition against the cited evidence; keep `HOLD` when that run does not settle the row.
- On `PROMOTE`, open the row in the matrix, schedule it in `plan.md` § Sequence, cite that step in `Evidence`, and draw its slice in the next sweep.
- When a row is promoted at or after falsification, run it through **Lock contracts**, **Swarm the rubric**, and **Verify the sweep**, rerun the gates it invalidates, and add it to the closure check.
- On `KILL`, record the mechanism, bar, and failing reading in `.orkestrel/<package>/kills.md`, or the evidence in `plan.md` § State when the subject is no mechanism, then remove the row.
- On `HOLD` or a revision, update the row per `.claude/rules/campaign.md` § Deferrals and keep it out of every slice brief.

## Use real implementations

Test through public behavior with:

| Seam                                    | The real thing it must be driven with                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Package behavior                        | Real package classes and composed managers                                                     |
| Filesystem                              | Temporary directories and files                                                                |
| Network protocol                        | Actual local sockets and protocol-faithful fixture servers                                     |
| Browser                                 | An actual Chromium-family browser when the browser is the system                               |
| Declared dependency                     | The actual installed dependency                                                                |
| External service or model               | The real service in its dedicated project when its behavior is the claim                       |
| Third-party client or protocol consumer | Representative real foreign clients of each client class the contract names, driven end to end |

A third-party seam is the one case where the package's own tests cannot close the claim:
protocol tests prove the protocol, and only a real client of that class proves the
integration. Drive it end to end, record the exact commands, and record what that client
could NOT reach as an honest limit rather than an untested assumption.

`AGENTS.md` § Non-negotiable rules owns the law on mocks, fakes, and fake clocks. Use recorders for callbacks and customizable data factories/stubs for inert shapes.

## Design live-service tests

Keep live tests in a dedicated project with explicit readiness, setup, timeout, and cleanup.

- Require the real service; fail loudly when unavailable.
- Never silently skip or convert absence into a passing result.
- Warm the service before measured assertions when startup is material.
- Use the smallest prompt/request/context that proves one behavior.
- Make assertions semantic and bounded, not dependent on exact prose.
- For model tests, constrain temperature/seed/options when the real API supports it, but do not claim determinism the provider does not promise.
- Increase context or workload incrementally only when the scenario requires it.
- Test instruction precedence, long-context behavior, summarization, tool calls, scopes, and state transitions through observable outcomes.
- Avoid redundant expensive calls; one request proves one primary claim.

Keep live projects outside the fast default suite when repository policy requires it, while making their explicit command authoritative for the campaign.

## Challenge lifecycle and pressure

Exercise:

- repeated start/stop/pause/resume/abort/destroy calls;
- operations during transitions and after teardown;
- concurrent managers/entities and interleaved completion;
- suspension-point interleavings (`await`, leases, worker calls, locks, `Atomics`), modeled per `.agents/skills/orkestrel-tla/SKILL.md` before a pressure proof is sized;
- late events, listener errors, rejection paths, and cleanup after partial setup;
- append/change/remove behavior while work is active versus already advanced;
- queues, pools, workers, terminals, sockets, or browsers at representative concurrency;
- cancellation propagation and bounded shutdown;
- no busy polling, open handles, leaked processes, sessions, pages, files, or listeners.

Set each pressure proof's load and concurrency from the coordination defect it must expose, state them with the reason beside the proof, and re-examine them against the stop signals `.agents/orchestration.md` § Size gate names. `.claude/rules/verification.md` § Expensive proofs owns the repeat count and acceptance under suite load.

## Hold the package's bounds

A seam's finding concerns the package when it falsifies a promise the contract makes; it concerns the host when it describes how a boundary the package does not own behaves.

- When a finding falsifies a promise, repair its class per § Sweep a defect class and close each repair with the mutation probe `.agents/orchestration.md` § Size gate names.
- When a finding describes a host behavior the contract never promised to survive, open one design question on the package's dependence on that behavior: remove the dependence, narrow the promise, or refuse on that host. Never add a mechanism around the behavior.
- When a finding is outside the bounds and does not block, record it in the deferral list (`.claude/rules/campaign.md` § Deferrals), and reopen it only when its trigger fires.
- Before another round at one seam, weigh a further repair against a design question and re-examine the stop set for that seam against the signals `.agents/orchestration.md` § Size gate names; a hardening selection adds one: findings move from the contract to the host.
- A seam that reprices on every edit (a count, a timing) is not a seam; drop the claim per the `orkestrel-falsify` skill § End the depth search.

## Audit security and destructive paths

For every fetch, write, delete, extraction, path, protocol, or authentication boundary:

- validate before acting;
- constrain targets and traversal;
- fail closed when an allowlist or target cannot be established;
- avoid logging secrets or untrusted full payloads;
- make destructive scope explicit and recoverable where practical;
- prove malformed, partial, oversized, and unexpected input behavior.

## Audit the tests themselves

Run the discovery census, `scripts/discovery.ts` as `SKILL.md` § Scripts states (step 11 of the workflow): which project collects each file, which gate reaches each project, and where a file carries `.todo`, a conditional skip (`.skipIf`, `.runIf`), `.fails`, a retry, or a timeout. `vitest/no-focused-tests` and `vitest/no-disabled-tests` refuse `.only` and `.skip`. Then verify:

- every intended test file is collected by the correct project, and the test counts and environments match the intent;
- judge each discovered project's invocation and gate membership by `.claude/rules/tests.md` § Test project matrix; read each reported chain and rule each workbench by its purpose;
- every flag the census reports is closed or ruled with a reason;
- every marker it reports is justified;
- no current-scope requirement is represented only by a todo or a placeholder;
- assertions can fail for the defect they claim to catch, and fail rather than pass when their population is empty;
- tests observe public outcomes rather than private implementation;
- helpers do not reimplement production logic;
- real cleanup runs even after assertion or setup failure.

Then rank the cases per `.claude/rules/tests.md` § Value tiers, cheapest signal first, each script run as its skill's `SKILL.md` § Scripts states:

1. List every case with `scripts/discovery.ts --cases`, and rule every case flag it reports.
2. Run the suite with `vitest run --config vite.config.ts --project NAME --reporter=json --outputFile=FILE.json --includeTaskLocation`, where `NAME` names the projects the run covers, and join that report with `scripts/discovery.ts --projects NAME --cases --report FILE.json --bound MS`.
3. Keep the report with `scripts/keep.ts --report FILE.json`, and read every kept report with `scripts/discovery.ts --cases --history`.
4. For each module whose cases the earlier steps leave unranked, run `.agents/skills/orkestrel-falsify/scripts/mutate.ts --sweep PATH -- COMMAND` as one lane ticket, where `PATH` is the module and `COMMAND` selects its cases by test file.

Collection evaluates the `setupFiles` of every project the census lists, so each listed project's setup module runs its load-time work; `--projects a,b` lists only the named projects, so a project outside the names never loads. When a setup module contacts a live service at load, such as a `service:<service>` project's readiness gate in `tests/setupServices.ts`, run the census only while an instance the run may contact is up and the service's address points at it, or name the other projects with `--projects`; with the address on a closed port, a listed project's listing fails and the census exits 2 naming its gate.

## Isolate fresh clones and packed consumers

- Run a fresh-clone release chain and a packed-consumer smoke check in a directory outside every ancestor `node_modules` tree, such as one under the operating system's temporary directory, never under the checkout's `tmp/`.
- In the packed consumer, resolve each specifier the smoke check imports with `import.meta.resolve`, and refuse a resolved path outside the consumer's installed `node_modules` tree.

## Inspect generated outputs

- build all supported environments;
- inspect export/declaration alignment and supported runtime targets;
- confirm required declarations, maps, and assets are present;
- pack the package, read the packed manifest with `tar -xOf TARBALL package/package.json`, where `TARBALL` is the packed file, extract the tarball into its own directory, and search the extracted tree for local machine paths, secrets, temporary artifacts, scratch files, and generated reports before acceptance or publication;
- run `scaffold audit` online on the closing gate, per `.agents/skills/orkestrel-publish/references/wave.md` § Prepare a layer.
