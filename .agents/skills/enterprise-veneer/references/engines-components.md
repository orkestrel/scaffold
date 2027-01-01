# Component engines

## Before a card

- Where `Create` names no factory, start a host that you insert after `load` by `start(host)` on the scope whose `createVeneer` call lists the plugin of the card, and reach its controller by `new VeneerRegistry(document).component(createVeneerMenuPlugin(), host)`, with that plugin.

## VeneerCalendar

| Field     | Value                                                                              |
| --------- | ---------------------------------------------------------------------------------- |
| Take when | The reader picks a day by its marks, a range, or a day with the month in view      |
| Refuse    | A date script of another library; a plain date: take an `input` with `type="date"` |
| Create    | `createVeneerCalendar(host, options)`; `createVeneerCalendarPlugin(options)`       |
| Host      | `data-vn-calendar` on an empty `div`                                               |
| Symbols   | `chevron-left`, `chevron-right`                                                    |

```html
<div class="d-flex align-items-center gap-2 mb-3">
	<button
		class="btn btn-body btn-sm"
		type="button"
		commandfor="hire"
		command="--previous"
		aria-label="Previous month"
		title="Previous month"
	>
		<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
			<use href="#chevron-left" />
		</svg>
	</button>
	<button class="btn btn-body btn-sm" type="button" commandfor="hire" command="--today">
		Today
	</button>
	<button
		class="btn btn-body btn-sm"
		type="button"
		commandfor="hire"
		command="--next"
		aria-label="Next month"
		title="Next month"
	>
		<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
			<use href="#chevron-right" />
		</svg>
	</button>
	<output
		class="d-flex align-items-center flex-grow-1 min-w-0 min-lh-2 small"
		aria-label="Chosen day"
	></output>
</div>
<div class="d-flex justify-content-center" id="hire" data-vn-calendar></div>
<input type="hidden" name="hire" />
```

| Part                         | On                          | Written by | Meaning                                         |
| ---------------------------- | --------------------------- | ---------- | ----------------------------------------------- |
| A `table` with `role="grid"` | The host, after its content | Engine     | The month; its caption speaks the month in view |
| `aria-disabled="true"`       | A refused day               | Engine     | Takes the focus; a press on it chooses nothing  |

| Option     | Attribute                              | Default                 | Effect                                                                                                                   |
| ---------- | -------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `month`    | `data-vn-calendar-month`               | none                    | Month in view at first, as `YYYY-MM`; without it, the present month of the reader                                        |
| `min`      | `data-vn-calendar-min`                 | none                    | First day that the reader can pick, as `YYYY-MM-DD`                                                                      |
| `max`      | `data-vn-calendar-max`                 | none                    | Last day that the reader can pick, as `YYYY-MM-DD`                                                                       |
| `ranged`   | `data-vn-calendar-ranged`, by presence | `false`                 | Two presses choose a range                                                                                               |
| `refuse`   | `data-vn-calendar-refuse`              | none                    | Refused days, which no range crosses: the attribute lists them, separated by spaces; the option takes `(day) => boolean` |
| `marks`    | `data-vn-calendar-marks`               | none                    | Marked days: the attribute holds the id of a list with `time[datetime]` entries; the option takes a map of day to count  |
| `describe` | none                                   | `describeCalendarCount` | Words for the count of a marked day, from `(count)`                                                                      |
| `on`       | none                                   | none                    | Listeners `select`, `change`, `refuse`, `view`                                                                           |

| Member                                                          | Returns                       | Effect                                                                                                 |
| --------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `value`                                                         | `{ start, end } \| undefined` | The chosen days; one day has equal ends                                                                |
| `partial`                                                       | `boolean`                     | `true` while a ranged calendar holds its first day and waits for its last                              |
| `month`                                                         | `string`                      | The month in view, as `YYYY-MM`                                                                        |
| `select(day)`                                                   | `boolean`                     | Chooses a day as a press does; `false` for a refused day, a range across one, and a prevented `select` |
| `clear()`                                                       | `void`                        | Drops the choice                                                                                       |
| `refresh()`                                                     | `void`                        | Reads the marks, `lang`, and the present day again, and asks the `refuse` function again               |
| `command="--previous"`, `command="--today"`, `command="--next"` | none                          | Shows the month before, the present month, or the month after                                          |

| Event                | Cancelable | Detail               | Fires                                                                                                                       |
| -------------------- | ---------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `select.vn.calendar` | Yes        | `{ value }`          | Before a choice; prevented, the former choice stays                                                                         |
| `change.vn.calendar` | No         | `{ value, partial }` | After `value` or `partial` changed; `value` reads `undefined` after `clear()` and after a form reset                        |
| `refuse.vn.calendar` | No         | `{ value, day }`     | After a press, a key, or `select(day)` on a refused day or on a range across one; `day` is the first refused day of `value` |
| `view.vn.calendar`   | No         | `{ month }`          | After another month came into view                                                                                          |

