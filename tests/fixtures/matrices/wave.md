# Wave

How a `wave.ts` visit progresses through `STEPS`, handles `--offline`, and accepts or halts at `record` under each working-tree attribution.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.

## Axes

| column      | part      | from                                                                     |
| ----------- | --------- | ------------------------------------------------------------------------ |
| step        | condition | STEPS, done, or halted                                                   |
| event       | condition | attempt or halt                                                          |
| offline     | condition | boolean                                                                  |
| attribution | condition | clean, attributed, unattributed, or outside                              |
| outcome     | outcome   | advanced, offline, unchanged, deferred, committed, halted, done, stopped |
| to          | outcome   | STEPS, done, or halted                                                   |

## Visit progression and recovery

| id      | step                | event   | offline | attribution             | outcome   | to        | why                                                                      | state | today |
| ------- | ------------------- | ------- | ------- | ----------------------- | --------- | --------- | ------------------------------------------------------------------------ | ----- | ----- |
| wave-1  | pin                 | attempt |         |                         | advanced  | commit    | Pin emits release verdicts and advances to commit.                       | holds |       |
| wave-2  | commit              | attempt |         |                         | advanced  | overwrite | Commit guards clean HEAD and advances to overwrite.                      | holds |       |
| wave-3  | overwrite           | attempt | true    |                         | offline   | verify    | Offline overwrite passes through OFFLINE_NOTES and advances to verify.   | holds |       |
| wave-4  | overwrite           | attempt | false   |                         | advanced  | verify    | Online overwrite completes catalog and advances to verify.               | holds |       |
| wave-5  | verify              | attempt |         |                         | advanced  | install   | Verify checks remaining drift and advances to install.                   | holds |       |
| wave-6  | install             | attempt |         |                         | advanced  | pins      | Install refreshes lockfile and advances to pins.                         | holds |       |
| wave-7  | pins                | attempt |         |                         | advanced  | format    | Pins checks package ranges and advances to format.                       | holds |       |
| wave-8  | format              | attempt |         |                         | advanced  | record    | Format normalizes edited files and advances to record.                   | holds |       |
| wave-9  | record              | attempt |         | clean                   | unchanged | gates     | Clean worktree at record skips git commit and advances to gates.         | holds |       |
| wave-10 | record              | attempt | true    | attributed \| "outside" | deferred  | gates     | Offline visit with matching receipt keeps changes deferred to gates.     | holds |       |
| wave-11 | record              | attempt | false   | attributed              | committed | gates     | Online visit commits attributed overwrite and format groups to gates.    | holds |       |
| wave-12 | record              | attempt |         | unattributed            | halted    | halted    | Dirty worktree without matching HEAD receipt halts before commit.        | holds |       |
| wave-13 | record              | attempt | false   | "outside"               | halted    | halted    | Online dirty paths outside overwrite and format receipts halt the visit. | holds |       |
| wave-14 | gates               | attempt |         |                         | advanced  | compare   | Passed package gates advance to dist and range comparison.               | holds |       |
| wave-15 | compare             | attempt |         |                         | done      | done      | Compare settles the bump decision and finishes the visit.                | holds |       |
| wave-16 | none done \| halted | halt    |         |                         | halted    | halted    | Any failed step stops downstream execution and halts the visit.          | holds |       |
| wave-17 | done                |         |         |                         | stopped   | done      | A completed visit accepts no further step transitions.                   | holds |       |
| wave-18 | halted              |         |         |                         | stopped   | halted    | A halted visit skips all remaining downstream steps.                     | holds |       |
