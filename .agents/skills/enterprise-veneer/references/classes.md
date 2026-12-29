# Classes

## Read a family

- Find a class by its `Take when` cell, and write every part of its `Pair with` cell.
- Replace an uppercase word in a name with one value. `KEY` is `primary`, `secondary`, `success`, `info`, `warning`, `danger`, `light`, or `dark`. `BREAKPOINT` is `sm`, `md`, `lg`, `xl`, or `xxl`. `SIDE` is `top`, `end`, `bottom`, or `start`.
- Replace `FAMILY` with `comment`, `keyword`, `string`, `escape`, `constant`, `function`, `type`, `tag`, `attribute`, `property`, `variable`, or `punctuation`.
- Take the `N` of a Veneer class from the `Token` cell of its row, and the `N` of a Bootstrap class from Bootstrap's scale.
- Where a look needs a change, set a token of § Tokens a class reads, by `paint.md` § Set a token.
- Where a fence follows a table, copy the part of the fence that holds the class, then replace its ids, names, and words.
- Where a row names an engine card, take the markup of the card in the place of a fence of your own.
- Say each state in words or in an `aria-*` attribute, and never by a class alone.

## Elements

| Element              | Take when                                               | Pair with                                                                                                                  | Refuse                                                                                     |
| -------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `details`, `summary` | Text folds under its heading; a list has two levels     | `fw-semibold` on the `summary`, `mt-2` on the text; one `name` on a set that opens one at a time                           | A marker or an arrow of your own; `role="tree"`: take `engines-components.md` § VeneerTree |
| `meter`              | A value stands in a known range, such as a capacity     | `min`, `max`, `low`, `high`, `value`; `optimum` inside the range that is good; a `label` that says the value and its state | `progress` for a capacity; a color class: the bounds pick the color                        |
| `progress`           | A task moves to a known end, or a share stands in a row | `max`, `value`, `aria-label`                                                                                               | Bootstrap's `progress` markup around it                                                    |

## Components

People, notes, and states:

| Class                                                            | Take when                                        | Pair with                                                                                                                                                                                           | Refuse                                                                                                                                                                          |
| ---------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `avatar`                                                         | A person or a company needs a small picture      | `img` with `alt`, or `span` with an initial, `role="img"`, and `aria-label`                                                                                                                         | `width` and `height` for the size: take `fs-N`                                                                                                                                  |
| `avatar-group`                                                   | Several people share one place                   | `role="group"`, `aria-label`; an `avatar avatar-ring` for each person                                                                                                                               | A negative margin on each picture                                                                                                                                               |
| `avatar-ring`                                                    | A round part lies over another                   | An `avatar` in a group; `bg-body rounded-circle` around a dot; on a surface of another color, `--bs-body-bg` set to that color and `--bs-body-bg-rgb` to its three numbers, such as `219, 234, 254` | A ring that marks a story: take `border`                                                                                                                                        |
| `callout`, `callout-KEY`                                         | A note stands in the text and asks for no action | `role="note"`; `aria-labelledby` that names its first line; `callout` beside `callout-KEY`, and `text-KEY-emphasis` on that line                                                                    | A result or a fault: `notices.md` § Resolve each notice                                                                                                                         |
| `prose`                                                          | A document brings elements with no class         | The element around them; `form-control` where a person edits; a bare `input` with `type="checkbox"` first in a task `li` or its first `p`                                                           | A class on each element                                                                                                                                                         |
| `status-dot`                                                     | A mark takes the color of the text around it     | `aria-hidden="true"` beside a word, or `role="img"` with `aria-label`                                                                                                                               | A dot as the one sign of a state                                                                                                                                                |
| `status-tooltip`                                                 | An engine says why it refused a move or a value  | No markup of yours: `engines-components.md` § VeneerDrag; `engines-lists.md` § VeneerTagger                                                                                                         | A write of the class; an `::after` rule of your own on the host of `VeneerDrag`, `VeneerTree`, or `VeneerTagger`, or on the `table` of a `thead`, `tbody`, or `tfoot` drag host |
| `keycap`                                                         | The text names keys to press together            | `kbd` that holds one `kbd` for each key, with `+` between them                                                                                                                                      | `code` for a key; a glyph with no name                                                                                                                                          |
| `syntax`, `syntax-FAMILY`                                        | Code shows its tokens in color                   | `code` in a `pre`; `syntax-FAMILY` on one `span` for each token                                                                                                                                     | A highlight theme of another package; `bg-body-secondary` under a marked line                                                                                                   |
| `syntax-field`                                                   | A `textarea` must show its code in color         | The markup of the fence; a script that paints the `code` at each `input`                                                                                                                            | `contenteditable`; a `textarea` that wraps                                                                                                                                      |
| `syntax-line`, `syntax-numbered`, `syntax-marked`                | Lines of code need numbers or a tint             | Its line feed inside each line; `syntax-numbered` on the `code`; `syntax-marked` on a line                                                                                                          | A number or a line feed outside the lines                                                                                                                                       |
| `syntax-inserted`, `syntax-deleted`                              | Lines of a diff came or went                     | `syntax-line px-3`; the `+` or the `-` in the line; `pre` with `bg-body-tertiary rounded py-3`                                                                                                      | A tint with no sign                                                                                                                                                             |
| `syntax-match`, `syntax-danger`, `syntax-warning`, `syntax-info` | A token is a hit, or carries a finding           | `syntax-match` on a hit; one of the three on a finding, and its words                                                                                                                               | An underline as the one sign of a finding                                                                                                                                       |

```html
<div class="avatar-group" role="group" aria-label="Drivers from Hamburg to Oslo">
	<span class="avatar avatar-ring bg-primary-subtle" role="img" aria-label="Kai Ito">K</span>
	<span class="avatar avatar-ring bg-secondary-subtle">
		<span aria-hidden="true">+3</span><span class="visually-hidden">3 more drivers</span>
	</span>
</div>

<div class="d-inline-flex position-relative">
	<span class="avatar bg-info-subtle" role="img" aria-label="Tomas Reyes">T</span>
	<span class="avatar-ring bg-body rounded-circle position-absolute bottom-0 end-0 d-flex">
		<span class="status-dot status-dot-success" aria-hidden="true"></span>
		<span class="visually-hidden">Online</span>
	</span>
</div>

<div class="form-control form-control-sm syntax-field overflow-auto p-0">
	<div class="position-relative min-w-max">
		<pre
			class="form-control form-control-sm font-monospace min-h-0 border-0 bg-transparent position-absolute top-0 start-0 h-100 mb-0 overflow-hidden"
			inert
		><code class="syntax"></code></pre>
		<textarea
			class="form-control form-control-sm font-monospace min-h-0 border-0 bg-transparent position-relative shadow-none field-sizing-content resize-none"
			aria-label="Label template"
			placeholder="Dock {{number}}"
			autocomplete="off"
			wrap="off"
		></textarea>
	</div>
</div>
```

