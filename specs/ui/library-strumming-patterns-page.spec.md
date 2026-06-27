# LibraryStrummingPatternsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-strumming-patterns-page`
- **File**: `frontend/src/app/infrastructure/library/library-strumming-patterns-page.component.ts`
- **Route (list)**: `/library/strumming-patterns`
- **Route (create)**: `/library/strumming-patterns/new`
- **Route (edit)**: `/library/strumming-patterns/:id/edit`

## Purpose

Página de gestión de la biblioteca de patrones de rasgueo. Lista los patrones existentes y permite crear, editar y eliminar. Usa `StrummingPatternFormComponent` para el formulario de creación/edición.

## Componente de formulario

Los campos del patrón (nombre, compás, subdivisión, barras, grid de golpes) los renderiza `StrummingPatternFormComponent`. Ver `specs/ui/strumming-pattern-form.spec.md`.

## State (página de lista)

- `patterns = signal<StrummingPattern[]>([])` — lista cargada de la API
- `loading = signal(false)`
- `strummingPatternService = inject(StrummingPatternService)`
- `router = inject(Router)`

## State (página de formulario)

- `pattern = signal<StrummingPattern | null>(null)` — null en creación, poblado en edición
- `isEditMode = computed(() => this.pattern() !== null)`
- `form = new FormGroup({ ...createStrummingPatternFormControls() })`
- `isTouched = signal(false)`
- `pendingValidations = computed<ValidationItem[]>(...)`
- `strummingPatternService = inject(StrummingPatternService)`
- `router = inject(Router)`

## Template — Lista (`/library/strumming-patterns`)

```
p-toast
p-confirmdialog

div.page-layout
  aside.filter-panel
    // ... secciones de filtro (compás, etc.)

  div.main-area
    div.page-header
      div.header-text
        h1.page-title: 'library.strumming_pattern.title' | translate
        p.page-subtitle: 'library.strumming_pattern.subtitle' | translate
      p-button icon="pi pi-plus"
        [label]: 'library.strumming_pattern.new' | translate
        (onClick): router.navigate(['/library/strumming-patterns/new'])

    div.search-bar
      input pInputText class="search-input"
        [placeholder]: 'library.strumming_pattern.search_placeholder' | translate
        [value]: searchQuery()
        (input): searchQuery.set($any($event.target).value)

    @if loading()
      div.skeleton-list
        p-skeleton height="48px" styleClass="w-full"  // × 3

    @else if filteredPatterns().length === 0
      @if hasActiveFilters() || searchQuery()
        p-message severity="info"
          [text]: 'library.strumming_pattern.empty_filtered' | translate
      @else
        p-message severity="info"
          [text]: 'library.strumming_pattern.empty' | translate

    @else
      div.card-list
        @for pattern of filteredPatterns(); track pattern.id
          div.pattern-card
            div.pattern-card__row
              div.pattern-card__name
                span.pattern-name {{ pattern.name }}
                span.pattern-meta
                  {{ pattern.timeSignature }} · {{ pattern.bars }} {{ 'exercise.strumming.bars' | translate }}
              div.pattern-card__actions
                p-button [text] icon="pi pi-pencil"
                  [ariaLabel]: 'action.edit' | translate
                  (onClick): router.navigate(['/library/strumming-patterns', pattern.id, 'edit'])
                p-button [text] severity="danger" icon="pi pi-trash"
                  [ariaLabel]: 'action.delete' | translate
                  (onClick): confirmDelete(pattern)
```

## Template — Formulario (`/library/strumming-patterns/new` y `/:id/edit`)

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1.page-title
      @if isEditMode()  → pattern().name
      @else             → i18n: 'library.strumming_pattern.new'
    p-button [primary]
      label: i18n: 'action.save'
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  app-validation-summary [items]: pendingValidations() [visible]: isTouched() && form.invalid

div.page-content
  p-card
    app-strumming-pattern-form
      [form]: form
      (touched): isTouched.set(true)
```

## Interactions

- **confirmDelete(pattern)**: `p-confirmdialog` → en confirmar llama `strummingPatternService.delete(pattern.id)` → recarga lista. Si hay ejercicios que lo referencian, muestra `p-toast severity="error"` con `i18n: 'library.strumming_pattern.delete_in_use'`.
- **onSave()**: llama `strummingPatternService.create(payload)` o `strummingPatternService.update(id, payload)`. En éxito: navega a `/library/strumming-patterns`. En error: `p-toast severity="error"`.
- **navigateBack()**: `router.navigate(['/library/strumming-patterns'])`

## CSS classes

```css
.page-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
}

.pattern-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pattern-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}

.pattern-card__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pattern-name {
  font-weight: 600;
}

.pattern-meta {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.pattern-card__actions {
  display: flex;
  gap: 4px;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }
}
```

## i18n keys

| Key                                          | Spanish                                          |
| -------------------------------------------- | ------------------------------------------------ |
| `library.strumming_pattern.title`            | Patrones de rasgueo                              |
| `library.strumming_pattern.new`              | Nuevo patrón                                     |
| `library.strumming_pattern.empty`            | No hay patrones de rasgueo. Crea el primero.     |
| `library.strumming_pattern.delete_in_use`    | Este patrón está usado por ejercicios existentes |
| `library.strumming_pattern.pick`             | Patrón de rasgueo                                |
| `library.strumming_pattern.pick_placeholder` | Buscar patrón...                                 |
| `library.strumming_pattern.create_inline`    | Crear nuevo patrón                               |
| `library.strumming_pattern.save_and_use`     | Guardar y usar                                   |

## Validation (formulario)

- `{ key: 'validation.strumming_pattern.name_required', fieldId: 'field-pattern-name' }` — nombre vacío
