# List engines

## Before a card

- Open § VeneerListbox beside each other card for its parts, its rules, and its `LISTBOX_ANATOMY` code.
- Read `by` as `keyboard`, `pointer`, `api`, or `blur`.

## VeneerAutocomplete

| Field     | Value                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| Take when | Any text is a valid answer and suggestions save typing                                                                  |
| Refuse    | A `fetch()` on each `input` event; a value that must be listed: take `VeneerCombobox`; many values: take `VeneerTagger` |
| Create    | `createVeneerAutocomplete(host, options)`; `createVeneerAutocompletePlugin(options)`                                    |
| Host      | `data-vn-autocomplete` on a `div` that wraps the field and the frame                                                    |

```html
<label class="form-label" for="port">Destination port</label>
<div data-vn-autocomplete>
	<input
		class="form-control"
		id="port"
		name="port"
		type="text"
		autocomplete="off"
		autocapitalize="none"
		autocorrect="off"
		spellcheck="false"
		enterkeyhint="done"
	/>
	<div class="dropdown-menu" popover="manual">
		<div role="listbox" aria-label="Ports">
			<div role="option" class="dropdown-item">Gdańsk</div>
			<div role="option" class="dropdown-item">Gdynia</div>
		</div>
	</div>
</div>
```

| Part            | On        | Written by | Meaning                                                                                          |
| --------------- | --------- | ---------- | ------------------------------------------------------------------------------------------------ |
| `data-vn-caret` | The host  | You        | The mark, such as `@`, that opens the list at a word of a `textarea` in the place of the `input` |
| `list`          | The input | You        | The id of a `datalist` whose options fill a listbox that you leave empty                         |

| Option      | Attribute                        | Default                | Effect                                                                                         |
| ----------- | -------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------- |
| `pressable` | `data-vn-pressable`, by presence | `false`                | A press on the closed field opens the matches of its text, or every option over an empty field |
| `min`       | `data-vn-min`                    | `0`                    | Fewest characters that list a match or send a query                                            |
| `describe`  | none                             | `describeListboxCount` | Returns the status sentence from `(count, query, disabled, more)`                              |
| `on`        | none                             | none                   | Listeners `query`, `select`, `change`, `state`                                                 |

| Member              | Returns                               | Effect                                                                                                                  |
| ------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `show()`, `hide()`  | `boolean`                             | Opens the matches of the text, blank text included; closes the list and keeps the text                                  |
| `select(option)`    | `boolean`                             | Commits an option                                                                                                       |
| `clear()`           | `void`                                | Empties the field, with the `input` and `change` events of an edit; refuses a disabled or read-only field with no event |
| `shown`             | `boolean`                             | The list shows                                                                                                          |
| `current`           | `HTMLElement \| undefined`            | The active option                                                                                                       |
| `input`, `listbox`  | elements                              | The field and the option list                                                                                           |
| `choices`           | `VeneerListboxInterface \| undefined` | The listbox controller, which holds `fail()` and `retry()`                                                              |
| `command="--clear"` | none                                  | On a `button` whose `commandfor` holds the input's id: empties the field and focuses it                                 |

| Event                    | Cancelable | Detail                         | Fires                                                                                                                                                                        |
| ------------------------ | ---------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `query.vn.autocomplete`  | No         | `{ query, signal }`            | When a host with `data-vn-filter="none"` needs options; an `async` `on.query` hook clears `aria-busy` on resolution, and a hook returning nothing clears `aria-busy` by hand |
| `select.vn.autocomplete` | Yes        | `{ option, value, label, by }` | Before a pick writes; prevented, the text and the list stay                                                                                                                  |
| `change.vn.autocomplete` | No         | `{ option, value, label, by }` | After a pick wrote the field and closed the list                                                                                                                             |
| `state.vn.autocomplete`  | No         | `{ shown, current, count }`    | After `shown`, `current`, or `count` changed                                                                                                                                 |

| Code                        | Thrown when                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| `AUTOCOMPLETE_MARKER`       | The host lacks `data-vn-autocomplete`                                                    |
| `AUTOCOMPLETE_PRESENTATION` | The frame lacks `popover="manual"`, or the listbox holds options beside a `datalist`     |
| `AUTOCOMPLETE_OPTIONS`      | An option stands in no `Option` row, or its value is of another form than its row states |

- Where the field must hold another text than the label after a pick, write that text in `data-vn-value`.
- Where no source answers, leave out the `data-vn-empty` row: the field takes any text, and the list closes when nothing matches.
- Put `invalid-feedback` in the host, after the field.
- Wrap the field alone in an `input-group`, and keep the frame beside the group.
- Put the button of `--clear` after the input, in the same parent.
- On a `textarea`, write `autocomplete="off"` and no other typing attribute of the fence.
- After a form reset, expect a closed list and no `change.vn.autocomplete` for the restored text.
- After `destroy()`, expect the options of a `datalist` gone from the listbox, and the text kept.

