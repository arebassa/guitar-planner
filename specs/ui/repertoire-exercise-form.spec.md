# RepertoireExerciseForm

## Metadata

- **Type**: page-form
- **Selector**: `app-repertoire-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/repertoire-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/repertoire`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'repertoire'`)

## Purpose

Full-page form for creating and editing an Exercise of type `repertoire`. Shows common base fields first (via `ExerciseFormBaseFieldsComponent`), then the type-specific Repertoire section (título, artista, sección, estado, BPM actual y objetivo), luego variaciones.

## State

- `exercise = signal<Exercise | null>(null)` — null en creación, poblado en edición
- `isEditMode = computed(() => this.exercise() !== null)`
- `loading = signal(false)`
- `loadError = signal(false)`
- `form = new FormGroup({ ...createBaseExerciseFormControls(), title, artist, section, status, currentBpm, targetBpm })`
- `isTouched = signal(false)`
- `pendingValidations = computed<ValidationItem[]>(...)`
- `statusOptions = signal<{ value: string; label: string }[]>([])` — cargado de `CatalogService`
- `showVariationForm = signal(false)`
- `variationToEdit = signal<Variation | null>(null)`
- `variationForm = new FormGroup({ name, bpm })`
- `exerciseService = inject(ExerciseService)`
- `catalogService = inject(CatalogService)`
- `router = inject(Router)`
- `messageService = inject(MessageService)`
- `@ViewChild('baseFields') baseFields: ExerciseFormBaseFieldsComponent`

## Constants

```typescript
const REPERTOIRE_STATUS_I18N: Record<string, string> = {
  reading: 'exercise.repertoire.status.reading',
  memorization: 'exercise.repertoire.status.memorization',
  cleaning: 'exercise.repertoire.status.cleaning',
  tempo: 'exercise.repertoire.status.tempo',
  interpretation: 'exercise.repertoire.status.interpretation',
  maintenance: 'exercise.repertoire.status.maintenance',
}
```

## Template

### Sticky header

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1.page-title
      @if isEditMode()  → exercise().name
      @else             → 'exercise.repertoire.new_title' | translate
    @if loading()
      p-skeleton width="80px" height="36px"
    @else
      p-button [primary]
        [label]: 'action.save' | translate
        [disabled]: form.invalid || !isTouched()
        (onClick): onSave()

  app-validation-summary [items]: pendingValidations() [visible]: isTouched() && form.invalid
```

### Loading / error state

```
@if loading()
  div.page-content
    @for _ of [1,2,3,4,5]; track $index
      p-skeleton height="200px" styleClass="w-full"

@if loadError()
  div.page-content
    p-message severity="error" [text]: 'exercise.load_error' | translate
```

### Sections 1–4 — Base fields (shared)

```
app-exercise-form-base-fields #baseFields
  [form]: form
  [exerciseId]: exercise()?.id ?? null
  [exerciseToFill]: exercise()
  (touched): isTouched.set(true)
```

### Section 5 — Repertoire

```
p-card
  ng-template #header
    span → 'exercise.section.repertoire' | translate

  div.fields-grid

    // Título — ancho completo
    div.field.field--full
      p-floatlabel
        input pInputText id="field-repertoire-title"
          [formControl]: form.controls.title
        label for="field-repertoire-title"
          → 'exercise.repertoire.field.title' | translate

    // Artista (opcional)
    div.field
      p-floatlabel
        input pInputText id="field-repertoire-artist"
          [formControl]: form.controls.artist
          [placeholder]: ''
        label for="field-repertoire-artist"
          → 'exercise.repertoire.field.artist' | translate
          span.optional  ({{ 'form.optional' | translate }})

    // Sección (opcional)
    div.field
      p-floatlabel
        input pInputText id="field-repertoire-section"
          [formControl]: form.controls.section
          [placeholder]: ''
        label for="field-repertoire-section"
          → 'exercise.repertoire.field.section' | translate
          span.optional  ({{ 'form.optional' | translate }})

    // Estado
    div.field.field--full
      label.field-label for="field-repertoire-status"
        → 'exercise.repertoire.field.status' | translate
      p-select id="field-repertoire-status"
        [options]="statusOptions()"
        [formControl]: form.controls.status
        optionLabel="label"
        optionValue="value"
        [placeholder]: 'exercise.repertoire.status_placeholder' | translate

    // BPM actual (opcional)
    div.field
      label.field-label for="field-current-bpm"
        → 'exercise.repertoire.field.current_bpm' | translate
        span.optional  ({{ 'form.optional' | translate }})
      p-inputnumber id="field-current-bpm"
        [formControl]: form.controls.currentBpm
        [showButtons]="true"
        buttonLayout="stacked"
        [step]="5"
        [min]="20"
        suffix=" bpm"

    // BPM objetivo (opcional)
    div.field
      label.field-label for="field-target-bpm"
        → 'exercise.repertoire.field.target_bpm' | translate
        span.optional  ({{ 'form.optional' | translate }})
      p-inputnumber id="field-target-bpm"
        [formControl]: form.controls.targetBpm
        [showButtons]="true"
        buttonLayout="stacked"
        [step]="5"
        [min]="20"
        suffix=" bpm"
```

