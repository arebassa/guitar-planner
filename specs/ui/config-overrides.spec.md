# ConfigOverrides

## Metadata

- **Type**: shared component
- **Selector**: `app-config-overrides`
- **File**: `frontend/src/app/infrastructure/shared/config-overrides.component.ts`
- **Used by**: exercise and variation forms of the types that take overrides (ADR-0080)

## Purpose

State, field by field, what an Exercise or Variation does differently from what it inherits, without touching the library item.

## Inputs / outputs

- `fields: OverrideField[]` — name, label key and kind: `number`, `limit`, `choice`, `multi`, `mode`
- `inherited: Record<string, unknown>` — the values used when a field is not overridden
- `value: Record<string, unknown>` — the current overrides
- `valueChange` — the new overrides; an inherited field is absent from it

## Layout

A `p-card` headed `overrides.title`, one row per field:

- label, then a `p-select` with `overrides.inherit` (followed by the inherited value) and `overrides.custom`; `limit` fields add `overrides.no_limit`
- with `custom`, the editor: `p-inputnumber` (number, limit), `p-select` (choice), toggle chips with at least one selected (multi), or `p-select` of the mode plus its number (mode)

Stored as: inherit → field absent; no limit → `null`; custom → the value.

## Used by

`fretboard_notes`, `fretboard_sweep` and `triad_shapes` exercise forms, and the variation form for those types.
