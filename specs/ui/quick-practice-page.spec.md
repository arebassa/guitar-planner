# QuickPracticePageComponent

## Metadata

- **Type**: list-page
- **Selector**: `app-quick-practice-page`
- **File**: `frontend/src/app/infrastructure/practices/quick-practice-page.component.ts`
- **Route**: `/practices/quick`

## Purpose

Listado de Exercises, estilo Biblioteca, desde el que lanzar una Quick Practice de un único ejercicio al instante — sin pasar por un Practice Template. Ver `CONTEXT.md`'s **Quick Practice** y `docs/adr/0067-quick-practice-single-exercise-sessions.md`.

## Prerequisites

Antes de implementar, aplicar este cambio de modelo compartido:

1. **`frontend/src/app/infrastructure/shared/card.model.ts`**: ampliar la unión de `CardAction.severity` para incluir `'success'`:
   ```ts
   export interface CardAction {
     icon: string
     ariaLabel: string
     onClick: () => void
     severity?: 'secondary' | 'success' | 'danger' // was: 'secondary' | 'danger'
     disabled?: boolean
     tooltip?: string | null
   }
   ```
   `app-row-card`/`app-grid-card` ya reenvían `action.severity` directamente al `[severity]` de `p-button` (`action.severity ?? 'secondary'`) — PrimeNG soporta `severity="success"` de forma nativa, así que no hace falta tocar ninguno de los dos componentes, solo ampliar el tipo. Cambio aditivo — ningún consumidor existente (11 páginas de `/library/*` + `exercises-page`, todas usando solo `'secondary'`/`danger`) se ve afectado.
2. **`frontend/src/app/application/practice.service.ts`**: nuevo método:
   ```ts
   startQuick(
     exerciseId: string,
     data: { mode: 'timed' | 'indefinite'; seconds: number },
   ): Promise<Practice> {
     return firstValueFrom(
       this.http.post<Practice>('/practices/quick', {
         exerciseId,
         plannedDurationMode: data.mode,
         plannedDurationSeconds: data.seconds,
       }),
     )
   }
   ```
   Backend endpoint `POST /practices/quick` and its use case are out of scope for this UI spec — implemented per `docs/adr/0067-quick-practice-single-exercise-sessions.md`.

## State

```ts
private readonly exerciseService = inject(ExerciseService)
private readonly categoryService = inject(CategoryService)
private readonly practiceService = inject(PracticeService)
private readonly messageService = inject(MessageService)
private readonly router = inject(Router)
private readonly t = inject(TranslateService)

readonly allExercises = signal<Exercise[]>([])
readonly loading = signal(true)
readonly categoryTree = signal<CategoryTreeNode[]>([])
readonly selectedCategoryId = signal<string | null>(null)
readonly categoryExpanded = signal<Set<string>>(new Set())
readonly selectedDifficulties = signal<Set<number>>(new Set())
readonly selectedTypes = signal<Set<string>>(new Set())
readonly showFavorites = signal(false)
readonly searchQuery = signal('')
readonly selectedExercise = signal<Exercise | null>(null)   // inline detail panel, same pattern as exercises-page
readonly viewMode = signal<'list' | 'grid'>('list')

readonly exerciseForDuration = signal<Exercise | null>(null)
readonly showDurationDialog = signal(false)

readonly exerciseTypes = [ /* same 14 entries as exercises-page.component.ts — value/labelKey/icon, unchanged, reused verbatim */ ]

readonly selectedCategoryIds = computed<Set<string>>(/* identical logic to exercises-page's selectedCategoryIds — collects selected category + all descendants from categoryTree() */)

readonly selectedCategoryName = computed<string | null>(/* identical logic to exercises-page's selectedCategoryName */)

readonly filteredExercises = computed<Exercise[]>(() => {
  const q = this.searchQuery().trim().toLowerCase()
  const catIds = this.selectedCategoryIds()
  const diffs = this.selectedDifficulties()
  const types = this.selectedTypes()
  const favs = this.showFavorites()
  const now = new Date()

  return this.allExercises().filter((ex) => {
    if (ex.archived) return false
    if (ex.temporaryBlockUntil && new Date(ex.temporaryBlockUntil) >= now) return false
    if (favs && !ex.favorite) return false
    if (catIds.size > 0 && !ex.categories.some((c) => catIds.has(c.id))) return false
    if (diffs.size > 0 && !diffs.has(ex.difficulty)) return false
    if (types.size > 0 && !types.has(ex.type)) return false
    if (q && !ex.name.toLowerCase().includes(q)) return false
    return true
  })
})

readonly hasActiveFilters = computed(
  () =>
    this.selectedCategoryId() !== null ||
    this.selectedDifficulties().size > 0 ||
    this.selectedTypes().size > 0 ||
    this.showFavorites(),
)
```

