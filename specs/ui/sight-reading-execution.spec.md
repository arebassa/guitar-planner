# SightReadingExecution

## Metadata

- **Type**: component (interactive practice execution)
- **Selector**: `app-sight-reading-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/sight-reading-execution.component.ts`
- **Mounted by**: resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042) when `currentExercise()!.snapshotExerciseType === 'sight_reading'`.

## Purpose

Componente de ejecución del tipo `sight_reading`. Presenta una secuencia melódica generada en el mástil sobre un pentagrama VexFlow con cursor avanzando al tempo del metrónomo; el usuario lee y toca. El mástil (ScaleFingering) puede mostrarse u ocultarse en cualquier momento. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

> **Corrección (issue #308)**: el componente ya no recibe un `Scale` pre-cargado por el padre — es autosuficiente: carga su propia `Scale` desde `payload.scaleId` vía `ScaleService` inyectado, con su propio estado `scale`/`scaleError`. Tampoco recibe `finishRequest`/`successCriterion`/`criterionResult`: posee su propio disparador de fin, honestamente etiquetado — el icono de stop-circle con tooltip `sight_reading.execution.finish_early` en la cabecera de lectura (`finishReading()`) — y emite `completed` (`boolean | null`) directamente. Este era precisamente el caso que originó la inconsistencia del "Hecho": antes, el botón genérico "Hecho" del shell disparaba `finishRequest`, que este componente escuchaba vía `ngOnChanges` para terminar la lectura sin enviar realmente la valoración — dos clics con el mismo botón, dos significados distintos. Ahora "Hecho" solo aparece tras terminar, y solo sirve para enviar. El resto del spec (`successCriterion`, fase `'rating'`, `criterionResult`, `emitResult`) describe un diseño que nunca coincidió del todo con el código real — el criterio de éxito lo gestiona el widget compartido de `ExerciseExecutionShellComponent` desde #299, no este componente.

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // SightReadingPayload, cast via typedPayload getter
@Input() bpm: number | null = null
@Input() keybindings: ExecutionKeybindings | null = null       // unused
@Output() readonly completed = new EventEmitter<boolean | null>()

interface NoteEvent {
  pitch: string | null                   // written pitch e.g. 'E4' — null = rest
  duration: 'half' | 'quarter' | 'eighth' | 'sixteenth'
  barIndex: number                       // 0-based bar this note belongs to
}
```

## State (interno)

```ts
// Self-loaded Scale
scale      = signal<Scale | null>(null)
scaleError = signal(false)

// Fase de la pantalla
phase = signal<'preparation' | 'reading'>('preparation')
// Inicializado en 'reading' directamente si payload.showPreparationScreen === false

// Preparación
activeRangeIndex = signal(0)   // índice del NoteRange seleccionado en la pantalla de preparación

// Secuencia generada (creada al pasar a 'reading')
generatedSequence = signal<NoteEvent[]>([])
currentNoteIndex = signal(0)   // índice del cursor dentro de generatedSequence
currentBarDisplay = computed(...)   // bar 1-based del currentNoteIndex: generatedSequence()[currentNoteIndex()]?.barIndex + 1
isFinished = computed(() => currentNoteIndex() >= generatedSequence().length)

// Mástil
showFretboard = signal(false)
fretboardDisplayMode = signal<'empty' | 'note' | 'interval' | 'finger'>('note')

// Pausa
paused = signal(false)
emptyRange = signal(false)
```

Servicios inyectados:

- `scaleService = inject(ScaleService)` — carga la `Scale` referenciada por `payload.scaleId`
- `metronome = inject(MetronomeService)` — servicio compartido para control de tempo

```ts
// MetronomeService public API (shared service, extracted from fretboard-notes pattern)
class MetronomeService {
  start(
    bpm: number,
    sequence: NoteEvent[],
    onAdvance: (index: number) => void,
    onComplete: () => void,
  ): void
  stop(): void
  pause(): void
  resume(): void
}
// onAdvance(index) se llama en el momento exacto en que debe sonar la nota `index`
// onComplete() se llama al agotar la secuencia
```

## Template

```
div.sr-execution

  ── CARGA DE LA ESCALA ──────────────────────────────────────────
  @if scaleError()
    div.prep-screen
      p-message severity="error" [text]: 'sight_reading.execution.scale_load_error' | translate

  ── ESCALA CARGADA ───────────────────────────────────────────────
  @else if scale(); as scale

  ── FASE: preparation ─────────────────────────────────────────
  @if phase() === 'preparation'

    div.prep-screen

      div.prep-header
        h2.prep-title  {{ scale.name }}
        span.prep-subtitle
          {{ activeFingering().label }}   // fingering label
          ' · '
          {{ typedPayload.timeSignature }}
          ' · '
          {{ typedPayload.barCount }} i18n: 'sight_reading.execution.bars'
          ' · '
          {{ effectiveBpm }}  'bpm'

      // Selector de rango de notas
      div.prep-ranges
        label.field-label  i18n: 'sight_reading.execution.select_range'
        div.range-options
          @for (range of payload.noteRanges; track $index; let i = $index)
            button.range-option
              [class.range-option--active]: activeRangeIndex() === i
              (click): activeRangeIndex.set(i)
              span.range-option__name  {{ rangeDisplayName(range) }}
              @if i === 0
                span.range-option__badge  i18n: 'sight_reading.execution.default_badge'

      p-button severity="primary" styleClass="prep-start-btn"
        [label]: 'sight_reading.execution.start' | translate
        icon: 'pi pi-play'
        (onClick): startReading()

  ── FASE: reading ─────────────────────────────────────────────
  @if phase() === 'reading'

    // Barra de control superior
    div.reading-header

      div.reading-header__left
        // Contador de compases
        span.bar-counter
          @if !isFinished()
            i18n-interpolate: 'sight_reading.execution.bar_counter'
            // → "Compás {current} / {total}"
            // {current}: currentBarDisplay(), {total}: payload.barCount
          @else
            i18n: 'sight_reading.execution.finished'

      div.reading-header__center
        // BPM display
        div.bpm-display
          i.pi.pi-wave-pulse
          span  {{ payload.bpm ?? exerciseBpm }}  bpm

      div.reading-header__right
        // Toggle mástil
        p-button [text] severity="secondary"
          [icon]: showFretboard() ? 'pi pi-eye-slash' : 'pi pi-eye'
          [pTooltip]: (showFretboard() ? 'sight_reading.execution.hide_fretboard' : 'sight_reading.execution.show_fretboard') | translate
          tooltipPosition: 'bottom'
          (onClick): showFretboard.update(v => !v)

        // Pausar / reanudar
        p-button [text] severity="secondary"
          [icon]: paused() ? 'pi pi-play' : 'pi pi-pause'
          [pTooltip]: (paused() ? 'sight_reading.execution.resume' : 'sight_reading.execution.pause') | translate
          tooltipPosition: 'bottom'
          (onClick): togglePause()

        // Terminar anticipadamente
        p-button [text] severity="secondary" icon="pi pi-stop-circle"
          [pTooltip]: 'sight_reading.execution.finish_early' | translate
          tooltipPosition: 'bottom'
          (onClick): finishReading()

    // Pentagrama VexFlow
    div.staff-container #staffContainer
      // VexFlow renderiza aquí el pentagrama completo al iniciar la fase 'reading'
      // La nota en currentNoteIndex() se resalta con color var(--primary-color)
      // El scroll automático se activa cuando el cursor cruza al siguiente sistema (línea)
      // El elemento es un <div> nativo; VexFlow inyecta un <svg> dentro

    // Mástil (toggleable)
    @if showFretboard()
      div.fretboard-section

        // Toggle modo visualización del diagrama
        div.fretboard-controls
          p-selectbutton
            [options]: displayModeOptions
            [(ngModel)]: fretboardDisplayModeValue
            (onChange): fretboardDisplayMode.set($event.value)

        div.fretboard-diagram
          app-scale-fingering-svg
            [fingering]: activeFingering()
            [scaleIntervals]: scale.scaleTypeIntervals
            [displayMode]: fretboardDisplayMode()

    // Botón terminar (visible solo cuando isFinished() o como CTA alternativo)
    @if isFinished()
      div.finish-cta
        p-button severity="primary" styleClass="w-full"
          [label]: 'sight_reading.execution.go_to_rating' | translate
          (onClick): phase.set('rating')

  ── FASE: rating ──────────────────────────────────────────────
  @if phase() === 'rating'

    div.rating-screen

      // Resumen de sesión
      div.session-summary
        div.summary-row
          span.summary-label  i18n: 'sight_reading.execution.summary.bars_completed'
          span.summary-value  {{ payload.barCount }}
        div.summary-row
          span.summary-label  i18n: 'sight_reading.execution.summary.range_used'
          span.summary-value  {{ rangeDisplayName(payload.noteRanges[activeRangeIndex()]) }}

      // Criterio de éxito
      div.criterion-panel
        @if successCriterion.type === 'free'
          div.criterion-text
            span.rich-text [innerHTML]: successCriterion.text
        @else
          div.criterion-text
            span  {{ criterionDescription() }}

      // Acciones
      div.rating-actions
        p-button severity="danger" icon="pi pi-times"
          [label]: 'sight_reading.execution.not_met' | translate
          (onClick): emitResult(false)
        p-button severity="success" icon="pi pi-check"
          [label]: 'sight_reading.execution.met' | translate
          (onClick): emitResult(true)
```

> **`displayModeOptions`** (para el fretboard):
>
> ```ts
> ;[
>   { value: 'empty', label: t.instant('exercise.scales.display_mode.empty') },
>   { value: 'note', label: t.instant('exercise.scales.display_mode.note') },
>   { value: 'interval', label: t.instant('exercise.scales.display_mode.interval') },
>   { value: 'finger', label: t.instant('exercise.scales.display_mode.finger') },
> ]
> ```
>
> (Reutiliza las i18n keys del tipo `scales`)

> **`activeFingering()`** (computed): `scale.fingerings.find(f => f.id === payload.scaleFingerId)` — nunca null (el form lo garantiza).

> **`exerciseBpm`**: valor del campo `bpm` base del Exercise, pasado al componente junto con el payload desde `practice-execution-page`. Si el Exercise no tiene BPM configurado, valor por defecto `60`.

## Interactions

### Inicialización

- **`ngOnInit()`**:
  - Si `payload.showPreparationScreen === false`: llama directamente `startReading()` (fase `'reading'`).
  - Si `true`: `phase.set('preparation')`. `activeRangeIndex.set(0)`.

### Pantalla de preparación

- **`rangeDisplayName(range)`**: si `range.name` no está vacío → `range.name`; si no → `'${range.from}–${range.to}'`.

- **`startReading()`**:
  1. `generatedSequence.set(generateSequence())` — genera la secuencia completa (ver nota abajo).
  2. `currentNoteIndex.set(0)`.
  3. `phase.set('reading')`.
  4. Renderiza el pentagrama VexFlow con la secuencia completa (tras `AfterViewInit` o usando `setTimeout(0)` para que el DOM exista).
  5. `metronomeService.start(bpm, generatedSequence(), onAdvance, onComplete)`.
  6. `metronomeRunning.set(true)`.

> **`generateSequence()`**: función privada que:
>
> 1. Toma las posiciones de `activeFingering()`.
> 2. Convierte cada posición a pitch escrito (EADGBE estándar + octava → escrito una octava arriba por convención de guitarra).
> 3. Filtra por `payload.noteRanges[activeRangeIndex()]` (from/to).
> 4. Genera `payload.barCount` compases de `payload.timeSignature` beats, rellenando con figuras de `payload.noteFigures` habilitadas según `payload.melodicContour` y añadiendo silencios si `payload.includeRests`.
> 5. Devuelve `NoteEvent[]` con `barIndex` correcto por cada nota/silencio.

### Fase de lectura

- **`onAdvance(index)`** (callback del MetronomeService):
  - `currentNoteIndex.set(index)`.
  - Actualiza el color de la nota activa en VexFlow (llama `highlightNote(index)`).
  - Si la nota activa está en un sistema (línea) distinto al anterior → hace scroll automático para mostrarla (llama `scrollToCurrentLine(index)`).

- **`onComplete()`** (callback del MetronomeService):
  - `currentNoteIndex.set(generatedSequence().length)` — marca como terminado.
  - `metronomeRunning.set(false)`.
  - `phase.set('rating')` (avanza automáticamente).

- **`togglePause()`**:
  - Si `paused()` es false → `metronomeService.pause()`, `paused.set(true)`.
  - Si `paused()` es true → `metronomeService.resume()`, `paused.set(false)`.

- **`finishReading()`**: `metronomeService.stop()`. `phase.set('rating')`.

- **`fretboardDisplayModeValue`**: getter/setter sobre `fretboardDisplayMode()` para `[(ngModel)]` de `p-selectbutton`.

- **VexFlow rendering** (`renderStaff()`): llamado una sola vez al entrar en fase `'reading'`. Responsabilidades:
  - Calcular la armadura (`keySignature`) desde `scale.root` + `scale.scaleTypeIntervals` usando `KeySignatureCalculator.calculate(root, intervals)`.
  - Crear sistemas (lines) de 2–3 compases por línea según el ancho del contenedor.
  - Renderizar notas y silencios con los valores de duración correctos y barras de agrupación para corcheas/semicorcheas.
  - Asignar a cada elemento de nota VexFlow el atributo `data-note-index` para poder localizarlo en `highlightNote(index)`.

- **`highlightNote(index)`**: busca `staffContainer.nativeElement.querySelector('[data-note-index="' + index + '"]')`, aplica `fill: var(--primary-color)` y elimina el color del índice anterior.

- **`scrollToCurrentLine(index)`**: determina el `data-line-index` del índice actual; hace `scrollIntoView({ behavior: 'smooth', block: 'nearest' })` en el sistema correspondiente.

- **`ngOnDestroy()`**: `metronomeService.stop()`.

### Fase de valoración

- **`criterionDescription()`** (computed): descripción legible del criterio; e.g. `"Objetivo: 8 compases completados"` para `repetitions` con target 8.

- **`emitResult(met)`**: `criterionResult.emit({ met })`.

## Layout

### Fase preparation

Centrada, columna única, `max-width: 480px; margin: 0 auto`. Padding 24px.

```
div.prep-screen
  div.prep-header      — escala + subtítulo (fingering · compás · barras · bpm)
  div.prep-ranges      — lista vertical de range-option buttons
  p-button             — "Empezar" primary full-width
```

### Fase reading

```
div.sr-execution
  div.reading-header   — flex row: left(barra counter) | center(bpm) | right(iconos)
  div.staff-container  — flex 1; overflow-y auto; min-height 300px
  div.fretboard-section — colapsable, max-width 360px centrado
  div.finish-cta       — visible solo cuando isFinished()
```

### Fase rating

Centrada, columna única, `max-width: 480px; margin: 0 auto`. Padding 24px.

## Responsive

| Elemento                       | Móvil (< 480px)                                   | Escritorio (≥ 480px)         |
| ------------------------------ | ------------------------------------------------- | ---------------------------- |
| `.reading-header`              | 2 filas: barra counter arriba, controles abajo    | 1 fila flex                  |
| `.staff-container`             | ancho 100vw, scroll horizontal si VexFlow no cabe | ancho contenedor             |
| `.fretboard-section`           | `max-width: 100%`                                 | `max-width: 360px`, centrado |
| `.rating-actions`              | `flex-direction: column`                          | `flex-direction: row`        |
| `p-selectbutton` (displayMode) | 2×2 grid                                          | fila de 4                    |

## Loading state

No hay carga asíncrona en este componente — el padre (`practice-execution-page`) carga la `ScaleWithFingerings` antes de montar el componente y la pasa como `@Input()`. Si el padre no encontró la escala, no monta el componente y muestra error en su lugar.

## Empty states

- **No hay notas en el rango activo** (el rango filtrado no produce notas de la ScaleFingering): al llamar `startReading()`, si `generateSequence()` devuelve array vacío → no arranca el metrónomo, muestra `p-message severity="warn"` con key `'sight_reading.execution.empty_range'` y un botón "Volver a preparación" que hace `phase.set('preparation')`.

## CSS classes (component-scoped)

```css
.sr-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* ── Preparation ─────────────────────────── */

.prep-screen {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: 480px;
  margin: 0 auto;
  padding: 24px 16px;
  width: 100%;
}

.prep-header {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.prep-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
  margin: 0;
}

.prep-subtitle {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.prep-ranges {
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
  margin-bottom: 4px;
  display: block;
}

.range-options {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.range-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  background: transparent;
  color: var(--text-color);
  font-size: var(--text-base);
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
  text-align: left;
}

.range-option:hover {
  background: var(--surface-hover);
}

.range-option--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 8%, transparent);
  color: var(--primary-color);
}

