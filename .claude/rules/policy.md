---
paths:
  - 'configs/**'
  - 'tests/setupPolicy.ts'
  - 'tests/policy.test.ts'
  - '.oxlintrc.json'
---

# Policy instruments, host staging, and text integrity

Enforce every policy law in exactly one unsuppressible instrument and keep staged host files portable across every target workspace.

## Policy instruments

- Place every policy rule in exactly one instrument: `configs/policy.ts` (Oxlint plugin `policy`) owns single-file AST rules; `tests/setupPolicy.ts` (sweep) owns path-shaped, text-shaped, and suppression rules.
- Choose the instrument by defeat resistance: an instrument must not be suppressible by what it polices (`oxlint-disable` defeats plugin rules; nothing in a file suppresses the sweep).
- Write each visitor in `configs/policy.ts` as a one-line context-binding arrow delegating to a module-scope `report{Noun}` function; never inline rule logic in the returned visitor table.
- Change the code when an instrument reports a violation; never silence or skip an instrument.
- The sweep's `surface` rule reads fleet guides (`node_modules/@orkestrel/scaffold/dist/host/guides/` in targets; `guides/` in scaffold) and checks `## Surface` bare names.
- `surface` compares those bare names against live barrel exports and target-owned root `tests/setup*.ts` exports, excluding `HOST_PATHS` members and `tests/setupDistribution.ts`.
- `surface` matches bare names per `.claude/rules/names.md` § Fleet name ownership and grandfathers names admitted under transfer rule 5.
- Keep every barrel statement in `.claude/rules/architecture.md` § Barrel exports form; `surface` refuses unreadable barrels, missing hosted guide roots, and catalog rows lacking hosted guides.
- Read only the catalog beside the guides `surface` reads so targets consume rows from the staged catalog alone.
- To exclude a local directory from `readPolicyProse`, add its root-anchored literal path to `.gitignore`; an unanchored name skips outside `POLICY_PROSE_PROTECTED` roots, and globs and negations skip nothing.
- Edit `POLICY_PROSE_EXCLUSIONS` or `POLICY_PROSE_EXCLUSION_PATHS` only for fleet-wide exclusions; no `.gitignore` entry excludes any path inside a `POLICY_PROSE_PROTECTED` directory.
- When `.agents/orchestration.md` exists, `inspectPolicyCeilings` enforces `POLICY_CEILINGS` byte limits per instruction tier.
- Under the same guard, `inspectPolicyDirectives` enforces `<= 240`-char bullets, zero `YYYY-MM-DD` dates outside `.agents/platforms/*.md`, zero filler phrases, and zero `>= 48`-char duplicates across non-bridge files.
- Specifically, `inspectPolicyDirectives` scans `AGENTS.md`, bridges, `orchestration.md`, `.agents/{orchestration,platforms,transports}/*.md`, `.claude/{rules,agents}`, `.gemini/agents`, and `.agents/skills/*/SKILL.md`.

## Instrument coverage and limits

The `policy` plugin reads declaration syntax and filename; the sweep reads paths and workspace text; neither reads semantic meaning.

- Plugin proves: module functions sit in function-kind files, module data sits in data-kind files, centralized declarations are exported, and classes sit in matching implementation or `errors.ts` files.
- Plugin proves: `constants.ts` declares only UPPER_SNAKE_CASE consts without bare collection literals, and interface or type-alias properties are `readonly`.
- Plugin proves: `let` stays within counted-loop rules in `.claude/rules/typescript.md` § Bindings (review checks loop targets); nested functions fail outside callbacks over `POLICY_NESTED_GLOBS` and `POLICY_SCRIPT_GLOBS`.
- Plugin proves: skill scripts export every top-level declaration with a doc block and run only their entry guard (`POLICY_SCRIPT_GLOBS`).
- Plugin proves: source over `POLICY_ENDING_GLOBS` never trims before splitting on `'\n'`, reads `os.EOL`, or imports `EOL` from `node:os`.
- Sweep proves: zero `eslint-disable`, `oxlint-disable`, or `prettier-ignore` in source, test, config, script, or sheet files.
- Sweep proves: bidirectional `.claude/rules/*.md` and `AGENTS.md` rule-map parity, and skill proofs import no skill file except their own script.
- Sweep proves filename portability over `POLICY_PORTABILITY_GLOB`: no Windows reserved device names, forbidden characters, trailing dots or spaces, or case-only sibling collisions.
- Sweep proves script portability: no `.sh` in `package.json` scripts, and no shell, PowerShell, Python, or batch files outside `scripts/`.
- Prove host-refused filenames from path populations rather than written files, because Windows rejects `<`, folds case collisions, and turns `:` into alternate data streams.
- Limits enforced by cleanup and independent review:
  - The plugin does not prove collection freezing (`Object.freeze([…])` and other calls share one AST shape); the freeze rule in `.claude/rules/architecture.md` § Kind purity still binds.
  - The plugin checks `parse*`, `create*`, `create*Plugin`, and `create*Plugins` names without return arity; misfiled helpers, parsers, guards, or compilers are review findings.
  - `DATA_EXEMPT_FILES` (`helpers.ts`) skips `data` diagnostics so callable namespaces pass; module constants still belong in `constants.ts`.
  - Ambient declaration files (`.d.ts`, `.d.mts`, `.d.cts`) sit outside placement and line-ending rules.
  - The plugin does not inspect class-expression members; the nested-function law still binds.
  - The plugin performs no module resolution and decides no barrel membership; `tests/guides.test.ts` proves reachability. Never add module resolution to the plugin.

## Host staging

- Keep `configs/policy.ts` free of imports entirely so the vendored Oxlint plugin resolves in every workspace, core-only included.
- Keep `configs/helpers.ts` free of dependencies absent from core-only workspaces; isolate `playwright` and `@vitest/browser-playwright` in `configs/browsers.ts` for browser workspaces.
- In any file vendored byte-identical, import only `node:` modules or packages declared in `BASE_DEV_DEPENDENCIES`; refuse other `@orkestrel/*` imports (`tests/src/server/helpers.test.ts` checks every vendored JS/TS module).
- Base packages resolve in their own checkouts through `exports` to built `dist/`, so vendored imports run after `npm run build`; generated root `tsconfig.json` maps own specifiers to source so `npm run check` needs no build.
- In the `@orkestrel/scaffold` checkout, update `expanded` in `tests/distribution.test.ts` and regenerate `host.json` with `npm run build` whenever adding or removing any `CANON_PATHS` or `HOST_PATHS` entry.

## Text integrity

- Store text as UTF-8.
- The sweep refuses non-UTF-8 bytes, replacement characters, byte-order marks, and C0/C1 control characters (other than tab, LF, CR) across authored Markdown, suppression-sweep files, and `POLICY_TEXT_GLOB`.
- Write required control characters as `\u` escapes; when a file-edit tool decodes escapes on write, encode the backslash as `\u005c`.
- Inspect broad generated or migrated edits for mojibake and trailing debris, which the sweep leaves to readers.
- Preserve intentional Unicode punctuation and symbols; do not strip valid non-ASCII characters.
- Never renormalize Unicode while rewriting a file: retyping can fold decomposed sequences (`e` + U+0301 into U+00E9) with an invisible diff.
- Move exact code-point lines rather than retyping them and compare bytes with `od -c` or a code-point dump.
