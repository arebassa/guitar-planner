# TemplatesPage

## Metadata

- **Type**: page
- **Selector**: `app-templates-page`
- **File**: `frontend/src/app/infrastructure/templates/templates-page.component.ts`
- **Route**: `/templates`

## Purpose

Manages the library of Practice Templates: search, view detail, create, edit, duplicate, and archive. No hierarchy (unlike Categories), so — per DESIGN.md's stated preference for `p-table` over cards for flat lists — the desktop view is a table; the existing card-based list is kept as the mobile fallback (`p-dataview`-style, per DESIGN.md's responsive guidance to avoid `p-table` on narrow viewports). See issue #345 (`/grill-with-docs`) for the design discussion this spec resolves.

> **No left "Filter panel"**: unlike Exercises/Chords/Strumming patterns/Categories, Templates has too few real filtering dimensions (duration, block count, archived) to justify a fixed ~240px panel. Search by name + the existing "Mostrar archivadas" toggle cover the real use case.

## State

- `templates = signal<PracticeTemplate[]>([])` — loaded from the API
- `showArchived = signal(false)` / `showArchivedVal: boolean` — plain field bound via `[(ngModel)]` to the toggle, mirrored into the signal on change (existing pattern, unchanged)
- `selected = signal<PracticeTemplate | null>(null)` — drives the list/detail toggle
- `searchQuery = signal('')`
- `filteredTemplates = computed(() => ...)` — client-side filter of `templates()` by `name` (case-insensitive `includes`), no query hits the backend per keystroke (same pattern as Exercises' `filteredExercises`)
- `emptyMessageKey = computed(() => searchQuery().trim() ? 'template.empty_filtered' : 'template.empty')`
- `templateSvc = inject(TemplateService)`, `router = inject(Router)`

## Template

```
div.page-content
  div.page-header                              // matches Exercises/Chords header pattern
    div.header-text
      h1.page-title: 'template.title' | translate
      p.page-subtitle: 'template.subtitle' | translate
    p-button icon="pi pi-plus"
      [label]: 'template.add' | translate
      (onClick): createTemplate()

  @if selected()
    app-template-detail [template]: selected()! (closed): selected.set(null)
  @else
    div.search-bar                              // directly below the header, no row in between
      input pInputText class="search-input"
        [placeholder]: 'template.search_placeholder' | translate
        [value]: searchQuery()
        (input): searchQuery.set($any($event.target).value)

    div.archived-toggle
      p-toggleswitch [(ngModel)]: showArchivedVal (onChange): toggleArchived()
      label: 'template.show_archived' | translate

    div.desktop-only        // display:none below 768px, display:block at/above
      app-template-table
        [templates]: filteredTemplates()
        [emptyMessageKey]: emptyMessageKey()
        (selected)/(editRequested)/(duplicated)/(archived) → same handlers as below

    div.mobile-only         // display:block below 768px, display:none at/above
      app-template-list
        [templates]: filteredTemplates()
        [emptyMessageKey]: emptyMessageKey()
        (selected)/(editRequested)/(duplicated)/(archived) → onEdit/onDuplicate/onArchive
```

The header block (`.page-header` > `.header-text` with title + subtitle, "+" icon on the primary button) mirrors the local (component-scoped, not a shared class) pattern already used by `exercises-page.component.ts` and `library-chords-page.component.ts` — was flagged as inconsistent (missing subtitle, missing icon) in review and corrected. The archived toggle is only shown in list mode (hidden while `selected()` — viewing one template's detail, where a list-level filter control doesn't apply), and sits below the search bar rather than between the header and search bar as it did previously.

Both `app-template-table` and `app-template-list` are rendered unconditionally, side by side — the switch between them is pure CSS (`@media (min-width: 768px)`), not a `BreakpointObserver`/JS check. No project precedent existed for a desktop-table/mobile-cards switch prior to this page — this is the pattern to reuse if another page needs the same split.

## `app-template-table` (desktop, new)

- **File**: `frontend/src/app/infrastructure/templates/template-table.component.ts`
- `@Input() templates: PracticeTemplate[]`, `@Input() emptyMessageKey = 'template.empty'`
- `@Output()` `selected` / `editRequested` (emits the `PracticeTemplate`), `duplicated` / `archived` (emit the id string) — same four events as the pre-existing `app-template-list`, so the parent wires both identically.
- `p-table` with `#header`/`#body` templates (see `practice-history.component.ts` for the reference pattern — explicit `<th>` header row, not the header-less table found and flagged in issue #344):
  - **Nombre** — sortable (`pSortableColumn="name"` + `p-sortIcon`), row click emits `selected`
  - **Duración** — `{{ t.totalDurationMinutes }} {{ 'template.minutes' | translate }}`
  - **Bloques** — `{{ t.blocks.length }}`
  - **Estado** — `p-tag`, `template.state.active` (severity `success`) / `template.state.archived` (severity `secondary`)
  - **Acciones** — icon buttons (`pi-eye`/`pi-pencil`/`pi-copy`/`pi-inbox`, `[text]="true"`), each with **both** `[ariaLabel]` and `[pTooltip]` (unlike the pre-existing Exercises/Chords tables, which only set `ariaLabel` — no visible tooltip). Edit/duplicate/archive hidden for archived templates, `pi-eye` (view) always shown. Actions cell stops row-click propagation.
- Empty state (`templates.length === 0`): `.empty-state` with `{{ emptyMessageKey | translate }}`.

## `app-template-list` (mobile, existing — modified)

- **File**: `frontend/src/app/infrastructure/templates/template-list.component.ts`
- Same `@Input`/`@Output` surface as before, plus the new `@Input() emptyMessageKey = 'template.empty'`.
- **Card header** now always shows a state `p-tag` (`template.state.active`/`template.state.archived`), not just when archived as before.
- **Blocks list is no longer always visible.** A `p-button` `[text]="true"` toggle (`pi-chevron-down`/`pi-chevron-up`, label `template.blocks_expand`/`template.blocks_collapse`) sits where the tag row used to be; the `.blocks-row` of per-block tags only renders `@if (isExpanded(t.id))`.
- `expandedIds = signal<ReadonlySet<string>>(new Set())`, private to the component — `isExpanded(id)`/`toggleExpanded(id)` track per-card state independently, not persisted (resets on reload, matching every other ephemeral UI-only toggle in this app).

## Interactions

- **createTemplate()**: `router.navigate(['/templates/new'])`
- **onEdit(template)**: `router.navigate(['/templates', template.id, 'edit'])`
- **onDuplicate(id)**: `templateSvc.duplicate(id)` → reload
- **onArchive(id)**: `templateSvc.archive(id)` → reload — **no confirmation dialog**, matching the existing (pre-this-issue) behavior on both this page and Exercises' own archive action; DESIGN.md's confirmation-pattern section names archiving as an example needing `p-confirmdialog`, but neither page actually implements it today. Out of scope for issue #345 — flag separately if this inconsistency should be fixed app-wide.
- **toggleArchived()**: mirrors `showArchivedVal` into `showArchived`, reloads via `getAll(includeArchived)`

## CSS classes

```css
.search-bar {
  margin-bottom: 8px;
}
.search-input {
  width: 100%;
  max-width: 320px;
}
.desktop-only {
  display: none;
}
.mobile-only {
  display: block;
}
@media (min-width: 768px) {
  .desktop-only {
    display: block;
  }
  .mobile-only {
    display: none;
  }
}
```

## i18n keys

| Key                           | Spanish                                          |
| ----------------------------- | ------------------------------------------------ |
| `template.search_placeholder` | Buscar plantilla...                              |
| `template.empty_filtered`     | No hay plantillas que coincidan con la búsqueda. |
| `template.state.active`       | Activa                                           |
| `template.state.archived`     | Archivada                                        |
| `template.col.name`           | Nombre                                           |
| `template.col.duration`       | Duración                                         |
| `template.col.blocks`         | Bloques                                          |
| `template.col.state`          | Estado                                           |
| `template.col.actions`        | Acciones                                         |
| `template.blocks_expand`      | Ver bloques                                      |
| `template.blocks_collapse`    | Ocultar bloques                                  |

The standalone `template.archived` key ("archivada", lowercase, used only as a bare tag value before this change) was removed — superseded by `template.state.archived`/`template.state.active`, used consistently by both the table and the card list.

## Validation

None — no form fields on this list page (the create/edit form is a separate page, see `specs/ui/template-form.spec.md`).
