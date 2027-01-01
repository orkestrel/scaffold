# Selection

- Find the task by its verb or its noun.
- Where several rows serve one task, take the first that does it by `Layer`, in the order of `SKILL.md` § Selection ladder.
- Before you write markup, open the file and the heading that the `Open` cell names, but for a section that a resolve script printed after a `recipe:` line. For a title with no `.md` file, open the `enterprise-bootstrap` reference of that title in its layer table.
- Before the first engine card, read § Read a card. Before the first card of each file, read its `Before a card` section, where it has one.
- For an uppercase word in a name, write a value in its place: `classes.md` § Read a family.

## Read a card

- Copy the fence whole, then replace its ids, names, files, and words.
- Draw each name of the `Symbols` row by `screen.md` § Draw an icon: each is an `id` of `symbols.md`.
- Import each name of the `Create` row from `@orkestrel/veneer/browser`. Where the row names a factory and a plugin, choose between them by `scope.md` § Construct one engine.
- Write each part whose `Written by` cell names `You`. Where the cell also names the engine, write the first value alone. Refuse a write to a part whose cell reads `Engine`.
- Set an option by its `Attribute` on the host. Where that cell reads `none` or the attribute lacks that form, pass the option in the call: `scope.md` § Resolve options.
- Listen to each event that the task needs from the `Event` table: `scope.md` § Listen to events.
- Write a `command` row of the `Member` table on a `button` by `scope.md` § Invoke commands.
- For a thrown `code`, correct what its row of the `Code` table names: `scope.md` § Catch errors.
- Read a table that a card leaves out as empty.
- On a Veneer controller, also read `element` and `destroyed`; on a Bootstrap one, read `element` and `isDisposed()`. Only call `destroy()` on a Veneer controller that you constructed, and `dispose()` on a Bootstrap one: `scope.md` § Tear down. Call no member of a `VeneerHoldInterface`.

## Getting started

Before a row that takes the reader to a place, follow the line of `ways.md` under § Components.

| Task                                          | Take                                                    | Layer     | Open                              |
| --------------------------------------------- | ------------------------------------------------------- | --------- | --------------------------------- |
| Load the look                                 | The sheets `bootstrap` and `styles`                     | class     | `screen.md` § Load and boot       |
| Build the frame of an application             | `offcanvas-lg`, `nav-body`                              | class     | `screen.md` § Build the frame     |
| Run Bootstrap's behaviors                     | `createVeneer`, `createBootstrapPlugins`                | engine    | `scope.md` § Boot a scope         |
| Start an engine on a part that a script adds  | `createVeneer<Name>(host)`                              | engine    | `scope.md` § Construct one engine |
| End an engine before its part leaves the page | `destroy()`                                             | engine    | `scope.md` § Tear down            |
| Set an option                                 | The attribute of a card, the options of a plugin        | engine    | `scope.md` § Resolve options      |
| Act after a part changes                      | An event, such as `shown.bs.tab`                        | engine    | `scope.md` § Listen to events     |
| Hold a part from changing                     | `preventDefault()` on an event, such as `hide.bs.modal` | engine    | `scope.md` § Listen to events     |
| Act on another part from a button             | `commandfor`, `command`                                 | engine    | `scope.md` § Invoke commands      |
| Show the state of a part                      | `active`, `disabled`                                    | bootstrap | `classes.md` § Composables        |
| Return focus after a part closes              | `data-bs-return-focus`                                  | bootstrap | `scope.md` § Bootstrap families   |
| Tab in the order the eye reads                | `reading-flow-visual`                                   | class     | `classes.md` § Utilities          |

## Customize

| Task                                         | Take                                                                        | Layer     | Open                                 |
| -------------------------------------------- | --------------------------------------------------------------------------- | --------- | ------------------------------------ |
| Change a color, a radius, or a space         | A `--bs-*` or `--vn-*` token                                                | class     | `paint.md` § Set a token             |
| Hold a part in one color mode                | `data-bs-theme`                                                             | bootstrap | Color modes § Scope the mode         |
| Let the reader choose light, dark, or system | `createVeneerMode`                                                          | engine    | `engines-platform.md` § VeneerMode   |
| Change the whole palette                     | `data-vn-theme`                                                             | class     | `paint.md` § Pick a pack and a mode  |
| Let the reader choose a theme pack           | `data-vn-theme`                                                             | class     | `patterns.md` § Offer a theme choice |
| Raise the contrast of controls               | `contrast-check`, `contrast-field`, `contrast-outline`, `contrast-disabled` | class     | `paint.md` § Hold the contrast bars  |
| Raise the contrast of inline code            | `contrast-code`                                                             | class     | `paint.md` § Hold the contrast bars  |

