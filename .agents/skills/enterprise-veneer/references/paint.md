# Paint

## Pick a pack and a mode

```html
<html lang="en" data-vn-theme="onehalf" data-bs-theme="light">
	<body class="bg-page">
		<div class="card">
			<div class="card-body">Lanes</div>
		</div>
		<section class="bg-body text-body p-3" data-vn-theme="default" data-bs-theme="dark">
			Preview
		</section>
	</body>
</html>
```

| `data-vn-theme` | Look                                                                    | Sheet                             |
| --------------- | ----------------------------------------------------------------------- | --------------------------------- |
| none            | Bootstrap's look                                                        | None                              |
| `onehalf`       | The One Half palette, light and dark                                    | `@orkestrel/veneer/onehalf`       |
| `highcontrast`  | Body words at 7:1 and edges at 3:1 on a plain surface, light and dark   | `@orkestrel/veneer/highcontrast`  |
| `default`       | Bootstrap's look again, on a part of a `onehalf` or `highcontrast` page | `@orkestrel/veneer/styles/themes` |

- Import the sheet of each value that the page uses, after the sheets of `screen.md` § Load and boot, and no other.
- Take `highcontrast` where the task asks for words at 7:1, or for an edge of `border` at 3:1, on `bg-body`, `bg-body-tertiary`, `bg-body-secondary`, and `bg-page`. Take `onehalf` where the task names that palette. Where the task asks for neither, take no pack.
- Under `highcontrast`, refuse `text-body-tertiary` for words that must read 7:1, and in `dark` refuse words on a solid `primary`, `secondary`, `success`, or `danger` fill (`btn-KEY`, `text-bg-KEY`, hovered or pressed `btn-outline-KEY`, `progress-bar` without `contrast-progress`, or an active `list-group-item`, `dropdown-item`, `page-link`, `calendar-day`, or listbox option).
- For a current link that must read 7:1 under `highcontrast` in `dark`, take `nav-underline` in the place of `nav-pills`.
- Refuse two names in one `data-vn-theme`: no pack matches a part with two.
- Pick the pack by `data-vn-theme`, and the mode, `light` or `dark`, by `data-bs-theme`.
- Write the pack on `html`. At a press that changes the pack, set or remove `data-vn-theme` there, and leave the mode as it stands.
- On a part, write `data-bs-theme` beside `data-vn-theme`: a part with a pack and no mode shows the light map on a dark page.
- On a part that carries either attribute, write `bg-body text-body`: the attribute alone changes neither the surface nor the ink.
- Let the reader choose the mode by `engines-platform.md` § VeneerMode, and the pack by `patterns.md` § Offer a theme choice.
- Refuse a `data-vn-theme` value of your own, and a token map of your own beside a pack.

## Set a token

```html
<main class="bg-page" data-depot>
	<div class="card" data-depot-card>
		<div class="card-body"><h2>Gdańsk</h2></div>
	</div>
</main>
```

```css
[data-depot] {
	--bs-border-radius: 1rem;
	--vn-heading-2-size: 1.25rem;
	--vn-page-bg: var(--bs-secondary-bg);
}

[data-depot-card] {
	--bs-card-bg: var(--bs-tertiary-bg);
	--bs-card-spacer-x: 1.5rem;
}
```

- Write the rule in your application's own stylesheet, after its imports and outside every `@layer`.
- Name the scope by a `data-*` attribute of your own, or by a class that the application has.
- Point a color at another token of the palette, as in `var(--bs-tertiary-bg)`.
- For a value that differs by mode, write a second rule under `[data-bs-theme='dark'][data-depot], [data-bs-theme='dark'] [data-depot]`.
- For a part of the scope with a mode of its own, repeat a `var(--bs-*)` color under `[data-depot] [data-bs-theme]`, and a literal value under `[data-depot] [data-bs-theme='light']` and `[data-depot] [data-bs-theme='dark']`.
- For the fill and the buttons of a role, set together `--bs-KEY`, `--bs-KEY-rgb`, `--vn-btn-KEY-hover-bg`, `--vn-btn-KEY-hover-border`, `--vn-btn-KEY-active-bg`, `--vn-btn-KEY-active-border`, `--vn-btn-KEY-focus-rgb`, `--vn-btn-outline-KEY-ink`, and `--vn-btn-outline-KEY-focus-rgb`. Pick a fill that holds the ink of `text-bg-KEY` at 4.5:1: the ink stays.
- Refuse a write of a token that `classes.md` § Tokens a class reads gives to an engine.

| To change                  | Set                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The corners                | `--bs-border-radius`, `--bs-border-radius-sm`, and `--bs-border-radius-lg`, on the scope                                                                  |
| The look of a Veneer class | Its token, on the scope that its `Set on` cell names: `classes.md` § Tokens a class reads                                                                 |
| One component              | Its own tokens, as `--bs-card-bg` and `--bs-btn-padding-x`, on the element that wears the class: a value on its parent does not reach it                  |
| A palette color            | The token and its `-rgb` twin, as `--bs-tertiary-bg` and `--bs-tertiary-bg-rgb`, on the scope: `bg-KEY`, `text-KEY`, `bg-body-*`, and links read the twin |

