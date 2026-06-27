# ScaleFingeringEditorDialog

## Metadata

- **Type**: dialog
- **Selector**: `app-scale-fingering-editor-dialog`
- **File**: `frontend/src/app/infrastructure/library/scale-fingering-editor-dialog.component.ts`
- **Usado desde**: `library-scale-detail-page.component.ts`

## Purpose

Diálogo para crear y editar una ScaleFingering. Muestra una cuadrícula del mástil interactiva donde el usuario hace clic en intersecciones cuerda/traste para añadir o eliminar posiciones. Al hacer clic en una posición existente se selecciona y aparece un panel de control inline para marcarla como tónica y asignar número de dedo.

## Inputs / Outputs

```ts
@Input() visible: boolean = false
@Output() visibleChange = new EventEmitter<boolean>()     // banana-in-a-box

@Input() scaleId: string | undefined                       // ID de la escala padre
@Input() scaleFingering: ScaleFingering | null = null      // null = crear, objeto = editar
@Input() scaleIntervals: number[] | undefined              // offsets para display de notas (futuro uso)
@Output() saved = new EventEmitter<void>()                 // emite tras guardar con éxito
```

## State (interno)

- `form: FormGroup` con controles:
  - `label: FormControl<string>` — requerido, min 1
  - `startFret: FormControl<number>` — requerido, 0–17, default 0
  - `fretSpan: FormControl<number>` — requerido, 3–8, default 5
- `positions = signal<PositionDraft[]>([])` — posiciones activas
- `selectedPosition = signal<PositionDraft | null>(null)` — posición seleccionada para editar sus atributos
- `isTouched = signal(false)`
- `pendingValidations = computed<ValidationItem[]>(...)`
- `visibleFrets = computed<number[]>(...)` — array de números de traste del `startFret` hasta `startFret + fretSpan - 1`

```ts
interface PositionDraft {
  string: number // 1–6
  fret: number
  isRoot: boolean
  finger?: 1 | 2 | 3 | 4
}

const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'] as const // strings 1–6 en orden de la UI
const FRET_MARKERS = [3, 5, 7, 9, 12, 15, 17, 19, 21] as const
```

## Template

