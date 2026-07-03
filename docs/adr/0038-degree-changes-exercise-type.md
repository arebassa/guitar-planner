# ADR-0038 — `degree_changes` ExerciseType: scale degree fluency drill

## Status

Accepted

## Context

Guitar players who want to transpose songs on the fly ("cambiar la tonalidad en caliente") need to quickly recall which chord corresponds to each diatonic degree in any given key. For example, knowing that in G major IV = C major, and being able to apply that instantly in a musical context without pausing to calculate.

No existing ExerciseType covers this skill:

- `chord_changes` and `chord_progression` work with specific named chords — they train physical transitions and chord reading, not the interval→chord mapping.
- `scales` trains note positions, not harmonic degrees.

A new type is needed that generates a sequence of Roman numeral degrees, lets the user play the corresponding chords at tempo, and optionally reveals chord names as a hint.

## Decisions

### 1. New ExerciseType key: `degree_changes`

Registered in `ExerciseTypeRegistry` as `'degree_changes'`. The name parallels `chord_changes` and describes the exercise: changing between scale degrees.

### 2. Library entity `DegreesDrill`

Following ADR-0023 (library entities for reusable configurations), drill configuration lives as a first-class library entity. A `DegreesDrill` entity stores the scale reference and drill parameters so the same configuration can be reused across multiple exercises.

`DegreesDrill` fields:

```ts
{
  id:              string
  name:            string
  scaleId:         string           // reference to Scale library entity
  selectedDegrees: number[]         // 0-based indices into Scale.scaleType.intervals (min 1)
  sequenceLength:  number           // chords per generated sequence; default 8; min 2
  advanceMode:     'bpm' | 'manual' // 'bpm' uses Exercise base BPM field; 'manual' uses button
  beatsPerChord:   number           // beats per chord in BPM mode; default 4
  createdAt:       Date
}
```

Managed at `/library/degrees-drills` with full CRUD. Can be created inline from the Exercise form. Hard delete — no archiving.

### 3. Payload stores only a reference

```ts
// degree_changes payload (v1)
{ version: 1, degreesDrillId: string }
```

Same pattern as `fretboard_notes` and `fretboard_sweep`.

### 4. Sequence generated at execution time

The chord sequence is randomised at execution time — not frozen in the Functional Snapshot. A fixed sequence would allow the user to memorise the specific chord order rather than training the interval→chord mapping. The Functional Snapshot captures only the payload (the `DegreesDrill` reference), not the generated sequence.

### 5. Display: two-row chart

The execution screen displays the generated sequence as a two-row chart:

- **Top row**: Roman numeral degrees (I, IIm, IIIm, IV, V, VIm, VIIdim)
- **Bottom row**: Chord names (G, Am, Bm, C, D, Em, F#dim) — hidden by default

A "Pista" (hint) button reveals the entire bottom row globally. The chord names remain visible until a new sequence is generated. The hint state does not affect success criterion evaluation.

### 6. Roman numeral notation and chord quality

Degrees are displayed using uppercase Roman numerals with quality suffix:

- Major triads: `I`, `IV`, `V` (uppercase, no suffix)
- Minor triads: `IIm`, `IIIm`, `VIm` (uppercase + `m` suffix)
- Diminished triads: `VIIdim` (uppercase + `dim` suffix)

Chord quality is derived automatically from `Scale.scaleType.intervals` using standard music theory (triad construction at each scale step). Triads only in V1 — no seventh chords.

### 7. Cursor and advance modes

A cursor highlights the active chord in the two-row chart. Advance mode is defined per `DegreesDrill`:

- **`bpm`**: cursor advances automatically every `beatsPerChord` beats at the Exercise's base BPM. Advance interval = `(60 / bpm) × beatsPerChord` seconds. At 60 BPM with `beatsPerChord = 4`, each chord lasts 4 seconds. A "Siguiente" button is always visible for early advance.
- **`manual`**: no automatic advance. The user presses "Siguiente" (keybinding `nextNote`, default `'n'`) to move to the next chord.

When the cursor reaches the last chord in the sequence, a new `sequenceLength`-chord sequence is generated immediately, with the cursor resetting to position 0.

### 8. Session end: controlled by Practice duration

The drill loops indefinitely — new sequences are generated automatically when the current one ends. The session is terminated by:

1. The Practice execution layer when the allocated block time expires (primary mechanism).
2. A "Terminar" button always visible during execution (user-initiated early end).

There is no `noteCount` limit on `DegreesDrill` — duration management belongs to the Practice layer, not the drill.

### 9. Success criterion

Same pattern as `fretboard_sweep`:

- `repetitions` → `app-criterion-counter` visible during execution; user taps ✓ per chord correctly played. Auto-evaluated at session end: met if `count ≥ target`.
- `consecutive_repetitions` → `app-criterion-consecutive` visible during execution; user taps ✓ correct / ✗ failed per chord. Auto-evaluated at session end: met if `longestStreak ≥ target`.
- `free` → text reference only during execution. Manual evaluation ("Lo conseguí / No lo conseguí") at session end.
- `bpm_target` → text reference only during execution. Manual evaluation at session end.

The criterion widget is independent of the cursor — in BPM mode the cursor advances regardless of whether the criterion button was pressed for that chord.

### 10. Components to reuse (no inline UI logic)

- `app-criterion-counter` — for `repetitions` criterion
- `app-criterion-consecutive` — for `consecutive_repetitions` criterion
- `app-criterion-free` — for `free` criterion
- `app-exercise-form-base-fields` — base fields in the exercise form
- `ScaleService` (existing) — loads the `Scale` entity for the drill form and to derive chord names at execution time

## Payload schema (v1)

```ts
{ version: 1, degreesDrillId: string }
```

## Alternatives considered

**Extend `chord_changes` with a Roman numeral mode:** Rejected — `chord_changes` stores specific `ChordRef[]` (chord library IDs); `degree_changes` derives chords algorithmically from scale intervals. The payloads are structurally incompatible and the pedagogical goals are distinct (physical chord transitions vs. harmonic interval recall). Merging them would create a fat payload union with incompatible fields depending on mode, violating ISP.

**Inline payload (no library entity):** Rejected — the codebase has an established pattern (ADR-0023) of library entities for all drill-based ExerciseTypes (`FretboardDrill`, `SweepDrill`). Consistency aids discoverability and allows the same drill config to be reused across multiple exercises.

**Seventh chords (Imaj7, V7, IIm7):** Deferred — triads cover the core use case of "what chord is this degree?" Adding seventh chords is a future `DegreesDrill` configuration option.

**Per-sequence hint (reveal one chord at a time):** Rejected — when the user is stuck in BPM mode, revealing chords one by one interrupts the musical flow. A global reveal of the whole row lets the user continue playing the progression without breaking the tempo.
