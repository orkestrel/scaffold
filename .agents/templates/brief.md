# Unit UNIT_ID — SHORT_SUBJECT

Fill every section. Write `none` in an empty one. Replace each `UPPER_SNAKE_CASE` placeholder.

## Role and engine

ROLE on ENGINE with MODEL_OPTIONS, reached as TRANSPORT. Executor: NATIVE_SUBAGENT | CHILD_TASK | BENCH_ENGINE | BRIDGE_DRIVER.

**Charter.** `.claude/agents/ROLE.md`, `.codex/agents/ROLE.toml`, or `.gemini/agents/ROLE.md`, or `none` when the harness loads the charter itself. Read the charter in full before the first edit or finding.

**Continuity.** Resume SESSION_ID for RELATED_RESPONSIBILITY, or start fresh because REASON, per `.agents/orchestration.md` § Sessions and consultation. On a resume, name PRIOR_BRIEF_AND_RESULT, CHANGED_FACTS, and SOURCE_IDENTITY.

## Objective

ONE_OUTCOME.

## Context

- **Evidence.** COMMANDS_AND_OUTPUT behind every fact.
- **Law.** `AGENTS.md`; RULE_FILES; SKILL and the references it names; GUIDE_OR_SPEC. Read each named file in full before the first edit or finding, and read no other instruction file up front.
- **Installed primitives.** ORKESTREL_PACKAGES with the surface each unit reads first. A local helper whose job an installed export does is a defect.
- **Host.** SHELL, WORKING_PATH, SANDBOX_NETWORK_APPROVAL_LIMITS. SERVICES_AND_PORTS each command starts or reaches, per `.agents/orchestration.md` § Permission floor, or `none`. SOLO_TICKETS the unit may take and the PEER_SESSIONS each solo notice goes to, per `.agents/skills/orkestrel-parallel/SKILL.md` § Share an execution lane between sessions, or `none`.
- **Standing conditions.** DIRTY_FILES, KNOWN_FAILING_COMMANDS, BLOCKED_TOOLS, and who repairs each.

## Unknowns

UNKNOWN and how the unit reports it.

## Scope

- **Owned.** FILES, including the tests that pin the behavior, the fixtures derived from a constant, and the materialized copy of a template.
- **Shared (report-only).** FILES; return an exact patch as an edit file: one `### <path>` block per edit, each with a `reason:` line and fenced `old:` and `new:` texts, that `.agents/skills/orkestrel-dispatch/scripts/patch.ts` applies.
- **Off-limits.** FILES. Never list `tmp/probes/` here.
- **Made false by this change.** FILES, derived by running the suite or by a named search bound.
- **Tools and limits.** ALLOWED_TOOLS; scoped validation only; no tree-wide source-mutating command. For a verifier, declare each permitted output path per `.agents/orchestration.md` § Permission floor.

## Execution

Perform the assignment yourself and spawn nothing. A fetch tool, or a fetch stand-in your harness page under `.agents/skills/orkestrel-parallel/references/` names as tool use, is no spawn. (Bridge driver: carry this brief unaltered, launch ENGINE through its CLI, and return the journal path and session id with the result.)

## Output

RETURN_SHAPE through OUTPUT_MECHANISM. No process diary.

## Deviation contract

Stop and report (expected, found, evidence, done or not done, one hypothesis) on OBJECTIVE_CONFLICT. Settle ANCILLARY_CHOICES yourself and record them. Enumerate the failure classes the unit may meet with the action each takes; anything else stops and reports.

## Acceptance criteria

1. CHEAP_CHECKS (regeneration, then the format check, lint, and type check over the owned files)
2. SCOPED_TEST
3. ARTIFACT_CRITERION

**Observations, not criteria.** TIMING_SENSITIVE_OR_TREE_WIDE_GATES the unit reports and the Orchestrator re-runs.

**Estimate and stop.** ESTIMATED_COST of the unit and STOP_COST, the cost at which it stops and reports; the unit's report records the observed cost beside that estimate.

**Checkpoint.** A | B after RATIFICATION | none. Under `A`, the unit stops after Types and returns the Checkpoint A evidence `AGENTS.md` § Work loop names; when it adds an exported name, a `tests/setup*.ts` export included, that evidence carries the `scaffold surface` reading per `.claude/rules/names.md` § Fleet name ownership. Under `B after RATIFICATION`, RATIFICATION names the record of the ratified types and the unit starts at Implement.

**Measurement.** FIXTURE_KINDS: the realistic heavy loads a cost claim is read under, named by kind; the unit sizes and reads them per `.claude/rules/quality.md` § Performance.

## Review evidence

The actual diff and `git status --porcelain` for a code change; the capture portfolio for a rendered surface; the proposal, the canon it must satisfy, and its motivation for a process proposal.

**Release bar.** RELEASE_BAR_OR_NONE: for a review brief, the observable consequences that make a finding outside the claims enter the terminal line; `none` puts every substantiated outside finding there.
