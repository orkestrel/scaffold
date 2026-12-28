# Overlays

Which part shows this content over, or in place in, the page, given the facts of the content? A content is one name, text, set of actions, form, record, piece of media, or question that the page shows as one part. Refuse the result of an action and the state of a part as a content: those are status.

## Resolve each surface

Resolve every content before its markup. Never open a part over the page without a row.

1. Split a content of several kinds into one content for each kind, such as a record and the actions on it. Where the task asks that one slip runs no action and also that the same action can be taken back, resolve two questions, and write both parts: one with `loss=final` for the question, and one with `loss=undone` for the way back.
2. Read each fact from the task by the `from` cell of its row under [Axes](#axes). Leave out a fact that the task does not state.
3. Run the script with this file and one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from [SKILL.md](../SKILL.md).
4. When the script names an absent fact and a person can answer, ask one question that names every absent fact and its values. When nobody can answer, pass the value that the task supports best and list that fact in the report as assumed. Never pass a value without listing it. Run the script again.
5. When the script prints `surface`, take the section that follows its `recipe:` line: the heading of that word under [The catalog](#the-catalog), printed whole. Read the rules that stand under The catalog before its first heading one time for each screen. Write the markup of that section, and copy each `assumed:` line into the report.
6. When the script prints `refused` as the surface, write no surface and follow the printed `why`.
7. When the script refuses a fact or finds no row, correct the facts that the message names and run it again.

The following command resolves a form that renames one record, opened from a row of a list.

```sh
node .agents/skills/enterprise-bootstrap/scripts/resolve.ts .agents/skills/enterprise-bootstrap/references/overlays.md --fact content=form --fact asked=true --fact waits=true
```

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults`; a fact that `Defaults` does not name stays absent.
- A row whose `surface` is `refused` states no surface: the facts describe no content to show.

## Axes

| column   | part      | from                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| content  | condition | what the content is, read from the task and never from a component that the task names: name is the accessible name that a control already carries, shown again at the control; words is any other text, such as a hint, a help text, a definition, or terms; actions is a set of commands on one thing; form is one or more questions with a submit, a set of filters included; record is the fields of one record to read; media is a picture, a video, or a preview of a file; question is a sentence that asks the reader to confirm an action before it runs |
| asked    | condition | boolean: the content shows only after the reader presses a control for it; false where every reader must have it, or where it is the work of the page                                                                                                                                                                                                                                                                                                                                                                                                             |
| long     | condition | boolean: the content has more than one group of fields, more than one step, or text that passes one view at 320 CSS px                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| local    | condition | boolean: the content is about one control, one term, or one figure, and stands at it; false where it stands under a heading or a line of its own                                                                                                                                                                                                                                                                                                                                                                                                                  |
| beside   | condition | boolean: the reader reads or works the page while the content stays open, as with filters beside their list, a record beside its list, or a picture beside the fields that it fills                                                                                                                                                                                                                                                                                                                                                                               |
| waits    | condition | boolean: the content ends in an answer of its own, a submit or Cancel, and the page must hold still until that answer; false where the content is a part of the form or the text around it                                                                                                                                                                                                                                                                                                                                                                        |
| count    | condition | whole number of actions in the set                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| repeated | condition | boolean: the same set of actions stands on each row of a list or a table                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| loss     | condition | what the action loses: safe where it loses nothing; undone where the reader can take the action back; final where no press brings the loss back                                                                                                                                                                                                                                                                                                                                                                                                                   |
| surface  | outcome   | the heading to open under The catalog, or refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Defaults

| column   | default |
| -------- | ------- |
| long     | false   |
| local    | false   |
| beside   | false   |
| repeated | false   |

## Surfaces

| id          | content                          | asked | long  | local | beside | waits | count | repeated | loss   | surface   | why                                                                                                                         | state | today |
| ----------- | -------------------------------- | ----- | ----- | ----- | ------ | ----- | ----- | -------- | ------ | --------- | --------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| overlays-1  | name                             |       |       |       |        |       |       |          |        | tooltip   | The control carries its name, and the tip shows it again under a pointer or the focus.                                      | holds |       |
| overlays-2  | words \| form \| record \| media | false |       |       |        |       |       |          |        | inline    | Content that every reader must have stands in the page.                                                                     | holds |       |
| overlays-3  | words                            | true  | false | true  |        |       |       |          |        | popover   | A short text about one control opens at that control by a press, which a touch reader has.                                  | holds |       |
| overlays-4  | words                            | true  | false | false |        |       |       |          |        | collapse  | A short text under a heading of its own folds in place.                                                                     | holds |       |
| overlays-5  | words                            | true  | true  |       | true   |       |       |          |        | offcanvas | A long text that the reader follows while at work stands at an edge.                                                        | holds |       |
| overlays-6  | words                            | true  | true  |       | false  |       |       |          |        | page      | A long text takes a page of its own, with an address.                                                                       | holds |       |
| overlays-7  | form                             | true  |       |       | true   |       |       |          |        | offcanvas | The page stays in view beside the form.                                                                                     | holds |       |
| overlays-8  | form                             | true  | true  |       | false  |       |       |          |        | page      | A form of several groups or steps passes one view of an overlay.                                                            | holds |       |
| overlays-9  | form                             | true  | false |       | false  | true  |       |          |        | modal     | A short form with an answer of its own holds the page still until that answer.                                              | holds |       |
| overlays-10 | form                             | true  | false |       | false  | false |       |          |        | collapse  | A short part of the form around it folds in place.                                                                          | holds |       |
| overlays-11 | record                           | true  |       |       | true   |       |       |          |        | offcanvas | The list stays in view beside the record.                                                                                   | holds |       |
| overlays-12 | record                           | true  |       |       | false  |       |       |          |        | page      | A record takes a page of its own, with an address.                                                                          | holds |       |
| overlays-13 | media                            | true  |       |       | true   |       |       |          |        | offcanvas | The page stays in view beside the media.                                                                                    | holds |       |
| overlays-14 | media                            | true  |       |       | false  |       |       |          |        | modal     | Media that the reader opens large takes the whole view.                                                                     | holds |       |
| overlays-15 | actions                          |       |       |       |        |       | 1     |          |        | inline    | One action is one button.                                                                                                   | holds |       |
| overlays-16 | actions                          |       |       |       |        |       | 2..4  | false    |        | inline    | One row at 320 px holds 4 buttons with labels of 5 letters, and a longer row wraps (Chromium, Bootstrap 5.3.8, 2026-12-28). | holds |       |
| overlays-17 | actions                          |       |       |       |        |       | 2..4  | true     |        | dropdown  | A set of buttons on each row crowds the list, so each row gets one toggle.                                                  | holds |       |
| overlays-18 | actions                          |       |       |       |        |       | >= 5  |          |        | dropdown  | 5 buttons pass one row at 320 px (Chromium, Bootstrap 5.3.8, 2026-12-28).                                                   | holds |       |
| overlays-19 | actions                          |       |       |       |        |       | < 1   |          |        | refused   | A set of no actions is no content: write nothing.                                                                           | holds |       |
| overlays-20 | question                         |       |       |       |        |       |       |          | safe   | refused   | An action that loses nothing asks no question: run it at the press.                                                         | holds |       |
| overlays-21 | question                         |       |       |       |        |       |       |          | undone | undo      | A loss that the reader can take back takes an undo, not a question.                                                         | holds |       |
| overlays-22 | question                         |       |       |       |        |       |       |          | final  | modal     | A loss that no press brings back holds the page until the reader answers.                                                   | holds |       |

## The catalog

Each heading gives the markup of one surface and its **Looks** (ways to draw that one surface).

- Give each surface that opens a named opener, a close by Escape, and a return of the focus to its opener.
- Open one layer over the page at most. Refuse a modal over a modal, and resolve the content of a second layer as a `page`.
- Never hold content that a touch reader needs in a part that opens under a pointer alone.
- Take the width, the height, and the scroll owner of each surface from [responsive-layout.md](responsive-layout.md) → Handle navigation and overlays, and keep every action in reach at 320 CSS px and with enlarged text.
- Construct each tooltip and each popover by [components.md](components.md) → JavaScript Initialization. In an SPA, call `dispose()` on each instance when its host unmounts, by [bootstrap-reference.md](bootstrap-reference.md) → JavaScript lifecycle.
- For a dark surface, write `data-bs-theme="dark"` on it. Refuse `dropdown-menu-dark` and `btn-close-white`.

### Inline

```html
<div class="d-flex flex-wrap gap-2">
	<button type="button" class="btn btn-primary">Assign a driver</button>
	<button type="button" class="btn btn-outline-secondary">Print the label</button>
</div>
```

- Write no overlay. Write the content in the flow of the page, at the place where the reader needs it.
- Write words about a field as `form-text` that the field names in `aria-describedby`, by [inputs.md](inputs.md) → Text. Write words about a section as a paragraph under its heading.
- Write a form, a record, or media in a `section` or a `card` under a heading.
- Write one `button` for each action, with the rank that [patterns.md](patterns.md) gives it.

**Looks.**

- Take `btn-group` for actions of one kind, by [components.md](components.md) → Button Group.
- In a row that cannot wrap, where the labels pass the measure of [inputs.md](inputs.md) → Segmented, draw each button as an icon with an accessible name.

### Collapse

```html
<button
	class="btn btn-outline-secondary"
	type="button"
	data-bs-toggle="collapse"
	data-bs-target="#customs-fields"
	aria-expanded="false"
	aria-controls="customs-fields"
>
	Add customs details
</button>
<div class="collapse" id="customs-fields">
	<div class="card card-body">Customs fields</div>
</div>
```

- Write the opener as a `button` with `aria-expanded` and `aria-controls`. Add no other role or key handler: Enter and Space toggle it.
- Keep the opener in view and in place while the part is open.

**Looks.**

- Take `details` with `summary` where the fold holds text alone and no script reads its state.
- Take `accordion` for several folds of one set, by [lists.md](lists.md) → Accordion.
- For several parts under separate openers, write `multi-collapse` on each part and one `data-bs-target` for each opener.

### Tooltip

```html
<button
	type="button"
	class="btn btn-outline-secondary"
	aria-label="Print the label"
	data-bs-toggle="tooltip"
	data-bs-placement="top"
	data-bs-title="Print the label"
>
	<span class="bi bi-printer" aria-hidden="true"></span>
</button>
```

- Write the name on the control itself, in `aria-label` or in `visually-hidden` text. The tooltip repeats that name and adds nothing.
- Refuse in a tooltip a hint, an error of a field, a figure, or an action: resolve each as `words` or `actions`.
- Where the reader cannot tell the icon without its name, write the name as visible text in the button and write no tooltip.
- Attach a tooltip to an element that takes the focus. Around a disabled control, wrap a `span` with `tabindex="0"`.
- Refuse `data-bs-html="true"` over text that the application did not write.

**Looks.**

- Set the side with `data-bs-placement`: `top`, `right`, `bottom`, or `left`.

### Popover

```html
<button
	type="button"
	class="btn btn-sm btn-outline-secondary"
	data-bs-toggle="popover"
	data-bs-placement="top"
	data-bs-title="Chargeable weight"
	data-bs-content="The greater of the gross weight and the volume weight of the shipment."
>
	What is chargeable weight?
</button>
```

- Open a popover by a press on a `button`. Refuse `data-bs-trigger="hover"`.
- Hold text alone in a popover. Resolve a form or a set of actions as its own content.
- Around a disabled control, wrap a `span` with `tabindex="0"`.
- Refuse `data-bs-html="true"` over text that the application did not write.

**Looks.**

- Set the side with `data-bs-placement`. Write `data-bs-container="body"` where an ancestor clips the panel.

### Dropdown

```html
<div class="dropdown">
	<button
		class="btn btn-outline-secondary dropdown-toggle"
		type="button"
		data-bs-toggle="dropdown"
		aria-expanded="false"
	>
		Shipment actions
	</button>
	<ul class="dropdown-menu">
		<li><h6 class="dropdown-header">Documents</h6></li>
		<li><button class="dropdown-item" type="button">Print the label</button></li>
		<li><button class="dropdown-item" type="button">Download the invoice</button></li>
		<li><hr class="dropdown-divider" /></li>
		<li><button class="dropdown-item" type="button">Cancel the shipment</button></li>
	</ul>
</div>
```

- Hold commands and links alone in a menu. For a value of a form, resolve the question by [inputs.md](inputs.md).
- Keep the main action of the set as a `button` beside the toggle, and put the other actions in the menu.
- Name a toggle that shows an icon alone with `aria-label`.
- Put an action that loses something last, after a `dropdown-divider`.
- Keep `dropdown-item` on every choice. Mark the current item with `active` and `aria-current="true"`, and an unavailable item with `disabled` and `aria-disabled="true"`.
- Add no key handler: the arrows and Escape work from the markup.

**Looks.**

- Take `dropdown-menu-end` for a toggle at the end edge. For another direction, wrap the toggle in `btn-group` with `dropup`, `dropend`, or `dropstart`.
- Group a long menu with `dropdown-header` and `dropdown-divider`.
- Under a `fw-semibold` label in a `dropdown-item`, write a line of `small text-body-secondary` where an action needs one sentence.
- Write `dropdown-item-text` for a line that is no choice.

### Modal

```html
<dialog class="p-0 border-0 bg-transparent" role="alertdialog" aria-labelledby="confirmHeading">
	<div class="card shadow">
		<div class="card-header">
			<h2 id="confirmHeading" class="h5 mb-0">Delete invoice</h2>
		</div>
		<div class="card-body">
			<p class="card-text mb-0">This permanently deletes INV-1042.</p>
		</div>
		<div class="card-footer d-flex flex-wrap justify-content-end gap-2">
			<button type="button" class="btn btn-secondary">Keep</button>
			<button type="button" class="btn btn-danger">Delete invoice</button>
		</div>
	</div>
</dialog>
```

- Build the surface on the native `dialog`, opened with `showModal()`. Leave the element unpainted and write Bootstrap parts inside it.
- Write `role="alertdialog"` for a question, and `role="dialog"` for a form or media. Point `aria-labelledby` at the heading.
- Clear the state that opened the dialog in its `close` event, so that Escape and each button close by one path.
- Take the words of a question, its buttons, the place of the focus, and the type-to-confirm step from [bootstrap-reference.md](bootstrap-reference.md) → Destructive actions.
- Keep the width bounded, and declare a measured size for a native `dialog` in the stylesheet.
- Keep a dialog that a row opens outside each ancestor that clips overflow.
- Restyle `::backdrop` on the authored rung of [SKILL.md](../SKILL.md) alone.

**Looks.**

- Where the project drives its dialogs through the script of Bootstrap, take the following `modal`. It holds the focus, writes `role="dialog"` and `aria-modal="true"`, closes on Escape, and returns the focus to the opener.

```html
<div
	class="modal fade"
	id="rename-lane"
	tabindex="-1"
	aria-labelledby="rename-lane-title"
	aria-hidden="true"
>
	<div class="modal-dialog">
		<div class="modal-content">
			<div class="modal-header">
				<h1 class="modal-title fs-5" id="rename-lane-title">Rename the lane</h1>
				<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
			</div>
			<div class="modal-body">Fields of the form</div>
			<div class="modal-footer">
				<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
				<button type="button" class="btn btn-primary">Save the name</button>
			</div>
		</div>
	</div>
</div>
```

- On `modal-dialog`, take `modal-dialog-scrollable` for a body that scrolls, `modal-dialog-centered` to center it, and `modal-sm`, `modal-lg`, or `modal-xl` for the width.
- Take `modal-fullscreen-sm-down` on `modal-dialog` to fill a phone. Refuse it on a native `dialog`.
- For a question, write `data-bs-backdrop="static"` on the `modal`, so that a press outside does not answer.
- For media of a set, write a `carousel` in the body, by [components.md](components.md) → Carousel.

### Offcanvas

```html
<button
	class="btn btn-outline-secondary"
	type="button"
	data-bs-toggle="offcanvas"
	data-bs-target="#lane-filters"
	aria-controls="lane-filters"
>
	Filters
</button>

<div
	class="offcanvas offcanvas-end"
	tabindex="-1"
	id="lane-filters"
	aria-labelledby="lane-filters-title"
>
	<div class="offcanvas-header">
		<h2 class="offcanvas-title h5" id="lane-filters-title">Filters</h2>
		<button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
	</div>
	<div class="offcanvas-body">Fields of the filters</div>
</div>
```

- Set `aria-labelledby` on the panel: the script writes `role="dialog"`.
- Pick the edge with `offcanvas-start`, `offcanvas-end`, `offcanvas-top`, or `offcanvas-bottom`.
- Set the size through `--bs-offcanvas-width` or `--bs-offcanvas-height` on the panel.
- Leave no focus trap, scroll lock, or backdrop behind after the panel closes or the view grows wide.

**Looks.**

- Where the panel has room in the page from a breakpoint up, write `offcanvas-sm`, `offcanvas-md`, `offcanvas-lg`, `offcanvas-xl`, or `offcanvas-xxl` in the place of `offcanvas`: the panel stands in the page from that breakpoint up and opens as a drawer under it. Match the breakpoint of the opener to the panel, and write `data-bs-target` on each close button in it.
- Where the reader works the page while the panel is open, write `data-bs-scroll="true"` and `data-bs-backdrop="false"`.
- For the sidebar of an application, take [places.md](places.md) → Sidebar.

### Page

```html
<a class="btn btn-outline-secondary" href="/lanes/rotterdam-dresden">Open the lane</a>
```

- Write a link to a route of its own, and write no overlay.
- Give the page one `h1`, and a way back to the place that the reader left, by [places.md](places.md) → Breadcrumb.
- Keep the filters, the sort, and the scroll of the page that the reader left.
- For a form of several steps, take [bootstrap-reference.md](bootstrap-reference.md) → Wizards & multi-step forms.

### Undo

```html
<div class="toast" role="status" aria-live="polite" aria-atomic="true">
	<div class="d-flex align-items-center">
		<div class="toast-body">Invoice INV-1042 archived.</div>
		<button type="button" class="btn btn-sm btn-link ms-auto">Undo</button>
		<button
			type="button"
			class="btn-close mx-2"
			data-bs-dismiss="toast"
			aria-label="Close"
		></button>
	</div>
</div>
```

- Ask no question but one that step 1 of [Resolve each surface](#resolve-each-surface) splits off. Run the action at the press, and show one toast that names what changed, with an `Undo` button.
- On `Undo`, put the thing back in its place and return the focus to it.
- After a removal, move the focus to the following row, or else to the row before it.
- Take the toast container and its live region from [signals.md](signals.md) → Toast.
