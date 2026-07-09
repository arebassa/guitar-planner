# FretboardSweepExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-fretboard-sweep-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/fretboard-sweep-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `type === 'fretboard_sweep'`, resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ver ADR-0042)

## Purpose

Componente de ejecución del tipo `fretboard_sweep`. Autosuficiente — carga su propio `SweepDrill` a partir de `payload.sweepDrillId`. Presenta un nombre de nota al azar y el usuario la toca en todas las cuerdas configuradas. Avanza automáticamente (countdown) o manualmente ("Siguiente"). El diagrama del mástil (mostrando todas las posiciones de la nota actual) se activa u oculta en la pantalla de preparación y no puede cambiarse durante la ejecución. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // { version: 1, sweepDrillId: string }
@Input() bpm: number | null = null                              // sin usar
@Input() keybindings: ExecutionKeybindings | null = null
@Output() readonly completed = new EventEmitter<boolean | null>()
```

Ya no existe `drill` como input precargado ni `finishRequest`. El componente carga su propio `SweepDrill` en `ngOnInit()` a partir de `payload.sweepDrillId` (señales `drill: signal<SweepDrill | null>`, `drillError: signal<boolean>`); si falla o falta el id, muestra `fretboard_sweep.execution.drill_load_error` en vez del contenido. Ya tenía su propio disparador de "Terminar antes" (`finishEarly()`) y de la pantalla de resumen (`emitCompleted()`), ambos ahora emitiendo `completed(null)`.

## State

```ts
// Fase
phase = signal<'preparation' | 'executing' | 'rating'>('preparation')

// Preparación
showFretboard = signal(false) // fijado en prep, no cambia durante ejecución

// Secuencia de notas
noteQueue = signal<ChromaticNote[]>([]) // generada al iniciar
noteIndex = signal(0) // índice actual
notesShown = signal(0) // total de notas presentadas (para summary)
currentNote = computed(() => noteQueue()[noteIndex()] ?? null)

// Progreso (noteCount finito)
progressPct = computed(() => {
  if (!drill.noteCount) return 0
  return Math.round((noteIndex() / drill.noteCount) * 100)
})
isFinished = computed(() => drill.noteCount !== null && noteIndex() >= drill.noteCount)

// Countdown timer (solo modo countdown)
countdownRemaining = signal(0) // segundos restantes
countdownPct = computed(() =>
  drill.timer.mode === 'countdown'
    ? Math.round((countdownRemaining() / drill.timer.seconds) * 100)
    : 100,
)

// Criterio
criterionCount = signal(0) // actualizado por app-criterion-counter / app-criterion-consecutive
criterionReached = signal(false)

// Fretboard
currentNotePositions = computed<Array<{ string: number; fret: number }>>(() =>
  currentNote()
    ? findNotePositions(currentNote()!, drill.strings, drill.fretFrom, drill.fretTo)
    : [],
)
// FretboardMarker[] para app-fretboard-svg — sin shape/label (nunca revela nada
// que el drill no muestre ya como texto); fret 0 se posiciona en el hueco de
// cuerda al aire automáticamente (ADR-0041), sin distinción de relleno
markers = computed<FretboardMarker[]>(() => currentNotePositions())

// Keybinding hint
nextKeyLabel = computed(
  () =>
    keybindings?.nextNote ? keyLabel(keybindings.nextNote) : keyLabel(DEFAULT_KEYBINDINGS.nextNote), // 'n'
)

