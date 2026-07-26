# ExercisesPageComponent

Rewrites the previous version of this spec (already partly stale — predated the shared `app-filter-section`/`app-category-filter-node` components it now correctly uses). This rewrite covers only what changes in this session (list/grid rendering, page shell) per ADR-0061; `app-category-filter-node`, `app-filter-section`, `app-difficulty-filter`, `app-exercise-type-select-dialog`, and `app-exercise-detail` are pre-existing, unchanged, and not re-specified here — see their own files.

## Metadata

- **Type**: list-page
- **Selector**: `app-exercises-page`
- **File**: `frontend/src/app/infrastructure/exercises/exercises-page.component.ts`
- **Route**: `/exercises`
- **Files removed by this spec**: `frontend/src/app/infrastructure/exercises/exercise-list.component.ts` and its `.spec.ts` — `ExerciseListComponent`'s entire responsibility moves to `app-row-card` (list mode) plus `app-grid-card` (new grid mode) driven by `exerciseTitleIcon`/`exerciseMetaChips`/`exerciseActions` on `ExercisesPageComponent` itself.

## Purpose

Página de listado de ejercicios — primer consumidor de `app-index-shell`/`app-row-card`/`app-grid-card` fuera de `/library/*`. Gana un modo grid que no tenía. "Ver" no navega: sustituye la lista/grid por un panel de detalle inline (`app-exercise-detail`), sin cambiar la URL — comportamiento preexistente, sin cambios. Ver ADR-0061.

## State

Sin cambios respecto a la implementación actual, salvo el nuevo `viewMode`:

```ts
readonly allExercises = signal<Exercise[]>([])
readonly loading = signal(true)
readonly categoryTree = signal<CategoryTreeNode[]>([])
readonly selectedCategoryId = signal<string | null>(null)
readonly categoryExpanded = signal<Set<string>>(new Set())
readonly selectedDifficulties = signal<Set<number>>(new Set())
readonly selectedTypes = signal<Set<string>>(new Set())
readonly selectedPriorities = signal<Set<ManualPriority | null>>(new Set())
readonly selectedIntensities = signal<Set<number>>(new Set())
readonly showWarmupOnly = signal(false)
readonly showArchived = signal(false)
readonly showFavorites = signal(false)
readonly searchQuery = signal('')
readonly selectedExercise = signal<Exercise | null>(null)
readonly viewMode = signal<'list' | 'grid'>('list')   // NEW

showTypeDialog = false

readonly exerciseTypes = [ /* 14 entries: value/labelKey/icon — unchanged, see current file */ ]
readonly priorityOptions = [ /* 4 entries: value/labelKey/chipLabel — unchanged */ ]
readonly intensityValues = [0, 1, 2, 3, 4, 5]

readonly selectedCategoryIds = computed<Set<string>>(/* unchanged — collects the selected category + all descendants */)
readonly selectedCategoryName = computed<string | null>(/* unchanged */)

readonly filteredExercises = computed<Exercise[]>(/* unchanged filter logic: archived/favorite/warmup/category/difficulty/type/priority/intensity/search */)

readonly hasActiveFilters = computed(/* unchanged — same 8 conditions */)
```

Injected: `Router`, `ExerciseService`, `CategoryService`, `MessageService`, `ConfirmationService`, `TranslateService` — unchanged.

## Template

