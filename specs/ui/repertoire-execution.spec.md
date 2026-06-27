# RepertoireExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-repertoire-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/repertoire-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'repertoire'`

## Purpose

Componente de ejecución del tipo `repertoire`. Muestra el título, artista, sección, estado de trabajo y progreso de BPM. El usuario practica manualmente y confirma si cumplió el criterio al terminar. No hay evaluación automática.

## Inputs / Outputs

```ts
@Input() payload: RepertoirePayload
@Input() successCriterion: SuccessCriterion
@Output() criterionResult = new EventEmitter<{ met: boolean }>()

interface RepertoirePayload {
  version: 1
  title: string
  artist: string | null
  section: string | null
  status: string
  currentBpm: number | null
  targetBpm: number | null
}
```

## State (interno)

- `phase = signal<'practice' | 'rating'>('practice')`
- `bpmProgress = computed<number | null>(...)` — porcentaje 0–100; null si alguno de los BPM es null
- `t = inject(TranslateService)`

## Template

```
div.repertoire-execution

  // CABECERA — título + artista + sección
  div.repertoire-header
    h2.repertoire-title {{ payload.title }}
    @if payload.artist
      span.repertoire-artist {{ payload.artist }}
    @if payload.section
      span.repertoire-section
        i.pi.pi-tag
        {{ payload.section }}

  // ESTADO DE TRABAJO
  div.status-row
    span.status-label → 'exercise.repertoire.field.status' | translate
    p-tag [value]: statusLabel() severity="secondary"

  // PROGRESO DE BPM (solo si ambos BPM están definidos)
  @if payload.currentBpm !== null && payload.targetBpm !== null
    div.bpm-progress
      div.bpm-progress__values
        span.bpm-current {{ payload.currentBpm }}
          span.bpm-unit  bpm
        i.pi.pi-arrow-right.bpm-arrow
        span.bpm-target {{ payload.targetBpm }}
          span.bpm-unit  bpm
      p-progressbar
        [value]="bpmProgress()"
        [showValue]="false"
        styleClass="bpm-bar"

  // Solo BPM actual (sin objetivo)
  @else if payload.currentBpm !== null && payload.targetBpm === null
    div.bpm-solo
      i.pi.pi-wave-pulse
      span {{ payload.currentBpm }} bpm

  // FASE PRÁCTICA — botón terminar
  @if phase() === 'practice'
    div.practice-actions
      p-button styleClass="w-full"
        [label]: 'exercise.repertoire.execution.finish' | translate
        (onClick): phase.set('rating')

  // FASE VALORACIÓN
  @if phase() === 'rating'
    div.rating-panel
      @if successCriterion.type === 'free'
        @if successCriterion.text
          div.criterion-text
            span.rich-text [innerHTML]="successCriterion.text"
        div.rating-actions
          p-button severity="danger" icon="pi pi-times"
            [label]: 'exercise.repertoire.execution.not_met' | translate
            (onClick): emitResult(false)
          p-button severity="success" icon="pi pi-check"
            [label]: 'exercise.repertoire.execution.met' | translate
            (onClick): emitResult(true)
      @else
        div.criterion-structured
          span → criterionDescription()
        div.rating-actions
          p-button severity="danger" icon="pi pi-times"
            [label]: 'exercise.repertoire.execution.not_met' | translate
            (onClick): emitResult(false)
          p-button severity="success" icon="pi pi-check"
            [label]: 'exercise.repertoire.execution.met' | translate
            (onClick): emitResult(true)
```

## Interactions

- **ngOnInit**: `phase.set('practice')`.

- **statusLabel** (computed): `t.instant('exercise.repertoire.status.' + payload.status)`.

- **bpmProgress** (computed):

  ```ts
  if (payload.currentBpm === null || payload.targetBpm === null) return null
  return Math.min(100, Math.round((payload.currentBpm / payload.targetBpm) * 100))
  ```

- **criterionDescription** (computed): texto legible del criterio estructurado; e.g. `"Objetivo: 3 repeticiones consecutivas correctas"` para `consecutive_repetitions` con target 3.

- **emitResult(met)**: `criterionResult.emit({ met })`.

## Layout

Columna única. `display: flex; flex-direction: column; gap: 20px`.

`.repertoire-header`: columna con `gap: 4px`. Título destacado (`--text-xl`, `--primary-color`). Artista y sección en texto secundario.

`.bpm-progress__values`: fila centrada — `currentBpm` (grande, `--primary-color`) → flecha → `targetBpm` (gris secundario).

`.rating-actions`: fila centrada con `gap: 12px`.

## Responsive

| Elemento                | Móvil (< 480px)          | Escritorio (≥ 480px)  |
| ----------------------- | ------------------------ | --------------------- |
| `.rating-actions`       | `flex-direction: column` | `flex-direction: row` |
| `.bpm-progress__values` | `flex-wrap: wrap`        | fila única            |

## CSS classes

```css
.repertoire-execution {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.repertoire-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.repertoire-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--primary-color);
  margin: 0;
}
.repertoire-artist {
  font-size: var(--text-base);
  color: var(--text-color-secondary);
}
.repertoire-section {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}
.status-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.status-label {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.bpm-progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bpm-progress__values {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}
.bpm-current {
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--primary-color);
}
.bpm-target {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--text-color-secondary);
}
.bpm-unit {
  font-size: var(--text-sm);
  font-weight: 400;
  margin-left: 2px;
}
.bpm-arrow {
  color: var(--text-color-secondary);
  font-size: 1.2rem;
}
.bpm-solo {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: var(--text-lg);
  color: var(--text-color-secondary);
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
  .rating-actions {
    flex-direction: column;
  }
}
```

## i18n keys

| Key                                         | Spanish           |
| ------------------------------------------- | ----------------- |
| `exercise.repertoire.execution.finish`      | Terminar práctica |
| `exercise.repertoire.execution.met`         | Lo conseguí       |
| `exercise.repertoire.execution.not_met`     | No lo conseguí    |
| `exercise.repertoire.field.status`          | Estado de trabajo |
| `exercise.repertoire.status.reading`        | Lectura           |
| `exercise.repertoire.status.memorization`   | Memorización      |
| `exercise.repertoire.status.cleaning`       | Limpieza          |
| `exercise.repertoire.status.tempo`          | Tempo             |
| `exercise.repertoire.status.interpretation` | Interpretación    |
| `exercise.repertoire.status.maintenance`    | Mantenimiento     |

## Validation

Sin formulario. La evaluación es manual — el usuario pulsa "Lo conseguí" o "No lo conseguí".
