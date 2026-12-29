---
name: enterprise-veneer
description: >-
  Compose interfaces on `@orkestrel/veneer`, the Bootstrap contracts on Veneer's
  own sheets and engines. Use for any work that installs, boots, or composes
  Veneer: choosing between a native element, a Bootstrap component, a Veneer
  class, and a Veneer engine; writing an engine's host markup, options,
  commands, events, and teardown; forms, data tables, suggestion fields, command
  palettes, toast stacks, calendars, wizards, trees, splitters, floaters, two-thumb
  ranges, file intake, rich text editors, media players, clipboard copy, fullscreen, and color modes;
  windows of one height, fixed banners, theme packs, and contrast. The
  `enterprise-bootstrap` skill owns Bootstrap markup, layout, and design craft;
  load it beside this skill.
---

# Enterprise Veneer

## Load

| Task                                                                                                    | Read                                                                  |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Any screen                                                                                              | `references/screen.md`, whole                                         |
| Vue component or template that holds an engine                                                          | `references/vue.md`, whole                                            |
| Find the element, class, or engine of a task                                                            | `references/selection.md`, by a search for the task                   |
| Icon that a card, a fence, or the frame names                                                           | `references/symbols.md`, by a search for the name                     |
| Question that a person answers in a field                                                               | `references/fields.md`, whole                                         |
| Content that opens over the page, folds in it, or asks before an action                                 | `references/surfaces.md`, whole                                       |
| Message that tells a result, a state, or progress                                                       | `references/notices.md`, whole                                        |
| Set of records, of points, or of the names and values of one record                                     | `references/records.md`, whole                                        |
| Set of places that the reader moves between                                                             | `references/ways.md`, whole                                           |
| Bootstrap markup, layout, and design craft                                                              | `enterprise-bootstrap`                                                |
| Plugins, options, events, commands, errors, or teardown                                                 | `references/scope.md`                                                 |
| Form, wizard, password, file field, two-thumb range, or document editor                                 | `references/engines-forms.md`; `references/patterns.md` § Save a form |
| Suggestions, searched choice, chips, or command palette                                                 | `references/engines-lists.md`                                         |
| Table, column widths, panes, movable tools, popped-out window, log, time, clock, timer, sound, or video | `references/engines-content.md`                                       |
| Calendar, menu, toasts, tree, reorder, toolbar keys, tabs with no room, or two-press confirmation       | `references/engines-components.md`                                    |
| Copy, fullscreen, color mode, fixed banner, or wake lock                                                | `references/engines-platform.md`                                      |
| Look that Bootstrap lacks                                                                               | `references/classes.md`                                               |
| Window, scroll region, drawer, or bar at an edge                                                        | `references/layout.md`                                                |
| Theme pack, token, contrast, or mark                                                                    | `references/paint.md`                                                 |
| Words, results, loss, times, or a whole screen                                                          | `references/patterns.md`                                              |
| Report, where a browser runs                                                                            | `references/proof.md`, whole                                          |

- Resolve each path against the directory of this file.
- Read each file marked `whole` in full, and search `selection.md` and `symbols.md`. In every other reference file, open one section at a time, by the heading that the route or the `Open` cell names.
- Read `enterprise-bootstrap` at `node_modules/@orkestrel/scaffold/dist/host/agents/skills/enterprise-bootstrap/SKILL.md`, or at `.agents/skills/enterprise-bootstrap/SKILL.md`.
- If neither file exists, skip `BASE`/`SCRIPT` steps in `fields.md`, `surfaces.md`, `notices.md`, `records.md`, and `ways.md`; search `selection.md` by `Task`. In every other case, follow their `Never take a row` rule.
- In that fallback, write Bootstrap's own markup for any `Open` cell naming no `.md` file, and name the missing skill and rows in the report.

## Install

- Install `@orkestrel/veneer`, with `@orkestrel/form` for `VeneerForm`, `@orkestrel/table` for `VeneerTable`, and `@orkestrel/markdown` and `@orkestrel/html` for formatted text and for the `sanitize` option of `VeneerEditor`.
- Install `@orkestrel/scaffold` as a development dependency, for `enterprise-bootstrap` and for the form and table guides of this section.
- Where the application must run in a browser other than Chromium 153 or later, name it in the report.
- Where the application must serve a right-to-left language, name it in the report.
- For a field, a rule, or a column that a card leaves out, search `node_modules/@orkestrel/scaffold/dist/host/guides/form.md` or `node_modules/@orkestrel/scaffold/dist/host/guides/table.md` by its name.
- For code law, follow the workspace's `AGENTS.md` and lint rules.

## Selection ladder

Take the first rung that performs the task:

1. Take a native element or attribute.
2. Take a Bootstrap component or utility.
3. Take a class for looks or layouts that Bootstrap's sheet lacks.
4. Take an engine for state, keys, focus, or announcement that elements lack.
5. Follow § Report a gap.

## Ownership

Give each state one owner:

- Leave value, validation, and submission to the element.
- Leave a host's state, keys, focus, and announcement to its engine.
- Leave the values, checks, and saved baseline of a `VeneerForm` to its `@orkestrel/form` document.
- Leave the rows, sort, filter, selection, and pages of a `VeneerTable` to its `@orkestrel/table` grid.
- Hold data, routes, storage, and words in the application.

Refuse a copy of a state in your script.

## Styling law

- Paint with the classes of Bootstrap, of Veneer, and of the project's icon set alone.
- Set a `--bs-*` or `--vn-*` token on a scope that you name, by `references/paint.md` § Set a token. Refuse a color literal where a token serves.
- Refuse a `style` attribute, and the authored rung of `enterprise-bootstrap`: report a gap in its place.
- Refuse a class, a token, or an attribute of your own under a `vn` name.
- Hook script and tests to `data-*` attributes of your own, never to a class name.

## Process

1. List the tasks of the screen as verbs.
2. Copy the frame of `references/screen.md`, and give every screen of the application the same one.
3. For each question that a person answers in a field, take its task from `references/fields.md` § Resolve each field.
4. For each content that opens over the page, folds in it, or asks before an action, take its task from `references/surfaces.md` § Resolve each surface.
5. For each message that tells a result, a state, or progress, take its task from `references/notices.md` § Resolve each notice.
6. For each set of records, of points, or of the names and values of one record, take its task from `references/records.md` § Resolve each set.
7. For each set of places that the reader moves between, take its task from `references/ways.md` § Resolve each set of places.
8. For each task that no script resolved, find its row in `references/selection.md`, and open the section that the row names.
9. Copy the markup of the section, set only the options that the task needs, and hold the markup to `references/screen.md`.
10. Add the plugin of each engine to the one scope of the page.
11. Before the report, read `references/proof.md` where a browser runs. Where none runs, name the checks that you left out.

## Report a gap

- Name the task, the row that failed, and the missing name.
- Compose the nearest registry classes in the meantime, and name the place in the report.