Archived and temporarily-blocked Exercises are excluded unconditionally — no toggle to reveal them, unlike `exercises-page`'s "Mostrar archivados" (this page's only purpose is launching a practice, not managing the library — see the grilling session's resolution). `showWarmupOnly`, `selectedPriorities`, `selectedIntensities` from `exercises-page` are deliberately **not** carried over — out of scope per the confirmed reduced filter set.

## Template

```
p-toast
app-quick-practice-duration-dialog
  [(visible)]="showDurationDialog"
  [exercise]="exerciseForDuration()"
  (confirmed)="onDurationConfirmed($event)"

app-index-shell
  titleKey="quick_practice.title"
  subtitleKey="quick_practice.subtitle"
  searchPlaceholderKey="quick_practice.search_placeholder"
  emptyKey="quick_practice.empty"
  emptyFilteredKey="quick_practice.empty_filtered"
  clearFiltersKey="quick_practice.filter.clear"
  newLabelKey=""
  viewGridAriaLabelKey="quick_practice.view_grid"
  viewListAriaLabelKey="quick_practice.view_list"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredExercises().length > 0 || !!selectedExercise()"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  skeletonHeight="56px"
  (viewModeChange)="viewMode.set($event)"
  (searchQueryChange)="searchQuery.set($event)"
  (clearFilters)="clearFilters()"

  div[filters]
    app-filter-section storageNamespace="quick-practice" sectionKey="categories" labelKey="exercise.filter.categories" [summary]="selectedCategoryName()"
      div.category-filter-tree
        @for (node of categoryTree(); track node.id) {
          app-category-filter-node [node]="node" [expanded]="categoryExpanded()" [selectedId]="selectedCategoryId()" [depth]="0"
            (toggleExpand)="onCategoryToggleExpand($event)"
            (selectCategory)="selectedCategoryId.set($event)"
        }

    app-filter-section storageNamespace="quick-practice" sectionKey="difficulty" labelKey="filter.difficulty" [summary]="selectedDifficulties().size || null"
      app-difficulty-filter [selectedDifficulties]="selectedDifficulties()" (difficultyToggled)="onDifficultyToggle($event)"

    app-filter-section storageNamespace="quick-practice" sectionKey="type" labelKey="exercise.filter.type" [summary]="selectedTypes().size || null"
      div.filter-chips
        @for (t of exerciseTypes; track t.value) {
          button.filter-chip.filter-chip--icon [class.filter-chip--active]="selectedTypes().has(t.value)"
            (click)="onTypeToggle(t.value)" [pTooltip]="t.labelKey | translate" tooltipPosition="right" [attr.aria-label]="t.labelKey | translate"
            i [class]="'pi ' + t.icon"
        }

    div.filter-divider

    label.filter-check-row
      p-toggleswitch [ngModel]="showFavorites()" (ngModelChange)="showFavorites.set($event)"
      span  {{ 'exercise.only_favorites' | translate }}

  ng-container[index-content]
    @if (selectedExercise(); as ex) {
      app-exercise-detail [exercise]="ex" [readOnly]="true" (closed)="selectedExercise.set(null)"
    } @else if (viewMode() === 'list') {
      div.exercise-list
        @for (ex of filteredExercises(); track ex.id) {
          app-row-card
            [title]="ex.name"
            [titleIcon]="exerciseTitleIcon(ex)"
            [metaChips]="exerciseMetaChips(ex)"
            [actions]="exerciseActions(ex)"
            (rowClick)="selectedExercise.set(ex)"
        }
    } @else {
      div.exercise-grid
        @for (ex of filteredExercises(); track ex.id) {
          app-grid-card
            [title]="ex.name"
            [titleIcon]="exerciseTitleIcon(ex)"
            [metaChips]="exerciseMetaChips(ex)"
            [actions]="exerciseActions(ex)"
            (cardClick)="selectedExercise.set(ex)"
        }
    }
```

