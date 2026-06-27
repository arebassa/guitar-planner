# Guitar Planner

An intelligent guitar practice planning and tracking assistant. It helps the guitarist structure sessions through templates and blocks, generates specific practices from those templates using history and spaced repetition, guides execution, and records results for progress analysis.

## Language

**Exercise**:
The main unit practiced within a session. Has a mandatory ExerciseType that determines its specific schema, UI, and optional content generator. All types share the same base fields: name, difficulty, url, bpm, manual priority, favorite, success criterion, temporary block, archived state, url, and file attachments. Type-specific data lives in a versioned JSONB `payload` field. May belong to one or several Categories. May have zero or more Variations. See ADR-0017, ADR-0018.
_Avoid_: Task, activity, item.

**Variation**:
A specific configuration of an Exercise that allows practicing it with particular parameters without creating separate exercises. Each ExerciseType defines which of its fields are base (identity) and which are variable as Variations. Type-specific Variation parameters live in a versioned JSONB `payload` field whose schema is defined by the ExerciseType plugin. A Variation is never independently executable — what is executed is an Exercise, optionally associated with a Variation. States: proposed, accepted, rejected. Only accepted Variations may appear in generated Practices. Variations created manually by the user start in `accepted` state. `proposed` state is exclusive to Variations generated automatically by the Suggested Progression algorithm — they require explicit user acceptance before being used in generation. See ADR-0017.
_Avoid_: Version, instance, config.

**Repertoire**:
An ExerciseType representing songs, pieces, or musical studies. Type-specific payload: `title`, `artist` (composer), `section`, `status` (RepertoireStatus), `currentBpm`, `targetBpm`. Previously modelled as a special domain subtype; unified into the ExerciseType system to simplify the domain model. See ADR-0019.
_Avoid_: Song, piece (use as examples, not as the term).

**RepertoireStatus**:
A catalog value classifying the current work stage of a Repertoire exercise. Initial values: `reading`, `memorization`, `cleaning`, `tempo`, `interpretation`, `maintenance`. Extensible via `CatalogPort` — new statuses can be added as database records without code changes. See ADR-0014.
_Avoid_: Work state, phase.

**Category**:
A hierarchical classification used to organize Exercises and, optionally, Tips. Categories can be of type `exercise`, `tip`, or `shared`. Hierarchy is used for Block-based selection and statistics. Cannot contain cycles.
_Avoid_: Tag, label, group.

**Practice Template**:
A reusable structure that defines the objectives, total duration, Blocks, and rest settings of a session. The mold from which specific Practices are generated. Editing a Template does not affect already-generated Practices.
_Avoid_: Session template, routine (reserved for non-technical conversations only).

**Block**:
A section within a Practice Template, associated with exactly one Category, that defines a duration percentage and a minimum/maximum number of Exercises. The sum of all Block percentages within a Template must equal exactly 100%. Has an `inheritSubcategories` flag (default `true`): when active, Exercises belonging to any descendant Category are also candidates for selection; when false, only Exercises directly assigned to the Block's Category are eligible.
_Avoid_: Section, segment.

**Practice**:
A specific session generated from a Practice Template. Contains Planned Exercises and is executed by the user. States: pending, in*progress, paused, completed, partially_completed. Not to be confused with Practice Template. Only one Practice can be active (in_progress or paused) at a time — the UI blocks starting a new one while another is active.
\_Avoid*: Session (use Practice consistently in domain language).

**Planned Exercise** (`PracticaEjercicioPlanificado`):
An entry within a Practice representing what was planned for that slot. Carries a Functional Snapshot. States: pending, performed, skipped, not*performed. Skipped or not-performed Planned Exercises carry no rating and do not count as failure. Each Planned Exercise carries an `inclusionReason` catalog value explaining why the Selection Algorithm chose it. Initial values: `low_recent_practice`, `low_performance`, `unmet_criterion`, `appropriate_difficulty`, `maintenance`, `variety`, `high_manual_priority`. Extensible via `CatalogPort` — new reasons can be added as database records when the algorithm evolves. Displayed via NGX Translate. See ADR-0014.
\_Avoid*: Planned item, exercise slot.

**Execution** (`Ejecucion`):
The record of what actually happened when a Planned Exercise was performed. Rating is mandatory (1–5). Linked to exactly one Planned Exercise in state `performed`.
_Avoid_: Result, record, log.

