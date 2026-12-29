# Scope

## Load the sheets

- Load the two sheets of every page by `screen.md` § Load and boot, and the sheet of a theme pack by `paint.md` § Pick a pack and a mode.
- Link the stylesheet from the page. Import it from the entry module only where `types` of `tsconfig.json` holds `vite/client`.
- Refuse a sheet route in a TypeScript import, as in `import '@orkestrel/veneer/styles'`: TypeScript 6 fails with TS2882.
- Refuse Bootstrap's own sheet beside these routes.
- On a page with no bundler, map these names in one `<script type="importmap">` before the first module: `@orkestrel/veneer`, `@orkestrel/form`, and `@orkestrel/table`, each with its `/browser` route, and `@orkestrel/contract` and `@orkestrel/emitter`. Map a name to `dist/src/core/index.js` of its package under `node_modules/`, and its `/browser` route to `dist/src/browser/index.js` there.
- In a Sass file under Vite, write `@use '@orkestrel/veneer/styles/scss'`. Each sheet route takes `/scss`.

## Boot a scope

```ts
import {
	createBootstrapPlugins,
	createBootstrapTooltipPlugin,
	createVeneer,
	createVeneerCopierPlugin,
	createVeneerSplitterPlugin,
} from '@orkestrel/veneer/browser'

createVeneer(document, {
	plugins: [
		...createBootstrapPlugins(),
		createBootstrapTooltipPlugin({ boot: true }),
		createVeneerCopierPlugin(),
		createVeneerSplitterPlugin({ min: 20 }),
	],
})
```

- Call `createVeneer` one time for a page, in the entry module, ahead of every other call, and list every plugin in that call: a scope with no plugin serves nothing. A later call on the same root returns the live scope and ignores its options.
- To change the plugins of a root, call `destroy()` on its scope, then `createVeneer`.
- Spread `createBootstrapPlugins()` first. A later plugin of the same family replaces the earlier one in its place.
- On a page that calls factories alone, boot the scope all the same: without the Dropdown plugin, no press outside a menu closes it.
- For the marked hosts and the commands of an engine, add its plugin. The scope starts each marked host as it boots. It starts a routed host at the first press that names it, and the host of a `--popout` button as it boots. Start a Popover, a Tooltip, and a Toast by § Bootstrap families. While the document loads, it starts every booted host at the window's `load` event.
- After you add markup to a booted page, call `start(element)` on the scope that `createVeneer` returned, with the element that holds the markup. Before you remove markup, call `stop(element)`: the scope ends the engines that it started there, and stays live.
- Refuse a host in a plugin factory, as in `createVeneerSplitterPlugin(host)`.
- Give a scope on an element, `createVeneer(host, { plugins })`, its own full list: the nearest scope alone serves an element, and a family that its list lacks does nothing there.

## Construct one engine

```ts
import { createVeneerSplitter, isHTMLElement } from '@orkestrel/veneer/browser'

const host = document.querySelector('#panes')
if (!isHTMLElement(host)) throw new Error('The page lacks #panes')
const splitter = createVeneerSplitter(host, {
	min: 20,
	on: { change: (event) => localStorage.setItem('panes', String(event.detail.to)) },
})
splitter.resize(40)
```

- For one host, or where your script calls the controller, take the factory. For every marked host of the page, take the plugin. Copy the call from the `Create` cell of the card. Where that cell names a plugin alone, follow `engines-components.md` § Before a card.
- Pass the factory the element that carries the `Host` attribute. Refuse a selector, a list, and `document`.
- Narrow the element with `isHTMLElement`, `isHTMLButtonElement`, `isHTMLFormElement`, `isHTMLTableElement`, or `isHTMLInputElement`.
- For the live engine of a host in another module, call its factory without options, and pass the same grid document to `createVeneerTable`. For an engine of the scope, read it at once after `createVeneer` when `document.readyState` is `'complete'`, or in a `load` listener added after `createVeneer`.
- To reach a Bootstrap replacement without making one, call `getInstance` on its class, as in `BootstrapModal.getInstance(host)`: it returns `null` where none lives. `getOrCreateInstance(host, options)` makes a missing one. A Veneer engine has neither.

