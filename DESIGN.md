# guitar-planner — Design System

This file is the authoritative reference for UI decisions. Read it before generating any Angular component, template, or style. It defines the visual language, component conventions, and layout patterns for every view in the application.

---

## Stack

- **Component library**: PrimeNG (latest compatible with Angular 22)
- **Styling**: PrimeNG design tokens + scoped component CSS. No global utility classes. No Tailwind.
- **Icons**: PrimeIcons (bundled with PrimeNG)
- **Charts**: PrimeNG Charts (Chart.js wrapper) — used only in Statistics view
- **i18n**: NGX Translate — every visible string goes through the translate pipe. No hardcoded text in templates.

---

## Theming

### Mode

**Dark only.** No light mode toggle. The `p-dark` class is applied permanently to `<html>` at startup — no `ThemeService` toggle needed. See ADR-0025.

### PrimeNG preset

Use the **Aura** preset as the base. Customise only the tokens listed below — do not override component styles directly.

```ts
// app.config.ts
providePrimeNG({
  theme: {
    preset: Aura,
    options: { darkModeSelector: '.p-dark', cssLayer: false },
  },
})
```

### Color tokens

Define these in `frontend/src/styles.css` as CSS custom properties on `:root.p-dark` (only dark values — no light variants):

| Token                    | Value     | Usage                                 |
| ------------------------ | --------- | ------------------------------------- |
| `--surface-ground`       | `#0A0C10` | Page background                       |
| `--surface-card`         | `#12151C` | Cards, panels, sidebar                |
| `--surface-border`       | `#1E2530` | Borders, dividers                     |
| `--surface-hover`        | `#181D28` | Row hover, menu items                 |
| `--text-color`           | `#F1F5F9` | Body text                             |
| `--text-color-secondary` | `#94A3B8` | Labels, metadata                      |
| `--primary-color`        | `#22D3EE` | Primary actions, links, active states |
| `--primary-color-text`   | `#0A0C10` | Text on primary backgrounds           |
| `--success-color`        | `#4ADE80` | Completed, criterion met              |
| `--warning-color`        | `#FBBF24` | Staleness warnings, partial           |
| `--danger-color`         | `#F87171` | Errors, destructive actions           |
| `--info-color`           | `#60A5FA` | Informational badges                  |

**Rule**: use tokens everywhere. Never use raw hex values in component styles.

---

## Typography

Font stack: `'Montserrat', system-ui, -apple-system, sans-serif`. Load Montserrat from Google Fonts or self-hosted in `assets/fonts/`. Latin subset (~30KB). See ADR-0025.

| Scale         | Size | Weight | Usage                            |
| ------------- | ---- | ------ | -------------------------------- |
| `--text-xs`   | 11px | 400    | Metadata, timestamps             |
| `--text-sm`   | 13px | 400    | Secondary labels, table cells    |
| `--text-base` | 15px | 400    | Body text, list items            |
| `--text-lg`   | 17px | 500    | Section titles, card headings    |
| `--text-xl`   | 20px | 600    | Page headings                    |
| `--text-2xl`  | 24px | 700    | Dashboard metrics, timer display |

Line height: `1.5` for body text, `1.2` for headings.

---

## Spacing

Base unit: `4px`. Use multiples: `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64px`.

PrimeNG spacing scale maps to these values via tokens — use `p-2`, `p-4`, `gap-4` etc. from PrimeNG's spacing utilities consistently.

- Card padding: `24px`
- Section gap: `24px`
- Form field gap: `16px`
- Inline element gap: `8px`

---

## Responsive strategy

The app is used in two distinct contexts:

| Context                | Device                      | Primary views                                |
| ---------------------- | --------------------------- | -------------------------------------------- |
| **Practice execution** | Mobile (standing/playing)   | Execution screen, Dashboard, History         |
| **Library management** | Desktop (sitting, planning) | Exercises, Categories, Templates, Statistics |

**Breakpoints:**

| Name | Min width | Layout                                       |
| ---- | --------- | -------------------------------------------- |
| `sm` | 0px       | Single column, bottom navigation             |
| `md` | 768px     | Two-column possible, side navigation appears |
| `lg` | 1024px    | Full sidebar, multi-column layouts           |

All views must be usable on mobile. Management views (exercise library, templates) may be simpler on mobile but must remain functional.

---

## Navigation

### Top bar (`p-menubar`, all breakpoints)