## VeneerCombobox

| Field     | Value                                                                                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | The list is long and the value must be listed                                                                                                                                     |
| Refuse    | `role="combobox"` of your own; `VeneerAutocomplete` where the value must be listed; a list that the reader sees at a glance: take `form-select`; many values: take `VeneerTagger` |
| Create    | `createVeneerCombobox(host, options)`; `createVeneerComboboxPlugin(options)`                                                                                                      |
| Host      | `data-vn-combobox` on a `div` that wraps one `select`, the input, and the frame                                                                                                   |

```html
<label class="form-label" for="terminal">Terminal</label>
<div data-vn-combobox>
	<select
		class="form-select"
		id="terminal"
		name="terminal"
		autocomplete="off"
		aria-describedby="terminal-refusal"
	>
		<option value="">Choose a terminal</option>
		<option value="T1">North quay</option>
		<option value="T2">South quay</option>
	</select>
	<input
		class="form-select"
		type="text"
		placeholder="Choose a terminal"
		autocomplete="off"
		autocapitalize="none"
		autocorrect="off"
		spellcheck="false"
		enterkeyhint="done"
		hidden
	/>
	<div class="invalid-feedback" id="terminal-refusal">Choose an option from the list.</div>
	<div class="dropdown-menu" popover="manual">
		<div role="listbox" aria-label="Terminals"></div>
		<p class="dropdown-item-text mb-0" data-vn-empty>No matching terminals</p>
	</div>
</div>
```

| Part                                | On                        | Written by | Meaning                                                                                                |
| ----------------------------------- | ------------------------- | ---------- | ------------------------------------------------------------------------------------------------------ |
| `label`                             | An `option` of the select | You        | The name in the field, for an `option` that holds elements                                             |
| `role="option"`, `role="group"`     | The listbox               | Engine     | One option for each `option`, in a group where an `optgroup` holds it; `hidden` on either keeps it out |
| `data-vn-chosen`                    | An option of the listbox  | Engine     | The choice of the select; the sheet draws a check on it                                                |
| `is-invalid`, `aria-invalid="true"` | The input                 | Engine     | The field refused its text, or the select carries the same mark                                        |

| Option     | Attribute     | Default                             | Effect                                                                                                                                                                                                                                                                                                                                                                    |
| ---------- | ------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `min`      | `data-vn-min` | `0`                                 | Fewest characters of typed text that list a match or send a query; shorter text shows the `data-vn-short` row; a press, an arrow key, and `show()` open every option that the select holds; a select with no visible option of a value, a `hidden` stand-in included, shows `data-vn-short` over blank or short text and `data-vn-slow` over chosen text at or past `min` |
| `message`  | none          | `'Choose an option from the list.'` | Validity message of refused text; repeat it in `invalid-feedback`                                                                                                                                                                                                                                                                                                         |
| `describe` | none          | `describeListboxCount`              | Returns the status sentence from `(count, query, disabled, more)`                                                                                                                                                                                                                                                                                                         |
| `on`       | none          | none                                | Listeners `query`, `select`, `change`, `refuse`, `state`                                                                                                                                                                                                                                                                                                                  |

| Member                        | Returns                               | Effect                                                                                                                                |
| ----------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `show()`                      | `boolean`                             | Opens every option with the chosen one active; under `data-vn-filter="none"`, asks the source where the rows answer another text      |
| `hide()`                      | `boolean`                             | Closes the list and keeps the text                                                                                                    |
| `select(option)`              | `boolean`                             | Commits an option of `listbox`                                                                                                        |
| `refresh()`                   | `void`                                | Reads the select again, writes its label over typed text, and clears a refusal                                                        |
| `clear()`                     | `void`                                | Chooses the option with an empty value, or none, and clears a refusal; refuses a disabled or read-only field with no event            |
| `value`                       | `string`                              | The value of the select                                                                                                               |
| `shown`                       | `boolean`                             | The list shows                                                                                                                        |
| `option`, `current`           | `HTMLElement \| undefined`            | The chosen option of the listbox; the active option                                                                                   |
| `input`, `control`, `listbox` | elements                              | The field, the select, and the option list                                                                                            |
| `choices`                     | `VeneerListboxInterface \| undefined` | The listbox controller                                                                                                                |
| `command="--clear"`           | none                                  | On a `button` whose `commandfor` holds the input's id: clears the choice and focuses the field; refuses a disabled or read-only field |

