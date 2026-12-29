# Records

Which `Task` row of `selection.md` delivers, in Veneer, the list that the Lists matrix of `enterprise-bootstrap` returned for a set? Take as one set the things of one sort that the page shows together, such as the records of a collection, the points of a text, or the names and values of one record.

## Resolve each set

Resolve every set before its markup. Never take a row of `selection.md` for a list, a table, a tree, or a row of cards without a `task` of this file.

1. Find `enterprise-bootstrap` by `SKILL.md` § Load, and take `BASE` (its Lists matrix) and `SCRIPT` from the first row of the following table whose files exist. Take the path of this file as `RECORDS`.

| Stands under               | `BASE`                                                                                              | `SCRIPT`                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `node_modules/@orkestrel/` | `node_modules/@orkestrel/scaffold/dist/host/agents/skills/enterprise-bootstrap/references/lists.md` | `node_modules/@orkestrel/scaffold/dist/agents/skills/enterprise-bootstrap/scripts/resolve.js` |
| `.agents/skills/`          | `.agents/skills/enterprise-bootstrap/references/lists.md`                                           | `.agents/skills/enterprise-bootstrap/scripts/resolve.ts`                                      |

2. Split the set and read its facts as the steps under the heading Resolve each set of `BASE` state. Read each fact of this file by the `from` cell of its row under § Axes. Leave out a fact that the task does not state.
3. Run `SCRIPT` with `BASE`, then `RECORDS`, then one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from `enterprise-bootstrap` § Resolve form controls.
4. When the script names an absent fact, a fact of this file included, follow the step of `BASE` for an absent fact: ask where a person can answer, and otherwise pass the value that the data supports best and list the fact in the report as assumed. Run the script again.
5. When the script prints `refused` as the list, refuses a fact, or finds no row, follow the step of `BASE` for that case. A `refused` list ends the chain, and no `task` follows.
6. When the script prints `task`, read what it prints after the `assumed:` lines, from the row of `selection.md` whose `Task` cell equals the `task`: `take:` holds the `Take` cell, each `recipe:` line heads one section that the `Open` cell names, printed whole, or as the rows and the fences of the names in the `Take` cell, and each `open:` line names a section that the script did not print. Open each section that an `open:` line names, and no section that a `recipe:` line heads. Where no script ran, take that row by hand and open each section that its `Open` cell names.
7. Where that section is a heading of Lists, write its markup. Where it is a heading of Components or a section of this skill, keep each part that its fence writes, and open the heading of Lists that the printed `list` names, and take from it the rules that the section leaves open. Before the first markup of a screen, read the rules under The catalog of `BASE` that precede its first heading, and follow this skill where the two differ.
8. When the printed `why` names a gap, write the section and follow `SKILL.md` § Report a gap.
9. Copy each `assumed:` line into the report.
10. Take each of a chart, a map, the steps of a process, bookings by hour, work across months, and who leads whom by its own row of `selection.md`, with no `task` of this file.
11. Take `Show the days ahead` and `Tick off tasks` the same way.
12. Take `Number clauses, or mark points as done`, `Keep a table's head in view`, `Let the reader set column widths`, `Open a list of many rows fast`, and `Scroll a row of cards sideways` beside the `task`, each by its own row and never in the place of the `task`.

The following command resolves the loads of a depot, where the reader reads the state from load to load, sorts by the weight, and checks several loads for one action.

```sh
node SCRIPT BASE RECORDS --fact member=record --fact holds=values --fact compared=true --fact worked=true
```

