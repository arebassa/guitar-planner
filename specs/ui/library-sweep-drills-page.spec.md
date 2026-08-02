# LibrarySweepDrillsPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card`/`app-grid-card` (see ADR-0059/0060/0061) instead of the raw
markup this spec previously described, and to document the block-on-use delete behavior added by
the library-actions-uniformization work (issue #536) — Ver and Duplicar already existed on this
page before that issue.

## Metadata

- **Type**: page
- **Selector**: `app-library-sweep-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-sweep-drills-page.component.ts`
- **Route**: `/library/sweep-drills`

## Purpose

Lists and manages the `SweepDrill` library — configurations for practicing locating a note across
all strings of the fretboard, backing the `fretboard_sweep` ExerciseType. Supports both list and
grid view. Deletion is blocked (409) when the drill is referenced by one or more exercises.

## State

- `viewMode = signal<'list' | 'grid'>('list')`
- `allDrills = signal<SweepDrill[]>([])` — full list loaded from the API
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `selectedTimerModes = signal<Set<'countdown' | 'free'>>(new Set())`
- `filteredDrills = computed<SweepDrill[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `router = inject(Router)`
- `sweepDrillService = inject(SweepDrillService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
type TimerMode = 'countdown' | 'free'
const TIMER_MODES: TimerMode[] = ['countdown', 'free']
```

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.sweep_drill.title"
  subtitleKey="library.sweep_drill.subtitle"
  clearFiltersKey="library.sweep_drill.filter.clear"
  searchPlaceholderKey="library.sweep_drill.search_placeholder"
  emptyKey="library.sweep_drill.empty"
  emptyFilteredKey="library.sweep_drill.empty_filtered"
  newLabelKey="library.sweep_drill.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredDrills().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  (viewModeChange): viewMode.set($event)
  (searchQueryChange): searchQuery.set($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/sweep-drills/new'])

  [filters]
    app-filter-section
      storageNamespace="library.sweep-drills"
      sectionKey="timer-mode"
      labelKey="library.sweep_drill.filter.timer_mode"
      [summary]="selectedTimerModes().size || null"

      div.quality-chips
        @for (mode of timerModes; track mode) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedTimerModes().has(mode)"
            (click): toggleTimerMode(mode)
            → ('library.sweep_drill.timer.' + mode) | translate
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
- **loadData()**: `sweepDrillService.getAll()` → `allDrills.set(result)`; `loading` true during
  the call. On error: `messageService.add({ severity: 'error', summary: t('common.error'),
detail: t('library.sweep_drill.load_error') })`.
- **filteredDrills** (computed): filters `allDrills()` by `searchQuery` over `drill.name`
  (case-insensitive) if non-empty, then by `selectedTimerModes` over `drill.timer.mode` if
  non-empty.
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or
  `selectedTimerModes().size > 0`.
- **toggleTimerMode(mode)**: new Set, add/remove, update signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedTimerModes.set(new Set())`.
- **fretRangeLabel(drill)**: `` `${drill.fretFrom}–${drill.fretTo}` ``.
- **stringsLabel(drill)**: `` `${drill.strings.length} ${t('library.sweep_drill.strings_label')}` ``.
- **noteCountLabel(drill)**: `drill.noteCount === null` → `t('library.sweep_drill.open_session')`;
  otherwise `` `${drill.noteCount} ${t('library.sweep_drill.notes_label')}` ``.
- **editDrill(drill)**: `router.navigate(['/library/sweep-drills', drill.id, 'edit'])`.
- **viewDrill(drill)**: `router.navigate(['/library/sweep-drills', drill.id])`. Bound to
  `(rowClick)`/`(cardClick)` and to the row's "view" action.
- **drillGridMetaChips(drill)**: `[{ label: fretRangeLabel(drill), severity: 'secondary' }, {
label: t('library.sweep_drill.timer.' + drill.timer.mode), severity: 'info' }, { label:
stringsLabel(drill), severity: 'secondary' }]`.
- **drillMetaChips(drill)**: same three chips as `drillGridMetaChips`, plus `{ label:
noteCountLabel(drill), severity: 'secondary' }`.
- **drillActions(drill)**: `CardAction[]` with, in order:
  1. `pi pi-eye`, `t('action.view')` → `viewDrill(drill)`.
  2. `pi pi-pencil`, `t('action.edit')` → `editDrill(drill)`.
  3. `pi pi-copy`, `t('action.duplicate')` → `duplicateDrill(drill)`.
  4. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(drill)`.
- **duplicateDrill(drill)**: `sweepDrillService.create({ name: t('library.sweep_drill.duplicate_prefix') + ' ' + drill.name, allowedNotes: [...drill.allowedNotes], strings: [...drill.strings], fretFrom: drill.fretFrom, fretTo: drill.fretTo, timer: drill.timer, noteCount: drill.noteCount })` →
  `loadData()` → `router.navigate(['/library/sweep-drills', copy.id, 'edit'])`. On error:
  `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.sweep_drill.duplicate_error') })`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `message:
t('library.sweep_drill.delete_confirm', { name: drill.name })`, `header: t('action.confirm')`,
  `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass: 'p-button-danger'`. On confirm:
  `sweepDrillService.delete(drill.id)`.
  - Success (204): `loadData()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the drill is referenced
    by one or more exercises): `messageService.add({ severity: 'error', summary:
t('library.sweep_drill.delete_blocked', { name: drill.name, count: affectedExercises }) })` —
    the drill is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', summary: t('common.error'),
detail: t('library.sweep_drill.delete_error') })`.

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card`/`app-grid-card`
(item layout) — see their specs. This page adds only `.drill-list`/`.drill-grid`, shown above.

