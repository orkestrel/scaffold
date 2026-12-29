# Surfaces

Which `Task` row of `selection.md` delivers, in Veneer, the surface that the Overlays matrix of `enterprise-bootstrap` returned for a content? Take as one content one name, text, set of actions, form, record, piece of media, or question that the page shows as one part.

## Resolve each surface

Resolve every content before its markup. Never take a row of `selection.md` for a part over the page without a `task` of this file.

1. Find `enterprise-bootstrap` by `SKILL.md` § Load, and take `BASE` (its Overlays matrix) and `SCRIPT` from the first row of the following table whose files exist. Take the path of this file as `SURFACES`.

| Stands under               | `BASE`                                                                                                 | `SCRIPT`                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `node_modules/@orkestrel/` | `node_modules/@orkestrel/scaffold/dist/host/agents/skills/enterprise-bootstrap/references/overlays.md` | `node_modules/@orkestrel/scaffold/dist/agents/skills/enterprise-bootstrap/scripts/resolve.js` |
| `.agents/skills/`          | `.agents/skills/enterprise-bootstrap/references/overlays.md`                                           | `.agents/skills/enterprise-bootstrap/scripts/resolve.ts`                                      |

2. Split the content and read its facts as the steps under the heading Resolve each surface of `BASE` state. Read each fact of this file by the `from` cell of its row under § Axes. Leave out a fact that the task does not state.
3. Run `SCRIPT` with `BASE`, then `SURFACES`, then one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from `enterprise-bootstrap` § Resolve form controls.
4. When the script names an absent fact, a fact of this file included, follow the step of `BASE` for an absent fact: ask where a person can answer, and otherwise pass the value that the task supports best and list the fact in the report as assumed. Run the script again.
5. When the script prints `refused` as the surface, refuses a fact, or finds no row, follow the step of `BASE` for that case. A `refused` surface ends the chain, and no `task` follows.
6. When the script prints `task`, read what it prints after the `assumed:` lines, from the row of `selection.md` whose `Task` cell equals the `task`: `take:` holds the `Take` cell, each `recipe:` line heads one section that the `Open` cell names, printed whole, or as the rows and the fences of the names in the `Take` cell, and each `open:` line names a section that the script did not print. Open each section that an `open:` line names, and no section that a `recipe:` line heads. Where no script ran, take that row by hand and open each section that its `Open` cell names.
7. Where that section is a heading of Overlays, write its markup by `scope.md` § Bootstrap families. Under the heading Modal, take the `modal`, and refuse the native `dialog`. Where that section is a section of this skill, keep each part that its fence writes. Before the first markup of a screen, read the rules under The catalog of `BASE` that precede its first heading, and follow this skill where the two differ.
8. Copy each `assumed:` line into the report.
9. Take `Open a menu from a menu` and `Gather notices behind a bell` each by its own row of `selection.md`, with no `task` of this file.

The following command resolves the delete of one row that no press brings back, where the word on the button names the loss.

```sh
node SCRIPT BASE SURFACES --fact content=question --fact loss=final --fact stated=word
```

