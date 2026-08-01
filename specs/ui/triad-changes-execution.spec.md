# TriadChangesExecution

## Metadata

- **Type**: component (execution panel inside `practice-execution-page`)
- **Selector**: `app-triad-changes-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/triad-changes-execution.component.ts`
- **Used from**: `practice-execution-page` when the active exercise has `type === 'triad_changes'`, resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042)

## Purpose

Execution component for `triad_changes`. Self-contained — loads its own `TriadDrill`, the referenced `Scale`, and every `TriadShape` needed to resolve fingerings. Each round shows one diatonic degree's triad with real fingering, drawn from the drill's `selectedDegrees` × `stringSets`, with inversion resolved per `inversionMode`. No preparation-phase content of its own (same reasoning as `triad-shapes-execution` — nothing to configure before Empezar). Implements `ExerciseExecutionComponent`.

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // { version: 1, triadDrillId: string }
@Input() bpm: number | null = null                              // unused
@Input() keybindings: ExecutionKeybindings | null = null
@Output() readonly completed = new EventEmitter<boolean | null>()
```

## State

```ts
drill = signal<TriadDrill | null>(null)
scale = signal<Scale | null>(null)
shapes = signal<TriadShape[]>([])
drillError = signal(false)

queue = signal<DrawnDegreeTriad[]>([])
queueIndex = signal(0)
current = computed<DrawnDegreeTriad | null>(() => queue()[queueIndex()] ?? null)

interface DrawnDegreeTriad {
  degreeIndex: number // 0-based index into Scale.scaleType.intervals
  root: ChromaticNote // derived from the scale + degreeIndex
  quality: TriadQuality // derived from the scale + degreeIndex, via deriveScaleDegrees (degrees-drill-form.spec.md)
  stringSet: TriadStringSet
  inversion: TriadInversion
}

countdownRemaining = signal(0) // unused in 'bpm'/'manual' advanceMode — TriadDrill has no countdown timer mode, only beatsPerChord (bpm) or manual "Siguiente"; kept for structural parity with the metronome-driven advance below

criterionCount = signal(0)
criterionReached = signal(false)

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
  return resolveAbsolutePositions(shape, c.root) // same utility as triad-shapes-execution
})

markers = computed<FretboardMarker[]>(() => currentPositions())

fretboardWindow = computed<{ from: number; to: number }>(() => {
  const positions = currentPositions()
  if (positions.length === 0) return { from: 0, to: 4 }
  const frets = positions.map((p) => p.fret)
  return { from: Math.max(0, Math.min(...frets) - 1), to: Math.min(22, Math.max(...frets) + 1) }
})

nextKeyLabel = computed(() =>
  keybindings?.nextNote ? keyLabel(keybindings.nextNote) : keyLabel(DEFAULT_KEYBINDINGS.nextNote),
)

