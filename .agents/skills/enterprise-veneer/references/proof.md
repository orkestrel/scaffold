# Proof

## Prove the task

```ts
export function readPage() {
	const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
	if (canvas === null) throw new Error('The browser draws no canvas')
	const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])
	const names = new Set(rules.flatMap((rule) => rule.cssText.match(/\.[a-z][\w-]*/gi) ?? []))
	const parts = [...document.querySelectorAll('*')]
	const shown = parts.filter((part) => part.checkVisibility({ visibilityProperty: true }))
	const field = 'input:not([type=checkbox], [type=radio], [type=range]), select, textarea'
	const scrollers = shown.filter(
		(part) =>
			part.scrollHeight > part.clientHeight &&
			/auto|scroll/.test(getComputedStyle(part).overflowY) &&
			!part.matches('html, body, textarea, select'),
	)
	const inks = [
		{ of: '*', by: 'color', bar: 4.5 },
		{ of: '.form-control, .form-select, .form-check-input', by: 'border-bottom-color', bar: 3 },
		{
			of: ':is(.nav-pills, .list-group) :is(.active, [aria-current]:not([aria-current=false])), .progress-bar',
			by: 'background-color',
			bar: 3,
		},
	]
	const faint = inks.flatMap(({ of, by, bar }) =>
		shown
			.filter(
				(part) =>
					part.matches(of) &&
					!part.closest(':disabled, .disabled, .visually-hidden') &&
					(by !== 'color' ||
						part.matches(field) ||
						[...part.childNodes].some((node) => node.nodeType === 3 && node.nodeValue?.trim())),
			)
			.map((part) => {
				const pseudo = by === 'color' && part.matches(':placeholder-shown') ? '::placeholder' : null
				const ink = getComputedStyle(part, pseudo).getPropertyValue(by)
				const fills = parts
					.filter((node) => node.contains(part) && (by === 'color' || node !== part))
					.map((node) => getComputedStyle(node).backgroundColor)
				const [back = 0, front = 0] = [['white', ...fills], [ink]].map((colors) => {
					for (const color of colors) {
						canvas.fillStyle = color
						canvas.fillRect(0, 0, 1, 1)
					}
					const [red = 0, green = 0, blue = 0] = [...canvas.getImageData(0, 0, 1, 1).data].map(
						(value) => (value > 10 ? ((value / 255 + 0.055) / 1.055) ** 2.4 : value / 3294.6),
					)
					return 0.2126 * red + 0.7152 * green + 0.0722 * blue
				})
				const ratio = (Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05)
				return { by, bar, ratio, part }
			})
			.filter(({ ratio }) => ratio < bar),
	)
	const lists = {
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		classes: parts.flatMap((part) => [...part.classList].filter((name) => !names.has(`.${name}`))),
		fields: shown.filter((part) => part.matches(`:is(${field}):not([type=file], [autocomplete])`)),
		scrollers,
		nested: scrollers.filter((part) => scrollers.some((one) => one !== part && one.contains(part))),
		faint,
	}
	return JSON.stringify(lists, (_, value) =>
		value instanceof Element ? value.outerHTML.slice(0, 120) : value,
	)
}
```

- Open the built page, with every sheet on its own origin, in a browser that `SKILL.md` § Install admits and that reports `prefers-reduced-motion: reduce`. In each state that a rule of this file reaches, call `readPage()` in the page.
- Before you trust a list, plant its fault in the page, read it in the list, and remove it: a class that no sheet holds, an `input` with no `autocomplete`, a `div` wider than the page, a region that scrolls inside another, and a pale word.
- Open the page in a tab of its own. Refuse a preview frame whose `sandbox` lacks `allow-forms`: the browser drops each submission in it, and Save does nothing.
- Act by real presses, taps, and keys. Refuse `click()`, `dispatchEvent()`, and a method of the engine in their place.

| Check   | Do                                                                             | Passes when                                                                                             |
| ------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Start   | Listen for `error` and `unhandledrejection` on `window`, ahead of every script | Neither fires, from the load to the last check                                                          |
| Lists   | Read `classes` and `fields`                                                    | `classes` holds `hide`, `slide`, `modal-open`, and icon names alone; `fields` is empty                  |
| Names   | Read the accessibility tree of the browser                                     | Each control has a role and a name, and no two buttons of a region share a name                         |
| Result  | Do the task, then load the page again                                          | The stored value is the one you entered, and the page said so one time: `patterns.md` § Report a result |
| Refusal | Send the form with a required field empty, then press another button of it     | Nothing is sent, the refused field takes the focus, and its message shows; then one press acts          |
| Save    | Save, edit while the save runs, then make a save fail                          | Each state shows its row of `patterns.md` § Save a form, and the later edit and the refused values stay |
| Loss    | Press a `data-vn-confirm` button one time, then Escape                         | `data-vn-armed` comes and goes, and nothing is lost                                                     |
| Choice  | Pick an option by one press, and by one tap on a touch screen                  | The `FormData` of the form holds the value, the list is closed, and the focus is in the field           |
| Rows    | Select rows, then sort, filter, and change the page                            | The same records stay selected                                                                          |
| Move    | Move an item, then one with `aria-disabled="true"`, then load the page again   | The first keeps its place, and the second never leaves its own                                          |

