# Antigravity transport contract

For harnesses that route work to the Gemini 4 Neon bench, follow this file. Route: `neon` (and `planner`, `reviewer`, or `analyst` when paired as the second independent engine). Read `.agents/orchestration.md` first; native Gemini roles run without this transport or a bench probe. `.agents/skills/orkestrel-dispatch/SKILL.md` § Launch owns the driver and launch contract.

## Models

```text
ANTIGRAVITY_NEON_MODEL=gemini-4-neon                default high thinking; xhigh for a stated hard-reasoning need
ANTIGRAVITY_CLOSED_MODEL=gemini-4-hydrogen          a fully specified unit with a closed shape
ANTIGRAVITY_MECHANICAL_MODEL=gemini-3.5-flash-lite  mechanical tasks, gates, lookups, dark-bench reads
```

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
