# ADR-0035 — Pinned Block mode on Practice Template

## Status

Accepted

> The Variation rule below is superseded by ADR-0075.

## Context

A Block in a Practice Template has always been associated with exactly one Category. The Selection Algorithm picks exercises from that Category at generation time. This gives variability across sessions but removes the user's ability to guarantee that a specific Exercise will always appear in Practices generated from a given Template.

The need arose when users want to ensure a particular Exercise (e.g. a warm-up routine, a target song, a specific technical drill) is present in every session built from a Template, without relying on the algorithm to select it.

## Decision

Block gains an explicit `mode` field with two values:

- **`category`** — existing behaviour. Block is associated with a `categoryId`. `inheritSubcategories` and `minExercises`/`maxExercises` apply normally.
- **`pinned`** — new mode. Block is associated with an `exerciseId`. The referenced Exercise is always included in the generated Practice, bypassing the Selection Algorithm. Always produces exactly one Planned Exercise. `inheritSubcategories`, `minExercises`, and `maxExercises` are ignored. `snapshotCategoryName` is derived from the Exercise's own Categories (first Category assigned, or empty if none). If the Exercise is archived or has an active Temporary Block at generation time, a `BlockWarning` is emitted and the block is skipped — generation continues.

The Variation used for a pinned Exercise is the current accepted Variation at generation time (same as the Selection Algorithm would use), not a user-specified one.

In the Practice Template form UI, a segmented control inside the block add/edit dialog lets the user switch between modes. Switching mode resets the selection (category or exercise) to avoid stale references.

## Schema change

`Block` table:

- `categoryId`: changed from `NOT NULL` to nullable
- `exerciseId`: new nullable foreign key to `Exercise`
- `mode`: new non-null string field (`'category' | 'pinned'`), default `'category'`

All existing Block rows are migrated to `mode = 'category'`.

## Alternatives considered

**Two separate entity types (CategoryBlock / PinnedBlock):** Cleaner polymorphism but requires a discriminated union across all use cases and routes. Rejected — the shared fields (templateId, durationPercent, order) outweigh the differences; a mode field is simpler and less disruptive.

**No explicit `mode` field — infer from which FK is set:** Avoids the extra column but makes queries ambiguous and validation harder. Rejected in favour of explicit intent.

**Allow both `categoryId` and `exerciseId` on the same Block:** Would allow "pin this exercise within this category context". Rejected as unnecessarily complex; the use cases do not require it.