## Resolve options

Read the sources of an option in this order; the last source that sets it wins.

1. The engine's default.
2. The options of the plugin, for a Veneer engine: a Bootstrap plugin takes none beside `boot`.
3. The attribute of the host: `data-vn-*` for a Veneer engine; `data-bs-config`, then `data-bs-*`, for a Bootstrap replacement; `data-bs-*` alone for a Popover and a Tooltip.
4. The options of the factory call.

- In a factory call that passes options, repeat the plugin's options: that call reads sources 1, 3, and 4 alone.
- Pass options in the first factory call for a host: that call replaces an engine that the scope or a call without options built, and a later call ignores its options. To change them, end the engine by § Tear down, then call the factory. Leave out an option key in the place of `undefined`, and pass no second `document` to a live `VeneerForm` or `VeneerTable`.
- Write a number attribute as digits, as in `data-vn-min="20"`, with no unit and no `+`.
- To keep off an attribute that a card marks `by presence`, leave it out: `data-vn-overlay="false"` turns it on. To turn a `data-bs-*` attribute off, write `"false"`.
- Pass a function in a factory call or a Veneer plugin call, and pass Bootstrap's `allowList`, `sanitize`, and `sanitizeFn` in a factory call: markup carries none of them.

## Listen to events

- Key a hook of the `on` option by the first word of the event: `on: { change }` hears `change.vn.splitter`. In TypeScript, take `on` first: it types `event.detail`.
- Give `on` of a Veneer engine a function under each key, and no key but the `Listeners` of the card: the engine refuses any other with its `*_OPTIONS` code.
- Pass `on` in the first factory call for a host: the engine binds its hooks at construction alone, and releases them at its teardown.
- For many hosts, listen on an ancestor: `NAME.vn.ENGINE` fires on the host and bubbles, as `change.vn.mode` does. On a non-video `VeneerPopout`, listen by `on` or on the host instead. Where hosts nest, compare `event.target` with the host.
- Call `preventDefault()` only on an event whose card reads `Yes` under `Cancelable`.
- Read the first state from the controller, as in `createVeneerMode(host).mode`. To hear an event that fires as the engine starts, pass `on` in the factory call.

Key a hook of a Bootstrap replacement by Bootstrap's own word, as the following table gives it, with the family's name in the place of `FAMILY`.

| Hook in `on`      | Event                                 | Families                                                           | Cancelable |
| ----------------- | ------------------------------------- | ------------------------------------------------------------------ | ---------- |
| `show`, `hide`    | `show.bs.FAMILY`, `hide.bs.FAMILY`    | Collapse, Dropdown, Modal, Offcanvas, Popover, Tab, Toast, Tooltip | Yes        |
| `shown`, `hidden` | `shown.bs.FAMILY`, `hidden.bs.FAMILY` | The same                                                           | No         |
| `hidePrevented`   | `hidePrevented.bs.FAMILY`             | Modal                                                              | Yes        |
| `hidePrevented`   | `hidePrevented.bs.FAMILY`             | Offcanvas                                                          | No         |
| `inserted`        | `inserted.bs.FAMILY`                  | Popover, Tooltip                                                   | No         |
| `close`           | `close.bs.alert`                      | Alert                                                              | Yes        |
| `closed`          | `closed.bs.alert`                     | Alert                                                              | No         |
| `slide`           | `slide.bs.carousel`                   | Carousel                                                           | Yes        |
| `slid`            | `slid.bs.carousel`                    | Carousel                                                           | No         |
| `activate`        | `activate.bs.scrollspy`               | Scrollspy                                                          | No         |
| `toggle`          | `toggle.vn.button`                    | Button                                                             | No         |

- Read the properties of a `.bs.` event itself: it carries no `detail`. `relatedTarget` names the opener on `show` and `shown` of a Modal or an Offcanvas, the toggle on a Dropdown, the other tab on a Tab, the incoming item on a Carousel, and the link on a Scrollspy. `clickEvent` holds the press on the page that closed a Dropdown. `direction`, `from`, and `to` tell a Carousel slide. On a Button, read `event.detail.active`.
- Listen for a Dropdown event on the toggle, for a Popover or a Tooltip event on the trigger, and for a Scrollspy event on the element that carries `data-bs-spy`.

