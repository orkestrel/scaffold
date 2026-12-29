---
paths:
  - '*.md'
  - 'guides/**/*.md'
  - 'tests/guides.test.ts'
  - 'src/**/types.ts'
  - 'src/**/index.ts'
  - 'app/**/types.ts'
  - 'app/**/index.ts'
  - 'src/styles/**/*'
  - '.agents/skills/**/*.md'
  - '.claude/skills/**/*.md'
---

# Documentation and parity rules

Documentation is an enforced contract. See `AGENTS.md` § Writing and `.claude/rules/writing.md` for prose rules.

## Authority and workflow

- Read the matching spec or guide before code, form the intended design, then compare implementation; existing code is evidence, not authority.
- Keep `AGENTS.md` and its linked rules as the sole convention source; never copy instruction rules into guides.
- Maintain `guides/README.md` with both a concept index (`spec <-> source <-> tests <-> showcase`, omitting columns this workspace lacks) and a directory index.
- Treat `ROADMAP.md` as the sequenced plan of record where present; each chunk reaches green before the next.
- Demonstrate public API in application source, prove journeys there, rebuild selected showcases for publication, and name each `showcase/<application>.html` (`browser.html` for base modes) in the concept index.
- Document each integration surface's validated hookup per supported client: exact commands, auth and approval model, and limits where a client cannot reach part of the surface.

## Parity

- Every backticked API in a guide resolves to a public export; every public export is documented; TypeScript, SCSS, Markdown, tests, and showcase stay aligned.
- Never suppress or weaken parity tests; fix drift in source or guide.
- Keep guide `Summary` cells equal to export doc-block descriptions (`findDrift` form: `{@link}` as code token, collapsed whitespace) and titled `@example` blocks equal to titled guide fences.
- Keep the README pitch equal to the guide tagline (each a noun phrase in the blockquote directly following the H1).
- Author `tests/guides.test.ts` with `GuideCommand` (`@orkestrel/guide`), passing inventory policy and direct host ports, registering assertions inside its anonymous `execute` callback.
- Run `npm run test:guides` for read-only parity; pass `-- --to guide` or `-- --to source` only for an explicit rewrite direction.
- Import setup modules in `tests/guides.test.ts` only inside the `execute` callback, and prove `GuideCommand` with build output absent.
- Follow TSDoc voice in `Summary` cells.
- Treat vendored dependency guides as mirrors outside local-link parity; refresh fetched bytes instead of rewriting them.
- Place tab-indented code fences outside list items so `oxfmt` never mixes continuation spaces with tabs (which `git diff --check` refuses).
- Derive every figure in a guide by running committed code over committed data; never copy figures from briefs, reports, or reviews.
- Falsify prose claims by executing flagship fences in `tests/guides.test.ts` and asserting claimed return values; pair any substring check with an executed behavioral assertion.
- Re-read prose after implementation so limit statements describe shipped behavior rather than losing options or unearned claims.

Behavioral interfaces and classes:

- Document public methods under `## Methods` with one method table per interface keyed by its backticked name, matching call-signature members exactly while keeping readonly data properties in `## Surface`.
- Each implementing class exposes exactly its interface methods without missing or extra public behavior.
- Pair a class with `{Class}Interface` for shared method tables; a class implementing a differently named interface (`MemorySource` implementing `ByteSourceInterface`) carries its own `## Methods` table and method doc blocks.
- Scope guides to one module directory (or one layer concept with its backends); cover cross-cutting environment-root helpers with behavioral tests.

## Guide examples

- Import through published specifiers in guide fences: `@orkestrel/<name>` for primary/core API and `@orkestrel/<name>/<environment>` for secondary environments.
- Never use in-repository `@src/*` aliases in public guide examples.

## Agent-facing surfaces

- Put the critical path first in tool descriptions (worked example, key nesting, reply shape) because harnesses abbreviate nested schemas.
- Make every refusal name the subject, exact key path, expected shape, valid candidates, and every missing or unexpected item in one message.
- Keep computed refusal provenance (token, span, reason, known field); never invent the caller's intended value or field.
- Refuse malformed input with correction guidance rather than coercing or dropping it; use `repairValue` only for documented lossless leaves, and JSON-encode length-capped untrusted identifiers in diagnostics.
- Separate mutations (return acknowledgement) from reads (return state) and state that split in both tool descriptions.

## Workflow skills

