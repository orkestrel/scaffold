# Content engines

## Before a card

- Write what the reader must hear on a status line of your own.

## VeneerFollow

| Field     | Value                                                                               |
| --------- | ----------------------------------------------------------------------------------- |
| Take when | A log or a chat grows, and its last line must stay in view                          |
| Refuse    | A `scrollTop` write on each line; a jump to the end under a reader of earlier lines |
| Create    | `createVeneerFollow(host, options)`; `createVeneerFollowPlugin(options)`            |
| Host      | `data-vn-follow` on the element that scrolls                                        |
| Symbols   | `arrow-down`, `chat`, `send`                                                        |

```html
<div
	class="overflow-auto svh-25 border rounded p-3"
	id="log"
	role="log"
	aria-label="Log"
	tabindex="0"
	data-vn-follow
>
	<p>The manifest arrived.</p>
	<p>The seal matches.</p>
	<div data-vn-follow-end></div>
</div>
<button
	class="btn btn-body btn-sm d-inline-flex align-items-center gap-2 mt-2"
	type="button"
	commandfor="log"
	command="--follow"
>
	<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
		<use href="#arrow-down" /></svg
	>Follow
</button>
```

| Part                 | On                                         | Written by | Meaning                      |
| -------------------- | ------------------------------------------ | ---------- | ---------------------------- |
| `data-vn-follow-end` | An empty `div`, the last child of the host | You        | The end that stays in view   |
| `data-vn-anchored`   | The host                                   | Engine     | The log rests at its end     |
| `tabindex="-1"`      | A host with no `tabindex`                  | Engine     | Lets `jump()` focus the host |
| `hidden`             | Each `--follow` button outside the host    | Engine     | The log rests at its end     |

| Option | Attribute | Default | Effect                      |
| ------ | --------- | ------- | --------------------------- |
| `on`   | none      | none    | Listeners `follow`, `leave` |

| Member               | Returns               | Effect                                             |
| -------------------- | --------------------- | -------------------------------------------------- |
| `anchored`           | `boolean`             | The log rests at its end                           |
| `jump()`             | `void`                | Scrolls to the end and moves the focus to the host |
| `hold`               | `VeneerHoldInterface` | Owns what the engine wrote                         |
| `command="--follow"` | none                  | Runs `jump()`, with the plugin in the scope        |

| Event                                 | Cancelable | Detail | Fires                                                     |
| ------------------------------------- | ---------- | ------ | --------------------------------------------------------- |
| `follow.vn.follow`, `leave.vn.follow` | No         | `{}`   | After the log came to its end; after the log left its end |

| Code             | Thrown when                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `FOLLOW_ANATOMY` | The host lacks `data-vn-follow`, or its last child lacks `data-vn-follow-end`            |
| `FOLLOW_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: the `hidden` of each button and the `tabindex` of the host are as you wrote them, and the scroll keeps its place.

Rules:

- Insert each entry before the `data-vn-follow-end` element, the oldest first: a log at its end follows with no call of yours.
- Write no scroll at load: the log opens at its end, and fires no `follow.vn.follow` for it.
- Put the `--follow` button outside the host: the engine hides no button inside it.
- Write `role="log"` where each entry must be spoken, and `role="region"` where a status line speaks for it: the engine writes no role and no `aria-live`.
- After the reader sends a message, call `host.scrollTo({ top: host.scrollHeight })`: `jump()` takes the focus from the field.

## VeneerPlayer

| Field     | Value                                                                                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | Sound or video needs a track list, or controls of the page's look                                                                                                                 |
| Refuse    | A `play()` or `keydown` handler of your own; a video with no captions; a file that starts by itself; one file that the browser's controls serve: write `controls`, with no engine |
| Create    | `createVeneerPlayer(host, options)`; `createVeneerPlayerPlugin(options)`                                                                                                          |
| Host      | `data-vn-player` on an element that wraps one `audio` or `video` and its parts                                                                                                    |
| Symbols   | `skip-start-fill`, `play-fill`, `pause-fill`, `skip-end-fill`                                                                                                                     |

```html
<div class="vstack gap-3" id="alarms" data-vn-player>
	<audio controls preload="metadata" src="door-open.mp3"></audio>
	<div class="list-group" role="group" aria-label="Alarms" data-vn-player-tracks>
		<a class="list-group-item list-group-item-action" href="door-open.mp3">Door open</a>
		<a class="list-group-item list-group-item-action" href="cargo-warm.mp3">Cargo too warm</a>
	</div>
	<div class="d-flex align-items-center gap-2">
		<span class="font-monospace small" data-vn-player-elapsed>0:00</span>
		<input class="form-range" type="range" value="0" aria-label="Time" data-vn-player-seek />
		<span class="font-monospace small text-nowrap" data-vn-player-duration>-:--</span>
	</div>
	<div class="d-flex gap-2">
		<button
			class="btn btn-body"
			type="button"
			commandfor="alarms"
			command="--previous"
			aria-label="Previous"
			title="Previous"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#skip-start-fill" />
			</svg>
		</button>
		<button
			class="btn btn-body"
			type="button"
			commandfor="alarms"
			command="--play"
			aria-label="Play"
			title="Play"
		>
			<span class="tab-content level"
				><span class="tab-pane active"
					><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
						<use href="#play-fill" /></svg></span
				><span class="tab-pane"
					><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
						<use href="#pause-fill" /></svg></span
			></span>
		</button>
		<button
			class="btn btn-body"
			type="button"
			commandfor="alarms"
			command="--next"
			aria-label="Next"
			title="Next"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#skip-end-fill" />
			</svg>
		</button>
	</div>
</div>
```

| Part                                                | On                                                                    | Written by | Meaning                                                                                                                                                                                                               |
| --------------------------------------------------- | --------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-vn-player-tracks`                             | An element that holds links                                           | You        | The track list: a press on a link plays its file                                                                                                                                                                      |
| `data-vn-player-seek`                               | An `input` with `type="range"`                                        | You        | Shows and moves the time                                                                                                                                                                                              |
| `data-vn-player-volume`                             | An `input` with `type="range"`                                        | You        | Shows and sets the volume; write `value="100"`                                                                                                                                                                        |
| `data-vn-player-elapsed`, `data-vn-player-duration` | An element for each                                                   | You        | Receives the time, as `1:05`; receives the length, or `-:--` while it is unknown                                                                                                                                      |
| `data-vn-player-captions`                           | An element                                                            | You        | Receives the lines of the `captions` or `subtitles` track that is on; `--captions` turns on the one that was on last, or the first. Without the part, and in a picture-in-picture window, the browser draws the lines |
| `hidden`                                            | The `data-vn-player-captions` part                                    | Engine     | No line shows                                                                                                                                                                                                         |
| `aria-current="true"`                               | The link of the loaded track                                          | Engine     | The file that the media holds                                                                                                                                                                                         |
| `aria-pressed`, `active`                            | The `--play`, `--mute`, and `--captions` buttons                      | Engine     | The media plays; the sound is off; the captions are on                                                                                                                                                                |
| `aria-disabled="true"`                              | The `--previous`, `--next`, and `--captions` buttons                  | Engine     | No track stands on that side; the media has no caption track                                                                                                                                                          |
| `max`, `value`, `aria-valuetext`, `disabled`        | The seek range, and the volume range for `value` and `aria-valuetext` | Engine     | The time and the volume; the seek range is disabled while the length is unknown                                                                                                                                       |
| `controls`                                          | The media                                                             | Engine     | Removed while the engine lives                                                                                                                                                                                        |

| Option      | Attribute                               | Default | Effect                                                                                                 |
| ----------- | --------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| `exclusive` | `data-vn-player-exclusive`, by presence | `false` | Pauses this player when another sound or video of the page starts; write it on each player of the page |
| `on`        | none                                    | none    | Listeners `play`, `change`, `end`, `track`, `error`                                                    |