| Code               | Thrown when                                                                                                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CALENDAR_OPTIONS` | A month, a day, or a refused day is no date; `min` is after `max`; `data-vn-calendar-marks` names no element; an option stands in no `Option` row, or its value is of another form than its row states; the entries of `marks` are not checked |

After:

- `reset` of the form that holds the host: no choice and the opening month, with one `change.vn.calendar` and one `view.vn.calendar` where each changed. Outside a form, call `clear()`. It keeps the month in view.
- `destroy()`: the month table is gone, and the host stays.

Rules:

- Write `value` from `change.vn.calendar` into the hidden `input` and the `output`. Take a range with equal ends as one day.
- Under `ranged`, where `partial` reads `true`, empty the hidden `input` and ask for the last day in the `output`. Write the range only where `partial` reads `false`.
- In a listener of `refuse.vn.calendar`, say in the `output` why `day` is refused.
- Write every day as `YYYY-MM-DD` in `data-vn-calendar-refuse`, in the keys of `marks`, in `select(day)`, and in the test of a `refuse` function.
- Set `lang` on the host or a parent for the names of the months and the days, the numerals, and the first day of the week. Pass `describe` for the count in that language.
- Call `refresh()` after the entries of the marks list change, or after your script changes the `marks` map in place.

## VeneerConfirm

| Field     | Value                                                                        |
| --------- | ---------------------------------------------------------------------------- |
| Take when | A button does a small loss, and a second press confirms it in place          |
| Refuse    | `confirm()`; a dialog for a small loss; a link; an option of `VeneerPalette` |
| Create    | `createVeneerConfirm(host, options)`; `createVeneerConfirmPlugin(options)`   |
| Host      | `data-vn-confirm` on a `button`                                              |

```html
<button class="btn btn-body" type="button" data-vn-confirm>Delete</button>
```

| Part                               | On                                                                                         | Written by | Meaning                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `data-vn-armed`                    | The host                                                                                   | Engine     | Waits for the second press                                                                                                         |
| A warning glyph and the armed word | The host without `kept`, in the place of its content                                       | Engine     | The armed label; the button keeps at least its width, takes the focus, and takes the word as its `aria-label` where it carries one |
| `id`                               | The host, under `kept`                                                                     | You        | The name that `for` of each `output` lists                                                                                         |
| `for`                              | An `output`, under `kept`                                                                  | You        | The `id` of the host; receives the sentence of `describe`                                                                          |
| `data-vn-tone`                     | That `output`, or an element around it                                                     | You        | The tone of the line at rest: `classes.md` § Modifiers                                                                             |
| `btn-danger`                       | The host, under `kept`                                                                     | Engine     | Stands in the place of the variant class while armed                                                                               |
| The sentence of `describe`         | Each `output` whose `for` lists the `id` of the host                                       | Engine     | Stands in the place of the child nodes while armed                                                                                 |
| `data-vn-tone="warning"`           | Each such `output` where it carries `data-vn-tone`, or else its nearest ancestor that does | Engine     | Stands in the place of the tone at rest while armed                                                                                |

| Option     | Attribute                              | Default     | Effect                                                                                                                                                                                     |
| ---------- | -------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `describe` | none                                   | `'Confirm'` | Armed word, from `(button)`; under `kept`, the sentence for each `output` whose `for` lists the `id` of the button, and no sentence without the option or from an empty text               |
| `duration` | none                                   | `5000`      | Milliseconds that it stays armed; `0` waits for the second press, Escape, or lost focus                                                                                                    |
| `guarded`  | `data-vn-confirm-guarded`, by presence | `false`     | On a button with `data-bs-dismiss`, refuses every other close of its `modal` or `offcanvas` and arms the button, unless `when` returns `false` or the button is disabled, inert, or hidden |
| `kept`     | `data-vn-confirm-kept`, by presence    | `false`     | Keeps the button's own content and name while armed, and puts `btn-danger` in the place of its variant class                                                                               |
| `when`     | none                                   | none        | Lets a press act at once on `false`, from `(button)`                                                                                                                                       |
| `on`       | none                                   | none        | Listeners `arm`, `disarm`                                                                                                                                                                  |

| Member           | Returns                            | Effect                                                                                               |
| ---------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `armed`          | `boolean`                          | The button waits for its second press                                                                |
| `receive(event)` | `void`                             | Gates one event; leave the call to the engine                                                        |
| `hold`           | `VeneerHoldInterface \| undefined` | While armed, holds the resting attributes that the engine puts back at the end; call no member of it |

| Event               | Cancelable | Detail | Fires                                                              |
| ------------------- | ---------- | ------ | ------------------------------------------------------------------ |
| `arm.vn.confirm`    | No         | `{}`   | After the first press, or after a close that `guarded` refused     |
| `disarm.vn.confirm` | No         | `{}`   | Before the second press acts, or after the button rests without it |

| Code              | Thrown when                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------- |
| `CONFIRM_BUTTON`  | The host is no `button`                                                                  |
| `CONFIRM_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- A disarm, by the second press, Escape, lost focus, or the end of `duration`: under `kept`, the variant class, the tone, and the same child nodes of each `output` are back, before `disarm.vn.confirm` fires and before the second press acts.
- `destroy()`: the resting content, name, and class are back, the `output` and its tone stand as before, and the close guard is gone, with no event.

Rules:

