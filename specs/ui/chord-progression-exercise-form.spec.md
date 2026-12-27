# ChordProgressionExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-chord-progression-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/chord-progression-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/chord_progression`
- **Route (edit)**: `/exercises/:id/edit` (when `exercise.type === 'chord_progression'`)

## Purpose

Full-page form for creating and editing an Exercise of type `chord_progression`: base fields, a degree-based progression definition (mode + Roman-numeral degree list, resolved to real chords via a preview key), a strumming-pattern picker (with inline creation), and variations (edit mode).

Unlike `chord_changes` (which stores an explicit chord list/sequence), this type stores the progression _structurally_ — `mode` + `degrees` (Roman numerals with quality) — and resolves it to concrete chords at variation/execution time given a `key`.

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)
variations = signal<Variation[]>([])
showVariationForm = signal(false)
variationToEdit = signal<Variation | null>(null)
selectedPattern = signal<StrummingPattern | null>(null)
patternSearchResults = signal<StrummingPattern[]>([])
creatingPattern = signal(false)
addingDegree = signal(false)
degrees = signal<DegreeEntry[]>([])       // { degree: number; quality: string }[]
previewKey = signal<string | null>(null)  // key picked purely to preview resolved chord names, not persisted

newDegreeValue = 1          // plain field, bound to the "add degree" p-select
newDegreeQuality = 'minor'  // plain field, bound to the "add degree" p-select

get previewKeyModel(): string | null { return previewKey() }
set previewKeyModel(v) { previewKey.set(v) }   // getter/setter pair so [(ngModel)] can bind directly to the signal

form = new FormGroup({
  ...createBaseExerciseFormControls(),
  mode: new FormControl<string>('minor', { validators: [Validators.required], nonNullable: true }),
  strummingPatternRef: new FormControl<string | null>(null, { validators: [Validators.required] }),
  degreesValid: new FormControl<boolean>(false, { validators: [Validators.requiredTrue] }),  // synthetic control — no visible field, just carries "degrees().length > 0" into form.invalid
})

variationForm = new FormGroup({
  name: new FormControl<string>('', { validators: [Validators.required], nonNullable: true }),
  key: new FormControl<string | null>(null, { validators: [Validators.required] }),
  bpm: new FormControl<number | null>(null),
})

newPatternForm = new FormGroup({ ...createStrummingPatternFormControls() })

private readonly formValue = toSignal(form.valueChanges, { initialValue: form.getRawValue() })

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = formValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim()) items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (v.difficulty == null) items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length) items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (degrees().length === 0) items.push({ key: 'validation.chord_progression.degrees_required', fieldId: 'field-new-degree' })
  if (!v.strummingPatternRef) items.push({ key: 'validation.chord_progression.pattern_required', fieldId: 'field-pattern-picker' })
  return items
})

// Exposed to template
modeOptions = MODE_OPTIONS
degreeOptions = DEGREE_OPTIONS
qualityOptions = QUALITY_OPTIONS
availableKeys = AVAILABLE_KEYS
toRoman = toRoman
qualityLabel = qualityLabel

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
variationService = inject(VariationService)
strummingPatternService = inject(StrummingPatternService)
messageService = inject(MessageService)
confirmationService = inject(ConfirmationService)
t = inject(TranslateService)
```

All of `MODE_OPTIONS`/`DEGREE_OPTIONS`/`QUALITY_OPTIONS`/`AVAILABLE_KEYS`/`toRoman`/`qualityLabel`/`resolveProgression`/`DegreeEntry` come from `./degree-resolver.utils` — a shared module also used elsewhere; not redefined here.

`canSave` is not a separate computed — the shell's `[canSave]` binds directly to `!form.invalid && isTouched()` (unlike most other forms, which expose a dedicated `canSave()`).

## Template

### Page shell

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. `contentWidth="fluid"` (needed for `ExerciseFormBaseFieldsComponent`'s Quill toolbar — ADR-0055). `titleKey="exercise.type_chord_progression"` — this type has no dedicated `new_title`/`edit_title` pair; it reuses the generic type label (`titleText` still overrides it in edit mode with the exercise's real name).

```
p-toast
p-confirmdialog

app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.type_chord_progression"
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
    app-exercise-form-base-fields #baseFields
      [form]: form
      [exerciseId]: exercise()?.id ?? null
      [exerciseToFill]: exercise()
      (touched): isTouched.set(true)

    // Section 5, 6, 7 — see below
