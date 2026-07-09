# DegreeChangesExecution

## Metadata

- **Type**: component (interactive practice execution)
- **Selector**: `app-degree-changes-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/degree-changes-execution.component.ts`
- **Mounted by**: resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042) when `currentExercise()!.snapshotExerciseType === 'degree_changes'`.

## Purpose

Componente de ejecución del tipo `degree_changes`. Genera una secuencia aleatoria de grados diatónicos de la escala configurada en el `DegreesDrill`, los muestra en un chart de dos filas (grado romano arriba, nombre del acorde abajo oculto), y el usuario toca los acordes correspondientes. El cursor avanza automáticamente en modo BPM o manualmente mediante "Siguiente". Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

> **Corrección (issue #307)**: el componente ya no recibe un `DegreesDrill` pre-cargado por el padre — es autosuficiente: carga su propio `DegreesDrill` desde `payload.degreesDrillId` vía `DegreesDrillService` inyectado, con su propio estado `drill`/`drillError`. Tampoco recibe `finishRequest`/`successCriterion`/`criterionResult`: posee su propio disparador de fin (`finishEarly()`, botón de stop en la cabecera) y emite `completed` (`boolean | null`) directamente — el criterio de éxito lo gestiona el widget compartido de `ExerciseExecutionShellComponent` desde #299, no este componente. Las secciones "criterion-section" y "rating" más abajo describen un diseño que nunca coincidió con el código real (`emitResult`, `successCriterion.type`, etc. no existen); la fase `'rating'` es además código inalcanzable — `finishEarly()` emite `completed` directamente sin transicionar a `phase.set('rating')`, igual que en `chord-changes-execution`/`fretboard-sweep-execution`.

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // { version: 1, degreesDrillId: string }
@Input() bpm: number | null = null                             // used in advanceMode 'bpm'
@Input() keybindings: ExecutionKeybindings | null = null
@Output() readonly completed = new EventEmitter<boolean | null>()
```

## State

```ts
// Self-loaded DegreesDrill
drill      = signal<DegreesDrill | null>(null)
drillError = signal(false)

// Carga asíncrona de la escala (arranca tras cargar el drill)
scale        = signal<Scale | null>(null)
scaleLoading = signal(true)

// Grados disponibles del drill (derivados una vez que scale está cargada)
availableDegreeInfos = computed<DegreeInfo[]>(() => {
  const s = scale()
  if (!s) return []
  return deriveScaleDegrees(s).filter(d => drill()!.selectedDegrees.includes(d.index))
})

// Fase
phase = signal<'executing' | 'rating'>('executing')

// Secuencia actual
sequence   = signal<DegreeInfo[]>([])   // drill.sequenceLength elementos aleatorios de availableDegreeInfos
cursorIndex = signal(0)

// Pistas
hintsVisible = signal(false)

// Estadísticas de sesión
chordsShown      = signal(0)    // total de acordes presentados desde el inicio
sequencesShown   = signal(0)    // secuencias completadas

// Criterio
criterionCount   = signal(0)    // actualizado por criterion widgets
criterionReached = signal(false)

// Keybinding hint
nextKeyLabel = computed(() =>
  keybindings?.nextNote
    ? keyLabel(keybindings.nextNote)
    : keyLabel(DEFAULT_KEYBINDINGS.nextNote)   // 'n'
)

// Timer BPM (solo advanceMode === 'bpm')
private bpmIntervalId: ReturnType<typeof setInterval> | null = null

// Servicios
scaleService = inject(ScaleService)
t            = inject(TranslateService)
```

### Utility: `deriveChordName(degreeIndex: number): string`

Método privado del componente. Usa `scale()` y `deriveScaleDegrees()`:

```ts
deriveChordName(degreeIndex: number): string {
  const s = scale()
  if (!s) return ''
  const CHROMATIC = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
  const rootIdx   = CHROMATIC.indexOf(s.root)
  const offset    = s.scaleType.intervals[degreeIndex]
  const chordRoot = CHROMATIC[(rootIdx + offset) % 12]
  const info      = deriveScaleDegrees(s).find(d => d.index === degreeIndex)
  const suffix    = info?.quality === 'minor'      ? 'm'
                  : info?.quality === 'diminished' ? 'dim'
                  : info?.quality === 'augmented'  ? 'aug'
                  : ''
  return chordRoot + suffix
}
// Ejemplos en Sol mayor: I→'G', IIm→'Am', IIIm→'Bm', IV→'C', V→'D', VIm→'Em', VIIdim→'F#dim'
```

`deriveScaleDegrees()` es la misma función pura de `frontend/src/app/domain/scale.ts` definida en `degrees-drill-form.spec.md`.

## Template

```
div.degree-changes-execution

  ── CARGA DEL DRILL ────────────────────────────────────────────────
  @if drillError()
    div.loading-screen
      p-message severity="error" [text]: 'degree_changes.execution.drill_load_error' | translate

  ── DRILL CARGADO ──────────────────────────────────────────────────
  @else if drill(); as drill

    ── CARGA DE ESCALA ────────────────────────────────────────────────
    @if scaleLoading()
      div.loading-screen
        p-skeleton height="48px" styleClass="w-full mb-3"
        p-skeleton height="120px" styleClass="w-full"

    ── FASE: executing ────────────────────────────────────────────────
    @else if phase() === 'executing'

    div.exec-screen

      // Barra superior: título drill + botón terminar
      div.exec-header
        span.exec-title  {{ drill.name }}
        p-button [text] severity="secondary" icon="pi pi-stop-circle"
          [pTooltip]: 'degree_changes.execution.finish' | translate
          tooltipPosition: 'bottom'
          (onClick): finishEarly()

      // Chart de dos filas — scroll horizontal
      div.chord-chart-wrapper
        div.chord-chart
          @for (item of sequence(); track $index; let i = $index)
            div.chord-slot
              [class.active]: cursorIndex() === i
              [attr.data-index]: i
              span.chord-slot__roman  {{ item.roman }}
              span.chord-slot__name [class.hidden]="!hintsVisible()"
                {{ deriveChordName(item.index) }}

      // Controles bajo el chart
      div.exec-controls
        p-button
          [label]: hintsVisible()
            ? ('degree_changes.execution.hide_hints' | translate)
            : ('degree_changes.execution.show_hints' | translate)
          [icon]: hintsVisible() ? 'pi pi-eye-slash' : 'pi pi-eye'
          severity="secondary"
          (onClick): toggleHints()

        @if drill.advanceMode === 'manual'
          p-button severity="primary"
            [label]: 'degree_changes.execution.next' | translate
            icon: 'pi pi-forward'
            (onClick): advanceChord()
            [pTooltip]: nextKeyLabel()
            tooltipPosition: 'top'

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
          app-criterion-free [criterion]: successCriterion

        @else if successCriterion.type === 'bpm_target'
          div.criterion-text-only
            span  {{ 'degree_changes.execution.bpm_reference' | translate }}
            span.bpm-value  {{ successCriterion.bpm }} bpm

  ── FASE: rating ───────────────────────────────────────────────────
  @else if phase() === 'rating'

    div.rating-screen

      // Resumen de sesión
      div.session-summary
        div.summary-row
          span.summary-label  i18n: 'degree_changes.execution.summary.chords_shown'
          span.summary-value  {{ chordsShown() }}
        div.summary-row
          span.summary-label  i18n: 'degree_changes.execution.summary.sequences_shown'
          span.summary-value  {{ sequencesShown() }}
        @if successCriterion.type === 'repetitions'
          div.summary-row
            span.summary-label  i18n: 'degree_changes.execution.summary.correct'
            span.summary-value  {{ criterionCount() }}
        @if successCriterion.type === 'consecutive_repetitions'
          div.summary-row
            span.summary-label  i18n: 'degree_changes.execution.summary.best_streak'
            span.summary-value  {{ criterionCount() }}

      // Resultado automático (repetitions / consecutive_repetitions)
      @if successCriterion.type === 'repetitions' || successCriterion.type === 'consecutive_repetitions'
        div.auto-result
          p-tag
            [severity]: criterionReached() ? 'success' : 'danger'
            [value]: (criterionReached()
              ? 'degree_changes.execution.criterion_met'
              : 'degree_changes.execution.criterion_not_met') | translate
          p-button severity="primary" styleClass="w-full mt-4"
            [label]: 'degree_changes.execution.back_to_practice' | translate
            (onClick): emitResult(criterionReached())

      // Evaluación manual (free / bpm_target)
      @if successCriterion.type === 'free' || successCriterion.type === 'bpm_target'
        div.criterion-panel
          @if successCriterion.type === 'free'
            app-criterion-free [criterion]: successCriterion
          @else
            div.criterion-text-only
              span  {{ 'degree_changes.execution.bpm_reference' | translate }}
              span.bpm-value  {{ successCriterion.bpm }} bpm
        div.rating-actions
          p-button severity="danger" icon="pi pi-times"
            [label]: 'degree_changes.execution.not_met' | translate
            (onClick): emitResult(false)
          p-button severity="success" icon="pi pi-check"
            [label]: 'degree_changes.execution.met' | translate
            (onClick): emitResult(true)
```

## Interactions

### `ngOnInit()`

1. `loadScale()`.
2. Registra listener de teclado: `document.addEventListener('keydown', this.onKeydown)`.

### `loadScale()`

- `scaleLoading.set(true)`.
- `ScaleService.getOne(drill.scaleId)` → `scale.set(result)`.
- Una vez cargada: `generateSequence()`, `startBpmTimer()` (si `drill.advanceMode === 'bpm'`).
- `scaleLoading.set(false)` (en finally).

### `generateSequence()`

1. Pool = `availableDegreeInfos()` (derivado del scale cargado, filtrado a `drill.selectedDegrees`).
2. `sequence.set(Array.from({ length: drill.sequenceLength }, () => pool[Math.floor(Math.random() * pool.length)]))`.
3. `cursorIndex.set(0)`.
4. `hintsVisible.set(false)`.

### `startBpmTimer()` (solo si `drill.advanceMode === 'bpm'`)

```ts
const intervalMs = (60 / bpm) * drill.beatsPerChord * 1000
this.bpmIntervalId = setInterval(() => this.advanceChord(), intervalMs)
```

### `stopBpmTimer()`

```ts
if (this.bpmIntervalId !== null) {
  clearInterval(this.bpmIntervalId)
  this.bpmIntervalId = null
}
```

### `advanceChord()`

1. `chordsShown.update(n => n + 1)`.
2. Si `cursorIndex() >= drill.sequenceLength - 1`:
   - `sequencesShown.update(n => n + 1)`.
   - `generateSequence()` (reset cursor + hintsVisible internamente).
   - `scrollActiveTo Center()`.
   - return.
3. `cursorIndex.update(n => n + 1)`.
4. `scrollActiveToCenter()`.

### `scrollActiveToCenter()`

```ts
// Ejecutado en el siguiente tick para que Angular haya actualizado el DOM
setTimeout(() => {
  this.el.nativeElement
    .querySelector('.chord-slot.active')
    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
}, 0)
```

(`el = inject(ElementRef)`)

### `toggleHints()`

`hintsVisible.update(v => !v)`.

### `finishEarly()`

1. `stopBpmTimer()`.
2. `chordsShown.update(n => n + 1)`.
3. `phase.set('rating')`.

### `emitResult(met: boolean)`

`criterionResult.emit({ met })`.

### `onKeydown(e: KeyboardEvent)`

- Si `e.target` es `<input>` o `<textarea>` → return.
- Si `phase() !== 'executing'` → return.
- Si `matchesKey(e, keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote)` → `advanceChord()`.

### `ngOnDestroy()`

- `stopBpmTimer()`.
- `document.removeEventListener('keydown', this.onKeydown)`.

## Layout

### Fase executing

```
div.exec-screen        — flex column, height 100%
  div.exec-header      — flex row space-between; nombre drill + botón terminar; border-bottom
  div.chord-chart-wrapper — overflow-x auto; padding 16px 0
    div.chord-chart    — flex row; gap 8px; min-width fit-content
      div.chord-slot × N  — flex column; slot individual
  div.exec-controls    — flex row; gap 8px; centrado; padding 12px 16px
  div.criterion-section — widget criterio; padding 12px 16px
```

### Dimensiones del chord-slot

- Ancho mínimo: `56px`; padding: `8px 12px`
- `.chord-slot__roman`: `font-size: 1.4rem; font-weight: 700`
- `.chord-slot__name`: `font-size: var(--text-sm); opacity: 0` cuando `.hidden`; `opacity: 1` cuando visible
- Slot activo `.active`: `border-color: var(--primary-color); background: color-mix(in srgb, var(--primary-color) 12%, transparent)`

### Fase rating

Centrada, columna única, `max-width: 480px; margin: 0 auto; padding: 24px 16px`.

## Responsive

| Elemento             | Móvil (< 480px)                     | Escritorio (≥ 480px)                 |
| -------------------- | ----------------------------------- | ------------------------------------ |
| `.chord-slot__roman` | `font-size: 1.2rem`                 | `font-size: 1.4rem`                  |
| `.chord-slot`        | `min-width: 48px; padding: 6px 8px` | `min-width: 56px; padding: 8px 12px` |
| `.exec-controls`     | `flex-wrap: wrap; gap: 8px`         | `flex-direction: row; gap: 8px`      |
| `.rating-actions`    | `flex-direction: column`            | `flex-direction: row`                |
| `.exec-header`       | `padding: 8px 12px`                 | `padding: 10px 16px`                 |

## Loading state

Mientras `scaleLoading()`: dos `p-skeleton` dentro de `.loading-screen`. Si falla la carga de la escala: el componente no renderiza el chart; el padre ya habrá mostrado el error si el drill falla (la escala se carga dentro del componente, por lo que un fallo de escala debe mostrar un `p-message severity="error"` inline con `'degree_changes.execution.scale_load_error'` en lugar del chart).

## Empty states

No aplica — `availableDegreeInfos` siempre tiene al menos 1 elemento (validado en el formulario del drill).

## CSS classes (component-scoped)

```css
.degree-changes-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* ── Loading ─────────────────────────────────── */

.loading-screen {
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 480px;
  margin: 0 auto;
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

.exec-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--text-color-secondary);
}

