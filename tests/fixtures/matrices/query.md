# Query

Which lifecycle transitions a git query admits and how its exit checks are ordered.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.

## Axes

| column   | part      | from                                                             |
| -------- | --------- | ---------------------------------------------------------------- |
| from     | condition | GIT_QUERY_PHASES                                                 |
| event    | condition | GIT_QUERY_EVENTS                                                 |
| healthy  | condition | boolean                                                          |
| aborted  | condition | boolean                                                          |
| signaled | condition | boolean                                                          |
| code     | condition | integer exit code                                                |
| drained  | condition | boolean                                                          |
| pending  | condition | boolean                                                          |
| to       | outcome   | GIT_QUERY_PHASES                                                 |
| outcome  | outcome   | started, ignored, collected, aborted, completed, failed, refused |
| verdict  | outcome   | aborted, signaled, nonzero, undrained, incomplete, completed     |

## Lifecycle transitions

| id       | from      | event                   | healthy | to        | outcome   | why                                                             | state | today |
| -------- | --------- | ----------------------- | ------- | --------- | --------- | --------------------------------------------------------------- | ----- | ----- |
| query-1  | idle      | read                    |         | running   | started   | A first read moves an idle query into running.                  | holds |       |
| query-2  | idle      | chunk \| refuse \| exit |         | idle      | ignored   | Intake and exit events cannot occur before read starts it.      | holds |       |
| query-3  | running   | chunk                   |         | running   | collected | A stdout chunk decoded while running appends completed records. | holds |       |
| query-4  | running   | read                    |         | running   | refused   | A second read while running is refused.                         | holds |       |
| query-5  | running   | refuse                  |         | failed    | aborted   | Stream refusal aborts the controller and fails the query.       | holds |       |
| query-6  | running   | exit                    | true    | completed | completed | Clean exit after drain and complete record completes the query. | holds |       |
| query-7  | running   | exit                    | false   | failed    | failed    | Signal, nonzero exit, undrained pipe, or pending tail fails.    | holds |       |
| query-8  | completed | read                    |         | completed | refused   | A second read on a completed query is refused.                  | holds |       |
| query-9  | completed | chunk \| refuse \| exit |         | completed | ignored   | Late stream events after completion do not alter state.         | holds |       |
| query-10 | failed    | read                    |         | failed    | refused   | A second read on a failed query is refused.                     | holds |       |
| query-11 | failed    | chunk \| refuse \| exit |         | failed    | ignored   | Late stream events after failure do not alter state.            | holds |       |

## Exit precedence

| id       | aborted | signaled | code  | drained | pending | verdict    | why                                                            | state | today |
| -------- | ------- | -------- | ----- | ------- | ------- | ---------- | -------------------------------------------------------------- | ----- | ----- |
| query-12 | true    |          |       |         |         | aborted    | An aborted controller signal throws its refusal reason first.  | holds |       |
| query-13 | false   | true     |       |         |         | signaled   | A child killed by a signal fails before exit code checks.      | holds |       |
| query-14 | false   | false    | not 0 |         |         | nonzero    | A nonzero exit code fails before drain or pending tail checks. | holds |       |
| query-15 | false   | false    | 0     | false   |         | undrained  | An exit before stdout drains fails before tail byte checks.    | holds |       |
| query-16 | false   | false    | 0     | true    | true    | incomplete | A non-empty pending tail after decode fails as incomplete.     | holds |       |
| query-17 | false   | false    | 0     | true    | false   | completed  | Clean drained exit with empty pending tail returns records.    | holds |       |
