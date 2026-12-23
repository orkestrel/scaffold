# Claude Code bridge

`AGENTS.md` governs code. `.agents/orchestration.md` governs agent operation. This file adds Claude Code mechanics and cannot weaken either. Claude Code loads it beside root `AGENTS.md`.

## Dispatch

- `.agents/skills/orkestrel-parallel/references/claude-code.md` owns lane start, continuation, tracking, backgrounding, and quirks; choose continuation or fresh context per `.agents/orchestration.md`.
- The file-edit tools `AGENTS.md` § Non-negotiable rules names are `Edit` and `Write` in Claude Code.
- Serialize writing Workflow nodes, and assign every `agent()` node an explicit model alias from § Models and an effort.
- Probe benches with `scripts/bench.ts`, launch lanes with `scripts/launch.ts`, and read answers with `scripts/result.ts` under `.agents/skills/orkestrel-dispatch/`. Read `.agents/platforms/<platform>.md` for shell quirks.

## Models

- Use `haiku`, `sonnet`, and `opus` in role frontmatter, Workflow nodes, and per-invocation `model`.
- Pass `fable` only for admitted deep rounds and consultations per `.agents/orchestration/engines.md` § Engines, never as a writer or Workflow node. Never pass `inherit`, fixed model IDs, or omitted models.
- Keep `CLAUDE_CODE_SUBAGENT_MODEL` at `sonnet` in `.claude/settings.json` `env` for untyped subagents (frontmatter and per-invocation `model` outrank it). Never set `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`.
- Probe alias resolution after model releases with `claude -p "Reply with the single word OK." --model <alias> --output-format json --max-turns 1` and read `modelUsage`; update Claude Code if an alias lags.
- Claude Code `2.1.294`+ maps `haiku` -> Haiku 5.5, `sonnet` -> Sonnet 5.5, `opus` -> Opus 5.5; `2.1.321`+ maps `fable` -> Fable 5.2 (run `2.1.321` or later).
- When a probe shifts an alias, update `.claude/agents/*.md` charter versions and `.agents/orchestration/engines.md` § Engines in the same change.
- Run the main session on `fable` or `opus` at high effort. Reach Astra through `analyst`/`astra`, Neon through `neon`, and Grok through `grok`; role frontmatter holds Claude models only.

## Context and cache

- Roles editing source, designing, or ruling on drift load the contract. Drivers, `verifier`, and lookup/bulk readers set `omitClaudeMd: true` and carry their permission floor in charter text.
- Check whether MCP definitions load into the prefix or deferred tool search before attributing cache changes to servers.
- Reload changed project instructions through `/clear`, `/compact`, or restart when required; agent definition edits never mutate running agents.
- Route supporting reads per `.agents/orchestration.md` § Routing; keep decisions in main context.

## Wiring

- In `@orkestrel/scaffold`, `.mcp.json` registers `probe` from `node_modules/@orkestrel/probe/dist/bin/main.js`; run `npm ci --ignore-scripts` before first `prove`. Targets register `probe` per `.claude/rules/quality.md` § Instruments.
- `.claude/settings.json` hooks: `SessionStart` runs Cloud `scripts/`, `sweep.ts --report` (`startup|resume`), and `board.ts --hook claude` (`startup|resume|compact`).
- `UserPromptSubmit` runs `board.ts --hook claude`; `Stop` runs `git diff --check` and `board.ts --hook claude`. `scripts/` holds Cloud setup hooks only.
- `claude mcp serve` exposes this harness to Codex- or Cursor-primary sessions. `.claude/skills/<name>/SKILL.md` loads `.agents/skills/<name>/SKILL.md` only.

## Cloud

- If remote `npm ci` fails with `EBADDEVENGINES`, run `scripts/npm.sh` and retry.
- `scripts/deps.sh` reinstalls when lockfile digest differs from `node_modules/.orkestrel-lock.sha256`; write the marker only after `npm ci` succeeds.
- If remote browser launch reports `Executable doesn't exist`, run `scripts/browsers.sh` and retry before diagnosing a defect.
- When `scripts/antigravity.sh` prints `authentication unavailable`, give the user its `to recover` line.
- When a Cloud trial needs a clean tree, run each phase in a fresh clone or scratch copy.
- When the Cloud stop hook asks to commit and push, a dispatched role refuses; a peer session follows its brief.
- Read a Cloud session's result from its log in the parent session; a subagent cannot load the remote trigger.
- Ask every Cloud brief for a short structured final message; the log reader truncates long reports.