## Invoke commands

```html
<button class="btn btn-body" type="button" commandfor="book" command="--next">Next</button>
```

- On a `button` with `type="button"`, name the target's id in `commandfor` and the command in `command`.
- Meet the `Needs` cell of the command: without it, the press does nothing.
- To refuse the press and keep the focus, write `aria-disabled="true"` on the button. On a `VeneerEditor` command button and on `--previous`, `--next`, or `--captions` of a `VeneerPlayer`, write `disabled` instead.
- From a script, call the controller's method where the engine's card names one. With none, act on the native element or press the command button.

| Command                                                                | Target                                                                                                                          | Needs                                                                             |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `--copy`                                                               | The element that holds the text                                                                                                 | `createVeneerCopierPlugin()`                                                      |
| `--clear`                                                              | The `input`; outside autocomplete and combobox, take `text` or `search` alone; refuse a `textarea` and a `data-vn-tagger` input | `createVeneerAutocompletePlugin()`; `createVeneerComboboxPlugin()` for a combobox |
| `--follow`                                                             | The `data-vn-follow` host                                                                                                       | `createVeneerFollowPlugin()`                                                      |
| `--fullscreen`                                                         | The element to enlarge                                                                                                          | `createVeneerFullscreenPlugin()`                                                  |
| `--popout`                                                             | The element to move out                                                                                                         | `createVeneerPopoutPlugin()`; or a live `VeneerPopout`                            |
| `--wake`                                                               | The element that keeps the screen on                                                                                            | `createVeneerWakePlugin()`                                                        |
| `--mode`                                                               | The element whose mode the press sets; the button carries the choice in `value`                                                 | `createVeneerModePlugin()`                                                        |
| `--previous`, `--next`, `--first`, `--last`, `--backward`, `--forward` | The `data-vn-drag` host; the button stands in the item                                                                          | `createVeneerDragPlugin()`                                                        |
| `--previous`, `--next`, `--indent`, `--outdent`                        | The `data-vn-tree` host with `data-vn-reorder`                                                                                  | A live `VeneerTree`                                                               |
| `--previous`, `--today`, `--next`                                      | The `data-vn-calendar` host                                                                                                     | A live `VeneerCalendar`                                                           |
| `--previous`, `--next`                                                 | The `data-vn-wizard` form                                                                                                       | A live `VeneerWizard`                                                             |
| `--play`, `--mute`, `--captions`, `--previous`, `--next`               | The `data-vn-player` host                                                                                                       | A live `VeneerPlayer`                                                             |
| `--reveal`                                                             | The `data-vn-password` host                                                                                                     | A live `VeneerPassword`                                                           |
| `--browse`                                                             | The `data-vn-intake` host                                                                                                       | A live `VeneerIntake`                                                             |
| `--bold`, `--italic`, `--code`, `--link`, `--unlink`                   | The `data-vn-editor` host                                                                                                       | A live `VeneerEditor`                                                             |
| `--heading`, `--quote`, `--fence`, `--list`, `--ordered`               | The `data-vn-editor` host                                                                                                       | A live `VeneerEditor`                                                             |
| `--task`, `--check`, `--undo`, `--redo`                                | The `data-vn-editor` host                                                                                                       | A live `VeneerEditor`                                                             |

## Catch errors

```ts
import { isVeneerError } from '@orkestrel/veneer'

window.addEventListener('error', (event) => {
	if (isVeneerError(event.error)) console.error(event.error.code, event.error.context)
})
```

- Expect a throw from a factory call and from a method. Expect a window `error` event from a boot and from a press.
- Read `code`, then correct the markup or the option that the engine's card names for it. Refuse a `catch` that hides it.
- Find a code that the following table lacks in the card of the engine that its first word names.

