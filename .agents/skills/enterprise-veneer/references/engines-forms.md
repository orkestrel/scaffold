# Form engines

## VeneerAttach

| Field     | Value                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| Take when | A form keeps files until it is saved: from several picks, a drop, a paste, or under a type, size, or count rule         |
| Refuse    | A file list of your own; `VeneerIntake` alone in a form that posts: it empties the input                                |
| Create    | `createVeneerAttach(host, options)`; `createVeneerAttachPlugin(options)`                                                |
| Host      | `data-vn-attach` beside `data-vn-intake`, which holds the id of the input, on a `div` that wraps the input and the list |

```html
<div class="drop-zone rounded-3 p-3" data-vn-attach data-vn-intake="permits" data-vn-limit="5">
	<div class="d-flex align-items-center gap-2 mb-2">
		<label class="form-label mb-0" for="permits">Permits</label>
		<output
			class="flex-grow-1 text-end small min-lh-1"
			for="permits"
			aria-label="Permits result"
		></output>
	</div>
	<input
		class="form-control"
		id="permits"
		name="permits"
		type="file"
		accept=".pdf,application/pdf"
		multiple
		aria-describedby="permits-hint"
	/>
	<p class="form-text mb-0" id="permits-hint">
		PDF, 5 files at most. <span class="d-none d-lg-inline">Drop them here or choose them.</span>
	</p>
	<ul class="list-group mt-2" data-vn-files aria-label="Attached permits"></ul>
</div>
```

| Part            | On             | Written by | Meaning                                             |
| --------------- | -------------- | ---------- | --------------------------------------------------- |
| `data-vn-files` | One empty `ul` | You        | Receives one row with a remove button for each file |

| Option     | Attribute       | Default              | Effect                                                                                                                      |
| ---------- | --------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `limit`    | `data-vn-limit` | none                 | Most files in the list, a whole number from `1`                                                                             |
| `render`   | none            | none                 | Returns the `Node` that a row shows before its remove button, from `(file)`; without it, the row shows the name of the file |
| `describe` | none            | `describeAttachFile` | Returns the name of a remove button from `(file)`                                                                           |
| `on`       | none            | none                 | Listeners `change`, `refuse`                                                                                                |

| Member                    | Returns                 | Effect                                                                                                                                           |
| ------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `files`                   | `readonly File[]`       | The files that the form posts, in order                                                                                                          |
| `remove(file)`, `clear()` | `boolean`               | Removes the first entry that is this `File`; removes every file; `false`, with the list kept, while the input is `disabled` or refuses the write |
| `intake`                  | `VeneerIntakeInterface` | The intake of the host                                                                                                                           |

| Event              | Cancelable | Detail                     | Fires                                                                                                                                                                             |
| ------------------ | ---------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `change.vn.attach` | No         | `{ files }`                | After the list changed, and after one `input` event of the input, which a `VeneerForm` around the host reads: dispatch none of your own. A form reset dispatches no `input` event |
| `refuse.vn.attach` | No         | `{ reason, files, error }` | After a refusal that kept the list; `reason` is `limit`, `multiple`, or `write`, and `files` holds the refused files                                                              |

| Code             | Thrown when                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ATTACH_ANATOMY` | The host lacks `data-vn-attach`, `data-vn-intake`, or one empty `ul` with `data-vn-files`                                                        |
| `ATTACH_OPTIONS` | `limit` or `data-vn-limit` is no whole number from `1`, an option stands in no `Option` row, or its value is of another form than its row states |

- Give the input a `name` and `multiple`, and the form `method="post" enctype="multipart/form-data"`.
- Where your script sends the form, read `new FormData(form)`.
- Set the types, the size, and the count of one pick by § VeneerIntake: its attributes, events, commands, codes, and rules for a paste hold on this host, and the engine starts that intake itself.
- For each `refuse.vn.intake` and each `refuse.vn.attach`, write the refusal in the `output`.
- For an action in a row, put a `button` in the `Node` that `render` returns: the engine removes on its own remove button alone and writes `disabled` on that button alone, so your `button` keeps its press, its keys, and its `disabled`. Give the returned element `flex-grow-1 text-break`, as the stock name carries, and write a later change into it yourself: the engine calls `render` one time for each row.
- For a folder, write `webkitdirectory` on the input and `data-vn-limit` at `1024` or less: a form in a `VeneerForm` holds at most 1024 files in one field.
- After a removal, move no focus: the engine focuses the next remove button. After the last row, it focuses the input where the input takes focus, else the first enabled `button` with `command="--browse"` for the host.
- After a form reset, expect an empty list and one `change.vn.attach`.
- After `destroy()`, expect the rows gone, the files kept in the input, and the intake that the engine started ended.

## VeneerEditor

| Field     | Value                                                                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | The reader writes a note or a reply with headings, lists, links, or bold words                                                                                                                            |
| Refuse    | A `textarea` of Markdown; `execCommand` or a key handler for a format in your script; a document that must keep a table or a picture: the engine writes one paragraph for each cell and drops the picture |
| Create    | `createVeneerEditor(host, options)`; `createVeneerEditorPlugin(options)`                                                                                                                                  |
| Host      | `data-vn-editor` with an `id`, on a `card` around the toolbar and the region                                                                                                                              |
| Symbols   | `type-bold`, `list`, `link`                                                                                                                                                                               |

```html
<div class="card" id="reply" data-vn-editor data-vn-editor-level="3">
	<div
		class="card-header d-flex gap-1 p-1"
		role="toolbar"
		aria-label="Reply formats"
		aria-controls="reply-text"
		data-vn-rove
	>
		<button
			class="btn btn-body"
			type="button"
			command="--link"
			commandfor="reply"
			aria-label="Link"
			data-bs-toggle="popover"
			data-bs-placement="bottom"
			data-bs-fallback-placements='["top"]'
			data-bs-auto-close="outside"
			data-bs-role="dialog"
			data-bs-return-focus="true"
			data-vn-popover="reply-link"
		>
			<svg width="1em" height="1em" fill="currentColor" aria-hidden="true">
				<use href="#link" />
			</svg>
		</button>
		<button
			class="btn btn-body"
			type="button"
			command="--bold"
			commandfor="reply"
			aria-label="Bold"
		>
			<svg width="1em" height="1em" fill="currentColor" aria-hidden="true">
				<use href="#type-bold" />
			</svg>
		</button>
		<button
			class="btn btn-body"
			type="button"
			command="--list"
			commandfor="reply"
			aria-label="List"
		>
			<svg width="1em" height="1em" fill="currentColor" aria-hidden="true">
				<use href="#list" />
			</svg>
		</button>
	</div>
	<div
		class="form-control prose border-0 rounded-top-0"
		id="reply-text"
		contenteditable="true"
		role="textbox"
		aria-multiline="true"
		aria-label="Reply"
		aria-placeholder="Write the reply"
		data-vn-editor-region
	></div>
	<textarea name="reply" hidden data-vn-editor-control></textarea>
