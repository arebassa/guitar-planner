# TriadShapesExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-triad-shapes-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/triad-shapes-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/triad_shapes`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'triad_shapes'`)

## Purpose

Full-page form for creating and editing an Exercise of type `triad_shapes`. Base fields first (via `ExerciseFormBaseFieldsComponent`), then a single type-specific `p-card`: pick a `TriadShapeDrill` from the library (with shortcuts to create/edit it) and preview its filter pool. Same structural pattern as `fretboard-notes-exercise-form` — a drill-reference-only payload.

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)
drillsLoading = signal(true)
availableDrills = signal<TriadShapeDrill[]>([])

selectedDrillId: string | null = null   // ngModel on p-select, not a signal

selectedDrill = computed<TriadShapeDrill | null>(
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
  if (!selectedDrillId) items.push({ key: 'exercise.triad_shapes.drill_required', fieldId: 'drill-select' })
  return items
})

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
drillService = inject(TriadShapeDrillService)
messageService = inject(MessageService)
t = inject(TranslateService)
```

```ts
const TIMER_LABELS: Record<string, string> = {
  free: 'Libre',
  countdown: 'Cuenta atrás',
  metronome: 'Metrónomo',
}
```

Same hardcoded-literal convention as `fretboard-notes-exercise-form`'s own `TIMER_LABELS` — do not turn these into i18n keys.

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent` — do not inject `CategoryService` here. **No variations section** for this type.

## Template

### Page shell