```
p-dialog
  [visible]="visible"
  (visibleChange)="close()"
  [modal]="true"
  [draggable]="false"
  [resizable]="false"
  [header]="isEditMode ? ('scale.fingering.edit_title' | translate) : ('scale.fingering.new_title' | translate)"
  styleClass="fingering-editor-dialog"
  [style]="{ width: '680px', maxWidth: '96vw' }"

  // Contenido del diálogo
  div.dialog-body

    // Fila de configuración del mástil
    div.fretboard-config
      div.config-field
        label.config-label for="field-start-fret"
          → 'scale.fingering.field.start_fret' | translate
        p-inputnumber id="field-start-fret"
          [formControl]="form.controls.startFret"
          [min]="0" [max]="17"
          [showButtons]="true"
          (onInput)="isTouched.set(true)"

      div.config-field
        label.config-label for="field-fret-span"
          → 'scale.fingering.field.fret_span' | translate
        p-inputnumber id="field-fret-span"
          [formControl]="form.controls.fretSpan"
          [min]="3" [max]="8"
          [showButtons]="true"
          (onInput)="isTouched.set(true)"

    // Cuadrícula del mástil
    div.fretboard-grid
      // Cabecera: etiquetas de traste
      div.fret-header
        div.string-label-spacer           // espacio para alinear con etiquetas de cuerda
        @for fret of visibleFrets(); track fret
          div.fret-label [class.fret-label--marker]="isFretMarker(fret)"
            → fret === 0 ? '' : fret

      // Cuerda 1 (e4 aguda) → Cuerda 6 (E2 grave)
      @for s of [1,2,3,4,5,6]; track s
        div.string-row
          span.string-label → stringName(s)  // 'e', 'B', 'G', 'D', 'A', 'E'
          @for fret of visibleFrets(); track fret
            div.fret-cell
              [class.fret-cell--nut]="fret === 0"
              [class.fret-cell--marker]="isFretMarker(fret)"
              (click): onCellClick(s, fret)
              // Marcador de traste (punto) bajo la celda — filas 3 y 6
              @if s === 6 && isFretMarker(fret)
                span.fret-dot [class.fret-dot--double]="fret === 12"

              @let pos = positionAt(s, fret)
              @if pos
                button.position-dot type="button"
                  [class.position-dot--root]="pos.isRoot"
                  [class.position-dot--selected]="isSelected(pos)"
                  [attr.aria-label]="positionAriaLabel(pos)"
                  (click)="$event.stopPropagation(); onPositionClick(pos)"
                  // Contenido: número de dedo o 'R' para tónica
                  @if pos.isRoot
                    → 'R'
                  @else if pos.finger
                    → pos.finger
                  // Sin etiqueta si no tiene dedo ni es raíz

    // Panel de control de la posición seleccionada
    @if selectedPosition()
      div.position-controls
        span.position-controls__label → 'scale.fingering.position_controls' | translate
        // Toggle tónica
        p-togglebutton
          [formControl]="isRootControl"
          [onLabel]="'scale.fingering.is_root_on' | translate"
          [offLabel]="'scale.fingering.is_root_off' | translate"
        // Picker de dedo (1/2/3/4 + ninguno)
        div.finger-picker
          span.finger-picker__label → 'scale.fingering.finger' | translate
          div.finger-btns
            button.finger-btn type="button"
              [class.finger-btn--active]="selectedPosition().finger === undefined"
              (click): setFinger(undefined)
              → '—'
            @for f of [1,2,3,4]; track f
              button.finger-btn type="button"
                [class.finger-btn--active]="selectedPosition().finger === f"
                (click): setFinger(f)
                → f

    // Campo de etiqueta
    div.label-field
      p-floatlabel
        input pInputText id="field-label"
          [formControl]="form.controls.label"
          (input): isTouched.set(true)
        label for="field-label"
          → 'scale.fingering.field.label' | translate

    // Validation summary
    @if isTouched() && form.invalid
      app-validation-summary [items]="pendingValidations()"

  // Footer del diálogo
  ng-template #footer
    div.dialog-footer
      p-button severity="secondary"
        [label]: 'action.cancel' | translate
        (onClick): close()
      p-button severity="primary"
        [label]: 'action.save' | translate
        [disabled]: form.invalid || positions().length === 0
        (onClick): onSave()
```

## Interactions

- **ngOnChanges (scaleFingering)**: cuando el input cambia, llama `initForm()`.
- **initForm()**:
  - Si `scaleFingering` no es null (edición): `form.patchValue({ label: scaleFingering.label, startFret: scaleFingering.startFret, fretSpan: scaleFingering.fretSpan })` + `positions.set([...scaleFingering.positions])`.
  - Si es null (creación): resetea form a valores por defecto (`label: ''`, `startFret: 0`, `fretSpan: 5`) + `positions.set([])`.
  - `isTouched.set(false)` + `selectedPosition.set(null)`.

- **visibleFrets** (computed): `Array.from({ length: form.controls.fretSpan.value }, (_, i) => form.controls.startFret.value + i)`.

- **positionAt(string, fret)**: `positions().find(p => p.string === string && p.fret === fret) ?? null`.

- **isSelected(pos)**: `selectedPosition()?.string === pos.string && selectedPosition()?.fret === pos.fret`.

- **isFretMarker(fret)**: `FRET_MARKERS.includes(fret)`.

- **onCellClick(s, fret)**:
  - Si hay una posición en esa celda → no hace nada (el click en la posición lo maneja `onPositionClick`).
  - Si la celda está vacía → añade `{ string: s, fret, isRoot: false }` a `positions` + selecciona la nueva posición + `isTouched.set(true)`.

