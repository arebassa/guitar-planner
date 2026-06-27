# SuccessCriterionFieldComponent

## Metadata

- **Type**: component (shared field)
- **Selector**: `app-success-criterion-field`
- **File**: `frontend/src/app/infrastructure/exercises/forms/success-criterion-field.component.ts`
- **Interface**: `ControlValueAccessor` — se usa con `[formControl]="ctrl('successCriteria')"`

## Purpose

Campo reutilizable para configurar el criterio de éxito de un ejercicio. Permite elegir entre un criterio libre (texto enriquecido) o uno de los tipos estructurados (BPM objetivo, repeticiones, repeticiones seguidas). Se incluye dentro de `ExerciseFormBaseFieldsComponent`.

## Tipos de criterio

| Tipo                      | Valor almacenado                                                         | UI de ejecución                                                                                |
| ------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `free`                    | `{ version: 1, type: "free", content: "<html>" }`                        | Muestra el HTML renderizado                                                                    |
| `bpm_target`              | `{ version: 1, type: "bpm_target", bpm: 120 }`                           | Etiqueta estática: "Objetivo: 120 BPM"                                                         |
| `repetitions`             | `{ version: 1, type: "repetitions", count: 5 }`                          | Contador acumulativo + / −                                                                     |
| `consecutive_repetitions` | `{ version: 1, type: "consecutive_repetitions", count: 5 }`              | Contador con reset al fallar                                                                   |
| `checklist`               | `{ version: 1, type: "checklist", items: ["Criterio A", "Criterio B"] }` | Lista de checkboxes + botones "Lo conseguí / No lo conseguí" via `app-criteria-list-execution` |

`null` nunca se emite — el estado "sin criterio" se representa con `{ version: 1, type: "free", content: null }`.

## State (interno)

- `selectedType = signal<CriterionType>('free')` — tipo activo, inicializado a `'free'`
- `numericValue = signal<number>(1)` — valor numérico para tipos estructurados
- `editorControl = new FormControl<string | null>(null)` — contenido del editor para tipo `free`
- `checklistItems = signal<string[]>([''])` — ítems de texto para tipo `checklist`; puente entre `app-criteria-list-field` y `buildValue()`

## Template

### Fila principal (siempre visible)

```
div.criterion-row
  div.criterion-type
    label for="field-criterion-type": i18n: 'exercise.criterion.label'
    p-select id="field-criterion-type"
      [options]: criterionTypeOptions
      [(ngModel)]: selectedType  // o [formControl] interno
      optionLabel: "label"
      optionValue: "value"

  @if selectedType() !== 'free' && selectedType() !== 'checklist'
    div.criterion-value
      p-inputnumber id="field-criterion-value"
        [(ngModel)]: numericValue
        [min]: 1
        [max]: selectedType() === 'bpm_target' ? 300 : 100
        [step]: selectedType() === 'bpm_target' ? 5 : 1
        [showButtons]: true
        buttonLayout: "stacked"
        [suffix]: selectedType() === 'bpm_target' ? ' bpm' : ''
```

### Área de contenido (debajo de la fila principal)

```
@switch selectedType()
  @case 'free'
    p-editor id="field-criterion-editor"
      [formControl]: editorControl
      [style]: { height: '100px' }
      ng-template#header → toolbar completo (ver DESIGN.md § Rich text fields)

  @case 'bpm_target'
    p.criterion-hint
      i18n interpolado: 'exercise.criterion.hint.bpm_target'
      params: { bpm: numericValue() }

  @case 'repetitions'
    p.criterion-hint
      i18n interpolado: 'exercise.criterion.hint.repetitions'
      params: { count: numericValue() }

  @case 'consecutive_repetitions'
    p.criterion-hint
      i18n interpolado: 'exercise.criterion.hint.consecutive_repetitions'
      params: { count: numericValue() }

  @case 'checklist'
    app-criteria-list-field
      [(ngModel)]: checklistItemsModel
      // checklistItemsModel es una propiedad de acceso que lee/escribe checklistItems signal
```

## ControlValueAccessor

El componente implementa `ControlValueAccessor`. El valor que escribe y lee es `SuccessCriterion`:

```typescript
writeValue(criterion: SuccessCriterion | null): void {
  if (!criterion || criterion.type === 'free') {
    this.selectedType.set('free')
    this.editorControl.setValue(criterion?.content ?? null, { emitEvent: false })
  } else if (criterion.type === 'bpm_target') {
    this.selectedType.set('bpm_target')
    this.numericValue.set(criterion.bpm)
  } else if (criterion.type === 'repetitions' || criterion.type === 'consecutive_repetitions') {
    this.selectedType.set(criterion.type)
    this.numericValue.set(criterion.count)
  } else if (criterion.type === 'checklist') {
    this.selectedType.set('checklist')
    this.checklistItems.set([...criterion.items])
  }
}
```

