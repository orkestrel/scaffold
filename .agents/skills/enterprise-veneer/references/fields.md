# Fields

Which `Task` row of `selection.md` delivers, in Veneer, the control that the Inputs matrix of `enterprise-bootstrap` returned for a question? Take one value, or one set of values, that a person gives as one question.

## Resolve each field

Resolve every question before its markup. Never take a row of `selection.md` for a field without a `task` of this file.

1. Find `enterprise-bootstrap` by `SKILL.md` § Load, and take `BASE` (its Inputs matrix) and `SCRIPT` from the first row of the following table whose files exist. Take the path of this file as `FIELDS`.

| Stands under               | `BASE`                                                                                               | `SCRIPT`                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `node_modules/@orkestrel/` | `node_modules/@orkestrel/scaffold/dist/host/agents/skills/enterprise-bootstrap/references/inputs.md` | `node_modules/@orkestrel/scaffold/dist/agents/skills/enterprise-bootstrap/scripts/resolve.js` |
| `.agents/skills/`          | `.agents/skills/enterprise-bootstrap/references/inputs.md`                                           | `.agents/skills/enterprise-bootstrap/scripts/resolve.ts`                                      |

2. Split the answer and read its facts as the steps under the heading Resolve each question of `BASE` state. Read each fact of this file by the `from` cell of its row under § Axes. Leave out a fact that the task does not state.
3. Run `SCRIPT` with `BASE`, then `FIELDS`, then one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from `enterprise-bootstrap` § Resolve form controls.
4. When the script names an absent fact, a fact of this file included, follow the step of `BASE` for an absent fact: ask where a person can answer, and otherwise pass the value that the task supports best and list the fact in the report as assumed. Run the script again.
5. When the script prints `refused` as the control, refuses a fact, or finds no row, follow the step of `BASE` for that case. A `refused` control ends the chain, and no `task` follows.
6. When the script prints `task`, read what it prints after the `assumed:` lines, from the row of `selection.md` whose `Task` cell equals the `task`: `take:` holds the `Take` cell, each `recipe:` line heads one section that the `Open` cell names, printed whole, or as the rows and the fences of the names in the `Take` cell, and each `open:` line names a section that the script did not print. Open each section that an `open:` line names, and no section that a `recipe:` line heads. Where no script ran, take that row by hand and open each section that its `Open` cell names, but of several headings of Inputs only the one that the `control` names.
7. Where that section is a heading of Inputs, write its markup with the printed `group`, `type`, `inputmode`, and `autocomplete`. Under the heading Password, leave out the `input-group` and its `Show` button, and write the printed `autocomplete` on the `input`. Where it is a section of this skill, keep each attribute that its fence or its `Pair with` cell writes, and add the printed `type`, `inputmode`, and `autocomplete` to the element that takes the value where the section writes none. On `VeneerPassword`, replace the fence's `autocomplete` with the printed one. Write no `autocomplete` on a radio, a checkbox, or a file input. Before the first markup of a screen, read the rules under The catalog of `BASE` that precede its first heading, and follow this skill where the two differ.
8. When the script prints `opens`, resolve the text field that it names as one more question whose `answer` is `text`.
9. Copy each `assumed:` line into the report.
10. Take `Step a number by two buttons`, `Stand a slider or a gauge upright`, `Join a unit or a button to a field`, `Put the label inside the field`, `Set how a suggestion list matches and looks`, and `Empty a field in one press` beside the `task`, each by its own row of `selection.md` and never in the place of the `task`.
11. Take `Let the reader edit code in color` by its own row of `selection.md`, with no `task` of this file.

The following command resolves a password that the person sets.

```sh
node SCRIPT BASE FIELDS --fact answer=secret --fact own=true --fact fresh=true
```

