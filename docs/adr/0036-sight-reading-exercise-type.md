# ADR-0036 — `sight_reading` ExerciseType: staff-based scale reading with fretboard reference

## Status

Accepted

## Context

The existing `scales` ExerciseType lets users practice a fingering position on the fretboard but does not develop music reading skills. The existing `fretboard_notes` ExerciseType builds note identification by position but does not involve rhythmic reading or the written staff. There is no ExerciseType that combines:

1. Reading rhythmic notation on a standard musical staff (pentagrama)
2. Knowing where to play those notes within a specific scale position on the fretboard
3. Practicing both progressively by restricting the active note range

## Decisions

### 1. New ExerciseType key: `sight_reading`

Registered in `ExerciseTypeRegistry` as `'sight_reading'`. The term "sight reading" is the standard musical term for reading and playing notation at first sight. All other candidate names (`scale_reading`, `staff_reading`) are derivations that lose precision.

### 2. Execution-time generation (same pattern as `fretboard_notes`)

The melodic sequence is generated fresh at each execution — not frozen in the Functional Snapshot. Freezing a sequence would allow memorisation, defeating the purpose of sight-reading practice. The Functional Snapshot captures only the payload (constraints), not the generated sequence.

### 3. Scale and fingering references (following ADR-0023)

Payload stores `scaleId` and `scaleFingerId`. Both are mandatory — without a `ScaleFingering`, the note pool cannot be determined. If the referenced Scale has no fingerings, the form shows a warning with a link to `/library/scales`. No inline Scale or ScaleFingering creation from the exercise form (same policy as `scales` type).

### 4. Note pool: ScaleFingering positions filtered by active NoteRange

At generation time: take the positions from the selected `ScaleFingering`, compute their written pitch from standard EADGBE tuning, filter by the active `NoteRange` `[from, to]`. Only notes within the range are eligible. Pitches are expressed as written pitch (as they appear on the staff), accounting for guitar's octave-transposing convention.

### 5. NoteRanges: multiple named ranges, one active per execution

The payload stores `noteRanges: NoteRange[]` (minimum 1). Each NoteRange has `name?: string` (displayed as `{from}–{to}` when absent), `from: string`, `to: string`. The user selects the active range on the preparation screen; the first range is the default when `showPreparationScreen: false`.

This allows progressive skill building (start with 3–4 notes, expand gradually) and targeting specific areas of the staff (e.g. "notes above the staff") without creating separate exercises.

### 6. Rhythm generation parameters

The payload stores:

- `timeSignature: '4/4' | '3/4' | '2/4'` — default `'4/4'`
- `barCount: number` — number of bars to generate; default 8
- `noteFigures: { half: boolean; quarter: boolean; eighth: boolean; sixteenth: boolean }` — at least one must be true; default `{ quarter: true, eighth: true }` — only enabled figures are used by the generator
- `includeRests: boolean` — default `false`; when true, rests of the enabled figure values are added to the pool
- `melodicContour: 'stepwise' | 'mixed' | 'random'` — default `'mixed'`; controls note-to-note interval preference: `stepwise` strongly prefers adjacent scale degrees, `random` selects uniformly, `mixed` is intermediate

### 7. Staff renderer: VexFlow (lazy-loaded)

VexFlow is the only mature JavaScript music notation library that supports all required features: treble clef, key signatures derived from scale, mixed note values, rests, beam grouping for eighth and sixteenth notes, and per-note highlighting for the cursor. abcjs and custom SVG are rejected — the former is less ergonomic for dynamic generation; the latter requires months of work for correct beaming, accidentals, and ledger lines.

VexFlow is lazy-loaded (~450 KB) — does not affect initial bundle size.

### 8. Advancing cursor on the staff

During execution the active note is highlighted on the staff (VexFlow note coloring). The cursor advances at the note's rhythmic value relative to the BPM: a quarter note at 60 BPM advances after 1000ms; an eighth note advances after 500ms; etc. The metronome logic is extracted into a shared `MetronomeService` (reused from `fretboard_notes` pattern) rather than duplicated inline.

### 9. Staff display: line-by-line with auto-scroll

The staff renders as multiple lines of 2–4 bars each (VexFlow `System`). As the cursor advances past the last bar of a visible line, the view scrolls to bring the next line into view. This is the standard digital sheet music pattern (MuseScore, iReal Pro).

### 10. Fretboard diagram: toggleable, reuses `scale-fingering-diagram` component

The `scale-fingering-diagram` component (already implemented for the `scales` type) is embedded in the execution screen with a show/hide toggle button. When visible it displays the selected `ScaleFingering` with the configured `displayMode`. No new component needed.

### 11. Key signature derived from scale

The staff shows the key signature computed from the Scale's `root` and `ScaleType.intervals`. This uses standard music theory rules (circle of fifths for diatonic scales; no key signature for non-diatonic modes — accidentals shown inline). A `KeySignatureCalculator` utility is introduced to encapsulate this logic.

### 12. BPM from base Exercise field

The base `bpm` field (present on all ExercisTypes) is used as the metronome tempo. No separate BPM field in the payload.

### 13. Preparation screen: configurable

Payload field `showPreparationScreen: boolean` (default `true`). When `true`, before the staff appears the execution component shows a preparation screen with: scale name, fingering label, BPM, time signature, and an active NoteRange selector. When `false`, the first NoteRange is used and the exercise starts immediately — designed for users who have preconfigured everything.

### 14. Success evaluation: manual (same as `scales`)

The app cannot detect which notes the user played (no microphone/pitch detection). The user rates the session manually at the end. The `SuccessCriterion` configured on the Exercise applies normally (`free`, `repetitions` over bar count, etc.).

## Payload schema (v1)

```ts
{
  version: 1
  scaleId: string
  scaleFingerId: string // mandatory
  timeSignature: '4/4' | '3/4' | '2/4'
  barCount: number // ≥ 1
  noteFigures: {
    half: boolean
    quarter: boolean
    eighth: boolean
    sixteenth: boolean
  }
  includeRests: boolean
  melodicContour: 'stepwise' | 'mixed' | 'random'
  noteRanges: Array<{
    name?: string
    from: string // written pitch, e.g. 'C4'
    to: string // written pitch, e.g. 'E4'
  }>
  showPreparationScreen: boolean
}
```

## Alternatives considered

**Fixed sequence (generation at Practice time):** Rejected — a frozen sequence can be memorised, defeating sight-reading practice. See ADR-0033 for prior precedent.

**Free note range (entire Scale across all frets):** Rejected — the fretboard diagram becomes useless as a position guide if notes span the whole neck. Restricting to a fingering position is the pedagogical core of the exercise.

**Single note range (no list):** Rejected — a list of NoteRanges with pre-execution selection enables progressive learning within one Exercise definition. Without it, the user would need to create multiple exercises with different configurations.

**abcjs for staff rendering:** Rejected — dynamic generation of ABC notation strings for arbitrary mixed-rhythm sequences is more fragile than VexFlow's imperative API; VexFlow integrates more naturally with Angular's signal-driven update cycle.

**Auto-evaluated success criterion (pitch detection):** Rejected — microphone access and reliable pitch detection in a browser for polyphonic guitar is not feasible in V1.