Cada vez que cambia `selectedType`, `numericValue` o `editorControl`, el componente llama `onChange(this.buildValue())`:

```typescript
private buildValue(): SuccessCriterion {
  const type = this.selectedType()
  if (type === 'free') return { version: 1, type: 'free', content: editorValue(this.editorControl.value) }
  if (type === 'bpm_target') return { version: 1, type: 'bpm_target', bpm: this.numericValue() }
  if (type === 'checklist') return { version: 1, type: 'checklist', items: this.checklistItems() }
  return { version: 1, type, count: this.numericValue() }
}
```

(`editorValue()` normaliza `<p><br></p>` a `null`, per DESIGN.md § Rich text fields.)

## Layout

```
┌─────────────────────────────────────────────────────────┐
│ Criterio de éxito                                        │
│ [Criterio libre              ▼]                          │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ B I U S  ≡ ···                                      │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│ Criterio de éxito                                        │
│ [BPM objetivo                ▼]  [120 ↑↓] bpm           │
│ Llega a 120 BPM en el metrónomo antes de dar el          │
│ ejercicio por superado.                                  │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│ Criterio de éxito                                        │
│ [Repeticiones seguidas       ▼]  [5   ↑↓]               │
│ Haz 5 repeticiones seguidas sin error. Si fallas, el    │
│ contador vuelve a 0.                                     │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│ Criterio de éxito                                        │
│ [Lista de criterios          ▼]                          │
│  Criterio 1 _________________________ [✕]               │
│  Criterio 2 _________________________ [✕]               │
│  + Añadir criterio                                       │
└─────────────────────────────────────────────────────────┘
```

`div.criterion-row`: fila con `display: flex; align-items: flex-end; gap: 12px`. El `p-select` del tipo ocupa `flex: 1`. El `p-inputnumber` del valor (solo para `bpm_target`, `repetitions`, `consecutive_repetitions`) tiene ancho fijo. Para `checklist`, no hay `p-inputnumber` — el selector ocupa el ancho completo de la fila.

El área de contenido (editor, hint, o `app-criteria-list-field`) aparece debajo de la fila, en `flex-direction: column`.

## Responsive

| Elemento                  | Móvil (< 768px)          | Escritorio (≥ 768px)    |
| ------------------------- | ------------------------ | ----------------------- |
| `.criterion-row`          | `flex-direction: column` | `flex-direction: row`   |
| `p-inputnumber` valor     | `width: 100%`            | Ancho fijo (automático) |
| `p-editor` (free)         | `height: 100px`          | `height: 100px`         |
| `app-criteria-list-field` | columna completa         | columna completa        |

## CSS classes (component-scoped)

```css
.criterion-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.criterion-type {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.criterion-value {
  flex-shrink: 0;
}

.criterion-hint {
  margin: 4px 0 0;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  line-height: 1.4;
}

@media (max-width: 767px) {
  .criterion-row {
    flex-direction: column;
    align-items: stretch;
  }
  .criterion-value {
    width: 100%;
  }
}
```

## i18n keys

| Key                                               | Spanish                                                                           |
| ------------------------------------------------- | --------------------------------------------------------------------------------- |
| `exercise.criterion.label`                        | Criterio de éxito                                                                 |
| `exercise.criterion.type.free`                    | Criterio libre                                                                    |
| `exercise.criterion.type.bpm_target`              | BPM objetivo                                                                      |
| `exercise.criterion.type.repetitions`             | Repeticiones con éxito                                                            |
| `exercise.criterion.type.consecutive_repetitions` | Series sin fallos                                                                 |
| `exercise.criterion.type.checklist`               | Lista de criterios                                                                |
| `exercise.criterion.hint.bpm_target`              | Llega a {{bpm}} BPM en el metrónomo antes de dar el ejercicio por superado.       |
| `exercise.criterion.hint.repetitions`             | Acumula {{count}} repeticiones con éxito. Puedes fallar entre medias.             |
| `exercise.criterion.hint.consecutive_repetitions` | Haz {{count}} repeticiones seguidas sin error. Si fallas, el contador vuelve a 0. |

## Uso en ExerciseFormBaseFieldsComponent

```html
<app-success-criterion-field [formControl]="ctrl('successCriteria')" />
```

El control del formulario en `createBaseExerciseFormControls()`:

```typescript
successCriteria: new FormControl<SuccessCriterion>(
  {
    version: 1,
    type: 'free',
    content: null,
  },
  { nonNullable: true },
)
```

`extractBaseExercisePayload()` incluye `successCriteria: form.get('successCriteria')?.value`.
