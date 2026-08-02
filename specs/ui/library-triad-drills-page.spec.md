# LibraryTriadDrillsPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card` (see ADR-0059/0060/0061) instead of the raw markup this
spec previously described. Also documents the new "Ver" (row click → edit) and "Duplicar"
actions and the block-on-use delete behavior added by the library-actions-uniformization work
(issue #536).

## Metadata

- **Type**: page
- **Selector**: `app-library-triad-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-triad-drills-page.component.ts`
- **Route**: `/library/triad-drills`

## Purpose

Lists and manages the `TriadDrill` library ("Progresiones diatónicas de tríadas") — pools of
diatonic triads over a specific `Scale`, backing the `triad_changes` ExerciseType. Clicking a row
navigates straight to its edit page (no separate read-only view, same pattern as
`library-scale-types-page`). Deletion is blocked (409) when the drill is referenced by one or more
exercises.

## State

- `allDrills = signal<TriadDrill[]>([])` — full list loaded from the API
- `availableScales = signal<Scale[]>([])` — loaded in parallel with `allDrills`, used to resolve
  `scaleId` → display name
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `selectedAdvanceModes = signal<Set<TriadDrillAdvanceMode>>(new Set())`
- `filteredDrills = computed<TriadDrill[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `scaleNameById = computed<Map<string, string>>(...)` — `new Map(availableScales().map(s => [s.id, s.name]))`
- `triadDrillService = inject(TriadDrillService)`
- `scaleService = inject(ScaleService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
readonly advanceModeFilters: TriadDrillAdvanceMode[] = ['bpm', 'manual']
```

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.triad_drill.title"
  subtitleKey="library.triad_drill.subtitle"
  clearFiltersKey="library.triad_drill.filter.clear"
  searchPlaceholderKey="library.triad_drill.search_placeholder"
  emptyKey="library.triad_drill.empty"
  emptyFilteredKey="library.triad_drill.empty_filtered"
  newLabelKey="library.triad_drill.new"
  [showViewToggle]="false"
  [loading]="loading()"
  [hasItems]="filteredDrills().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  (searchQueryChange): searchQuery.set($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/triad-drills/new'])

  [filters]
    app-filter-section
      storageNamespace="library.triad-drills"
      sectionKey="advance-mode"
      labelKey="library.triad_drill.filter.advance_mode"
      [summary]="selectedAdvanceModes().size || null"

      div.quality-chips
        @for (mode of advanceModeFilters; track mode) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedAdvanceModes().has(mode)"
            (click): toggleAdvanceMode(mode)
            → ('library.triad_drill.advance.' + mode) | translate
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

- **ngOnInit**: `loadData()`.
- **loadData()**: `Promise.all([triadDrillService.getAll(), scaleService.getAll()])` →
  `allDrills.set(drills)`, `availableScales.set(scales)`; `loading` true during the call. On
  error: `messageService.add({ severity: 'error', detail: t('library.triad_drill.load_error') })`
  (no `summary` — matches the current implementation, unlike the sibling drill pages which also
  set `summary: t('common.error')`).
- **filteredDrills** (computed): starts from `allDrills()`, filters by `searchQuery` over
  `drill.name` (case-insensitive) if non-empty, then by `selectedAdvanceModes` over
  `drill.advanceMode` if non-empty.
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or
  `selectedAdvanceModes().size > 0`.
- **scaleNameById** (computed): `Map` from `availableScales()` for O(1) name lookups in
  `drillMetaChips`.
- **toggleAdvanceMode(mode)**: new Set, add/remove, update signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedAdvanceModes.set(new Set())`.
- **drillMetaChips(drill)**: `MetaChip[]` with, in order:
  1. `{ label: scaleNameById().get(drill.scaleId) ?? drill.scaleId, severity: 'secondary' }`
  2. `{ label: t('library.triad_drill.advance.' + drill.advanceMode), severity: 'info' }`
  3. `{ label: '${drill.selectedDegrees.length} ' + t('library.triad_drill.degrees_count_label'), severity: 'secondary' }`
  4. `{ label: t('library.triad_drill.inversion_mode.' + drill.inversionMode), severity: 'secondary' }`
- **editDrill(drill)**: `router.navigate(['/library/triad-drills', drill.id, 'edit'])`. Bound both
  to the row's "edit" action and to `(rowClick)` — clicking anywhere on the row (the "Ver"
  behavior) navigates straight to edit, same pattern as `library-scale-types-page`; there is no
  separate read-only detail view.
- **drillActions(drill)**: `CardAction[]` with, in order:
  1. `pi pi-pencil`, `t('action.edit')` → `editDrill(drill)`.
  2. `pi pi-copy`, `t('action.duplicate')` → `duplicateDrill(drill)`.
  3. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(drill)`.
- **duplicateDrill(drill)**: `triadDrillService.create({ name: t('library.triad_drill.duplicate_prefix') + ' ' + drill.name, scaleId: drill.scaleId, selectedDegrees: [...drill.selectedDegrees], stringSets: [...drill.stringSets], inversionMode: drill.inversionMode, inversion: drill.inversion, fretFrom: drill.fretFrom, fretTo: drill.fretTo, sequenceLength: drill.sequenceLength, advanceMode: drill.advanceMode, beatsPerChord: drill.beatsPerChord })` →
  `loadData()` → `router.navigate(['/library/triad-drills', copy.id, 'edit'])`. On error:
  `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.triad_drill.duplicate_error') })`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `message: t('library.triad_drill.delete_confirm', { name: drill.name })`, `header: t('action.confirm')`, `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass: 'p-button-danger'`. On confirm:
  `triadDrillService.delete(drill.id)`.
  - Success (204): `loadData()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the drill is referenced
    by one or more exercises): `messageService.add({ severity: 'error', summary:
t('library.triad_drill.delete_blocked', { name: drill.name, count: affectedExercises }) })` —
    the drill is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', detail:
t('library.triad_drill.delete_error') })` (no `summary`, matching `loadData()`'s convention on
    this page).

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card` (row
layout) — see their specs. This page adds no layout of its own beyond `.drill-list`'s vertical
flex stack with an 8px gap between rows.

## Responsive

Delegated to `app-index-shell` and `app-row-card` — see their specs.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"` — see `specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.triad_drill.empty` / `library.triad_drill.empty_filtered`.

## i18n keys

| Key                                            | Spanish                                                               |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| `library.triad_drill.title`                    | Progresiones diatónicas de tríadas                                    |
| `library.triad_drill.subtitle`                 | Configuraciones para practicar tríadas diatónicas con digitación real |
| `library.triad_drill.new`                      | Nueva progresión de tríadas                                           |
| `library.triad_drill.search_placeholder`       | Buscar progresión...                                                  |
| `library.triad_drill.empty`                    | No hay progresiones de tríadas. Crea la primera.                      |
| `library.triad_drill.empty_filtered`           | No hay progresiones que coincidan con los filtros.                    |
| `library.triad_drill.load_error`               | Error al cargar la progresión                                         |
| `library.triad_drill.delete_confirm`           | ¿Eliminar la progresión «{{name}}»?                                   |
| `library.triad_drill.delete_error`             | Error al eliminar la progresión                                       |
| `library.triad_drill.delete_blocked`           | No se puede eliminar «{{name}}»: usado por {{count}} ejercicio(s).    |
| `library.triad_drill.duplicate_prefix`         | Copia de                                                              |
| `library.triad_drill.duplicate_error`          | Error al duplicar la progresión                                       |
| `library.triad_drill.degrees_count_label`      | grados                                                                |
| `library.triad_drill.filter.clear`             | Limpiar filtros                                                       |
| `library.triad_drill.filter.advance_mode`      | Modo de avance                                                        |
| `library.triad_drill.advance.bpm`              | BPM                                                                   |
| `library.triad_drill.advance.manual`           | Manual                                                                |
| `library.triad_drill.inversion_mode.fixed`     | Inversión fija                                                        |
| `library.triad_drill.inversion_mode.all_three` | Las 3 inversiones                                                     |
| `library.triad_drill.inversion_mode.closest`   | Más cercana (voice leading)                                           |

`inversion_mode.closest` is now implemented and documented here — it was previously called out as
a future follow-up; see `library-triad-drill-form-page.spec.md` for the form-side details.

## Validation

No form on this page.