Sticky top bar implemented as `p-menubar` with `styleClass="app-menubar"`. Styles live in `styles.css` under `/* ── APP MENUBAR ── */`.

| Element             | Spec                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Background          | `var(--surface-card)` + `border-bottom: 1px solid var(--surface-border)`                          |
| Height              | `56px` (`--topnav-height`)                                                                        |
| Brand               | `routerLink="/dashboard"`, text `{{ 'app.title'                                                   | translate }}`, `color: var(--primary-color)`, 22px, weight 700, no emoji |
| Nav items (default) | `color: var(--text-color-secondary)`, 14px, weight 500                                            |
| Active item         | `styleClass="nav-active"` on the `MenuItem` → `border-bottom: 2px solid #fff`, `font-weight: 600` |
| Hover               | `color: var(--primary-color)`, background transparent                                             |
| Dropdown chevrons   | Hidden via CSS (`display: none`)                                                                  |
| Right side          | Empty                                                                                             |

**Active state**: `buildMenu()` compares `router.url` with each item's route and sets `styleClass: 'nav-active'` when it matches. Rebuilds on `NavigationEnd` events.

**Mobile**: `p-menubar` collapses to a hamburger button below ~960px. Submenu panel uses `var(--surface-card)` background.

### Active practice indicator

When a practice is `in_progress` or `paused`, show a persistent banner/chip just below the top of the content area (not in the nav) with "Practice in progress — Resume" and a link to the execution screen. Visible on all views until the practice ends.

---

## Component conventions

### Which PrimeNG component for what

| Use case                                       | PrimeNG component                                                                                                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exercise / practice lists                      | Custom bordered card-rows (`.exercise-card`/`.pattern-card` style) — no header row, inline metadata, icon-only actions. Not literal `p-table`/`p-dataview`. |
| Category list                                  | Custom expandable cards (see Categories page pattern below)                                                                                                 |
| Template block editor                          | `p-orderlist` or custom drag-and-drop                                                                                                                       |
| Single-line text inputs                        | `p-inputtext` (`pInputText` directive on `<input>`)                                                                                                         |
| Number inputs (generic)                        | `p-inputnumber`                                                                                                                                             |
| BPM inputs (target, current, actual)           | `p-inputnumber` with `[showButtons]="true"` `buttonLayout="stacked"` `[step]="5"` `[min]="20"` `suffix=" bpm"`                                              |
| Dropdowns / selects                            | `p-select`                                                                                                                                                  |
| Rich text fields (description, notes, content) | `p-editor` (Quill) — never `p-textarea`                                                                                                                     |
| Boolean toggles                                | `p-toggleswitch`                                                                                                                                            |
| Multi-value checkboxes                         | `p-checkbox`                                                                                                                                                |
| Rating (1–5)                                   | `p-rating`                                                                                                                                                  |
| Confirmation dialogs                           | `p-confirmdialog` (singleton)                                                                                                                               |
| Notifications / toasts                         | `p-toast` (singleton, top-right on desktop, top on mobile)                                                                                                  |
| Modals                                         | `p-dialog` (`modal: true`, `draggable: false`)                                                                                                              |
| Side panels (filters, details)                 | `p-drawer`                                                                                                                                                  |
| Progress bars                                  | `p-progressbar`                                                                                                                                             |
| Badges / state chips                           | `p-tag`                                                                                                                                                     |
| Statistics charts                              | `p-chart` (Chart.js: bar, line, doughnut)                                                                                                                   |
| Menus / dropdowns                              | `p-menu`, `p-popover`                                                                                                                                       |
| Tabs                                           | `p-tabs`                                                                                                                                                    |
| Accordion                                      | `p-accordion`                                                                                                                                               |
| Steppers (onboarding, import)                  | `p-stepper`                                                                                                                                                 |
| Timer display                                  | Custom component using `signal()`-driven countdown                                                                                                          |
| Mastery score bar                              | `p-progressbar` with color-coded value                                                                                                                      |

### Button hierarchy

Every action has exactly one visual level. Never use two primary buttons side by side.

| Level     | Style                              | Use for                                |
| --------- | ---------------------------------- | -------------------------------------- |
| Primary   | `p-button` (filled)                | The one main action per screen         |
| Secondary | `p-button severity="secondary"`    | Alternative actions                    |
| Danger    | `p-button severity="danger"`       | Destructive actions (archive, discard) |
| Ghost     | `p-button text`                    | Inline actions, table row actions      |
| Icon only | `p-button icon="..." rounded text` | Compact actions in lists               |

