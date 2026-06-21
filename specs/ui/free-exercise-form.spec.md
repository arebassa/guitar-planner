# FreeExerciseFormPage

## Metadata

- **Type**: page
- **Selector**: app-free-exercise-form
- **File**: frontend/src/app/infrastructure/exercises/free/free-exercise-form.component.ts
- **Route (create)**: /exercises/new/free
- **Route (edit)**: /exercises/:id/edit

## Purpose

Full-page form for creating and editing an Exercise of type `free`. Shows only base fields — no type-specific section — then variations.

## State

- `exercise = signal<Exercise | null>(null)` — null when creating, populated when editing
- `isEditMode = computed(() => this.exercise() !== null)`
- `form: FormGroup` — reactive form for all fields
- `isTouched = signal(false)` — true after the user interacts with any field
- `pendingValidations = computed<ValidationItem[]>(...)` — items for app-validation-summary
- `showVariationForm = signal(false)` — toggles inline variation form
- `variationToEdit = signal<Variation | null>(null)` — null when adding, populated when editing
- `categories: CategoryTreeNode[]` — loaded via CategoryService on init
- `exerciseService = inject(ExerciseService)`
- `categoryService = inject(CategoryService)`
- `router = inject(Router)`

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
      @else             → i18n: 'exercise.free.new_title'

    p-button [primary]
      label: i18n: 'action.save'
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  app-validation-summary
    [items]: pendingValidations()
    visible: isTouched() && form.invalid
```

### Section 1 — Identificación [base]

```
p-card
  header: i18n: 'exercise.section.identification'

  p-floatlabel
    input pInputText id="field-name"
      [formControl]: form.controls.name
      (blur): isTouched.set(true)
    label for="field-name": i18n: 'exercise.field.name'

  div.fields-grid
    div.field
      label for="field-difficulty": i18n: 'exercise.field.difficulty'
      p-selectbutton id="field-difficulty"
        [options]: [1, 2, 3, 4, 5]
        [formControl]: form.controls.difficulty

    div.field
      label for="field-categories": i18n: 'exercise.field.categories'
      p-treeSelect id="field-categories"
        [options]: categories
        [formControl]: form.controls.categoryIds
        selectionMode: "multiple"
        display: "chip"
        placeholder: i18n: 'exercise.field.categories_placeholder'
```

**Field layout:** nombre full-width; dificultad y categorías en `.fields-grid` (2 columnas desktop).
**Nota de etiquetas:** `p-selectbutton` y `p-treeselect` no son compatibles con `p-floatlabel` — usar `<label>` fija encima según la convención de DESIGN.md.

### Section 2 — Propiedades [base]

```
p-card
  header: i18n: 'exercise.section.properties'

  div.fields-grid
    div.field
      label for="field-bpm": i18n: 'exercise.field.bpm'
      p-inputnumber id="field-bpm"
        [formControl]: form.controls.bpm
        [showButtons]: true
        buttonLayout: "stacked"
        [step]: 5
        [min]: 20
        [max]: 300
        suffix: " bpm"

  p-floatlabel
    textarea pInputTextarea id="field-success-criterion"
      [formControl]: form.controls.successCriterion
      [rows]: 2
      [autoResize]: true
    label: i18n: 'exercise.field.success_criterion'

  p-floatlabel
    input pInputText id="field-url" type="url"
      [formControl]: form.controls.url
    label: i18n: 'exercise.field.url'

  div.field
    label for="field-notes": i18n: 'exercise.field.notes'
    p-editor id="field-notes"
      [formControl]: form.controls.notes
      [style]: { height: '120px' }
      ng-template#header → toolbar completo (ver DESIGN.md § Rich text fields)
```

**Field layout:** BPM en `.fields-grid` (2 columnas desktop); criterio de éxito, URL y notas full-width.
**Nota de etiquetas:** `p-inputnumber` con `buttonLayout="stacked"` y `p-editor` no son compatibles con `p-floatlabel` — usar `<label>` fija encima con `div.field`.

### Section 3 — Avanzado [base] (colapsable)

```
p-accordion [value]: null
  p-accordion-panel
    header: i18n: 'exercise.section.advanced'

    div.fields-grid
      div.field
        label for="field-manual-priority": i18n: 'exercise.field.manual_priority'
        p-selectbutton id="field-manual-priority"
          [options]: [
            { label: 'exercise.priority.low' | translate,    value: 'low'    },
            { label: 'exercise.priority.normal' | translate, value: 'normal' },
            { label: 'exercise.priority.high' | translate,   value: 'high'   }
          ]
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
          appendTo: "body"
        label: i18n: 'exercise.field.temporary_block_until'