```

### Section 5 — Definición de la progresión

```
p-card [header]="'exercise.chord_progression.section_definition' | translate"

  div.field
    label → 'exercise.chord_progression.mode' | translate
    p-selectbutton [options]: modeOptions [formControl]: form.controls.mode
      optionLabel="label" optionValue="value" (onChange): isTouched.set(true)

  div.field
    label → 'exercise.chord_progression.degrees' | translate

    @if (degrees().length > 0)
      div.degree-list
        @for (entry of degrees(); track $index; let i = $index)
          div.degree-row
            span.degree-row__roman {{ toRoman(entry.degree) }}
            span.degree-row__quality {{ qualityLabel(entry.quality) }}
            span.degree-row__chord {{ previewKey() ? resolveDeg(previewKey()!, entry) : '—' }}
            p-button [text]="true" severity="danger" icon="pi pi-trash" size="small" (onClick)="removeDegree(i)"

    @if (!addingDegree())
      p-button [text]="true" icon="pi pi-plus" [label]: 'exercise.chord_progression.add_degree' | translate
        (onClick): addingDegree.set(true)
    @else
      div.add-degree-row
        p-select id="field-new-degree" [options]: degreeOptions [(ngModel)]: newDegreeValue optionLabel="label" optionValue="value"
        p-select id="field-new-quality" [options]: qualityOptions [(ngModel)]: newDegreeQuality optionLabel="label" optionValue="value"
        p-button icon="pi pi-check" [label]: 'action.add' | translate (onClick): confirmAddDegree()
        p-button [text]="true" severity="secondary" [label]: 'action.cancel' | translate (onClick): addingDegree.set(false)

    @if (degrees().length > 0)
      div (inline style)
        {{ 'exercise.chord_progression.preview_hint' | translate }}
        p-select [options]: availableKeys [(ngModel)]: previewKeyModel placeholder="—" [showClear]="true"
```

- `resolveDeg(key, entry)`: `resolveProgression(key, form.controls.mode.value, [entry])[0] ?? '—'` — resolves a single degree's chord name given the preview key, purely for display; `previewKey` is never persisted.

### Section 6 — Patrón de rasgueo

```
p-card [header]="'exercise.chord_progression.strumming_pattern' | translate"

  @if (!selectedPattern() && !creatingPattern())
    p-autocomplete id="field-pattern-picker"
      [suggestions]: patternSearchResults() field="name"
      (completeMethod): searchPatterns($event) (onSelect): onPatternSelected($event)
      [placeholder]: 'library.strumming_pattern.pick_placeholder' | translate
    p-button [text]="true" icon="pi pi-plus" [label]: 'library.strumming_pattern.create_inline' | translate
      (onClick): creatingPattern.set(true)

  @if (selectedPattern() && !creatingPattern())
    div.selected-pattern-summary
      span {{ selectedPattern()?.name }}
      span {{ selectedPattern()?.timeSignature }} · {{ selectedPattern()?.bars }} {{ 'exercise.strumming.bars' | translate }}
      p-button [text]="true" severity="secondary" [label]: 'action.change' | translate (onClick): clearSelectedPattern()

  @if (creatingPattern())
    div.inline-pattern-form
      app-strumming-pattern-form [form]: newPatternForm (touched): isTouched.set(true)
      div.inline-form-actions
        p-button [outlined]="true" severity="secondary" [label]: 'action.cancel' | translate (onClick): cancelNewPattern()
        p-button [label]: 'library.strumming_pattern.save_and_use' | translate [disabled]: newPatternForm.invalid (onClick): saveAndUsePattern()
```

`app-strumming-pattern-form` — see `specs/ui/strumming-pattern-form.spec.md` for the shared component's full spec (same one used inline from `strumming-exercise-form` and standalone at `/library/strumming-patterns/new`).

### Section 7 — Variaciones (edit mode only)

```
@if (isEditMode())
  p-card [header]="'exercise.section.variations' | translate"
    @if (variations().length === 0)
      p-message severity="info" [text]: 'exercise.variations.empty' | translate

    @for (v of variations(); track v.id)
      p-card.variation-card
        ng-template pTemplate="header"
          span {{ v.name }}
          p-tag [severity]: variationStateSeverity(v.state) [value]: 'variation.state.' + v.state | translate
        div
          @if (v.payload['key'])
            div {{ v.payload['key'] }} {{ form.controls.mode.value === 'major' ? '(mayor)' : '(menor)' }}
            div.resolved-chords {{ resolveVariationChords(v) }}
          @if (v.bpm)
            div BPM: {{ v.bpm }}
        ng-template pTemplate="footer"
          p-button [text]="true" icon="pi pi-pencil" [ariaLabel]: 'action.edit' | translate (onClick): editVariation(v)
          p-button [text]="true" severity="danger" icon="pi pi-archive" [ariaLabel]: 'action.archive' | translate (onClick): archiveVariation(v)

    @if (!showVariationForm())
      p-button [outlined]="true" icon="pi pi-plus" [label]: 'exercise.chord_progression.add_variation' | translate (onClick): showVariationForm.set(true)

    @if (showVariationForm())
      div.variation-form
        input pInputText id="field-var-name" [formControl]: variationForm.controls.name
        label for="field-var-name" → 'variation.field.name' | translate

        div.field
          label for="field-var-key" → 'exercise.chord_progression.variation_key' | translate
          p-select id="field-var-key" [options]: availableKeys [formControl]: variationForm.controls.key
            [placeholder]: 'exercise.chord_progression.variation_key' | translate styleClass="w-full"

        div.field
          label for="field-var-bpm" → 'variation.field.bpm' | translate
          p-inputnumber id="field-var-bpm" [formControl]: variationForm.controls.bpm [min]="20" [max]="300"
            [placeholder]: 'variation.field.bpm_placeholder' | translate

        div.form-actions
          p-button [outlined]="true" severity="secondary" [label]: 'action.cancel' | translate (onClick): cancelVariationForm()
          p-button [label]: 'action.save' | translate [disabled]: variationForm.invalid (onClick): saveVariation()