| Member                                     | Returns               | Effect                                                                                                                              |
| ------------------------------------------ | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `media`                                    | `HTMLMediaElement`    | The `audio` or the `video`; set the speed by its `playbackRate` and its `defaultPlaybackRate`: a track that loads takes the default |
| `active`                                   | `boolean`             | The media plays                                                                                                                     |
| `play()`                                   | `Promise<void>`       | Asks for a start; never rejects: a refusal fires `error.vn.player`                                                                  |
| `pause()`                                  | `void`                | Pauses and keeps the time                                                                                                           |
| `hold`                                     | `VeneerHoldInterface` | Owns the attributes and classes that the engine wrote                                                                               |
| `command="--play"`                         | none                  | Plays or pauses                                                                                                                     |
| `command="--mute"`                         | none                  | Turns the sound off or on                                                                                                           |
| `command="--captions"`                     | none                  | Turns the captions on or off                                                                                                        |
| `command="--previous"`, `command="--next"` | none                  | Loads the track before or after, and plays it only while the media plays                                                            |

| Event              | Cancelable | Detail       | Fires                                                                               |
| ------------------ | ---------- | ------------ | ----------------------------------------------------------------------------------- |
| `play.vn.player`   | Yes        | none         | Before the engine starts the media; prevented, the media stays paused               |
| `change.vn.player` | No         | `{ active }` | After the media started or paused, whatever caused it                               |
| `track.vn.player`  | No         | `{ track }`  | After another file of the track list began to load; `track` is its link             |
| `end.vn.player`    | No         | none         | After the media reached its end; no next track loads                                |
| `error.vn.player`  | No         | `{ error }`  | After the browser refused a start, a file failed to load, or `play()` found no file |

| Code             | Thrown when                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `PLAYER_ANATOMY` | The host holds no `audio` and no `video`, or more than one                               |
| `PLAYER_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: the browser's controls and the text and attributes of the parts return, and the media plays on.

Rules:

- Keep `controls` on the media: it serves until the engine starts. Write its `src` as the `href` of one track.
- Write every track link before you create the player.
- On `change.vn.player`, move `active` to the `tab-pane` of `pause-fill` where `detail.active` reads `true`, and back where it reads `false`.
- Give a video `playsinline`, an `aria-label`, and `<track kind="captions" srclang="en" label="English" src="dock.vtt" default />`. Stand it and `<div class="video-caption"><p data-vn-player-captions></p></div>` in one `ratio ratio-16x9`.
- Name these keys in the help of the page, and bind none of them on the host: with the focus in it, `k` or Space plays or pauses, Left and Right move the time by 5 seconds, and Up and Down move the volume by 5 percent; a button keeps Space, a range its arrow keys, and a text field each key.

## VeneerPopout

| Field     | Value                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------ |
| Take when | The reader works in another program, and one part must stay over its window                      |
| Refuse    | `window.open()`                                                                                  |
| Create    | `createVeneerPopout(host, options)`; `createVeneerPopoutPlugin(options)`                         |
| Host      | The `video`, or any other element, whose `id` a `--popout` button names; no attribute of its own |
| Symbols   | `pip`                                                                                            |

```html
<section class="card shadow-sm" id="steps" aria-labelledby="steps-title">
	<div class="card-body">
		<div class="d-flex align-items-center gap-2 mb-3">
			<h2 class="h5 flex-grow-1 mb-0" id="steps-title">Loading</h2>
			<button
				class="btn btn-body btn-sm"
				type="button"
				commandfor="steps"
				command="--popout"
				aria-label="Small window"
				title="Small window"
			>
				<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
					<use href="#pip" />
				</svg>
			</button>
		</div>
		<p class="mb-0">Seal the doors before the truck leaves.</p>
	</div>
</section>
```

| Part                     | On                                          | Written by | Meaning                             |
| ------------------------ | ------------------------------------------- | ---------- | ----------------------------------- |
| `aria-pressed`, `active` | Each `--popout` button with no other `role` | Engine     | The host stands in the small window |
| `hidden`                 | Each `--popout` button with no other `role` | Engine     | The browser offers no small window  |

| Option | Attribute | Default | Effect                                       |
| ------ | --------- | ------- | -------------------------------------------- |
| `on`   | none      | none    | Listeners `enter`, `exit`, `change`, `error` |

| Member               | Returns               | Effect                                             |
| -------------------- | --------------------- | -------------------------------------------------- |
| `active`             | `boolean`             | The host stands in the small window                |
| `enter()`, `exit()`  | `Promise<void>`       | Moves the host out; moves it back; neither rejects |
| `toggle()`           | `Promise<void>`       | Runs `enter()` or `exit()` by `active`             |
| `hold`               | `VeneerHoldInterface` | Owns what the engine wrote on the buttons          |
| `command="--popout"` | none                  | Runs `toggle()`                                    |

| Event                               | Cancelable | Detail       | Fires                                                                                                             |
| ----------------------------------- | ---------- | ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `enter.vn.popout`, `exit.vn.popout` | Yes        | none         | Before a move out; before a move back; prevented, the host stays. A window that the reader closes fires no `exit` |
| `change.vn.popout`                  | No         | `{ active }` | After a move, a window that the reader closed included                                                            |
| `error.vn.popout`                   | No         | `{ error }`  | After the browser refused a move, or offers no small window                                                       |

| Code             | Thrown when                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `POPOUT_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: a moved element returns to its place, where the page still holds that place; a video that stays in the page stays in its window.

Rules:

- Write the button in the markup before `load`: the plugin starts the host of each `--popout` button at boot. For a button that you insert later, call `start(element)` by `scope.md` § Boot a scope. Where its host already has a controller, call `destroy()` on that controller first: a controller hides only the buttons that stand in the page at its start.
- Put the button in a host that moves whole, such as the whole player for sound, and beside a `video`.
- Call `enter()` in the handler of a press: the browser refuses it without a recent press.
- Offer a host other than a `video` only on a page that stands in no frame.
- Reach a part of the host by `host.querySelector()`, and hear its events by `on`, never by `document`: the host leaves the page's document.
- Leave out of the host each `data-bs-toggle`, `data-bs-dismiss`, `data-bs-slide`, and `data-bs-slide-to` part, each `data-vn-drag` list, and each `--clear`, `--copy`, `--follow`, `--fullscreen`, `--mode`, and `--wake` button: the scope hears no press in the small window.
- Before the move, write in the host each icon that the small window shows, and hide the ones that wait: the engine copies the symbols of those icons alone.
- Where the page removed the place of a host in the small window, insert the host yourself after its return: it comes back with no parent.
- Where a player of the host starts in the small window, call `pause()` on each other player of the page on its `play.vn.player`.
- For a `data-vn-confirm` button that you render between `enter.vn.popout` and the return, call `createVeneerConfirm(button)`: without it, the first press acts. The plugin gates every earlier one inside the host where the root of its scope is the host or stands around it.
- In a scope whose root stands inside the host, call `createVeneerConfirm(button)` for each `data-vn-confirm` button that you render after boot.

## VeneerResizer

| Field     | Value                                                                                                                                                                                         |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | Values of a table are cut or wrap, and the reader sets the widths                                                                                                                             |
| Refuse    | A pointer handler of your own; a separator in the last column; a separator in, or directly before, a cell with `colspan`; a `rowspan` cell of an earlier header row that reaches the last row |
| Create    | `createVeneerResizer(table, options)`; `createVeneerResizerPlugin(options)`                                                                                                                   |
| Host      | `data-vn-resizer` on a `table` with a `thead`                                                                                                                                                 |

```html
<div class="table-responsive position-relative">
	<table class="table text-nowrap mb-0" aria-label="Loads" data-vn-resizer>
		<thead>
			<tr>
				<th scope="col">Load<span data-vn-separator aria-label="Load column width"></span></th>
				<th scope="col">Destination</th>
			</tr>
		</thead>
		<tbody>
			<tr>
				<td>NL-4108</td>
				<td>Rotterdam</td>
			</tr>
		</tbody>
	</table>
</div>
```