.range-option__name {
  flex: 1;
  font-weight: 500;
}

.range-option__badge {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  font-weight: 400;
}

.prep-start-btn {
  width: 100%;
}

/* ── Reading ─────────────────────────────── */

.reading-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--surface-border);
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px;
}

.reading-header__left,
.reading-header__center,
.reading-header__right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.bar-counter {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color);
  font-family: var(--font-mono, monospace);
}

.bpm-display {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.staff-container {
  flex: 1;
  overflow-y: auto;
  overflow-x: auto;
  padding: 16px;
  min-height: 200px;
}

.staff-container svg {
  display: block;
  width: 100%;
}

.fretboard-section {
  border-top: 1px solid var(--surface-border);
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.fretboard-controls {
  width: 100%;
  display: flex;
  justify-content: center;
}

.fretboard-diagram {
  max-width: 360px;
  width: 100%;
}

.finish-cta {
  padding: 16px;
  border-top: 1px solid var(--surface-border);
  flex-shrink: 0;
}

/* ── Rating ──────────────────────────────── */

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
}

.criterion-panel {
  padding: 12px 16px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
}

.criterion-text {
  font-size: var(--text-sm);
  color: var(--text-color);
}

.rating-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

@media (max-width: 479px) {
  .reading-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .reading-header__right {
    width: 100%;
    justify-content: flex-end;
  }

  .fretboard-diagram {
    max-width: 100%;
  }

  .rating-actions {
    flex-direction: column;
  }
}
```

## i18n keys

| Key                                              | Spanish                                                                       |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `sight_reading.execution.select_range`           | Selecciona el rango de notas                                                  |
| `sight_reading.execution.default_badge`          | por defecto                                                                   |
| `sight_reading.execution.start`                  | Empezar                                                                       |
| `sight_reading.execution.bars`                   | compases                                                                      |
| `sight_reading.execution.bar_counter`            | Compás {current} / {total}                                                    |
| `sight_reading.execution.finished`               | Completado                                                                    |
| `sight_reading.execution.show_fretboard`         | Mostrar mástil                                                                |
| `sight_reading.execution.hide_fretboard`         | Ocultar mástil                                                                |
| `sight_reading.execution.pause`                  | Pausar                                                                        |
| `sight_reading.execution.resume`                 | Reanudar                                                                      |
| `sight_reading.execution.finish_early`           | Terminar                                                                      |
| `sight_reading.execution.go_to_rating`           | Valorar sesión                                                                |
| `sight_reading.execution.empty_range`            | El rango seleccionado no contiene notas de esta digitación. Elige otro rango. |
| `sight_reading.execution.scale_load_error`       | Error al cargar la escala                                                     |
| `sight_reading.execution.summary.bars_completed` | Compases completados                                                          |
| `sight_reading.execution.summary.range_used`     | Rango practicado                                                              |
| `sight_reading.execution.met`                    | Lo conseguí                                                                   |
| `sight_reading.execution.not_met`                | No lo conseguí                                                                |
| `exercise.scales.display_mode.empty`             | Vacío                                                                         |
| `exercise.scales.display_mode.note`              | Nota                                                                          |
| `exercise.scales.display_mode.interval`          | Grado                                                                         |
| `exercise.scales.display_mode.finger`            | Dedo                                                                          |

## Validation

Sin formulario. La evaluación es manual — el usuario pulsa "Lo conseguí" o "No lo conseguí". No hay `app-validation-summary`.
