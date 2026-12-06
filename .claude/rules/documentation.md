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

Documentation is an enforced contract. These rules govern guides, parity, examples, agent-facing surfaces, and skill files; `AGENTS.md` § Writing and `.claude/rules/writing.md` govern their prose.

## Authority and workflow

- Read the matching spec/guide before code, form the intended design, then compare implementation. Existing code is a verification target, not ground truth.
- `AGENTS.md` and its linked rules are the sole convention source. Do not create competing instruction copies in guides.
- `guides/README.md` is the map: maintain both a concept index and a directory index. The concept index runs `spec ↔ source ↔ tests ↔ showcase` minus every column whose subject this workspace lacks, so an app-only workspace that publishes no library and builds no showcase still owes a full index over the columns it has.
- Where the repository keeps one, `ROADMAP.md` is the sequenced plan of record. Each chunk reaches green before the next.
- Demonstrate public API in application source, prove its journeys there, and rebuild the selected showcase pages for publication.
- Name each `showcase/<application>.html` page that demonstrates the row in the concept index's showcase column; name `browser.html` for the base modes.
- An integration surface's guide documents the validated hookup for each supported client: the exact commands run, the authentication and approval model that client needs, and the honest limit wherever a client cannot reach part of the surface.

## Parity

- Every backticked API in a guide resolves to a real public export.
- Every public export is documented.
- TypeScript, SCSS, Markdown, tests, and showcase remain aligned.
- A parity failure identifies drift; never suppress or weaken the test.
- A guide `Summary` cell equals its export's doc-block description paragraph, both read in the form
  the `findDrift` function compares (a `{@link}` tag written as its target's code token, whitespace
  collapsed, a code span's boundary whitespace trimmed); a titled `@example` equals the guide fence
  under the heading of that title; and the README pitch equals the guide's tagline.
  `tests/guides.test.ts` asserts each through the `findDrift` function and the `tagline` method
  that `@orkestrel/guide` exports. Invoke the public `GuideCommand` class there with the package's
  inventory policy and direct host ports, and register the package assertions in the anonymous
  callback passed to its `execute` method. The command owns argument validation, explicit
  rewriting, and remaining-drift reporting. Run `npm run test:guides` for read-only parity
  assertions. Use
  `npm run test:guides -- --to guide` or `npm run test:guides -- --to source` only when choosing
  an explicit rewrite direction. The package authors `tests/guides.test.ts`.
- In `tests/guides.test.ts`, import a setup module only inside the callback passed to `execute`. Prove the guide command with build output absent.
- The TSDoc voice rule governs a doc block, and a `Summary` cell carries that block's description
  paragraph, so the same voice governs the cell. A guide tagline and a README pitch are noun
  phrases, and each is the blockquote under its file's H1.
- A vendored dependency guide is a mirror. Its relative links address the upstream tree and resolve to nothing here, so they are outside local-link parity. Refresh a mirror rather than rewriting it: a rewritten copy is a translation, and no comparison against the fetched bytes can check it.
- Place a fence whose code is tab-indented outside a list item: inside one, `oxfmt` writes the item's continuation spaces before each tab, which `git diff --check` refuses.
- Derive every figure a guide states by running committed code over committed data. Never copy a figure from a unit report, a brief, or a review.
- Falsify a prose claim the way you falsify a code claim. The parity test proves a name exists, never that a sentence about behavior is true, so run the example and read what it returns. A `// false` beside a call that returns `true` is a defect. `tests/guides.test.ts` executes the flagship fences, per `.claude/rules/tests.md`.
- Assert a prose claim about behaviour with an executed assertion that breaks if the claim goes false: `expect(text).toContain('a spawn fault reports null')` passes unchanged when the code starts returning something else. Keep a substring check only as a presence guard beside the executed assertion, and never close a row whose close condition names a behaviour on a substring.
- Re-read the prose last, against what shipped. Where a change documents a limit rather than closing it, check that the sentence states the limit and neither describes the option that lost nor claims more than the code earns.

For behavioral interfaces/classes:

- Document public methods under `## Methods`.
- Use one method table per interface, keyed by its backticked name.
- The table's methods exactly match the interface's call-signature members.
- Readonly data properties remain in the interface's `## Surface` row.
- Each implementing class exposes exactly its interface methods—no missing or extra public behavior.
- Name the interface a class implements `{Class}Interface` when one method table serves both: parity pairs a class with the interface named for it alone. A class with members that implements an interface of another name, such as `MemorySource` implementing `ByteSourceInterface`, carries its own `## Methods` table, and each method in it carries its own doc block, because parity reads that table's summaries from the class and never from the interface.

Parity scope:

- Normally scope a guide to one module directory.
- A layer concept may include the core module and backend modules implementing it.
- Cross-cutting environment-root helpers are covered by behavioral tests rather than forced into one module guide.

## Guide examples

Code fences import through the package's published specifier:

- primary/core API: `@orkestrel/<name>`;
- secondary environment API: `@orkestrel/<name>/<environment>`.

Never use in-repository `@src/*` aliases in public guide examples; reserve them for source/tests.

## Agent-facing surfaces

A skill, a tool description, and a refusal message each teach an agent mid-task. When you write one:

- Put the critical path in the tool description, most important first: a worked example, the key nesting, and the reply shape. A harness abbreviates a nested schema and delivers the description intact; never leave the teaching to the schema.
- Make every refusal orient, name, or correct: state the subject, the exact key path, the expected shape, the valid candidates, and every missing and every unexpected item, in one refusal.
- Keep the provenance a refusal computed, its token, span, reason, and known field, and never invent the value or field the caller intended.
- Refuse with the correction in the message. Never coerce a malformed input and never silently drop it. A door can repair a lossless leaf through the `repairValue` function where its guide states that it does, and, where the door serves a model, its tool description states it too. Encode an untrusted identifier in a diagnostic, JSON-encoded and length-capped, so malformed input cannot fake or balloon the message.
- Acknowledge or state, never both: a mutation returns an acknowledgement and a read returns state. Say the split in both tools' descriptions so neither is polled for the other's job.

## Workflow skills

- Skills prescribe reusable process; they do not copy naming, placement, syntax, lifecycle, or test laws from `AGENTS.md` and rules.
- In a skill, name the judgment a role holds, a unit at work, and the execution lane with the terms `.agents/orchestration.md` § Roles fixes.
- Name a skill directory `orkestrel-<word>`: the prefix and one word naming the process or the subject, such as `orkestrel-harden` or `orkestrel-journey`. Never a second word.
- For a portable skill that teaches an external framework, takes the host project's own `AGENTS.md` file as its code law, and binds none of this repository's rule files, drop the `orkestrel-` prefix and name the skill for the framework a reader searches for. Add no other exception. The `enterprise-bootstrap` skill meets that test and keeps its name: it carries Bootstrap 5.3 craft, assumes no stack, and names the `.agents/orchestration.md` and `.claude/rules/quality.md` files only where they are present. Do not rename it into the namespace.
- Keep `SKILL.md` concise and route conditional detail to one-level `references/`.
- In a `SKILL.md`, name another skill's reference by that skill and the reference's title, never as a `references/<name>.md` path; the policy sweep attributes that token to the citing skill.
- In the `@orkestrel/scaffold` checkout, when you add a canonical skill, register it in `TARGET_SKILL_NAMES` in `src/core/constants.ts`, in the skill lists of `tests/distribution.test.ts`, `tests/src/core/Compiler.test.ts`, and `tests/src/core/compilers.test.ts`, and in the pointer-file count of `tests/src/bin/CLI.test.ts`, then regenerate `host.json` with a build.
- In the `@orkestrel/scaffold` checkout, when you add or remove any file under `CANON_PATHS` or `HOST_PATHS` (a skill script or reference included), update the `expanded` vendored host inventory in `tests/distribution.test.ts` and regenerate `host.json` with `npm run build`.
- Name every Markdown file in a skill's `references/` from its `SKILL.md`, and delete a reference nothing names.
- Frontmatter contains only `name` and a trigger-focused `description`.
- Set `name` to the skill's own directory name.
- Write `description` as a single-line scalar or a folded `>-` block, and no other shape. Include in it a sentence beginning `Use ` that names when to invoke the skill.
- Do not put model routing or package version catalogs in a skill.
- Validate every referenced resource, leave no template TODOs, and limit each skill directory to `SKILL.md`, `agents/openai.yaml`, the `references/*.md` files its `SKILL.md` names, and the `scripts/*.ts` files its `SKILL.md` names; add no other file or directory.
- Put a repeatable or idempotent step of a skill in `scripts/<name>.ts`, run with `node .agents/skills/<skill>/scripts/<name>.ts` from the checkout root under Node's type stripping, and name the script from `SKILL.md`, and its arguments and exit codes from `SKILL.md` or from a `references/scripts.md` file that `SKILL.md` names, so an executor runs it instead of re-deriving the step. Name another skill's script by its full path under `.agents/skills/<skill>/scripts/`; the policy sweep attributes a bare `scripts/<name>.ts` token to the skill whose `SKILL.md` carries it and requires a qualified path to exist.
- Keep a skill script simple: one repeatable step its skill needs. It obeys `AGENTS.md`, `.claude/rules/typescript.md`, `.claude/rules/names.md`, and `.claude/rules/portability.md` as written, plus the no-nested-function and wrapper laws in `.claude/rules/architecture.md`, with these adaptations:
  - It is self-contained: it declares every type, constant, and helper it needs even when another script declares the same one, and no file but its own proof imports it. The kind-file placement law stops at it, and the `@orkestrel/process` spawn rule yields to `child_process` there, because a target may not declare that package.
  - It exports every top-level declaration, each with a doc block, so its proof can test each function.
  - It runs `main` only when Node runs the file itself: `if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename)`. An import runs nothing. The `policy/no-malformed-script` lint rule refuses an unexported declaration, an export with no doc block directly above it, and any top-level statement other than an import, an exported declaration, or that one guard.
  - Its opening comment carries the usage line and the exit codes.
  - It spawns `process.execPath` or an executable by name with an argument array and never a shell, except the npm shim where no `npm-cli.js` sits beside the binary.

  Every script has a mirrored proof at `tests/agents/skills/<skill>/scripts/<name>.test.ts`. The proof imports the script to test its functions, and drives it as a child process against a scratch fixture to test its command line. The policy sweep refuses a script without a proof and a proof that imports a file under `.agents/skills/` other than its own script, lint refuses a script import other than a `node:` module, and a proof grows a case for every defect found.

- Run a script in a target through its built twin, `node node_modules/@orkestrel/scaffold/dist/agents/skills/<skill>/scripts/<name>.js`, because Node refuses to strip types for a file under `node_modules`; `.claude/rules/workspace.md` names the `build:skills` script that emits the twins. When a script spawns a sibling script, take the extension from the running file (`extname(fileURLToPath(import.meta.url))`), so the twin spawns `.js` and the checkout spawns `.ts`. When a script resolves a file under `.agents/templates/`, add that file to the copy in `build:skills`.
- Resolve a sibling canon file (a template, another script) from the script's own location with `import.meta.url`, and the manifest, `tmp/`, and the test tree from the working directory, because a target runs the script from `node_modules/@orkestrel/scaffold/dist/agents/` against its own checkout.
- Read arguments with `parseArgs` from `node:util`, with `strict: true` and every flag the script reads declared in its `options`: it refuses an unknown flag, a value-taking flag with no value, and a value that opens with `-` and is longer than `-`, outside the `--flag=value` form, and it reads `--flag value` and `--flag=value` alike. Never wrap `parseArgs` to change what it reads. Declare a flag that repeats (`--range`) with `multiple: true` and say in the usage line that it repeats. Where a script passes a command on, parse only the arguments before the first bare `--` and take the arguments after it as the command. Where flags select different work (`--visit` or `--plan`), the script names one operation mode per run and refuses two; where each flag adds a section to one report (`--tree` with `--headings`), the script combines them and its usage line says so. Exit 64 on every usage refusal and say on stderr what was refused: the `parseArgs` error message followed by the usage line, the usage line when no mode or two modes were given, and the flag with the value it takes when a value fails the script's own check.
- Print to the terminal by default. Offer `--json` for a reader that parses, and `--out FILE` (`.txt` for a list, `.json` for a structure) where another agent reads the result later or the output would crowd a context; a written file saves the tokens a terminal dump spends. Choose per script; state each form in its usage line.
- Verify each API a skill instructs an executor to call against the installed package's public entry before landing the instruction, and name the entry you read. A skill that names a symbol its package does not export teaches an executor to write a dangling import.
- Put every symbol a skill teaches in a named import inside a Markdown fence in `SKILL.md` or a named reference. The policy sweep reads fenced value and type imports from `@orkestrel/*` declaration entries; it does not read identifiers in prose or table cells, or validate call signatures and runtime behavior.
- Import only packages in `BASE_DEV_DEPENDENCIES` in those fences. The sweep refuses a package outside that set because a generated workspace need not install it.
- Write `agents/openai.yaml` as one root `interface:` mapping over exactly `display_name`, `short_description`, and `default_prompt`, in that order, each on its own two-space-indented line.
- Research the external schema only when a consumer needs a key outside `display_name`, `short_description`, and `default_prompt`, and add no key before then.
- Give every one of those keys a non-empty single-quoted scalar, and write an apostrophe inside it as `''`.
- Name the skill's own `$<directory>` token in `default_prompt`.
- Write `skill bridge` for a harness's `.claude/skills/<name>/SKILL.md` pointer to a canonical skill; `AGENTS.md` § Authority and loading owns `harness bridge`.
- Keep skill bridges minimal: they load one canonical workflow and add no competing instructions.
- Give a skill bridge its canonical skill's `name` and `description` verbatim, name the `.agents/skills/<name>/SKILL.md` path it loads, and give it no references of its own.
- Give every canonical skill exactly one skill bridge directory of the same name, and give every skill bridge directory a canonical twin.
- Review a skill bridge body's remaining instructions yourself: the policy sweep proves `name` and `description` parity, the named canonical path, and the absence of bridge-owned references, and nothing else about the body.
