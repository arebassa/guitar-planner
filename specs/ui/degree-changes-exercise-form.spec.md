# DegreeChangesExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-degree-changes-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/degree-changes-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/degree_changes`
- **Route (edit)**: `/exercises/:id/edit` (cuando el exercise tiene `type === 'degree_changes'`)

## Purpose

Formulario de creación y edición de un Exercise de tipo `degree_changes`. Los campos base son idénticos a todos los tipos; la sección específica permite seleccionar el `DegreesDrill` que configura la sesión.

## State

```ts
exercise           = signal<Exercise | null>(null)
isEditMode         = computed(() => exercise() !== null)
isTouched          = signal(false)
loading            = signal(false)
loadError          = signal(false)
drillsLoading      = signal(true)
availableDrills    = signal<DegreesDrill[]>([])
availableScales    = signal<Scale[]>([])

selectedDrillId: string | null = null   // ngModel en p-select

selectedDrill = computed<DegreesDrill | null>(
  () => availableDrills().find(d => d.id === selectedDrillId) ?? null
)

scaleNameById = computed<Map<string, string>>(
  () => new Map(availableScales().map(s => [s.id, s.name]))
)

form = new FormGroup({ ...createBaseExerciseFormControls() })

canSave = computed(() => form.valid && !!selectedDrillId)

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = form.getRawValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim())
    items.push({ key: 'validation.exercise.name_required',          fieldId: 'field-name' })
  if (v.difficulty == null)
    items.push({ key: 'validation.exercise.difficulty_required',    fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length)
    items.push({ key: 'validation.exercise.categories_required',    fieldId: 'field-categories' })
  if (!selectedDrillId)
    items.push({ key: 'validation.degrees_drill.drill_required',    fieldId: 'drill-select' })
  return items
})

// Servicios
route               = inject(ActivatedRoute)
router              = inject(Router)
exerciseService     = inject(ExerciseService)
attachmentService   = inject(AttachmentService)
bookRefService      = inject(BookReferenceService)
degreesDrillService = inject(DegreesDrillService)
scaleService        = inject(ScaleService)
messageService      = inject(MessageService)
t                   = inject(TranslateService)
```

## Template

### Sticky header

```
p-toast
p-confirmdialog

div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left"
      [ariaLabel]: 'action.back' | translate
      (onClick): navigateBack()

    h1
      @if isEditMode()  → exercise()?.name
      @else             → 'exercise.degree_changes.new_title' | translate

    @if loading()
      p-skeleton width="80px" height="36px"
    @else
      span [pTooltip]: pendingValidations()[0]?.key | translate  tooltipPosition="top"
        p-button
          [label]: 'action.save' | translate
          [disabled]: !canSave()
          (onClick): onSave()

  @if isTouched() && !canSave()
    div.validation-bar
      app-validation-summary [items]: pendingValidations()
```

### Loading / Error states

```
@if loading()
  div.page-content
    p-skeleton height="200px" styleClass="w-full"
    p-skeleton height="150px" styleClass="w-full"

@if loadError()
  div.page-content
    p-message severity="error"
      [text]: 'exercise.load_error' | translate
```

### Contenido (cuando !loading() && !loadError())

