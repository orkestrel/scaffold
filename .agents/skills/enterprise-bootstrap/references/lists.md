# Lists

Which part shows this set in the page, given the facts of the set? A set is the things of one sort that the page shows together: the records of a collection, the points of a text, or the names and values of one record. Refuse one record alone as a set: resolve it as a content by [overlays.md](overlays.md). Refuse the state of a set that is empty, that loads, or that failed as a set: resolve it as a message by [signals.md](signals.md).

## Resolve each set

Resolve every set before its markup. Never write a list, a table, or a row of cards without a row.

1. Take each set alone. Split a set that stands under several headings into one set for each heading, and split one record from the set of its names and values.
2. Read each fact from the task and the data by the `from` cell of its row under [Axes](#axes). Leave out a fact that neither states.
3. Run the script with this file and one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from [SKILL.md](../SKILL.md).
4. When the script names an absent fact and a person can answer, ask one question that names every absent fact and its values. When nobody can answer, pass the value that the data supports best and list that fact in the report as assumed. Never pass a value without listing it. Run the script again.
5. When the script prints `list`, take the section that follows its `recipe:` line: the heading of that word under [The catalog](#the-catalog), printed whole. Read the rules that stand under The catalog before its first heading one time for each screen. Write the markup of that section, and copy each `assumed:` line into the report.
6. When the script prints `refused` as the list, write no list and follow the printed `why`.
7. When the script refuses a fact or finds no row, correct the facts that the message names and run it again.

The following command resolves the shipments of one day, where the reader reads the state and the weight from shipment to shipment.

```sh
node .agents/skills/enterprise-bootstrap/scripts/resolve.ts .agents/skills/enterprise-bootstrap/references/lists.md --fact member=record --fact holds=values --fact compared=true
```

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state takes its value from `Defaults`; a fact that `Defaults` does not name stays absent.
- A row whose `list` is `refused` states no list: another matrix resolves the set.

## Axes

| column   | part      | from                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| member   | condition | what one member of the set is, read from the data and never from a component that the task names: pair is a name and its value, where the set is the fields of one record; point is a phrase or a sentence of the text around the set; record is one thing of a sort, such as a shipment, a file, a person, or an event; option is a value that the reader picks as the answer of a form; action is a command on one thing                                          |
| depth    | condition | whole number of levels of records under a record of the set: 0 where no record holds records of its own sort; 1 where a record holds records that hold none, as a folder holds files; 2 or more where those hold records in turn. A set under headings counts as 0                                                                                                                                                                                                  |
| holds    | condition | what the page shows of each record, the first of these that is true: fields where the reader writes values of the record in place, as the answer of a form or as an edit of saved records; picture where the record shows a picture that the reader looks at, larger than a mark beside a name; body where the record carries text of one sentence or more under its name; values where it shows short values alone, such as a name, a date, a state, and an amount |
| asked    | condition | boolean: the body of a record shows only after the reader presses that record; false where every reader must have every body                                                                                                                                                                                                                                                                                                                                        |
| compared | condition | boolean: the reader reads one value from record to record, such as an amount, a date, a state, or a size, to weigh the records or to find one by it; false where the reader reads one record at a time, by its name                                                                                                                                                                                                                                                 |
| list     | outcome   | the heading to open under The catalog, or refused                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Defaults

| column | default |
| ------ | ------- |
| depth  | 0       |

## Sets

| id       | member | depth | holds            | asked | compared | list        | why                                                                                        | state | today |
| -------- | ------ | ----- | ---------------- | ----- | -------- | ----------- | ------------------------------------------------------------------------------------------ | ----- | ----- |
| lists-1  | pair   |       |                  |       |          | description | A `dt` names the value in the `dd` after it.                                               | holds |       |
| lists-2  | point  |       |                  |       |          | items       | A `ul` or an `ol` keeps each point in the text around it.                                  | holds |       |
| lists-3  | record | >= 1  |                  |       |          | details     | A `details` in an `li` holds the `ul` of the records under its record, and folds it.       | holds |       |
| lists-4  | record | 0     | picture          |       |          | cards       | A `card` holds a picture over the name and the values of its record.                       | holds |       |
| lists-5  | record | 0     | body             | false |          | cards       | A `card-body` holds the text of one record, and every card stays open.                     | holds |       |
| lists-6  | record | 0     | body             | true  |          | accordion   | An `accordion` shows the name of each record, and opens one body at a press.               | holds |       |
| lists-7  | record | 0     | values \| fields |       | true     | table       | A `th` with `scope="col"` names one value for every record under it.                       | holds |       |
| lists-8  | record | 0     | values           |       | false    | group       | A `list-group-item` is one row for one record, with no column.                             | holds |       |
| lists-9  | record | 0     | fields           |       | false    | cards       | A `card` holds the fields of one record under their labels.                                | holds |       |
| lists-10 | option |       |                  |       |          | refused     | An option is the answer of a form: resolve the question by `inputs.md`, and write no list. | holds |       |
| lists-11 | action |       |                  |       |          | refused     | An action is a command: resolve the set of actions by `overlays.md`, and write no list.    | holds |       |

## The catalog

Each heading gives the markup of one list and its **Looks** (ways to draw that one list).

- Name each set: write a heading over it, or `aria-label` on its outer element.
- Write `ol` where the order of the members tells the reader something, and `ul` where it tells nothing.
- Show the same parts in the same order for each member of one set.
- Build the empty, the loading, the partial, and the failed state of each set by [bootstrap-reference.md](bootstrap-reference.md) → The data states.
- Where the set arrives by pages, write the pager that [places.md](places.md) → Resolve each set of places returns for `place=slice`.
- Take the colors of each part from [color-modes.md](color-modes.md) → Respect component ownership. Refuse a solid variant copied from a fence of this file.

### Description

```html
<dl class="row mb-0">
	<dt class="col-sm-4">Carrier</dt>
	<dd class="col-sm-8">Nordlys Freight</dd>
	<dt class="col-sm-4">Chargeable weight</dt>
	<dd class="col-sm-8">1,240 kg</dd>
	<dt class="col-sm-4">Customs form</dt>
	<dd class="col-sm-8">Not set</dd>
</dl>
```

- Write one `dt` for each name, and the `dd` of its value after it.
- Write words in a `dd` that has no value, such as `Not set`. Refuse an empty `dd`.
- Write the `dl` in the `section` or the `card` of its record, by [overlays.md](overlays.md) → Inline.

**Looks.**

- Write `row` on the `dl`, with `col-sm-4` on each `dt` and `col-sm-8` on each `dd`: each value stands beside its name from `sm` up, and under it on a phone.
- Leave those classes out where each value stands under its name at every width.

### Items

```html
<ul>
	<li>Each pallet is wrapped and labeled.</li>
	<li>The customs form is signed.</li>
</ul>
```

- Write one `li` for each point, in the text that the points belong to.
- For points under a point, write a `ul` in its `li`.

**Looks.**

- Take `list-unstyled` to drop the marks and the indent of the direct items.
- Take `list-inline` on the list and `list-inline-item` on each `li` to stand short points on one line.
- For a glyph in the place of each mark, take [utilities.md](utilities.md) → Composition habits.

### Group

```html
<ul class="list-group">
	<li class="list-group-item d-flex justify-content-between align-items-start gap-3">
		<div>
			<div class="fw-semibold">Rotterdam to Dresden</div>
			<div class="text-body-secondary">Leaves at 14:30</div>
		</div>
		<span class="badge text-bg-secondary rounded-pill">12 pallets</span>
	</li>
	<li class="list-group-item">Hamburg to Oslo</li>
</ul>

<div class="list-group">
	<a
		href="/lanes/rotterdam-dresden"
		class="list-group-item list-group-item-action active"
		aria-current="true"
	>
		Rotterdam to Dresden
	</a>
	<a href="/lanes/hamburg-oslo" class="list-group-item list-group-item-action">Hamburg to Oslo</a>
	<button type="button" class="list-group-item list-group-item-action" disabled>
		Lyon to Turin
	</button>
</div>
```

- Write `list-group` on a `ul` or an `ol`, and `list-group-item` on each `li`.
- Where the reader opens a record, write `list-group` on a `div`, and each record as an `a` or a `button` with `list-group-item list-group-item-action`.
- Mark the current record with `active` and `aria-current="true"`. Mark an unavailable `button` with `disabled`, and an unavailable `a` with `disabled` and `aria-disabled="true"`.
- Put the name of the record first. Stand one value at the end of the row with `d-flex justify-content-between`, and each further value on a line under the name.

**Looks.**

- Take `list-group-flush` for a list in a `card`: it drops the outer edges.
- Take `list-group-numbered` on an `ol` where the reader needs the number of each record.
- Take `list-group-horizontal`, or `list-group-horizontal-md` for a row from `md` up. Refuse `list-group-flush` beside them.
- Take `list-group-item-primary`, or the class of another theme color, for the role of one record, and write the role as a word in the row.
- For a checkbox or a radio in each row, write the following markup, and resolve the question by [inputs.md](inputs.md). Refuse `list-group-checkable` and `list-group-item-check`: no sheet of Bootstrap holds them.

```html
<ul class="list-group">
	<li class="list-group-item">
		<input class="form-check-input me-1" type="checkbox" id="load-wrapped" value="" />
		<label class="form-check-label" for="load-wrapped">The pallets are wrapped</label>
	</li>
	<li class="list-group-item">
		<input class="form-check-input me-1" type="checkbox" id="load-labeled" value="" />
		<label class="form-check-label" for="load-labeled">The pallets are labeled</label>
	</li>
</ul>
```

### Table

```html
<table class="table">
	<caption class="visually-hidden">
		Monthly invoices with status and totals
	</caption>
	<thead>
		<tr>
			<th scope="col">Invoice</th>
			<th scope="col">Status</th>
			<th scope="col" class="text-end">Amount</th>
		</tr>
	</thead>
	<tbody>
		<tr>
			<th scope="row">INV-1042</th>
			<td><span class="badge bg-success-subtle text-reset">Paid</span></td>
			<td class="text-end">$1,280.00</td>
		</tr>
	</tbody>
</table>
```

- Write a `caption` that names the set, a `th` with `scope="col"` over each column, and a `th` with `scope="row"` on the name of each record.
- Give a column to the name, to each value that the reader weighs from record to record, and to the controls of the row. Write each other value of the record under its name, in a `span` with `d-block small text-body-secondary fw-normal`.
- Write `align-middle` on a table whose rows hold a control, and each padding and alignment class of a `th` on every cell under it.
- Under the width that the columns need, take what the table does from [responsive-layout.md](responsive-layout.md) → Keep the task intact.
- To scroll the table sideways, wrap it in `table-responsive`, or in `table-responsive-md` to scroll under `md` alone. The class sets `overflow-x: auto` and nothing more: give the wrapper `position-relative`, `role="region"`, an `aria-label`, and `tabindex="0"`. Without `position-relative`, a `visually-hidden` label in a cell widens the page.
- The wrapper clips each menu that opens in it: add `data-bs-popper-config='{"strategy":"fixed"}'` to each dropdown toggle in it, by [responsive-layout.md](responsive-layout.md) → Bootstrap's responsive surface.
- Take the alignment of figures, the density, the sort, the selection, the actions of a row, and the pages from [bootstrap-reference.md](bootstrap-reference.md) → Dense data tables.
- Bootstrap ships no head that stays in view: take its markup from [bootstrap-reference.md](bootstrap-reference.md) → Dense data tables.
- For values that the reader writes, write one field in each cell, resolve it by [inputs.md](inputs.md) with `place=cell`, and name it with `aria-label` by its record and its column.
- Leave the uncolored `table` to follow the mode of the page. Write `data-bs-theme="dark"` on a table only for a mode of its own.
- Read a `table-primary` or another color class as a fixed pair: it sets `--bs-table-bg` to a tint and `--bs-table-color` to `#000`, and stands as a light row in a dark table. For the state of a record, write a `badge` with `bg-success-subtle` or the like in a cell.
- Check the painted cells and their state overlays by [color-modes.md](color-modes.md) → Tables and overlays.

**Looks.**

- Combine the following classes on the `table`, and pick a color class apart from them.

```css
.table-sm                 /* half padding, for a dense screen */
.table-striped, .table-striped-columns
.table-hover              /* a fill on the row under the pointer */
.table-bordered, .table-borderless
.table-active             /* a fill on one row or one cell */
.table-group-divider      /* a heavier rule over a tbody */
.caption-top              /* the caption over the table */
.align-middle             /* on the table, a tr, or a td */
```

- For records under several headings in one table, write one `tbody` for each heading, with `table-group-divider` on each `tbody` after the first.

### Cards

```html
<div class="row row-cols-1 row-cols-md-3 g-4">
	<div class="col">
		<div class="card h-100">
			<img src="/trailers/reefer.jpg" class="card-img-top" alt="A white reefer trailer at a dock" />
			<div class="card-body">
				<h3 class="card-title h5">Reefer trailer</h3>
				<p class="card-text">33 pallets, cooled to 2 °C.</p>
			</div>
		</div>
	</div>
	<div class="col">
		<div class="card h-100">
			<img
				src="/trailers/curtain.jpg"
				class="card-img-top"
				alt="A curtain trailer with one side open"
			/>
			<div class="card-body">
				<h3 class="card-title h5">Curtain trailer</h3>
				<p class="card-text">34 pallets, loaded from the side.</p>
			</div>
		</div>
	</div>
</div>
```

- Write one `col` for each record, and `card h-100` in it. Take the parts of one card from [components.md](components.md) → Card.
- Name each record in a heading of one rank, and fit that rank to the page.
- Write an `alt` that says what each picture shows.
- For records that the reader writes, write `row-cols-1` alone, and a `fieldset` with a `legend` in each card. Resolve each field by [inputs.md](inputs.md).
- For such records, write one `Add` button after the last card and one `Remove` button in each card. After `Add`, put the focus in the first field of the added card. After `Remove`, follow [overlays.md](overlays.md) → Undo.
- Where a set of no record is a valid answer, write one checkbox that says so, such as `None`. Read a set with no card and no such check as unanswered.

**Looks.**

- Set the count of columns at each width with `row-cols-1`, `row-cols-md-3`, and their like, and the space with `g-4`.
- Take `card-group` in the place of the `row` for cards that share their edges and one height.
- For a card that is one link, take `stretched-link` from [utilities.md](utilities.md) → Helpers.

### Accordion

```html
<div class="accordion" id="customs-help">
	<div class="accordion-item">
		<h2 class="accordion-header">
			<button
				class="accordion-button"
				type="button"
				data-bs-toggle="collapse"
				data-bs-target="#customs-forms"
				aria-expanded="true"
				aria-controls="customs-forms"
			>
				Which forms does a shipment to Norway need?
			</button>
		</h2>
		<div id="customs-forms" class="accordion-collapse collapse show" data-bs-parent="#customs-help">
			<div class="accordion-body">The invoice and the export form.</div>
		</div>
	</div>
	<div class="accordion-item">
		<h2 class="accordion-header">
			<button
				class="accordion-button collapsed"
				type="button"
				data-bs-toggle="collapse"
				data-bs-target="#customs-fees"
				aria-expanded="false"
				aria-controls="customs-fees"
			>
				Who pays the customs fees?
			</button>
		</h2>
		<div id="customs-fees" class="accordion-collapse collapse" data-bs-parent="#customs-help">
			<div class="accordion-body">The party that the terms of the shipment name.</div>
		</div>
	</div>
</div>
```

- Write the name of each record in an `accordion-button`, in a heading whose rank fits the page.
- On an open item, write `show` on its `accordion-collapse` and `aria-expanded="true"` on its button. On a closed one, write `collapsed` and `aria-expanded="false"` on its button.
- Write `data-bs-parent` on each `accordion-collapse` to keep one item open at a time. Leave it out to let several stand open.
- For one fold alone, take [overlays.md](overlays.md) → Collapse.

**Looks.**

- Take `accordion-flush` to drop the outer edges, for an accordion that fills its parent from edge to edge.
- Take a `details` for each record, with one `name` on the set, where each body holds text alone and no script reads its state.

### Details

```html
<ul class="list-unstyled">
	<li>
		<details open>
			<summary>Rotterdam</summary>
			<ul>
				<li>Dock 4</li>
				<li>
					<details>
						<summary>Dock 7</summary>
						<ul>
							<li>Bay A</li>
							<li>Bay B</li>
						</ul>
					</details>
				</li>
			</ul>
		</details>
	</li>
	<li>Hamburg</li>
</ul>
```

- Write each record that holds records as a `details` in its `li`: its name in the `summary`, and the records under it in a `ul` after the `summary`.
- Write a record that holds none as a plain `li`.
- For each further level, write a `details` in an `li` of that `ul`.
- Write `open` on a `details` whose records every reader must have.
- Add no role and no key handler: Enter and Space toggle a `summary`. Refuse `role="tree"` on this markup.
- Where the reader must move through the levels by the arrow keys, follow [bootstrap-reference.md](bootstrap-reference.md) → When Not to Hand-Roll.

**Looks.**

- Take `list-unstyled` on the outer `ul` to drop its marks.
- Write one `name` on the `details` of one level to keep one of them open at a time.
