---
name: orkestrel-scout
description: >-
  Map terrain mechanically before anyone reads it: file trees with line counts, Markdown headings, export lines, a term census, the files that name a path, and unresolved `§` cross-references, written once and handed to the lane that reads. Use before writing a brief, before a Grok absorption lane, before a rename or a sweep, when a dispatch names the `scout` role, or whenever a question is "where is", "how big is", "what names this", or "which files carry this term".
---

# Scout

A map is mechanical; reading is not. Run the map first, hand it to the reader, and let the reader spend its context on judgment.

## Scripts

| Script               | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/map.ts`     | `--tree PATH` files with line counts and sizes; `--headings PATH` Markdown headings with lines, outside fenced blocks of backticks or tildes; `--frontmatter PATH` every key of a frontmatter block, a TOML file, or a YAML file with its whole value, nested keys dotted (`interface.default_prompt`); `--exports PATH` `export` lines in TypeScript files (a text reading); `--census TERM` every line carrying a term (give a term that opens with `-` as `--census=--term`); `--refs PATH` every line naming a path or its basename; `--anchors PATH` every `§ Heading` reference whose heading its target lacks. Each of those flags but `--refs` repeats, one value per flag: `--tree src --tree tests`. `--paths a,b` narrows a census or refs walk; `--ignore-case`; `--json`; `--out FILE` writes the map instead of printing it. Walks skip `node_modules`, `.git`, `dist`, `tmp`, `.orkestrel`, `.idea`, and `host.json`. |
| `scripts/salvage.ts` | `--t3` queries T3's `orchestration_v2_message_search` FTS5 index read-only through `node:sqlite`; `--claude` extracts `user` and `assistant` text blocks from Claude Code `.jsonl` logs, dropping `tool_use`, `tool_result`, and delegated-task echoes unless `--include-delegated` is set; `--query TEXT` (required; space-separated terms require all terms, `\|` splits alternative branches); `--t3-db PATH` / `--claude-dir PATH` override default stores; `--project PATTERN` filters project title or directory; `--role user\|assistant\|all`; `--limit N`; `--max-chars N`; `--json`; `--out FILE`. Exit `0` on success, `2` when a selected store path is missing, `64` on usage error.                                                                                                                                                                                                                                    |

## Map

1. Name the question and the roots it covers. Refuse an unbounded one.
2. Run `node .agents/skills/orkestrel-scout/scripts/map.ts` with the modes the question needs, in one call. Write the map to `tmp/units/<unit>-map.txt` (or `.json`) when a lane will read it; print it when you will.
3. For a rename or a deletion, run `--refs <path>` and `--census <name>` and own every file that comes back.
4. Before an absorption lane, put the map's path in the brief and strike from the brief every question the map already answers; the lane reads and judges, it does not enumerate.
5. Before a brief, read `--anchors` over the files the brief names; repair the references that block the brief and report the rest.

## Salvage

1. Extract prior decisions from T3 (`--t3`) or Claude Code (`--claude`) with `node .agents/skills/orkestrel-scout/scripts/salvage.ts --query "<terms>"` bounded by `--project`, `--limit`, and `--max-chars`, instead of loading raw `.jsonl` transcripts into context.
2. Read only the returned thread timestamps, roles, and text snippets; open an underlying log line range directly only when a surviving finding needs full surrounding prose.

## Refuse

- A question that needs reading at depth or a judgment: route it per `.agents/orchestration.md` § Routing and the size gate, with the map attached.
- A census over a term short enough to match inside unrelated words, without `--paths`.
