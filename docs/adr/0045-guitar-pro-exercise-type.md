# ADR-0045 — `guitar_pro` ExerciseType: imported Guitar Pro files via AlphaTab, with a fretboard heatmap

## Status

Accepted

## Context

When practicing a real piece from an external score or tab, there's no way today to see, at a glance, which zones of the whole fretboard that piece actually uses — useful to recognise the scale shapes involved, especially the first few times practicing a new piece. `Repertoire` (ADR-0019) models real pieces but stores only metadata (`title`, `artist`, `section`, `status`, tempo fields) — no note-level data exists anywhere in the domain for a real piece, so no heatmap can be derived from it. The only viable way to get real note/position data without audio pitch detection (already rejected for `sight_reading`, ADR-0036, decision #14 — not feasible in-browser for polyphonic guitar) is to import an existing digital score: a Guitar Pro file.

## Decisions

### 1. New ExerciseType key: `guitar_pro`, coexisting with Repertoire

Registered in `ExerciseTypeRegistry` as `'guitar_pro'`. Does not replace `Repertoire` — `Repertoire` continues to cover pieces practiced without a digital file (paper sheet music, by ear); `guitar_pro` covers the same "real piece" concept specifically when a parseable Guitar Pro file exists. Display label: "Guitar Pro" (kept as the format's own name, consistent with the internal key, rather than a translated generic phrase).

### 2. AlphaTab for parsing, rendering, and playback

AlphaTab is the only mature JS library that parses every Guitar Pro format (gp3/gp4/gp5/gpx/gp) and renders + plays the result, including a following cursor and adjustable playback speed. Same precedent as adopting VexFlow for `sight_reading` (ADR-0036) instead of writing a custom parser/renderer. Only Guitar Pro files are supported in V1 — no ASCII-tablature import.

### 3. Mandatory file stored via a dedicated payload field, not `exercise_attachments`

The Guitar Pro file is the exercise's central, mandatory data — not an optional supplementary file. It reuses the existing `FileStoragePort`/`DiskFileStorageAdapter` directly (already file-type-agnostic) but is **not** modeled as an `ExerciseAttachment` row: that table is a free-floating 0..N optional-files relation with no "this is the one file that defines the exercise" semantics, and ADR-0018 deliberately kept attachments out of any type's payload to allow independent management. Forcing the mandatory file through that system would need a new discriminator column on a shared table, a payload→attachment-ID reference with no existing precedent, and a bespoke single-slot upload UI anyway — no less work than a dedicated field, while blurring the attachment table's original purpose.

### 4. Track selection at creation/edit time, not per execution

A Guitar Pro file can contain multiple tracks (guitar, bass, drums, vocals...). The track used for rendering, playback, and heatmap extraction is chosen once, in the exercise form, and stored in the payload (`trackIndex`) — analogous to how `sight_reading` stores `scaleFingerId` once rather than re-selecting per execution. Only guitar tracks are offered; string/fret data doesn't apply to non-fretted instruments. The file is replaceable from the edit form; replacing it re-triggers track selection if the new file has more than one guitar track.

### 5. `bpm` stays a reference value; AlphaTab owns actual playback tempo

The shared base `bpm` field remains a target/reference value (as used for progression tracking elsewhere) but does not drive playback. AlphaTab plays back at the tempo (and any tempo changes) embedded in the file itself, with its own independent playback-speed control (50%/75%/100%/125%). V1 playback controls are intentionally limited to play/pause + speed — no section looping, track mute/solo, count-in, or MIDI export, to keep scope bounded against AlphaTab's much larger feature surface.

### 6. Shared progress-status column, renamed from `repertoireStatusKey`

`Exercise.repertoireStatusKey` (a dedicated top-level column, not inside Repertoire's payload) is renamed to `pieceStatusKey` and reused by both `repertoire` and `guitar_pro` against the same `repertoire_status` catalog kind (catalog architecture is already generic — reuse needs no new catalog rows or schema beyond the rename). Avoids duplicating the column, its validation, and its catalog wiring for a second "real piece" type, and keeps a single place to query progress status across both types later. The rename is a schema-only migration — no data migration effort, since existing dev/test data can be discarded (ADR-0043: dev/test databases are safe to reset).

### 7. Fretboard Heatmap: derived, ephemeral, execution-only

Not a stored feature or an exercise-level setting. At execution time, once AlphaTab has loaded the file, its parsed `Score` model is walked (`tracks[trackIndex].staves[].bars[].voices[].beats[].notes[]`) to count how often each `(string, fret)` pair occurs; this is recomputed client-side on load, never persisted. Rendered with the existing shared `app-fretboard-svg` component (one `FretboardMarker` per used position), with intensity shown as opacity of the single `--primary-color` accent rather than a multi-color gradient — consistent with the app's single-accent visual language instead of introducing a new heatmap palette. Hidden by default each execution; toggled on/off by the user via a button. Purely a per-session UI choice — there is no default-visibility setting anywhere in the exercise form/payload. Distinct from the live, note-by-note fretboard view already used during other types' execution (Fretboard Notes, Fretboard Sweep) — this is a static, whole-piece overview, not a real-time display.

### 8. Full static AlphaTab rendering for the screen/PDF renderer

Both the exercise detail view (outside execution) and the PDF export show the complete tablature/notation rendered statically via AlphaTab, not just descriptive metadata — more useful (can be consulted/printed without starting execution) despite the extra work of driving AlphaTab's static rendering path outside its interactive/playback context.

### 9. Implementation split across multiple issues

Given the combined scope (new dependency, full ExerciseType, heatmap, shared schema migration), implementation is split into independent issues rather than one large PR, so each piece (AlphaTab integration risk in particular) can be verified and merged on its own.

## Alternatives considered

**Heatmap as a generic feature bolted onto `Repertoire`:** Rejected — `Repertoire` has no note-level data by design; the feature fundamentally requires an imported, parseable file, which contradicts `Repertoire`'s role as the "no digital file" case.

**Reusing `exercise_attachments` for the Guitar Pro file:** Rejected — see Decision 3.

**ASCII tablature as an additional/alternative input format:** Rejected for V1 — carries no rhythmic/notation data and would require a second, independent parser alongside AlphaTab for no clear benefit over requiring a real Guitar Pro file.

**Multi-color (cold→warm) heatmap gradient:** Rejected — introduces a new palette with no precedent elsewhere in the app; single-hue opacity keeps the same visual language as every other accent-colored UI element.

**Separate `guitarProStatusKey` column instead of renaming/sharing:** Rejected — duplicates the column, its validation, and its catalog wiring for a second type with an identical concept, and forecloses any future cross-type "which pieces are in stage X" query.