## Layout

Before a row that stands a part over the work, follow the line under § Components.

Before a row that shows a set, follow the line of `records.md` under § Components.

| Task                                                   | Take                                                     | Layer     | Open                                        |
| ------------------------------------------------------ | -------------------------------------------------------- | --------- | ------------------------------------------- |
| Change the layout with the screen width                | `col-BREAKPOINT-N`, `d-BREAKPOINT-none`                  | bootstrap | Responsive § Bootstrap's responsive surface |
| Set the width of the page                              | `container`, `container-BREAKPOINT`, `container-fluid`   | bootstrap | Bootstrap deep § Breakpoints & Layout       |
| Fit cards to a pane                                    | `pane`, `row-cols-pane-md-3`, `row-cols-fit`             | class     | `classes.md` § Components                   |
| Lay parts side by side                                 | `row`, `col`, `col-auto`, `col-N`, `order-N`, `offset-N` | bootstrap | Bootstrap deep § Breakpoints & Layout       |
| Set the space between columns                          | `g-N`, `gx-N`, `gy-N`                                    | bootstrap | Bootstrap deep § Breakpoints & Layout       |
| Draw a line in each gap of a grid                      | `gap-rule`                                               | class     | `classes.md` § Components                   |
| Let the reader resize two panes                        | `createVeneerSplitter`                                   | engine    | `engines-content.md` § VeneerSplitter       |
| Let the reader move a toolbar or a panel over the work | `createVeneerFloater`                                    | engine    | `engines-content.md` § VeneerFloater        |

## Content

Before a row that opens a part over the page, follow the line under § Components.

Before a row that shows a set, follow the line of `records.md` under § Components.

| Task                                                | Take                                                          | Layer     | Open                                                                         |
| --------------------------------------------------- | ------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------- |
| Write running text                                  | `h2`, `p`, `ul`, `code`, `del`, `ins`, `address`              | element   | Design craft § Typography that fits the task                                 |
| Size a heading or a lead                            | `h1` to `h6`, `display-N`, `lead`                             | bootstrap | Utilities § Text                                                             |
| Change the size of a text at a breakpoint           | `fs-BREAKPOINT-N`                                             | class     | `classes.md` § Utilities                                                     |
| Tune how text breaks and lines up                   | `text-balance`, `text-pretty`, `hyphens-auto`, `font-tabular` | class     | `classes.md` § Utilities                                                     |
| Keep the line breaks of a text                      | `text-pre-wrap`                                               | class     | `classes.md` § Utilities                                                     |
| Run items in columns                                | `columns-N`, `columns-BREAKPOINT-N`, `break-inside-avoid`     | class     | `classes.md` § Utilities                                                     |
| Number clauses, or mark points as done              | `list-multilevel`, `list-check`                               | class     | `classes.md` § Utilities                                                     |
| Show or edit a whole document                       | `prose`                                                       | class     | `patterns.md` § Show formatted text; `classes.md` § Components               |
| Name a key to press                                 | `keycap`                                                      | class     | `classes.md` § Components                                                    |
| Hide a key hint on a coarse pointer                 | `d-touch-none`                                                | class     | `classes.md` § Utilities                                                     |
| Color the tokens of code, or draw a diff            | `syntax`, `syntax-FAMILY`, `syntax-line`, `syntax-inserted`   | class     | `classes.md` § Components                                                    |
| Let the reader edit code in color                   | `syntax-field`                                                | class     | `classes.md` § Components                                                    |
| Show a picture                                      | `img-fluid`, `img-thumbnail`                                  | bootstrap | Components § Content Components                                              |
| Open a picture large from a set                     | `modal`, `carousel`                                           | bootstrap | Overlays § Modal; `classes.md` § Components; `scope.md` § Bootstrap families |
| Compare two pictures in one frame                   | `image-compare`                                               | class     | `classes.md` § Components                                                    |
| List the points of a text                           | `ul`, `ol`, `list-unstyled`, `list-inline`                    | bootstrap | Lists § Items                                                                |
| Mark points on a map                                | `svg`, a `button` for each point, `list-group`                | bootstrap | Lists § Group                                                                |
| Show the fields of one record                       | `dl`, `dt`, `dd`                                              | bootstrap | Lists § Description                                                          |
| Show rows and columns                               | `table`, `table-sm`, `table-hover`, `table-responsive`        | bootstrap | Lists § Table                                                                |
| Keep a table's head in view                         | `table-sticky`, `table-sticky-start`                          | class     | `classes.md` § Components                                                    |
| Keep the heading of a section in view               | `sticky-raised`                                               | class     | `classes.md` § Components                                                    |
| Sort, filter, select, or page rows                  | `createVeneerTable`                                           | engine    | Lists § Table; `engines-content.md` § VeneerTable                            |
| Let the reader set column widths                    | `createVeneerResizer`                                         | engine    | `engines-content.md` § VeneerResizer                                         |
| Draw a chart                                        | `chart`, `chart-bar`                                          | class     | `classes.md` § Components                                                    |
| Show a log that grows                               | `createVeneerFollow`                                          | engine    | `engines-content.md` § VeneerFollow                                          |
| Show the date of an event                           | `time` with `datetime`                                        | element   | `patterns.md` § Write a time                                                 |
| Show the age of an event                            | `createVeneerTime`                                            | engine    | `engines-content.md` § VeneerTime                                            |
| Show the time of day                                | `createVeneerClock`                                           | engine    | `engines-content.md` § VeneerClock                                           |
| Count down or up                                    | `createVeneerTimer`                                           | engine    | `engines-content.md` § VeneerTimer                                           |
| Play one sound or video                             | `audio` or `video` with `controls`                            | element   | `engines-content.md` § VeneerPlayer                                          |
| Play a track list, or draw the controls of a player | `createVeneerPlayer`                                          | engine    | `engines-content.md` § VeneerPlayer                                          |
| Keep a part over other windows                      | `createVeneerPopout`                                          | engine    | `engines-content.md` § VeneerPopout                                          |
| Give a picture a caption                            | `figure`, `figure-img`, `figure-caption`                      | bootstrap | Components § Content Components                                              |
| Set text of another script                          | `lang`, `writing-mode-vertical-rl`, `text-upright`            | class     | `classes.md` § Utilities                                                     |