Cards and grids:

| Class                                                            | Take when                                              | Pair with                                                                                          | Refuse                                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `row-cols-fit`                                                   | As many equal columns as fit must fill the row         | `row` with `g-N` and `col` children                                                                | `col-N` or `row-cols-N` in the same row                                                     |
| `pane`                                                           | The width of a part, not of the window, sets columns   | A parent of the `row` or the `bento`; in a `d-flex`, with a width class or `flex-grow-1`           | `pane` on the `row`, or on a `d-inline-block`                                               |
| `row-cols-pane-sm-2`, `row-cols-pane-md-3`, `row-cols-pane-lg-4` | The columns change with the width of the `pane`        | `row row-cols-1` with `g-N`, in a `pane`                                                           | `row-cols-lg-4` in a narrow part                                                            |
| `card-subgrid`                                                   | Headers, bodies, and footers of the cards must line up | `card`, the direct child of a `col` of a `row row-cols-fit`                                        | `card-img-top` or any fourth part                                                           |
| `list-group-subgrid`                                             | The rows of a list must line up from card to card      | `list-group list-group-flush`, the direct child of each `card-subgrid` in the row; 10 rows at most | `card-body` beside it; a row left out of one card: write it, with words for what is missing |
| `bento`                                                          | Tiles of unequal size make one block                   | A `pane` around it; `gap-N`                                                                        | Tiles of one size: take `row-cols-fit`                                                      |
| `bento-wide`, `bento-tall`                                       | A tile takes two columns, two rows, or both            | A direct child of a `bento`                                                                        | Sizes that leave a hole in 4 columns or in 2                                                |
| `gap-rule`                                                       | A line must stand in each gap of a grid                | `d-grid` or `d-flex` with `gap-N`; a `row` in an `overflow-hidden`                                 | A border on each item; for two items, take `vr`                                             |

```html
<div class="row row-cols-fit g-3">
	<div class="col">
		<article class="card card-subgrid">
			<div class="card-header">Box trailer</div>
			<ul class="list-group list-group-flush list-group-subgrid">
				<li class="list-group-item">33 pallets</li>
				<li class="list-group-item">No cooling</li>
			</ul>
			<div class="card-footer">€1.20 a kilometer</div>
		</article>
	</div>
</div>

<div class="pane">
	<div class="bento gap-3">
		<div class="card bento-wide bento-tall"><div class="card-body">Lanes</div></div>
		<div class="card bento-wide"><div class="card-body">Delays</div></div>
		<div class="card"><div class="card-body">Drivers</div></div>
		<div class="card"><div class="card-body">Docks</div></div>
	</div>
</div>
```

Orders, trees, and dates:

| Class                                         | Take when                                        | Pair with                                                                                                                                                                                                                            | Refuse                                             |
| --------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `steps`                                       | A process has an order and one step in progress  | `ol` with the classes of the fence; `aria-current="step"`; `aria-invalid="true"` on a fault                                                                                                                                          | A form in steps: `engines-forms.md` § VeneerWizard |
| `timeline`                                    | Events follow each other in time                 | `ol` with `list-group`; `aria-current="step"` on the present event                                                                                                                                                                   | A color class on the time of the present event     |
| `timeline-alternate`                          | Events stand on both sides of the line from `md` | `timeline`                                                                                                                                                                                                                           | A narrow column                                    |
| `timeline-horizontal`                         | A few short events share one line                | `timeline list-group-horizontal`, in a named `overflow-auto` region with `tabindex="0"`                                                                                                                                              | Events with long text                              |
| `tree-lines`                                  | Lines must join the rows of a tree               | A nested `ul` with `list-unstyled`, or the `list-group` host of `engines-components.md` § VeneerTree                                                                                                                                 | A border on each level                             |
| `org-chart`                                   | People stand under the person who leads them     | `tree-lines list-unstyled` on a named `ul`; one element, the box, first in each `li`                                                                                                                                                 | A tree of files: take `tree-lines` alone           |
| `calendar`                                    | A month stands on the page                       | `engines-components.md` § VeneerCalendar; a still month is a `table` with a `caption`                                                                                                                                                | A grid of `div` elements                           |
| `calendar-day`, `calendar-day-outside`        | A day of the month, or of the month beside it    | The engine; in a still month, a `span` with `calendar-day` in each `td`, with `calendar-day-outside` beside it for another month, `active` and `visually-hidden` words on a chosen day, and `aria-current="date"` on the present day | A write of yours on a day of the engine            |
| `calendar-day-between`, `calendar-day-marked` | A day lies in a range, or holds an entry         | `calendar-day`; in a still month, `visually-hidden` words                                                                                                                                                                            | The mark as the one sign of an entry               |
| `table-schedule`                              | Bookings stand under hours and docks             | `table table-sm table-bordered`; a `th` for each half hour; `rowspan`; `h-100` on the block                                                                                                                                          | Two bookings of one time in one column             |

```html
<ol class="list-group list-group-numbered list-group-horizontal-sm steps" aria-label="Booking">
	<li class="list-group-item">Route<span class="visually-hidden"> Completed</span></li>
	<li class="list-group-item" aria-current="step">Cargo</li>
	<li class="list-group-item">Payment</li>
</ol>

<div class="overflow-auto" role="region" aria-label="Trip of NL-4108" tabindex="0">
	<ol class="list-group list-group-horizontal timeline timeline-horizontal">
		<li class="list-group-item"><time datetime="2027-01-11">2027-01-11</time> Loaded</li>
		<li class="list-group-item" aria-current="step">At the border</li>
	</ol>
</div>

<ul class="org-chart tree-lines list-unstyled mb-0" aria-label="Operations team">
	<li>
		<div>Mara Ellison</div>
		<ul>
			<li><div>Tomas Reyes</div></li>
			<li><div>Kai Ito</div></li>
		</ul>
	</li>
</ul>
```

Pictures, charts, and paper:

| Class                                       | Take when                                                                  | Pair with                                                                                                                                                                        | Refuse                                                                       |
| ------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `chart`                                     | A few values need a line or an area                                        | `svg` with `role="img"`; `text-KEY` on a `g` for each series; the values in words                                                                                                | A chart library for a few series; two series that differ by color alone      |
| `chart-bar`                                 | A share stands beside its number                                           | Empty `span` with `data-vn-share`, a number from `0` to `100` with no `%`; `text-KEY`                                                                                            | A task in progress: take `progress`                                          |
| `chart-bar-sm`                              | A share stands under its number in one cell                                | `chart-bar` beside it on the `span`                                                                                                                                              | A bar beside its number: take `chart-bar` alone                              |
| `progress-label`                            | A label follows the end of its bar                                         | `div` before the `progress`; `aria-hidden="true"`; the `data-vn-share` of the `progress-bar`, `0` to `100` with no `%`                                                           | An inline width; `col-*` on a bar whose value a script moves                 |
| `progress-ring`, `progress-ring-bar`        | Progress or a share is a ring                                              | `svg` in a `role="progressbar"`; `pathLength="100"`; a script that writes `stroke-dasharray`; in a table cell, `width="2em"` on the `svg`                                        | An unknown length: `notices.md` § Resolve each notice                        |
| `progress-scroll`                           | A line below a sticky bar states how far the reader has come in an article | First child `div` of the article with `progress`, `sticky-below`, `aria-hidden="true"`, and a `progress-bar` child; no `overflow-hidden` ancestor                                | A scroll effect that states no quantity; a task in progress: take `progress` |
| `image-compare`, `image-compare-pane`       | Two pictures of one place share one crop                                   | The range, directly after the pane; `data-vn-share` on the pane, `0` to `100` with no `%`                                                                                        | Parts side by side: `engines-content.md` § VeneerSplitter                    |
| `image-compare-range`, `image-compare-grip` | The reader moves the line between the pictures                             | A script that, on `input`, writes the value in `data-vn-share` and `aria-valuetext`, and on `pointercancel` puts back the value of the last `pointerdown` and dispatches `input` | A drag handler of your own                                                   |
| `video-caption`                             | Captions of the page's look lie over a video                               | A `ratio`; `p` with `data-vn-player-captions`: `engines-content.md` § VeneerPlayer                                                                                               | Captions that a script of yours times                                        |
| `paper`                                     | A part of the page prints as a sheet                                       | `section` with `bg-body border shadow-sm p-3`; each state in words                                                                                                               | A mark as the one sign of a state                                            |
| `paper-links`                               | The printed sheet must show where links lead                               | `paper`; `a` with an address that starts with `http`                                                                                                                             | Addresses typed after each link                                              |
| `paper-alone`                               | A button prints the sheet with nothing around it                           | `paper`; a script that adds it before `window.print()` and removes it on `afterprint`                                                                                            | The class in the markup; a second page for print                             |

```html
<svg
	class="chart w-100"
	viewBox="0 0 640 160"
	role="img"
	aria-label="Loads rose from 12 to 31, and returns from 6 to 20"
>
	<line x1="0" y1="158" x2="640" y2="158" />
	<g class="text-primary"><polyline points="0,120 320,80 640,24" /></g>
	<g class="text-success"><polyline points="0,136 320,112 640,72" stroke-dasharray="8 6" /></g>
</svg>

<div
	class="position-relative w-25"
	role="progressbar"
	aria-label="Dock 2 loaded"
	aria-valuenow="60"
	aria-valuemin="0"
	aria-valuemax="100"
>
	<svg class="progress-ring text-primary" viewBox="0 0 100 100" aria-hidden="true">
		<circle cx="50" cy="50" r="45" pathLength="100" />
		<circle
			class="progress-ring-bar"
			cx="50"
			cy="50"
			r="45"
			pathLength="100"
			stroke-dasharray="60 100"
		/>
	</svg>
	<span class="position-absolute top-50 start-50 translate-middle">60%</span>
</div>

<div class="image-compare rounded">
	<img class="img-fluid d-block w-100" src="yard-after.jpg" alt="After: a full yard" />
	<div class="image-compare-pane" data-vn-share="50">
		<img
			class="w-100 h-100 object-fit-cover object-position-start"
			src="yard-before.jpg"
			alt="Before: an empty yard"
		/>
		<span class="image-compare-grip" aria-hidden="true"></span>
	</div>
	<input
		class="image-compare-range"
		type="range"
		value="50"
		aria-label="Divider"
		aria-valuetext="Before 50%, after 50%"
	/>
</div>
```

Fields:

| Class                 | Take when                                                             | Pair with                                                                                                                              | Refuse                                                |
| --------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `form-check-default`  | A group must show the choice that it starts with                      | The class on a `badge text-bg-secondary` in the `form-check-label` of each `form-check`                                                | The badge on one label alone                          |
| `form-control-code`   | The reader types a code of a known length                             | `form-control`; `inputmode="numeric"`, `autocomplete="one-time-code"`, `pattern`, `maxlength`                                          | One `input` for each digit                            |
| `form-control-flush`  | A field shows an edge under its text alone                            | `form-control` and a `label`                                                                                                           | `border-0` on the field; `contenteditable` on a cell  |
| `form-rating`         | The reader gives stars                                                | 5 radios of one `name` in a `fieldset` with a `legend`; `aria-label` on each; `text-KEY`; `fs-N` for the size                          | Buttons with a script                                 |
| `rating`              | The page shows a score                                                | `meter` with `min="0"`, `max="5"`, `value`, `aria-label`, `aria-valuetext`, in a `text-KEY`; the digits beside it; `fs-N` for the size | `low`, `high`, or `optimum`; a row of glyphs          |
| `form-rule`           | A password shows each rule that it meets                              | `engines-forms.md` § VeneerPassword; a word for the state                                                                              | `valid-feedback` for each rule                        |
| `form-swatch`         | The reader picks a color of a fixed set                               | A radio in a `label` that names the color; `text-bg-KEY`                                                                               | A swatch with no name; any color: take `type="color"` |
| `form-touch`          | A page holds `form-control-sm`, `form-select-sm`, or `input-group-sm` | The `body`                                                                                                                             | `maximum-scale` in the viewport `meta`                |
| `range-vertical`      | A slider or a gauge stands upright                                    | `form-range` on an `input`; a native `progress` or `meter`; `h-100` in a frame of a set height                                         | Bootstrap's `progress`; a `rotate` of your own        |
| `tags`, `tags-input`  | One box holds chips and a text input                                  | `form-control` on the box; for a list of values, `engines-lists.md` § VeneerTagger                                                     | `input-group` for more than one chip                  |
| `chip`, `chip-remove` | A value can leave a field                                             | `span` with a `btn-close` that carries an `aria-label`                                                                                 | A value that stays: take `badge`                      |
| `drop-zone`           | Files drop on one box                                                 | The host of `engines-forms.md` § VeneerIntake or § VeneerAttach; `rounded-3 p-3`                                                       | A host as wide as the page                            |

