# Chord Changes Execution

## Metadata

- **Type**: component (interactive practice execution)
- **Selector**: `app-chord-changes-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/chord-changes-execution.component.ts`
- **Mounted by**: resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042) when `currentExercise()!.snapshotExerciseType === 'chord_changes'`. Also registered as the plugin's `screenComponent` for static rendering (`chord-changes-screen-renderer`) — the two are separate components.

## Purpose

Drive an interactive chord-changes practice: a tempo-locked cursor advances through the chord sequence (4 beats per chord at the exercise BPM), looping until the user finishes. Implements `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

## Design references

- Shell and phases mirror **`fretboard-sweep-execution`** (ADR-0039).
- Chord name/fingering resolution mirrors **`chord-changes-screen-renderer`**.
- Fixed timing (4 beats/chord, BPM fallback 60, no manual advance, no audio) per **ADR-0039**.

> **Corrección (issue #305)**: la sección "Rating" más abajo (`successCriterion`/`criterionResult`/`emitResult`) describe un diseño que nunca coincidió con el código real — el criterio de éxito lo gestiona el widget compartido de `ExerciseExecutionShellComponent` desde #299, no este componente.
>
> **Corrección (issue #333, ADR-0044)**: la fase `'rating'` descrita abajo era código muerto (`phase.set('rating')` nunca se llamaba) y se eliminó junto con `loopsCompleted` y el botón "Volver a la práctica". El botón de terminar (`finish_early`/`finishEarly()`) también se eliminó del `.exec-header` — el shell ahora renderiza un botón "Terminar" genérico junto a "Saltar", y el componente implementa `finish(): void` (para el `EventEmitter` `completed`), `pause()`/`resume()`/`isPaused()`. El `setInterval` manual del beat timer fue reemplazado por el servicio compartido `BeatCursorService` (`frontend/src/app/infrastructure/shared/beat-cursor.service.ts`), que ya soporta pausa/reanudación con compensación de tiempo transcurrido.
>
> **Corrección (issue #386, ADR-0049)**: el botón "Empezar" propio de la fase `preparation` se eliminó — el `prep-strip` con la secuencia de acordes sigue mostrándose antes de empezar, pero el arranque ahora lo dispara el botón "Empezar" compartido de `ExerciseExecutionShellComponent`. `startExecution()` se renombró a `start(): void` (método requerido por la interfaz `ExerciseExecutionComponent`), invocado por `practice-execution-page.component.ts` en vez de un `(onClick)` local.

## State

```ts
@Input({ required: true }) payload!: Record<string, unknown>          // snapshot chord_changes payload
@Input() bpm: number | null = null                                    // snapshotVariationBpm ?? snapshotBpm
@Input() keybindings: ExecutionKeybindings | null = null              // sin usar
@Output() readonly completed = new EventEmitter<boolean | null>()

private readonly chordService = inject(ChordService)
private readonly fingeringService = inject(ChordFingeringService)

readonly phase = signal<'loading' | 'preparation' | 'executing' | 'rating'>('loading')
readonly loadError = signal(false)

private chordNames = signal<Map<string, string>>(new Map())            // chordId → name
private fingeringData = signal<Map<string, ChordFingeringData>>(new Map()) // fingeringId → data
private poolFingeringByChord = new Map<string, string | null>()        // chordId → fingeringId
readonly sequence = signal<string[]>([])                              // chordIds to loop

readonly cursorIndex = signal(0)
readonly beat = signal(0)                                             // 0..3 within the current chord
readonly criterionCount = signal(0)
readonly criterionReached = signal(false)

