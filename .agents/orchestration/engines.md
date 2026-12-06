# Engines, roles, and routing

`.agents/orchestration.md` points here for the engine tiers, the role map, and the routing detail. Apply this page with the authority of that file.

## Engines

Name the harness family and its access route: Claude through Claude Code or the Claude CLI; Codex through Codex native agents or the Codex CLI; Cursor through the Cursor CLI, with Grok 4.7 Extra High for the Grok bench; Antigravity through Antigravity native subagents or the Antigravity CLI (`agy`). Classify GPT-6 Astra, GPT-6.1 Sol, and GPT-6 Luna as Codex-family engines, and classify Gemini 4 Carbon, Gemini 4 Neon, Gemini 4 Hydrogen, and Gemini 3.5 Flash-Lite as Gemini-family engines, including when another harness hosts the Orchestrator.

| Engine                | Job                                                                          | Posture                                                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Claude Fable 5.2      | orchestration in Claude Code, deep-round subjective lane, and consultation   | dispatched read-only alone; never a writer, a fork, or a Workflow node                                                                                 |
| Cursor Grok           | context absorption, distillation, broad mapping, exploration                 | as a bench: read-only; returns evidence, never decisions                                                                                               |
| Claude Opus 5.5       | subjective design, design-fit review, implementation                         | proposes, audits, implements; never accepts its own work                                                                                               |
| GPT-6 Astra           | objective analysis, correctness audit, implementation                        | proposes, audits, implements; never accepts its own work                                                                                               |
| Claude Sonnet 5.5     | bounded implementation of a closed shape, ecosystem reconciliation           | executes a fully specified brief                                                                                                                       |
| Claude Haiku 5.5      | bench drivers, small precise tasks, exact lookups, conformance, gates        | executes a fully specified brief; edits no source                                                                                                      |
| GPT-6.1 Sol           | a fully specified unit with a closed shape                                   | executes a fully specified brief                                                                                                                       |
| GPT-6 Luna            | mechanical units, drivers, small precise tasks, gates, exact lookups         | executes a fully specified brief                                                                                                                       |
| Gemini 4 Carbon       | orchestration in Antigravity, deep-round objective lane, and consultation    | orchestrates, or carries a read-only deep-round lane or consultation on bounded design seams; never dispatched as a writer; never accepts its own work |
| Gemini 4 Neon         | orchestration, subjective or objective design, audit, review, implementation | proposes, audits, implements; never accepts its own work                                                                                               |
| Gemini 4 Hydrogen     | bounded implementation of a closed shape, ecosystem reconciliation           | executes a fully specified brief                                                                                                                       |
| Gemini 3.5 Flash-Lite | bench drivers, small precise tasks, exact lookups, conformance, gates        | executes a fully specified brief; edits no source                                                                                                      |

Dispatch Claude Fable 5.2 only as one lane of a deep round, as a consultant for a bounded design question at the stop the Orchestrator set for a seam, or for the wording and coherence pass or the design questions the user names.

| Tier                                        | Claude                       | Codex                                | Gemini                                          |
| ------------------------------------------- | ---------------------------- | ------------------------------------ | ----------------------------------------------- |
| Deep orchestration, deep round, and consult | Claude Fable 5.2 (`fable`)   | GPT-6 Astra (`gpt-6-astra`, `xhigh`) | Gemini 4 Carbon (`gemini-4-carbon`)             |
| Frontier design, audit, and implementation  | Claude Opus 5.5 (`opus`)     | GPT-6 Astra (`gpt-6-astra`, `high`)  | Gemini 4 Neon (`gemini-4-neon`, `high`)         |
| Closed-shape implementation and reconcile   | Claude Sonnet 5.5 (`sonnet`) | GPT-6.1 Sol (`gpt-6.1-sol`)          | Gemini 4 Hydrogen (`gemini-4-hydrogen`)         |
| Mechanical tasks, gates, lookups, drivers   | Claude Haiku 5.5 (`haiku`)   | GPT-6 Luna (`gpt-6-luna`)            | Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) |

Each harness orchestrates on its own frontier engine (`Claude Fable 5.2` or `Claude Opus 5.5` in Claude Code, `GPT-6 Astra` in Codex, `Cursor Grok` in Cursor, `Gemini 4 Carbon` or `Gemini 4 Neon` in Antigravity) and maps roles from its column in § Roles. The Orchestrator owns the plan, every decision, integration, and acceptance.

Run a design round or high-stakes decision as a deep round on **Claude Fable 5.2** and **Gemini 4 Carbon** (one clean read-only lane each, blind to the other) when usage allows and one of these holds: the user names a deep round, a decision fixes a cross-package contract or protocol, a decision cannot be undone (such as publication or breaking wire removal), or a frontier design round at the same seam left an unresolved design question. Keep routine design, audit, review, falsification, and verification on the frontier pair (`Claude Opus 5.5` + `Gemini 4 Neon` or `GPT-6 Astra`). When a deep engine refuses on usage, quota, or session unavailability, record it dark per `.agents/orchestration/sessions.md` § Benches and seat its fallback in that lane: Claude Opus 5.5 for Claude Fable 5.2; for Gemini 4 Carbon, Gemini 4 Neon, then GPT-6 Astra at `xhigh`. When Antigravity hosts, reach Carbon first through an active `/swarm` worker (`gemini-4-carbon-high`), then `invoke_subagent` `Model: "inherit"` when the parent session runs Carbon, then `agy` CLI when installed; record Carbon dark if all three are unavailable.