- Do the work in the button's own `click`, `command`, or form submission: the first press reaches none of them. Where the button carries `aria-disabled="true"`, refuse the press in your own `click` handler: its first press acts.
- Confirm by two separate presses: the engine holds back the second click of a double click.
- Name the loss in `describe`, as in `() => 'Delete 3 files'`. Write no glyph in it.
- Under `kept`, pass the sentence in `describe` and write its `output` by `patterns.md` § Confirm a destructive action: the engine shows the armed state itself.
- Under `kept`, refuse a class swap, a copy of the `output`, and a write of the sentence or of the tone in `arm.vn.confirm` and `disarm.vn.confirm`: the engine writes all three, and returns the variant class, the former tone, and the same child nodes with their listeners.
- Under `kept`, expect a write of yours to the `output`, the tone, or the variant class while armed to stay: the engine returns a part only while it holds the engine's own write, which is the sentence alone in the `output`, `warning` in the tone, and `btn-danger` with no other variant class on the button.
- For a `modal` or an `offcanvas` that holds a draft, write `data-bs-dismiss`, `data-vn-confirm`, `data-vn-confirm-kept`, and `data-vn-confirm-guarded` on its `Cancel`, and make `when` return `true` for a changed draft and `false` for a clean one. Refuse a `hide` listener of your own: the engine refuses Escape, a press on the backdrop, every other dismiss button, and `hide()`, arms `Cancel`, and lets the second press of `Cancel` close. Before your own `hide()` after a save, make `when` return `false`.

## VeneerDrag

| Field     | Value                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| Take when | The reader sets the order of items, or moves them between lists                                                           |
| Refuse    | `draggable` with handlers of your own; a drag with no keys or buttons; files from outside: take `VeneerIntake`            |
| Create    | `createVeneerDragPlugin(options)`; `createVeneerDrag(host, options)`                                                      |
| Host      | `data-vn-drag` on a named `ul`, `ol`, `tbody`, or `div` with `role="list"`; one same value on each list that shares items |
| Symbols   | `arrow-up`, `arrow-down`, `grip-vertical`                                                                                 |

```html
<ul class="list-group" id="tasks" aria-label="Tasks" data-vn-drag data-vn-limited>
	<li class="list-group-item d-flex align-items-center gap-2" aria-label="Labels">
		<span class="flex-grow-1 min-w-0">Labels</span>
		<button
			class="btn btn-body btn-sm"
			type="button"
			commandfor="tasks"
			command="--previous"
			aria-label="Move Labels up"
			title="Move Labels up"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#arrow-up" />
			</svg>
		</button>
		<button
			class="btn btn-body btn-sm"
			type="button"
			commandfor="tasks"
			command="--next"
			aria-label="Move Labels down"
			title="Move Labels down"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#arrow-down" />
			</svg>
		</button>
		<button
			class="btn btn-body btn-sm"
			type="button"
			draggable="true"
			aria-label="Move Labels"
			title="Move Labels"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#grip-vertical" />
			</svg>
		</button>
	</li>
</ul>
```

| Part                                | On                                                                       | Written by | Meaning                                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------- |
| `draggable="true"`                  | A grip in an item, or the item                                           | You        | Starts the drag, and takes Alt with an arrow key while it holds the focus                   |
| `data-vn-key`                       | Each direct child, under `commit`                                        | You        | A key that no other item of the lists carries                                               |
| `data-vn-hint`                      | The host                                                                 | You        | Text that an empty list shows                                                               |
| `data-vn-grabbed`, `data-vn-insert` | An item                                                                  | Engine     | Moves with the drag; the edge of the drop: `top`, `right`, `bottom`, `left`                 |
| `data-vn-over`                      | The host                                                                 | Engine     | A drag is over the list                                                                     |
| An `output`                         | After the host; after the `table` of a `thead`, `tbody`, or `tfoot` host | Engine     | Speaks each move, and shows the sentence of a refusal under the host; takes no room at rest |
| `disabled`                          | Each command button, under `limited`                                     | Engine     | The press would move nothing                                                                |

| Option      | Attribute                      | Default            | Effect                                                                                                        |
| ----------- | ------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------- |
| `limited`   | `data-vn-limited`, by presence | `false`            | Disables each command button that would move nothing                                                          |
| `layout`    | `data-vn-layout`               | `'linear'`         | `'grid'` for items that wrap into rows                                                                        |
| `selection` | none                           | none               | Returns the selected direct children of `(source)`, which move together where the held item is one of them    |
| `refuse`    | none                           | none               | Returns the sentence that refuses `{ anchor, members, source, target }` from another list, or `undefined`     |
| `commit`    | none                           | none               | Moves `{ anchor, keys, source, target, before, from, to, by }` in your data; returns `true` after it rendered |
| `describe`  | none                           | `describeDragMove` | Status sentence from `{ count, position, total, label }`; the name of the status output from no argument      |
| `on`        | none                           | none               | Listeners `start`, `move`, `end`                                                                              |

| Member                                                                              | Returns              | Effect                                                                                                                    |
| ----------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `refresh()`                                                                         | `void`               | Sets the command buttons again under `limited`; call it after your selection changes, and after you add or remove an item |
| `abort(native)`                                                                     | `void`               | Ends a drag with no move; `true` leaves one by touch or pen                                                               |
| `layout`                                                                            | `'linear' \| 'grid'` | The layout in force                                                                                                       |
| `receive(event, item)`                                                              | `void`               | Takes one input event; leave the call to the plugin                                                                       |
| `command="--previous"`, `command="--next"`, `command="--first"`, `command="--last"` | none                 | From a button in an item: moves it by one place, or to an end                                                             |
| `command="--backward"`, `command="--forward"`                                       | none                 | From a button in an item: moves it to the list before or after                                                            |