- Skills prescribe reusable process without copying coding, naming, placement, syntax, lifecycle, or test laws from `AGENTS.md` and rules; use role and lane terms from `.agents/orchestration.md` § Roles.
- Name skill directories `orkestrel-<word>` (prefix plus one word); drop the prefix only for portable framework skills binding none of this repo's rules (`enterprise-bootstrap` and `enterprise-veneer` are exceptions).
- Keep `SKILL.md` concise and route conditional detail to one-level `references/`; cite another skill's reference by skill and title, never as a bare `references/<name>.md` path.
- Name every `references/*.md` and `scripts/*.ts` file from `SKILL.md`, delete unreferenced references, and leave no template TODOs.
- Limit each skill directory to `SKILL.md`, `agents/openai.yaml`, named `references/*.md`, and named `scripts/*.ts`.
- Frontmatter holds only `name` (exact directory name) and `description` (single-line scalar or `>-` folded block containing a sentence starting `Use `).
- Keep model routing and package version catalogs out of skills.
- In `@orkestrel/scaffold`, register every added canonical skill in `TARGET_SKILL_NAMES` (`src/core/constants.ts`) and in `tests/distribution.test.ts`, `tests/src/core/Compiler.test.ts`, and `tests/src/core/compilers.test.ts`.
- Also update the pointer-file count in `tests/src/bin/CLI.test.ts` and run `npm run build` to refresh `host.json`.
- Sync `tests/distribution.test.ts` `expanded` and regenerate `host.json` on any `CANON_PATHS` or `HOST_PATHS` change per `.claude/rules/policy.md` § Host staging.
- Put repeatable skill steps in `scripts/<name>.ts` run with `node .agents/skills/<skill>/scripts/<name>.ts`, documenting flags and exit codes in `SKILL.md` or a named `references/scripts.md`.
- Cite another skill's script by its full `.agents/skills/<skill>/scripts/<name>.ts` path (the policy sweep attributes bare `scripts/<name>.ts` to the citing skill).
- Skill scripts obey `AGENTS.md`, `typescript.md`, `names.md`, `portability.md`, and `architecture.md` no-nested-function and wrapper laws with these adaptations:
  - Self-contained (`node:` imports only, no sibling script imports; kind-file placement stops at scripts and `child_process` replaces `@orkestrel/process`).
  - Export every top-level declaration with a doc block directly before it; `policy/no-malformed-script` refuses unexported declarations, undocumented exports, and extra top-level statements.
  - Guard execution with `if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename)` so imports run nothing; put usage and exit codes in the opening comment.
  - Spawn `process.execPath` or executables with argument arrays and no shell (except npm shims lacking a sibling `npm-cli.js`).
  - Mirror every script at `tests/agents/skills/<skill>/scripts/<name>.test.ts` testing exported functions and CLI child execution against scratch fixtures (importing no other skill file).
- In targets, run built script twins (`node node_modules/@orkestrel/scaffold/dist/agents/skills/<skill>/scripts/<name>.js` emitted by `build:skills`).
- Derive spawned sibling extensions with `extname(fileURLToPath(import.meta.url))` and add any referenced `.agents/templates/` file to the copy step in `build:skills`.
- Resolve sibling canon files from `import.meta.url` and workspace files (`package.json`, `tmp/`, `tests/`) from `process.cwd()`.
- Parse CLI flags with strict `parseArgs` (`node:util`, never wrapped), declaring repeatable flags with `multiple: true` and parsing only before the first bare `--` when forwarding a command.
- Enforce single operation mode when flags select distinct actions; combine additive report-section flags when documented; exit `64` with stderr reason and usage line on any usage refusal.
- Print terminal output by default; offer `--json` for parsers and `--out FILE` (`.txt` list, `.json` structure) when downstream readers consume the output, stating each in usage.
- Verify every taught API against its installed declaration entry before landing, and write taught `@orkestrel/*` symbols (from `BASE_DEV_DEPENDENCIES` only) as named imports inside Markdown fences for the policy sweep.
- Write `agents/openai.yaml` as one root `interface:` mapping with `display_name`, `short_description`, and `default_prompt` in order, two-space indented, non-empty single-quoted scalars (`''` for apostrophes).
- Name `$<directory>` in `default_prompt` and add no extra `agents/openai.yaml` keys unless a consumer requires them.
- Use `skill bridge` for `.claude/skills/<name>/SKILL.md` pointers (`harness bridge` is owned by `AGENTS.md`), keeping a 1:1 twin for every canonical skill with zero bridge-owned references.
- Give each skill bridge its canonical skill's verbatim `name` and `description`, name `.agents/skills/<name>/SKILL.md`, and add no competing instructions.