// Servicios
countdownTimerService = inject(CountdownTimerService)
t = inject(TranslateService)
```

> **`findNotePositions(note, strings, fretFrom, fretTo)`**: función privada que, para cada cuerda en `strings`, calcula qué trastes (fretFrom–fretTo) producen el pitch `note` usando afinación estándar EADGBE. Devuelve `{string, fret}[]`. Para fret 0 (cuerda al aire) incluye un elemento `{string, fret: 0}`.

> **`CountdownTimerService`** (servicio compartido, extraído de `fretboard-notes-execution` como parte del refactor prerequisito):
>
> ```ts
> class CountdownTimerService {
>   start(seconds: number, onTick: (remaining: number) => void, onComplete: () => void): void
>   stop(): void
> }
> ```

## Template

```
div.sweep-execution

  ── FASE: preparation ─────────────────────────────────────────────
  @if phase() === 'preparation'

    div.prep-screen

      div.prep-header
        h2.prep-title  {{ drill.name }}
        p.prep-subtitle
          {{ drill.strings.length }} i18n: 'fretboard_sweep.execution.strings'
          ' · '
          {{ drill.fretFrom }}–{{ drill.fretTo }}
          ' · '
          {{ drill.allowedNotes.length }} i18n: 'fretboard_sweep.execution.notes'
          ' · '
          {{ timerDescription() }}
          ' · '
          {{ noteCountDescription() }}

      div.prep-config
        // Resumen de notas permitidas
        div.prep-config__row
          span.prep-config__label  i18n: 'fretboard_sweep.execution.allowed_notes'
          div.prep-config__chips
            @for (note of drill.allowedNotes; track note)
              span.note-chip  {{ note }}

      div.prep-fretboard-toggle
        p-toggleswitch
          [ngModel]: showFretboard()
          (onChange): showFretboard.set($event.checked)
          inputId="prep-fretboard-toggle"
        label for="prep-fretboard-toggle"
          i18n: 'fretboard_sweep.execution.show_fretboard_toggle'
        p.prep-toggle-hint
          i18n: 'fretboard_sweep.execution.fretboard_toggle_hint'

      p-button severity="primary" styleClass="prep-start-btn"
        [label]: 'fretboard_sweep.execution.start' | translate
        icon: 'pi pi-play'
        (onClick): startExecution()

  ── FASE: executing ───────────────────────────────────────────────
  @if phase() === 'executing'

    div.exec-screen

      // Barra superior: contador de notas + botón terminar
      div.exec-header
        span.note-counter
          @if drill.noteCount !== null
            i18n-interpolate: 'fretboard_sweep.execution.note_counter'
            // → "Nota {current} / {total}"
            // {current}: noteIndex() + 1, {total}: drill.noteCount
          @else
            i18n-interpolate: 'fretboard_sweep.execution.note_counter_open'
            // → "Nota {current}"
            // {current}: noteIndex() + 1

        p-button [text] severity="secondary" icon="pi pi-stop-circle"
          [pTooltip]: 'fretboard_sweep.execution.finish_early' | translate
          tooltipPosition: 'bottom'
          (onClick): finishEarly()

      // Nota actual — elemento más prominente de la pantalla
      div.current-note-display
        span.note-name  {{ currentNote() }}

      // Barra de progreso de cuenta atrás (solo modo countdown)
      @if drill.timer.mode === 'countdown'
        div.timer-section
          p-progressbar
            [value]: countdownPct()
            [showValue]: false
            styleClass: "timer-bar"
          span.timer-label
            {{ countdownRemaining() }} i18n: 'fretboard_sweep.execution.seconds_label'

      // Barra de progreso de notas (solo noteCount finito)
      @if drill.noteCount !== null
        p-progressbar
          [value]: progressPct()
          [showValue]: false
          styleClass: "progress-bar"

      // Widget de criterio — reusa componentes existentes
      div.criterion-section
        @if successCriterion.type === 'repetitions'
          app-criterion-counter
            [criterion]: successCriterion
            [keybindings]: keybindings
            (countChange): criterionCount.set($event)
            (reachedChange): criterionReached.set($event)

        @else if successCriterion.type === 'consecutive_repetitions'
          app-criterion-consecutive
            [criterion]: successCriterion
            [keybindings]: keybindings
            (countChange): criterionCount.set($event)
            (reachedChange): criterionReached.set($event)

        @else if successCriterion.type === 'free'
          app-criterion-free
            [criterion]: successCriterion

        // bpm_target: se muestra como texto estático sin widget interactivo
        @else if successCriterion.type === 'bpm_target'
          div.criterion-text-only
            span  {{ 'fretboard_sweep.execution.bpm_reference' | translate }}
            span.bpm-value  {{ successCriterion.bpm }} bpm

      // Botón Siguiente — siempre visible
      div.siguiente-section
        p-button severity="secondary"
          [label]: 'fretboard_sweep.execution.next' | translate
          icon: 'pi pi-forward'
          (onClick): advanceNote()
          [pTooltip]: nextKeyHint()
          tooltipPosition: 'top'

      // Mástil (solo si showFretboard() fue activado en preparación)
      @if showFretboard()
        div.fretboard-section
          app-fretboard-svg
            [fretFrom]: drill.fretFrom
            [fretTo]: drill.fretTo
            [strings]: drill.strings
            [markers]: markers()

  ── FASE: rating ──────────────────────────────────────────────────
  @if phase() === 'rating'

    div.rating-screen

      // Resumen de sesión
      div.session-summary
        div.summary-row
          span.summary-label  i18n: 'fretboard_sweep.execution.summary.notes_shown'
          span.summary-value  {{ notesShown() }}
        @if successCriterion.type === 'repetitions'
          div.summary-row
            span.summary-label  i18n: 'fretboard_sweep.execution.summary.correct'
            span.summary-value  {{ criterionCount() }}
        @if successCriterion.type === 'consecutive_repetitions'
          div.summary-row
            span.summary-label  i18n: 'fretboard_sweep.execution.summary.best_streak'
            span.summary-value  {{ criterionCount() }}

      // Resultado automático (repetitions / consecutive_repetitions)
      @if successCriterion.type === 'repetitions' || successCriterion.type === 'consecutive_repetitions'
        div.auto-result
          p-tag
            [severity]: criterionReached() ? 'success' : 'danger'
            [value]: (criterionReached()
              ? 'fretboard_sweep.execution.criterion_met'
              : 'fretboard_sweep.execution.criterion_not_met') | translate
          p-button severity="primary" styleClass="w-full mt-4"
            [label]: 'fretboard_sweep.execution.back_to_practice' | translate
            (onClick): emitResult(criterionReached())

      // Evaluación manual (free / bpm_target)
      @if successCriterion.type === 'free' || successCriterion.type === 'bpm_target'
        div.criterion-panel
          @if successCriterion.type === 'free'
            app-criterion-free [criterion]: successCriterion
          @else
            div.criterion-text-only
              span  {{ 'fretboard_sweep.execution.bpm_reference' | translate }}
              span.bpm-value  {{ successCriterion.bpm }} bpm
        div.rating-actions
          p-button severity="danger" icon="pi pi-times"
            [label]: 'fretboard_sweep.execution.not_met' | translate
            (onClick): emitResult(false)
          p-button severity="success" icon="pi pi-check"
            [label]: 'fretboard_sweep.execution.met' | translate
            (onClick): emitResult(true)
