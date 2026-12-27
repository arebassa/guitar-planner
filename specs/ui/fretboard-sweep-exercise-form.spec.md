# FretboardSweepExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-fretboard-sweep-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/fretboard-sweep-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/fretboard_sweep`
- **Route (edit)**: `/exercises/:id/edit` (cuando el exercise tiene `type === 'fretboard_sweep'`)

## Purpose

Formulario de creación y edición de un Exercise de tipo `fretboard_sweep`. Los campos base son idénticos a todos los tipos; la sección específica permite seleccionar o acceder rápidamente al `SweepDrill` que configura la sesión.

## State

```ts
exercise        = signal<Exercise | null>(null)
isEditMode      = computed(() => exercise() !== null)
isTouched       = signal(false)
loading         = signal(false)
loadError       = signal(false)
drillsLoading   = signal(true)
availableDrills = signal<SweepDrill[]>([])

selectedDrillId: string | null = null   // ngModel en p-select

selectedDrill = computed<SweepDrill | null>(
  () => availableDrills().find(d => d.id === selectedDrillId) ?? null
)

form = new FormGroup({ ...createBaseExerciseFormControls() })

canSave = computed(() => form.valid && !!selectedDrillId)

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = form.getRawValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim())
    items.push({ key: 'validation.exercise.name_required',       fieldId: 'field-name' })
  if (v.difficulty == null)
    items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length)
    items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (!selectedDrillId)
    items.push({ key: 'validation.sweep_drill.drill_required',   fieldId: 'drill-select' })
  return items
})

// Servicios
route              = inject(ActivatedRoute)
router             = inject(Router)
exerciseService    = inject(ExerciseService)
attachmentService  = inject(AttachmentService)
bookRefService     = inject(BookReferenceService)
sweepDrillService  = inject(SweepDrillService)
messageService     = inject(MessageService)
t                  = inject(TranslateService)
```

## Template