</div>
<template data-vn-popover="reply-link">
	<div class="popover" aria-label="Link">
		<div class="popover-arrow"></div>
		<form class="popover-body p-2" novalidate>
			<div class="input-group has-validation">
				<input
					class="form-control"
					type="url"
					autocomplete="off"
					autofocus
					aria-label="Address"
					aria-describedby="reply-link-refusal"
					placeholder="https://"
				/>
				<button class="btn btn-body" type="submit" command="--link" commandfor="reply">Set</button>
				<button class="btn btn-body" type="button" command="--unlink" commandfor="reply">
					Remove
				</button>
				<div class="invalid-feedback" id="reply-link-refusal">Enter an address, such as /plan.</div>
			</div>
		</form>
	</div>
</template>
```

| Part                                          | On                            | Written by | Meaning                                                                               |
| --------------------------------------------- | ----------------------------- | ---------- | ------------------------------------------------------------------------------------- |
| `data-vn-editor-region`                       | The `contenteditable` element | You        | Holds the document                                                                    |
| `data-vn-editor-control`                      | A `textarea` with `hidden`    | You        | Carries the markup in a form; leave it out where no form reads it                     |
| `data-vn-editor-empty`                        | The region                    | Engine     | Stands while the region has no text, and shows its `aria-placeholder`                 |
| `aria-pressed`, `active`                      | A button of a format          | Engine     | The format holds the whole selection                                                  |
| `aria-disabled`, `disabled`                   | A button of a command         | Engine     | The selection refuses the command; a press does nothing                               |
| `aria-required`, `aria-invalid`, `is-invalid` | The region                    | Engine     | The `textarea` is `required`; it failed a check of its form, or wears the mark itself |
| `aria-invalid`, `is-invalid`                  | The `url` field of the prompt | Engine     | The engine refused its address; the next letter clears the mark                       |

| Option     | Attribute              | Default | Effect                                                                                                               |
| ---------- | ---------------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| `level`    | `data-vn-editor-level` | `2`     | The heading that `--heading` writes, `1` to `6`                                                                      |
| `sanitize` | none                   | none    | Returns, from the markup of the control, of the region at the start, or of a paste, the markup that the engine reads |
| `on`       | none                   | none    | Listeners `command`, `change`                                                                                        |

| Member                                      | Returns       | Effect                                                                                                                                 |
| ------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                                     | `string`      | The markup of the document; an empty string without text                                                                               |
| `formats`                                   | `ReadonlySet` | The commands whose format holds the whole selection                                                                                    |
| `apply(command, trigger)`                   | `boolean`     | Runs a command; `false` for a refusal                                                                                                  |
| `refresh()`                                 | `void`        | Loads the value that your script wrote into the `textarea`                                                                             |
| `region`, `control`                         | elements      | The two parts; `control` is absent without a `textarea`                                                                                |
| `command="--bold"`, `--italic`, `--code`    | none          | Marks the selected words                                                                                                               |
| `command="--link"`, `--unlink`              | none          | Links the words to the `value` of the button, or to the `url` field of its form; removes the link                                      |
| `command="--heading"`, `--quote`, `--fence` | none          | Turns one block, and a second press turns it back                                                                                      |
| `command="--list"`, `--ordered`             | none          | Lists each selected line, and a second press returns the paragraphs                                                                    |
| `command="--task"`, `--check`               | none          | Gives each selected line a box, and a second press takes the boxes off; checks each selected box, and opens them where all are checked |
| `command="--undo"`, `--redo`                | none          | Takes one step back; takes it again                                                                                                    |

| Event               | Cancelable | Detail                 | Fires                                                                                                                                                                                    |
| ------------------- | ---------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `command.vn.editor` | Yes        | `{ command, trigger }` | Before a command writes, from a button, a shortcut, a press on a box, Enter in a task without words, Backspace before its first word, or `apply`; a key that undoes or redoes fires none |
| `change.vn.editor`  | No         | `{ value }`            | After a letter, a paste, a command, an undo, a redo, a `refresh()`, a reset, a paint of the form document, or a restore of the browser changed the value                                 |

| Code             | Thrown when                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `EDITOR_ANATOMY` | The host has no region, or its control is not a `textarea`                                                              |
| `EDITOR_OPTIONS` | `level` is outside `1` to `6`, an option stands in no `Option` row, or its value is of another form than its row states |

- Pass `createBootstrapPopoverPlugin({ boot: true })` beside the engine: without it the Link button opens nothing.
- Where the editor stands in a form of yours, give the Link button a `data-bs-container` outside that form: a form cannot hold a form.
- In a toolbar that folds by `data-vn-overflow`, write Link early: a popover closes with a button that hides.
- Keep `novalidate` on the form of the prompt: without it the browser refuses an address without a scheme, such as `/plan`, and the engine hears no submit.
- Keep the `invalid-feedback` after the field and the buttons, in the `input-group has-validation`: the engine writes `aria-invalid="true"` and `is-invalid` on the field for an address that it refuses, until the next letter.
- Paint no selection of your own while the prompt is open: the engine paints the text that the address takes under `HIGHLIGHT_NAMES.selection`, the `vn-selection` highlight.
- Keep a button whose `commandfor` names another host out of the toolbar of the editor: a press on it takes the focus from the region.
- Expect `aria-pressed="true"` on both the `--list` and the `--task` button in a bulleted task: `--list` and `--ordered` name the kind of list, and `--task` its boxes.
- Write no key handler for a task: a press on a box runs `--check`, Enter in a task without words returns the item to a paragraph, and Backspace before its first word takes the box off.
- Set `required`, `readonly`, and `disabled` on the `textarea`: the engine writes the value there at each change, and the state of the `textarea` locks the region.
- For a required note, write an `invalid-feedback` after the region in the host, and name its id in `aria-describedby` of the region: after a failed check the engine writes `aria-invalid="true"` and `is-invalid` on the region.
- Move no focus after a failed submit, `reportValidity()`, or `checkValidity()`: the engine focuses the region one task later where the `textarea` is the first invalid control of its form.
- Without a `textarea`, lock the region with `contenteditable="false"`.
- Count the characters, or check the value, in `change.vn.editor`.
- After your script writes the `textarea`, call `refresh()`, and in a bound form call the `refresh()` of its binding after that. After a form reset, call nothing: the engine loads the `textarea` one task after the `reset` event. After `createVeneerForm` paints a document, or your script clears or fills it, call nothing: the engine loads the `textarea` at `render.vn.form`. After `form.reset()` in your script, read the region, `value`, and `change.vn.editor` in that task: the `textarea` holds the reset text before it.
- Write a link with `http:`, `https:`, `mailto:`, `tel:`, or no scheme: the engine refuses every other address.
- Undo in a script by `apply('--undo')`, never by `document.execCommand('undo')`, which takes back one letter.
- Expect the Undo and Redo buttons to rest while the last change of the page stands in another field.
- Expect a paste to bring its words with their marks, lists, tasks, `start`, and code language, and no style; expect one paragraph for each cell of a table, and no picture.
- Expect plain text from every paste in a fence or in `code`, and from a page of several blocks in a list item or a quote.
- Expect a paste of files without words to write nothing. To take those files, write the editor inside the host of § VeneerIntake.
- To drop each element that Markdown lacks with its words, pass `sanitize: (html) => renderHTML(createHTML(html).sanitize({ elements: MARKDOWN_ELEMENTS, attributes: MARKDOWN_ATTRIBUTES }).document)`, with `createHTML` and `renderHTML` of `@orkestrel/html` and both lists of `@orkestrel/markdown`: the engine calls it on the `textarea`, on the region at the start, and on each paste, before its own markup law.
- Where your server takes the value, sanitize the markup again.
- Store the value as Markdown by `patterns.md` § Show formatted text.
- After `destroy()`, expect the `textarea` to keep the value, the text to stay, and each button to have its own classes back.

## VeneerForm

| Field     | Value                                                                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------- |
| Take when | A rule can refuse a field, or the reader can leave with edits                                                         |
| Refuse    | `is-invalid` writes of your own; a copy of the values that you compare; a document where the markup states every rule |
| Create    | `createVeneerFormPlugin(options)`; `createVeneerForm(form, options)` in its place by `scope.md` § Resolve options     |
| Host      | `data-vn-form` on a `form`                                                                                            |

```html
<form class="card shadow-sm" data-vn-form aria-label="Vessel">
	<div class="card-body">
		<label class="form-label" for="vessel">Vessel (required)</label>
		<input class="form-control" id="vessel" name="vessel" type="text" autocomplete="off" required />
		<div class="invalid-feedback" data-vn-feedback="vessel">Enter the name of the vessel.</div>
	</div>
	<div class="card-footer d-flex align-items-center gap-2">
		<button class="btn btn-primary" type="submit">Save</button>
		<output
			class="d-flex align-items-center flex-grow-1 min-w-0 min-lh-2 small"
			aria-label="Save result"
		></output>
	</div>
