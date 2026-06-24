# LibraryChordDetailPage

## Metadata

- **Type**: page
- **Selector**: `app-library-chord-detail-page`
- **File**: `frontend/src/app/infrastructure/library/library-chord-detail-page.component.ts`
- **Route**: `/library/chords/:id`

## Purpose

Página de detalle de un acorde. Muestra el encabezado con nombre, raíz, calidad, dificultad y tags, y la rejilla de digitaciones existentes (diagrama SVG + etiqueta). Permite añadir, editar y eliminar digitaciones mediante Dialog modal.

## State

- `chord = signal<Chord | null>(null)` — acorde cargado
- `fingerings = signal<ChordFingering[]>([])` — digitaciones del acorde
- `loading = signal(false)`
- `loadError = signal(false)`
- `showDialog = signal(false)` — controla la visibilidad del Dialog de digitación
- `editingId = signal<string | null>(null)` — id de la digitación en edición; null = crear
- `editingLabel = signal<string>('')` — label de la digitación en edición (para el título del Dialog)
- `editorTouched = signal(false)` — true desde la primera interacción del formulario del Dialog
- `dialogTitle = () => string` — computed: label si editando, i18n add si creando
- `editorForm = new FormGroup({ ...createChordFingeringFormControls() })`
- `chordService = inject(ChordService)`
- `fingeringService = inject(ChordFingeringService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Template

```
p-toast
p-confirmdialog

// Dialog de creación/edición de digitación
p-dialog
  [visible]="showDialog()"
  (visibleChange)="!$event && cancelEditor()"
  [modal]=true
  [header]="dialogTitle()"
  [style]="{ width: 'min(96vw, 760px)' }"
  [draggable]=false [resizable]=false

  app-chord-fingering-editor
    [form]="editorForm"
    (touched)="editorTouched.set(true)"

  ng-template #footer
    div.dialog-footer
      p-button [outlined] severity="secondary"
        [label]: 'action.cancel' | translate
        (onClick): cancelEditor()
      p-button [primary]
        [label]: 'action.save' | translate
        [disabled]: editorForm.invalid
        (onClick): editingId() ? saveEdit(editingId()!) : saveNew()

// Sticky header
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1 → chord()?.name ?? '...'
    div.header-actions
      p-button [outlined] severity="secondary" icon="pi pi-pencil"
        [label]: 'action.edit' | translate
        [disabled]: !chord()
        (onClick): editChord()
      p-button [outlined] severity="danger" icon="pi pi-trash"
        [label]: 'action.delete' | translate
        [disabled]: !chord()
        (onClick): confirmDeleteChord()