```

## Interactions

- **navigateBack()**: `router.navigate(['/exercises'])`.

- **confirmAddDegree()**: appends `{ degree: newDegreeValue, quality: newDegreeQuality }` to `degrees`, calls `syncDegreesValidity(updated)`, closes the add-row, marks touched.

- **removeDegree(index)**: filters `degrees` at `index`, `syncDegreesValidity(updated)`, marks touched.

- **syncDegreesValidity(degrees)**: `form.controls.degreesValid.setValue(degrees.length > 0)` + `markAsDirty()` — this is how the "at least one degree" rule participates in `form.invalid` without a visible form field.

- **resolveDeg(key, entry)** / **resolveVariationChords(v)**: pure display helpers via `resolveProgression()` — never mutate state.

- **searchPatterns(event)**: `strummingPatternService.getAll()` then filters client-side by `event.query` (case-insensitive substring on `name`) — not a server-side search.

- **onPatternSelected(event)**: `selectedPattern.set(event.value)`, `form.controls.strummingPatternRef.setValue(event.value.id)`, marks touched.

- **clearSelectedPattern()**: `selectedPattern.set(null)`, `strummingPatternRef.setValue(null)`.

- **cancelNewPattern()**: `creatingPattern.set(false)`, `newPatternForm.reset()`.

- **saveAndUsePattern()**: if `newPatternForm.invalid` return. `strummingPatternService.create(extractStrummingPatternPayload(newPatternForm))` → sets it as `selectedPattern`/`strummingPatternRef`, closes the inline form. On error: toast with `library.strumming_pattern.save_error`.

- **editVariation(v)** / **cancelVariationForm()** / **saveVariation()** / **archiveVariation(v)**: same shape as other exercise-form variation flows — `saveVariation()` builds `{ version: 1, key: val.key }` as the variation payload; `archiveVariation` goes through `p-confirmdialog` (`confirmationService.confirm`).

- **variationStateSeverity(state)**: `accepted` → `success`, `rejected` → `danger`, else → `secondary`.

- **onSave()**: guarded by `form.invalid || !isTouched()` (not a dedicated `canSave()` computed). Builds:

  ```ts
  const payload = {
    ...extractBaseExercisePayload(form),
    type: 'chord_progression' as const,
    payload: {
      version: 1 as const,
      mode: form.controls.mode.value,
      degrees: degrees(),
      strummingPatternRef: form.controls.strummingPatternRef.value!,
      generationMode: 'fixed',
      randomConstraints: null,
    },
  }
  ```

  Edit mode: `exerciseService.update(exercise()!.id, payload)`. Create mode: `exerciseService.create(payload)` → uploads staged files/book refs. On success: `router.navigate(['/exercises'])`. On error: toast with `exercise.save_error`.

- **fillTypeFields(ex)**: reads `ex.payload`; sets `mode`, `degrees` (+ `syncDegreesValidity`), and `strummingPatternRef` — the last also triggers `strummingPatternService.getById(...)` to repopulate `selectedPattern` (silently no-ops if the pattern was deleted).

- **loadExercise(id)**: `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)`, then `Promise.all([fillTypeFields(ex), loadVariations(id)])`. On error: `loadError.set(true)`. `loading.set(false)` in `finally`.

- **loadVariations(exerciseId)**: `variationService.getAll(exerciseId)` → `variations.set(...)`; silently keeps empty on error.

## Layout

The shell's content area (`contentWidth="fluid"`) provides the outer padding. Sections stack vertically (no explicit `gap` wrapper class — spacing comes from each `p-card`'s own margin/padding and inline `style="display:flex;flex-direction:column;gap:20px"`/`gap:16px` blocks inside each card).

## Responsive

| Elemento          | Mobile (< 768px)    | Desktop (≥ 768px)  |
| ----------------- | ------------------- | ------------------ |
| Shell content     | `padding: 0 0 32px` | `padding: 24px`    |
| `.variation-card` | `max-width: 100%`   | `max-width: 480px` |
| `.variation-form` | `max-width: 100%`   | `max-width: 480px` |

## Loading state

Mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado y sustituye el botón Guardar por un skeleton propio. Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'exercise.load_error'`. Ninguno de los dos lo implementa este componente — viven dentro del shell.

