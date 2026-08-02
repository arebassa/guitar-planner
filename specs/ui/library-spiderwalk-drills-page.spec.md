# LibrarySpiderwalkDrillsPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card`/`app-grid-card` (see ADR-0059/0060/0061) instead of the raw
markup this spec previously described, and to document the block-on-use delete behavior added by
the library-actions-uniformization work (issue #536) — Ver and Duplicar already existed on this
page before that issue.

## Metadata

- **Type**: page
- **Selector**: `app-library-spiderwalk-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-spiderwalk-drills-page.component.ts`
- **Route**: `/library/spiderwalk-drills`

## Purpose

Lists and manages the `SpiderwalkDrill` library — finger-independence patterns defined as an
ordered list of steps (finger/fret/string/technique), backing the `spiderwalk` ExerciseType.
Supports both list and grid view. Deletion is blocked (409) when the drill is referenced by one or
more exercises.

## State

- `allDrills = signal<SpiderwalkDrill[]>([])` — full list loaded from the API
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `viewMode = signal<'list' | 'grid'>('list')`
- `selectedFretBuckets = signal<Set<FretBucket>>(new Set())` — `FretBucket = 'low' | 'mid' | 'high'`
- `selectedStringBuckets = signal<Set<StringBucket>>(new Set())` — `StringBucket = '12' | '34' | '56'`
- `filteredDrills = computed<SpiderwalkDrill[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `spiderwalkDrillService = inject(SpiderwalkDrillService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
type FretBucket = 'low' | 'mid' | 'high'
type StringBucket = '12' | '34' | '56'

const FRET_BUCKET_RANGES: Record<FretBucket, [number, number]> = {
  low: [1, 5],
  mid: [6, 12],
  high: [13, 22],
}
const STRING_BUCKET_RANGES: Record<StringBucket, [number, number]> = {
  '12': [1, 2],
  '34': [3, 4],
  '56': [5, 6],
}

readonly fretBucketFilters: FretBucket[] = ['low', 'mid', 'high']
readonly stringBucketFilters: StringBucket[] = ['12', '34', '56']
```

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.spiderwalk_drill.title"
  subtitleKey="library.spiderwalk_drill.subtitle"
  clearFiltersKey="library.spiderwalk_drill.filter.clear"
  searchPlaceholderKey="library.spiderwalk_drill.search_placeholder"
  emptyKey="library.spiderwalk_drill.empty"
  emptyFilteredKey="library.spiderwalk_drill.empty_filtered"
  newLabelKey="library.spiderwalk_drill.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredDrills().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  (viewModeChange): viewMode.set($event)
  (searchQueryChange): searchQuery.set($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/spiderwalk-drills/new'])

  [filters]
    app-filter-section
      storageNamespace="library.spiderwalk-drills"
      sectionKey="fret-range"
      labelKey="library.spiderwalk_drill.filter.fret_range"
      [summary]="selectedFretBuckets().size || null"

      div.quality-chips
        @for (bucket of fretBucketFilters; track bucket) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedFretBuckets().has(bucket)"
            (click): toggleFretBucket(bucket)
            → ('library.spiderwalk_drill.filter.fret_bucket.' + bucket) | translate
        }

    app-filter-section
      storageNamespace="library.spiderwalk-drills"
      sectionKey="string-count"
      labelKey="library.spiderwalk_drill.filter.string_count"
      [summary]="selectedStringBuckets().size || null"

      div.quality-chips
        @for (bucket of stringBucketFilters; track bucket) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedStringBuckets().has(bucket)"
            (click): toggleStringBucket(bucket)
            → ('library.spiderwalk_drill.filter.string_bucket.' + bucket) | translate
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
- **loadData()**: `spiderwalkDrillService.getAll()` → `allDrills.set(result)`; `loading` true
  during the call. On error: `messageService.add({ severity: 'error', detail:
t('library.spiderwalk_drill.load_error') })` (no `summary`).
- **filteredDrills** (computed): starts from `allDrills()`, filters by:
  1. `searchQuery` over `drill.name` (case-insensitive), if non-empty.
  2. `selectedFretBuckets`, if non-empty: keeps drills whose `fretRangeOf(drill)` interval
     `[dMin, dMax]` overlaps at least one selected bucket's range (`dMin <= bucket[1] && dMax >=
bucket[0]`).
  3. `selectedStringBuckets`, if non-empty: keeps drills whose `distinctStringCountOf(drill)`
     falls within at least one selected bucket's `[min, max]` range.
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or
  `selectedFretBuckets().size > 0` or `selectedStringBuckets().size > 0`.
- **fretRangeLabel(drill)**: `fretRangeOf(drill)` → `` `${min}–${max}` ``.
- **stringCountLabel(drill)**: `` `${distinctStringCountOf(drill)} ${t('library.spiderwalk_drill.strings_label')}` ``.
- **stepCountLabel(drill)**: `` `${drill.steps.length} ${t('library.spiderwalk_drill.steps_label')}` ``.
- **toggleFretBucket(bucket)** / **toggleStringBucket(bucket)**: new Set, add/remove, update
  signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedFretBuckets.set(new Set())` +
  `selectedStringBuckets.set(new Set())`.
- **editDrill(drill)**: `router.navigate(['/library/spiderwalk-drills', drill.id, 'edit'])`.
- **viewDrill(drill)**: `router.navigate(['/library/spiderwalk-drills', drill.id])`. Bound to
  `(rowClick)`/`(cardClick)` and to the row's "view" action.
- **drillMetaChips(drill)**: `[{ label: fretRangeLabel(drill), severity: 'secondary' }, { label:
stringCountLabel(drill), severity: 'secondary' }, { label: stepCountLabel(drill), severity:
'secondary' }]`.
- **drillGridMetaChips(drill)**: trimmed-down set for the grid card — `[{ label:
fretRangeLabel(drill), severity: 'secondary' }, { label: stepCountLabel(drill), severity:
'secondary' }]` (no string-count chip).
- **drillActions(drill)**: `CardAction[]` with, in order:
  1. `pi pi-eye`, `t('action.view')` → `viewDrill(drill)`.
  2. `pi pi-pencil`, `t('action.edit')` → `editDrill(drill)`.
  3. `pi pi-copy`, `t('action.duplicate')` → `duplicateDrill(drill)`.
  4. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(drill)`.
- **duplicateDrill(drill)**: `spiderwalkDrillService.create({ name: t('library.spiderwalk_drill.duplicate_prefix') + ' ' + drill.name, steps: drill.steps.map(s => ({ ...s })) })` →
  `loadData()` → `router.navigate(['/library/spiderwalk-drills', copy.id, 'edit'])`. On error:
  `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.spiderwalk_drill.duplicate_error') })`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `message:
t('library.spiderwalk_drill.delete_confirm', { name: drill.name })`, `header:
t('action.confirm')`, `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass:
'p-button-danger'`. On confirm: `spiderwalkDrillService.delete(drill.id)`.
  - Success (204): `loadData()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the drill is referenced
    by one or more exercises): `messageService.add({ severity: 'error', summary:
t('library.spiderwalk_drill.delete_blocked', { name: drill.name, count: affectedExercises })
})` — the drill is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', detail:
t('library.spiderwalk_drill.delete_error') })` (no `summary`, matching `loadData()`'s
    convention on this page).

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card`/`app-grid-card`
(item layout) — see their specs. This page adds only `.drill-list`/`.drill-grid`, shown above.

