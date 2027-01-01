# Screen

## Load and boot

With a bundler, write the sheets in a stylesheet of your own, in this order:

```css
@import '@orkestrel/veneer/bootstrap';
@import '@orkestrel/veneer/styles';
```

- With no bundler, link `dist/src/bootstrap/index.css`, then `dist/src/styles/index.css`, both from `node_modules/@orkestrel/veneer/`, and map the modules by `scope.md` § Load the sheets.

In the entry module, boot one scope:

```ts
import {
	createBootstrapPlugins,
	createVeneer,
	createVeneerCopierPlugin,
} from '@orkestrel/veneer/browser'

createVeneer(document, { plugins: [...createBootstrapPlugins(), createVeneerCopierPlugin()] })
```

- Add the plugin of each engine of the page to this one call: `scope.md` § Boot a scope.

## Build the frame

```html
<body class="bg-page">
	<svg class="d-none" aria-hidden="true">
		<symbol id="list" viewBox="0 0 16 16">
			<path
				d="M2.5 12a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5"
			/>
		</symbol>
		<symbol id="box-seam" viewBox="0 0 16 16">
			<path
				d="M8.186 1.113a.5.5 0 0 0-.372 0L1.846 3.5l2.404.961L10.404 2zm3.564 1.426L5.596 5 8 5.961 14.154 3.5zm3.25 1.7-6.5 2.6v7.922l6.5-2.6V4.24zM7.5 14.762V6.838L1 4.239v7.923zM7.443.184a1.5 1.5 0 0 1 1.114 0l7.129 2.852A.5.5 0 0 1 16 3.5v8.662a1 1 0 0 1-.629.928l-7.185 2.874a.5.5 0 0 1-.372 0L.63 13.09a1 1 0 0 1-.63-.928V3.5a.5.5 0 0 1 .314-.464z"
			/>
		</symbol>
		<symbol id="signpost" viewBox="0 0 16 16">
			<path
				d="M7 1.414V4H2a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h5v6h2v-6h3.532a1 1 0 0 0 .768-.36l1.933-2.32a.5.5 0 0 0 0-.64L13.3 4.36a1 1 0 0 0-.768-.36H9V1.414a1 1 0 0 0-2 0M12.532 5l1.666 2-1.666 2H2V5z"
			/>
		</symbol>
		<symbol id="person" viewBox="0 0 16 16">
			<path
				d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m2-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 8c0 1-1 1-1 1H3s-1 0-1-1 1-4 6-4 6 3 6 4m-1-.004c-.001-.246-.154-.986-.832-1.664C11.516 10.68 10.289 10 8 10s-3.516.68-4.168 1.332c-.678.678-.83 1.418-.832 1.664z"
			/>
		</symbol>
		<symbol id="copy" viewBox="0 0 16 16">
			<path
				fill-rule="evenodd"
				d="M4 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zM2 5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1h1v1a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1v1z"
			/>
		</symbol>
	</svg>
	<div class="d-lg-flex">
		<div
			class="offcanvas-lg offcanvas-start offcanvas-titled col-lg-3 col-xl-2 sticky-lg-top svh-lg-100 d-lg-flex flex-lg-column"
			id="menu"
			tabindex="-1"
			aria-labelledby="menu-title"
		>
			<div class="offcanvas-header p-lg-3">
				<h2 class="offcanvas-title h5" id="menu-title">Northline</h2>
				<button
					class="btn-close"
					type="button"
					data-bs-dismiss="offcanvas"
					data-bs-target="#menu"
					aria-label="Close"
					title="Close"
				></button>
			</div>
			<div
				class="offcanvas-body d-flex flex-column flex-lg-grow-1 overflow-y-lg-auto gap-3 pt-0 px-lg-3 pb-lg-3"
			>
				<nav aria-labelledby="nav-freight">
					<p class="small text-body-secondary px-3 mb-1" id="nav-freight">Freight</p>
					<ul class="nav nav-pills nav-body flex-column gap-1">
						<li class="nav-item">
							<a
								class="nav-link d-flex align-items-center gap-2"
								aria-current="page"
								href="/parcels"
								><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
									<use href="#box-seam" /></svg
								>Parcels</a
							>
						</li>
						<li class="nav-item">
							<a class="nav-link d-flex align-items-center gap-2" href="/lanes"
								><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
									<use href="#signpost" /></svg
								>Lanes</a
							>
						</li>
					</ul>
				</nav>
				<nav class="nav nav-pills nav-body flex-column mt-auto border-top pt-3" aria-label="Person">
					<a class="nav-link d-flex align-items-center gap-2" href="/account"
						><svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
							<use href="#person" /></svg
						>Account</a
					>
				</nav>
			</div>
		</div>
		<div class="flex-grow-1 min-w-0 border-lg-start">
			<header class="d-flex align-items-center gap-2 border-bottom px-3 px-lg-4 py-2">
				<button
					class="btn btn-body btn-sm d-lg-none"
					type="button"
					data-bs-toggle="offcanvas"
					data-bs-target="#menu"
					aria-controls="menu"
					aria-label="Menu"
					title="Menu"
				>
					<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
						<use href="#list" />
					</svg>
				</button>
				<h1 class="h5 flex-grow-1 min-w-0 text-truncate py-2 mb-0">Parcels</h1>
			</header>
			<main class="p-3 p-lg-4">
				<h2 class="h5 mb-1" id="seal-title">Seal</h2>
				<p class="small text-body-secondary mb-3">The driver checks it at the dock.</p>
				<form class="card shadow-sm mb-4" aria-labelledby="seal-title">
					<div class="card-body">
						<div class="row g-3">
							<div class="col-md-6">
								<label class="form-label" for="seal">Number (required)</label>
								<input
									class="form-control"
									id="seal"
									name="seal"
									placeholder="NL-4108"
									autocomplete="off"
									required
									aria-describedby="seal-hint"
								/>
								<p class="form-text mb-0" id="seal-hint">Two letters, four digits.</p>
							</div>
							<div class="col-md-6">
								<label class="form-label" for="day">Day</label>
								<input class="form-control" id="day" name="day" type="date" autocomplete="off" />
							</div>
						</div>
					</div>
					<div class="card-footer d-flex align-items-center gap-2">
						<button class="btn btn-primary" type="submit">Save</button>
						<output
							class="d-flex align-items-center flex-grow-1 min-w-0 min-lh-2 small"
							aria-label="Save result"
						></output>
					</div>
				</form>
				<h2 class="h5 mb-3">Reference</h2>
				<div class="card shadow-sm">
					<div class="card-body d-flex align-items-center gap-2">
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
				</div>
			</main>
		</div>
	</div>
</body>
```