**Functional Snapshot**:
A copy of the relevant data of a Planned Exercise captured at the moment a Practice is generated. Captures both base Exercise fields and the full type-specific payload — including any content generated at that moment for Exercises with `generationMode: random` (e.g. a generated strumming pattern). Ensures that a pending or historical Practice remains stable even if the original Exercise, Variation, Category, or Success Criterion is later edited.
_Avoid_: Cache, copy, clone.

**Practice Time Event**:
A time record within a Practice, representing either a manual pause or a planned rest. Used to distinguish effective practice duration, planned rest time, and manual pause time.
_Avoid_: Pause record, timer event.

**Success Criterion**:
A condition defined on an Exercise or Variation that the user validates manually to consider an Execution satisfactory. If a Variation defines its own criterion, it overrides the Exercise criterion for that Execution.
_Avoid_: Goal, target, pass condition.

**Difficulty**:
A numeric value 1–5 representing the technical and cognitive demand level of an Exercise or Variation — how hard it is to play correctly. Mandatory on Exercise. A Variation without its own Difficulty inherits from the Exercise.
Scale: 1 = very easy / beginner, 2 = easy, 3 = intermediate, 4 = difficult, 5 = very difficult / advanced.
_Avoid_: Level, rating (reserved for user performance rating).

**Physical Intensity**:
An optional numeric attribute on Exercise (integer 0–5) representing the muscular and tendon load the exercise places on the hands, regardless of technical difficulty. 0 = no physical load (ear training, music theory, sight-reading); 5 = maximum load (sustained barres, fast stretches, intensive technique). A slow barre chord can score high here while being technically easy; a fast melodic run may be technically demanding but score lower. Defaults to 3 when not set. Exercises with value 0 are excluded from the session intensity budget entirely. Used by the Selection Algorithm to cap cumulative intensity per session and to order exercises within a generated Practice: higher values appear earlier (fresh hands), lower values later (cooldown). Also feeds into Session Load for cross-session fatigue tracking. Not overridable at Variation level. See ADR-0030.
_Avoid_: Effort, strain, load.

**Warmup Exercise**:
An Exercise flagged with `isWarmup: true`, indicating it is suitable as session opening material (chromatic exercises, slow arpeggios, low-BPM scales, hand stretches). When a Practice is generated, any selected exercises marked as warmup are placed at the beginning of the exercise list, before the main intensity-ordered content. `isWarmup` is an ordering signal only — the Block system still controls which exercises get selected. A warmup exercise can serve as main content in sessions where no warmup position exists. Not exclusive to any ExerciseType. See ADR-0031.
_Avoid_: Stretching, preparation exercise.

**Session Load**:
A calculated metric representing the aggregate physical intensity of Executions over the last N days (default: 7, configurable in `ScoringConfig`). Derived on demand from Execution history — never stored. When Session Load is high (many recent high-intensity exercises), the Selection Algorithm increases the penalty for selecting further high-intensity exercises in the next generated Practice, favouring recovery. Displayed on the dashboard as a simple indicator (low / moderate / high) to make the user aware of accumulated effort. See ADR-0032.
_Avoid_: Fatigue score, load tracker, stamina.

**BPM**:
Reference tempo in beats per minute. Defined as a general target on the Exercise, overridable on the Variation, and recorded as actual BPM used on the Execution. The app records and suggests BPM progressions but does not include a metronome or automatic tempo validation.
_Avoid_: Tempo (use as informal synonym only).

**Rating**:
A 1–5 scale score recorded by the user on each Execution (mandatory) and optionally on the Practice overall. Labels: 1 = not controlled, 2 = difficult / many errors, 3 = acceptable, 4 = good, 5 = mastered. Execution Ratings carry greater functional weight for recommendations than the general Practice Rating.
_Avoid_: Score, grade.

**Mastery Level**:
A calculated metric per Exercise (with breakdown by Variation when sufficient history exists), derived from history, Rating, Success Criterion fulfillment, and BPM progress. Not stored as master data; recalculated on demand. Implemented behind a `MasteryCalculatorPort` so the formula is swappable without touching use cases. An Exercise is considered mastered when its score ≥ 0.8 (configurable). Not shown until a minimum number of executions exist. See ADR-0009.
_Avoid_: Skill level, proficiency.

**Suggested Progression**:
A proposal generated by the app to increase BPM, raise Difficulty, or suggest a new Variation, based on mastery signals in the history. Default trigger: 3 consecutive Executions with criterion met and Rating ≥ 4 (overridable per Exercise via `ProgressionRule`). Always requires explicit user action: accept, reject, or postpone. The BPM increment used in BPM-type suggestions is configurable per Exercise (`bpmProgressionStep` field); if not set on the Exercise, the global default is used (stored in `UserSettings`).
_Avoid_: Auto-progression, recommendation (use for Tips).

