# StrummingPatternFormComponent

## Metadata

- **Type**: component (shared form, no route)
- **Selector**: `app-strumming-pattern-form`
- **File**: `frontend/src/app/infrastructure/library/strumming-pattern-form.component.ts`
- **Utils**: `frontend/src/app/infrastructure/library/strumming-pattern-form.utils.ts`

## Purpose

Componente compartido que renderiza los campos de un `StrummingPattern`. Se usa en dos contextos:

1. **Página de biblioteca** (`/library/strumming-patterns/new` y `/library/strumming-patterns/:id/edit`) como formulario principal.
2. **Formulario de ejercicio strumming** cuando el usuario elige crear un nuevo patrón inline en lugar de seleccionar uno existente de la biblioteca.

## Inputs / Outputs

| Name        | Type                 | Required | Description                              |
| ----------- | -------------------- | -------- | ---------------------------------------- |
| `[form]`    | `FormGroup`          | yes      | FormGroup con los controles del patrón   |
| `(touched)` | `EventEmitter<void>` | no       | Emitido al hacer blur en el campo nombre |

## Controles del formulario (utils)

El formulario padre debe incluir los controles de `createStrummingPatternFormControls()`:

```typescript
form = new FormGroup({
  ...createStrummingPatternFormControls(),
})
```

`createStrummingPatternFormControls()` retorna:

| Control          | Tipo                         | Validators            | Valor inicial |
| ---------------- | ---------------------------- | --------------------- | ------------- |
| `name`           | `FormControl<string>`        | `Validators.required` | `''`          |
| `timeSignature`  | `FormControl<string>`        | `Validators.required` | `'4/4'`       |
| `subdivision`    | `FormControl<string>`        | `Validators.required` | `'sixteenth'` |
| `bars`           | `FormControl<number>`        | `Validators.required` | `1`           |
| `generationMode` | `FormControl<string>`        | `Validators.required` | `'fixed'`     |
| `pattern`        | `FormControl<PatternCell[]>` | —                     | `[]`          |

`extractStrummingPatternPayload(form)` mapea los controles al payload REST.

## Types

```typescript
type StrokeType = 'down' | 'up' | 'muted' | 'accent_down' | 'accent_up' | 'rest'

interface PatternCell {
  beat: number // zero-based index en el grid
  stroke: StrokeType
}

interface GridCell {
  index: number
  beatLabel: string
  stroke: StrokeType | null
  isBeatStart: boolean
}
```

## State (interno)

- `gridCells = computed<GridCell[]>(...)` — derivado de `timeSignature`, `subdivision`, `bars`
- Actualización reactiva: el grid se recalcula cada vez que cambian los controles de estructura

## Template

```
div.strumming-pattern-form

  // Nombre
  p-floatlabel
    input pInputText id="field-pattern-name"
      [formControl]: ctrl('name')
      (blur): touched.emit()
      style: "width: 100%"
    label for="field-pattern-name": i18n: 'library.strumming_pattern.field.name'

  // Fila: compás + subdivisión + barras
  div.fields-compact-row
    div.field
      label for="field-time-signature": i18n: 'exercise.strumming.time_signature'
      p-selectbutton id="field-time-signature"
        [options]: TIME_SIGNATURE_OPTIONS
        [formControl]: ctrl('timeSignature')

    div.field
      label for="field-subdivision": i18n: 'exercise.strumming.subdivision'
      p-selectbutton id="field-subdivision"
        [options]: SUBDIVISION_OPTIONS
        [formControl]: ctrl('subdivision')

    div.field
      label for="field-bars": i18n: 'exercise.strumming.bars'
      p-inputnumber id="field-bars"
        [formControl]: ctrl('bars')
        [min]: 1 [max]: 8 [showButtons]: true [step]: 1

  // Modo de generación
  div.field
    label for="field-generation-mode": i18n: 'exercise.strumming.generation_mode'
    p-selectbutton id="field-generation-mode"
      [options]: GENERATION_MODE_OPTIONS
      [formControl]: ctrl('generationMode')

  // Grid del patrón (solo cuando generationMode === 'fixed')
  @if ctrl('generationMode').value === 'fixed'
    div.pattern-grid-wrap
      div.pattern-grid
        [style]: "grid-template-columns: repeat(" + cellsPerBar() + ", minmax(36px,1fr))"
        @for cell of gridCells(); track cell.index
          button.grid-cell type="button"
            [class.grid-cell--beat-start]: cell.isBeatStart
            [class.grid-cell--active]: cell.stroke !== null
            [class]: 'stroke-' + (cell.stroke ?? 'rest')
            (click): toggleCell(cell.index)
            span.beat-label {{ cell.beatLabel }}
            span.stroke-icon {{ strokeIcon(cell.stroke) }}

      div.pattern-legend
        @for entry of STROKE_LEGEND; track entry.stroke
          span.legend-item
            span.stroke-icon {{ entry.icon }}
            span {{ entry.labelKey | translate }}
```

