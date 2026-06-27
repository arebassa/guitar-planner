# LibraryBooksPage

## Metadata

- **Type**: page
- **Selector**: `app-library-books-page`
- **File**: `frontend/src/app/infrastructure/library/library-books-page.component.ts`
- **Route**: `/library/books`

## Purpose

Lista y gestión de la biblioteca de libros de guitarra. Panel de filtros lateral con árbol de categorías (single-select) y búsqueda por texto. Lista de libros con portada, metadatos y categorías como chips.

## State

- `books = signal<Book[]>([])` — lista cargada de la API (ya filtrada por el backend)
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por título (debounced 300ms)
- `categoryTree = signal<CategoryTreeNode[]>([])` — árbol de categorías para el filtro
- `selectedCategoryId = signal<string | null>(null)` — categoría seleccionada (single-select)
- `categoryExpanded = signal<Set<string>>(new Set())` — nodos expandidos en el árbol
- `hasActiveFilters = computed<boolean>(...)` — true si `searchQuery` o `selectedCategoryId` no son nulos
- `categoryNameMap = signal<Map<string, string>>(new Map())` — mapa id→nombre para chips
- `bookService = inject(BookService)`
- `categoryService = inject(CategoryService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `router = inject(Router)`
- `t = inject(TranslateService)`

## Template

```
p-toast
p-confirmdialog

div.books-layout

  // PANEL LATERAL — filtro de categorías
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.book.filter.clear' | translate

    div.filter-section
      span.filter-section-title → 'library.book.filter.categories' | translate
      div.category-filter-tree
        @for node of categoryTree(); track node.id
          app-category-filter-node
            [node]="node"
            [expanded]="categoryExpanded()"
            [selectedId]="selectedCategoryId()"
            [depth]="0"
            (toggleExpand)="toggleCategoryExpand($event)"
            (selectCategory)="selectCategory($event)"

  // ÁREA PRINCIPAL
  div.main-area

    div.page-header
      div.header-text
        h1.page-title → 'library.book.title' | translate
        p.page-subtitle → 'library.book.subtitle' | translate
      p-button icon="pi pi-plus"
        [label]: 'library.book.new' | translate
        (onClick): router.navigate(['/library/books/new'])

    div.page-content

      // Búsqueda
      input pInputText class="search-input"
        [placeholder]="'library.book.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="onSearch($event)"

      @if loading()
        @for _ of [1,2,3,4]; track _
          p-skeleton height="80px" styleClass="w-full"

      @else if books().length === 0
        p-message severity="info" [text]: 'library.book.empty' | translate

      @else
        div.book-list
          @for book of books(); track book.id
            div.book-card (click): viewDetail(book)
              // Portada o placeholder
              @if book.coverUrl
                img.book-cover [src]="book.coverUrl" [alt]="book.title"
              @else
                div.book-cover-placeholder
                  i.pi.pi-book

              div.book-info
                span.book-title → book.title
                @if book.author || book.year
                  span.book-meta → bookMeta(book)    // "Autor · Año"
                @if book.publisher
                  span.book-meta → book.publisher
                @if bookCategoryNames(book).length > 0
                  div.book-categories
                    @for name of bookCategoryNames(book); track name
                      span.category-chip → name

              div.book-actions (click)="$event.stopPropagation()"
                p-button [text] severity="secondary" icon="pi pi-pencil"
                  [ariaLabel]: 'action.edit' | translate
                  (onClick): router.navigate(['/library/books', book.id, 'edit'])
                p-button [text] severity="danger" icon="pi pi-trash"
                  [ariaLabel]: 'action.delete' | translate
                  (onClick): confirmDelete(book)