```html
<fieldset>
	<legend class="form-label fs-6">Rate Harbor Haulage</legend>
	<div class="form-rating fs-2 text-primary">
		<input type="radio" name="score" value="1" aria-label="1 star" />
		<input type="radio" name="score" value="2" aria-label="2 stars" />
		<input type="radio" name="score" value="3" aria-label="3 stars" />
		<input type="radio" name="score" value="4" aria-label="4 stars" />
		<input type="radio" name="score" value="5" aria-label="5 stars" />
	</div>
</fieldset>

<label class="form-label" for="parcel">Parcel</label>
<div class="form-control tags">
	<span class="chip">
		HB-2041
		<button
			type="button"
			class="btn-close chip-remove"
			tabindex="-1"
			aria-label="Remove HB-2041"
			title="Remove HB-2041"
		></button>
	</span>
	<input
		id="parcel"
		class="tags-input"
		type="text"
		autocomplete="off"
		aria-describedby="parcel-hint"
	/>
</div>
<p class="form-text mb-0" id="parcel-hint">Backspace removes the last parcel.</p>
```

- Outside an engine, remove the `chip` in your script at a press on `chip-remove` and at Backspace in the empty input, and keep the focus in the input.

Buttons, navigation, and panels:

| Class                                | Take when                                                                       | Pair with                                                                                                                                                               | Refuse                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `btn-body`                           | A neutral action: `screen.md` § Write a button; a tile that is a choice         | `btn`; on a choice, `tile` after a `btn-check`, or another second sign                                                                                                  | `btn-light` for a neutral action: it keeps one mode                                                          |
| `btn-xs`, `btn-xl`                   | A dense row, or one large action                                                | `btn`; in a `btn-group`, the class on each button                                                                                                                       | `btn-xs` for a finger: take `btn-sm`                                                                         |
| `btn-icon`                           | A button shows its icon alone, in a row that folds it into a menu with its word | `btn d-inline-flex align-items-center gap-2`; an `svg` with `aria-hidden="true"`; the word in a `span` with no class; the row: `engines-components.md` § VeneerOverflow | `aria-label` beside the word; a class on the `span` of the word; a removal of the class from a folded button |
| `accordion-plus`                     | A plus and a minus fit better than an arrow                                     | `accordion`                                                                                                                                                             | A glyph of your own in the button                                                                            |
| `breadcrumb-chevron`                 | A chevron must stand between the crumbs                                         | `ol` with `breadcrumb`                                                                                                                                                  | A glyph typed between the crumbs                                                                             |
| `nav-body`                           | Links stand in a sidebar or beside text                                         | `nav`; the class on each nested `nav`; the current link by § Composables                                                                                                | `link-body-emphasis` on each link                                                                            |
| `nav-indicator`                      | A line must slide to the current link or tab                                    | `nav`; `nav-link` children; the current link or tab by § Composables                                                                                                    | `nav-tabs`, `nav-pills`, or `nav-underline` with it                                                          |
| `list-group-rows`                    | Each row is one button                                                          | `ul` with `list-group`; one `list-group-item list-group-item-action` button in each `li`                                                                                | `list-group-numbered`, `list-group-horizontal`, `list-group-horizontal-BREAKPOINT`; a `button` in an `a`     |
| `offcanvas-titled`                   | A drawer keeps its title where it stands in the page                            | `offcanvas-BREAKPOINT`: `layout.md` § Open a drawer under a breakpoint                                                                                                  | `offcanvas` in its place                                                                                     |
| `popover-KEY`, `tooltip-KEY`         | A panel must carry the color of a role                                          | `data-bs-custom-class` on the trigger, or the root of its `template`                                                                                                    | Color as the one sign of the role                                                                            |
| `popover-sm`, `popover-lg`           | The text is short, or needs a wider panel                                       | As `popover-KEY`                                                                                                                                                        | A long form: take `modal`                                                                                    |
| `popover-scrollable`                 | The body can outgrow the room beside the trigger                                | As `popover-KEY`                                                                                                                                                        | A text of several screens: take `offcanvas`                                                                  |
| `sticky-raised`                      | A held heading needs a surface and a line of its own                            | `sticky-top bg-body` on the heading of each `section`, in a region that scrolls                                                                                         | A `scroll` handler that adds a class                                                                         |
| `table-sticky`, `table-sticky-start` | The head, or the first column, stays in view                                    | `table` in a named `table-responsive position-relative` with `svh-N` and `tabindex="0"`                                                                                 | `sticky-top` on the cells; a second table for the head; a field or a button in a body row                    |

For a Bootstrap class of the following table, take the markup from `enterprise-bootstrap` and hold the rule of its row:

| Class                                                                                                                                                   | Rule                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `h1`, `h2`, `h3`, `h4`, `h5`, `h6`                                                                                                                      | Write the class where the look differs from the rank. Refuse a rank picked for its size                                                             |
| `btn`, `btn-KEY`, `btn-outline-KEY`, `btn-link`, `btn-check`, `btn-close`                                                                               | `screen.md` § Write a button                                                                                                                        |
| `accordion`, `accordion-button`                                                                                                                         | For one panel, take `collapse`                                                                                                                      |
| `breadcrumb-item`, `blockquote-footer`                                                                                                                  | Refuse a slash or a dash typed in the text                                                                                                          |
| `carousel-control-prev`, `carousel-control-next`, `carousel-control-prev-icon`, `carousel-control-next-icon`, `carousel-indicators`, `carousel-caption` | Write `aria-hidden="true"` on an icon, and a `visually-hidden` name beside it                                                                       |
| `dropdown-menu`, `dropdown-menu-dark`, `dropdown-item`                                                                                                  | For a dark menu, write `data-bs-theme="dark"`. Refuse `dropdown-menu-dark`                                                                          |
| `dropdown-toggle`, `dropdown-toggle-split`, `dropstart`                                                                                                 | On a split toggle, write a `visually-hidden` name and the same `title`. For a menu at the end edge, take `dropdown-menu-end`, not `dropstart`       |
| `form-control`, `form-select`, `form-floating`, `form-range`, `input-group-text`                                                                        | Refuse a `placeholder` in the place of a `label`                                                                                                    |
| `form-check`, `form-check-input`, `form-check-label`                                                                                                    | Refuse a `div` with a `click` handler                                                                                                               |
| `is-valid`, `is-invalid`, `was-validated`                                                                                                               | On each refused field, write `aria-invalid="true"`, or leave all to `engines-forms.md` § VeneerForm. Refuse `was-validated` before the first submit |
| `list-group`, `list-group-item`, `list-group-item-action`, `list-group-flush`, `list-group-numbered`                                                    | Pick the list by `records.md` § Resolve each set                                                                                                    |
| `list-group-horizontal`, `list-group-horizontal-BREAKPOINT`                                                                                             | Refuse `list-group-flush` with them                                                                                                                 |
| `modal-header`, `modal-footer`                                                                                                                          | Ask each question that blocks the page in a `modal`. Refuse the native `dialog` that `enterprise-bootstrap` gives                                   |
| `offcanvas`, `offcanvas-BREAKPOINT`, `offcanvas-SIDE`, `offcanvas-header`                                                                               | `layout.md` § Open a drawer under a breakpoint                                                                                                      |
| `nav-link`, `nav-tabs`, `nav-pills`, `nav-underline`                                                                                                    | Pick the way by `ways.md` § Resolve each set of places. Write one look on a `nav`                                                                   |
| `navbar`, `navbar-nav`, `navbar-toggler`, `navbar-dark`                                                                                                 | For a dark bar, write `bg-body text-body` and `data-bs-theme="dark"`. Refuse `navbar-dark`                                                          |
| `tab-content`, `tab-pane`                                                                                                                               | `layout.md` § Hold panes at one height. Refuse tabs for views that the reader compares: show those together                                         |
| `pagination`, `page-link`                                                                                                                               | Refuse a link that leads nowhere                                                                                                                    |
| `progress`, `progress-bar`, `progress-stacked`                                                                                                          | `notices.md` § Resolve each notice                                                                                                                  |
| `spinner-border`, `spinner-grow`                                                                                                                        | `notices.md` § Resolve each notice                                                                                                                  |
| `placeholder`, `placeholder-glow`, `placeholder-wave`                                                                                                   | `notices.md` § Resolve each notice                                                                                                                  |
| `table-KEY`, `table-group-divider`                                                                                                                      | Write the role as a word in the row. Refuse `table-dark` for dark mode                                                                              |
| `popover-arrow`, `popover-body`, `tooltip-arrow`                                                                                                        | Write them in a `template` of your own alone                                                                                                        |
| `toast`, `toast-container`                                                                                                                              | `notices.md` § Resolve each notice                                                                                                                  |
| `fixed-top`, `fixed-bottom`                                                                                                                             | `layout.md` § Clear a fixed banner, § Place a bar at an edge                                                                                        |
| `vr`                                                                                                                                                    | For a line in each gap of a grid, take `gap-rule`                                                                                                   |
| `focus-ring`                                                                                                                                            | `paint.md` § Paint focus and selection                                                                                                              |