- On every screen of an application, write this frame. Change only the `h1`, the content of `main`, and the link with `aria-current="page"`.
- For each group of links, write one `nav` with a title. Put a count in a link with `ms-auto`.
- Refuse a second sidebar or a second list of links for the phone.
- Start each `id` of a group title with `nav-`, as in `nav-freight`, and no `id` of a field.
- For a banner over every screen, put it before the frame, write `sticky-offset` on the frame, and write `sticky-lg-below` in the place of `sticky-lg-top` on the sidebar. Keep `svh-lg-100`. Take the banner from `layout.md` § Clear a fixed banner.
- Where the reader chooses the color mode, put the `btn-group` of `engines-platform.md` § VeneerMode in the `header`, after the `h1`.
- Where the task names no signed-in person, leave out the `Person` `nav`.
- Where the task names a signed-in person and no account page, write a `div` in the place of the `Person` `nav`, with `d-flex align-items-center gap-2 px-3 pt-3 mt-auto border-top`. Put in it an `avatar` with `aria-hidden="true"`, then the name of that person in `flex-grow-1 min-w-0 text-truncate`. Where the task names actions of that person, keep the classes of the `nav` on the `div`, add `flex-nowrap`, and put one `nav-item dropup` in it. Put the `avatar` and the name in its `nav-link dropdown-toggle d-flex align-items-center gap-2 w-100 text-start` button, and write its menu by `layout.md` § Open a drawer under a breakpoint.

## Write a button

- Show an icon, an icon and one word, or one word, as `New`, `Save`, `Delete`, or `Edit`. Refuse a word that the heading, the title, or the row says, as in `New shipment`, `Change password`, and `Delete account`.
- On an icon alone, write `aria-label` and the same `title`. On an icon with a word, write `d-inline-flex align-items-center gap-2`.
- Give each page, each open dialog, and each open popover one `btn btn-primary` at most, with its word, and `btn-body` to each other button.
- Where buttons of a region look alike, name the object in the accessible name alone, as in `aria-label="Remove manifest.pdf"`.
- For a copy, show the icon alone, by `engines-platform.md` § VeneerCopier.
- For a password, show an eye icon alone, by `engines-forms.md` § VeneerPassword.
- On a button that carries `aria-pressed`, keep one name in both states.

