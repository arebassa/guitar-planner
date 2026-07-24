# ExercisesPage

## Metadata

- **Type**: page
- **Selector**: `app-exercises-page`
- **File**: `frontend/src/app/infrastructure/exercises/exercises-page.component.ts`
- **Route**: `/exercises`
- **Sub-components modified**:
  - `ExerciseListComponent` — `exercises/exercise-list.component.ts` (reescrito a estilo tarjeta)
  - `CategoryFilterNodeComponent` (NUEVO) — `exercises/category-filter-node.component.ts`

## Purpose

Página de biblioteca de ejercicios con panel lateral de filtros (categoría, dificultad, tipo, prioridad, toggles) y lista de tarjetas en el área principal.

## State — ExercisesPageComponent

- `allExercises = signal<Exercise[]>([])` — todos los ejercicios cargados sin filtros
- `loading = signal(true)`
- `categoryTree = signal<CategoryTreeNode[]>([])` — árbol de categorías para el filtro
- `selectedCategoryId = signal<string | null>(null)` — nodo seleccionado en el árbol (null = todas)
- `categoryExpanded = signal<Set<string>>(new Set())` — nodos del árbol de categorías expandidos
- `categoriesSectionCollapsed = signal<boolean>(localStorage.getItem('exercises.categoriesSectionCollapsed') === 'true')` — si la sección "Categorías" del panel de filtros está plegada. Inicializado desde `localStorage`; `false` (expandida) cuando la clave no existe o tiene cualquier otro valor.
- `selectedDifficulties = signal<Set<number>>(new Set())` — dificultades marcadas (vacío = todas)
- `selectedTypes = signal<Set<string>>(new Set())` — tipos marcados (vacío = todos)
- `selectedPriorities = signal<Set<string | null>>(new Set())` — prioridades marcadas (vacío = todas)
- `selectedIntensities = signal<Set<number>>(new Set())` — intensidades físicas marcadas (vacío = todas)
- `showWarmupOnly = signal(false)` — muestra solo ejercicios de calentamiento
- `showArchived = signal(false)`
- `showFavorites = signal(false)`
- `searchQuery = signal('')`
- `selectedExercise = signal<Exercise | null>(null)` — ejercicio cuyo detalle se muestra
- `exerciseService = inject(ExerciseService)`
- `categoryService = inject(CategoryService)`
- `router = inject(Router)`
- `messageService = inject(MessageService)`
- `translateService = inject(TranslateService)`
- `showTypeDialog: boolean` — variable local (no signal) para el dialog de tipo

### selectedCategoryIds (computed)

```typescript
selectedCategoryIds = computed<Set<string>>(() => {
  const id = this.selectedCategoryId()
  if (!id) return new Set<string>()
  const result = new Set<string>()
  const collect = (nodes: CategoryTreeNode[], include: boolean): void => {
    for (const node of nodes) {
      const hit = include || node.id === id
      if (hit) result.add(node.id)
      collect(node.children, hit)
    }
  }
  collect(this.categoryTree(), false)
  return result
})
```

### filteredExercises (computed)

```typescript
filteredExercises = computed<Exercise[]>(() => {
  const q = this.searchQuery().trim().toLowerCase()
  const catIds = this.selectedCategoryIds()
  const diffs = this.selectedDifficulties()
  const types = this.selectedTypes()
  const pris = this.selectedPriorities()
  const ints = this.selectedIntensities()
  const warmup = this.showWarmupOnly()
  const archived = this.showArchived()
  const favs = this.showFavorites()

  return this.allExercises().filter((ex) => {
    if (!archived && ex.archived) return false
    if (favs && !ex.favorite) return false
    if (warmup && !ex.isWarmup) return false
    if (catIds.size > 0 && !ex.categories.some((c) => catIds.has(c.id))) return false
    if (diffs.size > 0 && !diffs.has(ex.difficulty)) return false
    if (types.size > 0 && !types.has(ex.type)) return false
    if (pris.size > 0 && !pris.has(ex.manualPriority ?? null)) return false
    if (ints.size > 0 && !ints.has(ex.physicalIntensity)) return false
    if (q && !ex.name.toLowerCase().includes(q)) return false
    return true
  })
})
```

