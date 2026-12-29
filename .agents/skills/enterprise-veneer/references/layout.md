# Layout

## Hold a window at one height

```html
<div class="border rounded-3 bg-body">
	<div class="row g-0 align-items-center border-bottom">
		<h2 class="col col-lg-4 h6 px-3 py-2 mb-0" id="open-title">Open</h2>
		<div class="col-auto col-lg-8 px-3 py-2">
			<button class="btn btn-primary" type="button">Add</button>
		</div>
	</div>
	<div class="row g-0 flex-lg-nowrap svh-lg-75">
		<section class="col-lg-4 d-flex flex-column" aria-labelledby="open-title">
			<div class="list-group list-group-flush overflow-y-lg-auto position-relative">
				<a class="list-group-item list-group-item-action" aria-current="true" href="/lanes/4471"
					>Rotterdam to Dresden</a
				>
				<a class="list-group-item list-group-item-action" href="/lanes/4472">Oslo to Bremen</a>
			</div>
		</section>
		<div class="col-lg-8 border-lg-start d-flex flex-column">
			<div
				class="offcanvas-lg offcanvas-end offcanvas-titled d-lg-flex flex-lg-column min-h-0"
				id="lane"
				tabindex="-1"
				aria-labelledby="lane-title"
				data-bs-return-focus="true"
			>
				<div class="offcanvas-header p-lg-3">
					<h2 class="offcanvas-title h5" id="lane-title">Rotterdam to Dresden</h2>
					<button
						class="btn-close"
						type="button"
						data-bs-dismiss="offcanvas"
						data-bs-target="#lane"
						aria-label="Close"
						title="Close"
					></button>
				</div>
				<div
					class="offcanvas-body d-block overflow-y-lg-auto position-relative px-lg-3"
					role="region"
					aria-labelledby="lane-title"
					tabindex="0"
				>
					<p>Leaves dock 4 at 06:10.</p>
				</div>
			</div>
		</div>
	</div>
</div>
```

- Put the window in the `main` of the frame: `screen.md` § Build the frame.
- On the `row` that holds the panes, write `flex-lg-nowrap svh-lg-75`, or another `svh-lg-N`. On each column, write `d-flex flex-column`. Refuse `vh-N`, and `h-N` beside `svh-lg-N`.
- Under `lg`, keep the list in the page and open the record over it: § Open a drawer under a breakpoint. Where the reader compares the two, stack them by `screen.md` § Stack on a phone.
- Move `aria-current="true"` to the row of the open record, and write no `active` on a row: `classes.md` § Composables.
- Put the words for an empty list inside the region that scrolls.
- When a region takes other content (a folder, a filter, a sort, a page, a tab, or a record), set its `scrollTop` to `0`. When the same record changes, leave it.

## Own one scroll region

| Region                             | Write                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| A pane of a window                 | `overflow-y-lg-auto` on the part of the pane that varies                                                            |
| A list or a text of one height     | `svh-lg-50 overflow-y-lg-auto`                                                                                      |
| A list or a text that can be short | `max-svh-lg-50 overflow-y-lg-auto`                                                                                  |
| A table on its own                 | `table-responsive position-relative svh-lg-50`                                                                      |
| A table in a pane                  | `table-responsive position-relative`, with no height; `caption-top` on a `table` whose caption is `visually-hidden` |
| A long `dropdown-menu`             | `max-svh-50 overflow-y-auto`                                                                                        |
| The host of `VeneerFollow`         | `overflow-auto svh-N`, at every width                                                                               |

- Under `lg`, let the page alone scroll up and down. Refuse `svh-N` and `overflow-y-auto` with no breakpoint on any other part of the page.
- Give each pane one region that scrolls up and down. Refuse a second one inside it.
- On a region that holds no control, write `role="region"`, a name, and `tabindex="0"`. On a region that holds `visually-hidden` words, write `position-relative`.

## Clear a fixed banner

```html
<header class="navbar fixed-top bg-body border-bottom" data-vn-sticky>
	<div class="container-fluid"><a class="navbar-brand" href="/">Northline</a></div>
</header>
<main class="sticky-offset container-fluid">
	<div class="row">
		<nav class="col-lg-3" aria-label="Depot">
			<div class="sticky-lg-below overflow-y-lg-auto pt-3">
				<a class="nav-link" href="#docks">Docks</a>
			</div>
		</nav>
		<section class="col-lg-9 pt-3"><h2 class="sticky-target" id="docks">Docks</h2></section>
	</div>
</main>
```

- Construct the engine by `engines-platform.md` § VeneerSticky.
- On the first part after the banner, write `sticky-offset`, one time. Refuse `m-N`, `mt-N`, and `my-N` beside it.
- On a part that sticks as the page scrolls, write `sticky-below` or `sticky-BREAKPOINT-below`. Put the space over its words in its own padding.
- On each part that a `#` link or a script goes to, write `sticky-target`. Call `scrollIntoView()` with no offset of your own.

