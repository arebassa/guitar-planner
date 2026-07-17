# ADR-0050 — `spiderwalk` ExerciseType: explicit step sequence rendered and played via AlphaTab

## Status

Accepted

## Context

There's no ExerciseType today for finger-independence/stretching drills (the classic "spider walk": a finger-per-fret pattern walked across strings and up/down the neck). Reaching for the existing `fretboard_notes`/`fretboard_sweep` drill model (a fixed config — fret window, string set, timer — with positions generated randomly at execution time) doesn't fit: a spiderwalk pattern isn't random, it's a specific, intentional sequence of fret/string/finger/technique combinations the student wants to drill, and the design session repeatedly found that trying to capture that sequence through a handful of orthogonal parameters (walk direction, string-traversal mode, finger-pattern presets) either couldn't express real patterns (diagonal walks, alternating strings, mixed technique) or grew as complex as just writing the sequence out directly.

## Decisions

### 1. New ExerciseType key: `spiderwalk`

Registered in `ExerciseTypeRegistry` as `'spiderwalk'`, alongside the other fretboard-based physical drills (`fretboard_notes`, `fretboard_sweep`).

### 2. `SpiderwalkDrill`: an explicit, ordered sequence of Steps — no generation, no auto-transposition

A `SpiderwalkDrill` (library entity, `/library/spiderwalk-drills`) is an ordered list of **Steps** — `{ finger: 1-4, fret: number, string: 1-6, technique: ExecutionTechnique }`. Every Step carries real, absolute values (finger, fret, string, technique) exactly as authored; there is no "window" that automatically walks or transposes across the fretboard. Wanting a pattern to move up 12 frets means authoring 12 frets' worth of Steps. This was a deliberate reversal mid-design: an earlier "author one window position, walk it automatically across a `fretFrom`–`fretTo` range" model was considered and rejected once it became clear the fully-explicit model was simpler to build and reason about, at the cost of more tedious authoring for long patterns (mitigated by the drag-to-reorder, compact step editor, not by the data model).

### 3. Looping reuses the existing shared execution shell — no new "repeat block" concept

A drill's Step sequence loops from the start once it finishes, exactly like `chord_changes`/`chord_progression`/`degree_changes` already do (Empezar → loop → Terminar) via the shared execution shell. An in-editor "repeat this range of steps N times" marker was considered and rejected — a repeated pattern is simply authored as repeated Steps, without a second repetition mechanism to reconcile against the shell's own looping.

### 4. Execution Technique: structural type, required explicitly on every Step — no drill-level default

`ExecutionTechnique` (`hammer_on` | `pull_off` | `alternate_picking` | `free_picking`) is a closed, code-level structural type (TypeScript union + exhaustive handling, per ADR-0014) — not a `CatalogPort` value — because each technique needs its own AlphaTab notation (ties for hammer-on/pull-off, pick-stroke marks for alternate picking), which is domain-branching logic, not a pure label. `hammer_on` and `pull_off` are kept as two separate values rather than one combined `hammer_on_pull_off` (considered and rejected mid-design) — a pattern may specifically want only ascending legato (hammer-on) or only descending legato (pull-off), not an implied mix of both.

Every Step carries its own explicit `technique` value — `SpiderwalkDrill` has no drill-level default and `technique` is never null. A drill-level default with per-Step override was tried first and reversed (see Alternatives considered) once the step editor moved to a compact chip representation: a nullable "inherit" override added a UI/data branch (and its own dedicated select option, its own compact-label case) for a value that in practice was rarely left un-overridden — every step of a real drill tends to specify a deliberate technique anyway.

### 5. AlphaTab builds and plays the pattern programmatically — Exercise BPM drives real tempo

At execution, the drill's Steps are assembled into an AlphaTab `Score` in memory (`Score`/`Track`/`MasterBar`/`Voice`/`Beat`/`Note`, via `AlphaTabApi.renderScore()`) — not parsed from an imported file, unlike `guitar_pro` (ADR-0045). Each Step becomes one fixed-duration quarter-note `Beat`; the Score's tempo is set directly from the Exercise's `bpm` field, and AlphaTab's own playback engine (real audio, native cursor) drives advancement through the pattern. This is a deliberate departure from `guitar_pro`, where `bpm` is only a reference value and playback tempo comes from the imported file (ADR-0045, decision 5) — here there is no imported file, so the Exercise's `bpm` _is_ the only source of tempo, and using it directly avoids inventing a second, redundant tempo field.

A pure-rendering approach (AlphaTab draws the tab, but the app's own BPM-locked visual timer — no audio — drives advancement, as originally assumed early in the design) was considered and rejected once it was confirmed AlphaTab already exposes tempo natively; reusing its playback engine outright avoids building and maintaining a parallel cursor-advance mechanism the library already provides.

### 6. Dual representation: AlphaTab tablature + a synced fretboard diagram

Execution shows both AlphaTab's tablature (technique-aware notation, native cursor) and a toggleable graphical fretboard diagram (`app-fretboard-svg`) highlighting the current Step's fret/string, kept in sync with AlphaTab's cursor. Toggleable at any time during execution, like `sight_reading`'s fretboard toggle — not fixed at the preparation screen like `fretboard_sweep`'s. Considered AlphaTab tablature alone (rejected — some students read a physical fretboard position more easily than tab numbers) and a fretboard diagram alone (rejected — loses AlphaTab's native technique notation, which was the whole point of adopting it).

### 7. Live AlphaTab preview in the drill editor, synced to a compact chip + detail-panel step editor

The `SpiderwalkDrill` create/edit form re-renders the AlphaTab preview as Steps are added or reordered — the same `renderScore()` call used at execution time, just re-invoked on every edit. Steps themselves are edited through a compact chip list (one short label per Step, e.g. `D: 1 Tr: 1 C: 6 Tc: H`) with a single shared detail panel below it that shows the editable fields for whichever Step is currently selected — only one Step's fields are ever open for editing at a time, rather than every Step's inputs being expanded simultaneously. Selecting a chip also highlights the corresponding beat in the AlphaTab preview via `AlphaTabApi.highlightPlaybackRange()` (a selection-marker API distinct from setting an actual playback range), giving a direct visual link between the chip being edited and its position in the rendered tab, without needing to build a parallel cursor mechanism.

### 8. Success evaluation: manual, same as other physical drills

No auto-detection of correct playing — AlphaTab's audio is the app's own reference playback, not a capture of what the student actually plays. Success criterion evaluated manually at session end, same as `fretboard_sweep`/`degree_changes`.

## Alternatives considered

**Auto-transposing "window" model** (author one fret-window position, walk it automatically across a configured range): rejected — see Decision 2.

**Orthogonal axes (walk direction / string-traversal mode / finger-selection) as independent structural types**: rejected — couldn't cleanly express arbitrary patterns (diagonal walks, alternating strings, mixed technique) without becoming as expressive — and as complex — as authoring Steps directly.

**Closed list of named finger-pattern presets** (e.g. "Ascending 1-2-3-4", "Descending 4-3-2-1"): rejected — same reasoning, an explicit step sequence covers unlimited combinations without needing to keep growing a preset list.

**In-editor repeat-block loop marker**: rejected — see Decision 3.

**Drill-level default Execution Technique with per-Step nullable override**: tried first, then reversed — see Decision 4. Every Step now specifies its technique explicitly.

**`ExecutionTechnique` as a `CatalogPort` value**: rejected — see Decision 4.

**AlphaTab as pure static renderer, app's own BPM-locked visual cursor drives advancement**: rejected — see Decision 5.