| Event                | Cancelable | Detail                         | Fires                                                                                                                                                                                              |
| -------------------- | ---------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `query.vn.combobox`  | No         | `{ query, signal }`            | When a host with `data-vn-filter="none"` needs options; an `async` `on.query` hook clears `aria-busy` on resolution, and a hook returning nothing clears `aria-busy` by hand                       |
| `select.vn.combobox` | Yes        | `{ option, value, label, by }` | Before a pick writes; prevented, the text and the choice stay                                                                                                                                      |
| `change.vn.combobox` | No         | `{ from, to, by }`             | After a pick, typed text, or `clear()` changed the value; a form reset and a value that the browser or your script writes fire none; `from` and `to` hold `{ value, label }`, absent for no choice |
| `refuse.vn.combobox` | No         | `{ text, by }`                 | After Enter or a blur marked the text invalid                                                                                                                                                      |
| `state.vn.combobox`  | No         | `{ shown, current, count }`    | After `shown`, `current`, or `count` changed                                                                                                                                                       |

| Code                    | Thrown when                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `COMBOBOX_MARKER`       | The host lacks `data-vn-combobox`                                                                            |
| `COMBOBOX_CONTROL`      | The host lacks one `select` without `multiple`, the frame holds the select, or another live combobox owns it |
| `COMBOBOX_PRESENTATION` | The frame lacks `popover` or a `data-vn-empty` row, or the listbox holds options                             |
| `COMBOBOX_OPTIONS`      | An option stands in no `Option` row, or its value is of another form than its row states                     |

- Leave `hidden` on the input: the engine shows it in the place of the select.
- Put the `id`, the `name`, `required`, and `aria-describedby` on the select, never on the input. Give the input an `id` only for `--clear`.
- Name the select by a `label` element, never by `aria-label`. Where no visible label fits, write `aria-label` or `aria-labelledby` on the input: it takes the place of the label.
- For a read-only field, write `aria-readonly="true"` on the select: the engine sets `readonly` on the input and closes the list. The form still sends the value.
- Write every option in the select, in an `optgroup` for a group, and leave the listbox empty.
- Give the option that chooses nothing an empty `value`.
- For `min` over `0`, write a `data-vn-short` row by § VeneerListbox, beside the `data-vn-empty` row and in its classes, with words that name the least count of characters.
- On an `option` of the select, write `data-vn-pinned` or `data-vn-keywords`, and `data-vn-aside` on an element in it: the engine reads no other `data-vn-` attribute of the option.
- For a second line in an `option` of the select, write `<span class="d-block small" data-vn-aside>` with no text color class.
- On an `option` that cannot be chosen, write `disabled`, never `aria-disabled`.
- Answer a query in the select: replace its options with `new Option(label, value)`, hold a `selected` and `hidden` stand-in `option` where the hits lack the chosen record, and call no `refresh()`.
- For unlisted text, write no validity of your own: the engine sets the message on the input and on the select.
- After your script writes the value of the select, call `refresh()`. After a form reset, call nothing: the engine reads the select itself.
- After `destroy()`, expect the select shown again with its value.

## VeneerListbox

| Field     | Value                                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | `VeneerAutocomplete`, `VeneerCombobox`, `VeneerPalette`, or `VeneerTagger` shows the list, and you set how it matches, looks, or asks a source |
| Refuse    | A direct construction in an application: take one of the four; a filter in your script                                                         |
| Create    | `new VeneerListbox(readListboxAnatomy(host), options)`; no factory, no plugin                                                                  |
| Host      | The host of the engine that shows the list                                                                                                     |

```html
<div id="carriers" data-vn-autocomplete data-vn-filter="none" data-vn-debounce="150">
	<input
		class="form-control"
		type="text"
		aria-label="Carrier"
		placeholder="Find a carrier"
		autocomplete="off"
		autocapitalize="none"
		autocorrect="off"
		spellcheck="false"
		enterkeyhint="search"
	/>
	<div class="dropdown-menu" popover="manual">
		<div role="listbox" aria-label="Carriers"></div>
		<p class="dropdown-item-text mb-0" data-vn-slow>
			<span class="d-flex align-items-center gap-2"
				><span class="spinner-border spinner-border-sm flex-shrink-0" aria-hidden="true"></span
				>Searching carriers</span
			>
		</p>
		<p class="dropdown-item-text mb-0" data-vn-empty>No matching carriers</p>
		<div class="dropdown-item-text" data-vn-failed>
			<span class="d-flex align-items-center gap-3"
				><span class="flex-grow-1 min-w-0">The search failed.</span
				><button type="button" class="btn btn-body btn-sm">Retry</button></span
			>
		</div>
	</div>
</div>
```