## Responsive

Delegated to `app-index-shell` and `app-row-card`/`app-grid-card` — see their specs.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"` — see `specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.spiderwalk_drill.empty` /
`library.spiderwalk_drill.empty_filtered`.

## i18n keys

| Key                                                | Spanish                                                            |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| `library.spiderwalk_drill.title`                   | Spiderwalk Drills                                                  |
| `library.spiderwalk_drill.subtitle`                | Patrones de independencia de dedos definidos como steps            |
| `library.spiderwalk_drill.new`                     | Nuevo spiderwalk                                                   |
| `library.spiderwalk_drill.search_placeholder`      | Buscar spiderwalk...                                               |
| `library.spiderwalk_drill.empty`                   | No hay spiderwalks. Crea el primero.                               |
| `library.spiderwalk_drill.empty_filtered`          | No hay spiderwalks que coincidan con los filtros.                  |
| `library.spiderwalk_drill.load_error`              | Error al cargar el spiderwalk                                      |
| `library.spiderwalk_drill.save_error`              | Error al guardar el spiderwalk                                     |
| `library.spiderwalk_drill.duplicate_prefix`        | Copia de                                                           |
| `library.spiderwalk_drill.duplicate_error`         | Error al duplicar el spiderwalk                                    |
| `library.spiderwalk_drill.delete_confirm`          | ¿Eliminar el drill «{{name}}»?                                     |
| `library.spiderwalk_drill.delete_error`            | Error al eliminar el spiderwalk                                    |
| `library.spiderwalk_drill.delete_blocked`          | No se puede eliminar «{{name}}»: usado por {{count}} ejercicio(s). |
| `library.spiderwalk_drill.strings_label`           | cuerdas                                                            |
| `library.spiderwalk_drill.steps_label`             | steps                                                              |
| `library.spiderwalk_drill.filter.clear`            | Limpiar filtros                                                    |
| `library.spiderwalk_drill.filter.fret_range`       | Rango de trastes                                                   |
| `library.spiderwalk_drill.filter.fret_bucket.low`  | Trastes bajos (1–5)                                                |
| `library.spiderwalk_drill.filter.fret_bucket.mid`  | Trastes medios (6–12)                                              |
| `library.spiderwalk_drill.filter.fret_bucket.high` | Trastes altos (13–22)                                              |
| `library.spiderwalk_drill.filter.string_count`     | Cuerdas distintas                                                  |
| `library.spiderwalk_drill.filter.string_bucket.12` | 1–2 cuerdas                                                        |
| `library.spiderwalk_drill.filter.string_bucket.34` | 3–4 cuerdas                                                        |
| `library.spiderwalk_drill.filter.string_bucket.56` | 5–6 cuerdas                                                        |

## Validation

No form on this page.
