# LibraryDegreesDrillsPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card`/`app-grid-card` (see ADR-0059/0060/0061) instead of the raw
markup this spec previously described, and to document the block-on-use delete behavior added by
the library-actions-uniformization work (issue #536) — Ver and Duplicar already existed on this
page before that issue.

## Metadata

- **Type**: page
- **Selector**: `app-library-degrees-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-degrees-drills-page.component.ts`
- **Route**: `/library/degrees-drills`

## Purpose

Lists and manages the `DegreesDrill` library — configurations for practicing diatonic degree
resolution over a given `Scale`, backing the `degree_changes` ExerciseType. Supports both list and
grid view. Deletion is blocked (409) when the drill is referenced by one or more exercises.

## State

- `allDrills = signal<DegreesDrill[]>([])` — full list loaded from the API
- `availableScales = signal<Scale[]>([])` — loaded in parallel with `allDrills`, used to resolve
  `scaleId` → display name
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `viewMode = signal<'list' | 'grid'>('list')`
- `selectedAdvanceModes = signal<Set<AdvanceMode>>(new Set())`
- `filteredDrills = computed<DegreesDrill[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `scaleNameById = computed<Map<string, string>>(...)` — `new Map(availableScales().map(s => [s.id, s.name]))`
- `degreesDrillService = inject(DegreesDrillService)`
- `scaleService = inject(ScaleService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
readonly advanceModeFilters: AdvanceMode[] = ['bpm', 'manual']
```

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.degrees_drill.title"
  subtitleKey="library.degrees_drill.subtitle"
  clearFiltersKey="library.degrees_drill.filter.clear"
  searchPlaceholderKey="library.degrees_drill.search_placeholder"
  emptyKey="library.degrees_drill.empty"
  emptyFilteredKey="library.degrees_drill.empty_filtered"
  newLabelKey="library.degrees_drill.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredDrills().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  (viewModeChange): viewMode.set($event)
  (searchQueryChange): searchQuery.set($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/degrees-drills/new'])

  [filters]
    app-filter-section
      storageNamespace="library.degrees-drills"
      sectionKey="advance-mode"
      labelKey="library.degrees_drill.filter.advance_mode"
      [summary]="selectedAdvanceModes().size || null"

      div.quality-chips
        @for (mode of advanceModeFilters; track mode) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedAdvanceModes().has(mode)"
            (click): toggleAdvanceMode(mode)
            → ('library.degrees_drill.advance.' + mode) | translate
        }

  [index-content]
    @if (viewMode() === 'list') {
      div.drill-list
        @for (drill of filteredDrills(); track drill.id) {
          app-row-card
            [title]="drill.name"
            [metaChips]="drillMetaChips(drill)"
            [actions]="drillActions(drill)"
            (rowClick): viewDrill(drill)
        }
    } @else {
      div.drill-grid
        @for (drill of filteredDrills(); track drill.id) {
          app-grid-card
            [title]="drill.name"
            [metaChips]="drillGridMetaChips(drill)"
            [actions]="drillActions(drill)"
            (cardClick): viewDrill(drill)
        }
    }
```

`app-index-shell`, `app-filter-section`, `app-row-card` and `app-grid-card` are the shared
components documented in `specs/ui/index-shell.spec.md`, `specs/ui/filter-section.spec.md`,
`specs/ui/row-card.spec.md` and `specs/ui/grid-card.spec.md`. This page's own CSS is just:

```css
.drill-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.drill-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
```

(`.quality-chips`/`.quality-chip` are styled globally by `app-index-shell`, see its spec.)

## Interactions

- **ngOnInit**: `loadData()`.
- **loadData()**: `Promise.all([degreesDrillService.getAll(), scaleService.getAll()])` →
  `allDrills.set(drills)`, `availableScales.set(scales)`; `loading` true during the call. On
  error: `messageService.add({ severity: 'error', detail: t('library.degrees_drill.load_error')
})` (no `summary` — matches the current implementation, unlike this page's own
  `duplicateDrill()`/`confirmDelete()` which do set `summary` for the generic-error branch).
- **filteredDrills** (computed): starts from `allDrills()`, filters by `searchQuery` over
  `drill.name` (case-insensitive) if non-empty, then by `selectedAdvanceModes` over
  `drill.advanceMode` if non-empty.
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or
  `selectedAdvanceModes().size > 0`.
- **scaleNameById** (computed): `Map` from `availableScales()` for O(1) name lookups in the meta
  chip builders.
- **toggleAdvanceMode(mode)**: new Set, add/remove, update signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedAdvanceModes.set(new Set())`.
- **editDrill(drill)**: `router.navigate(['/library/degrees-drills', drill.id, 'edit'])`.
- **viewDrill(drill)**: `router.navigate(['/library/degrees-drills', drill.id])`. Bound to
  `(rowClick)`/`(cardClick)` and to the row's "view" action.
- **drillGridMetaChips(drill)**: `[{ label: scaleNameById().get(drill.scaleId) ?? drill.scaleId,
severity: 'secondary' }, { label: t('library.degrees_drill.advance.' + drill.advanceMode),
severity: 'info' }, { label: '${drill.sequenceLength} ' +
t('library.degrees_drill.sequence_length_label'), severity: 'secondary' }]`.
- **drillMetaChips(drill)**: same three chips as `drillGridMetaChips`, plus `{ label:
'${drill.selectedDegrees.length} ' + t('library.degrees_drill.degrees_count_label'), severity:
'secondary' }`.
- **drillActions(drill)**: `CardAction[]` with, in order:
  1. `pi pi-eye`, `t('action.view')` → `viewDrill(drill)`.
  2. `pi pi-pencil`, `t('action.edit')` → `editDrill(drill)`.
  3. `pi pi-copy`, `t('action.duplicate')` → `duplicateDrill(drill)`.
  4. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(drill)`.
- **duplicateDrill(drill)**: `degreesDrillService.create({ name: t('library.degrees_drill.duplicate_prefix') + ' ' + drill.name, scaleId: drill.scaleId, selectedDegrees: [...drill.selectedDegrees], sequenceLength: drill.sequenceLength, advanceMode: drill.advanceMode, beatsPerChord: drill.beatsPerChord })` →
  `loadData()` → `router.navigate(['/library/degrees-drills', copy.id, 'edit'])`. On error:
  `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.degrees_drill.duplicate_error') })`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `message:
t('library.degrees_drill.delete_confirm', { name: drill.name })`, `header: t('action.confirm')`,
  `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass: 'p-button-danger'`. On confirm:
  `degreesDrillService.delete(drill.id)`.
  - Success (204): `loadData()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the drill is referenced
    by one or more exercises): `messageService.add({ severity: 'error', summary:
t('library.degrees_drill.delete_blocked', { name: drill.name, count: affectedExercises }) })`
    — the drill is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', detail:
t('library.degrees_drill.delete_error') })` (no `summary`, matching `loadData()`'s convention
    on this page).

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card`/`app-grid-card`
(item layout) — see their specs. This page adds only `.drill-list`/`.drill-grid`, shown above.

## Responsive

Delegated to `app-index-shell` and `app-row-card`/`app-grid-card` — see their specs.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"` — see `specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.degrees_drill.empty` /
`library.degrees_drill.empty_filtered`.

## i18n keys

| Key                                           | Spanish                                                            |
| --------------------------------------------- | ------------------------------------------------------------------ |
| `library.degrees_drill.title`                 | Degrees Drills                                                     |
| `library.degrees_drill.subtitle`              | Configuraciones para practicar grados diatónicos en una escala     |
| `library.degrees_drill.new`                   | Nuevo degrees drill                                                |
| `library.degrees_drill.search_placeholder`    | Buscar degrees drill...                                            |
| `library.degrees_drill.empty`                 | No hay degrees drills. Crea el primero.                            |
| `library.degrees_drill.empty_filtered`        | No hay degrees drills que coincidan con los filtros.               |
| `library.degrees_drill.load_error`            | Error al cargar el drill                                           |
| `library.degrees_drill.save_error`            | Error al guardar el drill                                          |
| `library.degrees_drill.duplicate_prefix`      | Copia de                                                           |
| `library.degrees_drill.duplicate_error`       | Error al duplicar el degrees drill                                 |
| `library.degrees_drill.delete_confirm`        | ¿Eliminar el drill «{{name}}»?                                     |
| `library.degrees_drill.delete_error`          | Error al eliminar el degrees drill                                 |
| `library.degrees_drill.delete_blocked`        | No se puede eliminar «{{name}}»: usado por {{count}} ejercicio(s). |
| `library.degrees_drill.sequence_length_label` | acordes                                                            |
| `library.degrees_drill.degrees_count_label`   | grados                                                             |
| `library.degrees_drill.filter.clear`          | Limpiar filtros                                                    |
| `library.degrees_drill.filter.advance_mode`   | Modo de avance                                                     |
| `library.degrees_drill.advance.bpm`           | BPM                                                                |
| `library.degrees_drill.advance.manual`        | Manual                                                             |

## Validation

No form on this page.