| Event           | Cancelable | Detail                                      | Fires                                                                                                                                  |
| --------------- | ---------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `start.vn.drag` | Yes        | `{ anchor, members }`                       | On the list that holds the items, before a drag, a key, or a command                                                                   |
| `move.vn.drag`  | Yes        | `{ anchor, members, source, from, to, by }` | On the list that takes the items, before they move; `by` reads `pointer`, `keyboard`, or `command`                                     |
| `end.vn.drag`   | No         | `{ anchor, members, outcome, reason }`      | On the list that held the items; `outcome` reads `moved`, `unchanged`, or `interrupted`; `reason` holds the sentence of a refused drop |

| Code           | Thrown when                                                                              |
| -------------- | ---------------------------------------------------------------------------------------- |
| `DRAG_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |
| `TREE_LAYOUT`  | `layout` reads `'grid'` on a host whose `VeneerTree` moves rows                          |

After:

- `destroy()`: the status output is gone, each button has its own `disabled` state back, and the order stays.

Rules:

- Compose `createVeneerDragPlugin()` in the scope even where you call the factory: the plugin brings the pointer, the keys, and the commands.
- Refuse an `::after` rule on the host, or on the `table` of a `thead`, `tbody`, or `tfoot` host.
- Where lists share items, give each item `--backward` and `--forward` buttons too.
- Return a whole sentence from `refuse`, and change nothing there: the output shows the sentence, `move.vn.drag` does not fire, and `outcome` reads `unchanged`. While a refused drag is over the list, the list takes `drag-danger` and no drop line.
- Pass `refuse`, beside the plugin's options, in the factory call of the one list that has the rule: a `refuse` of the plugin serves every list.
- Give a draggable item `tabindex="0"`. Write `aria-disabled="true"` on an item that the reader must not move, and leave it out of `selection`: other items still pass it.
- Make a grip a `button`, never an inline `span`: a swipe on the text of an inline grip scrolls and ends the drag.
- Where a finger scrolls the list, write `draggable` on a grip, never on a whole item: a swipe on a `draggable` item drags it.
- Save the order on `end.vn.drag` when `outcome` reads `moved`. Without `commit`, read the list from `members[0].parentElement`; under `commit`, read your data.
- Where a framework renders the lists inside `commit`, pass one `commit` function to every list that shares items, through the plugin. Where Vue renders them, follow `vue.md` § Reorder a list.

## VeneerMenu

| Field     | Value                                                                                     |
| --------- | ----------------------------------------------------------------------------------------- |
| Take when | A right press, the Menu key, or Shift+F10 on a part opens the actions of its menu button  |
| Refuse    | A `contextmenu` handler; an action in that menu alone                                     |
| Create    | `createVeneerMenuPlugin(options)`; no factory                                             |
| Host      | `data-vn-menu` on a `button` with `data-bs-toggle="dropdown"`, beside its `dropdown-menu` |
| Symbols   | `three-dots`                                                                              |

```html
<div class="card" id="manifest" tabindex="0" role="group" aria-label="manifest.pdf">
	<div class="card-body d-flex align-items-center gap-2">
		<span class="flex-grow-1 min-w-0">manifest.pdf</span>
		<div class="dropdown">
			<button
				class="btn btn-body btn-sm"
				type="button"
				data-bs-toggle="dropdown"
				aria-expanded="false"
				aria-label="More"
				title="More"
				data-vn-menu
				data-vn-targets="manifest"
			>
				<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
					<use href="#three-dots" />
				</svg>
			</button>
			<div class="dropdown-menu dropdown-menu-end">
				<button class="dropdown-item" type="button">Rename</button>
			</div>
		</div>
	</div>
</div>
```

| Part | On                            | Written by | Meaning                               |
| ---- | ----------------------------- | ---------- | ------------------------------------- |
| `id` | Each part that opens the menu | You        | The name that `data-vn-targets` lists |

| Option     | Attribute                       | Default | Effect                                                                                            |
| ---------- | ------------------------------- | ------- | ------------------------------------------------------------------------------------------------- |
| `targets`  | `data-vn-targets`               | `[]`    | Parts that open the menu: the attribute lists ids, separated by spaces; the option takes elements |
| `detached` | `data-vn-detached`, by presence | `false` | Opens the menu at the pointer, or at the focus for a key, in the place of the button              |

| Member     | Returns                      | Effect                                                                                      |
| ---------- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| `dropdown` | `BootstrapDropdownInterface` | The Dropdown of the button: open it by `dropdown.show()`, and close it by `dropdown.hide()` |

| Code            | Thrown when                                                                              |
| --------------- | ---------------------------------------------------------------------------------------- |
| `DROPDOWN_MENU` | The button has no `dropdown-menu`                                                        |
| `MENU_OPTIONS`  | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: each part has the browser's own menu back. A Dropdown that the engine built is gone, with its menu closed; one that the button had before stays as it stands.

Rules:

- Compose `createVeneerMenuPlugin()` after `createBootstrapPlugins()` in one scope.
- Keep the button in view, and do the work in each item's own `click`. Write one button and one menu for each record: no event names the part that opened the menu.
- Write `disabled` on the button to give its parts the browser's own menu.
- Close no other menu on a request: the engine closes each one that a press outside it closes.
- Give each part that holds no control `tabindex="0"`, a role, and a name: the focus returns to the part after Escape or an item closes the menu.

## VeneerOverflow

| Field     | Value                                                                        |
| --------- | ---------------------------------------------------------------------------- |
| Take when | A row of tabs, pills, links, or buttons can be wider than its place          |
| Refuse    | Tabs that wrap to a second row; a copy of an item in the menu                |
| Create    | `createVeneerOverflow(host, options)`; `createVeneerOverflowPlugin(options)` |
| Host      | `data-vn-overflow` on the row                                                |

```html
<nav class="nav nav-pills gap-1" aria-label="Records" data-vn-overflow>
	<a class="nav-link" aria-current="page" href="#parcels">Parcels</a>
	<a class="nav-link" href="#claims">Claims</a>
	<div class="dropdown" data-vn-overflow-more hidden>
		<button
			class="nav-link dropdown-toggle"
			type="button"
			data-bs-toggle="dropdown"
			data-bs-return-focus="true"
			aria-expanded="false"
		>
			More
		</button>
		<div class="dropdown-menu dropdown-menu-end"></div>
	</div>
