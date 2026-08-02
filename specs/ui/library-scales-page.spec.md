# LibraryScalesPage

Full rewrite. The previous spec described a page that no longer exists: a disabled-delete-button
mechanism (`scale.exerciseCount > 0` pre-check with a tooltip), `viewDetail`/`editScale`/`scaleName()`
methods, and raw `div.scale-row` markup — none of which match the current component. The page was
migrated to compose `app-index-shell` + `app-filter-section` + `app-row-card`/`app-grid-card` (see
ADR-0059/0060/0061) at some point after that spec was written, and the delete mechanism became a
reactive 409 catch (not a preemptive disabled state) as part of the library-actions-uniformization
work (issue #536), which also added the Duplicar action.

## Metadata

- **Type**: page
- **Selector**: `app-library-scales-page`
- **File**: `frontend/src/app/infrastructure/library/library-scales-page.component.ts`
- **Route**: `/library/scales`

## Purpose

Lists and manages the `Scale` library — a root (chromatic note) combined with a `ScaleType` to
derive a display name (e.g. "C# Dórico"), each carrying an ordered set of `ScaleFingering`
positions. Supports both list and grid view, server-side filtered by root/type/search. Deletion is
blocked (409) when the scale is referenced by one or more exercises.

## State

- `viewMode = signal<'list' | 'grid'>('list')`
- `scales = signal<Scale[]>([])` — current page of results (server-filtered)
- `scaleTypes = signal<ScaleTypeWithCount[]>([])` — all scale types, for the type filter
- `loading = signal(false)`
- `typesLoading = signal(false)`
- `selectedRoots = signal<Set<ChromaticRoot>>(new Set())`
- `selectedTypeIds = signal<Set<string>>(new Set())`
- `searchQuery = ''` — **plain class field, not a signal** (unlike every drill page) — read
  directly by the template's `[searchQuery]` binding and reassigned in `onSearch`/`clearFilters`
- `allRoots = CHROMATIC_ROOTS` — the 12 chromatic note names
- `hasFilters = computed<boolean>(...)` — `selectedRoots().size > 0 || selectedTypeIds().size > 0
|| searchQuery.length > 0`
- `router = inject(Router)`
- `service = inject(ScaleService)`
- `scaleTypeService = inject(ScaleTypeService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.scale.title"
  subtitleKey="library.scale.subtitle"
  searchPlaceholderKey="library.scale.search_placeholder"
  emptyKey="library.scale.empty"
  emptyFilteredKey="library.scale.empty_filtered"
  clearFiltersKey="library.scale.clear_filters"
  newLabelKey="library.scale.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="scales().length > 0"
  [hasActiveFilters]="hasFilters()"
  [searchQuery]="searchQuery"
  skeletonHeight="44px"
  (viewModeChange): viewMode.set($event)
  (searchQueryChange): onSearch($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/scales/new'])

  [filters]
    app-filter-section
      storageNamespace="library.scales"
      sectionKey="root"
      labelKey="library.scale.filter_root"
      [summary]="selectedRoots().size || null"

      div.chip-group
        @for (root of allRoots; track root) {
          button.chip type="button"
            [class.chip--active]="selectedRoots().has(root)"
            (click): toggleRoot(root)
            → root
        }

    app-filter-section
      storageNamespace="library.scales"
      sectionKey="type"
      labelKey="library.scale.filter_type"
      [summary]="selectedTypeIds().size || null"

      @if (typesLoading()) {
        p-skeleton height="80px" styleClass="w-full"
      } @else {
        div.chip-group
          @for (st of scaleTypes(); track st.id) {
            button.chip type="button"
              [class.chip--active]="selectedTypeIds().has(st.id)"
              (click): toggleType(st.id)
              → st.name
          }
      }

  [index-content]
    @if (viewMode() === 'list') {
      div.scale-list
        @for (scale of scales(); track scale.id) {
          app-row-card
            [title]="scale.name"
            [metaChips]="scaleMetaChips(scale)"
            [actions]="scaleActions(scale)"
            (rowClick): router.navigate(['/library/scales', scale.id])
        }
    } @else {
      div.scale-grid
        @for (scale of scales(); track scale.id) {
          app-grid-card
            [title]="scale.name"
            [metaChips]="scaleGridMetaChips(scale)"
            [actions]="scaleActions(scale)"
            (cardClick): router.navigate(['/library/scales', scale.id])
        }
    }
```

Note the naming inconsistency with every other `/library/*` list page: this page's own filter
chips use `.chip`/`.chip--active` (not the `.quality-chip`/`.quality-chip--active` convention
`app-index-shell` styles globally — see `specs/ui/index-shell.spec.md`), so this page **must**
supply its own chip CSS, shown below. `clearFiltersKey`/`labelKey` also use flat key names
(`library.scale.clear_filters`, `library.scale.filter_root`, `library.scale.filter_type`) instead
of the nested `library.<entity>.filter.clear` / `filter.<name>` convention every other page in this
family uses.

`app-index-shell`, `app-filter-section`, `app-row-card` and `app-grid-card` are the shared
components documented in `specs/ui/index-shell.spec.md`, `specs/ui/filter-section.spec.md`,
`specs/ui/row-card.spec.md` and `specs/ui/grid-card.spec.md`. This page's own CSS is:

```css
.chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.chip {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.chip:hover:not(.chip--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
.scale-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.scale-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
```

The component also still declares `.page-layout`, `.filter-panel`, `.clear-btn`, `.main-area`,
`.page-header`, `.header-text`, `.page-title`, `.page-subtitle`, `.search-bar`, `.header-actions`
in its `styles` array — dead CSS matching nothing in the current template, left over from before
the `app-index-shell` migration. Same situation as `library-books-page`/
`library-chord-progressions-page`; unrelated cleanup, out of scope here.

## Interactions

- **ngOnInit**: `Promise.all([loadTypes(), load()])`.
- **load()**: `service.getAll({ q: searchQuery || undefined, root: selectedRoots().size ?
[...selectedRoots()] : undefined, scaleTypeId: selectedTypeIds().size ? [...selectedTypeIds()] :
undefined })` → `scales.set(result)`; `loading` true during the call. Filtering happens
  **server-side** — every filter/search change re-fetches, unlike the drill pages' client-side
  `computed()` filtering. On error: `messageService.add({ severity: 'error', summary:
t('common.error'), detail: t('library.scale.load_error') })`.
- **loadTypes()** (private): `scaleTypeService.getAll()` → `scaleTypes.set(result)`;
  `typesLoading` true during the call. Failure is silently swallowed — the type filter chips just
  won't appear.
- **toggleRoot(root)**: new Set from `selectedRoots()`, add/remove, `selectedRoots.set(next)` →
  `load()`.
- **toggleType(id)**: same pattern for `selectedTypeIds` → `load()`.
- **clearFilters()**: `selectedRoots.set(new Set())` + `selectedTypeIds.set(new Set())` +
  `searchQuery = ''` → `load()`.
- **onSearch(value)**: `searchQuery = value` → `load()` (no debounce, unlike `library-books-page`
  — every keystroke re-fetches).
- **scaleMetaChips(scale)**: `[{ label: scale.root, severity: 'secondary' }, { label:
scale.scaleType.name, severity: 'secondary' }, { label: '${scale.fingerings.length} ' +
t('library.scale.fingerings_count') }]` (third chip has no `severity` — plain text).
- **scaleGridMetaChips(scale)**: trimmed for the grid card — `[{ label: scale.scaleType.name,
severity: 'secondary' }, { label: '${scale.fingerings.length} ' +
t('library.scale.fingerings_count') }]` (no root chip).
- **scaleActions(scale)**: `CardAction[]` with, in order:
  1. `pi pi-eye`, `t('action.view')` → `router.navigate(['/library/scales', scale.id])`.
  2. `pi pi-pencil`, `t('action.edit')` → `router.navigate(['/library/scales', scale.id, 'edit'])`.
  3. `pi pi-copy`, `t('action.duplicate')` → `duplicateScale(scale)`.
  4. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(scale)`.
- **duplicateScale(scale)**: `service.create({ root: scale.root, scaleTypeId: scale.scaleTypeId })`
  — note **no `name` field**: `Scale.name` is always server-derived from `root` + `scaleType`, so
  it cannot be given a "Copia de …" prefix the way every other duplicated entity on `/library/*`
  is; the duplicate scale ends up with the exact same derived name as the original. To make the
  duplicate meaningfully different from a bare re-create, its fingerings are copied too: for each
  entry in `scale.fingerings`, `service.addFingering(copy.id, { label: fingering.label, order:
fingering.order, startFret: fingering.startFret, fretSpan: fingering.fretSpan, positions:
fingering.positions.map(p => ({ ...p })) })`, awaited sequentially. Then `load()` →
  `router.navigate(['/library/scales', copy.id, 'edit'])`, where the user is expected to change the
  root/type to make it a genuinely different scale. On error: `messageService.add({ severity:
'error', summary: t('common.error'), detail: t('library.scale.duplicate_error') })`.
- **confirmDelete(scale)**: `ConfirmationService.confirm` with `i18n: 'library.scale.delete_confirm'`
  (interpolating `scale.name`). On confirm: `service.delete(scale.id)`.
  - Success (204): `load()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the scale is referenced
    by one or more exercises): `messageService.add({ severity: 'error', summary:
t('library.scale.delete_blocked', { name: scale.name, count: affectedExercises }) })` — the
    scale is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', summary: t('common.error'),
detail: t('library.scale.delete_error') })`.

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card`/`app-grid-card`
(item layout) — see their specs. This page adds only `.chip-group`/`.chip`, `.scale-list` and
`.scale-grid`, shown above.

## Responsive

Delegated to `app-index-shell` and `app-row-card`/`app-grid-card` — see their specs.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"`, with `skeletonHeight="44px"` (shorter
than the drill pages' default `60px`/`68px`, since scale rows carry less meta content) — see
`specs/ui/index-shell.spec.md`. The type filter's own loading state (`typesLoading()`) is separate
and local to that filter section: one `p-skeleton height="80px"` in place of the chip list.

## Empty states

Delegated to `app-index-shell` via `[hasItems]`/`[hasActiveFilters]` — see
`specs/ui/index-shell.spec.md`. Uses `library.scale.empty` / `library.scale.empty_filtered`.

## i18n keys

| Key                                | Spanish                                                            |
| ---------------------------------- | ------------------------------------------------------------------ |
| `library.scale.title`              | Escalas                                                            |
| `library.scale.subtitle`           | Gestiona tu biblioteca de escalas                                  |
| `library.scale.new`                | Nueva escala                                                       |
| `library.scale.edit`               | Editar escala                                                      |
| `library.scale.name`               | Escala                                                             |
| `library.scale.empty`              | No hay escalas. Crea la primera.                                   |
| `library.scale.empty_filtered`     | No hay escalas que coincidan con los filtros.                      |
| `library.scale.search_placeholder` | Buscar por nombre...                                               |
| `library.scale.load_error`         | Error al cargar las escalas                                        |
| `library.scale.save_error`         | Error al guardar la escala                                         |
| `library.scale.delete_error`       | Error al eliminar la escala                                        |
| `library.scale.delete_confirm`     | ¿Eliminar la escala «{{name}}»?                                    |
| `library.scale.delete_blocked`     | No se puede eliminar «{{name}}»: usado por {{count}} ejercicio(s). |
| `library.scale.duplicate_error`    | Error al duplicar la escala                                        |
| `library.scale.root_label`         | Tónica                                                             |
| `library.scale.type_label`         | Tipo de escala                                                     |
| `library.scale.filter_root`        | Tónica                                                             |
| `library.scale.filter_type`        | Tipo                                                               |
| `library.scale.clear_filters`      | Limpiar filtros                                                    |
| `library.scale.fingerings_count`   | posiciones                                                         |
| `library.scale.fingerings`         | Posiciones en el mástil                                            |

(Fingering-editor-specific keys — `no_fingerings`, `add_fingering`, `edit_fingering`,
`new_fingering`, `fingering_label`, `start_fret`, `fret_span`, `finger_number`, `legend_note`,
`legend_root`, `click_hint`, `right_click_hint`, `right_click_root`, `preview`,
`delete_fingering_confirm` — live under the same `library.scale.*` namespace but belong to
`library-scale-detail-page`/the fingering editor, not this index page; not listed here.)

## Validation

No form on this page.
