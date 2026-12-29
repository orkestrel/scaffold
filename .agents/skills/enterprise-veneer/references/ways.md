# Ways

Which `Task` row of `selection.md` delivers, in Veneer, the way that the Places matrix of `enterprise-bootstrap` returned for a set of places? Take as one set the places of one sort that one part leads to, such as the views of one record, the pages of the product, the sections of one long page, the numbered pages of one set of records, the pages over this page, or the steps of one process.

## Resolve each set of places

Resolve every set of places before its markup. Never take a row of `selection.md` for tabs, a `nav`, a sidebar, a pager, a breadcrumb, or the steps of a form without a `task` of this file.

1. Find `enterprise-bootstrap` by `SKILL.md` § Load, and take `BASE` (its Places matrix) and `SCRIPT` from the first row of the following table whose files exist. Take the path of this file as `WAYS`.

| Stands under               | `BASE`                                                                                               | `SCRIPT`                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `node_modules/@orkestrel/` | `node_modules/@orkestrel/scaffold/dist/host/agents/skills/enterprise-bootstrap/references/places.md` | `node_modules/@orkestrel/scaffold/dist/agents/skills/enterprise-bootstrap/scripts/resolve.js` |
| `.agents/skills/`          | `.agents/skills/enterprise-bootstrap/references/places.md`                                           | `.agents/skills/enterprise-bootstrap/scripts/resolve.ts`                                      |

2. Split the set and read its facts as the steps under the heading Resolve each set of places of `BASE` state. Read each fact of this file by the `from` cell of its row under § Axes. Leave out a fact that the task does not state.
3. Run `SCRIPT` with `BASE`, then `WAYS`, then one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from `enterprise-bootstrap` § Resolve form controls.
4. When the script names an absent fact, a fact of this file included, follow the step of `BASE` for an absent fact: ask where a person can answer, and otherwise pass the value that the routes support best and list the fact in the report as assumed. Run the script again.
5. When the script prints `refused` as the way, refuses a fact, or finds no row, follow the step of `BASE` for that case. A `refused` way ends the chain, and no `task` follows.
6. When the script prints `task`, read what it prints after the `assumed:` lines, from the row of `selection.md` whose `Task` cell equals the `task`: `take:` holds the `Take` cell, each `recipe:` line heads one section that the `Open` cell names, printed whole, or as the rows and the fences of the names in the `Take` cell, and each `open:` line names a section that the script did not print. Open each section that an `open:` line names, and no section that a `recipe:` line heads. Where no script ran, take that row by hand and open each section that its `Open` cell names.
7. Where that section is a heading of Places, write its markup. Where it is a section of this skill, keep each part that its fence writes, and open the heading of Places that the printed `way` names, and take from it the rules that the section leaves open. Before the first markup of a screen, read the rules under The catalog of `BASE` that precede its first heading, and follow this skill where the two differ.
8. Hold the frame, its sidebar, and its links to `screen.md` § Build the frame.
9. Copy each `assumed:` line into the report.
10. Add the following rows of `selection.md` to the `task`, and never take one in its place. Take `Go to a page of the product from the keyboard` where a reader knows the name of a page and types it. Take `Fold a sidebar to give the page room` where the task asks for that. Take `Hold one height as views switch` where `layout.md` § Hold panes at one height orders `level`.

The following command resolves the five parts of one lane, where a press changes the part and the URL stays.

```sh
node SCRIPT BASE WAYS --fact place=view --fact count=5 --fact address=false
```

Where no `node` runs, read the tables by hand. In `BASE`, take the facts, and find the row of its rule table whose non-blank condition cells all match. Then, with the `way` of that row and the `Defaults` of this file, find the one row under § Tasks the same way.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults` of this file; a fact that it does not name stays absent.
- A row gives one `task`. A `refused` way of `BASE` has no row.

## Axes

| column  | part      | from                                                                                                                                                                                |
| ------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| way     | condition | the `way` that the Places matrix returned                                                                                                                                           |
| count   | condition | the `count` given to the Places matrix                                                                                                                                              |
| varies  | condition | boolean: the count or the names of the views change with the record or with the person, so neither is fixed when the page is written; false where the routes or the markup fix both |
| product | condition | what the product is: site is public pages that a visitor reads; application is screens where a person works on records                                                              |
| task    | outcome   | the `Task` cell of one row of `selection.md`, byte for byte, in a code span                                                                                                         |

## Defaults

| column | default |
| ------ | ------- |
| varies | false   |

## Tasks

| id      | way        | count | varies | product     | task                                                       | why                                                                                                                                                                  | state | today |
| ------- | ---------- | ----- | ------ | ----------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| ways-1  | link       |       |        |             | `Go to one place`                                          | The element does the task.                                                                                                                                           | holds |       |
| ways-2  | tabs       | 2..3  | false  |             | `Switch between views of one thing`                        | One row at 320 px holds 3 tabs with names of 5 letters (Chromium, the sheets of Veneer, 2026-12-28).                                                                 | holds |       |
| ways-3  | tabs       | >= 4  | false  |             | `Fit tabs that have no room`                               | 4 such tabs pass one row at 320 px, and `VeneerOverflow` holds the rest behind `More` (Chromium, the sheets of Veneer, 2026-12-28).                                  | holds |       |
| ways-4  | tabs       |       | true   |             | `Fit tabs that have no room`                               | `VeneerOverflow` fits a row whose count and names the page does not fix.                                                                                             | holds |       |
| ways-5  | nav        | 2..3  | false  |             | `List the pages of one record or of the settings`          | `flex-lg-column` stands the links as a column from `lg` up, and 3 links with names of 5 letters hold one row at 320 px (Chromium, the sheets of Veneer, 2026-12-28). | holds |       |
| ways-6  | nav        | >= 4  | false  |             | `Stand a panel at the side that a phone shows as a drawer` | 4 such links pass one row at 320 px, and the panel holds any count as a drawer under its breakpoint (Chromium, the sheets of Veneer, 2026-12-28).                    | holds |       |
| ways-7  | nav        |       | true   |             | `Stand a panel at the side that a phone shows as a drawer` | The panel holds a count of links that the page does not fix.                                                                                                         | holds |       |
| ways-8  | navbar     |       |        | site        | `Head a public site with its links`                        | Bootstrap's navbar does the task.                                                                                                                                    | holds |       |
| ways-9  | navbar     |       |        | application | `Build the frame of an application`                        | `screen.md` gives every screen of an application one frame, with the links in its sidebar.                                                                           | holds |       |
| ways-10 | sidebar    |       |        |             | `Build the frame of an application`                        | The sidebar of the frame holds a column of links, and is a drawer under `lg`.                                                                                        | holds |       |
| ways-11 | scrollspy  |       |        |             | `Mark the part of a page in view`                          | Bootstrap's Scrollspy does the task.                                                                                                                                 | holds |       |
| ways-12 | pagination |       |        |             | `Move through pages of a list`                             | Bootstrap's pagination does the task.                                                                                                                                | holds |       |
| ways-13 | breadcrumb |       |        |             | `Show where a page stands`                                 | Bootstrap's breadcrumb does the task.                                                                                                                                | holds |       |
| ways-14 | steps      |       |        |             | `Split a form into steps`                                  | `VeneerWizard` shows one step at a time, and checks it before the next.                                                                                              | holds |       |
