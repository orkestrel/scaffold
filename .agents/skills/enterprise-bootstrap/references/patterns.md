# Enterprise Bootstrap patterns and checklist

Detailed action hierarchy, surface contrast, layout density, state feedback, form discipline, accessibility baseline, and production checklist for `enterprise-bootstrap`.

## Hierarchy and actions

| Rank or meaning | Typical choice                                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primary         | `btn btn-primary` — at most one dominant action per active task region                                                                                        |
| Secondary       | `btn-outline-secondary` with `--bs-btn-color: var(--bs-emphasis-color)` set at the theme root (the stock label is 3.3:1 on the dark body), or `btn-secondary` |
| Tertiary        | `btn btn-link` for an action; a real link for navigation                                                                                                      |
| Destructive     | Rank first; strong `btn-danger` for the final destructive commit                                                                                              |
| Status          | The part that [signals.md](signals.md) → Resolve each message returns; icon plus color plus word                                                              |

- Choose action rank before hue; do not make every action solid or every destructive action dominant.
- Use outline or link-style controls only when text, boundary or state cue, and focus clear contrast bars on actual surfaces; switch to a measured solid variant when quieter treatments fail.
- Never use an inert button as decoration; draw a textless status mark as an icon glyph rather than an empty badge ([signals.md](signals.md) → Badge).
- Re-measure fills under opacity, overlays, or skins, and keep the rules of a destructive question from [bootstrap-reference.md](bootstrap-reference.md) → Destructive actions.

## Surfaces, color, and contrast

- Inherit ordinary text when content owns no background; prefer `bg-body`, `bg-body-secondary`, `bg-body-tertiary`, and `bg-*-subtle` for quiet surfaces without adding automatic text-color utilities.
- Pair adaptive text (`text-body*`, `text-*-emphasis`) with adaptive surfaces (`bg-body*`, `bg-*-subtle`), and fixed text with fixed fills (`text-bg-*`, component foreground, or `data-bs-theme` plus `text-body`).
- Treat mixed pairs as unproven and measure each declared mode: `bg-light` with inherited text, `text-white` on `bg-body`, `text-primary` on dark body, and stock `btn-outline-secondary` on dark fail stock modes.
- Replace fixed `bg-light`, `bg-white`, and `text-dark` on adaptive surfaces ([color-modes.md](color-modes.md) → Fixed and adaptive classes).
- Clear 5.3 deprecated classes on their deprecation rather than contrast readings: `text-muted`, `navbar-light`, `navbar-dark`, `dropdown-menu-dark`, `btn-close-white`, and `carousel-dark`.
- Use `text-body-secondary` deliberately for a secondary tier (clears 4.5:1 on stock body surfaces); restrict `text-body-tertiary` (50 % alpha, 3.0–4.1:1) to decoration or disabled items, never readable captions.
- Declare opaque tokens for any additional readable tier and measure them on their actual surface; never quiet readable text with opacity or carry neutral secondary tiers blindly onto colored fills.
- Preserve component-owned foregrounds and tested solid pairs without recoloring ordinary children; encode status with icon plus word and capture selected states.
- Measure children inside subtle fills against that fill directly; page-background readings do not transfer into cards or alerts.
- Exempt disabled controls from contrast bars, but neutralize unavailable destructive actions visibly and explain why with `aria-describedby` (`title` supplements, never replaces).
- Verify mode transitions, nested `data-bs-theme` scopes, badges, tables, and overlay mounts per [color-modes.md](color-modes.md); an attribute or variable name does not prove painted adaptation.
- Measure actual painted pixels behind text over imagery, gradients, or overlays; a flat-color reader or average image sample cannot settle variable-background contrast.

## Density, layout, and responsive rules

Take [responsive-layout.md](responsive-layout.md) as the layout contract. Preserve the primary task, reading order, and information access at every width; inspect contained horizontal tables alongside document overflow.

