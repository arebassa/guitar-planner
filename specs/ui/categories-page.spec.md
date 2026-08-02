# CategoriesPage

## Metadata

- **Type**: page
- **Selector**: `app-categories-page`
- **File**: `frontend/src/app/infrastructure/library/categories-page.component.ts`
- **Route**: `/library/categories` (movida desde `/categories`; ver ADR-0073)
- **Sub-component**: `CategoryCardComponent`
  - **File**: `frontend/src/app/infrastructure/library/category-card.component.ts` (reemplaza `category-tree.component.ts`; ADR-0053 añade el botón "Eliminar")

## Purpose

Página de gestión de categorías con panel lateral de filtro por tipo y lista de tarjetas expandibles con jerarquía recursiva.

## State — CategoriesPageComponent

- `tree = signal<CategoryTreeNode[]>([])` — árbol completo cargado de la API
- `loading = signal(true)`
- `selectedType = signal<CategoryType | null>(null)` — filtro activo; `null` = Todas
- `searchQuery = signal('')` — texto de búsqueda client-side
- `expanded = signal<Set<string>>(new Set())` — IDs de nodos expandidos
- `filteredTree = computed<CategoryTreeNode[]>(...)` — árbol filtrado por tipo y búsqueda (ver lógica abajo)
- `categoryService = inject(CategoryService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `translateService = inject(TranslateService)`
- `router = inject(Router)`

### filteredTree logic

```typescript
filteredTree = computed(() => {
  const type = this.selectedType()
  const q = this.searchQuery().trim().toLowerCase()
  const filter = (node: CategoryTreeNode): CategoryTreeNode | null => {
    const children = node.children.map(filter).filter(Boolean) as CategoryTreeNode[]
    const typeMatch = !type || node.type === type
    const nameMatch = !q || node.name.toLowerCase().includes(q)
    if (!typeMatch && children.length === 0) return null
    if (!nameMatch && children.length === 0) return null
    return { ...node, children }
  }
  return this.tree().map(filter).filter(Boolean) as CategoryTreeNode[]
})
```

Un nodo es visible si: su tipo coincide con el filtro (o no hay filtro), Y (su nombre contiene la búsqueda O algún hijo es visible). Un padre se muestra si algún descendiente coincide.

### filterOptions constant

```typescript
readonly filterOptions = [
  { value: null,          labelKey: 'category.filter.all' },
  { value: 'exercise' as CategoryType, labelKey: 'category.filter.exercise' },
  { value: 'tip'      as CategoryType, labelKey: 'category.filter.tip' },
  { value: 'shared'   as CategoryType, labelKey: 'category.filter.shared' },
]
```

## State — CategoryCardComponent

- `node = input.required<CategoryTreeNode>()`
- `expanded = input.required<Set<string>>()`
- `depth = input<number>(0)`
- `toggleExpand = output<string>()` — emite el `id` del nodo
- `editRequested = output<string>()` — emite el `id` del nodo
- `archiveRequested = output<CategoryTreeNode>()` — emite el nodo completo
- `deleteRequested = output<CategoryTreeNode>()` — emite el nodo completo
- `isExpanded = computed(() => this.expanded().has(this.node().id))`

## Template — CategoriesPageComponent

```
div.categories-layout
  aside.filter-panel
    span.filter-label: i18n: 'category.filter.label'
    div.filter-chips
      @for opt of filterOptions; track opt.value
        button.filter-chip type="button" [class.filter-chip--active]: selectedType() === opt.value
          (click): selectedType.set(opt.value)
          {{ opt.labelKey | translate }}

  div.main-area
    div.page-header
      div.header-text
        h1.page-title: i18n: 'category.title'
        p.page-subtitle: i18n: 'category.subtitle'
      p-button [primary] icon="pi pi-plus"
        label: i18n: 'category.new'
        (onClick): router.navigate(['/library/categories/new'])

    div.search-bar
      input[pInputText].search-input
        placeholder: 'category.search_placeholder' | translate
        [value]: searchQuery()
        (input): searchQuery.set($event.target.value)

    @if loading()
      div.skeleton-list
        p-skeleton height="56px" styleClass="w-full"   // repetir × 3
        p-skeleton height="56px" styleClass="w-full"
        p-skeleton height="56px" styleClass="w-full"

    @else if filteredTree().length === 0
      @if searchQuery() || selectedType()
        p-message severity="info"
          [text]: 'category.empty_filtered' | translate
      @else
        div.empty-cta
          p-message severity="info"
            [text]: 'category.empty' | translate
          p-button [primary]
            label: i18n: 'category.new'
            (onClick): router.navigate(['/library/categories/new'])

    @else
      div.card-list
        @for node of filteredTree(); track node.id
          app-category-card
            [node]: node
            [expanded]: expanded()
            [depth]: 0
            (toggleExpand): onToggleExpand($event)
            (editRequested): router.navigate(['/library/categories', $event, 'edit'])
            (archiveRequested): onArchive($event)
            (deleteRequested): onDelete($event)
