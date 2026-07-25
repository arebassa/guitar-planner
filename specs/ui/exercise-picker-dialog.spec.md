# Exercise Picker Dialog

## Metadata

- **Type**: dialog component
- **Selector**: app-exercise-picker-dialog
- **File**: frontend/src/app/infrastructure/shared/exercise-picker-dialog.component.ts
- **Sub-components used**:
  - `DifficultyFilterComponent` — `shared/difficulty-filter.component.ts` (replaces the old numeric `1..5` chip filter; ver `specs/ui/difficulty-filter.spec.md`)

## Purpose

Reusable modal dialog that lets the user search, filter, and select a single Exercise from the full library.

## State

- `visible = input.required<boolean>()` — controls dialog visibility
- `visibleChange = output<boolean>()` — emits `false` when dialog closes without selection
- `exerciseSelected = output<ExercisePickerResult>()` — emits the selected exercise; dialog closes immediately after emit

```ts
interface ExercisePickerResult {
  id: string
  name: string
  type: string
  categories: string[] // category names
  difficulty: number
}
```

- `exercises = signal<ExercisePickerResult[]>([])` — full list loaded on first open
- `loading = signal(false)` — true while loading exercises
- `searchQuery = signal('')` — bound to search input (debounced 200ms)
- `selectedCategories = signal<string[]>([])` — filter: category ids
- `selectedTypes = signal<string[]>([])` — filter: exercise type keys
- `selectedDifficulties = signal<Set<number>>(new Set())` — filter: 1–5. Changed from `number[]` to `Set<number>` to match `app-difficulty-filter`'s contract (see `specs/ui/difficulty-filter.spec.md`), same type used by `exercises-page` and `library-chords-page`.
- `filtered = computed(...)` — exercises filtered by all active filters + search query
- `categoryTree = signal<CategoryTreeNode[]>([])` — for the category filter panel
- `exerciseSvc = inject(ExerciseService)`
- `categorySvc = inject(CategoryService)`

## Template

```
p-dialog
  [header]: i18n: 'exercise_picker.title'
  [visible]: visible()
  (onHide): onHide()
  [modal]: true
  [draggable]: false
  [style]: { width: '760px', 'max-width': '96vw', height: '560px', 'max-height': '90vh' }
  [contentStyle]: { padding: '0', overflow: 'hidden', height: '100%' }

  div.picker-layout                          ← two-column flex container, height 100%

    aside.picker-filters                     ← left panel, 200px fixed

      section.filter-section
        h4.filter-label  i18n: 'exercise_picker.filter.category'
        div.filter-tree
          @for (node of categoryTree(); track node.id)
            app-filter-tree-node             ← recursive; see note below
              [node]: node
              [selectedIds]: selectedCategories()
              (toggle): onToggleCategory($event)

      section.filter-section
        h4.filter-label  i18n: 'exercise_picker.filter.type'
        @for (type of exerciseTypes; track type.key)
          div.filter-check-row
            p-checkbox
              [inputId]: 'type-' + type.key
              [value]: type.key
              [(ngModel)]: selectedTypesModel
              (ngModelChange): selectedTypes.set($event)
            label [for]: 'type-' + type.key
              {{ 'exercise.type_' + type.key | translate }}

      section.filter-section
        h4.filter-label  i18n: 'filter.difficulty'
        app-difficulty-filter
          [selectedDifficulties]: selectedDifficulties()
          (difficultyToggled): onToggleDifficulty($event)

      @if (hasActiveFilters())
        button.clear-filters (click): clearFilters()
          i18n: 'exercise_picker.clear_filters'

    div.picker-main                          ← right panel, flex 1

      div.picker-search
        span.p-input-icon-left
          i.pi.pi-search
          input pInputText
            [placeholder]: 'exercise_picker.search_placeholder' | translate
            [value]: searchQuery()
            (input): searchQuery.set($event.target.value)
            id: 'picker-search'

      div.picker-results

        @if (loading())
          div.picker-loading
            p-progressspinner [strokeWidth]="3" styleClass="picker-spinner"

        @else if (filtered().length === 0)
          div.picker-empty
            i.pi.pi-search  (48px, --text-color-secondary)
            p  i18n: 'exercise_picker.empty'

        @else
          @for (ex of filtered(); track ex.id)
            div.exercise-row (click): onSelect(ex)
              div.exercise-row__main
                span.exercise-row__name  {{ ex.name }}
                span.exercise-row__cats  {{ ex.categories.join(', ') }}
              div.exercise-row__meta
                p-tag
                  [value]: 'exercise.type_' + ex.type | translate
                  severity: 'secondary'
                  styleClass: 'type-tag'
                span.exercise-row__diff  ★ {{ ex.difficulty }}
```

