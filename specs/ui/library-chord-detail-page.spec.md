# LibraryChordDetailPage

## Metadata

- **Type**: page
- **Selector**: `app-library-chord-detail-page`
- **File**: `frontend/src/app/infrastructure/library/library-chord-detail-page.component.ts`
- **Route**: `/library/chords/:id`

## Purpose

Página de detalle de un acorde. Muestra la rejilla de digitaciones existentes (cada una con su diagrama SVG) y permite añadir, editar y eliminar digitaciones mediante un Dialog modal.

## State

- `chord = signal<Chord | null>(null)` — acorde cargado
- `fingerings = signal<ChordFingering[]>([])` — digitaciones del acorde
- `loading = signal(false)`
- `loadError = signal(false)`
- `showDialog = signal(false)` — controla la visibilidad del Dialog
- `editingId = signal<string | null>(null)` — id de la digitación en edición; null = crear
- `editingLabel = signal<string>('')` — label de la digitación en edición (para el título del Dialog)
- `editorTouched = signal(false)` — true desde la primera interacción del formulario del Dialog
- `dialogTitle = () => string` — computed: label si editando, i18n add si creando
- `editorForm = new FormGroup({ ...createChordFingeringFormControls() })`
- `chordService = inject(ChordService)`
- `fingeringService = inject(ChordFingeringService)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`

## Template

```
p-toast
p-confirmdialog

// Dialog de creación/edición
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

div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1 → chord()?.name ?? '...'
    p-button [primary] icon="pi pi-plus"
      [label]: 'library.chord.fingering.add' | translate
      (onClick): startCreate()

div.page-content
  @if loading()
    p-skeleton height="200px" styleClass="w-full"  // × 3

  @else if loadError()
    p-message severity="error"
      [text]: 'library.chord.load_error' | translate

  @else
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

- **ngOnInit**: carga paralela `ChordService.getById(chordId)` + `ChordFingeringService.getAll(chordId)`.
- **navigateBack()**: navega a `/library/chords`.
- **startCreate()**: resetea el formulario, pone `editingId(null)`, `showDialog(true)`.
- **startEdit(f)**: pone `editingId(f.id)`, `editingLabel(f.label)`, rellena `editorForm.setValue({...f.fingeringData})`, `showDialog(true)`.
- **cancelEditor()**: `showDialog(false)`, resetea señales y formulario.
- **saveNew()**: llama `ChordFingeringService.create(chordId, payload)` → `cancelEditor()` + recarga lista. En error: `p-toast severity="error"`.
- **saveEdit(id)**: llama `ChordFingeringService.update(chordId, id, payload)` → igual. En error: `p-toast`.
- **confirmDelete(f)**: `p-confirmdialog` → en confirmar: `ChordFingeringService.delete(chordId, f.id)` + recarga lista. En error: `p-toast`.

El `payload` para create/edit se construye con `extractChordFingeringData(editorForm)`.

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
.page-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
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
}
```

## i18n keys

| Key                                      | Español                                |
| ---------------------------------------- | -------------------------------------- |
| `library.chord.fingering.add`            | Añadir posición                        |
| `library.chord.fingering.empty`          | No hay digitaciones. Crea la primera.  |
| `library.chord.fingering.save_error`     | Error al guardar la digitación         |
| `library.chord.fingering.delete_error`   | Error al eliminar la digitación        |
| `library.chord.fingering.delete_confirm` | ¿Eliminar la digitación "{{ label }}"? |
| `library.chord.load_error`               | Error al cargar el acorde              |