```

**Field layout:** los 3 campos en `.fields-grid` (2 columnas desktop), excepto en mobile donde van en columna única.
**Nota de etiquetas:** `p-selectbutton` no es compatible con `p-floatlabel` — usar `<label>` fija encima.

### Section 4 — Adjuntos [base]

El panel de adjuntos es visible en ambos modos (crear y editar). Ver ADR-0021.

```
p-card
  header: i18n: 'exercise.section.attachments'

  app-exercise-attachment-panel
    [exerciseId]: exercise()?.id ?? null   // null = modo staging (crear)
```

**Modo crear (staging):** cuando `exerciseId` es `null`, el panel almacena los archivos seleccionados en memoria (`stagedFiles = signal<File[]>([])`), mostrando previsualizaciones con blob URLs. Al guardar el ejercicio (`onSave()`), tras el `exerciseService.create()` exitoso se itera sobre los staged files y se llama `attachmentService.upload(newId, file)` por cada uno.

**Modo editar:** cuando `exerciseId` está presente, el panel sube los archivos inmediatamente (comportamiento actual).

El componente `ExerciseAttachmentPanelComponent` debe exponer:

- `@Input() exerciseId: string | null = null`
- `getStagedFiles(): File[]` — retorna los archivos pendientes de subir (solo relevante en modo staging)

### Section 5 — Variaciones [base]

```
p-card
  header: i18n: 'exercise.section.variations'

  @if (exercise()?.variations ?? []).length === 0
    p-message [severity]: "info"
      text: i18n: 'exercise.variations.empty'

  @for variation of exercise()?.variations ?? []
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
          (blur): (no-op — variation form has no isTouched guard)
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
- **onSave()**: si `isEditMode()` llama `exerciseService.update(exercise().id, payload)`; si no, `exerciseService.create(payload)`. El payload es `{ type: 'free', payload: { version: 1 }, ...campos base }`. En éxito: `router.navigate(['/exercises'])`. En error: `p-toast severity="error"`.
- **editVariation(v)**: `variationToEdit.set(v)`, `showVariationForm.set(true)`, rellena `variationForm` con `v.name` y `v.bpm`.
- **archiveVariation(v)**: abre `p-confirmdialog`. En confirmación: `exerciseService.archiveVariation(v.id)`. En éxito: refresca `exercise()`. En error: `p-toast severity="error"`.
- **cancelVariationForm()**: `showVariationForm.set(false)`, `variationToEdit.set(null)`, `variationForm.reset()`.
- **saveVariation()**: si `variationToEdit()` llama `exerciseService.updateVariation(variationToEdit().id, payload)`; si no, `exerciseService.createVariation(exercise().id, payload)`. El payload de variación es `{ version: 1 }` (sin campos específicos de tipo). En éxito: refresca `exercise()`, llama `cancelVariationForm()`. En error: `p-toast severity="error"`.
- **variationStateSeverity(state)**: retorna la severidad para `p-tag` según la tabla estándar (`proposed` → `secondary`, `accepted` → `success`, `rejected` → `danger`).

## Layout

### Page structure

Columna única, sin max-width. Secciones apiladas verticalmente con `gap: 24px`. Contenido envuelto en `div.page-content`.

### Sticky header

Dos filas:

- Fila 1 (`.sticky-header__bar`): `display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 16px`. El título ocupa el espacio restante (`flex: 1; text-align: center`).
- Fila 2 (validation summary): `padding: 0 24px 12px`. Oculta cuando `items` está vacío.

Background: `var(--surface-card)`. Border-bottom: `1px solid var(--surface-border)`. Box-shadow: `0 2px 8px rgba(0,0,0,0.15)`.

### Section cards

Full-width. Padding interno: `24px`. Campos con `gap: 16px`.

### Field layout per breakpoint

- **Mobile (< 768px)**: columna única, todos los campos al 100%.
- **Desktop (≥ 768px)**: `.fields-grid` (2 columnas) para campos cortos: dificultad, BPM, prioridad manual, favorito, bloqueo temporal. Full-width para: nombre, criterio de éxito, URL, notas.

### Variation cards

`display: flex; flex-direction: column; gap: 8px`. Mobile: full-width. Desktop: `max-width: 480px`.

