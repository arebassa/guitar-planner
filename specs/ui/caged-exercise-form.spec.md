# CagedExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-caged-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/caged-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/caged`
- **Route (edit)**: `/exercises/:id/edit` (cuando `exercise.type === 'caged'`)

## Purpose

Formulario de creación y edición de un Exercise de tipo `caged`: campos base, selector de un único Chord de la biblioteca, checklist de formas CAGED disponibles (con vista previa de digitación), modo de secuenciación y modo de avance.

## Dependencias (no entregadas por esta spec)

- `ChordFingering.cagedShape: 'C' | 'A' | 'G' | 'E' | 'D' | null` — campo nuevo (frontend `domain/chord-fingering.ts` + backend), ver ADR-0054. Esta spec asume que ya existe.
- `caged` registrado en `EXERCISE_TYPES`, `ExerciseTypeRegistry` y `app-exercise-type-select-dialog` — mismo patrón que al añadir `spiderwalk`/`looper` (issue #395: lista mantenida a mano, con su propio test de regresión — replicar el mismo test para `caged`).
- Validación de payload `caged` en `CreateExercise`/`UpdateExercise` (backend): `chordId` debe existir, `selectedShapes` no vacío, `sequenceType` enum válido, `customOrder` requerido y debe ser una permutación exacta de `selectedShapes` cuando `sequenceType === 'custom'`, `advanceMode` enum válido, `beatsPerShape` requerido y entre 1–16 cuando `advanceMode === 'bpm'`.
- Componente de ejecución y renderer estático (detalle/PDF) para `caged` — fuera del alcance de esta spec (solo el formulario).

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)

form = new FormGroup({ ...createBaseExerciseFormControls() })

chordSearchResults = signal<Chord[]>([])
selectedChord = signal<Chord | null>(null) // un único Chord, no un pool

fingeringsLoading = signal(false)
availableFingerings = signal<ChordFingering[]>([]) // TODAS las digitaciones del chord elegido, etiquetadas o no

shapeFingeringByLetter = computed<Map<CagedShapeLetter, ChordFingering>>(() => {
  const map = new Map<CagedShapeLetter, ChordFingering>()
  for (const f of availableFingerings()) {
    if (f.cagedShape) map.set(f.cagedShape, f)
  }
  return map
})

selectedShapes = signal<Set<CagedShapeLetter>>(new Set())
sequenceType = signal<'fixed' | 'custom' | 'random'>('fixed')
customOrder = signal<CagedShapeLetter[]>([]) // solo se usa/muestra cuando sequenceType() === 'custom'
advanceMode = signal<'bpm' | 'manual'>('bpm')
beatsPerShape = signal<number>(4)

canSave = computed(() => form.valid && !!selectedChord() && selectedShapes().size >= 1)

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const v = form.getRawValue()
  const items: ValidationItem[] = []
  if (!v.name?.trim())
    items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (v.difficulty == null)
    items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!v.categoryIds?.length)
    items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (!selectedChord())
    items.push({ key: 'validation.caged.chord_required', fieldId: 'field-chord' })
  else if (selectedShapes().size === 0)
    items.push({ key: 'validation.caged.shapes_required', fieldId: 'shape-grid' })
  return items
})

exerciseService = inject(ExerciseService)
chordService = inject(ChordService)
chordFingeringService = inject(ChordFingeringService)
router = inject(Router)
messageService = inject(MessageService)
t = inject(TranslateService)
```

### Constant

```ts
const CAGED_SHAPE_LETTERS: readonly CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D']
```

El orden pedagógico fijo — usado como orden de reproducción cuando `sequenceType === 'fixed'` (filtrado a `selectedShapes()`), y como base inicial de `customOrder()` cuando se selecciona una forma nueva.

Campos base (nombre, dificultad, categorías, BPM, etc.), carga de categorías, y relleno del formulario en edición los gestiona `ExerciseFormBaseFieldsComponent` — no inyectar `CategoryService` aquí.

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
      @else             → 'exercise.caged.new_title' | translate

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
    p-skeleton height="250px" styleClass="w-full"

@if loadError()
  div.page-content
    p-message severity="error"
      [text]: 'exercise.load_error' | translate
```

### Contenido (cuando `!loading() && !loadError()`)

