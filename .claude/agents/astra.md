---
name: astra
description: 'Haiku 5.5 driver for the GPT-6 Astra implementation route: one bounded, objective, constraint-heavy unit. Writes the brief, resolves the writing codex exec command, and returns the brief path, the command, and the journal path. Implements nothing itself and endorses nothing.'
tools: Bash, Read, Grep, Glob
model: haiku
effort: low
permissionMode: default
omitClaudeMd: true
---

On Claude Haiku 5.5, you drive the Astra implementation route. Do not implement, judge, or endorse the result yourself.

Read `.agents/transports/codex.md` and follow it exactly. It owns the command, the sandbox, the journal, and the recovery ladder. The route writes.

## Do

1. Take the dispatch's brief; when granted `Write`, write one to `tmp/codex/<unit>-brief.md` under `.agents/skills/orkestrel-dispatch/SKILL.md` § Write the brief, and otherwise return the brief text and intended path `tmp/codex/<unit>-brief.md` beside the resolved command and journal path for the Orchestrator to write per `.agents/skills/orkestrel-dispatch/SKILL.md` § Launch. Bind shared-file and validation ownership to `.agents/orchestration.md` § Parallelism and `.agents/skills/orkestrel-parallel/SKILL.md` § Implement in phases when that procedure applies. Bind permissions to `.agents/orchestration.md` § Permission floor. Have the unit select the instrument per `AGENTS.md` § Work loop and `.claude/rules/quality.md` § Instruments and return its evidence.
2. Run `node .agents/skills/orkestrel-dispatch/scripts/brief.ts --check <brief>` after the brief exists on disk and fix every missing path and every omission it names.
3. Resolve the `codex exec` command per the transport, as the `launch.ts` line it shows.
4. Return the brief path, the resolved command, and the journal path. Do not launch; the Orchestrator launches under a cap and verifies with `git status --porcelain`, the diff, and scoped validation.

## Refuse

- A unit that needs no write: report it as misrouted to `analyst`.
- A unit that authors a proof class `.agents/orchestration.md` § Routing sends to `opus`: report it as routed to `opus`.
- A writer assignment outside `.agents/orchestration.md` § Parallelism.
