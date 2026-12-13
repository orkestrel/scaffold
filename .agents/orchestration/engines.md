# Engines, roles, and routing

Applies `.agents/orchestration.md` authority to engine tiers, role maps, and routing rules.

## Engines

Access: Claude Code/CLI; Codex native/CLI; Cursor CLI (Grok 4.7 Extra High); Antigravity (subagents/`agy` CLI). Codex-family: Astra/Sol/Luna; Gemini-family: Carbon/Neon/Hydrogen/Flash-Lite.

| Engine                | Job                                            | Posture                                  |
| --------------------- | ---------------------------------------------- | ---------------------------------------- |
| Claude Fable 5.2      | Claude orchestration, deep subjective, consult | read-only; no writer, fork, Workflow     |
| Cursor Grok           | absorption, distillation, mapping, exploration | read-only bench; evidence only           |
| Claude Opus 5.5       | subjective design, review, implementation      | proposes, audits, builds; no self-accept |
| GPT-6 Astra           | objective analysis, audit, implementation      | proposes, audits, builds; no self-accept |
| Claude Sonnet 5.5     | closed-shape build, ecosystem reconcile        | executes specified brief                 |
| Claude Haiku 5.5      | drivers, lookups, conformance, gates           | executes brief; edits no source          |
| GPT-6.1 Sol           | closed-shape implementation                    | executes specified brief                 |
| GPT-6 Luna            | mechanical units, drivers, lookups, gates      | executes specified brief                 |
| Gemini 4 Carbon       | Antigravity orchestration, deep objective      | read-only deep/consult; no writer        |
| Gemini 4 Neon         | orchestration, design, audit, review, build    | proposes, audits, builds; no self-accept |
| Gemini 4 Hydrogen     | closed-shape build, ecosystem reconcile        | executes specified brief                 |
| Gemini 3.5 Flash-Lite | drivers, lookups, conformance, gates           | executes brief; edits no source          |

| Tier           | Claude                | Codex                          | Gemini                               |
| -------------- | --------------------- | ------------------------------ | ------------------------------------ |
| Deep / consult | Fable 5.2 (`fable`)   | Astra (`gpt-6-astra`, `xhigh`) | Carbon (`gemini-4-carbon`)           |
| Frontier       | Opus 5.5 (`opus`)     | Astra (`gpt-6-astra`, `high`)  | Neon (`gemini-4-neon`, `high`)       |
| Closed-shape   | Sonnet 5.5 (`sonnet`) | Sol (`gpt-6.1-sol`)            | Hydrogen (`gemini-4-hydrogen`)       |
| Mechanical     | Haiku 5.5 (`haiku`)   | Luna (`gpt-6-luna`)            | Flash-Lite (`gemini-3.5-flash-lite`) |

- Each harness orchestrates on its frontier engine (Fable/Opus, Astra, Grok, Carbon/Neon) and maps roles from § Roles.
- Dispatch Fable 5.2 only for deep-round lanes, seam-stop consultations, or user-named wording/design questions.
- Run a deep round (blind read-only Fable 5.2 + Carbon) when usage allows for user request, cross-package contract/protocol, irreversible action, or unresolved frontier seam.
- Keep routine design, audit, review, falsify, and verification on the frontier pair (`Opus 5.5` + `Neon` or `Astra`).
- If a deep engine is dark, log it per `sessions.md` § Benches and seat its fallback: `Opus 5.5` for Fable; `Neon` then `Astra` `xhigh` for Carbon.
- On Antigravity, reach Carbon through `/swarm` (`gemini-4-carbon-high`), `invoke_subagent` `Model: "inherit"` under Carbon parent, or `agy` CLI; mark dark if all three fail.
- Codex and Antigravity run native mapped roles without probing external benches unless cross-family pairing is dispatched; Claude Code drives external frontier benches unless dark.

## Roles