| Code                 | Thrown when                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `COMPONENT_ELEMENT`  | `getOrCreateInstance` finds no element for its host or its selector                                        |
| `VENEER_ROOT`        | `new Veneer()` meets a live scope on its root: call `createVeneer`                                         |
| `VENEER_DESTROYED`   | `start(element)` runs on a destroyed scope, or an engine starts through one                                |
| `VENEER_DESTROY`     | An engine failed as its scope ran `stop(element)` or `destroy()`; `context.errors` holds each failure      |
| `REGISTRY_CONFLICT`  | `create()` or `new` meets a live engine of the same family on the host                                     |
| `REGISTRY_COMPONENT` | The host belongs to another document, or the plugin does not admit the engine                              |
| `DROPDOWN_MENU`      | `show()` on a Dropdown toggle with no `dropdown-menu`; a `VeneerMenu` whose toggle has no `dropdown-menu`  |
| `TIP_HIDDEN`         | `show()` on a Tooltip or a Popover whose trigger has `display: none` in its `style`                        |
| `TIP_OPTIONS`        | `data-vn-popover` names no template that holds an element; `trusted-types` of the page leaves out `veneer` |

## Tear down

```ts
import { createVeneerSplitter } from '@orkestrel/veneer/browser'

export function mountPanes(host: HTMLElement): () => void {
	const splitter = createVeneerSplitter(host, { min: 20, max: 80 })
	return () => splitter.destroy()
}
```

| Lifetime                       | Call        | Then true      |
| ------------------------------ | ----------- | -------------- |
| A Veneer engine, and the scope | `destroy()` | `destroyed`    |
| A Bootstrap replacement        | `dispose()` | `isDisposed()` |

- Before its host leaves the page, end each engine that your factory call made. Then call `destroy()` on the scope that `createVeneer` returned: the scope ends only the engines that it started.
- For markup that leaves a live page, call `stop(element)` by § Boot a scope.
- In a Vue component, follow `vue.md`. In a component of another framework, construct in the mount hook and end in the unmount hook. Keep its bindings off each attribute, class, and child that a card gives to the engine. When the framework swaps the element, end the engine and construct it on the element that stands.
- Leave the cleanup of a Veneer engine to its teardown, and read in its card what stays. The values and the text that the reader set stay.
- On an open Dropdown, call `hide()` before `dispose()`: without it, the menu stays open. A pressed Button stays pressed.
- On a Modal, an Offcanvas, or a Toast whose `phase` is not `hidden`, listen for `hidden.bs.FAMILY` with `{ once: true }` and call `dispose()` in a `setTimeout` there, then call `hide()`: the engine returns the focus after that event. `dispose()` alone hides it at once, with no motion, no event, no return of the focus, and no close of a menu inside it.
- On a Modal whose `phase` is `showing`, call `hide()` at its `shown.bs.modal` event: it ignores an earlier call.
- Before you destroy a scope, call `dispose()` on each Popover and Tooltip that your factory made inside an Offcanvas of that scope: the scope hides the Offcanvas with no event, and the tip keeps its panel.
- No engine fires an event that tells its end: read `destroyed` or `isDisposed()`.

## Bootstrap families

- Refuse Bootstrap's own script and Popper on the page. In the place of `new bootstrap.Modal(host, options)`, call the factory of the family, as `createBootstrapModal(host, options)`.
- Refuse Bootstrap's class statics, as `VERSION` and `Default`, a selector string in a constructor, and the jQuery interface.
- Take the whole markup and the `data-bs-*` options from `enterprise-bootstrap`, and write the parts of the following table.
- Start a Popover or a Tooltip by its factory, or by its plugin with `{ boot: true }` after the spread. Show a Toast by `createBootstrapToast(host).show()`. Any other family starts at boot or at its first press, with no call of yours: `createBootstrapPlugins()` starts a Scrollspy at boot, on each host with `data-bs-spy="scroll"` in the root of the scope.

