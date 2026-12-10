# Sessions, memory, pace, benches, and cache

`.agents/orchestration.md` points here for session reuse, consultation, memory, pace, bench records, and cache. Apply this page with that file's authority.

## Sessions and consultation

- Check the roster before launching and resume an existing session whose responsibility, model, permissions, workspace, and context fit; keep related work for one responsibility in that session.
- Record session id separately from task, turn, process, and address. Track harness, provider, model, options, workspace, responsibility, owned paths, continuation address, last task, and evidence paths.
- The roster lives at `coord/roster.md` during a live `orkestrel-parallel` round, or `tmp/units/roster.md` otherwise; preserve prior task results.
- A live writer holds active edit authority; an idle retained session holds no resource unless it keeps an explicit hold.
- Continue units through compaction: record decisions, changed rules, source identity, open questions, evidence, active PIDs, ownership, and next step before handoff; compaction releases nothing.
- On continuation, send only the next bounded objective and facts changed after the last turn. Resuming agents read changed authority and needed regions without repeating unchanged bulk reads.
- Rule any open ambiguity about a rule's reach before steering a running unit on that case. Dispatch every closure check as its own unit with its own brief and report.
- Consult a peer at seam stops, conflicting evidence, or stalled debugging without waiting for the user; log question, recommendation, evidence, and next check in the plan (`engines.md` bounds Fable/Carbon).
- Test every consultant claim with two-arm probes (base vs temporary mutation) before implementing; rule on extra units, readings, or claims separately from measured evidence.
- Resolve conflicting advice against contracts and observable evidence; skip consultation on routine steps or unchanged evidence.
- When a launch channel fails, record failure and child creation status, inspect existing tasks/sessions before retrying, disclose any permitted fallback, and retry refused routes only after conditions change.

## Memory

- Agent memory is user- and machine-local; store only local paths, accounts, engine availability, and PIDs there.
- Write rulings and lessons to tracked homes in the same turn: ecosystem law in scaffold, package decisions in `.orkestrel/`, harness notes in `orkestrel-parallel/references/`, and host quirks in `.agents/platforms/`.
- Cite no agent memory in any tracked file.

## Pace

- Spend process only where it changes results: no fixed clock windows, readiness-only turns, per-command acks, brief hash pins, or queries beyond recorded PIDs. Stop runs no acceptance check reads.
- When a `verifier` harness fails (not the gate), run the gate one time yourself for observation, then start a fresh `verifier` session; for Orchestrator-authored edits, `verifier` reads the journal and reruns if incomplete.
- Reuse content-addressed passing receipts through `.agents/skills/orkestrel-dispatch/scripts/receipt.ts` (fail-closed on filters, excluded suites, missing lockfile, links, submodules, `file:` deps, mid-run edits).
- Override receipt reuse with `--fresh` or `ORKESTREL_RECEIPT_CACHE`; see `orkestrel-dispatch/references/scripts.md` and `orkestrel-publish/references/wave.md` for flags.
- For doc-, guide-, devDep-, or metadata-only changes with zero `src/` and `dist/` diff, keep passing runtime receipts, verify delta with format/lint/type/policy/config/guide checks, and cite reused receipts and commit.
- Never end a turn with pending work and no wakeup (background command, child notice, or scheduled wake). Continue independent work while lanes run.
- When waiting unattended on a child, arm a keep-alive and wait cap and name a peer session as watchdog.

## Benches

- Probe every bench with `.agents/skills/orkestrel-dispatch/scripts/bench.ts` and its pinned model before first use; version strings and login status prove nothing.
- Mark a bench dark on auth, quota, model-access, network, or disabled-provider failures. Re-plan within the two-engine cap: substitute another live external frontier bench, else run native frontier in two isolated contexts.
- In Claude Code with all external benches dark, review Opus work on `sonnet`; split mixed Opus/Sonnet claims by author, else use `haiku` with named probes or escalate.
- Dark Grok falls back to native `distiller`/`researcher` on mechanical tier (`haiku`/`luna`/`flash-lite`), raising one tier (`sonnet`/`sol`/`hydrogen`) if refused. Record substitutions in brief and commit.
- Native role failures follow `.agents/orchestration.md` § Deviation protocol without requiring a Claude fallback.
- Raise a mechanical role one tier (`sonnet`/`sol`/`hydrogen`) when a read or check exceeds single-pass capacity; state the reason in brief and roster (this raise is not a dark-bench substitution).
- Journal every bench run under `tmp/<bench>/` with its session id; never commit journals.

## Cache

- Keep model, options, tools, and instruction prefix stable while they fit. Verify active harness caching behavior before attributing hits; retained context is not a cache hit. Claim savings only from recorded usage.
- Keep always-on instructions small and load rules by path. Reload changed instructions through the harness's documented mechanism and notify active agents; file edits do not auto-reload active sessions.
- Omit instruction files from reader and driver roles whose charters carry their permission floor. Route bulk reads per `.agents/orchestration.md` § Routing and keep only the distillate.
