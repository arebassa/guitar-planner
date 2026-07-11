# ChordChangesExerciseFormPage

## Metadata

- **Type**: page
- **Selector**: app-chord-changes-exercise-form
- **File**: frontend/src/app/infrastructure/exercises/forms/chord-changes-exercise-form.component.ts
- **Route (create)**: /exercises/new/chord-changes
- **Route (edit)**: /exercises/:id/edit (when exercise.type === 'chord_changes')

## Purpose

Full-page form for creating and editing an Exercise of type `chord_changes`. Shows common base fields first (via `ExerciseFormBaseFieldsComponent`), then type-specific Chord Changes fields (chord picker con atajos de biblioteca), then variations.

## Componente compartido

Los campos de una progresión de acordes (nombre, lista de acordes, tonalidad) están encapsulados en `ChordProgressionFormComponent` (`app-chord-progression-form`). Este componente se usa:

- **Aquí** (inline) cuando el usuario elige "Guardar como progresión" para crear una `ChordProgression` de la biblioteca a partir de los acordes seleccionados.
- **En `/library/chord-progressions/new`** como formulario principal de la página de biblioteca.

Ver `specs/ui/chord-progression-form.spec.md` para la spec completa del componente compartido.

La tarjeta de "acorde + digitación" (nombre, diagrama pequeño, digitación seleccionable) está encapsulada en `ChordFingeringCardComponent` (`app-chord-fingering-card`), compartida con `ChordProgressionFormComponent`. Ver `specs/ui/chord-fingering-card.spec.md`.

El editor de "Secuencia de cambios" (modo Definida) usa directamente `ChordSequenceEditorComponent` (`app-chord-sequence-editor`) — buscador + paleta + arrastre con repetidos y digitación por posición. Ver `specs/ui/chord-sequence-editor.spec.md`.

## Dos modelos de datos, uno por modo de generación

Esta pantalla mantiene **dos estructuras de acordes independientes**, una por cada valor de `generationMode`, migradas automáticamente al cambiar de modo (ver `onGenerationModeChange`):

- **`selectedChords`** (modo `random`): el _pool_ — acordes únicos, una digitación cada uno, sin orden. Alimenta el campo "Acordes" (autocomplete + `chord-pool-list`) y la generación aleatoria en ejecución.
- **`fixedChordSequence`** (modo `fixed`): la _secuencia_ — acordes ordenados, **pueden repetirse**, cada posición con su propia digitación (independiente de otras apariciones del mismo acorde). Alimenta `app-chord-sequence-editor` directamente.

`payload.chords` (el pool) solo se guarda relleno en modo `random`; en modo `fixed` se guarda vacío (`[]`) — el pool no se usa cuando hay una secuencia explícita. `payload.sequence` es `ChordRef[]` (no `string[]`) para poder llevar la digitación por posición; solo se guarda en modo `fixed`.

## State

- `exercise = signal<Exercise | null>(null)` — null when creating, populated when editing
- `isEditMode = computed(() => this.exercise() !== null)`
- `form = new FormGroup({ ...createBaseExerciseFormControls(), sequenceType, generationMode, randomSequenceLength })` — base controls + chord-changes-specific controls
- `isTouched = signal(false)` — true after the user interacts with any field
- `pendingValidations = computed<ValidationItem[]>(...)` — items for app-validation-summary
- `chordSearchResults = signal<Chord[]>([])` — autocomplete results (modo `random`)
- `selectedChords = signal<ChordRef[]>([])` — pool único de acordes (modo `random`); `{ chordId: string; fingeringId: string | null }`
- `fixedChordSequence = signal<ChordRef[]>([])` — secuencia ordenada, con repetidos, digitación por posición (modo `fixed`)
- `sourceProgressionId = signal<string | null>(null)` — id de la progresión de origen (trazabilidad; null si los acordes se seleccionaron manualmente)
- `savingAsProgression = signal(false)` — true cuando el usuario elige guardar como progresión
- `newProgressionForm = new FormGroup({ ...createChordProgressionFormControls() })` — formulario inline para guardar la progresión
- `showVariationForm = signal(false)` — toggles inline variation form
- `variationToEdit = signal<Variation | null>(null)` — null when adding, populated when editing
- `exerciseService = inject(ExerciseService)`
- `chordService = inject(ChordService)`
- `chordProgressionService = inject(ChordProgressionService)`
- `router = inject(Router)`
- `@ViewChild('baseFields') baseFields: ExerciseFormBaseFieldsComponent` — used on save to collect staged attachments via `baseFields.getStagedFiles()`
- `@ViewChild(ChordSequenceEditorComponent) sequenceEditor?: ChordSequenceEditorComponent` — used by `onProgressionSelected` to push new data into the already-mounted sequence editor when "Cargar desde progresión" is used while in Fixed mode (its `[initialValue]` only seeds once on mount, so pushing new data requires calling `sequenceEditor.load(...)` imperatively)

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent`. Do not inject `CategoryService` here.

## Template

### Sticky header

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] [icon: pi-arrow-left]
      aria-label: 'action.back' | translate
      (onClick): navigateBack()

    h1.page-title
      @if isEditMode()  → exercise().name
      @else             → i18n: 'exercise.chord_changes.new_title'

    @if loading()
      p-skeleton width="80px" height="36px"
    @else
      p-button [primary]
        label: i18n: 'action.save'
        [disabled]: form.invalid || !isTouched()
        (onClick): onSave()

  app-validation-summary
    [items]: pendingValidations()
    visible: isTouched() && form.invalid
```