## Forms

Before a row that takes a value from a person, resolve the field by `fields.md` § Resolve each field, and take the row that its `task` names.

Before a row that takes the reader to a place, follow the line of `ways.md` under § Components.

| Task                                                            | Take                                                                            | Layer     | Open                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------- |
| Take a line, a number, or a date                                | `form-control`                                                                  | bootstrap | Inputs § Text, § Number, § Time, § Datetime, § Interval, § Period |
| Step a number by two buttons                                    | `appearance-textfield`                                                          | class     | `classes.md` § Utilities                                          |
| Take text over many lines                                       | `field-sizing-content`, `resize-none`                                           | class     | Inputs § Textarea; `classes.md` § Utilities                       |
| Take a value in a table cell                                    | `form-control-flush`                                                            | class     | `classes.md` § Components                                         |
| Take files in one pick                                          | `form-control` with `type="file"`                                               | bootstrap | Inputs § File                                                     |
| Keep and list the files of a form until it is saved             | `createVeneerAttach`                                                            | engine    | `engines-forms.md` § VeneerAttach                                 |
| Take files at once by a drop, or by a type, size, or count rule | `createVeneerIntake`                                                            | engine    | `engines-forms.md` § VeneerIntake                                 |
| Pick one of a few                                               | `form-check`, `btn-check`                                                       | bootstrap | Inputs § Radios, § Segmented                                      |
| Pick any of a few                                               | `form-check`, `btn-check`, with `type="checkbox"`                               | bootstrap | Inputs § Checks, § Segmented, § Multiselect                       |
| Answer yes or no                                                | `form-check`, `form-switch`                                                     | bootstrap | Inputs § Checkbox, § Switch                                       |
| Pick any color                                                  | `form-control-color`                                                            | bootstrap | Inputs § Color                                                    |
| Pick a number in a span                                         | `form-range` with an `output`                                                   | bootstrap | Inputs § Range                                                    |
| Pick a lowest and a highest number in a span                    | `createVeneerInterval` on two `form-range`                                      | engine    | `engines-forms.md` § VeneerInterval                               |
| Stand a slider or a gauge upright                               | `range-vertical`                                                                | class     | `classes.md` § Components                                         |
| Join a unit or a button to a field                              | `input-group`, `input-group-text`                                               | bootstrap | Components § Forms                                                |
| Put the label inside the field                                  | `form-floating`, control before `label`, `placeholder` on `input` or `textarea` | bootstrap | Components § Forms                                                |
| Lay out a form                                                  | `form-label`, `form-text`                                                       | bootstrap | Bootstrap deep § Layout & labels                                  |
| Check the fields of a form that your script saves               | `data-vn-form`, `required`, `minlength`, `pattern`, `type`                      | engine    | `engines-forms.md` § VeneerForm                                   |
| Check the fields of a form that the browser sends               | `required`, `pattern`, `was-validated`, `invalid-feedback`                      | bootstrap | Bootstrap deep § Bootstrap validation mechanics                   |
| Check a field against another field                             | `createVeneerForm`                                                              | engine    | `engines-forms.md` § VeneerForm                                   |
| Take a password at a sign-in                                    | `autocomplete="current-password"`                                               | bootstrap | Inputs § Password                                                 |
| Set a password, or show it                                      | `createVeneerPassword`                                                          | engine    | `engines-forms.md` § VeneerPassword                               |
| Keep unsaved changes safe                                       | `createVeneerForm`                                                              | engine    | `patterns.md` § Save a form                                       |
| Ask a long set of questions                                     | `details`, `btn-check` with `btn-body`                                          | class     | `classes.md` § Elements, § Components                             |
| Take a one-time code                                            | `form-control-code`                                                             | class     | `classes.md` § Components                                         |
| Take or show a star rating                                      | `form-rating`, `rating`                                                         | class     | `classes.md` § Components                                         |
| Pick a color from a set                                         | `form-swatch`                                                                   | class     | `classes.md` § Components                                         |
| Write a note with lists, links, and bold words                  | `createVeneerEditor`                                                            | engine    | `engines-forms.md` § VeneerEditor                                 |
| Split a form into steps                                         | `createVeneerWizard`                                                            | engine    | `engines-forms.md` § VeneerWizard                                 |