private timerRef: ReturnType<typeof setInterval> | null = null
readonly beatsPerChord = 4
```

Derived:

```ts
get effectiveBpm(): number { return this.bpm ?? 60 }
readonly current = computed(() => this.resolve(this.sequence()[this.cursorIndex()]))
readonly next = computed(() => {
  const s = this.sequence(); if (s.length === 0) return null
  return this.resolve(s[(this.cursorIndex() + 1) % s.length])
})
// resolve(chordId) → { chordId, name, fingeringData }
//   name = chordNames().get(id) ?? id
//   fingeringData = (fid = poolFingeringByChord.get(id)) ? fingeringData().get(fid) ?? null : null
readonly beatDots = [0, 1, 2, 3]
```

Payload getters (same shape as the screen renderer): `pool: ChordRef[]` (`payload.chords`), `snapshotSequence: string[]` (`payload.sequence` ?? []), `sequenceType` (`'sequential'|'random'`), `randomSequenceLength` (`payload.randomConstraints?.sequenceLength ?? 8`).

## Template

```
div.cc-execution

  @if (phase() === 'loading')
    div.cc-loading  → p-progressspinner

  @else if (loadError())
    div.cc-error → p-message severity="error" [text]: 'chord_changes.execution.load_error' | translate

  @else if (phase() === 'preparation')
    div.prep-screen
      h2.prep-title  {{ 'chord_changes.execution.title' | translate }}
      p.prep-subtitle
        {{ sequence().length }} {{ 'chord_changes.execution.chords_in_sequence' | translate }} ·
        {{ effectiveBpm }} bpm · {{ 'chord_changes.execution.beats_hint' | translate }}
      div.prep-strip → (the sequence as .chord-chip name chips, no cursor)
      p-button [primary] icon="pi pi-play"
        label: 'chord_changes.execution.start' | translate
        (onClick): startExecution()

  @else if (phase() === 'executing')
    div.exec-screen
      div.exec-header
        span.pos-counter  {{ cursorIndex() + 1 }} / {{ sequence().length }}
        ── (finish button removed — now shared shell footer, see ADR-0044) ──

      div.current-chord
        span.chord-name  {{ current()!.name }}
        @if (current()!.fingeringData)
          div.chord-diagram → app-chord-diagram [fingeringData]="current()!.fingeringData"
        @if (next())
          span.next-preview  → {{ next()!.name }}

      div.beat-dots
        @for (b of beatDots; track b)
          span.beat-dot [class.active]="b === beat()"

      div.sequence-strip
        @for (id of sequence(); track $index)
          span.seq-chip [class.seq-chip--current]="$index === cursorIndex()"  {{ nameOf(id) }}

      div.criterion-section
        @switch (successCriterion.type)      // identical block to fretboard-sweep-execution
          @case 'repetitions'
            app-criterion-counter [criterion] [keybindings]
              (countChange)="criterionCount.set($event)" (reachedChange)="criterionReached.set($event)"
          @case 'consecutive_repetitions'
            app-criterion-consecutive [criterion] [keybindings]
              (countChange)="criterionCount.set($event)" (reachedChange)="criterionReached.set($event)"
          @case 'free'        → app-criterion-free [criterion]
          @case 'bpm_target'  → div.criterion-text-only  {{ 'chord_changes.execution.bpm_reference' | translate }} <span.bpm-value>{{ successCriterion.bpm }} bpm</span>

