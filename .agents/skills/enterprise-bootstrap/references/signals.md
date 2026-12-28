# Signals

Which part tells the reader this message, and how does a screen reader hear it, given the facts of the message? A message is one sentence, word, figure, or mark that says what an act did, what state a thing is in, or how far work has come. Refuse as a message the refusal of one field, which [inputs.md](inputs.md) → The fixed state set owns; a result that the reader can take back and a question before a loss, which [overlays.md](overlays.md) → Resolve each surface owns; a text that explains a control, which is `words` in that file; and a change that the pressed control says by its own state, as a checkbox, a switch, or a button with `aria-pressed` does.

## Resolve each message

Resolve every message before its markup. Never write a part that tells a result, a state, or progress without a row.

1. List the messages of the screen: one for each act that the reader can take, one for each state that a record, a region, or the page can be in, and one for each wait.
2. Split a message that says two things into one message for each, such as work that runs and the result at its end.
3. Read each fact from the task by the `from` cell of its row under [Axes](#axes). Leave out a fact that the task does not state.
4. Run the script with this file and one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from [SKILL.md](../SKILL.md).
5. When the script names an absent fact and a person can answer, ask one question that names every absent fact and its values. When nobody can answer, pass the value that the task supports best and list that fact in the report as assumed. Never pass a value without listing it. Run the script again.
6. When the script prints `signal`, take the section that follows its `recipe:` line: the heading of that word under [The catalog](#the-catalog), printed whole. Read the rules that stand under The catalog before its first heading one time for each screen. Write the markup of that section with the printed `announcement`, and copy each `assumed:` line into the report.
7. When the script refuses a fact or finds no row, correct the facts that the message names and run it again.

The following command resolves the result of a save whose button stays in view.

```sh
node .agents/skills/enterprise-bootstrap/scripts/resolve.ts .agents/skills/enterprise-bootstrap/references/signals.md --fact tells=result --fact about=one --fact owed=false
```

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults`; a fact that `Defaults` does not name stays absent.
- A row gives one `signal` and one `announcement`.

## Axes

| column       | part      | from                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tells        | condition | what the message says, read from the task and never from a component that the task names: result is what an act of the reader did, said at its end; state is a condition that lasts until something changes it, such as the stage of a record, a count, a measure, a fault of a service, or a list with no record; progress is work that runs while the reader waits for its end                    |
| about        | condition | what the message is about: one is one control or one record, and a result or a wait that a press began is about the pressed control while that control stays in view; region is a part of the page under a heading of its own, such as a list, a form, or a card; page is the whole page or the product, and a result whose control left the page with the act, as a deleted row or a closed dialog |
| owed         | condition | boolean: the message names an act that the reader must take before the work goes on, such as Retry, Reload, or Renew; false where the reader reads the message and goes on                                                                                                                                                                                                                          |
| known        | condition | boolean: a figure gives the message an end: for progress, a count or a size gives the share of the work that is done; for a state, the value stands in a range with a lowest and a highest value, such as a capacity; false where no figure gives it, and never from an estimate                                                                                                                    |
| vacant       | condition | boolean: the region or the page shows no content of its own while the message stands: no record is there, no record matches, or its first load has not ended                                                                                                                                                                                                                                        |
| late         | condition | boolean: the message appears, or its words change, after the page loaded; false where it stands in the page as the page loads and stays as it is                                                                                                                                                                                                                                                    |
| signal       | outcome   | the heading to open under The catalog                                                                                                                                                                                                                                                                                                                                                               |
| announcement | outcome   | how a screen reader hears the message: status is a live region that waits for a pause, `role="status"`; alert is a live region that interrupts the screen reader, `role="alert"`; silent is no live region                                                                                                                                                                                          |

## Defaults

| column | default |
| ------ | ------- |
| known  | false   |

## Messages

| id         | tells    | about          | owed  | known | vacant | late  | signal      | announcement | why                                                                                                  | state | today |
| ---------- | -------- | -------------- | ----- | ----- | ------ | ----- | ----------- | ------------ | ---------------------------------------------------------------------------------------------------- | ----- | ----- |
| signals-1  | result   |                | true  |       |        |       | alert       | alert        | A toast leaves by itself, so a result that owes an act stays in the page and interrupts.             | holds |       |
| signals-2  | result   | one \| region  | false |       |        |       | line        | status       | The control or the region that changed is in view, so one line there says the result.                | holds |       |
| signals-3  | result   | page           | false |       |        |       | toast       | status       | The place of the result left the page, so the result shows over the page and leaves by itself.       | holds |       |
| signals-4  | state    |                |       | true  |        |       | meter       | silent       | `meter` carries a value with its lowest and its highest bound.                                       | holds |       |
| signals-5  | state    | one            |       | false |        | false | badge       | silent       | A word or a count on the record says its state, and a part that stands at the load is read in order. | holds |       |
| signals-6  | state    | one            |       | false |        | true  | badge       | status       | A screen reader speaks a change after the load from a live region alone.                             | holds |       |
| signals-7  | state    | region \| page |       | false | true   |       | empty       | silent       | A place with no content says what belongs there and offers the action that fills it.                 | holds |       |
| signals-8  | state    | region \| page |       | false | false  | false | alert       | silent       | An alert holds a condition that lasts, and a part that stands at the load is read in order.          | holds |       |
| signals-9  | state    | region \| page | false | false | false  | true  | alert       | status       | A condition that arrives after the load is spoken, and it waits for a pause where no act is owed.    | holds |       |
| signals-10 | state    | region \| page | true  | false | false  | true  | alert       | alert        | A condition that arrives after the load and owes an act interrupts.                                  | holds |       |
| signals-11 | progress |                |       | true  |        |       | progress    | silent       | `role="progressbar"` carries the share that is done, and the end of the work is a result of its own. | holds |       |
| signals-12 | progress | one            |       | false |        |       | spinner     | status       | Work with no known end turns a spinner at its control or its record, and words say what runs.        | holds |       |
| signals-13 | progress | region \| page |       | false | true   |       | placeholder | status       | Placeholders hold the layout of content that has not arrived, and words say the wait.                | holds |       |
| signals-14 | progress | region \| page |       | false | false  |       | spinner     | status       | The content stays in view while the work runs, so a spinner with words stands beside it.             | holds |       |

## The catalog

Each heading gives the markup of one part and its **Looks** (ways to draw that one part).

- Tell each event one time, in one part. Refuse a second part for the same message, such as a spinner beside a placeholder or a toast beside a line.
- Write the `role` that the printed `announcement` names: `role="status"` for `status`, `role="alert"` for `alert`, and no live region for `silent`. Refuse a role that the styling of a part suggests.
- Keep each live region in the page before its words change. A region that arrives with its words can stay unspoken.
- Say each message in words. Carry a state by an icon, a color, and a word together, never by a color or a mark alone.
- Keep the verb of the control in the words of its result: the button `Publish` reports `Published.`
- Write a count with its noun, in the singular for 1: `1 rate saved.`, `3 rates saved.`
- Leave the focus where it is when a message arrives. Take the cases that move it from [bootstrap-reference.md](bootstrap-reference.md) → Focus management in SPAs.
- Measure the words and the marks of each part on its own fill, by [color-modes.md](color-modes.md) → Alerts, buttons, and selection.
- Take the data states that every surface owes from [bootstrap-reference.md](bootstrap-reference.md) → The data states.

### Line

```html
<div class="d-flex flex-wrap align-items-center gap-2">
	<button type="submit" class="btn btn-primary">Save the rates</button>
	<p class="small mb-0" role="status">3 rates saved.</p>
</div>
```

- Write the element with `role="status"` and no words in the first markup of the page, and change its words alone.
- Put the line in the row of the control that the reader pressed. For a region, put it first in the region that changed, such as `128 shipments match.` after a filter.
- Write one sentence that names its object. Name what the act left out: `2 are locked and stay open.`
- Replace the words at the next act of the reader.

**Looks.**

- Take `output` in the place of the `p`, with `for` that names the control: the element carries the role.
- Where the change itself is in view, as a row that moved, write `visually-hidden` on the line.

### Toast

```html
<div class="toast-container position-fixed bottom-0 end-0 p-3">
	<div class="toast" role="status" aria-live="polite" aria-atomic="true">
		<div class="d-flex align-items-center">
			<div class="toast-body">Shipment NL-4108 archived.</div>
			<button
				type="button"
				class="btn-close me-2 ms-auto"
				data-bs-dismiss="toast"
				aria-label="Close"
			></button>
		</div>
	</div>
</div>
```

- Write one `toast-container` for the page, in the first markup, and add each toast to it: the container stacks them.
- Show a toast by its instance, by [components.md](components.md) → JavaScript Initialization. A toast stays hidden until that call.
- Hold a result alone in a toast. Refuse in it a message that owes an act, a message that the reader must read, and a control other than its close button.
- For a result that the reader can take back, take [overlays.md](overlays.md) → Undo.
- Keep the toast clear of the focused element, by [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI.

**Looks.**

- For a source and a time, write a `toast-header` with a `strong class="me-auto"`, a `small`, and the close button, before the `toast-body`.
- For a tone, write `bg-KEY-subtle border-0` on the `toast`, where `KEY` is a theme color.
- Set the time on the screen with `data-bs-delay`, in milliseconds.

### Alert

```html
<div role="alert">
	<div class="alert alert-danger d-flex align-items-center gap-3 mb-0">
		<svg class="bi flex-shrink-0" role="img" aria-label="Failed:">...</svg>
		<div class="me-auto">The rates did not save. Your changes are still here.</div>
		<button type="button" class="btn btn-sm btn-outline-danger">Try again</button>
	</div>
</div>
```

- For `status` or `alert`, write a wrapper with that role in the first markup of the page, and put the `alert` in it when the message arrives. For `silent`, write the `alert` with no wrapper and no role.
- Put the alert where the work stopped: over the first field of a form that did not save, and in the region of a load that failed, with the heading and the toolbar of the region kept. For a message about the page, put it first in `main`, and show one such alert at a time.
- Write what failed, what stands, and the following step. Put the button that recovers in the alert.
- Pick the key by the message: `alert-danger` for a fault, `alert-warning` for a risk, `alert-success` for work that is done, and `alert-info` or `alert-secondary` for a condition.
- Keep the foreground, the fill, and the `alert-link` of the key. Refuse `text-reset` and a text color utility on an alert.
- After a submit that failed, move the focus by [bootstrap-reference.md](bootstrap-reference.md) → Focus management in SPAs.
- Refuse an alert for one refused field, and a blocking dialog for a message that asks nothing.

**Looks.**

- For a title, write an `alert-heading` first in the alert.
- For a message that owes no act, write `alert-dismissible fade show` and a `btn-close` with `data-bs-dismiss="alert"`.
- For a side accent, one for a region, write `alert alert-warning border-0 border-start border-4 border-warning`: `border-4` without `border-0` widens all four sides. Measure the edge on the dark fill by [utilities.md](utilities.md) → Borders.

### Badge

```html
<span class="badge bg-success-subtle text-reset">Paid</span>

<button type="button" class="btn btn-outline-secondary position-relative">
	Inbox
	<span
		class="position-absolute top-0 start-100 translate-middle badge rounded-pill text-bg-danger"
	>
		9<span class="visually-hidden"> unread messages</span>
	</span>
</button>
```

- For a state, write the word on a subtle fill with `text-reset`: `badge` alone paints white text. Take the pairs from [color-modes.md](color-modes.md) → Badges and removable tags.
- For a count on a control, write the noun of the count in `visually-hidden` text inside the badge.
- For `status`, write `role="status"` on the badge, or on a small wrapper that holds it, in the first markup of the page.
- Write a word or a figure in every badge. An empty `badge` draws nothing, because Bootstrap hides it.
- For a solid badge, write a `text-bg-KEY` pair and measure it in each declared theme: its foreground is fixed at build time.

**Looks.**

- Take `rounded-pill` for a count.
- Where a dense column has no room for the word, draw a glyph with an accessible name in the place of the badge, by [components.md](components.md) → Status glyph marks.
- For an unfilled badge, write `bg-transparent text-reset`.

### Meter

```html
<label class="form-label" for="dock-load">Dock 2 load</label>
<meter class="d-block w-100" id="dock-load" min="0" max="40" high="32" value="34">
	34 of 40 pallets
</meter>
<p class="small text-body-secondary mb-0">34 of 40 pallets. 2 over the safe load.</p>
```

- Write `min`, `max`, and `value`, and a `label` that names the measure.
- Write `low`, `high`, and `optimum` where a part of the range is worse than another: the browser picks the color from them.
- Write the value and its state in words beside the meter.
- Bootstrap gives `meter` no class: size it with `d-block w-100`, and leave its paint to the browser.
- Refuse `progress` for a measure, and `meter` for work that runs.

**Looks.**

- In a row of a table, put the meter under its figure in one cell.

### Empty

```html
<div class="text-center py-5">
	<h2 class="h6">No shipments yet</h2>
	<p class="text-body-secondary">A shipment that you book stands in this list.</p>
	<button type="button" class="btn btn-primary">Book a shipment</button>
</div>
```

- Put the part in the place of the content, inside the region, and keep the heading of the region.
- Where no record is there, name what belongs in the place, and offer the action that makes or imports the first record. Leave out a tab or a filter only where it has no record to act on.
- Where no record matches, keep the filters and the count in view, say that nothing matches, and offer `Clear filters`.
- Refuse an empty part for data that did not arrive: that is a fault, and a part that is absent is no zero.
- Set the heading rank by the outline of the page, and its size by `h6`.

**Looks.**

- Add a picture over the heading where it helps the action. Refuse a picture in the place of the action.
- In a table, write the part in one `td` with `colspan` over every column.

### Progress

```html
<div
	class="progress"
	role="progressbar"
	aria-label="Upload of the manifest"
	aria-valuenow="25"
	aria-valuemin="0"
	aria-valuemax="100"
>
	<div class="progress-bar" style="width: 25%">25%</div>
</div>
```

- Write `role="progressbar"`, the `aria-value*` attributes, and an accessible name on the outer `progress`, never on the `progress-bar`.
- Derive the painted `width` and `aria-valuenow` from one value in the host script. Record that script by name and purpose under [inspection.md](inspection.md) → Style escapes: its `width` on these elements is the one exempt inline declaration. Keep every other width in a utility or in the project stylesheet.
- Show a share that a count or a size gives, never a share that a script guesses.
- Report the end of the work as a result of its own.
- Where the work can stop, offer `Cancel` beside the bar.

**Looks.**

- Write the percent as text in the `progress-bar`, or leave the bar blank and write the count beside it.
- Take `bg-KEY` on the `progress-bar` for a tone, and `progress-bar-striped` with `progress-bar-animated` for a bar that moves.
- For several parts of one whole, wrap one `progress` for each part in `progress-stacked`, with `role`, the values, and the `width` on each `progress`.

### Spinner

```html
<div class="d-flex flex-wrap align-items-center gap-2">
	<button class="btn btn-primary" type="submit" aria-busy="true">
		<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
		Save the rates
	</button>
	<p class="small mb-0" role="status">Saving 3 rates.</p>
</div>

<div class="d-flex align-items-center gap-2" role="status">
	<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
	<span>Matching carriers.</span>
</div>
```

- At a control, put the spinner in the control, hold its label, and write `aria-busy="true"` on it. Take the rule of a submit that runs from [bootstrap-reference.md](bootstrap-reference.md) → Validation timing (the rules that matter).
- Say what runs in words, in the element with `role="status"`. Write `aria-hidden="true"` on the spinner itself.
- Show no spinner for a wait that ends before the reader can read it.
- For work that runs long, say that it goes on, and offer `Cancel` where the work can stop.
- Keep the layout of the region as it is while the spinner turns.

**Looks.**

- Take `spinner-border-sm` in a control and in a line of text, and `spinner-border` in a region.
- Take `spinner-grow` in the place of `spinner-border` for a pulse.
- Where the words stand in no place, write them in `visually-hidden` text inside a `spinner-border` that carries `role="status"`.

### Placeholder

```html
<div aria-busy="true">
	<p class="visually-hidden" role="status">Loading the shipments.</p>
	<p class="placeholder-glow" aria-hidden="true">
		<span class="placeholder col-6"></span>
		<span class="placeholder col-4"></span>
		<span class="placeholder col-8"></span>
	</p>
</div>
```

- Write `aria-hidden="true"` around the placeholders, `aria-busy="true"` on the region, and the wait in words in an element with `role="status"`.
- Draw the shape of the content that arrives: one placeholder row for each row in view, with the count and the widths of its columns.
- Size a placeholder with `col-N` or a width utility. Refuse a `style` attribute on it.
- Keep the heading and the toolbar of the region in place.
- Remove the placeholders when the content arrives, and when the load fails.

**Looks.**

- Take `placeholder-glow` or `placeholder-wave` on the parent for motion.
- Take `placeholder-lg`, `placeholder-sm`, or `placeholder-xs` for the height.
- For a button that has not arrived, write `btn btn-primary disabled placeholder col-4` with `aria-hidden="true"`.
