# TemplatesPage

## Metadata

- **Type**: page
- **Selector**: `app-templates-page`
- **File**: `frontend/src/app/infrastructure/templates/templates-page.component.ts`
- **Route**: `/templates`

## Purpose

Manages the library of Practice Templates: search, filter, view detail, create, edit, duplicate, and archive. No hierarchy (unlike Categories), so — per DESIGN.md's stated preference for `p-table` over cards for flat lists — the desktop view defaults to a table, with a grid-of-cards alternative behind a view toggle; the existing card-based list is kept as the mobile-only view. See issue #345 (`/grill-with-docs`, plus a follow-up round reopening the "no sidebar" decision) for the design discussion this spec resolves.

> **Left Filter panel** (reversing the original "no sidebar" decision): once the "Mostrar archivadas" toggle sat awkwardly beneath the search bar with no other filtering, it was moved into a proper `<aside class="filter-panel">` alongside two new filter dimensions — duration buckets and block-count buckets — matching the Exercises/Chords convention (~240px, sticky, no border on desktop, uppercase section titles, "Limpiar filtros" link).

## State

- `templates = signal<PracticeTemplate[]>([])` — loaded from the API
- `showArchived = signal(false)` / `showArchivedVal: boolean` — plain field bound via `[(ngModel)]` to the toggle, mirrored into the signal on change (existing pattern, unchanged)
- `selected = signal<PracticeTemplate | null>(null)` — drives the list/detail toggle
- `searchQuery = signal('')`
- `viewMode = signal<'table' | 'grid'>('table')` — desktop only; mobile always uses the stacked card list regardless of this signal
- `selectedDurationBuckets = signal<ReadonlySet<'short' | 'medium' | 'long'>>(new Set())` — `short` = `< 30`, `medium` = `30-60`, `long` = `> 60` minutes
- `selectedBlockBuckets = signal<ReadonlySet<'few' | 'some' | 'many'>>(new Set())` — `few` = `1-3`, `some` = `4-6`, `many` = `7+` blocks
- `hasActiveFilters = computed(() => selectedDurationBuckets().size > 0 || selectedBlockBuckets().size > 0)` — drives the "Limpiar filtros" link's active state (does **not** include the search query or the archived toggle, matching the Exercises convention where `hasActiveFilters` tracks the sidebar filters only)
- `filteredTemplates = computed(() => ...)` — client-side filter of `templates()` by name (case-insensitive `includes`) **and** by duration/block buckets. Within a dimension, selected buckets combine with OR; across dimensions (name, duration, blocks) with AND — same convention as Exercises' filter chips.
- `emptyMessageKey = computed(() => (searchQuery().trim() || hasActiveFilters()) ? 'template.empty_filtered' : 'template.empty')`
- `templateSvc = inject(TemplateService)`, `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`, `messageService = inject(MessageService)`, `t = inject(TranslateService)` — new (ADR-0053): this page had neither before; needed for the confirm+toast pattern on Archivar (fixed alongside, see Interactions) and the new Eliminar action. `providers: [ConfirmationService, MessageService]` added to the component, `<p-toast />` and `<p-confirmdialog />` added at the top of the template (same placement as `exercises-page.component.ts`/`categories-page.component.ts`).

## Duration and block-count buckets

```ts
const DURATION_BUCKETS = [
  { id: 'short', labelKey: 'template.filter.duration_short', matches: (m) => m < 30 },
  { id: 'medium', labelKey: 'template.filter.duration_medium', matches: (m) => m >= 30 && m <= 60 },
  { id: 'long', labelKey: 'template.filter.duration_long', matches: (m) => m > 60 },
]
const BLOCK_BUCKETS = [
  { id: 'few', labelKey: 'template.filter.blocks_few', matches: (n) => n <= 3 },
  { id: 'some', labelKey: 'template.filter.blocks_some', matches: (n) => n >= 4 && n <= 6 },
  { id: 'many', labelKey: 'template.filter.blocks_many', matches: (n) => n >= 7 },
]
```

Boundaries were chosen from observed seed data (durations 5/15/30/45/60, block counts 1/2/4/6/8/10) — adjust if real usage patterns diverge.

## Template