| Part                                                                                                        | On                                                   | Written by | Meaning                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-vn-separator`                                                                                         | A direct child of a cell in the last header row      | You        | The edge between this column and the next one that shows; needs `aria-label` or `aria-labelledby`; `aria-disabled="true"` refuses each change by this separator, or, on the table, every change |
| `role`, `tabindex`, `aria-orientation`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext` | Each separator                                       | Engine     | The role, the place in the tab order, and the percent of the column                                                                                                                             |
| `width` in `style`                                                                                          | Each cell of the last header row                     | Engine     | The percent of the column, from the first change on                                                                                                                                             |
| `data-vn-captured`                                                                                          | The table and the separator                          | Engine     | A pointer holds a separator                                                                                                                                                                     |
| `aria-label`                                                                                                | A header cell that holds a separator and has no name | Engine     | The text of the cell                                                                                                                                                                            |

| Option | Attribute | Default | Effect                                                                   |
| ------ | --------- | ------- | ------------------------------------------------------------------------ |
| `min`  | none      | `48`    | Narrowest column in pixels; no column narrows past its content           |
| `step` | none      | `2`     | Percent of the row that Left or Right moves; Home and End go to the ends |
| `on`   | none      | none    | Listeners `start`, `resize`, `change`, `end`                             |

| Member                 | Returns                          | Effect                                                                                                                                                                                                                                                                         |
| ---------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `resize(column, size)` | `boolean`                        | Sets the column at an index from `0` to a percent of the row; the next column that shows gives the rest. `false` where no width changes, while a pointer holds a separator, while the table or the separator is hidden or refuses changes, and in a listener of its own events |
| `clear()`              | `boolean`                        | Returns the authored widths, as Enter and a double press on a separator do. `false` at the authored widths, while a pointer holds a separator, while the table is hidden or refuses changes, and in a listener of its own events                                               |
| `sizes`                | `readonly number[] \| undefined` | The percent of each column; `undefined` for the authored widths                                                                                                                                                                                                                |
| `captured`             | `boolean`                        | A pointer holds a separator                                                                                                                                                                                                                                                    |

| Event               | Cancelable | Detail                | Fires                                                                                                                                     |
| ------------------- | ---------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `start.vn.resizer`  | Yes        | `{ column }`          | As a pointer presses a separator, before a drag; prevented, none starts                                                                   |
| `resize.vn.resizer` | Yes        | `{ from, to, by }`    | Before each change but the one by `restore`; `from` and `to` read as `sizes`, and `by` as in § VeneerSplitter; prevented, the widths stay |
| `change.vn.resizer` | No         | `{ from, to, by }`    | After each change                                                                                                                         |
| `end.vn.resizer`    | No         | `{ column, aborted }` | After each drag, and after a press with no drag; `aborted` reads `true` where Escape or an interruption ended the press or the drag       |

| Code              | Thrown when                                                                                                                                                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RESIZER_ANATOMY` | The host is no `table` with `data-vn-resizer` and a header row; the last header row holds no separator; one stands in the last cell, twice in a cell, or in or before a cell with `colspan`; a `rowspan` cell of an earlier header row reaches the last row |
| `RESIZER_NAME`    | A separator has no `aria-label`, and no `aria-labelledby` that names text                                                                                                                                                                                   |
| `RESIZER_OPTIONS` | `min` is under `0`, `step` is not over `0` and up to `100`, an option stands in no `Option` row, or its value is of another form than its row states                                                                                                        |
| `RESIZER_COLUMN`  | `resize()` names a column with no separator                                                                                                                                                                                                                 |
| `RESIZER_SIZE`    | `resize()` receives no finite number                                                                                                                                                                                                                        |

After:

- `destroy()`: the authored widths return.

Rules:

- Write the separator as an empty `span` after the text or the sort button of its cell, never in the button.
- Write `data-vn-resizer` beside `data-vn-table` where the rows also sort, and construct both engines.
- Store `event.detail.to` of `change.vn.resizer`, and remove the stored value where `to` reads `undefined`. To restore it while the table shows, call `resize(column, 100)` for each separator from the last to the first, then `resize(column, size)` for each from the first on.
- After you change the last header row or its words, call `destroy()`, then the factory: the engine reads its cells, its separators, and its words at its start alone.

## VeneerSplitter

| Field     | Value                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| Take when | Two panes stay on screen, and the reader sets their share                                                                 |
| Refuse    | The CSS `resize` property; a pointer handler of your own; a padding or a border on a pane: write them on an element in it |
| Create    | `createVeneerSplitter(host, options)`; `createVeneerSplitterPlugin(options)`                                              |
| Host      | `data-vn-splitter` on a `div` that holds a pane, the separator, and a pane, in this order                                 |

```html
<div class="d-flex flex-column flex-lg-row border rounded" id="panes" data-vn-splitter>
	<div class="overflow-auto" id="shipments" data-vn-pane="primary">
		<div class="p-3">Shipments</div>
	</div>
	<div class="d-none d-lg-block" data-vn-separator aria-label="Shipment list size"></div>
	<div class="overflow-auto" data-vn-pane="secondary">
		<div class="p-3">Details</div>
	</div>
</div>
```

| Part                                                                                                                         | On                              | Written by | Meaning                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------- |
| `data-vn-pane`                                                                                                               | Two direct children of the host | You        | `primary`, with an `id`, takes the size and collapses; `secondary` takes the rest                                   |
| `data-vn-separator`                                                                                                          | A direct child of the host      | You        | The grip; needs `aria-label` or `aria-labelledby`; `aria-disabled="true"`, here or on the host, refuses each change |
| `role`, `tabindex`, `aria-controls`, `aria-orientation`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext` | The separator                   | Engine     | The role, the Tab stop, and the value of the grip                                                                   |
| `--vn-splitter-size`                                                                                                         | The host                        | Engine     | The percent of the primary pane                                                                                     |
| `hidden`, `inert`                                                                                                            | A closed primary pane           | Engine     | The pane is closed                                                                                                  |
| `data-vn-captured`                                                                                                           | The host                        | Engine     | A drag runs                                                                                                         |

| Option        | Attribute                          | Default                | Effect                                                                                   |
| ------------- | ---------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------- |
| `size`        | `data-vn-size`                     | `50`                   | Percent of the primary pane at first                                                     |
| `min`, `max`  | `data-vn-min`, `data-vn-max`       | `10`, `90`             | Least percent, over `0`; most percent, under `100`                                       |
| `step`        | `data-vn-step`                     | `5`                    | Percent that an arrow key moves; Home and End go to `min` and `max`                      |
| `vertical`    | `data-vn-vertical`, by presence    | `false`                | Stacks the panes; give the host a height, such as `svh-50`                               |
| `collapsible` | `data-vn-collapsible`, by presence | `false`                | Lets Enter and `collapse()` close the primary pane                                       |
| `describe`    | none                               | `describeSplitterSize` | Words of `aria-valuetext`, from `(size)`: by default the rounded percent, or `Collapsed` |
| `on`          | none                               | none                   | Listeners `start`, `resize`, `change`, `end`                                             |

| Member                   | Returns   | Effect                                                                                                                                                                         |
| ------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `resize(size)`           | `boolean` | Sets the percent, held between `min` and `max`; `false` while a drag runs; `false` too where nothing changes, and while the host or the separator is hidden or refuses changes |
| `collapse()`, `expand()` | `boolean` | Closes the primary pane, with `collapsible`; opens it at its last percent                                                                                                      |
| `size`                   | `number`  | The percent of the primary pane; `0` while it is closed                                                                                                                        |
| `collapsed`, `captured`  | `boolean` | The primary pane is closed; a drag runs                                                                                                                                        |