// Page content
div.page-content

  @if loading()
    p-skeleton height="120px" styleClass="w-full"  // × 1
    p-skeleton height="200px" styleClass="w-full"  // × 1

  @else if loadError()
    p-message severity="error"
      [text]: 'library.chord.load_error' | translate

  @else
    // Header card with chord metadata
    div.chord-meta-card
      div.chord-meta-card__left
        h2.chord-meta__name {{ chord()?.name }}
        @if chord()?.root || chord()?.quality
          span.chord-meta__subtitle
            {{ chord()?.root }}{{ chord()?.quality && chord()?.quality !== 'major' ? ' ' + chord()?.quality : '' }}
        @if chord()?.tags?.length > 0
          div.chord-meta__tags
            @for tag of chord()?.tags ?? []; track tag
              p-tag [value]="tag" severity="secondary"
      div.chord-meta-card__right
        @if chord()?.difficulty
          p-tag severity="info"
            [value]="'★'.repeat(chord()!.difficulty!)"

    // Fingerings section
    div.fingerings-section
      div.fingerings-section__header
        h3 → 'library.chord.fingering.title' | translate
        p-button [outlined] severity="secondary" icon="pi pi-plus"
          [label]: 'library.chord.fingering.add' | translate
          (onClick): startCreate()

      @if fingerings().length === 0
        p-message severity="info"
          [text]: 'library.chord.fingering.empty' | translate

      div.fingerings-grid
        @for f of fingerings(); track f.id
          div.fingering-card
            app-chord-diagram [fingeringData]="f.fingeringData"
            span.fingering-card__label {{ f.label }}
            div.fingering-card__actions
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): startEdit(f)
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(f)
```

## Interactions

- **ngOnInit**: carga en paralelo `ChordService.getById(chordId)` + `ChordFingeringService.getAll(chordId)`.
- **navigateBack()**: `router.navigate(['/library/chords'])`.
- **editChord()**: `router.navigate(['/library/chords', chordId, 'edit'])`.
- **confirmDeleteChord()**: `p-confirmdialog` con `i18n: 'library.chord.delete_confirm'` → en confirmar: `ChordService.delete(chordId)` → navega a `/library/chords`. En error: `p-toast severity="error"`.
- **startCreate()**: resetea el formulario, `editingId(null)`, `showDialog(true)`.
- **startEdit(f)**: `editingId(f.id)`, `editingLabel(f.label)`, rellena `editorForm.setValue({...f.fingeringData})`, `showDialog(true)`.
- **cancelEditor()**: `showDialog(false)`, resetea señales y formulario.
- **saveNew()**: `ChordFingeringService.create(chordId, payload)` → `cancelEditor()` + recarga lista. En error: `p-toast severity="error"`.
- **saveEdit(id)**: `ChordFingeringService.update(chordId, id, payload)` → igual. En error: `p-toast severity="error"`.
- **confirmDelete(f)**: `p-confirmdialog` → en confirmar: `ChordFingeringService.delete(chordId, f.id)` + recarga lista. En error: `p-toast severity="error"`.

El `payload` se construye con `extractChordFingeringData(editorForm)`.

## Layout

- `.sticky-header`: sticky, `top: var(--topnav-height, 56px)`, `z-index: 99`.
- `.page-content`: `display: flex; flex-direction: column; gap: 24px; padding: 24px; max-width: 1400px; margin: 0 auto;`
- `.chord-meta-card`: card visual (`border`, `border-radius: 8px`, `background: var(--surface-card)`, `padding: 20px`), `display: flex; justify-content: space-between; align-items: flex-start;`

## Responsive

| Element            | Mobile (< 768px)         | Desktop (≥ 768px)     |
| ------------------ | ------------------------ | --------------------- |
| `.page-content`    | `padding: 16px`          | `padding: 24px`       |
| `.chord-meta-card` | `flex-direction: column` | `flex-direction: row` |
| `.fingerings-grid` | `minmax(140px, 1fr)`     | `minmax(180px, 1fr)`  |

## Loading state

`@if loading()` muestra dos `p-skeleton`. `@if loadError()` muestra `p-message severity="error"`.

## Empty states

- **Sin digitaciones**: `p-message severity="info"` con `'library.chord.fingering.empty'`.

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
  font-size: 1.2rem;
  font-weight: 700;
  flex: 1;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.page-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
  box-sizing: border-box;
}
.chord-meta-card {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding: 20px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}
.chord-meta-card__left {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chord-meta-card__right {
  flex-shrink: 0;
}
.chord-meta__name {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--primary-color);
}
.chord-meta__subtitle {
  font-size: 0.95rem;
  color: var(--text-color-secondary);
}
.chord-meta__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.fingerings-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.fingerings-section__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.fingerings-section__header h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.fingerings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}
.fingering-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}
.fingering-card__label {
  font-weight: 600;
  font-size: 0.9rem;
}
.fingering-card__actions {
  display: flex;
  gap: 4px;
}
.dialog-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }
  .chord-meta-card {
    flex-direction: column;
  }
  .fingerings-grid {
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  }
}
```

## i18n keys

| Key                                      | Spanish                                |
| ---------------------------------------- | -------------------------------------- |
| `library.chord.load_error`               | Error al cargar el acorde              |
| `library.chord.delete_confirm`           | ¿Eliminar el acorde «{{name}}»?        |
| `library.chord.delete_error`             | Error al eliminar el acorde            |
| `library.chord.fingering.title`          | Digitaciones                           |
| `library.chord.fingering.add`            | Añadir digitación                      |
| `library.chord.fingering.empty`          | No hay digitaciones. Añade la primera. |
| `library.chord.fingering.save_error`     | Error al guardar la digitación         |
| `library.chord.fingering.delete_error`   | Error al eliminar la digitación        |
| `library.chord.fingering.delete_confirm` | ¿Eliminar la digitación «{{label}}»?   |
| `action.edit`                            | Editar                                 |
| `action.delete`                          | Eliminar                               |
| `action.cancel`                          | Cancelar                               |
| `action.save`                            | Guardar                                |