</form>
```

| Part                          | On                                                             | Written by | Meaning                                                                                                                                                       |
| ----------------------------- | -------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-vn-feedback="NAME"`     | An element with `invalid-feedback`, empty or with one sentence | You        | Receives the message of the field `NAME`; its sentence words every rule of that field; without the element, the message follows the last control of the field |
| `data-vn-summary`             | One empty element                                              | You        | Receives the list of every message after a refused submit                                                                                                     |
| `data-vn-changed`             | A control                                                      | Engine     | Its value differs from the saved one; `form-control-flush` alone paints it                                                                                    |
| `is-invalid`                  | A control                                                      | Engine     | The reader left the field, or submitted, with a refused value                                                                                                 |
| `invalid-feedback`, `d-block` | The element of each message                                    | Engine     | Holds the message of its field                                                                                                                                |
| `alert alert-danger`          | The element of the summary                                     | Engine     | Stands from a refused submit until its list empties                                                                                                           |

| Option     | Attribute                       | Default | Effect                                                                                                        |
| ---------- | ------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------- |
| `document` | none                            | none    | A document of `createForm`, or `(form) => document`; without one the engine reads the markup                  |
| `rules`    | none                            | none    | `{ NAME: rule }` over the field that the engine read under `NAME`; no effect on a document that you pass      |
| `messages` | none                            | none    | `{ RULE: words }` for each named rule of a document that the engine read; the sentence of a field outranks it |
| `binding`  | none                            | none    | `{ feedback, summary, defer, reveal, presentations, on, error }` of `@orkestrel/form`                         |
| `guarded`  | none                            | `true`  | Asks before the page unloads with unsaved changes                                                             |
| `reserved` | `data-vn-reserved`, by presence | `false` | Keeps one line free in each `data-vn-feedback` host for its message                                           |
| `on`       | none                            | none    | Listeners `submit`, `refuse`, `dirty`, `clean`, `render`, `error`                                             |

| Member     | Returns                | Effect                                                                  |
| ---------- | ---------------------- | ----------------------------------------------------------------------- |
| `document` | `FormInterface`        | The document, read or passed; `model` in this card                      |
| `binding`  | `FormBindingInterface` | The field binding; after your script adds a field, call its `refresh()` |