## Place a bar at an edge

| Bar                                            | Write                                                                |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| At the top of the screen                       | `fixed-top bg-body border-bottom`: § Clear a fixed banner            |
| At the foot of the screen                      | `fixed-bottom bg-body border-top`                                    |
| At the top of a region that scrolls from `lg`  | `sticky-lg-top bg-body border-bottom`, the first child of the region |
| At the foot of a region that scrolls from `lg` | `sticky-lg-bottom bg-body border-top`, the last child of the region  |
| Over or under the region of a pane             | No class: a child of the `flex-column`, beside the region            |

- Before a `fixed-bottom` bar, write `pb-5 mb-5` on the content, and `pb-5` on the `body`.
- In the `content` of the `viewport` `meta`, write `viewport-fit=cover`.
- Refuse `sticky-bottom` for a bar of the screen, and an `env()` padding of your own on a bar.

## Align a bar to the grid

- Lay out a bar over panes as a `row g-0` with the column classes of the panes, and give each column the side padding of its pane, as the first `row` of § Hold a window at one height does.

## Hold panes at one height

- Where a switch between views that differ in height would move a part in sight, such as a button, a status line, the next card, or the edge of a centered card, write `tab-content level`, with each view a `tab-pane` child and `active` on the one that shows. In a window, and where no part in sight would move, as under the main tabs of a page, leave `level` off: it holds the height of the tallest view empty under a short one at every width.
- For messages that replace one another in one place, take the same classes with no tabs, and move `active` in your script.
- For the steps of a wizard, write `level` alone on the `div` that holds them: `engines-forms.md` § VeneerWizard.
- Refuse `d-none`, `hidden`, `inert`, and `aria-hidden` on a pane.

## Open a drawer under a breakpoint

| Panel                                   | Copy                                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| The sidebar of the application          | `#menu` and its opener: `screen.md` § Build the frame                                                            |
| Filters, or another column at the start | The same two parts under an `id` of their own, with no `sticky-lg-top svh-lg-100`, and with a word on the opener |
| A record that a press in a list opens   | `#lane` of § Hold a window at one height, with no opener                                                         |

- Write one breakpoint on the panel, on the opener, and on each class that serves one side of it. Refuse `offcanvas` beside `offcanvas-lg`.
- On a nested `nav` too, write `nav-body`.
- On a tab or a button in the panel whose press picks a view, write `data-bs-dismiss="offcanvas"`: the press closes the panel, though `data-bs-target` names a `tab-pane`.
- On a menu inside the panel, write `data-bs-display="static"` and `w-100`. Write no script that closes it: the menu closes with the panel.
- To show a panel from a press in a list, call `show(link)` on `createBootstrapOffcanvas(element)`, only while its `isFixed()` returns `true`.

## Turn a column of links into a row

```html
<div class="d-lg-flex">
	<nav class="col-lg-3" aria-label="Depot settings">
		<ul
			class="nav nav-pills nav-body flex-nowrap flex-lg-column text-nowrap overflow-x-auto position-relative gap-1 p-2"
		>
			<li class="nav-item">
				<a class="nav-link" aria-current="page" href="#profile">Profile</a>
			</li>
			<li class="nav-item"><a class="nav-link" href="#members">Members</a></li>
		</ul>
	</nav>
	<section class="flex-grow-1 min-w-0 border-lg-start p-3" aria-labelledby="profile">
		<h2 class="h5 mb-3" id="profile">Profile</h2>
	</section>
</div>
```

- Take this section or the drawer by `ways.md` § Resolve each set of places.
- After a press on a link, call `scrollIntoView({ block: 'nearest', inline: 'nearest' })` on it.

## Fold a sidebar to its icons

```html
<nav class="flex-shrink-0 border-end p-2" aria-label="Depot">
	<ul class="nav nav-pills nav-body flex-column gap-1" id="rail">
		<li class="nav-item">
			<button
				class="nav-link d-flex align-items-center gap-2"
				type="button"
				aria-expanded="true"
				aria-controls="rail"
			>
				<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
					<use href="#layout-sidebar" /></svg
				><span>Fold</span>
			</button>
		</li>
		<li class="nav-item">
			<a class="nav-link d-flex align-items-center gap-2" aria-current="page" href="/parcels"
				><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
					<use href="#box-seam" /></svg
				><span>Parcels</span></a
			>
		</li>
	</ul>
</nav>
```

- Draw the symbols `layout-sidebar` and `box-seam` by `screen.md` § Draw an icon.
- On a press, fold: put `visually-hidden` on each word, write `aria-expanded="false"`, change `Fold` to `Unfold`, and construct `createBootstrapTooltip(link, { title: NAME, placement: 'right' })` on each row, where `NAME` is the word of the row.
- On the next press, unfold: undo each step, and call `dispose()` on each tooltip.
- Refuse a rail that hides a link, and a second list of icons.