</nav>
```

| Part                     | On                        | Written by | Meaning                                                                                            |
| ------------------------ | ------------------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `data-vn-overflow-more`  | The last child of the row | You        | Holds the More button and a `dropdown-menu`; leave that menu empty, and write `hidden` on the part |
| `hidden`                 | The More part             | Engine     | Removed while an item stands behind More                                                           |
| `active`, `aria-current` | The More button           | Engine     | The current item stands behind More                                                                |

| Option   | Attribute                              | Default | Effect                                                                                        |
| -------- | -------------------------------------- | ------- | --------------------------------------------------------------------------------------------- |
| `pinned` | `data-vn-overflow-pinned`, by presence | `false` | The current item stays in the row: the other items fold from the end first, and it folds last |
| `on`     | none                                   | none    | Listener `change`                                                                             |

| Member | Returns               | Effect                                      |
| ------ | --------------------- | ------------------------------------------- |
| `hold` | `VeneerHoldInterface` | Owns what the engine wrote on the More part |

| Event                | Cancelable | Detail      | Fires                                                                |
| -------------------- | ---------- | ----------- | -------------------------------------------------------------------- |
| `change.vn.overflow` | No         | `{ count }` | After the count of items behind More changed, the first fit included |

| Code               | Thrown when                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `OVERFLOW_ANATOMY` | No child carries `data-vn-overflow-more`, or it lacks a `data-bs-toggle="dropdown"` or a `dropdown-menu` |
| `OVERFLOW_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states                 |

After:

- `destroy()`: every item stands in the row with its classes, and the More part is as you wrote it.

Rules:

- Compose `createVeneerOverflowPlugin()` after `createBootstrapPlugins()` in one scope.
- Write the More part of a `ul` as `li class="nav-item dropdown"`, with `role="presentation"` on it and on its menu under a `tablist`. Leave `nav-item` out in a `nav`.
- Find an item by its `id`, never by its place or its classes: the engine changes both in the menu.
- Add `text-nowrap` to a row of buttons in a `d-flex`, and give each button a word: the menu shows the word.
- Write `data-vn-rove` beside it on a toolbar: the arrow keys reach More.
- For a current item that stays in sight, write `data-vn-overflow-pinned` on the row: an item that becomes current in the menu moves into the row.
- After your script inserts an item in the row or replaces one, call nothing: the engine fits the row again, and an inserted item keeps its place in the order while others stand behind More.
- Under Vue, write a keyed `v-for` and a `v-if` on the items, with no `:key` on the row and no watcher for the focus.

## VeneerRove

| Field     | Value                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Take when | One Tab stop serves a whole toolbar or menu bar, and the arrow keys move in it                           |
| Refuse    | `tabindex` writes of your own, but for one `0` on the first Tab stop; a `tablist`: take Bootstrap's tabs |
| Create    | `createVeneerRovePlugin(options)`; no factory                                                            |
| Host      | `data-vn-rove` on a named element with a `role`, such as `toolbar` or `menubar`                          |

```html
<div class="btn-toolbar gap-2" role="toolbar" aria-label="Label text" data-vn-rove>
	<button class="btn btn-body active" type="button" data-bs-toggle="button" aria-pressed="true">
		Bold
	</button>
	<button class="btn btn-body" type="button" data-bs-toggle="button" aria-pressed="false">
		Italic
	</button>
</div>
```

| Part                          | On                     | Written by | Meaning                                                     |
| ----------------------------- | ---------------------- | ---------- | ----------------------------------------------------------- |
| `aria-orientation="vertical"` | The host               | You        | Up and Down move in the place of Left and Right             |
| `aria-disabled="true"`        | An item                | You        | Stays in the order of the keys; a `disabled` item leaves it |
| `tabindex`                    | Every item but a field | Engine     | `0` on the Tab stop, `-1` on the rest                       |

| Option | Attribute                        | Default | Effect                                    |
| ------ | -------------------------------- | ------- | ----------------------------------------- |
| `wrap` | `data-vn-rove-wrap`, by presence | `false` | An arrow key at one end goes to the other |

