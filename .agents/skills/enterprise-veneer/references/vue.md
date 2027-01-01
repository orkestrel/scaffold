# Vue

## Install

- Install `vue` at `^3.5.48` beside `@orkestrel/veneer`.
- Import `useEngine` and `useEngineValue` from `@orkestrel/veneer/vue`, and each factory from `@orkestrel/veneer/browser`.
- Take the markup, the options, the members, and the events of an engine from its card.
- Refuse a component, a directive, or a composable of your own around one engine: call `useEngine` with the factory of its card.

## Construct an engine

```ts
import { BOOTSTRAP_MODAL_EVENTS, createBootstrapModal } from '@orkestrel/veneer/browser'
import { useEngine, useEngineValue } from '@orkestrel/veneer/vue'
import { shallowRef, useTemplateRef } from 'vue'

const host = useTemplateRef<HTMLDivElement>('invite')
const done = shallowRef(false)
const modal = useEngine(host, (element) =>
	createBootstrapModal(element, { returnFocus: true, on: { shown: retry } }),
)
const shown = useEngineValue(
	modal,
	[BOOTSTRAP_MODAL_EVENTS.shown, BOOTSTRAP_MODAL_EVENTS.hidden],
	(engine) => engine.isShown(),
)

function open(): void {
	done.value = false
	modal.value?.show()
}

function finish(): void {
	done.value = true
	modal.value?.hide()
}

function retry(): void {
	if (done.value) modal.value?.hide()
}
```

```html
<button class="btn btn-primary" type="button" @click="open">Invite a member</button>
<p role="status">{{ shown ? 'The invitation is open.' : 'No invitation is open.' }}</p>
<div class="modal fade" ref="invite" tabindex="-1" aria-labelledby="invite-title">
	<div class="modal-dialog">
		<div class="modal-content">
			<div class="modal-header">
				<h2 class="modal-title h5" id="invite-title">Invite a member</h2>
				<button
					class="btn-close"
					type="button"
					aria-label="Close"
					title="Close"
					@click="finish"
				></button>
			</div>
			<div class="modal-body">Hana Mori joins Fern Hall.</div>
		</div>
	</div>
</div>
```

- Call `useEngine` and `useEngineValue` in `setup`, before the first `await`.
- Pass the host as a template ref, a getter, or the element, as `document.documentElement` for `createVeneerMode`.
- After a render adds a `--mode` button, as under `v-if`, call `refresh()` in `nextTick`, by `engines-platform.md` § VeneerMode.
- Pass every option in `create`: it runs one time for each element, and again at each activation under `KeepAlive`, and no reactive value that it reads builds the engine again. Change the `:key` of the host for another option. In `create`, never write the ref of the host, and never write a value that its getter reads.
- Read `modal.value` in the script and `modal` in the template. Expect `undefined` until Vue renders the host, while `v-if` keeps the host out, and after the unmount: call a member as `modal.value?.show()`.
- Refuse a write to either ref: both are readonly at run time.
- Call `useEngine` one time for each host, and pass its ref to each component that reads the engine. Refuse a second call for that host: both refs hold one engine, and the first component that leaves ends it for both. Where the second `create` alone passes options, that call ends the engine of the first.
- While a `Suspense` waits for another branch, expect the engine of a host that leaves to end at that render and to leave no backdrop, no scroll lock, and no focus trap. Expect another engine after the `Suspense` turns back and the host returns. Put `KeepAlive` around the `Suspense`, never inside it: inside a `Suspense` that waits, a component that deactivates keeps its engine until the wait ends.
- End an engine by `v-if` on its host, by another `:key`, or by the unmount of its component. Refuse `destroy()` and `dispose()` on it: an engine that other code ends dispatches no event, so its value stays.
- Where a Modal, an Offcanvas, or a Toast is shown, call `hide()`, and remove the host in the `hidden` hook: one that ends while shown fires no `hidden`.
- Name each event of `useEngineValue` from the `*_EVENTS` constant of the family, as `BOOTSTRAP_MODAL_EVENTS.shown`. Expect the value to change after a hook of `on` ran for the same event.
- Call `hide()` again in the `shown` hook, as `retry` does: `hide()` of a Modal does nothing while the Modal opens, as in Bootstrap.
- Where an element that hides opens the Modal, as an item of a menu, hand the opener to `show(opener)` by `scope.md` § Bootstrap families.