**Practice Stack**:
The collection of generated pending Practices without an assigned date. The user chooses which Practice to execute and when. When a Practice is regenerated, a new Practice is created in parallel in the stack (linked to the original via `regeneratedFromId`) — the original is not replaced or discarded automatically. The user retains full control over which practices to keep or discard.
_Avoid_: Queue, backlog.

**Practice Calendar**:
The planning view (`/calendar`) accessible under the "Planificar" navigation section. Shows Scheduled Practices on their assigned dates (monthly or weekly view, switchable) and allows bulk generation for date ranges, per-day management, and access to unscheduled Practices (Practice Stack) via a second tab. Completed practices appear on their dates with a visual distinction.
_Avoid_: Schedule, planner, agenda.

**Scheduled Practice**:
A Practice with an assigned `scheduledDate` (a calendar date, no time component) and an optional `label` (free text, e.g. "Mañana", "Tarde"). The label field offers autocomplete from previously used values and presents existing labels as selectable chips in the UI to encourage reuse and avoid inconsistencies. Appears on the Practice Calendar on its date. A date may have more than one Scheduled Practice. A Practice without a `scheduledDate` belongs to the Practice Stack.
_Avoid_: Appointment, booking.

**Optimal Practice**:
A Practice generated from the user's default Practice Template, combining history, spaced repetition, Rating, Success Criteria, Difficulty, variability, and Maintenance. Before generation the user may adjust the duration; the system recalculates block durations proportionally while preserving the Template structure.
_Avoid_: Smart practice, recommended practice.

**Maintenance Material**:
An Exercise or Repertoire item already mastered that should reappear occasionally to prevent skill loss. Can be manually marked by the user or auto-detected by the app based on good history, fulfilled criteria, and high Ratings. Configurable frequency: low, medium, high.
_Avoid_: Review material.

**Manual Priority**:
A user-assigned preference (low, normal, high) that influences Exercise selection probability in generation. Does not fully override history, Difficulty, Rating, Success Criteria, or spaced repetition.
_Avoid_: Weight, boost.

**Temporary Block**:
A user-defined restriction preventing an Exercise from being suggested in new automatic generations for a specified number of days. Does not affect already-generated pending Practices.
_Avoid_: Cooldown, exclusion.

**Favorite**:
A marker for quick access to an Exercise. Does not imply higher priority in practice generation.
_Avoid_: Starred, bookmarked.

**Archiving**:
A soft-delete state applied to Exercises, Variations, Categories, or Practice Templates. Archived entities do not appear by default in new Practices but are preserved for history and statistics. Can be reactivated. An Exercise or Variation cannot be archived if a pending Practice contains it.
_Avoid_: Deletion, hiding.

**Onboarding**:
The initial setup process that collects the user's general level, musical styles of interest, main goals, usual practice time, and desired weekly practice frequency. Used to propose Initial Content.
_Avoid_: Setup wizard, configuration.

**Initial Content**:
Predefined Categories, Exercises, Variations, Practice Templates, and Tips provided by the app according to the user's level (beginner, intermediate, advanced). Once accepted or created in the app, these elements are treated as normal user data.
_Avoid_: Default content, seed data (internal/technical term only).

**Tip**:
A piece of advice associated with a Category, shown on the dashboard or at the start of a Practice. Selection is handled by a `TipSelectorPort` — swappable formula, initial implementation uses `weight = 1 / (times_shown + 1)` to prioritise least-viewed tips. See ADR-0013.
_Avoid_: Hint, advice (use as informal synonym only).

**Weekly Goal**:
The user's target number of Practices per week. Completed Practices count as 1. Partially completed Practices count proportionally: exercises performed / exercises planned.
_Avoid_: Weekly target.

**Weak Point**:
An Exercise is a Weak Point when, across its last N executions (N being a configurable parameter in `ScoringConfig`), either its average Rating is ≤ 2 ("not controlled" or "difficult / many errors") or the percentage of Success Criteria met is below 50%. Weak Points receive higher priority in the Selection Algorithm and appear as a dedicated section in Statistics. N defaults to 5.
_Avoid_: Problem area, struggling exercise.

