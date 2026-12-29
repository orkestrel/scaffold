# Patterns

## Write copy

- Word a button as a verb, `Save`, or as the part that it opens, `Filters`: `screen.md` § Write a button.
- Write a caption, a lead, or a help line as one short sentence of plain words. Leave it out where the part names itself.
- Refuse the name of an engine, a class, or a code in words that the reader sees.
- Write the noun beside each count, and the singular for one: `1 shipment`, `3 shipments`.
- End the label of a required field with `(required)`.
- On a page that failed, write what happened in the `h1`, the next step in one sentence, and one `btn btn-primary` that leads out. Put the error code last, with the copy button of `screen.md` § Build the frame.

## Report a result

Take the task of each message from `notices.md` § Resolve each notice. Refuse a part for a result, a state, or progress that no `task` names.

- For `Report a result beside its control` after a press, write an `output` in the row of the button: `screen.md` § Report without a jump. After a filter, a sort, or a bulk action, write one `role="status"` line in the region that changed.
- Where that line must stand out, write `rounded-2 small px-2 py-1` and `data-vn-tone="secondary"` from the start on an element around it, with a `status-dot` before the line in that element, as the fence of § Run a live board does. Write that line by `writeStatus(line, text, tone, busy)` of `@orkestrel/veneer/browser` alone, with the element in `line`: the call writes the words, `data-vn-tone`, and a spinner in the place of the dot while `busy` is `true`. Pass `success`, `info`, `warning`, or `danger` in `tone` while the line speaks and `secondary` at rest, by its line of `classes.md` § Modifiers.
- For `Show a button at work or unavailable`, write `aria-busy="true"` and a `spinner-border spinner-border-sm` in the button, and what runs in the `status` line of the button.
- For `Say that a place holds no record`, write in the place of the rows an `h2 class="h6"`, one sentence, and one button: `Clear` where no row matches. In a table of `VeneerTable`, write the part by `engines-content.md` § VeneerTable.
- For a button that copies a value, write no message: the button says the result, by `engines-platform.md` § VeneerCopier.
- For a change that the reader can take back, take § Confirm a destructive action. For a refused field, take § Save a form.

## Confirm a destructive action

- Take the part from `surfaces.md` § Resolve each surface: one press and a toast with `Undo`, two presses, a question in the place of the button, or a `modal`. Refuse a part that it did not return.
- On a `modal` that asks, write `role="alertdialog"` and `aria-describedby`, and put the focus on `Cancel`.
- Where a button stands beside the gated one, write `data-vn-confirm-kept` on the gated one: the armed word then moves no neighbor.
- Under `data-vn-confirm-kept`, write an `id` on the button, put its `status` line in an `output` whose `for` names that `id`, paint the line by § Report a result, and pass the sentence in `describe`: `describe: () => 'Press Discard again to drop your changes.'` Leave the armed look and its return to the engine, by `engines-components.md` § VeneerConfirm. Write the result of the action in the `click` of the button, which runs after the engine put the line back.
- Where the action can have nothing to lose, pass `when`: `when: () => model.dirty`.
- For a question, put the button and the question in the two `tab-pane` of one `tab-content level`. Write `role="alertdialog"` and `aria-labelledby` on the question, with the verb and `Cancel` as its buttons. Move `active` to it, focus `Cancel`, take Escape as `Cancel`, and return the focus to the button.
- Where the task asks that no slip runs an action and also that the reader can take it back, write both parts: two presses on the button by `engines-components.md` § VeneerConfirm, then, in its `click`, the `Undo` toast of `engines-components.md` § VeneerToaster, pushed with the `delay` that the task states, or else `5000`. Run the action at the press, or hold it until the toast leaves, by the rules of that card. Before a removal, read the index of the record. On `Undo`, put the record back at that index, in a grid by `model.rows.add(row)` then `model.rows.move(key, index)`, and focus it.
- After a removal, focus the next row, then the row before it, then the button that adds one.

## Save a form