### selectedCategoryName (computed)

```typescript
selectedCategoryName = computed<string | null>(() => {
  const id = this.selectedCategoryId()
  if (!id) return null
  const find = (nodes: CategoryTreeNode[]): string | null => {
    for (const node of nodes) {
      if (node.id === id) return node.name
      const found = find(node.children)
      if (found) return found
    }
    return null
  }
  return find(this.categoryTree())
})
```

Usado para mostrar el nombre de la categoría activa en el título de la sección "Categorías" cuando está plegada.

### hasActiveFilters (computed)

```typescript
hasActiveFilters = computed(
  () =>
    this.selectedCategoryId() !== null ||
    this.selectedDifficulties().size > 0 ||
    this.selectedTypes().size > 0 ||
    this.selectedPriorities().size > 0 ||
    this.selectedIntensities().size > 0 ||
    this.showWarmupOnly() ||
    this.showArchived() ||
    this.showFavorites(),
)
```

### Constants

```typescript
readonly exerciseTypes = [
  { value: 'free',              labelKey: 'exercise.type_free',              icon: 'pi-pencil' },
  { value: 'strumming',         labelKey: 'exercise.type_strumming',         icon: 'pi-wave-pulse' },
  { value: 'chord_changes',     labelKey: 'exercise.type_chord_changes',     icon: 'pi-arrows-h' },
  { value: 'chord_progression', labelKey: 'exercise.type_chord_progression', icon: 'pi-list' },
  { value: 'scales',            labelKey: 'exercise.type_scales',            icon: 'pi-sort-alt' },
  { value: 'repertoire',        labelKey: 'exercise.type_repertoire',        icon: 'pi-book' },
]

readonly priorityOptions: { value: string | null; labelKey: string; chipLabel: string }[] = [
  { value: null,     labelKey: 'exercise.priority_none',   chipLabel: '—' },
  { value: 'low',    labelKey: 'exercise.priority_low',    chipLabel: 'Baja' },
  { value: 'normal', labelKey: 'exercise.priority_normal', chipLabel: 'Normal' },
  { value: 'high',   labelKey: 'exercise.priority_high',   chipLabel: 'Alta' },
]

readonly difficultyValues = [1, 2, 3, 4, 5]

readonly intensityValues = [0, 1, 2, 3, 4, 5]
```

## State — CategoryFilterNodeComponent

- `node = input.required<CategoryTreeNode>()`
- `expanded = input.required<Set<string>>()`
- `selectedId = input<string | null>(null)`
- `depth = input<number>(0)`
- `toggleExpand = output<string>()` — emite el `id` del nodo
- `selectCategory = output<string | null>()` — emite el `id` seleccionado, o `null` para deseleccionar
- `isExpanded = computed(() => this.expanded().has(this.node().id))`
- `isSelected = computed(() => this.selectedId() === this.node().id)`

## Template — ExercisesPageComponent

