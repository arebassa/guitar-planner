# ADR-0030 — Physical intensity as a separate attribute on Exercise

Physical demand is modelled as a distinct `physicalIntensity` field on Exercise (integer 0–5), separate from the existing `difficulty` field, and is used by the Selection Algorithm and practice ordering to protect hands from excessive fatigue.

## Context

Guitar practice includes exercises that load the hands and tendons differently from their technical complexity. A slow barre chord voicing is physically taxing but may be technically trivial; a fast melodic scale run may be technically demanding but lighter on hand strain. The existing `difficulty` field (1–5) captures technical/cognitive demand only — it cannot express this orthogonal dimension.

The guitar teacher's concern is over-fatigue: stacking multiple high-intensity exercises in a single session can lead to tendon strain and injury, regardless of how "difficult" those exercises are.

## Decision

Add `physicalIntensity: Int` (range 0–5, default 3) as an optional base field on Exercise. It is not overridable at Variation level — physical intensity is a property of the exercise movement pattern, not of a specific parameter configuration.

Scale:

- 0 = no physical load (ear training, music theory, sight-reading)
- 1 = minimal (very slow, simple single-note work)
- 2 = light
- 3 = moderate (default)
- 4 = demanding
- 5 = maximum (sustained barres, fast stretches, intensive technique)

Exercises with `physicalIntensity = 0` are excluded from the session intensity budget and do not contribute to Session Load (ADR-0032).

### Influence on generation

The Selection Algorithm (`ExerciseScoringPort`) uses `physicalIntensity` in two ways:

1. **Session budget cap** — the algorithm accumulates `physicalIntensity` values across selected exercises and penalises selections that would push the session total above a configurable `maxPhysicalLoad` threshold in `ScoringConfig`.
2. **Ordering** — after exercise selection, the generated Practice orders exercises by descending `physicalIntensity` so the most demanding work happens while hands are fresh and lighter exercises serve as cooldown.

### Default behaviour

Exercises without an explicit value default to 3 (moderate) — neutral and backward-compatible with existing exercises.

## Alternatives considered

- **Category-level intensity** — rejected. A category like "Técnica" contains both high-intensity barres and low-intensity legato; granularity is insufficient.
- **Extend `difficulty` to encode both dimensions** — rejected. The two scales are independent; a composite value would be uninterpretable and confuse users.
- **Enum (`low | medium | high`)** — rejected in favour of a 0–5 numeric scale. The numeric scale is consistent with `difficulty`, gives the user finer control, and allows the algorithm to use values directly without a weight-mapping step. A 0 value cleanly handles zero-load exercises without a special-cased enum member.
- **Ignore physical intensity** — rejected. The risk of injury from over-loading a practice session is real and the teacher explicitly raised it.

## Consequences

- `Exercise` table gains a nullable `physicalIntensity Int` column (null treated as 3 at the application layer).
- `ScoringConfig` gains `maxPhysicalLoad` (session budget cap).
- Exercise create/edit form includes a 0–5 slider or numeric selector with scale labels, analogous to the Difficulty selector.
- Exercise list can be filtered by `physicalIntensity` range.
- No change to Variation model.
