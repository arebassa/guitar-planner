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

## End conditions

`endCondition` (`time`, `count`, `first`, `free`) and `onTimeUp` (`continue`, `stop`) are overrides with no library value; `fretboard_notes` only, for now.

- Absent: as before. `noteCount` ends the exercise, the prescribed time does not.
- `time`, `free`: the question limit is ignored. `count`, `first`: a limit is required.
- `onTimeUp` applies to `time` and `first`, `stop` by default. Stating it next to `count` or `free` is refused; an inherited one is dropped.
- Without a prescribed duration (Quick Practice without limit) time never runs out.
- With `continue` the countdown stays at 00:00 and active time keeps being recorded.
- A Variation cannot return to "absent"; it states a condition of its own.

## Drill types that used to read the library live

`fretboard_sweep` and `triad_shapes` take overrides too. Their Practices keep the drill id and add `snapshotPayload.config` (name and resolved settings); execution runs from it. Practices generated earlier have no `config` and keep reading the library. This replaces the live resolution described in ADR-0070 for these types.

## Types without a library drill, and the rest of the drills

| Type                              | Overridable                                         | Stated on                                     | Frozen in the Practice                                  |
| --------------------------------- | --------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------- |
| `chord_changes`                   | `beatsPerChord` (4), `sequenceLength` (random mode) | exercise, variation                           | yes                                                     |
| `chord_progression`               | `beatsPerChord` (4)                                 | exercise, variation                           | settings only; the strumming pattern is still read live |
| `degree_changes`, `triad_changes` | `advanceMode`, `beatsPerChord`, `sequenceLength`    | exercise, variation                           | whole drill                                             |
| `spiderwalk`                      | nothing                                             |                                               | whole drill                                             |
| `caged`                           | `advanceMode`, `beatsPerShape`                      | variation (the exercise states them directly) | yes                                                     |
| `sight_reading`                   | `barCount`                                          | variation (the exercise states it directly)   | yes                                                     |

The `chord_changes` variation fields for beats per chord and sequence length were stored outside `overrides` and had no effect. They are now saved as `overrides`; stored variations keep having no effect until saved again.

## Consequences

- A library edit still reaches the fields nobody overrides, in practices generated afterwards.
- An override that was valid when saved can clash after a library edit; generating the Practice then fails with 422.
