# FreeExerciseFormPage

## Metadata

- **Type**: page
- **Selector**: app-free-exercise-form
- **File**: frontend/src/app/infrastructure/exercises/forms/free-exercise-form.component.ts
- **Route (create)**: /exercises/new/free
- **Route (edit)**: /exercises/:id/edit

## Purpose

Full-page form for creating and editing an Exercise of type `free`. Shows only base fields — no type-specific section — then variations.

## State

- `exercise = signal<Exercise | null>(null)` — null when creating, populated when editing
- `isEditMode = computed(() => this.exercise() !== null)`
- `form = new FormGroup({ ...createBaseExerciseFormControls() })` — base controls via shared util; no type-specific controls for `free`
- `isTouched = signal(false)` — true after the user interacts with any field
- `pendingValidations = computed<ValidationItem[]>(...)` — items for app-validation-summary
- `showVariationForm = signal(false)` — toggles inline variation form
- `variationToEdit = signal<Variation | null>(null)` — null when adding, populated when editing
- `exerciseService = inject(ExerciseService)`
- `router = inject(Router)`
- `@ViewChild('baseFields') baseFields: ExerciseFormBaseFieldsComponent` — used on save to collect staged attachments via `baseFields.getStagedFiles()`

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent`. Do not inject `CategoryService` here.

## Template

### Page shell

Uses the shared `app-form-page-shell` (`frontend/src/app/infrastructure/shared/form-page-shell.component.ts`) instead of a hand-rolled sticky header. The shell owns the back button, title, save button, loading skeleton and error message; `contentWidth="fluid"` (required for `ExerciseFormBaseFieldsComponent`'s embedded Quill rich-text toolbar, which wraps into two rows below ~720-800px — see ADR-0055).

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.free.new_title"
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="exercise.load_error"
  contentWidth="fluid"
  [showSaveButton]: true
  [canSave]: !form.invalid && isTouched()
  [saveTooltip]: pendingValidations()[0]?.key | translate
  [validationItems]: pendingValidations()
  (back): navigateBack()
  (save): onSave()

  ng-template formPageShellContent
    // Sections 1-4 (shared) + Section 5 (Variaciones), see below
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
- Filling the form when `exerciseToFill` changes (reactive `effect()` in the child's constructor)
- Staging file uploads in create mode; call `baseFields.getStagedFiles()` in `onSave()` to retrieve them

See `frontend/src/app/infrastructure/exercises/forms/exercise-form-base-fields.component.ts` for the full spec of these sections.

### Section 5 — Variaciones (edit mode only)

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
        p-tag
          [severity]: variationStateSeverity(variation.state)
          [value]: 'variation.state.' + variation.state | translate
      content:
        span BPM: {{ variation.bpm ?? ('variation.inherited' | translate) }}
      footer.variation-card__footer:
        p-button [text] icon="pi pi-pencil"
          aria-label: 'action.edit' | translate
          (onClick): editVariation(variation)
        p-button [text] [severity]: "danger" icon="pi pi-archive"
          aria-label: 'action.archive' | translate
          (onClick): archiveVariation(variation)

  @if !showVariationForm()
    p-button [outlined] icon="pi pi-plus"
      label: i18n: 'exercise.free.add_variation'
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
          [showButtons]: true
          buttonLayout: "stacked"
          [step]: 5
          [min]: 20
          [max]: 300
          suffix: " bpm"
          placeholder: i18n: 'variation.field.bpm_placeholder'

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
- **onSave()**: si `isEditMode()` llama `exerciseService.update(exercise().id, payload)`; si no, `exerciseService.create(payload)`. El payload es `{ type: 'free', payload: { version: 1 }, ...campos base }`. En crear: itera sobre `baseFields.getStagedFiles()` y llama `attachmentService.upload(newId, file)` por cada uno. En éxito: `router.navigate(['/exercises'])`. En error: `p-toast severity="error"`.
- **editVariation(v)**: `variationToEdit.set(v)`, `showVariationForm.set(true)`, rellena `variationForm` con `v.name` y `v.bpm`.
- **archiveVariation(v)**: abre `p-confirmdialog`. En confirmación: `variationService.archive(exerciseId, v.id)`. En éxito: refresca variaciones. En error: `p-toast severity="error"`.
- **cancelVariationForm()**: `showVariationForm.set(false)`, `variationToEdit.set(null)`, `variationForm.reset()`.
- **saveVariation()**: si `variationToEdit()` llama `variationService.update(...)`; si no, `variationService.create(exercise().id, payload)`. El payload de variación es `{ version: 1 }`. En éxito: refresca variaciones, llama `cancelVariationForm()`. En error: `p-toast severity="error"`.
- **variationStateSeverity(state)**: `proposed` → `secondary`, `accepted` → `success`, `rejected` → `danger`.

## Layout

### Page structure

The shell's content area (`contentWidth="fluid"`) provides the outer padding — `24px 0 48px` desktop, `0 0 32px` mobile (see `form-page-shell.component.ts`). Sections stack vertically with `gap: 24px` inside it.

### Section cards

Full-width. Padding interno: `24px`. Campos con `gap: 16px`.

El layout de dos columnas (`.fields-grid`) dentro de las secciones base lo gestiona `ExerciseFormBaseFieldsComponent`.

## Responsive

| Elemento              | Mobile (< 768px) | Desktop (≥ 768px) |
| --------------------- | ---------------- | ----------------- |
| Shell content padding | `0 0 32px`       | `24px 0 48px`     |
| Tarjetas de variación | Full-width       | max-width: 480px  |
| Formulario variación  | Full-width       | max-width: 480px  |

## Loading state

En modo edición, el componente carga el ejercicio en `ngOnInit`. Mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado (tres `p-skeleton` bloques, no cuatro — uno por franja fija del shell, no uno por sección base) y sustituye el botón Guardar por un skeleton propio (`p-skeleton width="80px" height="36px"`). Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'exercise.load_error'`. Ninguno de los dos estados lo implementa este componente — viven una sola vez dentro del shell.