## Responsive

| Elemento                           | Mobile (< 768px)              | Desktop (≥ 768px)              |
| ---------------------------------- | ----------------------------- | ------------------------------ |
| Page padding                       | 16px                          | 24px                           |
| Título sticky header               | Truncado con ellipsis         | Texto completo                 |
| Section cards                      | Full-width, sin border-radius | Full-width, border-radius: 8px |
| Campos cortos (BPM, dificultad...) | 100% width                    | Grid 2 columnas                |
| `p-selectbutton` dificultad 1–5    | Compacto, solo números        | Solo números                   |
| Tarjetas de variación              | Full-width                    | max-width: 480px               |
| Formulario inline variación        | Full-width                    | max-width: 480px               |

## Loading state

En modo edición, el componente carga el ejercicio en `ngOnInit`. Durante la carga:

- Mostrar un `p-skeleton` por sección, `height: 200px`, full-width.
- Ocultar el botón Guardar del sticky header (sustituir por skeleton).
- En error de carga: `p-message severity="error"` full-width con `i18n: 'exercise.load_error'` y botón "Reintentar" que llama al método de carga.

## Empty states

- **Sin variaciones**: `p-message severity="info"` con `i18n: 'exercise.variations.empty'`. El botón "Añadir variación" siempre visible independientemente.
- **Adjuntos en modo creación**: el panel está visible pero en modo staging. No hay mensaje "guarda primero" — el usuario puede seleccionar archivos antes de guardar y se subirán automáticamente tras la creación.

## CSS classes (component-scoped)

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
  .fields-grid {
    grid-template-columns: 1fr;
  }
  .variation-card,
  .variation-form {
    max-width: 100%;
  }
}
```

## i18n keys

Todas las claves deben añadirse a `frontend/src/assets/i18n/es.json`:

| Key                                     | Spanish                                 |
| --------------------------------------- | --------------------------------------- |
| `exercise.free.new_title`               | Nuevo ejercicio — Libre                 |
| `exercise.section.identification`       | Identificación                          |
| `exercise.section.properties`           | Propiedades                             |
| `exercise.section.advanced`             | Avanzado                                |
| `exercise.section.attachments`          | Archivos adjuntos                       |
| `exercise.section.variations`           | Variaciones                             |
| `exercise.field.name`                   | Nombre                                  |
| `exercise.field.difficulty`             | Dificultad                              |
| `exercise.field.categories`             | Categorías                              |
| `exercise.field.categories_placeholder` | Seleccionar categorías...               |
| `exercise.field.manual_priority`        | Prioridad manual                        |
| `exercise.field.bpm`                    | BPM                                     |
| `exercise.field.success_criterion`      | Criterio de éxito                       |
| `exercise.field.url`                    | URL de referencia                       |
| `exercise.field.notes`                  | Notas                                   |
| `exercise.priority.low`                 | Baja                                    |
| `exercise.priority.normal`              | Normal                                  |
| `exercise.priority.high`                | Alta                                    |
| `exercise.field.temporary_block_until`  | Bloqueado hasta                         |
| `exercise.field.favorite_on`            | Favorito                                |
| `exercise.field.favorite_off`           | Favorito                                |
| `exercise.variations.empty`             | Este ejercicio aún no tiene variaciones |
| `exercise.load_error`                   | Error al cargar el ejercicio            |
| `exercise.free.add_variation`           | Añadir variación                        |
| `variation.field.name`                  | Nombre                                  |
| `variation.field.bpm`                   | BPM                                     |
| `variation.field.bpm_placeholder`       | Hereda del ejercicio                    |
| `variation.inherited`                   | Heredado                                |
| `variation.state.proposed`              | Propuesto                               |
| `variation.state.accepted`              | Aceptado                                |
| `variation.state.rejected`              | Rechazado                               |
| `action.save`                           | Guardar                                 |
| `action.cancel`                         | Cancelar                                |
| `action.back`                           | Volver                                  |
| `action.edit`                           | Editar                                  |
| `action.archive`                        | Archivar                                |

## Validation

Items para `<app-validation-summary>` (visible cuando `isTouched() && form.invalid`):

- `{ key: 'validation.exercise.name_required', fieldId: 'field-name' }` — cuando `form.controls.name` está vacío
- `{ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' }` — cuando `form.controls.difficulty` es null
- `{ key: 'validation.exercise.categories_required', fieldId: 'field-categories' }` — cuando `form.controls.categoryIds` está vacío
