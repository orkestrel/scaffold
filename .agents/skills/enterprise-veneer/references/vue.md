# Vue

## Install

- Install `vue` 3.5.48 or later beside `@orkestrel/veneer`.
- Import `useEngine` and `useEngineValue` from `@orkestrel/veneer/vue`, and each factory from `@orkestrel/veneer/browser`.
- Take the markup, the options, the members, and the events of an engine from its card. This file holds what differs in a Vue component.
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
- Pass every option in `create`: it runs one time for each element, and no reactive value that it reads builds the engine again. To change an option, change the `:key` of the host. In `create`, never unmount the component and never write the host: neither its ref nor a value that its getter reads.
- Read `modal.value` in the script and `modal` in the template. Expect `undefined` until Vue renders the host, while `v-if` keeps the host out, and after the unmount: call a member as `modal.value?.show()`.
- Refuse a write to either ref: both are readonly at run time.
- Call `useEngine` one time for each host, and pass its ref to each component that reads the engine. Refuse a second call for that host: both refs hold one engine, and the first component that leaves ends it for both.
- While a `Suspense` waits for another branch, expect the engine of a host that leaves to end at that render and to leave no backdrop, no scroll lock, and no focus trap. Expect another engine after the host returns. Put `KeepAlive` around the `Suspense`, never inside it: inside a `Suspense` that waits, a component that deactivates keeps its engine until the wait ends.
- End an engine by removing its host: by `v-if`, by another `:key`, or by the unmount of its component. Refuse `destroy()` and `dispose()` on it: an engine that other code ends dispatches no event, so its value stays.
- To close a shown Modal, Offcanvas, or Toast with its motion, call `hide()`, and remove the host in the `hidden` hook: an engine that ends while shown fires no `hidden`.
- Name each event of `useEngineValue` from the `*_EVENTS` constant of the family, as `BOOTSTRAP_MODAL_EVENTS.shown`. Expect the value to change after a hook of `on` ran for the same event.
- Call `hide()` again in the `shown` hook, as `retry` does: `hide()` of a Modal does nothing while the Modal opens, as in Bootstrap.
- Where an element that hides opens the Modal, as an item of a menu, hand the opener to `show(opener)` by `scope.md` § Bootstrap families.

## Build a scope

```ts
import { createBootstrapPlugins, createVeneerDragPlugin, Veneer } from '@orkestrel/veneer/browser'
import { useEngine } from '@orkestrel/veneer/vue'
import { shallowRef, useTemplateRef, watch } from 'vue'

const root = useTemplateRef<HTMLDivElement>('root')
const page = useTemplateRef<HTMLElement>('page')
const screen = shallowRef('members')
const scope = useEngine(
	root,
	(element) =>
		new Veneer(element, { plugins: [...createBootstrapPlugins(), createVeneerDragPlugin()] }),
)

watch(
	screen,
	() => {
		if (page.value !== null) scope.value?.start(page.value)
	},
	{ flush: 'post' },
)
```

- Build one scope on the root element of the application component, with the plugin list of `scope.md` § Boot a scope.
- Construct it as `new Veneer(element, { plugins })`. Refuse `createVeneer` in `create`: on a root with a live scope it returns that scope, and `useEngine` ends it. The constructor throws `VENEER_ROOT` there.
- After Vue renders a component that arrives later than the scope, call `start(element)` on the element that holds it, in a watcher with `flush: 'post'`: `useEngine` builds one engine and starts no scope for the children of its host.
- Leave to the scope each host that markup alone serves, as a Collapse, a Tab, or a Tooltip. Call `useEngine` for each engine that the script calls or that takes a function as an option.
- Expect a factory that takes no options in `create` to return the engine that the scope built on that host; `useEngine` ends it with the host, and the scope lives on.
- Expect a factory that takes options in `create` to end the engine that the scope built on that host, and to build another with those options.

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
- Put `v-model` on the `select` of a Combobox and on the `textarea` of an Editor, never on the input or on the region that the engine fills.
- From the engine to the model, write no code: Vue hears the choice and the edit.
- From the model to the engine, call `refresh()` in `nextTick`. Refuse a watcher with `flush: 'post'` for it: that watcher runs before Vue writes the select.
- Render the options of the select with `v-for`. Leave the listbox and the region empty in the template.

## Keep what the engine writes

Hold each binding of the following table off the host of an engine and off each part that the `Written by` column of its card gives to the engine.

Inside a `Teleport`, write one element around the host of an engine that writes a sibling of its host: `VeneerDrag`, `VeneerTagger`, `VeneerTree`, and `BootstrapOffcanvas`. Refuse a `Teleport` that moves a Modal to another document: its backdrop stays in the first document.