```

## Interactions

- **ngOnInit**: `Promise.all([load(), loadCategories()])`.
- **load()**: `BookService.getAll(searchQuery() || undefined, selectedCategoryId ? [selectedCategoryId] : undefined)` → `books.set(result)`. `loading` true durante la llamada.
- **loadCategories()**: `CategoryService.getAll()` → `categoryTree.set(tree)` + construye `categoryNameMap` aplanando el árbol.
- **onSearch(value)**: `searchQuery.set(value)` + debounce 300ms → `load()`.
- **toggleCategoryExpand(id)**: añade o elimina `id` del Set `categoryExpanded`.
- **selectCategory(id | null)**: `selectedCategoryId.set(id)` → `load()`.
- **clearFilters()**: `searchQuery.set('')` + `selectedCategoryId.set(null)` → `load()`.
- **viewDetail(book)**: `router.navigate(['/library/books', book.id])`.
- **bookMeta(book)**: `[book.author, book.year].filter(Boolean).join(' · ')`.
- **bookCategoryNames(book)**: `book.categoryIds.map(id => categoryNameMap().get(id)).filter(Boolean)`.
- **confirmDelete(book)**: `ConfirmationService.confirm` con `i18n: 'library.book.delete_confirm'` (interpolando `book.title`). En confirmar: `BookService.delete(book.id)` → `load()`. En error: `p-toast severity="error"` con `i18n: 'library.book.delete_error'`.

## Layout

- `.books-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 240px; flex-shrink: 0; padding: 24px 20px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto;`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 20px; padding: 24px;`
- `.page-header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;`
- `.header-text`: `display: flex; flex-direction: column; gap: 4px;`
- `.page-content`: `display: flex; flex-direction: column; gap: 16px;`

## Responsive

| Elemento        | Móvil (< 768px)                                                                               | Escritorio (≥ 768px)   |
| --------------- | --------------------------------------------------------------------------------------------- | ---------------------- |
| `.books-layout` | `flex-direction: column`                                                                      | `flex-direction: row`  |
| `.filter-panel` | `width: 100%; position: static; height: auto; border-bottom: 1px solid var(--surface-border)` | `width: 240px; sticky` |
| `.main-area`    | `padding: 16px`                                                                               | `padding: 24px`        |
| `.book-meta`    | `display: none`                                                                               | visible                |

## Loading state

4 `p-skeleton height="80px"`. Error → `p-toast severity="error"`.

## Empty states

- **Sin libros (búsqueda vacía o sin categoría)**: `p-message severity="info"` con `'library.book.empty'`.
- **Sin resultados tras filtrar**: mismo componente con el mismo mensaje (el filtro lo aplica el backend, no el frontend).

## CSS classes

```css
.books-layout {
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
.clear-btn {
  display: block;
  width: 100%;
  text-align: left;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  cursor: pointer;
  margin-bottom: 16px;
  background: none;
  border: none;
  padding: 0;
  font-family: inherit;
}
.clear-btn.active {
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
.page-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.search-input {
  width: 100%;
}
.book-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.book-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  cursor: pointer;
  transition: border-color 0.15s;
}
.book-card:hover {
  border-color: var(--primary-color);
}
.book-cover {
  width: 48px;
  height: 64px;
  object-fit: cover;
  border-radius: 4px;
  flex-shrink: 0;
  border: 1px solid var(--surface-border);
}
.book-cover-placeholder {
  width: 48px;
  height: 64px;
  flex-shrink: 0;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-color-secondary);
  font-size: 1.2rem;
}
.book-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.book-title {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.book-meta {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.book-categories {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 2px;
}
.category-chip {
  font-size: 0.7rem;
  padding: 1px 6px;
  border-radius: 10px;
  background: var(--primary-color);
  color: var(--primary-color-text);
  font-weight: 500;
}
.book-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .books-layout {
    flex-direction: column;
  }
  .filter-panel {
    width: 100%;
    position: static;
    height: auto;
    border-bottom: 1px solid var(--surface-border);
  }
  .main-area {
    padding: 16px;
  }
  .book-meta {
    display: none;
  }
}
```

## i18n keys

| Key                               | Spanish                                    |
| --------------------------------- | ------------------------------------------ |
| `library.book.title`              | Libros                                     |
| `library.book.subtitle`           | Gestiona tu biblioteca de libros y métodos |
| `library.book.new`                | Nuevo libro                                |
| `library.book.search_placeholder` | Buscar libro...                            |
| `library.book.empty`              | No hay libros en la biblioteca.            |
| `library.book.load_error`         | Error al cargar los libros                 |
| `library.book.delete_confirm`     | ¿Eliminar el libro «{{title}}»?            |
| `library.book.delete_error`       | Error al eliminar el libro                 |
| `library.book.filter.clear`       | Limpiar filtros                            |
| `library.book.filter.categories`  | Categorías                                 |
| `action.edit`                     | Editar                                     |
| `action.delete`                   | Eliminar                                   |

## Validation

Sin formulario en esta página.