```
@if !loading() && !loadError()
  div.page-content

    app-exercise-form-base-fields #baseFields
      [form]: form
      [exerciseId]: exercise()?.id ?? null
      [exerciseToFill]: exercise()
      (touched): isTouched.set(true)

    p-card
      header: 'exercise.section.caged' | translate

      // ── Selector de acorde (único) ────────────────────────────────
      div.field
        label for="field-chord": 'exercise.caged.chord' | translate
        p-autoComplete id="field-chord"
          [suggestions]: chordSearchResults()
          field="name"
          [ngModel]: selectedChord()
          (completeMethod): searchChords($event)
          (onSelect): onChordSelected($event)
          (onClear): onChordCleared()
          placeholder: 'exercise.caged.chord_placeholder' | translate

      // ── Formas CAGED ───────────────────────────────────────────────
      @if !selectedChord()
        p-message severity="info"
          [text]: 'exercise.caged.select_chord_first' | translate

      @else if fingeringsLoading()
        p-skeleton height="120px" styleClass="w-full"

      @else
        div.field-group
          label id="shape-grid-label": 'exercise.caged.shapes' | translate

          @if shapeFingeringByLetter().size === 0
            div.no-shapes-notice
              p-message severity="warn"
                [text]: 'exercise.caged.no_shapes_at_all' | translate
              p-button [text] size="small" icon="pi pi-external-link"
                [label]: 'exercise.caged.edit_in_library' | translate
                (onClick): goToChordLibrary()

          div.shape-grid [attr.aria-labelledby]="'shape-grid-label'"
            @for letter of CAGED_SHAPE_LETTERS; track letter
              div.shape-card [class.shape-card--disabled]="!shapeFingeringByLetter().has(letter)"
                label.shape-card__header
                  p-checkbox
                    [binary]: true
                    [ngModel]: selectedShapes().has(letter)
                    [disabled]: !shapeFingeringByLetter().has(letter)
                    (onChange): onShapeToggle(letter)
                  span.shape-card__letter {{ letter }}

                @if !shapeFingeringByLetter().has(letter)
                  span.shape-card__empty: 'exercise.caged.no_fingering' | translate
                @else if selectedShapes().has(letter)
                  app-chord-diagram
                    [fingeringData]: shapeFingeringByLetter().get(letter)!.fingeringData

          @if selectedChord() && shapeFingeringByLetter().size > 0 && shapeFingeringByLetter().size < 5
            p-button [text] size="small" icon="pi pi-external-link"
              [label]: 'exercise.caged.edit_in_library' | translate
              (onClick): goToChordLibrary()

        // ── Modo de secuenciación ───────────────────────────────────
        div.field
          label: 'exercise.caged.sequence_type' | translate
          p-selectbutton id="field-sequence-type"
            [options]: sequenceTypeOptions
            [ngModel]: sequenceType()
            (onChange): sequenceType.set($event.value)

        @if sequenceType() === 'custom'
          div.field
            label: 'exercise.caged.custom_order' | translate
            p-orderlist
              [value]: customOrder()
              (onReorder): onCustomOrderChange($event.value)
              ng-template let-letter → {{ letter }}

        // ── Modo de avance ──────────────────────────────────────────
        div.field
          label: 'exercise.caged.advance_mode' | translate
          p-selectbutton id="field-advance-mode"
            [options]: advanceModeOptions
            [ngModel]: advanceMode()
            (onChange): advanceMode.set($event.value)

        @if advanceMode() === 'bpm'
          p-floatlabel
            p-inputnumber id="field-beats-per-shape"
              [ngModel]: beatsPerShape()
              (ngModelChange): beatsPerShape.set($event)
              [min]: 1 [max]: 16
            label: 'exercise.caged.beats_per_shape' | translate
```

### Constants — options arrays

```ts
readonly sequenceTypeOptions = [
  { label: this.t.instant('exercise.caged.sequence_fixed'), value: 'fixed' },
  { label: this.t.instant('exercise.caged.sequence_custom'), value: 'custom' },
  { label: this.t.instant('exercise.caged.sequence_random'), value: 'random' },
]

readonly advanceModeOptions = [
  { label: this.t.instant('exercise.caged.advance_bpm'), value: 'bpm' },
  { label: this.t.instant('exercise.caged.advance_manual'), value: 'manual' },
]
```

## Interactions

