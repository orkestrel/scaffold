---
name: enterprise-bootstrap
description: >-
  Design and build distinctive, production-grade UI with Bootstrap 5.3 on any
  stack. Use for any Bootstrap interface work — creating, restyling, or
  extending pages, screens, components, layouts, app shells, dashboards, admin
  panels, SaaS tools, data tables, filter bars, forms, wizards, navigation,
  modals, empty/loading/error states, dark mode, marketing surfaces — whenever
  the task touches HTML/CSS/visual design, mentions Bootstrap or its components,
  asks for visual hierarchy, polish, a design system, or spacing/type/color
  scales, or must look professional rather than like stock Bootstrap. Covers
  aesthetics, typography, color modes, design tokens, elevation, finishing
  details, accessibility (WCAG 2.2 AA), responsive layout, and enterprise app
  patterns. The `orkestrel-polish` skill owns a requested verdict,
  round, or campaign over a surface that already renders, including a review
  that changes nothing; in that campaign's fix units, use this skill for
  Bootstrap craft.
---

# Enterprise Bootstrap

Start with the user's task, establish clear visual hierarchy, and build from Bootstrap 5.3 components and utilities. Settle rendered claims from what actually renders.

Open the owning reference before writing markup. Pick component structure from [components.md](references/components.md), input affordances from [inputs.md](references/inputs.md), the surface of content over the page from [overlays.md](references/overlays.md), the list of a set of records from [lists.md](references/lists.md), the way to a set of places from [places.md](references/places.md), the part that tells a result, a state, or progress from [signals.md](references/signals.md), layout utilities from [utilities.md](references/utilities.md), and narrow-first breakpoints from [responsive-layout.md](references/responsive-layout.md). Never guess a class name. Where Bootstrap ships no component (combobox, date picker, tags input, data grid, tree), follow [bootstrap-reference.md](references/bootstrap-reference.md) → When not to hand-roll.

| Layer          | File                                                        | Holds                                                               |
| -------------- | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| Operate        | `SKILL.md`                                                  | Portability, process, styling ladder, core contrast bars            |
| Patterns       | [patterns.md](references/patterns.md)                       | Action rank, surface rules, density, states, forms, a11y, checklist |
| Design craft   | [frontend-design.md](references/frontend-design.md)         | Hierarchy, spacing, type, color, depth, imagery, signature, copy    |
| Components     | [components.md](references/components.md)                   | Bootstrap markup and enterprise selection notes                     |
| Inputs         | [inputs.md](references/inputs.md)                           | Matrix that picks a control from facts, its markup, and its states  |
| Lists          | [lists.md](references/lists.md)                             | Matrix that picks a list from facts, and the markup of each one     |
| Overlays       | [overlays.md](references/overlays.md)                       | Matrix that picks a surface from facts, and the markup of each one  |
| Places         | [places.md](references/places.md)                           | Matrix that picks the way to a set of places, and its markup        |
| Signals        | [signals.md](references/signals.md)                         | Matrix that picks the part that tells a message, and its markup     |
| Responsive     | [responsive-layout.md](references/responsive-layout.md)     | Narrow-first layout, task parity, containers, overlays, proof       |
| Color modes    | [color-modes.md](references/color-modes.md)                 | Inheritance, surface ownership, nested modes, component exceptions  |
| Utilities      | [utilities.md](references/utilities.md)                     | Class index, helpers, composition                                   |
| Bootstrap deep | [bootstrap-reference.md](references/bootstrap-reference.md) | Theming, forms, lifecycle, accessibility, enterprise patterns       |
| Instruments    | [inspection.md](references/inspection.md)                   | Mechanical evidence contracts and rendered review criteria          |

Operating rules in this file override illustrative lookup examples. Adapt heading levels, action rank, labels, and paint to the host surface, and move illustrative inline declarations through the styling ladder unless the lookup names a runtime producer for that exact property.

## Portability