| State    | Buttons                                         | Words                                                                                  |
| -------- | ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| Clean    | `Save` and `Discard` with `disabled`            | `No unsaved changes.`                                                                  |
| Changed  | Both on                                         | `3 unsaved changes.`                                                                   |
| Refused  | Both on; the focus in the first refused field   | A line under each refused field, and the `summary` over the first field                |
| Saving   | `Save` with `aria-busy="true"` and a spinner    | `Saving.`                                                                              |
| Saved    | As Clean, or as Changed after an edit meanwhile | `Saved 3 changes.`                                                                     |
| Failed   | Both on                                         | An `alert alert-danger` over the first field, with `Retry`                             |
| Conflict | Both on                                         | An `alert alert-warning` over the first field, with `Reload` that asks for two presses |

- Bind the form, save it, and end each submission by the rules of `engines-forms.md` § VeneerForm. Where the engine read the markup, take `model` from `createVeneerForm(form).document`.
- In `on: { render: () => {} }`, read Clean and Changed from `model.dirty`, and count the changes by `extractChanges(model.values, model.baseline).size` of `@orkestrel/form`.
- While a save runs, leave the fields open. Say `Saved` only after `model.accept(receipt)` returned `true`.
- Put `Save`, then `Discard`, then the `status` line after the last field, in a `card-footer` or a `modal-footer`. On a button outside the form, write `form="FORM_ID"` with the `id` of the form.
- Write `type="reset"` on `Discard`, and gate it by § Confirm a destructive action.
- Before you write `disabled` on a button that holds the focus, move the focus to the last edited field.
- Put the message of a field after its control and before its help line.
- Write `autocomplete` on each `input`, `select`, and `textarea` that takes text or a choice: the token of the reader's own data, such as `email`, or `off` on a search, a filter, and a value of the product.
- In a `modal` or an `offcanvas`, guard the draft by the rule of `engines-components.md` § VeneerConfirm, with `when: () => model.dirty`. Call `model.clear()` in the `click` of `Cancel`: the second press closes the dialog itself. After a save, call `hide()` only after `model.accept(receipt)` returned `true`.
- Before your own router leaves a form whose `model.dirty` reads `true`, ask: the engine guards the unload of the page alone.
- To keep a draft over a reload, write `JSON.stringify(model.values)` in `localStorage` on the form's `input` and `change`, and say `Draft saved.` in the `status` line. After the bind, call `model.fill(values)` with the stored object: `model.dirty` then reads `true`. Remove the draft after a save and on `Discard`.
- In a form without `VeneerForm`, write the stored values into the fields before you construct an engine on them.

## Edit rows in place

```html
<form class="card" aria-label="Rates">
	<div class="table-responsive position-relative max-svh-lg-50">
		<table class="table align-middle mb-0" data-vn-table aria-label="Rates">
			<thead class="text-nowrap">
				<tr>
					<th scope="col" class="w-100">Lane</th>
					<th scope="col" class="px-3">Rate (required)</th>
				</tr>
			</thead>
			<tbody></tbody>
		</table>
	</div>
	<template>
		<th scope="row" class="text-nowrap"></th>
		<td class="p-1">
			<input class="form-control form-control-flush" type="number" step="any" autocomplete="off" />
		</td>
	</template>
	<div class="card-footer d-flex align-items-center gap-2">
		<button type="submit" class="btn btn-primary">Save</button>
		<button type="reset" class="btn btn-body">Discard</button>
		<output
			class="d-flex align-items-center flex-grow-1 min-w-0 min-lh-2 small"
			aria-label="Save result"
		></output>
	</div>
</form>
```

```ts
import type { FormInterface, FormSubmission } from '@orkestrel/form'
import type { GridInterface } from '@orkestrel/table'
import { createVeneerForm, createVeneerTable } from '@orkestrel/veneer/browser'

export function bindRates(
	form: HTMLFormElement,
	model: FormInterface,
	grid: GridInterface,
	submit: (receipt: FormSubmission) => void,
): void {
	const table = form.querySelector('table')
	const cells = form.querySelector('template')
	if (table === null || cells === null) throw new Error('The form lacks a part')
	const names = model.schema.fields.map((field) => field.name)
	const feedback = new Map(names.map((name) => [name, document.createElement('div')]))
	createVeneerTable(table, grid, {
		binding: {
			row: (element, { lane }) => {
				if (element.cells.length > 0) return
				element.append(cells.content.cloneNode(true))
				const name = String(lane)
				const input = element.querySelector('input')
				element.querySelector('th')?.append(name)
				input?.setAttribute('name', name)
				input?.setAttribute('aria-label', `Rate, ${name}`)
				input?.after(feedback.get(name) ?? '')
			},
		},
	})
	createVeneerForm(form, {
		document: model,
		binding: { defer: true, feedback, on: { submit } },
	})
}
```