| Event                | Cancelable | Detail                  | Fires                                                                                                                           |
| -------------------- | ---------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `start.vn.splitter`  | Yes        | `{ size }`              | Before a drag; prevented, none starts                                                                                           |
| `resize.vn.splitter` | Yes        | `{ from, to, by }`      | Before each change of the percent but the undo of a drag; prevented, the panes stay. `by` reads `pointer`, `keyboard`, or `api` |
| `change.vn.splitter` | No         | `{ from, to, by }`      | After each change; `by` reads `restore` too, where a drag that moved the panes ended with no release                            |
| `end.vn.splitter`    | No         | `{ from, to, aborted }` | After a drag; `aborted` reads `false` after a release, and `true` after any other end                                           |

| Code               | Thrown when                                                                                                                                                                                                                   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SPLITTER_ANATOMY` | The host lacks `data-vn-splitter`, or its direct children lack one `primary` with an `id`, one separator, or one `secondary`                                                                                                  |
| `SPLITTER_ID`      | Another element carries the `id` of the primary pane                                                                                                                                                                          |
| `SPLITTER_NAME`    | The separator has no `aria-label` with text, and no `aria-labelledby` that names text                                                                                                                                         |
| `SPLITTER_OPTIONS` | `min` is not over `0` and under `max`, `max` is not under `100`, `size` stands outside them, `step` is not over `0` and up to `100`, an option stands in no `Option` row, or its value is of another form than its row states |
| `SPLITTER_SIZE`    | `resize()` receives no finite number                                                                                                                                                                                          |

After:

- `destroy()`: the percent leaves, and a closed pane opens; a drag that runs ends with no `change.vn.splitter` and no `end.vn.splitter`.

Rules:

- Give a collapsible pane a `button` outside the panes that calls `collapse()` or `expand()`: a closed pane leaves the pointer no grip.
- Store `event.detail.to` of `change.vn.splitter`, and pass it as `size`. Restore a stored `0` by `collapse()` on a separator that shows: `size` refuses it.
- For a phone, leave `data-vn-splitter` out of the markup, and start the engine by `screen.md` § Stack on a phone. The engine never stacks the panes by itself, and `data-vn-vertical` stacks them at every width.

## VeneerFloater

| Field     | Value                                                                                                                                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | A toolbar or a small panel stands over the work, and the reader moves it off what it covers                                                                                                                                                    |
| Refuse    | A pointer handler of your own; `top-0`, `bottom-0`, `start-0`, `end-0`, and `translate-middle` on the host; a part that never moves: take `position-fixed bottom-0 end-0`; a part that opens and closes: take `modal`, `offcanvas`, or `toast` |
| Create    | `createVeneerFloater(host, options)`; `createVeneerFloaterPlugin(options)`                                                                                                                                                                     |
| Host      | `data-vn-floater` on a `position-absolute` element in a `position-relative` box, or on a `position-fixed` element for the window                                                                                                               |
| Symbols   | `zoom-out`, `zoom-in`, `aspect-ratio`, `arrows-move`                                                                                                                                                                                           |

```html
<div class="position-relative">
	<img class="img-fluid" src="note-4108.png" alt="Delivery note 4108" />
	<div
		class="position-absolute d-flex gap-1 p-1 bg-body border rounded-3 shadow-sm"
		id="tools"
		data-vn-floater
		data-vn-place="bottom-end"
	>
		<div class="btn-toolbar gap-1" role="toolbar" aria-label="Scan tools">
			<div class="btn-group" role="group" aria-label="Zoom">
				<button class="btn btn-body" type="button" aria-label="Smaller" title="Smaller">
					<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
						<use href="#zoom-out" />
					</svg>
				</button>
				<button class="btn btn-body" type="button" aria-label="Larger" title="Larger">
					<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
						<use href="#zoom-in" />
					</svg>
				</button>
				<button class="btn btn-body" type="button" aria-label="Fit" title="Fit">
					<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
						<use href="#aspect-ratio" />
					</svg>
				</button>
			</div>
		</div>
		<button
			class="btn btn-body"
			type="button"
			aria-label="Move tools"
			title="Move tools"
			data-vn-grip
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#arrows-move" />
			</svg>
		</button>
	</div>
</div>
```

```ts
import {
	createVeneerFloater,
	isFloaterPlace,
	isFloaterPoint,
	isHTMLElement,
} from '@orkestrel/veneer/browser'

const host = document.querySelector('#tools')
if (!isHTMLElement(host)) throw new Error('The page lacks #tools')
const floater = createVeneerFloater(host, {
	on: { change: (event) => localStorage.setItem('tools', JSON.stringify(event.detail.to)) },
})
const stored: unknown = JSON.parse(localStorage.getItem('tools') ?? 'null')
if (isFloaterPlace(stored) || isFloaterPoint(stored)) floater.move(stored)
```

| Part                                                                                | On                                                     | Written by                              | Meaning                                                                                                                                                                       |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-vn-grip`                                                                      | One `button` in the host                               | You                                     | The control that moves the host; needs `aria-label`, `aria-labelledby`, or text; `disabled`, or `aria-disabled="true"` here or on the host, refuses each drag, press, and key |
| `role="toolbar"`                                                                    | A direct child of the host                             | You                                     | The bar that stands upright at `start` and `end`                                                                                                                              |
| `--vn-floater-gap`                                                                  | The host                                               | You                                     | Distance from each edge of the bounds; `1rem` by default                                                                                                                      |
| `--vn-floater-top`, `--vn-floater-bottom`, `--vn-floater-start`, `--vn-floater-end` | The host                                               | You                                     | Room to keep clear at one edge beyond the gap; `0px` by default                                                                                                               |
| `data-vn-place`, or `data-vn-inline` and `data-vn-block`                            | The host                                               | You, as the first rest; then the engine | The rest: one of the two, never both. In a drag the pair holds the pointer, and `data-vn-place` keeps the place that the drag left                                            |
| `data-vn-captured`                                                                  | The host                                               | Engine                                  | A pointer holds the grip                                                                                                                                                      |
| `aria-orientation="vertical"`                                                       | The toolbar                                            | Engine                                  | The host rests at `start` or `end`                                                                                                                                            |
| `btn-group-vertical`                                                                | Each `btn-group` that is a direct child of the toolbar | Engine                                  | Takes the place of `btn-group` while the host rests at `start` or `end`                                                                                                       |

| Option   | Attribute                             | Default                                                                                   | Effect                                                                                                                                                                                 |
| -------- | ------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `place`  | `data-vn-place`                       | `'bottom-end'`                                                                            | Rest at first: `top-start`, `top`, `top-end`, `start`, `center`, `end`, `bottom-start`, `bottom`, or `bottom-end`; must stand in `places`                                              |
| `point`  | `data-vn-inline`, `data-vn-block`     | none                                                                                      | Rest at first as two fractions from `0` to `1`, from the start edge and from the top; needs `free`, and no `place` in the same markup or options; the option takes `{ inline, block }` |
| `places` | `data-vn-places`, separated by spaces | `['top-start', 'top', 'top-end', 'end', 'bottom-end', 'bottom', 'bottom-start', 'start']` | Places that a press reaches, in this order, and, without `free`, a release and an arrow key; the option takes a list                                                                   |
| `free`   | `data-vn-free`, by presence           | `false`                                                                                   | A release keeps its point; without it, a release goes to the nearest place of `places`, measured ahead of a pointer that still moves                                                   |
| `step`   | `data-vn-step`                        | `5`                                                                                       | Percent of the room that an arrow key moves with `free`, over `0` and up to `100`                                                                                                      |
| `on`     | none                                  | none                                                                                      | Listeners `start`, `move`, `change`, `end`                                                                                                                                             |

| Member     | Returns                           | Effect                                                                                                                                                                                                                                                          |
| ---------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `move(to)` | `boolean`                         | Rests the host at a place name or at `{ inline, block }`, on a hidden host and beside a disabled grip too. `false` for a place outside `places`, a point without `free`, the rest it holds, while a pointer holds the grip, and in a listener of its own events |
| `place`    | `VeneerFloaterPlace \| undefined` | The named rest; `undefined` at a point                                                                                                                                                                                                                          |
| `point`    | `VeneerFloaterPoint`              | The fractions of the rest, of a named place too                                                                                                                                                                                                                 |
| `captured` | `boolean`                         | A pointer holds the grip                                                                                                                                                                                                                                        |

