# ADR-0020 — Repertoire unified as an ExerciseType

Repertoire (songs, pieces, musical studies) is modelled as an ExerciseType (`repertoire`) within the plugin registry, not as a separate domain entity or a special subtype of Exercise. Its type-specific payload contains: `title`, `artist`, `section`, `status` (RepertoireStatus catalog), `currentBpm`, `targetBpm`.

## Context

The original domain model treated Repertoire as a subtype of Exercise with additional fields. As the typed exercise system (ADR-0017) was designed, it became clear that Repertoire fits naturally as a type: it is practiced in sessions, has Variations, appears in Practices, accrues Mastery history, and is selected by the same Selection Algorithm. The only distinction is its type-specific payload. Maintaining a separate entity or subtype would require parallel code paths throughout the system.

## Decision

Repertoire is an ExerciseType. The `repertoire` plugin registers its payload schema, form component (with fields for title, artist, section, status, currentBpm, targetBpm), execution view, and renderer. `RepertoireStatus` remains a catalog value managed via `CatalogPort` (see ADR-0014). All other Exercise behaviour (Categories, Variations, Archiving, Mastery, generation) applies unchanged.

## Considered options

- **Separate `repertoire` table** with its own repository and use cases: maximum isolation but duplicates all exercise infrastructure (CRUD, mastery, history, planning). Rejected — disproportionate complexity.
- **Domain subtype** (original model): special-cased throughout. Requires `instanceof` checks or discriminated unions in use cases. Rejected — leaks type knowledge into application layer.
- **ExerciseType plugin** (chosen): Repertoire-specific logic is fully encapsulated in the plugin. Use cases remain type-agnostic. New fields can be added to the payload without touching shared code.
