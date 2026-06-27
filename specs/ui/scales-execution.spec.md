# ScalesExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-scales-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/scales-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'scales'`

## Purpose

Componente de ejecución del tipo `scales`. Muestra el diagrama SVG de la(s) digitación(es) de la escala con el `displayMode` configurado (vacío, nota, grado o dedo). El usuario practica manualmente y valora la sesión al terminar. No hay evaluación automática — el criterio de éxito es `free` o lo confirma el usuario.

## Inputs / Outputs

```ts
@Input() payload: ScalesPayload
@Input() scale: ScaleWithFingerings        // cargado por el padre a partir de payload.scaleId
@Input() successCriterion: SuccessCriterion
@Output() criterionResult = new EventEmitter<{ met: boolean }>()
```

## State (interno)

- `activeDisplayMode = signal<DisplayMode>('note')` — inicializado desde `payload.displayMode`; cambiable durante la sesión sin persistir
- `activeFingering = signal<ScaleFingering | null>(null)` — digitación mostrada actualmente; null si se muestran todas
- `fingeringIndex = signal(0)` — índice dentro del array de fingerings al navegar
- `sessionStarted = signal(false)`
- `phase = signal<'practice' | 'rating'>('practice')`

```ts
type DisplayMode = 'empty' | 'note' | 'interval' | 'finger'
```

## Template

```
div.scales-execution

  // CABECERA — nombre + dirección + controles
  div.scales-header
    div.scales-header__info
      h2.scale-name → scale.name
      span.scale-direction
        → ('exercise.scales.direction.' + payload.direction) | translate

    // Controles de visualización
    div.scales-header__controls
      // Toggle displayMode
      p-selectbutton
        [options]="displayModeOptions"
        [(ngModel)]="activeDisplayModeValue"
        (onChange): activeDisplayMode.set($event.value)

  // NAVEGACIÓN DE DIGITACIONES (si hay más de una y no se ha fijado una sola)
  @if fingeringsToShow().length > 1
    div.fingering-nav
      p-button [text] icon="pi pi-chevron-left"
        [disabled]="fingeringIndex() === 0"
        (onClick): prevFingering()
      span.fingering-nav__label
        → fingeringsToShow()[fingeringIndex()].label
        + ' (' + (fingeringIndex() + 1) + '/' + fingeringsToShow().length + ')'
      p-button [text] icon="pi pi-chevron-right"
        [disabled]="fingeringIndex() === fingeringsToShow().length - 1"
        (onClick): nextFingering()

  // DIAGRAMA SVG DE LA DIGITACIÓN
  @if fingeringsToShow().length > 0
    div.fingering-diagram
      app-scale-fingering-svg
        [fingering]="fingeringsToShow()[fingeringIndex()]"
        [scaleIntervals]="scale.scaleTypeIntervals"
        [displayMode]="activeDisplayMode()"

    @if payload.direction !== 'ascending'
      // Flecha indicadora de dirección
      div.direction-indicator
        @if payload.direction === 'both'
          span → '↑↓'
        @if payload.direction === 'descending'
          span → '↓'

  // Sin digitaciones
  @if fingeringsToShow().length === 0
    p-message severity="info"
      [text]: 'exercise.scales.execution.no_fingerings' | translate

  // Información adicional: BPM base del ejercicio (si aplica)
  @if payload.bpm
    div.bpm-reminder
      i.pi.pi-wave-pulse
      span → payload.bpm + ' bpm'

  // FASE PRÁCTICA — botón para terminar
  @if phase() === 'practice'
    div.practice-actions
      p-button severity="primary" styleClass="w-full"
        [label]: 'exercise.scales.execution.finish' | translate
        (onClick): phase.set('rating')

  // FASE VALORACIÓN — el usuario indica si cumplió el criterio
  @if phase() === 'rating'
    div.rating-panel
      @if successCriterion.type === 'free'
        // Mostrar el texto del criterio para referencia
        div.criterion-text
          span.rich-text [innerHTML]="successCriterion.text"
        // Botones: Sí / No
        div.rating-actions
          p-button severity="danger" icon="pi pi-times"
            [label]: 'exercise.scales.execution.not_met' | translate
            (onClick): emitResult(false)
          p-button severity="success" icon="pi pi-check"
            [label]: 'exercise.scales.execution.met' | translate
            (onClick): emitResult(true)
      @else
        // Criterio estructurado — el usuario confirma si lo consiguió
        div.criterion-structured
          span → criterionDescription()
          div.rating-actions
            p-button severity="danger" icon="pi pi-times"
              [label]: 'exercise.scales.execution.not_met' | translate
              (onClick): emitResult(false)
            p-button severity="success" icon="pi pi-check"
              [label]: 'exercise.scales.execution.met' | translate
              (onClick): emitResult(true)
```