## Build a scope

```ts
import {
	createBootstrapPlugins,
	createBootstrapTooltipPlugin,
	createVeneerDragPlugin,
	Veneer,
} from '@orkestrel/veneer/browser'
import { useEngine } from '@orkestrel/veneer/vue'
import { shallowRef, useTemplateRef, watch } from 'vue'

const root = useTemplateRef<HTMLDivElement>('root')
const page = useTemplateRef<HTMLElement>('page')
const screen = shallowRef('members')
const scope = useEngine(
	root,
	(element) =>
		new Veneer(element, {
			plugins: [
				...createBootstrapPlugins(),
				createBootstrapTooltipPlugin({ boot: true }),
				createVeneerDragPlugin(),
			],
		}),
)

watch(
	screen,
	() => {
		if (page.value !== null) scope.value?.start(page.value)
	},
	{ flush: 'post' },
)
watch(
	screen,
	() => {
		if (page.value !== null) scope.value?.stop(page.value)
	},
	{ flush: 'pre' },
)
```

- Build one scope on the root element of the application component, with the plugin list of `scope.md` § Boot a scope.
- Construct it as `new Veneer(element, { plugins })`. Refuse `createVeneer` in `create`: on a root with a live scope it returns that scope, and `useEngine` ends it. The constructor throws `VENEER_ROOT` there.
- After Vue renders a component that arrives later than the scope, call `start(element)` on the element that holds it, in a watcher with `flush: 'post'`: a scope boots no host that Vue renders after its boot. For a `Teleport` in that component, call `start(target)` on its target in `nextTick()`.
- Before Vue removes a component, call `stop(element)` on the element that holds it, in a watcher with `flush: 'pre'`: a Modal that the scope opened leaves its backdrop and its scroll lock on the page when Vue removes it. For a `Teleport` outside that element, call `stop(element)` on its teleported host or target in the same watcher.
- Point a `Teleport` of `data-bs-*` or `data-vn-*` markup at an element inside the root, with `defer`: the scope serves no host outside its root.
- Leave to the scope each host that markup alone serves, as a Collapse, a Tab, or a Tooltip. Call `useEngine` for each engine that the script calls or that takes a function as an option.
- Where the scope built an engine on the host first, expect a factory that takes no options in `create` to return that engine; `useEngine` ends it with the host, and the scope lives on.
- Expect a factory with at least one option key in `create` to end the engine that the scope built on that host, and to build another with those options. Refuse `{}` there, and pass the same document to `createVeneerTable` on a table that a scope bound.
- Repeat in `create` each option that you gave to the plugin of the engine: at the first mount, the engine of a child component starts before the scope, and takes no option of the plugin.

## Bind a model

```ts
import { createVeneerCombobox, createVeneerEditor } from '@orkestrel/veneer/browser'
import { useEngine } from '@orkestrel/veneer/vue'
import { nextTick, shallowRef, useTemplateRef, watch } from 'vue'

const ports = ['Kiel', 'Tallinn', 'Gdynia']
const port = shallowRef('')
const note = shallowRef('')
const combobox = useEngine(useTemplateRef<HTMLDivElement>('picker'), (element) =>
	createVeneerCombobox(element),
)
const editor = useEngine(useTemplateRef<HTMLDivElement>('writer'), (element) =>
	createVeneerEditor(element),
)

watch(port, () => nextTick(() => combobox.value?.refresh()))
watch(note, () => nextTick(() => editor.value?.refresh()))
```

```html
<select class="form-select" id="port" v-model="port">
	<option value="">Choose a port</option>
	<option v-for="name of ports" :key="name">{{ name }}</option>
</select>
<textarea v-model="note" hidden data-vn-editor-control></textarea>
```

- Write the markup of `engines-lists.md` § VeneerCombobox and of `engines-forms.md` § VeneerEditor, with `ref="picker"` and `ref="writer"` on the hosts and with the two controls of the preceding fence.
- Put `v-model` on the `select` of a Combobox and on the `textarea` of an Editor, never on the input or on the region. Refuse `v-model.lazy` on the `textarea`.
- From the engine to the model, write no code.
- From the model to the engine, call `refresh()` in `nextTick`. Refuse a watcher with `flush: 'post'` for it: that watcher runs before Vue writes the select.
- Render the options of the select with `v-for`. Leave the listbox and the region empty in the template.
- Write an option that holds elements, such as a second line, as `<component is="option">`, never as `<option>`.

