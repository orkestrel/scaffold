# Transaction

Which lifecycle transitions a write transaction allows and which destination forms each staged action admits.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.

## Axes

| column    | part      | from                                                       |
| --------- | --------- | ---------------------------------------------------------- |
| from      | condition | WRITE_TRANSACTION_PHASES                                   |
| event     | condition | WRITE_TRANSACTION_EVENTS                                   |
| intact    | condition | boolean                                                    |
| form      | condition | WRITE_EXPECTATION_FORMS                                    |
| operation | condition | WRITE_TRANSACTION_EVENTS                                   |
| to        | outcome   | WRITE_TRANSACTION_PHASES                                   |
| outcome   | outcome   | staged, promoted, reverted, discarded, refused, or ignored |
| admission | outcome   | admitted or refused                                        |

## Lifecycle transitions

| id             | from      | event                                          | intact | to        | outcome   | why                                                                   | state | today |
| -------------- | --------- | ---------------------------------------------- | ------ | --------- | --------- | --------------------------------------------------------------------- | ----- | ----- |
| transaction-1  | open      | write \| copy \| establish \| remove           |        | open      | staged    | An open transaction accepts write, copy, establish, and remove calls. | holds |       |
| transaction-2  | open      | commit                                         | true   | committed | promoted  | An open commit whose preconditions and renames stay intact commits.   | holds |       |
| transaction-3  | open      | commit                                         | false  | reverted  | reverted  | An open commit that fails reverts destinations before it throws.      | holds |       |
| transaction-4  | open      | discard                                        |        | discarded | discarded | A discard on an open transaction removes staged work and closes.      | holds |       |
| transaction-5  | committed | write \| copy \| establish \| remove \| commit |        | committed | refused   | A committed transaction refuses later edits and commits.              | holds |       |
| transaction-6  | committed | discard                                        |        | committed | ignored   | A discard on a committed transaction is an idempotent no-op.          | holds |       |
| transaction-7  | reverted  | write \| copy \| establish \| remove \| commit |        | reverted  | refused   | A reverted transaction refuses later edits and commits.               | holds |       |
| transaction-8  | reverted  | discard                                        |        | reverted  | ignored   | A discard on a reverted transaction is an idempotent no-op.           | holds |       |
| transaction-9  | discarded | write \| copy \| establish \| remove \| commit |        | discarded | refused   | A discarded transaction refuses later edits and commits.              | holds |       |
| transaction-10 | discarded | discard                                        |        | discarded | ignored   | A discard on an already-discarded transaction is idempotent.          | holds |       |

## Path expectation admissions

| id             | form                | operation     | admission | why                                                            | state | today |
| -------------- | ------------------- | ------------- | --------- | -------------------------------------------------------------- | ----- | ----- |
| transaction-11 | absent \| file      | write \| copy | admitted  | File writes and copies admit absent or file destinations.      | holds |       |
| transaction-12 | directory           | write \| copy | refused   | File writes and copies refuse a destination directory.         | holds |       |
| transaction-13 | absent \| directory | establish     | admitted  | Directory establishment admits absent paths or directories.    | holds |       |
| transaction-14 | file                | establish     | refused   | Directory establishment refuses an existing file at that path. | holds |       |
| transaction-15 | file                | remove        | admitted  | File removal admits only destinations that hold a file.        | holds |       |
| transaction-16 | absent \| directory | remove        | refused   | File removal refuses absent paths and directories.             | holds |       |