- **onPositionClick(pos)**:
  - Si la posición ya está seleccionada → deselecciona (`selectedPosition.set(null)`).
  - Si no → selecciona (`selectedPosition.set(pos)`). Sincroniza `isRootControl` con `pos.isRoot`.

- **isRootControl**: `FormControl<boolean>` standalone (no parte del formulario principal). Cuando cambia → actualiza `pos.isRoot` en el array `positions`.

- **setFinger(f | undefined)**: actualiza `finger` en la `selectedPosition` dentro del array `positions`.

- **close()**: `visibleChange.emit(false)` + `selectedPosition.set(null)`.

- **onSave()**:
  - Si `form.invalid || positions().length === 0` → no hace nada.
  - Construye `payload: ScaleFingeringPayload = { label, startFret, fretSpan, positions: [...positions()] }`.
  - Modo creación: `ScaleService.createFingering(scaleId, payload)`.
  - Modo edición: `ScaleService.updateFingering(scaleId, scaleFingering.id, payload)`.
  - En éxito: `saved.emit()` + `close()`.
  - En error: `MessageService.add({ severity: 'error', summary: t.instant('scale.fingering.save_error') })`.

- **positionAriaLabel(pos)**: `STRING_NAMES[pos.string - 1] + ' traste ' + pos.fret + (pos.isRoot ? ' (tónica)' : '') + (pos.finger ? ' dedo ' + pos.finger : '')`.

## Layout

`max-width: 680px; padding: 16px 0;`

```
div.dialog-body                   // display: flex; flex-direction: column; gap: 20px;
  div.fretboard-config            // display: flex; gap: 16px;
  div.fretboard-grid              // CSS grid del mástil
  div.position-controls           // barra de control inline (condicional)
  div.label-field                 // full-width al fondo
```

### Fretboard grid layout

La cuadrícula del mástil es un CSS grid con:

- Columna 0: etiquetas de cuerda (`.string-label`), ancho fijo 24px
- Columnas 1…fretSpan: celdas de traste, ancho mínimo 40px

Cada `.string-row` es `display: contents` — sus hijos son celdas del mismo grid.

```css
.fretboard-grid {
  display: grid;
  grid-template-columns: 24px repeat(var(--fret-span, 5), minmax(40px, 1fr));
  grid-template-rows: auto repeat(6, 48px); /* cabecera + 6 cuerdas */
}
```

Las cuerdas se renderizan como líneas horizontales (`:before` del `.string-row`) sobre el grid.

## Responsive

| Elemento            | Móvil (< 480px)             | Escritorio (≥ 480px)        |
| ------------------- | --------------------------- | --------------------------- |
| `.fret-cell`        | `minmax(32px, 1fr)`         | `minmax(40px, 1fr)`         |
| `.position-dot`     | `width: 28px; height: 28px` | `width: 36px; height: 36px` |
| `.fretboard-config` | `flex-direction: column`    | `flex-direction: row`       |
| Diálogo             | `width: 96vw`               | `width: 680px`              |

## Empty states

- **Sin posiciones al intentar guardar**: botón guardar permanece deshabilitado mientras `positions().length === 0`.

## CSS classes