```
app-exercise-type-select-dialog
  [(visible)]: showTypeDialog
  (typeSelected): onTypeSelected($event)

p-toast
p-confirmdialog

div.exercises-layout
  aside.filter-panel

    div.filter-section
      span.clear-link [class.active]: hasActiveFilters()
        (click): clearFilters()
        {{ 'exercise.filter.clear' | translate }}

    div.filter-section
      div.filter-section-header role="button" tabindex="0"
        [attr.aria-expanded]: !categoriesSectionCollapsed()
        (click): onToggleCategoriesSection()
        (keydown.enter): onToggleCategoriesSection()
        span.filter-section-title
          @if categoriesSectionCollapsed() && selectedCategoryName()
            {{ 'exercise.filter.categories_with_selection' | translate: { name: selectedCategoryName() } }}
          @else
            {{ 'exercise.filter.categories' | translate }}
        i.pi.section-chevron
          [class.pi-chevron-right]: categoriesSectionCollapsed()
          [class.pi-chevron-down]: !categoriesSectionCollapsed()
      @if !categoriesSectionCollapsed()
        div.category-filter-tree
          @for node of categoryTree(); track node.id
            app-category-filter-node
              [node]: node
              [expanded]: categoryExpanded()
              [selectedId]: selectedCategoryId()
              [depth]: 0
              (toggleExpand): onCategoryToggleExpand($event)
              (selectCategory): selectedCategoryId.set($event)

    div.filter-section
      span.filter-section-title: {{ 'exercise.filter.difficulty' | translate }}
      app-difficulty-filter
        [selectedDifficulties]: selectedDifficulties()
        (difficultyToggled): onDifficultyToggle($event)

    div.filter-section
      span.filter-section-title: {{ 'exercise.filter.type' | translate }}
      div.filter-chips
        @for t of exerciseTypes; track t.value
          button.filter-chip.filter-chip--icon type="button"
            [class.filter-chip--active]: selectedTypes().has(t.value)
            (click): onTypeToggle(t.value)
            [pTooltip]: t.labelKey | translate
            tooltipPosition="right"
            [attr.aria-label]: t.labelKey | translate
            i [class]="'pi ' + t.icon"

    div.filter-section
      span.filter-section-title: {{ 'exercise.filter.priority' | translate }}
      div.filter-chips
        @for p of priorityOptions; track p.labelKey
          button.filter-chip type="button"
            [class.filter-chip--active]: selectedPriorities().has(p.value)
            (click): onPriorityToggle(p.value)
            {{ p.chipLabel }}

    div.filter-section
      span.filter-section-title: {{ 'exercise.filter.intensity' | translate }}
      div.filter-chips
        @for v of intensityValues; track v
          button.filter-chip type="button"
            [class.filter-chip--active]: selectedIntensities().has(v)
            (click): onIntensityToggle(v)
            [pTooltip]: 'exercise.physical_intensity.' + v | translate
            tooltipPosition="right"
            {{ v }}

    div.filter-divider

    label.filter-check-row
      p-toggleswitch
        [ngModel]: showWarmupOnly()
        (ngModelChange): showWarmupOnly.set($event)
      span {{ 'exercise.filter.warmup_only' | translate }}

    div.filter-divider

    label.filter-check-row
      p-toggleswitch
        [ngModel]: showArchived()
        (ngModelChange): showArchived.set($event)
      span {{ 'exercise.show_archived' | translate }}

    label.filter-check-row
      p-toggleswitch
        [ngModel]: showFavorites()
        (ngModelChange): showFavorites.set($event)
      span {{ 'exercise.only_favorites' | translate }}

  div.main-area

    div.page-header
      div.header-text
        h1.page-title: {{ 'exercise.title' | translate }}
        p.page-subtitle: {{ 'exercise.subtitle' | translate }}
      p-button icon="pi pi-plus"
        [label]: 'exercise.add' | translate
        (onClick): showTypeDialog = true

    div.search-bar
      input[pInputText].search-input
        [placeholder]: 'exercise.search_placeholder' | translate
        [value]: searchQuery()
        (input): searchQuery.set($any($event.target).value)

    @if selectedExercise()
      app-exercise-detail
        [exercise]: selectedExercise()!
        (closed): selectedExercise.set(null)

    @else if loading()
      div.skeleton-list
        p-skeleton height="56px" styleClass="w-full"   // × 3
        p-skeleton height="56px" styleClass="w-full"
        p-skeleton height="56px" styleClass="w-full"

    @else if filteredExercises().length === 0
      p-message severity="info"
        [text]: hasActiveFilters() || searchQuery()
          ? ('exercise.empty_filtered' | translate)
          : ('exercise.empty' | translate)

    @else
      app-exercise-list
        [exercises]: filteredExercises()
        (selected): selectedExercise.set($event)
        (editRequested): onEdit($event)
        (archived): onArchive($event)
        (duplicated): onDuplicate($event)
```

## Template — CategoryFilterNodeComponent

