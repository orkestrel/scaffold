# Platform engines

## Before a card

- Call `copy()` and `enter()` in the handler of a press: the browser refuses `enter()` without a recent press.
- Write no `catch` for the promise of a member: a refusal arrives in the `result` event of `VeneerCopier`, and in the `error` event of `VeneerFullscreen` and `VeneerWake`. Write the refusal of an `error` event in the `output` of the fence.

## VeneerCopier

| Field     | Value                                                                                                                  |
| --------- | ---------------------------------------------------------------------------------------------------------------------- |
| Take when | The reader takes a value elsewhere                                                                                     |
| Refuse    | Clipboard calls of your own; a tooltip as the only receipt                                                             |
| Create    | `createVeneerCopier(host, options)`; `createVeneerCopierPlugin(options)`                                               |
| Host      | The element whose `id` a `--copy` button names; an `input` or a `textarea` gives its value, any other element its text |
| Symbols   | `copy`                                                                                                                 |

```html
<div class="d-flex align-items-center gap-2">
	<code class="me-auto" id="reference">NWF-55120-RT</code>
	<button
		class="btn btn-body btn-sm"
		type="button"
		id="copy-reference"
		commandfor="reference"
		command="--copy"
		aria-label="Copy"
		title="Copy"
	>
		<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
			<use href="#copy" />
		</svg>
	</button>
	<output class="visually-hidden" for="copy-reference" aria-label="Copy result"></output>
</div>
```

| Part                                                                               | On           | Written by | Meaning                                                            |
| ---------------------------------------------------------------------------------- | ------------ | ---------- | ------------------------------------------------------------------ |
| `for`                                                                              | An `output`  | You        | The `id` of the button; the `output` takes the words of the result |
| `data-vn-copier-copied`, `data-vn-copier-failed`                                   | The button   | Engine     | The result that the button shows                                   |
| `aria-busy`, the secondary paint, and a spinner in the box of the icon             | The button   | Engine     | A write runs longer than 200 ms                                    |
| The label, the success or danger paint, and a check or an x in the box of the icon | The button   | Engine     | The result, for `duration`                                         |
| `role="alert"`                                                                     | The `output` | Engine     | Its words tell a failure                                           |

| Option     | Attribute               | Default                | Effect                                                                                          |
| ---------- | ----------------------- | ---------------------- | ----------------------------------------------------------------------------------------------- |
| `format`   | `data-vn-copier-format` | none                   | One more type beside the plain text: `text/html`, `image/png`, or `image/svg+xml`               |
| `describe` | none                    | `describeCopierResult` | Words from `(error)`: for the output, and with `undefined` for the success label of the button  |
| `failure`  | none                    | `'Failed'`             | Label of the button after a failure                                                             |
| `duration` | none                    | `2000`                 | Milliseconds that the button shows the result; `0` or `Infinity` leaves the button as it stands |
| `on`       | none                    | none                   | Listeners `copy`, `result`                                                                      |

| Member             | Returns                                               | Effect                                                                                                |
| ------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `copy(trigger)`    | `Promise<void>`                                       | Copies, and shows the result on the `trigger` button; on every `--copy` button of the host without it |
| `format`           | `VeneerCopierFormat \| undefined`                     | The type that the last copy wrote beside the plain text                                               |
| `buttons`          | `ReadonlyMap<HTMLButtonElement, VeneerHoldInterface>` | The buttons that wait or show a result, each with the owner of its classes and its attributes         |
| `alerts`           | `ReadonlyMap<HTMLOutputElement, VeneerHoldInterface>` | The outputs that tell a failure, each with the owner of its `role`                                    |
| `command="--copy"` | none                                                  | Runs `copy()` for the pressed button                                                                  |

| Event              | Cancelable | Detail                    | Fires                                                                                              |
| ------------------ | ---------- | ------------------------- | -------------------------------------------------------------------------------------------------- |
| `copy.vn.copier`   | Yes        | `{ text }`                | Before the write; prevented, the clipboard stays                                                   |
| `result.vn.copier` | No         | `{ text, format, error }` | After the write; `error` stands after a failure alone; `format` stands where that type was written |

