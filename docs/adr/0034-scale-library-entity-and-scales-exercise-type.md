# ADR-0034 — Scale as a library entity with custom ScaleFingering model

The `scales` ExerciseType (previously a placeholder) is implemented using `Scale` as a first-class library entity following ADR-0023. `ScaleFingering` uses a custom data model distinct from `ChordFingering` because a scale position requires multiple fret positions per string. Display mode (what label appears on each note dot) is stored per Exercise, not as a global preference.

## Context

The existing `scales` ExerciseType was registered in the system but not implemented. The product now requires a full implementation where the user can:

- Define scales with their own fretboard fingerings (positions)
- Reference a scale from an Exercise
- Control what information is shown on the diagram during practice

Three design decisions required trade-offs.

## Decisions

### 1. Scale and ScaleType as library entities (following ADR-0023)

`ScaleType` is a first-class library entity at `/library/scale-types` storing a `name` and an `intervals` array (semitone offsets 0–11, always including 0 for the root). `Scale` references a `ScaleType` via `scaleTypeId` and adds a `root`. Both are referenced from the `scales` ExerciseType payload as `{ version: 1, scaleId: string, scaleFingerId: string | null, displayMode, direction }`.

**ScaleType is user-manageable** — any type (including pre-seeded ones) can be edited. A ScaleType cannot be deleted if referenced by one or more Scales. This replaces the earlier decision to use a fixed enum: the enum was insufficient for scales outside the Western diatonic tradition (e.g. Frigia española, Árabe, Menor húngara) and forced code changes to add new types.

The `intervals` field enables the `displayMode: 'interval'` rendering to compute degree labels (1, b2, 3…) for any type without hardcoded formulas.

**Pre-seeded ScaleTypes:** Mayor, Menor natural, Menor armónica, Menor melódica, Pentatónica mayor, Pentatónica menor, Blues, Dórico, Frigio, Frigia española, Lidio, Mixolidio, Locrio, Cromática, Tonos enteros, Árabe, Menor húngara.

**No inline creation** from the Exercise form. Unlike `FretboardDrill` (quick to configure), a Scale with useful fingerings requires drawing one or more fretboard diagrams — a deliberate act better done in the library. The Exercise form shows a picker with a link to `/library/scales`.

### 2. Custom ScaleFingering model (not reusing ChordFingering)

`ChordFingering` captures at most one fret per string (a chord is played at one instant). A scale position visits **multiple frets on the same string** (e.g., frets 5 and 7 on the A string). The models are incompatible.

`ScaleFingering` stores:

```ts
{
  id: string
  label: string // e.g. "Posición 1", "Forma CAGED G"
  order: number // display sequence within the Scale
  startFret: number // lowest fret shown
  fretSpan: number // number of frets in diagram (default 5)
  positions: Array<{
    string: number // 1–6 (1 = E4 highest)
    fret: number
    isRoot: boolean // highlights the tonic
    finger?: 1 | 2 | 3 | 4 // optional; shown in 'finger' display mode
  }>
}
```

Notes and interval labels are computed at render time from standard EADGBE tuning + the scale formula — they are not stored. Finger numbers are stored when provided.

### 3. displayMode stored per Exercise, togglable during execution

Each diagram dot can display: nothing (`empty`), the note name (`note`), the interval degree (`interval`), or the finger number (`finger`). This is stored as `displayMode` in the Exercise payload — it varies by Exercise (a beginner's Exercise shows note names; an advanced one shows intervals).

The user can switch display mode during execution without persisting the change. The stored value is the default for next time.

**Alternative considered:** global `UserSettings` preference — rejected because two exercises targeting different learning goals (note recognition vs interval awareness) may need different defaults simultaneously.

## Consequences

- New `ScaleType`, `Scale`, and `ScaleFingering` tables in the database. `ScaleType` is seeded with 17 common types.
- `Scale` CRUD at `/library/scales`; `ScaleFingering` managed inline within the Scale detail/edit page.
- New fretboard diagram editor for `ScaleFingering` (distinct from the `ChordFingering` editor — supports multiple notes per string).
- SVG renderer for `ScaleFingering` diagrams; note/interval labels computed from tuning + scale formula.
- `scales` ExerciseType plugin implements `validatePayload` for `{ version: 1, scaleId, scaleFingerId, displayMode, direction }`.
- Execution component: shows Scale name, selected (or all) fingerings, display mode toggle, direction reminder, BPM from base Exercise field. No interactive quiz — user rates the session manually.
- Scale name derived automatically as "{root} {scaleType label}" (e.g. "C# Dórico"); not user-editable.