Outliers: Codex (`GPT-6 Astra` / `GPT-6.1 Sol` / `GPT-6 Luna`) and Antigravity (`Gemini 4 Carbon` or `Gemini 4 Neon` / `Gemini 4 Hydrogen` / `Gemini 3.5 Flash-Lite`) execute mapped native roles without probing an external frontier bench unless cross-family pairing is dispatched; Claude Code drives external frontier benches (`astra`/`analyst`, `neon`) unless dark.

## Roles

| Role         | Job                                                            | Capability              | Claude       | Codex       | Gemini            |
| ------------ | -------------------------------------------------------------- | ----------------------- | ------------ | ----------- | ----------------- |
| `grok`       | absorption, distillation, broad mapping, exploration           | reader                  | haiku driver | luna driver | flash-lite driver |
| `analyst`    | objective design argument or correctness audit on Astra        | objective               | haiku driver | astra       | neon              |
| `astra`      | objective, constraint-heavy implementation on Astra            | objective               | haiku driver | astra       | neon              |
| `planner`    | subjective design                                              | subjective              | opus         | astra       | neon              |
| `reviewer`   | design-fit or correctness review                               | subjective              | opus         | astra       | neon              |
| `opus`       | subjective implementation (API shape, naming, guide voice)     | subjective              | opus         | astra       | neon              |
| `neon`       | frontier implementation on Gemini 4 Neon                       | subjective or objective | haiku driver | astra       | neon              |
| `builder`    | a fully specified unit with a closed shape, app layer included | closed-shape            | sonnet       | sol         | hydrogen          |
| `checker`    | mechanical conformance against criteria and rules              | mechanical              | haiku        | luna        | flash-lite        |
| `verifier`   | gates and evidence commands, exit-code truth                   | mechanical              | haiku        | luna        | flash-lite        |
| `scout`      | exact bounded lookup; marking a supplied list against criteria | mechanical              | haiku        | luna        | flash-lite        |
| `distiller`  | bulk reading when the Cursor bench is dark                     | reader                  | haiku        | luna        | flash-lite        |
| `researcher` | primary-source research when the Cursor bench is dark          | reader                  | haiku        | luna        | flash-lite        |
| `orkestrel`  | ecosystem reconciliation over supplied evidence                | reader                  | sonnet       | sol         | hydrogen          |

- The capability column names the lane a role holds by default and the one a dispatch may assign (`reviewer`: subjective by default, objective when assigned; `orkestrel`: reader).
- Read the word `census` by its qualifier: the `map.ts --census` flag counts a term, the `discovery.ts` script lists test collection, `.agents/skills/orkestrel-harden/references/bindings.md` sweeps a binding key, and a class census under `.agents/orchestration/plan.md` § Depth, breadth, and machinery lists one defect class across packages.
- `planner` carries the subjective lane and `analyst` (or `planner` assigned the objective lane on Carbon) carries the objective lane of a deep round, each on the engine the dispatch names; `planner` also carries the read-only consultation § Engines admits for Claude Fable 5.2 or Gemini 4 Carbon.
- On a harness with no column, map each capability to an engine in the roster and route by that map; add the harness's column here when it carries campaign work.
- `.agents/transports/<harness>.md` owns each bench's invocation, sandbox, journal, and recovery. `.claude/agents/`, `.codex/agents/`, and `.gemini/agents/` hold one file per role.

## Routing

- Route a unit that creates or changes a cross-process or filesystem protocol (a lock, a marker, an atomic publish, termination handling, or a retry class) to `astra`, `opus`, or `neon`; a unit that leaves its mechanism open is not closed-shape, however closed its public shape looks.
- Route all context absorption, distillation, broad mapping, and exploratory or fishing reads to `grok` on Cursor Grok 4.7 Extra High: terrain, prior art, diff sweeps, scattered sources. Keep decision-bearing reading with the decision owner. Fall back to `distiller` or `researcher` only when the Cursor bench is dark, and record the fallback; ease or cost never authorizes a fallback.
- Keep small tedious precise tasks native: Claude Haiku in Claude, Codex Luna in Codex, Gemini 3.5 Flash-Lite in Antigravity. Use `scout` for an exact bounded lookup; keep bench drivers, `checker`, and `verifier` on their mapped native engines. A bounded file scope does not turn context absorption or exploratory reading into a native lookup.
- Route a unit that authors path-containment, import-resolution-boundary, unescaped-input, or credential-exposure proofs to `opus` from the start where `opus` runs on Claude, and record the Codex bench dark for that unit only. Under native Codex roles, report a harness refusal through `.agents/orchestration.md` § Deviation protocol.
- Route an independent rescore that needs a scorer written from a definition to `astra` in a clean context, blind to the scorer under test; `verifier` runs it into a result file, and `checker` compares that file with the reported table.
- Route a measurement unit that writes its instrument to a writer role, `opus`, `astra`, `neon`, or `builder`, never to `verifier`, which writes no source.
- The Orchestrator runs a release visit and its installing chain, because they install and commit and `verifier` may not. `verifier` reruns the gates on the committed result when `.agents/orchestration.md` § Size gate names them.
- Record mechanical source adoption as Orchestrator integration or a writer unit. Reserve the runner name for a verifier that made no source repair.
- Under the Codex or Gemini native mapping, put falsify lanes on the frontier or closed-shape tier at high effort or high thinking (`Astra` or `Sol`, or `Neon` or `Hydrogen`); keep the mechanical tier (`Luna` or `Flash-Lite`) for gates, verifier runs, and small bounded mechanical checks, raising `checker` to `Sol` or `Hydrogen` when a check exceeds single-pass capacity, and never assigning the mechanical tier a lane that resolves runtime claims.