```

## Template — CategoryCardComponent

```
div.category-card [class.depth-1]: depth() === 1 [class.depth-2plus]: depth() >= 2
  div.category-card__row (click): toggleExpand.emit(node().id)
    i.chevron [class.invisible]: node().children.length === 0
      [class.pi-chevron-right]: !isExpanded()
      [class.pi-chevron-down]: isExpanded()
    span.category-name {{ node().name }}
    div.category-meta
      p-tag
        [value]: 'category.type_' + node().type | translate
        [severity]: node().type === 'exercise' ? 'info' : node().type === 'tip' ? 'success' : 'secondary'
      span.exercise-count {{ node().exerciseCount }} {{ 'category.exercises_label' | translate }}
    div.category-actions (click): $event.stopPropagation()
      p-button [text] icon="pi pi-pencil"
        [ariaLabel]: 'action.edit' | translate
        (onClick): editRequested.emit(node().id)
      p-button [text] severity="danger" icon="pi pi-inbox"
        [ariaLabel]: 'category.archive' | translate
        (onClick): archiveRequested.emit(node())
      p-button [text] severity="danger" icon="pi pi-trash"
        [ariaLabel]: 'category.delete_btn' | translate
        (onClick): deleteRequested.emit(node())

  @if isExpanded() && node().children.length > 0
    div.children-area
      @for child of node().children; track child.id
        app-category-card
          [node]: child
          [expanded]: expanded()
          [depth]: depth() + 1
          (toggleExpand): toggleExpand.emit($event)
          (editRequested): editRequested.emit($event)
          (archiveRequested): archiveRequested.emit($event)
          (deleteRequested): deleteRequested.emit($event)