## Search and selection

Before a row that takes the reader to a place, follow the line of `ways.md` under § Components.

Before a row that takes a value from a person, follow the line under § Forms.

| Task                                              | Take                                                                   | Layer     | Open                                                                                    |
| ------------------------------------------------- | ---------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------- |
| Suggest values as the reader types                | `createVeneerAutocomplete`                                             | engine    | `engines-lists.md` § VeneerAutocomplete                                                 |
| Set how a suggestion list matches and looks       | `data-vn-filter`, `data-vn-keywords`, `data-vn-empty`                  | engine    | `engines-lists.md` § VeneerListbox                                                      |
| Choose one of a short list                        | `form-select`                                                          | bootstrap | Inputs § Select                                                                         |
| Choose one of a long list                         | `createVeneerCombobox`                                                 | engine    | `engines-lists.md` § VeneerCombobox                                                     |
| Pick many values in one field                     | `createVeneerTagger`                                                   | engine    | `engines-lists.md` § VeneerTagger                                                       |
| Empty a field in one press                        | `command="--clear"` on a text, search, autocomplete, or combobox input | engine    | `scope.md` § Invoke commands; `engines-lists.md` § VeneerAutocomplete, § VeneerCombobox |
| Run a command or go to a record from the keyboard | `createVeneerPalette`                                                  | engine    | `engines-lists.md` § VeneerPalette                                                      |
| Go to a page of the product from the keyboard     | `createVeneerPalette`                                                  | engine    | `patterns.md` § Offer Go to                                                             |
| Search the records of a page                      | `form` with `role="search"`, `input-group`                             | bootstrap | Bootstrap deep § Filter & search bars                                                   |

## Components

Before a row that opens a part over the page, folds one in it, or asks before an action, resolve the surface by `surfaces.md` § Resolve each surface, and take the row that its `task` names.

Before a row that tells a result, a state, or progress, resolve the message by `notices.md` § Resolve each notice, and take the row that its `task` names.

Before a row that shows a set of records, of points, or of the names and values of one record, resolve the set by `records.md` § Resolve each set, and take the row that its `task` names.

Before a row that takes the reader to a place, by tabs, a `nav`, a sidebar, a pager, a breadcrumb, or the steps of a form, resolve the set of places by `ways.md` § Resolve each set of places, and take the row that its `task` names.