- Build `grid` from the saved rows, and `model` with one field for each cell that the reader edits. Name the field by the key of the row, and add the column where a row holds more fields: `R-12.rate`.
- Hold the pending cells in `model` and the saved ones in `grid`: an edit then outlasts a sort, a search, and a page.
- In `submit`, store the rows of the fields that `extractChanges(receipt.values, model.baseline)` names. Then call `grid.rows.update(rows)`, which takes one row or a list, and call `model.accept(receipt)` last.
- Where `grid.rows.update(rows)` returns `false` or throws, call `model.abort(receipt)`, and report the failure by § Report a result.
- Draw the controls of a row in the first call of `row` alone: the engine writes their values.
- Write `form-control-flush` beside `form-control` or `form-select`, and `min-w-max` on a select. Leave `data-vn-changed` to the engine, and count the changes in the `status` line.
- Put the search outside the form, and the pager inside it.
- To bring a refused cell back into view, pass `binding: { reveal: (name) => {} }`: empty the search, then call `grid.pagination.move(page)` with the page that `grid.pagination.locate(key)` returns.
- Where the list holds more than 512 such cells, edit in a form for each record: one model refuses more fields.

## Write a time

| The reader needs            | Write                                                                          |
| --------------------------- | ------------------------------------------------------------------------------ |
| The age                     | `Updated <time datetime="2027-01-11T10:00:00Z" data-vn-time>2027-01-11</time>` |
| The day                     | `<time datetime="2027-01-11">Jan 11, 2027</time>`                              |
| The moment                  | `<time datetime="2027-01-11T10:00:00Z">Jan 11, 2027, 10:00 UTC</time>`         |
| The length                  | `<time datetime="PT2H30M">2 h 30 min</time>`                                   |
| The time of day, as it runs | `<time data-vn-clock data-vn-clock-zone="Europe/Amsterdam">--:--</time>`       |

- Take the age for events of the last days, and the day for a deadline, a booking, and a record.
- Leave the words of an age as the engine writes them, in lower case, and write the sentence around the `time`.
- Write no `datetime` in a `data-vn-clock` host, and write its text by `engines-content.md` § VeneerClock: the engine replaces it. Leave `data-vn-clock-zone` out for the reader's own zone.
- Write every day of the product in one form, by one `Intl.DateTimeFormat`. Refuse `04/05/2027`.
- Name the zone beside a moment.

## Show a figure with its trend

```html
<div class="row row-cols-2 row-cols-xl-4 g-2">
	<div class="col">
		<div class="card h-100">
			<div class="card-body p-2 p-sm-3">
				<h3 class="h6 fw-normal text-body-secondary mb-0">Shipments</h3>
				<p class="fs-2 lh-sm fw-semibold font-tabular mb-1">128</p>
				<p class="lh-1 mb-0">
					<span
						class="badge bg-success-subtle text-success-emphasis d-inline-flex align-items-center gap-1"
					>
						<svg class="bi" width="1em" height="1em" fill="currentColor" aria-hidden="true">
							<use href="#arrow-up-right" />
						</svg>
						Up 4%
					</span>
				</p>
			</div>
		</div>
	</div>
</div>
```

| Change  | Icon               | Words         | Color                            |
| ------- | ------------------ | ------------- | -------------------------------- |
| It rose | `arrow-up-right`   | `Up 4%`       | `success` better, `danger` worse |
| It fell | `arrow-down-right` | `Down 12 pts` | `success` better, `danger` worse |
| It held | `dash`             | `No change`   | `secondary`                      |