```

El botón "Eliminar" (`pi-trash`, danger) se muestra **siempre** (a diferencia de nada condicionado aquí — `archiveRequested` tampoco tiene guarda `@if` en este componente, a diferencia de `ExerciseListComponent`; Category no tiene estado "archivado" que oculte el botón de archivar en esta vista). Va al final de la fila de acciones, después de "Archivar".

## Interactions — CategoriesPageComponent

- **ngOnInit()**: llama `load()`
- **load()**: `loading.set(true)` → `await categoryService.getAll()` → `tree.set(result)` → `loading.set(false)`. On error: `messageService.add({ severity: 'error', summary: translateService.instant('category.load_error') })`
- **onToggleExpand(id: string)**: crea `new Set(this.expanded())`; si contiene `id` lo elimina, si no lo añade; `expanded.set(newSet)`
- **onArchive(node: CategoryTreeNode)**: llama `confirmationService.confirm({ header: translateService.instant('category.archive_confirm_header'), message: translateService.instant('category.archive_confirm_message', { name: node.name }), icon: 'pi pi-exclamation-triangle', accept: async () => { try { await categoryService.archive(node.id); messageService.add({ severity: 'success', summary: translateService.instant('category.archived_ok') }); await load() } catch { messageService.add({ severity: 'error', summary: translateService.instant('category.archive_error') }) } } })`
- **onDelete(node: CategoryTreeNode)**: `confirmationService.confirm({ header: t.instant('category.delete_confirm_header'), message: t.instant('category.delete_confirm_message', { name: node.name }), icon: 'pi pi-exclamation-triangle', accept: ... })`. En `accept`: `await categoryService.delete(node.id)` → `messageService.add({ severity: 'success', summary: t.instant('category.deleted_ok') })` → `await load()`. En `catch (err)`: lee `err.error?.codes: string[]` (presente solo cuando el status es 409 — ver "CategoryService addition" más abajo). Si `codes` existe y no está vacío: `const reasons = codes.map((c) => t.instant('category.delete_blocked_reason.' + c)).join(' y ')` → `messageService.add({ severity: 'error', summary: t.instant('category.delete_blocked', { name: node.name, reasons }) })`. Si `codes` no existe (error inesperado, no 409): `messageService.add({ severity: 'error', summary: t.instant('category.delete_error') })`. Requiere importar `HttpErrorResponse` de `@angular/common/http` para el chequeo de tipo en el `catch`.

## CategoryService addition

`CategoryService.delete(id: string): Promise<void>` — nuevo método, mismo estilo que `archive()`:

```typescript
delete(id: string): Promise<void> {
  return firstValueFrom(this.http.delete<void>(`/categories/${id}`))
}
```

Backend: `DELETE /categories/:id`. El use case `DeleteCategory` comprueba, en este orden, las 3 condiciones que ya bloquean el borrado a nivel de base de datos (ver ADR-0053): ejercicios etiquetados (`ExerciseCategory`), subcategorías (`Category.parentId`), y uso en algún `Block` de cualquier Practice Template. Reúne **todos** los que fallen (no se detiene en el primero) en un array de códigos y, si hay al menos uno, lanza `Object.assign(new Error('Cannot delete: category is in use'), { status: 409, codes })` con `codes` siendo un subconjunto no vacío de `['has_tagged_exercises', 'has_child_categories', 'has_blocks']`. Si ninguna condición falla, borra la fila.

La ruta responde `{ error: msg, codes }` en el body de error cuando `codes` está presente (extensión aditiva de la convención existente `{ error: msg }` — ver ADR-0053; ningún otro endpoint del backend usa `codes` hoy, es la primera vez que se necesita distinguir más de una razón de bloqueo simultánea).

## Layout

### Page structure

`div.categories-layout`: `display: flex`, `flex-direction: row`, `gap: 24px`, `padding: 24px`. Sin `max-width` propio — ocupa el ancho disponible del `main-outlet`.

### Left panel (filter)

`aside.filter-panel`: `width: 220px`, `flex-shrink: 0`, `position: sticky`, `top: var(--topnav-height, 56px)`, `align-self: flex-start`.

### Main area

`div.main-area`: `flex: 1`, `min-width: 0`, `display: flex`, `flex-direction: column`, `gap: 20px`.

### Page header

`div.page-header`: `display: flex`, `align-items: flex-start`, `justify-content: space-between`, `gap: 16px`.

### Card row

`div.category-card__row`: `display: flex`, `align-items: center`, `gap: 12px`, `padding: 12px 16px`, `cursor: pointer`, `user-select: none`.

### Children area

`div.children-area`: `border-top: 1px solid var(--surface-border)`, `padding: 8px 8px 8px 24px`. La indentación de 24px es fija por nivel — cada nivel anidado añade 24px más.

## Responsive

| Element              | Mobile (< 768px)                                       | Desktop (≥ 768px)                      |
| -------------------- | ------------------------------------------------------ | -------------------------------------- |
| `.categories-layout` | `flex-direction: column`, `padding: 16px`, `gap: 16px` | `flex-direction: row`, `padding: 24px` |
| `.filter-panel`      | `width: 100%`, `position: static`                      | `width: 220px`, sticky                 |
| `.filter-chips`      | wraps (`flex-wrap: wrap`), same both breakpoints       |                                        |
| `.page-header`       | `flex-direction: column`, `gap: 12px`                  | `flex-direction: row`                  |
| `.exercise-count`    | `display: none`                                        | visible                                |

## Loading state

Mientras `loading()` es `true`: 3 filas `p-skeleton` con `height="56px"` y `styleClass="w-full"` dentro de `div.skeleton-list` (`display: flex; flex-direction: column; gap: 8px`).

Error de carga: `p-toast severity="error"` con `summary: 'category.load_error'`.

## Empty states

- **Sin categorías y sin filtro activo**: `p-message severity="info"` con `'category.empty'` + `p-button primary label: 'category.new'` que navega a `/library/categories/new`.
- **Filtro activo o búsqueda sin resultados**: solo `p-message severity="info"` con `'category.empty_filtered'`. Sin botón de crear.

## CSS classes

### CategoriesPageComponent (scoped)

```css
.categories-layout {
  display: flex;
  gap: 24px;
  padding: 24px;
}

