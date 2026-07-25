# SightReadingExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-sight-reading-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/sight-reading-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/sight_reading`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'sight_reading'`)

## Purpose

Full-page form for creating and editing an Exercise of type `sight_reading`. Base fields first (via `ExerciseFormBaseFieldsComponent`), then a single type-specific `p-card` covering scale/fingering selection, rhythmic configuration, note ranges, and the preparation-screen toggle.

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)

allScales = signal<Scale[]>([])
scalesLoading = signal(true)
selectedScale = signal<Scale | null>(null)
noteRanges = signal<NoteRangeDraft[]>([{ id: crypto.randomUUID(), name: '', from: 'E4', to: 'F5' }])

form = new FormGroup({
  ...createBaseExerciseFormControls(),
  scaleId: new FormControl<string | null>(null, { validators: [Validators.required] }),
  scaleFingerId: new FormControl<string | null>(null, { validators: [Validators.required] }),
  timeSignature: new FormControl<SightReadingTimeSignature>('4/4', { nonNullable: true }),
  barCount: new FormControl(8, { nonNullable: true, validators: [Validators.min(1)] }),
  figureHalf: new FormControl(false, { nonNullable: true }),
  figureQuarter: new FormControl(true, { nonNullable: true }),
  figureEighth: new FormControl(true, { nonNullable: true }),
  figureSixteenth: new FormControl(false, { nonNullable: true }),
  includeRests: new FormControl(false, { nonNullable: true }),
  melodicContour: new FormControl<MelodicContour>('mixed', { nonNullable: true }),
  showPreparationScreen: new FormControl(true, { nonNullable: true }),
})
private readonly formValue = toSignal(form.valueChanges, { initialValue: form.getRawValue() })

noFigureSelected = computed(() => { const v = formValue(); return !v.figureHalf && !v.figureQuarter && !v.figureEighth && !v.figureSixteenth })

canSave = computed(() => {
  formValue()
  return form.valid
    && !!form.controls.scaleId.value
    && !!form.controls.scaleFingerId.value
    && !noFigureSelected()
    && noteRanges().length >= 1
    && noteRanges().every((r) => rangeIsValid(r))
})

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = formValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim()) items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (v.difficulty == null) items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length) items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (!form.controls.scaleId.value) items.push({ key: 'validation.sight_reading.scale_required', fieldId: 'field-sr-scale' })
  else if (!form.controls.scaleFingerId.value) items.push({ key: 'validation.sight_reading.fingering_required', fieldId: 'field-sr-fingering' })
  if (noFigureSelected()) items.push({ key: 'validation.sight_reading.figures_required', fieldId: '' })
  if (!noteRanges().every((r) => rangeIsValid(r))) items.push({ key: 'validation.sight_reading.range_invalid', fieldId: '' })
  return items
})

firstValidationKey = computed(() => pendingValidations()[0]?.key ?? '')

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
scaleService = inject(ScaleService)
messageService = inject(MessageService)
t = inject(TranslateService)
```

```ts
interface NoteRangeDraft {
  id: string
  name: string
  from: string
  to: string
}
```

`writtenNoteOptions`, `timeSignatureOptions`, `melodicContourOptions` — same module-level constant / class-field option arrays as before (unchanged, see Constants below).

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent` — do not inject `CategoryService` here.

## Constants

```ts
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const OCTAVES = [3, 4, 5, 6]
const WRITTEN_NOTE_OPTIONS = OCTAVES.flatMap((oct) =>
  NOTES.map((n) => ({ value: `${n}${oct}`, label: `${n}${oct}` })),
)
// 48 options: C3 … B6

timeSignatureOptions = [
  { value: '4/4' as const, label: '4/4' },
  { value: '3/4' as const, label: '3/4' },
  { value: '2/4' as const, label: '2/4' },
]
melodicContourOptions = [
  { value: 'stepwise' as const, label: t.instant('exercise.sight_reading.contour.stepwise') },
  { value: 'mixed' as const, label: t.instant('exercise.sight_reading.contour.mixed') },
  { value: 'random' as const, label: t.instant('exercise.sight_reading.contour.random') },
]
```