```

## Shared component: `app-fretboard-svg`

Componente compartido usado por `fretboard_notes`, `fretboard_sweep` y los diagramas de digitación de escala (`ScaleFingeringDiagramComponent`). Render SVG del mástil con marcadores de nota. Ver ADR-0041.

```ts
// frontend/src/app/infrastructure/shared/fretboard-svg.component.ts
export interface FretboardMarker {
  string: number
  fret: number
  shape?: 'circle' | 'square' // default 'circle'
  filled?: boolean // default true
  label?: string // solo se pinta si filled !== false
  color?: string // default 'var(--primary-color)'
}

@Component({ selector: 'app-fretboard-svg' })
export class FretboardSvgComponent {
  @Input({ required: true }) fretFrom!: number
  @Input({ required: true }) fretTo!: number
  @Input({ required: true }) strings!: number[] // 1–6 (1 = más aguda)
  @Input() markers: FretboardMarker[] = []
  @Input() size: 'sm' | 'md' | 'lg' = 'md' // controla fretSpacing/stringSpacing/radio del marcador/hueco de cuerda al aire
  @Input() showStringNames: boolean = true
}
```

Renderiza:

- Líneas horizontales por cada cuerda en `strings`
- Líneas verticales por cada traste en `[fretFrom, fretTo]`
- Marcadores de posición del diapasón (puntos en trastes 3, 5, 7, 9; doble en 12)
- Números de traste en la parte inferior
- Nombres de cuerda (e B G D A E) a la izquierda (si `showStringNames`)
- Un marcador por cada elemento de `markers`: círculo o cuadrado (`shape`), relleno u hueco (`filled`), con `color` propio y `label` opcional (solo si `filled !== false`)
- **Cuerdas al aire (`fret === 0`)**: cualquier marcador con `fret === 0` se posiciona automáticamente en un hueco reservado a la izquierda del traste 1, fuera de la rejilla — igual que la cejuela solo se dibuja cuando `fretFrom === 0`. Esto es incondicional, no depende de ningún input (ADR-0041). En `fretboard_sweep`, las notas al aire se muestran rellenas igual que las pisadas — la posición ya las distingue, así que no hace falta también un estilo hueco.

> **Historia**: extraído originalmente de `fretboard-notes-execution` antes de implementar `fretboard_sweep`; el input `highlightedPositions`/`highlightColor`/`openStringAsRing` se sustituyó por `markers`/`size` al unificar el renderizado de notas (incluyendo los diagramas de escala) en ADR-0041.

## Interactions

### `ngOnInit()`

- Escucha `keydown` para el keybinding `nextNote` (default `'n'`):
  ```ts
  document.addEventListener('keydown', this.onKeydown)
  ```
- `phase` arranca en `'preparation'`.

### `startExecution()`

1. Genera `noteQueue`:
   - Si `drill.noteCount !== null`: shuffle de `drill.allowedNotes` repetido hasta tener exactamente `drill.noteCount` elementos.
   - Si `drill.noteCount === null`: genera un batch inicial de `allowedNotes.length * 3` notas (se amplía bajo demanda en `advanceNote()`).
2. `noteIndex.set(0)`.
3. `notesShown.set(0)`.
4. `phase.set('executing')`.
5. Si `drill.timer.mode === 'countdown'`: `startCountdown()`.

### `startCountdown()`

- `countdownRemaining.set(drill.timer.seconds)`.
- `countdownTimerService.start(drill.timer.seconds, onTick, onComplete)`.
- `onTick(remaining)` → `countdownRemaining.set(remaining)`.
- `onComplete()` → `advanceNote()` (avance automático).

### `advanceNote()`

1. `countdownTimerService.stop()` (si countdown mode).
2. `notesShown.update(n => n + 1)`.
3. Si `isFinished()` → `phase.set('rating')`, return.
4. `noteIndex.update(n => n + 1)`.
5. Si `drill.noteCount === null` y `noteIndex() >= noteQueue().length - 3` → ampliar `noteQueue` con otro batch aleatorio.
6. Si `drill.timer.mode === 'countdown'` → `startCountdown()`.

### `finishEarly()`

- `countdownTimerService.stop()`.
- `notesShown.update(n => n + 1)` (cuenta la nota actual como mostrada).
- `phase.set('rating')`.

### `emitResult(met)`

- `criterionResult.emit({ met })`.

### `nextKeyHint()`

- Devuelve string descriptivo del keybinding: `"[ n ]"` o el valor configurado.

### `timerDescription()` / `noteCountDescription()`

- `timerDescription()`: si countdown → `"{seconds} s"`; si free → `t.instant('fretboard_sweep.execution.timer_free')`.
- `noteCountDescription()`: si `noteCount` → `"{noteCount} notas"`; si null → `t.instant('fretboard_sweep.execution.open_session')`.

### `onKeydown(e: KeyboardEvent)`

- Si `e.target` es `<input>` o `<textarea>` → return.
- Si `phase() !== 'executing'` → return.
- Si `matchesKey(e, keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote)` → `advanceNote()`.

### `ngOnDestroy()`

- `countdownTimerService.stop()`.
- `document.removeEventListener('keydown', this.onKeydown)`.

## Layout

### Fase preparation

Centrada, columna única, `max-width: 480px; margin: 0 auto; padding: 24px 16px`.

```
div.prep-screen
  div.prep-header      — nombre del drill + subtítulo config
  div.prep-config      — notas permitidas como chips
  div.prep-fretboard-toggle — toggle + label + hint
  p-button             — "Empezar" primary full-width
