# Execution component registered per ExerciseType plugin, resolved dynamically

The rating/notes form (the "hecho" step recording an Execution) appeared immediately alongside
the exercise content for `free`, `strumming`, `scales`, and `repertoire`, but only after
finishing an internal drill for `fretboard_notes`, `fretboard_sweep`, `chord_changes`,
`chord_progression`, `degree_changes`, and `sight_reading` — because only the latter six had a
dedicated execution component at all. The other four rendered inline, hardcoded, directly in
`practice-execution-page.component.ts`, alongside a `finishRequest`-counter/watch pattern used to
ask a child component to wrap up before the parent could render the rating form.

Decided to give every `ExerciseType` a real, self-contained execution component and make it part
of the plugin contract — `ExerciseTypePlugin.executionComponent`, alongside the already-existing
`screenComponent`/`pdfComponent` — resolved dynamically by `practice-execution-page.component.ts`
instead of a hardcoded `@if` chain per type. This also fixes `strumming` and `repertoire` not
being registered in `ExerciseTypeRegistryService` at all, and makes `repertoire` finally display
its own payload (title, artist, status, current/target BPM) during execution, which no component
did before.

## Considered Options

- **Page-loaded data, thin components** (rejected): keep components receiving pre-loaded
  `drill`/`scale` objects as inputs, as `fretboard_sweep`/`degree_changes`/`sight_reading`
  currently do. Rejected in favour of **self-sufficient components** — every execution component
  receives only `payload` (plus optional `bpm`/`keybindings`) and loads any referenced data
  itself via injected services, matching the convention `screenComponent`/`pdfComponent` already
  follow (e.g. `FretboardNotesScreenRendererComponent` loads its own `FretboardDrill`). This
  removes all type-specific data-loading/error-state from the execution page.
- **Shared generic "static content" component** for the types with no interactive drill (`free`,
  `repertoire`, and optionally `strumming`/`scales`) (rejected): every type gets its own
  dedicated component file, even when nearly identical, for consistency with the plugin model —
  no type is a special case that reuses another type's component.
- **`finishRequest` counter, watched by the child** (rejected): each execution component now owns
  its own "finish" trigger (a button inside its own content, labelled appropriately for that
  type — e.g. "Terminar lectura") and emits `completed` when clicked, instead of watching an
  externally-incremented counter. The shell's generic "Hecho" button is reserved solely for the
  final rating/notes submission, which only appears once `completed` has fired. This also means
  the same button label never means two different things depending on exercise type.

## Consequences

- `ExerciseTypePlugin` gains a required `executionComponent: Type<ExerciseExecutionComponent>`
  field; `ExerciseExecutionComponent` is a new interface (`payload`, optional `bpm`/
  `keybindings`, `completed: EventEmitter<boolean | null>`) that every execution component
  implements — including ones that ignore `bpm`/`keybindings`, traded off deliberately so
  `practice-execution-page.component.ts` can bind inputs uniformly via `setInput()` with zero
  per-type branching.
- `practice-execution-page.component.ts` loses its hardcoded `@if (type === 'x')` execution
  chain, its `finishRequest` counter, and all per-type drill/scale preloading — it becomes a
  generic loader plus the rating/notes form and submission, resolving `executionComponent` from
  the registry via `ViewContainerRef.createComponent`.
- `completed`'s `boolean | null` criterion-met payload is _not_ wired into the saved Execution
  as part of this change — that's a distinct, pre-existing bug (the value is already discarded
  today for `fretboard_notes`) tracked separately in issue #298.
