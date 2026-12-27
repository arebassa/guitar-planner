# FretboardNotesExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-fretboard-notes-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/fretboard-notes-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/fretboard_notes`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'fretboard_notes'`)

## Purpose

Full-page form for creating and editing an Exercise of type `fretboard_notes`. Base fields first (via `ExerciseFormBaseFieldsComponent`), then a single type-specific `p-card`: pick a `FretboardDrill` from the library (with shortcuts to create/edit it) and preview its configuration.

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)
drillsLoading = signal(true)
availableDrills = signal<FretboardDrill[]>([])

selectedDrillId: string | null = null   // ngModel on p-select, not a signal

selectedDrill = computed<FretboardDrill | null>(
  () => availableDrills().find((d) => d.id === selectedDrillId) ?? null,
)

form = new FormGroup({ ...createBaseExerciseFormControls() })

canSave = computed(() => {
  if (form.invalid) return false
  if (!selectedDrillId) return false
  return true
})

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = form.getRawValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim()) items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (v.difficulty == null) items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length) items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (!selectedDrillId) items.push({ key: 'exercise.fretboard_notes.drill_required', fieldId: 'drill-select' })
  return items
})

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
drillService = inject(FretboardDrillService)
messageService = inject(MessageService)
t = inject(TranslateService)
```

```ts
const TIMER_LABELS: Record<string, string> = {
  free: 'Libre',
  countdown: 'Cuenta atrás',
  metronome: 'Metrónomo',
}
const ANSWER_LABELS: Record<string, string> = {
  pool_only: 'Solo las del ejercicio',
  all_chromatic: 'Las 12 notas',
  multiple_choice: 'Opciones múltiples',
}
```

`ANSWER_LABELS` is defined but not currently referenced in the template (the drill-summary block shows fret range/strings/allowed notes/timer only — no answer-mode row). Keep it as-is; do not invent a row for it.

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent` — do not inject `CategoryService` here. **No variations section** for this type.

## Template