## Template

### Page shell

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. `contentWidth="fluid"` (needed for `ExerciseFormBaseFieldsComponent`'s Quill toolbar — ADR-0055).

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.sight_reading.new_title"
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
    app-exercise-form-base-fields #baseFields
      [form]: form
      [exerciseId]: exercise()?.id ?? null
      [exerciseToFill]: exercise()
      (touched): isTouched.set(true)

    p-card [header]="'exercise.section.sight_reading' | translate"
      div.sight-reading-form [formGroup]="form"
        // Sections 1-4, see below (unchanged content — only the wrapper changed)
```

### Sección 1: Escala

```
div.form-section
  h3.section-title  → 'exercise.sight_reading.section.scale' | translate

  div.field
    label.field-label for="field-sr-scale"
      → 'exercise.sight_reading.field.scale' | translate
    div.picker-row
      @if (scalesLoading())
        p-skeleton height="40px" styleClass="scale-select"
      @else
        p-select id="field-sr-scale"
          [options]: allScales()
          [formControl]: form.controls.scaleId
          optionLabel="name" optionValue="id"
          [placeholder]: 'exercise.sight_reading.scale_placeholder' | translate
          [filter]="true" filterBy="name"
          styleClass="scale-select"
          (onChange): onScaleSelected($event)
      p-button [text] severity="secondary" icon="pi pi-external-link"
        [pTooltip]: 'exercise.sight_reading.go_to_library' | translate
        tooltipPosition="top"
        (onClick): router.navigate(['/library/scales'])

  @if (!form.controls.scaleId.value)
    p-message severity="info" [text]: 'exercise.sight_reading.no_scale_selected' | translate

  @if (selectedScale(); as scale)
    @if (scale.fingerings.length > 0)
      div.field
        label.field-label for="field-sr-fingering"
          → 'exercise.sight_reading.field.fingering' | translate
        p-select id="field-sr-fingering"
          [options]: scale.fingerings
          [formControl]: form.controls.scaleFingerId
          optionLabel="label" optionValue="id"
          [placeholder]: 'exercise.sight_reading.fingering_placeholder' | translate
          (onChange): isTouched.set(true)
        p-message severity="warn" [text]: 'exercise.sight_reading.fingering_required_note' | translate
    @else
      p-message severity="warn" [text]: 'exercise.sight_reading.no_fingerings' | translate
```

### Sección 2: Configuración rítmica

```
div.form-section
  h3.section-title  → 'exercise.sight_reading.section.rhythm' | translate

  div.field
    label.field-label → 'exercise.sight_reading.field.time_signature' | translate
    p-selectbutton [options]: timeSignatureOptions [formControl]: form.controls.timeSignature
      optionLabel="label" optionValue="value" [allowEmpty]="false"

  div.field
    label.field-label for="field-sr-barcount" → 'exercise.sight_reading.field.bar_count' | translate
    p-inputnumber inputId="field-sr-barcount" [formControl]: form.controls.barCount
      [min]="1" [max]="64" [inputStyle]="{ width: '80px' }"

  div.field
    label.field-label → 'exercise.sight_reading.field.note_figures' | translate
    div.figures-row
      div.figure-check (× 4, one per figureHalf/figureQuarter/figureEighth/figureSixteenth)
        p-checkbox [inputId] [formControl] [binary]="true"
        label → 'exercise.sight_reading.figure.<half|quarter|eighth|sixteenth>' | translate
    @if (noFigureSelected())
      p-message severity="error" styleClass="mt-1" [text]: 'exercise.sight_reading.figures_required' | translate

  div.field.field--inline
    p-toggleswitch inputId="sr-rests" [formControl]: form.controls.includeRests
    label for="sr-rests" → 'exercise.sight_reading.field.include_rests' | translate

  div.field
    label.field-label → 'exercise.sight_reading.field.melodic_contour' | translate
    p-selectbutton [options]: melodicContourOptions [formControl]: form.controls.melodicContour
      optionLabel="label" optionValue="value" [allowEmpty]="false"
```

### Sección 3: Rangos de notas

```
div.form-section
  h3.section-title  → 'exercise.sight_reading.section.note_ranges' | translate
  p.section-hint  → 'exercise.sight_reading.note_ranges_hint' | translate

  @for (range of noteRanges(); track range.id; let i = $index)
    div.range-card
      div.range-card__header
        span.range-card__index {{ i + 1 }}
        @if (i === 0 && noteRanges().length > 1)
          p-tag severity="secondary" [value]: 'exercise.sight_reading.range.default_badge' | translate
        div.range-card__actions
          p-button icon="pi pi-arrow-up" [text] size="small" severity="secondary" [disabled]="i === 0" (onClick)="moveRange(i, -1)"
          p-button icon="pi pi-arrow-down" [text] size="small" severity="secondary" [disabled]="i === noteRanges().length - 1" (onClick)="moveRange(i, 1)"
          p-button icon="pi pi-times" [text] size="small" severity="danger" [disabled]="noteRanges().length === 1" (onClick)="removeRange(i)"

      div.field
        label.field-label [for]="'range-name-' + i" → 'exercise.sight_reading.range.name' | translate  (+ optional badge)
        input pInputText [id]="'range-name-' + i" [(ngModel)]="range.name" [ngModelOptions]="{standalone:true}"
          [placeholder]: rangeDisplayName(range)  (onngModelChange)="onRangeChanged()"

      div.range-from-to
        div.field.field--compact
          label.field-label [for]="'range-from-' + i" → 'exercise.sight_reading.range.from' | translate
          p-select [id]="'range-from-' + i" [options]="writtenNoteOptions" [(ngModel)]="range.from" [ngModelOptions]="{standalone:true}"
            optionLabel="label" optionValue="value" (onChange)="onRangeChanged()"
        span.range-separator →
        div.field.field--compact  (same for range.to)

      @if (!rangeIsValid(range))
        p-message severity="error" [text]: 'exercise.sight_reading.range.invalid' | translate

  div.add-range-row
    p-button type="button" severity="secondary" [outlined]="true" size="small" icon="pi pi-plus"
      [label]: 'exercise.sight_reading.add_range' | translate (onClick)="addRange()"
```

### Sección 4: Pantalla de preparación

```
div.form-section
  h3.section-title → 'exercise.sight_reading.section.execution' | translate
  div.field.field--inline
    p-toggleswitch inputId="sr-prep-screen" [formControl]: form.controls.showPreparationScreen
    label for="sr-prep-screen" → 'exercise.sight_reading.field.show_preparation_screen' | translate
  p.field-hint
    → (form.controls.showPreparationScreen.value ? 'exercise.sight_reading.prep_screen_hint.on' : 'exercise.sight_reading.prep_screen_hint.off') | translate
```

## Interactions

- **ngOnInit()**: `loadScales()`. If `exerciseInput`: `exercise.set(exerciseInput)`, `fillFromExercise(exerciseInput)`. Else: reads `:id` from route, `loadExercise(id)` if present.

- **onScaleSelected(event)**: `form.controls.scaleFingerId.setValue(null)`, `loadScaleWithFingerings(event.value)`, `isTouched.set(true)`.

- **addRange()**: appends `{ id: crypto.randomUUID(), name: '', from: 'E4', to: 'F5' }` to `noteRanges`. `isTouched.set(true)`.

- **removeRange(index)**: no-op if `noteRanges().length <= 1`. Else filters it out. `isTouched.set(true)`.

- **moveRange(index, delta)**: swaps `noteRanges()[index]` with `noteRanges()[index + delta]`, no-op if out of bounds. `isTouched.set(true)`.

- **onRangeChanged()**: `noteRanges.update((rs) => [...rs])` (forces recompute since the drafts are mutated in place via `ngModel`). `isTouched.set(true)`.

- **rangeDisplayName(range)**: `range.name?.trim() ? range.name : \`${range.from}–${range.to}\``.

- **rangeIsValid(range)**: `writtenNoteIndex(range.from) < writtenNoteIndex(range.to)` — `writtenNoteIndex` looks up the ordinal position in `WRITTEN_NOTE_OPTIONS`.

- **navigateBack()**: `router.navigate(['/exercises'])`.

- **onSave()**: `isTouched.set(true)`; if `!canSave()` return. Builds:

  ```ts
  const payload = {
    version: 1 as const,
    scaleId: raw.scaleId!,
    scaleFingerId: raw.scaleFingerId!,
    timeSignature: raw.timeSignature,
    barCount: raw.barCount,
    noteFigures: {
      half: raw.figureHalf,
      quarter: raw.figureQuarter,
      eighth: raw.figureEighth,
      sixteenth: raw.figureSixteenth,
    },
    includeRests: raw.includeRests,
    melodicContour: raw.melodicContour,
    noteRanges: noteRanges().map(({ name, from, to }) => ({
      ...(name.trim() ? { name } : {}),
      from,
      to,
    })),
    showPreparationScreen: raw.showPreparationScreen,
  }
  ```

  Edit mode: `exerciseService.update(exercise()!.id, { ...base, type: 'sight_reading', payload })`. Create mode: `exerciseService.create(...)` → uploads `baseFields.getStagedFiles()` and `baseFields.getBufferedBookRefs()`. On success: `router.navigate(['/exercises'])`. On error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('exercise.save_error') })`.

- **fillFromExercise(ex)**: `form.patchValue(...)` from `ex.payload`, rebuilds `noteRanges` (with fresh `crypto.randomUUID()` ids) if the payload has any, and calls `loadScaleWithFingerings(payload.scaleId)` if present.

- **loadScales()**: `scalesLoading.set(true)` → `scaleService.getAll()` → `allScales.set(...)`. On error: toast with `exercise.sight_reading.scales_load_error`. `scalesLoading.set(false)` in `finally`.

- **loadScaleWithFingerings(id)**: `scaleService.getById(id)` → `selectedScale.set(result)`; on error `selectedScale.set(null)`.

- **loadExercise(id)**: `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)`, `fillFromExercise(ex)`. On error: `loadError.set(true)`. `loading.set(false)` in `finally`.

## Layout

### Page structure

The shell's content area (`contentWidth="fluid"`) provides the outer padding and stacks the base fields + the single Sight Reading `p-card` with `gap: 24px`.

### Sección tipo (p-card)

Unlike `fretboard-sweep-exercise-form`/`degree-changes-exercise-form`'s `p-card` (a single simple field group), this one wraps `.sight-reading-form` — four `.form-section` blocks separated by `border-top`, each with its own `h3.section-title`. The first section has no `border-top` (`.form-section:first-of-type`).

`.range-from-to`: fila de dos selects + separador, `display: flex; align-items: flex-end; gap: 8px`.

## Responsive

| Elemento                                  | Móvil (< 480px)                       | Escritorio (≥ 480px) |
| ----------------------------------------- | ------------------------------------- | -------------------- |
| Shell content                             | `padding: 0 0 32px`                   | `padding: 24px`      |
| `p-selectbutton` (timeSignature, contour) | fila única, caben las 3 opciones      | fila única           |
| `.figures-row`                            | 2×2 grid                              | fila de 4            |
| `.range-from-to`                          | apila verticalmente (from / → / to)   | fila horizontal      |
| `.range-card__header`                     | flex-wrap, acciones debajo del índice | todo en una fila     |

## Loading state

Mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado y sustituye el botón Guardar por un skeleton propio. Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'exercise.load_error'`. Ninguno de los dos lo implementa este componente — viven dentro del shell.

