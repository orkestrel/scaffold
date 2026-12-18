# Antigravity bridge

`AGENTS.md` governs code. `.agents/orchestration.md` governs agent operation. This file adds Antigravity mechanics and cannot weaken either. Antigravity loads root `AGENTS.md` and `.agents/skills/` natively; read matching `.claude/rules/*.md` files explicitly because Antigravity does not auto-load `.claude/rules/`. Keep no root `GEMINI.md` beside `AGENTS.md`.

## Dispatch

- `.agents/skills/orkestrel-parallel/references/antigravity.md` owns lane start, continuation, tracking, isolation, backgrounding, and quirks; choose continuation or fresh context per `.agents/orchestration.md`.
- The file-edit tools `AGENTS.md` § Non-negotiable rules names are `edit_file` and `write_file`.
- Use `invoke_subagent` with an explicit `Model` from § Models for single units, `send_message` to resume by `conversationId`, `run_workflow` for pipelines, and `swarm` only on `/swarm`.
- Probe external benches with `scripts/bench.ts`, launch with `scripts/launch.ts`, and read with `scripts/result.ts` under `.agents/skills/orkestrel-dispatch/` per `.agents/transports/` and `.agents/platforms/`.

## Models

Map `.agents/orchestration.md` § Engines tiers to `invoke_subagent` `Model` aliases and `/swarm` models:

- `gemini-4-carbon`: Antigravity orchestration, deep-round objective lane, and consultation (`/swarm` `gemini-4-carbon-high`; `invoke_subagent` `Model: "inherit"` when parent runs Carbon).
- `gemini-4-neon` (High thinking default; Low/Medium/High/Extra High): `Model: "pro"` — orchestration, design, audit, review, nontrivial implementation.
- `gemini-helium` (High default; Low/Medium/High/Extra High): `Model: "flash"` — closed-shape work, reconciliation, and Orchestrator executor (`gemini-4-hydrogen` fallback).
- `gemini-3.5-flash-lite`: `Model: "flash_lite"` — conformance, gates, lookups, bench drivers, dark-bench bulk reads (raise to `flash` when capacity requires).
- `gemini-4-argon`: superseded by `gemini-helium`, `gemini-4-hydrogen`, and `gemini-4-neon`; assign no role to it.
- Pass explicit `Model` (`pro`, `flash`, `flash_lite`) to `invoke_subagent` for pinned tiers or independent reviews; pass `inherit` only when parent tier matches and isolation holds.
- Run the main session on `Gemini 4 Carbon` or `Gemini 4 Neon` (High thinking).
- Reach Grok (`.agents/transports/cursor.md`), Claude Opus (`.agents/transports/claude-cli.md`), and Codex Astra (`.agents/transports/codex.md`), bounded to two frontier engines per design or falsify round.

## Context and cache

- Antigravity caps each rule file at 24,000 bytes and applies a 20,000-token aggregate rules budget. Keep `AGENTS.md` and `.gemini/GEMINI.md` compact; read `.claude/rules/*.md` on demand.
- Route supporting reads per `.agents/orchestration.md` § Routing; keep decisions in main context.

## Wiring

- `.gemini/mcp_config.json` registers `probe` from `node_modules/@orkestrel/probe/dist/bin/main.js` in `@orkestrel/scaffold`; run `npm ci --ignore-scripts` before first `prove`.
- `.gemini/agents/<role>.md` holds Antigravity role charters; `.gemini/agents/orkestrel.md` points to `.claude/agents/orkestrel.md` as canonical catalog.
- Antigravity discovers `.agents/skills/*/SKILL.md` natively; keep no `.gemini/skills/` bridges.