| Event                            | Cancelable | Detail                      | Fires                                                                                                                       |
| -------------------------------- | ---------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `submit.vn.form`                 | No         | `{ submission, submitter }` | After a submit passed every check; the form sends nothing by itself                                                         |
| `refuse.vn.form`                 | No         | `{ fields }`                | After a refused submit moved the focus and showed the messages, and after an `abort` that left outside errors               |
| `dirty.vn.form`, `clean.vn.form` | No         | none                        | After the values first differ from the saved ones; after they match again                                                   |
| `render.vn.form`                 | No         | none                        | After the engine wrote the fields, the start included                                                                       |
| `error.vn.form`                  | No         | `{ error }`                 | After the binding failed to read or to write a field, or a control arrived under a name that the markup lacked at the start |

| Code            | Thrown when                                                                                                                                                                                                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FORM_HOST`     | The plugin meets a host that is no `form`                                                                                                                                                                                                                                     |
| `FORM_BINDING`  | `binding` is read before the factory returns                                                                                                                                                                                                                                  |
| `FORM_DOCUMENT` | `document` names another document than the live engine of the form holds                                                                                                                                                                                                      |
| `FORM_MARKUP`   | The engine reads a form with no named control, a `month` or `week` input, two controls of one name that form no set of radios or of checkboxes, or a constraint on a control with no `name`, or a `data-vn-feedback` element with a sentence that names no control            |
| `FORM_OPTIONS`  | An option stands in no `Option` row, or its value is of another form than its row states; a key of `rules` names no field of the markup; `document` returns neither a document nor `undefined`; a `data-vn-feedback` element holds a sentence beside a document that you pass |

- Write the form in markup alone: `data-vn-form` on the form, a `name` on each control, and each rule in an attribute of its control. The plugin starts it, and no script of yours builds a document.
- State a rule by `required`, `minlength`, `maxlength`, `min`, `max`, `step`, `pattern`, or the `type` of an `input`, as `email` or `url`.
- Leave `novalidate` off the form: the engine sets it while it lives, and a form that the plugin refused keeps the browser's checks.
- Write the saved value of each field in its control before the engine starts: the engine takes the values that the controls hold as the saved ones, and a reset returns to them.
- Write the refusal of a field as one sentence in its `data-vn-feedback` element, with the class `invalid-feedback` on the element: the sentence stays hidden until the engine starts, and the engine shows it for every rule of that field, the browser's own checks included.
- Write the sentence as what a valid answer is, as "Enter a full email address.", so that it reads true for an empty field and for a malformed one.
- Where one field needs two sentences, leave its element empty and word each rule in `messages`; the sentences of the other fields outrank `messages`.
- Expect a `custom` rule and `document.invalidate()` to keep their own words beside the sentence.
- In `aria-describedby` of a control, name its help and its rules, such as a `form-text` or the rules of § VeneerPassword. Never name its `data-vn-feedback` element: the engine names that message on the control while it shows.
- Beside a document that you pass, leave each `data-vn-feedback` element empty and write the sentence as `message` of the field: `{ control: 'text', name: 'vessel', message: 'Enter the name of the vessel.' }`.
- After `destroy()`, expect each element to hold the sentence that you wrote.
- For a rule that no attribute states, pass `rules`, keyed by the `name` of the control: `rules: { port: { custom } }`.
- Under a document that the engine read, add no control under a name that the form lacked at the start: the engine reports `FORM_MARKUP` in `error.vn.form` and checks no such field. Expect a field with no control on the page to leave the check until a control of its name returns.
- Pass a document in `document` where a field must stay in the check while its control is off the page, where your script adds a control under another name later, or where the values must outlast the form. For every other form, let the engine read the markup.
- Build the document with `createForm` of `@orkestrel/form`: `createForm({ fields: [{ control: 'text', name: 'vessel', label: 'Vessel', rule: { required: true } }] }, { values, messages })`.
- Match each `name` of the document to a field of the markup.
- Write the starting value of each field in `values`: a document that you pass overwrites the value of the markup.
- Set `control` by the element, from the following table.

| Element                                                             | `control`                                    |
| ------------------------------------------------------------------- | -------------------------------------------- |
| An `input` for text, an email, a url, a tel, or a search            | `text`                                       |
| A `textarea`                                                        | `editor`                                     |
| A `select` without `multiple`, or a set of radios                   | `select`, with `choices: [{ value, label }]` |
| A `select` with `multiple`                                          | `list`                                       |
| One checkbox                                                        | `confirm`                                    |
| Several checkboxes of one name                                      | `checkbox`, with `choices`                   |
| An `input` of the type `datetime-local`                             | `datetime`                                   |
| An `input` of the type number, date, time, color, password, or file | The name of the type                         |

- While you write a form, construct it by the factory: each refusal throws there. At boot, the plugin reports `FORM_MARKUP` and `FORM_OPTIONS` one time for a form in a window `error` event, leaves the form unbound, and reports no wrong pair of element and `control`.
- In `rule` of a document and in `rules`, name a rule `required`, `minimum`, `maximum`, `step`, `pattern`, `email`, `url`, `integer`, or `alphanumeric`. Under a document of your own, write no rule in an attribute of the element.
- Read `minimum` and `maximum` as a count of characters for text, as the value for a number, and as a count of the chosen values for a `checkbox`, `list`, or `file` field.
- Word each rule in `messages` by its name: `messages: { required: 'Enter a vessel.' }`.
- To read another field, write `custom`, return `true` or the message, and pass a blank field: `custom: (value, values) => value === undefined || value === values.port || 'Choose the same port.'`.
- Under a `select` with `multiple`, as in `engines-lists.md` § VeneerTagger, and under checkboxes of one name, read `value` in `custom` as the list of the chosen values, empty where none is chosen.
- Expect `required` in `rule` or `rules` to refuse an empty `list` field, and to pass an empty `checkbox` or `file` field and an unticked `confirm` field. To require a choice in a `checkbox` field or a file in a `file` field, write `minimum: 1`, and word the rule `minimum`: its default reads "Must be at least 1". To require the tick of a `confirm` field, write `custom: (value) => value === true || 'Accept the terms.'`.
- Pass `rules` and `binding` in a factory call: a plugin gives one of each to every form, and a key of `rules` that a form lacks stops that form with `FORM_OPTIONS`.
- For a message element outside the form, or one that your script draws, pass `binding: { feedback: new Map([['vessel', element]]) }` in a factory call, and the element of the list as `summary`: there both win over the attributes.
- Under `reserved`, give each field a message element: the engine keeps no line for a message that it places after the control.
- Where a message can move a button, pass `defer: true`.
- Save in one place: a listener of `submit.vn.form` on the form or on an ancestor, or `on: { submit }` of a factory call, where `event.detail.submission` is the receipt; or `binding: { on: { submit: (receipt) => {} } }`. Send `receipt.values`, then call `model.accept(receipt)`. Without one, the form sends nothing.
- After a failed save, call `model.invalidate(name, message, receipt)` for each refused field, then `model.abort(receipt)`.
- Call `accept` or `abort` one time for each receipt: until then the form refuses the next submission.
- Write the status line of a refused form in a listener of `refuse.vn.form`: say that the form is not sent or how many fields need attention, and repeat no message of a field.
- Submit by a `type="submit"` button, never by `form.submit()`: it fires no `submit` event, and no save runs.
- After a form reset, expect the saved values in the fields and no message.
- After `destroy()`, expect the messages and the marks gone. The engine ends a document that it read. A document that you passed stays live: call `model.destroy()` after it.
- For a dialog that opens empty each time, or on another record, build a document and pass it to the factory at `show.bs.modal`, and call `destroy()`, then `model.destroy()`, at `hidden.bs.modal`: after `model.accept(receipt)`, a kept document opens on the saved values, and `model.clear()` returns to them.

## VeneerIntake

| Field     | Value                                                                                                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take when | The page takes each file at the pick, the drop, or the paste, under a type, size, or count rule                                                                                                                           |
| Refuse    | A `dragover` handler of your own; a `paste` listener of your own for files, on the host or on the page; a plain pick of any file: take `form-control`; a form that keeps the files until it is saved: take `VeneerAttach` |
| Create    | `createVeneerIntake(host, options)`; `createVeneerIntakePlugin(options)`                                                                                                                                                  |
| Host      | `data-vn-intake`, which holds the id of the input, on a `div` that wraps the input, or on one that wraps the page, without `drop-zone`                                                                                    |

```html
<div class="drop-zone rounded-3 p-3" data-vn-intake="papers" data-vn-limit-size="5242880">
	<div class="d-flex align-items-center gap-2 mb-2">
		<label class="form-label mb-0" for="papers">Papers</label>
		<output
			class="flex-grow-1 text-end small min-lh-1"
			for="papers"
			aria-label="Papers result"
		></output>
	</div>
	<input
		class="form-control"
		id="papers"
		type="file"
		accept=".pdf,application/pdf"
		multiple
		aria-describedby="papers-hint"
	/>
	<p class="form-text mb-0" id="papers-hint">
		PDF, up to 5 MiB each. <span class="d-none d-lg-inline">Drop them here or choose them.</span>
	</p>