## Look up a linked record

```ts
import { createVeneerCombobox } from '@orkestrel/veneer/browser'
import { useEngine } from '@orkestrel/veneer/vue'
import { computed, shallowRef, useTemplateRef } from 'vue'

interface Booking {
	readonly id: string
	readonly title: string
	readonly closed: boolean
	readonly due: string
	readonly tone: 'warning' | 'danger'
}

const chosen = shallowRef<Pick<Booking, 'id' | 'title'> | undefined>({
	id: 'OS-2',
	title: 'Oslo Quay 2',
})
const rows = shallowRef<readonly Booking[]>([])
const listed = computed(() => rows.value.some((row) => row.id === chosen.value?.id))
useEngine(useTemplateRef<HTMLDivElement>('lookup'), (element) =>
	createVeneerCombobox(element, {
		on: {
			query: async ({ detail: { query, signal } }) => {
				const reply = await fetch(`/bookings?q=${encodeURIComponent(query)}`, { signal })
				if (!reply.ok) throw new Error('Booking search failed')
				rows.value = await reply.json()
			},
			change: ({ detail: { to } }) => {
				chosen.value = to ? { id: to.value, title: to.label } : undefined
			},
		},
	}),
)
```

```html
<div ref="lookup" data-vn-combobox data-vn-filter="none" data-vn-min="2">
	<select class="visually-hidden" aria-label="Linked booking">
		<option value="" hidden></option>
		<option
			v-if="chosen && !listed"
			:value="chosen.id"
			:label="chosen.title"
			selected
			hidden
		></option>
		<component
			:is="'option'"
			v-for="row of rows"
			:key="row.id"
			:value="row.id"
			:label="row.title"
			:selected="row.id === chosen?.id"
		>
			<span class="d-flex align-items-center gap-2">
				<svg
					class="flex-shrink-0"
					width="16"
					height="16"
					fill="currentColor"
					aria-hidden="true"
					data-vn-aside
				>
					<use href="#box-seam" />
				</svg>
				<span v-if="row.closed" class="flex-grow-1 text-truncate text-decoration-line-through"
					>{{ row.title }}</span
				>
				<span v-else class="flex-grow-1 text-truncate">{{ row.title }}</span>
				<span
					class="small font-monospace text-nowrap px-1 rounded-1"
					:data-vn-tone="row.tone"
					data-vn-aside
					>{{ row.due }}</span
				>
			</span>
		</component>
	</select>
	<input class="form-select" type="text" autocomplete="off" aria-label="Linked booking" hidden />
	<div class="dropdown-menu" popover="manual">
		<div role="listbox" aria-label="Linked bookings"></div>
		<p class="dropdown-item-text mb-0" data-vn-short hidden>Type at least 2 characters.</p>
		<p class="dropdown-item-text mb-0" data-vn-slow hidden>Searching bookings.</p>
		<p class="dropdown-item-text mb-0" data-vn-empty hidden>No matching bookings.</p>
	</div>
</div>
```

- Return a promise from an `async` `on.query` hook after writing the reactive option ref: the engine clears `aria-busy` after Vue patches the select and the Combobox renders its options.
- Await any `async` watcher inside the `query` hook before resolving. A synchronous `watch` settles before `aria-busy` clears.
- Hold one `option` with `selected` and `hidden` for the chosen record when the hits lack it: its label stays in the field and counts as no listed option under `data-vn-min`.
- Hold the chosen record's `id` and `title` in one ref. Bind `:value="chosen.id"` on the stand-in `option`. Bind `:selected="row.id === chosen?.id"` on each listed row. Write `{ id: to.value, title: to.label }` or `undefined` in `on.change`: the select and combobox keep the chosen id when an answer returns the chosen record or omits it, and keep each later pick.
- Paint a near or past date inside an option with `data-vn-tone="warning"` or `data-vn-tone="danger"`, and keep `text-body-secondary` off option parts: both tones hold 4.5:1 contrast at rest and on the active fill across all three packs, while `text-body-secondary` falls under 4.5:1 on the active fill.

## Keep what the engine writes

