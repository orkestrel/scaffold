# Materializer

How `Materializer` decides actions for `repair`, `mirror`, and `remove` across ownership, drift, lookup, observation, host, tracking, and worktree state.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.

## Axes

| column    | part      | from                                                      |
| --------- | --------- | --------------------------------------------------------- |
| verb      | condition | repair, mirror, or remove                                 |
| ownership | condition | OWNERSHIPS                                                |
| drift     | condition | ARTIFACT_DRIFTS                                           |
| lookup    | condition | LOOKUPS                                                   |
| observed  | condition | absent, aligned, or stale                                 |
| hosted    | condition | boolean                                                   |
| tracked   | condition | boolean                                                   |
| dirty     | condition | boolean                                                   |
| waived    | condition | boolean                                                   |
| action    | outcome   | skip, write, unreachable, fetched, hosted, delete, refuse |

## Repair actions

| id             | verb   | ownership | drift            | action      | why                                                              | state | today |
| -------------- | ------ | --------- | ---------------- | ----------- | ---------------------------------------------------------------- | ----- | ----- |
| materializer-1 | repair |           | aligned          | skip        | Aligned artifacts never require writes on repair.                | holds |       |
| materializer-2 | repair |           | foreign          | skip        | Foreign artifacts are excluded from planned repair writes.       | holds |       |
| materializer-3 | repair | content   | missing \| stale | write       | Content-owned missing or stale paths are written on repair.      | holds |       |
| materializer-4 | repair | presence  | missing          | write       | Missing presence-owned paths are seeded on repair.               | holds |       |
| materializer-5 | repair | presence  | stale            | unreachable | Presence-owned paths never produce a stale drift verdict.        | holds |       |
| materializer-6 | repair | birth     | missing \| stale | unreachable | Birth-owned paths never produce missing or stale drift verdicts. | holds |       |

## Mirror actions

| id              | verb   | lookup                         | observed         | hosted | action  | why                                                                     | state | today |
| --------------- | ------ | ------------------------------ | ---------------- | ------ | ------- | ----------------------------------------------------------------------- | ----- | ----- |
| materializer-7  | mirror | found                          | absent \| stale  |        | fetched | Found upstream guides write when the local mirror is absent or stale.   | holds |       |
| materializer-8  | mirror | found                          | aligned          |        | skip    | Found upstream guides whose bytes already match local are skipped.      | holds |       |
| materializer-9  | mirror | missing \| unmatched \| failed | absent           | true   | hosted  | Unfetched mirrors absent locally fall back to the hosted floor guide.   | holds |       |
| materializer-10 | mirror | missing \| unmatched \| failed | absent           | false  | skip    | Unfetched mirrors absent locally and absent from host are skipped.      | holds |       |
| materializer-11 | mirror | missing \| unmatched \| failed | aligned \| stale |        | skip    | Present local mirrors stay untouched when upstream lookup did not pass. | holds |       |

## Remove actions

| id              | verb   | drift                       | tracked | dirty | waived | action | why                                                               | state | today |
| --------------- | ------ | --------------------------- | ------- | ----- | ------ | ------ | ----------------------------------------------------------------- | ----- | ----- |
| materializer-12 | remove |                             |         | true  | false  | refuse | Unwaived dirty worktrees refuse deletion before candidate checks. | holds |       |
| materializer-13 | remove | aligned \| stale \| missing |         | false |        | skip   | Planned paths are never deleted by clean worktree removal.        | holds |       |
| materializer-14 | remove | aligned \| stale \| missing |         | true  | true   | skip   | Planned paths stay untouched even when a dirty waiver is passed.  | holds |       |
| materializer-15 | remove | foreign                     | false   | false |        | skip   | Untracked foreign paths are kept rather than removed.             | holds |       |
| materializer-16 | remove | foreign                     | false   | true  | true   | skip   | Untracked foreign paths stay untouched under a dirty waiver.      | holds |       |
| materializer-17 | remove | foreign                     | true    | false |        | delete | Clean tracked foreign paths are scheduled for removal.            | holds |       |
| materializer-18 | remove | foreign                     | true    | true  | true   | delete | Waived tracked foreign paths are scheduled for removal.           | holds |       |