- **navigateBack()**: `router.navigate(['/exercises'])`
- **ngOnInit()**: si hay `:id` en la ruta → `loadExercise(id)`.
- **loadExercise(id)**: `loading.set(true)`, `loadError.set(false)` → `exerciseService.getOne(id)` → `exercise.set(ex)` → `fillFromExercise(ex)`. En error: `loadError.set(true)`. `loading.set(false)` en `finally`.
- **fillFromExercise(ex)**: lee `p = ex.payload`. `chordService.getById(p.chordId)` → `selectedChord.set(chord)` → `loadFingerings(chord.id)`. Tras cargar fingerings: `selectedShapes.set(new Set(p.selectedShapes))`, `sequenceType.set(p.sequenceType)`, `customOrder.set(p.customOrder ?? p.selectedShapes)`, `advanceMode.set(p.advanceMode)`, `beatsPerShape.set(p.beatsPerShape ?? 4)`.
- **searchChords($event)**: `chordService.search($event.query)` → `chordSearchResults.set(...)`.
- **onChordSelected(chord)**: `selectedChord.set(chord)`; resetea `selectedShapes.set(new Set())` y `customOrder.set([])` (las formas disponibles cambian con el acorde); `loadFingerings(chord.id)`; marca `isTouched.set(true)`.
- **onChordCleared()**: `selectedChord.set(null)`, `availableFingerings.set([])`, `selectedShapes.set(new Set())`, `customOrder.set([])`.
- **loadFingerings(chordId)**: `fingeringsLoading.set(true)` → `chordFingeringService.getAll(chordId)` → `availableFingerings.set(...)`. `fingeringsLoading.set(false)` en `finally`.
- **onShapeToggle(letter)**: crea `new Set(selectedShapes())`; si contiene `letter` lo quita, si no lo añade; `selectedShapes.set(newSet)`. Sincroniza `customOrder()`: si se ha quitado, filtra `letter` fuera de `customOrder()`; si se ha añadido, lo añade al final de `customOrder()`. Marca `isTouched.set(true)`.
- **onCustomOrderChange(newOrder)**: `customOrder.set(newOrder)` desde el evento `(onReorder)` de `p-orderlist`. Marca `isTouched.set(true)`.
- **goToChordLibrary()**: `router.navigate(['/library/chords', selectedChord()!.id, 'edit'])` — para añadir/editar digitaciones y etiquetarlas con su forma CAGED.
- **onSave()**:
  1. `isTouched.set(true)`. Si `!canSave()` → return.
  2. Construye payload:
     ```ts
     const payload = {
       version: 1 as const,
       chordId: selectedChord()!.id,
       selectedShapes: CAGED_SHAPE_LETTERS.filter((l) => selectedShapes().has(l)),
       sequenceType: sequenceType(),
       ...(sequenceType() === 'custom' ? { customOrder: customOrder() } : {}),
       advanceMode: advanceMode(),
       ...(advanceMode() === 'bpm' ? { beatsPerShape: beatsPerShape() } : {}),
     }
     ```
  3. `base = extractBaseExercisePayload(form)`.
  4. Edición: `exerciseService.update(exercise()!.id, { ...base, type: 'caged', payload })`.
  5. Creación: `exerciseService.create({ ...base, type: 'caged', payload })` → sube archivos staged (`baseFields.getStagedFiles()`) y book refs, mismo patrón que `degree-changes-exercise-form`/`fretboard-notes-exercise-form`.
  6. Éxito: `router.navigate(['/exercises'])`.
  7. Error: `messageService.add({ severity: 'error', summary: t.instant('exercise.save_error') })`.

## Layout

### Page structure

Columna única. `display: flex; flex-direction: column; gap: 24px; padding: 24px; max-width: 720px; margin: 0 auto` — mismo contenedor que `degree-changes-exercise-form`.

### Sticky header

Igual que `degree-changes-exercise-form`/`chord-changes-exercise-form`: `position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15)`. `.sticky-header__bar`: flex, space-between, padding `12px 24px`, `h1` centrado con `flex: 1`.

### Sección CAGED (p-card)

`p-card` con `header` de texto. Contenido interno en columna: `.field`/`.field-group` (label + control), `.shape-grid` como fila flex-wrap de `.shape-card`.

## Responsive

| Elemento                            | Móvil (< 768px)                               | Escritorio (≥ 768px)                                             |
| ----------------------------------- | --------------------------------------------- | ---------------------------------------------------------------- |
| `.page-content`                     | `padding: 16px`                               | `padding: 24px`, `max-width: 720px` centrado                     |
| `.shape-grid`                       | `flex-wrap: wrap`, tarjetas `flex: 1 1 100%`  | `flex-wrap: wrap`, tarjetas `flex: 0 1 auto`, `min-width: 140px` |
| `p-selectbutton` (sequence/advance) | Ancho completo, opciones apiladas si no caben | Fila única                                                       |

