# Notices

Which `Task` row of `selection.md` delivers, in Veneer, the part that the Signals matrix of `enterprise-bootstrap` returned for a message? Take as one message one sentence, word, figure, or mark that says what an act did, what state a thing is in, or how far work has come.

## Resolve each notice

Resolve every message before its markup. Never take a row of `selection.md` for a part that tells a result, a state, or progress without a `task` of this file.

1. Find `enterprise-bootstrap` by `SKILL.md` § Load, and take `BASE` (its Signals matrix) and `SCRIPT` from the first row of the following table whose files exist. Take the path of this file as `NOTICES`.

| Stands under               | `BASE`                                                                                                | `SCRIPT`                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `node_modules/@orkestrel/` | `node_modules/@orkestrel/scaffold/dist/host/agents/skills/enterprise-bootstrap/references/signals.md` | `node_modules/@orkestrel/scaffold/dist/agents/skills/enterprise-bootstrap/scripts/resolve.js` |
| `.agents/skills/`          | `.agents/skills/enterprise-bootstrap/references/signals.md`                                           | `.agents/skills/enterprise-bootstrap/scripts/resolve.ts`                                      |

2. List and split the messages, and read their facts, as the steps under the heading Resolve each message of `BASE` state. Leave out what the paragraph that precedes that heading refuses as a message. Resolve a result that the reader can take back by `surfaces.md` § Resolve each surface alone, and write no notice for it. Read each fact of this file by the `from` cell of its row under § Axes. Leave out a fact that the task does not state.
3. Run `SCRIPT` with `BASE`, then `NOTICES`, then one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from `enterprise-bootstrap` § Resolve form controls.
4. When the script names an absent fact, a fact of this file included, follow the step of `BASE` for an absent fact: ask where a person can answer, and otherwise pass the value that the task supports best and list the fact in the report as assumed. Run the script again.
5. When the script refuses a fact or finds no row, follow the step of `BASE` for that case.
6. When the script prints `task`, read what it prints after the `assumed:` lines, from the row of `selection.md` whose `Task` cell equals the `task`: `take:` holds the `Take` cell, each `recipe:` line heads one section that the `Open` cell names, printed whole, or as the rows and the fences of the names in the `Take` cell, and each `open:` line names a section that the script did not print. Open each section that an `open:` line names, and no section that a `recipe:` line heads. Where no script ran, take that row by hand and open each section that its `Open` cell names.
7. Where that section is a heading of Signals, write its markup with the role of the printed `announcement`, by `scope.md` § Bootstrap families. In the place of each `style` width, write the percent in `data-vn-share` as a bare number, such as `25`.
8. Where that section is a section of this skill, keep each part that its fence or its `Pair with` cell writes. Write the role of the printed `announcement` where the section writes none, and write no role on a part whose engine speaks. Before the first markup of a screen, read the rules under The catalog of `BASE` that precede its first heading, and follow this skill where the two differ.
9. Copy each `assumed:` line into the report.
10. Take `Show a button at work or unavailable` beside `Show that work runs` for a pressed `button` at work, by its row of `selection.md`, and never in the place of the `task`.

The following command resolves the state of a shipment that stands in a row of a table as the page loads, where the state is one of a set from Queued to Delivered.

```sh
node SCRIPT BASE NOTICES --fact tells=state --fact about=one --fact late=false --fact says=stage
```

Where no `node` runs, read the tables by hand. In `BASE`, take the facts and its `Defaults`, and find the row of its rule table whose non-blank condition cells all match. Then, with the `signal` and the `announcement` of that row and the `Defaults` of both files, find the one row under § Tasks the same way.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults` of this file or of `BASE`; a fact that neither names stays absent.
- A row gives one `task`.

## Axes

| column       | part      | from                                                                                                                                                                                                                                                                                           |
| ------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| signal       | condition | the `signal` that the Signals matrix returned                                                                                                                                                                                                                                                  |
| announcement | condition | the `announcement` that the Signals matrix returned                                                                                                                                                                                                                                            |
| about        | condition | the `about` given to the Signals matrix                                                                                                                                                                                                                                                        |
| owed         | condition | the `owed` given to the Signals matrix                                                                                                                                                                                                                                                         |
| says         | condition | what the word or the figure on the record says: count is a number of things; stage is one of a set of states that runs from a start to an end, or from good to bad, such as Queued, Complete, and Failed; trend is how a figure moved against an earlier period; label is any other short name |
| lone         | condition | boolean: the page raises one result of this sort, and no second result can arrive while the first shows                                                                                                                                                                                        |
| task         | outcome   | the `Task` cell of one row of `selection.md`, byte for byte, in a code span                                                                                                                                                                                                                    |

## Defaults

| column | default |
| ------ | ------- |
| lone   | false   |

## Tasks

| id         | signal      | announcement    | about          | owed  | says           | lone  | task                                                 | why                                                                                   | state | today |
| ---------- | ----------- | --------------- | -------------- | ----- | -------------- | ----- | ---------------------------------------------------- | ------------------------------------------------------------------------------------- | ----- | ----- |
| notices-1  | line        |                 |                |       |                |       | `Report a result beside its control`                 | An `output` in the row of the control, or one line in the region, says the result.    | holds |       |
| notices-2  | toast       |                 |                |       |                | true  | `Report a result in one notice`                      | Bootstrap's toast does the task.                                                      | holds |       |
| notices-3  | toast       |                 |                |       |                | false | `Report results that have no place beside a control` | `VeneerToaster` queues the toasts and speaks each one.                                | holds |       |
| notices-4  | alert       | silent          |                | false |                |       | `Set a note apart in running text`                   | `callout` holds a note that asks for no act, with `role="note"`.                      | holds |       |
| notices-5  | alert       | silent          |                | true  |                |       | `Answer an event in the page`                        | Bootstrap's alert holds the button of the act.                                        | holds |       |
| notices-6  | alert       | status \| alert |                |       |                |       | `Answer an event in the page`                        | Bootstrap's alert does the task.                                                      | holds |       |
| notices-7  | badge       |                 |                |       | count \| label |       | `Show a count or a short label`                      | Bootstrap's badge does the task.                                                      | holds |       |
| notices-8  | badge       |                 |                |       | stage          |       | `Show a state as a mark`                             | `status-dot-KEY` draws the sign of the stage beside its word.                         | holds |       |
| notices-9  | badge       |                 |                |       | trend          |       | `Show a figure with its trend`                       | The badge carries the direction by a word and an icon, and the judgment by its color. | holds |       |
| notices-10 | meter       |                 |                |       |                |       | `Show how full something is`                         | The element does the task.                                                            | holds |       |
| notices-11 | spinner     |                 |                |       |                |       | `Show that work runs`                                | Bootstrap's spinner does the task.                                                    | holds |       |
| notices-13 | progress    |                 | one            |       |                |       | `Show how far work has come in a small place`        | `progress-ring` draws the share as a ring beside its word.                            | holds |       |
| notices-14 | progress    |                 | region \| page |       |                |       | `Show how far work has come`                         | Bootstrap's progress does the task.                                                   | holds |       |
| notices-15 | placeholder |                 |                |       |                |       | `Hold the place of content that loads`               | Bootstrap's placeholder does the task.                                                | holds |       |
| notices-16 | empty       |                 |                |       |                |       | `Say that a place holds no record`                   | The words and the button stand in the place of the rows.                              | holds |       |
