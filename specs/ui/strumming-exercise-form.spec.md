# StrummingExerciseFormPage

## Metadata

- **Type**: page
- **Selector**: app-strumming-exercise-form
- **File**: frontend/src/app/infrastructure/exercises/forms/strumming-exercise-form.component.ts
- **Route (create)**: /exercises/new/strumming
- **Route (edit)**: /exercises/:id/edit (when exercise.type === 'strumming')

## Purpose

Full-page form for creating and editing an Exercise of type `strumming`. Shows common base fields first (via `ExerciseFormBaseFieldsComponent`), then the type-specific Strumming section (picker de patrón de la biblioteca + creación inline via `StrummingPatternFormComponent`), luego variaciones.

## Componente compartido

Los campos del patrón de rasgueo (nombre, compás, subdivisión, barras, grid de golpes) están encapsulados en `StrummingPatternFormComponent` (`app-strumming-pattern-form`). Este componente se usa:

- **Aquí** (inline) cuando el usuario crea un nuevo patrón sin salir del formulario de ejercicio.
- **En `/library/strumming-patterns/new`** como formulario principal de la página de biblioteca.

Ver `specs/ui/strumming-pattern-form.spec.md` para la spec completa del componente compartido.

## State

- `exercise = signal<Exercise | null>(null)` — null when creating, populated when editing
- `isEditMode = computed(() => this.exercise() !== null)`
- `form = new FormGroup({ ...createBaseExerciseFormControls(), strummingPatternId })` — base controls + referencia al patrón
- `isTouched = signal(false)` — true after user interacts with any field
- `pendingValidations = computed<ValidationItem[]>(...)` — items for app-validation-summary
- `selectedPattern = signal<StrummingPattern | null>(null)` — patrón seleccionado de la biblioteca
- `patternSearchResults = signal<StrummingPattern[]>([])` — resultados del autocomplete
- `creatingNewPattern = signal(false)` — true cuando el usuario elige crear un patrón inline
- `newPatternForm = new FormGroup({ ...createStrummingPatternFormControls() })` — formulario del patrón nuevo
- `showVariationForm = signal(false)`
- `variationToEdit = signal<Variation | null>(null)`
- `exerciseService = inject(ExerciseService)`
- `strummingPatternService = inject(StrummingPatternService)`
- `router = inject(Router)`
- `@ViewChild('baseFields') baseFields: ExerciseFormBaseFieldsComponent`

Category loading, difficulty/priority options, and form filling on edit are handled entirely by `ExerciseFormBaseFieldsComponent`. Do not inject `CategoryService` here.

## Types

```typescript
type StrokeType = 'down' | 'up' | 'muted' | 'accent_down' | 'accent_up' | 'rest'

interface PatternCell {
  beat: number // zero-based index into the subdivision grid
  stroke: StrokeType
}

interface GridCell {
  index: number // position in the full grid
  beatLabel: string // "1", "1e", "1+", "1a", "2", ... for sixteenth in 4/4
  stroke: StrokeType | null // null = rest/inactive
  isBeatStart: boolean // true for the first subdivision of each beat
}
```

## Template

### Sticky header

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1.page-title
      @if isEditMode()  → exercise().name
      @else             → i18n: 'exercise.strumming.new_title'
    @if loading()
      p-skeleton width="80px" height="36px"
    @else
      p-button [primary] label: 'action.save' | translate
        [disabled]: form.invalid || !isTouched()
        (onClick): onSave()

  app-validation-summary [items]: pendingValidations() [visible]: isTouched() && form.invalid
```

### Sections 1–4 — Base fields (shared)

```
app-exercise-form-base-fields #baseFields
  [form]: form
  [exerciseId]: exercise()?.id ?? null
  [exerciseToFill]: exercise()
  (touched): isTouched.set(true)
```

These four sections (Identificación, Propiedades, Avanzado, Adjuntos) are rendered entirely by `ExerciseFormBaseFieldsComponent`. The component manages:

- Category tree loading via `CategoryService`
- Difficulty and priority option lists
- Filling the base form controls when `exerciseToFill` changes (reactive `effect()` in the child's constructor)
- Staging file uploads in create mode; call `baseFields.getStagedFiles()` in `onSave()` to retrieve them

The strumming-specific controls (`timeSignature`, `subdivision`, `bars`, `generationMode`) live in the form of the parent component and are filled by `fillTypeFields(ex)` called in the parent's `ngOnInit`.

### Loading state

```
@if loading()
  div.page-content
    p-skeleton height="200px" styleClass="w-full"  // × 5 placeholders (4 base + 1 strumming)
