# ADR-0028 — chord_changes payload stores ChordRefs, not plain IDs

The `chord_changes` exercise payload stores chords as `{ chordId, fingeringId | null }[]` (same shape as `ChordProgression.chords`) instead of `string[]`. This lets the user pin a specific fingering position to each chord in a chord-changes exercise.

## Context

The original `chord_changes` payload (ADR-0017, ADR-0018) stored the chord list as a plain array of IDs: `chords: string[]`. This was sufficient when fingering positions did not need to be captured per exercise.

`ChordProgression.chords` (ADR-0023) already uses `{ chordId: string, fingeringId: string | null }[]` — i.e. a `ChordRef`. The same structure was intentionally absent from `chord_changes` because fingering selection was not in scope at the time.

The product now requires a `ChordFingeringPickerComponent` that lets the user select a fingering position whenever a chord appears in a form. To persist that selection for chord-changes exercises the payload must carry the full `ChordRef`.

## Decision

Change `chord_changes` payload `chords` field from `string[]` to `ChordRef[]`:

```ts
// Before (v1, now deleted)
{ version: 1, chords: string[], sequenceType, generationMode, sequence, randomConstraints }

// After (v1, updated)
{ version: 1, chords: { chordId: string, fingeringId: string | null }[], sequenceType, generationMode, sequence, randomConstraints }
```

The version number stays at `1` because all existing chord-changes exercise data is intentionally discarded rather than migrated. The backend validator is updated to accept objects instead of strings.

## Alternatives considered

- **Parallel `fingeringIds: (string | null)[]` array** — rejected; positional coupling between two arrays is fragile and inconsistent with the `ChordRef` type used everywhere else.
- **Keep `string[]`, add fingeringId only to ChordProgression** — rejected; violates the "any place where you put a chord" requirement and splits the model unnecessarily.

## Consequences

- All existing `chord_changes` exercises are invalid after this change. Existing data is deleted.
- Backend plugin validator for `chord_changes` must accept `{ chordId, fingeringId }` objects.
- Frontend form saves `selectedChords` (already typed as `ChordRef[]` in memory) directly to the payload instead of mapping to `chordId` strings.
- `ChordRef` becomes the canonical type for any chord reference that may carry a fingering — consistent across `ChordProgression`, `chord_changes`, and any future type.