```ts
import { createVeneerAutocomplete, isHTMLElement } from '@orkestrel/veneer/browser'

const host = document.querySelector('#carriers')
if (!isHTMLElement(host)) throw new Error('The page lacks #carriers')
const field = createVeneerAutocomplete(host, {
	on: {
		query: async ({ detail: { query, signal } }) => {
			const answer = await fetch(`/carriers?name=${encodeURIComponent(query)}`, { signal })
			if (!answer.ok) throw new Error(`The source answered ${answer.status}`)
			const names: readonly string[] = await answer.json()
			field.listbox.replaceChildren(
				...names.map((name) => {
					const option = document.createElement('div')
					option.className = 'dropdown-item'
					option.setAttribute('role', 'option')
					option.append(name)
					return option
				}),
			)
		},
	},
})
host
	.querySelector('[data-vn-failed] button')
	?.addEventListener('click', () => field.choices?.retry())
```

| Part                                                                         | On                                        | Written by | Meaning                                                                                           |
| ---------------------------------------------------------------------------- | ----------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| `data-vn-filter`                                                             | The host                                  | You        | `none` leaves the matches to your source                                                          |
| `data-vn-debounce`                                                           | The host                                  | You        | Milliseconds between the last text and the query; `0` without it                                  |
| `data-vn-value`                                                              | An option of the listbox                  | You        | The value; the label without it                                                                   |
| `data-vn-label`                                                              | An option of the listbox                  | You        | The label; the option's whole text without it                                                     |
| `data-vn-keywords`                                                           | An option of the listbox                  | You        | More words that match                                                                             |
| `data-vn-pinned`                                                             | An option                                 | You        | Stays under every query, outside the count                                                        |
| `data-vn-aside`                                                              | An element in an option                   | You        | Text that does not match                                                                          |
| `data-vn-empty`                                                              | One row in the frame, outside the listbox | You        | Shows while nothing matches                                                                       |
| `data-vn-slow`                                                               | A row beside it                           | You        | Shows while a query runs                                                                          |
| `data-vn-failed`                                                             | A row beside it                           | You        | Shows after a failed query                                                                        |
| `data-vn-short`                                                              | A row beside it                           | You        | Shows while the text is shorter than `min`                                                        |
| `data-vn-shown`                                                              | The host                                  | Engine     | The list shows                                                                                    |
| `data-vn-current`                                                            | An option                                 | Engine     | The active option, beside `aria-selected="true"`                                                  |
| `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant` | The input                                 | Engine     | The state of the list                                                                             |
| `hidden`                                                                     | An option, a group, a state row           | Engine     | The part does not show; a `hidden` that you write on an option or a group stays under every query |
| A `visually-hidden` `output`                                                 | The host                                  | Engine     | Says the count of matches after the typing rests                                                  |

| Option      | Attribute | Default                | Effect                                                                                                                                                    |
| ----------- | --------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `select`    | none      | required               | Receives each commit as `(option, by)`                                                                                                                    |
| `query`     | none      | none                   | Receives each query as `{ query, signal }`; a returned promise clears `aria-busy` on resolution after option writes settle, and rejects to fail the query |
| `automatic` | none      | `false`                | Makes the best match active as the text changes                                                                                                           |
| `min`       | none      | `0`                    | Fewest characters that list a match or send a query                                                                                                       |
| `pressable` | none      | `false`                | A press on the closed field opens the list                                                                                                                |
| `admit`     | none      | none                   | Lists an option on `true`, hides it on `false`, leaves it to the text on `undefined`                                                                      |
| `limit`     | none      | none                   | Most matches that show                                                                                                                                    |
| `delay`     | none      | none                   | Milliseconds from the query to the `data-vn-slow` row                                                                                                     |
| `describe`  | none      | `describeListboxCount` | Returns the status sentence from `(count, query, disabled, more)`                                                                                         |
| `when`      | none      | none                   | Holds the list closed for typed text on `false`, from `(count, query)`                                                                                    |
| `state`     | none      | none                   | Receives `{ shown, current, count }` after a change                                                                                                       |

