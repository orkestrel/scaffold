# Antigravity bridge

`AGENTS.md` governs code. `.agents/orchestration.md` governs agent operation. This file adds Antigravity mechanics and cannot weaken either. Antigravity loads root `AGENTS.md` and `.agents/skills/` natively; read each `.claude/rules/*.md` file whose `paths` frontmatter matches touched files because Antigravity does not auto-load `.claude/rules/`. Keep no root `GEMINI.md` beside `AGENTS.md`.

## Dispatch

- `.agents/skills/orkestrel-parallel/references/antigravity.md` owns starting, continuing, tracking, isolating, and backgrounding lanes in Antigravity, and its quirks. Choose continuation or a fresh context per `.agents/orchestration.md` § Sessions and consultation.
- The harness file-edit tools that `AGENTS.md` § Non-negotiable rules names are `edit_file` and `write_file`.
- Use `invoke_subagent` with an explicit `Model` alias from § Models for single units, `send_message` to resume an existing subagent by `conversationId`, `run_workflow` for staged or fanned-out multi-agent pipelines, and `swarm` only when the user invokes `/swarm`.
- Probe external benches with `node .agents/skills/orkestrel-dispatch/scripts/bench.ts`, launch a bench lane through `scripts/launch.ts`, and read its answer with `scripts/result.ts`, per `.agents/transports/` and `.agents/platforms/`.

## Models

- Map `.agents/orchestration.md` § Engines tiers to `invoke_subagent` `Model` aliases and `/swarm` models (verified 2026-12-02):
  - `gemini-4-carbon`: orchestration, deep-round objective lane, and read-only consultation in Antigravity (`/swarm` exposes `gemini-4-carbon-high`; `invoke_subagent` uses `Model: "inherit"` when the parent session runs Carbon).
  - `gemini-4-neon` (default High thinking; supports Low, Medium, High, Extra High): `Model: "pro"` — orchestration, design, audit, review, and nontrivial implementation.
  - `gemini-4-hydrogen` (supports Low, Medium, High, Extra High): `Model: "flash"` — closed-shape implementation and ecosystem reconciliation.
  - `gemini-3.5-flash-lite`: `Model: "flash_lite"` — conformance checks, gates, exact lookups, bench drivers, and dark-bench bulk reads; raise to `Model: "flash"` when a read or runtime claim needs higher capacity.
  - `gemini-4-argon`: superseded by `gemini-4-hydrogen` and `gemini-4-neon`; assign no role to it.
- Pass an explicit `Model` (`pro`, `flash`, or `flash_lite`) to `invoke_subagent` when a role pins a tier or needs a clean independent review; pass `inherit` only when the parent session's model matches the role's tier and no isolation conflict applies.
- Run the main session on `Gemini 4 Carbon` or `Gemini 4 Neon` (High thinking).
- Reach Grok through `grok` (`.agents/transports/cursor.md`), Claude Opus through `.agents/transports/claude-cli.md`, and Codex Astra through `.agents/transports/codex.md`, bounded to at most two frontier engines per design round or skeptical audit.

## Context and cache

- Antigravity caps each rule file at 24,000 bytes and applies a 20,000-token aggregate rules budget. Keep `AGENTS.md` and `.gemini/GEMINI.md` compact; rely on progressive disclosure for `.agents/skills/` and on-demand reads for `.claude/rules/*.md`.
- Route supporting reads per `.agents/orchestration.md` § Routing. Keep the main context for decisions.

## Wiring

- `.gemini/mcp_config.json` registers `probe` from `node_modules/@orkestrel/probe/dist/bin/main.js` in the `@orkestrel/scaffold` checkout; run `npm ci --ignore-scripts` before the first `prove` call in a fresh checkout.
- `.gemini/agents/<role>.md` holds the role charters for Antigravity; `.gemini/agents/orkestrel.md` points to `.claude/agents/orkestrel.md` as the canonical package catalog.
- Antigravity discovers `.agents/skills/*/SKILL.md` natively; keep no `.gemini/skills/` bridges.