> **Note on category filter tree:** Use a simple recursive inline template or a small standalone `app-filter-tree-node` component. Each node shows a checkbox + label + indent per level. Checking a parent does NOT auto-check children — each category is toggled independently. The filter includes exercises whose category list contains ANY of the selected category ids.

> **`exerciseTypes` constant** in component class: array of `{ key: string }` for all 7 types: `free`, `strumming`, `scales`, `chord_progression`, `chord_changes`, `repertoire`, `fretboard_notes`.

## Interactions

- **`onHide()`**: emits `visibleChange(false)`.
- **`onSelect(ex: ExercisePickerResult)`**: emits `exerciseSelected(ex)`, then emits `visibleChange(false)`.
- **`onToggleCategory(id: string)`**: toggles `id` in `selectedCategories()`.
- **`onToggleDifficulty(d: number)`**: creates `new Set(selectedDifficulties())`; adds/removes `d`; `selectedDifficulties.set(newSet)`. Wired to `app-difficulty-filter`'s `(difficultyToggled)` (see `specs/ui/difficulty-filter.spec.md`).
- **`clearFilters()`**: resets `selectedCategories`, `selectedTypes`, `searchQuery` to empty, and `selectedDifficulties` to `new Set()`.
- **Loading**: on first open (when `exercises()` is empty and `loading()` is false), calls `exerciseSvc.getAll()` + `categorySvc.getAll()`. Results cached for the lifetime of the component. Does NOT reload on every open.
- **`filtered` computed**: applies AND logic across all active filters. Search matches exercise name case-insensitively (substring). Category filter matches if the exercise belongs to ANY selected category (OR within the filter, AND with other filter groups). Type filter: OR within group. Difficulty filter: `selectedDifficulties().size > 0 && !selectedDifficulties().has(ex.difficulty)` excludes (OR within group). Archived exercises are never included.

## Layout

### Dialog dimensions

- Width: `760px`, max-width: `96vw`
- Height: `560px`, max-height: `90vh`
- Content area: full height, no padding (padding handled by child elements)

### Two-column layout

```
┌──────────────────────────────────────────────────────────────┐
│  Seleccionar ejercicio                                   [✕] │
├──────────────────┬───────────────────────────────────────────┤
│  CATEGORÍA       │  [🔍 Buscar por nombre...              ]  │
│  □ Técnica       │                                           │
│    □ Digitación  │  Escala de Do mayor          [escalas] ★3 │
│  □ Repertorio    │  Técnica del rasgueo       [strumming] ★2 │
│                  │  La Llorona               [repertoire] ★4 │
│  TIPO            │  Acordes abiertos        [chord_chang] ★2 │
│  □ Libre         │  ...                                      │
│  □ Rasgueo       │                                           │
│  □ Escalas       │                                           │
│                  │                                           │
│  DIFICULTAD      │                                           │
│ [★][★★][★★★]...  │                                           │
│                  │                                           │
│  Limpiar filtros │                                           │
└──────────────────┴───────────────────────────────────────────┘
```

### Left panel (`aside.picker-filters`)

- Width: `200px`, fixed, no shrink
- Background: `var(--surface-card)`
- Border-right: `1px solid var(--surface-border)`
- Padding: `16px`
- Overflow-y: auto

### Right panel (`div.picker-main`)

- Flex: 1, min-width: 0
- Display: flex, flex-direction: column

### Search bar (`div.picker-search`)