</div>
```

| Part           | On       | Written by | Meaning                                       |
| -------------- | -------- | ---------- | --------------------------------------------- |
| `data-vn-over` | The host | Engine     | Files are dragged over it; the sheet tints it |

| Option  | Attribute                                   | Default | Effect                                                                                                           |
| ------- | ------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `limit` | `data-vn-limit-size`, `data-vn-limit-count` | none    | `{ size, count }`: most bytes of a file, a whole number from `0`; most files of a batch, a whole number from `1` |
| `on`    | none                                        | none    | Listeners `intake`, `accept`, `refuse`                                                                           |

| Member               | Returns            | Effect                                                                     |
| -------------------- | ------------------ | -------------------------------------------------------------------------- |
| `input`              | `HTMLInputElement` | The file input                                                             |
| `over`               | `boolean`          | Files are dragged over the host                                            |
| `command="--browse"` | none               | Opens the file chooser of the input; nothing while the input is `disabled` |

| Event              | Cancelable | Detail                  | Fires                                                                                               |
| ------------------ | ---------- | ----------------------- | --------------------------------------------------------------------------------------------------- |
| `intake.vn.intake` | Yes        | `{ files, by }`         | Before a valid batch is delivered; prevented, nothing follows; `by` is `picker`, `drop`, or `paste` |
| `accept.vn.intake` | No         | `{ files, by }`         | With each valid batch                                                                               |
| `refuse.vn.intake` | No         | `{ files, by, issues }` | With a batch refused whole; each entry of `issues` holds `{ reason, index, file }`                  |

| Code             | Thrown when                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INTAKE_INPUT`   | The host lacks `data-vn-intake`, or the id names no `type="file"` input inside the host                                                                                                                 |
| `INTAKE_OPTIONS` | `size` or `data-vn-limit-size` is no whole number from `0`, `count` or `data-vn-limit-count` is none from `1`, an option stands in no `Option` row, or its value is of another form than its row states |
| `INTAKE_OWNER`   | Another live intake owns the input, or the factory names another input for a live host                                                                                                                  |

- Take the files from `accept.vn.intake` and send them yourself: the engine empties the input and keeps no file.
- List extensions and types in `accept`, as in `.png,image/png`. Write no wildcard but `image/*`, `audio/*`, and `video/*`: any other refuses every batch.
- For each `reason`, write one sentence in the `output`: `format`, `size`, `count`, or `unreadable`, an entry that the browser cannot read.
- Name the `file` of a `format` or a `size` issue in its sentence. Refuse `files[index]`: `index` counts every dropped or pasted entry, and `files` holds the readable ones alone.
- For a button of your own that opens the file chooser, write `type="button"`, `command="--browse"`, and the `id` of the host in `commandfor`. Refuse a script that calls `click()` on the file input.
- Where that button stands in the place of the input, write `d-none` and `tabindex="-1"` on the input, and keep its `label`.
- For folders, write `webkitdirectory` on the input: an input without it refuses a dropped folder.
- To refuse files, write `disabled` on the input. To refuse drops and pastes alone, write `aria-disabled="true"` on the host.
- Expect a paste of files to pass as a drop does, with `paste` in `by`, only while the focus stands inside the host.
- In a text field, a `textarea`, or an editable region inside the host, expect a paste with plain text to stay with that field, and a paste of files without plain text, such as a picture copied from a page, to reach the host.
- Expect no event from a paste that a listener prevented, or under `disabled` or `aria-disabled="true"`: the engine leaves that paste to the browser.
- To follow a drag, observe `data-vn-over` on the host: no event reports it.
- After `destroy()`, expect `data-vn-over` gone and the selection of the input kept.

