# ADR-0051 — `looper` ExerciseType: practice along an external recording via looped fragments

## Status

Accepted

## Context

Guitarists commonly practice by looping a short fragment of a recording (a tricky solo, a chord change) rather than playing along to the whole track. No ExerciseType supports this today — `guitar_pro` and `spiderwalk` both require the app to parse or author the actual musical content (a score); here the content is an opaque recording the app knows nothing about musically. The request started scoped to "a YouTube URL with time ranges" but widened during design once it came up that the same fragment-looping need applies equally to local audio/video files and to files already hosted on the player's own local server — narrowing to YouTube only would have meant rebuilding the same concept three times as the need naturally expanded.

## Decisions

### 1. New ExerciseType key: `looper`

Registered in `ExerciseTypeRegistry` as `'looper'`. Named for its core mechanic (looping fragments for practice), not for any one media origin — `youtube_practice` or `video_section` were considered and rejected once the scope widened beyond YouTube.

### 2. One Media Source per Exercise, embedded in the payload — no library entity

A `looper` Exercise's payload holds exactly one Media Source (see Decision 3) plus an ordered list of Loop Segments (Decision 4) — both live directly in the Exercise's own JSONB payload, the same way Guitar Pro's file field and Sight Reading's `NoteRange`s do, not as a separate `/library/...` CRUD entity like `FretboardDrill`/`SweepDrill`/`SpiderwalkDrill`. A recording's fragments aren't reusable configuration shared across multiple exercises the way a fretboard-drill config is — practicing fragments of two different recordings means creating two separate Exercises. Multi-source Exercises (several recordings, each with its own segment list, in one Exercise) were considered and rejected as unnecessary added complexity for a case not actually needed.

### 3. Media Source: origin × media kind, both explicit — no format sniffing

Two independent, explicitly-chosen facets, never inferred from a file extension or MIME type:

- **Origin**: `uploaded` (a real file upload, stored via the existing `FileStoragePort`/`DiskFileStorageAdapter`, same pattern as Guitar Pro's file — subject to the app's own 10MB/format limits), `external_url` (a direct URL to a file already hosted elsewhere, e.g. the player's own local media server — no upload, no size limit from this app, played by a native `<audio>`/`<video>` element exactly like an uploaded file once it has a URL), or `youtube` (a YouTube video URL, played via the YouTube IFrame Player API specifically for its programmatic start/end/loop/speed control — not a generic third-party video embed).
- **Media kind**: `audio` or `video`, user-declared for `uploaded`/`external_url` (so the execution view reliably knows whether to render a compact audio player or a video box, even when an `external_url` exposes no usable extension). Always `video` for `youtube`.

`uploaded` accepts mp3/wav/m4a (audio) and mp4/mov/webm (video), capped at the app's existing global 10MB multipart limit — deliberately **not** raised for this type. A short practice fragment doesn't need a full high-resolution recording; if 10MB isn't enough, `external_url` (pointing at the player's own server, no size limit at all) is the intended escape hatch, so the constraint doesn't need revisiting per file. `youtube` accepts the 4 common URL shapes: `watch?v=`, `youtu.be/`, `embed/`, `shorts/` — the video ID is extracted from any of them; any `t=`/`start=` query param on the URL is ignored, since Loop Segments (not the URL) own start/end times.

### 4. Loop Segment: explicit, ordered fragments — no overlap/order constraint beyond end > start

A Loop Segment is `{ label?: string, start: seconds, end: seconds, repeatCount: number | 'infinite', playbackRate: number }`. `label` falls back to displaying the time range when blank (same convention as `NoteRange.name`). No constraint beyond `end > start` — Loop Segments may overlap, and their list order (practice order) is independent of their chronological position in the recording; the same underlying range may even appear as two different Loop Segments with different repeat counts (e.g. a fast pass then a slow pass over the same bars).

### 5. Execution flow: sequential with auto-advance, wraps around indefinitely

Loop Segments play in list order. A segment with a fixed `repeatCount` auto-advances to the next once its repetitions complete; a segment set to `'infinite'` holds until the user presses "Siguiente segmento" (always available regardless of a segment's count, so a fixed-count segment can also be skipped early). After the last Loop Segment, playback wraps back to the first and continues indefinitely — the Exercise never reaches a "naturally finished, nothing left to do" state on its own; only "Terminar" ends it. A pure manual mode (no auto-advance at all, `repeatCount` purely informational) was considered and rejected — it discarded the value of a configured count for no benefit.

### 6. Playback rate: saved per-segment default, live session-only override, same widget everywhere

Each Loop Segment stores its own default `playbackRate`. During execution the player exposes a live slider that starts from that default and can be changed freely; the live change is session-only and is never written back to the segment (matching Maximized Execution Mode's precedent of ephemeral, per-session state). The slider itself is the same widget regardless of origin, but its granularity differs: `uploaded`/`external_url` (native `<audio>`/`<video>`) allow any value in 0.25x–2x; `youtube` snaps to the YouTube IFrame API's own fixed set (0.25/0.5/0.75/1/1.25/1.5/1.75/2), since that API doesn't support arbitrary rates. A fully continuous range for every origin (ignoring YouTube's real constraint) was considered and rejected — it would silently do nothing for `youtube` sources at rates the API can't actually apply.

### 7. Success criterion: independent of repeat counts, always manual

A Loop Segment's `repeatCount` is a playback mechanic only — Looper has no notion of correctness (its content is an opaque recording, unlike a parsed/authored score), so it never auto-evaluates a success criterion the way `fretboard_notes`/`degree_changes` do from tracked correct/wrong answers. Success is rated manually at session end, `free` criterion by default, same as `guitar_pro`/`repertoire`. Reusing `repetitions`/`consecutive_repetitions` widgets tied to actual Loop Segment advancement was considered and rejected — it would conflate a playback setting with a distinct, independently-meaningful judgment of whether the practice session actually went well.

### 8. Base fields: `bpm` kept as reference only; base `url` kept, independent of Media Source

`bpm` behaves exactly as it does for `guitar_pro` — an optional reference/target value shown to the player, never driving playback (the real tempo is the recording's own, modulated only by the playback-rate control). The pre-existing base `url` field ("URL de referencia") stays visible and independent — it's for an unrelated reference link (e.g. a chord chart), separate from the Media Source's own URL for `external_url`/`youtube`, which drives the actual player.

## Alternatives considered

**Scoped to YouTube only, named around YouTube**: rejected — see Decision 1; the need for local files and self-hosted URLs surfaced during design and generalizes cleanly under one Media Source concept.

**Separate library entity for Media Source + Loop Segments (`/library/loopers`)**: rejected — see Decision 2.

**Auto-detecting audio vs. video from file extension/MIME type**: rejected — see Decision 3; an `external_url` may expose no usable extension.

**Raising the global upload size limit for this type's local files**: rejected — see Decision 3; `external_url` is the intended path for anything too large.

**Forbidding overlapping/out-of-order Loop Segments**: rejected — see Decision 4.

**Manual-only advancement between Loop Segments (no auto-advance from `repeatCount`)**: rejected — see Decision 5.

**Playback rate persisted back from a live in-execution change**: rejected — see Decision 6.

**Fully continuous playback-rate range for every origin, including `youtube`**: rejected — see Decision 6.

**Auto-evaluated success criterion from Loop Segment repeat completion**: rejected — see Decision 7.
