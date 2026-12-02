# Antigravity transport contract

For harnesses that route work to the Gemini 4 Neon bench, follow this file. Route: `neon` (and `planner`, `reviewer`, or `analyst` when paired as the second independent engine). Read `.agents/orchestration.md` first; native Gemini roles run without this transport or a bench probe. `.agents/skills/orkestrel-dispatch/SKILL.md` § Launch owns the driver and launch contract.

## Models

```text
ANTIGRAVITY_DEEP_MODEL=gemini-4-carbon              deep-round lane or read-only consultation
ANTIGRAVITY_NEON_MODEL=gemini-4-neon                default high thinking; xhigh for a stated hard-reasoning need
ANTIGRAVITY_CLOSED_MODEL=gemini-4-hydrogen          a fully specified unit with a closed shape
ANTIGRAVITY_MECHANICAL_MODEL=gemini-3.5-flash-lite  mechanical tasks, gates, lookups, dark-bench reads
```

## Carbon routing

- When Antigravity hosts and `/swarm` is active, start the Carbon worker with `swarm{action:"add", name, model:"gemini-4-carbon-high", brief}` (and never call `swarm` unprompted outside `/swarm` unless a named skill directs it).
- When `/swarm` is inactive and the Antigravity session model itself is Gemini 4 Carbon, start a clean Carbon lane with `invoke_subagent` and `Model: "inherit"`.
- Otherwise, reach Carbon with `agy -p --model gemini-4-carbon --mode plan` under `launch.ts` when `agy` is installed. When `/swarm` is inactive, the parent session does not run Carbon, and `agy` is absent or its probe fails, record Carbon dark and seat Gemini 4 Neon (`Model: "pro"` in Antigravity, `agy --model gemini-4-neon` elsewhere). Name every substitution in the brief and carrying commit.

## Command

```text
node .agents/skills/orkestrel-dispatch/scripts/launch.ts --journal tmp/gemini/<unit>.jsonl --errors tmp/gemini/<unit>.err --cap <seconds> --status -- agy -p "Read tmp/gemini/<unit>-brief.md and execute it exactly. Your final message is the report it specifies." --model gemini-4-neon --output-format stream-json --mode <mode>
```

- Pass `--mode plan` for read-only routes and `--mode accept-edits` for writing routes; add `--sandbox` when sandboxing is required; never pass `--dangerously-skip-permissions` unless the host blocks `--mode` and the brief records it.
- Write the brief to `tmp/gemini/<unit>-brief.md` with `scripts/brief.ts --lane gemini`; the prompt is a pointer to it.
- Resume with `agy --conversation <id>` (never `--resume`, which `agy` does not carry).
- A driver never launches long work, recommends a cap, detaches, polls, restarts, or kills a run.

## Availability

- `agy` is not wired into `bench.ts` or `result.ts` and has not been measured live on this Windows host (recorded 2026-11-30). Before first bench use in a session, probe `agy --version` and one bounded prompt (`agy -p "Reply with the single word READY and nothing else." --model gemini-4-neon --output-format stream-json --mode plan`). When `agy` is absent or the probe fails, record the Antigravity bench dark and fall back per `.agents/orchestration.md` § Benches.
- Never install, authenticate, or substitute an API key, access token, or copied auth file.
- Never route orchestration or acceptance across this bridge. Never read credentials, edit, or spawn another agent.

## Journals

Journals live under `tmp/gemini/` and are never committed. `.agents/orchestration.md` § Cleanup owns their deletion.