| Event               | Cancelable | Detail                  | Fires                                                                                                                                                                                                              |
| ------------------- | ---------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `start.vn.floater`  | Yes        | `{ from }`              | As a pointer presses the grip, before a drag; prevented, none starts                                                                                                                                               |
| `move.vn.floater`   | Yes        | `{ from, to, by }`      | Before each change of the rest, one for a whole drag; `from` and `to` read as a place name or `{ inline, block }`, and `by` reads `pointer`, `keyboard`, or `api`; prevented, the host stays, and a drag goes back |
| `change.vn.floater` | No         | `{ from, to, by }`      | After each change                                                                                                                                                                                                  |
| `end.vn.floater`    | No         | `{ from, to, aborted }` | After each drag, and after a press with no drag; `aborted` reads `true` where Escape, an interruption, or a prevented `move.vn.floater` ended the press or the drag                                                |

| Code              | Thrown when                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FLOATER_ANATOMY` | The host lacks `data-vn-floater`, holds no `button` with `data-vn-grip` or more than one, holds the grip in a `data-vn-rove` or `focusgroup` part, or has `position: static`                                                                                                                                                                        |
| `FLOATER_NAME`    | The grip has no `aria-label`, no `aria-labelledby` that names text, and no text outside an `aria-hidden` part                                                                                                                                                                                                                                       |
| `FLOATER_OPTIONS` | `place` or a name of `places` is no place, `places` is empty, `place` stands outside `places`, `point` comes without `free` or beside `place` in the same markup or options, a fraction stands outside `0` to `1`, `step` is not over `0` and up to `100`, an option stands in no `Option` row, or its value is of another form than its row states |
| `FLOATER_PLACE`   | `move()` receives neither a place name nor `{ inline, block }` of two fractions from `0` to `1`                                                                                                                                                                                                                                                     |

After:

- `destroy()`: the place, the point, the toolbar, and its groups are as you wrote them, and a drag that runs ends with no `end.vn.floater`.

Rules:

- Put the grip outside the toolbar, and last in the host: its arrow keys then move the host, and Tab reaches the tools first.
- Where a page holds more than one floater, name each grip by what it moves, as `Move tools`.
- Write `bg-body border` on the host: the sheet paints nothing, and forced colors drop the shadow.
- Choose a first place that covers no control.
- Leave `data-vn-places` out: the default reaches both sides. Write it only where a place covers a control, and leave out that place alone. Refuse a list that drops one side for taste.
- Beside a bar at an edge of the bounds, set its height as `--vn-floater-top` or `--vn-floater-bottom`, or its width as `--vn-floater-start` or `--vn-floater-end`, on the host, by `paint.md` § Set a token.
- On a `position-fixed` host, write no `--vn-floater-top` for a `data-vn-sticky` banner: the sheet adds the height of that banner to the top gap.
- On a `position-fixed` host, add no space for the edges or the keyboard of a phone: the sheet adds the inset of each side to its gap, and at the bottom the larger of `--vn-inset-bottom` and `--vn-inset-keyboard`.
- Hold the content to the width of a phone, with an icon alone on each tool: the host is as wide as its content, up to its bounds less the gap and the room kept clear at each side.
- Write the tools in `btn-group` parts that are direct children of the toolbar: the engine stands no other part upright.
- For one Tab stop on the tools, write `data-vn-rove` on the toolbar by `engines-components.md` § VeneerRove: its keys turn to Up and Down at `start` and `end`.
- Name these keys in the help of the page, and bind none of them on the grip: Enter and Space go to the next place of `places`; an arrow key goes to the place that way, or by `step` with `free`; Home goes to the first rest; Escape ends a drag where it began.
- With `free`, a press with no drag takes the host from its point to the first of `places`.
- Change the rest by `move()`, never by an attribute: the engine reads the attribute of each option at its start alone.
- After you replace the grip or the toolbar, call `destroy()`, then the factory: the engine reads both at its start alone.
- Store `event.detail.to` of `change.vn.floater`, as the script does. At the next visit, check it with `isFloaterPlace` and `isFloaterPoint`, then pass it to `move()`: `move()` answers `false` to a rest that the markup no longer admits.
- Refuse a status line for a move: the grip keeps its name, its focus, and its place in the Tab order.

## VeneerTable

| Field     | Value                                                                                   |
| --------- | --------------------------------------------------------------------------------------- |
| Take when | The reader sorts, filters, selects, opens, or pages rows of data                        |
| Refuse    | A sort of the rows in your script; a table that the reader only reads: take `table`     |
| Create    | `createVeneerTable(table, model, options)`; `createVeneerTablePlugin(resolve, options)` |
| Host      | `data-vn-table` on a `table` with one `tbody`                                           |
| Symbols   | `chevron-left`, `chevron-right`, `trash`                                                |

```html
<div class="card shadow-sm" id="loads">
	<div class="card-header">
		<input
			class="form-control"
			type="search"
			aria-label="Search loads"
			placeholder="Search loads"
			autocomplete="off"
			data-table-filter="load"
		/>
	</div>
	<div class="table-responsive position-relative">
		<table
			class="table table-hover align-middle text-nowrap mb-0"
			aria-label="Loads"
			data-vn-table
			data-table-key="load"
		>
			<thead>
				<tr>
					<th class="ps-3" scope="col">
						<input
							class="form-check-input"
							type="checkbox"
							autocomplete="off"
							aria-label="Select the page"
							data-table-page
						/>
					</th>
					<th class="w-100" scope="col" data-table-column="load" data-table-cell="text">
						<button
							class="btn btn-link p-0 fw-bold link-body-emphasis text-decoration-none"
							type="button"
							data-table-sort="load"
						>
							Load
						</button>
					</th>
					<th
						class="text-end pe-3"
						scope="col"
						data-table-column="pallets"
						data-table-cell="number"
					>
						<button
							class="btn btn-link p-0 fw-bold link-body-emphasis text-decoration-none"
							type="button"
							data-table-sort="pallets"
						>
							Pallets
						</button>
					</th>
				</tr>
			</thead>
			<tbody>
				<tr data-table-key="NL-4108">
					<td class="ps-3">
						<input
							class="form-check-input"
							type="checkbox"
							autocomplete="off"
							aria-label="Select NL-4108"
							data-table-select
						/>
					</td>
					<td data-table-column="load">NL-4108</td>
					<td class="text-end pe-3" data-table-column="pallets">14</td>
				</tr>
			</tbody>
		</table>
	</div>
	<div class="card-footer d-flex align-items-center gap-2">
		<select
			class="form-select form-select-sm w-auto"
			aria-label="Rows of a page"
			autocomplete="off"
			data-table-limit
		>
			<option value="20">20</option>
			<option value="50">50</option>
		</select>
		<output class="flex-grow-1 text-end small" aria-label="Rows in view" data-table-range></output>
		<button
			class="btn btn-body btn-sm"
			type="button"
			aria-label="Previous"
			title="Previous"
			data-table-move="previous"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#chevron-left" />
			</svg>
		</button>
		<button
			class="btn btn-body btn-sm"
			type="button"
			aria-label="Next"
			title="Next"
			data-table-move="next"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#chevron-right" />
			</svg>
		</button>
	</div>
</div>
```

```ts
import { createGrid } from '@orkestrel/table'
import { readTable } from '@orkestrel/table/browser'
import { createVeneerTable, isHTMLElement, isHTMLTableElement } from '@orkestrel/veneer/browser'

const scope = document.querySelector('#loads')
const table = scope?.querySelector('table')
if (!isHTMLElement(scope) || !isHTMLTableElement(table))
	throw new Error('The page lacks a part of #loads')