### Sections 1–4 — Base fields (shared)

```
app-exercise-form-base-fields #baseFields
  [form]: form
  [exerciseId]: exercise()?.id ?? null
  [exerciseToFill]: exercise()
  (touched): isTouched.set(true)
```

These four sections (Identificación, Propiedades, Avanzado, Adjuntos) are rendered entirely by `ExerciseFormBaseFieldsComponent`. The component manages:

- Category tree loading via `CategoryService`
- Difficulty and priority option lists
- Filling the base form controls when `exerciseToFill` changes (reactive `effect()` in the child's constructor)
- Staging file uploads in create mode; call `baseFields.getStagedFiles()` in `onSave()` to retrieve them

The chord-changes-specific controls (`sequenceType`, `generationMode`, `randomSequenceLength`) live in the form of the parent component and are filled by `fillTypeFields(ex)` called in the parent's `ngOnInit`.

### Loading state

```
@if loading()
  div.page-content
    p-skeleton height="200px" styleClass="w-full"  // × 5 placeholders (4 base + 1 chord changes)
```

### Error state

```
@if loadError()
  div.page-content
    p-message severity="error" [text]: 'exercise.load_error' | translate
```

### Section 5 — Chord Changes

```
p-card
  header: i18n: 'exercise.section.chord_changes'

  // Generation mode — first, since it decides which widget renders below
  div.field
    label: i18n: 'exercise.generation.fixed' + ' / ' + 'exercise.generation.random'
    p-selectbutton id="field-generation-mode"
      [options]: [{label: 'exercise.generation.fixed' | translate, value: 'fixed'},
                  {label: 'exercise.generation.random' | translate, value: 'random'}]
      [formControl]: form.controls.generationMode
      (onChange): onGenerationModeChange($event.value)

  // Chords / sequence — label + library shortcuts shared by both modes
  div.field-group
    label [attr.for]: activeChordsFieldId() → i18n: activeChordsLabelKey()
      // activeChordsLabelKey() = 'exercise.chord_changes.sequence' when fixed,
      // 'exercise.chord_changes.chords' when random
      // activeChordsFieldId() = 'field-chord-sequence' when fixed, 'field-chords' when random

    div.chord-library-actions
      p-button [text] [icon]: "pi pi-download"
        label: i18n: 'library.chord_progression.load_from'
        (onClick): openProgressionPicker()

      @if canSaveAsProgression()
        p-button [text] [icon]: "pi pi-save"
          label: i18n: 'library.chord_progression.save_as'
          (onClick): openSaveAsProgression()

      @if sourceProgressionId()
        p-tag [value]: 'library.chord_progression.loaded_from' | translate
              severity: "secondary"

    @if loadingFromProgression()
      p-autoComplete id="field-progression-picker"
        [suggestions]: progressionSearchResults()
        field: "name"
        (completeMethod): searchProgressions($event)
        (onSelect): onProgressionSelected($event)
        placeholder: i18n: 'library.chord_progression.load_from'
        ng-template #item let-p → {{ p.name }}

    @if form.controls.generationMode.value === 'random'
      // Chord picker — pool, no order, no repeats
      p-autoComplete id="field-chords"
        [suggestions]: chordSearchResults()
        field: "name"
        [multiple]: true
        (completeMethod): searchChords($event)
        (onSelect): onChordSelected($event)
        (onUnselect): onChordRemoved($event)
        placeholder: i18n: 'exercise.chord_changes.chords_placeholder'
        ng-template #item let-chord → {{ chord.name }}

      // Acordes seleccionados con su digitación — fila que envuelve según ancho.
      // Reusa app-chord-fingering-card, sin borrado propio: quitar un acorde
      // se hace desde los chips del autocomplete de arriba.
      @if selectedChords().length > 0
        div.chord-pool-list
          @for ref of selectedChords() track ref.chordId
            app-chord-fingering-card
              [chordId]: ref.chordId
              [name]: chordNameById(ref.chordId)
              [fingeringId]: ref.fingeringId
              [showDelete]: false
              (fingeringIdChange): onFingeringChange(ref.chordId, $event)
    @else
      // Fixed mode: one widget replaces search + pool + old ordered-list.
      // Its own search adds chords; repeats allowed; per-position fingering
      // and per-position delete; drag to reorder.
      app-chord-sequence-editor
        fieldId="field-chord-sequence"
        [initialValue]: fixedChordSequence()
        (valueChange): onFixedSequenceChange($event)

  // Formulario inline guardar como progresión (ambos modos)
  @if savingAsProgression()
    div.inline-progression-form
      app-chord-progression-form
        [form]: newProgressionForm
        (touched): isTouched.set(true)

      div.inline-form-actions
        p-button [outlined] [severity]: "secondary"
          label: i18n: 'action.cancel'
          (onClick): cancelSaveAsProgression()
        p-button [primary]
          label: i18n: 'library.chord_progression.save_and_continue'
          [disabled]: newProgressionForm.invalid
          (onClick): saveProgression()

  // Sequence type — only shown (and only meaningful) in random mode: it decides
  // how buildSequence() draws from the chord pool at execution time.
  @if form.controls.generationMode.value === 'random'
    div.field
      label: i18n: 'exercise.chord_changes.sequential' + ' / ' + 'exercise.chord_changes.random_order'
      p-selectbutton id="field-sequence-type"
        [options]: [{label: 'exercise.chord_changes.sequential' | translate, value: 'sequential'},
                    {label: 'exercise.chord_changes.random_order' | translate, value: 'random'}]
        [formControl]: form.controls.sequenceType

    p-floatlabel
      p-inputnumber id="field-sequence-length"
        [formControl]: form.controls.randomSequenceLength
        [min]: 2
        [max]: 32
      label: i18n: 'exercise.chord_changes.sequence_length'
```

### Section 6 — Variaciones (edit mode only)

```
p-card
  header: i18n: 'exercise.section.variations'

  @if (variations().length === 0)
    p-message [severity]: "info"
      text: i18n: 'exercise.variations.empty'

  @for variation of variations(); track variation.id
    p-card.variation-card
      header:
        span {{ variation.name }}
        p-tag [severity]: variationStateSeverity(variation.state)
              [value]: 'variation.state.' + variation.state | translate
      content:
        span BPM: {{ variation.bpm ?? ('variation.inherited' | translate) }}
        span {{ 'exercise.chord_changes.beats_per_chord' | translate }}: {{ variation.payload['beatsPerChord'] ?? '—' }}
        span {{ 'exercise.chord_changes.sequence_length' | translate }}: {{ variation.payload['sequenceLength'] ?? '—' }}
      footer.variation-card__footer:
        p-button [text] icon="pi pi-pencil" (onClick): editVariation(variation)
          aria-label: 'action.edit' | translate
        p-button [text] [severity]: "danger" icon="pi pi-archive" (onClick): archiveVariation(variation)
          aria-label: 'action.archive' | translate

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

      div.field
        label for="field-var-bpm": i18n: 'variation.field.bpm'
        p-inputnumber id="field-var-bpm"
          [formControl]: variationForm.controls.bpm
          [min]: 20 [max]: 300
          placeholder: i18n: 'variation.field.bpm_placeholder'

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
- **onSave()**: calls `exerciseService.create(payload)` or `exerciseService.update(id, payload)` depending on `isEditMode()`. `payload.chords` is `selectedChords()` in random mode, `[]` in fixed mode. `payload.sequence` is `fixedChordSequence()` in fixed mode, `null` in random mode. In create mode: after creation iterates over `baseFields.getStagedFiles()` and uploads each. On success: navigate to `/exercises`. On error: `p-toast` severity `error`.
- **fillTypeFields(ex)**: called in `ngOnInit` after loading the exercise; fills `sequenceType`, `generationMode`, `randomSequenceLength` from `ex.payload`; parses `payload.chords` into `selectedChords()` and `payload.sequence` into `fixedChordSequence()` (both via `toChordRef()`, tolerant of legacy `string[]` entries); sets `chordCount` from whichever collection matches the current `generationMode`.
- **activeChordsFieldId()**: `'field-chord-sequence'` when `generationMode === 'fixed'`, else `'field-chords'` — used for the shared label's `[attr.for]` and for `pendingValidations()`'s `fieldId`.
- **activeChordsLabelKey()**: `'exercise.chord_changes.sequence'` when fixed, else `'exercise.chord_changes.chords'`.
- **canSaveAsProgression()**: `true` when the currently-active collection (`fixedChordSequence()` if fixed, `selectedChords()` if random) has `length >= 2`.
- **searchChords($event)**: calls `chordService.search($event.query)` → updates `chordSearchResults()` (random mode only)
- **onChordSelected($event)**: appends `{ chordId: $event.id, fingeringId: null }` to `selectedChords()` if not already present; updates `chordCount`
- **onChordRemoved($event)**: removes entry from `selectedChords()` where `chordId === $event.id`; updates `chordCount`
- **onFingeringChange(chordId, fingeringId)**: updates the fingering for that chordId in `selectedChords()` (random-mode pool — one fingering per chord, not per position)
- **onFixedSequenceChange(chords)**: sets `fixedChordSequence(chords)` from the sequence editor's `(valueChange)`; updates `chordCount`; marks touched
- **onGenerationModeChange(mode)**: migration on toggle — `'fixed'`: seeds `fixedChordSequence` from `selectedChords()` (one occurrence each, current order/fingering); `'random'`: rebuilds `selectedChords` as the deduped set of `fixedChordSequence()`'s chordIds (first-occurrence order, keeping that occurrence's fingering) and refreshes `chordAutocompleteModel`. Updates `chordCount` in both directions.
- **openProgressionPicker()**: `loadingFromProgression.set(true)`
- **onProgressionSelected($event)**: mode-aware — fixed: `fixedChordSequence.set(progression.chords)` (repeats preserved as-is) and `sequenceEditor?.load(progression.chords)` (pushes into the already-mounted editor, since `[initialValue]` only seeds once); random: dedupes `progression.chords` into `selectedChords` (first occurrence per chordId) and rebuilds `chordAutocompleteModel`. Both: sets `sourceProgressionId`, clears `loadingFromProgression`, marks touched.
- **openSaveAsProgression()**: seeds `newProgressionForm.controls.chords` from the currently-active collection (`fixedChordSequence()` if fixed, `selectedChords()` if random); shows the inline form.
- **editVariation(v)**: sets `variationToEdit(v)`, `showVariationForm.set(true)`, populates `variationForm`
- **archiveVariation(v)**: `p-confirmdialog` → on confirm calls `variationService.archive(exerciseId, v.id)`
- **cancelVariationForm()**: `showVariationForm.set(false)`, `variationToEdit.set(null)`, resets `variationForm`
- **saveVariation()**: calls `variationService.create()` or `variationService.update()`. On success: refreshes variations, resets form.
- **variationStateSeverity(state)**: `proposed` → `secondary`, `accepted` → `success`, `rejected` → `danger`.

## Layout

### Page structure

Columna única, sin max-width. Secciones apiladas con `gap: 24px`, envueltas en `div.page-content`.

### Sticky header

Dos filas: `sticky-header__bar` (flex, space-between, padding 12px 24px) y validation summary. Background `var(--surface-card)`, border-bottom, box-shadow.

### Grid fields

`.fields-grid` para las secciones base lo gestiona `ExerciseFormBaseFieldsComponent`. La sección Chord Changes no tiene campos en grid — todos full-width.

## Responsive

| Element               | Mobile (< 768px)             | Desktop (≥ 768px)              |
| --------------------- | ---------------------------- | ------------------------------ |
| Page padding          | 16px                         | 24px                           |
| Sticky header title   | Truncated with ellipsis      | Full text                      |
| Section cards         | Full-width, no border-radius | Full-width, border-radius: 8px |
| Variation cards       | Full-width                   | max-width: 480px               |
| Variation inline form | Full-width                   | max-width: 480px               |

## Loading state

In edit mode, the component fetches the exercise on `ngOnInit`. While loading:

- Show `p-skeleton height="200px"` full-width for each section placeholder.
- Replace the sticky header save button with a skeleton.
- On error: `p-message severity="error"` with `i18n: 'exercise.load_error'`.

## Empty states

- **Sin variaciones**: `p-message severity="info"` con `i18n: 'exercise.variations.empty'`. El botón "Añadir variación" siempre visible.
- **Adjuntos en modo creación**: el panel de adjuntos usa staging (el usuario puede seleccionar archivos antes de guardar). Los archivos se suben automáticamente tras la creación. No hay mensaje "guarda primero".

## CSS classes (component-scoped)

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

/* .fields-grid lives in ExerciseFormBaseFieldsComponent, not here */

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

.chord-pool-list {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }
  .variation-card,
  .variation-form {
    max-width: 100%;
  }
}
```

## i18n keys

Las claves de los campos base (nombre, dificultad, categorías, BPM, etc.) las gestiona `ExerciseFormBaseFieldsComponent`. Las claves propias de este componente son:

| Key                                         | Spanish                                 |
| ------------------------------------------- | --------------------------------------- |
| `exercise.chord_changes.new_title`          | Nuevo ejercicio — Chord Changes         |
| `exercise.section.chord_changes`            | Chord Changes                           |
| `exercise.chord_changes.chords`             | Acordes                                 |
| `exercise.chord_changes.chords_placeholder` | Buscar o añadir acorde...               |
| `exercise.chord_changes.create_chord`       | Crear acorde «{name}»                   |
| `exercise.chord_changes.sequence_type`      | Tipo de secuencia                       |
| `exercise.chord_changes.sequential`         | Secuencial                              |
| `exercise.chord_changes.random_order`       | Orden aleatorio                         |
| `exercise.chord_changes.sequence`           | Secuencia de cambios                    |
| `exercise.chord_changes.sequence_length`    | Longitud de secuencia                   |
| `exercise.chord_changes.beats_per_chord`    | Pulsos por acorde                       |
| `exercise.chord_changes.add_variation`      | Añadir variación                        |
| `exercise.generation.fixed`                 | Definida                                |
| `exercise.generation.random`                | Aleatoria                               |
| `exercise.section.variations`               | Variaciones                             |
| `exercise.variations.empty`                 | Este ejercicio aún no tiene variaciones |
| `exercise.load_error`                       | Error al cargar el ejercicio            |
| `variation.field.name`                      | Nombre                                  |
| `variation.field.bpm`                       | BPM                                     |
| `variation.field.bpm_placeholder`           | Hereda del ejercicio                    |
| `variation.inherited`                       | Heredado                                |
| `variation.state.proposed`                  | Propuesto                               |
| `variation.state.accepted`                  | Aceptado                                |
| `variation.state.rejected`                  | Rechazado                               |
| `action.save`                               | Guardar                                 |
| `action.cancel`                             | Cancelar                                |
| `action.back`                               | Volver                                  |
| `action.edit`                               | Editar                                  |
| `action.archive`                            | Archivar                                |

## Validation

Items para `<app-validation-summary>` (visible cuando `isTouched() && form.invalid`):

- `{ key: 'validation.exercise.name_required', fieldId: 'field-name' }` — nombre vacío
- `{ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' }` — difficulty null
- `{ key: 'validation.exercise.categories_required', fieldId: 'field-categories' }` — sin categorías
- `{ key: 'validation.chord_changes.chords_required', fieldId: activeChordsFieldId() }` — menos de 2 acordes/posiciones en la colección activa (`chordCount < 2`)