## Composables

| Class      | Take when                                                                                                                             | Pair with                                                                                                                                              | Refuse                                                                                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `active`   | A toggle is pressed, a first tab, `tab-pane`, or `carousel-item` shows, or the current part is none that the current rule names       | `aria-pressed` on a toggle; `aria-current` on a current part outside tabs and `carousel-item`                                                          | A move of it on a part that an engine or a Bootstrap family switches; a write of it on a part that the current rule paints, except a first `data-bs-toggle` tab, pill, or list row |
| `disabled` | A `btn`, `nav-link`, `dropdown-item`, `page-link`, `page-item`, or `list-group-item` link or row must refuse a press and stay in view | `aria-disabled="true"` and `tabindex="-1"` on an `a`; on a `button`, the `disabled` attribute alone; on a listbox option, `aria-disabled="true"` alone | A control that never applies: leave it out                                                                                                                                         |

- Follow the current rule: on the current row, link, or page number, write `aria-current` with a value, never `false` or an empty one, and no `active`. The sheet paints it as `active` on a `list-group-item`, a `page-link`, a `dropdown-item`, and a `nav-link` in `nav-pills`, `nav-tabs`, `nav-underline`, or `navbar-nav`. Where none of those four stands around a current `nav-link`, write `nav-pills`, `nav-tabs`, `nav-underline`, or `nav-indicator` on its `nav`; write `navbar-nav` inside a `navbar` alone.
- On the tab, pill, or list row with `data-bs-toggle` that shows first, and on its `tab-pane`, write `active`, and `show` beside `fade` on that pane. Leave each later move of `active`, `show`, and `aria-selected` to the Tab of Bootstrap: `scope.md` § Bootstrap families.
- On a menu item that the reader ticks, write `role="menuitemcheckbox"` or `role="menuitemradio"` with `aria-checked`. On an option that the reader ticks, write `role="option"` with `aria-checked`. The sheet keeps the room of a check mark before the words and draws the mark while `aria-checked` reads `true`. Refuse `active`, a glyph of your own, and an `svg` in such an item: the sheet draws no mark beside an `svg`.
- On a `btn` that must refuse a press and keep the focus, write `aria-busy="true"` or `aria-disabled="true"` with no `disabled` attribute or class, and refuse its action in the script. The sheet paints it as disabled, and the press still reaches the script.
- Read the state of an engine from its event and its controller, never from a class.

## Modifiers

| Class                                     | Take when                                                                                                                     | Pair with                                                                                                        | Refuse                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `status-dot-KEY`                          | A mark carries the color and the glyph of a role                                                                              | `status-dot`, with its word: `paint.md` § Ink a mark                                                             | `text-bg-KEY` of the same key: take `status-dot`                       |
| `carousel-body-emphasis`                  | The slides wear the color of the page                                                                                         | `carousel`                                                                                                       | Slides of photos                                                       |
| `contrast-outline`                        | `btn-outline-primary`, `btn-outline-secondary`, `btn-outline-success`, or `btn-outline-danger` needs a stronger edge and word | The root or a container: `paint.md` § Hold the contrast bars                                                     | A border color for each button                                         |
| `contrast-check`                          | Empty boxes and radios need a stronger edge                                                                                   | As `contrast-outline`                                                                                            | `border-dark` on each box                                              |
| `contrast-field`                          | Fields and `btn-body` need a stronger edge                                                                                    | As `contrast-outline`                                                                                            | `border-dark` on each field                                            |
| `contrast-disabled`                       | The words of disabled buttons must read clearly                                                                               | As `contrast-outline`                                                                                            | A disabled part with no reason beside it                               |
| `contrast-progress`                       | The fill of a bar must stand out in the dark mode                                                                             | As `contrast-outline`; a `progress-bar` with no `bg-*` fill or `text-bg-KEY`, or a native `progress`             | A color for each bar                                                   |
| `contrast-none`                           | A part, or the page, stays out of the raised contrast                                                                         | The part, or the root                                                                                            | A part whose edges fall under the bar                                  |
| `drag-KEY`                                | A list needs a color for its drop line and its tint                                                                           | The host of `engines-components.md` § VeneerDrag                                                                 | `bg-KEY-subtle` written during a drag                                  |
| `level`                                   | Views in one place must hold the height of the tallest                                                                        | `tab-content` with `tab-pane`, or the `div` around the steps of a wizard: `layout.md` § Hold panes at one height | A height in a script; `d-none` on a view                               |
| `tile`                                    | A whole button or card is a choice                                                                                            | A `label` with `btn` after a `btn-check`, or a `label` with `card` around one `form-check-input`                 | `border`, `border-KEY`, or `bg-KEY-subtle` on it; a second input in it |
| `listbox-sm`, `listbox-lg`                | The list under a field is too tall, or too short                                                                              | The host of a list engine, but for a palette: `engines-lists.md` § VeneerListbox                                 | A height on the list                                                   |
| `sticky-below`, `sticky-BREAKPOINT-below` | A part must hold under a sticky banner of any height                                                                          | On the banner, `engines-platform.md` § VeneerSticky                                                              | `sticky-top` beside it; an offset of your own                          |
| `sticky-offset`                           | Content starts under a fixed banner                                                                                           | As `sticky-below`: `layout.md` § Clear a fixed banner                                                            | `pt-N` picked by eye                                                   |
| `sticky-target`                           | A `#` link leads to a part that a banner would cover                                                                          | As `sticky-below`; an element with an `id`                                                                       | An empty anchor before the heading                                     |