// Metronome-style bpm advance, when drill.advanceMode === 'bpm' (mirrors chord_changes/degree_changes'
// own "fixed beats per chord at the Exercise's BPM" cursor, not a countdown-seconds timer)
beatCursorService = inject(BeatCursorService)
drillService = inject(TriadDrillService)
scaleService = inject(ScaleService)
shapeService = inject(TriadShapeService)
t = inject(TranslateService)
```

> **`resolveAbsolutePositions(shape, root)`**: same black-boxed domain utility `triad-shapes-execution.spec.md` already documents.

> **`deriveScaleDegrees(scale)`**: same pure function `degrees-drill-form.spec.md` documents — for each degree index, derives `{ index, roman, quality }`. Used here to get each selected degree's `quality`; the **root** note is `scale.root` transposed by that degree's own interval (`scale.scaleType.intervals[degreeIndex]` semitones above `scale.root`) — same pitch-class arithmetic `chord_changes`/`degree_changes` already rely on elsewhere, not re-derived here.

> **`BeatCursorService`**: shared service already used by `chord_changes`/`chord_progression`/`caged` for their own "advance every N beats at the Exercise's BPM" cursor (fallback 60 bpm when unset) — reused here unchanged for `triad_changes`' `bpm` advance mode, with `beatsPerChord` in place of `beatsPerShape`/"4 beats per chord".

## Template

```
div.triad-changes-execution

  div.exec-screen

    div.exec-header
      span.draw-counter
        i18n-interpolate: 'triad_changes.execution.draw_counter'
        // → "Tríada {current}"
        // {current}: queueIndex() + 1

    div.current-triad-display
      span.triad-roman → current()?.degreeIndex != null ? romanFor(current()!.degreeIndex) : ''
      // e.g. "IV" — the Roman numeral, same convention as degree_changes' own top row
      span.triad-name → currentLabel()
      // e.g. "Do mayor" — root + quality, translated (same as triad-shapes-execution)

    span.triad-subtitle → currentSubtitle()
    // e.g. "Cuerdas 4-3-2 · 1ª inversión"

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
            span {{ 'triad_changes.execution.bpm_reference' | translate }}
            span.bpm-value {{ successCriterion.bpm }} bpm
        }
      }

    @if (drill()?.advanceMode === 'manual') {
      div.siguiente-section
        p-button severity="secondary"
          [label]: 'triad_changes.execution.next' | translate
          icon: 'pi pi-forward'
          (onClick): advance()
          [pTooltip]: nextKeyHint()
          tooltipPosition: 'top'
    }

    div.fretboard-section
      app-fretboard-svg
        [fretFrom]: fretboardWindow().from
        [fretTo]: fretboardWindow().to
        [strings]: currentShape() ? stringsOf(current()!.stringSet) : []
        [markers]: markers()
```

`romanFor(degreeIndex)`: looks up `deriveScaleDegrees(scale()!)[degreeIndex].roman`. `stringsOf(stringSet)`: same pure helper `triad-shapes-execution` already defines.

Unlike `triad-shapes-execution`, there is no `.timer-section`/countdown progress bar — `TriadDrill.advanceMode` is `'bpm'` (a `BeatCursorService`-driven metronome-style cursor, no visible countdown bar, same convention as `chord_changes`/`degree_changes`) or `'manual'` (the "Siguiente" button, shown only in that mode).

## Interactions

### `ngOnInit()`

- `loadDrill()` (async).
- Listens to `keydown` for the `nextNote` keybinding (manual mode only).

### `loadDrill()`

- `drillService.getById(payload.triadDrillId)` → `drill.set(result)`.
- `scaleService.getById(drill.scaleId)` → `scale.set(result)`.
- `shapeService.getAll()` (or filtered) → `shapes.set(result)`.
- On error or missing `triadDrillId`: `drillError.set(true)` → shows `triad_changes.execution.drill_load_error`.

### `start()`

Called by `practice-execution-page` (ADR-0049).

1. Builds the initial `queue` (batch of ~30 "units", see **Queue generation** below).
2. `queueIndex.set(0)`.
3. If `drill()!.advanceMode === 'bpm'`: starts `beatCursorService` at `drill()!.beatsPerChord` beats per entry, `(tick) => advance()`.

### Queue generation

Each **unit** is one random `(degreeIndex, stringSet)` pair drawn from `drill.selectedDegrees` × `drill.stringSets`, expanded into 1–3 `DrawnDegreeTriad` queue entries depending on `inversionMode`:

- **`fixed`**: exactly 1 entry, `inversion: drill.inversion`.
- **`all_three`**: up to 3 entries, one per inversion (`root`, `first`, `second`), **in that fixed order** — an inversion is dropped from the unit (not the whole unit) if its resolved absolute position falls outside `[drill.fretFrom, drill.fretTo]`; if all 3 fall outside, the whole unit is redrawn.
- A `degreeIndex` whose derived `quality` doesn't match one of `TriadShape`'s 4 supported qualities is redrawn (ADR-0070's silent-skip convention — same as CAGED's untagged-shape skip, applied here at draw time instead of at save time since it depends on the Scale's actual intervals, not just the drill's own config).

`queue` extends with another batch once `queueIndex()` is within 3 entries of the end — same "generate ahead, extend on demand" strategy as `triad-shapes-execution`'s open-ended queue. There is no `sequenceLength`/finite-session concept (ADR-0070) — this stays open-ended until "Terminar".

### `advance()`

1. `queueIndex.update(n => n + 1)`.
2. Extends `queue` if needed (see above).

`beatCursorService` calls this automatically every `beatsPerChord` beats in `bpm` mode; the "Siguiente" button calls it directly in `manual` mode.

### `finish()`

- `beatCursorService.stop()` (no-op if not running, e.g. `manual` mode).
- `completed.emit(null)`.

Called by the shared shell's "Terminar" (not a component-owned button).

### `pause()` / `resume()` / `isPaused()`

Delegate to `beatCursorService`, same as `chord_changes`/`caged`. Safe no-ops in `manual` mode.

### `currentLabel()` / `currentSubtitle()`

- `currentLabel()`: `` `${current()!.root} ${t.instant('library.triad_shape.quality.' + current()!.quality)}` ``.
- `currentSubtitle()`: `` `${t.instant('library.triad_shape.string_set.' + current()!.stringSet)} · ${t.instant('library.triad_shape.inversion.' + current()!.inversion)}` ``.

### `onKeydown(e)`

Only relevant in `manual` mode. Same guard structure as `triad-shapes-execution`: ignores `<input>`/`<textarea>` targets, ignores before `start()`, matches `keybindings?.nextNote`.

### `ngOnDestroy()`

`beatCursorService.stop()`; removes the `keydown` listener.

## Layout

```
div.exec-screen
  div.exec-header          — draw counter
  div.current-triad-display — Roman numeral (small, above) + root+quality (large), centered
  span.triad-subtitle       — string set + inversion, centered, secondary color
  div.criterion-section     — matching criterion widget
  div.siguiente-section     — only in manual advanceMode
  div.fretboard-section     — app-fretboard-svg, always visible