Where no `node` runs, read the tables by hand. In `BASE`, take the facts and its `Defaults`, and find the row of each rule table whose non-blank condition cells all match. Then, with the `control` of that row and the `Defaults` of both files, find the one row under § Fields the same way.

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults` of this file or of `BASE`; a fact that neither names stays absent.
- A row gives one `task`. A `refused` control of `BASE` has no row.

## Axes

| column   | part      | from                                                                                                                                                          |
| -------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| control  | condition | the `control` that the Inputs matrix returned                                                                                                                 |
| answer   | condition | the `answer` given to the Inputs matrix                                                                                                                       |
| count    | condition | the `count` given to the Inputs matrix                                                                                                                        |
| multiple | condition | the `multiple` given to the Inputs matrix                                                                                                                     |
| fetched  | condition | the `fetched` given to the Inputs matrix                                                                                                                      |
| place    | condition | the `place` given to the Inputs matrix                                                                                                                        |
| rough    | condition | the `rough` given to the Inputs matrix                                                                                                                        |
| fresh    | condition | the `fresh` given to the Inputs matrix                                                                                                                        |
| reveal   | condition | boolean: the person can show the secret                                                                                                                       |
| marked   | condition | boolean: days carry marks, some days are closed, or the month must stay in view                                                                               |
| screened | condition | boolean: the task names a drop target, a paste of files, files of more than one pick, or a rule on the type, the size, or the count of the files              |
| retained | condition | boolean: the files stay an answer of a form until it is saved; false where the page takes each file at the pick or the drop, as an upload that starts at once |
| mark     | condition | what stands for each option: word, star for a rating, or color for a color of a listed set                                                                    |
| task     | outcome   | the `Task` cell of one row of `selection.md`, byte for byte, in a code span                                                                                   |

## Defaults

| column   | default |
| -------- | ------- |
| reveal   | false   |
| marked   | false   |
| screened | false   |
| retained | true    |
| mark     | word    |

## Fields

| id        | control                            | answer           | count | multiple | fetched | place    | rough | fresh | reveal | marked | screened | retained | mark  | task                                                              | why                                                                                           | state | today |
| --------- | ---------------------------------- | ---------------- | ----- | -------- | ------- | -------- | ----- | ----- | ------ | ------ | -------- | -------- | ----- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----- | ----- |
| fields-1  | text \| number                     |                  |       |          |         | not cell |       |       |        |        |          |          |       | `Take a line, a number, or a date`                                | Bootstrap's field does the task.                                                              | holds |       |
| fields-2  | text \| number \| time \| datetime |                  |       |          |         | cell     |       |       |        |        |          |          |       | `Take a value in a table cell`                                    | A cell shows an edge under its text alone.                                                    | holds |       |
| fields-3  | textarea                           |                  |       |          |         |          |       |       |        |        |          |          |       | `Take text over many lines`                                       | The field grows with its text.                                                                | holds |       |
| fields-4  | editor                             |                  |       |          |         |          |       |       |        |        |          |          |       | `Write a note with lists, links, and bold words`                  | `VeneerEditor` owns the keys and the formats.                                                 | holds |       |
| fields-5  | password                           |                  |       |          |         |          |       | false | false  |        |          |          |       | `Take a password at a sign-in`                                    | The element does the task.                                                                    | holds |       |
| fields-6  | password                           |                  |       |          |         |          |       | true  | false  |        |          |          |       | `Set a password, or show it`                                      | `VeneerPassword` shows each rule that the secret meets.                                       | holds |       |
| fields-7  | password                           |                  |       |          |         |          |       |       | true   |        |          |          |       | `Set a password, or show it`                                      | `VeneerPassword` switches the type and says the state.                                        | holds |       |
| fields-8  | code                               |                  |       |          |         |          |       |       |        |        |          |          |       | `Take a one-time code`                                            | One field draws a place for each character.                                                   | holds |       |
| fields-9  | range                              |                  |       |          |         |          |       |       |        |        |          |          |       | `Pick a number in a span`                                         | Bootstrap's range does the task.                                                              | holds |       |
| fields-10 | interval                           |                  |       |          |         |          | true  |       |        |        |          |          |       | `Pick a lowest and a highest number in a span`                    | `VeneerInterval` keeps one thumb from passing the other.                                      | holds |       |
| fields-11 | interval                           |                  |       |          |         |          | false |       |        |        |          |          |       | `Take a line, a number, or a date`                                | Two number fields take exact figures.                                                         | holds |       |
| fields-12 | date                               |                  |       |          |         | not cell |       |       |        | false  |          |          |       | `Pick one day`                                                    | The element does the task.                                                                    | holds |       |
| fields-13 | date                               |                  |       |          |         |          |       |       |        | true   |          |          |       | `Pick a range of days, or show a month`                           | A native picker takes no mark and closes no single day.                                       | holds |       |
| fields-14 | period                             | date             |       |          |         |          |       |       |        |        |          |          |       | `Pick a range of days, or show a month`                           | `VeneerCalendar` shows both ends in one month.                                                | holds |       |
| fields-15 | period                             | time \| datetime |       |          |         |          |       |       |        |        |          |          |       | `Take a line, a number, or a date`                                | Two fields take both ends.                                                                    | holds |       |
| fields-16 | time \| datetime                   |                  |       |          |         | not cell |       |       |        |        |          |          |       | `Take a line, a number, or a date`                                | The element does the task.                                                                    | holds |       |
| fields-17 | color                              |                  |       |          |         |          |       |       |        |        |          |          |       | `Pick any color`                                                  | The element does the task.                                                                    | holds |       |
| fields-18 | file                               |                  |       |          |         |          |       |       |        |        | false    |          |       | `Take files in one pick`                                          | The element does the task.                                                                    | holds |       |
| fields-19 | file                               |                  |       |          |         |          |       |       |        |        | true     | true     |       | `Keep and list the files of a form until it is saved`             | `VeneerAttach` keeps the files in the input, lists them, and posts them with the form.        | holds |       |
| fields-20 | file                               |                  |       |          |         |          |       |       |        |        | true     | false    |       | `Take files at once by a drop, or by a type, size, or count rule` | `VeneerIntake` hands each file to the page and keeps none.                                    | holds |       |
| fields-21 | checkbox \| switch                 |                  |       |          |         |          |       |       |        |        |          |          |       | `Answer yes or no`                                                | Bootstrap's check does the task.                                                              | holds |       |
| fields-22 | radios                             |                  |       |          |         |          |       |       |        |        |          |          | word  | `Pick one of a few`                                               | Bootstrap's check does the task.                                                              | holds |       |
| fields-23 | radios \| segmented \| select      |                  |       | false    |         |          |       |       |        |        |          |          | star  | `Take or show a star rating`                                      | `form-rating` draws stars over the radios.                                                    | holds |       |
| fields-24 | radios \| segmented \| select      |                  |       | false    |         |          |       |       |        |        |          |          | color | `Pick a color from a set`                                         | `form-swatch` draws each color over its radio.                                                | holds |       |
| fields-25 | segmented                          |                  |       | false    |         |          |       |       |        |        |          |          | word  | `Pick one of a few`                                               | `btn-check` on radios does the task.                                                          | holds |       |
| fields-26 | segmented                          |                  |       | true     |         |          |       |       |        |        |          |          | word  | `Pick any of a few`                                               | `btn-check` on checkboxes does the task.                                                      | holds |       |
| fields-27 | select                             |                  |       |          |         |          |       |       |        |        |          |          | word  | `Choose one of a short list`                                      | Bootstrap's select does the task.                                                             | holds |       |
| fields-28 | datalist \| autocomplete           |                  |       |          |         |          |       |       |        |        |          |          |       | `Suggest values as the reader types`                              | `VeneerAutocomplete` reads a `datalist` or asks a source.                                     | holds |       |
| fields-29 | combobox                           |                  |       |          |         |          |       |       |        |        |          |          | word  | `Choose one of a long list`                                       | `VeneerCombobox` refuses a text that names no option.                                         | holds |       |
| fields-30 | checks                             |                  |       |          |         |          |       |       |        |        |          |          | word  | `Pick any of a few`                                               | Bootstrap's check does the task.                                                              | holds |       |
| fields-31 | multiselect                        |                  | 2..7  |          | false   |          |       |       |        |        |          |          | word  | `Pick any of a few`                                               | Bootstrap's checks in a `dropdown-menu` do the task, and need no filter.                      | holds |       |
| fields-32 | multiselect                        |                  | >= 8  |          | false   |          |       |       |        |        |          |          | word  | `Pick many values in one field`                                   | With `data-vn-strict`, `VeneerTagger` filters and refuses a value that no option holds.       | holds |       |
| fields-33 | multiselect                        |                  |       |          | true    |          |       |       |        |        |          |          | word  | `Pick many values in one field`                                   | With `data-vn-strict`, `VeneerTagger` asks a source and refuses a value that no option holds. | holds |       |
| fields-34 | tags                               |                  |       |          | false   |          |       |       |        |        |          |          |       | `Pick many values in one field`                                   | `VeneerTagger` takes free text as a value.                                                    | holds |       |
| fields-35 | tags                               |                  |       |          | true    |          |       |       |        |        |          |          |       | `Pick many values in one field`                                   | `VeneerTagger` asks a source for suggestions and takes free text as a value.                  | holds |       |
| fields-36 | date                               |                  |       |          |         | cell     |       |       |        | false  |          |          |       | `Take a value in a table cell`                                    | A cell shows an edge under its text alone.                                                    | holds |       |