1. Assume no stack; infer framework, folder layout, and design tokens from the workspace.
2. Target Bootstrap 5.3.x class names and behaviors; hold compatible skins to identical component contracts.
3. Follow the workspace's `AGENTS.md` and lint rules for code law; take UI craft and Bootstrap usage from this skill. Preserve existing tokens unless the brief authorizes changes.
4. Write semantic HTML with Bootstrap classes; in SPAs prefer framework-native Bootstrap wrappers over competing DOM ownership ([bootstrap-reference.md](references/bootstrap-reference.md) → JavaScript lifecycle).
5. Keep this skill directory intact so relative links resolve; use the installed Bootstrap build or the pinned CDN example in [bootstrap-reference.md](references/bootstrap-reference.md) → Quick start without upgrading dependencies.
6. Route a requested verdict, round, or campaign over an already rendering surface to `orkestrel-polish`, and apply this skill inside its Bootstrap fix units.

## Mandate

1. Ground visual hierarchy and character in subject, audience, and job; preserve an existing product signature and spend aesthetic risk only where the brief allows.
2. Reach for Bootstrap components and utilities first, extend only for a genuine gap, and preserve adaptive surfaces per [color-modes.md](references/color-modes.md).

Marketing pages can lead with a thesis-hero; authenticated tools lead with the work while keeping their signature in the frame ([frontend-design.md](references/frontend-design.md) → Where the signature lives in product UI).

## Process

Read [frontend-design.md](references/frontend-design.md) before setting visual direction.

1. **Ground** — state subject, audience, single job, primary action, and constraints using real content (mark fixtures explicitly); begin with a feature rather than a navigation shell.
2. **Plan** — record each region's responsive contract (320/390 px, thresholds, parity, overflow), settle grayscale order first, and define working scales per [bootstrap-reference.md](references/bootstrap-reference.md).
3. **Critique the plan** — reject unclear hierarchy, invented features, and generic styling; do not manufacture novelty inside an established product.
4. **Build** — implement the smallest useful flow with all data states, map shared tokens once, fix conflicting declarations instead of raising specificity, and update the plan when rendering disproves it.
5. **Critique the render** — verify the narrow primary flow first, then check task, hierarchy, grouping, type, contrast, states, and signature; fix the earliest failure first and re-check prior criteria.

Keep exploratory drafts private; deliver the chosen direction, changes, and evidence limits.

**Rendered proof.** Capture declared viewports, themes, states, and an accessibility snapshot; use captures for visual claims, source for mechanisms, and interaction tests for behavior (`.agents/orchestration.md` where present). Name coverage and unverified states; without a render-capable host, report visual checks as open.

**Mechanical proof.** Run applicable instruments in [inspection.md](references/inspection.md) with negative controls, reporting population, reading, control result, and coverage (`.claude/rules/quality.md` where present). A missed control invalidates the run, an unexpected empty population fails, and absent features are marked not applicable with a reason.

## Resolve form controls

Before the markup of each question that a person answers, follow [inputs.md](references/inputs.md) → Resolve each question, which runs the following script:

```bash
node .agents/skills/enterprise-bootstrap/scripts/resolve.ts MATRIX [MATRIX...] [--fact NAME=VALUE ...] [--json]
```

Pass one or more decision matrix files in chain order, repeat `--fact NAME=VALUE` for each known fact, and pass `--json` for single-line structured output (`outcomes`, `defaults`, `absent`), which holds no recipe.

- On exit `0`, use the printed outcome, rationale, and assumed defaults; an outcome of `refused` ends the chain and requires a different flow rather than markup.
- After those lines, write from each section that follows a `recipe: FILE § HEADING` line, and open no heading that such a line names: the script prints the section whole.
- Where a `selection.md` stands beside a chained matrix, take the printed sections from the row that it holds for the printed `task`; otherwise take them from the catalog of the matrix.
- Open each section that an `open: NAME § HEADING` line names, and find in it each part that the `take:` line names.
- On exit `3`, gather each printed absent fact from its closed set and `from` text, then run the script again.
- On exit `1`, stop and report the unmatched subject, the two conflicting rows, or the heading or the task row that the script names as absent; do not guess a control.
- On exit `64`, fix the command usage, malformed matrix, or refused fact value reported on standard error, then run the script again.