## Read the widths

- Read the page at 320, 390, and 1280 pixels, and at each breakpoint that the page uses and one pixel under it, as 991 and 992 for `lg`.
- Look at a screenshot of each state at 390 and at 1280: each rule of `screen.md` holds, no word is cut, no part covers another, and the main button shows.

| Check  | Do                                                                                                                      | Passes when                                                                                                                                |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Lists  | Read `overflow`, `nested`, and `scrollers`                                                                              | `overflow` is `0`, `nested` is empty, and each of `scrollers` is a region of `layout.md` § Own one scroll region, or an open panel or list |
| Window | Scroll a region of an `svh-lg-N` part down, then change its folder, filter, sort, or page, to none, one, and many items | The height of the part stays from `lg`, and the `scrollTop` of the region reads `0`                                                        |
| Drawer | Open an `offcanvas-lg` panel at 991, then widen to 992                                                                  | The panel stands in the page, and no `offcanvas-backdrop` stays                                                                            |
| Popup  | Open each menu, list, and tip at the end of its region, and over an open modal                                          | Its box is inside the window, and `document.elementFromPoint()` at its center returns a part of it                                         |
| Banner | Follow each `#` link                                                                                                    | The top of the target is at or under the foot of the `fixed-top` bar                                                                       |

## Read both modes and each pack

- Put the page in `light` and in `dark`, with no `data-vn-theme` and with each one that the page offers, and read every state in each pair.
- Reach the states that the page has: a typed value, a placeholder, a refused field, a checked and an empty box, an active item, an open menu, an open modal, a toast, and an `alert`.
- Pass where `faint` is empty. Correct what it lists by `paint.md` § Hold the contrast bars, and read each word over a picture or a gradient in a screenshot: `faint` reads fills alone.
- Pass a mark of state where a word or an `aria-label` tells the same state: `paint.md` § Ink a mark.
- Change the pack, then the mode: each leaves the other as it was, and both hold after a load.

## Drive by keyboard

- Leave the pointer alone, and do the whole task from the top of the page.

| Part                                                     | Press                                      | Passes when                                                                                                                      |
| -------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Every control                                            | Tab, then Shift+Tab                        | The focus meets each control in reading order, stops on nothing hidden, and leaves every part but an open `modal` or `offcanvas` |
| The focused element                                      | Tab, in each pack                          | It, its frame, or its label has an `outline-style` of `solid` or a `box-shadow`; `auto` fails                                    |
| `modal`, `offcanvas`                                     | Enter on the opener, Escape                | The focus moves in, then returns to the opener                                                                                   |
| `dropdown`                                               | ArrowDown on the toggle, Escape            | The focus moves to the first item, then returns to the toggle                                                                    |
| `VeneerAutocomplete`, `VeneerCombobox`, `VeneerTagger`   | Letters, ArrowDown, Enter; letters, Escape | Enter writes the value, Escape closes the list and leaves a `modal` around it open, and the focus stays in the field             |
| `nav-tabs`, `VeneerRove`, `VeneerTree`, `VeneerCalendar` | Tab, then an arrow key                     | The row, the tree, or the grid of days takes one Tab stop, and the arrow moves inside it                                         |
| `VeneerSplitter`, `VeneerResizer`                        | An arrow key on the separator              | `aria-valuenow` changes                                                                                                          |
| `VeneerDrag`                                             | Alt with an arrow key on the grip          | The item moves, the grip keeps the focus, and the `output` after the list tells the place                                        |

## Read the teardown

- Ahead of the factory call, take `const before = host.cloneNode(true)`. End the engine by `scope.md` § Tear down, remove each empty `class` and `style`, and pass where `host.isEqualNode(before)` is `true`, or where the card names the difference beside `destroy()`.
- Read `destroyed` of a Veneer engine, or `isDisposed()` of a Bootstrap replacement, as `true`. Where no plugin of the scope serves the host, press it: nothing happens, and no `error` fires.
- Construct again on the same host, or leave the view and return: no `REGISTRY_CONFLICT`, one event for each press, and one toast stack.
- Destroy the scope with a `modal` open: no `modal-backdrop`, no `modal-open`, and no `overflow` in the `style` of the `body`.
- Destroy a list engine while a query runs: its `signal.aborted` reads `true`, and the late answer changes nothing.

## Report

- Correct each check that fails, then run it again with every check that the change reaches.
- List each check with what you read, and the browser, the widths, the modes, and the packs that you read it in.
- List each check that you left out, with its cause, and each gap by `SKILL.md` § Report a gap. Never report either as passed.
- Where a desktop browser stood in for a phone, tell that no phone was read: its toolbar changes the height of an `svh-lg-N` part, and its keyboard covers a list.