### Page shell

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. The shell owns the back button, title, Guardar button (with tooltip + skeleton while loading), validation bar and loading/error states. `contentWidth="fluid"` (needed for `ExerciseFormBaseFieldsComponent`'s Quill toolbar — ADR-0055).

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.fretboard_sweep.new_title"
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="exercise.load_error"
  contentWidth="fluid"
  [showSaveButton]: true
  [canSave]: canSave()
  [saveTooltip]: firstValidationKey() | translate
  [validationItems]: pendingValidations()
  (back): navigateBack()
  (save): onSave()

  ng-template formPageShellContent

    // ── Campos base (nombre, dificultad, categorías, BPM, etc.) ─────
    app-exercise-form-base-fields #baseFields
      [form]: form
      [exerciseId]: exercise()?.id ?? null
      [exerciseToFill]: exercise()
      (touched): isTouched.set(true)

    // ── Sección tipo: Sweep Drill ────────────────────────────────────
    p-card
      header: 'exercise.fretboard_sweep.section_config' | translate

      div.field
        label for="drill-select"
          → 'exercise.fretboard_sweep.drill_label' | translate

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
            [placeholder]: 'exercise.fretboard_sweep.drill_placeholder' | translate
            [showClear]
            styleClass="w-full"
            (onChange): isTouched.set(true)

        div.drill-actions
          p-button [text] size="small" icon="pi pi-plus"
            [label]: 'exercise.fretboard_sweep.new_drill' | translate
            (onClick): goToNewDrill()
          @if selectedDrillId
            p-button [text] size="small" icon="pi pi-external-link"
              [label]: 'exercise.fretboard_sweep.edit_drill' | translate
              (onClick): goToEditDrill()

        // Resumen del drill seleccionado
        @if selectedDrill()
          div.drill-summary
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.fretboard_sweep.summary.fret_window' | translate
              span.drill-summary__value
                → selectedDrill()!.fretFrom + '–' + selectedDrill()!.fretTo
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.fretboard_sweep.summary.strings' | translate
              span.drill-summary__value
                → selectedDrill()!.strings.join(' · ')
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.fretboard_sweep.summary.allowed_notes' | translate
              span.drill-summary__value
                → selectedDrill()!.allowedNotes.join(', ')
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.fretboard_sweep.summary.timer' | translate
              span.drill-summary__value
                → timerLabel(selectedDrill()!)
            div.drill-summary__row
              span.drill-summary__label
                → 'exercise.fretboard_sweep.summary.note_count' | translate
              span.drill-summary__value
                → noteCountLabel(selectedDrill()!)

        @if isTouched() && !selectedDrillId
          p-message severity="error"
            [text]: 'validation.sweep_drill.drill_required' | translate
```

> **`timerLabel(drill)`**: si `drill.timer.mode === 'countdown'` → `"Cuenta atrás — {seconds} s"`; si `'free'` → `"Libre"`.

> **`noteCountLabel(drill)`**: si `drill.noteCount === null` → `"Sesión abierta"`; si no → `"{noteCount} notas"`.

## Interactions

- **ngOnInit()**:
  1. `loadDrills()` — siempre, en paralelo con la carga del exercise.
  2. Si `exerciseInput` no es null (pasado como `@Input`): `exercise.set(exerciseInput)`, `fillFromExercise(exerciseInput)`.
  3. Si no: lee `:id` de la ruta; si existe → `loadExercise(id)`.

- **loadDrills()**:
  - `drillsLoading.set(true)`.
  - `SweepDrillService.getAll()` → `availableDrills.set(result)`.
  - `drillsLoading.set(false)` (en finally).

- **loadExercise(id)**:
  - `loading.set(true)`, `loadError.set(false)`.
  - `ExerciseService.getOne(id)` → `exercise.set(ex)`, `fillFromExercise(ex)`.
  - En error: `loadError.set(true)`.
  - `loading.set(false)` (en finally).

- **fillFromExercise(ex)**:
  - `const p = ex.payload`. Si `p?.sweepDrillId` → `selectedDrillId = p.sweepDrillId`.

- **navigateBack()**: `router.navigate(['/exercises'])`.

- **goToNewDrill()**: `router.navigate(['/library/sweep-drills/new'])`.

- **goToEditDrill()**: `router.navigate(['/library/sweep-drills', selectedDrillId, 'edit'])`.

- **onSave()**:
  1. `isTouched.set(true)`. Si `!canSave()` → return.
  2. Construye payload: `{ version: 1 as const, sweepDrillId: selectedDrillId! }`.
  3. `base = extractBaseExercisePayload(form)`.
  4. Modo edición: `ExerciseService.update(exercise()!.id, { ...base, type: 'fretboard_sweep', payload })`.
  5. Modo creación: `ExerciseService.create({ ...base, type: 'fretboard_sweep', payload })` → sube archivos staged y book refs (misma lógica que `fretboard-notes-exercise-form`).
  6. En éxito: `router.navigate(['/exercises'])`.
  7. En error: `messageService.add({ severity: 'error', detail: t.instant('exercise.save_error') })`.

## Layout

### Page structure

The shell's content area (`contentWidth="fluid"`) provides the outer padding and stacks sections with `gap: 24px` inside it — same fluid rationale as every other exercise form (Quill toolbar constraint, ADR-0055).

### Sección tipo (p-card)

La sección de Sweep Drill usa un `p-card` con `header` de texto. El contenido interno es una columna de `.field` → label + `p-select` + `.drill-actions` + `.drill-summary`.

## Responsive

| Elemento         | Móvil (< 768px)             | Escritorio (≥ 768px)        |
| ---------------- | --------------------------- | --------------------------- |
| Shell content    | `padding: 0 0 32px`         | `padding: 24px`             |
| `.drill-summary` | `font-size: var(--text-xs)` | `font-size: var(--text-sm)` |
| `.drill-actions` | `flex-wrap: wrap`           | `flex-direction: row`       |

## Loading state

En edición: mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado y sustituye el botón Guardar por un skeleton propio. Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'exercise.load_error'`. Ninguno de los dos lo implementa este componente — viven dentro del shell.

Mientras carga la lista de drills (`drillsLoading()`): `p-skeleton height="40px"` en lugar del `p-select`.

## Empty states

- **Sin drills disponibles**: el `p-select` queda vacío con el placeholder. Se muestra el botón "Nuevo sweep drill" siempre visible para que el usuario pueda crear uno desde aquí.

## CSS classes (component-scoped)

No `.sticky-header`/`.validation-bar`/`.page-content` CSS in this component — that layout lives entirely in `app-form-page-shell`. Remaining component-scoped classes:

```css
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
  min-width: 120px;
  color: var(--text-color-secondary);
  font-size: var(--text-xs);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

.drill-summary__value {
  color: var(--text-color);
}
```

## i18n keys

| Key                                              | Spanish                           |
| ------------------------------------------------ | --------------------------------- |
| `exercise.fretboard_sweep.new_title`             | Nuevo ejercicio — Sweep de mástil |
| `exercise.fretboard_sweep.section_config`        | Configuración del drill           |
| `exercise.fretboard_sweep.drill_label`           | Sweep Drill                       |
| `exercise.fretboard_sweep.drill_placeholder`     | Selecciona un sweep drill         |
| `exercise.fretboard_sweep.new_drill`             | Nuevo sweep drill                 |
| `exercise.fretboard_sweep.edit_drill`            | Editar drill                      |
| `exercise.fretboard_sweep.summary.fret_window`   | Trastes                           |
| `exercise.fretboard_sweep.summary.strings`       | Cuerdas                           |
| `exercise.fretboard_sweep.summary.allowed_notes` | Notas                             |
| `exercise.fretboard_sweep.summary.timer`         | Timer                             |
| `exercise.fretboard_sweep.summary.note_count`    | Notas por sesión                  |
| `validation.sweep_drill.drill_required`          | Selecciona un sweep drill         |
| `exercise.load_error`                            | Error al cargar el ejercicio      |
| `exercise.save_error`                            | Error al guardar el ejercicio     |
| `action.save`                                    | Guardar                           |
| `action.back`                                    | Volver                            |

## Validation

Items para `<app-validation-summary>`. Visibles cuando `isTouched() && !canSave()`:

| Key                                       | fieldId            | Condición                         |
| ----------------------------------------- | ------------------ | --------------------------------- |
| `validation.exercise.name_required`       | `field-name`       | `form.controls.name` inválido     |
| `validation.exercise.difficulty_required` | `field-difficulty` | `form.controls.difficulty` nulo   |
| `validation.exercise.categories_required` | `field-categories` | `form.controls.categoryIds` vacío |
| `validation.sweep_drill.drill_required`   | `drill-select`     | `selectedDrillId` nulo            |

## Overrides (ADR-0080)

Below the drill card, when a drill is selected: `app-config-overrides` (see config-overrides.spec.md) with the type's override fields, inherited from the drill. An inconsistent combination disables Save and is listed in the validation items.