```
app-exercise-type-select-dialog [(visible)]="showTypeDialog" (typeSelected)="onTypeSelected($event)"
p-toast
p-confirmdialog

app-index-shell
  titleKey="exercise.title"
  subtitleKey="exercise.subtitle"
  searchPlaceholderKey="exercise.search_placeholder"
  emptyKey="exercise.empty"
  emptyFilteredKey="exercise.empty_filtered"
  clearFiltersKey="exercise.filter.clear"
  newLabelKey="exercise.add"
  viewGridAriaLabelKey="exercise.view_grid"
  viewListAriaLabelKey="exercise.view_list"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredExercises().length > 0 || !!selectedExercise()"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  skeletonHeight="56px"
  (viewModeChange)="viewMode.set($event)"
  (searchQueryChange)="searchQuery.set($event)"
  (clearFilters)="clearFilters()"
  (create)="showTypeDialog = true"

  div[filters]
    app-filter-section storageNamespace="exercises" sectionKey="categories" labelKey="exercise.filter.categories" [summary]="selectedCategoryName()"
      div.category-filter-tree
        @for (node of categoryTree(); track node.id) {
          app-category-filter-node [node]="node" [expanded]="categoryExpanded()" [selectedId]="selectedCategoryId()" [depth]="0"
            (toggleExpand)="onCategoryToggleExpand($event)"
            (selectCategory)="selectedCategoryId.set($event)"
        }

    app-filter-section storageNamespace="exercises" sectionKey="difficulty" labelKey="filter.difficulty" [summary]="selectedDifficulties().size || null"
      app-difficulty-filter [selectedDifficulties]="selectedDifficulties()" (difficultyToggled)="onDifficultyToggle($event)"

    app-filter-section storageNamespace="exercises" sectionKey="type" labelKey="exercise.filter.type" [summary]="selectedTypes().size || null"
      div.filter-chips
        @for (t of exerciseTypes; track t.value) {
          button.filter-chip.filter-chip--icon [class.filter-chip--active]="selectedTypes().has(t.value)"
            (click)="onTypeToggle(t.value)" [pTooltip]="t.labelKey | translate" tooltipPosition="right" [attr.aria-label]="t.labelKey | translate"
            i [class]="'pi ' + t.icon"
        }

    app-filter-section storageNamespace="exercises" sectionKey="priority" labelKey="exercise.filter.priority" [summary]="selectedPriorities().size || null"
      div.filter-chips
        @for (p of priorityOptions; track p.labelKey) {
          button.filter-chip [class.filter-chip--active]="selectedPriorities().has(p.value)" (click)="onPriorityToggle(p.value)"  {{ p.chipLabel }}
        }

    app-filter-section storageNamespace="exercises" sectionKey="intensity" labelKey="exercise.filter.intensity" [summary]="selectedIntensities().size || null"
      div.filter-chips
        @for (v of intensityValues; track v) {
          button.filter-chip [class.filter-chip--active]="selectedIntensities().has(v)" (click)="onIntensityToggle(v)"
            [pTooltip]="'exercise.physical_intensity.' + v | translate" tooltipPosition="right"   {{ v }}
        }

    div.filter-divider

    label.filter-check-row
      p-toggleswitch [ngModel]="showWarmupOnly()" (ngModelChange)="showWarmupOnly.set($event)"
      span  {{ 'exercise.filter.warmup_only' | translate }}

    div.filter-divider

    label.filter-check-row
      p-toggleswitch [ngModel]="showArchived()" (ngModelChange)="showArchived.set($event)"
      span  {{ 'exercise.show_archived' | translate }}

    label.filter-check-row
      p-toggleswitch [ngModel]="showFavorites()" (ngModelChange)="showFavorites.set($event)"
      span  {{ 'exercise.only_favorites' | translate }}

  ng-container[index-content]
    @if (selectedExercise(); as ex) {
      app-exercise-detail [exercise]="ex" (closed)="selectedExercise.set(null)"
    } @else if (viewMode() === 'list') {
      div.exercise-list
        @for (ex of filteredExercises(); track ex.id) {
          app-row-card
            [title]="ex.name"
            [titleIcon]="exerciseTitleIcon(ex)"
            [metaChips]="exerciseMetaChips(ex)"
            [actions]="exerciseActions(ex)"
            [dimmed]="ex.archived"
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
            [dimmed]="ex.archived"
            (cardClick)="selectedExercise.set(ex)"
        }
    }
```

## Interactions

Todas las interacciones existentes (`onTypeSelected`, `onEdit`, `confirmArchive`, `confirmDelete`, `onDuplicate`, `onCategoryToggleExpand`, `onDifficultyToggle`, `onTypeToggle`, `onPriorityToggle`, `onIntensityToggle`, `clearFilters`, `load`, `loadCategories`) **sin cambios** — ver el fichero actual para su implementación exacta, no se toca ninguna.

**Nuevas** (reemplazan lo que antes vivía dentro de `ExerciseListComponent`):