```

### Fase executing

```
div.exec-screen        — flex column, height 100%
  div.exec-header      — flex row space-between: contador izq, stop dcha; padding 10px 16px; border-bottom
  div.current-note-display — flex 1; centrado vertical y horizontalmente; nota en tamaño grande
  div.timer-section    — solo countdown; debajo de la nota
  p-progressbar        — solo noteCount finito; progress de notas
  div.criterion-section — widget de criterio correspondiente
  div.siguiente-section — botón Siguiente centrado
  div.fretboard-section — mástil; solo si showFretboard()
```

### Fase rating

Centrada, columna única, `max-width: 480px; margin: 0 auto; padding: 24px 16px`.

## Responsive

| Elemento              | Móvil (< 480px)                     | Escritorio (≥ 480px)               |
| --------------------- | ----------------------------------- | ---------------------------------- |
| `.note-name`          | `font-size: 80px`                   | `font-size: 120px`                 |
| `.rating-actions`     | `flex-direction: column`            | `flex-direction: row`              |
| `app-fretboard-svg`   | `max-width: 100%; overflow-x: auto` | `max-width: 480px; margin: 0 auto` |
| `.prep-config__chips` | `flex-wrap: wrap`                   | `flex-wrap: wrap`                  |
| `.exec-header`        | `padding: 8px 12px`                 | `padding: 10px 16px`               |

## Loading state

No hay carga asíncrona en este componente — el padre carga el `SweepDrill` antes de montarlo. Si falla, el padre muestra el error.

## Empty states

No aplica — el `drill.allowedNotes` siempre tiene al menos 1 nota (validado en el formulario).

## CSS classes (component-scoped)

```css
.sweep-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* ── Preparation ─────────────────────────────── */

.prep-screen {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: 480px;
  margin: 0 auto;
  padding: 24px 16px;
  width: 100%;
}