**Selection Algorithm**:
The mechanism that selects Exercises per Block when generating a Practice. Implemented as an output port (`ExerciseScoringPort`) so the formula can be swapped or extended without touching use cases. The initial formula scores each Exercise using weighted factors: criterion fulfillment (30), spaced repetition (25), rating (20), frequency (15), difficulty fit (10), multiplied by a Manual Priority multiplier and a variety gate. All numeric parameters live in a typed `ScoringConfig` object — no magic numbers in the code. See ADR-0006.
_Avoid_: Recommendation engine, AI.

**ScaleType**:
A user-manageable library entity defining a named musical scale type and its interval formula. Fields: `name` (required, e.g. "Frigia española", "Árabe"), `intervals` (array of semitone offsets 0–11 relative to the root; 0 always present as the root). The interval formula enables the app to compute interval labels (1, b2, 3…) at render time for the `interval` display mode. Managed at `/library/scale-types` with full CRUD. Pre-seeded with common types (Mayor, Menor natural, Menor armónica, Menor melódica, Pentatónica mayor, Pentatónica menor, Blues, Dórico, Frigio, Frigia española, Lidio, Mixolidio, Locrio, Cromática, Tonos enteros, Árabe, Menor húngara). Any type — including pre-seeded ones — can be edited. Cannot be deleted if referenced by one or more Scales. See ADR-0034.
_Avoid_: Mode type, scale formula, scale category.