.filter-panel {
  width: 220px;
  flex-shrink: 0;
  position: sticky;
  top: var(--topnav-height, 56px);
  align-self: flex-start;
}

.filter-label {
  display: block;
  font-size: var(--text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-color-secondary);
  margin-bottom: 10px;
}

.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.filter-chip {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: var(--text-sm);
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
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

.main-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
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

.card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.empty-cta {
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: flex-start;
}

@media (max-width: 767px) {
  .categories-layout {
    flex-direction: column;
    padding: 16px;
    gap: 16px;
  }

  .filter-panel {
    width: 100%;
    position: static;
  }

  .page-header {
    flex-direction: column;
    gap: 12px;
  }
}
```

### CategoryCardComponent (scoped)

```css
.category-card {
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  background: var(--surface-card);
  overflow: hidden;
}

.category-card.depth-1 {
  border-radius: var(--radius-sm);
  background: var(--surface-hover);
  border-color: var(--surface-border);
}

.category-card.depth-2plus {
  border-radius: var(--radius-sm);
  background: transparent;
  border-color: var(--surface-hover);
}

.category-card__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  user-select: none;
  transition: background 0.1s;
}

.category-card__row:hover {
  background: var(--surface-hover);
}

.chevron {
  font-size: 12px;
  color: var(--text-color-secondary);
  flex-shrink: 0;
  width: 16px;
  text-align: center;
}

.invisible {
  visibility: hidden;
}

.category-name {
  flex: 1;
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.category-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.exercise-count {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  white-space: nowrap;
}

.category-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.children-area {
  border-top: 1px solid var(--surface-border);
  padding: 8px 8px 8px 24px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

@media (max-width: 767px) {
  .exercise-count {
    display: none;
  }
}
```

## i18n keys

| Key                                                   | Spanish                                                 |
| ----------------------------------------------------- | ------------------------------------------------------- |
| `category.title`                                      | Categorías                                              |
| `category.subtitle`                                   | Gestiona las categorías de ejercicios y tips            |
| `category.new`                                        | Nueva categoría                                         |
| `category.search_placeholder`                         | Buscar categoría...                                     |
| `category.filter.label`                               | Filtrar por tipo                                        |
| `category.filter.all`                                 | Todas                                                   |
| `category.filter.exercise`                            | Ejercicio                                               |
| `category.filter.tip`                                 | Tip                                                     |
| `category.filter.shared`                              | Compartida                                              |
| `category.type_exercise`                              | Ejercicio                                               |
| `category.type_tip`                                   | Tip                                                     |
| `category.type_shared`                                | Compartida                                              |
| `category.empty`                                      | No hay categorías. Crea la primera.                     |
| `category.empty_filtered`                             | No hay categorías con este filtro.                      |
| `category.exercises_label`                            | ejercicios                                              |
| `category.archive`                                    | Archivar                                                |
| `category.archive_confirm_header`                     | Archivar categoría                                      |
| `category.archive_confirm_message`                    | ¿Archivar "{{name}}"? Esta acción no se puede deshacer. |
| `category.archived_ok`                                | Categoría archivada                                     |
| `category.load_error`                                 | Error al cargar las categorías                          |
| `category.archive_error`                              | Error al archivar la categoría                          |
| `category.delete_btn`                                 | Eliminar                                                |
| `category.delete_confirm_header`                      | Eliminar categoría                                      |
| `category.delete_confirm_message`                     | ¿Eliminar "{{name}}"? Esta acción no se puede deshacer. |
| `category.deleted_ok`                                 | Categoría eliminada                                     |
| `category.delete_error`                               | Error al eliminar la categoría                          |
| `category.delete_blocked`                             | No se puede eliminar "{{name}}": {{reasons}}.           |
| `category.delete_blocked_reason.has_tagged_exercises` | tiene ejercicios asignados                              |
| `category.delete_blocked_reason.has_child_categories` | tiene subcategorías                                     |
| `category.delete_blocked_reason.has_blocks`           | se ha usado en una plantilla de práctica                |

## Validation

No aplica — esta página no contiene formulario de edición.