- Write one `col` for each figure. Leave an odd last one at half the width.
- Carry the direction by the word and the icon, and the judgment by the color. Write `success` on a fall that is better: `Down 2` on exceptions.
- Refuse an empty badge: write `No change`.
- Keep the words of the badge in one line of a `col` at 320 px: `pts` for points.
- Where the figure has no earlier value, leave the badge out.
- Write the compared period one time, beside the heading of the set: `vs. yesterday`.

## Show formatted text

- Store formatted words as Markdown, and write `host.innerHTML = renderMarkdownHTML(parseMarkdown(text))` of `@orkestrel/markdown` in an element with `prose`: the call writes markup of the source as text.
- Where the column is wide, put `mw-measure` beside `prose`. Where an address can be long, put `text-break` beside it.
- Where the reader edits those words, load `renderMarkdownHTML(parseMarkdown(text))` through the `textarea` of `engines-forms.md` § VeneerEditor, and store `renderMarkdown(htmlToMarkdown(parseDocument(editor.value)))`, with `parseDocument` of `@orkestrel/html`: a task, the `start` of a list, and the language of a code block return as they left.

## Compose a screen

| Screen                   | Parts                                                                                                                                                                                                                                                                                                                                              | Rule                                                                                                                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Board of cards in stages | A `card` for each stage; `createVeneerDrag` on its list, with `drag-primary`; a `Move` `dropdown` on each item, with the commands of the engine; `modal` for the fields                                                                                                                                                                            | Stack the stages, `col-12 col-lg-4`, and give each list a `data-vn-hint` for the time it is empty                                                                                                             |
| Settings                 | One `card`; a section with a `border-bottom` for each group: its name in `col-lg-4`, its fields in `col-lg-8`; `createVeneerForm`; `card-footer`                                                                                                                                                                                                   | Save all the groups by one `card-footer`                                                                                                                                                                      |
| Records                  | A search and a filter with `Clear`; a strip in `border rounded-3 bg-body` with `data-table-page`, the count, and the bulk buttons; `createVeneerTable`; `createVeneerResizer`; `pagination`                                                                                                                                                        | Scroll the table alone sideways: `text-nowrap` on its cells, and show a line of `small text-body-secondary` over it, `Scroll sideways for more columns.`, while its `scrollWidth` passes its `clientWidth`    |
| Files                    | A `card` as the host of `createVeneerAttach`; `drop-zone` around the input; a `button` that opens the file, from `render`, in each row; `createVeneerSplitter` over the list and the details; `aria-current="true"` on the row of the open file                                                                                                    | Stack the list over the details by `screen.md` § Stack on a phone                                                                                                                                             |
| Workspace of documents   | A list with a search; one draft under `createVeneerForm`; a `modal` for a name; `createVeneerConfirm` on `Remove`                                                                                                                                                                                                                                  | Put the list before the draft, each at its own height                                                                                                                                                         |
| Dispatch                 | `offcanvas-lg offcanvas-start` with the views as `nav-pills`; the figures by § Show a figure with its trend; `createVeneerTable`; a `timeline` of events; `createVeneerConfirm` on `Resolve`; `createVeneerToaster` with `Undo`                                                                                                                    | Write the compared period one time, beside the heading, and rewrite the figures in place when the period changes                                                                                              |
| Mail                     | Folders in `offcanvas-lg offcanvas-start`; the list; the reader in `offcanvas-lg offcanvas-end`; a `modal` with `createVeneerTagger` for a message; `createVeneerToaster` with `Undo`                                                                                                                                                              | Keep the list in the page, open the reader over it, and return the focus to the message                                                                                                                       |
| Accounts                 | Stages as `nav-pills`; `createVeneerTable`; the record in `offcanvas offcanvas-end` with `nav-tabs`; a `modal` with `createVeneerForm` to edit                                                                                                                                                                                                     | Show the one table at every width by the rule of Records, and put the filters in `offcanvas-lg`                                                                                                               |
| Launch of a product      | `navbar navbar-expand-lg`; a claim beside a picture; `row-cols-fit` with `card-subgrid` for the plans; `carousel` with no `data-bs-ride`; `accordion`                                                                                                                                                                                              | Put the claim and one `btn btn-primary` before the picture, and close the menu after a press on a link in it                                                                                                  |
| Sign in                  | One `card` with `nav-tabs` and `tab-content level`; `createVeneerForm` on each form; `createVeneerPassword`; a `modal` over the page when a session ends                                                                                                                                                                                           | Hide the text of the panel beside the form, `d-none d-lg-block`, and stretch the main button by `d-grid`                                                                                                      |
| Article                  | `mw-measure` on the text; one `list-group` of its parts in `offcanvas-lg offcanvas-end` inside `sticky-lg-below`, under `createBootstrapScrollspy(article, { target: list, edges: true })`; a `d-lg-none` button that opens it, a list icon alone named `Contents`; a Popover for a note; `command="--copy"`; `command="--fullscreen"` on a figure | Create the drawer with `returnFocus: true`; on a press of a link in it, and on `hashchange`, call `hide()`; refuse `data-bs-dismiss` on a link, and a second list; scroll code and tables in their own region |

