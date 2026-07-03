# ADR-0037 — `fretboard_sweep` ExerciseType: note location across all strings

## Status

Accepted

## Context

The existing `fretboard_notes` ExerciseType trains the reverse skill: given a fretboard position, name the note. There is no ExerciseType that trains the complementary skill: given a note name, locate it physically on every string of the guitar neck.

Finding a note on all strings is a foundational fretboard literacy exercise — it forces the player to map the full neck, string by string, without restricting to a single position or scale shape. It is distinct from `scales` (position-based) and `fretboard_notes` (identification-based).

## Decisions

### 1. New ExerciseType key: `fretboard_sweep`

Registered in `ExerciseTypeRegistry` as `'fretboard_sweep'`. The term "sweep" describes the physical action of moving across all strings looking for the same note.

### 2. Library entity `SweepDrill` (separate from `FretboardDrill`)

Following ADR-0023 (library entities for reusable configurations) and ADR-0033 (`FretboardDrill`), drill configuration lives as a first-class library entity. A new `SweepDrill` entity is created rather than extending `FretboardDrill` because:

- `FretboardDrill` has fields specific to identification drills (`answerMode`, `onWrongAnswer`, metronome timer) that have no meaning for a sweep exercise.
- Sharing the entity would create nullable fields that are structurally mandatory for one mode and irrelevant for the other, violating ISP.
- Separate entities allow both types to evolve independently.

`SweepDrill` fields:

```ts
{
  id: string
  name: string
  allowedNotes: ChromaticNote[]           // subset of C C# D D# E F F# G G# A A# B — min 1
  strings: number[]                       // subset of 1–6 — min 1; 1 = highest (E4), 6 = lowest (E2)
  fretFrom: number                        // 0–22, default 0
  fretTo: number                          // 0–22, must exceed fretFrom, default 12
  timer: { mode: 'countdown'; seconds: number } | { mode: 'free' }
  noteCount: number | null                // positive integer or null (open session)
  createdAt: Date
}
```

Managed at `/library/sweep-drills` with full CRUD. Can be created inline from the Exercise form. Hard delete — no archiving.

### 3. Payload stores only a reference

```ts
// fretboard_sweep payload (v1)
{ version: 1, sweepDrillId: string }
```

Same pattern as `fretboard_notes`. All configuration is in `SweepDrill`.

### 4. Execution-time randomisation (same pattern as `fretboard_notes`)

The note sequence is randomised at execution time — not frozen in the Functional Snapshot. A fixed sequence would allow memorisation, defeating the purpose. The Functional Snapshot captures only the payload (the `SweepDrill` reference), not the generated sequence.

### 5. Timer: countdown or free; always a "Siguiente" button

Two timer modes:

- `countdown`: after N seconds the next note is presented automatically. A "Siguiente" button is always visible and lets the user advance early.
- `free`: no automatic advance. The user must press "Siguiente" to move to the next note.

A metronome mode (from `FretboardDrill`) is not offered — there is no beat-subdivided rhythm in this exercise. The "Siguiente" button maps to a configurable keyboard shortcut added to `ExecutionKeybindings` as `nextNote` (default `'n'`). See `UserSettings`.

### 6. Note display: sharp names only

Notes are displayed using sharp names (C, C#, D, D#, ...). No enharmonic equivalents. The `allowedNotes` pool uses the same sharp convention. Enharmonic display is deferred to a future configuration option on `SweepDrill` if users request it.

### 7. Fretboard diagram: all positions, toggle at preparation screen only

When visible, the fretboard diagram shows all fret positions where the current note appears across all configured strings within the configured fret range. The user decides whether to show the diagram on the preparation screen — before execution starts. The toggle is not available mid-session: enabling it during execution allows the user to peek whenever they can't recall, which eliminates the memory training value. The choice is committed for the full session.

The diagram is rendered by the shared `app-fretboard-svg` component, which is extracted from the inline SVG in `fretboard-notes-execution.component.ts` as part of this feature's implementation. `app-fretboard-svg` accepts a list of `{ string, fret }` positions to highlight and renders them as dots.

### 8. Note ordering: always random

Notes are drawn at random from `allowedNotes` with each draw being independent (the same note may appear consecutively). No sequential or chromatic ordering option is provided — a fixed order allows the user to anticipate the next note, reducing the training benefit.

### 9. Success criterion: per-note self-report with existing shared widgets

The app cannot detect which notes the user played (no audio input). The user self-reports the result of each note during execution using the existing shared criterion components, already used by other execution screens:

- `repetitions` criterion → `app-criterion-counter` is shown during execution. The user presses ✓ (`Space` keybinding) for each note where they found all positions. Auto-evaluated at session end: met if `count ≥ target`.
- `consecutive_repetitions` criterion → `app-criterion-consecutive` is shown during execution. The user presses ✓ (`Space`) for correct or ✗ (`f`) for failed. Auto-evaluated at session end: met if `longestStreak ≥ target`.
- `free` criterion → `app-criterion-free` is shown during execution as a text reference. Evaluation is manual at session end with "Lo conseguí / No lo conseguí".
- `bpm_target` criterion → shown as text reference only (no BPM tracking in this type). Manual evaluation at session end.

The criterion widget is always visible alongside the current note — the user interacts with it independently of the timer. The countdown or "Siguiente" button advances the note regardless of whether the criterion button was pressed for that note.

### 10. noteCount: number or null

`noteCount: number` → the session ends after that many notes are presented, then moves automatically to the rating screen.
`noteCount: null` → open session; a "Terminar" button is always visible; pressing it moves to the rating screen.

### 11. Preparation screen: always shown

A preparation screen is always shown before execution begins. It displays the drill name, configured strings, fret range, note pool, timer setting, and the fretboard show/hide toggle. No configurable `showPreparationScreen` flag (unlike `sight_reading`) — the toggle necessitates the screen.

### 12. Prerequisite: extract shared fretboard components

The implementation of `fretboard_sweep` requires a prior refactor of `fretboard_notes` to extract reusable components currently inline:

- **`app-fretboard-svg`** — the fretboard SVG, parameterised with `fretFrom`, `fretTo`, `strings`, and `highlightedPositions: { string, fret }[]`.
- **Timer logic** — extracted into a shared `CountdownTimerService` or `app-countdown-timer` component.
- **Form sub-components** — strings selector, chromatic note pool selector, fret range inputs — extracted for reuse in `SweepDrill` form.

After extraction, `fretboard_notes` is updated to use these components with no behaviour change. `fretboard_sweep` then builds on them.

## Payload schema (v1)

```ts
{ version: 1, sweepDrillId: string }
```

## Alternatives considered

**Extend `FretboardDrill` with a `mode` field (`identification` | `sweep`):** Rejected — the two drill types share only the fret range and strings fields. `answerMode`, `onWrongAnswer`, and metronome timer are identification-specific; the fretboard toggle choice is sweep-specific. A `mode` union would make half the fields invalid depending on mode, which is a design smell.

**Store config directly in the payload (no library entity):** Rejected — the user wants consistent patterns across all drill-based ExerciseTypes (ADR-0023). A library entity allows reusing the same `SweepDrill` config across multiple exercises.

**Allow mid-session fretboard toggle:** Rejected — users would always toggle it on when stuck, eliminating the memory training dimension. The preparation screen choice commits them to a strategy for the session.

**Enharmonic display (C# / Db):** Deferred — the `allowedNotes` pool and all existing fretboard code uses sharps. Adding enharmonic display is a future `SweepDrill` config option.