## Empty states

- **Sin grados definidos**: la lista `.degree-list` no se renderiza; solo el botón "Añadir grado".
- **Sin patrón seleccionado**: se muestra el autocomplete + botón "Crear patrón inline" (mutuamente excluyentes con el resumen del patrón seleccionado).
- **Sin variaciones** (modo edición): `p-message severity="info"` con `'exercise.variations.empty'`. El botón "Añadir variación" siempre visible.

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
.degree-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.degree-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  background: var(--surface-ground);
}
.degree-row__roman {
  font-weight: 700;
  min-width: 32px;
}
.degree-row__quality {
  flex: 1;
  color: var(--text-color-secondary);
  font-size: 0.875rem;
}
.degree-row__chord {
  font-weight: 600;
  min-width: 48px;
  text-align: right;
}
.add-degree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 4px;
}
.selected-pattern-summary {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-ground);
}
.inline-pattern-form {
  padding: 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-ground);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.inline-form-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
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
.resolved-chords {
  font-size: 0.875rem;
  color: var(--text-color-secondary);
  margin-top: 4px;
}
.form-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
@media (max-width: 767px) {
  .variation-card,
  .variation-form {
    max-width: 100%;
  }
}
```

## i18n keys

| Key                                             | Spanish                                 |
| ----------------------------------------------- | --------------------------------------- |
| `exercise.type_chord_progression`               | Progresión de acordes                   |
| `exercise.chord_progression.section_definition` | Definición de la progresión             |
| `exercise.chord_progression.mode`               | Modo                                    |
| `exercise.chord_progression.degrees`            | Grados                                  |
| `exercise.chord_progression.add_degree`         | Añadir grado                            |
| `exercise.chord_progression.preview_hint`       | Previsualizar en la tonalidad:          |
| `exercise.chord_progression.strumming_pattern`  | Patrón de rasgueo                       |
| `exercise.chord_progression.add_variation`      | Añadir variación                        |
| `exercise.chord_progression.variation_key`      | Tonalidad de la variación               |
| `exercise.strumming.bars`                       | compases                                |
| `library.strumming_pattern.pick_placeholder`    | Buscar patrón...                        |
| `library.strumming_pattern.create_inline`       | Crear patrón nuevo                      |
| `library.strumming_pattern.save_and_use`        | Guardar y usar                          |
| `library.strumming_pattern.save_error`          | Error al guardar el patrón              |
| `exercise.section.variations`                   | Variaciones                             |
| `exercise.variations.empty`                     | Este ejercicio aún no tiene variaciones |
| `variation.field.name`                          | Nombre                                  |
| `variation.field.bpm`                           | BPM                                     |
| `variation.field.bpm_placeholder`               | Hereda del ejercicio                    |
| `variation.state.proposed`                      | Propuesto                               |
| `variation.state.accepted`                      | Aceptado                                |
| `variation.state.rejected`                      | Rechazado                               |
| `exercise.load_error`                           | Error al cargar el ejercicio            |
| `exercise.save_error`                           | Error al guardar el ejercicio           |
| `action.save`                                   | Guardar                                 |
| `action.cancel`                                 | Cancelar                                |
| `action.back`                                   | Volver                                  |
| `action.edit`                                   | Editar                                  |
| `action.archive`                                | Archivar                                |
| `action.add`                                    | Añadir                                  |
| `action.change`                                 | Cambiar                                 |

Degree/quality/mode/key option labels (`degreeOptions`/`qualityOptions`/`modeOptions`/`availableKeys`) come from `degree-resolver.utils` — not enumerated here; see that module for the exact values.

## Validation

Items for `<app-validation-summary>` (via the shell's `[validationItems]="pendingValidations()"`, visible when `isTouched() && form.invalid`):

| Key                                             | fieldId                | Condición                  |
| ----------------------------------------------- | ---------------------- | -------------------------- |
| `validation.exercise.name_required`             | `field-name`           | `name` vacío               |
| `validation.exercise.difficulty_required`       | `field-difficulty`     | `difficulty` nulo          |
| `validation.exercise.categories_required`       | `field-categories`     | `categoryIds` vacío        |
| `validation.chord_progression.degrees_required` | `field-new-degree`     | `degrees().length === 0`   |
| `validation.chord_progression.pattern_required` | `field-pattern-picker` | `strummingPatternRef` nulo |

## Overrides (ADR-0080)

`app-config-overrides` (see config-overrides.spec.md) with the type's tempo fields; drill types show it once a drill is selected.