| Member                      | Returns                    | Effect                                               |
| --------------------------- | -------------------------- | ---------------------------------------------------- |
| `show()`, `hide()`          | `boolean`                  | Shows the matches of the text; hides the list        |
| `filter(query)`             | `number`                   | Filters by a text and returns the match count        |
| `activate(option)`          | `boolean`                  | Makes an option active; `undefined` clears it        |
| `next()`, `previous()`      | `boolean`                  | Moves the active option and wraps                    |
| `excludes(option)`          | `boolean`                  | Reports an option that your own `hidden` keeps out   |
| `write(text)`               | `boolean`                  | Writes the field and dispatches `input` and `change` |
| `fail()`, `retry()`         | `boolean`                  | Fails the running query; sends the last query again  |
| `shown`, `failed`           | `boolean`                  | The list shows; the last query failed                |
| `current`                   | `HTMLElement \| undefined` | The active option                                    |
| `count`                     | `number`                   | The enabled matches                                  |
| `input`, `frame`, `listbox` | elements                   | The field, the frame, and the option list            |

| Code              | Thrown when                                                                                                                                                                                                                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LISTBOX_ANATOMY` | The host lacks one text, search, email, url, or tel input with `autocomplete="off"`, or, under `data-vn-caret`, a mark and one such `textarea`; it lacks one `role="listbox"` in a frame that leaves the input out; a `popover` is not `manual`; an `input-group` holds the listbox; the `data-vn-empty` row is doubled or in the listbox |
| `LISTBOX_OPTIONS` | `select` is missing, an option stands in no `Option` row, or its value is of another form than its row states                                                                                                                                                                                                                             |

- On an option that holds a `data-vn-aside` element, write `data-vn-label`.
- Group options in a `role="group"` whose `aria-labelledby` names a `role="presentation"` label in `small text-uppercase fw-semibold font-monospace text-body-secondary px-3 pt-2 pb-1`.
- In a group, add `ps-4` to each option that leads with no icon.
- Refuse `dropdown-header` for a group label.
- Put a flex row inside an option, a group, or a state row. Refuse a display utility on the part itself.
- On an option that cannot be chosen, write `aria-disabled="true"`, and its reason in a `data-vn-aside` element.
- Pass `signal` to the source, and write no option after it aborts.
- Return a promise from an `async` `query` hook under `on` after writing options: the engine clears `aria-busy` to `false` on resolution, including an empty answer.
- In a `query` hook with no promise, or in a listener added to the host, set the host's `aria-busy` to `false` by hand after each answer, an empty one included.
- Resolve a returned query promise only after option writes start. Return nothing from a hook that clears `aria-busy` by hand later.
- For a failure, let the promise of the `query` listener under `on` reject: the `data-vn-failed` row shows. In a listener added to the host, catch the rejection and, unless `signal` aborted, call `choices.fail()`.
- From the Retry button of the `data-vn-failed` row, call `choices.retry()`.
- Size the popup with `listbox-sm` or `listbox-lg` on the host, or with `--vn-listbox-height` by `paint.md` § Set a token.
- For a phone, write `interactive-widget=resizes-content` in the viewport `meta` of the page.
- After a form reset, expect a closed popup.
- After `destroy()`, expect each `hidden` that you wrote to stay.

## VeneerPalette

| Field     | Value                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------ |
| Take when | The product has more places and commands than a menu holds, and the reader finds one from the keyboard |
| Refuse    | A `keydown` handler of your own; `fade` on the modal; a second text input in the modal                 |
| Create    | `createVeneerPalette(host, options)`; `createVeneerPalettePlugin(options)`                             |
| Host      | `data-vn-palette` on a `modal`                                                                         |
| Symbols   | `search`, `box-seam`, `printer`                                                                        |

```html
<button
	class="btn btn-body d-inline-flex align-items-center gap-2"
	type="button"
	data-bs-toggle="modal"
	data-bs-target="#find"
>
	<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
		<use href="#search" /></svg
	>Find