| Task                                                     | Take                                                                                      | Layer     | Open                                                              |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------- |
| Keep content in the page, with no overlay                | `section`, `card`, `form-text`                                                            | element   | Overlays § Inline                                                 |
| Fold text under its heading                              | `details`, `summary`                                                                      | element   | `classes.md` § Elements                                           |
| Fold text in panels                                      | `accordion`                                                                               | bootstrap | Lists § Accordion                                                 |
| Fold a block from a button                               | `collapse`                                                                                | bootstrap | Overlays § Collapse; `scope.md` § Bootstrap families              |
| Answer an event in the page                              | `alert alert-KEY`                                                                         | bootstrap | Signals § Alert                                                   |
| Set a note apart in running text                         | `callout callout-KEY`                                                                     | class     | `classes.md` § Components                                         |
| Show who or what a row is about                          | `avatar`, `avatar-group`, `avatar-ring`                                                   | class     | `classes.md` § Components                                         |
| Show a count or a short label                            | `badge`                                                                                   | bootstrap | Signals § Badge                                                   |
| Show a figure with its trend                             | `card`, `font-tabular`, `badge bg-KEY-subtle`                                             | class     | `patterns.md` § Show a figure with its trend                      |
| Show a state as a mark                                   | `status-dot status-dot-KEY`                                                               | class     | `paint.md` § Ink a mark                                           |
| Mark a thing that no role describes                      | `status-dot-purple`, `bg-purple-subtle`                                                   | class     | `paint.md` § Ink a mark                                           |
| Show where a page stands                                 | `breadcrumb`, `breadcrumb-chevron`                                                        | bootstrap | Places § Breadcrumb; `classes.md` § Components                    |
| Go to one place                                          | `a` with `href`, `icon-link`                                                              | element   | Places § Link                                                     |
| Offer an action                                          | `btn btn-primary`, `btn btn-body`                                                         | bootstrap | `screen.md` § Write a button                                      |
| Size a button for a dense row, or for one large action   | `btn-xs`, `btn-xl`                                                                        | class     | `classes.md` § Components                                         |
| Give a small inline control a press target of 24 pixels  | `hit-area`                                                                                | class     | `classes.md` § Utilities                                          |
| Give a control a press target for a finger               | `touch-target`                                                                            | class     | `classes.md` § Utilities                                          |
| Show a button at work or unavailable                     | `aria-busy`, `aria-disabled`                                                              | bootstrap | `patterns.md` § Report a result; `classes.md` § Composables       |
| Guard an action that loses something                     | `toast`, `createVeneerConfirm`, `tab-content level`, `modal`                              | engine    | `patterns.md` § Confirm a destructive action                      |
| Confirm an action by two presses                         | `createVeneerConfirm`                                                                     | engine    | `engines-components.md` § VeneerConfirm                           |
| Join related buttons                                     | `btn-group`, `btn-toolbar`                                                                | bootstrap | Components § Button Group                                         |
| Move through a toolbar by arrow keys                     | `createVeneerRovePlugin`                                                                  | engine    | `engines-components.md` § VeneerRove                              |
| Pick one day                                             | `form-control` with `type="date"`                                                         | bootstrap | Inputs § Date                                                     |
| Pick a range of days, or show a month                    | `createVeneerCalendar`                                                                    | engine    | `engines-components.md` § VeneerCalendar                          |
| Set one record or topic apart                            | `card`, `card-body`, `card-title`                                                         | bootstrap | Components § Card                                                 |
| Step through slides                                      | `carousel`                                                                                | bootstrap | Components § Carousel                                             |
| Scroll a row of cards sideways                           | `scroll-snap-type-x`                                                                      | class     | `classes.md` § Utilities                                          |
| Close a part                                             | `btn-close`, `data-bs-dismiss`                                                            | bootstrap | Components § Close Button; `scope.md` § Bootstrap families        |
| Open a menu of actions                                   | `dropdown`, `dropdown-menu`, `dropdown-item`                                              | bootstrap | Overlays § Dropdown                                               |
| Open a menu by a right press or the Menu key             | `createVeneerMenuPlugin`                                                                  | engine    | `engines-components.md` § VeneerMenu                              |
| Open a menu from a menu                                  | `dropend`                                                                                 | bootstrap | `scope.md` § Bootstrap families                                   |
| List records or links                                    | `list-group`, `list-group-item-action`                                                    | bootstrap | Lists § Group                                                     |
| List rows that are each one button                       | `list-group-rows`                                                                         | class     | `classes.md` § Components                                         |
| Open a list of many rows fast                            | `content-visibility-auto`                                                                 | class     | `classes.md` § Utilities                                          |
| Mark the chosen row or tile                              | `aria-current`, `table-active`, `tile`                                                    | class     | `paint.md` § Paint focus and selection; `classes.md` § Modifiers  |
| Show the steps of a process                              | `steps`                                                                                   | class     | `classes.md` § Components                                         |
| Show a history                                           | `timeline`, `timeline-alternate`, `timeline-horizontal`                                   | class     | `classes.md` § Components                                         |
| Show the days ahead                                      | `list-group`, `svh-lg-50`                                                                 | class     | Lists § Group; `layout.md` § Own one scroll region                |
| Show work across months                                  | `table` with `chart-bar`, `table-sticky-start`                                            | class     | `classes.md` § Components                                         |
| Show bookings by hour                                    | `table-schedule`                                                                          | class     | `classes.md` § Components                                         |
| Reorder items within or across lists                     | `createVeneerDrag`                                                                        | engine    | `engines-components.md` § VeneerDrag                              |
| Show two levels of folders                               | `details` in a `ul`                                                                       | element   | `classes.md` § Elements                                           |
| Show many levels of folders                              | `createVeneerTreePlugin`                                                                  | engine    | `engines-components.md` § VeneerTree                              |
| Show who leads whom                                      | `org-chart`                                                                               | class     | `classes.md` § Components                                         |
| Ask before the page goes on                              | `modal` with `modal-header`, `modal-footer`                                               | bootstrap | Overlays § Modal; `classes.md` § Components                       |
| Head a public site with its links                        | `navbar`, `navbar-expand-BREAKPOINT`, `sticky-top`                                        | bootstrap | Places § Navbar                                                   |
| Switch between views of one thing                        | `nav-tabs`, `nav-pills`, `tab-content`                                                    | bootstrap | Places § Tabs                                                     |
| Hold one height as views switch                          | `tab-content level`                                                                       | class     | `layout.md` § Hold panes at one height                            |
| Fit tabs that have no room                               | `createVeneerOverflowPlugin`                                                              | engine    | `engines-components.md` § VeneerOverflow                          |
| Open a panel at an edge                                  | `offcanvas offcanvas-SIDE`                                                                | bootstrap | Overlays § Offcanvas                                              |
| Stand a panel at the side that a phone shows as a drawer | `offcanvas-BREAKPOINT`, `offcanvas-titled`                                                | class     | `layout.md` § Open a drawer under a breakpoint                    |
| List the pages of one record or of the settings          | `nav nav-pills nav-body flex-lg-column`                                                   | class     | `layout.md` § Turn a column of links into a row                   |
| Fold a sidebar to give the page room                     | `visually-hidden`, `createBootstrapTooltip`                                               | bootstrap | `layout.md` § Fold a sidebar to its icons                         |
| Move through pages of a list                             | `pagination`, `page-item`, `page-link`                                                    | bootstrap | Places § Pagination                                               |
| Hold the place of content that loads                     | `placeholder`, `placeholder-glow`                                                         | bootstrap | Signals § Placeholder                                             |
| Say that a place holds no record                         | `h2 class="h6"`; `data-vn-empty` with `hidden` in `VeneerTable` or a listbox engine alone | bootstrap | Signals § Empty; `patterns.md` § Report a result                  |
| Explain a control in full                                | `createBootstrapPopover`                                                                  | bootstrap | Overlays § Popover; `scope.md` § Bootstrap families               |
| Name an icon button                                      | `aria-label`, `title`                                                                     | element   | `screen.md` § Write a button                                      |
| Show the name of a control under the pointer             | `createBootstrapTooltip`                                                                  | bootstrap | Overlays § Tooltip; `scope.md` § Bootstrap families               |
| Show how far work has come                               | `progress`, `progress-bar`                                                                | bootstrap | Signals § Progress; `classes.md` § Components                     |
| Show how far work has come in a small place              | `progress-ring`, `progress-ring-bar`                                                      | class     | `classes.md` § Components                                         |
| Show how full something is                               | `meter`                                                                                   | element   | Signals § Meter; `classes.md` § Elements                          |
| Mark the part of a page in view                          | `data-bs-spy="scroll"`                                                                    | bootstrap | Places § Scrollspy                                                |
| Show that work runs                                      | `spinner-border`, `spinner-grow`                                                          | bootstrap | Signals § Spinner                                                 |
| Report a result beside its control                       | `role="status"`                                                                           | element   | `patterns.md` § Report a result                                   |
| Report a result in one notice                            | `toast`, `toast-container`                                                                | bootstrap | Signals § Toast; `scope.md` § Bootstrap families                  |
| Report results that have no place beside a control       | `createVeneerToaster`                                                                     | engine    | `engines-components.md` § VeneerToaster                           |
| Show a chat or a thread                                  | `createVeneerFollow`                                                                      | engine    | `engines-content.md` § VeneerFollow                               |
| Gather notices behind a bell                             | `dropdown`, `offcanvas offcanvas-bottom`, `badge`                                         | bootstrap | Overlays § Dropdown, § Offcanvas; `scope.md` § Bootstrap families |
| Tick off tasks                                           | `form-check-input` in a `list-group`                                                      | bootstrap | Lists § Group                                                     |