```
div.filter-node
  div.filter-node__row
    [class.selected]: isSelected()
    [style.padding-left.px]: depth() * 16
    (click): onRowClick()

    i.pi.node-chevron
      [class.invisible]: node().children.length === 0
      [class.pi-chevron-right]: !isExpanded()
      [class.pi-chevron-down]: isExpanded()
      (click): onChevronClick($event)

    span.node-name {{ node().name }}

  @if isExpanded() && node().children.length > 0
    div.filter-children
      @for child of node().children; track child.id
        app-category-filter-node
          [node]: child
          [expanded]: expanded()
          [selectedId]: selectedId()
          [depth]: depth() + 1
          (toggleExpand): toggleExpand.emit($event)
          (selectCategory): selectCategory.emit($event)
```

## Template — ExerciseListComponent (reescrito, card style)

```
div.card-list
  @for ex of exercises; track ex.id
    div.exercise-card [class.archived]: ex.archived
      div.exercise-card__row
        div.exercise-card__name
          span.exercise-name {{ ex.name }}
          @if ex.favorite
            i.pi.pi-star-fill.favorite-icon
        div.exercise-card__meta
          p-tag
            [value]: 'exercise.type_' + ex.type | translate
            severity="secondary"
          div.difficulty-stars
            @for i of [1,2,3,4,5]; track i
              span [class.star-on]: i <= ex.difficulty [class.star-off]: i > ex.difficulty ★
        div.exercise-card__actions (click): $event.stopPropagation()
          p-button [text]="true" icon="pi pi-eye"
            [ariaLabel]: 'exercise.detail' | translate
            (onClick): selected.emit(ex)
          p-button [text]="true" icon="pi pi-pencil"
            [ariaLabel]: 'exercise.edit_btn' | translate
            (onClick): editRequested.emit(ex)
          p-button [text]="true" icon="pi pi-copy"
            [ariaLabel]: 'exercise.duplicate' | translate
            (onClick): duplicated.emit(ex.id)
          @if !ex.archived
            p-button [text]="true" severity="danger" icon="pi pi-inbox"
              [ariaLabel]: 'exercise.archive' | translate
              (onClick): archived.emit(ex.id)
```

`ExerciseListComponent` mantiene su interfaz actual (`@Input() exercises`, `@Output() selected/editRequested/archived/duplicated`) — solo cambia la plantilla y estilos.

## Interactions — ExercisesPageComponent

- **ngOnInit()**: llama `load()` y `loadCategories()` en paralelo (sin await entre ellas)
- **load()**: `loading.set(true)` → `allExercises.set(await exerciseService.getAll({}))` → `loading.set(false)`. On error: `messageService.add({ severity: 'error', summary: t.instant('exercise.list_load_error') })`
- **loadCategories()**: `categoryTree.set(await categoryService.getAll())`
- **onTypeSelected(type)**: `router.navigate(['/exercises', 'new', type])`
- **onEdit(ex)**: `router.navigate(['/exercises', ex.id, 'edit'])`
- **onArchive(id)**: `await exerciseService.archive(id)` → `allExercises.set(await exerciseService.getAll({}))`
- **onDuplicate(id)**: `await exerciseService.duplicate(id)` → `allExercises.set(await exerciseService.getAll({}))`
- **onCategoryToggleExpand(id)**: crea `new Set(categoryExpanded())`; si contiene id lo elimina, si no lo añade; `categoryExpanded.set(newSet)`
- **onToggleCategoriesSection()**: `const next = !categoriesSectionCollapsed()` → `categoriesSectionCollapsed.set(next)` → `localStorage.setItem('exercises.categoriesSectionCollapsed', String(next))`. No afecta a `selectedCategoryId` ni a `categoryExpanded` — el filtro activo y el estado de expansión de los nodos del árbol se conservan mientras la sección está plegada.
- **onDifficultyToggle(d)**: crea `new Set(selectedDifficulties())`; si contiene d lo elimina, si no lo añade; `selectedDifficulties.set(newSet)`. Vinculado al `(click)` del chip de dificultad.
- **onTypeToggle(t)**: mismo patrón con `selectedTypes`. Vinculado al `(click)` del chip de tipo.
- **onPriorityToggle(p)**: mismo patrón con `selectedPriorities`. Vinculado al `(click)` del chip de prioridad.
- **onIntensityToggle(v)**: mismo patrón con `selectedIntensities`. Vinculado al `(click)` del chip de intensidad.
- **clearFilters()**: `selectedCategoryId.set(null)`, `selectedDifficulties.set(new Set())`, `selectedTypes.set(new Set())`, `selectedPriorities.set(new Set())`, `selectedIntensities.set(new Set())`, `showWarmupOnly.set(false)`, `showArchived.set(false)`, `showFavorites.set(false)`, `searchQuery.set('')`

