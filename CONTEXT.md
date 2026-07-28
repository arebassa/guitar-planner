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
An ExerciseType representing songs, pieces, or musical studies practiced without an imported digital score/tab file (paper sheet music, by ear, etc.). Type-specific payload: `title`, `artist` (composer), `section`, `status` (RepertoireStatus), `currentBpm`, `targetBpm`. Previously modelled as a special domain subtype; unified into the ExerciseType system to simplify the domain model. Sibling of Guitar Pro, which covers the same "real piece" use case when a Guitar Pro file exists. See ADR-0019.
_Avoid_: Song, piece (use as examples, not as the term).

**RepertoireStatus**:
A catalog value (catalog key `repertoire_status`) classifying the current work stage of a real piece — used by both Repertoire and Guitar Pro exercises, not exclusive to Repertoire despite the catalog key name. Stored in the shared `pieceStatusKey` column on Exercise (not inside either type's payload), so any "real piece" ExerciseType can reuse the same progress tracking without duplicating the column or its validation. Initial values: `reading`, `memorization`, `cleaning`, `tempo`, `interpretation`, `maintenance`. Extensible via `CatalogPort` — new statuses can be added as database records without code changes. See ADR-0014.
_Avoid_: Work state, phase.

**Guitar Pro** (`guitar_pro`):
An ExerciseType representing a real song/piece for which a Guitar Pro file (any version: gp3/gp4/gp5/gpx/gp) has been imported. Sibling of Repertoire — Repertoire covers pieces practiced without a digital file; Guitar Pro covers the same domain concept when a parseable file exists. The file is mandatory and central to the exercise (not an optional attachment): stored via a dedicated payload field (reusing the generic `FileStoragePort`/`DiskFileStorageAdapter`, but outside the free-floating `exercise_attachments` system, which was designed for optional per-exercise files, not a type's one mandatory file). Payload also stores `artist` and shares the `pieceStatusKey`/`RepertoireStatus` progress tracking with Repertoire. When the file contains multiple guitar tracks, the user picks one at creation/edit time (form-level decision, not re-chosen per execution); non-guitar tracks (bass, drums, vocals) are excluded from the picker since fret/string positions don't apply to them. All rendering and playback of the file (tab/notation display, audio, cursor, playback speed) is delegated to AlphaTab — the same "adopt a mature specialized library" precedent as VexFlow for Sight Reading (ADR-0036). The base `bpm` field remains a reference/target value only; it does not drive playback — AlphaTab follows the tempo (and tempo changes) embedded in the file itself, with its own independent playback-speed control.
_Avoid_: Tab exercise, GP exercise, imported score (use "Guitar Pro" as the canonical term, matching the ExerciseType key).

**Fretboard Heatmap** (within Guitar Pro):
An on-demand, execution-only visual overlay of the full fretboard showing how frequently each (string, fret) position is used across the imported piece, so the player can see at a glance which scale shapes/zones the piece uses. Derived by walking every `Note` in every `Beat`/`Bar`/`Voice` of the selected track in AlphaTab's parsed `Score` model (each `Note` exposes `string` and `fret` directly) and counting occurrences per position — computed client-side on load, not stored. Rendered via the existing shared `app-fretboard-svg` component (one `FretboardMarker` per used position). Hidden by default each execution; toggled on/off by the user via a button — purely an ephemeral session choice, never configured on the exercise itself (no default-visibility setting in the form/payload). Distinct from the fretboard view already shown live, note-by-note, during other exercise types' execution (e.g. Fretboard Notes, Fretboard Sweep) — this is a static, whole-piece overview, not a per-note real-time display.
_Avoid_: Note map, fretboard overlay, usage map.

**Heatmap Color Scheme** (within Guitar Pro):
A persisted preference (`heatmapColorScheme`, part of `GuitarProDisplayPreferences`, see ADR-0046/ADR-0047) selecting how Fretboard Heatmap intensity is rendered: `singleAccent` (opacity of `--primary-color` only — the original ADR-0045 behavior, and the default), `cyanRed` (continuous 2-stop gradient), `cyanAmberRed` (continuous 3-stop gradient reusing `--warning-color`/`--danger-color`), or `categorical` (5 fixed, non-interpolated colors by quintile — no smooth blending). Configurability exists because no single scheme reads best for every piece/user; the default reproduces the original single-accent look so no existing user is surprised.
_Avoid_: Heatmap palette, color mode.

**Heatmap Label Mode** (within Guitar Pro):
A persisted preference (`heatmapLabelMode`, part of `GuitarProDisplayPreferences`, see ADR-0047) selecting what text is shown inside each Fretboard Heatmap marker, independent of its color: `none` (default — color only, today's behavior), `count` (raw usage count), `note` (chromatic note name at that position, sharps only, standard EADGBE tuning), or `interval` (scale-degree label relative to a tonic — `1`, `b3`, `5`, etc.). Interval labels need a tonic, sourced via `heatmapRootSource`: `auto` (default — derived from the first bar's `keySignature`/`keySignatureType` embedded in the Guitar Pro file, via circle-of-fifths math; only as reliable as that file's own metadata, which some tabs leave at the default) or `manual` (`heatmapManualRoot`, one of the 12 chromatic roots, picked by the user). Reuses the same note/interval computation already established in `ScaleFingeringDiagramComponent`'s `displayMode`, duplicated locally rather than extracted into a shared utility (matching this codebase's existing precedent — the same small computation is already independently duplicated in 4 other fretboard-related components).
_Avoid_: Note mode, marker label.

**Guitar Pro Display Preferences** (within Guitar Pro):
User-level, persisted preferences controlling how AlphaTab renders a `guitar_pro` exercise during execution: a size preset (panel height + AlphaTab `stretchForce`, layout always `Page`), a zoom level (AlphaTab `display.scale`), whether chord diagrams are shown (AlphaTab `NotationElement.ChordDiagrams`), the Heatmap Color Scheme, and the Heatmap Label Mode (+ its tonic source). Stored on the shared `UserSettings` entity (`guitarProDisplay`), the same place `ExecutionKeybindings` already lives — unlike keybindings, which are only editable from the Ajustes page, these are changed via chips inside a collapsible settings panel during execution itself, saving immediately so the choice becomes the default for every future `guitar_pro` execution. Defaults are chosen to be indistinguishable from pre-feature behavior (Cómodo size, 100% zoom, chords visible, single-accent heatmap, no marker labels) so no existing user sees a change until they deliberately open the panel. See ADR-0046.
_Avoid_: View settings, render options (use "Display Preferences" as the canonical term).

**Category**:
A hierarchical classification used to organize Exercises and, optionally, Tips. Categories can be of type `exercise`, `tip`, or `shared`. Hierarchy is used for Block-based selection and statistics. Cannot contain cycles.
_Avoid_: Tag, label, group.

**Practice Template**:
A reusable structure that defines the objectives, total duration, Blocks, and rest settings of a session. The mold from which specific Practices are generated. Editing a Template does not affect already-generated Practices.
_Avoid_: Session template, routine (reserved for non-technical conversations only).

**Pre-Start Countdown**:
A Practice Template-level setting (`preStartCountdownSeconds`, 0–10, default 0 = disabled) controlling how many seconds a full-screen countdown ring overlay shows after the student confirms readiness (see Exercise Start) and before the exercise's own execution and its duration countdown actually begin. Skippable by tapping the overlay. Applies uniformly to every exercise in Practices generated from that Template — not configurable per Block, unlike duration/min/max exercises. Distinct from Rest, which has its own always-on countdown between exercises and is never gated behind student confirmation.
_Avoid_: Get-ready screen, warm-up timer, preparation countdown.

**Block**:
A section within a Practice Template that defines a duration and a selection mode. Each Block has a **`durationMode`**: `percent` (duration as a fraction of total Practice duration) or `fixed` (exact seconds, shown as MM:SS). The invariant is that all Blocks together must account for 100% of the total Practice duration — fixed Blocks are converted to their % equivalent for the check. If all Blocks are `fixed`, their seconds must sum exactly to `totalDurationSeconds`. Two selection modes exist: **`category`** mode (the default) associates the Block with exactly one Category — the Selection Algorithm picks exercises from that Category (and optionally its descendants via the `inheritSubcategories` flag, default `true`); **`pinned`** mode associates the Block with exactly one Exercise, which is always guaranteed to appear in the generated Practice, bypassing the Selection Algorithm. A pinned Block always produces exactly one Planned Exercise; its `snapshotCategoryName` is derived from the Exercise's own Categories (first one, or empty if none). If the pinned Exercise is archived or has an active Temporary Block at generation time, a BlockWarning is emitted and the block is skipped — generation continues. See ADR-0035, ADR-0040.
_Avoid_: Section, segment.

**Practice**:
A specific session generated from a Practice Template. Contains Planned Exercises and is executed by the user. States: pending, in*progress, paused, completed, partially_completed. Not to be confused with Practice Template. Only one Practice can be active (in_progress or paused) at a time — the UI blocks starting a new one while another is active.
"Sesión" is the established Spanish user-facing translation of Practice (nav item, page title `session.title`, i18n namespace `session.*`) — use it freely in UI copy and when talking about that surface. In code and domain language (English identifiers, CONTEXT.md, ADRs), keep using Practice — "Sesión"/"Session" is a UI-copy synonym, not a competing domain concept.
Carries `snapshotTemplateName`— the generating Practice Template's name captured at generation time (same Functional Snapshot rationale as Planned Exercise's own snapshot fields: stays stable even if the Template is later renamed). Shown on Practice cards (today's list on`/practices`, the Dashboard's pending list, the active-practice banner) as the primary identifying text; deliberately not shown on the Practice Calendar, which already reveals practice detail on hover and stays intentionally compact. See ADR-0057.
_Avoid_: Session as an English domain term (use Practice in code/domain language).

**Planned Exercise** (`PracticaEjercicioPlanificado`):
An entry within a Practice representing what was planned for that slot. Carries a Functional Snapshot. States: pending, performed, skipped, not*performed. Skipped or not-performed Planned Exercises carry no rating and do not count as failure. Each Planned Exercise carries an `inclusionReason` catalog value explaining why the Selection Algorithm chose it. Initial values: `low_recent_practice`, `low_performance`, `unmet_criterion`, `appropriate_difficulty`, `maintenance`, `variety`, `high_manual_priority`. Extensible via `CatalogPort` — new reasons can be added as database records when the algorithm evolves. Displayed via NGX Translate. See ADR-0014.
\_Avoid*: Planned item, exercise slot.

**Execution** (`Ejecucion`):
The record of what actually happened when a Planned Exercise was performed. Rating is mandatory (1–5). Linked to exactly one Planned Exercise in state `performed`.
_Avoid_: Result, record, log.

**Exercise Start** (`Empezar`):
The moment execution unifies across every ExerciseType: instead of an exercise's own internal logic (timers, quizzes, playback) beginning the instant it becomes the current exercise, the student must explicitly confirm readiness via a shared "Empezar" button in the execution shell. Only once pressed does the exercise's execution duration countdown begin ticking — and, if the Practice Template configures a Pre-Start Countdown, the full-screen countdown ring shows first, with the exercise's own logic starting only when it reaches zero. Exercise types that need their own configuration before starting (e.g. picking a key, a note range) still show that content before "Empezar" is pressed — only the actual timer/logic-starting moment is unified, not any type-specific setup UI. Saltar remains available before starting; Pausar and Terminar do not apply until after. Maximized Execution Mode is available before Empezar too, for any type with maximizable content. See ADR-0049.
_Avoid_: Preparation screen (claimed by Sight Reading's own, narrower `showPreparationScreen` config — a per-Exercise setting for its note-range picker, not this shell-level mechanism), Ready screen.

**Maximized Execution Mode** (`modo maximizado`):
An in-page layout toggle on the execution screen that hides everything not strictly needed to perform the current exercise — the top session bar (overall progress, elapsed timer, pause/resume, end-practice), the exercise shell's own header (title, variation, type, difficulty, bpm, category) and instructions, and the fixed session-progress panel — to maximize the space given to the exercise's own content. Deliberately not the browser's real Fullscreen API: the execution route already renders outside `AppShellComponent` with no app chrome to fight, so what's being hidden is in-page, not OS-level. Content the player still needs _during_ the exercise survives as small floating widgets instead of disappearing: an interactive Success Criterion (repetitions/consecutive repetitions counter, checklist) and a running exercise countdown, both anchored bottom-right; non-interactive criteria (free text, `bpm_target`) are hidden like the rest of the chrome, since they're only useful before starting. The action footer (Hecho/Terminar, Saltar, pause) always stays, in both modes, since the player must still be able to act. Toggled via a floating corner button (top-right) that survives in both states, plus Escape to exit; available on both desktop and mobile. Scoped to a single exercise, not persisted anywhere (not a UserSettings preference, unlike Guitar Pro Display Preferences) and not carried across exercises — it resets to normal every time the current exercise changes, so the player re-enables it per exercise if wanted. Fully independent from any per-type display setting (e.g. Guitar Pro's own size/zoom) — the two never affect each other. See also Maximized Fretboard Sizing. Only offered for ExerciseTypes whose main content is an enlargeable visual diagram (declared per type in the ExerciseTypeRegistry plugin, not hardcoded by type name) — hidden entirely for types with no visual content (`free`, `repertoire`) and during a Rest interval between exercises, since there is nothing to enlarge in either case. Automatically exits back to normal the instant it stops applying — when the rating form appears after Terminar, or when a Rest interval begins — since the mode only makes sense while actively performing an exercise. Always resumes normal (never re-enters maximized automatically) for whatever comes next, matching the existing per-exercise reset behavior above.
_Avoid_: Fullscreen mode, pantalla completa, immersive mode, zen mode.

**Maximized Fretboard Sizing** (within Maximized Execution Mode — see issue #375):
While in Maximized Execution Mode, any fretboard diagram rendered by the shared `app-fretboard-svg` component grows to fill the available space instead of staying at its normal fixed size — the point of maximizing is a visibly bigger neck, not just less chrome around the same-size one. Applies to every exercise type that renders `app-fretboard-svg` as its main content (`scales`, `fretboard_notes`, `fretboard_sweep`) and, for consistency, to Guitar Pro's optional Fretboard Heatmap overlay too, even though that one isn't the type's primary content (the primary content there — the AlphaTab tab render — already has its own independent size/zoom control, untouched by this). Computed as 90% of the real available container width (not the raw browser window, which would ignore page padding and could overflow) — every dimension of the diagram (fret spacing, string spacing, dot radius, fret-marker radius, open-string gutter, right padding) scales up together by the same factor from whichever fixed preset (`sm`/`md`/`lg`) the exercise would otherwise use, so proportions stay identical to the non-maximized rendering, just bigger. Only ever scales up, never down — if 90% of the container is already smaller than the exercise's normal fixed preset (a narrow viewport with many frets to show), the normal preset wins and horizontal scroll applies as it already does today. Capped at 4× the normal preset, so a wide monitor showing very few frets doesn't blow up into an absurdly oversized diagram. Recalculates on window resize while maximized.
Scoped strictly to `app-fretboard-svg` consumers — CAGED also offers Maximized Execution Mode and scales its own content (a `ChordFingering` diagram via `app-chord-diagram`, a different component) using the same 90%/never-shrink/4×-cap formula, but that's a separate, locally-implemented calculation, same pattern Degree Changes already used for its own non-fretboard chart. Not literally "Maximized Fretboard Sizing" — there's no fretboard involved.
_Avoid_: Big fretboard mode, responsive fretboard, auto-size.

**Functional Snapshot**:
A copy of relevant source data captured at the moment a Practice is generated, so a pending or historical Practice remains stable even if the source is later edited. Primarily each Planned Exercise's own snapshot fields — base Exercise fields and the full type-specific payload, including any content generated at that moment for Exercises with `generationMode: random` (e.g. a generated strumming pattern) — but the same principle also covers Practice's own `snapshotTemplateName` (the generating Practice Template's name; see ADR-0057).
_Avoid_: Cache, copy, clone.

**Practice Time Event**:
A time record within a Practice, representing either a manual pause or a planned rest. Used to distinguish effective practice duration, planned rest time, and manual pause time.
_Avoid_: Pause record, timer event.

**ChecklistTemplate**:
A reusable named list of text items stored as a library entity. General-purpose — not tied to any specific ExerciseType or context. When applied, its items are copied into the target (e.g. a `checklist` Success Criterion, or any future context that accepts a list of items). The template itself is not modified by this copy operation; changes to the template do not propagate to targets that have already imported it. Fields: `name` (required), `description` (optional free text), `tags` (optional free-form text labels for filtering — not the Category system), `items: string[]` (min 1, no upper limit). Managed at `/library/checklist-templates` with full CRUD. Hard delete — no archiving (no domain history is tied to the template itself). When imported, all items are copied with no truncation.
_Avoid_: Checklist preset, criteria list template, criterion template.

**Success Criterion**:
A condition defined on an Exercise or Variation that the user validates manually to consider an Execution satisfactory. If a Variation defines its own criterion, it overrides the Exercise criterion for that Execution. Types: `free` (rich text), `bpm_target`, `repetitions`, `consecutive_repetitions`, `checklist` (a user-defined list of named conditions with no upper limit, each checked individually during execution; overall `criteriaMet` is set independently via explicit "Lo conseguí / No lo conseguí" action). When type is `checklist`, the Execution stores a `checklistResults` snapshot — an array of `{ text, met }` pairs capturing the item text at execution time to remain valid even if the Exercise criterion is later edited.
_Avoid_: Goal, target, pass condition.

**Difficulty**:
A numeric value 1–5 representing how hard something is to play correctly — a generic attribute shared by any entity that declares it, not exclusive to Exercise. Mandatory on Exercise (technical and cognitive demand level); a Variation without its own Difficulty inherits from the Exercise. Also present on Chord (difficulty of the voicing/fingering) — same concept and scale applied to a different entity, not a distinct attribute that happens to share a name and range.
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
Reference tempo in beats per minute. Defined as a general target on the Exercise, overridable on the Variation, and recorded as actual BPM used on the Execution. The app records and suggests BPM progressions across sessions, and drives the Metrónomo's live click tempo during a single execution — including an optional Ramp that starts below or above this value and climbs toward it. See Metrónomo.
_Avoid_: Tempo (use as informal synonym only).

**Metrónomo**:
An optional audible click during Exercise execution, driven by a Metronome Preset resolved the same way as BPM (defined on the Exercise, overridable on the Variation, `resolvedMetronomePresetId`; falls back to the user's default preset chosen in Metrónomo → Ajustes, seeded with a system preset on first install so it is never silent by default). Lives in the shared execution shell — not per ExerciseType — as a widget next to the BPM label in the header; once Maximized Execution Mode is on, it floats bottom-right alongside the interactive Success Criterion and the running countdown, same corner, same "still needed during the exercise" reasoning. Starts with Empezar, pauses/resumes exactly in sync with Pausar/Reanudar, stops with Terminar; has its own mute toggle independent of that lifecycle (visual pulse keeps working while muted). The pulse itself is a circular badge that changes color with each click (a `pi-circle-fill` icon, not an SVG ring — unlike the visually similar-sounding Success Criterion progress ring) with the currently-effective BPM shown centered inside it, live — this is the "what's actually playing right now" companion to the header's static BPM label, which stays fixed to the Exercise/Variation's configured value even while a Ramp is climbing. Useful with sound off, since both the pulse and the number update independent of audio. Timed by a Web Audio lookahead scheduler (a small custom `MetronomeClickEngine`, no external audio library) whose interval loop runs in a Web Worker, so a busy/janky Angular UI thread never delays or drifts a scheduled click — the actual sound plays on the browser's own audio clock (`AudioContext.currentTime`), decoupled from `setInterval`/`setTimeout` on the main thread. Click volume persists as a UserSettings preference. Not the same concept as the note-sequence player Sight Reading uses (`NoteSequencePlayerService` — produces no sound) nor Fretboard Drill's silent auto-advance timer mode (`beat_pulse` — also silent); both predate this feature and were renamed to stop colliding with it. See ADR-0063, ADR-0066.
_Avoid_: Click track (informal synonym only), audible metronome (redundant — Metrónomo always means the audible one).

**Metronome Preset**:
A reusable named configuration for the Metrónomo, managed with full CRUD at its own top-level nav section (`/metronome`, a dropdown with Presets and Ajustes — deliberately not under Biblioteca, unlike other reusable building blocks such as StrummingPattern) and referenced by id from an Exercise, overridable on the Variation (mirrors BPM). Two independently-optional parts:

- **Rhythm & sound**: `timeSignature` (2/4 through 12/8, compound signatures grouped by real pulse — 6/8 is 2 pulses of 3, not 6 flat pulses) drives `beats[]`, one entry per pulse; each pulse has its own `subdivisionCount` (1 = quarter, 2 = eighth, 3 = triplet, 4 = sixteenth...) and that many cells, each an independent `{ sound: 'click'|'beep'|'wood'|'cowbell'|'silent', accent: boolean }` — so pulses within the same bar can mix subdivisions (e.g. a clave or a triplet feel on one pulse, straight sixteenths on another). All sounds are synthesized (Web Audio oscillators/noise, no audio files); `accent: true` is a modifier (louder + higher pitch) applicable to any of the four timbres.
- **Ramp** (optional): automatically increases tempo over the course of a single execution — distinct from the cross-session BPM progression suggestions (`bpmProgressionStep`). `rampMode` decides how it relates to the Exercise's own BPM: `ceiling` (BPM is the max — starts `rampOffsetBpm` below it and climbs up), `floor` (BPM is the start — climbs `rampOffsetBpm` above it), or `manual` (absolute `startBpm`/`maxBpm`, ignoring the Exercise's BPM entirely for the ramp's bounds — that field still drives the header display and the `bpm_target` Success Criterion regardless). Increments by `rampIncrementBpm` every `rampInterval` — either bars or seconds, `rampTrigger` picks exactly one, never both — until the ceiling/max is reached, then holds steady for the rest of the execution.

A preset carries `mode: 'basic' | 'advanced'` purely to remember which editor to reopen it in — both write the exact same underlying shape above. Basic restricts rhythm/sound to a single `subdivisionCount` for the whole bar (no per-pulse mixing) plus a simple "accent the first pulse" toggle; advanced exposes the full per-pulse grid. Ramp is offered in both editors, independent of that mode. See ADR-0064.
_Avoid_: Metronome pattern, click preset, tempo profile.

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
The planning view (`/calendar`) accessible under the "Planificar" navigation section. Shows Scheduled Practices on their assigned dates (monthly or weekly view, switchable) and provides two generation flows: **Bulk Generation** (header button) generates Practices across a date range with an optional day-of-week filter (e.g. "only Mondays and Wednesdays") and one or more Practice Template slots per day; **Single-Date Generation** (click on any calendar cell) generates Practices for that specific date only, with the same slot structure but no range or day filter. Both flows use a dedicated Practice Template Picker to select templates. Completed practices appear on their dates with a visual distinction. A third flow — **Bulk Discard** (dedicated header button) — deletes all `pending` Scheduled Practices whose `scheduledDate` falls within a selected date range (both ends inclusive) and optionally on specific days of the week (e.g. "only Tuesdays"). Practices in any other state (`in_progress`, `paused`, `completed`, `partially_completed`) are never affected. The date range + weekday filter UI is shared with Bulk Generation via a reusable `app-date-range-weekday-filter` component.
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

**Deletion**:
A permanent, irreversible row removal of an Exercise, Variation, Category, or Practice Template — distinct from Archiving, which is reversible and always available. Only permitted when the entity has never appeared in any Practice, pending or historical: for Category this additionally requires no Exercises tagged with it and no child Categories. Available regardless of whether the entity is currently archived. Attempting to delete an ineligible entity fails with a specific reason (e.g. "still has assigned Exercises"), not a generic error. See ADR-0053.
_Avoid_: Archiving (the reversible, always-available action — see above), Remove, Purge.

**Onboarding**:
The initial setup process that collects the user's general level, musical styles of interest, main goals, usual practice time, and desired weekly practice frequency. Not yet built — no onboarding code exists today. Its original purpose was to propose Initial Content tailored to the collected level, but Initial Content no longer works that way (see below); if Onboarding is ever built, how it relates to Initial Content is an open question, not a settled dependency.
_Avoid_: Setup wizard, configuration.

**Initial Content**:
A modest, curated set of starter data the app ships with so a freshly created database — Development or Real Use alike (ADR-0043) — is never empty: some Categories, a broad (as close to complete as the underlying chords-db source allows) Chord/ChordFingering library, a handful of entries for every other library entity (Scale/ScaleFingering/ScaleType, StrummingPattern, ChecklistTemplate, MetronomePreset, FretboardDrill, SweepDrill, DegreesDrill, SpiderwalkDrill, Book, ChordProgression), a sample Exercise per ExerciseType, at least two Practice Templates (one pinning an Exercise of every ExerciseType, one pinning an Exercise per root Category), and a few Tips. Applied by the seed process, which is purely additive — it only ever creates rows that don't already exist (matched by name/natural key) and never updates or deletes anything on a later run, so it can safely grow over time as new features are added. Internally traceable as seed-created (as opposed to user-created) for the developer's own reference, but that traceability carries no special behavior: Initial Content is exactly as editable and deletable as anything the user creates, from the moment it exists — no locking, no protection from deletion, no automatic re-sync when the curated definitions are later revised. Distinct from Dev Fixtures (below). See ADR-0065.
_Avoid_: Default content, seed data (internal/technical term only), demo data.

**Dev Fixtures**:
A separate, larger seed pass — distinct from Initial Content — that exists purely so the developer can validate a new feature (pagination, bulk listing, calendar generation, etc.) without hand-crafting data by hand every time. Bulk volume unsuited to a real first-use experience: e.g. hundreds of generated StrummingPatterns, or a full month of scheduled Practices pre-filling the calendar. Runs only against the Development database, never Real Use — Development is already safe to reset per ADR-0043, so Dev Fixtures are freely disposable. See ADR-0065.
_Avoid_: Test data, mock data (narrower terms already used for automated-test-only fixtures inside spec files — this is standing seeded content living in the dev database itself, not a test double).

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

**ExerciseType**:
A classification of an Exercise that determines its specific schema (payload fields), form UI, execution view, content renderer, and optional content generator. V1 types: `free`, `strumming`, `scales`, `chord_progression`, `chord_changes`, `repertoire`, `fretboard_notes`, `sight_reading`, `fretboard_sweep`, `degree_changes`, `spiderwalk`, `looper`, `caged`. Each type is an independent plugin registered in the ExerciseTypeRegistry. Adding a new type requires no changes to existing types or use cases. See ADR-0017.
_Avoid_: Exercise category, exercise kind.

**FretboardDrill**:
A library entity storing a complete configuration for a fretboard note identification drill. Fields: `name` (required), `fretFrom` (0–22), `fretTo` (0–22, must exceed `fretFrom`), `strings` (subset of 1–6), `allowedNotes` (subset of the 12 chromatic sharps: C C# D D# E F F# G G# A A# B), `noteCount` (positive integer or null for infinite), `timer` (countdown with seconds / metronome with BPM / free), `answerMode` (pool only / all chromatic / multiple-choice with N options), `onWrongAnswer` (auto-advance / manual advance / block until correct). Managed independently at `/library/fretboard-drills` with full CRUD. Referenced from `fretboard_notes` Exercises by ID. Can be created inline from the Exercise form. Hard delete — no archiving. See ADR-0023, ADR-0033.
_Avoid_: Drill template, fretboard config, fretboard exercise.

**Fretboard Notes** (`fretboard_notes`):
An ExerciseType for practicing note identification on the guitar fretboard. References a `FretboardDrill` library entity — the payload stores only `{ version: 1, fretboardDrillId: string }`. At execution time, loads the FretboardDrill config and presents a visual fretboard (SVG) over the configured fret window and strings; places a dot at a random position and the user identifies the note from the displayed answer options. Enharmonic notes displayed as "F# / Gb"; both names accepted as correct. Standard EADGBE tuning (V1). Positions randomised at execution time — no fixed-content mode. Tracks correct answers, wrong answers, and consecutive streak; auto-evaluates the success criterion at session end. Ends with a results summary (total correct, total wrong, % accuracy, longest streak, criterion met/not met). See ADR-0033.
_Avoid_: Note quiz, fretboard quiz, note trainer.

**Sight Reading** (`sight_reading`):
An ExerciseType for practicing reading and playing musical notes in staff notation, constrained to a specific Scale position on the fretboard. References a `Scale` and a `ScaleFingering` (both mandatory) from the library. At execution time generates a melodic sequence using only the notes of the selected `ScaleFingering` that fall within the active `NoteRange`; renders it as a scrolling staff (pentagrama) via VexFlow with a cursor advancing note by note at the configured BPM. A fretboard diagram (reuses `scale-fingering-diagram` component) can be shown or hidden at any time during execution. The user reads the staff and plays; success is evaluated manually at session end. See ADR-0036.
_Avoid_: Music reading, note reading, staff exercise.

**ScaleFingering**:
A named fretboard shape for a Scale, made of the physical positions the player uses to play that scale. It may include fretted notes and open strings; an open string belongs to the fingering but is not a fret.
_Avoid_: Scale diagram, scale pattern, fret 0.

**NoteRange** (within `sight_reading`):
A named filter defining a pitch window within a `Sight Reading` Exercise. Fields: `name` (optional — defaults to `{from}–{to}` display), `from` (lowest written pitch, e.g. `C4`), `to` (highest written pitch, e.g. `E4`). When the active NoteRange is applied, only notes from the `ScaleFingering` whose written pitch falls within `[from, to]` are eligible for generation. An Exercise may define multiple NoteRanges; the user selects the active one on the preparation screen before execution. The first NoteRange in the list is the default when `showPreparationScreen` is `false`.
_Avoid_: Pitch range, note window, difficulty level.

**SweepDrill**:
A library entity storing the configuration for a fretboard sweep drill. Fields: `name` (required), `allowedNotes` (subset of the 12 chromatic sharps: C C# D D# E F F# G G# A A# B — at least 1), `strings` (subset of 1–6 — at least 1), `fretFrom` (0–22, default 0), `fretTo` (0–22, must exceed `fretFrom`, default 12), `timer` (countdown with seconds / free), `noteCount` (positive integer or null for open session). Managed independently at `/library/sweep-drills` with full CRUD. Referenced from `fretboard_sweep` Exercises by ID. Hard delete — no archiving. See ADR-0037.
_Avoid_: Sweep config, sweep template, fretboard sweep config.

**Fretboard Sweep** (`fretboard_sweep`):
An ExerciseType for practicing the physical location of notes across all strings of the guitar neck. References a `SweepDrill` library entity — the payload stores only `{ version: 1, sweepDrillId: string }`. At execution time, the app presents a random note name (from the configured `allowedNotes` pool) and the user must find and play that note on every configured string within the configured fret range. After a configurable countdown (or manually via "Siguiente" button), a new random note is presented. A fretboard diagram showing all positions of the current note on all configured strings (within the fret range) can be shown or hidden — the user decides at the preparation screen, before execution starts, and cannot toggle mid-session. Positions displayed in sharps only (no enharmonic equivalents). Success evaluated manually at session end. Uses the `app-fretboard-svg` shared component (extracted from `fretboard_notes`). See ADR-0037.
_Avoid_: Note finder, string sweep, fretboard mapper.

**DegreesDrill**:
A library entity storing the configuration for a scale degree fluency drill. Fields: `name` (required), `scaleId` (reference to `Scale` library entity), `selectedDegrees` (0-based indices into `Scale.scaleType.intervals` — at least 1), `sequenceLength` (number of chords per generated sequence, default 8, min 2), `advanceMode` (`'bpm'` uses the Exercise base BPM field / `'manual'` uses "Siguiente" button), `beatsPerChord` (beats per chord in BPM mode, default 4). Managed independently at `/library/degrees-drills` with full CRUD. Referenced from `degree_changes` Exercises by ID. Can be created inline from the Exercise form. Hard delete — no archiving. See ADR-0038.
_Avoid_: Degree config, harmony drill, interval drill.

**Degree Changes** (`degree_changes`):
An ExerciseType for practicing the recall of which chord corresponds to each diatonic degree in a given key — a skill needed for real-time transposition. References a `DegreesDrill` library entity — the payload stores only `{ version: 1, degreesDrillId: string }`. At execution time, loads the drill config, derives triadic chord quality for each selected degree from the Scale's intervals, and generates a random sequence of `sequenceLength` chords displayed as a two-row chart: Roman numerals (I, IIm, IV…) on top, chord names (G, Am, C…) on bottom (hidden by default). A "Pista" button reveals all chord names globally. A cursor advances through the sequence in BPM mode (every `beatsPerChord` beats at the Exercise's BPM) or manually via "Siguiente" button. When the sequence ends, a new one is generated immediately and the loop continues until the Practice session's allocated block time expires or the user presses "Terminar". Success criterion reuses `app-criterion-counter` / `app-criterion-consecutive` widgets during execution; `free` / `bpm_target` evaluated manually at session end. See ADR-0038.
_Avoid_: Interval quiz, harmony exercise, Roman numeral drill.

**Chord Changes** (`chord_changes`):
An ExerciseType for practicing the physical change between specific named chords in time. Payload: `{ version: 1, chords: ChordRef[], sequenceType: 'sequential'|'random', generationMode, sequence, randomConstraints }` — a pool of `ChordRef`s (chordId + optional fingeringId, ADR-0028) plus a change sequence (user-ordered when `fixed`, or generated and frozen in the Functional Snapshot when `random`). At execution a cursor advances through the snapshot sequence at a fixed 4 beats per chord at the Exercise's BPM (fallback 60), looping (Empezar → loop → Terminar); the current chord shows its name plus a fretboard diagram when a `fingeringId` is pinned (name only otherwise, ADR-0024). Chords are always visible — a playing drill, not a recall drill (contrast Degree Changes). Success criterion and rating reuse the shared execution widgets. A static renderer shows the sequence in the exercise detail and PDF. See ADR-0019, ADR-0028.
_Avoid_: Chord switching drill, chord swaps.

**Chord Progression** (`chord_progression`):
An ExerciseType for practicing a transposable harmonic progression over a strumming pattern. Payload: `{ version: 1, mode: 'major'|'minor', degrees: [{ degree: 1–7, quality }], strummingPatternRef, generationMode, randomConstraints }` — abstract scale degrees (no fixed key) plus a reference to a `StrummingPattern`. At execution a two-row display shows Roman numeral + quality on top and the concrete chord resolved for a user-selectable key below (default by mode), beside a read-only render of the referenced strumming pattern; a cursor advances at a fixed 4 beats per chord at the Exercise's BPM (fallback 60), looping (Empezar → loop → Terminar). Degrees are always visible. Success criterion and rating reuse the shared execution widgets. A static renderer shows the progression + strumming in the exercise detail and PDF. See ADR-0019.
_Avoid_: Degree progression (that recall skill is Degree Changes), chord loop.

**Spiderwalk Step** (within `spiderwalk`):
A single note within a `SpiderwalkDrill`'s pattern — a real fret, string, finger, and its own explicit Execution Technique (no drill-level default to fall back to). Steps are authored explicitly, in order, with absolute values — no automatic transposition or generation across the fretboard; the stored sequence of Steps is exactly what gets played, nothing is derived from it. In the drill editor, Steps render as compact chips (`D: <finger> Tr: <fret> C: <string> Tc: <technique letter>`); selecting a chip opens a shared detail panel below the list where that Step's fields are edited — only one Step is ever open for editing at a time. See ADR-0050.
_Avoid_: Note, position, drill entry.

**SpiderwalkDrill**:
A library entity storing an ordered sequence of Spiderwalk Steps. Managed independently at `/library/spiderwalk-drills` with full CRUD, including a live AlphaTab preview of the pattern rendered as it's edited (synced to whichever Step is selected in the editor, via AlphaTab's `highlightPlaybackRange`). Referenced from `spiderwalk` Exercises by ID. Hard delete — no archiving. See ADR-0050.
_Avoid_: Spider exercise config, finger drill config.

**Spiderwalk** (`spiderwalk`):
An ExerciseType for practicing finger independence and stretching across the fretboard. References a `SpiderwalkDrill` library entity — the payload stores only `{ version: 1, spiderwalkDrillId: string }`. At execution time, the drill's Steps are built into an AlphaTab score programmatically (not an imported file) and rendered as tablature, with Execution Technique shown via AlphaTab's own notation (ties for hammer-on/pull-off, pick-stroke marks for alternate picking). Unlike `guitar_pro`, the Exercise's BPM drives real playback tempo directly, since the score is authored rather than imported; each Step is a fixed quarter note. AlphaTab's own playback engine (audio + cursor) advances through the pattern, looping from the start once finished until the user presses "Terminar". A toggleable fretboard diagram mirrors the current Step's position alongside the tablature, synced to AlphaTab's cursor. Success evaluated manually at session end, like other physical drills. See ADR-0050.
_Avoid_: Spider exercise, finger exercise, dexterity drill.

**Execution Technique** (within `spiderwalk`):
The playing technique applied to a Spiderwalk Step: `hammer_on` (legato ascending, no re-picking), `pull_off` (legato descending, no re-picking), `alternate_picking` (alternating down/up strokes), or `free_picking` (no specific technique). Required and explicit on every Step — there is no drill-level default to fall back to.
_Avoid_: Playing style, picking pattern.

**Looper** (`looper`):
An ExerciseType for practicing along to an external audio/video recording by looping specific fragments (Loop Segments) of it. Exactly one Media Source per Exercise (no multi-source playlists — combine into separate Exercises instead), plus an ordered list of one or more Loop Segments defined within that single source. Distinct from Guitar Pro/Spiderwalk, whose content is a parsed/authored musical score — Looper's content is an opaque recording; nothing about its musical structure is known to the app. Base `bpm` field is used as a reference/target only (does not drive playback), same convention as Guitar Pro; the base `url` field remains available too, independent of the Media Source, for an unrelated reference link. At execution, Loop Segments play in list order: a segment with a fixed repeat count auto-advances to the next once its repetitions complete; a segment set to "infinite" holds until the user presses "Siguiente segmento" (always available, e.g. to skip a fixed-count segment early too). After the last Loop Segment, playback wraps back around to the first, continuing indefinitely until the user presses "Terminar". A Loop Segment's repeat count is a playback mechanic only, disconnected from the Exercise's success criterion — Looper carries no notion of correctness (its content is an opaque recording, unlike a parsed/authored score), so success is always evaluated manually at session end, `free` criterion by default like Guitar Pro/Repertoire. No library entity — Media Source and Loop Segments live directly in the Exercise's own payload. See ADR-0051.
_Avoid_: Video exercise, YouTube exercise, video looper (the type isn't YouTube-only, see Media Source).

**Media Source** (within `looper`):
The single recording a Looper Exercise practices against. Two independent facets: **origin** — `uploaded` (file stored via `FileStoragePort`, subject to the app's own size/format limits — mp3/wav/m4a for audio, mp4/mov/webm for video, capped at the app's existing global 10MB multipart limit, deliberately not raised for this type), `external_url` (a direct URL to a file hosted elsewhere, e.g. the player's own local server — played natively, no upload, no size limit from this app — the intended escape hatch when 10MB isn't enough), or `youtube` (a YouTube video URL — `watch?v=`, `youtu.be/`, `embed/`, or `shorts/` — played via the YouTube IFrame Player API for programmatic start/end/loop/speed control; any `t=`/`start=` param on the URL is ignored, Loop Segments own start/end); and **media kind** — `audio` or `video`, always explicitly declared by the user (never sniffed from a file extension or MIME type), except for `youtube` which is inherently video. Playback rate is available regardless of origin (0.25x–2x); for `youtube` the control snaps to that API's fixed set of steps (0.25/0.5/0.75/1/1.25/1.5/1.75/2), while `uploaded`/`external_url` allow the same range freely (native `<audio>`/`<video>` support arbitrary rates), kept as the same slider widget either way for a consistent UI. See ADR-0051.
_Avoid_: Source, video source, media reference.

**Loop Segment** (within `looper`):
A fragment of a Looper Exercise's Media Source defined by a start and end point (e.g. "2:56–5:57"), with its own optional `label` (falls back to displaying the time range when blank, same convention as NoteRange's `name`) and its own repeat count — a positive integer, or "infinite". No overlap or chronological-order constraint between Loop Segments beyond end > start — the practice order (the list order) is independent from the source's own timeline, and the same underlying range may appear in more than one Loop Segment with different repeat counts. Also carries a saved default playback rate (see Media Source); a live in-execution speed adjustment is session-only and never overwrites this saved default. See ADR-0051.
_Avoid_: Section (claimed by Block, see _Avoid_ there, and by Repertoire's own `section` field), Passage, Clip, Range.

**CAGED** (`caged`):
An ExerciseType for practicing the CAGED system — the 5 movable chord shapes (C, A, G, E, D) derived from open-position chords, used to visualize and play a given Chord across the fretboard. References a `Chord` from the library and a subset of its CAGED Shape–tagged ChordFingerings — the payload stores `{ version: 1, chordId, selectedShapes, sequenceType: 'fixed' | 'custom' | 'random', customOrder?, advanceMode: 'bpm' | 'manual', beatsPerShape }`, no separate library entity (config is specific to practicing one chord, not a reusable template). At execution, a cursor advances through the selected shapes — in CAGED order, a custom order, or reshuffled each lap — either at a fixed tempo (`beatsPerShape` beats at the Exercise's BPM, fallback 60) or manually via "Siguiente," looping until "Terminar." Each shape always shows its letter ("Forma C"); the fingering diagram starts hidden and a single "Pista" button reveals it — unlike Degree Changes, it then stays revealed for the rest of the execution (including across subsequent laps of the loop) rather than re-hiding on the next shape, since the goal is scaffolded recall building toward fluency, not a per-question quiz. The payload only stores `chordId` + shape letters (no `fingeringId` per shape, unlike Chord Changes), so fingering data always resolves live from the Chord's currently-tagged ChordFingerings at execution time, never a frozen snapshot; a selected shape that's since lost its tag is silently skipped from that lap's sequence (if every selected shape ends up untagged, execution shows a load error, same convention as Chord Changes/Degree Changes). Offers Maximized Execution Mode (its revealed fingering diagram is the enlargeable content) — see Maximized Execution Mode. See ADR-0054.
_Avoid_: Chord shape drill, movable shapes exercise.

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
A specific way to finger a Chord on the guitar fretboard. Multiple ChordFingerings can exist for the same Chord. Stored as structured data (`fingeringData JSONB`: string states open/muted/fret, optional barre, `startFret`) with a required `label` (e.g. "Posición abierta", "Cejilla 5ª posición"). Rendered as an SVG diagram via `svguitar` — no image file is stored. Created via an interactive fret grid editor: click to press/mute/open each string, double-click a row to activate barre. Common fingerings are pre-populated from `@tombatossals/chords-db` as Initial Content. When an exercise references a Chord, the user may optionally select a ChordFingering; if none is selected, the chord is practiced with any fingering the user chooses. See ADR-0024. On the Chord library detail page, all ChordFingerings for a Chord can be displayed with a shared "Ninguno / Nota / Intervalo" toggle (mirrors ScaleFingering's `displayMode`, minus `finger` — finger numbers aren't captured on ChordFingering, see ADR-0024) — annotating every fretted position with its note name or scale-degree-from-root. A barre position has no per-string label capability in `svguitar` (one label per barre, not per string), so whenever a display mode other than "Ninguno" is active, the barre is rendered as individual per-string dots (each with its own label) instead of a single bar; it reverts to the normal solid bar when the mode is "Ninguno".
_Avoid_: Chord voicing (use as informal synonym only), chord diagram (the diagram is a rendering of a ChordFingering, not the entity itself).

**CAGED Shape** (within `ChordFingering`):
An optional tag (`cagedShape: 'C' | 'A' | 'G' | 'E' | 'D' | null`) on a ChordFingering identifying it as one of that Chord's 5 CAGED-system shapes, rather than an arbitrary fingering. A Chord may have up to 5 CAGED Shape–tagged ChordFingerings (one per letter); untagged ChordFingerings are unaffected and keep working exactly as before. Managed from the same fret grid editor at `/library/chords` — no separate entity or editor. Referenced by the `caged` ExerciseType, whose exercise form only offers shapes the selected Chord already has tagged. See ADR-0054.
Initial Content tags all 5 shapes on every plain major and minor Chord (root A–G, no 7th/9th/sus/maj7 qualities), derived algorithmically from 5 shape templates (one set for major, one for minor) rather than hand-authored per chord. For minor chords, the C-shape and G-shape variants are a mathematical derivation (flattened third applied to the major template) — not standard pedagogy, since there's no commonly-taught open "Cm-shape" or "Gm-shape" the way there is for Em/Am/Dm. Included anyway for full 5-letter coverage consistent with the majors, at the cost of two of the five minor shapes being less pedagogically standard than the other three.
_Avoid_: Shape label, position tag.

**Book**:
A library entity representing a physical or digital method book, score collection, or tutorial. Fields: `title` (required), `author`, `publisher`, `year`, `edition`, `isbn`, `url`, `notes`, `coverImage` (single cover photo stored on disk). Managed independently at `/library/books` with full CRUD. Can be referenced from one or more Exercises via a BookReference. Not specific to any ExerciseType.
_Avoid_: Method, manual, resource.

**BookReference**:
The link between an Exercise and a Book, capturing the specific location within the book where the exercise is described or sourced. Fields: `pages` (free text, e.g. "45–52", "Anexo B") and `notes` (optional context about this specific reference). An Exercise may have zero or more BookReferences. Managed from the Exercise form (collapsible section, collapsed by default). Shown as informative text during practice execution. Deleted in cascade when the referenced Book is deleted.
_Avoid_: Citation, source.

**ChordLibrary**:
The global catalog of all Chords and their ChordFingerings available in the application. Initialized with common chords and fingerings as Initial Content (seeded from `@tombatossals/chords-db`). Users can add new Chords and new ChordFingerings. Accessible at `/library/chords` and as an inline picker in any form that references Chords. Shared across all ExerciseTypes — not specific to Chord Changes. See ADR-0021, ADR-0023.
_Avoid_: Chord catalog, chord database.