- Where a status line must wear the emphasis ink and the subtle fill of a role, write `data-vn-tone="KEY"` on its parent, with a bare `status-dot` directly before the line: `patterns.md` § Report a result. The dot takes the ink and the glyph of the key.
- At rest, write `data-vn-tone="secondary"`: it paints no fill.
- Refuse `bg-KEY-subtle`, `text-KEY-emphasis`, or `status-dot-KEY` on that line, and a value outside `KEY`.

## Utilities

Color and edges:

| Class                                                              | Take when                                                 | Pair with                                                                                                                        | Refuse                                                                                                                                |
| ------------------------------------------------------------------ | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `bg-page`                                                          | The page must stand apart from its cards                  | The `body` or a frame of cards; `text-KEY-emphasis` on it                                                                        | `text-KEY` on it                                                                                                                      |
| `bg-purple-subtle`, `border-purple-subtle`, `text-purple-emphasis` | A mark needs a color that means no role                   | All three on one element, with `border`                                                                                          | A state: take a `KEY`                                                                                                                 |
| `border-dashed`                                                    | An empty place or a draft needs a light edge              | `border`                                                                                                                         | A place for files: take `drop-zone`                                                                                                   |
| `border-BREAKPOINT-SIDE`                                           | An edge must stand from a breakpoint up, and not under it | `border-0` on a part with a border of its own; an `hr` with `m-0` and `d-BREAKPOINT-none` for an edge under the breakpoint alone | `border-SIDE` beside it, which stays at every width; `border-KEY`, `border-KEY-subtle`, `border-black`, `border-white`, or `border-N` |

Size and scroll:

| Class                                             | Take when                                              | Pair with                                                                                                                                                    | Token                          | Refuse                                                                                                                                                                       |
| ------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `svh-N`, `svh-BREAKPOINT-N`                       | A region takes a share of the window's height          | `overflow-auto`: `layout.md` § Hold a window at one height                                                                                                   | `N`: 25, 50, 75, 100           | `vh-100` on a phone; `h-N`, `h-auto`, or `vh-100` on the same element                                                                                                        |
| `max-svh-N`, `max-svh-BREAKPOINT-N`               | A region grows with its content up to a share          | `overflow-auto`                                                                                                                                              | `N`: 25, 50, 75, 100           | `mh-100` on the same element; a region that must hold its height: take `svh-N`                                                                                               |
| `min-w-0`, `min-h-0`                              | A flex child must shrink under its content             | A child of `d-flex`, with `flex-column` for `min-h-0`; `text-truncate` or `overflow-auto` in it                                                              | none                           | A fixed width                                                                                                                                                                |
| `min-w-max`                                       | A select in a cell must show its longest option        | `form-select` in a cell of a `table-responsive`                                                                                                              | none                           | A paragraph                                                                                                                                                                  |
| `min-w-N`, `min-w-BREAKPOINT-0`                   | A prose column must keep its width while a table moves | A `th` in a `table-responsive`; `min-w-xl-0` to lift it                                                                                                      | `N`: 12, 18, 24, 30, 36        | A flex child; a table that fits its screen                                                                                                                                   |
| `min-lh-N`                                        | A line that fills later must hold its room             | A block, flex, or inline-block status line, such as `output` or `p`; no padding or border on it                                                              | `N`: 1, 2, 3                   | Filler text under `invisible`; an `invalid-feedback` without `d-block`, unless it is a `data-vn-feedback` host of a `data-vn-reserved` form: `engines-forms.md` § VeneerForm |
| `max-lh-N`                                        | A text ends after some lines                           | `overflow-hidden` on a block, flex, or inline-block element, with a button that shows the rest; no padding or border on it                                   | `N`: 2, 3, 6                   | `mh-100` on the same element; a cut in a script                                                                                                                              |
| `mw-measure`                                      | Running text must keep a readable line                 | `p`, or the element around the text                                                                                                                          | none                           | `mw-100` beside it; a table or a grid                                                                                                                                        |
| `hit-area`                                        | A small inline control must take a press on 24 pixels  | `btn btn-xs btn-link border-0 px-1 py-0 lh-1` in a `sup`; a button of one small glyph                                                                        | none                           | `dropdown-toggle`, `link-external`, or any class that draws `::after`; an `input`; a neighbor within 24 pixels; a control in a part that cuts its overflow                   |
| `field-sizing-content`                            | A `textarea` grows with its text                       | `form-control`, `resize-none`, `min-lh-N`, and `max-lh-N` on the `textarea`, with one extra line for its padding and border; `rows` sets no height beside it | none                           | A `select`; a field in a table cell                                                                                                                                          |
| `resize-none`, `resize-y`                         | The reader must not resize a box, or can in height     | `textarea`, or an element with `overflow-auto`                                                                                                               | none                           | Panes: `engines-content.md` § VeneerSplitter                                                                                                                                 |
| `appearance-textfield`                            | Two buttons of the page step a number                  | `type="number"`; a minus and a plus `button`                                                                                                                 | none                           | A number field with no buttons                                                                                                                                               |
| `content-visibility-auto`                         | A list of many rows opens slowly                       | Each row of the list                                                                                                                                         | `--vn-content-visibility-size` | Rows with a menu; `list-group-numbered`                                                                                                                                      |
| `scrollbar-width-thin`, `scrollbar-gutter-stable` | A region needs a thin bar, or a bar that moves no text | A region with `overflow-auto`                                                                                                                                | none                           | The root of the page                                                                                                                                                         |
| `scroll-snap-type-x`, `scroll-snap-align-start`   | Cards scroll sideways and stop at an edge              | `scroll-snap-type-x` on a named `d-flex gap-N overflow-x-auto` region with `tabindex="0"`; `scroll-snap-align-start col-10` on each child                    | none                           | One slide at a time: take `carousel`                                                                                                                                         |

```html
<textarea
	class="form-control min-lh-3 max-lh-6 resize-none field-sizing-content"
	rows="2"
	aria-label="Handover note"
	autocomplete="off"
></textarea>
```