## Empty states

- **Sin variaciones**: `p-message severity="info"` con `i18n: 'exercise.variations.empty'`. El botón "Añadir variación" siempre visible.
- **Adjuntos en modo creación**: el panel de adjuntos usa staging (el usuario puede seleccionar archivos antes de guardar). Los archivos se suben automáticamente tras la creación. No hay mensaje "guarda primero".

## CSS classes (component-scoped)

No `.sticky-header`/`.page-content` CSS in this component — that layout lives entirely in `app-form-page-shell`. Remaining component-scoped classes:

```css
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

Las claves de los campos base (nombre, dificultad, categorías, BPM, etc.) las gestiona `ExerciseFormBaseFieldsComponent` y están documentadas en su propio spec. Las claves propias de este componente son:

| Key                               | Spanish                                 |
| --------------------------------- | --------------------------------------- |
| `exercise.free.new_title`         | Nuevo ejercicio — Libre                 |
| `exercise.free.add_variation`     | Añadir variación                        |
| `exercise.section.variations`     | Variaciones                             |
| `exercise.variations.empty`       | Este ejercicio aún no tiene variaciones |
| `exercise.load_error`             | Error al cargar el ejercicio            |
| `variation.field.name`            | Nombre                                  |
| `variation.field.bpm`             | BPM                                     |
| `variation.field.bpm_placeholder` | Hereda del ejercicio                    |
| `variation.inherited`             | Heredado                                |
| `variation.state.proposed`        | Propuesto                               |
| `variation.state.accepted`        | Aceptado                                |
| `variation.state.rejected`        | Rechazado                               |
| `action.save`                     | Guardar                                 |
| `action.cancel`                   | Cancelar                                |
| `action.back`                     | Volver                                  |
| `action.edit`                     | Editar                                  |
| `action.archive`                  | Archivar                                |

## Validation

Items para `<app-validation-summary>` (visible cuando `isTouched() && form.invalid`):

- `{ key: 'validation.exercise.name_required', fieldId: 'field-name' }` — cuando `name` está vacío
- `{ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' }` — cuando `difficulty` es null
- `{ key: 'validation.exercise.categories_required', fieldId: 'field-categories' }` — cuando `categoryIds` está vacío
