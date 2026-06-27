# ADR-0033 — fretboard_notes ExerciseType: execution-time randomisation and auto-evaluated success criterion

`fretboard_notes` is a new ExerciseType for fretboard note identification. It departs from the existing plugin pattern in two ways: positions are randomised at execution time (not at Practice generation time), and the success criterion is auto-evaluated by the execution component rather than requiring manual user confirmation.

## Context

All existing ExerciseTypes that support random content (`strumming`, `chord_changes`, `chord_progression`) use `generationMode: 'random'` — the random content is generated when a Practice is created from a Template and then frozen in the Functional Snapshot. This ensures historical practices remain stable: you can always review what you played.

For `fretboard_notes`, pre-generating a specific sequence of note positions at Practice generation time would be pointless: the educational value comes from facing a fresh random sequence every session. Freezing the sequence would mean re-running the same 20-position quiz every time you open that Practice — defeating the purpose.

Similarly, all existing SuccessCriterion types are validated manually by the user at session end. For `fretboard_notes`, the execution component has objective, real-time knowledge of every answer — correct or wrong — so manual validation would add friction without adding information.

## Decisions

### 1. Execution-time randomisation

`fretboard_notes` has no `generationMode` field. Positions are always randomised at execution time by the execution component, drawing from the configured constraints in the payload. The Functional Snapshot captures the payload (constraints) but not a pre-generated sequence.

This is the first ExerciseType where "what was practiced" cannot be reconstructed from the snapshot — only the configuration is preserved. This is acceptable because the exercise is about training reflexes, not reviewing a specific content item.

### 2. Auto-evaluated success criterion

The execution component auto-evaluates the `SuccessCriterion` at session end using the tracked counters:

- `repetitions` criterion → met if `correctCount ≥ target`
- `consecutive_repetitions` criterion → met if `longestStreak ≥ target`
- `free` criterion → shown as text; user still confirms manually (fallback)

The result is passed to the standard Practice completion flow as if the user had confirmed it. No changes to the SuccessCriterion domain model — the auto-evaluation is an execution-component concern.

### Library entity: FretboardDrill

Following ADR-0023, the drill configuration lives as a first-class library entity (`FretboardDrill`) managed at `/library/fretboard-drills`. The `fretboard_notes` ExerciseType payload stores only a reference:

```ts
// fretboard_notes payload (v1)
{ version: 1, fretboardDrillId: string }
```

The FretboardDrill entity holds all configuration:

```ts
{
  id: string
  name: string                 // required
  fretFrom: number             // 0–22
  fretTo: number               // 0–22, must be > fretFrom
  strings: number[]            // 1–6 (1 = E4 highest, 6 = E2 lowest), at least one
  allowedNotes: string[]       // subset of ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
  noteCount: number | null     // positive integer or null (infinite)
  timer:
    | { mode: 'countdown'; seconds: number }
    | { mode: 'metronome'; bpm: number }
    | { mode: 'free' }
  answerMode:
    | { mode: 'pool_only' }
    | { mode: 'all_chromatic' }
    | { mode: 'multiple_choice'; choiceCount: number }
  onWrongAnswer: 'auto_advance' | 'manual_advance' | 'block_until_correct'
  createdAt: Date
  updatedAt: Date
}
```

A FretboardDrill can be created inline from the `fretboard_notes` exercise form (same pattern as ChordProgression inline creation). Hard delete — no archiving.

Enharmonic notes: stored as sharps internally; both names accepted at answer time; displayed in the UI as "F# / Gb".

Tuning: standard EADGBE (V1). String numbering: 1 = highest-pitched (E4), 6 = lowest-pitched (E2).

## Alternatives considered

- **Generation-time randomisation (matching other random types)** — rejected. A frozen sequence of note positions has no review value and would produce identical quizzes on repeated Practice openings.
- **Manual success criterion validation** — rejected. The execution component has full objective knowledge of correct/wrong answers; manual confirmation adds friction and could be inaccurate.
- **New SuccessCriterion types for note counting** — rejected. The existing `repetitions` and `consecutive_repetitions` types already cover "N correct in session" and "N consecutive correct" semantically. Introducing duplicates would fragment the criterion model.
- **Configurable tuning (V1)** — rejected. Alternate tunings (Drop D, DADGAD) are a minority use case that adds significant implementation complexity. Standard EADGBE covers virtually all beginners and most intermediate players.

## Consequences

- New backend plugin `FretboardNotesExerciseTypePlugin` registered in `ExerciseTypeRegistry`.
- New frontend plugin: form component, execution component, renderer.
- Execution component maintains ephemeral state: `correctCount`, `wrongCount`, `currentStreak`, `longestStreak`. None of this is persisted — only the final criterion evaluation result flows into the Practice completion.
- Fretboard rendered as an SVG — string lines, fret lines, standard fret markers (dots at 3, 5, 7, 9, 12, 15, 17, 19, 21), and a single highlighted dot at the mystery position.
- Session ends with a results summary screen before returning to the Practice.