### Section 6 — Variaciones (edit mode only)

```
@if isEditMode()
  p-card
    ng-template #header
      span → 'exercise.section.variations' | translate
      p-button [text] icon="pi pi-plus"
        [label]: 'exercise.repertoire.add_variation' | translate
        (onClick): showVariationForm.set(true)

    @if exercise().variations.length === 0 && !showVariationForm()
      p-message severity="info"
        [text]: 'exercise.variations.empty' | translate

    @for v of exercise().variations; track v.id
      div.variation-card
        div.variation-card__info
          span.variation-name {{ v.name }}
          @if v.payload?.bpm
            span.variation-meta {{ v.payload.bpm }} bpm
        div.variation-card__actions
          p-button [text] icon="pi pi-pencil"
            [ariaLabel]: 'action.edit' | translate
            (onClick): editVariation(v)
          p-button [text] severity="danger" icon="pi pi-trash"
            [ariaLabel]: 'action.archive' | translate
            (onClick): archiveVariation(v)

    @if showVariationForm()
      div.variation-form
        div.field
          p-floatlabel
            input pInputText id="field-variation-name"
              [formControl]: variationForm.controls.name
            label for="field-variation-name"
              → 'variation.field.name' | translate

        div.field
          label.field-label for="field-variation-bpm"
            → 'variation.field.bpm' | translate
            span.optional  ({{ 'form.optional' | translate }})
          p-inputnumber id="field-variation-bpm"
            [formControl]: variationForm.controls.bpm
            [showButtons]="true"
            buttonLayout="stacked"
            [step]="5"
            [min]="20"
            suffix=" bpm"
            [placeholder]: 'variation.field.bpm_placeholder' | translate

        div.form-actions
          p-button [outlined] severity="secondary"
            [label]: 'action.cancel' | translate
            (onClick): cancelVariationForm()
          p-button [primary]
            [label]: 'action.save' | translate
            [disabled]: variationForm.invalid
            (onClick): saveVariation()
```

## Interactions

- **ngOnInit**: llama `loadData()`.
- **loadData()**: si `isEditMode()` → `exerciseService.getById(id)` → `exercise.set(result)`, llama `fillTypeFields(result)`. Siempre → `catalogService.getValues('repertoire_status')` → transforma con `REPERTOIRE_STATUS_I18N` y llama `t.instant()` para obtener el label → `statusOptions.set(...)`. En error: `loadError.set(true)`.
- **fillTypeFields(ex)**: `form.patchValue({ title: ex.payload.title, artist: ex.payload.artist ?? null, section: ex.payload.section ?? null, status: ex.payload.status, currentBpm: ex.payload.currentBpm ?? null, targetBpm: ex.payload.targetBpm ?? null })`.
- **onSave()**:
  ```ts
  const payload: RepertoirePayload = {
    version: 1,
    title: form.controls.title.value,
    artist: form.controls.artist.value || null,
    section: form.controls.section.value || null,
    status: form.controls.status.value,
    currentBpm: form.controls.currentBpm.value ?? null,
    targetBpm: form.controls.targetBpm.value ?? null,
  }
  ```
  Llama `exerciseService.create({ ...baseFields.getValue(), type: 'repertoire', payload })` o `.update(id, { ...baseFields.getValue(), payload })`. En create: sube ficheros de `baseFields.getStagedFiles()`. En éxito: `router.navigate(['/exercises'])`. En error: `p-toast severity="error"`.