</button>
<div class="modal" id="find" tabindex="-1" aria-label="Find" data-vn-palette data-vn-shortcut="k">
	<div class="modal-dialog modal-dialog-scrollable modal-fullscreen-sm-down">
		<div class="modal-content">
			<div class="modal-header gap-2">
				<svg
					class="flex-shrink-0 text-body-secondary"
					width="1em"
					height="1.5em"
					fill="currentColor"
					aria-hidden="true"
				>
					<use href="#search" />
				</svg>
				<input
					class="form-control form-control-lg border-0 bg-transparent shadow-none ps-1 pe-0"
					type="text"
					aria-label="Find a place or a command"
					placeholder="Find a place or a command"
					autocomplete="off"
					autocapitalize="none"
					autocorrect="off"
					spellcheck="false"
					enterkeyhint="go"
				/>
				<button
					class="btn-close flex-shrink-0 p-3"
					type="button"
					data-bs-dismiss="modal"
					aria-label="Close"
					title="Close"
				></button>
			</div>
			<div class="modal-body p-0">
				<div class="dropdown-menu position-static d-block w-100 border-0 rounded-0">
					<div role="listbox" aria-label="Places and commands">
						<div role="group" aria-labelledby="find-places">
							<div
								class="small text-uppercase fw-semibold font-monospace text-body-secondary px-3 pt-2 pb-1"
								id="find-places"
								role="presentation"
							>
								Places
							</div>
							<a role="option" class="dropdown-item" href="/parcels"
								><span class="d-flex align-items-center gap-3"
									><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
										<use href="#box-seam" /></svg
									>Parcels</span
								></a
							>
						</div>
						<div role="group" aria-labelledby="find-commands">
							<div
								class="small text-uppercase fw-semibold font-monospace text-body-secondary px-3 pt-2 pb-1"
								id="find-commands"
								role="presentation"
							>
								Commands
							</div>
							<div role="option" class="dropdown-item" id="print" data-vn-keywords="paper">
								<span class="d-flex align-items-center gap-3"
									><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
										<use href="#printer" /></svg
									>Print</span
								>
							</div>
						</div>
					</div>
					<p class="dropdown-item-text mb-0" data-vn-empty>No command has those words</p>
				</div>
			</div>
		</div>
	</div>
</div>
```

| Part                  | On                                    | Written by | Meaning                                                                                                                                                                     |
| --------------------- | ------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-vn-recent`      | A `role="group"` in the listbox       | You        | Receives copies of the last choices, except of an option in a page, or with `data-vn-opens`, `data-vn-more`, or a `data-vn-query` element; hides while the field holds text |
| `data-vn-stay`        | An option                             | You        | Runs while the palette stays open                                                                                                                                           |
| `data-vn-confirm`     | An option                             | You        | Runs on its second press, with no `VeneerConfirm`                                                                                                                           |
| `data-vn-page`        | A container of options in the listbox | You        | Names a page, hidden until it opens                                                                                                                                         |
| `data-vn-opens`       | An option                             | You        | Opens the page of that name, with no `click` on the option                                                                                                                  |
| `data-vn-placeholder` | A page                                | You        | The field's placeholder while the page is open, unless `open()` names another                                                                                               |
| `data-vn-query`       | An element in an option               | You        | Receives the typed text, and puts it in the `select` detail                                                                                                                 |
| `data-vn-more`        | An option with `data-vn-pinned`       | You        | Shows only while `limit` holds matches back                                                                                                                                 |
| `data-vn-armed`       | An option                             | Engine     | Waits for its second press                                                                                                                                                  |
| `data-vn-slow`        | The host                              | Engine     | A running query passed `delay`                                                                                                                                              |
| `tabindex="-1"`       | Each option                           | Engine     | Tab moves between the field and Close                                                                                                                                       |
| `aria-keyshortcuts`   | The input                             | Engine     | The keys of `shortcut`                                                                                                                                                      |

| Option     | Attribute          | Default                    | Effect                                                                                                                                                                                             |
| ---------- | ------------------ | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shortcut` | `data-vn-shortcut` | none                       | One letter or digit; Control or Meta with it opens and closes the palette; it does nothing while another modal dialog shows; it does nothing while an element without the palette fills the screen |
| `limit`    | `data-vn-limit`    | `Infinity`                 | Most matches that show                                                                                                                                                                             |
| `delay`    | none               | `150`                      | Milliseconds before a running query shows                                                                                                                                                          |
| `recent`   | none               | `{ limit: 5, values: [] }` | Most recent rows, and the `data-vn-value` of each row to start with, the last choice first                                                                                                         |
| `describe` | none               | `describeListboxCount`     | Returns the status sentence from `(count, query, disabled, more)`                                                                                                                                  |
| `on`       | none               | none                       | Listeners `query`, `select`, `state`                                                                                                                                                               |

| Member                               | Returns                               | Effect                                                           |
| ------------------------------------ | ------------------------------------- | ---------------------------------------------------------------- |
| `modal`                              | `BootstrapModalInterface`             | Opens by `modal.show()` and closes by `modal.hide()`             |
| `open({ page, label, placeholder })` | `boolean`                             | Opens a page, over a hidden palette too; only `page` is required |
| `select(option)`                     | `boolean`                             | Runs an option of the open palette                               |
| `current`                            | `HTMLElement \| undefined`            | The active option                                                |
| `input`, `listbox`                   | elements                              | The field and the option list                                    |
| `choices`                            | `VeneerListboxInterface \| undefined` | The listbox controller                                           |

| Event               | Cancelable | Detail                                           | Fires                                                                                                                                                                        |
| ------------------- | ---------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `query.vn.palette`  | No         | `{ query, signal }`                              | When a host with `data-vn-filter="none"` needs options; an `async` `on.query` hook clears `aria-busy` on resolution, and a hook returning nothing clears `aria-busy` by hand |
| `select.vn.palette` | Yes        | `{ option, value, label, by, secondary, query }` | Before a choice runs; prevented, the palette stays; `secondary` reads `true` under Control or Meta                                                                           |
| `state.vn.palette`  | No         | `{ shown, current, count }`                      | After `shown`, `current`, or `count` changed                                                                                                                                 |

| Code                   | Thrown when                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PALETTE_MODAL`        | The host is no `modal`                                                                                                                                  |
| `PALETTE_MARKER`       | The host lacks `data-vn-palette`                                                                                                                        |
| `PALETTE_PRESENTATION` | The frame carries `popover="manual"`                                                                                                                    |
| `PALETTE_KEY`          | `shortcut` is not one letter or digit, or another live palette holds it; a plugin reports it as a window `error` and starts the palette without the key |
| `PALETTE_OPTIONS`      | An option stands in no `Option` row, or its value is of another form than its row states                                                                |

