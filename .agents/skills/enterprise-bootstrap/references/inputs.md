# Inputs

Which control does a question need, and what must its markup carry, given the facts of its answer? A question is one value, or one set of values, that a person gives and the page submits or applies. Refuse a command, a navigation, a display, and a container of questions as a question.

## Resolve each question

Resolve every question before its markup. Never pick a control without a row.

1. Split an answer of several parts, such as a mailing address, into one question for each part.
2. Read each fact from the task by the `from` cell of its row under [Axes](#axes). Leave out a fact that the task does not state.
3. Run the script with this file and one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from [SKILL.md](../SKILL.md).
4. When the script names an absent fact and a person can answer, ask one question that names every absent fact and its values. When nobody can answer, pass the value that the task supports best and list that fact in the report as assumed. Never leave the field out, and never pass a value without listing it. Run the script again.
5. When the script prints `control`, take the section that follows its `recipe:` line: the heading of that word under [The catalog](#the-catalog), printed whole. Read the rules that stand under The catalog before its first heading one time for each screen. Write the markup of that section with the printed `group`, `type`, `inputmode`, `autocomplete`, and `opens`, and copy each `assumed:` line into the report.
6. When the script prints `refused` as the control, write no control and follow the printed `why`.
7. When the script refuses a fact or finds no row, correct the facts that the message names and run it again.

The following command resolves a choice among 3 listed service levels of short names of a shipment record.

```sh
node .agents/skills/enterprise-bootstrap/scripts/resolve.ts .agents/skills/enterprise-bootstrap/references/inputs.md --fact answer=choice --fact count=3 --fact longest=6 --fact multiple=false --fact own=false
```

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults`; a fact that `Defaults` does not name stays absent.
- A row whose `control` is `refused` states no control: the facts describe no choice.

## Axes

| column       | part      | from                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------ | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| answer       | condition | what the person gives, read from the noun of the question and never from the name of a schema field: text is one line of words; email is one address; emails is more than one address in one field, as the recipients of a message; phone is a telephone number; url is the address of a page; search is a query; digits is a string of digits that is no quantity, such as a ZIP code, a year, or an account number; code is a one-time code; prose is text over many lines; formatted is text with headings, lists, links, or bold words; secret is a password or a key; number is a quantity; date is a day; time is a time of day; datetime is a day and a time of day together; files is one or more files; color is any color, and a color of a listed set is a choice; flag is a statement that is true or false and starts false; choice is any answer picked from listed options, whatever the options name, and a yes or no that the person must answer, where a blank differs from no, is a choice of 2 options |
| count        | condition | whole number of listed options: the options that the task lists, the members of a schema enum, or the largest size that the task states for a list that varies; it counts an option such as Other; never from the label; leave it out for a fetched list and where the task states no size                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| longest      | condition | whole number of characters in the longest option label, with the sentence that an option carries counted as part of its label; read it beside count, and leave it out for a fetched list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| multiple     | condition | boolean: the person can give more than one option, as an array in the schema, any, or all that apply                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| unlisted     | condition | what a value that the options lack is: refused where only a listed option is an answer; stated where the options hold one such as Other or Another amount, and the person then states the value; free where any text is an answer, and the list saves typing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| fetched      | condition | boolean: the task names a source that answers a query as the person types                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| place        | condition | where the control stands: form is a field of a form, bar is a toolbar or a filter bar, cell is a table cell                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| instant      | condition | boolean: the change applies at the press, with no submit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| rough        | condition | boolean: the answer is a place on a scale with a fixed minimum, maximum, and step, and no exact figure matters                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| paired       | condition | boolean: the answer is a lowest and a highest value, or a start and an end                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| own          | condition | boolean: the answer is a datum of the person who answers, which a browser stores: name, email, phone, address, birthday, organization, card, or password; false where the label names a thing or another person; ask only where the label names one of those data and the task does not say whose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| account      | condition | boolean: the value names the account of the person at a sign-in, a registration, or a recovery                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| fresh        | condition | boolean: the person sets or changes the secret; false where the person gives a secret that exists, as at a sign-in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| control      | outcome   | the heading to open under The catalog, or refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| build        | outcome   | shipped is a Bootstrap component, on the component rung; composed is shipped classes put together, on the utility rung; handrolled is a control that Bootstrap does not ship, so work Where Bootstrap ships no component before the markup                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| group        | outcome   | label is one `label` bound by `for`; legend is a `fieldset` with a `legend`; named is a `role` group with one accessible name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| type         | outcome   | the `type` attribute to write                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| inputmode    | outcome   | the `inputmode` attribute to write                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| opens        | outcome   | text is a labeled text field after the control, which shows and is required only while the option that takes another value is chosen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| autocomplete | outcome   | the `autocomplete` attribute to write; token stands for the autofill field name that HTML gives the datum, such as `given-name`, `street-address`, `bday`, `organization`, `cc-number`, or `country`, and off where HTML names none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## Defaults

| column   | default |
| -------- | ------- |
| unlisted | refused |
| fetched  | false   |
| place    | form    |
| instant  | false   |
| rough    | false   |
| paired   | false   |
| account  | false   |

## Controls

| id        | answer    | count | longest | multiple | unlisted | fetched | place | instant | rough | paired | control      | build      | group  | type           | inputmode | why                                                                                                                                           | state | today |
| --------- | --------- | ----- | ------- | -------- | -------- | ------- | ----- | ------- | ----- | ------ | ------------ | ---------- | ------ | -------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| inputs-1  | text      |       |         |          |          |         |       |         |       |        | text         | shipped    | label  | text           |           | One line of words takes one field.                                                                                                            | holds |       |
| inputs-2  | email     |       |         |          |          |         |       |         |       |        | text         | shipped    | label  | email          |           | The type gives the keyboard and the check of an address.                                                                                      | holds |       |
| inputs-3  | phone     |       |         |          |          |         |       |         |       |        | text         | shipped    | label  | tel            |           | The type gives the keyboard of a phone.                                                                                                       | holds |       |
| inputs-4  | url       |       |         |          |          |         |       |         |       |        | text         | shipped    | label  | url            |           | The type gives the keyboard and the check of an address of a page.                                                                            | holds |       |
| inputs-5  | search    |       |         |          |          |         |       |         |       |        | text         | shipped    | label  | search         |           | The type gives the clear control and the search key.                                                                                          | holds |       |
| inputs-6  | digits    |       |         |          |          |         |       |         |       |        | text         | shipped    | label  | text           | numeric   | A number field drops a first zero and steps the value; digits that are no quantity keep both.                                                 | holds |       |
| inputs-7  | code      |       |         |          |          |         |       |         |       |        | code         | shipped    | label  | text           | numeric   | One field takes the whole code, so a paste and the offer of the keyboard fill it.                                                             | holds |       |
| inputs-8  | prose     |       |         |          |          |         |       |         |       |        | textarea     | shipped    | label  |                |           | Text over many lines takes a `textarea`.                                                                                                      | holds |       |
| inputs-9  | formatted |       |         |          |          |         |       |         |       |        | editor       | handrolled | named  |                |           | Bootstrap ships no editor of formatted text.                                                                                                  | holds |       |
| inputs-10 | secret    |       |         |          |          |         |       |         |       |        | password     | shipped    | label  | password       |           | The type hides the value and tells a password manager.                                                                                        | holds |       |
| inputs-11 | number    |       |         |          |          |         |       |         | false | false  | number       | shipped    | label  | number         |           | An exact figure takes a number field.                                                                                                         | holds |       |
| inputs-12 | number    |       |         |          |          |         |       |         | true  | false  | range        | shipped    | label  | range          |           | A range shows no figure, so it serves a place on a scale alone, with an `output` beside it.                                                   | holds |       |
| inputs-13 | number    |       |         |          |          |         |       |         | false | true   | interval     | composed   | legend | number         |           | Two number fields under one legend take an exact lowest and highest.                                                                          | holds |       |
| inputs-14 | number    |       |         |          |          |         |       |         | true  | true   | interval     | handrolled | legend | range          |           | Bootstrap ships one thumb for each range.                                                                                                     | holds |       |
| inputs-15 | date      |       |         |          |          |         |       |         |       | false  | date         | shipped    | label  | date           |           | The platform gives the calendar, the keys, and the format.                                                                                    | holds |       |
| inputs-16 | time      |       |         |          |          |         |       |         |       | false  | time         | shipped    | label  | time           |           | The platform gives the keys and the format.                                                                                                   | holds |       |
| inputs-17 | datetime  |       |         |          |          |         |       |         |       | false  | datetime     | shipped    | label  | datetime-local |           | One field takes a day and a time that validate together.                                                                                      | holds |       |
| inputs-18 | date      |       |         |          |          |         |       |         |       | true   | period       | composed   | legend | date           |           | A start field and an end field under one legend take a period.                                                                                | holds |       |
| inputs-19 | time      |       |         |          |          |         |       |         |       | true   | period       | composed   | legend | time           |           | A start field and an end field under one legend take a period.                                                                                | holds |       |
| inputs-20 | datetime  |       |         |          |          |         |       |         |       | true   | period       | composed   | legend | datetime-local |           | A start field and an end field under one legend take a period.                                                                                | holds |       |
| inputs-21 | color     |       |         |          |          |         |       |         |       |        | color        | shipped    | label  | color          |           | Any color takes the picker of the platform.                                                                                                   | holds |       |
| inputs-22 | files     |       |         |          |          |         |       |         |       |        | file         | shipped    | label  | file           |           | The file field is the path that needs no drag.                                                                                                | holds |       |
| inputs-23 | flag      |       |         |          |          |         |       | false   |       |        | checkbox     | shipped    | label  | checkbox       |           | A statement that waits for the submit takes a checkbox.                                                                                       | holds |       |
| inputs-24 | flag      |       |         |          |          |         |       | true    |       |        | switch       | shipped    | label  | checkbox       |           | A change that applies at the press takes the switch role.                                                                                     | holds |       |
| inputs-25 | choice    | 2     | <= 11   | false    | not free | false   | form  |         |       |        | segmented    | composed   | named  | radio          |           | One row of a form in a card at 320 px holds 2 buttons with labels of up to 11 characters (Chromium, Bootstrap 5.3.8, 2026-12-28).             | holds |       |
| inputs-67 | choice    | 3     | <= 6    | false    | not free | false   | form  |         |       |        | segmented    | composed   | named  | radio          |           | One row of a form in a card at 320 px holds 3 buttons with labels of up to 6 characters (Chromium, Bootstrap 5.3.8, 2026-12-28).              | holds |       |
| inputs-26 | choice    | 2     | > 11    | false    | not free | false   | form  |         |       |        | radios       | shipped    | legend | radio          |           | A button of a longer label, or one that carries a sentence, takes a row of its own.                                                           | holds |       |
| inputs-68 | choice    | 3     | > 6     | false    | not free | false   | form  |         |       |        | radios       | shipped    | legend | radio          |           | Three longer labels break the buttons into uneven rows.                                                                                       | holds |       |
| inputs-27 | choice    | 4..7  |         | false    | not free | false   | form  |         |       |        | radios       | shipped    | legend | radio          |           | A legend, 7 radios, and one error line stand 245 px in a view of 320 by 256 CSS px, and 8 stand 271 px (Chromium, 2026-12-28).                | holds |       |
| inputs-28 | choice    | 2     | <= 15   | false    | not free | false   | bar   |         |       |        | segmented    | composed   | named  | radio          |           | One row of a `btn-group` at 320 px holds 2 labels of up to 15 characters (Chromium, Bootstrap 5.3.8, 2026-12-28).                             | holds |       |
| inputs-29 | choice    | 3     | <= 8    | false    | not free | false   | bar   |         |       |        | segmented    | composed   | named  | radio          |           | One row of a `btn-group` at 320 px holds 3 labels of up to 8 characters (Chromium, Bootstrap 5.3.8, 2026-12-28).                              | holds |       |
| inputs-30 | choice    | 4     | <= 5    | false    | not free | false   | bar   |         |       |        | segmented    | composed   | named  | radio          |           | One row of a `btn-group` at 320 px holds 4 labels of up to 5 characters (Chromium, Bootstrap 5.3.8, 2026-12-28).                              | holds |       |
| inputs-31 | choice    | 2     | > 15    | false    | not free | false   | bar   |         |       |        | select       | shipped    | label  |                |           | A bar has one row, and 2 labels over 15 characters pass it.                                                                                   | holds |       |
| inputs-32 | choice    | 3     | > 8     | false    | not free | false   | bar   |         |       |        | select       | shipped    | label  |                |           | A bar has one row, and 3 labels over 8 characters pass it.                                                                                    | holds |       |
| inputs-33 | choice    | 4     | > 5     | false    | not free | false   | bar   |         |       |        | select       | shipped    | label  |                |           | A bar has one row, and 4 labels over 5 characters pass it.                                                                                    | holds |       |
| inputs-34 | choice    | 5..7  |         | false    | not free | false   | bar   |         |       |        | select       | shipped    | label  |                |           | A bar has one row, and 5 buttons pass it at 320 px.                                                                                           | holds |       |
| inputs-35 | choice    | 2..7  |         | false    | not free | false   | cell  |         |       |        | select       | shipped    | label  |                |           | A cell has one row.                                                                                                                           | holds |       |
| inputs-36 | choice    | 8..14 |         | false    | not free | false   |       |         |       |        | select       | shipped    | label  |                |           | A group of 8 rows passes a view of 256 px; an open list of 256 px shows 7 rows of 32 px, and one page more ends at 14 (Chromium, 2026-12-28). | holds |       |
| inputs-37 | choice    | >= 15 |         | false    | not free | false   |       |         |       |        | combobox     | handrolled | label  | text           |           | A list of 15 options passes one page of the open list, so the person searches it.                                                             | holds |       |
| inputs-38 | choice    |       |         | false    | not free | true    |       |         |       |        | combobox     | handrolled | label  | text           |           | A fetched list has no count, and the value must be listed.                                                                                    | holds |       |
| inputs-39 | choice    |       |         | false    | free     | false   |       |         |       |        | datalist     | shipped    | label  | text           |           | The list suggests, and the field takes any text.                                                                                              | holds |       |
| inputs-40 | choice    |       |         | false    | free     | true    |       |         |       |        | autocomplete | handrolled | label  | text           |           | A `datalist` asks no source.                                                                                                                  | holds |       |
| inputs-41 | choice    | 2..7  |         | true     | not free | false   | form  |         |       |        | checks       | shipped    | legend | checkbox       |           | A legend, 7 rows, and one error line fit a view of 256 px.                                                                                    | holds |       |
| inputs-42 | choice    | 2     | <= 15   | true     | not free | false   | bar   |         |       |        | segmented    | composed   | named  | checkbox       |           | `btn-check` takes a checkbox as well as a radio, and 2 labels of up to 15 characters fit one row.                                             | holds |       |
| inputs-43 | choice    | 3     | <= 8    | true     | not free | false   | bar   |         |       |        | segmented    | composed   | named  | checkbox       |           | `btn-check` takes a checkbox as well as a radio, and 3 labels of up to 8 characters fit one row.                                              | holds |       |
| inputs-44 | choice    | 4     | <= 5    | true     | not free | false   | bar   |         |       |        | segmented    | composed   | named  | checkbox       |           | `btn-check` takes a checkbox as well as a radio, and 4 labels of up to 5 characters fit one row.                                              | holds |       |
| inputs-45 | choice    | 2     | > 15    | true     | not free | false   | bar   |         |       |        | multiselect  | composed   | named  | checkbox       |           | 2 labels over 15 characters pass the row of a bar, so the list opens under one button.                                                        | holds |       |
| inputs-46 | choice    | 3     | > 8     | true     | not free | false   | bar   |         |       |        | multiselect  | composed   | named  | checkbox       |           | 3 labels over 8 characters pass the row of a bar, so the list opens under one button.                                                         | holds |       |
| inputs-47 | choice    | 4     | > 5     | true     | not free | false   | bar   |         |       |        | multiselect  | composed   | named  | checkbox       |           | 4 labels over 5 characters pass the row of a bar, so the list opens under one button.                                                         | holds |       |
| inputs-48 | choice    | 5..7  |         | true     | not free | false   | bar   |         |       |        | multiselect  | composed   | named  | checkbox       |           | 5 buttons pass the row of a bar, so the list opens under one button.                                                                          | holds |       |
| inputs-49 | choice    | 2..7  |         | true     | not free | false   | cell  |         |       |        | multiselect  | composed   | named  | checkbox       |           | A cell has one row, so the list opens under one button.                                                                                       | holds |       |
| inputs-50 | choice    | >= 8  |         | true     | not free | false   |       |         |       |        | multiselect  | composed   | named  | checkbox       |           | A group of 8 rows passes one view, so a filter field stands before a list that scrolls.                                                       | holds |       |
| inputs-51 | choice    |       |         | true     | not free | true    |       |         |       |        | multiselect  | handrolled | named  | text           |           | A fetched list has no count, and each value must be listed.                                                                                   | holds |       |
| inputs-52 | choice    |       |         | true     | free     |         |       |         |       |        | tags         | composed   | label  | text           |           | A text field that commits on Enter takes values that no list holds.                                                                           | holds |       |
| inputs-64 | emails    |       |         |          |          |         |       |         |       |        | tags         | composed   | label  | text           | email     | Each address is one value, and the keyboard shows its at sign.                                                                                | holds |       |
| inputs-53 | choice    | < 2   |         |          | not free | false   |       |         |       |        | refused      |            |        |                |           | Fewer than 2 listed options is no choice: ask a flag, show the value as text, or state that the list is fetched.                              | holds |       |

## Opens

| id        | answer | unlisted | opens | why                                                                                                                             | state | today |
| --------- | ------ | -------- | ----- | ------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| inputs-54 | choice | stated   | text  | The option that takes another value keeps the control of the other facts, and the person states the value in a field beside it. | holds |       |

## Autofill

| id        | answer                                                           | own   | account | fresh | autocomplete       | why                                                                          | state | today |
| --------- | ---------------------------------------------------------------- | ----- | ------- | ----- | ------------------ | ---------------------------------------------------------------------------- | ----- | ----- |
| inputs-55 | code                                                             |       |         |       | `one-time-code`    | The platform offers the code that a message brought.                         | holds |       |
| inputs-56 | secret                                                           | true  |         | false | `current-password` | A password manager fills the secret that it holds.                           | holds |       |
| inputs-57 | secret                                                           |       |         | true  | `new-password`     | A password manager offers a fresh secret and stores it, whoever owns it.     | holds |       |
| inputs-58 | email                                                            | true  | false   |       | email              | WCAG 1.3.5 asks for the purpose of a field that takes a datum of the person. | holds |       |
| inputs-59 | phone                                                            | true  |         |       | tel                | WCAG 1.3.5 asks for the purpose of a field that takes a datum of the person. | holds |       |
| inputs-60 | url                                                              | true  |         |       | url                | WCAG 1.3.5 asks for the purpose of a field that takes a datum of the person. | holds |       |
| inputs-61 | text \| digits                                                   | true  | false   |       | token              | The autofill list of HTML names the datum.                                   | holds |       |
| inputs-65 | text \| email \| digits                                          | true  | true    |       | username           | A password manager pairs the name of the account with its secret.            | holds |       |
| inputs-66 | date \| choice                                                   | true  |         |       | token              | The autofill list of HTML names the datum.                                   | holds |       |
| inputs-62 | text \| email \| phone \| url \| digits \| date \| choice        | false |         |       | off                | A browser must not offer a datum of the person for a datum of a record.      | holds |       |
| inputs-69 | secret                                                           | false |         | false | off                | A browser must not offer a secret of the person for the secret of a record.  | holds |       |
| inputs-63 | emails \| search \| prose \| number \| time \| datetime \| color |       |         |       | off                | The autofill list names no such datum.                                       | holds |       |

## The catalog

Each heading gives the markup of one control, its **Looks** (ways to draw that one control), and its **States** (what it adds to [The fixed state set](#the-fixed-state-set)). Draw the fixed set alone for a control that lists no states. Take the data states of a whole surface from [bootstrap-reference.md](bootstrap-reference.md) → The data states.

- Write no `autocomplete` on a radio, a checkbox, or a file input.
- For `opens`, put a text field with its own `label` after the control. Show it, and set `required` on it, only while the option that takes another value is chosen.
- Give each field one visible label, and take labels, validation timing, and the error summary from [bootstrap-reference.md](bootstrap-reference.md) → Forms in production.
- Start with one reading column. Expand related fields only when their labels, errors, and controls fit the container. Keep help and errors in natural flow and submit and cancel reachable at 320 CSS px and enlarged text; take the layout contract from [responsive-layout.md](responsive-layout.md).
- Never disable zoom to keep a form still. Enlarge the label hit area of a checkbox or a switch without shrinking the text. Refuse an emulated viewport test as proof of soft-keyboard behavior.
- Keep a read-only field on the control that the edit state uses. Neutralize its chrome with one transparent combination that the project declares by name in its stylesheet and token layer, and reuse that name at each site. Never swap to `form-control-plaintext`: it drops the horizontal padding, so the read view and the edit view reflow against each other.
- Verify a chosen option in every declared theme: keep its native checked or pressed state and a distinguishable treatment, per [components.md](components.md) → Selection fills. Never prescribe an accent color in place of that check.
- Keep native control foregrounds and states. On a quiet chip or group background, inherit ordinary text and follow [color-modes.md](color-modes.md). Never neutralize validation feedback or recolor every label to match its background.
- Take `form-control-sm`, `form-select-sm`, `input-group-sm`, and `btn-sm` together, so that a dense row shares one height.
- Treat the stock control border as decoration: the label, the fill, and the focus ring carry recognition. Where the border is the only cue, set `--bs-border-color: var(--bs-secondary-color)` on the form scope and measure it against the bar for state chrome in [SKILL.md](../SKILL.md); never write a fixed `border-dark`.

### Text

```html
<label for="account-name" class="form-label">Account name</label>
<input
	type="text"
	class="form-control"
	id="account-name"
	name="account-name"
	autocomplete="off"
	aria-describedby="account-name-help"
/>
<div id="account-name-help" class="form-text">The name on the invoice.</div>
```

**Looks.**

- Take `form-floating` when the row is too dense for a label line and the field is never empty at rest.
- Take `input-group` with `input-group-text` when a prefix, a unit, or an adjacent action belongs to the field, and add `has-validation` to the group.
- In a dense grid cell, keep `form-control` and neutralize its chrome with the declared transparent combination.
- With `type="search"`, add `enterkeyhint="search"`.

### Code

```html
<label for="sign-in-code" class="form-label">Code from the message</label>
<input
	type="text"
	class="form-control font-monospace"
	id="sign-in-code"
	name="code"
	inputmode="numeric"
	autocomplete="one-time-code"
	pattern="[0-9]{6}"
	maxlength="6"
	required
/>
```

- Take one field for the whole code. Refuse one `input` for each digit.
- Never mask a code that the person must read back, and never block paste.

### Textarea

```html
<label for="incident-notes" class="form-label">Notes</label>
<textarea
	class="form-control"
	id="incident-notes"
	name="notes"
	rows="3"
	autocomplete="off"
></textarea>
```

- Size `rows` to the expected answer.

**Looks.**

- Take `form-floating` when the surrounding rows use it, and set the height with a stylesheet rule or a component variable, never a `style` attribute.
- Draw a one-row composer that grows as the person types from this control with a scripted height.

**States.** `full` where a character cap bounds the answer: show the remaining count in the `form-text`, and keep it out of a live region unless the cap is close.

### Editor

```html
<span class="form-label d-block" id="reply-label">Reply</span>
<div class="card" role="group" aria-labelledby="reply-label">
	<div
		class="card-header d-flex gap-1 p-1"
		role="toolbar"
		aria-label="Reply formats"
		aria-controls="reply-text"
	>
		<button type="button" class="btn btn-sm btn-outline-secondary" aria-pressed="false">
			Bold
		</button>
	</div>
	<div
		class="card-body"
		id="reply-text"
		role="textbox"
		aria-multiline="true"
		aria-labelledby="reply-label"
		contenteditable="true"
	></div>
</div>
<input type="hidden" name="reply" />
```

- State each format that holds the selection with `aria-pressed` on its button.
- Submit the value in the hidden input.
- Refuse a `textarea` of Markdown as an editor.

### Password

```html
<label for="passphrase" class="form-label">Passphrase</label>
<div class="input-group">
	<input
		type="password"
		class="form-control"
		id="passphrase"
		name="passphrase"
		autocomplete="current-password"
	/>
	<button type="button" class="btn btn-outline-secondary" aria-pressed="false">Show</button>
</div>
```

- Add the reveal button whenever the person types the value, and toggle `aria-pressed` with the `type` of the input.
- Never block paste.

**States.** A strength or availability check runs as `busy` while it waits, never as `invalid`.

### Number

```html
<label for="pallet-count" class="form-label">Load</label>
<div class="input-group">
	<input
		type="number"
		class="form-control text-end font-monospace"
		id="pallet-count"
		name="pallets"
		min="0"
		step="1"
		autocomplete="off"
		aria-describedby="pallet-unit"
	/>
	<span class="input-group-text" id="pallet-unit">pallets</span>
</div>
```

- Give a count `min="0"` and `step="1"`, and a percent `min="0"` and `max="100"`.
- Put a unit or a currency symbol beside the field in an `input-group-text` that describes the field, so that the person types no unit.
- In a column of figures, add `text-end font-monospace` so that the digits align.

**States.** Validate the range on blur and state the bound in the message.

### Range

```html
<label for="threshold" class="form-label">Threshold</label>
<div class="d-flex align-items-center gap-2">
	<input
		type="range"
		class="form-range"
		id="threshold"
		name="threshold"
		min="0"
		max="100"
		step="5"
		autocomplete="off"
	/>
	<output for="threshold" class="font-monospace">50</output>
</div>
```

- Fix `min`, `max`, and `step`, and keep the `output` beside the range: a range paints no read-out.

**States.** Keep the read-out visible on a disabled range.

### Interval

```html
<fieldset>
	<legend class="form-label fs-6">Rate per pallet in EUR</legend>
	<div class="input-group">
		<input
			type="number"
			class="form-control"
			name="rate-low"
			min="0"
			autocomplete="off"
			aria-label="Lowest rate"
		/>
		<span class="input-group-text">to</span>
		<input
			type="number"
			class="form-control"
			name="rate-high"
			min="0"
			autocomplete="off"
			aria-label="Highest rate"
		/>
	</div>
</fieldset>
```

- Validate on blur that the lowest value does not pass the highest, and name both in the message.

**Looks.** With `type="range"`, draw two `form-range` inputs on one track, each with its own accessible name and `output`, and keep one thumb from passing the other.

### Date

```html
<label for="starts" class="form-label">Starts</label>
<input type="date" class="form-control" id="starts" name="starts" autocomplete="off" />
```

- Take the calendar, the keyboard model, and the locale format from the platform. Author none of them.
- Give a date that follows another date that date as its `min` or its `max`.

**States.** Express an unavailable day with `min`, `max`, and a stated rule in the help text: a native picker takes no exclusion of one day.

### Time

```html
<label for="cutoff" class="form-label">Cutoff</label>
<input type="time" class="form-control" id="cutoff" name="cutoff" step="900" autocomplete="off" />
```

- Set `step` to the granularity that the value carries.

### Datetime

```html
<label for="window-opens" class="form-label">Window opens</label>
<input
	type="datetime-local"
	class="form-control"
	id="window-opens"
	name="window-opens"
	autocomplete="off"
/>
```

- Name the zone that the value is stored in: a local datetime carries none.

**Looks.** Split into a date field and a time field when the two halves validate apart, when one half is optional, or when a time zone control belongs between them.

### Period

```html
<fieldset>
	<legend class="form-label fs-6 mb-0">Berth window</legend>
	<div class="row g-2">
		<div class="col-sm-6">
			<label for="window-start" class="form-label">Start</label>
			<input
				type="date"
				class="form-control"
				id="window-start"
				name="window-start"
				autocomplete="off"
			/>
		</div>
		<div class="col-sm-6">
			<label for="window-end" class="form-label">End</label>
			<input
				type="date"
				class="form-control"
				id="window-end"
				name="window-end"
				autocomplete="off"
			/>
		</div>
	</div>
</fieldset>
```

- Give both fields the `type` of the row, and take the rules of that type from [Date](#date), [Time](#time), or [Datetime](#datetime).
- Set the start as the `min` of the end, validate the order on blur, and name both ends in the message.

### Color

```html
<label for="brand-tint" class="form-label">Brand tint</label>
<input
	type="color"
	class="form-control form-control-color"
	id="brand-tint"
	name="brand-tint"
	value="#4a6fa5"
	autocomplete="off"
/>
```

- Hold the swatch to the target floor in [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI.

**Looks.** Pair the swatch with a text field when people copy, paste, or read the value aloud.

**States.** A color input has no empty value: give the field a default and say what it is.

### File

```html
<label for="statement" class="form-label">Statement</label>
<input class="form-control" type="file" id="statement" name="statement" accept=".csv" />
```

**Looks.** Drive a hidden input from a button, a card, or a dropzone when the surface wants a larger target. Keep that input in the markup as the path that needs no drag: an upload by drag alone strands keyboard and assistive-technology users. Dropzone chrome is an authored class contract over tokens, and it owes a visible focus state of its own.

**States.** `empty` and `full`. Name the accepted types and the size cap in the help text before the person picks, and report a rejected file beside the input, never in a toast.

### Checkbox

```html
<div class="form-check">
	<input class="form-check-input" type="checkbox" id="send-receipt" name="send-receipt" />
	<label class="form-check-label" for="send-receipt">Email me a receipt</label>
</div>
```

### Switch

```html
<div class="form-check form-switch">
	<input
		class="form-check-input"
		type="checkbox"
		role="switch"
		id="rate-alerts"
		name="rate-alerts"
	/>
	<label class="form-check-label" for="rate-alerts">Alert me when a rate changes</label>
</div>
```

- In a table cell, keep `form-check form-switch mb-0` around the input, and write an `aria-label` that names the record in the place of the `label`. An input outside `form-switch` draws as a checkbox.

**States.** `busy` while the change is in flight. Revert the switch visibly when the change fails.

### Segmented

```html
<span class="form-label d-block" id="service-label">Service level</span>
<div class="d-flex flex-wrap gap-2" role="radiogroup" aria-labelledby="service-label">
	<input type="radio" class="btn-check" name="service" id="service-standard" value="standard" />
	<label class="btn btn-outline-secondary flex-fill" for="service-standard">Standard</label>
	<input type="radio" class="btn-check" name="service" id="service-express" value="express" />
	<label class="btn btn-outline-secondary flex-fill" for="service-express">Express</label>
</div>
```

- In a form, let the buttons wrap with `d-flex flex-wrap gap-2`. Refuse a `btn-group` there.
- With `type="checkbox"`, write `role="group"` in the place of `role="radiogroup"`.

**Looks.** In a bar, write `btn-group` in the place of `d-flex flex-wrap gap-2`, give each label `text-nowrap` in the place of `flex-fill`, and keep every option on one row.

**States.** Apply the fixed set to the group, as [Radios](#radios) do.

### Radios

```html
<fieldset>
	<legend class="form-label fs-6">Billing cycle</legend>
	<div class="form-check">
		<input class="form-check-input" type="radio" name="cycle" id="cycle-monthly" value="monthly" />
		<label class="form-check-label" for="cycle-monthly">Monthly</label>
	</div>
	<div class="form-check">
		<input class="form-check-input" type="radio" name="cycle" id="cycle-annual" value="annual" />
		<label class="form-check-label" for="cycle-annual">Annual</label>
	</div>
</fieldset>
```

- Give each `legend` `form-label fs-6`, and add `mb-0` where a `row` with `g-2` or more follows it: the gutter is the gap. Refuse `float-none` on it, which puts the title on the border of its `fieldset`.
- Give each `span` that labels a group `form-label d-block`: an inline `span` has no margin.
- Put the sentence that an option carries under its label, inside the `form-check`.

**Looks.**

- For a rating, draw one radio for each value through `btn-check`, at the utility rung. Star chrome over that structure is an authored class contract at the authored rung. Keep a cleared rating reachable, and say what cleared means.
- Draw a rating that the page shows as a glyph row with one accessible name that states the value, per [components.md](components.md) → Status glyph marks. It is no control.
- For a color of a listed set, draw each radio as a swatch whose `label` names the color. Refuse a swatch with no name.

**States.** Apply the fixed set to the group: mark the group invalid, name it in the message, and keep the error under the last row.

### Select

```html
<label for="territory" class="form-label">Territory</label>
<select class="form-select" id="territory" name="territory" autocomplete="off">
	<option value="" selected disabled>Choose a territory</option>
	<option value="emea">EMEA</option>
</select>
```

**States.**

- `empty` when the option list is empty: say why, and offer the action that fills it.
- `busy` while the options load.
- `locked`: a native select cannot be read-only, so give it `disabled` and carry its value in a hidden input beside it.

### Combobox

```html
<label for="owner" class="form-label">Owner</label>
<div class="dropdown">
	<div class="input-group">
		<input
			type="text"
			class="form-control"
			id="owner"
			role="combobox"
			aria-expanded="true"
			aria-controls="owner-listbox"
			aria-autocomplete="list"
			aria-activedescendant="owner-option-1"
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
			enterkeyhint="done"
		/>
		<button type="button" class="btn btn-outline-secondary">Clear</button>
	</div>
	<ul class="dropdown-menu show w-100 shadow" id="owner-listbox" role="listbox" aria-label="Owners">
		<li class="dropdown-item" id="owner-option-1" role="option" aria-selected="true">
			Northwind Freight
		</li>
	</ul>
	<input type="hidden" name="owner" value="northwind-freight" />
</div>
```

- Write `aria-expanded="false"` and drop `show` and `aria-activedescendant` while the list is closed.
- Submit the value of the chosen option in the hidden input, and mark a text that names no option `invalid`.
- Write `autocomplete="off"`, `autocapitalize="none"`, `spellcheck="false"`, and `enterkeyhint` on every text field that opens a list of options.

**States.**

- `empty` for a search that matched nothing: draw it with `dropdown-item-text`, never with an empty menu.
- `busy` on the menu while a query is in flight. Keep the input operable throughout.

### Datalist

```html
<label for="carrier" class="form-label">Carrier</label>
<input
	type="text"
	class="form-control"
	list="carrier-options"
	id="carrier"
	name="carrier"
	autocomplete="off"
/>
<datalist id="carrier-options">
	<option value="Northwind Freight"></option>
</datalist>
```

- Find this field by the role `combobox` in every test and journey: `list` changes the computed role.
- Where the list holds nothing, write no `datalist`.

### Autocomplete

- Take the markup, the typed attributes, and the states of [Combobox](#combobox), with the `name` on the text field and no hidden input.
- Accept a text that names no option.
- Refuse a request to the source on each `input` event.

### Checks

```html
<fieldset>
	<legend class="form-label fs-6">Notify me about</legend>
	<div class="form-check">
		<input
			class="form-check-input"
			type="checkbox"
			name="notify"
			id="notify-billing"
			value="billing"
		/>
		<label class="form-check-label" for="notify-billing">Billing</label>
	</div>
</fieldset>
```

**Looks.**

- Take `form-check-inline` when the options are short words and the row has space.
- Bootstrap ships no `form-check` color class. Take an accent or danger box as an authored rule over tokens, and only under [inspection.md](inspection.md) → When an authored rule is already earned.

**States.** `empty` and `full`. State a minimum or a maximum count in the help text and validate it on the group.

### Multiselect

```html
<label for="regions-filter" class="form-label">Filter regions</label>
<input
	type="search"
	class="form-control form-control-sm mb-2"
	id="regions-filter"
	autocomplete="off"
/>
<div class="border rounded overflow-auto p-2 mh-100" role="group" aria-label="Regions">
	<div class="form-check">
		<input class="form-check-input" type="checkbox" name="regions" id="region-emea" value="emea" />
		<label class="form-check-label" for="region-emea">EMEA</label>
	</div>
</div>
```

- Bound the height of the box from its layout, never from a `style` attribute: Bootstrap ships `mh-100` and no other maximum-height step.
- Refuse a `select` with `multiple` alone.

**Looks.**

- In a bar or a cell, put the group in a `dropdown-menu` under a `dropdown-toggle` button that states the chosen count and carries `data-bs-auto-close="outside"`. Leave the filter out under 8 options.
- With `type="text"`, draw the results as the listbox of [Combobox](#combobox) and each chosen value as a chip of [Tags](#tags). Refuse a text that names no option.

**States.** `empty` and `full`. Show the chosen count beside the list and give one action that clears it.

### Tags

```html
<label for="tag-entry" class="form-label">Tags</label>
<input
	class="form-control"
	type="text"
	id="tag-entry"
	autocomplete="off"
	aria-describedby="tag-entry-help"
/>
<div id="tag-entry-help" class="form-text">Press Enter to add a tag.</div>
<ul class="list-unstyled d-flex flex-wrap gap-2 mt-2">
	<li>
		<span class="d-inline-flex align-items-center gap-2 bg-secondary-subtle rounded-pill px-2 py-1">
			Priority
			<button type="button" class="btn-close" aria-label="Remove Priority"></button>
			<input type="hidden" name="tags" value="Priority" />
		</span>
	</li>
</ul>
```

- Commit a tag on Enter. Refuse a comma list in one field.
- Give each chip a `btn-close` with its own accessible name, in a span of utilities, so that the text inherits and the close control keeps its font size.
- Let the close icon follow the active mode. Measure the close button against the chip, and its hit area against the target floor in [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI.
- Take a retained `badge` through [color-modes.md](color-modes.md) → Badges and removable tags.
- Where order carries meaning, give each chip a move control as the path that needs no drag.

**States.** `empty` and `full`. Announce an added or removed tag in a `role="status"` region.

## The fixed state set

Draw every one of these states for every control that you place. A control adds `empty` and `full` when its value is a set, and `taken` when it lists options.

- **rest**: no pointer, no keyboard focus, the value that the field holds.
- **hover**: pointer over the control. The chrome moves, the value does not.
- **focus-visible**: keyboard focus with the ring that the theme ships. Never write `outline: none`.
- **disabled**: not editable and not submitted. Use the `disabled` attribute; the contrast bars exempt it.
- **locked**: not editable and still submitted. Use `readonly` on a control that honors it, and `disabled` plus a carrier that submits the value on one that does not.
- **invalid**: `is-invalid` on the control, a sibling `invalid-feedback` message, `aria-invalid="true"`, and the message wired to the control with `aria-describedby`.
- **busy**: waiting on work that the person cannot see. Mark the region `aria-busy="true"` and show a `spinner-border spinner-border-sm` in the chrome of the control. Leave the control operable unless its value depends on the work.
- **required**: state the requirement in the visible label and set `required` on the control. A decorative asterisk inherits the label color and carries `aria-hidden="true"`; keep the requirement in words, never in the mark or a danger tint alone.
- **with help**: a `form-text` under the control, wired with `aria-describedby` beside the error message, never in its place.
- **empty**: the set holds nothing. Say what an entry would be.
- **full**: the set is at its cap. State the cap and stop accepting; never drop an entry silently.
- **taken**: another record holds the option, and one record alone can hold it. Write `disabled` on that option and keep it in the list.

## Where Bootstrap ships no component

Before any row of the following table, work the ladder in [bootstrap-reference.md](bootstrap-reference.md) → When not to hand-roll, and settle the row as a build-or-buy decision before a markup decision. Build by hand only with the contract of the named pattern in hand, from [bootstrap-reference.md](bootstrap-reference.md) → Pattern contracts.

| Control                                                | Pattern that the build owes                      |
| ------------------------------------------------------ | ------------------------------------------------ |
| Editor                                                 | APG toolbar over a `role="textbox"` region       |
| Interval, as two thumbs on one track                   | APG slider, multi-thumb                          |
| Date, as a calendar grid                               | APG dialog plus a grid keyboard model            |
| Time, as segmented fields                              | APG spinbutton, for each segment                 |
| Radios, as a rating in one control                     | APG slider                                       |
| Combobox, Autocomplete                                 | APG combobox                                     |
| Multiselect over a fetched list, Tags with suggestions | APG combobox plus removable buttons              |
| File, as a dropzone                                    | The visible input as the path that needs no drag |
| A data grid or a tree                                  | APG grid, APG tree view                          |

Take skeletons from [signals.md](signals.md) → Placeholder: Bootstrap ships them.
