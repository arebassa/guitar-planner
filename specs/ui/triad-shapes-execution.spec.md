# TriadShapesExecution

## Metadata

- **Type**: component (execution panel inside `practice-execution-page`)
- **Selector**: `app-triad-shapes-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/triad-shapes-execution.component.ts`
- **Used from**: `practice-execution-page` when the active exercise has `type === 'triad_shapes'`, resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042)

## Purpose

Execution component for `triad_shapes`. Self-contained — loads its own `TriadShapeDrill` from `payload.triadShapeDrillId` and every `TriadShape` needed to resolve fingerings for the drill's `qualities` × `stringSets` × `inversions`. Each round draws a random `(root, quality, stringSet, inversion)` from the drill's filtered pool, resolves the matching `TriadShape`, and shows it as an absolute fretboard diagram positioned at the drawn root. Advances automatically (countdown/metronome) or manually ("Siguiente"). No preparation-phase content of its own — unlike `fretboard_sweep`'s optional show/hide fretboard toggle, the diagram is always shown here (it's the entire point of the exercise), so there is nothing to configure before Empezar; `start()` (ADR-0049's unified start gate) goes straight to the executing phase. Implements `ExerciseExecutionComponent` (`frontend/src/app/domain/exercise-type.ts`).

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // { version: 1, triadShapeDrillId: string }
@Input() bpm: number | null = null                              // unused
@Input() keybindings: ExecutionKeybindings | null = null
@Output() readonly completed = new EventEmitter<boolean | null>()
```

## State

```ts
// Loading
drill = signal<TriadShapeDrill | null>(null)
shapes = signal<TriadShape[]>([]) // all TriadShapes matching the drill's qualities×stringSets×inversions
drillError = signal(false)

// Draw queue — always open-ended (triad_shapes has no noteCount/session-length concept, ADR-0070),
// generated in growing batches, same "extend on demand" strategy as fretboard_sweep's noteCount === null branch
queue = signal<DrawnTriad[]>([])
queueIndex = signal(0)
current = computed<DrawnTriad | null>(() => queue()[queueIndex()] ?? null)

interface DrawnTriad {
  root: ChromaticNote
  quality: TriadQuality
  stringSet: TriadStringSet
  inversion: TriadInversion
}

// Countdown timer (countdown mode only)
countdownRemaining = signal(0)
countdownPct = computed(() =>
  drill()?.timer.mode === 'countdown'
    ? Math.round((countdownRemaining() / drill()!.timer.seconds) * 100)
    : 100,
)

// Criterion
criterionCount = signal(0)
criterionReached = signal(false)

// Resolved shape + fretboard rendering for the current draw
currentShape = computed<TriadShape | null>(() => {
  const c = current()
  if (!c) return null
  return (
    shapes().find(
      (s) => s.quality === c.quality && s.stringSet === c.stringSet && s.inversion === c.inversion,
    ) ?? null
  )
})

currentPositions = computed<Array<{ string: number; fret: number }>>(() => {
  const shape = currentShape()
  const c = current()
  if (!shape || !c) return []
  return resolveAbsolutePositions(shape, c.root) // see below
})

markers = computed<FretboardMarker[]>(() => currentPositions()) // no shape/label/color override — every triad note is equally essential, same convention as app-triad-shape-diagram

fretboardWindow = computed<{ from: number; to: number }>(() => {
  const positions = currentPositions()
  if (positions.length === 0) return { from: 0, to: 4 }
  const frets = positions.map((p) => p.fret)
  return { from: Math.max(0, Math.min(...frets) - 1), to: Math.min(22, Math.max(...frets) + 1) }
})

// Keybinding hint
nextKeyLabel = computed(
  () =>
    keybindings?.nextNote ? keyLabel(keybindings.nextNote) : keyLabel(DEFAULT_KEYBINDINGS.nextNote), // 'n'
)

// Services
countdownTimerService = inject(CountdownTimerService)
drillService = inject(TriadShapeDrillService)
shapeService = inject(TriadShapeService)
t = inject(TranslateService)
```

> **`resolveAbsolutePositions(shape, root)`**: private domain-layer utility (not this component's concern to derive here — same black-boxing convention `fretboard-sweep-execution.spec.md` already uses for its own `findNotePositions()`). For each of `shape.notes` (relative fret offsets against standard EADGBE tuning), computes the absolute fret on that string that sounds the correct pitch for `root` given the shape's own anchor note — returns `{ string, fret }[]`.

> **`CountdownTimerService`** — shared, same interface `fretboard-sweep-execution.spec.md` documents (`start`/`pause`/`resume`/`isPaused`/`stop`).

## Template

```
div.triad-shapes-execution

  div.exec-screen

    div.exec-header
      span.draw-counter
        i18n-interpolate: 'triad_shapes.execution.draw_counter'
        // → "Tríada {current}"
        // {current}: queueIndex() + 1

    div.current-triad-display
      span.triad-name → currentLabel()
      // e.g. "Do mayor" — root + quality, translated

    span.triad-subtitle → currentSubtitle()
    // e.g. "Cuerdas 4-3-2 · Raíz" — stringSet + inversion, translated

    @if (drill()?.timer?.mode === 'countdown') {
      div.timer-section
        p-progressbar [value]="countdownPct()" [showValue]="false" styleClass="timer-bar"
        span.timer-label {{ countdownRemaining() }} i18n: 'triad_shapes.execution.seconds_label'
    }

    div.criterion-section
      @switch (successCriterion.type) {
        @case ('repetitions') {
          app-criterion-counter [criterion]="successCriterion" [keybindings]="keybindings"
            (countChange)="criterionCount.set($event)" (reachedChange)="criterionReached.set($event)"
        }
        @case ('consecutive_repetitions') {
          app-criterion-consecutive [criterion]="successCriterion" [keybindings]="keybindings"
            (countChange)="criterionCount.set($event)" (reachedChange)="criterionReached.set($event)"
        }
        @case ('free') {
          app-criterion-free [criterion]="successCriterion"
        }
        @case ('bpm_target') {
          div.criterion-text-only
            span {{ 'triad_shapes.execution.bpm_reference' | translate }}
            span.bpm-value {{ successCriterion.bpm }} bpm
        }
      }

    div.siguiente-section
      p-button severity="secondary"
        [label]: 'triad_shapes.execution.next' | translate
        icon: 'pi pi-forward'
        (onClick): advance()
        [pTooltip]: nextKeyHint()
        tooltipPosition: 'top'

    div.fretboard-section
      app-fretboard-svg
        [fretFrom]: fretboardWindow().from
        [fretTo]: fretboardWindow().to
        [strings]: currentShape() ? stringsOf(current()!.stringSet) : []
        [markers]: markers()
```

`stringsOf(stringSet)`: pure helper, `'4-3-2'` → `[4, 3, 2]` — same string-set-to-array parsing used by `app-triad-shape-diagram`/`app-triad-shape-editor`.

## Interactions

### `ngOnInit()`

- `loadDrill()` (async).
- Listens to `keydown` for the `nextNote` keybinding (default `'n'`), same as `fretboard_sweep`.

### `loadDrill()`

- `drillService.getById(payload.triadShapeDrillId)` → `drill.set(result)`.
- `shapeService.getAll()` (or a filtered variant, if the API supports it — either way ends up with every `TriadShape` matching the drill's `qualities`/`stringSets`/`inversions`) → `shapes.set(result)`.
- On error or missing `triadShapeDrillId`: `drillError.set(true)` — shows `triad_shapes.execution.drill_load_error` instead of the content.

### `start()`

Called by `practice-execution-page` (ADR-0049's shared Empezar), not a local button — required by `ExerciseExecutionComponent`.

1. Generates an initial batch of `DrawnTriad`s (each field independently randomized from the drill's `roots`/`qualities`/`stringSets`/`inversions`) — batch size a fixed constant (e.g. 30), same "generate ahead, extend on demand" strategy as `fretboard_sweep`'s open-ended `noteQueue`.
2. `queueIndex.set(0)`.
3. If `drill()!.timer.mode === 'countdown'`: `startCountdown()`.

### `startCountdown()`

Same shape as `fretboard_sweep`'s: `countdownRemaining.set(drill()!.timer.seconds)`, `countdownTimerService.start(seconds, onTick, onComplete)`, `onComplete` calls `advance()`.

### `advance()`

1. `countdownTimerService.stop()` (if countdown mode).
2. `queueIndex.update(n => n + 1)`.
3. If `queueIndex()` is within 3 of the end of `queue()`: append another batch of random draws.
4. If `drill()!.timer.mode === 'countdown'`: `startCountdown()`.

There is no `isFinished()`/auto-complete — `triad_shapes` is always open-ended (no `noteCount`-equivalent field on `TriadShapeDrill`), so the only way out is the shell's own "Terminar".

### `finish()`

- `countdownTimerService.stop()`.
- `completed.emit(null)`.

Called by the shared shell's "Terminar" button (ADR-0044 convention), not a component-owned button.

### `pause()` / `resume()` / `isPaused()`

Delegate to `countdownTimerService`. Safe no-ops when `drill()!.timer.mode !== 'countdown'`.

### `currentLabel()` / `currentSubtitle()`

- `currentLabel()`: `` `${current()!.root} ${t.instant('library.triad_shape.quality.' + current()!.quality)}` `` (e.g. `"C Mayor"`).
- `currentSubtitle()`: `` `${t.instant('library.triad_shape.string_set.' + current()!.stringSet)} · ${t.instant('library.triad_shape.inversion.' + current()!.inversion)}` `` — reuses the same i18n keys `library-triad-shapes-page`/`library-triad-shape-drill-form-page` already define.

### `nextKeyHint()`

Same as `fretboard_sweep`: returns a descriptive string of the keybinding, e.g. `"[ n ]"`.

### `onKeydown(e)`

- If `e.target` is `<input>`/`<textarea>` → return.
- If not started (`queue().length === 0`) → return.
- If key matches `keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote` → `advance()`.

### `ngOnDestroy()`

`countdownTimerService.stop()`; removes the `keydown` listener.

## Layout

```
div.exec-screen        — flex column, height 100%
  div.exec-header      — draw counter; padding 10px 16px; border-bottom
  div.current-triad-display — flex 1, centered; root+quality in large text
  span.triad-subtitle   — centered, secondary color, below the name
  div.timer-section     — countdown mode only
  div.criterion-section — matching criterion widget
  div.siguiente-section — centered "Siguiente" button
  div.fretboard-section — app-fretboard-svg, always visible (unlike fretboard_sweep, no toggle)
```

No preparation-phase markup — `drillError()` gates the whole content (`@if (drillError()) { error message } @else { div.exec-screen ... }`), same "load error replaces content" pattern as `fretboard_sweep`.

## Responsive

| Element             | Mobile (< 480px)                    | Desktop (≥ 480px)                  |
| ------------------- | ----------------------------------- | ---------------------------------- |
| `.triad-name`       | `font-size: 48px`                   | `font-size: 72px`                  |
| `app-fretboard-svg` | `max-width: 100%; overflow-x: auto` | `max-width: 480px; margin: 0 auto` |
| `.exec-header`      | `padding: 8px 12px`                 | `padding: 10px 16px`               |

## Loading state

While `drill()` is `null` and `drillError()` is `false` (load still in flight): nothing renders yet — same as `fretboard_sweep`, the parent (`practice-execution-page`) doesn't mount this component until the exercise itself is ready, so there is no separate in-component skeleton for the drill fetch; the brief gap before `drill()` resolves is not designed for (matches `fretboard_sweep`'s own "no loading state" note).

## Empty states

N/A — `TriadShapeDrill.roots`/`qualities`/`stringSets`/`inversions` are each validated non-empty on save (`library-triad-shape-drill-form-page.spec.md`'s `isValid()`), so the pool always has at least one eligible combination.

## CSS classes (component-scoped)

Inherits `fretboard_sweep`'s executing-phase classes where the structure matches: `.exec-screen`, `.exec-header`, `.timer-section`, `.timer-label`, `.timer-bar`, `.criterion-section`, `.criterion-text-only`, `.bpm-value`, `.siguiente-section`, `.fretboard-section`. New/renamed classes:

```css
.triad-shapes-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.draw-counter {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  font-family: var(--font-mono, monospace);
}

.current-triad-display {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
}

.triad-name {
  font-size: 72px;
  font-weight: 700;
  color: var(--text-color);
  line-height: 1;
  user-select: none;
}

.triad-subtitle {
  font-size: var(--text-base);
  color: var(--text-color-secondary);
}

@media (max-width: 479px) {
  .triad-name {
    font-size: 48px;
  }

  .exec-header {
    padding: 8px 12px;
  }
}
```

## i18n keys

| Key                                       | Spanish                                            |
| ----------------------------------------- | -------------------------------------------------- |
| `triad_shapes.execution.draw_counter`     | Tríada {current}                                   |
| `triad_shapes.execution.seconds_label`    | s                                                  |
| `triad_shapes.execution.next`             | Siguiente                                          |
| `triad_shapes.execution.bpm_reference`    | Objetivo BPM:                                      |
| `triad_shapes.execution.drill_load_error` | Error al cargar el ejercicio de fluidez de tríadas |

Reused unchanged: all `library.triad_shape.quality.*` / `string_set.*` / `inversion.*` keys.

## Validation

No form. Evaluation is manual ("Lo conseguí" / "No lo conseguí", via the shell) for `free`/`bpm_target`, auto-calculated for `repetitions`/`consecutive_repetitions` — same convention as `fretboard_sweep`/`chord_changes`. No `<app-validation-summary>`.
