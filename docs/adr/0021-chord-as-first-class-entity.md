# ADR-0021 — Chord as a first-class entity with a global ChordLibrary

Chords referenced in exercise types (Chord Changes, Chord Progression, and any future type) are stored as references to `Chord` entities in a global ChordLibrary, not as raw strings. The payload stores `chordId` (and optionally `fingeringId`), not chord names.

## Context

The Chord Changes and Chord Progression exercise types require the user to specify chords. The naive approach is to store chord names as plain strings (e.g., `["C", "Am", "G", "F"]`). However, the product requires chord validation (the name must correspond to a real chord) and, in a future version, the ability to select a specific fingering (ChordFingering) for each chord reference in an exercise.

If chord references are stored as strings in V1 and then migrated to entity IDs in V2, all existing exercise payloads must be rewritten — a costly and risky migration. Storing IDs from V1 avoids this entirely.

## Decision

- A `chords` table stores Chord entities: `id`, `name` (e.g., `Am`, `G7`, `Cmaj7`), `createdAt`.
- A `chord_fingerings` table (populated in V2) stores fingerings per chord: `id`, `chord_id`, `label`, `image_path`, `fingering_data JSONB`.
- Chord Changes payload stores references: `{ "chords": [{ "chordId": "uuid", "fingeringId": "uuid | null" }] }`.
- The ChordLibrary is pre-populated with common chords as Initial Content. Users can add new chords.
- The ChordLibrary has a dedicated management page (`/chord-library`) and is also accessible as an inline picker in exercise forms.

## Considered options

- **Plain strings** (e.g., `["Am", "C", "G"]`): simple in V1 but requires painful payload migration when fingering selection is added. Validation is done against a hardcoded list, not reusable entities. Rejected.
- **First-class Chord entity** (chosen): IDs from V1 mean V2 fingering selection is a new nullable field — no migration of existing payloads. Chord validation is a foreign-key lookup. The ChordLibrary is reusable across all exercise types.
