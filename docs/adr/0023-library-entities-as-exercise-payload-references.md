# ADR-0023 — Library entities as first-class domain objects referenced from exercise payloads

Musical building blocks (strumming patterns, chord progressions, chords) are modelled as independent library entities with their own CRUD pages. Exercise types that use them store a reference ID in their `payload` JSONB field. This separates "what musical content exists" from "how I practice it".

## Context

The original exercise model (ADR-0017, ADR-0018) embeds all type-specific data directly in the exercise `payload`. This works for `free` and `repertoire`, but for `strumming` and `chord_progression` it means the musical content (a strumming pattern, a chord sequence) is locked inside a single exercise and cannot be reused.

The product requires a **Biblioteca** (Library) section where musical building blocks can be managed independently and referenced from multiple exercises. For example: one strumming pattern "D-DU-UDU" referenced from a beginner exercise (BPM 60, difficulty 1) and an advanced exercise (BPM 120, difficulty 4).

Chords are already first-class entities per ADR-0021. This ADR extends the same principle to strumming patterns and chord progressions.

## Decision

### New library entities

**`StrummingPattern`** — a named, reusable strumming pattern:

- `id`, `name`, `timeSignature`, `subdivision`, `bars`, `generationMode`, `pattern JSONB`, `randomConstraints JSONB`, `createdAt`
- Accessible at `/library/strumming-patterns`

**`ChordProgression`** — a named, ordered sequence of chord references:

- `id`, `name`, `chords JSONB` (array of `{ chordId, fingeringId | null }`), `key` (optional), `createdAt`
- Accessible at `/library/chord-progressions`

**`Chord`** (already defined in ADR-0021):

- Accessible at `/library/chords` (replaces the `/chord-library` path planned in ADR-0021)

### Exercise payload evolution

All types continue to use `payload JSONB` (ADR-0018 preserved). For library-backed types, the payload stores a reference instead of embedding the data:

| Type                | Payload shape                                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `free`              | `{ version: 1 }` — unchanged                                                                                                                    |
| `repertoire`        | `{ version: 1, title, artist, section, status, currentBpm, targetBpm }` — unchanged                                                             |
| `strumming`         | `{ version: 1, strummingPatternId: "uuid" }`                                                                                                    |
| `chord_progression` | `{ version: 1, chordProgressionId: "uuid" }`                                                                                                    |
| `chord_changes`     | `{ version: 1, chords: [{chordId, fingeringId}], chordProgressionId: "uuid\|null", sequenceType, generationMode, sequence, randomConstraints }` |

### chord_changes hybrid approach

`chord_changes` keeps its chord list as the source of truth at execution time. The optional `chordProgressionId` records the progression it was loaded from (traceability only — the exercise never depends on the progression existing):

- **"Cargar desde progresión"**: copies chords from a `ChordProgression` into the payload and stores `chordProgressionId` for reference.
- **"Guardar como progresión"**: creates a new `ChordProgression` entity from the current chord list.

### Exercise creation flow

The primary entry point is always the exercise form. Library items can be:

- Searched and selected inline (picker component)
- Created inline without leaving the form (new item saved to the library automatically)

The library pages (`/library/*`) also allow creating library items independently and optionally launching an exercise pre-filled with that item.

## Considered options

- **Embed all data in payload** (current): simple but no reuse across exercises. A change to a pattern requires editing every exercise that uses it. Rejected for library-backed types.
- **Library item IS the exercise** (e.g., `/library/strumming-patterns` shows `strumming` exercises filtered by type): no new tables, but conflates musical content with practice metadata. A pattern cannot exist without being attached to an exercise. Rejected.
- **Library entities with payload references** (chosen): clean separation of concerns. Musical content is independent. Multiple exercises reference the same item. Payload IDs survive JSON export/import (ADR-0011 chain) without embedding the full library content inline.