.prep-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
  margin: 0 0 4px;
}

.prep-subtitle {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
}

.prep-config {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.prep-config__row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex-wrap: wrap;
}

.prep-config__label {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  min-width: 80px;
  padding-top: 3px;
}

.prep-config__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.note-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--text-color);
  font-family: var(--font-mono, monospace);
}

.prep-fretboard-toggle {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.prep-fretboard-toggle label {
  font-size: var(--text-base);
  font-weight: 500;
  color: var(--text-color);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
}

.prep-toggle-hint {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
}

.prep-start-btn {
  width: 100%;
}

/* ── Executing ───────────────────────────────── */

.exec-screen {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.exec-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--surface-border);
  flex-shrink: 0;
}

.note-counter {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  font-family: var(--font-mono, monospace);
}

.current-note-display {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.note-name {
  font-size: 120px;
  font-weight: 700;
  color: var(--text-color);
  line-height: 1;
  font-family: var(--font-mono, monospace);
  user-select: none;
}

.timer-section {
  padding: 0 16px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

.timer-label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-align: right;
}

.timer-bar {
  height: 4px !important;
}

.progress-bar {
  height: 2px !important;
  margin: 0 16px;
}

.criterion-section {
  padding: 12px 16px;
  flex-shrink: 0;
}

.criterion-text-only {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.bpm-value {
  font-weight: 700;
  color: var(--primary-color);
  font-family: var(--font-mono, monospace);
}

.siguiente-section {
  padding: 12px 16px;
  display: flex;
  justify-content: center;
  flex-shrink: 0;
}

.fretboard-section {
  border-top: 1px solid var(--surface-border);
  padding: 16px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  overflow-x: auto;
}

/* ── Rating ──────────────────────────────────── */

.rating-screen {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 480px;
  margin: 0 auto;
  padding: 24px 16px;
  width: 100%;
}

.session-summary {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--text-sm);
}

.summary-label {
  color: var(--text-color-secondary);
}

.summary-value {
  font-weight: 600;
  color: var(--text-color);
  font-family: var(--font-mono, monospace);
}

.auto-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.criterion-panel {
  padding: 12px 16px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
}

.rating-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.mt-4 {
  margin-top: 16px;
}

.w-full {
  width: 100%;
}

@media (max-width: 479px) {
  .note-name {
    font-size: 80px;
  }

  .rating-actions {
    flex-direction: column;
  }

  .exec-header {
    padding: 8px 12px;
  }
}
```

## i18n keys

| Key                                               | Spanish                               |
| ------------------------------------------------- | ------------------------------------- |
| `fretboard_sweep.execution.strings`               | cuerdas                               |
| `fretboard_sweep.execution.notes`                 | notas                                 |
| `fretboard_sweep.execution.timer_free`            | Libre                                 |
| `fretboard_sweep.execution.open_session`          | Sesión abierta                        |
| `fretboard_sweep.execution.allowed_notes`         | Notas                                 |
| `fretboard_sweep.execution.show_fretboard_toggle` | Mostrar posiciones en el mástil       |
| `fretboard_sweep.execution.fretboard_toggle_hint` | Desactívalo para practicar de memoria |
| `fretboard_sweep.execution.start`                 | Empezar                               |
| `fretboard_sweep.execution.note_counter`          | Nota {current} / {total}              |
| `fretboard_sweep.execution.note_counter_open`     | Nota {current}                        |
| `fretboard_sweep.execution.finish_early`          | Terminar                              |
| `fretboard_sweep.execution.seconds_label`         | s                                     |
| `fretboard_sweep.execution.next`                  | Siguiente                             |
| `fretboard_sweep.execution.bpm_reference`         | Objetivo BPM:                         |
| `fretboard_sweep.execution.summary.notes_shown`   | Notas presentadas                     |
| `fretboard_sweep.execution.summary.correct`       | Aciertos                              |
| `fretboard_sweep.execution.summary.best_streak`   | Mejor racha                           |
| `fretboard_sweep.execution.criterion_met`         | Criterio conseguido                   |
| `fretboard_sweep.execution.criterion_not_met`     | Criterio no conseguido                |
| `fretboard_sweep.execution.back_to_practice`      | Volver a la práctica                  |
| `fretboard_sweep.execution.met`                   | Lo conseguí                           |
| `fretboard_sweep.execution.not_met`               | No lo conseguí                        |

## Validation

Sin formulario. La evaluación es manual ("Lo conseguí / No lo conseguí") para `free` y `bpm_target`, o auto-calculada para `repetitions` y `consecutive_repetitions`. No hay `app-validation-summary`.
