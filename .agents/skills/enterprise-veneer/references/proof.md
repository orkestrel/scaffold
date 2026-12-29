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
		fields: shown.filter((part) =>
			part.matches(
				`:is(${field}):not([type=file], [type=button], [type=submit], [type=reset], [type=image], [autocomplete])`,
			),
		),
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
- Before you trust a list, plant its fault in the page, read it in the list, and remove it. Plant a class that no sheet holds, an `input` with no `autocomplete`, a `div` wider than the page, a region that scrolls inside another, and a pale word.
- Open the page in a tab of its own. Refuse a preview frame whose `sandbox` lacks `allow-forms`.
- Act by real presses, taps, and keys. Refuse `click()`, `dispatchEvent()`, and a method of the engine in their place.
- Ahead of every script, listen for `error` and `unhandledrejection` on `window`. Refuse a page that sends one before the last check.
- Read the accessibility tree of the browser. Give each control a role and a name, and refuse one name on two buttons of a region.
- Do the task, and read one message of its result by `patterns.md` § Report a result. Load the page again, and read each value and each place that you set.
- Hold each state of a save to its row of `patterns.md` § Save a form.

| Check   | Do                                                                         | Passes when                                                                                                                                   |
| ------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Lists   | Read `fields`, and `classes` but for the names of your icons               | `fields` is empty, and `classes` holds no name but `hide`, `slide`, and `modal-open`                                                          |
| Refusal | Send the form with a required field empty, then press another button of it | The form sends nothing, the refused field takes the focus, its message shows, and the other button acts on one press                          |
| Save    | Save, edit before the answer, then make a save fail                        | The later edit stays, and the values of the failed save stay                                                                                  |
| Loss    | Press a `data-vn-confirm` button one time, then press Escape               | The press writes `data-vn-armed`, Escape removes it, and the action never runs                                                                |
| Choice  | Pick an option by one press, and by one tap on a touch screen              | The `FormData` of the form holds the value, the focus is in the field, and the list of a `VeneerAutocomplete` or a `VeneerCombobox` is closed |
| Rows    | Select rows, then sort, filter, and change the page                        | The same records stay selected                                                                                                                |
| Move    | Drag an item with `aria-disabled="true"`, then press its keys              | The item stays in its place                                                                                                                   |

## Read the widths

- Read the page at 320, 390, and 1280 pixels, and at each breakpoint that the page uses and one pixel under it, as 991 and 992 for `lg`.
- At each width, read `overflow`, `nested`, and `scrollers`. Refuse an `overflow` over `0`, and a part in `nested`. Hold each part of `scrollers` to `layout.md` § Own one scroll region, but for an open panel or list.
- Look at a screenshot of each state at 390 and at 1280. Hold it to each rule of `screen.md`. Refuse a cut word, a part that covers another, and a main button out of sight.
- Open each menu, list, and tip at the end of its region, and over an open modal. Refuse a box that crosses the edge of the window. Read `document.elementFromPoint()` at the center of each box, and refuse a part from outside the box.
- Scroll a region of an `svh-lg-N` part down, then change its folder, filter, sort, or page. Read its `scrollTop` as `0`.

| Check  | Do                                                               | Passes when                                                     |
| ------ | ---------------------------------------------------------------- | --------------------------------------------------------------- |
| Window | Fill an `svh-lg-N` part with no item, with one, and with many    | From `lg`, the part keeps one height                            |
| Drawer | Open an `offcanvas-lg` panel at 991, then widen to 992           | The panel stands in the page, and no `offcanvas-backdrop` stays |
| Banner | Follow each `#` link under a `fixed-top` bar of a `VeneerSticky` | The top of a `sticky-target` is at or under the foot of the bar |

## Read both modes and each pack

- Put the page in `light` and in `dark`, with no `data-vn-theme` and with each one that the page offers, and read every state in each pair.
- Reach the states that the page has, such as a typed value, a placeholder, a refused field, a checked and an empty box, an active item, an open menu, an open modal, a toast, and an `alert`.
- Pass where `faint` is empty. Correct what it lists by `paint.md` § Hold the contrast bars. Read each word over a picture or a gradient in a screenshot.
- Pass a mark of state where a word or an `aria-label` tells the same state: `paint.md` § Ink a mark.
- Change the pack, then the mode, then load the page. Read both as you set them.

## Drive by keyboard

- Leave the pointer alone, and do the whole task from the top of the page.
- Press Tab through the page, then Shift+Tab. Refuse a control out of the reading order, a stop on a hidden part, and a part that holds the focus, but for an open `modal` or `offcanvas`.
- In each pack, read the focused element, its frame, its label, its `::-webkit-slider-thumb` or `::after`, or its `image-compare-grip`. Take an `outline-style` of `solid`, or a `box-shadow` other than `none`, on one of them. Refuse `auto`.

| Part                                                                                   | Press                                                              | Passes when                                                                                                                         |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `modal`, `offcanvas` (but for `data-bs-scroll="true"` with `data-bs-backdrop="false"`) | Enter on the opener, Escape                                        | The focus moves in, then returns to the opener                                                                                      |
| `dropdown`                                                                             | ArrowDown on the toggle, Escape                                    | The focus moves to the first item, then returns to the toggle                                                                       |
| `VeneerAutocomplete`, `VeneerCombobox`, `VeneerTagger`                                 | Letters, ArrowDown, Enter; letters, Escape                         | Enter writes the value, Escape closes the list and leaves a `modal` around it open, and the focus stays in the field                |
| `nav-tabs`, `VeneerRove`, `VeneerTree`, `VeneerCalendar`                               | Tab, then an arrow key                                             | The row, the tree, or the grid of days takes one Tab stop, and the arrow moves inside it                                            |
| `VeneerSplitter`, `VeneerResizer`                                                      | An arrow key on the separator                                      | `aria-valuenow` changes                                                                                                             |
| `VeneerDrag`                                                                           | Alt with an arrow key on the grip, or on the row of a `VeneerTree` | The item moves, the focus stays, and the `output` after the list tells the place; on a `tbody`, read the `output` after its `table` |

## Read the teardown

- Ahead of the factory call, take `const before = host.cloneNode(true)`. End the engine by `scope.md` § Tear down, remove each empty `class` and `style`, and pass where `host.isEqualNode(before)` is `true`, or where the card names the difference beside `destroy()`.
- Read `destroyed` of a Veneer engine, or `isDisposed()` of a Bootstrap replacement, as `true`. Where no plugin serves the host, press it, and refuse an effect or an `error`.
- Construct again on the same host, or leave the view and return. Refuse a `REGISTRY_CONFLICT`, two events for one press, and a second toast stack.
- Destroy the scope with a scope-owned `modal` open: the page keeps no `modal-backdrop`, and the `body` keeps no `modal-open` and no `overflow` in its `style`. Call `dispose()` on a modal made by `createBootstrapModal` first.
- Destroy a list engine before its query ends: the `signal.aborted` of the query reads `true`, and the late answer changes nothing.

## Report

- Correct each check that fails, then run it again with every check that the change reaches.
- List each check with what you read, and the browser, the widths, the modes, and the packs that you read it in.
- List each check that you left out, with its cause, and each gap by `SKILL.md` § Report a gap. Never report either as passed.
- Where a desktop browser stood in for a phone, tell that no phone was read.