## Resolve lists

Before the markup of each set of records, of points, or of the names and values of one record, follow [lists.md](references/lists.md) → Resolve each set. It runs the script of Resolve form controls with that file, and the same flags and exit codes apply.

## Resolve places

Before the markup of each part that takes the reader to a place, such as a `nav`, a row of tabs, a pager, a breadcrumb, or the steps of a process, follow [places.md](references/places.md) → Resolve each set of places. It runs the script of Resolve form controls with that file, and the same flags and exit codes apply.

## Resolve surfaces

Before the markup of each content that opens over the page, folds in it, or asks before an action, follow [overlays.md](references/overlays.md) → Resolve each surface. It runs the script of Resolve form controls with that file, and the same flags and exit codes apply.

## Resolve signals

Before the markup of each part that tells a result, a state, or progress, follow [signals.md](references/signals.md) → Resolve each message. It runs the script of Resolve form controls with that file, and the same flags and exit codes apply.

## Bootstrap operating principles

1. **Mobile first** — unprefixed classes deliver the full narrow task; breakpoint classes expand layout when the container fits ([responsive-layout.md](references/responsive-layout.md)).
2. **Semantic HTML** — use landmarks and ordered headings; choose visual size independently of heading level.
3. **Work down the styling ladder** — components, utilities, extension points, then authorized custom CSS.
4. **Test behavior, not class presence** — check 320 and 390 CSS px, wide views, and used breakpoint edges; drive theme and state changes, enlarged text, and long content.
5. **Take Bootstrap transitions first** — add custom motion only when it serves the task and honor `prefers-reduced-motion` ([bootstrap-reference.md](references/bootstrap-reference.md) → Reduced motion).
6. **Resolve in the shipped cascade** — measure foregrounds, surfaces, and translucent layers in every declared theme and state across Bootstrap, skins, and dependency styles.

### Styling ladder

Reach a rung only when the preceding rung cannot express the requirement. Cite each rung by name, never by position.

1. **Component rung** — keep documented component elements, nesting, modifiers, behavior, and ARIA; omit optional headers or footers that carry no content.
2. **Utility rung** — compose shipped spacing, flex, sizing, text, border, and color utilities from [utilities.md](references/utilities.md); verify extensions exist in the loaded build.
3. **Extension rung** — use component `--bs-{component}-*` variables or the Sass utilities API for recurring system gaps; declare the role once and verify emitted rules.
4. **Authored rung** — developer-authorized custom CSS proposing the unmet gap and smallest rule; take unasked only under [inspection.md](references/inspection.md) → When an authored rule is already earned.

Resolve conflicts at their owning rung; inspect winning `!important` utilities in the shipped cascade and remove conflicting classes rather than escalating specificity.

Place authored rules in the project stylesheet and token layer (or one `<style>` block in `<head>` for a standalone HTML deliverable). Never put a `style` attribute on authored markup or add component-scoped `<style>` blocks, except runtime producers named in [inspection.md](references/inspection.md) → Style escapes. When an authored rule is authorized or earned:

- Name the rule in Bootstrap vocabulary and document the gap.
- Use `var(--bs-…)` for paint and declared scales for type, spacing, radius, and elevation.
- Use logical properties so RTL layouts survive.
- Keep scope minimal inside the project stylesheet with zero utility duplication.

## Contrast bars and pattern rules

Hold these contrast bars across every declared theme and reached state: **≥ 4.5:1** for all information-bearing text (large text, captions, and metadata included), and **≥ 3:1** for meaningful textless marks and state or focus chrome. Quoted stock ratios bound stock Bootstrap alone; the bars are the policy.

Apply [patterns.md](references/patterns.md) for the complete action-rank table, adaptive-versus-fixed surface pairing, 5.3 deprecation cleanup, layout density, data states, forms, accessibility baseline, and production checklist before shipping.