- Compose `createVeneerPalettePlugin()` after `createBootstrapPlugins()` in one scope.
- Leave `n`, `t`, and `w` out of `shortcut`.
- Do the work in the option's own `click`: a link navigates; a `button` with `command` and `commandfor` runs its command; any other option without `data-vn-opens` takes your listener. Where the choice closes the palette, the `click` runs after the close and after the focus returned to the opener: move the focus in that `click`, never in `hidden.bs.modal`. For a link to a part of the page, move no focus: give that part `tabindex="-1"`, and the browser focuses it after the `click`.
- In `select.vn.palette`, refuse a choice, read `secondary` or `query`, and store the values of `recent`.
- For a link without `data-vn-confirm`, expect no `select.vn.palette` from a press under Control, Meta, or Shift: the browser opens the link.
- Name a page with `aria-label` or `aria-labelledby` on its `data-vn-page` container.
- For typed text, give the page an option with `data-vn-pinned` that holds a `data-vn-query` element.
- Where a source answers, put a `spinner-border spinner-border-sm flex-shrink-0` with `aria-hidden="true"` between the glyph and the input: the spinner takes the place of the glyph after a query runs past `delay`, until the answer.
- For a phone, keep the button of the fence.
- After `destroy()`, expect the recent copies and the page label gone. Call `dispose()` on a modal that your script constructed before the palette: the engine ends only the modal that it constructed.

## VeneerTagger

| Field     | Value                                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| Take when | One field takes many values, from a long set or as free text                                                     |
| Refuse    | A `select` with `multiple` alone; a comma list in one field; a few answers that fit on screen: take `form-check` |
| Create    | `createVeneerTagger(host, options)`; `createVeneerTaggerPlugin(options)`                                         |
| Host      | `data-vn-tagger` on a `div` that wraps one `select` with `multiple`, the token list, the input, and the frame    |

```html
<label class="form-label" for="recipients">Recipients</label>
<div data-vn-tagger>
	<select
		class="form-select"
		id="recipients"
		name="recipients"
		multiple
		autocomplete="off"
		aria-describedby="recipients-hint"
	>
		<option value="desk@example.test" selected>Harbor desk</option>
	</select>
	<div class="form-control tags">
		<ul
			class="d-flex flex-wrap gap-1 list-unstyled m-0"
			data-vn-tokens
			aria-label="Recipients"
		></ul>
		<input
			class="tags-input"
			type="text"
			placeholder="dock@example.test"
			autocomplete="off"
			autocapitalize="none"
			autocorrect="off"
			spellcheck="false"
			enterkeyhint="done"
		/>
	</div>
	<div class="dropdown-menu" popover="manual">
		<div role="listbox" aria-label="Contacts">
			<div role="option" class="dropdown-item" data-vn-value="crew@example.test">Crew</div>
		</div>
		<p class="dropdown-item-text mb-0" data-vn-empty>No matching contacts left</p>
	</div>
</div>
<p class="form-text mb-0" id="recipients-hint">Press Enter to add an address.</p>
```

| Part             | On                         | Written by | Meaning                                                                                              |
| ---------------- | -------------------------- | ---------- | ---------------------------------------------------------------------------------------------------- |
| `data-vn-tokens` | An empty `ul`              | You        | Receives one `chip` with a remove button for each chosen value                                       |
| `data-vn-status` | An `output` after the host | Engine     | Says each change to a screen reader, and shows a refusal under the field until the next key or input |