**Scale**:
A library entity representing a musical scale defined by a root note and a `ScaleType`. Fields: `root` (one of the 12 chromatic sharps: C, C#, D, D#, E, F, F#, G, G#, A, A#, B) and `scaleTypeId` (FK to ScaleType). The display name is derived automatically as "{root} {ScaleType.name}" (e.g. "C# Frigia española"). A Scale has zero or more `ScaleFingering` entries defining how to play it on the fretboard. Managed at `/library/scales` with full CRUD. Referenced from `scales` Exercises by ID. No inline creation from the Exercise form. Hard delete (cascades to ScaleFingerings). See ADR-0034.
_Avoid_: Mode (use as informal synonym only), tonality.

**ScaleFingering**:
A specific fretboard position pattern for a Scale, showing which string/fret combinations to play. Fields: `label` (e.g. "Posición 1", "Forma CAGED G"), `order` (display sequence), `startFret` (lowest fret shown in the diagram), `fretSpan` (number of frets shown, default 5), and `positions[]` — each position: `{ string: 1–6, fret: number, isRoot: boolean, finger?: 1|2|3|4 }`. Unlike `ChordFingering`, multiple positions per string are allowed (a scale visits several frets on the same string). Rendered as an SVG diagram. Finger numbers are optional — stored when provided, used when display mode is set to "Dedo". See ADR-0034.
_Avoid_: Scale position, scale pattern, box pattern.

**ExerciseType**:
A classification of an Exercise that determines its specific schema (payload fields), form UI, execution view, content renderer, and optional content generator. V1 types: `free`, `strumming`, `scales`, `chord_progression`, `chord_changes`, `repertoire`, `fretboard_notes`. Each type is an independent plugin registered in the ExerciseTypeRegistry. Adding a new type requires no changes to existing types or use cases. See ADR-0017.
_Avoid_: Exercise category, exercise kind.

**Scales** (`scales`):
An ExerciseType for practicing a specific scale on the guitar fretboard. References a `Scale` library entity — payload: `{ version: 1, scaleId: string, scaleFingerId: string | null, displayMode: 'empty' | 'note' | 'interval' | 'finger', direction: 'ascending' | 'descending' | 'both' }`. During execution, shows the Scale name/root/type, the specified `ScaleFingering` (or all fingerings in order if `scaleFingerId` is null), and a display mode toggle. `displayMode` is stored per Exercise as the default, but the user can switch it during execution without persisting the change. Notes and intervals in the diagram are computed from standard EADGBE tuning + scale formula; finger numbers are shown only if stored on the ScaleFingering. The Exercise form uses a picker with a link to `/library/scales` — no inline Scale creation. See ADR-0034.
_Avoid_: Scale practice, scale exercise.

**Fretboard Notes** (`fretboard_notes`):
An ExerciseType for practicing note identification on the guitar fretboard. Presents a visual fretboard over a configurable window of frets (`fretFrom`–`fretTo`, 0–22 max) and a configurable set of active strings (1–6). At each round, places a dot at a random position on the fretboard; the user identifies the note by tapping one of the displayed answer options. Configurable per exercise: allowed note pool (any subset of the 12 chromatic notes, stored as sharps), timer mode (countdown per note / metronome / free), answer presentation mode (pool only / all 12 chromatic / multiple-choice with N options), wrong-answer behavior (auto-advance / manual advance / block until correct), and note count per session (fixed number or infinite until the user stops). Enharmonic notes are stored canonically as sharps and displayed with both names (e.g. "F# / Gb"); both names are accepted as correct answers. Standard EADGBE tuning assumed (V1). Positions are randomised at execution time — there is no fixed-content mode. Tracks correct answers, wrong answers, and longest consecutive streak during execution; auto-evaluates the success criterion at session end without manual user confirmation. Ends with a results summary (total correct, total wrong, % accuracy, longest streak, criterion met/not met). See ADR-0033.
_Avoid_: Note quiz, fretboard quiz, note trainer.

**ExerciseTypeRegistry**:
The infrastructure-layer registry where all ExerciseType plugins register themselves at application startup. Provides a lookup by type identifier, returning the plugin's schema, form component, execution component, renderer, and optional generator. Lives in `infrastructure/` — never referenced from domain or application layers directly.
_Avoid_: Type manager, exercise factory.

**ExerciseRenderer**:
An output port (`ExerciseRendererPort`) that takes an Exercise's type-specific payload and renders it for a given target: `screen` (Angular component) or `pdf` (printable document). Each ExerciseType plugin provides its own renderer implementations. Enables the same content to be displayed during practice and printed without duplicating logic. See ADR-0018.
_Avoid_: Printer, view, formatter.

**generationMode**:
A field on Exercise types that support content generation (Strumming, Chord Changes, Chord Progression). Values: `fixed` (content is defined and stored by the user) or `random` (content is generated at Practice generation time using stored `randomConstraints`, then captured in the Functional Snapshot). Types that do not support generation (Scales, Repertoire, Free) always behave as `fixed`.
_Avoid_: Mode, generation type.

**Chord**:
A named chord entity in the Chord Library (e.g., Am, G7, Cmaj7, G/B). Has a unique ID, a display name, and zero or more ChordFingerings. Can be system-provided (Initial Content) or user-created. Referenced by Chord Changes and any other ExerciseType that works with specific chord names. The payload of those types stores chord IDs, not raw strings, to enable future fingering selection without migration. See ADR-0021.
_Avoid_: Note, scale degree (a Chord is a specific named voicing, not an abstract degree).

**ChordFingering**:
A specific way to finger a Chord on the guitar fretboard. Multiple ChordFingerings can exist for the same Chord. Stored as structured data (`fingeringData JSONB`: string states open/muted/fret, optional barre, `startFret`) with a required `label` (e.g. "Posición abierta", "Cejilla 5ª posición"). Rendered as an SVG diagram via `svguitar` — no image file is stored. Created via an interactive fret grid editor: click to press/mute/open each string, double-click a row to activate barre. Common fingerings are pre-populated from `@tombatossals/chords-db` as Initial Content. When an exercise references a Chord, the user may optionally select a ChordFingering; if none is selected, the chord is practiced with any fingering the user chooses. See ADR-0024.
_Avoid_: Chord voicing (use as informal synonym only), chord diagram (the diagram is a rendering of a ChordFingering, not the entity itself).

**Book**:
A library entity representing a physical or digital method book, score collection, or tutorial. Fields: `title` (required), `author`, `publisher`, `year`, `edition`, `isbn`, `url`, `notes`, `coverImage` (single cover photo stored on disk). Managed independently at `/library/books` with full CRUD. Can be referenced from one or more Exercises via a BookReference. Not specific to any ExerciseType.
_Avoid_: Method, manual, resource.

**BookReference**:
The link between an Exercise and a Book, capturing the specific location within the book where the exercise is described or sourced. Fields: `pages` (free text, e.g. "45–52", "Anexo B") and `notes` (optional context about this specific reference). An Exercise may have zero or more BookReferences. Managed from the Exercise form (collapsible section, collapsed by default). Shown as informative text during practice execution. Deleted in cascade when the referenced Book is deleted.
_Avoid_: Citation, source.

**ChordLibrary**:
The global catalog of all Chords and their ChordFingerings available in the application. Initialized with common chords and fingerings as Initial Content (seeded from `@tombatossals/chords-db`). Users can add new Chords and new ChordFingerings. Accessible at `/library/chords` and as an inline picker in any form that references Chords. Shared across all ExerciseTypes — not specific to Chord Changes. See ADR-0021, ADR-0023.
_Avoid_: Chord catalog, chord database.