| Family    | Write                                                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alert     | `data-bs-dismiss="alert"` on a `button` in the `alert`                                                                                                                                            |
| Button    | `data-bs-toggle="button"` on a `button` that holds a pressed state and does no more: the plugin writes `active` and `aria-pressed`                                                                |
| Carousel  | `carousel-item` parts in the `carousel`; `data-bs-target="#ID"` with `data-bs-slide="next"` or `data-bs-slide-to="N"` on a `button`; `data-bs-ride="carousel"` on a host that moves with no press |
| Collapse  | `data-bs-toggle="collapse"` and `data-bs-target="#ID"` on a `button`; the `id` on the `collapse`                                                                                                  |
| Dropdown  | `data-bs-toggle="dropdown"` on a `button` beside its `dropdown-menu`                                                                                                                              |
| Modal     | `data-bs-toggle="modal"` and `data-bs-target="#ID"` on the opener; a `modal-dialog` in the `modal`; `data-bs-dismiss="modal"` on a `button` in it; `fade` on the `modal` for the motion           |
| Offcanvas | `data-bs-toggle="offcanvas"` and `data-bs-target="#ID"` on the opener; `data-bs-dismiss="offcanvas"` on a `button` in the `offcanvas`                                                             |
| Popover   | `data-bs-toggle="popover"`, `data-bs-title`, and `data-bs-content` on the trigger                                                                                                                 |
| Scrollspy | `data-bs-spy="scroll"` and `data-bs-target="#NAV_ID"` on the part that scrolls, or on the `body` where the page itself scrolls; `href="#SECTION_ID"` on each link of the navigation               |
| Tab       | `data-bs-toggle="tab"`, `"pill"`, or `"list"` with `data-bs-target="#PANE_ID"` on each `button`; the `id` on each `tab-pane`                                                                      |
| Toast     | `data-bs-dismiss="toast"` on a `button` in the `toast`                                                                                                                                            |
| Tooltip   | `data-bs-toggle="tooltip"` and `title` on the trigger                                                                                                                                             |

- Write `aria-expanded` on each trigger of a Collapse and on each toggle of a Dropdown, `true` where the page draws its panel open and `false` elsewhere. Leave each later change to the engine.
- Leave to the engine what it writes: `hidden="until-found"` on a closed, searchable `collapse`; `aria-modal` on a shown Modal or Offcanvas, and `role="dialog"` where its markup names no role; `aria-describedby` on the trigger of a shown Tooltip; `aria-describedby` on the trigger of a shown Popover that is no dialog; `aria-label` on a `button` with no name of its own that opens a Tooltip or a Popover, from its `title` or its `data-bs-title` when `html` is `false`; `aria-haspopup`, `aria-expanded`, and `aria-controls` on the trigger of a dialog Popover.
- Where the title of such a `button` is an option, where `html` is `true`, or where `selector` delegates the tip, write its `aria-label` yourself.

Add an attribute of the following table to the host, or to the toggle of a Dropdown, a Popover, or a Tooltip. In a factory call, pass the words after `data-bs-` in camel case, as `returnFocus: true`.

| Veneer attribute               | Family           | Effect                                                                |
| ------------------------------ | ---------------- | --------------------------------------------------------------------- |
| `data-bs-searchable="true"`    | Collapse         | The browser's search finds the text of the closed panel and opens it  |
| `data-bs-return-focus="true"`  | Dropdown         | The focus returns to the toggle after a press on an item              |
| `data-bs-return-focus="true"`  | Modal, Offcanvas | The focus inside it returns to the opener after a close               |
| `data-bs-return-focus="true"`  | Popover          | The focus inside its panel returns to the trigger after a close       |
| `data-bs-edges="true"`         | Scrollspy        | Marks the first link at the start of the scroll, the last at its end  |
| `data-bs-overlay="true"`       | Toast            | Hides the toast when a Modal or an Offcanvas opens                    |
| `data-vn-popover="NAME"`       | Popover          | Shows a clone of the `popover` in `<template data-vn-popover="NAME">` |
| `data-bs-role="dialog"`        | Popover          | Makes the panel a dialog that takes the focus                         |
| `data-bs-persistent="true"`    | Popover, Tooltip | Escape closes it, and the pointer over the panel holds it             |
| `data-bs-auto-close="outside"` | Popover, Tooltip | A press outside closes it                                             |
| `data-bs-padding="N"`          | Popover, Tooltip | Keeps `N` pixels, 8 by default, between the panel and its boundary    |