```
p-toast
p-confirmdialog

div.templates-layout                            // flex row: aside + main-area
  @if !selected()
    aside.filter-panel                           // ~240px, sticky, no border — matches Exercises
      div.filter-section
        button.clear-link [class.active]: hasActiveFilters() (click): clearFilters()
          'template.filter.clear' | translate

      div.filter-section
        span.filter-section-title: 'template.filter.duration' | translate
        div.filter-chips
          @for durationBuckets as b
            button.filter-chip [class.filter-chip--active]: selectedDurationBuckets().has(b.id)
              (click): onDurationBucketToggle(b.id)
              b.labelKey | translate

      div.filter-section                         // same chip structure for blockBuckets
        span.filter-section-title: 'template.filter.blocks' | translate
        div.filter-chips ...

      div.filter-divider

      label.filter-check-row
        p-toggleswitch [(ngModel)]: showArchivedVal (onChange): toggleArchived()
        span: 'template.show_archived' | translate

  div.main-area
    div.page-header                              // matches Exercises/Chords header pattern
      div.header-text
        h1.page-title: 'template.title' | translate
        p.page-subtitle: 'template.subtitle' | translate
      div.header-actions
        @if !selected()
          button.view-toggle                     // desktop only (display:none below 768px)
            [pTooltip]/[attr.aria-label]: (viewMode() === 'table' ? 'template.view_grid' : 'template.view_table') | translate
            (click): toggleViewMode()
            i.pi [pi-th-large if viewMode()==='table' else pi-list]
        p-button icon="pi pi-plus"
          [label]: 'template.add' | translate
          (onClick): createTemplate()

    @if selected()
      app-template-detail [template]: selected()! (closed): selected.set(null)
    @else
      div.search-bar                              // full width, directly below the header
        input pInputText class="search-input"
          [placeholder]: 'template.search_placeholder' | translate
          [value]: searchQuery()
          (input): searchQuery.set($any($event.target).value)

      div.desktop-only        // display:none below 768px, display:block at/above
        @if viewMode() === 'table'
          app-template-table
            [templates]: filteredTemplates()
            [emptyMessageKey]: emptyMessageKey()
            (selected)/(editRequested)/(duplicated)/(archived)/(deleted) → same handlers as below
        @else
          app-template-list layout="grid"
            [templates]: filteredTemplates()
            [emptyMessageKey]: emptyMessageKey()
            (selected)/(editRequested)/(duplicated)/(archived)/(deleted) → same handlers

      div.mobile-only         // display:block below 768px, display:none at/above
        app-template-list layout="stack"
          [templates]: filteredTemplates()
          [emptyMessageKey]: emptyMessageKey()
          (selected)/(editRequested)/(duplicated)/(archived)/(deleted) → onEdit/onDuplicate/confirmArchive/confirmDelete
```

The header block (`.page-header` > `.header-text` with title + subtitle, "+" icon on the primary button) mirrors the local (component-scoped, not a shared class) pattern already used by `exercises-page.component.ts` and `library-chords-page.component.ts`. The filter panel (`aside.filter-panel`) is hidden while `selected()` is truthy — a list-level filter control doesn't apply to a single template's detail view.

`app-template-table` and `app-template-list` (in `grid` mode) are both inside `.desktop-only`, toggled by `viewMode()`; `app-template-list` in `stack` mode is separately inside `.mobile-only` and always renders regardless of `viewMode()` — the view toggle is a desktop-only concept, hidden entirely below 768px via `.view-toggle`'s own media query (not the shared `.desktop-only`/`.mobile-only` utility, since those force `display:block`, which would break the button's `inline-flex` icon centering). Both `.desktop-only`/`.mobile-only` wrappers mount unconditionally — the switch is pure CSS (`@media (min-width: 768px)`), no `BreakpointObserver`/JS check. Reuse this pattern for any other flat-list page that needs the same split.

## `app-template-table` (desktop, new)