Mientras `scalesLoading()` es true: tres `p-skeleton` de 44px de alto ocupan el espacio de los selectores dentro de la sección Escala. Si falla la carga de escalas: `p-toast severity="error"` con key `exercise.sight_reading.scales_load_error`.

## Empty states

- **Sin escala seleccionada**: `p-message severity="info"` con `'exercise.sight_reading.no_scale_selected'`.
- **Escala sin digitaciones**: `p-message severity="warn"` con `'exercise.sight_reading.no_fingerings'` (incluye enlace a la biblioteca: `router.navigate(['/library/scales'])`).
- **Sin rangos**: no es posible — siempre hay mínimo 1 rango (el botón de eliminar está deshabilitado cuando hay 1).

## CSS classes (component-scoped)

No `.sticky-header`/`.page-content` CSS in this component — that layout lives entirely in `app-form-page-shell`. Remaining component-scoped classes (unchanged from the pre-shell version):

```css
.sight-reading-form {
  display: flex;
  flex-direction: column;
}

.form-section {
  padding-top: 20px;
  margin-top: 20px;
  border-top: 1px solid var(--surface-border);
}

.form-section:first-of-type {
  padding-top: 0;
  margin-top: 0;
  border-top: none;
}

.section-title {
  font-size: var(--text-base);
  font-weight: 700;
  color: var(--text-color);
  margin: 0 0 16px 0;
}

.section-hint {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: -8px 0 16px 0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}

.field:last-child {
  margin-bottom: 0;
}

.field--inline {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.field--compact {
  margin-bottom: 0;
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.field-hint {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 4px 0 0 0;
}

.optional {
  font-weight: 400;
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-transform: none;
  letter-spacing: 0;
  margin-left: 4px;
}

.picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.scale-select {
  flex: 1;
}

.figures-row {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.figure-check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-sm);
  color: var(--text-color);
}

.range-card {
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  padding: 14px 16px;
  margin-bottom: 12px;
}

.range-card__header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.range-card__index {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--surface-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--text-color-secondary);
  flex-shrink: 0;
}

.range-card__actions {
  margin-left: auto;
  display: flex;
  gap: 2px;
}

.range-from-to {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.range-from-to .field--compact {
  flex: 1;
  min-width: 100px;
}

.range-separator {
  font-size: var(--text-base);
  color: var(--text-color-secondary);
  padding-bottom: 6px;
  flex-shrink: 0;
}

.add-range-row {
  margin-top: 4px;
}

@media (max-width: 479px) {
  .figures-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .range-from-to {
    flex-direction: column;
    align-items: stretch;
  }
  .range-separator {
    display: none;
  }
}
```