| Option     | Attribute                     | Default                | Effect                                                                                                                                                                                                                      |
| ---------- | ----------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `limit`    | `data-vn-limit`               | none                   | Most values, a whole number from `0`                                                                                                                                                                                        |
| `strict`   | `data-vn-strict`, by presence | `false`                | Refuses a value that no option of the listbox carries, or that only an option with `aria-disabled="true"` or your own `hidden` carries                                                                                      |
| `min`      | `data-vn-min`                 | `0`                    | Fewest characters that list a match or send a query                                                                                                                                                                         |
| `render`   | none                          | none                   | Returns the `Node` that a `chip` shows before its remove button, from `{ value, label }`; without it, the `chip` shows the label                                                                                            |
| `describe` | none                          | `describeTaggerNotice` | Returns each sentence of the `data-vn-status` output and each remove label from `{ reason, label, query, count, limit }`; `reason` is `add`, `remove`, `duplicate`, `limit`, `unlisted`, `suggestions`, `reset`, or `label` |
| `on`       | none                          | none                   | Listeners `query`, `change`, `state`                                                                                                                                                                                        |

| Member                        | Returns                               | Effect                                                     |
| ----------------------------- | ------------------------------------- | ---------------------------------------------------------- |
| `add(token)`                  | `boolean`                             | Adds a text or a `{ value, label }`; `false` for a refusal |
| `remove(value)`               | `boolean`                             | Removes a value                                            |
| `refresh()`                   | `void`                                | Reads the select again                                     |
| `show()`, `hide()`            | `boolean`                             | Opens the suggestions of the text; closes them             |
| `tokens`                      | `readonly { value, label }[]`         | The chosen values in form order                            |
| `shown`                       | `boolean`                             | The suggestions show                                       |
| `input`, `control`, `listbox` | elements                              | The field, the select, and the option list                 |
| `choices`                     | `VeneerListboxInterface \| undefined` | The listbox controller                                     |

| Event              | Cancelable | Detail                      | Fires                                                                                                                                                                        |
| ------------------ | ---------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `query.vn.tagger`  | No         | `{ query, signal }`         | When a host with `data-vn-filter="none"` needs options; an `async` `on.query` hook clears `aria-busy` on resolution, and a hook returning nothing clears `aria-busy` by hand |
| `change.vn.tagger` | No         | `{ tokens }`                | After the reader, `add()`, or `remove()` changed the values, with every chosen value; `refresh()` and a form reset fire none                                                 |
| `state.vn.tagger`  | No         | `{ shown, current, count }` | After `shown`, `current`, or `count` changed                                                                                                                                 |

| Code                  | Thrown when                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TAGGER_CONTROL`      | The host lacks `data-vn-tagger`, one `select` with `multiple`, or an empty `ul` with `data-vn-tokens`                                            |
| `TAGGER_PARENT`       | The host has no parent node                                                                                                                      |
| `TAGGER_PRESENTATION` | The frame lacks `popover`, the frame holds the select or the token list, or the host stands in an `input-group`                                  |
| `TAGGER_OPTIONS`      | `limit` or `data-vn-limit` is no whole number from `0`, an option stands in no `Option` row, or its value is of another form than its row states |

- Put the `id`, the `name`, `required`, and `aria-describedby` on the select, never on the input.
- Write each suggestion as an option of the listbox, with its value in `data-vn-value`. For options from a source, answer `query.vn.tagger` by § VeneerListbox: the chosen values stay over each answer; an option whose value the field holds stays hidden.
- Write no status line and no `chip` of your own.
- For an action in a chip, put a `button` in the `Node` from `render`: the engine removes on its own remove button alone, so your `button` keeps its press and its keys; the engine writes `disabled` on that remove button alone, so your `button` keeps its own. Keep no state in that `Node`: the engine calls `render` one time for each chip, and again, for another `Node`, after the option takes another label.
- Leave refused text in the field. The engine splits a pasted text at each `,`, `;`, and line break, adds each value, and keeps each refused value in the field, except a duplicate.
- Expect a text that names one listed option by its label, typed or through `add()`, to take the `data-vn-value` of that option; while a query runs, the text is its own value.
- Expect text left in the field to stay out of the form: where it must count, call `add(input.value)` before the submit.
- In the `select`, write an `option` for each chosen value alone: the engine adds one for a value that it takes.
- React to a change in `change.vn.tagger` alone, never again after your own `add()` or `remove()`.
- After your script writes `selected` on an option, call `refresh()`.
- Refuse `--clear` on this input: remove a value by `remove(value)`.
- After a form reset, expect the authored `selected` values, the authored text, and a closed list. Redraw what depends on the values in a `reset` listener, one task later.
- After `destroy()`, expect the chips and the status `output` gone, and the select to keep the chosen values.
