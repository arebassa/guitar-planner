# ADR-0018 — Versioned JSONB payload for type-specific exercise data

Type-specific exercise data and type-specific variation data are stored in JSONB columns (`payload`, `variation_payload`) in their respective tables. Every JSON object must include a `version` integer field. Migrations that change a type's schema bump the version and handle backward compatibility without rewriting existing records.

## Context

Each ExerciseType has its own set of fields (see ADR-0017). These fields must be persisted alongside the shared base columns. The system must remain stable when a type's schema evolves — existing exercises with an older payload version must continue to function after a schema change.

## Decision

- `exercises` table: `payload JSONB NOT NULL DEFAULT '{}'`
- `variations` table: `variation_payload JSONB NOT NULL DEFAULT '{}'`
- Every payload starts with `{ "version": 1, ... }`
- When a type's schema changes, the plugin increments `version` and provides a migration function `migrate(oldPayload) → newPayload` that is applied lazily on read (or eagerly via a background migration)
- The Functional Snapshot also stores the payload at generation time, preserving the version in effect at that moment

## Considered options

- **Separate columns per type field**: strong typing in SQL but requires a migration for every field addition. Rejected — too much schema churn as types evolve.
- **Unversioned JSON blob**: simple but brittle — no way to detect or handle schema changes in existing records. Rejected.
- **Versioned JSONB** (chosen): flexible, self-describing, schema-evolution-safe. Consistent with ADR-0011 (JSON schema migration chain) already established for other entities.

## Base fields shared by all types (regular columns, not in payload)

`name`, `type`, `difficulty`, `url`, `bpm`, `manual_priority`, `is_favorite`, `success_criterion`, `temporary_block_until`, `archived`

## All exercises also have a separate `exercise_attachments` table

`id`, `exercise_id`, `filename`, `file_path`, `mime_type`, `created_at` — file uploads are not stored in the JSONB payload to allow independent management (download, deletion, validation).