- Start gaps one step larger, render, and step down; compress where throughput or comparison demands it, holding every target to [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI.
- Pair compact controls together across a row (`btn-sm`, `form-control-sm`, `form-select-sm`, `input-group-sm`); never shrink body text or targets to force one-row layouts.
- Keep inter-group gaps larger than internal gaps; bound forms, rails, and prose with content maximum widths, and reserve percentage columns for elements that scale together.
- Resolve each set of records, of points, or of the names and values of one record by [lists.md](lists.md) → Resolve each set, and write the list that it returns.
- Resolve each set of places that the reader moves between by [places.md](places.md) → Resolve each set of places, and write the way that it returns.
- Use `.card` when an independent group earns containment; try spacing and type before borders, fills, or shadows, and tie elevation to layering.
- Stack search, controls, and action groups at the base and expand when room allows; reserve horizontal scrolling for named two-dimensional data, never ordinary toolbars.
- Reflow before truncating task-critical text, scale headings and outer space independently of body text and controls, and swap conditional chrome in place without shifting layout.
- Take wide-data strategies and frame mechanics from [bootstrap-reference.md](bootstrap-reference.md) → Enterprise patterns, and class composition from [utilities.md](utilities.md) → Composition habits.

## States and feedback

- Ship ideal, empty, loading, partial, and error states on every data surface inside the feature cycle ([bootstrap-reference.md](bootstrap-reference.md) → The data states).
- Resolve each message that tells a result, a state, or progress by [signals.md](signals.md) → Resolve each message, and write the part and the announcement that it returns.
- Separate first-use empty (create or import action, no inert chrome) from filtered-empty (preserve active filters and clear path); keep context on errors with recovery and never fabricate progress.
- Resolve each content that opens over the page, folds in it, or asks before an action by [overlays.md](overlays.md) → Resolve each surface, and write the surface that it returns.
- Word a question by [bootstrap-reference.md](bootstrap-reference.md) → Destructive actions.

## Forms

- Pick input affordances and fixed state sets from [inputs.md](inputs.md); keep read-only and edit geometry stable and keep a non-drag path for file uploads.
- Give every field a visible label or `.form-floating`, never placeholder-only; naming a form does not name individual controls.
- Keep label, control, help, and error closer to one another than to the next field group; use multi-column rows only for related fields or supporting explanation.
- Validate on blur, re-validate errored fields on input, and re-check on submit; keep submit enabled while invalid, mark submit busy while in flight, and link a focusable error summary plus inline feedback.
- Take validation mechanics, autosave, and multi-step rules from [bootstrap-reference.md](bootstrap-reference.md) → Forms in production, Wizards & multi-step forms.

## Accessibility baseline

- Provide a skip link, landmarks, and ordered headings; choose visual type size independently of heading level.
- Name icon-only controls, preserve visible labels inside accessible names, and meet target-size floors in [bootstrap-reference.md](bootstrap-reference.md) → WCAG 2.2 requirements for app UI.
- Use `aria-current` for active navigation, `aria-selected` for selectable tabs, and native checked state for checkboxes and radios.
- Wire disclosures with `aria-expanded` and `aria-controls`, help and errors with `aria-describedby`, and invalid fields with `aria-invalid`.
- Take the live region of each message from the `announcement` that [signals.md](signals.md) → Resolve each message returns, never from the styling of a part.
- Associate forms with visible titles through `aria-labelledby` where helpful while keeping each field's visible label.
- Preserve visible focus clear of sticky chrome; manage focus on SPA route change, failed submit, and row deletion, and use platform or existing dialog focus restoration.
- Never encode meaning by color alone; preserve content and operation under enlarged text and narrow reflow without hiding essential controls.
- Give drag interactions a non-drag alternative, respect `prefers-reduced-motion`, provide role-appropriate image alternatives, and dispose Bootstrap instances on SPA unmount.

Take WCAG 2.2 details, APG contracts, and focus recipes from [bootstrap-reference.md](bootstrap-reference.md) → Accessibility. Passing this subset is not a claim of full accessibility conformance.

## Production checklist

```text
Progress:
- [ ] Project code law, installed stack, existing identity, and scope held
- [ ] Subject, audience, single job, primary action, and real/fixture content identified
- [ ] Feature hierarchy settled before shell/detail; plan specific to the brief
- [ ] Color families, surface ownership, type, spacing/width, radius, elevation, and signature declared or reused
- [ ] Typeface, primary color, radius family, and copy register set once and held; grayscale read before hue
- [ ] Type sizes in rem from the scale; no em sizes, nested .small, or off-scale spacing
- [ ] Components and utilities verified in the shipped build; input affordances taken from inputs.md
- [ ] Styling ladder held; no style attribute, no component-scoped <style>, no utility duplication
- [ ] Tokens mapped through semantics to components; literals confined to declared primitives
- [ ] Adaptive-on-adaptive or fixed-on-fixed text/surface pairs; no bg-light, bg-white, or text-dark on adaptive surfaces
- [ ] Deprecated 5.3 classes cleared (text-muted, navbar-light/dark, dropdown-menu-dark, btn-close-white, carousel-dark)
- [ ] Secondary tier is text-body-secondary or a declared opaque token; no opacity or unreadable tertiary captions
- [ ] Declared mode transitions, nested data-bs-theme scopes, and overlay mounts tested without rebuilding UI
- [ ] Primary action clear; destructive rank and confirmation friction both correct
- [ ] Group spacing unambiguous; content-led widths; readable line length and baseline
- [ ] Ideal, empty (first-use vs filtered), loading, partial, and error states built; no fabricated progress
- [ ] Contrast measured across declared themes and reached states (>= 4.5:1 text, >= 3:1 marks/chrome)
- [ ] Keyboard, labels, announcements, targets, reduced motion, and non-drag paths verified
- [ ] Forms retain visible labels, blur/submit validation, and focusable summary + inline errors
- [ ] Responsive contract recorded; primary task works at 320 and 390 CSS px before wide expansion
- [ ] Breakpoint boundaries, actual container widths, long content, enlarged text, and short overlays verified
- [ ] Essential fields/actions reachable; local data scrolling named, keyboard-operable, not masking page overflow
- [ ] Navigation open/close/resize and selection/filter preservation verified; RTL covered when claimed
- [ ] Runtime behavior and SPA lifecycle disposal verified where changed
- [ ] Rendered review cites criteria and captures across declared widths/themes/states plus accessibility snapshot
- [ ] Mechanical results report population, negative controls, and coverage; absent features marked N/A with reason
- [ ] Untested, unsupported, or failed checks listed as open; no source-only visual pass or full-conformance claim
```
