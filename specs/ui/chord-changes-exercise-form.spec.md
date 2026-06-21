# ChordChangesExerciseFormPage

## Metadata

- **Type**: page
- **Selector**: app-chord-changes-exercise-form
- **File**: frontend/src/app/infrastructure/exercises/chord-changes/chord-changes-exercise-form.component.ts
- **Route (create)**: /exercises/new/chord-changes
- **Route (edit)**: /exercises/:id/edit

## Purpose

Full-page form for creating and editing an Exercise of type `chord_changes`. Shows common base fields first, then type-specific Chord Changes fields, then variations.

## State

- `exercise = signal<Exercise | null>(null)` — null when creating, populated when editing
- `isEditMode = computed(() => this.exercise() !== null)`
- `form: FormGroup` — reactive form for all fields
- `isTouched = signal(false)` — true after the user interacts with any field
- `pendingValidations = computed<ValidationItem[]>(...)` — items for app-validation-summary
- `chordSearchResults = signal<Chord[]>([])` — autocomplete results
- `selectedChords = signal<ChordRef[]>([])` — list of selected chord references
- `showVariationForm = signal(false)` — toggles inline variation form
- `variationToEdit = signal<Variation | null>(null)` — null when adding, populated when editing
- `categories: CategoryTreeNode[]` — injected via CategoryService
- `exerciseService = inject(ExerciseService)`
- `chordService = inject(ChordService)`
- `categoryService = inject(CategoryService)`
- `router = inject(Router)`

## Template

### Sticky header

```
div.sticky-header [position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card)]
  div.sticky-header__bar
    p-button [text] [icon: pi-arrow-left]
      i18n: —
      aria-label: 'action.back' | translate
      (onClick): navigateBack()

    h1.page-title
      @if isEditMode()  → exercise().name
      @else             → i18n: 'exercise.chord_changes.new_title'

    p-button [primary]
      label: i18n: 'action.save'
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  app-validation-summary
    [items]: pendingValidations()
    visible: isTouched() && form.invalid
```

### Section 1 — Identificación

```
p-card
  header: i18n: 'exercise.section.identification'

  p-floatlabel
    input pInputText id="field-name"
      [formControl]: form.controls.name
      (blur): isTouched.set(true)
    label: i18n: 'exercise.field.name'

  p-selectbutton id="field-difficulty"
    [options]: [1, 2, 3, 4, 5]
    [formControl]: form.controls.difficulty
    aria-label: 'exercise.field.difficulty' | translate

  p-treeSelect id="field-categories"
    [options]: categories
    [formControl]: form.controls.categoryIds
    selectionMode: "multiple"
    display: "chip"
    placeholder: i18n: 'exercise.field.categories_placeholder'
```

### Section 2 — Propiedades

```
p-card
  header: i18n: 'exercise.section.properties'

  p-floatlabel
    p-inputnumber id="field-bpm"
      [formControl]: form.controls.bpm
      [min]: 20
      [max]: 300
    label: i18n: 'exercise.field.bpm'

  p-floatlabel
    textarea pInputTextarea id="field-success-criterion" [rows]: 2 [autoResize]: true
      [formControl]: form.controls.successCriterion
    label: i18n: 'exercise.field.success_criterion'

  p-floatlabel
    input pInputText id="field-url" type="url"
      [formControl]: form.controls.url
    label: i18n: 'exercise.field.url'

  p-floatlabel
    p-editor id="field-notes"
      [formControl]: form.controls.notes
      [style]: { height: '120px' }
    label: i18n: 'exercise.field.notes'
```

### Section 3 — Avanzado (colapsable)

```
p-accordion [value]: null
  p-accordion-panel
    header: i18n: 'exercise.section.advanced'

    p-selectbutton id="field-manual-priority"
      [options]: [{label: 'exercise.priority.low' | translate, value: 'low'},
                  {label: 'exercise.priority.normal' | translate, value: 'normal'},
                  {label: 'exercise.priority.high' | translate, value: 'high'}]
      [formControl]: form.controls.manualPriority

    p-togglebutton id="field-favorite"
      [formControl]: form.controls.favorite
      onLabel: i18n: 'exercise.field.favorite_on'
      offLabel: i18n: 'exercise.field.favorite_off'
      onIcon: "pi pi-heart-fill"
      offIcon: "pi pi-heart"

    p-floatlabel
      p-datepicker id="field-temporary-block"
        [formControl]: form.controls.temporaryBlockUntil
        [minDate]: today
        dateFormat: "dd/mm/yy"
      label: i18n: 'exercise.field.temporary_block_until'
```