## Interactions

- **ngOnInit**:
  - `activeDisplayMode.set(payload.displayMode)`.
  - `fingeringIndex.set(0)`.
  - `sessionStarted.set(true)`.

- **fingeringsToShow** (computed):
  - Si `payload.scaleFingerId !== null` → `[scale.fingerings.find(f => f.id === payload.scaleFingerId)]` (o array vacío si no se encuentra).
  - Si `payload.scaleFingerId === null` → `scale.fingerings` (todas en orden).

- **displayModeOptions**:

  ```ts
  ;[
    { value: 'empty', label: t.instant('exercise.scales.display_mode.empty') },
    { value: 'note', label: t.instant('exercise.scales.display_mode.note') },
    { value: 'interval', label: t.instant('exercise.scales.display_mode.interval') },
    { value: 'finger', label: t.instant('exercise.scales.display_mode.finger') },
  ]
  ```

- **activeDisplayModeValue**: getter/setter que lee y escribe `activeDisplayMode()` — necesario para `[(ngModel)]` con `p-selectbutton`.

- **prevFingering()**: `fingeringIndex.update(i => Math.max(0, i - 1))`.

- **nextFingering()**: `fingeringIndex.update(i => Math.min(fingeringsToShow().length - 1, i + 1))`.

- **criterionDescription** (computed): texto legible del criterio; e.g. `"Objetivo: 3 repeticiones correctas"` para `repetitions` con target 3.

- **emitResult(met)**: `criterionResult.emit({ met })`.

## Layout

Columna única. `display: flex; flex-direction: column; gap: 20px;`

`.scales-header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap;`

`.fingering-nav`: `display: flex; align-items: center; justify-content: center; gap: 12px;`

`.fingering-diagram`: `max-width: 360px; margin: 0 auto;` — centrado; el SVG ocupa todo el ancho del contenedor.

`.rating-actions`: `display: flex; gap: 12px; justify-content: center; margin-top: 12px;`

## Responsive

| Elemento                       | Móvil (< 480px)          | Escritorio (≥ 480px)  |
| ------------------------------ | ------------------------ | --------------------- |
| `.scales-header`               | `flex-direction: column` | `flex-direction: row` |
| `p-selectbutton` (displayMode) | 2×2 grid                 | fila de 4             |
| `.fingering-diagram`           | `max-width: 100%`        | `max-width: 360px`    |
| `.rating-actions`              | `flex-direction: column` | `flex-direction: row` |

## CSS classes

```css
.scales-execution {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.scales-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.scales-header__info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.scale-name {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
  margin: 0;
}
.scale-direction {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}
.scales-header__controls {
}
.fingering-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.fingering-nav__label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color);
  min-width: 160px;
  text-align: center;
}
.fingering-diagram {
  max-width: 360px;
  margin: 0 auto;
  width: 100%;
}
.direction-indicator {
  text-align: center;
  font-size: var(--text-xl);
  color: var(--text-color-secondary);
  margin-top: -8px;
}
.bpm-reminder {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  justify-content: center;
}
.practice-actions {
  display: flex;
  justify-content: center;
}
.rating-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
}
.criterion-text {
  font-size: var(--text-sm);
  color: var(--text-color);
}
.criterion-structured {
  font-size: var(--text-sm);
  color: var(--text-color);
}
.rating-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 8px;
}

@media (max-width: 479px) {
  .scales-header {
    flex-direction: column;
  }
  .fingering-diagram {
    max-width: 100%;
  }
  .rating-actions {
    flex-direction: column;
  }
}
```

## i18n keys

| Key                                       | Spanish                                                       |
| ----------------------------------------- | ------------------------------------------------------------- |
| `exercise.scales.execution.finish`        | Terminar práctica                                             |
| `exercise.scales.execution.met`           | Lo conseguí                                                   |
| `exercise.scales.execution.not_met`       | No lo conseguí                                                |
| `exercise.scales.execution.no_fingerings` | Esta escala no tiene digitaciones. Añádelas en la biblioteca. |
| `exercise.scales.display_mode.empty`      | Vacío                                                         |
| `exercise.scales.display_mode.note`       | Nota                                                          |
| `exercise.scales.display_mode.interval`   | Grado                                                         |
| `exercise.scales.display_mode.finger`     | Dedo                                                          |
| `exercise.scales.direction.ascending`     | Ascendente                                                    |
| `exercise.scales.direction.descending`    | Descendente                                                   |
| `exercise.scales.direction.both`          | Ambas                                                         |

## Validation

Sin formulario. La evaluación es manual — el usuario pulsa "Lo conseguí" o "No lo conseguí".