Hold each binding of the following table off the host of an engine and off each part that the `Written by` column of its card gives to the engine.

Inside a `Teleport`, write one element around the host of an engine that writes a sibling of its host: `VeneerDrag`, `VeneerTagger`, `VeneerTree` with `reorder`, and `BootstrapOffcanvas` write one. Refuse a `Teleport` that moves a Modal to another document: its backdrop stays in the first document.

| Binding                                                                                                                                     | The page shows                                                                                                      | Do                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A static `class`                                                                                                                            | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                                                                                                |
| `:class` whose value stays                                                                                                                  | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                                                                                                |
| `:class` whose value changes or empties                                                                                                     | Vue alone, and `show` is gone                                                                                       | Refuse; bind it on a wrapper or on a child                                                                                                                                                                                                                                                                                                                              |
| `:style` with an object that names no property that the engine writes                                                                       | Both                                                                                                                | Write it; never empty it                                                                                                                                                                                                                                                                                                                                                |
| `:style` with text that changes, a `:style` that empties, or an object that names a property that the engine writes, as `display`           | Vue alone                                                                                                           | Refuse                                                                                                                                                                                                                                                                                                                                                                  |
| `v-show`                                                                                                                                    | Vue alone, after a change                                                                                           | Refuse; put it on a wrapper, or take `v-if`                                                                                                                                                                                                                                                                                                                             |
| A bound attribute whose value stays, or that the engine never writes                                                                        | Both                                                                                                                | Write it; check the `Written by` cell of the card                                                                                                                                                                                                                                                                                                                       |
| A bound attribute or property that the engine writes and whose value changes, as `aria-hidden` of a Modal or `hidden` on a step of a Wizard | Vue alone                                                                                                           | Refuse                                                                                                                                                                                                                                                                                                                                                                  |
| `:value` or `v-model` on a part whose value the engine writes, as the `meter` of a password field or the input of a Combobox                | Vue alone, at each render                                                                                           | Refuse                                                                                                                                                                                                                                                                                                                                                                  |
| A static `value` on that part, in a render function or on the root of a component that takes an attribute from its parent                   | Vue alone, at each render                                                                                           | Refuse; a plain compiled template keeps both. Refuse `v-bind="…"` or a dynamic attribute name beside a static `value`                                                                                                                                                                                                                                                   |
| `Transition` around a host that `v-if` removes                                                                                              | Vue alone: the element stays through the transition, after its engine ended                                         | Refuse; § Construct an engine                                                                                                                                                                                                                                                                                                                                           |
| `v-memo` over a refused binding                                                                                                             | Vue alone, after the value of the memo changes                                                                      | Refuse                                                                                                                                                                                                                                                                                                                                                                  |
| Text, children, or `v-html` in a part that the engine fills                                                                                 | Vue alone, after a change                                                                                           | Leave the part empty                                                                                                                                                                                                                                                                                                                                                    |
| `v-for` on the options of a Combobox select                                                                                                 | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                                                                                                |
| `v-for` on the rows of a `VeneerTable` body                                                                                                 | Both                                                                                                                | Write it with the row key in `:key` and `data-table-key` on each `tr`, `data-table-column` on each declared cell, the same first rows in the grid, and no `binding.row`. Through the array, add, move, or remove a row, or change a cell: the grid gives a row that Vue inserts or moves the place that it takes in the body, and a sort in force still orders the body |
| `v-for` or `v-if` on the items of a `VeneerOverflow` row                                                                                    | Both                                                                                                                | Write a keyed `v-for` or `v-if` on the items, with no `:key` on the row and no watcher for the focus                                                                                                                                                                                                                                                                    |
| `:value` or `v-model` on a control of a `VeneerForm`                                                                                        | Vue alone, and the document takes it at its next read                                                               | Refuse; § Bind a form                                                                                                                                                                                                                                                                                                                                                   |
| `v-for` or `v-if` on a node that any other engine moves or removes                                                                          | The engine alone, and a later node lands wrong or raises an error                                                   | Prevent `move` of a `VeneerDrag`, or `close` of an Alert, and change the state; § Reorder a list                                                                                                                                                                                                                                                                        |
| `TransitionGroup` over the nodes that an engine moves, as the items of a `VeneerDrag`                                                       | The engine alone; with the event prevented, Vue alone: an item that leaves stays in the host through its transition | Refuse; § Reorder a list                                                                                                                                                                                                                                                                                                                                                |
| Any binding on the root of a scope                                                                                                          | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                                                                                                |