## VeneerInterval

| Field     | Value                                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Take when | The reader sets a lowest and a highest number on one track, and neither can pass the other                                        |
| Refuse    | A script of yours that stops one range at the other; `range-vertical`; a third element in the host; one number: take `form-range` |
| Create    | `createVeneerInterval(host, options)`; `createVeneerIntervalPlugin(options)`                                                      |
| Host      | `data-vn-interval` on a `div` whose only children are two `input` with `type="range"`                                             |

```html
<fieldset>
	<legend class="form-label fs-6">Rate per pallet in EUR</legend>
	<div id="rate" data-vn-interval data-vn-gap="5">
		<input
			class="form-range"
			id="rate-low"
			name="rate-low"
			type="range"
			min="40"
			max="100"
			value="50"
			autocomplete="off"
			aria-label="Lowest rate"
		/>
		<input
			class="form-range"
			id="rate-high"
			name="rate-high"
			type="range"
			min="40"
			max="100"
			value="80"
			autocomplete="off"
			aria-label="Highest rate"
		/>
	</div>
	<output
		class="d-block small text-body-secondary"
		id="rate-values"
		for="rate-low rate-high"
		aria-label="Rate values"
		>50 to 80</output
	>
</fieldset>
```

```ts
import { createVeneerInterval, isHTMLElement } from '@orkestrel/veneer/browser'

const host = document.querySelector('#rate')
const output = document.querySelector('#rate-values')
if (!isHTMLElement(host) || !isHTMLElement(output))
	throw new Error('The page lacks #rate or #rate-values')
const interval = createVeneerInterval(host)
const write = (): void => {
	output.textContent = `${interval.low} to ${interval.high}`
}
write()
host.addEventListener('input', write)
host.closest('form')?.addEventListener('reset', () => setTimeout(write))
window.addEventListener('pageshow', write)
```

| Part                           | On                           | Written by | Meaning                                                                                                                                          |
| ------------------------------ | ---------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `type="range"`, `form-range`   | The two children of the host | You        | The first holds the low value, the second the high one                                                                                           |
| `min`, `max`, `step`           | Both inputs                  | You        | The same value on both, with `max` over `min`; an absent one reads `0`, `100`, or `1`. Without `min`, write each `value` as a multiple of `step` |
| `data-vn-start`, `data-vn-end` | The host                     | Engine     | The percent of the track at each value; the sheet draws the fill between them                                                                    |

| Option | Attribute     | Default | Effect                                                                                                       |
| ------ | ------------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| `gap`  | `data-vn-gap` | `0`     | Least distance between the two values, in units of the value: a multiple of `step`, at most `max` less `min` |

| Member        | Returns  | Effect                                                                                                                                                                                                     |
| ------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `low`, `high` | `number` | The value that the first input holds; the value that the second holds                                                                                                                                      |
| `refresh()`   | `void`   | Reads both inputs after your script wrote one or both, keeps the high value, raised to `min` plus the gap where it stands under that, lowers a low value that passes it, and draws the fill, with no event |

| Code               | Thrown when                                                                                                                                                                                                                                                                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INTERVAL_ANATOMY` | The host lacks `data-vn-interval` or holds anything but two range inputs; the host or an input carries `range-vertical`; the inputs differ in `min`, `max`, or `step`; one of the three is no number, or `step` is neither over `0` nor `any`; `max` is not over `min`; `min` is absent and a `value` is no multiple of a numeric `step` |
| `INTERVAL_OPTIONS` | `gap` or `data-vn-gap` is no number from `0`, is over `max` less `min`, or is no multiple of a `step` other than `any`; or an option stands in no `Option` row                                                                                                                                                                           |

- Name the pair in the `legend` of a `fieldset` around the host, and name each input by its end, as in `aria-label="Lowest rate"`: a screen reader meets two sliders.
- Where a visible word names an end, such as `From`, keep the word outside the host and name the input by `aria-labelledby`.
- Write one `output` after the host, with the `id` of both inputs in `for`, and write both values in it yourself: the engine writes no text.
- Write the `output` after the factory call, at each `input` event of the host, after each `refresh()`, one task after a `reset` event of the form, and at `pageshow` of the window in a listener that you add after the factory call: the engine settles the pair at each of them, and only the reader's move fires an event.
- Read the pair from `low` and `high`. In a listener of `input` or `change` on an input, on the host, or on the form, `valueAsNumber` of each input holds the same pair. A posted form carries each value under the `name` of its input.
- Refuse a capture listener on an ancestor of the host: it runs before the engine holds the value.
- Expect no `input` and no `change` event while the reader pushes a thumb that stands at its limit.
- Write the `value` of the first input at most the `value` of the second less the gap: at the start the engine keeps the high value and lowers the low one, with no event.
- After your script writes the `value` of one input or of both, call `refresh()` one time, after the last write: the engine reads both inputs at that call. Write the `value` of the second input at least the `value` of the first plus the gap: `refresh()` keeps the second input and lowers the first.
- For a number field beside the track, write `low` or `high` in it at each `input` event of the host. At `change` of the field, write its value in the range, call `refresh()`, and write both fields again.
- In a form of `VeneerForm` that takes a document of yours, give each input a `number` field of the document, keep `min`, `max`, and `step` on the inputs, and call `refresh()` after `createVeneerForm` returns: the document writes both values with no event.
- After a form reset, call nothing: the engine reads both inputs one task after the `reset` event.
- Where the two values must differ, set `data-vn-gap` to one `step` or more: at `0` both thumbs can stand on one value.
- To lock one end, write `disabled` on its input: the other thumb still stops at it, and the sheet mutes the fill.
- Write no rule for a phone or for `dir="rtl"`: under a coarse pointer the sheet gives the host and both inputs a height of `2.75rem`, and the low value stands at the start of the line.
- After `destroy()`, expect `data-vn-start` and `data-vn-end` gone, both values kept, and each thumb free to pass the other.

## VeneerPassword

| Field     | Value                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------- |
| Take when | The reader sets a password, or wants to see it                                                 |
| Refuse    | A word for strength: `level` counts met rules; a script that switches `type`; a block on paste |
| Create    | `createVeneerPassword(host, options)`; `createVeneerPasswordPlugin(options)`                   |
| Host      | `data-vn-password` on a `div` that wraps one `input` with `type="password"`                    |
| Symbols   | `eye`                                                                                          |

```html
<div class="vstack gap-2" id="secret" data-vn-password>
	<label for="pass">New password (required)</label>
	<div class="input-group">
		<input
			class="form-control"
			id="pass"
			name="password"
			type="password"
			minlength="12"
			autocomplete="new-password"
			required
			aria-describedby="pass-rules"
		/>
		<button
			class="btn btn-body"
			type="button"
			commandfor="secret"
			command="--reveal"
			aria-label="Show password"
			title="Show password"
		>
			<svg width="1em" height="1.5em" fill="currentColor" aria-hidden="true">
				<use href="#eye" />
			</svg>
		</button>
	</div>
	<ul class="row row-cols-1 row-cols-sm-2 g-2 list-unstyled small mb-0" id="pass-rules">
		<li class="col">
			<div class="form-rule" data-vn-password-rule="length" data-vn-password-required>
				12 characters or more <span class="visually-hidden" data-vn-password-word>Not met</span>
			</div>
		</li>
		<li class="col">
			<div class="form-rule" data-vn-password-rule="digit" data-vn-password-required>
				A digit <span class="visually-hidden" data-vn-password-word>Not met</span>
			</div>
		</li>
	</ul>