```
@if !loading() && !loadError()
  div.page-content

    // ── Campos base (nombre, dificultad, categorías, BPM, etc.) ─────
    app-exercise-form-base-fields #baseFields
      [form]: form
      [exerciseId]: exercise()?.id ?? null
      [exerciseToFill]: exercise()
      (touched): isTouched.set(true)

    // ── Sección tipo: Degrees Drill ──────────────────────────────────
    p-card
      header: 'exercise.degree_changes.section_config' | translate

      div.field
        label for="drill-select"
          → 'exercise.degree_changes.drill_label' | translate

        @if drillsLoading()
          p-skeleton height="40px"
        @else
          p-select id="drill-select"
            [options]: availableDrills()
            [(ngModel)]: selectedDrillId
            optionLabel="name"
            optionValue="id"
            [filter]
            filterBy="name"
            [placeholder]: 'exercise.degree_changes.drill_placeholder' | translate
            [showClear]
            styleClass="w-full"
            (onChange): isTouched.set(true)

        div.drill-actions
          p-button [text] size="small" icon="pi pi-plus"
            [label]: 'exercise.degree_changes.new_drill' | translate
            (onClick): goToNewDrill()
          @if selectedDrillId
            p-button [text] size="small" icon="pi pi-external-link"
              [label]: 'exercise.degree_changes.edit_drill' | translate
              (onClick): goToEditDrill()

        // Resumen del drill seleccionado
        @if selectedDrill()
          div.drill-summary
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.degree_changes.summary.scale' | translate
              span.drill-summary__value
                → scaleNameById().get(selectedDrill()!.scaleId) ?? selectedDrill()!.scaleId
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.degree_changes.summary.degrees' | translate
              span.drill-summary__value
                → selectedDrill()!.selectedDegrees.length + ' ' + ('exercise.degree_changes.summary.degrees_count' | translate)
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.degree_changes.summary.sequence_length' | translate
              span.drill-summary__value
                → selectedDrill()!.sequenceLength + ' ' + ('exercise.degree_changes.summary.chords' | translate)
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.degree_changes.summary.advance_mode' | translate
              span.drill-summary__value
                → advanceModeLabel(selectedDrill()!)
            @if selectedDrill()!.advanceMode === 'bpm'
              div.drill-summary__row
                span.drill-summary__label
                  → 'exercise.degree_changes.summary.beats_per_chord' | translate
                span.drill-summary__value
                  → selectedDrill()!.beatsPerChord + ' ' + ('exercise.degree_changes.summary.beats' | translate)

        @if isTouched() && !selectedDrillId
          p-message severity="error"
            [text]: 'validation.degrees_drill.drill_required' | translate
```

> **`advanceModeLabel(drill)`**: si `drill.advanceMode === 'bpm'` → `t.instant('library.degrees_drill.advance.bpm')`; si `'manual'` → `t.instant('library.degrees_drill.advance.manual')`.

## Interactions

- **ngOnInit()**:
  1. `loadDrills()` — siempre, en paralelo con la carga del exercise.
  2. Si `exerciseInput` no es null (pasado como `@Input`): `exercise.set(exerciseInput)`, `fillFromExercise(exerciseInput)`.
  3. Si no: lee `:id` de la ruta; si existe → `loadExercise(id)`.

- **loadDrills()**:
  - `drillsLoading.set(true)`.
  - `Promise.all([DegreesDrillService.getAll(), ScaleService.getAll()])` → `availableDrills.set(drills)`, `availableScales.set(scales)`.
  - `drillsLoading.set(false)` (en finally).

- **loadExercise(id)**:
  - `loading.set(true)`, `loadError.set(false)`.
  - `ExerciseService.getOne(id)` → `exercise.set(ex)`, `fillFromExercise(ex)`.
  - En error: `loadError.set(true)`.
  - `loading.set(false)` (en finally).

- **fillFromExercise(ex)**:
  - `const p = ex.payload`. Si `p?.degreesDrillId` → `selectedDrillId = p.degreesDrillId`.

- **navigateBack()**: `router.navigate(['/exercises'])`.

- **goToNewDrill()**: `router.navigate(['/library/degrees-drills/new'])`.

- **goToEditDrill()**: `router.navigate(['/library/degrees-drills', selectedDrillId, 'edit'])`.

- **onSave()**:
  1. `isTouched.set(true)`. Si `!canSave()` → return.
  2. Construye payload: `{ version: 1 as const, degreesDrillId: selectedDrillId! }`.
  3. `base = extractBaseExercisePayload(form)`.
  4. Modo edición: `ExerciseService.update(exercise()!.id, { ...base, type: 'degree_changes', payload })`.
  5. Modo creación: `ExerciseService.create({ ...base, type: 'degree_changes', payload })` → sube archivos staged y book refs (misma lógica que `fretboard-notes-exercise-form`).
  6. En éxito: `router.navigate(['/exercises'])`.
  7. En error: `messageService.add({ severity: 'error', detail: t.instant('exercise.save_error') })`.

## Layout

### Page structure

Columna única. `display: flex; flex-direction: column; gap: 24px; padding: 24px; max-width: 720px; margin: 0 auto`.

### Sticky header

`position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15)`.