- Draw one element for a phone and a desktop. Refuse a second copy under `d-lg-none` or `d-md-none`.
- Write `btn btn-link p-0 fw-bold link-body-emphasis text-decoration-none` on a sort button, with `text-start`, or with `text-end` over a column of figures.
- Put a check box on `bg-body`, and refuse `bg-body-tertiary` under it.
- Over a table, put the search and one control in a `d-flex gap-2` bar, with `flex-grow-1 min-w-0` on the search. For two controls or more, write `d-flex flex-wrap gap-2` on the bar and `col-12 col-md` on the search: the controls wrap under it until `md`.
- Say in words what a filter did to a selection: `3 selected, 1 hidden by the filter`.
- Answer a refused sign-in with one sentence for both fields, empty the password, and focus it.

## Run a live board

```html
<div
	class="d-flex align-items-center gap-2 small rounded-2 px-2 py-1 mb-2"
	data-vn-tone="secondary"
	data-yard-status-line
>
	<span class="status-dot flex-shrink-0" aria-hidden="true"></span>
	<output
		class="min-lh-1 min-w-0 text-break"
		aria-label="Yard status"
		aria-live="polite"
		data-yard-status
	></output>
</div>
<ul class="list-group" data-yard-dock-list></ul>
<template data-yard-dock-taken>
	<li class="list-group-item d-flex align-items-start gap-2 py-2 px-3" data-yard-dock>
		<div class="d-flex flex-column gap-1 min-w-0 flex-grow-1">
			<div class="d-flex flex-wrap align-items-center column-gap-2 row-gap-1">
				<span
					class="status-dot status-dot-primary flex-shrink-0"
					aria-hidden="true"
					data-yard-dot
				></span>
				<strong class="text-nowrap" data-yard-dock-label></strong>
				<span class="badge text-bg-danger" hidden data-yard-late>Late</span>
			</div>
			<div
				class="d-flex flex-wrap align-items-center column-gap-3 row-gap-1 small text-body-secondary"
			>
				<span class="font-monospace text-body text-nowrap" data-yard-plate></span>
				<span class="text-break" data-yard-carrier></span>
				<span class="font-tabular text-nowrap" data-yard-countdown>
					<span data-vn-timer data-yard-timer><span data-vn-timer-text></span></span> left
				</span>
				<span class="font-tabular text-nowrap" data-yard-slot></span>
			</div>
		</div>
		<button type="button" class="btn btn-sm btn-body flex-shrink-0" data-yard-depart>
			Depart<span class="visually-hidden" data-yard-subject></span>
		</button>
	</li>
</template>
```

