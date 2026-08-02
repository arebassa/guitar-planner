# LibraryTriadShapeDrillsPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card` (see ADR-0059/0060/0061) instead of the raw markup this
spec previously described. Also documents the new "Ver" (row click → edit) and "Duplicar"
actions and the block-on-use delete behavior added by the library-actions-uniformization work
(issue #536).

## Metadata

- **Type**: page
- **Selector**: `app-library-triad-shape-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-triad-shape-drills-page.component.ts`
- **Route**: `/library/triad-shape-drills`

## Purpose

Lists and manages the `TriadShapeDrill` library — filtered pools backing the `triad_shapes`
ExerciseType (general fretboard triad fluency, not tied to a key). Clicking a row navigates
straight to its edit page (no separate read-only view, same pattern as `library-scale-types-page`).
Deletion is blocked (409) when the drill is referenced by one or more exercises.

## State

- `allDrills = signal<TriadShapeDrill[]>([])` — full list loaded from the API
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `selectedTimerModes = signal<Set<string>>(new Set())` — filter by timer mode
- `filteredDrills = computed<TriadShapeDrill[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `router = inject(Router)`
- `service = inject(TriadShapeDrillService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const TIMER_MODES = ['countdown', 'metronome', 'free'] as const
```

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.triad_shape_drill.title"
  subtitleKey="library.triad_shape_drill.subtitle"
  clearFiltersKey="library.triad_shape_drill.filter.clear"
  searchPlaceholderKey="library.triad_shape_drill.search_placeholder"
  emptyKey="library.triad_shape_drill.empty"
  emptyFilteredKey="library.triad_shape_drill.empty_filtered"
  newLabelKey="library.triad_shape_drill.new"
  [showViewToggle]="false"
  [loading]="loading()"
  [hasItems]="filteredDrills().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  (searchQueryChange): searchQuery.set($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/triad-shape-drills/new'])

  [filters]
    app-filter-section
      storageNamespace="library.triad-shape-drills"
      sectionKey="timer-mode"
      labelKey="library.triad_shape_drill.filter.timer_mode"
      [summary]="selectedTimerModes().size || null"

      div.quality-chips
        @for (mode of timerModes; track mode) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedTimerModes().has(mode)"
            (click): toggleTimerMode(mode)
            → ('library.triad_shape_drill.timer.' + mode) | translate
        }

  [index-content]
    div.drill-list
      @for (drill of filteredDrills(); track drill.id) {
        app-row-card
          [title]="drill.name"
          [metaChips]="drillMetaChips(drill)"
          [actions]="drillActions(drill)"
          (rowClick): editDrill(drill)
      }
```

`app-index-shell`, `app-filter-section` and `app-row-card` are the shared components documented
in `specs/ui/index-shell.spec.md`, `specs/ui/filter-section.spec.md` and `specs/ui/row-card.spec.md`
— this page contributes no CSS or markup of its own beyond `.drill-list` (`display: flex;
flex-direction: column; gap: 8px;`) and `.quality-chips`/`.quality-chip` (styled globally by
`app-index-shell`, see its spec).

## Interactions

- **ngOnInit**: `load()`.
- **load()**: `service.getAll()` → `allDrills.set(result)`; `loading` true during the call. On
  error: `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.triad_shape_drill.load_error') })`.
- **filteredDrills** (computed): AND of `searchQuery` (over `drill.name`, case-insensitive) and
  `selectedTimerModes` (over `drill.timer.mode`).
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or
  `selectedTimerModes().size > 0`.
- **toggleTimerMode(mode)**: new Set, add/remove, update signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedTimerModes.set(new Set())`.
- **fretRangeLabel(drill)**: `` `${drill.fretFrom}–${drill.fretTo}` ``.
- **poolSizeLabel(drill)**: `` `${roots.length}×${qualities.length}×${stringSets.length}×${inversions.length}` `` —
  a compact "how big is this pool" hint (e.g. `12×2×4×3`), data not a translated label.
- **drillMetaChips(drill)**: `[{ label: fretRangeLabel(drill), severity: 'secondary' }, { label:
t('library.triad_shape_drill.timer.' + drill.timer.mode), severity: 'info' }, { label:
poolSizeLabel(drill), severity: 'secondary' }]`.
- **editDrill(drill)**: `router.navigate(['/library/triad-shape-drills', drill.id, 'edit'])`. Bound
  both to the row's "edit" action and to `(rowClick)` — clicking anywhere on the row (the "Ver"
  behavior) navigates straight to edit, same pattern as `library-scale-types-page`; there is no
  separate read-only detail view.
- **drillActions(drill)**: `CardAction[]` with, in order:
  1. `pi pi-pencil`, `t('action.edit')` → `editDrill(drill)`.
  2. `pi pi-copy`, `t('action.duplicate')` → `duplicateDrill(drill)`.
  3. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(drill)`.
- **duplicateDrill(drill)**: `service.create({ name: t('library.triad_shape_drill.duplicate_prefix') + ' ' + drill.name, roots: [...drill.roots], qualities: [...drill.qualities], stringSets: [...drill.stringSets], inversions: [...drill.inversions], fretFrom: drill.fretFrom, fretTo: drill.fretTo, sequenceLength: drill.sequenceLength, timer: drill.timer, beatsPerShape: drill.beatsPerShape })` →
  `load()` → `router.navigate(['/library/triad-shape-drills', copy.id, 'edit'])`. On error:
  `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.triad_shape_drill.duplicate_error') })`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `i18n:
'library.triad_shape_drill.delete_confirm'` (interpolating `drill.name`). On confirm:
  `service.delete(drill.id)`.
  - Success (204): `load()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the drill is referenced
    by one or more exercises): `messageService.add({ severity: 'error', summary:
t('library.triad_shape_drill.delete_blocked', { name: drill.name, count: affectedExercises })
})` — the drill is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', summary: t('common.error'),
detail: t('library.triad_shape_drill.delete_error') })`.

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card` (row
layout) — see their specs. This page adds no layout of its own beyond `.drill-list`'s vertical
flex stack with an 8px gap between rows.

## Responsive

Delegated to `app-index-shell` and `app-row-card` — see their specs (filter panel collapses to a
static block above 768px→column below it; `app-row-card`'s meta chips hide below 768px).

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"` — see `specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.triad_shape_drill.empty` /
`library.triad_shape_drill.empty_filtered`.

## i18n keys

| Key                                            | Spanish                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `library.triad_shape_drill.title`              | Ejercicios de fluidez de tríadas                                   |
| `library.triad_shape_drill.subtitle`           | Configuraciones para practicar tríadas por el mástil               |
| `library.triad_shape_drill.new`                | Nuevo ejercicio de fluidez de tríadas                              |
| `library.triad_shape_drill.search_placeholder` | Buscar ejercicio...                                                |
| `library.triad_shape_drill.empty`              | No hay ejercicios de fluidez de tríadas. Crea el primero.          |
| `library.triad_shape_drill.empty_filtered`     | No hay ejercicios que coincidan con los filtros.                   |
| `library.triad_shape_drill.load_error`         | Error al cargar los ejercicios de fluidez de tríadas               |
| `library.triad_shape_drill.delete_confirm`     | ¿Eliminar el ejercicio «{{name}}»?                                 |
| `library.triad_shape_drill.delete_error`       | Error al eliminar el ejercicio                                     |
| `library.triad_shape_drill.delete_blocked`     | No se puede eliminar «{{name}}»: usado por {{count}} ejercicio(s). |
| `library.triad_shape_drill.duplicate_prefix`   | Copia de                                                           |
| `library.triad_shape_drill.duplicate_error`    | Error al duplicar el ejercicio                                     |
| `library.triad_shape_drill.filter.clear`       | Limpiar filtros                                                    |
| `library.triad_shape_drill.filter.timer_mode`  | Temporizador                                                       |
| `library.triad_shape_drill.timer.countdown`    | Cuenta atrás                                                       |
| `library.triad_shape_drill.timer.metronome`    | Metrónomo                                                          |
| `library.triad_shape_drill.timer.free`         | Libre                                                              |

## Validation

No form on this page.
