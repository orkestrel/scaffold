# Skills

How `lane.ts` classifies staged ticket states and a ticket's lane, and how `swap.ts` resolves exit codes across modes and fixture states.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.

## Axes

| column      | part      | from                                       |
| ----------- | --------- | ------------------------------------------ |
| staged      | condition | boolean                                    |
| ticketed    | condition | boolean                                    |
| alive       | condition | boolean                                    |
| readable    | condition | boolean                                    |
| mode        | condition | MODES                                      |
| ledger      | condition | valid, empty, malformed, drift             |
| manifest    | condition | valid, invalid, unformatted, drift         |
| tarball     | condition | valid, drifted                             |
| solo        | condition | boolean                                    |
| edits       | condition | boolean                                    |
| seed        | condition | LANE_SEEDS                                 |
| keyState    | condition | HISTORY_STATES                             |
| familyState | condition | HISTORY_STATES                             |
| status      | outcome   | LANE_TICKET_STATES                         |
| exit        | outcome   | integer exit code (`0`, `1`, `3`, or `64`) |
| lane        | outcome   | LANE_CLASSIFICATION_LANES                  |
| basis       | outcome   | BASES                                      |
| footprint   | outcome   | LANE_FOOTPRINTS                            |

## Lane ticket states

| id       | staged | ticketed | alive | readable | status | why                                                               | state | today |
| -------- | ------ | -------- | ----- | -------- | ------ | ----------------------------------------------------------------- | ----- | ----- |
| skills-1 | false  |          |       |          | unread | Missing queue stage files leave no ticket record to read.         | holds |       |
| skills-2 | true   | false    |       |          | unread | Stage entry without a ticket record reads as unread.              | holds |       |
| skills-3 | true   | true     |       | false    | unread | Unreadable or foreign ticket payloads report as unread.           | holds |       |
| skills-4 | true   | true     | true  | true     | live   | Readable tickets whose queue endpoint still responds report live. | holds |       |
| skills-5 | true   | true     | false | true     | dead   | Readable tickets whose queue endpoint exited report dead.         | holds |       |

## Lane classification

| id        | solo  | edits | seed      | keyState | familyState | lane  | basis     | footprint | why                                                                             | state | today |
| --------- | ----- | ----- | --------- | -------- | ----------- | ----- | --------- | --------- | ------------------------------------------------------------------------------- | ----- | ----- |
| skills-21 | true  |       |           |          |             | heavy | solo      | "none"    | A solo ticket runs heavy whatever its command reads.                            | holds |       |
| skills-22 | false | true  |           |          |             | heavy | edits     | "none"    | A mutation that edits source runs heavy whatever it wraps.                      | holds |       |
| skills-23 | false | false | heavy     |          |             | heavy | heavy     | "none"    | A heavy seed stays heavy whatever its records hold.                             | holds |       |
| skills-24 | false | false | not heavy | breach   |             | heavy | breach    | "none"    | A key record that breaches the threshold demotes the command to heavy.          | holds |       |
| skills-25 | false | false | not heavy | proven   |             | light | records   | peak      | A proven key runs light at the peak of its own clean records.                   | holds |       |
| skills-26 | false | false | light     | unproven | proven      | light | family    | family    | A light seed with an unproven key runs at its proven family's peak.             | holds |       |
| skills-27 | false | false | light     | unproven | not proven  | light | threshold | threshold | A light seed with no proven key or family counts the whole threshold.           | holds |       |
| skills-28 | false | false | unseeded  | unproven |             | heavy | unproven  | "none"    | An unseeded command with an unproven key runs heavy until its records prove it. | holds |       |

## Swap modes

| id        | mode    | ledger         | manifest                      | tarball | exit | why                                                                     | state | today |
| --------- | ------- | -------------- | ----------------------------- | ------- | ---- | ----------------------------------------------------------------------- | ----- | ----- |
| skills-6  |         |                | invalid                       |         | 64   | Every swap mode refuses an absent or malformed consumer manifest.       | holds |       |
| skills-7  | restore |                | unformatted                   |         | 64   | Restore refuses an unformatted manifest before the ledger read.         | holds |       |
| skills-8  | pin     | malformed      | not invalid                   |         | 1    | Pin fails when a consumer ledger fails validation.                      | holds |       |
| skills-9  | status  | malformed      | not invalid                   |         | 1    | Status fails when a consumer ledger fails validation.                   | holds |       |
| skills-10 | restore | malformed      | valid \| drift                |         | 1    | Restore fails when a ledger fails schema validation.                    | holds |       |
| skills-11 | restore | empty          | valid \| drift                |         | 64   | Restore refuses an empty ledger because nothing is recorded.            | holds |       |
| skills-12 | pin     | not malformed  | valid \| unformatted \| drift | valid   | 0    | Pin succeeds when manifest, sources, tarballs, and proof hold.          | holds |       |
| skills-13 | pin     | not malformed  | valid \| unformatted \| drift | drifted | 1    | Pin exits 1 when packed tarball assembly or install verification fails. | holds |       |
| skills-14 | restore | valid \| drift | valid \| drift                | valid   | 0    | Restore exits 0 when pinned dependencies and overrides restore cleanly. | holds |       |
| skills-15 | restore | valid \| drift | valid \| drift                | drifted | 1    | Restore exits 1 when post-restore resolution or install checks fail.    | holds |       |
| skills-16 | status  | empty          | valid \| unformatted          |         | 0    | Status exits 0 for an empty ledger when no tarball drift exists.        | holds |       |
| skills-17 | status  | valid          | valid \| unformatted          | valid   | 0    | Status exits 0 when manifest, tarballs, and ledger match.               | holds |       |
| skills-18 | status  | drift          | not invalid                   |         | 3    | Status exits 3 when recorded pin state drifted.                         | holds |       |
| skills-19 | status  | not malformed  | drift                         |         | 3    | Status exits 3 when manifest carries unrecorded tarball specs.          | holds |       |
| skills-20 | status  | valid          | valid \| unformatted          | drifted | 3    | Status exits 3 when a pinned tarball is absent or drifted on disk.      | holds |       |