- Take the time of the place from `engines-content.md` § VeneerClock, each countdown from `engines-content.md` § VeneerTimer, the screen lock from `engines-platform.md` § VeneerWake, and the toast from `engines-components.md` § VeneerToaster.
- Lay the slots in `col-12 col-lg-7` and the queue in `col-12 col-lg-5` of one `row g-3`, each under an `h2` with `tabindex="-1"`.
- Clone one `li` of a `template` for each slot and for each item that waits. Write the subject of each button in its `visually-hidden` span: `Depart KLM-418`.
- For each taken slot, call `createVeneerTimer(host, { deadline, on: { end } })` on its `data-vn-timer` element, with a `Date` in `deadline`. Call `destroy()` on that timer before its row leaves.
- In `end`, take `hidden` off the `badge`, write `hidden` on the countdown, and write `status-dot-danger` on the dot in the place of `status-dot-primary`.
- Write every sentence of the board in the one status line, by `writeStatus` of § Report a result: the count that waits and the free slot in `secondary`, a refusal in `warning`, a late slot in `danger`. Name every late slot in one sentence: `Docks 1 and 2 are late.`
- Where no slot is free, write the refusal in the status line and leave the focus on the button. Refuse `disabled` on that button.
- Before a row with the focus leaves, call `returnFocus(button, undefined, { fallback })`, with the next button of its kind, then the first button of the other list, then the `h2` of the list in `fallback`.
- After a departure, call `push({ text })` on the toaster, and keep the slot and its item until `release.vn.toaster` names that toast.
- In `Undo`, put the item back in its slot and focus its button. Where another item took the slot, put the item first in the queue and say so in `warning`.
- In `tick` of the clock, write `offset` in words beside the time: `1 hour ahead of you`.
- Write the wake button and its status line in one `col-12 col-md-auto ms-md-auto` group of the bar.

## Create a record in steps

```html
<div
	id="shipment-papers-host"
	class="drop-zone rounded-3 p-3"
	data-vn-attach
	data-vn-intake="shipment-papers"
	data-vn-limit="5"
	data-vn-limit-size="10485760"
	data-vn-limit-count="5"
>
	<label for="shipment-papers" class="form-label fw-semibold mb-1">Papers</label>
	<div class="d-flex flex-wrap align-items-center gap-2 mb-2">
		<span class="small">Drop papers here, or</span>
		<button
			type="button"
			class="btn btn-sm btn-body"
			commandfor="shipment-papers-host"
			command="--browse"
		>
			Browse
		</button>
	</div>
	<input
		id="shipment-papers"
		class="d-none"
		type="file"
		name="papers"
		accept=".pdf,application/pdf,image/*"
		multiple
		tabindex="-1"
		aria-describedby="shipment-papers-help"
	/>
	<p id="shipment-papers-help" class="form-text mt-0 mb-2">
		PDF or image, up to 10 MB each, 5 files.
	</p>
	<p class="small text-body-secondary mb-0" data-shipment-papers-empty>No papers yet.</p>
	<ul class="list-group mt-2" data-vn-files aria-label="Papers" hidden></ul>
</div>
<output
	class="d-block small text-danger-emphasis mt-2"
	aria-label="Papers status"
	aria-live="polite"
></output>
```