| Role         | Job                                   | Capability   | Claude       | Codex       | Gemini            |
| ------------ | ------------------------------------- | ------------ | ------------ | ----------- | ----------------- |
| `grok`       | absorption, mapping, exploration      | reader       | haiku driver | luna driver | flash-lite driver |
| `analyst`    | objective design or audit on Astra    | objective    | haiku driver | astra       | neon              |
| `astra`      | objective constraint-heavy build      | objective    | haiku driver | astra       | neon              |
| `planner`    | subjective design and consultation    | subjective   | opus         | astra       | neon              |
| `reviewer`   | design-fit or correctness review      | subjective   | opus         | astra       | neon              |
| `opus`       | subjective build (API, naming, voice) | subjective   | opus         | astra       | neon              |
| `neon`       | frontier build on Gemini 4 Neon       | subj/obj     | haiku driver | astra       | neon              |
| `builder`    | fully specified closed-shape unit     | closed-shape | sonnet       | sol         | hydrogen          |
| `checker`    | mechanical conformance audit          | mechanical   | haiku        | luna        | flash-lite        |
| `verifier`   | gates and evidence, exit-code truth   | mechanical   | haiku        | luna        | flash-lite        |
| `scout`      | exact lookup; mark supplied lists     | mechanical   | haiku        | luna        | flash-lite        |
| `distiller`  | bulk reading when Cursor is dark      | reader       | haiku        | luna        | flash-lite        |
| `researcher` | primary research when Cursor is dark  | reader       | haiku        | luna        | flash-lite        |
| `orkestrel`  | ecosystem reconcile on supplied files | reader       | sonnet       | sol         | hydrogen          |

- Capability names default lane (`reviewer` accepts objective). `planner` holds subjective deep/consult lanes; `analyst` (or objective `planner` on Carbon) holds objective.
- Qualify `census`: `map.ts --census` counts terms; `discovery.ts` lists tests; `bindings.md` sweeps keys; `plan.md` class census maps one defect class across packages.
- Route scoped compliance to the closed-shape `reviewer` charter (`sonnet`/`sol`/`hydrogen` engines); keep contracts, Checkpoint A, and claims on frontier `opus`/`astra`/`neon` engines.
- Unlisted harnesses map capabilities in roster and add a column when carrying campaigns. `.agents/transports/<harness>.md` owns bench transport; `.claude/agents/`, `.codex/agents/`, `.gemini/agents/` hold charters.

## Routing

- Route cross-process or filesystem protocol units (locks, markers, atomic publish, termination, retry classes) to `astra`, `opus`, or `neon`; open mechanisms are never closed-shape.
- Route absorption, distillation, broad mapping, and exploratory reads to `grok` (Cursor Grok 4.7 Extra High); keep decision-bearing reading with the decision owner.
- Fall back from `grok` to `distiller` or `researcher` only when Cursor is dark, and record it; convenience or cost never authorizes fallback.
- Keep small mechanical tasks native (`haiku`, `luna`, `flash-lite`) for `scout`, drivers, `checker`, and `verifier`. Bounded scope does not turn absorption into a native lookup.
- Route path-containment, import-boundary, unescaped-input, and credential proofs to Claude `opus` (marking Codex dark for that unit); native Codex reports refusals as deviations.
- Route independent scorer rewrites to blind `astra`; `verifier` runs to a result file; `checker` compares against the reported table.
- Route measurement-instrument authoring to a writer (`opus`, `astra`, `neon`, `builder`), never `verifier`.
- Orchestrator runs release visits and install chains (commits/installs); `verifier` reruns size-gate checks on the committed result.
- Record mechanical source adoption as Orchestrator integration or a writer unit; reserve `verifier` for zero-edit gate runs.
- On native Codex/Gemini, run runtime-claim falsify lanes on frontier `Astra`/`Neon` engines and compliance on closed-shape `Sol`/`Hydrogen` engines; keep mechanical tiers off claim lanes.
