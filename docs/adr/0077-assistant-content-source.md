# ADR-0077 — Content created by the assistant is marked `source: 'assistant'`

## Status

Accepted (issue #547). Extends the `source` field of ADR-0065.

## Context

An external AI assistant will create content through the REST API. The user wants to be able to tell that content apart.

## Decision

- Exercises, Variations, Strumming Patterns and Practice Templates accept `source` on creation: `user` (default) or `assistant`. `seed` is reserved for the seeder and rejected (422).
- The source is returned on read and never changes on edit.
- It is informational only: no permission, filter or behaviour depends on it, and there is no UI.
- Practices are not marked. A duplicate is a new creation by whoever duplicates it, so it gets the default `user`.

## Consequences

- One migration: `Variation.source`. The other three tables already had the column.
- The API has no authentication (ADR-0001), so the value is declared by the client, not verified.