### Section 4 — Adjuntos

```
p-card
  header: i18n: 'exercise.section.attachments'

  app-exercise-attachment-panel
    [exerciseId]: exercise()?.id
    visible: isEditMode()

  p-message [severity]: "info" [visible]: !isEditMode()
    text: i18n: 'exercise.attachments.save_first'
```

### Section 5 — Chord Changes

```
p-card
  header: i18n: 'exercise.section.chord_changes'

  // Chord picker
  div.field-group
    label: i18n: 'exercise.chord_changes.chords'
    p-autoComplete id="field-chords"
      [suggestions]: chordSearchResults()
      field: "name"
      [multiple]: true
      (completeMethod): searchChords($event)
      (onSelect): onChordSelected($event)
      (onUnselect): onChordRemoved($event)
      placeholder: i18n: 'exercise.chord_changes.chords_placeholder'
      // Item template required — without it PrimeNG renders [object Object]
      ng-template #item let-chord → {{ chord.name }}
    // Footer of autocomplete panel when no match:
    // p-button [text] label: 'exercise.chord_changes.create_chord' | translate
    // (onClick): openCreateChordDialog()

  // Sequence type
  p-selectbutton id="field-sequence-type"
    [options]: [{label: 'exercise.chord_changes.sequential' | translate, value: 'sequential'},
                {label: 'exercise.chord_changes.random_order' | translate, value: 'random'}]
    [formControl]: form.controls.sequenceType

  // Generation mode
  p-selectbutton id="field-generation-mode"
    [options]: [{label: 'exercise.generation.fixed' | translate, value: 'fixed'},
                {label: 'exercise.generation.random' | translate, value: 'random'}]
    [formControl]: form.controls.generationMode

  // Conditional: fixed sequence editor
  @if form.controls.generationMode.value === 'fixed'
    div.field-group
      label: i18n: 'exercise.chord_changes.sequence'
      p-orderlist id="field-sequence"
        [value]: fixedSequence()
        [dragdrop]: true
        (onReorder): onSequenceReorder($event)

  // Conditional: random constraints
  @if form.controls.generationMode.value === 'random'
    p-floatlabel
      p-inputnumber id="field-sequence-length"
        [formControl]: form.controls.randomSequenceLength
        [min]: 2
        [max]: 32
      label: i18n: 'exercise.chord_changes.sequence_length'
```

### Section 6 — Variaciones

```
p-card
  header: i18n: 'exercise.section.variations'

  // List of existing variations
  @for variation of exercise()?.variations ?? []
    p-card.variation-card
      header:
        span {{ variation.name }}
        p-tag [severity]: variationStateSeverity(variation.state)
              [value]: 'variation.state.' + variation.state | translate
      content:
        span BPM: {{ variation.bpm ?? ('variation.inherited' | translate) }}
        span i18n: 'exercise.chord_changes.beats_per_chord': {{ variation.payload.beatsPerChord }}
        span i18n: 'exercise.chord_changes.sequence_length': {{ variation.payload.sequenceLength }}
      footer:
        p-button [text] icon="pi pi-pencil" (onClick): editVariation(variation)
          aria-label: 'action.edit' | translate
        p-button [text] [severity]: "danger" icon="pi pi-archive" (onClick): archiveVariation(variation)
          aria-label: 'action.archive' | translate

  // Add / edit variation inline form
  @if !showVariationForm()
    p-button [outlined] icon="pi pi-plus"
      label: i18n: 'exercise.chord_changes.add_variation'
      (onClick): showVariationForm.set(true)

  @if showVariationForm()
    div.variation-form
      p-floatlabel
        input pInputText id="field-var-name"
          [formControl]: variationForm.controls.name
        label: i18n: 'variation.field.name'

      p-floatlabel
        p-inputnumber id="field-var-bpm"
          [formControl]: variationForm.controls.bpm
          [min]: 20 [max]: 300
          placeholder: i18n: 'variation.field.bpm_placeholder'
        label: i18n: 'variation.field.bpm'

      p-floatlabel
        p-inputnumber id="field-var-beats-per-chord"
          [formControl]: variationForm.controls.beatsPerChord
          [min]: 1 [max]: 16
        label: i18n: 'exercise.chord_changes.beats_per_chord'

      p-floatlabel
        p-inputnumber id="field-var-sequence-length"
          [formControl]: variationForm.controls.sequenceLength
          [min]: 2 [max]: 32
        label: i18n: 'exercise.chord_changes.sequence_length'

      div.form-actions
        p-button [outlined] [severity]: "secondary"
          label: i18n: 'action.cancel'
          (onClick): cancelVariationForm()
        p-button [primary]
          label: i18n: 'action.save'
          [disabled]: variationForm.invalid
          (onClick): saveVariation()
```