| Code             | Thrown when                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `COPIER_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: the buttons and the role of each output are the page's own. A result still to come is dropped.

Rules:

- Refuse a script that trades the icon or the class of the button.
- Give the button `btn-body` or a `btn-KEY` or `btn-outline-KEY` class. Refuse `btn-link`: it takes no result color.
- Give a button of another `role`, such as a palette `option`, an `id` and a visible `output` outside the modal, or show the result from a `result.vn.copier` listener: its label and its paint tell no result.
- Keep the button and the `output` out of the host. Without a `format`, keep each `visually-hidden` word out of it too. Put the `output` after an `input-group`, not in it.
- Write `data-vn-copier-format="text/html"` on a `table`, `image/png` on an `img` with an `alt`, and `image/svg+xml` on the parent of an `svg` with an `aria-label`: the `alt` or the `aria-label` is the plain text.
- Give an `img` of another origin `crossorigin="anonymous"`.

## VeneerFullscreen

| Field     | Value                                                                             |
| --------- | --------------------------------------------------------------------------------- |
| Take when | A map, a preview, or a board needs the whole screen                               |
| Refuse    | `requestFullscreen()` in your script; a script that writes `active` on the button |
| Create    | `createVeneerFullscreen(host, options)`; `createVeneerFullscreenPlugin(options)`  |
| Host      | The element whose `id` a `--fullscreen` button names                              |
| Symbols   | `arrows-fullscreen`                                                               |

```html
<section class="card shadow-sm bg-body overflow-auto" id="yard" aria-labelledby="yard-title">
	<div class="card-body">
		<div class="d-flex align-items-center gap-2 mb-3">
			<h2 class="h5 mb-0" id="yard-title">Yard</h2>
			<output class="flex-grow-1 text-end small min-lh-1" aria-label="Fullscreen result"></output>
			<button
				class="btn btn-body btn-sm"
				type="button"
				commandfor="yard"
				command="--fullscreen"
				aria-label="Fullscreen"
				title="Fullscreen"
				aria-pressed="false"
			>
				<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
					<use href="#arrows-fullscreen" />
				</svg>
			</button>
		</div>
		<p class="mb-0">Dock 4 is free.</p>
	</div>
</section>
```

| Part           | On         | Written by           | Meaning                                               |
| -------------- | ---------- | -------------------- | ----------------------------------------------------- |
| `aria-pressed` | The button | You; then the engine | Write `false`; `true` while the host fills the screen |
| `active`       | The button | Engine               | The host fills the screen                             |

| Option | Attribute | Default | Effect                                       |
| ------ | --------- | ------- | -------------------------------------------- |
| `on`   | none      | none    | Listeners `enter`, `exit`, `change`, `error` |

| Member                          | Returns               | Effect                                                  |
| ------------------------------- | --------------------- | ------------------------------------------------------- |
| `active`                        | `boolean`             | The host fills the screen                               |
| `enter()`, `exit()`, `toggle()` | `Promise<void>`       | Asks for the screen; leaves it; does either by `active` |
| `hold`                          | `VeneerHoldInterface` | Owns what the engine wrote                              |
| `command="--fullscreen"`        | none                  | Runs `toggle()`                                         |

| Event                                       | Cancelable | Detail       | Fires                                                                    |
| ------------------------------------------- | ---------- | ------------ | ------------------------------------------------------------------------ |
| `enter.vn.fullscreen`, `exit.vn.fullscreen` | Yes        | none         | Before `enter()` asks; before `exit()` leaves; prevented, the host stays |
| `change.vn.fullscreen`                      | No         | `{ active }` | After the host entered or left, by the browser too                       |
| `error.vn.fullscreen`                       | No         | `{ error }`  | After the browser refused                                                |

| Code                 | Thrown when                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------- |
| `FULLSCREEN_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: `aria-pressed` and `active` are the page's own, and the host still fills the screen: call `exit()` before it.

Rules:

- Put the button in the host, and give the host `bg-body overflow-auto`. Keep the space around its content in the padding of the host or of a part in it, as the `card-body` of the fence does.
- Put in the host each part that must show with it. Pass `container: host` to `createBootstrapTooltip()` or `createBootstrapPopover()` for a trigger in the host.
- Write no `aria-pressed` on a `--fullscreen` button of another `role`, such as a palette `option`: the engine writes neither `aria-pressed` nor `active` on it.

## VeneerMode

| Field     | Value                                                                                                                                         |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | The reader chooses light, dark, or system, and the choice outlives the page load                                                              |
| Refuse    | A media query of your own; a write of `data-bs-theme` on the host; a part that stays in one mode: write `data-bs-theme` on it, with no engine |
| Create    | `createVeneerMode(host, options)`; `createVeneerModePlugin(options)`                                                                          |
| Host      | `data-vn-mode` on `html` for the page, or on a part with a mode of its own                                                                    |
| Symbols   | `sun`, `moon-stars`, `circle-half`                                                                                                            |

