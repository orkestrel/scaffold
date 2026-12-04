# Sessions, memory, pace, benches, and cache

`.agents/orchestration.md` points here for session reuse, consultation, memory, pace, bench records, and cache. Apply this page with the authority of that file.

## Sessions and consultation

- Before launching a unit, check the roster for an existing session whose responsibility, model, permissions, workspace, and retained context fit the task, and resume it. Keep related tasks for one responsibility in that session.
- Record the session identity separately from its task, turn, process, and message address. Record each session's harness, provider, model, options, workspace, responsibility, owned paths, continuation address, most recent task, and evidence paths in the roster, and preserve its prior task results. The roster is `coord/roster.md` of the live `orkestrel-parallel` round, or `tmp/units/roster.md` when no round is live.
- Treat a live writer as an agent with an active assignment and edit authority. A retained session without an assignment holds no resource merely by existing. Preserve an explicit hold until its owner releases it.
- Continue a unit through compaction. Before a handoff or context limit, record decisions, changed instructions, source identity, unresolved questions, failed and passing evidence, active process identities, ownership, and the next action. Compaction neither completes a task nor releases its files or processes.
- On continuation, the Orchestrator sends the next bounded objective and the facts changed after the last turn. The continued agent reads changed or missing authority and the source regions that objective needs, and rechecks mutable facts such as source state and process liveness. Do not repeat unchanged bulk reads merely because a unit resumes.
- When a rule's or a ruling's reach over a case is open, rule that reach before steering a running unit on the case.
- Dispatch a closure check as its own unit, with its own brief and report, never as a message into another unit's session.
- Consult a suitable peer at the stop set for a seam, or earlier when a consequential approach remains open, evidence conflicts, or attempts stop narrowing a failure, without waiting for the user, and record the question, recommendation, evidence, and next check in the plan. Give the peer the question, relevant evidence, attempted approaches, constraints, and requested answer. Use an existing specialist when its context helps and a fresh peer when the question needs an independent challenge. `.agents/orchestration/engines.md` § Engines bounds when that peer runs on Claude Fable 5.2.
- Before a writer builds a consultant's proposal, test each claim the proposal rests on with probes on both arms, the base and the proposal applied by temporary mutation, and rule from those readings, never from the consultant's reasoning. When a recommended change adds a unit, a reading, or a claim, rule on that change separately, from a probe or a stated reason.
- Resolve conflicting advice against the contract and observable evidence. Do not add consultation to routine steps or repeat it without a changed question or evidence.
- When a requested launch channel fails, record the failure and whether a child was created. Before retrying an uncertain launch, inspect the recorded task or session. Use a permitted fallback with its actual model and options disclosed; retry a refused route only after a relevant condition changes.

## Memory

- Agent memory is per user and per machine; it travels with neither the repository nor the harness. Keep only machine-local facts and pointers to tracked files there: paths, accounts, engine availability, process ids.
- When a ruling, correction, or lesson arrives, write it to its tracked home in the same turn: ecosystem law in the scaffold repository, a package decision in its campaign folder, a harness mechanic on its page under `.agents/skills/orkestrel-parallel/references/`, a platform quirk on its page under `.agents/platforms/`. No tracked file cites memory.

## Pace

- Spend process only where it changes a result. Launch, run, and report: no fixed clock windows, readiness-only turns, per-command acknowledgments, hash pins of a brief, or process queries beyond the recorded process ids.
- When no acceptance check reads a run's result anymore, stop the run.
- When a verifier lane fails in its harness rather than in the gate, run the gate once yourself and read its exit code; write no comparator, snapshot, or retry chain to obtain evidence. Start a fresh `verifier` session per § Sessions and consultation before the next gate. When that gate covers a change the Orchestrator wrote, the run is an observation per `.agents/orchestration.md` § Routing: `verifier` reads the run's journal and reports the receipt `.agents/orchestration/rounds.md` § Acceptance names, and reruns the gate when the journal lacks a part of that receipt.
- When a change moves only documentation, guides, development dependencies, or package metadata, and `git diff` over `src/` and a comparison of the packed tarball with the last gated one show no `src/` and no `dist/` change, keep the passing receipts of the runtime suites: verify the delta with the format check, lint, the type check, and the policy, config, or guide checks the change reaches, and name each reused receipt with the commit it ran on.
- Never end a turn with work pending and nothing that will wake the session: run the work as a tracked background command or a child whose completion notifies, or schedule a wake. While a lane runs, continue independent work.
- When nobody is awake to answer and a session waits on a child, arm a keep-alive and a limit on the wait, and name a peer session as the watchdog.

## Benches

- Probe a bench with the dispatch skill's `scripts/bench.ts` and the model its transport pins before its first lane in a session. A version string or a login status is not liveness.
- Record as bench dark any dispatch that fails on auth, quota, model access, or network, or a provider the hosting harness lists as disabled or absent, and re-plan within the two-engine cap: when a paired external frontier bench (`Astra`, `Opus`, or `Neon`) is dark, substitute another live external frontier bench if available; otherwise the hosting harness's native frontier engine holds both lanes in separate clean contexts (`opus` in Claude Code, `astra` in Codex, `neon` in Antigravity). In Claude Code when no external frontier bench is live for review: when the unit under review was written on Claude Opus, dispatch `reviewer` with `model: sonnet`; when its claims' subjects were written on both Claude Opus and Claude Sonnet, dispatch each claim to `reviewer` on the engine that wrote none of that claim's subject, assigned both lanes; when one claim's subject was written on both, split the claim until each part has one writing engine, and when it cannot split, dispatch `reviewer` with `model: haiku`, assigned both lanes, on a brief that names each claim's probe or mutation; when such a claim needs an investigation its brief cannot name, stop and take it to the user. Grok dark falls back to the harness's native reader, `distiller` or `researcher`, on its mechanical tier (`Claude Haiku 5.5` in Claude Code, `GPT-6 Luna` in Codex, `Gemini 3.5 Flash-Lite` in Antigravity); when that mechanical tier refuses the read, re-dispatch one tier higher (`Claude Sonnet 5.5`, `GPT-6.1 Sol`, or `Gemini 4 Hydrogen`). Record every substitution in the brief and in the commit that carries the unit. For a native role failure, use `.agents/orchestration.md` § Deviation protocol without a Claude fallback prerequisite.
- When a read needs more than its reader role's charter engine carries, dispatch the role one tier higher (`Claude Sonnet 5.5` in place of `Claude Haiku 5.5`, `GPT-6.1 Sol` in place of `GPT-6 Luna`, or `Gemini 4 Hydrogen` in place of `Gemini 3.5 Flash-Lite`). State the reason in the brief and the roster. This raise is no substitution under `.agents/orchestration/rounds.md` § Acceptance.
- Journal every bench run under `tmp/<bench>/` with its session id. Never commit a journal.

## Cache

- Keep the model, options, tools, and instruction prefix unchanged while they fit the task. Check the active provider and harness before claiming that a change preserves or invalidates caching. Treat a continued session as retained context, not as a cache hit; a cache hit depends on the provider, the prefix, and the retention window. Claim a saving only from recorded usage.
- Keep the always-on instruction set small and load supporting rules by scope. When instructions change, use the harness's documented reload mechanism and tell affected agents what changed. Do not assume a file edit updates an active session.
- Give reading and driver roles no instruction files when their charter carries the floor they need.
- Route bulk reads per `.agents/orchestration.md` § Routing and keep only the distillate.
