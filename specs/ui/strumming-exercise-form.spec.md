# StrummingExerciseFormPage

## Metadata

- **Type**: page
- **Selector**: app-strumming-exercise-form
- **File**: frontend/src/app/infrastructure/exercises/forms/strumming-exercise-form.component.ts
- **Route (create)**: /exercises/new/strumming
- **Route (edit)**: /exercises/:id/edit (when exercise.type === 'strumming')

## Purpose

Full-page form for creating and editing an Exercise of type `strumming`. Shows common base fields first, then the type-specific Strumming section (time signature, subdivision, bars, interactive pattern grid, generation mode), then variations.

## State

- `exercise = signal<Exercise | null>(null)` — null when creating, populated when editing
- `isEditMode = computed(() => this.exercise() !== null)`
- `form: FormGroup` — reactive form for all fields
- `isTouched = signal(false)` — true after user interacts with any field
- `pendingValidations = computed<ValidationItem[]>(...)` — items for app-validation-summary
- `pattern = signal<PatternCell[]>([])` — current active strokes; a `PatternCell` is `{ beat: number; stroke: StrokeType }`
- `gridCells = computed<GridCell[]>(...)` — full cell matrix derived from timeSignature + subdivision + bars; each cell has `{ index: number; beatLabel: string; stroke: StrokeType | null }`
- `showVariationForm = signal(false)`
- `variationToEdit = signal<Variation | null>(null)`
- `categories: CategoryTreeNode[]`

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
div.sticky-header [position: sticky; top: var(--topnav-height, 56px); z-index: 99]
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1.page-title
      @if isEditMode()  → exercise().name
      @else             → i18n: 'exercise.strumming.new_title'
    p-button [primary] label: 'action.save' | translate
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  app-validation-summary [items]: pendingValidations() [visible]: isTouched() && form.invalid
```

### Section 1 — Identificación

Same structure as free-exercise-form: name (full width), difficulty + categories (fields-grid).

### Section 2 — Propiedades

Same as free-exercise-form: BPM, success criterion, URL, notes.

### Section 3 — Avanzado (collapsible)

Same as free-exercise-form: manual priority, favorite toggle, date blocker.

### Section 4 — Adjuntos

Same as free-exercise-form.

### Section 5 — Strumming

```
p-card header: i18n: 'exercise.section.strumming'

  // Row: time signature + subdivision + bars
  div.fields-grid
    div.field
      label: i18n: 'exercise.strumming.time_signature'
      p-selectbutton id="field-time-signature"
        [options]: TIME_SIGNATURE_OPTIONS  // [{label:'4/4',value:'4/4'}, ...]
        [formControl]: form.controls.timeSignature

    div.field
      label: i18n: 'exercise.strumming.subdivision'
      p-selectbutton id="field-subdivision"
        [options]: SUBDIVISION_OPTIONS  // [{label:'8va',value:'eighth'},{label:'16va',value:'sixteenth'}]
        [formControl]: form.controls.subdivision

    div.field
      label: i18n: 'exercise.strumming.bars'
      p-inputnumber id="field-bars"
        [formControl]: form.controls.bars
        [min]: 1 [max]: 8 [showButtons]: true [step]: 1

  // Generation mode
  div.field
    label: i18n: 'exercise.strumming.generation_mode'
    p-selectbutton id="field-generation-mode"
      [options]: [{label:'exercise.generation.fixed'|translate, value:'fixed'},
                  {label:'exercise.generation.random'|translate, value:'random'}]
      [formControl]: form.controls.generationMode

  // Pattern grid
  div.pattern-grid-wrap
    div.pattern-grid [style]: grid-template-columns: repeat(cellsPerBar, minmax(36px,1fr))
      @for cell of gridCells(); track cell.index
        button.grid-cell
          [class.grid-cell--beat-start]: cell.isBeatStart
          [class.grid-cell--active]: cell.stroke !== null
          [class]: 'stroke-' + (cell.stroke ?? 'rest')
          [title]: cell.stroke ?? 'rest'
          (click): toggleCell(cell.index)
          span.beat-label {{ cell.beatLabel }}
          span.stroke-icon {{ strokeIcon(cell.stroke) }}

  // Legend
  div.pattern-legend
    @for entry of STROKE_LEGEND; track entry.stroke
      span.legend-item
        span.stroke-icon {{ entry.icon }}
        span {{ entry.labelKey | translate }}
```

### Section 6 — Variaciones

Same structure as free-exercise-form. Variation card shows: name, BPM, repetitions (`variation.payload.repetitions`).

Variation form fields:

- name (required)
- BPM (optional, inherits from exercise)
- repetitions (`p-inputnumber`, min 1, max 32, label: `exercise.strumming.repetitions`)

## Pattern grid logic

### Cell count

```
cellsPerBeat = subdivision === 'sixteenth' ? 4 : 2
beatsPerBar  = timeSignature === '6/8' ? 6 : parseInt(timeSignature)  // 4 for '4/4', 3 for '3/4', 2 for '2/4', 6 for '6/8'
cellsPerBar  = cellsPerBeat × beatsPerBar
totalCells   = cellsPerBar × bars
```

### Beat labels (4/4 sixteenth example)

Positions per beat: beat 1 → "1", "1e", "1+", "1a" ; beat 2 → "2", "2e", "2+", "2a"; ...
For eighth: "1", "1+", "2", "2+", ...
For 6/8 sixteenth: beats 1–6, each with subdivisions e/+/a (or just 1/2 for eighth).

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
- **onSave()**: builds payload from form + pattern signal; calls `exerciseService.create()` or `.update()`. On success: navigate to `/exercises`.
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
}
```

## i18n keys

| Key                                     | Spanish                   |
| --------------------------------------- | ------------------------- |
| `exercise.strumming.new_title`          | Nuevo ejercicio — Rasgueo |
| `exercise.section.strumming`            | Rasgueo                   |
| `exercise.strumming.time_signature`     | Compás                    |
| `exercise.strumming.subdivision`        | Subdivisión               |
| `exercise.strumming.bars`               | Compases                  |
| `exercise.strumming.generation_mode`    | Modo de generación        |
| `exercise.strumming.repetitions`        | Repeticiones              |
| `exercise.strumming.add_variation`      | Añadir variación          |
| `exercise.strumming.stroke.down`        | Abajo                     |
| `exercise.strumming.stroke.up`          | Arriba                    |
| `exercise.strumming.stroke.muted`       | Apagado                   |
| `exercise.strumming.stroke.accent_down` | Acento abajo              |
| `exercise.strumming.stroke.accent_up`   | Acento arriba             |
| `exercise.strumming.stroke.rest`        | Silencio                  |

## Validation

- `{ key: 'validation.exercise.name_required', fieldId: 'field-name' }` — name vacío
- `{ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' }` — difficulty null
- `{ key: 'validation.exercise.categories_required', fieldId: 'field-categories' }` — sin categorías
