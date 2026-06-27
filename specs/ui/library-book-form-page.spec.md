# LibraryBookFormPage

## Metadata

- **Type**: page
- **Selector**: `app-library-book-form-page`
- **File**: `frontend/src/app/infrastructure/library/library-book-form-page.component.ts`
- **Route (create)**: `/library/books/new`
- **Route (edit)**: `/library/books/:id/edit`

## Purpose

Formulario para crear y editar un libro de la biblioteca. Campos: título (requerido), autor, año, editorial, edición, ISBN, URL, notas y categorías (multi-select con árbol de categorías). Portada opcional (upload de imagen o URL).

## State

- `bookId = signal<string | null>(null)` — null en creación
- `isEdit = computed(() => this.bookId() !== null)`
- `saving = signal(false)`
- `loading = signal(false)`
- `categoryTreeNodes = signal<TreeNode[]>([])` — nodos para `p-treeselect`
- Señales para cada campo:
  - `title = signal('')`
  - `author = signal<string | null>(null)`
  - `year = signal<number | null>(null)`
  - `publisher = signal<string | null>(null)`
  - `edition = signal<string | null>(null)`
  - `isbn = signal<string | null>(null)`
  - `url = signal<string | null>(null)`
  - `notes = signal<string | null>(null)`
  - `selectedCategoryNodes = signal<TreeNode[]>([])` — nodos seleccionados en el árbol
  - `coverUrl = signal<string | null>(null)` — URL externa o preview
  - `coverFile = signal<File | null>(null)` — archivo de portada staged para upload
- `titleError = computed(() => saving() && !title().trim())`
- `bookService = inject(BookService)`
- `categoryService = inject(CategoryService)`
- `messageService = inject(MessageService)`
- `router = inject(Router)`
- `activatedRoute = inject(ActivatedRoute)`
- `t = inject(TranslateService)`

## Template

### Sticky header

```
p-toast

div.sticky-header
  div.sticky-header__bar
    h1 → (isEdit() ? 'library.book.edit_title' : 'library.book.new_title') | translate
    div.header-actions
      p-button severity="secondary"
        [label]: 'action.cancel' | translate
        (onClick): cancel()
      p-button
        [label]: 'action.save' | translate
        [loading]="saving()"
        (onClick): save()
```

### Contenido del formulario

```
div.page-content

  // Título (requerido)
  div.field
    label for="book-title"
      → 'library.book.field.title' | translate
      span.required-mark → ' *'
    input pInputText id="book-title"
      [(ngModel)]="title"
      [placeholder]="'library.book.field.title_placeholder' | translate"
    @if titleError()
      span.error-text → 'validation.book.title_required' | translate

  // Autor + Año (fila de dos)
  div.field-row
    div.field
      label for="book-author" → 'library.book.field.author' | translate
      input pInputText id="book-author"
        [(ngModel)]="author"
        [placeholder]="'library.book.field.author_placeholder' | translate"
    div.field
      label for="book-year" → 'library.book.field.year' | translate
      p-inputnumber inputId="book-year"
        [(ngModel)]="year"
        [useGrouping]="false" [min]="1000" [max]="2100"
        [placeholder]="'library.book.field.year_placeholder' | translate"

  // Editorial + Edición (fila de dos)
  div.field-row
    div.field
      label for="book-publisher" → 'library.book.field.publisher' | translate
      input pInputText id="book-publisher"
        [(ngModel)]="publisher"
        [placeholder]="'library.book.field.publisher_placeholder' | translate"
    div.field
      label for="book-edition" → 'library.book.field.edition' | translate
      input pInputText id="book-edition"
        [(ngModel)]="edition"
        [placeholder]="'library.book.field.edition_placeholder' | translate"

  // ISBN
  div.field
    label for="book-isbn" → 'library.book.field.isbn' | translate
    input pInputText id="book-isbn"
      [(ngModel)]="isbn"
      [placeholder]="'library.book.field.isbn_placeholder' | translate"

  // URL de referencia
  div.field
    label for="book-url" → 'library.book.field.url' | translate
    input pInputText id="book-url" type="url"
      [(ngModel)]="url"
      [placeholder]="'library.book.field.url_placeholder' | translate"

  // Notas
  div.field
    label for="book-notes" → 'library.book.field.notes' | translate
    textarea pTextarea id="book-notes"
      [(ngModel)]="notes"
      rows="4"
      [placeholder]="'library.book.field.notes_placeholder' | translate"

  // Categorías (multi-select con árbol de checkboxes)
  div.field
    label for="book-categories" → 'library.book.field.categories' | translate
    p-treeselect inputId="book-categories"
      [(ngModel)]="selectedCategoryNodes"
      [options]="categoryTreeNodes()"
      selectionMode="checkbox"
      [placeholder]="'library.book.field.categories_placeholder' | translate"
      display="chip"
      appendTo="body"
      style="width: 100%"

  // Portada
  div.field
    label → 'library.book.field.cover' | translate
    div.cover-section
      @if coverUrl()
        img.cover-preview [src]="coverUrl()" alt="portada"
      @else
        div.cover-placeholder
          i.pi.pi-image
      input.file-input #coverFileInput type="file"
        accept="image/*"
        (change): onCoverFileChange($event)
      p-button severity="secondary" size="small"
        [label]: 'library.book.field.cover_upload' | translate
        (onClick): coverFileInput.click()
      @if coverUrl()
        p-button [text] severity="danger" size="small"
          [label]: 'library.book.field.cover_remove' | translate
          (onClick): removeCover()
```