Uses `app-form-page-shell`, `contentWidth="fluid"` (ADR-0055, needed for `ExerciseFormBaseFieldsComponent`'s Quill toolbar).

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.triad_shapes.new_title"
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

    p-card [header]="'exercise.triad_shapes.section_config' | translate"
      div.field
        label for="drill-select" → 'exercise.triad_shapes.drill_label' | translate

        @if (drillsLoading()) {
          p-skeleton height="40px"
        } @else {
          p-select id="drill-select"
            [options]: availableDrills()
            [(ngModel)]: selectedDrillId
            optionLabel="name" optionValue="id"
            [filter]="true" filterBy="name"
            [placeholder]: 'exercise.triad_shapes.drill_placeholder' | translate
            [showClear]="true"
            styleClass="w-full"
            (onChange): isTouched.set(true)
        }

        div.drill-actions
          p-button [text]="true" size="small" icon="pi pi-plus"
            [label]: 'exercise.triad_shapes.new_drill' | translate
            (onClick): goToNewDrill()
          @if (selectedDrillId) {
            p-button [text]="true" size="small" icon="pi pi-external-link"
              [label]: 'exercise.triad_shapes.edit_drill' | translate
              (onClick): goToEditDrill()
          }

        @if (selectedDrill(); as drill) {
          div.drill-summary
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_shapes.fret_window' | translate
              span.drill-summary__value {{ drill.fretFrom }}–{{ drill.fretTo }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_shapes.roots' | translate
              span.drill-summary__value {{ drill.roots.join(' · ') }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_shapes.qualities' | translate
              span.drill-summary__value {{ qualityLabels(drill) }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_shapes.string_sets' | translate
              span.drill-summary__value {{ stringSetLabels(drill) }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_shapes.inversions' | translate
              span.drill-summary__value {{ inversionLabels(drill) }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_shapes.timer_mode' | translate
              span.drill-summary__value {{ timerLabel(drill) }}
        }

        @if (isTouched() && !selectedDrillId) {
          p-message severity="error" [text]: 'exercise.triad_shapes.drill_required' | translate
        }
```

`qualityLabels`/`stringSetLabels`/`inversionLabels` render translated, comma-joined labels (`t.instant('library.triad_shape.quality.' + q)`, etc., reusing the exact same i18n keys `library-triad-shapes-page`/`library-triad-shape-drill-form-page` already define) — unlike `timerLabel`, which stays a hardcoded-literal lookup, these three genuinely go through `TranslateService` since their underlying keys already exist and are reused elsewhere, not invented fresh for this form.

## Interactions

- **ngOnInit()**: `loadDrills()` (async, not awaited). If `exerciseInput`: `exercise.set(exerciseInput)`, `fillFromExercise(exerciseInput)`. Else: reads `:id` from route, `loadExercise(id)` if present.
- **qualityLabels(drill)**: `drill.qualities.map(q => t.instant('library.triad_shape.quality.' + q)).join(' · ')`.
- **stringSetLabels(drill)**: `drill.stringSets.map(s => t.instant('library.triad_shape.string_set.' + s)).join(' · ')`.
- **inversionLabels(drill)**: `drill.inversions.map(i => t.instant('library.triad_shape.inversion.' + i)).join(' · ')`.
- **timerLabel(drill)**: `drill.timer.mode === 'countdown'` → `` `${TIMER_LABELS.countdown} — ${drill.timer.seconds} s` ``; `'metronome'` → `` `${TIMER_LABELS.metronome} — ${drill.timer.bpm} bpm` ``; else → `TIMER_LABELS.free`.
- **navigateBack()**: `router.navigate(['/exercises'])`.
- **goToNewDrill()**: `router.navigate(['/library/triad-shape-drills/new'])`.
- **goToEditDrill()**: `router.navigate(['/library/triad-shape-drills', selectedDrillId, 'edit'])`.
- **onSave()**: `isTouched.set(true)`; if `!canSave()` return. Builds `{ version: 1, triadShapeDrillId: selectedDrillId! }`. Edit mode: `exerciseService.update(...)`. Create mode: `exerciseService.create(...)` → uploads staged files and buffered book refs. On success: `router.navigate(['/exercises'])`. On error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('exercise.save_error') })`.
- **fillFromExercise(ex)**: reads `ex.payload`; if `payload.triadShapeDrillId` is a string, sets `selectedDrillId`.
- **loadDrills()**: `drillsLoading.set(true)` → `drillService.getAll()` → `availableDrills.set(...)`. `drillsLoading.set(false)` in `finally`.
- **loadExercise(id)**: `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)`, `fillFromExercise(ex)`. On error: `loadError.set(true)`. `loading.set(false)` in `finally`.

## Layout

The shell's content area (`contentWidth="fluid"`) provides the outer padding. Inside the type `p-card`: a single `.field` (label + select + actions + summary + error).

## Responsive

No component-specific breakpoints beyond `.drill-actions` wrapping (`flex-wrap: wrap`) — the shell's own responsive behavior applies otherwise.

## Loading state

While `loading()` is true, `app-form-page-shell` shows its built-in skeleton and replaces the Guardar button with its own skeleton. If `loadError()` is true, the shell shows `p-message severity="error"` with `'exercise.load_error'`. Neither is implemented by this component — both live inside the shell.

While `drillsLoading()` is true: `p-skeleton height="40px"` in place of the `p-select`.

## Empty states

- **No drills available**: the `p-select` stays empty with the placeholder. The "Nuevo ejercicio de fluidez de tríadas" button is always visible to create one from here.
- **No drill selected**: `.drill-summary` is not shown; if `isTouched()`, the error message appears.

## CSS classes (component-scoped)

No `.sticky-header`/`.page-content` CSS in this component — that layout lives entirely in `app-form-page-shell`. Remaining component-scoped classes (identical to `fretboard-notes-exercise-form`'s own):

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

| Key                                       | Spanish                                       |
| ----------------------------------------- | --------------------------------------------- |
| `exercise.triad_shapes.new_title`         | Nuevo ejercicio — Tríadas por el mástil       |
| `exercise.triad_shapes.section_config`    | Configuración del ejercicio                   |
| `exercise.triad_shapes.drill_label`       | Ejercicio de fluidez de tríadas               |
| `exercise.triad_shapes.drill_placeholder` | Selecciona un ejercicio de fluidez de tríadas |
| `exercise.triad_shapes.new_drill`         | Nuevo ejercicio de fluidez de tríadas         |
| `exercise.triad_shapes.edit_drill`        | Editar ejercicio                              |
| `exercise.triad_shapes.fret_window`       | Trastes                                       |
| `exercise.triad_shapes.roots`             | Raíces                                        |
| `exercise.triad_shapes.qualities`         | Calidades                                     |
| `exercise.triad_shapes.string_sets`       | Juegos de cuerdas                             |
| `exercise.triad_shapes.inversions`        | Inversiones                                   |
| `exercise.triad_shapes.timer_mode`        | Temporizador                                  |
| `exercise.triad_shapes.drill_required`    | Selecciona un ejercicio de fluidez de tríadas |

Reused unchanged: `exercise.load_error`, `exercise.save_error`, `action.save`, `action.back`, `validation.exercise.name_required`, `validation.exercise.difficulty_required`, `validation.exercise.categories_required`, and all `library.triad_shape.quality.*` / `string_set.*` / `inversion.*` keys. `TIMER_LABELS` values are hardcoded Spanish literals, not i18n keys — same convention as `fretboard-notes-exercise-form`.

## Validation

Items for `<app-validation-summary>` (via the shell's `[validationItems]="pendingValidations()"`):

| Key                                       | fieldId            | Condition              |
| ----------------------------------------- | ------------------ | ---------------------- |
| `validation.exercise.name_required`       | `field-name`       | `name` empty           |
| `validation.exercise.difficulty_required` | `field-difficulty` | `difficulty` null      |
| `validation.exercise.categories_required` | `field-categories` | `categoryIds` empty    |
| `exercise.triad_shapes.drill_required`    | `drill-select`     | `selectedDrillId` null |

## Overrides (ADR-0080)

Below the drill card, when a drill is selected: `app-config-overrides` (see config-overrides.spec.md) with the type's override fields, inherited from the drill. An inconsistent combination disables Save and is listed in the validation items.