## Responsive

Delegated to `app-index-shell` and `app-row-card`/`app-grid-card` — see their specs.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"` — see `specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.sweep_drill.empty` / `library.sweep_drill.empty_filtered`.

## i18n keys

| Key                                      | Spanish                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| `library.sweep_drill.title`              | Sweep Drills                                                                 |
| `library.sweep_drill.subtitle`           | Configuraciones para practicar la localización de notas en todas las cuerdas |
| `library.sweep_drill.new`                | Nuevo sweep drill                                                            |
| `library.sweep_drill.search_placeholder` | Buscar sweep drill...                                                        |
| `library.sweep_drill.empty`              | No hay sweep drills. Crea el primero.                                        |
| `library.sweep_drill.empty_filtered`     | No hay sweep drills que coincidan con los filtros.                           |
| `library.sweep_drill.load_error`         | Error al cargar los sweep drills                                             |
| `library.sweep_drill.save_error`         | Error al guardar el drill                                                    |
| `library.sweep_drill.duplicate_prefix`   | Copia de                                                                     |
| `library.sweep_drill.duplicate_error`    | Error al duplicar el sweep drill                                             |
| `library.sweep_drill.delete_confirm`     | ¿Eliminar el drill «{{name}}»?                                               |
| `library.sweep_drill.delete_error`       | Error al eliminar el sweep drill                                             |
| `library.sweep_drill.delete_blocked`     | No se puede eliminar «{{name}}»: usado por {{count}} ejercicio(s).           |
| `library.sweep_drill.strings_label`      | cuerdas                                                                      |
| `library.sweep_drill.notes_label`        | notas                                                                        |
| `library.sweep_drill.open_session`       | Sesión abierta                                                               |
| `library.sweep_drill.filter.clear`       | Limpiar filtros                                                              |
| `library.sweep_drill.filter.timer_mode`  | Temporizador                                                                 |
| `library.sweep_drill.timer.countdown`    | Cuenta atrás                                                                 |
| `library.sweep_drill.timer.free`         | Libre                                                                        |

## Validation

No form on this page.