`newLabelKey=""` — no "nuevo" button; this page never creates Exercises. `[dimmed]` is omitted on both cards (always `false` here, unlike `exercises-page`) — every Exercise reaching `filteredExercises()` is already guaranteed non-archived and non-blocked, so there is nothing left to visually mute.

## Interactions

- **`exerciseTitleIcon(ex: Exercise): TitleIcon | null`**: identical to `exercises-page`'s — `{ icon: 'pi pi-star-fill', color: 'var(--warning-color)' }` if `ex.favorite`, else `null`.
- **`exerciseMetaChips(ex: Exercise): MetaChip[]`**: identical to `exercises-page`'s — `[{ label: t.instant('exercise.type_' + ex.type), severity: 'secondary' }, { label: '★'.repeat(ex.difficulty) }]`.
- **`exerciseActions(ex: Exercise): CardAction[]`**: returns, in order:
  1. Ver — `{ icon: 'pi pi-eye', ariaLabel: t.instant('exercise.detail'), tooltip: t.instant('exercise.detail'), onClick: () => this.selectedExercise.set(ex) }` (default `severity: 'secondary'`).
  2. Play — `{ icon: 'pi pi-play', ariaLabel: t.instant('quick_practice.play'), tooltip: t.instant('quick_practice.play'), severity: 'success', onClick: () => this.onPlay(ex) }` — the page's primary action, visually distinguished via `severity: 'success'` (`--success-color`) from Ver's neutral secondary tone, per the Prerequisites change to `CardAction`.
- **`(rowClick)`/`(cardClick)`**: `selectedExercise.set(ex)` — same effect as the explicit Ver action (row/card click = "view", per the confirmed convention; Play is reachable only via its own explicit button, never via a row/card click, to avoid accidentally starting a practice session with a single tap).
- **`onPlay(ex: Exercise): void`**: `this.exerciseForDuration.set(ex); this.showDurationDialog.set(true)` — opens the duration modal (own spec: `specs/ui/quick-practice-duration-dialog.spec.md`, not yet written).
- **`onDurationConfirmed(data: { mode: 'timed' | 'indefinite'; seconds: number }): Promise<void>`**:
  ```ts
  async onDurationConfirmed(data: { mode: 'timed' | 'indefinite'; seconds: number }): Promise<void> {
    const ex = this.exerciseForDuration()
    if (!ex) return
    this.showDurationDialog.set(false)
    try {
      const practice = await this.practiceService.startQuick(ex.id, data)
      void this.router.navigate(['/practices', practice.id, 'execute'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('quick_practice.start_error'),
      })
    } finally {
      this.exerciseForDuration.set(null)
    }
  }
  ```
- **`onCategoryToggleExpand(id: string)`**: identical to `exercises-page`'s — toggles `id` in `categoryExpanded()`.
- **`onDifficultyToggle(value: number)`**: identical to `exercises-page`'s — toggles `value` in `selectedDifficulties()`.
- **`onTypeToggle(value: string)`**: identical to `exercises-page`'s — toggles `value` in `selectedTypes()`.
- **`clearFilters()`**: resets `selectedCategoryId`, `selectedDifficulties`, `selectedTypes`, `showFavorites`, `searchQuery` to their initial empty values.
- **`ngOnInit()`**: `await Promise.all([this.load(), this.loadCategories()])` — identical pattern to `exercises-page`.
- **`load()`**: `this.allExercises.set(await this.exerciseService.getAll({}))`, wrapped in `loading` signal + try/catch → toast `quick_practice.list_load_error` on failure. Identical pattern to `exercises-page`'s `load()`.
- **`loadCategories()`**: `this.categoryTree.set(await this.categoryService.getAll())`, errors swallowed (non-critical — filter panel stays empty). Identical to `exercises-page`'s.

## Layout

```
┌──────────┬──────────────────────────────────────────┐
│          │ Practicar un ejercicio            [≡]     │  ← header de app-index-shell (sin botón "nuevo")
│ Filtros  │ [buscador______________________]          │
│ (240px)  │ ┌────────────────────────────────────────┐ │
│          │ │ fila/tarjeta de ejercicio × n           │ │  ← app-row-card / app-grid-card, acciones [👁][▶]
│          │ │ (o panel de detalle si hay selección)   │ │  ← app-exercise-detail
│          │ └────────────────────────────────────────┘ │
└──────────┴──────────────────────────────────────────┘
```