```html
<section class="bg-body text-body p-3" id="preview" data-vn-mode="system" aria-label="Preview">
	<div class="btn-group btn-group-sm" role="group" aria-label="Color mode">
		<button
			class="btn btn-body"
			type="button"
			commandfor="preview"
			command="--mode"
			value="light"
			aria-label="Light"
			title="Light"
			aria-pressed="false"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#sun" />
			</svg>
		</button>
		<button
			class="btn btn-body"
			type="button"
			commandfor="preview"
			command="--mode"
			value="dark"
			aria-label="Dark"
			title="Dark"
			aria-pressed="false"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#moon-stars" />
			</svg>
		</button>
		<button
			class="btn btn-body active"
			type="button"
			commandfor="preview"
			command="--mode"
			value="system"
			aria-label="System"
			title="System"
			aria-pressed="true"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#circle-half" />
			</svg>
		</button>
	</div>
</section>
```

| Part                     | On                   | Written by | Meaning                                                         |
| ------------------------ | -------------------- | ---------- | --------------------------------------------------------------- |
| `data-bs-theme`          | The host             | Engine     | The mode that shows; the engine writes nothing else on the host |
| `id`                     | The host             | You        | The name that `commandfor` of each button lists                 |
| `value`                  | Each `--mode` button | You        | `light`, `dark`, or `system`: the choice that a press takes     |
| `aria-pressed`, `active` | Each `--mode` button | Engine     | The `value` of the button is the choice                         |

| Option   | Attribute            | Default    | Effect                                                                                                               |
| -------- | -------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------- |
| `choice` | `data-vn-mode`       | `'system'` | First choice: `light`, `dark`, or `system`, which follows the device; an attribute of another value counts as absent |
| `print`  | `data-vn-mode-print` | none       | Mode on paper: `light` or `dark`                                                                                     |
| `on`     | none                 | none       | Listener `change`                                                                                                    |

| Member             | Returns                         | Effect                                                                                  |
| ------------------ | ------------------------------- | --------------------------------------------------------------------------------------- |
| `select(choice)`   | `boolean`                       | Takes a choice; `false` where it stands already                                         |
| `refresh()`        | `void`                          | Marks each `--mode` button that the page added after the engine started; fires no event |
| `choice`           | `'light' \| 'dark' \| 'system'` | The choice; `data-vn-mode` keeps the first one                                          |
| `mode`             | `'light' \| 'dark'`             | The mode of the choice                                                                  |
| `command="--mode"` | none                            | Runs `select()` with the `value` of the button                                          |

| Event            | Cancelable | Detail             | Fires                                                                                     |
| ---------------- | ---------- | ------------------ | ----------------------------------------------------------------------------------------- |
| `change.vn.mode` | No         | `{ choice, mode }` | After the choice changed, or the device's mode under `system`; never as the engine starts |

| Code           | Thrown when                                                                              |
| -------------- | ---------------------------------------------------------------------------------------- |
| `MODE_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: `data-bs-theme`, and `aria-pressed` and `active` of each `--mode` button, are the page's own.

Rules:

- For the page, call `createVeneerMode(document.documentElement, { choice })` in a script of the `head` with `type="module"` and `blocking="render"`, after the import map: the first frame shows the mode. Leave a part to the plugin.
- Store `event.detail.choice` on `change.vn.mode`, and pass it as `choice` at the next load: the engine stores nothing.
- Read a stored value by `VENEER_MODE_CHOICES.find((choice) => choice === value) ?? 'system'`, with the list from `@orkestrel/veneer/browser`.
- Write each button with `command="--mode"`, the `id` of the host in `commandfor`, and its choice in `value`, and add `createVeneerModePlugin()` to the scope, beside a factory call too: the plugin takes the press, and the engine writes `aria-pressed` and `active`. Refuse a `click` listener and a `select()` call of your own for these buttons.
- For the page, write an `id` on `html`, and name it in `commandfor`.
- Write the buttons in the markup. After your script adds one, call `refresh()`: the button takes `aria-pressed` and `active`.
- A `--mode` button of another `role`, such as a palette `option`, takes no `aria-pressed` and no `active`.
- Write no `transition: none` rule and no class around a mode change: the engine paints controls in the destination mode at once.

## VeneerSticky

| Field     | Value                                                         |
| --------- | ------------------------------------------------------------- |
| Take when | A `fixed-top` part covers the page                            |
| Refuse    | A banner height written in CSS; a write of `--vn-sticky-size` |
| Create    | `createVeneerSticky(host)`; `createVeneerStickyPlugin()`      |
| Host      | `data-vn-sticky` on the `fixed-top` part, one for a page      |

```html
<header class="navbar fixed-top bg-body border-bottom" data-vn-sticky>
	<div class="container-fluid"><a class="navbar-brand" href="/">Northline</a></div>