## Interactions

- **ngOnInit**:
  1. `CategoryService.getAll()` → convierte con `toTreeNodes()` → `categoryTreeNodes.set(result)`.
  2. Si hay `:id` en la ruta: `BookService.getById(id)` → rellena todas las señales + `selectedCategoryNodes.set(findNodesByIds(nodes, book.categoryIds))`.

- **save()**:
  - Si `title().trim()` vacío → `saving.set(true)` para mostrar el error y retorna.
  - Construye `payload` con todos los campos. `categoryIds` = `selectedCategoryNodes().map(n => n.data)`.
  - Modo creación: `BookService.create(payload)`. Si `coverFile()` → `BookService.uploadCover(newBook.id, coverFile())`.
  - Modo edición: `BookService.update(id, payload)`. Si `coverFile()` → `BookService.uploadCover(id, coverFile())`.
  - En éxito: `router.navigate(['/library/books'])`.
  - En error: `p-toast severity="error"` con `i18n: 'library.book.save_error'`.

- **cancel()**: `router.navigate(['/library/books'])`.

- **onCoverFileChange(event)**: lee `event.target.files[0]` → `coverFile.set(file)` + `coverUrl.set(URL.createObjectURL(file))`.

- **removeCover()**: `coverFile.set(null)` + `coverUrl.set(null)`.

## Layout

Columna única. `max-width: 640px; padding: 24px; display: flex; flex-direction: column; gap: 24px;`

`.field-row`: `display: grid; grid-template-columns: 1fr 1fr; gap: 16px;`

`.cover-section`: `display: flex; flex-direction: column; gap: 8px; align-items: flex-start;`

## Responsive

| Elemento        | Móvil (< 768px)                  | Escritorio (≥ 768px)              |
| --------------- | -------------------------------- | --------------------------------- |
| `.page-content` | `padding: 16px; max-width: 100%` | `padding: 24px; max-width: 640px` |
| `.field-row`    | `grid-template-columns: 1fr`     | `grid-template-columns: 1fr 1fr`  |

## Loading state

En edición: las señales están vacías mientras carga. No hay skeleton específico — el formulario se muestra vacío hasta que `ngOnInit` completa. En error de carga: `p-toast severity="error"` + `cancel()`.

## Empty states

Sin listas en el formulario.

## CSS classes

```css
.sticky-header {
  position: sticky;
  top: var(--topnav-height, 56px);
  z-index: 99;
  background: var(--surface-card);
  border-bottom: 1px solid var(--surface-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.sticky-header__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  gap: 16px;
}
.sticky-header__bar h1 {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 700;
  flex: 1;
}
.header-actions {
  display: flex;
  gap: 8px;
}
.page-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
  max-width: 640px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
}
.required-mark {
  color: var(--danger-color);
}
.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.cover-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
}
.cover-preview {
  width: 80px;
  height: 110px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid var(--surface-border);
}
.cover-placeholder {
  width: 80px;
  height: 110px;
  border: 1px dashed var(--surface-border);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-color-secondary);
  font-size: 1.5rem;
}
.file-input {
  display: none;
}
.error-text {
  color: var(--danger-color);
  font-size: var(--text-sm);
  margin-top: 4px;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
    max-width: 100%;
  }
  .field-row {
    grid-template-columns: 1fr;
  }
}
```

## i18n keys

| Key                                         | Spanish                         |
| ------------------------------------------- | ------------------------------- |
| `library.book.new_title`                    | Nuevo libro                     |
| `library.book.edit_title`                   | Editar libro                    |
| `library.book.field.title`                  | Título                          |
| `library.book.field.title_placeholder`      | Título del libro                |
| `library.book.field.author`                 | Autor                           |
| `library.book.field.author_placeholder`     | Nombre del autor                |
| `library.book.field.year`                   | Año                             |
| `library.book.field.year_placeholder`       | Año de publicación              |
| `library.book.field.publisher`              | Editorial                       |
| `library.book.field.publisher_placeholder`  | Nombre de la editorial          |
| `library.book.field.edition`                | Edición                         |
| `library.book.field.edition_placeholder`    | Ej: 2ª edición                  |
| `library.book.field.isbn`                   | ISBN                            |
| `library.book.field.isbn_placeholder`       | 978-...                         |
| `library.book.field.url`                    | URL de referencia               |
| `library.book.field.url_placeholder`        | https://...                     |
| `library.book.field.notes`                  | Notas                           |
| `library.book.field.notes_placeholder`      | Notas personales sobre el libro |
| `library.book.field.categories`             | Categorías                      |
| `library.book.field.categories_placeholder` | Seleccionar categorías          |
| `library.book.field.cover`                  | Portada                         |
| `library.book.field.cover_upload`           | Subir imagen                    |
| `library.book.field.cover_remove`           | Eliminar portada                |
| `library.book.save_error`                   | Error al guardar el libro       |
| `validation.book.title_required`            | El título es obligatorio        |
| `action.save`                               | Guardar                         |
| `action.cancel`                             | Cancelar                        |

## Validation

| Key                              | fieldId      | Condición                                  |
| -------------------------------- | ------------ | ------------------------------------------ |
| `validation.book.title_required` | `book-title` | `title().trim()` vacío al intentar guardar |

La validación se muestra inline debajo del campo (no en `app-validation-summary`). El botón guardar no está deshabilitado — la validación se activa al pulsar guardar.