```

## Responsive

Same table as `triad-shapes-execution.spec.md` (`.triad-name` 48px/72px, `app-fretboard-svg` full-width/480px, `.exec-header` padding 8px/10px), plus:

| Element        | Mobile (< 480px)  | Desktop (≥ 480px) |
| -------------- | ----------------- | ----------------- |
| `.triad-roman` | `font-size: 20px` | `font-size: 28px` |

## Loading state

Same as `triad-shapes-execution` — no in-component skeleton for the drill/scale/shapes fetch; the parent doesn't mount this component until the exercise is ready.

## Empty states

N/A — `TriadDrill.selectedDegrees`/`stringSets` are validated non-empty on save (`library-triad-drill-form-page.spec.md`), and a degree whose derived quality has no matching `TriadShape` is redrawn rather than shown empty (see Queue generation).

## CSS classes (component-scoped)

Inherits `triad-shapes-execution`'s classes (`.exec-screen`, `.exec-header`, `.draw-counter`, `.current-triad-display`, `.triad-name`, `.triad-subtitle`, `.criterion-section`, `.criterion-text-only`, `.bpm-value`, `.siguiente-section`, `.fretboard-section`) unchanged. New:

```css
.triad-changes-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.triad-roman {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-color-secondary);
  font-family: var(--font-mono, monospace);
}

@media (max-width: 479px) {
  .triad-roman {
    font-size: 20px;
  }
}
```

## i18n keys

| Key                                        | Spanish                                  |
| ------------------------------------------ | ---------------------------------------- |
| `triad_changes.execution.draw_counter`     | Tríada {current}                         |
| `triad_changes.execution.next`             | Siguiente                                |
| `triad_changes.execution.bpm_reference`    | Objetivo BPM:                            |
| `triad_changes.execution.drill_load_error` | Error al cargar la progresión de tríadas |

Reused unchanged: all `library.triad_shape.quality.*` / `string_set.*` / `inversion.*` keys.

## Validation

No form. Evaluation is manual (`free`/`bpm_target`) or auto-calculated (`repetitions`/`consecutive_repetitions`) — same convention as `triad-shapes-execution`/`chord_changes`. No `<app-validation-summary>`.
