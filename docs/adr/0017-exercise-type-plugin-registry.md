# ADR-0017 — Typed exercises via plugin registry

Each Exercise has a mandatory type (`free`, `strumming`, `scales`, `chord_progression`, `chord_changes`, `repertoire`) that determines its schema, UI, and behaviour. Types are registered as plugins in an `ExerciseTypeRegistry` at application startup. Adding a new type requires writing a new plugin — no changes to existing types, use cases, or domain logic.

## Context

The original Exercise model was generic (name, difficulty, categories, BPM, notes). The product requires structured, type-specific exercises where each type has its own form fields, execution view, printable output, and optional content generator (e.g. random strumming patterns). A generic model cannot express this without either a proliferation of nullable columns or unconstrained JSON blobs with no type safety.

## Decision

Each ExerciseType plugin declares:

- **Schema**: the shape of its `payload` JSONB field (exercise base) and `variationPayload` JSONB field
- **Form component** (Angular): type-specific creation/edit UI
- **Execution component** (Angular): type-specific practice view
- **Renderer** (`ExerciseRendererPort` implementations): screen and PDF targets
- **Generator** (optional): produces content for `generationMode: random` exercises

The registry lives in `frontend/src/app/infrastructure/` and `backend/src/infrastructure/`. Domain and application layers never reference the registry directly — they work with the typed payload as opaque JSON validated at the infrastructure boundary.

## Considered options

- **Generic nullable columns**: one table with all possible type-specific columns as nullable. Rejected — poor discoverability, no type safety, schema sprawl as types are added.
- **Separate table per type** (polymorphic inheritance): strong typing but significant join complexity and schema migrations for every new type. Rejected — adds overhead without benefit given the low expected number of types.
- **Plugin registry** (chosen): each type is self-contained. New types don't touch existing code. Schema lives in the plugin, not spread across migrations.
