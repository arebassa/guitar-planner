# ADR-0039 — `chord_changes` / `chord_progression`: interactive execution with a fixed-tempo cursor

## Status

Accepted

## Context

`chord_changes` and `chord_progression` are ExerciseTypes with backend support and creation forms, but **no frontend rendering** — their content appears neither in the exercise detail page nor during practice execution (issue #251).

Designing the fix raised two questions:

1. Do these types need only a **static content renderer** (per ADR-0019, reused in detail + execution + PDF), or a **full interactive execution** like the newer sequence types?
2. Where does the cursor's **advance timing** come from? Unlike `degree_changes` — which stores `advanceMode` + `beatsPerChord` on its `DegreesDrill` library entity (ADR-0038) — the chord payloads carry **no tempo/advance configuration at all**; only the Exercise's `BPM` field exists (and it is in the Functional Snapshot).

## Decision

Both types get a **full interactive execution** _and_ a compact **static screen renderer** for the detail/PDF surface.

The interactive cursor uses a **fixed convention**, not per-exercise configuration:

- Advances **4 beats per chord** at the Exercise's `BPM` (from the snapshot), falling back to **60 BPM** when unset.
- **No advance-mode toggle and no manual "Siguiente"** — the cursor runs automatically and **loops**.
- Shell: **Empezar → auto-loop → Terminar** (or the Practice block timer ends it).

Content is **always visible** (no "Pista"/hide): these are _playing_ drills, not recall drills (contrast `degree_changes`). `chord_changes` shows concrete chord names plus a fretboard diagram when a `fingeringId` is pinned (name only otherwise, ADR-0024); `chord_progression` shows Roman numeral + quality with the concrete chord resolved for a **user-selectable key** (default by `mode`), beside a **read-only render of its strumming pattern**. Success criterion and rating reuse the shared execution widgets.

## Alternatives considered

- **Static renderer only** (ADR-0019 mechanism, reused everywhere): smaller and enough to make the content _show_, but loses the tempo-driven practice the user wanted. Rejected in favour of interactive executions.
- **Ephemeral execution-time controls** (BPM-vs-manual toggle + a beats-per-chord input, not persisted): more flexible, still frontend-only. Rejected as unnecessary complexity for V1.
- **Persist advance config in the payload** (`advanceMode` + `beatsPerChord`, as `degree_changes` stores on its drill): consistent and remembered per exercise, but a schema change touching both backend plugin validators and both exercise forms — beyond a frontend rendering fix.

## Consequences

- The chord executions **intentionally diverge** from `degree_changes`' configurable advance; documented here so it is not read as an oversight.
- Because timing is fixed, **no backend / plugin / form changes** are required — the work is frontend-only: two screen renderers, two interactive execution components, a shared read-only strumming-pattern diagram, and wiring into `practice-execution-page` (following the `fretboard_sweep` pattern).
- If per-exercise tempo control is later desired, promote to the "persist in payload" alternative — additive JSONB fields, no data migration.