- Put every space beside a `collapse` panel inside it, as padding of one child: write `div class="collapse"`, then `div class="pt-3"`, then the content. Refuse a `gap` of the parent, a margin on the content, and a border, a padding, or `card` on the panel: each makes the page jump at an end of the motion.
- Put a `collapse-horizontal` panel in a `d-flex` row with no wrap, and give its content one width with `text-nowrap`. Refuse `flex-wrap`: the panel drops under the button as it grows.
- In a factory call that constructs a Collapse, pass `toggle: false`: without it, the call opens or closes the panel. For a live Collapse, call `BootstrapCollapse.getInstance(host)` or `BootstrapCollapse.getOrCreateInstance(host, { toggle: false })` instead.
- A Collapse ignores `show()`, `hide()`, and `toggle()` while its panel moves, as Bootstrap does: read `phase`, or wait for `shown.bs.collapse` or `hidden.bs.collapse`. Refuse `dispose()` during the motion.
- After a press on a `data-bs-toggle` opener, the focus of a Modal or an Offcanvas returns to that opener, with no option. For `show(opener)` in a script, pass `returnFocus: true`, or write `data-bs-return-focus="true"` on the host: the focus then returns to `opener`, or, with none, to the element that held the focus at the show. Where an item of a menu opens the part, hand over the toggle of the menu as `opener`: write no fallback for that.
- Where the opener can leave the page, write `data-bs-return-focus='{"fallback":["#next-row"]}'`, or pass `returnFocus: { fallback: [row, '#create', find] }`: after the opener, the engine tries each entry in order, an element, a selector, or a function that returns one.
- Where an act inside the surface chooses the place, pass `returnFocus: { target: find }`: the engine calls the function at the return, before the opener, and tries the opener, then `fallback`, where it returns nothing. Refuse a `hidden` listener that moves the focus.
- For one panel that is a menu from `md` up and a bottom sheet under `md`, listen to `show.bs.dropdown` on the toggle. Where `matchMedia('(min-width: 768px)')` matches, move the panel into the `dropdown-menu`. Where it does not match, call `preventDefault()` on the event, move the panel into the `offcanvas-body` of the `offcanvas-bottom`, and call `createBootstrapOffcanvas(sheet, { returnFocus: true }).show(toggle)`.
- For a target that the page draws later, pass a function: the engine resolves a selector as it starts, and calls a function at the return.
- For a return with no scroll, add `preventScroll: true` beside `fallback`, in the option or in the record of the attribute.
- On an Alert that can hold the focus as it closes, pass `returnFocus: { fallback }` to `createBootstrapAlert` as the page draws the alert: after `closed.bs.alert`, where the alert held the focus, the engine focuses the first entry that takes it. Refuse `data-bs-return-focus`, `returnFocus: true`, and a `target` there.
- Give a Popover that holds controls a named template with a `popover-header`, `data-bs-role="dialog"`, and `data-bs-return-focus="true"`. In the `template`, write one whole `popover` with its `popover-arrow`, `popover-header`, and `popover-body`. Close it by a `button` of the template with `data-bs-dismiss="popover"`: the sanitizer removes a `button` from a string.
- Refuse untrusted text in a named template: the engine does not sanitize it. Refuse `sanitize: false` and a `sanitizeFn` of your own on text that a reader wrote.
- For a Popover or a Tooltip with controls inside a Modal or an Offcanvas, pass `container`, an element inside the panel: the focus trap of the panel lets the focus reach no control outside it.
- At the `hide.bs.offcanvas` event, call `hide()` on each Popover and Tooltip inside the panel: a closed Offcanvas keeps the box of each trigger, and so its tip.
- Open a submenu by a `dropdown-item dropdown-toggle` with `data-bs-toggle="dropdown"` and `aria-haspopup="menu"`, directly in a `dropend` of the menu.
- On a Modal, write `aria-labelledby`, and `aria-describedby` where it asks a question.
- Where a Modal or an Offcanvas refuses both Escape and a press on the backdrop, pass `backdrop: 'static'` and `keyboard: false`: with focus inside the panel, a static backdrop alone refuses no Escape. Each refusal sends `hidePrevented`, and a Modal bounces. Where Back on a phone or Escape with focus outside the panel must close the part, pass neither. Either option alone refuses the close request.
- After the content of a shown Modal changes height, call `handleUpdate()`.
- Where the page requires Trusted Types, name the policy `veneer` in `trusted-types`.