## Interactions

- **navigateBack()**: `router.navigate(['/exercises'])`
- **onSave()**: calls `exerciseService.create(payload)` or `exerciseService.update(id, payload)` depending on `isEditMode()`. On success: navigate to `/exercises`. On error: `p-toast` severity `error`.
- **searchChords($event)**: calls `chordService.search($event.query)` → updates `chordSearchResults()`
- **onChordSelected($event)**: appends `{ chordId: $event.id, fingeringId: null }` to `selectedChords()`
- **onChordRemoved($event)**: removes entry from `selectedChords()` where `chordId === $event.id`
- **openCreateChordDialog()**: opens inline mini-form (name only). On confirm: calls `chordService.create(name)` → adds result to `selectedChords()`
- **onSequenceReorder($event)**: updates `fixedSequence()` signal with reordered list
- **editVariation(v)**: sets `variationToEdit(v)`, `showVariationForm.set(true)`, populates `variationForm`
- **archiveVariation(v)**: `p-confirmdialog` → on confirm calls `exerciseService.archiveVariation(v.id)`
- **cancelVariationForm()**: `showVariationForm.set(false)`, `variationToEdit.set(null)`, resets `variationForm`
- **saveVariation()**: calls `exerciseService.createVariation()` or `exerciseService.updateVariation()`. On success: refreshes `exercise()`, resets form.

## Layout

### Page structure

Single column, full width, max-width: none. Content padding: `24px` on desktop, `16px` on mobile. Sections stacked vertically with `gap: 24px`.

### Sticky header

Height: `auto`. Two rows:

- Row 1 (`sticky-header__bar`): `display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 16px`. Title takes remaining space (`flex: 1; text-align: center`).
- Row 2 (validation summary): `padding: 0 24px 12px`. Hidden when `items` is empty.
  Background: `var(--surface-card)`. Border-bottom: `1px solid var(--surface-border)`. Box-shadow: `0 2px 8px rgba(0,0,0,0.15)`.

### Section cards (p-card)

Full width. Internal padding: `24px`. Fields inside each card stacked vertically with `gap: 16px`.

### Field layout per breakpoint

- **mobile (< 768px)**: single column, fields at 100% width.
- **desktop (≥ 768px)**: two-column grid (`display: grid; grid-template-columns: 1fr 1fr; gap: 16px`) for short fields (BPM, difficulty, manual priority, temporary block). Full-width for long fields (name, success criterion, notes, chord picker, sequence editor).

### Variation cards

`display: flex; flex-direction: column; gap: 8px`. Card footer: `display: flex; gap: 8px; justify-content: flex-end`. On mobile: stack 1 column. On desktop: max-width `480px`.

## Responsive

| Element                           | Mobile (< 768px)             | Desktop (≥ 768px)              |
| --------------------------------- | ---------------------------- | ------------------------------ |
| Page padding                      | 16px                         | 24px                           |
| Sticky header title               | Truncated with ellipsis      | Full text                      |
| Section cards                     | Full-width, no border-radius | Full-width, border-radius: 8px |
| Short fields (BPM, difficulty...) | 100% width                   | 2-column grid                  |
| p-selectbutton (difficulty 1–5)   | Compact, numbers only        | Numbers only                   |
| Variation cards                   | Full-width                   | max-width: 480px               |
| Variation inline form             | Full-width                   | max-width: 480px               |

## Loading state

In edit mode, the component fetches the exercise on `ngOnInit`. While loading:

- Show `p-skeleton` for each section card: one block at full width, `height: 200px`, per section.
- Do not show the sticky header save button (replace with skeleton).
- On error: show a full-width `p-message severity="error"` with `i18n: 'exercise.load_error'` and a retry button.

## Empty states

- **No variations yet**: below the section header, show `p-message severity="info"` with text `i18n: 'exercise.variations.empty'`. The "Add variation" button is always visible regardless.
- **Attachments in create mode**: section shows `p-message severity="info"` with `i18n: 'exercise.attachments.save_first'` instead of the upload panel. The upload panel only shows in edit mode (exercise has an ID).

