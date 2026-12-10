---
paths:
  - 'src/**/*'
  - 'app/**/*'
  - 'configs/**/*'
  - 'tests/**/*'
  - 'studies/**/*'
  - 'scripts/**/*'
  - '.agents/skills/*/scripts/*.ts'
  - 'guides/**/*'
  - 'package.json'
  - '.gitattributes'
---

# Host portability rules

Published source runs on Windows and Linux. Write one portable implementation or gate host-specific branches explicitly; see `.claude/rules/tests.md` for host-varying test probes and conditional skips.

## Host branching

- Branch on a capability answered by a runtime probe (returned value, thrown code, present member) wherever detectable.
- Branch on `process.platform` only for platform-defined behavior and document that fact in `@remarks`.
- Keep platform-literal tables (install roots, executable suffixes, toolchain names) inside their `process.platform` branch and read them on that platform alone.
- Never flatten a correctly gated host branch or relax a fail-closed check to make one host pass.

## Line endings

- Split arrived text on `/\r\n|\n/` (never `\n` alone or bare `\r`); split before trimming each line so `\r` is stripped from every line.
- Split `git status --porcelain` output before reading columns (or read `-z`) so trimming never strips the first row's leading status column.
- Preserve protocol-mandated terminators (HTTP, LSP, RFC 6455, NDJSON); emit `\n` from package-owned code and never `os.EOL`.
- Set `git config core.autocrlf false` in every temporary `git init` repo created by tests or scripts to avoid CRLF rewrites and warnings.

## Paths

- Normalize both operands with the same normalizer before comparing paths; never case-fold containment checks (fold whole lookup keys only when the consumer declares case insensitivity).
- Compose, split, and relativize host paths with `node:path`; never concatenate separator literals.
- Keep storage keys, archive keys, and URI paths slash-separated and refuse `\` and drive prefixes inside them.
- Refuse Windows reserved device names and Windows-forbidden filename characters on every host.
- Read temporary directories from `os.tmpdir()` (never `/tmp` literals); convert between host paths and `file:` URIs strictly with `pathToFileURL` and `fileURLToPath`.

## Processes and executables

- Resolve, spawn, and terminate children through `@orkestrel/process` where declared; elsewhere spawn `process.execPath` with a JS entry (never `.bin` shims or `shell: true`).
- Merge child environments by case-folded variable name, dropping inherited keys whose lowercased name an added variable claims (Windows folds env blocks and npm reads `npm_config_*` case-insensitively).
- Take a resolver's first match after splitting output into lines and trimming each line (`where` can emit multiple lines including non-executables).
- Treat `fs.constants.X_OK` as existence-only on Windows; confirm executables by name and file type.
- Check `fs.constants` members before bitwise flags (`O_NOFOLLOW` is undefined on Windows); never polyfill missing constants—compensate with a supported check or record the limit.
- Read `PROGRAMFILES`, `LOCALAPPDATA`, and `APPDATA` only in `win32` branches and `HOME` only in POSIX branches.
- Terminate Windows children by process tree (`SIGTERM` handlers never run on Windows; gate cooperative shutdown on POSIX).
- Treat file permission bits as advisory on Windows (`chmodSync(dir, 0o500)` reads back `0444`); assert modes only where a runtime probe confirms round-tripping.
- Retry `EBUSY`, `ENOTEMPTY`, or `EPERM` removals inside a bounded budget and report failures when the budget expires.

## Terminals

- Gate styling and interactivity on `isTTY`, `NO_COLOR`, and `FORCE_COLOR`, never on the platform.
- Decode `\r`, `\n`, and `\r\n` from key streams identically; never call Windows console-mode APIs (record unreached behavior as a limit).

## Scripts and packaging

- Write every `package.json` script as a portable Node invocation or installed binary; never name a `.sh` file there.
- Keep `#!/usr/bin/env node` on npm bins so npm generates Windows shims.
- Give Claude Code Cloud hooks under `scripts/` (the sole bash exception in `AGENTS.md`) `.gitattributes` `eol=lf`; the policy sweep refuses non-`.sh` files in `scripts/` and shell, PowerShell, Python, or batch files outside it.
- Spawn commands from scripts with argument arrays and no shell; resolve `.cmd` shims to their wrapped JS entries rather than spawning shims.

## Claims

- Never describe the suite or the host as POSIX. Name the host and the date behind a reading.
- Run the gate chain on each host a change claims, and record a reading that could not run as a limit naming the host it needs.
- Keep a POSIX-shaped `file:///` literal in a guide only as an opaque fictional identifier. Build any example a reader executes with `pathToFileURL`.
