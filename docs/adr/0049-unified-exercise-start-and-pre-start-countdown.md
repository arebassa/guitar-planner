# Exercise Start unifies across every type; optional full-screen Pre-Start Countdown

## Status

Accepted. Extends ADR-0042/ADR-0044's pattern (shared shell control + required interface
method) to a new lifecycle moment: starting, not just finishing.

## Context

Today, whether an exercise waits for the student before its own internal logic (timers,
quizzes, metronomes, beat cursors) begins is inconsistent across the 11 registered
`executionComponent`s:

- `chord_progression`, `chord_changes`, `fretboard_sweep`, `sight_reading` each independently
  built their own `phase: 'preparation' | 'executing'` (or similar) signal, with their own
  "Empezar"/"Comenzar lectura" button and their own `startExecution()`/`startReading()` method —
  four separate, bespoke implementations of the same idea.
- `free`, `strumming`, `scales`, `repertoire`, `fretboard_notes`, `degree_changes`, `guitar_pro`
  have no such gate at all: their `ngOnInit` starts timers/quizzes/beat cursors immediately, the
  instant the dynamic component is created.

Worse, the exercise's execution _duration_ countdown (`exerciseElapsedSeconds` in
`practice-execution-page.component.ts`) already ticks from the moment an exercise becomes
current — including during the 4 existing preparation screens. A student configuring their key
or note range today is silently burning through their planned exercise duration before they've
played a single note.

## Decision

Mirrors ADR-0044's split exactly: "whether/how a type needs its own pre-start configuration"
stays per-type; "the moment logic actually starts, and how the student confirms readiness" moves
to the shared shell.

- `ExerciseExecutionComponent` gains a **required** `start(): void` method (unlike the optional
  `pause`/`resume` — every type now needs _some_ entry point, even if a no-op, since `ngOnInit`
  no longer starts anything time-sensitive). Each type's timer/quiz/beat-cursor bootstrap code
  that used to run in `ngOnInit` moves into `start()`.
- `ExerciseExecutionShellComponent` renders one generic "Empezar" button, shown until the shell
  is told the exercise has started. Content a type still needs to show _before_ starting (key
  picker, note-range picker, fretboard-preview toggle) keeps rendering inside the type's own
  component as before — only the act of moving from "configuring" to "running" is unified.
  Pausar/Terminar are hidden until started; Saltar remains available throughout; Maximized
  Execution Mode is available before starting too, for types with maximizable content.
- `practice-execution-page.component.ts` owns a new `exerciseStarted` signal (reset per exercise,
  same pattern as `maximized`/`dynamicExecutionCompleted`) and gates the
  `exerciseElapsedSeconds` tick on it — duration time never elapses before the student presses
  Empezar.
- `chord_progression`, `chord_changes`, `fretboard_sweep`, `sight_reading` drop their own
  button + `phase==='preparation'`-vs-`'executing'` branch; their `startExecution()`/
  `startReading()` methods become their `start()` implementation, called by the shell instead of
  a local click handler. Their own pre-start configuration content is unaffected.
- New optional Practice Template setting, `preStartCountdownSeconds` (0–10, default 0 =
  disabled), applies uniformly across every exercise generated from that template (not
  per-Block, unlike duration/min/max — it's about the student's readiness ritual, not
  per-exercise pacing). When set, pressing Empezar shows a new shared full-screen countdown
  overlay (a large ring, reusing the Rest countdown ring's SVG mechanics at a much bigger scale,
  centered on an otherwise near-opaque backdrop) before `start()` is actually called; tapping the
  overlay skips it immediately, mirroring Rest's existing "Saltar descanso".
- `guitar_pro`'s `start()` is a no-op: AlphaTab rendering already begins in `ngOnInit`
  independent of the student's readiness (so the tab is ready to play the instant Empezar/the
  countdown finishes, rather than only starting to load then), and playback itself is already
  manually controlled via its own transport buttons regardless of exercise "start".

## Consequences

- Every exercise type gets an identical "Empezar" affordance and identical duration-timer
  semantics for the first time; the 4 existing bespoke preparation screens lose their duplicated
  phase-management code, keeping only their genuinely type-specific configuration UI.
- `start()` being required (not optional, unlike `pause`/`resume`) means adding a new
  `executionComponent` in the future must decide what "starting" means for it, even if the
  answer is an empty method — this is deliberate: the previous state (some types just start
  everything in `ngOnInit`) is exactly the inconsistency this ADR removes.
- `preStartCountdownSeconds` living on `PracticeTemplate` (not `Block`) means every exercise in a
  generated Practice gets the same readiness ritual — simpler to reason about and configure than
  a per-Block toggle, at the cost of not being able to skip it for, say, a warm-up Block
  specifically. Acceptable: nothing prevents setting it to `0` for templates where it doesn't fit.