## Interactions — CategoryFilterNodeComponent

- **onRowClick()**: si `isSelected()` → `selectCategory.emit(null)`; si no → `selectCategory.emit(node().id)`
- **onChevronClick($event)**: `$event.stopPropagation()` → `toggleExpand.emit(node().id)`

## Layout

### Page structure

`div.exercises-layout`: `display: flex`, `flex-direction: row`, `gap: 0`, `min-height: calc(100vh - var(--topnav-height, 56px))`. Sin `max-width` propio.

### Left panel (filter)

`aside.filter-panel`: `width: 240px`, `flex-shrink: 0`, `background: var(--surface-card)`, `border-right: 1px solid var(--surface-border)`, `padding: 16px`, `position: sticky`, `top: var(--topnav-height, 56px)`, `align-self: flex-start`, `max-height: calc(100vh - var(--topnav-height, 56px))`, `overflow-y: auto`.

### Main area

`div.main-area`: `flex: 1`, `min-width: 0`, `display: flex`, `flex-direction: column`, `gap: 20px`, `padding: 24px`.

### Page header

`div.page-header`: `display: flex`, `align-items: flex-start`, `justify-content: space-between`, `gap: 16px`.

### Card row

`div.exercise-card__row`: `display: flex`, `align-items: center`, `gap: 12px`, `padding: 12px 16px`.

## Responsive

| Element                 | Mobile (< 768px)                                                                                    | Desktop (≥ 768px)      |
| ----------------------- | --------------------------------------------------------------------------------------------------- | ---------------------- |
| `.exercises-layout`     | `flex-direction: column`                                                                            | `flex-direction: row`  |
| `.filter-panel`         | `width: 100%`, `position: static`, `border-bottom: 1px solid var(--surface-border)`, `height: auto` | `width: 240px`, sticky |
| `.category-filter-tree` | visible                                                                                             | visible                |
| `.main-area`            | `padding: 16px`                                                                                     | `padding: 24px`        |
| `.page-header`          | `flex-direction: column`, `gap: 12px`                                                               | `flex-direction: row`  |
| `.exercise-card__meta`  | `display: none`                                                                                     | visible                |

## Loading state

Mientras `loading()` es `true` y `!selectedExercise()`: 3 filas `p-skeleton` con `height="56px"` y `styleClass="w-full"` dentro de `div.skeleton-list` (`display: flex; flex-direction: column; gap: 8px`).

Error de carga: `p-toast severity="error"` con `summary: 'exercise.list_load_error'`. La lista queda vacía.

## Empty states

- **Sin ejercicios y sin filtro activo**: `p-message severity="info"` con `'exercise.empty'`. El botón de crear está en la cabecera de la página.
- **Filtro activo o búsqueda sin resultados**: `p-message severity="info"` con `'exercise.empty_filtered'`.

## CSS classes — ExercisesPageComponent (scoped)