- **File**: `frontend/src/app/infrastructure/templates/template-table.component.ts`
- `@Input() templates: PracticeTemplate[]`, `@Input() emptyMessageKey = 'template.empty'`
- `@Output()` `selected` / `editRequested` (emits the `PracticeTemplate`), `duplicated` / `archived` / `deleted` (emit the id string) — same events as the pre-existing `app-template-list`, so the parent wires both identically. `deleted` is new (ADR-0053).
- `p-table` with `#header`/`#body` templates (see `practice-history.component.ts` for the reference pattern — explicit `<th>` header row, not the header-less table found and flagged in issue #344):
  - **Nombre** — sortable (`pSortableColumn="name"` + `p-sortIcon`), row click emits `selected`
  - **Duración** — `{{ t.totalDurationMinutes }} {{ 'template.minutes' | translate }}`
  - **Bloques** — `{{ t.blocks.length }}`
  - **Estado** — `p-tag`, `template.state.active` (severity `success`) / `template.state.archived` (severity `secondary`)
  - **Acciones** — icon buttons (`pi-eye`/`pi-pencil`/`pi-copy`/`pi-inbox`/`pi-trash`, `[text]="true"`), each with **both** `[ariaLabel]` and `[pTooltip]` (unlike the pre-existing Exercises/Chords tables, which only set `ariaLabel` — no visible tooltip). Edit/duplicate/archive hidden for archived templates; `pi-eye` (view) and `pi-trash` (danger, `deleted.emit(t.id)`) are **always shown regardless of archived state** — deletion depends on whether the template was ever used in a Practice, not on whether it's archived (ADR-0053). `pi-trash` goes last, after the `@if (!t.archived)` block that wraps edit/duplicate/archive. Actions cell stops row-click propagation.
- **Row styling** (follow-up fix): the header row keeps the standard `p-table` look (sortable columns, sort icon), but the body rows do **not** use PrimeNG's default striped/edge-to-edge table look — that visually clashed with the bordered-card row style used by every other list in the app (Exercises, Strumming patterns). Body rows are restyled via `::ng-deep` (see below) to render as individually bordered, rounded, gapped rows — same visual language as `.exercise-card`/`.pattern-card`, while keeping the real `<table>`/sortable-header semantics. `stripedRows` was removed.
  - **Note on piercing PrimeNG internals**: `:deep(...)` (the Vue-style function syntax) silently does **not** pierce view encapsulation in this Angular version — a rule written that way is accepted by the compiler but never matches anything, with no error. Use `::ng-deep` instead. This had already caused an earlier `cursor: pointer` rule to silently no-op before this fix.
- Empty state (`templates.length === 0`): `.empty-state` with `{{ emptyMessageKey | translate }}`.

## `app-template-list` (mobile + desktop-grid, existing — modified)

- **File**: `frontend/src/app/infrastructure/templates/template-list.component.ts`
- Same `@Input`/`@Output` surface as before, plus `@Input() emptyMessageKey = 'template.empty'` and `@Input() layout: 'stack' | 'grid' = 'stack'`.
- **Card header** always shows a state `p-tag` (`template.state.active`/`template.state.archived`), not just when archived as before.
- **Blocks list is no longer always visible.** A `p-button` `[text]="true"` toggle (`pi-chevron-down`/`pi-chevron-up`, label `template.blocks_expand`/`template.blocks_collapse`) sits where the tag row used to be; the `.blocks-row` of per-block tags only renders `@if (isExpanded(t.id))`.
- `expandedIds = signal<ReadonlySet<string>>(new Set())`, private to the component — `isExpanded(id)`/`toggleExpanded(id)` track per-card state independently, not persisted (resets on reload, matching every other ephemeral UI-only toggle in this app).
- **Actions are icon-only** (`pi-eye`/`pi-pencil`/`pi-copy`/`pi-inbox`/`pi-trash`, `[text]="true"`, both `[ariaLabel]` and `[pTooltip]`) — follow-up fix: these were originally labeled buttons (`[label]="'template.view' | translate"` etc.), which read as visually inconsistent once compared side-by-side against `TemplateTableComponent`'s icon actions and against every other card-row list in the app (`ExerciseListComponent`, the Strumming patterns list/grid cards), none of which use labeled action buttons at any breakpoint. `pi-trash` (danger, `deleted.emit(t.id)`, new output — ADR-0053) is always shown, placed after the `@if (!t.archived)` block, same reasoning as `TemplateTableComponent`.
- `layout` toggles a `.template-stack--grid` class (`[class.template-stack--grid]="layout === 'grid'"`) on the wrapping `.template-stack` div: `display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px;` vs the default `display: flex; flex-direction: column;`. Same card markup either way — reused verbatim rather than a bespoke desktop grid-card design (per the #345 follow-up decision).
- **Bottom-aligned actions in grid mode** (follow-up fix): in a grid row, sibling cards can have different content heights (name wraps to two lines, blocks expanded vs not), which left the icon-action rows at inconsistent vertical positions across a row. Fixed with `.template-stack--grid .card { display: flex; flex-direction: column; height: 100%; }` (lets each card stretch to CSS Grid's default per-row height) plus `.template-actions { margin-top: auto; }` (pushes the actions row to the bottom of that stretched card, regardless of what's above it). Both rules are inert in `stack` mode: `.card` there isn't a flex container, so `margin-top: auto` has no effect outside a flex/grid context.
- **Testing note**: an `@Input()` mutated directly on an already-rendered fixture (`comp.layout = 'grid'; fixture.detectChanges()`) does **not** reflect in the DOM in this Angular version — use `fixture.componentRef.setInput('layout', 'grid')` instead. See the project memory on this if it resurfaces elsewhere.

## Interactions

- **createTemplate()**: `router.navigate(['/templates/new'])`
- **onEdit(template)**: `router.navigate(['/templates', template.id, 'edit'])`
- **onDuplicate(id)**: `templateSvc.duplicate(id)` → reload
- **confirmArchive(id)**: (ADR-0053 — replaces the old `onArchive`, which fired immediately with no confirmation or toast) busca la plantilla en `templates()` por `id` (si no existe, no hace nada). `confirmationService.confirm({ header: t.instant('template.archive_confirm_header'), message: t.instant('template.archive_confirm_message', { name: template.name }), icon: 'pi pi-exclamation-triangle', accept: ... })`. En `accept`: `await templateSvc.archive(id)` → `messageService.add({ severity: 'success', summary: t.instant('template.archived_ok') })` → reload. En `catch`: `messageService.add({ severity: 'error', summary: t.instant('template.archive_error') })`. Same pattern as `categories-page.component.ts`'s `onArchive`, now applied consistently across Exercises/Categories/Templates.
- **confirmDelete(id)**: busca la plantilla en `templates()` por `id` (si no existe, no hace nada). `confirmationService.confirm({ header: t.instant('template.delete_confirm_header'), message: t.instant('template.delete_confirm_message', { name: template.name }), icon: 'pi pi-exclamation-triangle', accept: ... })`. En `accept`: `await templateSvc.delete(id)` → `messageService.add({ severity: 'success', summary: t.instant('template.deleted_ok') })` → reload. En `catch (err)`: si `err instanceof HttpErrorResponse && err.status === 409` (el backend rechaza el borrado porque la plantilla tiene al menos una Practice generada — ADR-0053), `messageService.add({ severity: 'error', summary: t.instant('template.delete_blocked') })`; en cualquier otro error, `messageService.add({ severity: 'error', summary: t.instant('template.delete_error') })`. Requiere importar `HttpErrorResponse` de `@angular/common/http`. Único motivo de bloqueo posible (a diferencia de Category) — no hace falta un array de `codes`, basta con el status 409, igual que Exercise.
- **toggleArchived()**: mirrors `showArchivedVal` into `showArchived`, reloads via `getAll(includeArchived)`
- **toggleViewMode()**: flips `viewMode` between `'table'` and `'grid'`
- **onDurationBucketToggle(id)** / **onBlockBucketToggle(id)**: toggle membership of `id` in the respective `Set` signal
- **clearFilters()**: resets both bucket signals to empty sets (does not touch `searchQuery` or `showArchived`)

## TemplateService addition

`TemplateService.delete(id: string): Promise<void>` — nuevo método, mismo estilo que `archive()`/`duplicate()`:

```typescript
delete(id: string): Promise<void> {
  return firstValueFrom(this.http.delete<void>(`/templates/${id}`))
}
```

Backend: `DELETE /templates/:id`. El use case `DeleteTemplate` sigue el mismo patrón que `ArchiveTemplate`/`DeleteExercise`: busca la plantilla, comprueba si tiene alguna `Practice` generada (`Practice.templateId`, cualquier estado, no solo pendiente — nuevo método de puerto, ej. `TemplateRepository.hasAnyPractice(id)`) y si la tiene lanza `Object.assign(new Error('Cannot delete: template has generated practices'), { status: 409 })`; si no, borra la fila. Un único motivo de bloqueo posible, así que la ruta responde `{ error: msg }` (sin `codes` — a diferencia de Category, que sí necesita distinguir varios motivos simultáneos). Ver ADR-0053.

## CSS classes

`template-table.component.ts`'s row styling (pierces PrimeNG's internal markup — must use `::ng-deep`, not `:deep()`):

```css
.template-table ::ng-deep .p-datatable-table {
  border-collapse: separate;
  border-spacing: 0 8px;
}
.template-table ::ng-deep .p-datatable-tbody > tr {
  background: var(--surface-card);
  cursor: pointer;
}
.template-table ::ng-deep .p-datatable-tbody > tr > td {
  border-top: 1px solid var(--surface-border);
  border-bottom: 1px solid var(--surface-border);
}
.template-table ::ng-deep .p-datatable-tbody > tr > td:first-child {
  border-left: 1px solid var(--surface-border);
  border-top-left-radius: var(--radius);
  border-bottom-left-radius: var(--radius);
}
.template-table ::ng-deep .p-datatable-tbody > tr > td:last-child {
  border-right: 1px solid var(--surface-border);
  border-top-right-radius: var(--radius);
  border-bottom-right-radius: var(--radius);
}
```

`templates-page.component.ts`'s layout:

```css
.templates-layout {
  display: flex;
  align-items: flex-start;
}
.filter-panel {
  width: 240px;
  flex: 0 0 240px;
  position: sticky;
  top: var(--topnav-height, 56px);
  height: calc(100vh - var(--topnav-height, 56px));
  overflow-y: auto;
  padding: 20px 16px;
  /* no border on desktop — blends into the page background, matching Exercises/
     Strumming patterns/Categories; only spacing separates it from .main-area */
}
/* .filter-section, .filter-section-title, .filter-chips, .filter-chip(--active),
   .filter-divider, .filter-check-row, .clear-link(.active) — copied verbatim
   from exercises-page.component.ts's own filter-panel CSS */
.main-area {
  flex: 1 1 auto;
  min-width: 0;
  padding: 24px;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.view-toggle {
  width: 36px;
  height: 36px;
  display: none; /* hidden by default — mobile has no view-mode concept */
  align-items: center;
  justify-content: center;
}
@media (min-width: 768px) {
  .view-toggle {
    display: inline-flex;
  }
}
.search-bar {
  margin: 16px 0 8px;
}
.search-input {
  width: 100%; /* no max-width — full width per the #345 follow-up */
}
@media (max-width: 767px) {
  .templates-layout {
    flex-direction: column;
  }
  .filter-panel {
    width: 100%;
    position: static;
    border-bottom: 1px solid var(--surface-border);
    height: auto;
  }
  .main-area {
    padding: 16px;
  }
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

| Key                                | Spanish                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| `template.search_placeholder`      | Buscar plantilla...                                                              |
| `template.empty_filtered`          | No hay plantillas que coincidan con los filtros.                                 |
| `template.view_grid`               | Ver como cuadrícula                                                              |
| `template.view_table`              | Ver como tabla                                                                   |
| `template.state.active`            | Activa                                                                           |
| `template.state.archived`          | Archivada                                                                        |
| `template.col.name`                | Nombre                                                                           |
| `template.col.duration`            | Duración                                                                         |
| `template.col.blocks`              | Bloques                                                                          |
| `template.col.state`               | Estado                                                                           |
| `template.col.actions`             | Acciones                                                                         |
| `template.blocks_expand`           | Ver bloques                                                                      |
| `template.blocks_collapse`         | Ocultar bloques                                                                  |
| `template.filter.clear`            | Limpiar filtros                                                                  |
| `template.filter.duration`         | Duración                                                                         |
| `template.filter.duration_short`   | < 30 min                                                                         |
| `template.filter.duration_medium`  | 30-60 min                                                                        |
| `template.filter.duration_long`    | > 60 min                                                                         |
| `template.filter.blocks`           | Nº de bloques                                                                    |
| `template.filter.blocks_few`       | 1-3 bloques                                                                      |
| `template.filter.blocks_some`      | 4-6 bloques                                                                      |
| `template.filter.blocks_many`      | 7+ bloques                                                                       |
| `template.delete_btn`              | Eliminar                                                                         |
| `template.archive_confirm_header`  | Archivar plantilla                                                               |
| `template.archive_confirm_message` | ¿Archivar «{{name}}»?                                                            |
| `template.archived_ok`             | Plantilla archivada                                                              |
| `template.archive_error`           | Error al archivar la plantilla                                                   |
| `template.delete_confirm_header`   | Eliminar plantilla                                                               |
| `template.delete_confirm_message`  | ¿Eliminar «{{name}}»? Esta acción no se puede deshacer.                          |
| `template.deleted_ok`              | Plantilla eliminada                                                              |
| `template.delete_error`            | Error al eliminar la plantilla                                                   |
| `template.delete_blocked`          | No se puede eliminar: se ha usado en una o más prácticas. Archívala en su lugar. |

The standalone `template.archived` key ("archivada", lowercase, used only as a bare tag value before this change) was removed — superseded by `template.state.archived`/`template.state.active`, used consistently by both the table and the card list.

Claves ya existentes reutilizadas (no añadir): `template.view`, `template.edit_btn`, `template.duplicate`, `template.archive`.

## Validation

None — no form fields on this list page (the create/edit form is a separate page, see `specs/ui/template-form.spec.md`).