</div>
```

| Part                        | On                                       | Written by | Meaning                                                                                                                              |
| --------------------------- | ---------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `data-vn-password-rule`     | A `form-rule`                            | You        | `length`, `lower`, `upper`, `digit`, `symbol`, `differ`, or `match`; the engine writes `is-valid` on a met one                       |
| `data-vn-password-field`    | A `differ` or `match` rule               | You        | The id of the input that it compares                                                                                                 |
| `data-vn-password-required` | A rule                                   | You        | While the rule is unmet, the form refuses the submission and shows the sentence of this value, or the rule's words where it is empty |
| `data-vn-password-word`     | A `visually-hidden` element in each rule | You        | Receives the word of its state                                                                                                       |
| `data-vn-password-meter`    | A `meter`                                | You        | Receives the count of rules as `max` and the count of met rules as `value`                                                           |
| `data-vn-password-level`    | An element with `role="status"`          | You        | Receives that count in words                                                                                                         |
| `data-vn-password-caps`     | An element with `hidden` and an `id`     | You        | Shows while Caps Lock is on; the engine names it in `aria-describedby` of the field                                                  |

| Option     | Attribute                   | Default                  | Effect                                                                                      |
| ---------- | --------------------------- | ------------------------ | ------------------------------------------------------------------------------------------- |
| `duration` | `data-vn-password-duration` | `5000`                   | Milliseconds that shown text outlasts the focus; `0` keeps it until a press or a submission |
| `describe` | none                        | `describePasswordNotice` | Returns every word from `{ reason, level, total }`; `reason` is `met`, `unmet`, or `level`  |
| `on`       | none                        | none                     | Listener `state`                                                                            |

| Member                  | Returns                                   | Effect                                                                                   |
| ----------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `reveal()`, `conceal()` | `boolean`                                 | Shows the text; hides it                                                                 |
| `state`                 | `{ revealed, caps, level, total, valid }` | The text shows, Caps Lock is on, the met rules, all rules, and every required one is met |
| `input`                 | `HTMLInputElement`                        | The field                                                                                |
| `hold`                  | object                                    | Restores what the engine wrote at `destroy()`; call no member of it                      |
| `command="--reveal"`    | none                                      | Shows or hides the text, and writes `aria-pressed` and `active` on the button            |

| Event               | Cancelable | Detail               | Fires                                                 |
| ------------------- | ---------- | -------------------- | ----------------------------------------------------- |
| `state.vn.password` | No         | The value of `state` | After `revealed`, `caps`, `level`, or `valid` changed |

| Code               | Thrown when                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `PASSWORD_ANATOMY` | The host lacks one password input, a rule has another name, `differ` or `match` names no input, or `length` meets an input without `minlength` |
| `PASSWORD_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states                                                       |

- At a sign-in, leave out the rules, `aria-describedby`, and `minlength`, and write `autocomplete="current-password"`.
- Put a second password in a host of its own, with a `match` rule whose `data-vn-password-field` names the first input.
- Write in `data-vn-password-required` what a valid answer is, as "Enter 12 characters or more.", where the text of the rule names a property alone.
- With `data-vn-password-required`, leave `novalidate` off the form.
- In a form of `VeneerForm`, leave the `data-vn-feedback` element of the field empty: it receives the refusal of the first unmet required rule. Where you pass a document, write the rule in that document and leave `data-vn-password-required` out.
- At a submission, call nothing: the engine hides the text before a listener of the form runs.
- After a form reset, call `conceal()`: shown text stays shown. Expect the rules to read the emptied field one task later.
- After `destroy()`, expect the text hidden, and the words, the marks, and the meter as the page wrote them.

## VeneerWizard

| Field     | Value                                                                    |
| --------- | ------------------------------------------------------------------------ |
| Take when | A form splits into steps, and later fields depend on earlier ones        |
| Refuse    | One form for each step; a step that a script of yours hides              |
| Create    | `createVeneerWizard(form, options)`; `createVeneerWizardPlugin(options)` |
| Host      | `data-vn-wizard` on a `form`                                             |

