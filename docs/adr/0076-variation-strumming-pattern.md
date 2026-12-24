# ADR-0076 — A strumming Variation can override the pattern, and Practices copy it

## Status

Accepted (issue #546).

## Context

A strumming Exercise references a library Strumming Pattern by id. Variations could not change it, and a Planned Exercise stored only the id, so editing the pattern later changed what an already generated Practice showed, against ADR-0004.

## Decision

- A Variation of a `strumming` Exercise may set `payload.strummingPatternId`. Absent or `null` means inherit. The API rejects (422) an unknown pattern or a non-strumming Exercise.
- When a Planned Exercise is created (template generation or Quick Practice), its `snapshotPayload` stores a full copy of the effective pattern in `strummingPattern`, alongside the id.
- Execution renders the copy. Practices generated before this change have only the id and keep loading the live pattern.
- A pattern used by a non-archived Variation cannot be deleted (409).

## Consequences

- No schema migration: the reference lives in the Variation's JSONB payload (ADR-0018, ADR-0023), so there is no foreign key and the delete guard is in the use case.
- A Variation's success criterion is still the Exercise's.