- Take the steps from `engines-forms.md` § VeneerWizard, with `data-vn-form` on the same `form`. Take a long list from `engines-lists.md` § VeneerCombobox, suggestions of a server from `engines-lists.md` § VeneerAutocomplete, the files from `engines-forms.md` § VeneerAttach, and a range of days from `engines-components.md` § VeneerCalendar.
- Construct the engines of the fields first, then `createVeneerForm(form, { guarded: false, on: { submit } })`, then `createVeneerWizard(form, { refuse })`.
- End each step with one `d-grid d-md-flex justify-content-md-end gap-2 mt-3` row: `Back` as `btn btn-body`, then `Next` or the submit button as `btn btn-primary`.
- On `change.vn.attach`, write `hidden` on the empty line while the list holds a file, and on the list while it holds none.
- In `refuse` of the wizard, return the host of the files while a required paper is absent, and the host of the calendar while no closed range stands. Write the sentence in the `output` of that part only where `step` of the wizard is the step that `refuse` received.
- In `change` of the calendar, write the range as `START/END` in the hidden `input`, by the rules of the card. While `model.status` reads `editing`, write the same value by `model.fill(name, value)`, with `undefined` for no range.
- On `change.vn.wizard`, call `hide()` on each `VeneerCombobox` and each `VeneerAutocomplete`.
- Write the review as one `dl class="row gy-3 mb-0"`: a `dt class="col-12 col-md-4"` for each step, and a `dd class="col-12 col-md-8 d-flex align-items-start justify-content-between gap-2 mb-0"` with the values and an `Edit` button, named by `aria-label` as `Edit route`.
- In `submit`, return where a send runs or where `model.pending` is another submission. Write `disabled` on the submit button and on `Back`, and `Booking.` in the `output` of the row, until the answer.
- Where the send fails, call `model.abort(submission)`, show an `alert alert-danger` with `Retry` under the review, and focus `Retry`. In its `click`, hide the alert and call `form.requestSubmit()`.
- Where the server refuses a field of an earlier step, call `model.invalidate(name, sentence, submission)`, then `model.abort(submission)`, then `show(step)` of the wizard, and focus the refused part: in a calendar, its day with `tabindex="0"`.
- Show the receipt only after `model.accept(submission)` returned `true`. Take `hidden` off its `section`, call `returnFocus(form, undefined, { fallback: [heading] })` with `tabindex="-1"` on the `h2` of the receipt, then write `hidden` on the `form`.
- In the receipt, write the number in a `code` with the copy button of `engines-platform.md` § VeneerCopier, one sentence of what follows, and `Another`.
- In the `click` of `Another`, call `destroy()` on the `VeneerForm`, take `hidden` off the `form`, call `returnFocus(receipt, undefined, { fallback: [form] })` with `tabindex="-1"` on the `form`, write `hidden` on the receipt, call `form.reset()`, and call `createVeneerForm` again.
- In a `reset` listener of the `form`, empty each `output` of your own and the hidden `input`. Call no `clear()` and no `show()` there: each engine answers the reset.

## Offer a theme choice

```ts
import { createBootstrapButton } from '@orkestrel/veneer/browser'

export function choosePack(
	buttons: Iterable<HTMLButtonElement>,
	pack: string | undefined,
): boolean {
	const root = document.documentElement
	if (pack === undefined) root.removeAttribute('data-vn-theme')
	else root.setAttribute('data-vn-theme', pack)
	for (const button of buttons) createBootstrapButton(button).toggle(button.value === pack)
	try {
		if (pack === undefined) localStorage.removeItem('pack')
		else localStorage.setItem('pack', pack)
		return true
	} catch {
		return false
	}
}
```

- Offer the pack in a `btn-group` of its own, named `Theme`: `paint.md` § Pick a pack and a mode. Offer the mode by `engines-platform.md` § VeneerMode.
- Write one `button` for each pack that the page offers, with the pack as its `value` and `aria-pressed="false"`. Refuse `data-bs-toggle="button"` on it.
- In the `click` of a button, call `choosePack(buttons, button.value)`. Where `data-vn-theme` of `html` equals that `value`, call `choosePack(buttons, undefined)`.
- Refuse a write of `active` or `aria-pressed` of your own on these buttons: `toggle(on)` writes both.
- Store the pack and the mode under two keys, and remove the key of the pack with its attribute.
- Read each key in its own `try`, and set the pack in the script that starts the mode, before the page draws. Take a stored value only where it equals one that you offer.
- After the buttons stand, call `choosePack(buttons, pack)` one time with the pack in force.
- Where the browser refuses to store the choice, keep it on the page and say `This browser could not remember the choice.`
- Under `sm`, show each mode as an icon alone.

## Offer Go to

- Take `engines-lists.md` § VeneerPalette, with `data-vn-shortcut="k"`.
- Build its options from the list that draws the visible navigation. Refuse a place that Go to alone reaches.
- Open it from a search icon alone in the header, named `Go to`, at every width.
- Write the `data-vn-recent` group first, labeled `Recent`, and leave its options to the engine. Then write one group for each group of the navigation, in the same order. Label a group by `engines-lists.md` § VeneerListbox.
- Write each place as `a class="dropdown-item text-wrap ps-4"` with `role="option"`, its title alone, and no icon.
- Word the count by `describe`: `1 matching page`, `4 matching pages`, `No matching pages`.
- After a choice, focus the heading of the place, with `tabindex="-1"` on it. On a fresh load, move no focus.
- Where the page goes elsewhere while the palette is open, call `hide()` on the `modal` of the controller.