Scroll at some widths:

| Class                                                                                                                         | Take when                                                                                                         | Pair with                                                                         | Refuse                       |
| ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------- |
| `overflow-BREAKPOINT-auto`, `overflow-BREAKPOINT-hidden`, `overflow-BREAKPOINT-scroll`, `overflow-BREAKPOINT-visible`         | From a breakpoint, a region scrolls (`auto`, `scroll`), clips (`hidden`), or shows (`visible`) overflow both ways | For `auto` or `scroll`, `svh-BREAKPOINT-N` and a named region with `tabindex="0"` | A region in a region         |
| `overflow-x-BREAKPOINT-auto`, `overflow-x-BREAKPOINT-hidden`, `overflow-x-BREAKPOINT-scroll`, `overflow-x-BREAKPOINT-visible` | The same, sideways alone                                                                                          | For `auto` or `scroll`, a named region with `tabindex="0"`                        | A page that scrolls sideways |
| `overflow-y-BREAKPOINT-auto`, `overflow-y-BREAKPOINT-hidden`, `overflow-y-BREAKPOINT-scroll`, `overflow-y-BREAKPOINT-visible` | The same, up and down alone                                                                                       | For `auto` or `scroll`, `layout.md` § Own one scroll region                       | A region in a region         |

Text:

| Class                               | Take when                                               | Pair with                                                          | Token     | Refuse                                                        |
| ----------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------ | --------- | ------------------------------------------------------------- |
| `text-balance`                      | A heading of a few lines ends in one word               | A heading or a caption                                             | none      | `br` for looks; a long paragraph                              |
| `text-pretty`                       | A paragraph ends in one word                            | `p`                                                                | none      | A field that the reader types in                              |
| `text-trim`                         | A label sits off center beside an icon                  | The label, in equal padding                                        | none      | A negative margin                                             |
| `text-fit`                          | A headline must fill its column                         | A headline of several words                                        | none      | One short word; running text                                  |
| `text-indent-hanging`               | The later lines of a source stand in                    | Each entry of a list of sources                                    | none      | Spaces or a tab                                               |
| `font-tabular`                      | Digits must line up, or change in place                 | `text-end` in a column of amounts                                  | none      | `font-monospace` for an amount; `font-slashed-zero` beside it |
| `font-slashed-zero`                 | A code holds both a zero and an O                       | The code                                                           | none      | An amount; `font-tabular` beside it                           |
| `font-small-caps`                   | An acronym or a short label must stay quiet             | A `span`; on an uppercase acronym, add `text-lowercase`            | none      | A sentence                                                    |
| `font-ligatures-none`               | Each letter must stand alone                            | `code` or a serial number                                          | none      | Running text                                                  |
| `hyphens-auto`, `hyphens-none`      | Long words fill a narrow column; a name must stay whole | `lang` on the element or the page; `hyphens-none` inside the other | none      | A hyphen typed in a word                                      |
| `columns-N`, `columns-BREAKPOINT-N` | Short items or notes fill a wide block                  | `d-inline-block w-100` or `break-inside-avoid` on each item        | `N`: 2, 3 | Controls in tab order: take `row`                             |
| `column-span-all`                   | A heading crosses all the columns                       | A child of `columns-N`                                             | none      | A second block for each heading                               |
| `box-decoration-clone`              | A mark runs over a line end                             | `mark` with padding or `rounded`                                   | none      | A `br` in the mark                                            |
| `writing-mode-vertical-rl`          | A narrow label or an Asian text runs down               | The label; `lang` for its language                                 | none      | A `rotate` of your own                                        |
| `text-upright`                      | Letters of a vertical line stand up                     | `writing-mode-vertical-rl`; a short code                           | none      | A word of more than a few letters                             |
| `text-emphasis-dot`                 | An Asian text stresses a word                           | `em` with `fst-normal`, in an element with `lang`                  | none      | Latin text: take `em`                                         |

Lists, links, pictures, print, and order:

| Class                                           | Take when                                             | Pair with                                                                                                                                   | Refuse                                                                                     |
| ----------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `list-check`, `list-dash`                       | Points are done or included; points need a quiet mark | `ul`                                                                                                                                        | A glyph typed in each `li`; a task that can be open                                        |
| `list-multilevel`                               | Clauses need numbers such as 2.1                      | `ol`, with `ol` in its `li`; `start` and `value` for another number                                                                         | Numbers typed in the text                                                                  |
| `link-external`                                 | A link opens in another tab                           | `a` with `target="_blank"`, or the text around several                                                                                      | An arrow glyph beside it                                                                   |
| `link-visited`                                  | The reader works through a list of links              | The list around the links                                                                                                                   | `link-KEY`, `link-body-emphasis`, or a `text-*` color class on the links; navigation       |
| `link-underline-dotted`, `link-underline-thick` | A link names a term; a link needs a heavier line      | `a`                                                                                                                                         | `text-decoration-none` in running text                                                     |
| `object-position-SIDE`                          | The crop cuts the part that matters                   | `object-fit-cover` on an `img` in a `ratio`; `start` or `end` when the picture is wider than its frame, `top` or `bottom` when it is taller | A second crop of the file                                                                  |
| `image-rendering-pixelated`                     | A small pixel picture shows large                     | `width` and `height` at a whole multiple of the file                                                                                        | A photo                                                                                    |
| `break-inside-avoid`                            | A block must stay whole on a sheet or in a column     | A `card`, a figure, or an item of `columns-N`                                                                                               | A block longer than a sheet                                                                |
| `break-before-page`, `break-after-page`         | A part starts a sheet, or ends one                    | A `section` of a `paper`                                                                                                                    | Empty lines                                                                                |
| `flex-wrap-balance`                             | Chips or buttons wrap and leave one alone on a line   | `d-flex flex-wrap` with `gap-N`                                                                                                             | A width on each item                                                                       |
| `reading-flow-visual`                           | `order-N` moves items out of the order of the source  | `d-flex`, `d-grid`, or `d-inline-grid` on the parent of the moved items                                                                     | A positive `tabindex`; `d-BREAKPOINT-grid`, `bento`, or `row-cols-fit` on the same element |

## Tokens a class reads