`.sticky-header__bar`: `display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 16px`. `h1` con `flex: 1; text-align: center`.

`.validation-bar`: `padding: 0 24px 12px`.

### Sección tipo (p-card)

`p-card` con `header` de texto. Contenido interno: columna `.field` → label + `p-select` + `.drill-actions` + `.drill-summary`.

## Responsive

| Elemento                 | Móvil (< 768px)               | Escritorio (≥ 768px)        |
| ------------------------ | ----------------------------- | --------------------------- |
| `.page-content`          | `padding: 16px`               | `padding: 24px`             |
| `.sticky-header__bar h1` | `font-size: var(--text-base)` | `font-size: 1.1rem`         |
| `.drill-summary`         | `font-size: var(--text-xs)`   | `font-size: var(--text-sm)` |
| `.drill-actions`         | `flex-wrap: wrap`             | `flex-direction: row`       |

## Loading state

En edición: `loading()` muestra dos `p-skeleton` en `.page-content`. El header sticky muestra skeleton en lugar del botón Guardar.

En error de carga: `p-message severity="error"` con `'exercise.load_error'`. El usuario puede volver con el botón back del header.

Mientras carga la lista de drills (`drillsLoading()`): `p-skeleton height="40px"` en lugar del `p-select`.

## Empty states

- **Sin drills disponibles**: el `p-select` queda vacío con el placeholder. El botón "Nuevo degrees drill" siempre visible para crear uno desde aquí.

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
  font-size: 1.1rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.validation-bar {
  padding: 0 24px 12px;
}

.page-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
  max-width: 720px;
  margin: 0 auto;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field label {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-color-secondary);
}

.drill-actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
  flex-wrap: wrap;
}

.drill-summary {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-ground);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.drill-summary__row {
  display: flex;
  gap: 8px;
  font-size: var(--text-sm);
}

.drill-summary__label {
  font-weight: 500;
  min-width: 140px;
  color: var(--text-color-secondary);
  font-size: var(--text-xs);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

.drill-summary__value {
  color: var(--text-color);
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }

  .sticky-header__bar h1 {
    font-size: var(--text-base);
  }
}
```

## i18n keys

| Key                                               | Spanish                            |
| ------------------------------------------------- | ---------------------------------- |
| `exercise.degree_changes.new_title`               | Nuevo ejercicio — Grados de escala |
| `exercise.degree_changes.section_config`          | Configuración del drill            |
| `exercise.degree_changes.drill_label`             | Degrees Drill                      |
| `exercise.degree_changes.drill_placeholder`       | Selecciona un degrees drill        |
| `exercise.degree_changes.new_drill`               | Nuevo degrees drill                |
| `exercise.degree_changes.edit_drill`              | Editar drill                       |
| `exercise.degree_changes.summary.scale`           | Escala                             |
| `exercise.degree_changes.summary.degrees`         | Grados                             |
| `exercise.degree_changes.summary.degrees_count`   | grados seleccionados               |
| `exercise.degree_changes.summary.sequence_length` | Secuencia                          |
| `exercise.degree_changes.summary.chords`          | acordes                            |
| `exercise.degree_changes.summary.advance_mode`    | Avance                             |
| `exercise.degree_changes.summary.beats_per_chord` | Tiempos por acorde                 |
| `exercise.degree_changes.summary.beats`           | tiempos                            |
| `validation.degrees_drill.drill_required`         | Selecciona un degrees drill        |
| `exercise.load_error`                             | Error al cargar el ejercicio       |
| `exercise.save_error`                             | Error al guardar el ejercicio      |
| `action.save`                                     | Guardar                            |
| `action.back`                                     | Volver                             |

## Validation

Items para `<app-validation-summary>`. Visibles cuando `isTouched() && !canSave()`:

| Key                                       | fieldId            | Condición                         |
| ----------------------------------------- | ------------------ | --------------------------------- |
| `validation.exercise.name_required`       | `field-name`       | `form.controls.name` inválido     |
| `validation.exercise.difficulty_required` | `field-difficulty` | `form.controls.difficulty` nulo   |
| `validation.exercise.categories_required` | `field-categories` | `form.controls.categoryIds` vacío |
| `validation.degrees_drill.drill_required` | `drill-select`     | `selectedDrillId` nulo            |