### Page shell

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. `contentWidth="fluid"` (needed for `ExerciseFormBaseFieldsComponent`'s Quill toolbar — ADR-0055).

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.fretboard_notes.new_title"
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="exercise.load_error"
  contentWidth="fluid"
  [showSaveButton]: true
  [canSave]: canSave()
  [saveTooltip]: pendingValidations()[0]?.key | translate
  [validationItems]: pendingValidations()
  (back): navigateBack()
  (save): onSave()

  ng-template formPageShellContent
    app-exercise-form-base-fields #baseFields
      [form]: form
      [exerciseId]: exercise()?.id ?? null
      [exerciseToFill]: exercise()
      (touched): isTouched.set(true)

    p-card [header]="'exercise.fretboard_notes.section_config' | translate"
      div.field
        label for="drill-select" → 'exercise.fretboard_notes.drill_label' | translate

        @if (drillsLoading())
          p-skeleton height="40px"
        @else
          p-select id="drill-select"
            [options]: availableDrills()
            [(ngModel)]: selectedDrillId
            optionLabel="name" optionValue="id"
            [filter]="true" filterBy="name"
            [placeholder]: 'exercise.fretboard_notes.drill_placeholder' | translate
            [showClear]="true"
            styleClass="w-full"
            (onChange): isTouched.set(true)

        div.drill-actions
          p-button [text]="true" size="small" icon="pi pi-plus"
            [label]: 'exercise.fretboard_notes.new_drill' | translate
            (onClick): goToNewDrill()
          @if (selectedDrillId)
            p-button [text]="true" size="small" icon="pi pi-external-link"
              [label]: 'exercise.fretboard_notes.edit_drill' | translate
              (onClick): goToEditDrill()

        @if (selectedDrill())
          div.drill-summary
            div.drill-summary__row
              span.drill-summary__label → 'exercise.fretboard_notes.fret_window' | translate
              span.drill-summary__value {{ selectedDrill()!.fretFrom }}–{{ selectedDrill()!.fretTo }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.fretboard_notes.strings' | translate
              span.drill-summary__value {{ selectedDrill()!.strings.join(' · ') }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.fretboard_notes.allowed_notes' | translate
              span.drill-summary__value {{ selectedDrill()!.allowedNotes.join(', ') }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.fretboard_notes.timer_mode' | translate
              span.drill-summary__value {{ timerLabel(selectedDrill()!) }}

        @if (isTouched() && !selectedDrillId)
          p-message severity="error" [text]: 'exercise.fretboard_notes.drill_required' | translate
```

## Interactions

- **ngOnInit()**: `loadDrills()` (async, not awaited). If `exerciseInput`: `exercise.set(exerciseInput)`, `fillFromExercise(exerciseInput)`. Else: reads `:id` from route, `loadExercise(id)` if present.

- **timerLabel(drill)**: `t.mode === 'countdown'` → `\`${TIMER_LABELS.countdown} — ${t.seconds} s\``; `'metronome'` → `\`${TIMER_LABELS.metronome} — ${t.bpm} bpm\``; else → `TIMER_LABELS.free`. Note: these are hardcoded Spanish literals from the `TIMER_LABELS` constant, not i18n keys — do not invent translate-pipe usage here.

- **navigateBack()**: `router.navigate(['/exercises'])`.

- **goToNewDrill()**: `router.navigate(['/library/fretboard-drills/new'])`.

- **goToEditDrill()**: `router.navigate(['/library/fretboard-drills', selectedDrillId, 'edit'])`.

- **onSave()**: `isTouched.set(true)`; if `!canSave()` return. Builds `{ version: 1, fretboardDrillId: selectedDrillId! }`. Edit mode: `exerciseService.update(...)`. Create mode: `exerciseService.create(...)` → uploads staged files and buffered book refs. On success: `router.navigate(['/exercises'])`. On error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('exercise.save_error') })`.

- **fillFromExercise(ex)**: reads `ex.payload`; if `payload.fretboardDrillId` is a string, sets `selectedDrillId`.

- **loadDrills()**: `drillsLoading.set(true)` → `drillService.getAll()` → `availableDrills.set(...)`. `drillsLoading.set(false)` in `finally`.

- **loadExercise(id)**: `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)`, `fillFromExercise(ex)`. On error: `loadError.set(true)`. `loading.set(false)` in `finally`.

## Layout

The shell's content area (`contentWidth="fluid"`) provides the outer padding. Inside the type `p-card`: a single `.field` (label + select + actions + summary + error).

## Responsive

No component-specific breakpoints beyond `.drill-actions` wrapping (`flex-wrap: wrap`) — the shell's own responsive behavior applies otherwise.

## Loading state

Mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado y sustituye el botón Guardar por un skeleton propio. Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'exercise.load_error'`. Ninguno de los dos lo implementa este componente — viven dentro del shell.

Mientras `drillsLoading()` es true: `p-skeleton height="40px"` en lugar del `p-select`.

## Empty states

- **Sin drills disponibles**: el `p-select` queda vacío con el placeholder. El botón "Nuevo ejercicio de mástil" siempre visible para crear uno desde aquí.
- **Sin drill seleccionado**: no se muestra el bloque `.drill-summary`; si `isTouched()`, aparece el mensaje de error.

## CSS classes (component-scoped)

No `.sticky-header`/`.page-content` CSS in this component — that layout lives entirely in `app-form-page-shell`. Remaining component-scoped classes:

```css
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-color-secondary);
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
  font-size: 0.875rem;
  color: var(--text-color-secondary);
}
.drill-summary__row {
  display: flex;
  gap: 8px;
}
.drill-summary__label {
  font-weight: 500;
  min-width: 100px;
  color: var(--text-color-secondary);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.drill-summary__value {
  color: var(--text-color);
}
.drill-actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
```

## i18n keys

| Key                                          | Spanish                           |
| -------------------------------------------- | --------------------------------- |
| `exercise.fretboard_notes.new_title`         | Nuevo ejercicio — Notas al mástil |
| `exercise.fretboard_notes.section_config`    | Configuración del drill           |
| `exercise.fretboard_notes.drill_label`       | Ejercicio de mástil               |
| `exercise.fretboard_notes.drill_placeholder` | Selecciona un ejercicio de mástil |
| `exercise.fretboard_notes.new_drill`         | Nuevo ejercicio de mástil         |
| `exercise.fretboard_notes.edit_drill`        | Editar drill                      |
| `exercise.fretboard_notes.fret_window`       | Trastes                           |
| `exercise.fretboard_notes.strings`           | Cuerdas                           |
| `exercise.fretboard_notes.allowed_notes`     | Notas permitidas                  |
| `exercise.fretboard_notes.timer_mode`        | Temporizador                      |
| `exercise.fretboard_notes.drill_required`    | Selecciona un ejercicio de mástil |
| `exercise.load_error`                        | Error al cargar el ejercicio      |
| `exercise.save_error`                        | Error al guardar el ejercicio     |
| `action.save`                                | Guardar                           |
| `action.back`                                | Volver                            |

`TIMER_LABELS`/`ANSWER_LABELS` values ("Libre", "Cuenta atrás", "Metrónomo", ...) are hardcoded Spanish literals in the component, not i18n keys — do not invent translate keys for them.

## Validation

Items for `<app-validation-summary>` (via the shell's `[validationItems]="pendingValidations()"`):

| Key                                       | fieldId            | Condición              |
| ----------------------------------------- | ------------------ | ---------------------- |
| `validation.exercise.name_required`       | `field-name`       | `name` vacío           |
| `validation.exercise.difficulty_required` | `field-difficulty` | `difficulty` nulo      |
| `validation.exercise.categories_required` | `field-categories` | `categoryIds` vacío    |
| `exercise.fretboard_notes.drill_required` | `drill-select`     | `selectedDrillId` nulo |

## Overrides (ADR-0080)

Below the drill card, when a drill is selected: `app-config-overrides` with `inherited` = the drill and `value` = `payload.overrides`. Saved as `payload.overrides`, omitted when empty. A fret range that ends before it starts blocks saving (`overrides.fret_conflict`).
