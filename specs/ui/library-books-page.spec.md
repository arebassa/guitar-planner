# LibraryBooksPage

Rewritten to match the current implementation, which composes `app-index-shell` +
`app-filter-section` + `app-row-card`/`app-grid-card` (see ADR-0059/0060/0061) instead of the raw
markup this spec previously described, and to document the block-on-use delete behavior added by
the library-actions-uniformization work (issue #536) — Ver and Duplicar already existed on this
page before that issue.

## Metadata

- **Type**: page
- **Selector**: `app-library-books-page`
- **File**: `frontend/src/app/infrastructure/library/library-books-page.component.ts`
- **Route**: `/library/books`

## Purpose

Lists and manages the `Book` library — reference method books/publications that exercises can
cite via a `BookReference` (pages, notes). Supports both list and grid view, filtering by category
tree, and debounced search. Deletion is blocked (409) when the book is referenced by one or more
exercises.

## State

- `books = signal<Book[]>([])` — current page of results (server-filtered by search/category)
- `loading = signal(false)`
- `searchQuery = signal('')`
- `viewMode = signal<'list' | 'grid'>('list')`
- `categoryTree = signal<CategoryTreeNode[]>([])`
- `selectedCategoryId = signal<string | null>(null)`
- `categoryExpanded = signal<Set<string>>(new Set())`
- `categoryNameMap = signal<Map<string, string>>(new Map())` (private) — flattened id → name,
  built once from `categoryTree` on load
- `searchTimer: ReturnType<typeof setTimeout> | null` (private) — debounce handle, not a signal
- `hasActiveFilters = computed<boolean>(...)` — `searchQuery().length > 0 ||
selectedCategoryId() !== null`
- `selectedCategoryName = computed<string | null>(...)` — looks up `selectedCategoryId()` in
  `categoryNameMap()`
- `router = inject(Router)`
- `bookService = inject(BookService)`
- `categoryService = inject(CategoryService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Template

```
p-toast
p-confirmdialog

app-index-shell
  titleKey="library.book.title"
  subtitleKey="library.book.subtitle"
  searchPlaceholderKey="library.book.search_placeholder"
  emptyKey="library.book.empty"
  emptyFilteredKey="library.book.empty"
  clearFiltersKey="library.book.filter.clear"
  newLabelKey="library.book.new"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="books().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  skeletonHeight="80px"
  (viewModeChange): viewMode.set($event)
  (searchQueryChange): onSearch($event)
  (clearFilters): clearFilters()
  (create): router.navigate(['/library/books/new'])

  [filters]
    app-filter-section
      storageNamespace="library.books"
      sectionKey="categories"
      labelKey="library.book.filter.categories"
      [summary]="selectedCategoryName()"

      div.category-filter-tree
        @for (node of categoryTree(); track node.id) {
          app-category-filter-node
            [node]="node"
            [expanded]="categoryExpanded()"
            [selectedId]="selectedCategoryId()"
            [depth]="0"
            (toggleExpand): toggleCategoryExpand($event)
            (selectCategory): selectCategory($event)
        }

  [index-content]
    @if (viewMode() === 'list') {
      div.book-list
        @for (book of books(); track book.id) {
          app-row-card
            [title]="book.title"
            [metaChips]="bookMetaChips(book)"
            [actions]="bookActions(book)"
            [leadingImageUrl]="book.coverUrl"
            leadingPlaceholderIcon="pi pi-book"
            (rowClick): viewDetail(book)
        }
    } @else {
      div.book-grid
        @for (book of books(); track book.id) {
          app-grid-card
            [title]="book.title"
            [metaChips]="bookMetaChips(book)"
            [actions]="bookActions(book)"
            (cardClick): viewDetail(book)
        }
    }
```

`emptyFilteredKey` is bound to the same `'library.book.empty'` key as `emptyKey` — this page has no
separate "no results for these filters" copy, unlike the drill pages.

`app-index-shell`, `app-filter-section`, `app-row-card` and `app-grid-card` are the shared
components documented in `specs/ui/index-shell.spec.md`, `specs/ui/filter-section.spec.md`,
`specs/ui/row-card.spec.md` and `specs/ui/grid-card.spec.md`. `app-row-card`'s `leadingImageUrl` is
bound here (list view only) to render each book's cover thumbnail, or a `pi pi-book` placeholder
when `coverUrl` is `null` — this is the only `/library/*` list page that uses that input (see
`specs/ui/row-card.spec.md`'s note on the `undefined`-vs-`null` distinction). `app-category-filter-node`
(`frontend/src/app/infrastructure/exercises/category-filter-node.component.ts`, shared with
`exercises-page`) renders one category tree node with its own expand/select affordances; it is not
specced separately here.

This page also carries a block of component-scoped CSS (`.books-layout`, `.filter-panel`,
`.clear-btn`, `.main-area`, `.page-header`, `.header-text`, `.page-title`, `.page-subtitle`,
`.page-content`) left over from before the `app-index-shell` migration — **none of these classes
are applied anywhere in the current template**, so they are dead CSS. Fixing that is unrelated
cleanup, out of scope for issue #536; noted here so a future pass doesn't mistake it for
intentional page-specific layout. The classes that **are** actually used are:

```css
.category-filter-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.search-input {
  width: 100%;
}
.book-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.book-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
```

(`.search-input` is also unused directly — `app-index-shell` owns the search input's markup —
listed here only because it's declared in the component; it's the same dead-CSS situation as
above, harmless either way.)

## Interactions

- **ngOnInit**: `Promise.all([load(), loadCategories()])`.
- **onSearch(value)**: `searchQuery.set(value)`; debounces `load()` by 300ms (clears any pending
  timer first) instead of reloading on every keystroke — the only `/library/*` list page that
  debounces search server-side rather than filtering a client-side signal.
- **load()**: `bookService.getAll(searchQuery() || undefined, selectedCategoryId() ? [selectedCategoryId()] : undefined)`
  → `books.set(result)`; `loading` true during the call. On error: `messageService.add({
severity: 'error', summary: t('common.error'), detail: t('library.book.load_error') })`.
- **loadCategories()**: `categoryService.getAll()` → `categoryTree.set(tree)`, then flattens it
  into `categoryNameMap` via `flattenCategoryTree` (private, recursive). Failure is silently
  swallowed — the category filter just won't show categories; it never blocks the book list from
  loading.
- **toggleCategoryExpand(id)**: new Set, add/remove, update `categoryExpanded`.
- **selectCategory(id)**: `selectedCategoryId.set(id)` → `load()`.
- **clearFilters()**: `searchQuery.set('')` + `selectedCategoryId.set(null)` → `load()`.
- **viewDetail(book)**: `router.navigate(['/library/books', book.id])`. Bound to
  `(rowClick)`/`(cardClick)` and to the row's "view" action.
- **bookMeta(book)**: `[book.author, book.year].filter(v => v != null).join(' · ')`.
- **bookCategoryNames(book)**: maps `book.categoryIds` through `categoryNameMap()`, dropping any
  unresolved id.
- **bookMetaChips(book)**: builds a `MetaChip[]`: `{ label: bookMeta(book) }` (no `severity` — plain
  text) if `book.author || book.year` is truthy; then `{ label: book.publisher }` (no `severity`)
  if `book.publisher` is set; then one `{ label: name, severity: 'secondary' }` per resolved
  category name. Used identically for both list and grid view (unlike the drill pages, which trim
  the grid variant).
- **bookActions(book)**: `CardAction[]` with, in order:
  1. `pi pi-eye`, `t('action.view')` → `viewDetail(book)`.
  2. `pi pi-pencil`, `t('action.edit')` → `router.navigate(['/library/books', book.id, 'edit'])`.
  3. `pi pi-copy`, `t('action.duplicate')` → `duplicateBook(book)`.
  4. `pi pi-trash`, `severity: 'danger'`, `t('action.delete')` → `confirmDelete(book)`.
- **duplicateBook(book)**: `bookService.create({ title: t('library.book.duplicate_prefix') + ' ' + book.title, author: book.author, publisher: book.publisher, year: book.year, edition: book.edition, isbn: book.isbn, url: book.url, notes: book.notes, categoryIds: [...book.categoryIds] })` —
  **does not** copy `coverImagePath`, so the duplicate always starts with no cover. → `load()` →
  `router.navigate(['/library/books', copy.id, 'edit'])`. On error: `messageService.add({
severity: 'error', summary: t('common.error'), detail: t('library.book.duplicate_error') })`.
- **confirmDelete(book)**: `ConfirmationService.confirm` with `i18n: 'library.book.delete_confirm'`
  (interpolating `title: book.title`). On confirm: `bookService.delete(book.id)`.
  - Success (204): `load()`.
  - Failure with a 409 carrying `affectedExercises` in the response body (the book is referenced
    by one or more exercises via `BookReference`): `messageService.add({ severity: 'error',
summary: t('library.book.delete_blocked', { title: book.title, count: affectedExercises })
})` — the book is **not** deleted, the list is not reloaded.
  - Any other failure: `messageService.add({ severity: 'error', summary: t('common.error'),
detail: t('library.book.delete_error') })`.

## Layout

Delegated entirely to `app-index-shell` (filter panel + main area) and `app-row-card`/`app-grid-card`
(item layout) — see their specs. This page adds only `.category-filter-tree`, `.book-list` and
`.book-grid`, shown above.

## Responsive

Delegated to `app-index-shell` and `app-row-card`/`app-grid-card` — see their specs.

## Loading state

Delegated to `app-index-shell` via `[loading]="loading()"`, with `skeletonHeight="80px"` (taller
than the drill pages' default, to account for the leading cover thumbnail) — see
`specs/ui/index-shell.spec.md`.

## Empty states

Delegated to `app-index-shell` via `[hasItems]` — see `specs/ui/index-shell.spec.md`. Both the
"no books at all" and "no books matching filters" cases use the same `library.book.empty` key (see
Template note above).

## i18n keys

| Key                               | Spanish                                                             |
| --------------------------------- | ------------------------------------------------------------------- |
| `library.book.title`              | Libros                                                              |
| `library.book.subtitle`           | Gestiona tu biblioteca de libros y métodos                          |
| `library.book.new`                | Nuevo libro                                                         |
| `library.book.new_title`          | Nuevo libro                                                         |
| `library.book.edit_title`         | Editar libro                                                        |
| `library.book.detail_title`       | Detalle del libro                                                   |
| `library.book.empty`              | No hay libros. Crea el primero.                                     |
| `library.book.search_placeholder` | Buscar libro...                                                     |
| `library.book.load_error`         | Error al cargar los libros                                          |
| `library.book.save_error`         | Error al guardar el libro                                           |
| `library.book.duplicate_prefix`   | Copia de                                                            |
| `library.book.duplicate_error`    | Error al duplicar el libro                                          |
| `library.book.delete_error`       | Error al eliminar el libro                                          |
| `library.book.delete_confirm`     | ¿Eliminar el libro «{{title}}»?                                     |
| `library.book.delete_blocked`     | No se puede eliminar «{{title}}»: usado por {{count}} ejercicio(s). |
| `library.book.cover_error`        | Error al subir la portada                                           |
| `library.book.exercises_title`    | Ejercicios que citan este libro                                     |
| `library.book.filter.categories`  | Categorías                                                          |
| `library.book.filter.clear`       | Limpiar filtros                                                     |

## Validation

No form on this page.