## Page blocks

Before a row that shows a set, follow the line of `records.md` under § Components.

Before a row that takes a value from a person, follow the line under § Forms.

| Task                                  | Take                                          | Layer     | Open                                       |
| ------------------------------------- | --------------------------------------------- | --------- | ------------------------------------------ |
| Open a page with its promise          | `display-5`, `lead`, `btn btn-primary btn-lg` | bootstrap | Design craft § Hierarchy before decoration |
| Lay out the sections of a public page | `container`, `py-5`, `row row-cols-md-3 g-4`  | bootstrap | Design craft § Space, grouping, and width  |
| Lay out unequal panels in one block   | `bento`, `bento-tall`, `bento-wide`           | class     | `classes.md` § Components                  |
| Quote a customer                      | `figure`, `blockquote`, `blockquote-footer`   | bootstrap | Components § Content Components            |
| Compare plans or like cards           | `card-subgrid`, `list-group-subgrid`          | class     | `classes.md` § Components                  |
| Take an order                         | `list-group` beside a `card`, `sticky-lg-top` | bootstrap | Lists § Group                              |
| Take an email address                 | `form-control` with `type="email"`            | bootstrap | Bootstrap deep § Layout & labels           |
| Say that a page opens later           | `createVeneerTime`                            | engine    | `engines-content.md` § VeneerTime          |
| Say that a page failed                | `h1`, `btn btn-primary`, `command="--copy"`   | engine    | `patterns.md` § Write copy                 |