Where no `node` runs, read the tables by hand. In `BASE`, take the facts and its `Defaults`, and find the row of its rule table whose non-blank condition cells all match. Then, with the `list` of that row and the `Defaults` of both files, find the one row under § Tasks the same way.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults` of this file or of `BASE`; a fact that neither names stays absent.
- A row gives one `task`. A `refused` list of `BASE` has no row.

## Axes

| column   | part      | from                                                                                                                                                                                                                                                  |
| -------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| list     | condition | the `list` that the Lists matrix returned                                                                                                                                                                                                             |
| depth    | condition | the `depth` given to the Lists matrix                                                                                                                                                                                                                 |
| holds    | condition | the `holds` given to the Lists matrix                                                                                                                                                                                                                 |
| compared | condition | the `compared` given to the Lists matrix                                                                                                                                                                                                              |
| worked   | condition | boolean: the reader sorts, filters, or pages the records, checks several of them for one action, or opens the detail of one in place; or a record loads the records under it when it opens                                                            |
| moved    | condition | boolean: the reader sets the order of the records by hand, or moves a record to another set of the page, such as the next stage                                                                                                                       |
| order    | condition | what the order of the records tells: value where they stand by a value, by a name, or by the hand of the reader; time where each record is an event, in the order that the events happened; live where events arrive while the reader watches the set |
| pressed  | condition | boolean: a press on a record acts in the page, such as to show that record beside the set; false where a record is a link to an address of its own, or takes no press                                                                                 |
| task     | outcome   | the `Task` cell of one row of `selection.md`, byte for byte, in a code span                                                                                                                                                                           |

## Defaults

| column  | default |
| ------- | ------- |
| worked  | false   |
| moved   | false   |
| order   | value   |
| pressed | false   |

## Tasks

| id         | list        | depth | holds   | compared | worked | moved | order    | pressed | task                                   | why                                                                                                          | state | today |
| ---------- | ----------- | ----- | ------- | -------- | ------ | ----- | -------- | ------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----- | ----- |
| records-1  | description |       |         |          |        |       |          |         | `Show the fields of one record`        | The element does the task.                                                                                   | holds |       |
| records-2  | items       |       |         |          |        | false |          |         | `List the points of a text`            | Bootstrap's list classes do the task.                                                                        | holds |       |
| records-3  | items       |       |         |          |        | true  |          |         | `Reorder items within or across lists` | `VeneerDrag` moves an item by the pointer, by the keys, and by a button.                                     | holds |       |
| records-4  | group       |       |         |          |        |       | live     |         | `Show a log that grows`                | `VeneerFollow` keeps the last line in view while the reader stays at the end.                                | holds |       |
| records-5  | group       |       |         |          |        |       | time     |         | `Show a history`                       | `timeline` draws the line of the events on an `ol` with `list-group`.                                        | holds |       |
| records-6  | group       |       |         |          |        | true  | value    |         | `Reorder items within or across lists` | `VeneerDrag` moves a row by the pointer, by the keys, and by a button.                                       | holds |       |
| records-7  | group       |       |         |          |        | false | value    | true    | `List rows that are each one button`   | `list-group-rows` keeps the `ul`, and makes each row one `button`.                                           | holds |       |
| records-8  | group       |       |         |          |        | false | value    | false   | `List records or links`                | Bootstrap's list group does the task.                                                                        | holds |       |
| records-9  | table       |       | fields  |          |        |       |          |         | `Edit rows in place`                   | `VeneerTable` draws the rows, and `VeneerForm` holds the fields of their cells.                              | holds |       |
| records-10 | table       |       | values  |          | true   |       |          |         | `Sort, filter, select, or page rows`   | `VeneerTable` owns the order, the filter, the selection, and the pages of the rows.                          | holds |       |
| records-11 | table       |       | values  |          | false  | true  |          |         | `Reorder items within or across lists` | `VeneerDrag` takes a `tbody` as its list.                                                                    | holds |       |
| records-12 | table       |       | values  |          | false  | false |          |         | `Show rows and columns`                | Bootstrap's table does the task.                                                                             | holds |       |
| records-13 | cards       |       |         |          |        |       | live     |         | `Show a chat or a thread`              | `VeneerFollow` keeps the last message in view while the reader stays at the end.                             | holds |       |
| records-14 | cards       |       |         |          |        | true  | not live |         | `Reorder items within or across lists` | `VeneerDrag` moves a card in its list, and to the list before or after.                                      | holds |       |
| records-15 | cards       |       | fields  |          |        | false | not live |         | `Set one record or topic apart`        | A gap: no part adds or removes the records of a form, so write one `card` for each record.                   | holds |       |
| records-16 | cards       |       | picture |          |        | false | not live |         | `Fit cards to a pane`                  | `row-cols-fit` fills the row with as many equal columns as fit.                                              | holds |       |
| records-17 | cards       |       | body    | true     |        | false | not live |         | `Compare plans or like cards`          | `card-subgrid` lines up the header, the body, and the footer from card to card.                              | holds |       |
| records-18 | cards       |       | body    | false    |        | false | not live |         | `Fit cards to a pane`                  | `row-cols-fit` fills the row with as many equal columns as fit.                                              | holds |       |
| records-19 | accordion   |       |         |          |        |       |          |         | `Fold text in panels`                  | Bootstrap's accordion does the task.                                                                         | holds |       |
| records-20 | details     | 1     |         |          | false  | false |          |         | `Show two levels of folders`           | The element does the task.                                                                                   | holds |       |
| records-21 | details     | 1     |         |          | true   |       |          |         | `Show many levels of folders`          | `VeneerTree` filters and checks the rows, and asks for the rows under a row as it opens.                     | holds |       |
| records-22 | details     | 1     |         |          | false  | true  |          |         | `Show many levels of folders`          | `VeneerTree` moves a branch, and a `details` moves none.                                                     | holds |       |
| records-23 | details     | >= 2  |         |          |        |       |          |         | `Show many levels of folders`          | `VeneerTree` reads each row's `aria-level` and gives it `aria-setsize`, `aria-posinset`, and the arrow keys. | holds |       |
