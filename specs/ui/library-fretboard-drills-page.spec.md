# LibraryFretboardDrillsPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card`/`app-grid-card` (see ADR-0059/0060/0061) instead of the raw
markup this spec previously described, and to document the block-on-use delete behavior and
Duplicar action added by the library-actions-uniformization work (issue #536).

## Metadata

- **Type**: page
- **Selector**: `app-library-fretboard-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-fretboard-drills-page.component.ts`
- **Route**: `/library/fretboard-drills`

## Purpose

Lists and manages the `FretboardDrill` library — configurations for fretboard note-identification
exercises (fret window, strings, note pool, timer, answer mode, wrong-answer behavior), backing
the `fretboard_notes` ExerciseType. Supports both list and grid view. Deletion is blocked (409)
when the drill is referenced by one or more exercises.

## State

- `viewMode = signal<'list' | 'grid'>('list')`
- `allDrills = signal<FretboardDrill[]>([])` — full list loaded from the API
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `selectedTimerModes = signal<Set<string>>(new Set())` — filter by timer mode
- `filteredDrills = computed<FretboardDrill[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `router = inject(Router)`
- `service = inject(FretboardDrillService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const TIMER_MODES = ['countdown', 'beat_pulse', 'free'] as const
```

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.fretboard_drill.title"
  subtitleKey="library.fretboard_drill.subtitle"
  clearFiltersKey="library.fretboard_drill.filter.clear"
  searchPlaceholderKey="library.fretboard_drill.search_placeholder"
  emptyKey="library.fretboard_drill.empty"
  emptyFilteredKey="library.fretboard_drill.empty_filtered"
  newLabelKey="library.fretboard_drill.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredDrills().length > 0"
  [hasActiveFilters]="hasActiveFilters() || !!searchQuery()"
  [searchQuery]="searchQuery()"
  (viewModeChange): viewMode.set($event)
  (searchQueryChange): onSearch($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/fretboard-drills/new'])

  [filters]
    app-filter-section
      storageNamespace="library.fretboard-drills"
      sectionKey="timer-mode"
      labelKey="library.fretboard_drill.filter.timer_mode"
      [summary]="selectedTimerModes().size || null"

      div.quality-chips
        @for (mode of timerModes; track mode) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedTimerModes().has(mode)"
            (click): toggleTimerMode(mode)
            → ('library.fretboard_drill.timer.' + mode) | translate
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

- **ngOnInit**: `load()`.
- **onSearch(q)**: `searchQuery.set(q)`.
- **load()**: `service.getAll()` → `allDrills.set(result)`; `loading` true during the call. On
  error: `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.fretboard_drill.load_error') })`.
- **filteredDrills** (computed): AND of `searchQuery` (over `drill.name`, case-insensitive) and
  `selectedTimerModes` (over `drill.timer.mode`).
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or
  `selectedTimerModes().size > 0`.
- **toggleTimerMode(mode)**: new Set, add/remove, update signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedTimerModes.set(new Set())`.
- **fretRangeLabel(drill)**: `` `${drill.fretFrom}–${drill.fretTo}` ``.
- **stringsLabel(drill)**: `` `${drill.strings.length} ${t('library.fretboard_drill.strings_label')}` ``.
- **editDrill(drill)**: `router.navigate(['/library/fretboard-drills', drill.id, 'edit'])`.
- **viewDrill(drill)**: `router.navigate(['/library/fretboard-drills', drill.id])`. Bound to
  `(rowClick)`/`(cardClick)` and to the row's "view" action.
- **drillGridMetaChips(drill)**: `[{ label: fretRangeLabel(drill), severity: 'secondary' }, {
label: t('library.fretboard_drill.timer.' + drill.timer.mode), severity: 'info' }]` — a
  trimmed-down chip set for the grid card's tighter layout.
- **drillMetaChips(drill)**: same first two chips as `drillGridMetaChips`, plus `{ label:
stringsLabel(drill), severity: 'secondary' }`, plus, only when `drill.noteCount !== null`, `{
label: '${drill.noteCount} ' + t('library.fretboard_drill.notes_count_label'), severity:
'secondary' }`.
- **drillActions(drill)**: `CardAction[]` with, in order:
  1. `pi pi-eye`, `t('action.view')` → `viewDrill(drill)`.
  2. `pi pi-pencil`, `t('action.edit')` → `editDrill(drill)`.
  3. `pi pi-copy`, `t('action.duplicate')` → `duplicateDrill(drill)`.
  4. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(drill)`.
- **duplicateDrill(drill)**: `service.create({ name: t('library.fretboard_drill.duplicate_prefix') + ' ' + drill.name, fretFrom: drill.fretFrom, fretTo: drill.fretTo, strings: [...drill.strings], allowedNotes: [...drill.allowedNotes], noteCount: drill.noteCount, timer: drill.timer, answerMode: drill.answerMode, onWrongAnswer: drill.onWrongAnswer })` →
  `load()` → `router.navigate(['/library/fretboard-drills', copy.id, 'edit'])`. On error:
  `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.fretboard_drill.duplicate_error') })`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `i18n:
'library.fretboard_drill.delete_confirm'` (interpolating `drill.name`). On confirm:
  `service.delete(drill.id)`.
  - Success (204): `load()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the drill is referenced
    by one or more exercises): `messageService.add({ severity: 'error', summary:
t('library.fretboard_drill.delete_blocked', { name: drill.name, count: affectedExercises })
})` — the drill is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', summary: t('common.error'),
detail: t('library.fretboard_drill.delete_error') })`.

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card`/`app-grid-card`
(item layout) — see their specs. This page adds only `.drill-list`/`.drill-grid`, shown above.

## Responsive

Delegated to `app-index-shell` and `app-row-card`/`app-grid-card` — see their specs. `.drill-grid`
uses `repeat(auto-fill, minmax(220px, 1fr))`, so column count adapts continuously with viewport
width — no page-specific breakpoint needed.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"` — see `specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.fretboard_drill.empty` /
`library.fretboard_drill.empty_filtered`.

## i18n keys

| Key                                          | Spanish                                                            |
| -------------------------------------------- | ------------------------------------------------------------------ |
| `library.fretboard_drill.title`              | Ejercicios de mástil                                               |
| `library.fretboard_drill.subtitle`           | Configuraciones para identificación de notas en el mástil          |
| `library.fretboard_drill.new`                | Nuevo ejercicio de mástil                                          |
| `library.fretboard_drill.search_placeholder` | Buscar por nombre...                                               |
| `library.fretboard_drill.empty`              | No hay ejercicios de mástil. Crea el primero.                      |
| `library.fretboard_drill.empty_filtered`     | No hay ejercicios que coincidan con los filtros.                   |
| `library.fretboard_drill.load_error`         | Error al cargar los ejercicios de mástil                           |
| `library.fretboard_drill.save_error`         | Error al guardar el ejercicio de mástil                            |
| `library.fretboard_drill.duplicate_prefix`   | Copia de                                                           |
| `library.fretboard_drill.duplicate_error`    | Error al duplicar el ejercicio de mástil                           |
| `library.fretboard_drill.delete_confirm`     | ¿Eliminar el ejercicio «{{name}}»?                                 |
| `library.fretboard_drill.delete_error`       | Error al eliminar el ejercicio de mástil                           |
| `library.fretboard_drill.delete_blocked`     | No se puede eliminar «{{name}}»: usado por {{count}} ejercicio(s). |
| `library.fretboard_drill.filter.clear`       | Limpiar filtros                                                    |
| `library.fretboard_drill.filter.timer_mode`  | Temporizador                                                       |
| `library.fretboard_drill.timer.countdown`    | Cuenta atrás                                                       |
| `library.fretboard_drill.timer.beat_pulse`   | Pulso automático                                                   |
| `library.fretboard_drill.timer.free`         | Libre                                                              |
| `library.fretboard_drill.strings_label`      | cuerdas                                                            |
| `library.fretboard_drill.notes_count_label`  | notas                                                              |

## Validation

No form on this page.