const { schema, rows } = readTable(table)
const model = createGrid(schema, {
	rows,
	limit: 20,
	matchers: {
		load: (cell, filter) =>
			filter.operator === 'contains' &&
			String(cell).toLowerCase().includes(filter.text.toLowerCase()),
	},
})
createVeneerTable(table, model, { binding: { scope } })
```

For rows from a source, leave the `tbody` empty, write the cells of one row in a `template` after the `table-responsive` part, and fill each `tr` in `binding.row`:

```html
<template>
	<th class="ps-3" scope="row">
		<span class="d-block small text-body-secondary fw-normal" data-carrier-city></span>
	</th>
	<td data-carrier-state></td>
	<td>
		<div class="form-check form-switch mb-0">
			<input class="form-check-input" type="checkbox" role="switch" autocomplete="off" />
		</div>
	</td>
	<td class="text-end pe-3">
		<button class="btn btn-body btn-sm" type="button" data-vn-confirm>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#trash" />
			</svg>
		</button>
	</td>
</template>
```

```ts
import { createGrid } from '@orkestrel/table'
import {
	createVeneerConfirm,
	createVeneerTable,
	isHTMLElement,
	isHTMLTableElement,
	isHTMLTemplateElement,
} from '@orkestrel/veneer/browser'

const scope = document.querySelector('#carriers')
const table = scope?.querySelector('table')
const cells = scope?.querySelector('template')
if (!isHTMLElement(scope) || !isHTMLTableElement(table) || !isHTMLTemplateElement(cells))
	throw new Error('The page lacks a part of #carriers')
const states = [
	{ value: 'active', label: 'Active' },
	{ value: 'held', label: 'On hold' },
]
const model = createGrid(
	{
		key: 'carrier',
		columns: [
			{ key: 'carrier', cell: 'text', label: 'Carrier' },
			{ key: 'city', cell: 'text', label: 'City' },
			{ key: 'state', cell: 'choice', label: 'State', choices: states },
			{ key: 'notices', cell: 'flag', label: 'Arrival notices' },
		],
	},
	{
		rows: [{ carrier: 'Harbor Haulage', city: 'Rotterdam', state: 'active', notices: true }],
	},
)
createVeneerTable(table, model, {
	binding: {
		scope,
		row: (element, row) => {
			const carrier = String(row.carrier)
			const first = element.cells.length === 0
			if (first) element.append(cells.content.cloneNode(true))
			const city = element.querySelector('[data-carrier-city]')
			const state = element.querySelector('[data-carrier-state]')
			const notices = element.querySelector('input')
			const remove = element.querySelector('button')
			if (city === null || state === null || notices === null || remove === null) return
			if (first) {
				element.querySelector('th')?.prepend(carrier)
				notices.setAttribute('aria-label', `Arrival notices, ${carrier}`)
				notices.addEventListener('change', () => {
					model.rows.update({ carrier, notices: notices.checked })
				})
				remove.setAttribute('aria-label', `Remove ${carrier}`)
				remove.title = `Remove ${carrier}`
				remove.addEventListener('click', () => {
					model.rows.remove(carrier)
				})
				createVeneerConfirm(remove, { describe: () => `Remove ${carrier}` })
			}
			city.textContent = String(row.city)
			state.textContent = states.find(({ value }) => value === row.state)?.label ?? ''
			notices.checked = row.notices === true
		},
	},
})
```

| Part                                          | On                                                                          | Written by | Meaning                                                                                                                                                                                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-table-key`                              | The `table`; each `tr` of the body                                          | You        | The column that names a row; the row's own value in that column                                                                                                                                                                                                      |
| `data-table-column`                           | A header cell; each cell of an authored row under it                        | You        | The key of the column; leave it out on an empty body cell                                                                                                                                                                                                            |
| `data-table-cell`                             | The same header cell                                                        | You        | `text`, `number`, `flag` for `true` or `false`, or `choice`                                                                                                                                                                                                          |
| `data-table-choices`                          | A header cell of a `choice` column                                          | You        | A JSON list of `{ value, label }`, in sort order                                                                                                                                                                                                                     |
| `data-table-sort`                             | A `button` in a header cell                                                 | You        | Sorts by the column that it names: ascending, descending, then the first order                                                                                                                                                                                       |
| `data-table-select`, `data-table-page`        | A checkbox in a row; one in the header or the scope                         | You        | Selects the row; selects each row of the page                                                                                                                                                                                                                        |
| `data-table-expand`                           | A `button` in a row; one in the scope                                       | You        | Opens the row's detail; with the value `page`, the details of the page                                                                                                                                                                                               |
| `data-table-move`                             | A `button` in the scope                                                     | You        | `previous` or `next` page; disabled at the ends                                                                                                                                                                                                                      |
| `data-table-filter`                           | An `input` of type `text` or `search` in the scope                          | You        | Filters the `text` or `choice` column that it names, from page 1, to the values that hold the typed text in the same case. Where the model has a matcher for the column, the matcher decides. Write no listener on it, and clear it by `model.filter.remove(COLUMN)` |
| `data-table-limit`                            | A `select` in the scope                                                     | You        | Rows of a page, from the `value` of each `option`; an empty `value` shows every row. Write an `option` for the `limit` of the model                                                                                                                                  |
| `data-table-range`                            | An `output` in the scope                                                    | You        | Receives the rows in view, as `1 to 20 of 64`, with no `limit` too; `0 to 0 of 0` where none matches                                                                                                                                                                 |
| `data-vn-empty`                               | An element with `hidden`, in the table or in the element of `binding.scope` | You        | The empty state: shows while no row matches                                                                                                                                                                                                                          |
| `table-active`, `form-check-input`            | A selected row; each selection checkbox                                     | Engine     | The paint of the selection                                                                                                                                                                                                                                           |
| `aria-sort`, `aria-expanded`, `aria-controls` | A sorted header cell; a `data-table-expand` button                          | Engine     | The order; the open detail                                                                                                                                                                                                                                           |
| `hidden`                                      | Each authored row outside the view                                          | Engine     | The filter or the page leaves the row out; it stays in the `tbody`, after the rows in view                                                                                                                                                                           |
| `hidden`                                      | Each `data-vn-empty` part                                                   | Engine     | Removed while `model.count` reads `0`                                                                                                                                                                                                                                |

| Option    | Attribute | Default | Effect                                                                                                                  |
| --------- | --------- | ------- | ----------------------------------------------------------------------------------------------------------------------- |
| `binding` | none      | none    | `{ row, detail, scope, describe, on, error }`; `on` takes the listeners of the tie, and `error` what one of them throws |
| `on`      | none      | none    | Listeners `sort`, `render`, `error`                                                                                     |

| Member      | Returns                                                | Effect                                                               |
| ----------- | ------------------------------------------------------ | -------------------------------------------------------------------- |
| `document`  | `GridInterface`                                        | The model                                                            |
| `binding`   | `TableBindingInterface`                                | The tie of table and model; `binding.refresh()` draws the rows again |
| `collapses` | `ReadonlyMap<HTMLElement, BootstrapCollapseInterface>` | The Collapse controller of each detail panel, by its element         |

| Event             | Cancelable | Detail       | Fires                                                                                                                                     |
| ----------------- | ---------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `sort.vn.table`   | Yes        | `{ orders }` | Before a press sorts; `orders` lists `{ column, direction }`, and is empty for the first order; prevented, the order stays                |
| `render.vn.table` | No         | none         | After each draw, the first included                                                                                                       |
| `error.vn.table`  | No         | `{ error }`  | After a cell, a control, or a `row`, `detail`, or `describe` function failed, in the first draw too; a draw that failed fires no `render` |

| Code             | Thrown when                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| `TABLE_HOST`     | The plugin receives a host that is no `table`                                                               |
| `TABLE_OPTIONS`  | `binding` is no record, `on` is of another form than its row states, or an option stands in no `Option` row |
| `TABLE_BINDING`  | A listener reads `binding` while the factory still runs                                                     |
| `TABLE_DOCUMENT` | The factory meets a live table that holds another model                                                     |

