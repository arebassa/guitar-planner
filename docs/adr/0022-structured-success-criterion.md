# ADR-0022 — Structured success criterion with type plugin registry

The `successCriterion` field on Exercise is replaced by a typed, versioned JSONB field `successCriteria`. Each criterion type (`bpm_target`, `repetitions`, `consecutive_repetitions`) is a plugin that defines its storage shape, its form fields, and its execution-screen behaviour. New types can be added without touching existing code.

## Context

The original `description String?` column was used as a free-text success criterion ("play at 120 BPM without mistakes"). Free text cannot drive UI: during practice execution, criteria like "5 consecutive repetitions without error" need an interactive counter widget, while "reach 120 BPM" needs only a reminder label. A structured type makes this possible.

The counter shown during execution is ephemeral — it is not persisted. What is persisted is the criterion snapshot frozen at practice generation time (`snapshotSuccessCriteria Json?` on `PlannedExercise`, replacing the current `snapshotSuccessCriterion String?`).

## Decision

**Storage**: new `successCriteria Json?` column on `Exercise`. The existing `description String?` column is removed after migration. Each value carries a mandatory `version` field for future schema evolution (consistent with ADR-0018).

**Payload shapes (version 1):**

```json
{ "version": 1, "type": "free",                      "content": "<p>...</p>" }
{ "version": 1, "type": "bpm_target",               "bpm": 120 }
{ "version": 1, "type": "repetitions",               "count": 5 }
{ "version": 1, "type": "consecutive_repetitions",   "count": 5 }
```

`free` is the default type and stores arbitrary rich text (HTML from `p-editor`). `content: null` means the user left it empty — semantically equivalent to no criterion. The field is always non-null at the application layer; null is never stored.

**Plugin registry**: a `SuccessCriterionTypeRegistry` (output port in `domain/ports/`, adapter in `infrastructure/adapters/`) holds one plugin per type. Each plugin declares `type: string` and `validate(value): boolean`. Application and domain layers never branch on the type string — they delegate to the registry. Adding a new type = adding a plugin with no changes to existing code.

**Frontend**: the form renders a type selector followed by inline value fields. The execution screen reads the criterion type from the snapshot and renders either a static label (`bpm_target`) or an interactive counter (`repetitions`, `consecutive_repetitions`). The consecutive counter resets to zero on a "fail" tap; the accumulating counter does not.

## Considered options

- **Keep free text only**: simple but cannot drive execution-screen behaviour — a counter widget is impossible without knowing the criterion type. Kept as the `free` type so users can still write arbitrary criteria.
- **Separate `SuccessCriterion` table** (one row per exercise): stronger relational typing but adds a join and a migration for every new field shape. Rejected — JSONB with versioning already solves schema evolution here (ADR-0018).
- **JSONB plugin registry (chosen)**: self-contained types, no schema migration for new types, execution widget determined at runtime by the type string.
