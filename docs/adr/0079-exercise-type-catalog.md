# ADR-0079 — Exercise types describe themselves

## Status

Accepted (issue #560).

## Context

The MCP server must be able to create exercises of any type without copying the backend's rules. Type plugins could validate a payload but not describe one, and no layer checked that the library ids in a payload existed.

## Decision

- Every `ExerciseTypePlugin` implements `describe()`: description, JSON Schema, example, library references, whether a payload is required, and why it cannot be created if so. Success criterion plugins describe a schema and example too.
- `GET /exercise-types` and `/exercise-types/:type` publish it. The MCP server has no schemas of its own.
- Creating an exercise of a type whose `payloadRequired` is true without a payload is rejected (422), so an empty default configuration is never saved.
- Creating or updating an exercise payload checks every declared reference exists, and that a fingering belongs to its chord or scale (422).
- Existing validators are not rewritten. A test requires each example to satisfy both its schema and its validator, and the validator to reject the example without each required field; the few fields validators do not check are listed there.
- `guitar_pro` is not creatable without a file upload; `looper` is published only with external URL or YouTube sources.

## Consequences

- A new exercise type must implement `describe()` and appear in the catalog E2E.
- Schema and validator live side by side in the plugin and can still diverge on rules the test does not exercise, such as cross-field ones.
