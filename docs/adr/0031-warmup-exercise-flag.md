# ADR-0031 — Warmup exercises modelled as a flag, not an ExerciseType

Warmup suitability is captured as a boolean `isWarmup` field on Exercise, not as a dedicated ExerciseType. The flag acts as an ordering signal: exercises marked as warmup are placed at the start of a generated Practice.

## Context

Guitar teachers consistently recommend beginning sessions with low-intensity preparatory material — chromatic exercises, slow arpeggios, hand stretches — before moving to main technical or repertoire work. Without modelling this, the Selection Algorithm places exercises in intensity order (ADR-0030) but has no concept of "this should always go first, regardless of intensity."

Two modelling options were considered:

1. **New ExerciseType `warmup`** — a dedicated type with its own payload, form, and execution view.
2. **Boolean flag `isWarmup` on Exercise** — a marker that influences ordering without changing the exercise's type.

## Decision

Add `isWarmup: Boolean` (default `false`) as a base field on Exercise.

When generating a Practice, the ordering step (which already sorts exercises by descending Physical Intensity) promotes `isWarmup` exercises to the front, before any intensity-based ordering. All other exercises follow.

The Block system controls selection as usual — warmup exercises are not auto-injected outside of Blocks. Users who want guaranteed warmup content create a "Calentamiento" Category, populate it with warmup-flagged exercises, and include it in a Block in their Practice Template.

## Alternatives considered

- **Dedicated `warmup` ExerciseType** — rejected. The same chromatic scale exercise can function as warmup on one day and as the main technique focus on another. Forcing a type would require duplicating exercises or artificially restricting their use. ExerciseTypes encode _structural differences_ in payload and execution UI — warmup vs main content is a scheduling concern, not a structural one.
- **Warmup Block required in Template** — rejected as a constraint. Templates may deliberately omit a warmup Block (e.g. a short 15-min session). The flag ensures that whenever warmup exercises are selected — regardless of which Block selected them — they appear first.

## Consequences

- `Exercise` table gains a `isWarmup Boolean` column (default `false`).
- Exercise create/edit form includes a toggle for warmup suitability.
- Practice generation ordering step: `isWarmup=true` exercises → `high` → `medium` → `low` → `none`.
- Exercise list can be filtered by `isWarmup`.
- No changes to ExerciseTypeRegistry or Variation model.