## CSS classes (component-scoped)

Define these in the component's `styles` property (ViewEncapsulation.Emulated):

```css
.sticky-header {
  position: sticky;
  top: var(--topnav-height, 56px); /* sits below the app nav bar */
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
  flex: 1;
  text-align: center;
  margin: 0;
}

.page-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
}

.fields-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }
  .fields-grid {
    grid-template-columns: 1fr;
  }
}

.variation-card {
  max-width: 480px;
}

.variation-card__footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.variation-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 480px;
  padding: 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
}

.form-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
```

## i18n keys

All keys must be added to `frontend/src/assets/i18n/es.json` under their namespace:

| Key                                         | Spanish                                                  |
| ------------------------------------------- | -------------------------------------------------------- |
| `exercise.chord_changes.new_title`          | Nuevo ejercicio — Chord Changes                          |
| `exercise.section.identification`           | Identificación                                           |
| `exercise.section.properties`               | Propiedades                                              |
| `exercise.section.advanced`                 | Avanzado                                                 |
| `exercise.section.attachments`              | Archivos adjuntos                                        |
| `exercise.section.chord_changes`            | Chord Changes                                            |
| `exercise.section.variations`               | Variaciones                                              |
| `exercise.field.name`                       | Nombre                                                   |
| `exercise.field.bpm`                        | BPM                                                      |
| `exercise.field.success_criterion`          | Criterio de éxito                                        |
| `exercise.field.url`                        | URL de referencia                                        |
| `exercise.field.notes`                      | Notas                                                    |
| `exercise.field.categories_placeholder`     | Seleccionar categorías...                                |
| `exercise.field.difficulty`                 | Dificultad                                               |
| `exercise.field.temporary_block_until`      | Bloqueado hasta                                          |
| `exercise.field.favorite_on`                | Favorito                                                 |
| `exercise.field.favorite_off`               | Favorito                                                 |
| `exercise.priority.low`                     | Baja                                                     |
| `exercise.priority.normal`                  | Normal                                                   |
| `exercise.priority.high`                    | Alta                                                     |
| `exercise.generation.fixed`                 | Definida                                                 |
| `exercise.generation.random`                | Aleatoria                                                |
| `exercise.chord_changes.chords`             | Acordes                                                  |
| `exercise.chord_changes.chords_placeholder` | Buscar o añadir acorde...                                |
| `exercise.chord_changes.create_chord`       | Crear acorde «{name}»                                    |
| `exercise.chord_changes.sequential`         | Secuencial                                               |
| `exercise.chord_changes.random_order`       | Orden aleatorio                                          |
| `exercise.chord_changes.sequence`           | Secuencia de cambios                                     |
| `exercise.chord_changes.sequence_length`    | Longitud de secuencia                                    |
| `exercise.chord_changes.beats_per_chord`    | Pulsos por acorde                                        |
| `exercise.chord_changes.add_variation`      | Añadir variación                                         |
| `exercise.attachments.save_first`           | Guarda el ejercicio primero para poder adjuntar archivos |
| `exercise.load_error`                       | Error al cargar el ejercicio                             |
| `exercise.variations.empty`                 | Este ejercicio aún no tiene variaciones                  |
| `variation.field.name`                      | Nombre                                                   |
| `variation.field.bpm`                       | BPM                                                      |
| `variation.field.bpm_placeholder`           | Hereda del ejercicio                                     |
| `variation.inherited`                       | Heredado                                                 |
| `variation.state.proposed`                  | Propuesto                                                |
| `variation.state.accepted`                  | Aceptado                                                 |
| `variation.state.rejected`                  | Rechazado                                                |
| `action.save`                               | Guardar                                                  |
| `action.cancel`                             | Cancelar                                                 |
| `action.back`                               | Volver                                                   |
| `action.edit`                               | Editar                                                   |
| `action.archive`                            | Archivar                                                 |

## Validation

Items para `<app-validation-summary>` (visible cuando `isTouched() && form.invalid`):

- `{ key: 'validation.exercise.name_required', fieldId: 'field-name' }` — cuando `form.controls.name` está vacío
- `{ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' }` — cuando `form.controls.difficulty` es null
- `{ key: 'validation.exercise.categories_required', fieldId: 'field-categories' }` — cuando `form.controls.categoryIds` está vacío
- `{ key: 'validation.chord_changes.chords_required', fieldId: 'field-chords' }` — cuando `selectedChords()` tiene menos de 2 acordes