Where no `node` runs, read the tables by hand. In `BASE`, take the facts and its `Defaults`, and find the row of its rule table whose non-blank condition cells all match. Then, with the `surface` of that row and the `Defaults` of both files, find the one row under § Tasks the same way.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults` of this file or of `BASE`; a fact that neither names stays absent.
- A row gives one `task`. A `refused` surface of `BASE` has no row.

## Axes

| column  | part      | from                                                                                                                                                                                                                                             |
| ------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| surface | condition | the `surface` that the Overlays matrix returned                                                                                                                                                                                                  |
| content | condition | the `content` given to the Overlays matrix                                                                                                                                                                                                       |
| stated  | condition | what must say the loss before the reader answers: word where the word on the button names it; sentence where one sentence must say what is lost; list where the answer holds a list, a cost, a field, or a second choice                         |
| global  | condition | boolean: the actions are the places and the commands of the whole product, and the reader finds one from the keyboard                                                                                                                            |
| context | condition | boolean: a right press, the Menu key, or Shift+F10 on the part must open its actions                                                                                                                                                             |
| over    | condition | where a content of the page stands: flow is in the flow of the page; work is over the work that it acts on, such as the tools of a picture or a map, where the reader moves it off what it covers; windows is over the windows of other programs |
| task    | outcome   | the `Task` cell of one row of `selection.md`, byte for byte, in a code span                                                                                                                                                                      |

## Defaults

| column  | default |
| ------- | ------- |
| global  | false   |
| context | false   |
| over    | flow    |

## Tasks

| id          | surface            | content                          | stated   | global | context | over    | task                                                       | why                                                                         | state | today |
| ----------- | ------------------ | -------------------------------- | -------- | ------ | ------- | ------- | ---------------------------------------------------------- | --------------------------------------------------------------------------- | ----- | ----- |
| surfaces-1  | tooltip            |                                  |          |        |         |         | `Show the name of a control under the pointer`             | Bootstrap's tooltip does the task.                                          | holds |       |
| surfaces-2  | popover            |                                  |          |        |         |         | `Explain a control in full`                                | Bootstrap's popover does the task.                                          | holds |       |
| surfaces-3  | collapse           | words                            |          |        |         |         | `Fold text under its heading`                              | The element does the task.                                                  | holds |       |
| surfaces-4  | collapse           | form                             |          |        |         |         | `Fold a block from a button`                               | Bootstrap's collapse does the task.                                         | holds |       |
| surfaces-5  | dropdown \| inline | actions                          |          | true   |         | flow    | `Run a command or go to a record from the keyboard`        | `VeneerPalette` opens and filters the product's commands from the keyboard. | holds |       |
| surfaces-6  | dropdown \| inline | actions                          |          | false  | true    | flow    | `Open a menu by a right press or the Menu key`             | `VeneerMenu` opens the menu of the part at the pointer or the focus.        | holds |       |
| surfaces-7  | dropdown           |                                  |          | false  | false   | flow    | `Open a menu of actions`                                   | Bootstrap's dropdown does the task.                                         | holds |       |
| surfaces-8  | modal              | question                         | word     |        |         |         | `Confirm an action by two presses`                         | `VeneerConfirm` asks in the place of the button, and no dialog opens.       | holds |       |
| surfaces-9  | modal              | question                         | sentence |        |         |         | `Guard an action that loses something`                     | The question takes the place of the button, and no dialog opens.            | holds |       |
| surfaces-10 | modal              | question                         | list     |        |         |         | `Ask before the page goes on`                              | A `modal` holds the list, the cost, or the choice.                          | holds |       |
| surfaces-11 | modal              | form                             |          |        |         | flow    | `Ask before the page goes on`                              | A `modal` holds the form and its answer.                                    | holds |       |
| surfaces-12 | modal              | media                            |          |        |         | flow    | `Open a picture large from a set`                          | A `modal` with a `carousel` shows each picture large.                       | holds |       |
| surfaces-13 | offcanvas          | form \| record                   |          |        |         | flow    | `Stand a panel at the side that a phone shows as a drawer` | The panel stands in the page from a breakpoint up.                          | holds |       |
| surfaces-14 | offcanvas          | words \| media                   |          |        |         | flow    | `Open a panel at an edge`                                  | Bootstrap's offcanvas does the task.                                        | holds |       |
| surfaces-15 | page               |                                  |          |        |         |         | `Build the frame of an application`                        | Every page takes the one frame, and the application owns its route.         | holds |       |
| surfaces-16 | undo               |                                  |          |        |         |         | `Report results that have no place beside a control`       | `VeneerToaster` shows the toast that holds `Undo`.                          | holds |       |
| surfaces-17 | inline \| dropdown |                                  |          | false  | false   | work    | `Let the reader move a toolbar or a panel over the work`   | `VeneerFloater` moves the part off what it covers.                          | holds |       |
| surfaces-18 | inline \| dropdown |                                  |          | false  | false   | windows | `Keep a part over other windows`                           | `VeneerPopout` holds the part over other programs.                          | holds |       |
| surfaces-19 | inline             | actions                          |          | false  | false   | flow    | `Offer an action`                                          | Bootstrap's button does the task.                                           | holds |       |
| surfaces-20 | inline             | words \| form \| record \| media |          | false  | false   | flow    | `Keep content in the page, with no overlay`                | The content stands in the flow, and no part opens.                          | holds |       |
