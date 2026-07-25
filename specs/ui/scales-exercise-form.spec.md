# ScalesExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-scales-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/scales-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/scales`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'scales'`)

## Purpose

Full-page form for creating and editing an Exercise of type `scales`. Base fields first (via `ExerciseFormBaseFieldsComponent`), then a single type-specific `p-card`: pick a Scale from the library (no inline creation — link to `/library/scales/new`), optionally a specific fingering, the default display mode, and the practice direction.

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)
scalesLoading = signal(true)
availableScales = signal<Scale[]>([])

selectedScaleId: string | null = null   // plain field, not a signal — bound via [(ngModel)]
selectedFingerId: string | null = null
displayMode: ScaleDisplayMode = 'note'
direction: ScaleDirection = 'both'

selectedScale = computed<Scale | null>(
  () => availableScales().find((s) => s.id === selectedScaleId) ?? null,
)

fingeringOptions = computed(() => {
  const s = selectedScale()
  if (!s) return []
  return [
    { label: 'Todas las posiciones', value: null as string | null },
    ...s.fingerings.map((f) => ({ label: f.label, value: f.id as string | null })),
  ]
})

displayModeOptions: Array<{ value: ScaleDisplayMode; label: string }>  // module-level constant, see Constants
directionOptions: Array<{ value: ScaleDirection; label: string }>     // module-level constant, see Constants

form = new FormGroup({ ...createBaseExerciseFormControls() })  // no scales-specific FormControls — scale/fingering/displayMode/direction are plain fields, not reactive-form controls

canSave = computed(() => {
  if (form.invalid) return false
  if (!selectedScaleId) return false
  return true
})

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = form.getRawValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim()) items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (v.difficulty == null) items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length) items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (!selectedScaleId) items.push({ key: 'exercise.scales.scale_required', fieldId: 'scale-select' })
  return items
})

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
scaleService = inject(ScaleService)
messageService = inject(MessageService)
t = inject(TranslateService)
```

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent` — do not inject `CategoryService` here.

**No variations section** — unlike `free`/`strumming`/`chord-changes`/`chord-progression`, this type has no Section for Variaciones at all, even in edit mode.

## Constants

```ts
const DISPLAY_MODE_OPTIONS: Array<{ value: ScaleDisplayMode; label: string }> = [
  { value: 'empty', label: 'Solo posición' },
  { value: 'note', label: 'Nota' },
  { value: 'interval', label: 'Intervalo' },
  { value: 'finger', label: 'Dedo' },
]

const DIRECTION_OPTIONS: Array<{ value: ScaleDirection; label: string }> = [
  { value: 'ascending', label: 'Ascendente' },
  { value: 'descending', label: 'Descendente' },
  { value: 'both', label: 'Ambas' },
]
```

These labels are literal Spanish strings fixed in the component — not i18n keys. Fidelity to current code: do not invent translate-pipe usage for them.

## Template

