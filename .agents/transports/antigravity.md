# Antigravity transport contract

For harnesses that route work to the Gemini 4 Neon bench, follow this file. Route: `neon` (and `planner`, `reviewer`, or `analyst` when paired as the second independent engine). Read `.agents/orchestration.md` first; native Gemini roles run without this transport or a bench probe. `.agents/skills/orkestrel-dispatch/SKILL.md` § Launch owns the driver and launch contract.

## Models

```text
ANTIGRAVITY_DEEP_MODEL=gemini-4-carbon  deep-round lane or read-only consultation
ANTIGRAVITY_NEON_MODEL=gemini-4-neon    --effort high; --effort xhigh for a stated hard-reasoning need
ANTIGRAVITY_CLOSED_MODEL=gemini-helium  a fully specified unit with a closed shape (fallback: gemini-4-hydrogen)
```

- Never pass `--model gemini-3.5-flash-lite` to `agy`: `agy` 1.6.3 refuses it with exit 1.
- Pass only the Gemini ids of this section to `agy`; the Claude ids that `agy models` lists belong to `.agents/transports/claude-cli.md`.

## Carbon routing

- When Antigravity hosts and `/swarm` is active, start the Carbon worker with `swarm{action:"add", name, model:"gemini-4-carbon-high", brief}` (and never call `swarm` unprompted outside `/swarm` unless a named skill directs it).
- When `/swarm` is inactive and the Antigravity session model itself is Gemini 4 Carbon, start a clean Carbon lane with `invoke_subagent` and `Model: "inherit"`.
- Otherwise, when `agy` is installed, reach Carbon through the launch and flags of § Command with `--model gemini-4-carbon --mode plan`.
- When `/swarm` is inactive, the parent session does not run Carbon, and `agy` is absent or its probe fails, record Carbon dark and seat Gemini 4 Neon (`Model: "pro"` in Antigravity, `agy --model gemini-4-neon` elsewhere).
- Name every substitution in the brief and carrying commit.

## Command

```text
node .agents/skills/orkestrel-dispatch/scripts/launch.ts --journal tmp/gemini/<unit>.jsonl --errors tmp/gemini/<unit>.err --cap <seconds> --status --watch gemini -- agy -p "Read tmp/gemini/<unit>-brief.md and execute it exactly. Your final message is the report it specifies." --model gemini-4-neon --effort high --output-format stream-json --mode <mode>
```

- Write the brief to `tmp/gemini/<unit>-brief.md` with `scripts/brief.ts --lane gemini`; the prompt is a pointer to it.
- For a read-only route, pass `--mode plan`, end the prompt with the sentence `Do not create or edit any file.`, and name no command in the brief.
- When a `--mode plan` answer asks for approval of a plan, refuse it as a report and launch again with that closing sentence in the prompt.
- For a writing route, pass `--mode accept-edits`. When its brief names a command, also pass `--settings tmp/gemini/<unit>-settings.json`.
- In that settings file, give the `permissions.allow` array one `command(<line>)` entry per command line, each line exactly as the brief writes it.
- Never pass `--mode auto`: under it, `lane.ts --status` read the host queue as empty while a peer held the lane (Windows, `agy` 1.6.3).
- Pass no `--print-timeout`; `launch.ts --cap` bounds the run.
- Never pass `--dangerously-skip-permissions` unless the host blocks `--mode` and the brief records it.
- Read the lane with `node .agents/skills/orkestrel-dispatch/scripts/result.ts --gemini tmp/gemini/<unit>.jsonl --out tmp/gemini/<unit>-result.md`; exit 3 means the journal holds no session or no answer.
- Expect a command or write that the mode and the allow rules do not admit to be denied: the denial ends the turn, `agy` exits 0, and `result.ts --gemini` exits 3 with `denials` of 1 or more.
- After a denial, read `permissionDenials` under `--summary`, add the allow rule or change the brief, and resume.
- Resume with `agy --conversation <id>` into a journal path no earlier run wrote, because `launch.ts` truncates the journal it opens.
- After a capped run (exit 124), which leaves its turn interrupted, resume that conversation or delete it with `agy conversations clean --yes <id>` before another writer takes the files.
- Never start the shared CLI server (`agy server start`) from a lane: it resumes interrupted turns.
- `.agents/transports/claude-cli.md` § Command owns the driver limits on launching, caps, detaching, polling, restarting, and killing; they bind `agy` runs unchanged.

## Availability

- Before first bench use in a session, run `node .agents/skills/orkestrel-dispatch/scripts/bench.ts --gemini`; exit 3 records the Antigravity bench dark.
- When the probe prints `cleaned: false`, delete its conversation with `agy conversations clean --yes <session>`.
- When the probe's `login` line reports no sign-in, ask the user to run `agy login`, or `scripts/antigravity.sh` in a terminal on a POSIX host; no role starts a sign-in.
- In Claude Code Cloud, `scripts/antigravity.sh` installs `agy` at session start and prints the API key or sign-in state; no role installs it.
- With `GEMINI_API_KEY` set and no account sign-in, `scripts/antigravity.sh` writes `"modelProvider": "gemini"` to `~/.gemini/antigravity-cli/settings.json` only when that file is absent, and `bench.ts --gemini` runs its round trip.
- On the API key route, route a model only after `bench.ts --gemini --model <id>` answers for it.
- Treat the probe and every reading of this file as taken on Windows with `agy` 1.6.3; `.agents/platforms/windows.md` § Processes dates them.
- On another host, list the descendants of the recorded pid after a cap per the dispatch skill's reference Long-running commands § Kill and relaunch: `agy` starts MCP servers as children.
- When `agy` is absent or the probe fails, record the Antigravity bench dark and fall back per `.agents/orchestration.md` § Benches.
- `.agents/transports/claude-cli.md` § Availability owns the credential refusals; they cover `agy` login state and session credentials unchanged.
- `.agents/transports/claude-cli.md` § Availability owns the routing and agent refusals; they bind this bridge unchanged.

## Journals

Journals live under `tmp/gemini/` and are never committed. `.agents/orchestration.md` § Cleanup owns their deletion.
