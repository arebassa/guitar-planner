# TriadChangesExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-triad-changes-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/triad-changes-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/triad_changes`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'triad_changes'`)

## Purpose

Full-page form for creating and editing an Exercise of type `triad_changes`. Base fields first, then a single type-specific `p-card`: pick a `TriadDrill` from the library (with shortcuts to create/edit it) and preview its configuration. Same drill-reference-only pattern as `triad-shapes-exercise-form`/`fretboard-notes-exercise-form`.

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)
drillsLoading = signal(true)
availableDrills = signal<TriadDrill[]>([])

selectedDrillId: string | null = null

selectedDrill = computed<TriadDrill | null>(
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
  if (!selectedDrillId) items.push({ key: 'exercise.triad_changes.drill_required', fieldId: 'drill-select' })
  return items
})

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
drillService = inject(TriadDrillService)
scaleService = inject(ScaleService)
messageService = inject(MessageService)
t = inject(TranslateService)

availableScales = signal<Scale[]>([])   // loaded alongside drills, only to resolve scale names for the summary
scaleNameById = computed<Map<string, string>>(() => new Map(availableScales().map(s => [s.id, s.name])))
```

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent` — do not inject `CategoryService` here. **No variations section** for this type.

## Template

### Page shell

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.triad_changes.new_title"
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

    p-card [header]="'exercise.triad_changes.section_config' | translate"
      div.field
        label for="drill-select" → 'exercise.triad_changes.drill_label' | translate

        @if (drillsLoading()) {
          p-skeleton height="40px"
        } @else {
          p-select id="drill-select"
            [options]: availableDrills()
            [(ngModel)]: selectedDrillId
            optionLabel="name" optionValue="id"
            [filter]="true" filterBy="name"
            [placeholder]: 'exercise.triad_changes.drill_placeholder' | translate
            [showClear]="true"
            styleClass="w-full"
            (onChange): isTouched.set(true)
        }

        div.drill-actions
          p-button [text]="true" size="small" icon="pi pi-plus"
            [label]: 'exercise.triad_changes.new_drill' | translate
            (onClick): goToNewDrill()
          @if (selectedDrillId) {
            p-button [text]="true" size="small" icon="pi pi-external-link"
              [label]: 'exercise.triad_changes.edit_drill' | translate
              (onClick): goToEditDrill()
          }

        @if (selectedDrill(); as drill) {
          div.drill-summary
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_changes.scale' | translate
              span.drill-summary__value {{ scaleNameById().get(drill.scaleId) ?? drill.scaleId }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_changes.degrees' | translate
              span.drill-summary__value {{ drill.selectedDegrees.length }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_changes.string_sets' | translate
              span.drill-summary__value {{ stringSetLabels(drill) }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_changes.inversion_mode' | translate
              span.drill-summary__value {{ inversionModeLabel(drill) }}
            div.drill-summary__row
              span.drill-summary__label → 'exercise.triad_changes.advance_mode' | translate
              span.drill-summary__value {{ advanceModeLabel(drill) }}
        }

        @if (isTouched() && !selectedDrillId) {
          p-message severity="error" [text]: 'exercise.triad_changes.drill_required' | translate
        }
```

## Interactions

- **ngOnInit()**: `loadDrills()` (async, not awaited). If `exerciseInput`: `exercise.set(exerciseInput)`, `fillFromExercise(exerciseInput)`. Else: reads `:id` from route, `loadExercise(id)` if present.
- **loadDrills()**: `drillsLoading.set(true)`. `Promise.all([drillService.getAll(), scaleService.getAll()])` → `availableDrills.set(drills)`, `availableScales.set(scales)`. `drillsLoading.set(false)` in `finally`.
- **stringSetLabels(drill)**: `drill.stringSets.map(s => t.instant('library.triad_shape.string_set.' + s)).join(' · ')`.
- **inversionModeLabel(drill)**: `t.instant('library.triad_drill.inversion_mode.' + drill.inversionMode)` — plus, when `drill.inversionMode === 'fixed'`, appends `` ` (${t.instant('library.triad_shape.inversion.' + drill.inversion)})` `` (e.g. `"Inversión fija (Raíz)"`).
- **advanceModeLabel(drill)**: `drill.advanceMode === 'bpm'` → `` `${t.instant('library.triad_drill.field.advance_bpm')} — ${drill.beatsPerChord} ${t.instant('exercise.triad_changes.beats_per_chord_label')}` ``; else → `t.instant('library.triad_drill.field.advance_manual')`.
- **navigateBack()**: `router.navigate(['/exercises'])`.
- **goToNewDrill()**: `router.navigate(['/library/triad-drills/new'])`.
- **goToEditDrill()**: `router.navigate(['/library/triad-drills', selectedDrillId, 'edit'])`.
- **onSave()**: `isTouched.set(true)`; if `!canSave()` return. Builds `{ version: 1, triadDrillId: selectedDrillId! }`. Edit mode: `exerciseService.update(...)`. Create mode: `exerciseService.create(...)` → uploads staged files and buffered book refs. On success: `router.navigate(['/exercises'])`. On error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('exercise.save_error') })`.
- **fillFromExercise(ex)**: reads `ex.payload`; if `payload.triadDrillId` is a string, sets `selectedDrillId`.
- **loadExercise(id)**: `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)`, `fillFromExercise(ex)`. On error: `loadError.set(true)`. `loading.set(false)` in `finally`.

## Layout

The shell's content area (`contentWidth="fluid"`) provides the outer padding. Inside the type `p-card`: a single `.field` (label + select + actions + summary + error) — identical structure to `triad-shapes-exercise-form`/`fretboard-notes-exercise-form`.

## Responsive

No component-specific breakpoints beyond `.drill-actions` wrapping (`flex-wrap: wrap`).

## Loading state

Same shell-owned skeleton/error convention as `triad-shapes-exercise-form`. While `drillsLoading()` is true: `p-skeleton height="40px"` in place of the `p-select`.

## Empty states

- **No drills available**: the `p-select` stays empty with the placeholder. The "Nueva progresión de tríadas" button is always visible to create one from here.
- **No drill selected**: `.drill-summary` is not shown; if `isTouched()`, the error message appears.

## CSS classes (component-scoped)

Identical to `triad-shapes-exercise-form`'s own (`.field`, `.drill-summary`, `.drill-summary__row`, `.drill-summary__label`, `.drill-summary__value`, `.drill-actions`) — reused verbatim, see that spec for the full CSS block.

## i18n keys

| Key                                            | Spanish                                 |
| ---------------------------------------------- | --------------------------------------- |
| `exercise.triad_changes.new_title`             | Nuevo ejercicio — Progresión de tríadas |
| `exercise.triad_changes.section_config`        | Configuración del ejercicio             |
| `exercise.triad_changes.drill_label`           | Progresión de tríadas                   |
| `exercise.triad_changes.drill_placeholder`     | Selecciona una progresión de tríadas    |
| `exercise.triad_changes.new_drill`             | Nueva progresión de tríadas             |
| `exercise.triad_changes.edit_drill`            | Editar progresión                       |
| `exercise.triad_changes.scale`                 | Escala                                  |
| `exercise.triad_changes.degrees`               | Grados                                  |
| `exercise.triad_changes.string_sets`           | Juegos de cuerdas                       |
| `exercise.triad_changes.inversion_mode`        | Estrategia de inversión                 |
| `exercise.triad_changes.advance_mode`          | Modo de avance                          |
| `exercise.triad_changes.beats_per_chord_label` | tiempos/acorde                          |
| `exercise.triad_changes.drill_required`        | Selecciona una progresión de tríadas    |

Reused unchanged: `exercise.load_error`, `exercise.save_error`, `action.save`, `action.back`, all three `validation.exercise.*` base keys, `library.triad_drill.inversion_mode.*`, `library.triad_drill.field.advance_bpm`/`advance_manual`, `library.triad_shape.string_set.*`, `library.triad_shape.inversion.*`.

## Validation

Items for `<app-validation-summary>` (via the shell's `[validationItems]="pendingValidations()"`):

| Key                                       | fieldId            | Condition              |
| ----------------------------------------- | ------------------ | ---------------------- |
| `validation.exercise.name_required`       | `field-name`       | `name` empty           |
| `validation.exercise.difficulty_required` | `field-difficulty` | `difficulty` null      |
| `validation.exercise.categories_required` | `field-categories` | `categoryIds` empty    |
| `exercise.triad_changes.drill_required`   | `drill-select`     | `selectedDrillId` null |

## Overrides (ADR-0080)

`app-config-overrides` (see config-overrides.spec.md) with the type's tempo fields; drill types show it once a drill is selected.
