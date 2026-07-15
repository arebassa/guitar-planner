# FretboardNotesExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-fretboard-notes-execution`
- **File**: `frontend/src/app/infrastructure/exercises/fretboard-notes-execution.component.ts` (no `exercise-types/` — corregido, era incorrecto)
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'fretboard_notes'`, resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ver ADR-0042)

## Purpose

Componente de ejecución del tipo `fretboard_notes`. Presenta una nota del mástil al azar (mostrando la posición en el SVG del mástil), el usuario responde indicando la nota, el componente evalúa la respuesta en tiempo real y mantiene contadores (`correctCount`, `wrongCount`, `currentStreak`, `longestStreak`). Al finalizar la sesión (por nota count o por decisión del usuario, vía su propio botón "Terminar") muestra una pantalla de resumen; desde ahí, "Volver a la práctica" emite `completed`, revelando el formulario de Valoración/Notas en la carcasa. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

> **Corrección (issue #303)**: las secciones siguientes de este spec (State/Template/Interactions) describían una API que nunca existió en el código real (`drill: FretboardDrill`, `successCriterion`, `criterionResult`) — quedaron desactualizadas desde antes de esta migración. El contrato real es el de abajo; para el resto de detalles de implementación, el código fuente es la referencia autoritativa hasta que se reescriba este spec por completo.

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // casteado internamente vía el getter `typedPayload: FretboardPayloadV1`
@Input() bpm: number | null = null                              // sin usar
@Input() keybindings: ExecutionKeybindings | null = null         // sin usar
@Output() readonly completed = new EventEmitter<boolean | null>()
```

Ya no existe `finishRequest`.