### Page shell

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. `contentWidth="fluid"` (needed for `ExerciseFormBaseFieldsComponent`'s Quill toolbar — ADR-0055).

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.scales.new_title"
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

    p-card [header]="'exercise.scales.section_config' | translate"
      div.field
        label for="scale-select" → 'exercise.scales.scale_label' | translate

        @if (scalesLoading())
          p-skeleton height="40px"
        @else
          p-select id="scale-select"
            [options]: availableScales()
            [(ngModel)]: selectedScaleId
            optionLabel="name" optionValue="id"
            [filter]="true" filterBy="name"
            [placeholder]: 'exercise.scales.scale_placeholder' | translate
            [showClear]="true"
            styleClass="w-full"
            (onChange): onScaleChange(); isTouched.set(true)

        a.create-link href="/library/scales/new" target="_blank"
          {{ 'exercise.scales.create_scale' | translate }} →

        @if (selectedScale())
          div.scale-summary
            div.scale-summary__name {{ selectedScale()!.name }}
            div.scale-summary__meta
              {{ selectedScale()!.fingerings.length }} {{ 'library.scale.fingerings_count' | translate }}

        @if (isTouched() && !selectedScaleId)
          p-message severity="error" [text]: 'exercise.scales.scale_required' | translate

      @if (selectedScale())
        div.field
          label → 'exercise.scales.fingering_label' | translate
          p-select
            [options]: fingeringOptions()
            [(ngModel)]: selectedFingerId
            optionLabel="label" optionValue="value"
            styleClass="w-full"
            (onChange): isTouched.set(true)

        div.field
          label → 'exercise.scales.display_mode' | translate
          div.segmented
            @for (opt of displayModeOptions; track opt.value)
              button.seg-btn [class.active]="displayMode === opt.value"
                (click): displayMode = opt.value; isTouched.set(true)
                {{ opt.label }}

        div.field
          label → 'exercise.scales.direction' | translate
          div.segmented
            @for (opt of directionOptions; track opt.value)
              button.seg-btn [class.active]="direction === opt.value"
                (click): direction = opt.value; isTouched.set(true)
                {{ opt.label }}
```

Note: the display-mode and direction pickers are hand-rolled `<button class="seg-btn">` elements, not `p-selectbutton` — confirmed via code (no `SelectButton` import, and no `<p-selectbutton>` in the template). There is no `Button` (PrimeNG) import either — the create-link is a plain `<a>`, not a `p-button`.

## Interactions

- **ngOnInit()**: `loadScales()` (async, not awaited). If `exerciseInput`: `exercise.set(exerciseInput)`, `fillFromExercise(exerciseInput)`. Else: reads `:id` from route, `loadExercise(id)` if present.

- **onScaleChange()**: `selectedFingerId = null` — resets the fingering pick whenever the scale changes.

- **navigateBack()**: `router.navigate(['/exercises'])`.

- **onSave()**: `isTouched.set(true)`; if `!canSave()` return. Builds:

  ```ts
  const payload = {
    version: 1,
    scaleId: selectedScaleId!,
    scaleFingerId: selectedFingerId,
    displayMode,
    direction,
  }
  ```

  Edit mode: `exerciseService.update(exercise()!.id, { ...base, type: 'scales', payload })`. Create mode: `exerciseService.create(...)` → uploads `baseFields.getStagedFiles()` and `baseFields.getBufferedBookRefs()`. On success: `router.navigate(['/exercises'])`. On error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('exercise.save_error') })`.

- **fillFromExercise(ex)**: reads `ex.payload`; sets `selectedScaleId`, `selectedFingerId`, `displayMode`, `direction` from it (each guarded by a type check, defaults left untouched if the field is missing).

- **loadScales()**: `scalesLoading.set(true)` → `scaleService.getAll()` → `availableScales.set(...)`. `scalesLoading.set(false)` in `finally`.

- **loadExercise(id)**: `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)`, `fillFromExercise(ex)`. On error: `loadError.set(true)`. `loading.set(false)` in `finally`.

## Layout

The shell's content area (`contentWidth="fluid"`) provides the outer padding. Inside the type `p-card`, fields stack with `gap: 16px` implicitly via `margin-top: 16px` between blocks (no flex/grid wrapper — see CSS).

## Responsive

No component-specific breakpoints — layout is a simple vertical stack of fields inside the `p-card`; the shell's own responsive behavior applies (see `specs/ui/_template-page-form.spec.md`).

## Loading state

Mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado y sustituye el botón Guardar por un skeleton propio. Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'exercise.load_error'`. Ninguno de los dos lo implementa este componente — viven dentro del shell.

Mientras `scalesLoading()` es true: `p-skeleton height="40px"` en lugar del `p-select` de escala.

## Empty states

- **Escala sin digitaciones**: el selector de digitación no aparece en absoluto (`selectedScale()!.fingerings.length > 0` gates it) — no hay mensaje "sin digitaciones" explícito para este tipo (a diferencia de `sight-reading`).
- **Sin escala seleccionada**: no se muestran ni el selector de digitación ni los pickers de modo/dirección — solo el `p-select` de escala, el enlace "crear escala" y (si `isTouched()`) el mensaje de error.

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
.scale-summary {
  margin-top: 8px;
  padding: 10px 14px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-ground);
  font-size: 0.875rem;
}
.scale-summary__name {
  font-weight: 600;
  margin-bottom: 4px;
}
.scale-summary__meta {
  color: var(--text-color-secondary);
  font-size: 0.8rem;
}
.create-link {
  font-size: 0.82rem;
  color: var(--primary-color);
  text-decoration: none;
}
.create-link:hover {
  text-decoration: underline;
}
.segmented {
  display: flex;
  gap: 0;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  overflow: hidden;
}
.seg-btn {
  flex: 1;
  padding: 6px 12px;
  font-size: 0.82rem;
  cursor: pointer;
  background: transparent;
  border: none;
  border-right: 1px solid var(--surface-border);
  color: var(--text-color-secondary);
  transition: all 0.15s;
}
.seg-btn:last-child {
  border-right: none;
}
.seg-btn.active {
  background: var(--primary-color);
  color: #0f172a;
  font-weight: 600;
}
```

## i18n keys

| Key                                 | Spanish                       |
| ----------------------------------- | ----------------------------- |
| `exercise.scales.new_title`         | Nuevo ejercicio — Escalas     |
| `exercise.scales.section_config`    | Configuración de la escala    |
| `exercise.scales.scale_label`       | Escala                        |
| `exercise.scales.scale_placeholder` | Selecciona una escala         |
| `exercise.scales.create_scale`      | Crear una escala nueva        |
| `exercise.scales.scale_required`    | Selecciona una escala         |
| `exercise.scales.fingering_label`   | Digitación                    |
| `library.scale.fingerings_count`    | digitaciones                  |
| `exercise.load_error`               | Error al cargar el ejercicio  |
| `exercise.save_error`               | Error al guardar el ejercicio |
| `action.save`                       | Guardar                       |
| `action.back`                       | Volver                        |

Note: `exercise.scales.display_mode`/`exercise.scales.direction` labels are the _field_ labels (translated); the _option_ labels inside `displayModeOptions`/`directionOptions` (Vacío/Nota/Intervalo/Dedo, Ascendente/Descendente/Ambas) are hardcoded literals, not i18n keys (see Constants).

## Validation

Items for `<app-validation-summary>` (via the shell's `[validationItems]="pendingValidations()"`):

| Key                                       | fieldId            | Condición              |
| ----------------------------------------- | ------------------ | ---------------------- |
| `validation.exercise.name_required`       | `field-name`       | `name` vacío           |
| `validation.exercise.difficulty_required` | `field-difficulty` | `difficulty` nulo      |
| `validation.exercise.categories_required` | `field-categories` | `categoryIds` vacío    |
| `exercise.scales.scale_required`          | `scale-select`     | `selectedScaleId` nulo |

El botón Guardar del shell está deshabilitado mientras `!canSave()` (form inválido o sin escala seleccionada).