## i18n keys

| Key                                                    | Spanish                                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `exercise.sight_reading.new_title`                     | Nuevo ejercicio — Lectura a primera vista                                                              |
| `exercise.section.sight_reading`                       | Lectura a primera vista                                                                                |
| `exercise.sight_reading.section.scale`                 | Escala y posición                                                                                      |
| `exercise.sight_reading.field.scale`                   | Escala                                                                                                 |
| `exercise.sight_reading.scale_placeholder`             | Selecciona una escala                                                                                  |
| `exercise.sight_reading.go_to_library`                 | Ir a la biblioteca de escalas                                                                          |
| `exercise.sight_reading.no_scale_selected`             | Selecciona una escala para continuar                                                                   |
| `exercise.sight_reading.field.fingering`               | Digitación (posición en el mástil)                                                                     |
| `exercise.sight_reading.fingering_placeholder`         | Selecciona una digitación                                                                              |
| `exercise.sight_reading.fingering_required_note`       | La digitación es obligatoria — define las notas disponibles                                            |
| `exercise.sight_reading.no_fingerings`                 | Esta escala no tiene digitaciones. Añádelas en la biblioteca de escalas.                               |
| `exercise.sight_reading.scales_load_error`             | Error al cargar las escalas                                                                            |
| `exercise.sight_reading.section.rhythm`                | Configuración rítmica                                                                                  |
| `exercise.sight_reading.field.time_signature`          | Tipo de compás                                                                                         |
| `exercise.sight_reading.field.bar_count`               | Número de compases                                                                                     |
| `exercise.sight_reading.field.note_figures`            | Figuras rítmicas                                                                                       |
| `exercise.sight_reading.figure.half`                   | Blanca                                                                                                 |
| `exercise.sight_reading.figure.quarter`                | Negra                                                                                                  |
| `exercise.sight_reading.figure.eighth`                 | Corchea                                                                                                |
| `exercise.sight_reading.figure.sixteenth`              | Semicorchea                                                                                            |
| `exercise.sight_reading.figures_required`              | Selecciona al menos una figura rítmica                                                                 |
| `exercise.sight_reading.field.include_rests`           | Incluir silencios                                                                                      |
| `exercise.sight_reading.field.melodic_contour`         | Contorno melódico                                                                                      |
| `exercise.sight_reading.contour.stepwise`              | Grados conjuntos                                                                                       |
| `exercise.sight_reading.contour.mixed`                 | Mixto                                                                                                  |
| `exercise.sight_reading.contour.random`                | Aleatorio                                                                                              |
| `exercise.sight_reading.section.note_ranges`           | Rangos de notas                                                                                        |
| `exercise.sight_reading.note_ranges_hint`              | Define uno o varios rangos. El primero se usa por defecto al iniciar sin pantalla de preparación.      |
| `exercise.sight_reading.range.default_badge`           | Por defecto                                                                                            |
| `exercise.sight_reading.range.name`                    | Nombre del rango                                                                                       |
| `exercise.sight_reading.range.from`                    | Nota inicial                                                                                           |
| `exercise.sight_reading.range.to`                      | Nota final                                                                                             |
| `exercise.sight_reading.range.invalid`                 | La nota final debe ser mayor que la inicial                                                            |
| `exercise.sight_reading.add_range`                     | Añadir rango                                                                                           |
| `exercise.sight_reading.section.execution`             | Ejecución                                                                                              |
| `exercise.sight_reading.field.show_preparation_screen` | Mostrar pantalla de preparación                                                                        |
| `exercise.sight_reading.prep_screen_hint.on`           | Antes de cada ejecución aparecerá una pantalla para elegir el rango activo y revisar la configuración. |
| `exercise.sight_reading.prep_screen_hint.off`          | El ejercicio arranca directamente con el primer rango y sin preguntas. Ideal para usuarios avanzados.  |
| `exercise.load_error`                                  | Error al cargar el ejercicio                                                                           |
| `exercise.save_error`                                  | Error al guardar el ejercicio                                                                          |
| `action.save`                                          | Guardar                                                                                                |
| `action.back`                                          | Volver                                                                                                 |
| `action.move_up`                                       | Subir                                                                                                  |
| `action.move_down`                                     | Bajar                                                                                                  |
| `action.remove`                                        | Eliminar                                                                                               |

## Validation

Items for `<app-validation-summary>` (via the shell's `[validationItems]="pendingValidations()"`, visible when `isTouched() && !canSave()`):

| Key                                           | fieldId              | Condición                                   |
| --------------------------------------------- | -------------------- | ------------------------------------------- |
| `validation.exercise.name_required`           | `field-name`         | `form.controls.name` vacío                  |
| `validation.exercise.difficulty_required`     | `field-difficulty`   | `form.controls.difficulty` nulo             |
| `validation.exercise.categories_required`     | `field-categories`   | `form.controls.categoryIds` vacío           |
| `validation.sight_reading.scale_required`     | `field-sr-scale`     | `form.controls.scaleId` nulo                |
| `validation.sight_reading.fingering_required` | `field-sr-fingering` | `scaleId` no nulo pero `scaleFingerId` nulo |
| `validation.sight_reading.figures_required`   | —                    | `noFigureSelected()`                        |
| `validation.sight_reading.range_invalid`      | —                    | algún rango tiene `to ≤ from`               |
