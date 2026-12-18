# Claude transport contract

For harnesses that route work to the Claude Opus 5.5 bench or a Claude Fable 5.2 deep round, follow this file. Routes: `planner`, `reviewer`, `opus`. Read `.agents/orchestration.md` first; its Codex mapping uses native roles without this transport or a Claude probe. `.agents/skills/orkestrel-dispatch/SKILL.md` § Launch owns the driver and launch contract.

## Command

```text
node .agents/skills/orkestrel-dispatch/scripts/launch.ts --journal tmp/claude/<unit>.jsonl --errors tmp/claude/<unit>.err --cap <seconds> --status --watch claude -- claude -p "Read tmp/claude/<unit>-brief.md and execute it exactly. Your final message is the report it specifies." --model <alias> --effort high --name <unit> --output-format stream-json --verbose --include-partial-messages --strict-mcp-config --permission-mode <mode>
```

- Pass `--model opus` for every frontier route, `--model fable` for deep rounds and consultations `.agents/orchestration.md` § Engines admits where usage allows, and `--model sonnet` for bounded closed-shape work.
- Never pass a fixed Claude model identifier.
- For read-only print dispatches (`plan`, `design`, `audit`, `review`, `falsify`, `scout`), prefer `--tools "Read,Glob,Grep" --permission-mode dontAsk` over `--permission-mode plan`.
- Pass `--permission-mode acceptEdits` or `auto` for bounded workspace writers per brief scope.
- Pass `--strict-mcp-config` by default when the brief names no MCP server, and pass `--no-session-persistence` on one-shot probes and single-turn consultations. Retain session persistence when a lane may resume by session id.
- Watch live milestones with `node .agents/skills/orkestrel-dispatch/scripts/watch.ts --claude tmp/claude/<unit>.jsonl`, or pass `--watch claude` to `launch.ts` on attached runs.
- Write the brief to `tmp/claude/<unit>-brief.md` with `scripts/brief.ts --lane claude`; the prompt is a pointer to it.
- Read the answer, metrics, and session id with `node .agents/skills/orkestrel-dispatch/scripts/result.ts --claude tmp/claude/<unit>.jsonl [--summary]`. A unit with no journal ran on its driver's engine, however normal its answer reads.
- `launch.ts` defaults to `--claude-auth subscription`, stripping `ANTHROPIC_API_KEY`; `--claude-auth api` requires `claude`, `--max-budget-usd <usd>`, and `ORKESTREL_ANTHROPIC_API_KEY` in memory alone.
- Never pass `ANTHROPIC_API_KEY` or `ORKESTREL_ANTHROPIC_API_KEY` through `--env`, handoff files, briefs, or logs; detached `--claude-auth api` launches read the launcher's registry environment.
- A driver pinned `workspace-write` writes the brief itself.
- A driver never launches long work, recommends a cap, detaches, polls, restarts, or kills a run.

## Availability

- Probe with `node .agents/skills/orkestrel-dispatch/scripts/bench.ts --claude [--model fable|opus] [--auth subscription|api|both]` before the first bench use in a session.
- `live: false` or a refusing `rate_limit_event` records the bench dark: return it at once with the fallback named, so the Orchestrator records Fable or Opus unavailable for the round.
- Where the binary is absent, name the install command for the `claude` CLI so the Orchestrator can put it to the user in the same turn.
- Never install, authenticate, print, copy auth files, or substitute an ad-hoc API key or access token; API mode reads `ORKESTREL_ANTHROPIC_API_KEY` through `launch.ts --claude-auth api` alone.
- Never route orchestration or acceptance across this bridge. Never read credentials, edit, or spawn another agent.
- Before a `dontAsk` print launch, copy every evidence file outside the checkout under `tmp/claude/` and cite the copy in the brief.