| Member    | Returns                                         | Effect                                                   |
| --------- | ----------------------------------------------- | -------------------------------------------------------- |
| `current` | `HTMLElement \| undefined`                      | The item that holds the Tab stop                         |
| `holds`   | `ReadonlyMap<HTMLElement, VeneerHoldInterface>` | The owner of the `tabindex` of each item, by its element |

| Code           | Thrown when                                                                              |
| -------------- | ---------------------------------------------------------------------------------------- |
| `ROVE_ANATOMY` | The host has no `role`                                                                   |
| `ROVE_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: each `tabindex` is back, and an open menu stays open.

Rules:

- Compose `createVeneerRovePlugin()` after `createBootstrapPlugins()` in one scope.
- Write `data-bs-toggle="button"` on a button that holds a state: the engine writes no `aria-pressed`.
- Take `role="menubar"` only where every item is a `dropdown` toggle. Write `role="menuitem"`, `aria-haspopup="menu"`, and `data-bs-return-focus="true"` on each toggle, `role="menu"` with a name on its `dropdown-menu`, `role="menuitem"` on each `dropdown-item`, and `role="none"` on each `dropdown` and `li`.
- Put a text field, a `select`, a range, or a radio last in the bar: it keeps its own keys and its own Tab stop.

## VeneerToaster

| Field     | Value                                                                                                                                                                              |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | A result has no place beside its control, or results arrive in a burst                                                                                                             |
| Refuse    | A toast for an error that needs action: write it in the page or the dialog; a timer of your own for a toast; a padding utility on a fixed host; a `role` or `aria-live` on a toast |
| Create    | `createVeneerToaster(host, options)`; `createVeneerToasterPlugin(options)`                                                                                                         |
| Host      | `data-vn-toaster` on the `toast-container`                                                                                                                                         |

```html
<div
	class="toast-container position-fixed bottom-0 end-0 align-items-end"
	role="group"
	aria-label="Receipts"
	data-vn-toaster
>
	<template data-vn-toast="receipt">
		<div class="toast bg-body" aria-atomic="true">
			<div class="d-flex align-items-center">
				<div class="toast-body me-auto" data-vn-toast-text></div>
				<button
					class="btn-close me-2"
					type="button"
					data-bs-dismiss="toast"
					aria-label="Close"
					title="Close"
				></button>
			</div>
		</div>
	</template>
	<p class="badge text-bg-secondary" data-vn-toaster-more></p>
</div>
```

| Part                                        | On                              | Written by | Meaning                                                                                         |
| ------------------------------------------- | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `data-vn-toast`                             | A direct `template` of the host | You        | One look that holds one `toast`; its value is the `template` of a push                          |
| `data-vn-toast-text`, `data-vn-toast-title` | An element of the template      | You        | Receives `text`, required; receives `title`                                                     |
| `data-vn-toast-arrivals`                    | An element of the template      | You        | Receives the arrivals of a `key`, from the second push                                          |
| `data-vn-toast-time`                        | An element of the template      | You        | Draws the time left                                                                             |
| `data-vn-toaster-more`                      | A direct child of the host      | You        | Receives the words for the queued toasts                                                        |
| `data-vn-severity`, `data-vn-silent`        | A `toast` that you author       | You        | `alert` speaks at once and counts outside `limit`; speaks nothing                               |
| `data-vn-toaster-queued`, `data-vn-paused`  | The host                        | Engine     | How many toasts wait; every timer rests, as while the pointer or a keyboard focus is on a toast |
| An `output` and a `role="alert"` part       | The host                        | Engine     | Speak each toast but a silent one                                                               |
| `--vn-toaster-size`                         | The root                        | Engine     | How far a fixed stack at the foot of the view reaches up: the sheet keeps the page clear of it  |

| Option      | Attribute                        | Default                | Effect                                                                                     |
| ----------- | -------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------ |
| `limit`     | `data-vn-limit`                  | `3`                    | Most status toasts that show together                                                      |
| `delay`     | `data-vn-delay`                  | `5000`                 | Milliseconds for a toast that carries no delay                                             |
| `order`     | `data-vn-order`                  | `'ascending'`          | `'descending'` puts a pushed toast first                                                   |
| `swipeable` | `data-vn-swipeable`, by presence | `false`                | On a touch screen, a sideways swipe by a finger or a pen dismisses                         |
| `shortcut`  | `data-vn-shortcut`               | none                   | One letter or digit; Control or Meta with it moves the focus into the stack and back       |
| `overlay`   | `data-vn-overlay`, by presence   | `false`                | Holds arrivals and timers while a dialog, a drawer, or a full-screen part covers the stack |
| `describe`  | none                             | `describeToasterCount` | Words for the queued toasts, from `(count)`                                                |
| `on`        | none                             | none                   | Listeners `admit`, `release`                                                               |

| Member         | Returns                                             | Effect                                                                                                                                                                           |
| -------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `push(input)`  | `HTMLElement \| undefined`                          | Queues a toast, or rewrites the one of the same `key`; `input` takes `text`, and `title`, `template`, `delay`, `autohide`, `severity` (`'status'` or `'alert'`), `silent`, `key` |
| `clear()`      | `void`                                              | Drops every queued toast and hides every shown one                                                                                                                               |
| `toasts`       | `ReadonlyMap<HTMLElement, BootstrapToastInterface>` | The queued and the shown toasts with their controllers                                                                                                                           |
| `swipes`       | `ReadonlyMap<HTMLElement, BootstrapSwipeInterface>` | The swipe controller of each toast, under `swipeable`                                                                                                                            |
| `holds`        | `ReadonlyMap<HTMLElement, VeneerHoldInterface>`     | The owner of what the engine wrote on each toast, by its element                                                                                                                 |
| `hold`, `room` | `VeneerHoldInterface`                               | The owners of what the engine wrote on the stack and on the root                                                                                                                 |

| Event                | Cancelable | Detail              | Fires                                                                                                        |
| -------------------- | ---------- | ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `admit.vn.toaster`   | Yes        | `{ toast }`         | Before a toast shows; prevented, a pushed one is removed                                                     |
| `release.vn.toaster` | No         | `{ toast, reason }` | After a toast hid, or `clear()` dropped it; `reason` reads `delay`, `dismiss`, `escape`, `swipe`, or `clear` |

| Code              | Thrown when                                                                                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TOASTER_ANATOMY` | A push finds no `template` of its name, or one that lacks a single `toast` with `data-vn-toast-text`                                                                                                                                                         |
| `TOASTER_OPTIONS` | `limit` is no whole number from `1`; a `delay` is under `0` or not finite; `order` is neither `ascending` nor `descending`; `shortcut` is not one letter or digit; a `severity` is neither `status` nor `alert`; `on` is of another form than its row states |