Write a token from a script only for a value that is known at run time:

```ts
export function paintDepot(card: HTMLElement, color: string | undefined): void {
	if (color === undefined) card.style.removeProperty('--bs-card-border-color')
	else card.style.setProperty('--bs-card-border-color', color)
}
```

## Hold the contrast bars

Take the bars from `enterprise-bootstrap` § Contrast bars and pattern rules, and hold them in light and in dark of each pack that the page offers.

```html
<body
	class="bg-page contrast-check contrast-field contrast-outline contrast-disabled contrast-progress contrast-code"
></body>
```

| Class               | Lifts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contrast-check`    | The edge of a check box, a radio, and a switch at rest; an empty box keeps the lift under the focus; the edge of a checked or indeterminate `form-check-input` on a subtle primary surface or a chosen `tile`, in `--bs-primary-text-emphasis`, while plain surfaces and validated inputs keep their own; the edge of a checked or indeterminate `form-check-input` inside a `table-primary` row or cell, in `--bs-table-color`; the thumb of an unchecked `form-switch` at rest and in focus, in `--bs-secondary-color`, yielding to forced colors |
| `contrast-field`    | The edge of a `form-control`, a `form-select`, and an `input-group-text` at rest; the edge of a field with the focus; `form-control-flush` keeps the edge of its own; the edge of a `btn-body`; the words of `valid-feedback` and `invalid-feedback`; in a solid row by § Paint focus and selection, the edge of each enabled button but `btn-link`, in the ink of the row; the label of a disabled `btn-check` keeps the edge of its own                                                                                                           |
| `contrast-outline`  | The ink and the edge of `btn-outline-primary`, `btn-outline-secondary`, `btn-outline-success`, and `btn-outline-danger`                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `contrast-disabled` | The words of a disabled button, check label, floating label, and menu item, and of a listbox option with `aria-disabled="true"`                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `contrast-progress` | In dark, the fill of a native `progress`, and the fill and label ink of a `progress-bar` with no `bg-*` fill utility                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `contrast-code`     | The ink of a `code` outside a `pre`, outside a link, and with no `syntax` class, to that of a syntax keyword, at 4.5:1 or more on a plain surface; a `code` on a fill, such as a `btn`, a `badge`, an `alert`, `text-bg-KEY`, or a solid row by § Paint focus and selection, takes the ink of the words on that fill                                                                                                                                                                                                                                |
| `contrast-none`     | Nothing: it keeps a part out of every class of this table                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

- For the bars on each control of the page, write every lifting class on the `body`, and `contrast-none` on a part whose fill does not suit the mode (such as `bg-primary`, `bg-dark` in light, or `bg-light` in dark). For one part alone, write them on that part.
- Refuse a `prefers-contrast` rule of your own: where the reader's device asks for more contrast, every lift applies with no class. There, a control keeps Bootstrap's paint on a fill that does not suit the mode, such as `bg-primary` in both, `bg-dark` in light, or `bg-light` in dark.
- Refuse the `--bs-btn-color` repair of `btn-outline-secondary` that `enterprise-bootstrap` gives: take `btn-body`, or `contrast-outline`.
- For a button with an icon alone, take `btn-body` under `contrast-field`, or `btn-outline-KEY` under `contrast-outline`, in the place of a solid `btn-KEY`.
- Write a word that tells a state in `text-KEY-emphasis`, and a quiet word in `text-body-secondary`. Refuse `text-KEY` for a word.
- On a link or a `btn-link` that stands on `bg-page`, `bg-body-tertiary`, or `bg-body-secondary`, write `link-body-emphasis`.
- On a `blockquote-footer`, write `text-body-secondary`.
- Put a validated field on a `card`, not on `bg-page`.
- On a `carousel` whose slides wear `bg-body` or `bg-body-tertiary`, write `carousel-body-emphasis`.

## Ink a mark

```html
<span><span class="status-dot status-dot-success" aria-hidden="true"></span> Complete</span>
<span class="status-dot status-dot-warning" role="img" aria-label="Delayed"></span>
<span class="badge bg-danger-subtle text-danger-emphasis">
	<span class="status-dot status-dot-danger" aria-hidden="true"></span> Failed