```css
/* Dialog body */
.dialog-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 0 4px;
}
/* Config row */
.fretboard-config {
  display: flex;
  gap: 16px;
  align-items: flex-end;
}
.config-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.config-label {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
/* Fretboard grid */
.fretboard-grid {
  display: grid;
  grid-template-columns: 24px repeat(var(--fret-span, 5), minmax(40px, 1fr));
  gap: 0;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  overflow: hidden;
  background: var(--surface-ground);
}
.fret-header {
  display: contents;
}
.string-label-spacer {
  grid-column: 1;
  grid-row: 1;
}
.fret-label {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  font-weight: 600;
  border-bottom: 1px solid var(--surface-border);
}
.fret-label--marker {
  color: var(--primary-color);
}
.string-row {
  display: contents;
}
.string-label {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--text-color-secondary);
  font-family: 'Courier New', monospace;
  border-right: 1px solid var(--surface-border);
}
.fret-cell {
  position: relative;
  height: 48px;
  border-right: 1px solid var(--surface-border);
  border-bottom: 1px solid var(--surface-border);
  cursor: crosshair;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.1s;
}
.fret-cell:hover {
  background: var(--surface-hover);
}
.fret-cell--nut {
  border-right: 3px solid var(--text-color); /* cejilla/ceja */
}
.fret-dot {
  position: absolute;
  bottom: 3px;
  left: 50%;
  transform: translateX(-50%);
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-color-secondary);
  opacity: 0.4;
  pointer-events: none;
}
.fret-dot--double {
  /* Traste 12: dos puntos usando before/after */
  background: transparent;
}
.fret-dot--double::before,
.fret-dot--double::after {
  content: '';
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-color-secondary);
  opacity: 0.4;
  top: 0;
}
.fret-dot--double::before {
  left: -5px;
}
.fret-dot--double::after {
  left: 5px;
}
/* Posición activa */
.position-dot {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--text-color-secondary);
  color: var(--primary-color-text);
  font-size: 12px;
  font-weight: 700;
  font-family: inherit;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
  transition:
    transform 0.1s,
    background 0.15s;
}
.position-dot:hover {
  transform: scale(1.1);
}
.position-dot--root {
  background: var(--primary-color);
  color: var(--primary-color-text);
}
.position-dot--selected {
  box-shadow:
    0 0 0 2px #fff,
    0 0 0 4px var(--primary-color);
}
/* Panel de control de posición seleccionada */
.position-controls {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 12px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  flex-wrap: wrap;
}
.position-controls__label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  flex-shrink: 0;
}
.finger-picker {
  display: flex;
  align-items: center;
  gap: 8px;
}
.finger-picker__label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}
.finger-btns {
  display: flex;
  gap: 4px;
}
.finger-btn {
  width: 32px;
  height: 28px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.finger-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 20%, transparent);
  color: var(--primary-color);
}
/* Label field */
.label-field {
  display: flex;
  flex-direction: column;
}
/* Dialog footer */
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 480px) {
  .fretboard-config {
    flex-direction: column;
  }
  .fretboard-grid {
    grid-template-columns: 24px repeat(var(--fret-span, 5), minmax(32px, 1fr));
    grid-template-rows: auto repeat(6, 40px);
  }
  .position-dot {
    width: 28px;
    height: 28px;
    font-size: 11px;
  }
}
```

## i18n keys

| Key                                 | Spanish                        |
| ----------------------------------- | ------------------------------ |
| `scale.fingering.new_title`         | Nueva digitación               |
| `scale.fingering.edit_title`        | Editar digitación              |
| `scale.fingering.field.label`       | Nombre de la digitación        |
| `scale.fingering.field.start_fret`  | Traste inicial                 |
| `scale.fingering.field.fret_span`   | Traste span                    |
| `scale.fingering.position_controls` | Posición seleccionada          |
| `scale.fingering.is_root_on`        | Tónica                         |
| `scale.fingering.is_root_off`       | No es tónica                   |
| `scale.fingering.finger`            | Dedo                           |
| `scale.fingering.save_error`        | Error al guardar la digitación |
| `action.save`                       | Guardar                        |
| `action.cancel`                     | Cancelar                       |

## Validation

| Key                                         | fieldId       | Condición                                                                              |
| ------------------------------------------- | ------------- | -------------------------------------------------------------------------------------- |
| `validation.scale_fingering.label_required` | `field-label` | `form.controls.label.value` vacío o solo espacios                                      |
| `validation.scale_fingering.no_positions`   | —             | `positions().length === 0` (sin fieldId — el botón guardar también está deshabilitado) |
