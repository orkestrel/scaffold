# Overwrite

How `CLI` `overwrite` provenance, catalog completion, floor fallbacks, and local drift determine its exit code and diagnostic note.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.

## Axes

| column    | part      | from                                  |
| --------- | --------- | ------------------------------------- |
| offline   | condition | boolean                               |
| drifted   | condition | boolean                               |
| host      | condition | BASELINES                             |
| versions  | condition | BASELINES                             |
| guides    | condition | BASELINES                             |
| cataloged | condition | boolean                               |
| exit      | outcome   | CLI exit code (`0` or `1`)            |
| note      | outcome   | "none", offline, unfinished, fallback |

## Overwrite provenance and exits

| id          | offline | drifted | host  | versions | guides | cataloged | exit | note       | why                                                                             | state | today |
| ----------- | ------- | ------- | ----- | -------- | ------ | --------- | ---- | ---------- | ------------------------------------------------------------------------------- | ----- | ----- |
| overwrite-1 | true    |         |       |          |        |           | 1    | offline    | Offline overwrite skips catalog and exits 1 with an offline note.               | holds |       |
| overwrite-2 | false   |         |       |          |        | false     | 1    | unfinished | Online overwrite whose catalog step fails exits 1 with an unfinished note.      | holds |       |
| overwrite-3 | false   |         | floor |          |        | true      | 1    | fallback   | Online overwrite on the floor host exits 1 with a fallback note.                | holds |       |
| overwrite-4 | false   |         | live  | floor    |        | true      | 1    | fallback   | Online overwrite on floor versions exits 1 with a fallback note.                | holds |       |
| overwrite-5 | false   |         | live  | live     | floor  | true      | 1    | fallback   | Online overwrite on floor guides exits 1 with a fallback note.                  | holds |       |
| overwrite-6 | false   | true    | live  | live     | live   | true      | 1    | "none"     | Online overwrite with live baselines exits 1 when local or release drift stays. | holds |       |
| overwrite-7 | false   | false   | live  | live     | live   | true      | 0    | "none"     | Online overwrite with live baselines and zero drift exits cleanly.              | holds |       |