| Binding                                                                                                                                           | The page shows                                                                                                      | Do                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A static `class`                                                                                                                                  | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                               |
| `:class` whose value stays                                                                                                                        | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                               |
| `:class` whose value changes or empties                                                                                                           | Vue alone: `show` and each class of the engine are gone                                                             | Refuse; bind it on a wrapper or on a child                                                                                                                                                                                                                                                             |
| `:style` with an object that names no property that the engine writes                                                                             | Both                                                                                                                | Write it; never empty it                                                                                                                                                                                                                                                                               |
| `:style` with text that changes, a `:style` that empties, or an object that names a property that the engine writes, as `display`                 | Vue alone                                                                                                           | Refuse                                                                                                                                                                                                                                                                                                 |
| `v-show`                                                                                                                                          | Vue alone: it owns `display`                                                                                        | Refuse; put it on a wrapper, or take `v-if`                                                                                                                                                                                                                                                            |
| A bound attribute whose value stays, or that the engine never writes, as `aria-label`                                                             | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                               |
| A bound attribute or property that the engine writes and whose value changes, as `aria-expanded`, `aria-modal`, or `hidden` on a step of a Wizard | Vue alone                                                                                                           | Refuse                                                                                                                                                                                                                                                                                                 |
| `:value` or `v-model` on a part whose value the engine writes, as the `meter` of a password field or the input of a Combobox                      | Vue alone, at each render                                                                                           | Refuse                                                                                                                                                                                                                                                                                                 |
| A static `value` on that part, in a render function or on the root of a component that takes an attribute from its parent                         | Vue alone, at each render                                                                                           | Refuse; any other compiled template keeps both                                                                                                                                                                                                                                                         |
| `Transition` around a host that `v-if` removes                                                                                                    | Vue alone: the element stays through the transition, after its engine ended                                         | Refuse; § Construct an engine                                                                                                                                                                                                                                                                          |
| `v-memo` over a refused binding                                                                                                                   | Vue alone, after the value of the memo changes                                                                      | Refuse                                                                                                                                                                                                                                                                                                 |
| Text, a child, or `v-html` in a part that the engine fills                                                                                        | Vue alone                                                                                                           | Leave the part empty                                                                                                                                                                                                                                                                                   |
| `v-for` on the options of a Combobox select                                                                                                       | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                               |
| `v-for` on the rows of a `VeneerTable` body                                                                                                       | Both                                                                                                                | Write it, with the key of the row in `:key` and in `data-table-key` of each `tr`, and no `binding.row`. Through the array, add, move, or remove a row, or change a cell: the grid gives a row that Vue inserts or moves the place that it takes in the body, and a sort in force still orders the body |
| `:value` or `v-model` on a control of a `VeneerForm`                                                                                              | Vue alone, and the document takes it at its next read                                                               | Refuse; § Bind a form                                                                                                                                                                                                                                                                                  |
| `v-for` or `v-if` on a node that any other engine moves or removes                                                                                | The engine alone, and Vue places a later node wrong                                                                 | Prevent `move` of a `VeneerDrag`, or `close` of an Alert, and change the state; § Reorder a list                                                                                                                                                                                                       |
| `TransitionGroup` over the nodes that an engine moves, as the items of a `VeneerDrag`                                                             | The engine alone; with the event prevented, Vue alone: an item that leaves stays in the host through its transition | Refuse; § Reorder a list                                                                                                                                                                                                                                                                               |
| Any binding on the root of a scope                                                                                                                | Both                                                                                                                | Write it                                                                                                                                                                                                                                                                                               |

## Bind a form

- Hold the document of `createForm` in `setup`, and pass it as `document` to `createVeneerForm` in `create`.
- Pass the first values in `values` of `createForm`. Refuse `:value` and `v-model` on a control of the form: a render overwrites the text of the person, and the document takes the overwrite at its next read. Write a value from script with `fill` on the document.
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

- Add the buttons of `engines-components.md` § VeneerDrag to each item, and its plugin to the scope.
- Pass `on: { move }`, call `preventDefault()` there, and change the array: Vue moves the rows. Refuse the default move under `v-for`.
- Take `move`, never `commit`: `commit` must return after the rows rendered, and Vue renders later.
- After the move, write the sentence of the move in an element with `role="status"`, and return the focus to the control that moved the row, after `nextTick`: the engine speaks no move that you prevent, and a row that Vue moves drops the focus.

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
- Hold in `setup` what must outlive the engine: a form document, a grid, or a `shallowRef`. Pass it or fill it in `create`.

## Catch errors

- Expect an error of `create`, and of the first `read`, in the error handler of Vue: `onErrorCaptured` of a parent, then `app.config.errorHandler` unless `onErrorCaptured` returns `false`. The ref stays `undefined`.
- Expect an error of a later `read` as a window `error` event, by `scope.md` § Catch errors.