```

### Error state

```
@if loadError()
  div.page-content
    p-message severity="error" [text]: 'exercise.load_error' | translate
```

### Section 5 — Strumming

```
p-card header: i18n: 'exercise.section.strumming'

  // Picker de patrón de biblioteca
  div.field
    label: i18n: 'library.strumming_pattern.pick'

    @if !selectedPattern() && !creatingNewPattern()
      // Sin patrón seleccionado: buscador + opción de crear
      p-autocomplete id="field-pattern-picker"
        [suggestions]: patternSearchResults()
        field: "name"
        (completeMethod): searchPatterns($event)
        (onSelect): onPatternSelected($event)
        [placeholder]: 'library.strumming_pattern.pick_placeholder' | translate

      p-button [text] [icon]: "pi pi-plus"
        label: i18n: 'library.strumming_pattern.create_inline'
        (onClick): creatingNewPattern.set(true)

    @else if selectedPattern() && !creatingNewPattern()
      // Patrón seleccionado: resumen en lectura
      div.selected-pattern-summary
        span.selected-pattern-name {{ selectedPattern().name }}
        span.selected-pattern-meta
          {{ selectedPattern().timeSignature }} · {{ selectedPattern().bars }} {{ 'exercise.strumming.bars' | translate }}
        p-button [text] [severity]: "secondary"
          label: i18n: 'action.change'
          (onClick): clearSelectedPattern()

  // Formulario inline de nuevo patrón (solo cuando creatingNewPattern())
  @if creatingNewPattern()
    div.inline-pattern-form
      app-strumming-pattern-form
        [form]: newPatternForm
        (touched): isTouched.set(true)

      div.inline-form-actions
        p-button [outlined] [severity]: "secondary"
          label: i18n: 'action.cancel'
          (onClick): cancelNewPattern()
        p-button [primary]
          label: i18n: 'library.strumming_pattern.save_and_use'
          [disabled]: newPatternForm.invalid
          (onClick): saveAndUsePattern()
