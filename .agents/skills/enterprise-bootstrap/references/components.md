# Bootstrap 5 Component Reference

> Part of the `enterprise-bootstrap` skill. Bootstrap **5.3.x** component
> markup + enterprise selection notes. Utility classes: [utilities.md](utilities.md).
> Theming, forms deep-dive, JS lifecycle, patterns: [bootstrap-reference.md](bootstrap-reference.md).

## Contents

- [Component list](#complete-component-list) — layout, content, form components
- Markup: [Accordion](#accordion) · [Breadcrumb](#breadcrumb) · [Buttons](#buttons) · [Button group](#button-group) · [Card](#card) · [Carousel](#carousel) · [Close button](#close-button) · [List group](#list-group) · [Navbar](#navbar) · [Navs & tabs](#navs--tabs) · [Pagination](#pagination) · [Scrollspy](#scrollspy) · [Tables](#tables)
- Collapse, dropdown, modal, offcanvas, popover, and tooltip: [overlays.md](overlays.md) → The catalog
- Alert, badge, placeholder, progress, spinner, and toast: [signals.md](signals.md) → The catalog
- [JavaScript initialization](#javascript-initialization) — which components need JS, which auto-init
- [Icons](#icons) — icon sourcing, status glyph marks
- [Enterprise notes](#enterprise-notes-components) — choosing components, forms, selection fills, navigation, theming

## Complete Component List

### Layout Components

- Containers: `.container`, `.container-fluid`, `.container-{breakpoint}`
- Grid: `.row`, `.col`, `.col-{1-12}`, `.col-{breakpoint}-{1-12}`
- CSS Grid (opt-in): `.grid`, `.g-col-{1-12}`

### Content Components

- Typography: `.h1`–`.h6`, `.display-1`–`.display-6`, `.lead`, `.small` (sizes, weights, and the `.small` `em` trap: [utilities.md](utilities.md) → Text)
- Lists and quotes: `.list-unstyled`, `.list-inline`, `.blockquote`, `.blockquote-footer` — icon bullets and promoted quotes per [utilities.md](utilities.md) → Composition habits
- Images: `.img-fluid`, `.img-thumbnail`, `.figure`
- Tables: `.table` plus its `.table-*` tone classes — see [Tables](#tables)
- Figures: `.figure`, `.figure-img`, `.figure-caption`

### Form Components

- Control: `.form-control`, `.form-control-lg/sm`, `.form-select`
- Check/Radio: `.form-check`, `.form-check-input`, `.form-check-label`
- Switch: `.form-switch`
- Range: `.form-range`
- Floating: `.form-floating`
- Input Group: `.input-group`, `.input-group-text`, `.has-validation`
- Validation: `.was-validated`, `.is-valid/invalid`, `.valid/invalid-feedback/tooltip`

Full form patterns and validation JS: [bootstrap-reference.md](bootstrap-reference.md) → Forms in production.

## Component Markup

Preserve the component's native foreground and state rules. For quiet custom surfaces, inherit text
and use adaptive fills; take exceptions from [color-modes.md](color-modes.md). Do not copy a solid
variant merely because it appears in this catalog.

### Accordion

```html
<div class="accordion" id="accordionExample">
	<div class="accordion-item">
		<h2 class="accordion-header">
			<button
				class="accordion-button"
				type="button"
				data-bs-toggle="collapse"
				data-bs-target="#collapseOne"
				aria-expanded="true"
				aria-controls="collapseOne"
			>
				Item #1
			</button>
		</h2>
		<div
			id="collapseOne"
			class="accordion-collapse collapse show"
			data-bs-parent="#accordionExample"
		>
			<div class="accordion-body">Body content</div>
		</div>
	</div>
	<div class="accordion-item">
		<h2 class="accordion-header">
			<button
				class="accordion-button collapsed"
				type="button"
				data-bs-toggle="collapse"
				data-bs-target="#collapseTwo"
				aria-expanded="false"
				aria-controls="collapseTwo"
			>
				Item #2
			</button>
		</h2>
		<div id="collapseTwo" class="accordion-collapse collapse" data-bs-parent="#accordionExample">
			<div class="accordion-body">Body content</div>
		</div>
	</div>
</div>
```

Modifier classes: `.accordion-flush` (edge-to-edge, no outer borders); omit `data-bs-parent` to allow multiple items open.

### Breadcrumb

```html
<nav style="--bs-breadcrumb-divider: '>';" aria-label="Breadcrumb">
	<ol class="breadcrumb">
		<li class="breadcrumb-item"><a href="#">Home</a></li>
		<li class="breadcrumb-item"><a href="#">Library</a></li>
		<li class="breadcrumb-item active" aria-current="page">Data</li>
	</ol>
</nav>
```

The current page is `aria-current="page"` and not a link. Use breadcrumbs only for genuinely hierarchical models — in flat or tabbed apps they are noise.

### Buttons

Solid variants own a fixed foreground/background pair and read the same in light and dark (primary and danger at 4.5:1, on the line). Outline variants paint a fixed label on the adaptive page surface: `btn-outline-secondary` is 4.7:1 on the light body and 3.3:1 on the dark one, `btn-outline-primary` 4.5 | 3.4. Lift the neutral once at the theme root — `.btn-outline-secondary { --bs-btn-color: var(--bs-emphasis-color); }` — and give an adaptive primary outline `--bs-btn-color`/`--bs-btn-border-color: var(--bs-link-color)`; `btn-link` adapts already. `btn-light`/`btn-dark` and `btn-outline-light`/`-dark` belong inside fixed fills of the opposite tone ([color-modes.md](color-modes.md) → Fixed and adaptive classes).

```html
<button type="button" class="btn btn-primary">Primary</button>
<button type="button" class="btn btn-secondary">Secondary</button>
<button type="button" class="btn btn-success">Success</button>
<button type="button" class="btn btn-danger">Danger</button>
<button type="button" class="btn btn-warning">Warning</button>
<button type="button" class="btn btn-info">Info</button>
<button type="button" class="btn btn-light">Light</button>
<button type="button" class="btn btn-dark">Dark</button>
<button type="button" class="btn btn-link">Link</button>

<button type="button" class="btn btn-outline-primary">Outline</button>
<button type="button" class="btn btn-outline-secondary">Outline Secondary</button>

<button type="button" class="btn btn-primary btn-lg">Large</button>
<button type="button" class="btn btn-primary btn-sm">Small</button>

<button type="button" class="btn btn-primary" disabled>Disabled</button>
<a class="btn btn-primary disabled" role="button" aria-disabled="true">Disabled Link</a>

<button type="button" class="btn btn-primary" data-bs-toggle="button">Toggle</button>
```

Icon-only buttons need `aria-label` and a target meeting the floor in [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI — `btn-sm` icon clusters in toolbars are the common violation; pad rather than shrink.

The shipped sizes scale padding faster than font — `btn-sm` 4/8 px at 14 px, `btn` 6/12 at 16 px, `btn-lg` 8/16 at 20 px — so a large button reads as larger, not zoomed. Use them as shipped; do not derive another size with `em` padding. Weight is `$font-weight-normal`; `fw-semibold` on a button is a deliberate emphasis choice, not a default.

Choose action rank, then a variant whose rest, hover, focus, active/checked, and disabled treatment works on its actual surface ([SKILL.md](../SKILL.md) → Hierarchy & actions). Do not override native button states with background or text utilities.

### Button Group

Keep joined groups on one line only while their labels and targets fit. For narrow filters or
review controls, use a select or independently spaced wrapping buttons; `flex-wrap` alone does
not make joined corners and shared borders into a coherent multiline group.

```html
<div class="btn-group" role="group" aria-label="Basic example">
	<button type="button" class="btn btn-primary">Left</button>
	<button type="button" class="btn btn-primary">Middle</button>
	<button type="button" class="btn btn-primary">Right</button>
</div>

<div class="btn-toolbar" role="toolbar" aria-label="Toolbar">
	<div class="btn-group me-2" role="group">...</div>
	<div class="btn-group me-2" role="group">...</div>
</div>

<div class="btn-group-vertical">
	<button type="button" class="btn btn-primary">Top</button>
	<button type="button" class="btn btn-primary">Middle</button>
	<button type="button" class="btn btn-primary">Bottom</button>
</div>
```

### Card

```html
<div class="card">
	<div class="card-header">Header</div>
	<img src="..." class="card-img-top" alt="..." />
	<div class="card-body">
		<h5 class="card-title">Title</h5>
		<h6 class="card-subtitle mb-2">Subtitle</h6>
		<p class="card-text">Text content.</p>
		<a href="#" class="card-link">Link</a>
		<a href="#" class="btn btn-primary">Button</a>
	</div>
	<ul class="list-group list-group-flush">
		<li class="list-group-item">Item</li>
	</ul>
	<div class="card-footer">Footer</div>
</div>

<div class="card bg-primary-subtle">Quiet tinted card</div>
<div class="card border-primary-subtle">Quiet bordered card</div>
<div class="card border-0 shadow-sm">
	Borderless raised card — page surface must differ from the card's
</div>
<div class="card border-0 border-top border-4 border-primary">
	Top accent — border-0 first, or border-4 widens every side
</div>
<div class="card-group">Card group</div>
<div class="row row-cols-1 row-cols-md-3 g-4">Card grid (with h-100 on cards)</div>
```

Use `card` only where a group earns containment; try spacing and a surface change first. Card headers and footers are a 3 % tint of the body color, so `border-0` on `card-header` often reads cleaner than the shipped rule. One accent per region ([utilities.md](utilities.md) → Borders).

### Carousel

```html
<div id="carouselExample" class="carousel slide" data-bs-ride="carousel">
	<div class="carousel-indicators">
		<button
			type="button"
			data-bs-target="#carouselExample"
			data-bs-slide-to="0"
			class="active"
			aria-current="true"
		></button>
		<button type="button" data-bs-target="#carouselExample" data-bs-slide-to="1"></button>
	</div>
	<div class="carousel-inner">
		<div class="carousel-item active">
			<img src="..." class="d-block w-100" alt="..." />
			<div class="carousel-caption d-none d-md-block">
				<h5>Caption</h5>
				<p>Description</p>
			</div>
		</div>
		<div class="carousel-item">
			<img src="..." class="d-block w-100" alt="..." />
		</div>
	</div>
	<button
		class="carousel-control-prev"
		type="button"
		data-bs-target="#carouselExample"
		data-bs-slide="prev"
	>
		<span class="carousel-control-prev-icon" aria-hidden="true"></span>
		<span class="visually-hidden">Previous</span>
	</button>
	<button
		class="carousel-control-next"
		type="button"
		data-bs-target="#carouselExample"
		data-bs-slide="next"
	>
		<span class="carousel-control-next-icon" aria-hidden="true"></span>
		<span class="visually-hidden">Next</span>
	</button>
</div>
```

`.carousel-dark` is deprecated — use `data-bs-theme="dark"` on the carousel instead. Auto-advancing carousels rarely belong in product UI.

### Close Button

```html
<button type="button" class="btn-close" aria-label="Close"></button>
<button type="button" class="btn-close" disabled aria-label="Close"></button>

<!-- On dark surfaces: .btn-close-white is DEPRECATED — scope the theme instead -->
<button type="button" class="btn-close" data-bs-theme="dark" aria-label="Close"></button>
```

### List Group

```html
<ul class="list-group">
	<li class="list-group-item">Item</li>
	<li class="list-group-item active" aria-current="true">Active</li>
	<li class="list-group-item disabled" aria-disabled="true">Disabled</li>
	<li class="list-group-item list-group-item-primary">Primary</li>
</ul>

<div class="list-group">
	<a href="#" class="list-group-item list-group-item-action active" aria-current="true">
		<div class="d-flex w-100 justify-content-between">
			<h5 class="mb-1">Heading</h5>
			<small>3 days ago</small>
		</div>
		<p class="mb-1">Content.</p>
		<small>Footer text.</small>
	</a>
</div>

<ul class="list-group list-group-horizontal">
	<li class="list-group-item">Horizontal</li>
</ul>
<ul class="list-group list-group-numbered">
	<li class="list-group-item">Numbered</li>
</ul>
<ul class="list-group list-group-flush">
	<li class="list-group-item">Flush (edge-to-edge)</li>
</ul>

<!-- Checkboxes / radios in a list group (core pattern — form-check inside items) -->
<ul class="list-group">
	<li class="list-group-item">
		<input class="form-check-input me-1" type="checkbox" id="lgCheck1" value="" />
		<label class="form-check-label" for="lgCheck1">First checkbox</label>
	</li>
	<li class="list-group-item">
		<input class="form-check-input me-1" type="radio" name="lgRadio" id="lgRadio1" value="" />
		<label class="form-check-label" for="lgRadio1">First radio</label>
	</li>
</ul>
```

(The `list-group-checkable` / `list-group-item-check` classes seen in Bootstrap's _examples gallery_ are custom CSS, not core — do not ship them without their styles.)

### Navbar

Stock 5.3 navbars are adaptive on `bg-body-tertiary`. `navbar-light` and `navbar-dark` are deprecated: a dark brand bar is `navbar bg-dark` with `data-bs-theme="dark"` plus `text-body` on the same element — the scope re-aligns the toggler icon, links, and form controls, which resolve their own color variables, while plain text inherits the outer mode's painted color — never `bg-dark` alone with inherited text. Match `navbar-expand-{bp}` to where the full destination set fits; the toggler must remain a named `navbar-toggler` with `aria-controls` and `aria-expanded`.

```html
<nav class="navbar navbar-expand-lg bg-body-tertiary">
	<div class="container-fluid">
		<a class="navbar-brand" href="#">Brand</a>
		<button
			class="navbar-toggler"
			type="button"
			data-bs-toggle="collapse"
			data-bs-target="#navbarNav"
			aria-controls="navbarNav"
			aria-expanded="false"
			aria-label="Toggle navigation"
		>
			<span class="navbar-toggler-icon"></span>
		</button>
		<div class="collapse navbar-collapse" id="navbarNav">
			<ul class="navbar-nav me-auto mb-2 mb-lg-0">
				<li class="nav-item">
					<a class="nav-link active" aria-current="page" href="#">Home</a>
				</li>
				<li class="nav-item"><a class="nav-link" href="#">Features</a></li>
				<li class="nav-item">
					<a class="nav-link disabled" aria-disabled="true">Disabled</a>
				</li>
			</ul>
			<form class="d-flex" role="search">
				<input class="form-control me-2" type="search" placeholder="Search" aria-label="Search" />
				<button class="btn btn-success" type="submit">Search</button>
			</form>
		</div>
	</div>
</nav>

<nav class="navbar bg-body-tertiary fixed-top">Fixed top</nav>
<nav class="navbar bg-body-tertiary sticky-top">Sticky top</nav>

<!-- Dark navbar: .navbar-dark is DEPRECATED — scope the theme instead -->
<nav class="navbar bg-body-tertiary" data-bs-theme="dark">
	<a class="navbar-brand" href="#">Dark-themed navbar</a>
</nav>
```

### Navs & Tabs

```html
<ul class="nav">
	<li class="nav-item"><a class="nav-link active" aria-current="page" href="#">Active</a></li>
	<li class="nav-item"><a class="nav-link" href="#">Link</a></li>
	<li class="nav-item"><a class="nav-link disabled" aria-disabled="true">Disabled</a></li>
</ul>

<ul class="nav nav-tabs">
	…
</ul>
<ul class="nav nav-pills">
	…
</ul>
<ul class="nav nav-underline">
	…
</ul>
<!-- 5.3: understated bottom-border style -->
<ul class="nav nav-pills nav-fill">
	…
</ul>
<ul class="nav nav-pills nav-justified">
	…
</ul>
<nav class="nav nav-tabs flex-column flex-sm-row">Responsive nav</nav>
```

Real switchable tab panels (JS-driven — buttons, not scroll anchors):

```html
<ul class="nav nav-tabs" id="myTab" role="tablist">
	<li class="nav-item" role="presentation">
		<button
			class="nav-link active"
			id="home-tab"
			data-bs-toggle="tab"
			data-bs-target="#home-pane"
			type="button"
			role="tab"
			aria-controls="home-pane"
			aria-selected="true"
		>
			Home
		</button>
	</li>
	<li class="nav-item" role="presentation">
		<button
			class="nav-link"
			id="profile-tab"
			data-bs-toggle="tab"
			data-bs-target="#profile-pane"
			type="button"
			role="tab"
			aria-controls="profile-pane"
			aria-selected="false"
		>
			Profile
		</button>
	</li>
</ul>
<div class="tab-content">
	<div
		class="tab-pane fade show active"
		id="home-pane"
		role="tabpanel"
		aria-labelledby="home-tab"
		tabindex="0"
	>
		Home content
	</div>
	<div
		class="tab-pane fade"
		id="profile-pane"
		role="tabpanel"
		aria-labelledby="profile-tab"
		tabindex="0"
	>
		Profile content
	</div>
</div>
```

### Pagination

On narrow screens, retain the current page and previous/next controls; reduce numbered links
before shrinking targets. Keep pagination outside the table scroller and preserve page state
when the presentation changes.

```html
<nav aria-label="Search results pages">
	<ul class="pagination">
		<li class="page-item"><a class="page-link" href="#">Previous</a></li>
		<li class="page-item"><a class="page-link" href="#">1</a></li>
		<li class="page-item active" aria-current="page"><a class="page-link" href="#">2</a></li>
		<li class="page-item"><a class="page-link" href="#">3</a></li>
		<li class="page-item"><a class="page-link" href="#">Next</a></li>
	</ul>
</nav>

<ul class="pagination pagination-lg">
	Large
</ul>
<ul class="pagination pagination-sm">
	Small
</ul>
<ul class="pagination justify-content-center">
	Centered
</ul>
```

### Scrollspy

```html
<nav id="navbar-example2" class="navbar bg-body-tertiary px-3 mb-3">
	<a class="navbar-brand" href="#">Navbar</a>
	<ul class="nav nav-pills">
		<li class="nav-item">
			<a class="nav-link" href="#scrollspyHeading1">First</a>
		</li>
		<li class="nav-item">
			<a class="nav-link" href="#scrollspyHeading2">Second</a>
		</li>
	</ul>
</nav>
<div
	data-bs-spy="scroll"
	data-bs-target="#navbar-example2"
	data-bs-root-margin="0px 0px -40%"
	data-bs-threshold="0.1"
	tabindex="0"
>
	<h4 id="scrollspyHeading1">First heading</h4>
	<p>Content...</p>
	<h4 id="scrollspyHeading2">Second heading</h4>
	<p>Content...</p>
</div>
```

Gotcha: the spied element must be a scroll container (height/overflow, or focusable through `tabindex="0"`), and heading IDs must match the nav `href`s exactly. Scrollspy highlights position in one long page — it is not a substitute for real tabs.

### Tables

`table-*` row variants are fixed pairs (`--bs-table-bg` tint with `--bs-table-color: #000`) and read as light rows inside a dark table; prefer a `bg-*-subtle` status mark in a cell. `table-responsive` is `overflow-x: auto` only — give the wrapper `role="region"`, an `aria-label`, and `tabindex="0"` so keyboard users can reach its far edge, and add `data-bs-popper-config='{"strategy":"fixed"}'` to any dropdown toggle inside it ([responsive-layout.md](responsive-layout.md) → Bootstrap's responsive surface).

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

Combine structural modifiers as needed; choose color variants separately:

```css
.table-sm                 /* half padding — dense screens */
.table-striped, .table-striped-columns
.table-hover              /* row highlight — scanning aid */
.table-bordered, .table-borderless
.table-active             /* highlight a row/cell */
.table-group-divider      /* thicker rule between <tbody> groups */
.caption-top              /* caption above the table */
.table-primary … .table-dark   /* tone classes, on table/tr/td */
.align-middle             /* vertical alignment, on table/tr/td */
```

- **Responsive:** wrap in `.table-responsive{-sm|-md|-lg|-xl|-xxl}` for horizontal scroll. Caveat: the wrapper clips overflowing content — dropdown menus inside a responsive table get cut off.
- **Color modes:** let the uncolored `.table` follow the page. Use `data-bs-theme="dark"` only for an intentional local mode, not as a permanent setting on a table that must follow the toggle.
- **Theming:** treat `.table-*` color variants as non-adaptive in stock 5.3; their CSS variables contain Sass-generated colors. The base table background uses the body background; the transparent default belongs to `--bs-table-accent-bg`. Inspect painted cells and their state overlays; see [color-modes.md](color-modes.md) → Tables and overlays.
- **Sticky headers are NOT built in.** Bootstrap ships no sticky-header feature; the pattern needs a few lines of custom CSS. That, plus selection columns, `aria-sort` sorting, bulk-action bars, and responsive strategies: [bootstrap-reference.md](bootstrap-reference.md) → Dense data tables.

## JavaScript Initialization

Data-attribute components (modal, collapse, dropdown, offcanvas, tab, alert dismiss) work from markup alone. **Tooltips and popovers do not** — they must be constructed; **toasts** stay hidden until shown:

```js
// Required for every tooltip/popover on the page
const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]')
const tooltipList = [...tooltipTriggerList].map((el) => new bootstrap.Tooltip(el))

const popoverTriggerList = document.querySelectorAll('[data-bs-toggle="popover"]')
const popoverList = [...popoverTriggerList].map((el) => new bootstrap.Popover(el))

// Programmatic control — prefer getOrCreateInstance over `new` when the
// element may already be initialized (for example, by a data attribute)
const myModal = bootstrap.Modal.getOrCreateInstance('#myModal')
myModal.show()

const myToast = bootstrap.Toast.getOrCreateInstance('#myToast')
myToast.show()
```

Constructors accept elements or CSS selector strings. Full lifecycle — `getInstance`, `dispose()` on unmount, event pairs (`show.bs.*` / `shown.bs.*`), async behavior, and why an SPA prefers a framework wrapper: [bootstrap-reference.md](bootstrap-reference.md) → JavaScript lifecycle.

## Icons

Bootstrap's core CSS ships **no icons**. The `.bi` SVGs in examples come from the companion [Bootstrap Icons](https://icons.getbootstrap.com/) library (`bootstrap-icons` package) — a separate install, used as inline SVG / SVG sprite (preferred) or icon font (`<i class="bi bi-check"></i>`). Decorative icons get `aria-hidden="true"`; meaningful icons get `role="img"` + `aria-label`. Pairs with the `.icon-link` helper ([utilities.md](utilities.md) → Helpers).

### Status glyph marks

For a textless status mark — a dot, tick, ring, or pulse — use a glyph rather than a badge ([signals.md](signals.md) → Badge). Apply the following composition rules to inline SVG and icon fonts:

```html
<span class="bi bi-circle-fill fs-6 lh-1" role="img" aria-label="Healthy"></span>
<span class="bi bi-circle fs-6 lh-1" role="img" aria-label="Not started"></span>
```

- **Inherit the owning foreground.** Keep ordinary glyphs on body or component text, including selected fills. Add `text-*-emphasis` only for a deliberate semantic tint on a known, measured surface; never apply it to every mark on a subtle fill. Measure meaningful marks against the bar in [SKILL.md](../SKILL.md) → Surfaces, color, contrast, in every declared theme and reached state. Take cascade exceptions from [color-modes.md](color-modes.md).
- **Filled and hollow say different things** — done vs pending, live vs idle — so pair glyphs that share one advance width (a filled/hollow pair from the same icon family). Mixed widths make a column of marks jitter row to row.
- **Size with `fs-*` _and_ `lh-1`.** A glyph inherits the row's line-height, so an `fs-*` bump without `lh-1` grows the line box and pushes the row taller than its neighbors.
- Give the mark an accessible name (`role="img"` + `aria-label`, or a `.visually-hidden` word next to an `aria-hidden` glyph) — a mark whose only meaning is its color and shape is color-only status.

## Enterprise notes (components)

### Choosing components

| Need                                           | Prefer                                                                     | Avoid                                          |
| ---------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------- |
| Primary page actions                           | `btn` / `btn-group` / `btn-toolbar`                                        | Random links styled as buttons inconsistently  |
| Full-width stacks (sidebars, empty-state CTAs) | `d-grid gap-2` + `btn`                                                     | Absolute positioning                           |
| Switching in-page views                        | `nav-tabs` / `nav-pills` / `nav-underline` + tab panes or equivalent state | Anchor links that only scroll a long page      |
| App sidebar navigation                         | Responsive `offcanvas-{bp}` + `nav`                                        | Hand-rolled drawer JS                          |
| Structured groups                              | `card` with `card-header` / `card-body` / `card-footer`                    | Ad-hoc bordered `div`s with mismatched padding |
| Ordered instructions / schemas                 | `list-group` / `list-group-numbered`                                       | Unstyled paragraphs pretending to be steps     |
| Long documentation in-product                  | `accordion`                                                                | One infinite tinted card stack                 |
| Dense data                                     | `table` + `table-responsive` (+ `table-sm` when appropriate)               | Non-semantic grids of text                     |
| Choosing a form value                          | `form-select` (or native input)                                            | A `dropdown` menu posing as an input           |
| Content over the page, or folded in it         | The surface that [overlays.md](overlays.md) → Resolve each surface returns | A surface picked without a row                 |
| A result, a state, or progress to tell         | The part that [signals.md](signals.md) → Resolve each message returns      | A part picked without a row                    |

### Forms

- Prefer visible labels or `.form-floating` — placeholder-only labels fail accessibility and disappear on input.
- Pair help and errors with `aria-describedby`; use `.invalid-feedback` with `.is-invalid` and mark the field `aria-invalid="true"`.
- Money/units: `.input-group` + `.input-group-text`; add `.has-validation` on groups with validation feedback.
- Keep submit enabled while fields are invalid and validate on submit. Mark the button busy while a submit is in flight — `spinner-border spinner-border-sm` inside it, `aria-busy="true"` on it — and refuse a second submit; take the full rule from [bootstrap-reference.md](bootstrap-reference.md) → Forms in production.

### Selection fills

Keep the component's selected foreground on ordinary labels and glyphs. Remove a competing
semantic tint before changing its active fill; handle an independently filled badge through
[color-modes.md](color-modes.md) → Alerts, buttons, and selection.

Verify that chosen and unchosen filters remain distinguishable in every declared theme. Do not assume
that a neutral outline always inverts meaning or that an accent hue repairs it. Preserve the
checked/pressed state and add a visible non-color cue when the fill alone is ambiguous.

Use `aria-current` for current navigation, `aria-selected` for tabs, and native checked state for
checkboxes/radios. Match the visual state to the applicable pattern; do not apply `aria-current`
to every selection widget.

### Navigation & overlays

- Active nav items need `aria-current="page"` (or `aria-selected="true"` for tabs).
- Take the labels, the focus, and the disposal of a modal or an offcanvas from [overlays.md](overlays.md) → The catalog.
- Icon-only controls always need an accessible name (`aria-label` or visually-hidden text) and a target meeting the floor in [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI.

### Theming

- Preserve native component colors and prefer adaptive quiet surfaces. Take ownership, solid exceptions, nested modes, and deprecated-class replacements from [color-modes.md](color-modes.md). Do not assume every component variable adapts.
- To restyle a component, override its `--bs-{component}-*` variables in your own scope instead of writing high-specificity rules — see [bootstrap-reference.md](bootstrap-reference.md) → Theming & design tokens.
