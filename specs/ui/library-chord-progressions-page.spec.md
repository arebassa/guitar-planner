# LibraryChordProgressionsPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card`/`app-grid-card` (see ADR-0059/0060/0061) instead of the raw
markup this spec previously described. This spec had already documented the target warn-on-delete
behavior ahead of the code (it was implemented as part of the library-actions-uniformization work,
issue #536); this rewrite confirms the code now matches and brings the rest of the page's
description up to date.

## Metadata

- **Type**: page
- **Selector**: `app-library-chord-progressions-page`
- **File**: `frontend/src/app/infrastructure/library/library-chord-progressions-page.component.ts`
- **Route**: `/library/chord-progressions`

## Purpose

Lists and manages the `ChordProgression` library — named, ordered lists of chord references
(optionally tagged with a key) that exercise forms can load from or save to (`chord_changes`'
"Cargar desde progresión"/"Guardar como progresión", see ADR-0023). Supports both list and grid
view. `ChordProgression` is copy-semantics, not a live reference (ADR-0023) — deleting one that is
still referenced by an exercise's `chordProgressionId` (traceability only) is **not** blocked; the
delete succeeds and the user is warned that the reference is now stale.

## State

- `viewMode = signal<'list' | 'grid'>('list')`
- `allProgressions = signal<ChordProgression[]>([])` — full list loaded from the API
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `selectedLengths = signal<Set<LengthFilter>>(new Set())` — `LengthFilter = '2' | '3' | '4' | '5+'`
- `chordNameCache: Map<string, string>` (private, plain `Map`, not a signal) — populated once on
  init from `ChordService.search('')`, used to resolve `chordId` → display name for meta chips
- `filteredProgressions = computed<ChordProgression[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `router = inject(Router)`
- `chordProgressionService = inject(ChordProgressionService)`
- `chordService = inject(ChordService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const LENGTH_OPTIONS = ['2', '3', '4', '5+'] as const
type LengthFilter = (typeof LENGTH_OPTIONS)[number]

function lengthCategory(prog: ChordProgression): LengthFilter {
  const n = prog.chords.length
  if (n >= 5) return '5+'
  return String(n) as LengthFilter
}
```

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.chord_progression.title"
  subtitleKey="library.chord_progression.subtitle"
  searchPlaceholderKey="library.chord_progression.search_placeholder"
  emptyKey="library.chord_progression.empty"
  emptyFilteredKey="library.chord_progression.empty_filtered"
  clearFiltersKey="library.chord_progression.filter.clear"
  newLabelKey="library.chord_progression.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredProgressions().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  (viewModeChange): viewMode.set($event)
  (searchQueryChange): searchQuery.set($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/chord-progressions/new'])

  [filters]
    app-filter-section
      storageNamespace="library.chord-progressions"
      sectionKey="length"
      labelKey="library.chord_progression.filter.length"
      [summary]="selectedLengths().size || null"

      div.length-chips
        @for (opt of lengthOptions; track opt) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedLengths().has(opt)"
            (click): toggleLength(opt)
            → opt
        }

  [index-content]
    @if (viewMode() === 'list') {
      div.progression-list
        @for (prog of filteredProgressions(); track prog.id) {
          app-row-card
            [title]="prog.name"
            [metaChips]="progressionMetaChips(prog)"
            [actions]="progressionActions(prog)"
            (rowClick): router.navigate(['/library/chord-progressions', prog.id])
        }
    } @else {
      div.progression-grid
        @for (prog of filteredProgressions(); track prog.id) {
          app-grid-card
            [title]="prog.name"
            [metaChips]="progressionGridMetaChips(prog)"
            [actions]="progressionActions(prog)"
            (cardClick): router.navigate(['/library/chord-progressions', prog.id])
        }
    }
```

The length filter's chip labels are the raw filter value (`'2'`, `'3'`, `'4'`, `'5+'`) with no
`| translate` pipe and no i18n key — they read as digits/`'5+'` regardless of locale.

`app-index-shell`, `app-filter-section`, `app-row-card` and `app-grid-card` are the shared
components documented in `specs/ui/index-shell.spec.md`, `specs/ui/filter-section.spec.md`,
`specs/ui/row-card.spec.md` and `specs/ui/grid-card.spec.md`. This page's own CSS is just:

```css
.length-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.progression-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.progression-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
```

The component also still declares `.page-layout`, `.filter-panel`, `.clear-btn`, `.main-area`,
`.page-header`, `.header-text`, `.page-title`, `.page-subtitle`, `.header-actions`, `.search-bar`,
`.search-input` and `.quality-chip`/`.quality-chip--active` in its `styles` array — these are dead
CSS left over from before the `app-index-shell` migration (`.quality-chip` is redundant with the
identically-named global class `app-index-shell` already provides; the rest match nothing in the
current template). Same situation as `library-books-page`; unrelated cleanup, out of scope here.

## Interactions

- **ngOnInit**: `Promise.all([loadProgressions(), loadChordCache()])`.
- **loadProgressions()**: `chordProgressionService.getAll()` → `allProgressions.set(result)`;
  `loading` true during the call. On error: `messageService.add({ severity: 'error', summary:
t('common.error'), detail: t('library.chord_progression.load_error') })`.
- **loadChordCache()**: `chordService.search('')` → populates `chordNameCache` with every known
  chord's `id → name`. Failure is silently swallowed — `chordNameById` falls back to the raw id.
- **filteredProgressions** (computed): AND of `searchQuery` (over `prog.name`, case-insensitive)
  and `selectedLengths` (over `lengthCategory(prog)`, which buckets `prog.chords.length` into
  `'2'`/`'3'`/`'4'`/`'5+'`).
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or
  `selectedLengths().size > 0`.
- **toggleLength(opt)**: new Set, add/remove, update signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedLengths.set(new Set())`.
- **chordNameById(id)**: `chordNameCache.get(id) ?? id`.
- **progressionMetaChips(prog)**: one `{ label: chordNameById(chordId), severity: 'secondary' }`
  per chord in `prog.chords`, in order, plus a trailing `{ label: prog.key }` (no `severity`) if
  `prog.key` is set.
- **progressionGridMetaChips(prog)**: a trimmed-down set for the grid card — `{ label: prog.key }`
  (no `severity`) if `prog.key` is set, followed by `{ label: '${prog.chords.length} acordes' }`
  (no `severity`, and note: this literal is **not** translated via `t()` — it's a hardcoded Spanish
  string, unlike every other count label on this page).
- **progressionActions(prog)**: `CardAction[]` with, in order:
  1. `pi pi-eye`, `t('action.view')` → `router.navigate(['/library/chord-progressions', prog.id])`.
  2. `pi pi-pencil`, `t('action.edit')` → `router.navigate(['/library/chord-progressions', prog.id, 'edit'])`.
  3. `pi pi-copy`, `t('action.duplicate')` → `duplicateProgression(prog)`.
  4. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(prog)`.
- **duplicateProgression(prog)**: `chordProgressionService.create({ name: t('library.chord_progression.duplicate_prefix') + ' ' + prog.name, chords: prog.chords.map(c => ({ ...c })), key: prog.key })` →
  `loadProgressions()` → `router.navigate(['/library/chord-progressions', copy.id, 'edit'])`. On
  error: `messageService.add({ severity: 'error', summary: t('common.error'), detail:
t('library.chord_progression.duplicate_error') })`.
- **confirmDelete(prog)**: `ConfirmationService.confirm` with `i18n:
'library.chord_progression.delete_confirm'` (interpolating `prog.name`). On confirm:
  `chordProgressionService.delete(prog.id)` — **always deletes** (never blocks, unlike the other 8
  library entities converted by issue #536; see Purpose).
  - `result.affectedExercises > 0` (one or more `chord_changes` exercises still carry this
    progression's id in their `chordProgressionId` traceability field): after the successful
    delete, `messageService.add({ severity: 'warn', detail:
t('library.chord_progression.delete_warn_exercises'), life: 6000 })` — no `summary`. Those
    exercises are unaffected; their `chordProgressionId` simply now points at nothing.
  - `result.affectedExercises === 0`: no toast at all.
  - Either way: `loadProgressions()`.
  - On error (network/500/etc, not a block — this endpoint has no 409 path): `messageService.add({
severity: 'error', summary: t('common.error'), detail:
t('library.chord_progression.delete_error') })`.

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card`/`app-grid-card`
(item layout) — see their specs. This page adds only `.length-chips`, `.progression-list` and
`.progression-grid`, shown above.

## Responsive

Delegated to `app-index-shell` and `app-row-card`/`app-grid-card` — see their specs.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"` — see `specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.chord_progression.empty` /
`library.chord_progression.empty_filtered`.

## i18n keys

| Key                                               | Spanish                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `library.chord_progression.title`                 | Progresiones de acordes                                                               |
| `library.chord_progression.subtitle`              | Gestiona tu biblioteca de progresiones de acordes                                     |
| `library.chord_progression.new`                   | Nueva progresión                                                                      |
| `library.chord_progression.search_placeholder`    | Buscar progresión...                                                                  |
| `library.chord_progression.empty`                 | No hay progresiones. Crea la primera.                                                 |
| `library.chord_progression.empty_filtered`        | No hay progresiones que coincidan con los filtros.                                    |
| `library.chord_progression.load_error`            | Error al cargar las progresiones                                                      |
| `library.chord_progression.duplicate_prefix`      | Copia de                                                                              |
| `library.chord_progression.duplicate_error`       | Error al duplicar la progresión                                                       |
| `library.chord_progression.delete_confirm`        | ¿Eliminar la progresión «{{name}}»?                                                   |
| `library.chord_progression.delete_error`          | Error al eliminar la progresión                                                       |
| `library.chord_progression.delete_warn_exercises` | La progresión fue eliminada. Los ejercicios que la referenciaban no se ven afectados. |
| `library.chord_progression.filter.clear`          | Limpiar filtros                                                                       |
| `library.chord_progression.filter.length`         | Número de acordes                                                                     |

## Validation

No form on this page.
