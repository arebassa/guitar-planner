# ADR-0075 — A pinned Block can prescribe a Variation

## Status

Accepted. Amends ADR-0035 (issue #545).

## Context

ADR-0035 gave a pinned Block "the current accepted Variation at generation time", which in practice meant an arbitrary accepted Variation. A teacher (human or assistant) could not prescribe one, nor repeat an Exercise with a different Variation in each Block.

## Decision

- A pinned Block has an optional `variationId`. It must be an accepted, non-archived Variation of the Block's Exercise; anything else is rejected on create and update (422).
- **Without `variationId` the pinned Block uses the base Exercise.** This replaces the arbitrary pick. Category Blocks and Quick Practice are unchanged.
- Generation freezes the Variation's effective name, BPM, difficulty and metronome preset into the Planned Exercise (ADR-0004).
- If the Variation is no longer usable at generation time, the Block is skipped and reported as `variation_unavailable` by block warnings. The base Exercise is never substituted.
- A Variation used by any template Block cannot be deleted (409). It can be archived, which leads to the warning above.

## Consequences

- Existing pinned Blocks have no `variationId`, so from now on they generate the base Exercise even if it has accepted Variations.
- The foreign key is `ON DELETE SET NULL`, like the Block's `exerciseId`. The delete guard is in the use case; the database action only applies to cascades such as deleting the whole Exercise.