After:

- `destroy()`: each pushed toast is gone, each authored one stays, and the host is as you wrote it, except that an authored toast that was refused or released before keeps no `show`.

Rules:

- Boot the scope with `createBootstrapPlugins()`, under the factory as under the plugin.
- Author one stack for the page, with one template for each look, and a second one only inside a dialog that raises results of its own. Write `data-vn-overlay` where the page opens a `modal` or an `offcanvas`.
- Pass `autohide: false` to keep a toast until it is dismissed. Pass `delay` to end an alert, or a toast that holds a control beside its close button.
- Pass one `key` to turn work that waits into its result in the same toast.
- For `Undo`, write one more `template` with a `button` beside `data-vn-toast-text`, push it by `template` with a `delay`, and hear the `click` of that button on the element that `push` returns. In the `click` of `Undo`, call `toasts.get(toast)?.hide()`.
- Where the page can put the thing back, run the action at the press, and put the thing back in the `click` of `Undo`. Where a server or a send cannot take the action back, hold that call until `release.vn.toaster` names the toast, and make it only where your `Undo` handler recorded no press for that toast. After `destroy()`, a prevented `admit.vn.toaster` or `show.bs.toast`, or a removal by your script, no `release.vn.toaster` comes: make or drop the held call there yourself. Give each `Undo` toast a `key` of its own, or none.
- Put `data-vn-toast-text` on a `span` beside a button or a glyph, never around it. Give an alert a glyph.
- Write no width for a phone. Under `sm`, a `position-fixed` stack takes the full width of the view, and each toast the width inside its padding.

## VeneerTree

| Field     | Value                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Take when | Nested rows have many levels, load late, carry checks, move, or need the arrow keys                      |
| Refuse    | Arrow keys of your own; a nested list in the host; two levels with few entries: take `details` in a `ul` |
| Create    | `createVeneerTree(host, options)`; `createVeneerTreePlugin(options)`                                     |
| Host      | `data-vn-tree` on a named element with `role="tree"`                                                     |

```html
<div class="list-group" role="tree" aria-label="Folders" data-vn-tree>
	<div
		class="list-group-item list-group-item-action"
		role="treeitem"
		aria-level="1"
		aria-expanded="true"
	>
		Projects
	</div>
	<a
		class="list-group-item list-group-item-action"
		role="treeitem"
		aria-level="2"
		aria-current="page"
		href="#brief"
		>Brief</a
	>
</div>
```

| Part                                  | On                                       | Written by | Meaning                                                |
| ------------------------------------- | ---------------------------------------- | ---------- | ------------------------------------------------------ |
| `role="treeitem"`                     | Each direct child of the host            | You        | One row; its children follow it as the next rows       |
| `aria-level`                          | Each row                                 | You        | Depth from `1`; a child is one deeper than its parent  |
| `aria-expanded="true"`                | A parent row                             | You        | Starts open; a parent without it starts closed         |
| `data-vn-lazy`                        | A row with no children in the page       | You        | Asks for its children by `request.vn.tree` as it opens |
| `data-vn-container`                   | An empty row                             | You        | Takes children in a move                               |
| `data-vn-current`                     | A row                                    | Engine     | Holds the Tab stop                                     |
| `aria-setsize`, `aria-posinset`       | Each row                                 | Engine     | Its place among its siblings                           |
| `aria-checked`                        | A row with a checkbox, under `checkable` | Engine     | The state of the checkbox                              |
| `aria-busy`                           | A `data-vn-lazy` row                     | Engine     | A request runs                                         |
| `tabindex="-1"`, `aria-hidden="true"` | The checkbox of a row, under `checkable` | Engine     | The row holds the Tab stop and speaks the state        |
| An `output`                           | After the host, under `reorder`          | Engine     | Speaks each move                                       |