.chord-chart-wrapper {
  overflow-x: auto;
  padding: 20px 16px;
  flex: 1;
  display: flex;
  align-items: center;
}

.chord-chart {
  display: flex;
  flex-direction: row;
  gap: 8px;
  min-width: fit-content;
}

.chord-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 56px;
  padding: 8px 12px;
  border-radius: 6px;
  border: 2px solid var(--surface-border);
  background: var(--surface-card);
  transition:
    border-color 0.15s,
    background 0.15s;
  user-select: none;
}

.chord-slot.active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
}

.chord-slot__roman {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--text-color);
  font-family: var(--font-mono, monospace);
  line-height: 1;
}

.chord-slot.active .chord-slot__roman {
  color: var(--primary-color);
}

.chord-slot__name {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-color-secondary);
  opacity: 1;
  transition: opacity 0.2s;
  white-space: nowrap;
}

.chord-slot__name.hidden {
  opacity: 0;
  pointer-events: none;
}

.exec-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--surface-border);
  flex-shrink: 0;
  flex-wrap: wrap;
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
  .chord-slot {
    min-width: 48px;
    padding: 6px 8px;
  }

  .chord-slot__roman {
    font-size: 1.2rem;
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

| Key                                                | Spanish                             |
| -------------------------------------------------- | ----------------------------------- |
| `degree_changes.execution.finish`                  | Terminar                            |
| `degree_changes.execution.show_hints`              | Pista                               |
| `degree_changes.execution.hide_hints`              | Ocultar pista                       |
| `degree_changes.execution.next`                    | Siguiente                           |
| `degree_changes.execution.bpm_reference`           | Objetivo BPM:                       |
| `degree_changes.execution.scale_load_error`        | Error al cargar la escala del drill |
| `degree_changes.execution.drill_load_error`        | Error al cargar el drill            |
| `degree_changes.execution.summary.chords_shown`    | Acordes presentados                 |
| `degree_changes.execution.summary.sequences_shown` | Secuencias completadas              |
| `degree_changes.execution.summary.correct`         | Aciertos                            |
| `degree_changes.execution.summary.best_streak`     | Mejor racha                         |
| `degree_changes.execution.criterion_met`           | Criterio conseguido                 |
| `degree_changes.execution.criterion_not_met`       | Criterio no conseguido              |
| `degree_changes.execution.back_to_practice`        | Volver a la práctica                |
| `degree_changes.execution.met`                     | Lo conseguí                         |
| `degree_changes.execution.not_met`                 | No lo conseguí                      |

## Validation

Sin formulario. La evaluación es manual ("Lo conseguí / No lo conseguí") para `free` y `bpm_target`, o auto-calculada para `repetitions` y `consecutive_repetitions`. No hay `app-validation-summary`.