```

`'rating'` phase removed (issue #333) — was unreachable dead code.

## Interactions

- **`ngOnInit()`** (async): resolve names (`chordService.search('')`) and fingerings (`fingeringService.getAll(chordId)` for each distinct pool chord with a non-null `fingeringId`, via `Promise.all`), build `poolFingeringByChord`; then **build the loop sequence** — use `snapshotSequence` if non-empty, else generate from the pool (`sequenceType==='sequential'` → pool order; `'random'` → shuffled; repeated/truncated to `randomSequenceLength`). If the pool is empty and no sequence can be built → `loadError.set(true)`. On success → `phase.set('preparation')`. A name/fingering fetch failure is non-fatal (names fall back to chordId) — only an empty sequence is an error.
- **`startExecution()`**: `cursorIndex.set(0)`, `beat.set(0)`, `phase.set('executing')`, `beatCursor.start({ bpm: effectiveBpm, itemCount: sequence().length, beatsPerItem: beatsPerChord, loop: true, onBeat, onAdvance })` via the shared `BeatCursorService`.
- **`finish()`**: `beatCursor.stop()`, `completed.emit(null)`. Called by the shared shell's "Terminar" button (ADR-0044), not by an in-component button.
- **`pause()`/`resume()`/`isPaused()`**: delegate directly to `beatCursor`.
- **`ngOnDestroy()`**: `beatCursor.stop()`.

No keyboard handling in this component itself — the criterion counter/consecutive widgets receive `keybindings` and handle their own keys (there is no manual chord advance).

## Layout

Reuses `fretboard-sweep-execution`'s vertical execution layout. New elements:

- `.current-chord`: centered column — big `.chord-name` (font-size ~90px, mono), optional `.chord-diagram` (width ~120px), and `.next-preview` (muted, ~1.2rem).
- `.beat-dots`: centered flex row, `gap: 10px`; `.beat-dot` = 10px circle `var(--surface-border)`, `.beat-dot.active` = `var(--primary-color)`.
- `.sequence-strip`: flex row, `gap: 6px`, `overflow-x: auto`, `padding: 8px 16px`; `.seq-chip` mono chip; `.seq-chip--current` = filled `var(--primary-color)` / `var(--primary-color-text)`.
- `.prep-strip`: flex-wrap row of `.chord-chip` name chips.

## Responsive

| Element           | Mobile (< 480px)  | Desktop           |
| ----------------- | ----------------- | ----------------- |
| `.chord-name`     | 64px              | ~90px             |
| `.sequence-strip` | horizontal scroll | horizontal scroll |
| `.rating-actions` | stacked (column)  | row               |
| `.exec-header`    | padding 8px 12px  | 10px 16px         |

## Loading state

`phase() === 'loading'` (during `ngOnInit` resolution): a centered `p-progressspinner`. On resolution error (empty sequence): `p-message severity="error"` with `chord_changes.execution.load_error`.

## Empty states

- **Unresolved chord name** (chord deleted): the chord renders as its raw chordId (name + strip + preview).
- **`fingeringId` set but fingering missing**: current chord shows name only, no diagram.
- **Sequence of length 1** (degenerate): the cursor stays on the single chord each loop; still valid.

## CSS classes (component-scoped)

Inherit the sweep execution classes (`.exec-screen`, `.exec-header`, `.criterion-section`, `.criterion-text-only`, `.bpm-value`, `.rating-screen`, `.session-summary`, `.summary-row`, `.summary-label`, `.summary-value`, `.auto-result`, `.criterion-panel`, `.rating-actions`, `.prep-screen`, `.prep-title`, `.prep-subtitle`, `.w-full`, `.mt-4`). New classes:

```css
.cc-loading,
.cc-error {
  display: flex;
  justify-content: center;
  padding: 48px 16px;
}
.current-chord {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px;
}
.chord-name {
  font-size: 90px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-color);
  font-family: var(--font-mono, monospace);
  user-select: none;
}
.chord-diagram {
  width: 120px;
}
.next-preview {
  font-size: 1.2rem;
  color: var(--text-color-secondary);
  font-family: var(--font-mono, monospace);
}
.beat-dots {
  display: flex;
  gap: 10px;
  justify-content: center;
  padding: 4px 0 8px;
}
.beat-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--surface-border);
  transition: background 0.08s;
}
.beat-dot.active {
  background: var(--primary-color);
}
.sequence-strip {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 8px 16px;
  border-top: 1px solid var(--surface-border);
}
.seq-chip,
.chord-chip {
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid var(--surface-border);
  background: var(--surface-card);
  font-family: var(--font-mono, monospace);
  font-size: 0.85rem;
  color: var(--text-color);
  white-space: nowrap;
}
.seq-chip--current {
  background: var(--primary-color);
  color: var(--primary-color-text, #06202a);
  border-color: var(--primary-color);
  font-weight: 700;
}
.prep-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (max-width: 479px) {
  .chord-name {
    font-size: 64px;
  }
  .rating-actions {
    flex-direction: column;
  }
}
```

## i18n keys

New `chord_changes.execution.*` namespace (mirrors `fretboard_sweep.execution.*`):

| Key                                           | Spanish                           |
| --------------------------------------------- | --------------------------------- |
| `chord_changes.execution.title`               | Cambios de acordes                |
| `chord_changes.execution.chords_in_sequence`  | acordes en la secuencia           |
| `chord_changes.execution.beats_hint`          | 4 pulsos por acorde               |
| `chord_changes.execution.start`               | Empezar                           |
| `chord_changes.execution.next_label`          | Siguiente                         |
| `chord_changes.execution.bpm_reference`       | BPM de referencia:                |
| `chord_changes.execution.summary.correct`     | Correctas                         |
| `chord_changes.execution.summary.best_streak` | Mejor racha                       |
| `chord_changes.execution.criterion_met`       | Criterio cumplido                 |
| `chord_changes.execution.criterion_not_met`   | Criterio no cumplido              |
| `chord_changes.execution.met`                 | Lo conseguí                       |
| `chord_changes.execution.not_met`             | No lo conseguí                    |
| `chord_changes.execution.load_error`          | No se pudieron cargar los acordes |

`finish_early`, `summary.loops` and `back_to_practice` were removed (issue #333) — the "Terminar" trigger is now the shell's generic `execution.action.finish` (see `specs/ui/practice-execution-page.spec.md`).

## Validation

None — no form fields.
