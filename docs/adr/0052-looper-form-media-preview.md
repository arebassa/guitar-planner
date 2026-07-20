# ADR-0052 — Looper exercise form: media preview with active start/end capture

## Status

Accepted

## Context

Issue #395 shipped the Looper exercise form's Loop Segment editor (start/end via `app-duration-stepper-input`, mm:ss stepper) with no way to see or hear the underlying recording while authoring — the only way to find a segment's boundaries was guessing a timestamp, saving, then checking during execution. This surfaced once real usage began: defining a Loop Segment needs a preview of the actual file to know where to put it.

## Decisions

### 1. Active capture, not a passive reference player

The preview isn't just something to watch/listen to while typing numbers elsewhere — "Marcar inicio aquí"/"Marcar fin aquí" buttons write the player's current position directly into the selected Loop Segment's `start`/`end` (captured via `Math.floor(mediaEl.currentTime)`, then run through the exact same clamp rules `onSegmentStartChange`/`onSegmentEndChange` already apply to manual stepper edits — ADR-0051's Loop Segment section — so a captured value can never produce an invalid `end <= start` state either). A passive reference-only player (watch, then type the number into the stepper by hand) was considered and rejected — it keeps the exact friction (guessing/converting a timestamp by ear) this feature exists to remove.

### 2. Scoped to the `uploaded` origin only, for now

Only the `uploaded` Media Source origin gets a preview in this change. `external_url` is trivial to add once #396 makes that origin functional (same native element, just pointed at the external URL instead of a Blob URL). `youtube` needs the YouTube IFrame Player API, which #398 is already building for execution — embedding a second, separate YouTube player instance in the authoring form now would duplicate that work before it exists to reuse. Building all three origins now was considered and rejected for this reason.

**Follow-up (post #398):** with #396 and #398 both shipped, the blocking conditions above no longer apply. The preview was extended to `external_url` (reusing the exact same native `<video>`/`<audio>` element and `previewUrl` computed, just resolving to the typed URL instead of a Blob URL) and `youtube` (embedding its own `YT.Player`, IFrame API loader/video-ID extraction now shared with `looper-execution` via `infrastructure/shared/youtube-iframe-api.ts` to avoid duplicating that logic across the two components). The YouTube preview uses native YouTube controls (`playerVars.controls: 1`), not the hidden-controls/custom-widget style `looper-execution` uses — consistent with Decision 3 below, which already reasoned that this screen has nothing to enforce, only a position to find. The same `seekTo()`-resumes-playback quirk documented in ADR-0051 for execution applies here too: the preview's `onReady` handler calls `pauseVideo()` immediately after the initial seek so the video doesn't start playing itself the moment a valid URL is entered.

### 3. Native browser controls, not a custom player

Unlike `looper-execution` (ADR-0051 decision 6 wording, `specs/ui/looper-execution.spec.md`), which hides native controls to enforce Loop Segment boundaries and a snapped playback-rate widget, the authoring preview has neither constraint — there's nothing to enforce yet, only a position to find. `<video controls>`/`<audio controls>` gives play/pause/scrub/volume for free; the form only needs to read `currentTime` for the two capture buttons. A custom-controls player matching execution's visual style was considered and rejected as unnecessary build cost for a screen with no looping/rate behavior to protect.

A consequence of this choice: there are no visual markers on the timeline showing a Loop Segment's current start/end (the native scrubber's internals aren't overlayable). Accepted — the capture buttons plus the stepper's own displayed value are enough feedback without building a custom progress bar solely to draw on it.

### 4. Blob URL for a staged (not-yet-uploaded) file; the real URL once uploaded

In create mode, before Guardar, the file exists only as a staged `File` object (ADR-0021's staged-upload convention). The preview points at `URL.createObjectURL(file)` rather than requiring an upload first — revoked on file replacement/component destroy to avoid leaking the blob. In edit mode (or after a new file is staged over an existing one), the preview uses whichever is current: the real server `url` (already present per ADR-0051 decision 8's `filePath`/`url` split) or a fresh Blob URL for a newly-staged replacement.

### 5. Visible before any Loop Segment exists; capture buttons disabled without a selection

The player is playable as soon as a file exists, even with zero Loop Segments — exploring the recording to decide where the _first_ segment should go is a real, earlier step than having one to edit yet. "Marcar inicio/fin aquí" are simply disabled until a segment is selected (`selectedSegmentIndex() === null`). Gating the whole preview behind "at least one segment exists" was considered and rejected — it would force adding a throwaway default segment just to unlock playback.

### 6. Selecting a Loop Segment seeks the preview to its start; no auto-loop

Changing the selected chip seeks the player to that segment's `start` (`mediaEl.currentTime = seg.start`), so re-checking a previously-defined segment doesn't require manually scrubbing back to it — same spirit as `SpiderwalkDrill`'s live preview syncing to the selected Step (`CONTEXT.md`). Playback then continues normally past the segment's `end` into the rest of the recording — the form's preview does not loop within the selected segment's bounds the way real execution will (`looper-execution`, ADR-0051 decisions 4–5). Reusing the execution player's loop logic here was considered and rejected: this preview's job is finding/adjusting boundaries, not rehearsing the practice loop itself, and pulling in that logic would blur the two screens' distinct purposes for no authoring benefit.

## Alternatives considered

**Passive-only reference player**: rejected — see Decision 1.

**Building all 3 Media Source origins' previews now, including a YouTube IFrame player in the form**: rejected — see Decision 2.

**Custom-controls player matching `looper-execution`'s style**: rejected — see Decision 3.

**Visual start/end markers overlaid on the scrub bar**: rejected as a consequence of Decision 3.

**Gating the preview behind having at least one Loop Segment**: rejected — see Decision 5.

**Reusing the execution player's loop-within-segment behavior in the form**: rejected — see Decision 6.