After:

- `destroy()`: the details leave, every authored row shows in the model's first order, each `data-vn-empty` part is as you wrote it, and the model stays live. Call `model.destroy()` after it.

Rules:

- Under the plugin, return the model of each `table` from `resolve(table)`.
- Where the markup can still change, take the factory: the plugin leaves a table that its model does not match unbound, with no report.
- Expect a `TableBindingError` of `@orkestrel/table/browser` with the code `STRUCTURE` from the factory where the rows or the header do not match the model, the model is destroyed, the `tbody` holds rows beside `binding.row`, the table has no `tbody` or more than one, or `binding.scope` does not hold the table.
- Change the view by the model alone: the engine draws the rows again after each change of its rows, its order, its filter, its selection, or its page.
- Write no `scrollTop` for a page, a filter, or an order of the model: the engine returns the scroll region around the table to its top.
- Write a formatted value as `<data value="1280">1,280</data>`, a choice as `<data value="held">On hold</data>`, and a time as `<time datetime="2026-10-08T09:00:00Z">09:00</time>`: the model reads the attribute, and a time in a `text` column sorts by it.
- Filter a `text` or a `choice` column by `operator: 'contains'`, any column by `{ column, operator: 'equals', value }`, and a `text` or a `number` column by `{ column, operator: 'between', minimum, maximum }`. End every filter by `model.filter.remove()`.
- For several values of one column, join them in the `text` of `contains` by a mark that no value holds, and pass `matchers: { status: (cell, filter) => filter.operator === 'contains' && filter.text.split(';').includes(String(cell)) }`. In a matcher, answer each operator that you set on its column.
- For one search over several columns, hold the text of each record in lower case in a `Map` by its key, as `textByLoad`, filter the key column by `contains`, and pass `matchers: { load: (cell, filter) => filter.operator === 'contains' && (textByLoad.get(String(cell)) ?? '').includes(filter.text.toLowerCase()) }`.
- Word the range by `binding: { describe: { range: ({ first, last, count }) => '' } }`: it runs each time the range changes.
- For the empty state, write the part of `patterns.md` § Report a result in an element with `data-vn-empty` and `hidden`, after the `table-responsive` part in the scope: the engine shows it while `model.count` reads `0`. Refuse a script that shows it. Expect the engine to leave alone a part in a nested table, in a `role="listbox"`, or beside one.
- Read the picked keys from `model.selection.keys`, and hear them by `on: { select: (keys) => {} }` of `createGrid`.
- For a count, a copy, or a query, find the rows in view by `tbody tr[data-table-key]:not([hidden])`: an authored row outside the view stays in the `tbody` with `hidden`, and a detail row carries no `data-table-key`. A row that `binding.row` fills leaves the `tbody` while the view leaves it out.
- On each cell that `binding.row` appends, write the padding and alignment classes of the `th` over it, and no `data-table-column`. Add a checkbox with `data-table-select` where the reader selects.
- Expect the same `tr` for a row in every draw, with its `data-table-key` from the engine, and a later call of `binding.row` after a value of the row changed.
- Change rows from a source by `model.rows.add(row)`, `model.rows.update(row)`, and `model.rows.remove(key)`, and read them by `model.rows.rows()` or one by `model.rows.row(key)`. Change an authored row in its cells.
- Where a server sorts, filters, and pages, build the model with no `limit` and no `matchers`, and with `comparators: { COLUMN: () => 0 }` for each column that sorts: the rows keep the order of the server. Leave out `data-table-filter`, `data-table-limit`, `data-table-range`, and `data-table-move`. Read `event.detail.orders` of `sort.vn.table` for the query. Replace the rows by `model.rows.remove()`, then `model.rows.add(rows)`: `remove()` drops the selection. Write the range and the pager from the total of the server, by the row `Move through pages of a list` of `selection.md`.
- For a detail, pass `binding: { detail: (element, row) => {} }`. Give `element.cells[0]` the class `py-0` and one `div class="collapse"` in the first call, and write the content in that `div` in each call.

## VeneerTime

| Field     | Value                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------- |
| Take when | The age of an event, or the time left to a date, matters more than the date                        |
| Refuse    | A timer of your own; a count of seconds for a date weeks away; the time of day: take `VeneerClock` |
| Create    | `createVeneerTime(host, options)`; `createVeneerTimePlugin(options)`                               |
| Host      | `data-vn-time` on a `time`                                                                         |

```html
<p>Updated <time datetime="2026-10-07T09:30:00Z" data-vn-time>2026-10-07</time></p>
```

| Part       | On       | Written by | Meaning                                                        |
| ---------- | -------- | ---------- | -------------------------------------------------------------- |
| `datetime` | The host | You        | The instant, as an ISO date-time that ends in `Z` or an offset |

| Option | Attribute | Default | Effect                      |
| ------ | --------- | ------- | --------------------------- |
| `on`   | none      | none    | Listeners `change`, `error` |

| Member      | Returns   | Effect                                     |
| ----------- | --------- | ------------------------------------------ |
| `refresh()` | `void`    | Reads `datetime` again and writes the text |
| `active`    | `boolean` | The engine waits for the next change       |

| Event            | Cancelable | Detail            | Fires                                                                                                         |
| ---------------- | ---------- | ----------------- | ------------------------------------------------------------------------------------------------------------- |
| `change.vn.time` | No         | `{ value, unit }` | After the text changed, the first text included; `value` is under `0` for the past, and `0` within one minute |
| `error.vn.time`  | No         | `{ error }`       | After a `datetime` that is missing or no date, one time until its value changes; the text stays               |

| Code           | Thrown when                                                                              |
| -------------- | ---------------------------------------------------------------------------------------- |
| `TIME_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: the updates stop, and the last text stays.

Rules:

- Write the date as the text of the host: it shows until the engine writes its first text.
- Call `refresh()` after your script changes `datetime`.
- Set `lang` on the host or a parent for the words.
- Write no `visibilitychange` handler: the engine stops as the page hides, and writes again as the page shows.

## VeneerClock

| Field     | Value                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------- |
| Take when | The page shows the time of day, of the reader's zone or of a named one                                    |
| Refuse    | A timer of your own; a `datetime` on the host: the engine writes it; `aria-live` on the host or around it |
| Create    | `createVeneerClock(host, options)`; `createVeneerClockPlugin(options)`                                    |
| Host      | `data-vn-clock` on a `time`                                                                               |

```html
<svg
	id="dock-dial"
	width="96"
	height="96"
	viewBox="0 0 100 100"
	fill="none"
	stroke="currentColor"
	stroke-linecap="round"
	role="img"
	aria-label="Clock face"
>
	<circle cx="50" cy="50" r="48" stroke-width="2" />
	<line x1="50" y1="50" x2="50" y2="28" stroke-width="5" data-vn-clock-hand="hour" />
	<line x1="50" y1="50" x2="50" y2="16" stroke-width="3" data-vn-clock-hand="minute" />
	<line x1="50" y1="58" x2="50" y2="14" stroke-width="1" data-vn-clock-hand="second" />
</svg>
<time
	class="font-monospace"
	data-vn-clock
	data-vn-clock-unit="second"
	data-vn-clock-zone="Europe/Amsterdam"
	data-vn-clock-dial="dock-dial"
	>--:--:--</time
