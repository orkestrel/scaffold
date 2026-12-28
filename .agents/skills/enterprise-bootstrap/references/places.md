# Places

Which part takes the reader to these places, given the facts of the set of places? A set of places is the places of one sort that one part leads to: the views of one record, the pages of the product, the sections of one long page, the numbered pages of one set of records, the pages over this page, or the steps of one process. Refuse a part that tells where a process stands and leads nowhere as a way: resolve it as a message by [signals.md](signals.md).

## Resolve each set of places

Resolve every set of places before its markup. Never write a `nav`, a row of tabs, a pager, or a breadcrumb without a row.

1. Take each set alone. Split the pages of the product from the views of one page, and split the pages over a page from both.
2. Read each fact from the task and the routes by the `from` cell of its row under [Axes](#axes). Leave out a fact that neither states.
3. Run the script with this file and one `--fact NAME=VALUE` for each fact that you read. Take its flags and its exit codes from [SKILL.md](../SKILL.md).
4. When the script names an absent fact and a person can answer, ask one question that names every absent fact and its values. When nobody can answer, pass the value that the routes support best and list that fact in the report as assumed. Never pass a value without listing it. Run the script again.
5. When the script prints `way`, take the section that follows its `recipe:` line: the heading of that word under [The catalog](#the-catalog), printed whole. Read the rules that stand under The catalog before its first heading one time for each screen. Write the markup of that section, and copy each `assumed:` line into the report.
6. When the script prints `refused` as the way, write no way and follow the printed `why`.
7. When the script refuses a fact or finds no row, correct the facts that the message names and run it again.

The following command resolves the three parts of one lane, where a press changes the part and the URL stays.

```sh
node .agents/skills/enterprise-bootstrap/scripts/resolve.ts .agents/skills/enterprise-bootstrap/references/places.md --fact place=view --fact count=3 --fact address=false
```

## Reading

- Each row is one rule: all non-blank condition cells must match for the row to fire.
- Blank condition cells impose no restriction on that column.
- `holds` rows describe implemented behavior verified against `'ruled'` and `'today'`.
- `owed <unit>` rows record target behavior not yet delivered; `out` rows are retired.
- A fact that the task does not state stays absent: this file gives no default.
- A row whose `way` is `refused` states no way: the facts describe no place to lead to, or another matrix resolves the set.

## Axes

| column  | part      | from                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| place   | condition | what one place of the set is, read from the task and the routes and never from a component that the task names: view is one of the parts that show in turn under one heading, such as the parts of one record or of the settings; page is one of the main pages of the application or the site; section is one of the parts of one long page, all in the page at one time; slice is one of the numbered pages that hold one set of records; ancestor is one of the pages over this page, from the first page of the product to the parent of this page; step is one of the parts of one process that the reader passes in a set order, each after the one before it; record is one record of a set, which opens a page of its own; option is a choice that changes what a part shows, such as a filter, a sort, or a period; action is a command on one thing |
| count   | condition | whole number of places in the set. Count the views and the steps with the one in view, and the ancestors without this page. Leave it out for slices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| address | condition | boolean: each view has a URL of its own, which the reader can keep, send, and load again; false where a press changes the part in the page and the URL stays                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| way     | outcome   | the heading to open under The catalog, or refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## Defaults

| column | default |
| ------ | ------- |

## Ways

| id        | place           | count | address | way        | why                                                                                                                           | state | today |
| --------- | --------------- | ----- | ------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| places-1  | view \| step    | < 2   |         | refused    | One view or one step is the page itself: write no way.                                                                        | holds |       |
| places-2  | view            | >= 2  | false   | tabs       | A `tab-pane` holds each view, and a press on its tab shows it with no load.                                                   | holds |       |
| places-3  | view            | >= 2  | true    | nav        | Each view is a page of its own, and `aria-current="page"` marks the link of the one in view.                                  | holds |       |
| places-4  | step            | >= 2  |         | steps      | The reader passes the steps in order, so one step shows at a time, with `Back` and `Next`.                                    | holds |       |
| places-5  | page \| section | < 1   |         | refused    | A set of no place is no way: write nothing.                                                                                   | holds |       |
| places-6  | page \| section | 1     |         | link       | One place is one link.                                                                                                        | holds |       |
| places-7  | page            | 2..11 |         | navbar     | One row at 992 px holds 11 links with names of 7 letters beside a brand of 9 letters (Chromium, Bootstrap 5.3.8, 2026-12-28). | holds |       |
| places-8  | page            | >= 12 |         | sidebar    | 12 such links pass one row at 992 px, and a column holds any count (Chromium, Bootstrap 5.3.8, 2026-12-28).                   | holds |       |
| places-9  | section         | >= 2  |         | scrollspy  | Each link leads to the `id` of one section, and the spy marks the link of the section in view.                                | holds |       |
| places-10 | slice           |       |         | pagination | A `page-link` leads to one numbered page of the set.                                                                          | holds |       |
| places-11 | ancestor        | < 1   |         | refused    | A page with no page over it has no trail: write no breadcrumb.                                                                | holds |       |
| places-12 | ancestor        | >= 1  |         | breadcrumb | A `breadcrumb-item` names each page over this page, from the first to the parent.                                             | holds |       |
| places-13 | record          |       |         | refused    | A record that opens its page is a row of its set: resolve the set by `lists.md`, and write no way.                            | holds |       |
| places-14 | option          |       |         | refused    | A choice that changes what a part shows is the answer of a form: resolve the question by `inputs.md`, and write no way.       | holds |       |
| places-15 | action          |       |         | refused    | An action is a command: resolve the set of actions by `overlays.md`, and write no way.                                        | holds |       |

## The catalog

Each heading gives the markup of one way and its **Looks** (ways to draw that one way).

- Write an `a` with an `href` for a place that has a URL, and a `button` for a press that changes the page in place. Refuse `href="#"`.
- Name each `nav` with `aria-label`, or with `aria-labelledby` and the `id` of its title. Give each `nav` of one page a name of its own.
- Mark the place in view with `active`, and with `aria-current="page"` on a link or `aria-selected="true"` on a tab. Mark one place alone.
- Mark an unavailable link with `disabled` and `aria-disabled="true"`, and leave its `href` out.
- Keep one set of places at every width: take the thresholds and the drawer from [responsive-layout.md](responsive-layout.md) → Handle navigation and overlays.
- After a move in an SPA, place the focus by [bootstrap-reference.md](bootstrap-reference.md) → Focus management in SPAs.
- Hold each target to the floor of [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI.
- Take the colors of each part from [color-modes.md](color-modes.md) → Respect component ownership. Refuse a solid variant copied from a fence of this file.

### Tabs

```html
<ul class="nav nav-tabs" id="lane-tabs" role="tablist">
	<li class="nav-item" role="presentation">
		<button
			class="nav-link active"
			id="lane-loads-tab"
			data-bs-toggle="tab"
			data-bs-target="#lane-loads"
			type="button"
			role="tab"
			aria-controls="lane-loads"
			aria-selected="true"
		>
			Loads
		</button>
	</li>
	<li class="nav-item" role="presentation">
		<button
			class="nav-link"
			id="lane-customs-tab"
			data-bs-toggle="tab"
			data-bs-target="#lane-customs"
			type="button"
			role="tab"
			aria-controls="lane-customs"
			aria-selected="false"
		>
			Customs
		</button>
	</li>
</ul>
<div class="tab-content">
	<div
		class="tab-pane fade show active"
		id="lane-loads"
		role="tabpanel"
		aria-labelledby="lane-loads-tab"
		tabindex="0"
	>
		12 loads leave this week.
	</div>
	<div
		class="tab-pane fade"
		id="lane-customs"
		role="tabpanel"
		aria-labelledby="lane-customs-tab"
		tabindex="0"
	>
		The export form is signed.
	</div>
</div>
```

- Write `role="tablist"` on the list, `role="presentation"` on each `li`, and each tab as a `button` with `role="tab"`, `data-bs-toggle="tab"`, `data-bs-target`, and `aria-controls`.
- Write each view as a `tab-pane` with `role="tabpanel"`, `aria-labelledby`, and `tabindex="0"`, all in one `tab-content`.
- Write `active` and `aria-selected="true"` on one tab, and `show active` on its pane. Write `aria-selected="false"` on each other tab.
- Write the markup alone: the data attributes start the plugin, by [components.md](components.md) → JavaScript Initialization.
- Refuse a tab that is a link to another page: that set takes the heading Nav.
- Refuse tabs for views that the reader reads together: write those in the page, one under the other.

**Looks.**

- Take `nav-tabs`, `nav-pills` with `data-bs-toggle="pill"`, or `nav-underline` on the list. Write one of them.
- Take `nav-fill` for tabs that fill the row, and `nav-justified` for tabs of one width.
- For tabs that pass one row at 320 CSS px, write `flex-column` on the list, with `aria-orientation="vertical"`.
- Leave `fade` out for a pane that shows with no motion.

### Nav

```html
<nav aria-label="Lane">
	<ul class="nav nav-underline">
		<li class="nav-item">
			<a class="nav-link active" aria-current="page" href="/lanes/rotterdam-dresden">Overview</a>
		</li>
		<li class="nav-item">
			<a class="nav-link" href="/lanes/rotterdam-dresden/loads">Loads</a>
		</li>
		<li class="nav-item">
			<a class="nav-link disabled" aria-disabled="true">Customs</a>
		</li>
	</ul>
</nav>
```

- Write each place as an `a` with `nav-link` and the `href` of its page, in a `nav` with a name.
- Write `active` and `aria-current="page"` on the link of the page in view, in the markup of that page.
- Refuse `role="tablist"`, `role="tab"`, and `data-bs-toggle` on this markup: each link loads a page.

**Looks.**

- Take `nav-underline` or `nav-pills` on the list. Keep `nav-tabs` for the heading Tabs.
- Take `nav-fill` for links that fill the row, and `nav-justified` for links of one width.
- Take `flex-column` for a column of links beside their page, and `flex-column flex-sm-row` for a column under `sm` alone.

### Steps

```html
<ol class="list-group list-group-numbered list-group-horizontal-md" aria-label="Steps of a booking">
	<li class="list-group-item">Sender</li>
	<li class="list-group-item active" aria-current="step">Parcel</li>
	<li class="list-group-item">Review</li>
</ol>
<form aria-labelledby="booking-step">
	<h2 id="booking-step">Parcel, step 2 of 3</h2>
	<!-- The fields of this step. -->
	<button class="btn btn-outline-secondary" type="button">Back</button>
	<button class="btn btn-primary" type="submit">Next</button>
</form>
```

- Show one step at a time, and name it with its place and the count of the steps, such as `Parcel, step 2 of 3`.
- Write `Back` and `Next` after the fields of the step. Leave `Back` out on the first step, and name the last button by what it does, such as `Book the parcel`.
- Write `aria-current="step"` on the item of the step in view.
- Take the checks of a step, the saved answers, and the review step from [bootstrap-reference.md](bootstrap-reference.md) → Wizards & multi-step forms.
- Refuse tabs for steps: a tab lets the reader pass a step.

**Looks.**

- Take `list-group-numbered` on an `ol` for the names of the steps, with `list-group-horizontal-md` for a row from `md` up.
- Leave the list out where the heading of the step names its place and the count.

### Link

```html
<a href="/lanes">All lanes</a>
<a class="btn btn-outline-secondary" href="/depots/kiel">Open the depot</a>
```

- Write an `a` with the `href` of the place, and word it by the name of that place.
- In running text, write no class on the link.
- For a press that runs a command, write a `button`, and resolve it by [overlays.md](overlays.md).

**Looks.**

- Take `btn` with one class of [patterns.md](patterns.md) → Hierarchy and actions for a link that is the main way out of a region.
- Take `icon-link` for a glyph beside the words, and `stretched-link` for a card that is one link, from [utilities.md](utilities.md) → Helpers.
- Take the color and the underline of a link from [utilities.md](utilities.md) → Link.

### Navbar

```html
<nav class="navbar navbar-expand-lg bg-body-tertiary" aria-label="Main">
	<div class="container-fluid">
		<a class="navbar-brand" href="/">Northline</a>
		<button
			class="navbar-toggler"
			type="button"
			data-bs-toggle="collapse"
			data-bs-target="#main-links"
			aria-controls="main-links"
			aria-expanded="false"
			aria-label="Toggle navigation"
		>
			<span class="navbar-toggler-icon"></span>
		</button>
		<div class="collapse navbar-collapse" id="main-links">
			<ul class="navbar-nav me-auto mb-2 mb-lg-0">
				<li class="nav-item">
					<a class="nav-link active" aria-current="page" href="/parcels">Parcels</a>
				</li>
				<li class="nav-item"><a class="nav-link" href="/lanes">Lanes</a></li>
				<li class="nav-item">
					<a class="nav-link disabled" aria-disabled="true">Depots</a>
				</li>
			</ul>
			<form class="d-flex" role="search">
				<input class="form-control me-2" type="search" aria-label="Search parcels" />
				<button class="btn btn-outline-secondary" type="submit">Search</button>
			</form>
		</div>
	</div>
</nav>
```

- Write the brand, then a `navbar-toggler` with `aria-controls`, `aria-expanded`, and a name, then the links in a `collapse navbar-collapse`.
- Write the `navbar-expand-lg` class of the narrowest width at which every link stands in one row. Under it, the toggler opens the links.
- Leave `bg-body-tertiary` to follow the mode of the page.
- For a dark bar, write `bg-dark`, `data-bs-theme="dark"`, and `text-body` on the `navbar`. Refuse `navbar-light` and `navbar-dark`.

**Looks.**

- Take `sticky-top` for a bar that stays in view, or `fixed-top` with the space that [responsive-layout.md](responsive-layout.md) → Handle navigation and overlays reserves.
- Take `navbar-expand` with another breakpoint, or with none for a bar that never folds.
- Take `offcanvas` in the place of `collapse navbar-collapse` for links that open as a drawer, by [overlays.md](overlays.md) → Offcanvas.

### Sidebar

```html
<nav aria-labelledby="nav-freight">
	<p class="small text-body-secondary px-3 mb-1" id="nav-freight">Freight</p>
	<ul class="nav nav-pills flex-column gap-1">
		<li class="nav-item">
			<a class="nav-link active" aria-current="page" href="/parcels">Parcels</a>
		</li>
		<li class="nav-item"><a class="nav-link" href="/lanes">Lanes</a></li>
		<li class="nav-item"><a class="nav-link" href="/depots">Depots</a></li>
	</ul>
</nav>
```

- Write the links as one column, `nav flex-column`, in the panel of [bootstrap-reference.md](bootstrap-reference.md) → App shell. Under its breakpoint, that panel is a drawer.
- For links in groups, write one `nav` for each group, with its title.
- Write the same panel on every page of the product. Refuse a second list of the same links for a narrow width.

**Looks.**

- Take `nav-pills` for a fill on the link of the page in view, or `nav-underline` for a line under it.
- Put a count at the end of a link with `d-flex justify-content-between` and a `badge`, by [signals.md](signals.md) → Badge.

### Scrollspy

```html
<nav id="terms-contents" class="navbar bg-body-tertiary sticky-top px-3" aria-label="Contents">
	<ul class="nav nav-pills">
		<li class="nav-item"><a class="nav-link" href="#terms-liability">Liability</a></li>
		<li class="nav-item"><a class="nav-link" href="#terms-claims">Claims</a></li>
	</ul>
</nav>
<div
	data-bs-spy="scroll"
	data-bs-target="#terms-contents"
	data-bs-root-margin="0px 0px -40%"
	data-bs-threshold="0.1"
	tabindex="0"
>
	<h2 id="terms-liability">Liability</h2>
	<p>The carrier answers for a parcel from the dock to the door.</p>
	<h2 id="terms-claims">Claims</h2>
	<p>File a claim in 7 days.</p>
</div>
```

- Write one link for each section, with the `id` of its heading as the fragment of its `href`.
- Write `data-bs-spy="scroll"` and `data-bs-target` on the element that scrolls, with `tabindex="0"`. Give that element a height and `overflow-y: scroll`, or write the attributes on `body` where the page scrolls.
- Keep the links in view while the sections scroll.
- Refuse a spy over views: every section stands in the page at one time.

**Looks.**

- Take `nav nav-pills` for the links, in a `navbar` over the sections or as a column beside them.
- Take a `list-group` of `a` with `list-group-item list-group-item-action` for the links, by [lists.md](lists.md) → Group.
- For sections under a section, write a `nav` in the `nav` of its link.

### Pagination

```html
<nav aria-label="Pages of parcels">
	<ul class="pagination">
		<li class="page-item disabled"><a class="page-link">Previous</a></li>
		<li class="page-item active" aria-current="page">
			<a class="page-link" href="/parcels?page=1">1</a>
		</li>
		<li class="page-item"><a class="page-link" href="/parcels?page=2">2</a></li>
		<li class="page-item"><a class="page-link" href="/parcels?page=3">3</a></li>
		<li class="page-item"><a class="page-link" href="/parcels?page=2">Next</a></li>
	</ul>
</nav>
```

- Write a `nav` that names the set, and one `page-item` for `Previous`, for each numbered page, and for `Next`.
- On the first page, write `disabled` on the `page-item` of `Previous` and leave its `href` out. Do the same to `Next` on the last page.
- Where the numbered links pass one row, keep `Previous`, the page in view, and `Next`, and drop numbered links before any target shrinks.
- Write the pager after the list and outside each region that scrolls.
- Keep the page in view, the filters, and the sort when the list changes its form at another width.
- For a pager that changes the list in place, write each `page-link` as a `button`.

**Looks.**

- Take `pagination-lg` or `pagination-sm` for the size.
- Take `justify-content-center` or `justify-content-end` on the `ul` for the place of the pager.

### Breadcrumb

```html
<nav aria-label="Breadcrumb">
	<ol class="breadcrumb">
		<li class="breadcrumb-item"><a href="/">Northline</a></li>
		<li class="breadcrumb-item"><a href="/lanes">Lanes</a></li>
		<li class="breadcrumb-item active" aria-current="page">Rotterdam to Dresden</li>
	</ol>
</nav>
```

- Write one `breadcrumb-item` with a link for each page over this page, from the first page of the product to the parent.
- Write this page last, with `active` and `aria-current="page"`, and with no link.
- Type no divider in the text: the sheet draws it.

**Looks.**

- For another divider, set `--bs-breadcrumb-divider` on the `nav` in the stylesheet of the project, by the Extension rung of [SKILL.md](../SKILL.md) → Styling ladder.
