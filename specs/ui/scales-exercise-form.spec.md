# ScalesExerciseForm

## Metadata

- **Type**: component (sección dentro del formulario de ejercicio)
- **Selector**: `app-scales-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercise-types/scales-exercise-form.component.ts`
- **Usado desde**: formulario de creación/edición de ejercicio cuando `exercise.typeId === 'scales'`

## Purpose

Sección de configuración específica del tipo `scales`. Permite seleccionar una Escala de la biblioteca (no inline — enlace a `/library/scales`), opcionalmente una digitación específica, el modo de visualización por defecto y la dirección de práctica.

## Inputs / Outputs

```ts
@Input() payload: ScalesPayload | null = null   // null en creación
@Output() payloadChange = new EventEmitter<ScalesPayload>()

interface ScalesPayload {
  version: 1
  scaleId: string
  scaleFingerId: string | null      // null = practicar todas las digitaciones
  displayMode: 'empty' | 'note' | 'interval' | 'finger'
  direction: 'ascending' | 'descending' | 'both'
}
```

## State (interno)

- `allScales = signal<ScaleSummary[]>([])` — escalas disponibles
- `selectedScale = signal<ScaleWithFingerings | null>(null)` — escala cargada con sus digitaciones
- `loading = signal(false)`
- `form: FormGroup` con controles:
  - `scaleId: FormControl<string | null>` — requerido
  - `scaleFingerId: FormControl<string | null>` — opcional (null = todas)
  - `displayMode: FormControl<'empty' | 'note' | 'interval' | 'finger'>` — requerido, default 'note'
  - `direction: FormControl<'ascending' | 'descending' | 'both'>` — requerido, default 'both'
- `scaleService = inject(ScaleService)`
- `router = inject(Router)`
- `t = inject(TranslateService)`

```ts
interface ScaleSummary {
  id: string
  name: string // "{root} {scaleTypeName}"
  root: string
  scaleTypeName: string
  fingeringCount: number
}

interface ScaleWithFingerings extends ScaleSummary {
  fingerings: Array<{ id: string; label: string }>
}
```

## Template

```
div.scales-form [formGroup]="form"

  @if loading()
    p-skeleton height="44px" styleClass="w-full"
    p-skeleton height="44px" styleClass="w-full"

  @else

    // Selector de escala + enlace a biblioteca
    div.field
      label.field-label for="field-scale"
        → 'exercise.scales.field.scale' | translate
      div.scale-picker-row
        p-select id="field-scale"
          [options]="allScales()"
          [formControl]="form.controls.scaleId"
          optionLabel="name"
          optionValue="id"
          [placeholder]="'exercise.scales.scale_placeholder' | translate"
          styleClass="scale-select"
          [filter]="true"
          filterBy="name"
          (onChange): onScaleSelected($event)
        p-button [text] severity="secondary" icon="pi pi-external-link"
          [pTooltip]: 'exercise.scales.go_to_library' | translate
          tooltipPosition="top"
          (onClick): router.navigate(['/library/scales'])

    // Selector de digitación (solo si hay una escala seleccionada con fingerings)
    @if selectedScale() && selectedScale().fingerings.length > 0
      div.field
        label.field-label for="field-fingering"
          → 'exercise.scales.field.fingering' | translate
        p-select id="field-fingering"
          [options]="fingeringOptions()"    // [{ id: null, label: 'Todas' }, ...fingerings]
          [formControl]="form.controls.scaleFingerId"
          optionLabel="label"
          optionValue="id"
          (onChange): emitPayload()

    // Sin digitaciones disponibles (informativo)
    @if selectedScale() && selectedScale().fingerings.length === 0
      p-message severity="info"
        [text]: 'exercise.scales.no_fingerings' | translate

    // Modo de visualización
    @if form.controls.scaleId.value
      div.field
        label.field-label → 'exercise.scales.field.display_mode' | translate
        p-selectbutton
          [options]="displayModeOptions"
          [formControl]="form.controls.displayMode"
          optionLabel="label"
          optionValue="value"
          (onChange): emitPayload()

      // Dirección
      div.field
        label.field-label → 'exercise.scales.field.direction' | translate
        p-selectbutton
          [options]="directionOptions"
          [formControl]="form.controls.direction"
          optionLabel="label"
          optionValue="value"
          (onChange): emitPayload()

    // Sin escala seleccionada
    @if !form.controls.scaleId.value && !loading()
      p-message severity="info"
        [text]: 'exercise.scales.no_scale_selected' | translate
```