- Padding: `12px 16px`
- Border-bottom: `1px solid var(--surface-border)`
- Input: width 100%

### Results list (`div.picker-results`)

- Flex: 1, overflow-y: auto
- Each `div.exercise-row`: padding `10px 16px`, cursor pointer

## Responsive

| Element           | Mobile (< 768px)                                                                             | Desktop (≥ 768px)         |
| ----------------- | -------------------------------------------------------------------------------------------- | ------------------------- |
| Dialog width      | 96vw                                                                                         | 760px                     |
| Dialog height     | 90vh                                                                                         | 560px                     |
| Two-column layout | single column: filters collapse to top strip (hidden by default, toggle button reveals them) | two columns side by side  |
| Filter panel      | hidden; shown via "Filtros" toggle button above search                                       | always visible, left side |
| Exercise row meta | type tag only (difficulty hidden)                                                            | type tag + difficulty     |

## Loading state

- While `loading()` is true: show `p-progressspinner` centered in `div.picker-results`.
- On load error: `p-toast severity="error"` with key `exercise_picker.load_error`. Results list shows empty state.

## Empty states

- **No results after filter**: `pi-search` icon (48px) + `i18n: 'exercise_picker.empty'` centered in results panel.
- **No exercises in library** (filtered is empty and no filters active): `pi-book` icon + `i18n: 'exercise_picker.no_exercises'`.

## CSS classes (component-scoped)

```css
.picker-layout {
  display: flex;
  height: 100%;
  overflow: hidden;
}

.picker-filters {
  width: 200px;
  flex-shrink: 0;
  background: var(--surface-card);
  border-right: 1px solid var(--surface-border);
  padding: 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.filter-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-color-secondary);
  margin: 0;
}

.filter-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-color);
}

.filter-tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.clear-filters {
  background: none;
  border: none;
  padding: 0;
  font-size: 12px;
  color: var(--text-color-secondary);
  cursor: pointer;
  text-decoration: underline;
  text-align: left;
}

.picker-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.picker-search {
  padding: 12px 16px;
  border-bottom: 1px solid var(--surface-border);
  flex-shrink: 0;
}

.picker-search input {
  width: 100%;
}

.picker-results {
  flex: 1;
  overflow-y: auto;
}

.picker-loading,
.picker-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 12px;
  color: var(--text-color-secondary);
  font-size: 14px;
}

.picker-spinner {
  width: 36px;
  height: 36px;
}

.exercise-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  cursor: pointer;
  border-bottom: 1px solid var(--surface-border);
  transition: background 0.12s;
}

.exercise-row:last-child {
  border-bottom: none;
}

.exercise-row:hover {
  background: var(--surface-hover);
}

.exercise-row__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.exercise-row__name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.exercise-row__cats {
  font-size: 12px;
  color: var(--text-color-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.exercise-row__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  margin-left: 12px;
}

.type-tag {
  font-size: 11px;
}

.exercise-row__diff {
  font-size: 12px;
  color: var(--text-color-secondary);
  white-space: nowrap;
}

@media (max-width: 767px) {
  .picker-filters {
    display: none;
  }

  .picker-filters.visible {
    display: flex;
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--surface-border);
  }

  .exercise-row__diff {
    display: none;
  }
}
```

## i18n keys

| Key                                  | Spanish                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `exercise_picker.title`              | Seleccionar ejercicio                                                   |
| `exercise_picker.search_placeholder` | Buscar por nombre...                                                    |
| `exercise_picker.filter.category`    | Categoría                                                               |
| `exercise_picker.filter.type`        | Tipo                                                                    |
| `filter.difficulty`                  | Dificultad (clave compartida, ver `specs/ui/difficulty-filter.spec.md`) |
| `exercise_picker.clear_filters`      | Limpiar filtros                                                         |
| `exercise_picker.empty`              | No hay ejercicios con estos filtros                                     |
| `exercise_picker.no_exercises`       | No hay ejercicios en la biblioteca                                      |
| `exercise_picker.load_error`         | Error al cargar los ejercicios                                          |

## Validation

No form fields — no validation summary needed. The dialog only emits on a valid selection click.
