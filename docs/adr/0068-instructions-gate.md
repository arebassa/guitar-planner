# Instructions Gate: an optional read-first phase before Exercise Start

## Status

Accepted. Extends ADR-0049's "Empezar" flow with a new, earlier phase — the pre-start
configuration screen and Pre-Start Countdown it introduced are unaffected and still happen, just
after this new phase when it applies.

## Context

Some Exercises have `instructions` complex enough (multi-step setups, specific technique notes)
that a student benefits from reading them carefully before diving in — today `instructions` is
just an always-visible block in the execution shell, shown alongside the pre-start configuration
and the "Empezar" button with no gating at all. A student can press Empezar without ever reading
it.

## Decision

- `Exercise` gains `instructionsGateRecommended: boolean` (default `false`) — set by whoever
  authors the Exercise, the same "flag on the entity, not a separate type" pattern as `isWarmup`
  (ADR-0031). It is a _recommendation_, not an absolute requirement: the student's own preference
  can override it either way (below). The Exercise form only allows enabling it when
  `instructions` is non-empty — validated both client-side and in `CreateExercise`/`UpdateExercise`
  (mirroring `validateExercise`'s existing invariant checks) — there is nothing to gate on
  otherwise.
- `UserSettings` gains `instructionsGatePreference: 'respect_exercise' | 'always' | 'never'`,
  default `'respect_exercise'`. Resolution: the gate applies when
  `instructionsGatePreference === 'always'`, or when it is `'respect_exercise'` and the Exercise's
  own `instructionsGateRecommended` is `true`. It never applies when `'never'`, regardless of what
  the Exercise recommends. Three states instead of a boolean specifically so a student can force
  it on or off globally without that choice silently depending on whichever Exercise's author
  happened to flag — a boolean would have collapsed the "respect the exercise's own recommendation"
  case into either always-on or always-off.
- The gate is a **new phase, before** the existing pre-start configuration screen from ADR-0049 —
  not merged into it, and not inserted after "Empezar" like Pre-Start Countdown is. When it
  applies, arriving at an Exercise shows only its instructions (more prominent than the existing
  inline block) with a single "He leído las instrucciones" action; only once pressed does the
  shell reveal the normal pre-start screen (per-type configuration, Success Criterion, the real
  "Empezar" button) exactly as before. This preserves every per-type pre-start configuration
  screen (e.g. `chord_progression`'s key picker) unchanged — the gate adds a step, it doesn't
  collapse "read instructions" and "start" into one click, which would have skipped that
  configuration entirely for types that have it.
  Distinct from Sight Reading's own `showPreparationScreen` (ADR-0049's `_Avoid_` note already
  disambiguates that from the shell-level "Exercise Start" concept) — the gate is shell-level too,
  runs before Sight Reading's own preparation screen would, and is independent of it.
- Saltar remains available throughout the gate phase, same as it already is throughout the rest
  of pre-start — consistent with ADR-0049, and reading complex instructions for an exercise the
  student is about to skip anyway serves no purpose.
- Quick Practice (ADR-0067) auto-starts its one Exercise instead of waiting for a manual Empezar
  click — but auto-start still routes through the same `onStartClicked()` entry point as a manual
  click, so the gate is not bypassed: if it applies, auto-start pauses at the gate screen exactly
  like a manually-triggered start would, and only proceeds once confirmed. Saving one click is not
  worth skipping instructions flagged as worth reading carefully.
- Once confirmed, the existing always-visible inline instructions block (shown both before and
  during execution, per ADR-0049/Maximized Execution Mode's existing behavior) starts **collapsed**
  by default instead of expanded — avoids showing the identical text twice in a row immediately
  after the gate screen, while staying one click away ("Ver instrucciones ▾") for the rest of the
  exercise, including mid-execution, which is exactly when a student following complex
  instructions is most likely to want to double-check something. Exercises without the gate (or
  where it didn't apply this time) are unaffected — the block still opens expanded as it always
  has.

## Consequences

- The gate lives entirely in shell-level state (a new phase alongside `exerciseStarted`), reset
  per Exercise the same way `maximized`/`exerciseStarted` already are — not persisted anywhere;
  a student who has already read an Exercise's instructions once still sees the gate again next
  time, same as they see the pre-start screen again next time. Acceptable: instructions worth
  gating on are worth a fresh read each session, and adding "already acknowledged" persistence
  would be a second, more complex feature (would need to track per-Exercise-per-student state
  this single-user app has no other precedent for).
- `instructionsGateRecommended` requiring non-empty `instructions` means unsetting `instructions`
  on an Exercise that already has the flag enabled must also be validated (or the flag cleared)
  — same shape as other cross-field Exercise invariants already enforced in
  `CreateExercise`/`UpdateExercise`.