## Helpers

| Task                                                      | Take                                                                             | Layer     | Open                                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------ |
| Fill a block with a role color                            | `text-bg-KEY`                                                                    | bootstrap | Color modes § Fixed and adaptive classes                                 |
| Color a link by role                                      | `link-KEY`, `link-body-emphasis`                                                 | bootstrap | Utilities § Link                                                         |
| Mark a link that opens a tab, or that the reader followed | `link-external`, `link-visited`                                                  | class     | `classes.md` § Utilities                                                 |
| Set the width of the focus ring                           | `--bs-focus-ring-width`                                                          | class     | `paint.md` § Paint focus and selection                                   |
| Set a glyph beside a link                                 | `icon-link`, `icon-link-hover`                                                   | bootstrap | Utilities § Helpers                                                      |
| Pin a bar to an edge                                      | `fixed-top`, `fixed-bottom`, `sticky-BREAKPOINT-top`, `sticky-BREAKPOINT-bottom` | bootstrap | `layout.md` § Place a bar at an edge                                     |
| Keep content clear of a fixed banner                      | `createVeneerSticky`, `sticky-offset`, `sticky-target`                           | engine    | `engines-platform.md` § VeneerSticky; `layout.md` § Clear a fixed banner |
| Hold a frame to a shape                                   | `ratio ratio-16x9`                                                               | bootstrap | Utilities § Helpers                                                      |
| Stack parts with even space                               | `vstack`, `hstack`, `gap-N`                                                      | bootstrap | Utilities § Helpers                                                      |
| Make a whole card one link                                | `stretched-link`                                                                 | bootstrap | Utilities § Helpers                                                      |
| Cut text to one line                                      | `text-truncate`                                                                  | bootstrap | Utilities § Text                                                         |
| Cut text in a flex row, or to a few lines                 | `min-w-0`, `max-lh-N`                                                            | class     | `classes.md` § Utilities                                                 |
| Part items in a row with a rule                           | `vr`                                                                             | bootstrap | Utilities § Helpers                                                      |
| Give words to a screen reader alone                       | `visually-hidden`, `visually-hidden-focusable`                                   | bootstrap | Utilities § Helpers                                                      |

## Utilities

| Task                                                  | Take                                                                  | Layer     | Open                                      |
| ----------------------------------------------------- | --------------------------------------------------------------------- | --------- | ----------------------------------------- |
| Set a surface apart                                   | `bg-body`, `bg-body-tertiary`, `bg-KEY-subtle`                        | bootstrap | Utilities § Background                    |
| Edge or round a part                                  | `border`, `border-SIDE`, `rounded-N`                                  | bootstrap | Utilities § Borders                       |
| Color words                                           | `text-body-secondary`, `text-KEY-emphasis`                            | bootstrap | Utilities § Colors (Text)                 |
| Show a part at some widths                            | `d-none`, `d-BREAKPOINT-block`, `d-print-none`                        | bootstrap | Utilities § Display                       |
| Line up parts on one axis                             | `d-flex align-items-center gap-N`, `ms-auto`                          | bootstrap | Utilities § Flexbox                       |
| Run text around a picture                             | `float-start`, `float-end`, `clearfix`                                | bootstrap | Utilities § Float                         |
| Select a value in one press                           | `user-select-all`                                                     | bootstrap | Utilities § Interactions                  |
| Set the line under a link                             | `link-underline-opacity-N`, `link-offset-N`                           | bootstrap | Utilities § Link                          |
| Fit a picture to its frame                            | `object-fit-cover`, `object-fit-contain`                              | bootstrap | Utilities § Object Fit                    |
| Fade a part                                           | `opacity-N`                                                           | bootstrap | Utilities § Opacity                       |
| Scroll inside a part                                  | `overflow-auto` with `tabindex="0"`                                   | bootstrap | Utilities § Overflow                      |
| Place a part on the edge of another                   | `position-absolute top-0 start-100 translate-middle`                  | bootstrap | Utilities § Position                      |
| Lift a part over the page                             | `bg-body`, `shadow-lg`                                                | class     | `paint.md` § Paint a floating surface     |
| Set a width or a height by its parent                 | `w-N`, `h-N`, `mw-100`                                                | bootstrap | Utilities § Sizing                        |
| Hold a window at one height                           | `svh-lg-75`, `max-svh-lg-50`                                          | class     | `layout.md` § Hold a window at one height |
| Cap a region at the window's height less a set length | `max-svh-offset`                                                      | class     | `classes.md` § Utilities                  |
| Hold text to a readable length                        | `mw-measure`                                                          | class     | `classes.md` § Utilities                  |
| Set the space between headings, cards, and fields     | `mb-3`, `mb-4`, `row g-3`                                             | bootstrap | `screen.md` § Set the space               |
| Set space in and around a part                        | `p-N`, `m-N`, `mb-N`                                                  | bootstrap | Utilities § Spacing                       |
| Align, weigh, or wrap words                           | `text-end`, `text-center`, `fw-semibold`, `text-nowrap`, `text-break` | bootstrap | Utilities § Text                          |
| Line up inline parts and cells                        | `align-middle`, `align-top`, `align-baseline`                         | bootstrap | Utilities § Vertical Align                |
| Hide a part and keep its place                        | `invisible`, `visible`                                                | bootstrap | Utilities § Visibility                    |
| Put a part over or under its neighbor                 | `z-N`, `z-n1`                                                         | bootstrap | Utilities § Z-index                       |

