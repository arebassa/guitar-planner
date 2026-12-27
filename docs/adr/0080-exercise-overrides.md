# ADR-0080 — Exercises and variations override library settings

## Status

Accepted (issue #575).

## Context

Timers and limits live in shared library items (drills). One exercise could not change them without changing every exercise that uses the item.

## Decision

- Exercise and Variation payloads take an optional `overrides` object. Fields are resolved one by one: library → Exercise → Variation.
- An absent field is inherited, `null` switches a limit off (only on fields that allow it), any other value replaces it.
- Each overridable type declares its fields once (`OverridableConfig`): validation and the published JSON Schema come from it.
- The resolved values are frozen into the Planned Exercise. Later edits never reach a generated Practice.
- `GET /exercises/:id/effective-config` returns what would be frozen now and where each value comes from.
- The prescribed duration stays in the Template.

## Consequences

- A library edit still reaches the fields nobody overrides, in practices generated afterwards.
- An override that was valid when saved can clash after a library edit; generating the Practice then fails with 422.