## Constantes internas

```typescript
const TIME_SIGNATURE_OPTIONS = [
  { label: '4/4', value: '4/4' },
  { label: '3/4', value: '3/4' },
  { label: '2/4', value: '2/4' },
  { label: '6/8', value: '6/8' },
]

const SUBDIVISION_OPTIONS = [
  { label: '8ª', value: 'eighth' },
  { label: '16ª', value: 'sixteenth' },
]

const GENERATION_MODE_OPTIONS = [
  { label: 'exercise.generation.fixed' | translate, value: 'fixed' },
  { label: 'exercise.generation.random' | translate, value: 'random' },
]

const STROKE_LEGEND = [
  { stroke: 'down', icon: '↓', labelKey: 'exercise.strumming.stroke.down' },
  { stroke: 'up', icon: '↑', labelKey: 'exercise.strumming.stroke.up' },
  { stroke: 'muted', icon: '✕', labelKey: 'exercise.strumming.stroke.muted' },
  { stroke: 'accent_down', icon: '↓!', labelKey: 'exercise.strumming.stroke.accent_down' },
  { stroke: 'accent_up', icon: '↑!', labelKey: 'exercise.strumming.stroke.accent_up' },
]
```

## Lógica del grid

Idéntica a la definida en `strumming-exercise-form.spec.md` § Pattern grid logic. No duplicar — extraer a `strumming-pattern-form.utils.ts`:

- `computeGridCells(timeSignature, subdivision, bars): GridCell[]`
- `toggleCell(index, currentPattern): PatternCell[]`
- `strokeIcon(stroke): string`
- `cellsPerBar(timeSignature, subdivision): number`

## CSS classes (component-scoped)

```css
.strumming-pattern-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.fields-compact-row {
  display: grid;
  grid-template-columns: auto auto auto;
  gap: 16px;
  align-items: end;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pattern-grid-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pattern-grid {
  display: grid;
  gap: 4px;
}

.grid-cell {
  min-height: 56px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: var(--surface-ground);
  gap: 2px;
}

.grid-cell--beat-start {
  border-left: 2px solid var(--primary-color);
}
.grid-cell--active {
  background: var(--primary-50);
}
.stroke-down,
.stroke-accent_down {
  color: var(--primary-color);
}
.stroke-up,
.stroke-accent_up {
  color: var(--green-500);
}
.stroke-muted {
  color: var(--text-color-secondary);
}

.beat-label {
  font-size: 10px;
  color: var(--text-color-secondary);
}
.stroke-icon {
  font-size: 18px;
  font-weight: bold;
}

.pattern-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .fields-compact-row {
    grid-template-columns: 1fr;
  }
}
```

## Uso en página de biblioteca

```html
<!-- /library/strumming-patterns/new -->
<app-strumming-pattern-form [form]="form" (touched)="isTouched.set(true)" />
```

## Uso inline en formulario de ejercicio

```html
<!-- Dentro de strumming-exercise-form, cuando el usuario crea un patrón nuevo -->
<app-strumming-pattern-form [form]="newPatternForm" (touched)="isTouched.set(true)" />
```

## i18n keys

| Key                                     | Spanish            |
| --------------------------------------- | ------------------ |
| `library.strumming_pattern.field.name`  | Nombre del patrón  |
| `exercise.strumming.time_signature`     | Compás             |
| `exercise.strumming.subdivision`        | Subdivisión        |
| `exercise.strumming.bars`               | Compases           |
| `exercise.strumming.generation_mode`    | Modo de generación |
| `exercise.generation.fixed`             | Definido           |
| `exercise.generation.random`            | Aleatorio          |
| `exercise.strumming.stroke.down`        | Abajo              |
| `exercise.strumming.stroke.up`          | Arriba             |
| `exercise.strumming.stroke.muted`       | Silenciado         |
| `exercise.strumming.stroke.accent_down` | Acento abajo       |
| `exercise.strumming.stroke.accent_up`   | Acento arriba      |