## Bind a form

- Hold the document of `createForm` in `setup`, and pass it as `document` to `createVeneerForm` in `create`.
- Pass the first values in `values` of `createForm`. Refuse `:value` and `v-model` on a control of the form: a render writes over the text of the control, and the document takes it at its next read. Write a value from script with `fill` on the document.
- Read `dirty`, a value, and each refusal from the document, through `useEngineValue` with the events of `engines-forms.md` § VeneerForm.
- End the document with `destroy()` in `onScopeDispose`: `useEngine` ends the engine alone.

## Reorder a list

```ts
import type { VeneerDragEventMap } from '@orkestrel/veneer/browser'
import { createVeneerDrag } from '@orkestrel/veneer/browser'
import { useEngine } from '@orkestrel/veneer/vue'
import { nextTick, shallowRef, useTemplateRef } from 'vue'

const tasks = shallowRef(['Labels', 'Seals', 'Manifest'])
const status = shallowRef('')
const list = useTemplateRef<HTMLUListElement>('list')

useEngine(list, (element) => createVeneerDrag(element, { on: { move } }))

function move(event: VeneerDragEventMap['move']): void {
	event.preventDefault()
	const { members, to } = event.detail
	const moved = members.flatMap(({ dataset }) => (dataset.task === undefined ? [] : [dataset.task]))
	tasks.value = tasks.value.filter((task) => !moved.includes(task)).toSpliced(to, 0, ...moved)
	status.value = `${moved.join(', ')}: place ${to + 1} of ${tasks.value.length}.`
	void settle(document.activeElement)
}

async function settle(control: Element | null): Promise<void> {
	await nextTick()
	if (control instanceof HTMLElement && document.activeElement !== control) control.focus()
}
```

```html
<ul class="list-group" id="tasks" ref="list" aria-label="Tasks" data-vn-drag>
	<li
		class="list-group-item d-flex align-items-center gap-2"
		v-for="task of tasks"
		:key="task"
		:aria-label="task"
		:data-task="task"
	>
		<span class="flex-grow-1 min-w-0">{{ task }}</span>
	</li>
</ul>
<p role="status">{{ status }}</p>
```

- Add the buttons of `engines-components.md` § VeneerDrag to each item, and its plugin to the scope. Under `data-vn-limited`, hold the ref, as `const drag = useEngine(…)`, and call `drag.value?.refresh()` in the last line of `settle`.
- Pass `on: { move }`, call `preventDefault()` there, and change the array: Vue moves the rows. Refuse the default move under `v-for`.
- Take `move`, never `commit`: `commit` must return after the rows rendered, and Vue renders later.
- After the move, write the sentence of the move in an element with `role="status"`, and return the focus to the control that moved the row, after `nextTick`: a `VeneerDrag` writes no sentence for a move that you prevent, and the focused row can lose the focus as Vue moves it.

## Fill a toast template

```html
<div
	class="toast-container position-fixed bottom-0 end-0"
	ref="stack"
	role="group"
	aria-label="Receipts"
	data-vn-toaster
>
	<template data-vn-toast="receipt" v-html="receipt"></template>
</div>
```

- Hold the markup of each toast of `engines-components.md` § VeneerToaster in a constant, and fill its `template` with `v-html`: Vue puts the children of a native `template` on the element, outside the fragment that the engine clones.
- Pass the words of a toast in `text` of `push()`. Refuse text of a reader in the constant.

## Keep a screen alive

- Under `KeepAlive`, expect the engine to end at each deactivation and to build again at each activation, on the same element.
- Hold in `setup` what must outlive the engine, as a form document, a grid, or a `shallowRef`. Pass it or fill it in `create`.

## Catch errors

- Expect an error of `create`, and of the first `read`, in the error handler of Vue: `onErrorCaptured` of a parent, then `app.config.errorHandler` unless `onErrorCaptured` returns `false`.
- After a failed `create`, change the `:key` of the host: the ref stays `undefined` until `create` runs again. After a failed first `read`, expect the value to stay `undefined` until a named event reads again.
- Expect an error of a later `read` as a window `error` event, by `scope.md` § Catch errors.