- **`exerciseTitleIcon(ex: Exercise): TitleIcon | null`**: devuelve `{ icon: 'pi pi-star-fill', color: 'var(--warning-color)' }` si `ex.favorite`, si no `null`.
- **`exerciseMetaChips(ex: Exercise): MetaChip[]`**: devuelve `[{ label: t.instant('exercise.type_' + ex.type), severity: 'secondary' }, { label: '★'.repeat(ex.difficulty) }]` — la dificultad se simplifica a texto plano con solo las estrellas rellenas (sin las vacías, sin color de aviso), igual que `library-chords-page.stars()`.
- **`exerciseActions(ex: Exercise): CardAction[]`**: devuelve, en orden: ver (`pi pi-eye`, `exercise.detail`, `onClick: () => selectedExercise.set(ex)` — mismo efecto que `rowClick`/`cardClick`), editar (`pi pi-pencil`, `exercise.edit_btn`, `onClick: () => onEdit(ex)`), duplicar (`pi pi-copy`, `exercise.duplicate`, `onClick: () => void onDuplicate(ex.id)`), archivar (`pi pi-inbox`, `exercise.archive`, `severity: 'danger'`, `onClick: () => confirmArchive(ex.id)` — **solo si `!ex.archived`**, omitido del array si no), eliminar (`pi pi-trash`, `exercise.delete_btn`, `severity: 'danger'`, `onClick: () => confirmDelete(ex.id)`).
- **`(rowClick)`/`(cardClick)`**: `selectedExercise.set(ex)` — idéntico efecto que la acción "ver", coherente con el resto del sistema (clic en toda la fila/tarjeta = misma acción que el botón "ver" explícito).
- **`[hasItems]` del shell**: `filteredExercises().length > 0 || !!selectedExercise()` — evita que el shell muestre el mensaje de "vacío" si el usuario tiene el panel de detalle abierto y, mientras tanto, cambia un filtro que deja la lista subyacente vacía (el panel de detalle no depende de `filteredExercises()`). Ver `specs/ui/index-shell.spec.md`'s Interactions.
- **`(create)`**: `showTypeDialog = true` — sin cambios, ya era así.

## Layout

Estructura general delegada a `app-index-shell` (panel de filtros 240px + área principal). Dentro del área principal, `.exercise-list`/`.exercise-grid` reemplazan el `<app-exercise-list>` anterior:

```
┌──────────┬────────────────────────────────────────┐
│          │ Ejercicios                    [≡][+ Nuevo] │  ← header de app-index-shell
│ Filtros  │ [buscador______________________]        │
│ (240px)  │ ┌──────────────────────────────────────┐ │
│          │ │ fila/tarjeta de ejercicio × n         │ │  ← app-row-card / app-grid-card
│          │ │ (o panel de detalle si hay selección) │ │  ← app-exercise-detail
│          │ └──────────────────────────────────────┘ │
└──────────┴────────────────────────────────────────┘
```

## Responsive

Delegado a `app-index-shell` (panel de filtros pasa a columna completa bajo 768px) y a `app-row-card`/`app-grid-card` (meta oculta bajo 768px en fila; altura fija 200px en grid bajo 768px). Sin comportamiento responsive adicional propio de esta página.

## Loading state

Delegado a `app-index-shell` (`[loading]="loading()"`, `skeletonHeight="56px"`, 5 skeletons por defecto). Error de carga: `messageService.add({ severity: 'error', summary: t.instant('exercise.list_load_error') })` — sin cambios.

## Empty states

Delegado a `app-index-shell` — `exercise.empty` sin filtros activos, `exercise.empty_filtered` con filtros o búsqueda activos. Sin cambios de texto/lógica, solo de mecanismo (antes `p-message` inline en la página, ahora dentro del shell).

## CSS classes (component-scoped)

Se eliminan `.exercise-card`, `.exercise-card__*`, `.exercise-name`, `.favorite-icon`, `.difficulty-stars`, `.star-on`, `.star-off` (vivían en `ExerciseListComponent`, ahora eliminado — su equivalente visual lo posee `app-row-card`/`app-grid-card`). Se eliminan también del propio `ExercisesPageComponent` las clases que dejan de usarse por delegar en `app-index-shell`: `.exercises-layout`, `.filter-panel`, `.clear-filters-row`, `.clear-link`, `.clear-link.active`, `.main-area`, `.page-header`, `.header-text`, `.page-title`, `.page-subtitle`, `.search-bar`, `.search-input`, `.skeleton-list`.

Permanecen (contenido proyectado en `[filters]`, estilo global ya heredado de `.index-shell .filter-chip` pero con algunos matices propios de esta página) y se añaden dos nuevas:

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

`.filter-chips`/`.filter-chip`/`.filter-chip--active` ya no se declaran localmente — se heredan de los selectores globales `.index-shell .filter-chip` etc. definidos en `app-index-shell` (`ViewEncapsulation.None`, ver `specs/ui/index-shell.spec.md`), igual que ya ocurría con `.library-index-shell .filter-chip` antes del rename.

## i18n keys

| Key                  | Spanish           |
| -------------------- | ----------------- |
| `exercise.view_grid` | Ver en cuadrícula |
| `exercise.view_list` | Ver en lista      |

Únicas claves nuevas — el resto (`exercise.title`, `exercise.subtitle`, `exercise.type_*`, `exercise.detail`, `exercise.edit_btn`, `exercise.duplicate`, `exercise.archive`, `exercise.delete_btn`, etc.) ya existen y no cambian.

## Validation

No aplica — página de listado, sin formulario propio.