```

### Section 6 — Variaciones (edit mode only)

Same structure as `free-exercise-form`. Variation card shows: name, BPM, repetitions (`variation.payload['repetitions']`).

Variation form fields:

- name (required)
- BPM (optional, inherits from exercise)
- repetitions (`p-inputnumber`, min 1, max 32, label: `exercise.strumming.repetitions`)

## Pattern grid logic

### Cell count

```
cellsPerBeat = subdivision === 'sixteenth' ? 4 : 2
beatsPerBar  = timeSignature === '6/8' ? 6 : parseInt(timeSignature)  // 4, 3, 2, or 6
cellsPerBar  = cellsPerBeat × beatsPerBar
totalCells   = cellsPerBar × bars
```

### Beat labels (4/4 sixteenth example)

Positions per beat: beat 1 → "1", "1e", "1+", "1a"; beat 2 → "2", "2e", "2+", "2a"; ...
For eighth: "1", "1+", "2", "2+", ...
For 6/8 sixteenth: beats 1–6, each with subdivisions e/+/a.

### `toggleCell(index)`

If a cell at `index` has no stroke → set to `'down'`.
Else cycle: `down → up → muted → accent_down → accent_up → rest → (remove from pattern)`.

### Stroke icons

| Stroke        | Icon    |
| ------------- | ------- |
| `down`        | ↓       |
| `up`          | ↑       |
| `muted`       | ✕       |
| `accent_down` | ↓!      |
| `accent_up`   | ↑!      |
| `rest`        | —       |
| null          | (empty) |

## Interactions

- **navigateBack()**: `router.navigate(['/exercises'])`
- **onSave()**: builds payload from form controls + `pattern` signal; calls `exerciseService.create()` or `.update()`. In create mode: after creation iterates over `baseFields.getStagedFiles()` and uploads each. On success: navigate to `/exercises`.
- **fillTypeFields(ex)**: called in `ngOnInit` after loading the exercise; fills `timeSignature`, `subdivision`, `bars`, `generationMode`, and rebuilds `pattern` from `ex.payload`.
- **toggleCell(index)**: cycles stroke value at that grid index; updates `pattern` signal.
- **editVariation / archiveVariation / saveVariation / cancelVariationForm**: same pattern as free-exercise-form.

## Payload built on save

```json
{
  "version": 1,
  "timeSignature": "4/4",
  "subdivision": "sixteenth",
  "bars": 2,
  "generationMode": "fixed",
  "pattern": [
    { "beat": 0, "stroke": "down" },
    { "beat": 4, "stroke": "up" }
  ],
  "randomConstraints": null
}
```

Variation payload:

```json
{ "version": 1, "bpm": 80, "repetitions": 4 }
```

## Layout

### Page structure

Columna única, sin max-width. Secciones apiladas con `gap: 24px`, envueltas en `div.page-content`.

### Sticky header

Dos filas: `sticky-header__bar` (flex, space-between, padding 12px 24px) y validation summary. Background `var(--surface-card)`, border-bottom, box-shadow.

### Grid fields

`.fields-grid` de dos columnas lo gestiona `ExerciseFormBaseFieldsComponent` para las secciones base. La sección Strumming define su propio `.fields-grid` para time signature, subdivision y bars.

## Responsive

| Elemento             | Mobile (< 768px)  | Desktop (≥ 768px) |
| -------------------- | ----------------- | ----------------- |
| Page padding         | 16px              | 24px              |
| Título sticky header | Truncado          | Texto completo    |
| Pattern grid         | Scroll horizontal | Sin scroll        |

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
}
.page-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
}

/* .fields-grid for base sections lives in ExerciseFormBaseFieldsComponent */
/* Local .fields-grid used only in the Strumming section card */
.fields-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.pattern-grid-wrap {
  overflow-x: auto;
}
.pattern-grid {
  display: grid;
  gap: 4px;
  min-width: max-content;
}

.grid-cell {
  width: 40px;
  height: 56px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 0.7rem;
  padding: 2px;
  transition:
    background 0.1s,
    border-color 0.1s;
}
.grid-cell:hover {
  border-color: var(--primary-color);
  background: var(--surface-hover);
}
.grid-cell--beat-start {
  border-left: 2px solid var(--primary-color);
}
.grid-cell--active {
  background: var(--primary-color-10, rgba(var(--primary-color-rgb, 193, 125, 60), 0.12));
}

.stroke-icon {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1;
}
.stroke-accent_down .stroke-icon,
.stroke-accent_up .stroke-icon {
  color: var(--primary-color);
  font-size: 1.1rem;
}
.stroke-muted .stroke-icon {
  color: var(--text-color-secondary);
}

.beat-label {
  font-size: 0.6rem;
  color: var(--text-color-secondary);
}

.pattern-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
  font-size: 0.8rem;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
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
  .variation-form {
    max-width: 100%;
  }
}
```

## i18n keys

Las claves de los campos base (nombre, dificultad, categorías, BPM, etc.) las gestiona `ExerciseFormBaseFieldsComponent`. Las claves propias de este componente son:

| Key                                     | Spanish                                 |
| --------------------------------------- | --------------------------------------- |
| `exercise.strumming.new_title`          | Nuevo ejercicio — Rasgueo               |
| `exercise.section.strumming`            | Rasgueo                                 |
| `exercise.strumming.time_signature`     | Compás                                  |
| `exercise.strumming.subdivision`        | Subdivisión                             |
| `exercise.strumming.bars`               | Compases                                |
| `exercise.strumming.generation_mode`    | Modo de generación                      |
| `exercise.strumming.repetitions`        | Repeticiones                            |
| `exercise.strumming.add_variation`      | Añadir variación                        |
| `exercise.strumming.stroke.down`        | Abajo                                   |
| `exercise.strumming.stroke.up`          | Arriba                                  |
| `exercise.strumming.stroke.muted`       | Apagado                                 |
| `exercise.strumming.stroke.accent_down` | Acento abajo                            |
| `exercise.strumming.stroke.accent_up`   | Acento arriba                           |
| `exercise.strumming.stroke.rest`        | Silencio                                |
| `exercise.generation.fixed`             | Definida                                |
| `exercise.generation.random`            | Aleatoria                               |
| `exercise.section.variations`           | Variaciones                             |
| `exercise.variations.empty`             | Este ejercicio aún no tiene variaciones |
| `exercise.load_error`                   | Error al cargar el ejercicio            |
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

- `{ key: 'validation.exercise.name_required', fieldId: 'field-name' }` — name vacío
- `{ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' }` — difficulty null
- `{ key: 'validation.exercise.categories_required', fieldId: 'field-categories' }` — sin categorías