## Draw an icon

- Take the project's icon set.
- Where the project has none, take the `symbol` of each name from `symbols.md`, by the lines that open that file, and draw it by the `svg` of the frame.
- For a name that `symbols.md` does not hold, copy every child element of `bootstrap-icons/icons/NAME.svg` under `node_modules` into a `symbol` in the hidden `svg` of the frame, with that file's `viewBox` and the name as its `id`.
- Where neither holds the name, write the word alone by § Write a button, and name the icon in the report by `SKILL.md` § Report a gap. Refuse a `path` of your own, and an install that the task does not ask for.

## Set the space

| Part                                      | Write                                                       |
| ----------------------------------------- | ----------------------------------------------------------- |
| A heading over a card                     | `mb-3`                                                      |
| A heading over a caption                  | `mb-1`, and `small text-body-secondary mb-3` on the caption |
| A card over a heading                     | `mb-4`                                                      |
| The cards of one group                    | `row g-3`                                                   |
| The fields of one form                    | `row g-3`, or `vstack gap-3` in one column                  |
| An instruction that a phone cannot follow | `d-none d-lg-block`                                         |
| An instruction for a phone alone          | `d-lg-none`                                                 |
| A key hint that a finger cannot follow    | `d-touch-none`                                              |

## Report without a jump

- In a card with a button, put the status line in the row of the button, by the `output` of the frame. Hold its words to two lines at 390 pixels.
- In a card with no button, put it in the row of the title, with `flex-grow-1 text-end small min-lh-1`.
- Where the change itself shows, write `visually-hidden` on the line.
- Refuse an empty line on a row of its own.

## Hint at the form of a value

- Write a hint only where the label leaves the form of the value open, as for a code, an address, or a telephone number. Write a `form-text` that states the form, and name it in `aria-describedby`, or write a `placeholder` with a value of that form that no option and no record of the page holds, or both. Write no `placeholder` on a name, a figure, or a note.
- On a field that opens a list, a search, or a filter, write as `placeholder` the act alone, such as `Choose a terminal` or `Search loads`, or none. Refuse the name of an option or of a record there.
- On a chip field, name the key that adds a value.

## Say what a field refuses

- After a refused submit, show the words of every refused field under it, and focus the first.
- Take `engines-forms.md` § VeneerForm. With no `VeneerForm`, write a `div class="invalid-feedback"` after each field that a rule can refuse. In an `input-group`, write it last in the group, and write `has-validation` on the group.
- Under neither `VeneerForm` nor `VeneerWizard`, write `novalidate` on a form that holds no `data-vn-password-required`. In its `submit`, where `form.checkValidity()` is `false`, call `preventDefault()` on the event, add `was-validated` to the form, and focus its first `:invalid:not(fieldset)` control.
- Under neither of the two, leave `novalidate` off a form that holds `data-vn-password-required`. Add `was-validated` to that form in a capture listener of `invalid`, as `form.addEventListener('invalid', mark, true)`.
- Refuse one sentence beside the button in the place of the words under the fields.

## Stack on a phone

- Under `lg`, stack a list over its details, by `row g-3` with `col-lg-4` and `col-lg-8`.
- On a split view, write `d-flex flex-column flex-lg-row` on the host and `d-none d-lg-block` on the separator. Where `matchMedia('(min-width: 992px)')` matches, write `data-vn-splitter` on the host, then construct the engine. Where it matches no more, call `destroy()`, then remove the attribute. Do so at the load and at each `change`.

## Mark the current step

- On the step in progress of a `steps` list without `VeneerWizard`, write `aria-current="step"`: `classes.md` § Components.
- Put the `data-vn-wizard-markers` list inside the `data-vn-wizard` form, with `d-none d-md-flex`. Leave `aria-current="step"`, `disabled`, and the completed word on its markers to the engine. Show the `data-vn-wizard-status` line at every width. Outside a dialog, write `visually-hidden` on the `legend` of each step.