## Platform

| Task                           | Take                                                     | Layer     | Open                                     |
| ------------------------------ | -------------------------------------------------------- | --------- | ---------------------------------------- |
| Copy a value                   | `createVeneerCopierPlugin`, `command="--copy"`           | engine    | `engines-platform.md` § VeneerCopier     |
| Fill the screen with one part  | `createVeneerFullscreenPlugin`, `command="--fullscreen"` | engine    | `engines-platform.md` § VeneerFullscreen |
| Print a page                   | `d-print-none`, `d-print-block`                          | bootstrap | Bootstrap deep § Print                   |
| Print a sheet with page breaks | `paper`, `paper-links`, `break-before-page`              | class     | `classes.md` § Components, § Utilities   |
| Keep the screen on             | `createVeneerWakePlugin`, `command="--wake"`             | engine    | `engines-platform.md` § VeneerWake       |

## Screens

Before a row that shows a set, follow the line of `records.md` under § Components.

| Task                                             | Take                                                               | Layer  | Open                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------- |
| Move cards through stages                        | `createVeneerDrag`, `modal`                                        | engine | `patterns.md` § Compose a screen; `engines-components.md` § VeneerDrag |
| Change preferences                               | `createVeneerForm`, `card-footer`                                  | engine | `patterns.md` § Compose a screen                                       |
| Work through records                             | `createVeneerTable`, `createVeneerResizer`                         | engine | `patterns.md` § Compose a screen                                       |
| Edit rows in place                               | `createVeneerTable`, `form-control-flush`                          | engine | `patterns.md` § Edit rows in place                                     |
| Browse files beside a preview                    | `createVeneerSplitter`, `createVeneerAttach`                       | engine | `patterns.md` § Compose a screen                                       |
| Write and keep documents                         | `createVeneerForm`, `modal`                                        | engine | `patterns.md` § Compose a screen                                       |
| Show the figures and the work of a day           | `offcanvas-lg`, `createVeneerTable`, `timeline`                    | engine | `patterns.md` § Compose a screen                                       |
| Assign a queue to slots on a live board          | `createVeneerTimer`, `createVeneerWake`, `createVeneerToaster`     | engine | `patterns.md` § Run a live board                                       |
| Create a record in steps and hand out a receipt  | `createVeneerWizard`, `createVeneerForm`, `createVeneerCalendar`   | engine | `patterns.md` § Create a record in steps                               |
| Show a list, a reader, and folders in one window | `flex-lg-nowrap svh-lg-75`, `offcanvas-lg`                         | class  | `layout.md` § Hold a window at one height                              |
| Open a record beside its list                    | `createVeneerTable`, `offcanvas offcanvas-end`, `createVeneerForm` | engine | `patterns.md` § Compose a screen                                       |
| Present a product                                | `navbar`, `card-subgrid`, `accordion`                              | class  | `patterns.md` § Compose a screen                                       |
| Sign in or register                              | `nav-tabs`, `tab-content level`, `createVeneerForm`                | engine | `patterns.md` § Compose a screen                                       |
| Read a long article                              | `mw-measure`, `createBootstrapScrollspy`, `command="--copy"`       | engine | `patterns.md` § Compose a screen                                       |
