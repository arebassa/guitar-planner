# Finish and pause controls move to the shared execution shell; logic stays per-type

## Status

Accepted. Amends ADR-0042 (not a full reversal — see below).

## Context

Every one of the 10 registered `executionComponent`s (`free`, `strumming`, `scales`,
`repertoire`, `fretboard_notes`, `chord_changes`, `chord_progression`, `degree_changes`,
`fretboard_sweep`, `sight_reading`) hides `ExerciseExecutionShellComponent`'s own "Registrar"
button until it emits `completed` (`showDoneButton = !hasDynamicExecutionComponent() ||
dynamicExecutionCompleted()`, ADR-0042). Per ADR-0042, each component was made responsible for
its own "I'm done" trigger, reasoned as: different types need different labels/semantics, and a
single shared label would "mean two different things depending on exercise type."

In practice this produced five different visual patterns for the same underlying action:

- `free`, `strumming`, `scales`, `fretboard_notes`: a labelled `<p-button>` ("Terminar" /
  "finish") inside their own content, in different positions.
- `chord_changes`, `chord_progression`, `degree_changes`, `fretboard_sweep`: an icon-only
  `pi-stop-circle` button with a tooltip, in a custom `.exec-header` each component builds
  itself — no visible label, no pause.
- `sight_reading`: the same icon-only header pattern, plus its own pause/resume toggle
  (`MetronomeService` already supports pause) — the one type that got this right, and the
  reference point for this ADR.

The user-visible result: the control that ends an exercise appears in a different place, with
different styling, on every screen — and `ExerciseExecutionShellComponent`'s footer, which
already exists specifically to hold this kind of action (it renders "Saltar" there for every
type, uniformly), shows only that single "Saltar" button while a drill runs, which reads as
broken/incomplete rather than intentional.

## Decision

Split "who decides when an exercise is done" (stays per-type, per ADR-0042's actual concern)
from "where the button lives and how it looks" (now shared, contradicting ADR-0042's specific
implementation but not its underlying reasoning):

- `ExerciseExecutionComponent` gains a required `finish(): void` method, replacing each
  component's ad-hoc `onFinish` / `finishEarly` / `finishWithCriteria`. It still does whatever
  type-specific cleanup is needed (stop a timer, stop the metronome) and still calls
  `completed.emit(...)` itself — nothing about _when_ or _how_ a type decides it's done changes.
- Components that support pausing add optional `pause(): void` / `resume(): void` and a
  `paused` signal to the same interface.
- `ExerciseExecutionShellComponent` renders one generic "Terminar" button in its footer next to
  "Saltar" — same label, same position, every type — and one generic pause/resume button when
  the active component implements `pause`/`resume`.
- `practice-execution-page.component.ts` (the sole place that hosts a dynamic execution
  component) wires both buttons to the active `ComponentRef` generically
  (`ref.instance.finish()`, `ref.instance.pause?.()`), with no per-type special-casing.
- All 10 components drop their own finish-button markup entirely; the 4 tempo-driven types
  (`chord_changes`, `chord_progression`, `degree_changes`, `fretboard_sweep`) drop their custom
  `.exec-header` finish button too.
- A new shared `BeatCursorService` (pause-aware, mirroring the existing `MetronomeService`)
  replaces the copy-pasted `setInterval`-based "BPM + N beats per item" cursor duplicated across
  `chord_changes`, `chord_progression`, and (with a non-looping option) `degree_changes`.
  `fretboard_sweep`'s `CountdownTimerService` gets pause/resume added directly, since its
  countdown-seconds model doesn't fit the beats-per-item shape. `sight_reading`'s existing
  `MetronomeService` is unchanged, just exposed through the new `pause`/`resume` interface hooks
  instead of its own button.

ADR-0042's actual objection — "the same button label never means two different things depending
on exercise type" — is preserved: the label is now the same everywhere _because_ the action is
the same everywhere ("finish this exercise now"), not because per-type nuance got flattened.

## Consequences

- Net removal of code: ~10 duplicated finish-button templates and 3 duplicated
  `setInterval`/beat-counting implementations collapse into 2 shared services + 1 shared shell
  footer.
- Every exercise type gets a visually identical "Terminar" control for the first time; the 4
  affected tempo-driven types gain pause, matching `sight_reading`.
- Adding a new `executionComponent` in the future only needs to implement `finish()` (and
  optionally `pause`/`resume`) — no button markup, no header layout decision.