</span>
<span class="spinner-border spinner-border-sm text-primary" aria-hidden="true"></span>
<span role="status">Matching</span>
```

- Keep the `status-dot` and its word in one `span`, in a `d-flex` row too.

| Class                  | Draws                               | Take for                       |
| ---------------------- | ----------------------------------- | ------------------------------ |
| `status-dot-primary`   | A disc with no sign                 | Scheduled, unread              |
| `status-dot-secondary` | A disc with a dash                  | Queued, not started            |
| `status-dot-success`   | A disc with a check                 | Complete                       |
| `status-dot-info`      | A disc with an `i`                  | Update                         |
| `status-dot-warning`   | A triangle with an exclamation mark | At risk                        |
| `status-dot-danger`    | An octagon with an exclamation mark | Failed                         |
| `status-dot-light`     | A ring                              | Draft                          |
| `status-dot-dark`      | A disc with a pause sign            | Paused                         |
| `status-dot-purple`    | A purple disc with no sign          | A thing that no role describes |
| `status-dot-live`      | A disc in a ring that pulses        | In progress                    |
| `status-dot-sm`        | A plain disc of half the size       | The color of a label           |

- Write `status-dot-live` or `status-dot-sm` beside `status-dot` and `status-dot-KEY`. Neither draws the sign of the key: write a word beside it.
- Refuse a `spinner-grow` for a thing that stays in progress: take `status-dot-live`.
- Refuse `status-dot-sm` with `info` or `warning` on a light surface: take a key that reads over 3:1.

| Mark                                                       | Take                                                                                                                                                            |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A state on a page, a `card`, a `toast`, or a `callout`     | `status-dot status-dot-KEY`                                                                                                                                     |
| A state in an `alert` or on `bg-KEY-subtle`                | `status-dot status-dot-KEY`                                                                                                                                     |
| A state on `text-bg-KEY` or on an active item              | `status-dot status-dot-KEY`; `status-dot` alone on `text-bg-KEY` of the same key, or in the place of `primary`, `light`, and `dark` on an active item           |
| A figure or a glyph of the icon set as a mark              | `badge text-bg-KEY` around it                                                                                                                                   |
| The label of a `callout`                                   | `text-KEY-emphasis` on the words, and not on the mark                                                                                                           |
| A `spinner-border`, a `spinner-grow`, or a `progress-ring` | `text-KEY` on a plain surface, but not `info`, `warning`, or `light` on a light one, nor `dark` on a dark one; no class on a tint; a word or a figure beside it |
| A thing that no role describes                             | `status-dot status-dot-purple` for a dot; `bg-purple-subtle text-purple-emphasis` for a fill, with `border border-purple-subtle` for an edge                    |

- Beside each mark, write a word, and `aria-hidden="true"` on the mark. On a mark that stands alone, write `role="img"` and an `aria-label`.
- Change a state by its `status-dot-KEY` class and its word together.
- Refuse `text-KEY-emphasis` on a mark that stands on a plain surface.

## Paint focus and selection

```html
<ul class="nav nav-pills">
	<li class="nav-item"><a class="nav-link" aria-current="page" href="/lanes">Lanes</a></li>
	<li class="nav-item"><a class="nav-link" href="/depots">Depots</a></li>
</ul>
```

- Leave the focus ring to the pack. Refuse `outline: none` and a ring of your own.
- Read a `list-group-item` as a solid row where it is `active`, current, or a selected `role="option"` that fills by `classes.md` § Composables, and no contextual row; a disabled row is solid by `active` alone, and a `card` around the list changes none of it. In a solid row, add no class for the focus ring of a button, a `btn-close`, or a link: the sheet draws a white ring.
- Give each `btn` a variant class, `btn-body` for a neutral one: a bare `btn` draws no ring.
- Refuse `shadow`, `shadow-sm`, `shadow-lg`, and `shadow-none` on a control: each one hides its ring.
- For another ring width in a part, set `--bs-focus-ring-width` on its scope. Leave the color to the pack.
- Mark the one current item by the current rule of `classes.md` § Composables.
- Refuse a tint, an edge mark, and a font weight of your own for a current item.
- Take `text-body-secondary` and `text-KEY-emphasis` off the words inside an active item.
- Mark a checked item among many by the check of its own control. Where the whole item answers the press, write `tile` on its `label` by `classes.md` § Modifiers. Refuse `border-primary` and `bg-primary-subtle` for it.
- Mark a selected table row by `table-active` beside its checked box.

## Paint a floating surface

- On a `toast`, write `bg-body`: with no pack and in `default`, the fill of a `toast` lets the page show through. Leave `bg-body` off the `template` of a toast that you push with `severity: 'alert'`.
- Paint a bar at an edge of the screen by `layout.md` § Place a bar at an edge.
- On a `modal-content`, and on an `offcanvas` that covers the page, write `shadow-lg`. Refuse it on `offcanvas-BREAKPOINT`.
- Leave `dropdown-menu`, `popover`, and `tooltip` their own fill. Tell a state by `popover-KEY` or `tooltip-KEY` in `data-bs-custom-class`; refuse `bg-*` and `text-*` on the panel.
- In a part that carries `data-bs-theme` or `data-vn-theme`, pass `container`, the part, to the factory of a Popover or a Tooltip.