```html
<form class="card shadow-sm" id="book" data-vn-wizard aria-label="Book a parcel">
	<div class="card-body vstack gap-3">
		<ol
			class="list-group list-group-numbered list-group-horizontal-md steps d-none d-md-flex"
			aria-label="Booking steps"
			data-vn-wizard-markers
		>
			<li class="list-group-item" aria-current="step">
				<button
					class="stretched-link bg-transparent border-0 text-reset text-start p-0"
					type="button"
					disabled
				>
					Parcel
				</button>
			</li>
			<li class="list-group-item">
				<button
					class="stretched-link bg-transparent border-0 text-reset text-start p-0"
					type="button"
					disabled
				>
					Pickup
				</button>
			</li>
		</ol>
		<p class="small text-body-secondary mb-0" role="status" data-vn-wizard-status>
			Step 1 of 2: Parcel
		</p>
		<fieldset name="parcel" data-vn-wizard-step>
			<legend class="visually-hidden">Parcel</legend>
			<label class="form-label" for="weight">Weight in kg (required)</label>
			<input
				class="form-control"
				id="weight"
				name="weight"
				type="number"
				min="1"
				max="900"
				autocomplete="off"
				required
				aria-describedby="weight-refusal"
			/>
			<p class="invalid-feedback mb-0" id="weight-refusal">Enter 1 to 900.</p>
			<div class="d-flex gap-2 mt-3">
				<button class="btn btn-body ms-auto" type="button" commandfor="book" command="--next">
					Next
				</button>
			</div>
		</fieldset>
		<fieldset name="pickup" data-vn-wizard-step>
			<legend class="visually-hidden">Pickup</legend>
			<label class="form-label" for="city">City (required)</label>
			<input
				class="form-control"
				id="city"
				name="city"
				type="text"
				autocomplete="off"
				required
				aria-describedby="city-refusal"
			/>
			<p class="invalid-feedback mb-0" id="city-refusal">Enter a city.</p>
			<div class="d-flex gap-2 mt-3">
				<button class="btn btn-body" type="button" commandfor="book" command="--previous">
					Back
				</button>
				<button class="btn btn-primary ms-auto" type="submit">Book</button>
			</div>
		</fieldset>
	</div>
</form>
```

| Part                     | On                                                                        | Written by | Meaning                                                                                               |
| ------------------------ | ------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------- |
| `data-vn-wizard-step`    | A `fieldset` that starts with its `legend`                                | You        | One step; the engine writes `hidden` on each step but the one that shows                              |
| `data-vn-wizard-status`  | An element with `role="status"`                                           | You        | Receives the step, or the count of refused fields                                                     |
| `data-vn-wizard-markers` | A list with one item for each step and a `button` with `disabled` in each | You        | Receives `aria-current="step"`; the engine enables the button of a finished step, which returns to it |
| `was-validated`          | A step with a field that the browser refuses                              | Engine     | Shows the `invalid-feedback` of each refused field                                                    |
| `is-invalid`             | An `input`, a `select`, or a `textarea` that `refuse` returns             | Engine     | Shows the `invalid-feedback` after that field                                                         |

| Option     | Attribute | Default                | Effect                                                                                                                   |
| ---------- | --------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `describe` | none      | `describeWizardNotice` | Returns every sentence from `{ reason, label, position, total, refused }`; `reason` is `step`, `refusal`, or `completed` |
| `refuse`   | none      | none                   | Returns the elements of `(step)` that your check refuses, beside the fields that the browser refuses                     |
| `on`       | none      | none                   | Listeners `show`, `change`                                                                                               |

| Member                                     | Returns               | Effect                                                                    |
| ------------------------------------------ | --------------------- | ------------------------------------------------------------------------- |
| `step`                                     | `HTMLFieldSetElement` | The step that shows                                                       |
| `show(step)`                               | `boolean`             | Moves to a step; forward, it stops at the first step with a refused field |
| `hold`                                     | object                | Restores what the engine wrote at `destroy()`; call no member of it       |
| `command="--previous"`, `command="--next"` | none                  | Shows the step before; checks the step, then shows the next               |

| Event              | Cancelable | Detail         | Fires                                                                |
| ------------------ | ---------- | -------------- | -------------------------------------------------------------------- |
| `show.vn.wizard`   | Yes        | `{ from, to }` | Before a move that the check lets through; prevented, the step stays |
| `change.vn.wizard` | No         | `{ from, to }` | After the step shows and its `legend` has the focus                  |

| Code             | Thrown when                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `WIZARD_ANATOMY` | The host is no `form` or holds no step, a step is no `fieldset` or lacks its `legend`, or the markers or their buttons differ in number from the steps |
| `WIZARD_OPTIONS` | An option stands in no `Option` row, or its value is of another form than its row states                                                               |

- Put the submit button in the last step: Enter in an earlier step moves forward.
- Send the form from its own `submit` event, which fires after every step passes.
- To save an unfinished form, add a button with `formnovalidate` after the submit button.
- Fill a review step in `change.vn.wizard`, where `event.detail.to.name` names the step. Call `show(step)` from its Edit buttons.
- Name each step unlike every field, as `step-cost` beside the field `cost`: `form.elements` reads both names.
- To take the messages of § VeneerForm, add `data-vn-form` to the same form and name the field of each `invalid-feedback` in `data-vn-feedback`.
- Under `md`, hide the markers and keep the status line: `screen.md` § Mark the current step.
- Where a move between steps that differ in height would move a part in sight, as the buttons of the step or the edge of a dialog, write one `div` with `level` whose children are the steps: `layout.md` § Hold panes at one height. Write no `tab-content`, no `tab-pane`, and no `inert`: a hidden step holds its height, and stays out of the tab order and the accessibility tree.
- In a dialog, write `modal-content` on the `form`, and after the `modal-header` the status line with `px-3 pt-3 mb-0`, then that `div`. Write `d-flex flex-column` on each step, and in it the `legend` with `px-3 pt-2 mb-0`, a `modal-body flex-grow-1`, and a `modal-footer` with the buttons of that step.
- After a refused step, move no focus: the engine focuses the first refused field. The check reads each field of the step, the `select` of a `VeneerCombobox` included.
- In `refuse`, return each element inside the step that your own check refuses, a field or a part such as the host of a calendar: the engine counts it in the status line and focuses the first refused element of the step, or the first tab stop inside it. On a returned `input`, `select`, or `textarea` the engine writes `is-invalid`, so write its `invalid-feedback` after it; on any other element the engine writes no class, so show the fault yourself. Expect a call of `refuse` at each move forward, for each step at a submit, and at each `input` and `change` of a field that wears that `is-invalid`: the engine takes the class off after `refuse` leaves the field out.
- After a form reset, call no `show()`: the engine shows the first step and takes the refusal marks off every step.
- After `destroy()`, expect every step shown, and the status, the legends, and the markers as the page wrote them.
