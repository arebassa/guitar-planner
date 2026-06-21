# LibraryChordProgressionsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-chord-progressions-page`
- **File**: `frontend/src/app/infrastructure/library/library-chord-progressions-page.component.ts`
- **Route (list)**: `/library/chord-progressions`
- **Route (create)**: `/library/chord-progressions/new`
- **Route (edit)**: `/library/chord-progressions/:id/edit`

## Purpose

Página de gestión de la biblioteca de progresiones de acordes. Lista las progresiones existentes y permite crear, editar y eliminar. Usa `ChordProgressionFormComponent` para el formulario de creación/edición.

## Componente de formulario

Los campos de la progresión (nombre, lista de acordes, tonalidad) los renderiza `ChordProgressionFormComponent`. Ver `specs/ui/chord-progression-form.spec.md`.

## State (página de lista)

- `progressions = signal<ChordProgression[]>([])` — lista cargada de la API
- `loading = signal(false)`
- `chordProgressionService = inject(ChordProgressionService)`
- `router = inject(Router)`

## State (página de formulario)

- `progression = signal<ChordProgression | null>(null)` — null en creación, poblado en edición
- `isEditMode = computed(() => this.progression() !== null)`
- `form = new FormGroup({ ...createChordProgressionFormControls() })`
- `isTouched = signal(false)`
- `pendingValidations = computed<ValidationItem[]>(...)`
- `chordProgressionService = inject(ChordProgressionService)`
- `router = inject(Router)`

## Template — Lista (`/library/chord-progressions`)

```
div.sticky-header
  div.sticky-header__bar
    h1.page-title: i18n: 'library.chord_progression.title'
    p-button [primary] icon="pi pi-plus"
      label: i18n: 'library.chord_progression.new'
      (onClick): router.navigate(['/library/chord-progressions/new'])

div.page-content
  @if loading()
    p-skeleton height="60px" styleClass="w-full" // × 3

  @else if progressions().length === 0
    p-message severity="info"
      [text]: 'library.chord_progression.empty' | translate

  @else
    div.progression-list
      @for prog of progressions(); track prog.id
        div.progression-card
          div.progression-card__info
            span.progression-name {{ prog.name }}
            div.progression-chords
              @for ref of prog.chords; track ref.chordId
                p-tag [value]: chordNameById(ref.chordId) severity: "secondary"
            @if prog.key
              span.progression-key {{ prog.key }}
          div.progression-card__actions
            p-button [text] icon="pi pi-pencil"
              aria-label: 'action.edit' | translate
              (onClick): router.navigate(['/library/chord-progressions', prog.id, 'edit'])
            p-button [text] [severity]: "danger" icon="pi pi-trash"
              aria-label: 'action.delete' | translate
              (onClick): confirmDelete(prog)
```

## Template — Formulario (`/library/chord-progressions/new` y `/:id/edit`)

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1.page-title
      @if isEditMode()  → progression().name
      @else             → i18n: 'library.chord_progression.new'
    p-button [primary]
      label: i18n: 'action.save'
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  app-validation-summary [items]: pendingValidations() [visible]: isTouched() && form.invalid

div.page-content
  p-card
    app-chord-progression-form
      [form]: form
      (touched): isTouched.set(true)
```

## Interactions

- **confirmDelete(prog)**: `p-confirmdialog` → en confirmar llama `chordProgressionService.delete(prog.id)` → recarga lista. Si hay ejercicios que lo referencian (vía `chordProgressionId` en payload), muestra `p-toast severity="warn"` informando que los ejercicios no se ven afectados (la referencia es trazabilidad, no dependencia).
- **onSave()**: llama `chordProgressionService.create(payload)` o `chordProgressionService.update(id, payload)`. En éxito: navega a `/library/chord-progressions`. En error: `p-toast severity="error"`.
- **navigateBack()**: `router.navigate(['/library/chord-progressions'])`
- **chordNameById(id)**: resuelve el nombre del acorde desde el servicio (caché local)

## CSS classes

```css
.page-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
}

.progression-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.progression-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}

.progression-card__info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.progression-name {
  font-weight: 600;
}

.progression-chords {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.progression-key {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.progression-card__actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }
}
```

## i18n keys

| Key                                           | Spanish                               |
| --------------------------------------------- | ------------------------------------- |
| `library.chord_progression.title`             | Progresiones de acordes               |
| `library.chord_progression.new`               | Nueva progresión                      |
| `library.chord_progression.empty`             | No hay progresiones. Crea la primera. |
| `library.chord_progression.load_from`         | Cargar desde progresión               |
| `library.chord_progression.save_as`           | Guardar como progresión               |
| `library.chord_progression.save_and_continue` | Guardar y continuar                   |
| `library.chord_progression.loaded_from`       | Cargado desde progresión              |

## Validation (formulario)

- `{ key: 'validation.chord_progression.name_required', fieldId: 'field-progression-name' }` — nombre vacío
- `{ key: 'validation.chord_progression.chords_required', fieldId: 'field-progression-chords' }` — menos de 2 acordes