Estructura general delegada a `app-index-shell` (panel de filtros 240px + área principal) — igual que `exercises-page`.

## Responsive

Delegado a `app-index-shell` (panel de filtros pasa a columna completa bajo 768px) y a `app-row-card`/`app-grid-card` (meta oculta bajo 768px en fila; altura fija 200px en grid bajo 768px). Sin comportamiento responsive adicional propio.

## Loading state

Delegado a `app-index-shell` (`[loading]="loading()"`, `skeletonHeight="56px"`, 5 skeletons por defecto). Error de carga: `messageService.add({ severity: 'error', summary: t.instant('quick_practice.list_load_error') })`.

## Empty states

- **Listado**: delegado a `app-index-shell` — `quick_practice.empty` sin filtros activos ("No hay ejercicios disponibles para practicar ahora mismo — crea uno primero en Biblioteca."), `quick_practice.empty_filtered` con filtros/búsqueda activos ("Ningún ejercicio coincide con los filtros aplicados.").

## CSS classes (component-scoped)

```css
.filter-chip--icon {
  padding: 0 6px;
}

.filter-chip--icon i {
  font-size: 0.85rem;
}

.filter-divider {
  border-top: 1px solid var(--surface-border);
  margin: 16px 0;
}

.filter-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  cursor: pointer;
  user-select: none;
}

.category-filter-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.exercise-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.exercise-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
```

`.filter-chips`/`.filter-chip`/`.filter-chip--active` inherited from the global `.index-shell .filter-chip` selectors (`app-index-shell`, `ViewEncapsulation.None`) — not redeclared here, same as `exercises-page`.

## i18n keys

| Key                                 | Spanish                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------ |
| `quick_practice.title`              | Practicar un ejercicio                                                               |
| `quick_practice.subtitle`           | Elige un ejercicio y empieza a practicarlo ahora mismo, sin necesidad de una rutina. |
| `quick_practice.search_placeholder` | Buscar ejercicio...                                                                  |
| `quick_practice.empty`              | No hay ejercicios disponibles para practicar ahora mismo.                            |
| `quick_practice.empty_filtered`     | Ningún ejercicio coincide con los filtros aplicados.                                 |
| `quick_practice.filter.clear`       | Limpiar filtros                                                                      |
| `quick_practice.view_grid`          | Ver en cuadrícula                                                                    |
| `quick_practice.view_list`          | Ver en lista                                                                         |
| `quick_practice.play`               | Practicar ahora                                                                      |
| `quick_practice.start_error`        | No se pudo iniciar la práctica                                                       |
| `quick_practice.list_load_error`    | No se pudieron cargar los ejercicios                                                 |
| `nav.quick_practice`                | Ejercicio                                                                            |

The following pre-existing keys are reused unchanged: `exercise.filter.categories`, `filter.difficulty`, `exercise.filter.type`, `exercise.type_*` (14 entries), `exercise.only_favorites`, `exercise.detail`.

## Validation

No aplica — página de listado, sin formulario propio.

## Consumers — required changes

**`frontend/src/app/app.routes.ts`**: add a route under the `AppShellComponent` children array, alongside `exercises`/`templates`:

```ts
{ path: 'practices/quick', component: QuickPracticePageComponent },
```

**`frontend/src/app/infrastructure/app-shell.component.ts`** (`buildMenu()`): add a third item to the existing "Practicar" group (`nav.practice`), after `nav.session` and before `nav.history_stats`:

```ts
{
  label: i('nav.practice'),
  styleClass: sc(this.groupActive('/practices', '/history')),
  items: [
    { label: i('nav.session'), routerLink: '/practices' },
    { label: i('nav.quick_practice'), routerLink: '/practices/quick' },  // NEW
    { label: i('nav.history_stats'), routerLink: '/history' },
  ],
},
```

`groupActive('/practices', '/history')` already covers `/practices/quick` (it's a `/practices`-prefixed route, matched via `isActive`'s `startsWith(url + '/')`), so no change needed there.