## Loading state

En edición: `loading()` muestra dos `p-skeleton` (`200px` y `250px`) en `.page-content`; el header sticky muestra un skeleton en vez del botón Guardar.

Mientras se cargan las digitaciones del acorde elegido (`fingeringsLoading()`): `p-skeleton height="120px"` en vez del grid de formas.

En error de carga: `p-message severity="error"` con `'exercise.load_error'`.

## Empty states

- **Sin acorde seleccionado todavía**: `p-message severity="info"` con `'exercise.caged.select_chord_first'` en vez del grid de formas.
- **Acorde sin ninguna forma CAGED etiquetada**: `p-message severity="warn"` con `'exercise.caged.no_shapes_at_all'` + botón "Editar en la biblioteca" que navega a `/library/chords/:id/edit`. Las 5 tarjetas de forma se muestran igualmente, todas deshabilitadas con `'exercise.caged.no_fingering'`.
- **Acorde con formas parcialmente etiquetadas** (1–4 de 5): el botón "Editar en la biblioteca" también se muestra (sin el aviso `warn`), para completar las que falten.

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

.field,
.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field label,
.field-group label {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-color-secondary);
}

.no-shapes-notice {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
  margin-bottom: 8px;
}

.shape-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.shape-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  min-width: 140px;
  flex: 0 1 auto;
}

.shape-card--disabled {
  opacity: 0.55;
}

.shape-card__header {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.shape-card__letter {
  font-weight: 700;
  font-size: var(--text-base);
}

.shape-card__empty {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }

  .sticky-header__bar h1 {
    font-size: var(--text-base);
  }

  .shape-card {
    flex: 1 1 100%;
  }
}
```

## i18n keys

| Key                                 | Spanish                                                      |
| ----------------------------------- | ------------------------------------------------------------ |
| `exercise.caged.new_title`          | Nuevo ejercicio — CAGED                                      |
| `exercise.section.caged`            | CAGED                                                        |
| `exercise.caged.chord`              | Acorde                                                       |
| `exercise.caged.chord_placeholder`  | Buscar acorde...                                             |
| `exercise.caged.select_chord_first` | Elige un acorde para ver sus formas CAGED disponibles.       |
| `exercise.caged.shapes`             | Formas a practicar                                           |
| `exercise.caged.no_fingering`       | Sin digitación                                               |
| `exercise.caged.no_shapes_at_all`   | Este acorde todavía no tiene ninguna forma CAGED etiquetada. |
| `exercise.caged.edit_in_library`    | Editar en la biblioteca                                      |
| `exercise.caged.sequence_type`      | Orden de práctica                                            |
| `exercise.caged.sequence_fixed`     | Orden CAGED                                                  |
| `exercise.caged.sequence_custom`    | Orden personalizado                                          |
| `exercise.caged.sequence_random`    | Aleatorio                                                    |
| `exercise.caged.custom_order`       | Ordena las formas                                            |
| `exercise.caged.advance_mode`       | Avance                                                       |
| `exercise.caged.advance_bpm`        | Por tempo (BPM)                                              |
| `exercise.caged.advance_manual`     | Manual                                                       |
| `exercise.caged.beats_per_shape`    | Pulsos por forma                                             |
| `validation.caged.chord_required`   | Selecciona un acorde                                         |
| `validation.caged.shapes_required`  | Selecciona al menos una forma                                |
| `exercise.load_error`               | Error al cargar el ejercicio                                 |
| `exercise.save_error`               | Error al guardar el ejercicio                                |
| `action.save`                       | Guardar                                                      |
| `action.back`                       | Volver                                                       |

## Validation

Items para `<app-validation-summary>`. Visibles cuando `isTouched() && !canSave()`:

| Key                                       | fieldId            | Condición                                                    |
| ----------------------------------------- | ------------------ | ------------------------------------------------------------ |
| `validation.exercise.name_required`       | `field-name`       | `form.controls.name` inválido                                |
| `validation.exercise.difficulty_required` | `field-difficulty` | `form.controls.difficulty` nulo                              |
| `validation.exercise.categories_required` | `field-categories` | `form.controls.categoryIds` vacío                            |
| `validation.caged.chord_required`         | `field-chord`      | `selectedChord()` nulo                                       |
| `validation.caged.shapes_required`        | `shape-grid`       | `selectedChord()` no nulo pero `selectedShapes().size === 0` |