## Interactions

- **ngOnInit**: `loadScales()` + si `payload` no es null → `patchForm(payload)`.

- **loadScales()**: `ScaleService.getAll()` → `allScales.set(result)`. `loading` true durante la llamada. Si hay `payload.scaleId`, también llama `loadScaleWithFingerings(payload.scaleId)`.

- **patchForm(payload)**: `form.patchValue({ scaleId: payload.scaleId, scaleFingerId: payload.scaleFingerId, displayMode: payload.displayMode, direction: payload.direction })`.

- **onScaleSelected(event)**:
  - `form.controls.scaleFingerId.setValue(null)`.
  - `loadScaleWithFingerings(event.value)`.
  - `emitPayload()`.

- **loadScaleWithFingerings(id)**: `ScaleService.getById(id)` → `selectedScale.set(result)`.

- **fingeringOptions** (computed):

  ```ts
  ;[
    { id: null, label: t.instant('exercise.scales.all_fingerings') },
    ...(selectedScale()?.fingerings ?? []),
  ]
  ```

- **displayModeOptions**:

  ```ts
  ;[
    { value: 'empty', label: t.instant('exercise.scales.display_mode.empty') },
    { value: 'note', label: t.instant('exercise.scales.display_mode.note') },
    { value: 'interval', label: t.instant('exercise.scales.display_mode.interval') },
    { value: 'finger', label: t.instant('exercise.scales.display_mode.finger') },
  ]
  ```

- **directionOptions**:

  ```ts
  ;[
    { value: 'ascending', label: t.instant('exercise.scales.direction.ascending') },
    { value: 'descending', label: t.instant('exercise.scales.direction.descending') },
    { value: 'both', label: t.instant('exercise.scales.direction.both') },
  ]
  ```

- **emitPayload()**: si `form.controls.scaleId.value` no es null, emite:
  ```ts
  payloadChange.emit({
    version: 1,
    scaleId: form.controls.scaleId.value,
    scaleFingerId: form.controls.scaleFingerId.value,
    displayMode: form.controls.displayMode.value,
    direction: form.controls.direction.value,
  })
  ```

## Layout

Columna única, sin card propia (la card la aporta el formulario padre). `display: flex; flex-direction: column; gap: 16px;`

`.scale-picker-row`: `display: flex; align-items: center; gap: 8px;` — select con `flex: 1`, botón fijo.

## Responsive

| Elemento                       | Móvil (< 480px)   | Escritorio (≥ 480px)  |
| ------------------------------ | ----------------- | --------------------- |
| `p-selectbutton` (displayMode) | apila en 2×2      | fila única            |
| `.scale-picker-row`            | `flex-wrap: wrap` | `flex-direction: row` |

## CSS classes

```css
.scales-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.scale-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.scale-select {
  flex: 1;
}

@media (max-width: 479px) {
  .scale-picker-row {
    flex-wrap: wrap;
  }
  .scale-select {
    width: 100%;
  }
}
```

## i18n keys

| Key                                     | Spanish                                                               |
| --------------------------------------- | --------------------------------------------------------------------- |
| `exercise.scales.field.scale`           | Escala                                                                |
| `exercise.scales.scale_placeholder`     | Selecciona una escala                                                 |
| `exercise.scales.go_to_library`         | Ir a la biblioteca de escalas                                         |
| `exercise.scales.field.fingering`       | Digitación                                                            |
| `exercise.scales.all_fingerings`        | Todas las digitaciones                                                |
| `exercise.scales.no_fingerings`         | Esta escala no tiene digitaciones todavía. Añádelas en la biblioteca. |
| `exercise.scales.no_scale_selected`     | Selecciona una escala para continuar                                  |
| `exercise.scales.field.display_mode`    | Mostrar en el diagrama                                                |
| `exercise.scales.display_mode.empty`    | Vacío                                                                 |
| `exercise.scales.display_mode.note`     | Nota                                                                  |
| `exercise.scales.display_mode.interval` | Grado                                                                 |
| `exercise.scales.display_mode.finger`   | Dedo                                                                  |
| `exercise.scales.field.direction`       | Dirección                                                             |
| `exercise.scales.direction.ascending`   | Ascendente                                                            |
| `exercise.scales.direction.descending`  | Descendente                                                           |
| `exercise.scales.direction.both`        | Ambas                                                                 |

## Validation

El formulario padre considera el payload inválido si `scaleId` es null. El botón guardar del padre está deshabilitado mientras `form.controls.scaleId.value` sea null.