- **navigateBack()**: `router.navigate(['/exercises'])`.
- **editVariation(v)**: `variationToEdit.set(v)`, `variationForm.patchValue({ name: v.name, bpm: v.payload?.bpm ?? null })`, `showVariationForm.set(true)`.
- **archiveVariation(v)**: `exerciseService.archiveVariation(v.id)` → recarga exercise.
- **saveVariation()**: si `variationToEdit()` → `exerciseService.updateVariation(v.id, payload)`, sino → `exerciseService.createVariation(exercise().id, payload)`. Payload: `{ name, payload: { version: 1, bpm: variationForm.controls.bpm.value ?? null } }`. Recarga exercise + `cancelVariationForm()`.
- **cancelVariationForm()**: `showVariationForm.set(false)`, `variationToEdit.set(null)`, `variationForm.reset()`.
- **pendingValidations** (computed):
  ```ts
  ;[
    !form.controls.name.value && {
      key: 'validation.exercise.name_required',
      fieldId: 'field-name',
    },
    !form.controls.difficulty.value && {
      key: 'validation.exercise.difficulty_required',
      fieldId: 'field-difficulty',
    },
    !form.controls.categories.value?.length && {
      key: 'validation.exercise.categories_required',
      fieldId: 'field-categories',
    },
    !form.controls.title.value && {
      key: 'validation.repertoire.title_required',
      fieldId: 'field-repertoire-title',
    },
    !form.controls.status.value && {
      key: 'validation.repertoire.status_required',
      fieldId: 'field-repertoire-status',
    },
  ].filter(Boolean)
  ```

## Layout

Columna única, sin max-width. `div.page-content`: `display: flex; flex-direction: column; gap: 24px; padding: 24px`.

`.fields-grid`: 2 columnas (`1fr 1fr`). `.field--full` ocupa las dos columnas (`grid-column: 1 / -1`).

## Responsive

| Elemento             | Móvil (< 768px) | Escritorio (≥ 768px) |
| -------------------- | --------------- | -------------------- |
| Padding page-content | 16px            | 24px                 |
| `.fields-grid`       | 1 columna       | 2 columnas           |
| Sticky header title  | Truncado        | Texto completo       |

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
  flex: 1;
  text-align: center;
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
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
.field--full {
  grid-column: 1 / -1;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.optional {
  font-weight: 400;
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-transform: none;
  letter-spacing: 0;
  margin-left: 4px;
}
.variation-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  background: var(--surface-ground);
  margin-bottom: 8px;
}
.variation-card__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.variation-name {
  font-weight: 600;
  font-size: var(--text-sm);
}
.variation-meta {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}
.variation-card__actions {
  display: flex;
  gap: 4px;
}
.variation-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  margin-top: 8px;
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
  .fields-grid {
    grid-template-columns: 1fr;
  }
  .field--full {
    grid-column: 1;
  }
  .variation-form {
    max-width: 100%;
  }
}
```

## i18n keys

Las claves de los campos base (nombre, dificultad, categorías, BPM, etc.) las gestiona `ExerciseFormBaseFieldsComponent`. Las claves propias de este componente:

| Key                                         | Spanish                                 |
| ------------------------------------------- | --------------------------------------- |
| `exercise.repertoire.new_title`             | Nuevo ejercicio — Repertorio            |
| `exercise.section.repertoire`               | Repertorio                              |
| `exercise.repertoire.field.title`           | Título                                  |
| `exercise.repertoire.field.artist`          | Artista / Compositor                    |
| `exercise.repertoire.field.section`         | Sección (Intro, Verso, Coro…)           |
| `exercise.repertoire.field.status`          | Estado de trabajo                       |
| `exercise.repertoire.status_placeholder`    | Selecciona un estado                    |
| `exercise.repertoire.field.current_bpm`     | BPM actual                              |
| `exercise.repertoire.field.target_bpm`      | BPM objetivo                            |
| `exercise.repertoire.add_variation`         | Añadir variación                        |
| `exercise.repertoire.status.reading`        | Lectura                                 |
| `exercise.repertoire.status.memorization`   | Memorización                            |
| `exercise.repertoire.status.cleaning`       | Limpieza                                |
| `exercise.repertoire.status.tempo`          | Tempo                                   |
| `exercise.repertoire.status.interpretation` | Interpretación                          |
| `exercise.repertoire.status.maintenance`    | Mantenimiento                           |
| `exercise.section.variations`               | Variaciones                             |
| `exercise.variations.empty`                 | Este ejercicio aún no tiene variaciones |
| `exercise.load_error`                       | Error al cargar el ejercicio            |
| `variation.field.name`                      | Nombre                                  |
| `variation.field.bpm`                       | BPM                                     |
| `variation.field.bpm_placeholder`           | Hereda del ejercicio                    |

## Validation

- `{ key: 'validation.exercise.name_required',       fieldId: 'field-name' }` — nombre vacío
- `{ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' }` — difficulty null
- `{ key: 'validation.exercise.categories_required', fieldId: 'field-categories' }` — sin categorías
- `{ key: 'validation.repertoire.title_required',    fieldId: 'field-repertoire-title' }` — título vacío
- `{ key: 'validation.repertoire.status_required',   fieldId: 'field-repertoire-status' }` — status null