| Token                                                                                                          | Set on                                                    | Effect                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--vn-page-bg`                                                                                                 | The root or a theme scope                                 | The color of `bg-page`                                                                                                                                                                                   |
| `--vn-syntax-FAMILY`                                                                                           | The root or a theme scope                                 | The ink of one family of code                                                                                                                                                                            |
| `--vn-syntax-gutter`                                                                                           | The `syntax-numbered` element                             | The width of the numbers; `2ch` without it                                                                                                                                                               |
| `--vn-purple-text-emphasis`, `--vn-purple-bg-subtle`, `--vn-purple-border-subtle`                              | The root or a theme scope                                 | The three colors of the purple mark                                                                                                                                                                      |
| `--vn-avatar-size`                                                                                             | The `avatar`                                              | Its side; `2.5em` without it                                                                                                                                                                             |
| `--vn-heading-N-size`, with `N` from 1 to 6                                                                    | The root or a container                                   | The size of the heading; write `clamp()` for a size that follows the screen                                                                                                                              |
| `--vn-row-cols-min`                                                                                            | The `row-cols-fit` row                                    | The least width of a column; `16rem` without it                                                                                                                                                          |
| `--vn-content-visibility-size`                                                                                 | The `content-visibility-auto` row                         | The height that the content of a row holds before it draws; `1.5rem` without it                                                                                                                          |
| `--vn-listbox-height`                                                                                          | The host of a list engine, but for a palette              | The most height of the open list; `16rem` without it                                                                                                                                                     |
| `--vn-tree-indent`                                                                                             | The `data-vn-tree` host, or a list nested in `tree-lines` | The step of each level; `1.25rem` without it                                                                                                                                                             |
| `--vn-caret-gap`                                                                                               | The root or a container                                   | The space between a text and its caret; `0.75rem` without it                                                                                                                                             |
| `--vn-splitter-handle`                                                                                         | The `data-vn-splitter` host                               | The thickness of the separator; `1.5rem` without it                                                                                                                                                      |
| `--vn-drag-color`, `--vn-drag-tint`                                                                            | The `data-vn-drag` host                                   | The drop line, but for one on an `active` or `aria-current` item; the surface of the list under a drag, but for an `active` or a contextual row                                                          |
| `--vn-drag-size`, `--vn-drag-opacity`, `--vn-drag-empty`                                                       | The `data-vn-drag` host                                   | The thickness of the drop line; the opacity of a dragged item; the least height with no item, where `data-vn-drag` holds a value                                                                         |
| `--vn-status-tooltip-bg`, `--vn-status-tooltip-color`                                                          | The `status-tooltip` output, or a rule for the class      | The surface and the words of a refusal; `--bs-danger-bg-subtle` and `--bs-danger-text-emphasis` without them                                                                                             |
| `--vn-toast-bg`                                                                                                | The root or a theme scope                                 | The surface of a `toast`, but for one with `bg-body` and for an alert of `VeneerToaster`; set `--bs-toast-header-bg` for its `toast-header`                                                              |
| `--vn-toast-lines`                                                                                             | The `data-vn-toaster` host                                | The most lines that a toast shows; `5` without it                                                                                                                                                        |
| `--vn-carousel-opacity`                                                                                        | A `carousel-body-emphasis`                                | The opacity of an arrow at rest, and of each point but the active one                                                                                                                                    |
| `--vn-navbar-opacity`, `--vn-navbar-toggler-focus-ring`                                                        | The root or a theme scope                                 | The opacity of the links at rest and `navbar-text`, but for a `navbar` with `navbar-dark` or a dark `data-bs-theme`; the color of the ring of the toggler                                                |
| `--vn-blockquote-footer-dash`                                                                                  | The root, or the element around the `blockquote-footer`   | The mark before the source; `''` draws none                                                                                                                                                              |
| `--bs-breadcrumb-divider`                                                                                      | The `breadcrumb`                                          | The mark between two crumbs; it wins over `breadcrumb-chevron`                                                                                                                                           |
| `--vn-link-external-text`                                                                                      | The `link-external` element                               | The words that a screen reader adds; keep the space before them                                                                                                                                          |
| `--vn-inset-top`, `--vn-inset-right`, `--vn-inset-bottom`, `--vn-inset-left`, `--vn-inset-keyboard`            | The root, for a test alone                                | The room that the device takes: `layout.md` § Place a bar at an edge                                                                                                                                     |
| `--bs-border-color`, `--bs-border-width`, `--bs-border-style`                                                  | The element with the `gap-rule`                           | The line                                                                                                                                                                                                 |
| `--vn-btn-KEY-hover-bg`, `--vn-btn-KEY-hover-border`, `--vn-btn-KEY-active-bg`, `--vn-btn-KEY-active-border`   | The scope that sets the color of the key                  | The fill and the edge of a solid `btn-KEY` under the pointer, and under a press                                                                                                                          |
| `--vn-btn-outline-KEY-ink`                                                                                     | The same                                                  | The word and the edge of a `btn-outline-KEY`                                                                                                                                                             |
| `--vn-btn-KEY-focus-rgb`, `--vn-btn-outline-KEY-focus-rgb`, `--vn-btn-focus-opacity`                           | The same                                                  | The ring of a focused button, as three numbers; its opacity                                                                                                                                              |
| `--vn-table-KEY-bg`, `--vn-table-KEY-ink`, `--vn-table-KEY-border`                                             | The same                                                  | The surface, the text, and the lines of a `table-KEY`                                                                                                                                                    |
| `--vn-table-KEY-striped-bg`, `--vn-table-KEY-hover-bg`, `--vn-table-KEY-active-bg`                             | The same                                                  | The surface of a striped, a hovered, and a `table-active` row                                                                                                                                            |
| `--vn-form-focus-border`, `--vn-form-range-active-bg`, `--vn-form-floating-label-opacity`                      | The root or a theme scope                                 | The edge of a focused field, but for a validated one and for a box that is not empty; the thumb of a `form-range` under a press; the opacity of the label in a `form-floating`, but for a disabled field |
| `--vn-form-valid-icon`, `--vn-form-invalid-icon`, `--vn-form-valid-focus-ring`, `--vn-form-invalid-focus-ring` | The root or a theme scope                                 | The glyph as a `url()` image, and the ring as a color, of a field marked valid or invalid                                                                                                                |

- Write each color for the light and the dark mode, and measure it: `paint.md` § Hold the contrast bars.
- `contrast-field` paints over `--vn-form-focus-border` on a `form-control` and a `form-select`, but for a `form-control-flush`. `contrast-check` paints over it on an empty check box, radio, or switch.
- `contrast-outline` paints over the `--vn-btn-outline-KEY-ink` of `primary`, `secondary`, `success`, and `danger`. Leave disabled `btn-outline-KEY` ink to `contrast-disabled` for every `KEY`.
- Refuse a write of `--vn-sticky-size`, `--vn-splitter-size`, `--vn-toaster-size`, `--vn-toast-delay`, and `--vn-palette-height`, the tokens of an engine.
- Refuse a write of `--vn-status-color`, `--vn-status-icon`, `--vn-status-ink`, and `--vn-status-shape`: take a `status-dot-KEY`.
- Before you read `--vn-inset-keyboard`, set `navigator.virtualKeyboard.overlaysContent` to `true`.