</header>
<main class="sticky-offset"><h2 class="sticky-target" id="docks">Docks</h2></main>
```

| Part                              | On                                     | Written by | Meaning                                                               |
| --------------------------------- | -------------------------------------- | ---------- | --------------------------------------------------------------------- |
| `sticky-offset`                   | The content after the host             | You        | Starts at the foot of the host                                        |
| `sticky-target`                   | A part that a `#` link names           | You        | Lands clear of the host                                               |
| `sticky-below`, `sticky-lg-below` | A part that sticks as the page scrolls | You        | Sticks at the foot of the host; the same from `lg` up                 |
| `--vn-sticky-size`                | The root                               | Engine     | The height of the host, and its `top` where it is `fixed` or `sticky` |

| Member | Returns               | Effect                                   |
| ------ | --------------------- | ---------------------------------------- |
| `size` | `number`              | The size in pixels that the root carries |
| `hold` | `VeneerHoldInterface` | Owns `--vn-sticky-size` of the root      |

After:

- `destroy()`: `--vn-sticky-size` of the root is the page's own.

Rules:

- Call the factory in the entry module. Take the plugin only for a page that no address with a `#` opens.
- On a part that sticks as the page scrolls, write `sticky-below` in the place of `sticky-top`.
- Add `overflow-y-auto` to a `sticky-below` part that can outgrow the window.
- Write `sticky-lg-below` on a part that is a drawer under `lg`.

## VeneerWake

| Field     | Value                                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| Take when | The reader looks at the page and does not touch it                                                               |
| Refuse    | A lock with no switch; a `visibilitychange` handler that asks again; a script that writes `active` on the button |
| Create    | `createVeneerWake(host, options)`; `createVeneerWakePlugin(options)`                                             |
| Host      | The element whose `id` a `--wake` button names                                                                   |
| Symbols   | `display`                                                                                                        |

```html
<section class="card shadow-sm" id="checklist" aria-labelledby="checklist-title">
	<div class="card-body">
		<div class="d-flex align-items-center gap-2 mb-3">
			<h2 class="h5 mb-0" id="checklist-title">Checklist</h2>
			<output class="flex-grow-1 text-end small min-lh-1" aria-label="Screen result"></output>
			<button
				class="btn btn-body btn-sm"
				type="button"
				commandfor="checklist"
				command="--wake"
				aria-label="Keep screen on"
				title="Keep screen on"
				aria-pressed="false"
			>
				<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
					<use href="#display" />
				</svg>
			</button>
		</div>
		<p class="mb-0">Count the parcels.</p>
	</div>
</section>
```

| Part           | On         | Written by           | Meaning                                      |
| -------------- | ---------- | -------------------- | -------------------------------------------- |
| `aria-pressed` | The button | You; then the engine | Write `false`; then the value of `requested` |
| `active`       | The button | Engine               | `requested` reads `true`                     |

| Option | Attribute | Default | Effect                                            |
| ------ | --------- | ------- | ------------------------------------------------- |
| `on`   | none      | none    | Listeners `acquire`, `release`, `change`, `error` |

| Member                               | Returns               | Effect                                                                                                             |
| ------------------------------------ | --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `requested`                          | `boolean`             | The reader asked for the lock                                                                                      |
| `active`                             | `boolean`             | The lock holds; the browser can end it while `requested` stays `true`, and the engine asks again as the page shows |
| `acquire()`, `release()`, `toggle()` | `Promise<void>`       | Asks for the lock; drops it; does either by `requested`                                                            |
| `hold`                               | `VeneerHoldInterface` | Owns what the engine wrote                                                                                         |
| `command="--wake"`                   | none                  | Runs `toggle()`                                                                                                    |

| Event                                | Cancelable | Detail       | Fires                                                                              |
| ------------------------------------ | ---------- | ------------ | ---------------------------------------------------------------------------------- |
| `acquire.vn.wake`, `release.vn.wake` | Yes        | none         | Before a request; before `release()` drops a held lock; prevented, nothing changes |
| `change.vn.wake`                     | No         | `{ active }` | After the lock began or ended, by the browser too                                  |
| `error.vn.wake`                      | No         | `{ error }`  | After the browser refused; `requested` reads `false`                               |

| Code           | Thrown when                                                                              |
| -------------- | ---------------------------------------------------------------------------------------- |
| `WAKE_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states |

After:

- `destroy()`: the lock has ended, and `aria-pressed` and `active` are the page's own.

Rules:

- Serve the page over HTTPS.
- Write in the `output` whether the screen stays on, from `active` on `change.vn.wake`.
- For a `form-switch`, await `toggle()` in its `change` listener, then write its `checked` from `requested`.
- Write no `aria-pressed` on a `--wake` button of another `role`, such as a palette `option`: the engine writes neither `aria-pressed` nor `active` on it.