```css
.exercises-layout {
  display: flex;
  min-height: calc(100vh - var(--topnav-height, 56px));
}

.filter-panel {
  width: 240px;
  flex-shrink: 0;
  padding: 24px 20px;
  position: sticky;
  top: var(--topnav-height, 56px);
  align-self: flex-start;
  height: calc(100vh - var(--topnav-height, 56px));
  overflow-y: auto;
}

.filter-section {
  margin-bottom: 20px;
}

.filter-section-title {
  display: block;
  font-size: var(--text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-color-secondary);
  margin-bottom: 8px;
}

.filter-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
}

.filter-section-header .filter-section-title {
  margin-bottom: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-chevron {
  font-size: 11px;
  color: var(--text-color-secondary);
  flex-shrink: 0;
}

.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.filter-chip {
  height: 28px;
  padding: 0 8px;
  min-width: 32px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}

.filter-chip:hover:not(.filter-chip--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.filter-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}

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

.clear-link {
  display: block;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  cursor: pointer;
  margin-bottom: 16px;
  background: none;
  border: none;
  padding: 0;
  font-family: inherit;
}

.clear-link.active {
  color: var(--primary-color);
  font-weight: 600;
}

.category-filter-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.main-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.header-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.page-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
}

.page-subtitle {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.search-bar {
  display: flex;
}

.search-input {
  width: 100%;
}

.skeleton-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

@media (max-width: 767px) {
  .exercises-layout {
    flex-direction: column;
  }

  .filter-panel {
    width: 100%;
    position: static;
    border-bottom: 1px solid var(--surface-border);
    height: auto;
  }

  .main-area {
    padding: 16px;
  }

  .page-header {
    flex-direction: column;
    gap: 12px;
  }
}
```

## CSS classes — CategoryFilterNodeComponent (scoped)

```css
.filter-node__row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background 0.1s;
}

.filter-node__row:hover {
  background: var(--surface-hover);
}

.filter-node__row.selected {
  background: var(--primary-color);
  color: var(--primary-color-text);
}

.filter-node__row.selected .node-name {
  color: var(--primary-color-text);
}

.filter-node__row.selected .node-chevron {
  color: var(--primary-color-text);
}

.node-chevron {
  font-size: 11px;
  color: var(--text-color-secondary);
  flex-shrink: 0;
  width: 14px;
  text-align: center;
}

.invisible {
  visibility: hidden;
}

.node-name {
  font-size: var(--text-sm);
  color: var(--text-color);
  flex: 1;
}

.filter-children {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 16px;
}
```

## CSS classes — ExerciseListComponent (scoped)

```css
.card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.exercise-card {
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  background: var(--surface-card);
  overflow: hidden;
}

.exercise-card.archived {
  opacity: 0.55;
}

.exercise-card__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
}

.exercise-card__name {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.exercise-name {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.favorite-icon {
  color: var(--warning-color);
  font-size: 13px;
  flex-shrink: 0;
}

.exercise-card__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.difficulty-stars {
  font-size: 13px;
}

.star-on {
  color: var(--warning-color);
}

.star-off {
  color: var(--surface-border);
}

.exercise-card__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .exercise-card__meta {
    display: none;
  }
}
```

## i18n keys

| Key                                         | Spanish                              |
| ------------------------------------------- | ------------------------------------ |
| `exercise.subtitle`                         | Gestiona tu biblioteca de ejercicios |
| `exercise.search_placeholder`               | Buscar ejercicio...                  |
| `exercise.empty_filtered`                   | No hay ejercicios con estos filtros. |
| `exercise.list_load_error`                  | Error al cargar los ejercicios       |
| `exercise.filter.clear`                     | Limpiar filtros                      |
| `exercise.filter.categories`                | Categorías                           |
| `exercise.filter.categories_with_selection` | Categorías: {{name}}                 |
| `exercise.filter.difficulty`                | Dificultad                           |
| `exercise.filter.type`                      | Tipo                                 |
| `exercise.filter.priority`                  | Prioridad                            |
| `exercise.filter.intensity`                 | Intensidad física                    |
| `exercise.filter.warmup_only`               | Solo calentamiento                   |

Claves ya existentes reutilizadas (no añadir): `exercise.title`, `exercise.add`, `exercise.show_archived`, `exercise.only_favorites`, `exercise.empty`, `exercise.type_*`, `exercise.priority_*`, `exercise.detail`, `exercise.edit_btn`, `exercise.duplicate`, `exercise.archive`.

## Validation

No aplica — esta página no contiene formulario de edición.