Icon-only buttons always pair `ariaLabel` (accessibility) with a visible `pTooltip` (sighted users) — `ariaLabel` alone leaves no on-screen hint of what the icon does.

### Rich text fields

Use `p-editor` (PrimeNG's Quill wrapper) for any multi-line content field — description, notes, content, objectives. Never use `<textarea>` for these.

**Toolbar completo** (usar este template en todo `p-editor`):

```html
<ng-template #header>
  <span class="ql-formats">
    <select class="ql-header">
      <option value="1"></option>
      <option value="2"></option>
      <option value="3"></option>
      <option selected></option>
    </select>
  </span>
  <span class="ql-formats">
    <button type="button" class="ql-bold"></button>
    <button type="button" class="ql-italic"></button>
    <button type="button" class="ql-underline"></button>
    <button type="button" class="ql-strike"></button>
  </span>
  <span class="ql-formats">
    <button type="button" class="ql-list" value="ordered"></button>
    <button type="button" class="ql-list" value="bullet"></button>
    <button type="button" class="ql-indent" value="-1"></button>
    <button type="button" class="ql-indent" value="+1"></button>
  </span>
  <span class="ql-formats">
    <button type="button" class="ql-blockquote"></button>
    <button type="button" class="ql-code-block"></button>
  </span>
  <span class="ql-formats">
    <select class="ql-align"></select>
  </span>
  <span class="ql-formats">
    <select class="ql-color"></select>
    <select class="ql-background"></select>
  </span>
  <span class="ql-formats">
    <button type="button" class="ql-link"></button>
    <button type="button" class="ql-image"></button>
  </span>
  <span class="ql-formats">
    <button type="button" class="ql-clean"></button>
  </span>
</ng-template>
```

El atributo `type="button"` en cada botón de la barra es obligatorio — previene el envío accidental del formulario.

**Saving**: Quill outputs `<p><br></p>` when the editor is cleared. Always pass the value through a helper before saving:

```ts
private editorValue(html: string): string | null {
  if (!html || html === '<p><br></p>') return null
  return html
}
```

**Displaying stored HTML**: Render via `[innerHTML]` with the `.rich-text` CSS class:

```html
<span class="rich-text" [innerHTML]="item.description"></span>
```

The `.rich-text` class (defined in `styles.css`) normalises paragraph spacing, list indentation, bold, and italic so stored HTML looks consistent across all views.

**Bundle note**: Quill is lazy-loaded automatically by Angular's bundler (~204 KB separate chunk). It does not affect initial bundle size.

### Exercise type selection dialog

When the user creates a new exercise, show a `p-dialog` with a 2-column grid of type cards before navigating to the form. This dialog is a standalone component (`app-exercise-type-select-dialog`) with `@Input() visible` + `@Output() visibleChange` (banana-in-a-box compatible) and `@Output() typeSelected`.

Each card shows:

- A PrimeIcon representative of the type (`pi-pencil`, `pi-wave-pulse`, `pi-arrows-h`, `pi-list`, `pi-sort-alt`, `pi-book`)
- The type name (`exercise.type_*`)
- A one-line description (`exercise.type_desc_*`)

On click the card emits the type string, the parent navigates to `/exercises/new/:type`, and the dialog closes. The parent wires it as:

```html
<app-exercise-type-select-dialog
  [(visible)]="showTypeDialog"
  (typeSelected)="router.navigate(['/exercises', 'new', $event])"
/>
```

The dialog is non-draggable, modal, `width: 560px; max-width: 95vw`. Type grid: `1fr 1fr` on desktop, single column below 480px. See `specs/ui/exercise-type-select-dialog.spec.md` for the complete spec.

### CRUD edit pattern

All management tables (exercises, variations, categories, templates, tips) expose an **Edit** action per row. The pattern is:

1. Parent page holds `*BeingEdited = signal<Entity | null>(null)`.
2. Clicking **Edit** in the list calls `onEdit(entity)` on the page, which sets the signal and clears the create form.
3. The form component receives `@Input() *ToEdit: Entity | null = null`; when set, it pre-fills all fields in `ngOnInit()` and shows an "Edit …" title instead of "New …".
4. The form emits a single `saved` output regardless of mode. The parent decides `create()` vs `update()` based on which signal is set.
5. Cancel clears the signal via `cancelForm()`, restoring the default list view.

Never use two separate form components or two separate outputs (`created` / `updated`) for the same entity — a single `saved` output keeps the parent template simple.

### State badges (`p-tag`)

| State                  | Severity    | Label key                            |
| ---------------------- | ----------- | ------------------------------------ |
| `pending`              | `secondary` | `practice.state.pending`             |
| `in_progress`          | `info`      | `practice.state.in_progress`         |
| `paused`               | `warn`      | `practice.state.paused`              |
| `completed`            | `success`   | `practice.state.completed`           |
| `partially_completed`  | `warn`      | `practice.state.partially_completed` |
| Outdated (14+ days)    | `danger`    | `practice.outdated`                  |
| `proposed` (variation) | `secondary` | `variation.state.proposed`           |
| `accepted`             | `success`   | `variation.state.accepted`           |
| `rejected`             | `danger`    | `variation.state.rejected`           |

---

## Page / view patterns

### Dashboard

Layout: single column on mobile, two-column grid on desktop (main content left, sidebar right).

Component order (top to bottom):

1. **Active practice banner** — only when a practice is active. Full-width, `--primary-color` left border, resume button.
2. **Weekly goal card** — `p-progressbar` + completed/partial counts. Partial shown in `--warning-color`.
3. **Practice stack** — list of pending practices as cards. Staleness badge on those > 14 days old.
4. **Quick generate** — single `p-button` (primary) "Generate optimal practice". Disabled with tooltip if no default template set.
5. **Tip card** — minimal card with tip text and associated category badge.

### Filter panel (global convention)

All two-column pages (exercise library, strumming patterns, categories) use the same **no-background** left panel style:

| Property          | Value                                                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Width             | ~240px, fixed                                                                                                                                                                                                                   |
| Background        | **Transparent** — same as page background (`var(--surface-ground)`)                                                                                                                                                             |
| Border            | None on desktop — the panel blends fully into the page background, no visual divider against the main area. On mobile (stacked layout), a `border-bottom: 1px solid var(--surface-border)` separates it from the content below. |
| Padding           | `24px 20px`                                                                                                                                                                                                                     |
| Section labels    | Uppercase, 11px, `var(--text-color-secondary)`, `letter-spacing: 0.08em`                                                                                                                                                        |
| Filter items      | Plain text, no background pill; active item: `color: var(--primary-color)`, weight 600                                                                                                                                          |
| "Limpiar filtros" | Link style, `var(--text-color-secondary)`, top of panel                                                                                                                                                                         |
| Sticky            | `position: sticky; top: var(--topnav-height, 56px); height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto`                                                                                                         |

The panel blends into the page background with no card, no shadow, and — on desktop — no border at all; spacing alone separates it from the main content.

**Every section is collapsible**, via the shared `app-filter-section` component (`frontend/src/app/infrastructure/shared/filter-section.component.ts`) — see ADR-0058. Each filter section wraps its content in one:

```html
<app-filter-section
  storageNamespace="library.chords"
  sectionKey="root"
  labelKey="library.chord.filter.root"
  [summary]="selectedRoots().size || null"
>
  <!-- the section's own filter controls: chip group, tree, buckets... -->
</app-filter-section>
```

- `storageNamespace` — page-scoped prefix (e.g. `"library.chords"`, `"exercises"`, `"templates"`); `sectionKey` — the section's identifier within that page (e.g. `"root"`, `"difficulty"`). Together they form the `localStorage` key the component persists its own collapsed/expanded state under — fully self-contained, no parent-owned collapsed-sections signal.
- `summary` — a count (`selectedRoots().size`) or a name (a selected category's name), shown as `"Label (summary)"` when collapsed — the label renders via `| translate`, the `(summary)` part is plain parenthesized text (locale-agnostic punctuation, nothing to translate). `null`/`undefined`/`0` → no summary, just the bare label.
- Collapse/expand is per-section, per-page; it does not sync across pages, and every section starts expanded until the user collapses it once.
- The filter _controls_ projected inside stay page-specific — `app-filter-section` only owns the collapse chrome, not the filter's own values/logic. The one exception is `DifficultyFilterComponent`, already shared because the difficulty filter is genuinely identical everywhere.
- `exercise-picker-dialog`'s filter panel is the one exception to this convention — it uses a single whole-panel show/hide toggle instead, suited to its dialog/mobile-drawer context.

---

### Exercise library

Two-column layout: fixed left panel (see Filter panel above) + main table area.

**Left panel** (~240px, no background — see Filter panel convention):

- "Limpiar filtros" link at top — resets all filters
- Category filter (tree or grouped list) — **inclusive**: selecting a parent includes all its descendants
- Difficulty filter: multi-select or range (1–5)
- Exercise type filter: multi-select checkboxes
- Priority filter: multi-select or range
- `p-toggleswitch` for "Mostrar archivados" and "Solo favoritos"

All filters are additive (AND logic).

**Main area** — `p-table` with columns: name (sortable), categories (`p-tag` badges), difficulty (stars, sortable), priority, mastery bar, actions.
Mobile: `p-dataview` in list mode — one exercise per row, swipeable actions.

Mastery bar: `p-progressbar` — color based on score: `< 0.4` danger, `0.4–0.7` warning, `> 0.7` success. "No data" shown as `--text-color-secondary` placeholder.

See `specs/ui/exercises-page.spec.md` for the zero-ambiguity implementation spec.

### Templates library

Flat list (no hierarchy), so — unlike Categories — uses `p-table` on desktop for its real `<th>` header row and sortable Name column (a genuine gap: no other list page has sorting). **The table's body rows are restyled to match the app's actual row convention** — bordered, rounded, gapped rows (same visual language as `.exercise-card`/`.pattern-card`), not PrimeNG's default striped/edge-to-edge look. See "Row styling" below. Left **Filter panel** (~240px, matching the Exercises/Chords convention): duration buckets (`< 30 min` / `30-60 min` / `> 60 min`), block-count buckets (`1-3` / `4-6` / `7+`), and the "Mostrar archivadas" toggle, plus a "Limpiar filtros" link. Bucket chips within a dimension combine with OR; across dimensions (duration vs blocks) with AND — same convention as Exercises' filter chips.

**View toggle**: a single icon button (`pi-th-large` for grid / `pi-list` for table, same convention as the Chord library's view toggle) sits left of "+ Nueva plantilla", desktop only. Switches the desktop main area between the `p-table` and a CSS-grid of the same card component used on mobile (`repeat(auto-fill, minmax(280px, 1fr))`) — no separate bespoke grid-card design.

**Desktop, table mode** — `p-table` with columns: name (sortable), duration, block count, state (`p-tag`: active/archived), actions (icon buttons with both `ariaLabel` and a visible `pTooltip`, per the Icon-only row under Button hierarchy above).

**Row styling**: `p-table`'s header keeps its default look (sortable column, sort icon); body rows are overridden via `::ng-deep` to render as individually bordered, rounded rows with a gap between them (`border-collapse: separate; border-spacing: 0 8px` on the table, border + border-radius on first/last `<td>` per row) instead of the default striped, edge-to-edge table body — this is what keeps a `p-table`-based list visually consistent with the rest of the app's card-row lists. **Piercing note**: `:deep(...)` (Vue-style function syntax) does not work in this Angular version — it's silently accepted but never matches, with no compiler error. Use `::ng-deep` for any style that needs to reach into a child component's internal markup (e.g. PrimeNG's own DOM).

**Desktop, grid mode** — same card component as mobile, laid out in a responsive grid instead of a single-column stack.

**Mobile** (< 768px) — always the single-column card list (same content, one card per template), the view toggle is hidden. The block list inside each card is collapsed behind a "N bloques" expand toggle rather than always rendering every block as a tag — keeps card height bounded regardless of how many blocks a template has.

The desktop/mobile split is pure CSS (`@media (min-width: 768px)`) toggling which top-level component renders — both mount unconditionally, no `BreakpointObserver`. Reuse this pattern for any other flat-list page that needs the same split.

Search bar is full-width, directly below the header (not capped to a narrow `max-width`) — matches Exercises' search bar.

See `specs/ui/templates-page.spec.md` for the zero-ambiguity implementation spec.

### Practice execution

**This view has special rules.** It is the most important screen in the app — the user is playing guitar while looking at it.

- Large, readable text. Minimum `--text-xl` for exercise name.
- Minimal chrome. No sidebar, no bottom nav while executing — full screen.
- Touch targets ≥ 44px on all interactive elements.
- Timer displayed prominently at the top: `--text-2xl`, monospace digits.
- Current exercise card: name (from Functional Snapshot), variation (if any), duration, success criterion.
- Action row: performed / skip buttons — large, full-width on mobile.
- Rating: `p-rating` — large stars, only shown after marking as "performed".
- Rest countdown: full-width overlay card with countdown and "Skip rest" button.
- Maximized Execution Mode: a floating corner toggle (top-right) hides the session bar, exercise header/instructions, and session-progress panel, keeping only the exercise's own content and the action footer. An interactive Success Criterion (repetitions/consecutive repetitions counter) and a running exercise countdown survive as small floating widgets, bottom-right — everything else non-actionable during the exercise (free text, bpm_target, checklist) is hidden along with the rest of the chrome. Escape also exits. Per-exercise only, not persisted — see `specs/ui/execution-maximized-mode.spec.md`.

### Statistics

Sections rendered as `p-accordion` panels on mobile, always-expanded cards on desktop. Use `p-chart` for:

- Consistency: bar chart (practices per week)
- Performance: line chart (avg rating over time)
- By category: doughnut chart (distribution)

Drill-down into subcategories via breadcrumb + category selector.

### Strumming patterns library

Two-column layout: fixed left panel (filters) + main table area.

**Page header**: title + subtitle + "Nuevo patrón" primary button top-right.

**Left panel** (~240px, no background — see Filter panel convention):

- "Limpiar filtros" link at top
- Time signature filter: button group or checkboxes (4/4 / 3/4 / 2/4 / 6/8)
- Subdivision filter: button group (Corcheas / Semicorcheas)
- Bars filter: multi-select or range (1–8)
- All filters additive (AND logic)

**Search bar** above the table — filters by name in real time.

**Main area** — `p-table` with columns: Name (sortable), Time signature, Subdivision, Bars, Actions.

**Row actions**: View detail · Edit · Duplicate · Delete (`p-confirmdialog`). Duplicate creates a copy named "Copia de [nombre]" and opens the edit form.

See `specs/ui/library-strumming-patterns-page.spec.md` for the zero-ambiguity implementation spec.

---

### Categories page

Two-column layout: fixed left panel (filter) + main card area.

**Page header**: title `h1` + subtitle line + "Nueva categoría" primary button top-right.

**Left panel** (~200px, no background — see Filter panel convention):

- Heading "Filtrar por tipo"
- Filter buttons: All / Exercise / Tip / Shared — one active at a time, highlighted with `var(--primary-color)` border
- Selecting a type hides categories of other types in the main area

**Main area** — root categories as cards:

- Card content: name (text-lg, weight 600) + type badge (`p-tag`) + exercise count (text-sm, `--text-color-secondary`) + actions (Edit ghost button, Archive danger ghost button)
- Hierarchy: expandable — root cards have a chevron (`pi-chevron-right` / `pi-chevron-down`). Clicking expands inline to show child cards with left indentation (`24px` per level). Nesting is recursive; 3+ levels add further indentation.
- Search/filter text input above the card list — filters both root and child cards; parents with a matching child auto-expand.

**Empty state**: category icon + "No hay categorías" + CTA "Crear primera categoría".

See `specs/ui/categories-page.spec.md` for the zero-ambiguity implementation spec.

### Chord library

Two-column layout: fixed left panel (filters) + main content area with dual-mode list (table ↔ grid).

**Page header**: title + subtitle + "Nuevo acorde" primary button top-right + **mode toggle icon** (table/grid switch) aligned left of the new button.

**Left panel** (~240px, no background — see Filter panel convention):

- "Limpiar filtros" link at top
- Root filter: button grid of 12 chromatic roots (C · C#/Db · D · D#/Eb · E · F · F#/Gb · G · G#/Ab · A · A#/Bb · B), multi-select
- Quality filter: grouped checkboxes (Basic / Extended / Altered — same groups as the builder)
- Difficulty filter: multi-select (1–5)
- Tags filter: multi-select chips from available tags
- All filters additive (AND logic)

**Search bar** above the table/grid — filters by name in real time.

**Table mode** (`p-table`) — columns: Name (sortable), Root, Quality, Difficulty (stars), Tags (`p-tag` chips), Actions.

**Grid mode** — responsive card grid (`auto-fill, minmax(200px, 1fr)`). Each card:

- Chord name (text-lg, weight 700, `var(--primary-color)`)
- Root + quality line (text-sm, `var(--text-color-secondary)`)
- Difficulty badge (`p-tag`)
- Tags as small chips
- Actions: view · edit · duplicate · delete (icon buttons, revealed on hover)

**Row / card actions**: View detail · Edit · Duplicate · Delete (`p-confirmdialog`). Duplicate creates a copy named "Copia de [nombre]".

**Mode toggle**: a single icon button (`pi-th-large` for grid, `pi-list` for table) in the header. State preserved per session via a `signal<'table' | 'grid'>`.

See `specs/ui/library-chords-page.spec.md` for the zero-ambiguity implementation spec.

### Chord detail

Full-width single-column page.

**Header section** (card):

- Chord name (`text-2xl`, weight 700)
- Root + quality as secondary line (`text-base`, `var(--text-color-secondary)`)
- Difficulty badge (`p-tag`, right-aligned)
- Tags as `p-tag` chips
- "Editar" ghost button + "Eliminar" danger ghost button (top-right of card)

**Fingerings section** — below the header:

- Section heading "Digitaciones" + "Añadir digitación" ghost button
- Full-width card grid of fingering cards (`auto-fill, minmax(200px, 1fr)`)
- Each fingering card: SVG diagram (from `svguitar` via rendering adapter) + label below
- Empty state: illustration + "Sin digitaciones" + CTA "Añadir primera digitación"
- Delete button on each fingering card (danger ghost, `p-confirmdialog`)

### Chord name builder (form widget)

Used in both the create and edit forms. Sits above the name `p-inputtext`.

**Root picker**: button group of 12 roots — `C · C#/Db · D · D#/Eb · E · F · F#/Gb · G · G#/Ab · A · A#/Bb · B`. Single-select; active root highlighted with `var(--primary-color)` border.

**Quality picker**: three collapsible groups or a flat segmented list — Basic / Extended / Altered. Each quality shown as a small button/chip. Single-select.

**Preview label**: assembled name shown in real time (`root + quality`, e.g. `Am7`). Major quality produces no suffix (`C`, not `Cmaj`).

**Name override field**: a `pInputText` below the preview, pre-filled with the assembled name. The user may edit it freely. The field's value (not the assembled preview) is what gets saved.

See ADR-0026 for rationale.

### Onboarding

`p-stepper` (5 steps). Full-screen, centered. No navigation visible. Progress indicator at top.

---

## UX patterns

### Forms

- All single-line text fields use `pInputText` on a plain `<input>` element.
- Multi-line rich text fields (description, notes, content) use `p-editor` — see the **Rich text fields** section under Component conventions.
- Form labels are `<label>` elements placed above the field; the floating-label pattern (`p-floatlabel`) is preferred for compact layouts but only works with native input elements.
- **`p-floatlabel` compatibility**: use only with `input[pInputText]`, `p-inputnumber`, `p-datepicker`, and `textarea[pInputTextarea]`. For `p-selectbutton`, `p-togglebutton`, `p-editor`, and `p-treeselect` use a plain `<label>` above the field wrapped in a `<div class="field">`.
- **`p-datepicker` inside constrained containers**: always add `appendTo="body"` when the datepicker is inside a grid cell, card, or any container with `overflow: hidden` — without it the calendar overlay is clipped by the parent boundary.

- **Sticky form headers below the nav bar**: The app nav (`app-shell`) is `position: sticky; top: 0; z-index: 100; height: 56px`. Form sticky headers must use `top: var(--topnav-height, 56px)` and `z-index: 99` so they sit below the nav instead of overlapping it. The `--topnav-height` CSS variable is defined in `styles.css`.

  ```css
  /* ✅ Correct sticky header positioning */
  .sticky-header {
    position: sticky;
    top: var(--topnav-height, 56px);
    z-index: 99;
  }
  ```

  ```html
  <!-- ✅ FloatLabel — works for native inputs -->
  <p-floatlabel>
    <input pInputText id="field-name" [formControl]="form.controls.name" />
    <label for="field-name">{{ 'exercise.field.name' | translate }}</label>
  </p-floatlabel>

  <!-- ✅ Regular label — required for SelectButton, Editor, TreeSelect -->
  <div class="field">
    <label for="field-difficulty">{{ 'exercise.field.difficulty' | translate }}</label>
    <p-selectbutton
      id="field-difficulty"
      [options]="[1,2,3,4,5]"
      [formControl]="form.controls.difficulty"
    />
  </div>
  ```

- Required fields: no asterisk — required is the default; mark optional fields with `({{ 'form.optional' | translate }})`.
- Validation: show errors only after the field has been touched (`(blur)` event). Use PrimeNG's `pInputText` invalid state.
- Confirmation of destructive actions always via `p-confirmdialog`, never a toast.

### Validation summary

Every form with a primary save/action button that can be disabled uses `<app-validation-summary>`. Applies to **all forms** without exception: Exercise, Variation, Category, Practice Template, Template Block, Settings, and each step of the Onboarding stepper.

**Visibility rules:**

- Hidden on pristine forms (user has not touched anything yet).
- Visible when `form.dirty || form.touched` AND the button is still disabled.
- In edit forms with pre-populated data, show immediately if the form is invalid.
- Disappears automatically when all validations pass.

**Component API:**

```ts
interface ValidationItem {
  key: string // NGX Translate key — e.g. 'validation.exercise.name_required'
  fieldId?: string // DOM id of the input — makes the item a clickable anchor
}
```

```html
<!-- placed immediately above the save button in every form -->
<app-validation-summary [items]="pendingValidations()" />

<span [pTooltip]="pendingValidations()[0]?.key | translate" tooltipPosition="top">
  <p-button
    label="{{ 'action.save' | translate }}"
    [disabled]="form.invalid"
    (onClick)="onSave()"
  />
</span>
```

Each form component exposes a `computed()` Signal returning only currently unmet items:

```ts
pendingValidations = computed<ValidationItem[]>(() => {
  const items: ValidationItem[] = []
  if (!this.form.controls.name.value)
    items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (!this.form.controls.difficulty.value)
    items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  return items
})
```

**Rendering:**

- `p-message severity="warn"` as the container.
- Each item is a bullet. Items with `fieldId` render as a clickable element — on click calls `document.getElementById(fieldId)?.focus()`.
- All labels go through the `translate` pipe.
- The `<span [pTooltip]>` wrapper on the button provides a desktop hover hint (shows the first pending item). Never the only source of information — the panel is always the primary mechanism.

**Translation key convention:** `validation.<entity>.<rule>` — e.g. `validation.exercise.name_required`, `validation.template.blocks_sum_100`.

### Empty states

Every list/table has an empty state. Structure:

- PrimeIcon (64px, `--text-color-secondary`)
- Title (text-lg)
- Subtitle (text-sm, `--text-color-secondary`)
- CTA button (primary) if applicable

Example: empty exercise library → guitar icon + "No exercises yet" + "Add your first exercise".

### Loading states

Use `p-skeleton` for initial page loads (preserves layout). Use `p-progressspinner` only for in-place async actions (e.g. generating a practice). Never block the full screen for loads under 500ms.

### Error states

- API errors: `p-toast` (severity `error`, sticky for errors requiring action).
- Form validation errors: inline below the field via `p-message severity="error"`.
- Full-page errors (e.g. practice not found): centered error card with retry button.

### Confirmation pattern

For destructive or irreversible actions use `p-confirmdialog`:

- Archive exercise: "Archive this exercise? It won't appear in new practices but history is preserved."
- Discard practice: "Discard this practice? This cannot be undone."
- Import (replace data): "This will replace your current data. A backup will be created first."

Never use `window.confirm()`.

---

## Accessibility

- All interactive elements must have an accessible label (`aria-label` or `aria-labelledby`).
- Color is never the only differentiator — always pair color with an icon or text label.
- Focus indicators: never remove `outline` — customise via `--focus-ring` token if needed.
- `p-rating` and custom timer components must support keyboard navigation.
- Minimum contrast ratio: 4.5:1 for normal text, 3:1 for large text (WCAG AA).
- Execution screen touch targets: minimum 44×44px.

---

## What NOT to do

- Do not use `ngStyle` or inline `style` attributes with raw hex values — use tokens.
- Do not hardcode strings in templates — always use `{{ 'key' | translate }}`.
- Do not use both a `p-dialog` and a `p-confirmdialog` for the same action — pick one pattern.
- Do not mix PrimeNG components with third-party UI components (no Angular Material, no ng-bootstrap).
- Do not use `p-table` on mobile without considering `p-dataview` as an alternative.
- Do not use `<textarea>` or `p-textarea` for description, notes, or content fields — use `p-editor`.
- Do not render stored rich text with `{{ value }}` — use `[innerHTML]="value"` with class `rich-text`.
- Do not add `type="submit"` (or omit `type`) on Quill toolbar buttons — always `type="button"` to prevent form submission.
- Do not use two `@Output()` events (`created` / `updated`) on form components — use a single `saved` output and let the parent decide.
- Do not use a plain `<input type="number">` for BPM fields — use `p-inputnumber` with `[showButtons]="true"` `buttonLayout="stacked"` `[step]="5"` and `suffix=" bpm"`.
- Do not put business logic in components — components call `application/` services only.