>
```

| Part                 | On                 | Written by | Meaning                                                       |
| -------------------- | ------------------ | ---------- | ------------------------------------------------------------- |
| `data-vn-clock-hand` | A part of the dial | You        | `hour`, `minute`, or `second`: the hand that the engine turns |
| `datetime`           | The host           | Engine     | The time in 24 hours, as `14:32` or `14:32:05`                |
| `aria-label`         | The dial           | Engine     | The text of the host                                          |
| `transform`          | Each hand          | Engine     | A turn about the point 50 50                                  |

| Option | Attribute            | Default    | Effect                                                                        |
| ------ | -------------------- | ---------- | ----------------------------------------------------------------------------- |
| `unit` | `data-vn-clock-unit` | `'minute'` | `'minute'` or `'second'`: the last unit that the text shows                   |
| `zone` | `data-vn-clock-zone` | none       | The IANA time zone, as `Europe/Amsterdam`; without it, the zone of the reader |
| `dial` | `data-vn-clock-dial` | none       | The dial: the attribute holds its `id`; the option takes the element          |
| `on`   | none                 | none       | Listener `tick`                                                               |

| Member      | Returns   | Effect                                                                                                |
| ----------- | --------- | ----------------------------------------------------------------------------------------------------- |
| `refresh()` | `void`    | Reads the time and `lang` again, and writes the text, `datetime`, and the dial where the text changed |
| `active`    | `boolean` | The engine waits for the next change                                                                  |

| Event           | Cancelable | Detail                | Fires                                                                                                                                                                                       |
| --------------- | ---------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tick.vn.clock` | No         | `{ instant, offset }` | After the text changed, the first text included; `instant` holds the epoch milliseconds, and `offset` the minutes that the zone is ahead of the reader's zone, under `0` where it is behind |

| Code            | Thrown when                                                                                                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOCK_OPTIONS` | `unit` is neither `minute` nor `second`, the browser does not know `zone`, `dial` is no element or its attribute names none, `on` is of another form than its row states, or an option stands in no `Option` row |

After:

- `destroy()`: the updates stop, and the last text, `datetime`, and dial stay.

Rules:

- Write `--:--` or `--:--:--` as the text, by `unit`, and `font-monospace` on the host.
- Set `lang` on the host or a parent for the digits, their order, and the 12 or 24 hours: `en-GB` writes `14:32`, and `en` writes `02:32 PM`.
- Draw the dial as an `svg` with an `id`, `viewBox="0 0 100 100"`, `role="img"`, and an `aria-label`. Draw each hand upright on the point 50 50, with its tip to twelve.
- Beside a city, write the offset in words from `offset` of `tick.vn.clock`.
- Write no `visibilitychange` handler: the engine stops as the page hides, and writes again as the page shows.

## VeneerTimer

| Field     | Value                                                                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | The page measures a duration, or counts down to a deadline                                                                                         |
| Refuse    | A live region that speaks each second; a `setInterval()` count of your own; a `visibilitychange` handler; a deadline weeks away: take `VeneerTime` |
| Create    | `createVeneerTimer(host, options)`; `createVeneerTimerPlugin(options)`                                                                             |
| Host      | `data-vn-timer` on an element that wraps its parts                                                                                                 |

```html
<div
	class="card shadow-sm"
	data-vn-timer
	data-vn-timer-duration="300000"
	data-vn-timer-marks="60000"
	data-vn-timer-next="release"
>
	<div class="card-body">
		<p class="fs-1 lh-1 font-monospace" data-vn-timer-text>00:05:00</p>
		<div class="d-flex align-items-center gap-2">
			<button class="btn btn-primary" type="button" data-timer-toggle>
				<span class="tab-content level"
					><span class="tab-pane active">Start</span><span class="tab-pane">Pause</span></span
				>
			</button>
			<button class="btn btn-body" type="button" data-timer-reset>Reset</button>
			<output
				class="d-flex align-items-center flex-grow-1 min-w-0 min-lh-2 small"
				aria-label="Timer status"
			></output>
		</div>
		<p class="fw-semibold mt-3 mb-0" id="release" hidden>Release trailer 214.</p>
	</div>
</div>
```

| Part                                        | On                  | Written by           | Meaning                                                                                                                                                                    |
| ------------------------------------------- | ------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-vn-timer-text`                        | An element          | You                  | Receives the hours, minutes, and seconds, as `00:05:00`; a timer that counts up shows tenths while it does not run, as `00:00:12.3`                                        |
| `data-vn-timer-value`, `data-vn-timer-word` | An element for each | You                  | `day`, `hour`, `minute`, or `second`: receives the count of that unit, and the largest unit of the host takes the whole rest; receives its word, in the language of `lang` |
| `data-vn-timer-progress`                    | A `progress`        | You                  | Shows the time left; write `duration` on the host, and a name, `value="1"`, and `max="1"` on the part                                                                      |
| `max`, `value`                              | The `progress`      | Engine               | `duration`; the time left                                                                                                                                                  |
| `hidden`                                    | The `next` element  | You; then the engine | Removed at zero alone                                                                                                                                                      |

| Option     | Attribute                | Default | Effect                                                                                                                           |
| ---------- | ------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `duration` | `data-vn-timer-duration` | none    | Milliseconds to count down; without it and `deadline`, the timer counts up                                                       |
| `deadline` | `data-vn-timer-deadline` | none    | The instant to count down to: the attribute holds an ISO date-time; the option takes a `Date`                                    |
| `marks`    | `data-vn-timer-marks`    | `[]`    | Milliseconds left that fire `mark`, each under the whole length: the attribute separates them by spaces; the option takes a list |
| `next`     | `data-vn-timer-next`     | none    | What shows at zero and hides before: the attribute holds its `id`; the option takes the element                                  |
| `on`       | none                     | none    | Listeners `start`, `pause`, `resume`, `lap`, `mark`, `end`, `clear`                                                              |

| Member                | Returns                                     | Effect                                                                           |
| --------------------- | ------------------------------------------- | -------------------------------------------------------------------------------- |
| `start()`, `clear()`  | `void`                                      | Runs from the top, unless it runs already; returns to the top and drops the laps |
| `pause()`, `resume()` | `void`                                      | Holds the time; runs on from it                                                  |
| `lap()`               | `void`                                      | Records a lap of a running timer that counts up                                  |
| `phase`               | `'idle' \| 'active' \| 'paused' \| 'ended'` | The state of the count                                                           |
| `time`                | `number`                                    | Milliseconds left, or run where the timer counts up                              |
| `laps`                | `readonly { time, total }[]`                | Milliseconds of each lap, and from the start to its end                          |
| `hold`                | `VeneerHoldInterface`                       | Owns the `hidden` of the `next` element                                          |

| Event                                                                   | Cancelable | Detail            | Fires                                                                                                                                         |
| ----------------------------------------------------------------------- | ---------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `start.vn.timer`, `pause.vn.timer`, `resume.vn.timer`, `clear.vn.timer` | No         | none              | After the method of that name changed `phase`                                                                                                 |
| `lap.vn.timer`                                                          | No         | `{ time, total }` | After `lap()` recorded a lap                                                                                                                  |
| `mark.vn.timer`                                                         | No         | `{ mark }`        | After the time left reached a value of `marks`, on a hidden page too; after a sleep past several, for the last alone, and past zero, for none |
| `end.vn.timer`                                                          | No         | none              | At zero, on a hidden page too                                                                                                                 |

| Code            | Thrown when                                                                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TIMER_OPTIONS` | `duration` or a mark is no number over `0`, `deadline` is no date, `data-vn-timer-next` names no element, an option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: the count stops, a running timer reads `paused`, the last text and the `progress` stay, and the `next` element is as you wrote it.

Rules:

- Call the methods from the `click` of your own buttons. By `phase`, call `pause()` for `active`, `resume()` for `paused`, and `start()` for the rest.
- On `start`, `pause`, `resume`, `clear`, and `end`, move `active` to the `tab-pane` of `Pause` where `phase` reads `active`, and back where it does not.
- Write each mark and the end in the `output`, and `font-monospace` on each part that shows digits.
- Give a deadline no Start, Pause, or Reset: it runs from its creation, and each method leaves it as it is. Pass `duration` beside it for the whole length of a `progress`.
- Pass the `end` listener of a deadline in `on`: a passed deadline ends as the engine starts.
- Put a Reset that drops laps behind § VeneerConfirm of `engines-components.md`.