Pass a factory the options of the following table, flat and under Bootstrap's own names. Each of Bootstrap's options has the default of Bootstrap 5.3.8. Each option of the preceding table is `false` by default, but `padding` is `8` and `role` is `'tooltip'`.

| Family               | Options beside `on`                                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------- |
| Alert                | `returnFocus`                                                                                   |
| Button, Tab          | None                                                                                            |
| Carousel             | `interval`, `keyboard`, `pause`, `ride`, `touch`, `wrap`                                        |
| Collapse             | `parent`, `toggle`, `searchable`                                                                |
| Dropdown             | `autoClose`, `boundary`, `display`, `offset`, `popperConfig`, `reference`, `returnFocus`        |
| Modal                | `backdrop`, `focus`, `keyboard`, `returnFocus`                                                  |
| Offcanvas            | `backdrop`, `keyboard`, `scroll`, `returnFocus`                                                 |
| Scrollspy            | `offset`, `rootMargin`, `smoothScroll`, `target`, `threshold`, `edges`                          |
| Toast                | `animation`, `autohide`, `delay`, `overlay`                                                     |
| Tooltip, its words   | `title`, `html`, `template`, `customClass`, `sanitize`, `sanitizeFn`, `allowList`               |
| Tooltip, its place   | `placement`, `fallbackPlacements`, `offset`, `padding`, `boundary`, `container`, `popperConfig` |
| Tooltip, its opening | `trigger`, `delay`, `animation`, `selector`, `autoClose`, `persistent`                          |
| Popover              | Those of Tooltip, with `content`, `returnFocus`, and `role`                                     |

Call the members of the following table.

| Family           | Members beside `element`, `isDisposed()`, and `dispose()`                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| Alert            | `isShown()`, `phase`, `close()`                                                                          |
| Button           | `isActive()`, `toggle(force)`                                                                            |
| Carousel         | `index`, `isCycling()`, `isSliding()`, `next()`, `prev()`, `to(index)`, `cycle()`, `pause()`, `resume()` |
| Collapse         | `isShown()`, `phase`, `show()`, `hide()`, `toggle()`                                                     |
| Dropdown         | `isShown()`, `menu`, `placement`, `show(reference)`, `hide()`, `toggle()`, `update()`                    |
| Modal            | `isShown()`, `phase`, `show(relatedTarget)`, `hide()`, `toggle(relatedTarget)`, `handleUpdate()`         |
| Offcanvas        | `isShown()`, `phase`, `isFixed()`, `show(relatedTarget)`, `hide()`, `toggle(relatedTarget)`              |
| Popover, Tooltip | `isShown()`, `phase`, `isEnabled()`, `tip`, `placement`, `show()`, `hide()`, `toggle()`, `update()`      |
| Scrollspy        | `current`, `refresh()`                                                                                   |
| Tab              | `isActive()`, `pane`, `show()`                                                                           |
| Toast            | `isShown()`, `phase`, `show()`, `hide()`                                                                 |

- On a Button, call `toggle(true)` for the pressed state and `toggle(false)` for the other: a call that changes no state fires no `toggle.vn.button`. Call `toggle()` for the opposite of the state that it has.
- Read `phase` as `hidden`, `showing`, `shown`, or `hiding`. `isShown()` is `true` from the start of a show to the start of a hide. On a Toast, it stays `true` to the end of the hide.
- On a Popover or a Tooltip, also call `enable()`, `disable()`, and `toggleEnabled()`. For other words, call `setContent` with a record of the slots, `'.tooltip-inner'`, or `'.popover-header'` and `'.popover-body'`. On a shown panel, the call fills the slots in place.