| Option      | Attribute                        | Default        | Effect                                                                                                                                                               |
| ----------- | -------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reorder`   | `data-vn-reorder`, by presence   | none           | Moves branches; `depth` is the deepest level; `refuse` takes `(move)` and refuses it by `true`; `describe` writes the status sentence, `describeTreeMove` by default |
| `checkable` | `data-vn-checkable`, by presence | `false`        | Keeps the checkbox of each parent and those of the rows under it in step                                                                                             |
| `match`     | none                             | `computeMatch` | Decides which rows a filter shows, from `(node, query)`                                                                                                              |
| `on`        | none                             | none           | Listeners `request`, `load`, `error`, `filter`, `move`, `change`, `check`                                                                                            |

| Member                                                                                  | Returns                    | Effect                                                                                                                      |
| --------------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `current`                                                                               | `HTMLElement \| undefined` | The row that holds the Tab stop                                                                                             |
| `activate(node)`, `reveal(node)`                                                        | `boolean`                  | Focuses a row that shows; opens every parent of a row                                                                       |
| `expand(node)`, `collapse(node)`                                                        | `boolean`                  | Opens a parent or asks for its children; closes it                                                                          |
| `filter(query)`                                                                         | `void`                     | Shows the rows that match, with their parents; a blank text ends it                                                         |
| `admits(node, placement)`, `move(node, placement)`                                      | `boolean`                  | Tests a move; moves a branch under `placement.parent`, before `placement.before` or last                                    |
| `refresh()`                                                                             | `void`                     | Reads the levels and the checks again                                                                                       |
| `command="--previous"`, `command="--next"`, `command="--indent"`, `command="--outdent"` | none                       | Under `reorder`: moves the branch of the Tab stop by one place or one level; a button in a row moves the branch of that row |

| Event             | Cancelable | Detail                                                      | Fires                                                                   |
| ----------------- | ---------- | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| `request.vn.tree` | Yes        | `{ node, signal, respond }`                                 | As a `data-vn-lazy` row opens                                           |
| `load.vn.tree`    | No         | `{ node, children }`                                        | After the children stand in the tree                                    |
| `error.vn.tree`   | No         | `{ node, error }`                                           | After a request failed, or a change of the rows left the levels invalid |
| `filter.vn.tree`  | No         | `{ query, count, partial }`                                 | After a filter; `partial` reads `true` while a lazy row is not loaded   |
| `move.vn.tree`    | Yes        | `{ node, members, source, target, level, position, total }` | Before a branch moves                                                   |
| `change.vn.tree`  | No         | `{ node, members, source, target, level, position, total }` | After a branch moved                                                    |
| `check.vn.tree`   | No         | `{ node, leaves }`                                          | After a press on a checkbox; `leaves` holds the checked end rows        |

| Code            | Thrown when                                                                                                                                                                               |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TREE_ANATOMY`  | The host lacks `role="tree"`, or a `role="treeitem"` is no direct child of it                                                                                                             |
| `TREE_LEVEL`    | An `aria-level` is no whole number from `1`, or skips a level                                                                                                                             |
| `TREE_OPTIONS`  | An option stands in no `Option` row, its value is of another form than its row states, or `depth` is no whole number from `1`                                                             |
| `TREE_LAYOUT`   | The host takes `reorder` and the grid layout of `VeneerDrag`                                                                                                                              |
| `TREE_CHILDREN` | Never: `error.vn.tree` carries it when a response holds a row twice, a row that still has a parent, a row of another document, a row that holds another row, or an element that is no row |

After:

- `reset` of the form, under `data-vn-checkable`: the boxes and their parents are back, with no `check.vn.tree`. Count the checked boxes of the end rows again in a task after the `reset` event.
- `destroy()`: the loaded rows and the status output are gone, and the attributes are back. The moved order, the `aria-level` of each moved row, and the checks stay.

Rules:

- Write a place as an `a` row, with `aria-current="page"` and no `active` on the present one. Act in the `click` of any other row: Enter clicks a row too. Move `aria-current="true"` to a chosen row in that `click`: the engine writes neither that attribute nor `aria-selected`.
- Write `aria-disabled="true"` on a row that must not open, check, or move.
- Call `respond(children)` inside the `request.vn.tree` listener, with the detached `role="treeitem"` rows of the next level alone or a promise of them, and pass `signal` to the source. Leave `aria-expanded="true"` off a `data-vn-lazy` row. Write the wait and the fault in a `role="status"` line of your own.
- Offer the four commands as buttons, under `data-vn-reorder`. Alt with an arrow key on the row does the same. Write `disabled` on the buttons during a filter: a filter refuses every move until it ends.
- Write each row that moves to another parent in the page: a loaded row stays under its own. Return the name of the `output` from `describe` when it takes no move.
- For a drag under `data-vn-reorder`, add `data-vn-drag` to the host, `createVeneerDragPlugin()` to the scope, and to each row `d-flex align-items-center` and a last `span class="btn btn-body btn-sm ms-auto"` with `draggable="true"`, `aria-hidden="true"`, and the `grip-vertical` icon.
- Put one `form-check-input` in each row under `data-vn-checkable`, with a `name` and a `value` on the end rows alone. Call `refresh()` after your script writes one.
- Add `tree-lines` to the host for lines between the levels.
