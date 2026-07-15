# Chord Progression Execution

## Metadata

- **Type**: component (interactive practice execution)
- **Selector**: `app-chord-progression-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/chord-progression-execution.component.ts`
- **Mounted by**: resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042) when `currentExercise()!.snapshotExerciseType === 'chord_progression'`. Also registered as the plugin's `screenComponent` for static rendering (`chord-progression-screen-renderer`) — the two are separate components.

## Purpose

Drive an interactive chord-progression practice: a tempo-locked cursor advances through the degree progression (4 beats per degree), showing each degree as Roman numeral + the concrete chord for a user-chosen key, beside the strumming pattern, looping until the user finishes. Implements `ExerciseExecutionComponent` (see `frontend/src/app/domain/exercise-type.ts`).

## Design references

Structurally a sibling of **`chord-changes-execution`** — same 3-phase self-contained shell (`loading/preparation/executing/rating`), ms beat-timer (4 beats/step, visual-only, BPM fallback 60), same page-branch wiring. This spec only details the differences. Degree resolution reuses **`degree-resolver.utils`**; the strumming render reuses **`strumming-pattern-diagram`** and the load pattern of **`chord-progression-screen-renderer`**.

> **Corrección (issue #306)**: la sección "Rating" más abajo (`successCriterion`/`criterionResult`/`emitResult`) describe un diseño que nunca coincidió con el código real — el criterio de éxito lo gestiona el widget compartido de `ExerciseExecutionShellComponent` desde #299, no este componente.
>
> **Corrección (issue #333, ADR-0044)**: la fase `'rating'` era código muerto (`phase.set('rating')` nunca se llamaba) y se eliminó junto con `loopsCompleted` y el botón "Volver a la práctica". El botón de stop en `.exec-header` (`finish_early`/`finishEarly()`) también se eliminó — el shell ahora renderiza un botón "Terminar" genérico junto a "Saltar", y el componente implementa `finish(): void`, `pause()`/`resume()`/`isPaused()`. El `setInterval` manual del beat timer fue reemplazado por el servicio compartido `BeatCursorService`.
>
> **Corrección (issue #386, ADR-0049)**: el botón "Empezar" propio de la fase `preparation` se eliminó — el selector de tonalidad y el `prep-strip` de grados siguen mostrándose antes de empezar, pero el arranque ahora lo dispara el botón "Empezar" compartido de `ExerciseExecutionShellComponent`. `startExecution()` se renombró a `start(): void` (método requerido por la interfaz `ExerciseExecutionComponent`), invocado por `practice-execution-page.component.ts` en vez de un `(onClick)` local.

## State

```ts
@Input({ required: true }) payload!: Record<string, unknown>          // snapshot chord_progression payload
@Input() bpm: number | null = null                                    // snapshotVariationBpm ?? snapshotBpm
@Input() keybindings: ExecutionKeybindings | null = null              // unused
@Output() readonly completed = new EventEmitter<boolean | null>()

private readonly strummingSvc = inject(StrummingPatternService)

readonly phase = signal<'loading' | 'preparation' | 'executing' | 'rating'>('loading')
readonly strummingPattern = signal<StrummingPattern | null>(null)
readonly selectedKey = signal<string>('C')                           // set by mode in ngOnInit

readonly cursorIndex = signal(0)
readonly beat = signal(0)
readonly loopsCompleted = signal(0)

private timerRef: ReturnType<typeof setInterval> | null = null
readonly beatsPerChord = 4
readonly beatDots = [0, 1, 2, 3]
readonly keyOptions = AVAILABLE_KEYS                                  // from degree-resolver.utils
```

Payload getters: `mode` (`'major'|'minor'`), `degrees: { degree: number; quality: string }[]` (`payload.degrees ?? []`), `strummingRef` (`payload.strummingPatternRef`).

Derived (recompute on `selectedKey` / `cursorIndex`):

```ts
get effectiveBpm(): number { return this.bpm ?? 60 }
roman(d)    = toRoman(d.degree) + qualitySuffix(d.quality)                       // 'IIm', 'V7'
concrete(d) = resolveDegree(this.selectedKey(), this.mode, d.degree, d.quality)  // 'Dm', 'G7'
readonly current = computed(() => this.degrees[this.cursorIndex()] ?? null)
readonly next    = computed(() => { const g = this.degrees; return g.length ? g[(this.cursorIndex() + 1) % g.length] : null })
```

## Template (differences from `chord-changes-execution`)

```
div.cp-execution

  @if (phase() === 'loading')       → div.cp-loading → p-progressspinner

  @else if (phase() === 'preparation')
    div.prep-screen
      h2.prep-title  {{ 'chord_progression.execution.title' | translate }}
      p.prep-subtitle
        {{ degrees.length }} {{ 'chord_progression.execution.degrees_in_progression' | translate }} ·
        {{ effectiveBpm }} bpm · {{ 'chord_progression.execution.beats_hint' | translate }}
      div.key-selector
        label  {{ 'chord_progression.execution.key' | translate }}
        p-select [options]="keyOptions" [ngModel]="selectedKey()" (onChange)="selectedKey.set($event.value)"
      div.prep-strip → (degrees as .chord-chip roman chips, no cursor)
      p-button [primary] icon="pi pi-play" label: 'chord_progression.execution.start' | translate (onClick): startExecution()

  @else if (phase() === 'executing')
    div.exec-screen
      div.exec-header
        span.pos-counter  {{ cursorIndex() + 1 }} / {{ degrees.length }}
        p-select.header-key [options]="keyOptions" [ngModel]="selectedKey()" (onChange)="selectedKey.set($event.value)"   // live transpose
        ── (finish button removed — now shared shell footer, see ADR-0044) ──

      div.current-chord
        span.chord-roman     {{ roman(current()!) }}
        span.chord-concrete  {{ concrete(current()!) }}
        @if (next())  → span.next-preview  → {{ roman(next()!) }} ({{ concrete(next()!) }})

      div.beat-dots → @for b of beatDots → span.beat-dot [class.active]="b === beat()"

      div.sequence-strip
        @for (d of degrees; track $index)
          span.seq-chip [class.seq-chip--current]="$index === cursorIndex()"  {{ roman(d) }}

      @if (strummingPattern())
        div.strumming-section
          span.strumming-label  {{ 'exercise.chord_progression.strumming_pattern' | translate }}: {{ strummingPattern()!.name }}
          app-strumming-pattern-diagram [pattern]="strummingPattern()!"

      div.criterion-section  → (IDENTICAL @switch block to chord-changes-execution; namespace 'chord_progression.execution.bpm_reference')

```

`'rating'` phase removed (issue #333) — was unreachable dead code.

## Interactions

- **`ngOnInit()`** (async): `selectedKey.set(this.mode === 'minor' ? 'A' : 'C')`; if `strummingRef` present, `strummingSvc.getById(strummingRef)` → `strummingPattern.set(result)` (on error leave null — the diagram section is simply omitted, non-fatal); `phase.set('preparation')`.
- **`startExecution()`**: `cursorIndex.set(0)`, `beat.set(0)`, `phase.set('executing')`, `beatCursor.start({ bpm: effectiveBpm, itemCount: degrees.length, beatsPerItem: beatsPerChord, loop: true, onBeat, onAdvance })` via the shared `BeatCursorService`.
- **key change** (prep or header `p-select`): `selectedKey.set(value)` — the `concrete()` derivations re-resolve live; the cursor/beat are unaffected.
- **`finish()`**: `beatCursor.stop()`, `completed.emit(null)`. Called by the shared shell's "Terminar" button (ADR-0044).
- **`pause()`/`resume()`/`isPaused()`**: delegate directly to `beatCursor`.
- **`ngOnDestroy()`**: `beatCursor.stop()`.

No keyboard handling here — the criterion widgets own their keys; there is no manual step (contrast: the key `p-select` is the only executing-phase control besides Terminar).

## Layout

Reuses `chord-changes-execution`'s execution layout and classes. Differences:

- `.current-chord`: `.chord-roman` (big, ~90px mono) stacked over `.chord-concrete` (~2.2rem, `var(--primary-color)`), then `.next-preview`.
- `.key-selector` (prep): label + `p-select`, vertical, `gap: 6px`, `max-width: 200px`.
- `.header-key` (executing): a compact `p-select` in `.exec-header` between the counter and Terminar.
- `.strumming-section`: `border-top: 1px solid var(--surface-border)`, `padding: 12px 16px`, `display:flex; flex-direction:column; gap:6px` — label + the `app-strumming-pattern-diagram` (scrolls horizontally inside its own `.diagram-wrap`).

## Responsive

| Element                              | Mobile (< 480px)  | Desktop           |
| ------------------------------------ | ----------------- | ----------------- |
| `.chord-roman`                       | 64px              | ~90px             |
| `.chord-concrete`                    | 1.6rem            | 2.2rem            |
| `.header-key`                        | width 90px        | width 120px       |
| `.sequence-strip`, strumming diagram | horizontal scroll | horizontal scroll |
| `.rating-actions`                    | stacked           | row               |

## Loading state

`phase() === 'loading'` during `ngOnInit` (waiting on the strumming load): centered `p-progressspinner`. Degrees resolve synchronously, so this is brief; a strumming failure is non-fatal (proceeds without the diagram).

## Empty states

- **No strumming pattern loaded** (missing ref or load failed): the `.strumming-section` is omitted; the rest runs normally.
- **Degree resolves to `?`** (invalid key/mode/degree — should not happen): `resolveDegree` returns `?`; the concrete line shows `?`, no crash.
- **Single-degree progression**: cursor stays on it each loop; valid.

## CSS classes (component-scoped)

Inherit all shared classes from `chord-changes-execution` (`.exec-screen`, `.exec-header`, `.beat-dots`, `.beat-dot`, `.sequence-strip`, `.seq-chip`, `.seq-chip--current`, `.chord-chip`, `.prep-*`, `.criterion-*`, `.rating-screen`, `.session-summary`, `.next-preview`, etc.). New/overridden:

```css
.cp-loading {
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
  gap: 6px;
  padding: 16px;
}
.chord-roman {
  font-size: 90px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-color);
  font-family: var(--font-mono, monospace);
  user-select: none;
}
.chord-concrete {
  font-size: 2.2rem;
  font-weight: 700;
  color: var(--primary-color);
  font-family: var(--font-mono, monospace);
}
.key-selector {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 200px;
}
.key-selector label {
  font-size: var(--text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-color-secondary);
}
.header-key {
  width: 120px;
}
.strumming-section {
  border-top: 1px solid var(--surface-border);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.strumming-label {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}
@media (max-width: 479px) {
  .chord-roman {
    font-size: 64px;
  }
  .chord-concrete {
    font-size: 1.6rem;
  }
  .header-key {
    width: 90px;
  }
}
```

## i18n keys

New `chord_progression.execution.*` namespace (mirrors `chord_changes.execution.*`); the strumming label reuses `exercise.chord_progression.strumming_pattern`.

| Key                                                  | Spanish                 |
| ---------------------------------------------------- | ----------------------- |
| `chord_progression.execution.title`                  | Progresión de acordes   |
| `chord_progression.execution.degrees_in_progression` | grados en la progresión |
| `chord_progression.execution.beats_hint`             | 4 pulsos por grado      |
| `chord_progression.execution.key`                    | Tonalidad               |
| `chord_progression.execution.start`                  | Empezar                 |
| `chord_progression.execution.next_label`             | Siguiente               |
| `chord_progression.execution.bpm_reference`          | BPM de referencia:      |
| `chord_progression.execution.summary.correct`        | Correctas               |
| `chord_progression.execution.summary.best_streak`    | Mejor racha             |
| `chord_progression.execution.criterion_met`          | Criterio cumplido       |
| `chord_progression.execution.criterion_not_met`      | Criterio no cumplido    |
| `chord_progression.execution.met`                    | Lo conseguí             |
| `chord_progression.execution.not_met`                | No lo conseguí          |

`finish_early`, `summary.loops` and `back_to_practice` were removed (issue #333) — the "Terminar" trigger is now the shell's generic `execution.action.finish`.

## Validation

None — no form fields.