> **Corrección (issue #333, ADR-0044)**: los botones propios "Terminar sesión" (`fretboard_notes.action.finish_early`) y "Volver a la práctica" se eliminaron — el shell ahora renderiza un único botón "Terminar" genérico junto a "Saltar" para todos los tipos. Como este componente tiene un flujo de finalización en dos etapas (primero mostrar el resumen, luego confirmar), `finish()` es idempotente y con estado:
>
> ```ts
> private endSession(): void {   // ahora privado — ya no hay botón propio que lo invoque directamente
>   this.clearTimers()
>   this.phase.set('results')
> }
>
> finish(): void {
>   if (this.phase() === 'results') {
>     this.completed.emit(null)   // segunda pulsación de "Terminar" (ya en la pantalla de resultados): confirma
>   } else {
>     this.endSession()           // primera pulsación: muestra el resumen
>   }
> }
> ```
>
> `finishWithCriteria(met)` se eliminó por completo (sólo lo llamaba el botón "Volver a la práctica" removido, siempre con `met: null`).
>
> **Corrección (issue #386, ADR-0049)**: `pickNextPosition()`/`startTimer()`, antes en `ngOnInit()`, se movieron a un nuevo `start(): void` (método requerido por la interfaz `ExerciseExecutionComponent`) — invocado por el shell tras pulsar "Empezar". `ngOnInit()` ya no existe (no quedaba nada que hacer ahí).

## State (interno)

```ts
// Fase de la pantalla
phase = signal<'quiz' | 'summary'>('quiz')

// Posición actual
currentPosition = signal<{ string: number; fret: number; note: string } | null>(null)

// Contadores de sesión (efímeros — no se persisten)
correctCount = signal(0)
wrongCount = signal(0)
currentStreak = signal(0)
longestStreak = signal(0)

// Estado de la respuesta actual
answerState = signal<'waiting' | 'correct' | 'wrong'>('waiting')
lastAnsweredNote = signal<string | null>(null)

// Timer interno
timerState = signal<TimerState>({ remaining: null, elapsed: 0 }) // gestionado internamente según drill.timer.mode
timerActive = signal(false)

// Número de nota completadas en esta sesión
notesAnswered = signal(0)
sessionFinished = computed(() => drill.noteCount !== null && notesAnswered() >= drill.noteCount)

// Opciones de respuesta (para modes pool_only / all_chromatic / multiple_choice)
currentOptions = signal<string[]>([])
```

## Template

```
div.fretboard-execution

  // FASE QUIZ
  @if phase() === 'quiz'

    // Cabecera: contadores
    div.execution-header
      div.counter correct
        span.counter__value → correctCount()
        span.counter__label → 'fretboard_notes.counter.correct' | translate
      div.counter wrong
        span.counter__value → wrongCount()
        span.counter__label → 'fretboard_notes.counter.wrong' | translate
      div.counter streak
        span.counter__value → currentStreak()
        span.counter__label → 'fretboard_notes.counter.streak' | translate
      // Botón terminar sesión anticipadamente
      p-button [text] severity="secondary" icon="pi pi-stop-circle"
        [ariaLabel]: 'fretboard_notes.action.finish_early' | translate
        (onClick): finishSession()

    // Timer (solo en countdown o metronome)
    @if drill.timer.mode !== 'free'
      div.timer-display [class.timer-display--warning]="timerLow()"
        → timerDisplay()    // "0:15" en countdown, "♩ = 120" en metronome

    // Diagrama SVG del mástil con la posición resaltada
    div.fretboard-diagram
      // SVG renderizado por app-fretboard-svg (frontend/src/app/infrastructure/shared/fretboard-svg.component.ts)
      // Muestra frets de drill.fretFrom a drill.fretTo
      // Un único marcador en currentPosition().string / currentPosition().fret
      // Si currentPosition().fret === 0 (cuerda al aire), app-fretboard-svg lo coloca
      // automáticamente en el hueco reservado a la izquierda del traste 1 — no es
      // configurable ni algo que este componente deba calcular (ADR-0041)
      app-fretboard-svg
        [fretFrom]="drill.fretFrom"
        [fretTo]="drill.fretTo"
        [strings]="drill.strings"
        [markers]="markers()"      // computed: [{ string, fret, color: dotColor() }] — ver más abajo

    // Opciones de respuesta
    @if drill.answerMode.mode !== 'pool_only'
      div.answer-options
        @for option of currentOptions(); track option
          button.answer-btn type="button"
            [class.answer-btn--correct]="answerState() !== 'waiting' && option === currentPosition().note"
            [class.answer-btn--wrong]="answerState() === 'wrong' && option === lastAnsweredNote()"
            [disabled]="answerState() !== 'waiting'"
            (click): onAnswer(option)
            → option

    @else
      // pool_only: botones solo con las notas del pool activo (allowedNotes)
      div.answer-options
        @for note of drill.allowedNotes; track note
          button.answer-btn type="button"
            [class.answer-btn--correct]="answerState() !== 'waiting' && note === currentPosition().note"
            [class.answer-btn--wrong]="answerState() === 'wrong' && note === lastAnsweredNote()"
            [disabled]="answerState() !== 'waiting'"
            (click): onAnswer(note)
            → note    // "F# / Gb" para enarmonías

    // Resultado de respuesta (feedback breve antes de pasar a la siguiente nota)
    @if answerState() === 'wrong' && drill.onWrongAnswer === 'manual_advance'
      p-button severity="secondary" styleClass="next-btn"
        [label]: 'fretboard_notes.action.next' | translate
        (onClick): nextNote()

    @if answerState() === 'wrong' && drill.onWrongAnswer === 'block_until_correct'
      p-message severity="warn"
        [text]: 'fretboard_notes.hint.block' | translate

    // Progreso (si noteCount no es null)
    @if drill.noteCount !== null
      p-progressbar
        [value]="(notesAnswered() / drill.noteCount) * 100"
        [showValue]="false"
        styleClass="session-progress"

  // FASE RESUMEN
  @if phase() === 'summary'
    div.summary-panel
      h2.summary-title → 'fretboard_notes.summary.title' | translate

      div.summary-stats
        div.summary-stat
          span.summary-stat__value → correctCount()
          span.summary-stat__label → 'fretboard_notes.counter.correct' | translate
        div.summary-stat
          span.summary-stat__value → wrongCount()
          span.summary-stat__label → 'fretboard_notes.counter.wrong' | translate
        div.summary-stat
          span.summary-stat__value → longestStreak()
          span.summary-stat__label → 'fretboard_notes.summary.best_streak' | translate
        div.summary-stat [class.summary-stat--success]="accuracyPct() >= 80"
          span.summary-stat__value → accuracyPct() + '%'
          span.summary-stat__label → 'fretboard_notes.summary.accuracy' | translate

      // Resultado del criterio de éxito
      div.criterion-result [class.criterion-result--met]="criterionMet()"
        i.pi [class.pi-check-circle]="criterionMet()" [class.pi-times-circle]="!criterionMet()"
        span → criterionMet()
          ? ('fretboard_notes.summary.criterion_met' | translate)
          : ('fretboard_notes.summary.criterion_not_met' | translate)

      p-button severity="primary" styleClass="w-full"
        [label]: 'fretboard_notes.summary.done' | translate
        (onClick): emitResult()
```

## Interactions

- **ngOnInit**: llama `startSession()`.

- **startSession()**:
  - Resetea todos los contadores a 0.
  - Genera la primera posición con `generateNextPosition()`.
  - Inicia el timer según `drill.timer.mode`.

- **generateNextPosition()**: selecciona al azar una combinación (string, fret) del espacio definido por `drill.strings` × [`drill.fretFrom`…`drill.fretTo`]. Calcula la nota resultante a partir de la afinación EADGBE estándar. Actualiza `currentPosition.set(...)`. Genera `currentOptions` según el `answerMode`.

- **currentOptions generation**:
  - `pool_only`: las opciones son `drill.allowedNotes` (mostradas como botones, sin orden aleatorio).
  - `all_chromatic`: los 12 semitonos cromáticos en orden C C# D … B.
  - `multiple_choice`: `drill.answerMode.choiceCount` opciones elegidas al azar, incluyendo siempre la nota correcta, barajadas.

- **onAnswer(note)**:
  - Si `answerState() !== 'waiting'` → no hace nada.
  - Determina si la nota coincide con `currentPosition().note` (aceptando enarmonía: F# === Gb).
  - Si correcta:
    - `correctCount.update(n => n + 1)`.
    - `currentStreak.update(n => n + 1)`.
    - `longestStreak.update(n => Math.max(n, currentStreak()))`.
    - `answerState.set('correct')`.
    - Tras 600ms: `nextNote()`.
  - Si incorrecta:
    - `wrongCount.update(n => n + 1)`.
    - `currentStreak.set(0)`.
    - `lastAnsweredNote.set(note)`.
    - `answerState.set('wrong')`.
    - Si `onWrongAnswer === 'auto_advance'`: tras 1000ms → `nextNote()`.
    - Si `onWrongAnswer === 'block_until_correct'`: espera nuevo `onAnswer`.
    - Si `onWrongAnswer === 'manual_advance'`: muestra botón "Siguiente".

- **nextNote()**:
  - `notesAnswered.update(n => n + 1)`.
  - `answerState.set('waiting')`.
  - `lastAnsweredNote.set(null)`.
  - Si `sessionFinished()` → `finishSession()`.
  - Si no → `generateNextPosition()`.

- **finishSession()**: `phase.set('summary')` + calcula `criterionMet()` + emite `criterionResult.emit({ met: criterionMet() })`.

- **criterionMet** (computed):
  - `repetitions` → `correctCount() >= successCriterion.target`.
  - `consecutive_repetitions` → `longestStreak() >= successCriterion.target`.
  - `free` → `false` (el usuario decide en el formulario padre).

- **accuracyPct** (computed): `correctCount() + wrongCount() === 0 ? 0 : Math.round(correctCount() / (correctCount() + wrongCount()) * 100)`.

- **dotColor** (computed): `'correct'` → `var(--green-500)`; `'wrong'` → `var(--red-400)`; en cualquier otro caso → `var(--primary-color)`.

- **markers** (computed, `FretboardMarker[]` — ver `app-fretboard-svg`): `currentPosition()` es `null` → `[]`; si no, un único elemento `{ string: currentPosition().string, fret: currentPosition().fret, color: dotColor() }`. Sin `shape` ni `label` — este ejercicio nunca debe revelar la nota en el propio marcador.

- **emitResult()**: `criterionResult.emit({ met: criterionMet() })`. El formulario padre cierra el panel de ejecución.

- **timerLow** (computed): en countdown, true si `timerState().remaining <= 5`.

- **timerDisplay** (computed): countdown → `mm:ss`. metronome → `'♩ = ' + drill.timer.bpm`. free → `''`.

- **Enharmonic equality**: `isCorrect(answered, correct)` → `ENHARMONIC_MAP[answered] === correct || answered === correct`. Mapa: `{ 'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#' }`.

## Layout

Columna única, sin padding propio (el padding lo aporta el contenedor padre de `practice-execution-page`).

```
div.fretboard-execution       // display: flex; flex-direction: column; gap: 20px;
  div.execution-header        // display: flex; align-items: center; gap: 16px;
  div.timer-display           // text-align: center; font-size: var(--text-2xl);
  div.fretboard-diagram       // SVG centrado; max-width: 400px; margin: 0 auto;
  div.answer-options          // grid de botones de nota
  p-progressbar               // barra de progreso si noteCount no es null
```

`.answer-options`: `display: flex; flex-wrap: wrap; gap: 8px; justify-content: center;`

`.summary-panel`: `display: flex; flex-direction: column; gap: 20px; align-items: center; padding: 16px;`

`.summary-stats`: `display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; width: 100%; max-width: 320px;`

## Responsive

| Elemento             | Móvil (< 480px)                 | Escritorio (≥ 480px)               |
| -------------------- | ------------------------------- | ---------------------------------- |
| `.answer-btn`        | `min-width: 44px; height: 44px` | `min-width: 52px; height: 44px`    |
| `.fretboard-diagram` | `max-width: 100%`               | `max-width: 400px; margin: 0 auto` |
| `.execution-header`  | `flex-wrap: wrap; gap: 8px`     | `flex-direction: row`              |

## CSS classes

```css
.fretboard-execution {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.execution-header {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.counter {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.counter.correct .counter__value {
  color: var(--success-color);
}
.counter.wrong .counter__value {
  color: var(--danger-color);
}
.counter.streak .counter__value {
  color: var(--primary-color);
}
.counter__value {
  font-size: var(--text-xl);
  font-weight: 700;
  line-height: 1;
}
.counter__label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-transform: uppercase;
}
.timer-display {
  text-align: center;
  font-size: var(--text-2xl);
  font-weight: 700;
  font-family: 'Courier New', monospace;
  color: var(--text-color);
  transition: color 0.3s;
}
.timer-display--warning {
  color: var(--warning-color);
}
.fretboard-diagram {
  max-width: 400px;
  margin: 0 auto;
  width: 100%;
}
.answer-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}
.answer-btn {
  min-width: 52px;
  height: 44px;
  padding: 0 12px;
  border: 2px solid var(--surface-border);
  border-radius: 6px;
  background: var(--surface-card);
  color: var(--text-color);
  font-size: var(--text-base);
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.answer-btn:hover:not(:disabled) {
  border-color: var(--primary-color);
}
.answer-btn--correct {
  border-color: var(--success-color);
  background: color-mix(in srgb, var(--success-color) 15%, transparent);
  color: var(--success-color);
}
.answer-btn--wrong {
  border-color: var(--danger-color);
  background: color-mix(in srgb, var(--danger-color) 15%, transparent);
  color: var(--danger-color);
}
.answer-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.next-btn {
  width: 100%;
}
.session-progress {
  height: 6px;
}
/* Summary */
.summary-panel {
  display: flex;
  flex-direction: column;
  gap: 20px;
  align-items: center;
  padding: 16px;
}
.summary-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
  margin: 0;
}
.summary-stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  width: 100%;
  max-width: 320px;
}
.summary-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 6px;
}
.summary-stat--success {
  border-color: var(--success-color);
}
.summary-stat__value {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
}
.summary-stat__label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-transform: uppercase;
}
.criterion-result {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 6px;
  font-size: var(--text-base);
  font-weight: 600;
  background: color-mix(in srgb, var(--danger-color) 10%, transparent);
  color: var(--danger-color);
  border: 1px solid var(--danger-color);
}
.criterion-result--met {
  background: color-mix(in srgb, var(--success-color) 10%, transparent);
  color: var(--success-color);
  border-color: var(--success-color);
}

@media (max-width: 479px) {
  .answer-btn {
    min-width: 44px;
    height: 44px;
  }
  .fretboard-diagram {
    max-width: 100%;
  }
}
```

## i18n keys

| Key                                         | Spanish                        |
| ------------------------------------------- | ------------------------------ |
| `fretboard_notes.counter.correct`           | Correctas                      |
| `fretboard_notes.counter.wrong`             | Errores                        |
| `fretboard_notes.counter.streak`            | Racha                          |
| `fretboard_notes.action.finish_early`       | Terminar sesión                |
| `fretboard_notes.action.next`               | Siguiente                      |
| `fretboard_notes.hint.block`                | Inténtalo de nuevo             |
| `fretboard_notes.summary.title`             | Resumen de sesión              |
| `fretboard_notes.summary.best_streak`       | Mejor racha                    |
| `fretboard_notes.summary.accuracy`          | Precisión                      |
| `fretboard_notes.summary.criterion_met`     | Criterio de éxito cumplido     |
| `fretboard_notes.summary.criterion_not_met` | Criterio de éxito no alcanzado |
| `fretboard_notes.summary.done`              | Continuar                      |

## Validation

Sin formulario — la evaluación es automática. El componente no bloquea nada; la pantalla de resumen aparece al finalizar.
