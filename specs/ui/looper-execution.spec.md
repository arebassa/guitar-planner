# Looper Execution

## Metadata

- **Type**: component (interactive practice execution)
- **Selector**: `app-looper-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/looper-execution.component.ts`
- **Mounted by**: resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042) when `currentExercise()!.snapshotExerciseType === 'looper'`.

## Purpose

Drives practice against an external recording (uploaded audio/video, a directly-hosted external URL, or a YouTube video) by looping specific Loop Segments of it — each with its own repeat count (or infinite) and playback rate. Implements `ExerciseExecutionComponent` (see `frontend/src/app/domain/exercise-type.ts`) and `ADR-0051`.

## Payload

```ts
interface LooperMediaSource {
  origin: 'uploaded' | 'external_url' | 'youtube'
  mediaKind: 'audio' | 'video' // always 'video' when origin === 'youtube'
  // uploaded: persisted as `filePath` internally (see looper-exercise-form.spec.md),
  // but the backend always adds a computed, ready-to-use `url` on every read
  // (same `withGuitarProUrl`-style transform, see exercise.routes.ts) — by
  // the time this component receives `payload` via the shared execution
  // shell (which always fetches the exercise fresh), `url` is guaranteed
  // present regardless of origin. external_url/youtube: the URL as entered,
  // stored and read back verbatim, no transform needed.
  url: string
}

interface LooperLoopSegment {
  label?: string
  start: number // seconds
  end: number // seconds
  repeatCount: number | 'infinite'
  playbackRate: number // 0.25–2, default 1 — saved default, see State
}

interface LooperPayloadV1 {
  version: 1
  mediaSource: LooperMediaSource
  segments: LooperLoopSegment[] // always ≥ 1, enforced by looper-exercise-form
}
```

## Design references

- Shell contract and phase-free structure mirror **`spiderwalk-execution`** — no `preparation`/`rating` phase machine (unlike `chord-changes-execution`), since there's no content to prepare and the success criterion is always manual (see Decision 7 below), so this component renders nothing criterion-related in its own template — same as `spiderwalk-execution`.
- Segment chip strip (clickable, current highlighted) reuses the **`.seq-chip`/`.seq-chip--current`** visual convention from `chord-changes-execution`.
- `ADR-0051` governs every domain rule referenced here (Media Source shape, Loop Segment semantics, execution flow, playback rate ranges, manual success criterion).

## State

```ts
@Input({ required: true }) payload!: Record<string, unknown>
@Input() bpm: number | null = null // reference/target only, shown in header — never drives playback (ADR-0051 decision 8)
@Input() keybindings: ExecutionKeybindings | null = null // unused — no interactive criterion widget applies to this type
@Output() readonly completed = new EventEmitter<boolean | null>()

get typedPayload(): LooperPayloadV1 {
  return this.payload as unknown as LooperPayloadV1
}
get mediaSource(): LooperMediaSource { return this.typedPayload.mediaSource }
get segments(): LooperLoopSegment[] { return this.typedPayload.segments }

loadState = signal<'loading' | 'ready' | 'error'>('loading')

selectedIndex = signal(0)
selectedSegment = computed<LooperLoopSegment>(() => this.segments[this.selectedIndex()])

repsCompleted = signal(0) // resets to 0 every time selectedIndex changes
currentTime = signal(0)   // seconds, within [selectedSegment().start, selectedSegment().end]
isPlaying = signal(false) // updated from native media events / YT.PlayerState

// Session-only override — starts from the selected segment's own saved default
// every time the segment changes, never written back to the payload (ADR-0051 decision 6).
playbackRateOverride = signal(1)

progressPercent = computed(() => {
  const seg = this.selectedSegment()
  const span = seg.end - seg.start
  if (span <= 0) return 0
  return Math.min(100, Math.max(0, ((this.currentTime() - seg.start) / span) * 100))
})

segmentLabel = computed(() => {
  const seg = this.selectedSegment()
  return seg.label?.trim() || `${this.formatTime(seg.start)} – ${this.formatTime(seg.end)}`
})

// YouTube's IFrame API only accepts this fixed set (ADR-0051 decision 6) — the
// slider's own step/marks differ by origin, see Template.
readonly YOUTUBE_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

@ViewChild('mediaEl') private mediaEl?: ElementRef<HTMLVideoElement | HTMLAudioElement>
@ViewChild('youtubeContainer') private youtubeContainer?: ElementRef<HTMLDivElement>

private youtubePlayer?: YT.Player
private youtubePollRef: ReturnType<typeof setInterval> | null = null
```

## Template

```
div.looper-execution

  @if (loadState() === 'error')
    div.looper-error
      p-message severity="error" {{ 'exercise.looper.execution.load_error' | translate }}
      p-button [label]: 'exercise.looper.execution.retry' | translate icon="pi pi-refresh" (onClick): retryLoad()

  @else
    div.looper-header
      span.segment-counter  {{ selectedIndex() + 1 }} / {{ segments.length }}
      span.segment-title  {{ segmentLabel() }}
      @if (bpm)
        span.bpm-reference  {{ bpm }} bpm

    div.player-area
      @if (loadState() === 'loading')
        p-progressspinner [strokeWidth]="'3'" styleClass="player-loading-spinner"
      }

      @switch (mediaSource.origin === 'youtube' ? 'youtube' : mediaSource.mediaKind)
        @case ('youtube')
          div.media-frame [class.hidden]="loadState() !== 'ready'"
            div #youtubeContainer.youtube-container
        @case ('video')
          div.media-frame [class.hidden]="loadState() !== 'ready'"
            video #mediaEl.native-media
              [src]="mediaSource.url" [controls]="false" playsinline
              (loadedmetadata)="onMediaReady()" (error)="onMediaError()" (timeupdate)="onNativeTimeUpdate()"
        @case ('audio')
          div.audio-placeholder [class.hidden]="loadState() !== 'ready'"
            i.pi.pi-volume-up.audio-icon
            span.audio-filename  {{ filenameFrom(mediaSource.url) }}
            audio #mediaEl [src]="mediaSource.url" [controls]="false"
              (loadedmetadata)="onMediaReady()" (error)="onMediaError()" (timeupdate)="onNativeTimeUpdate()"

    div.segment-control-panel
      div.progress-track (click)="onProgressBarClick($event)" (mousedown)="onProgressBarDragStart($event)"
        div.progress-fill [style.width.%]="progressPercent()"
      div.time-readout
        span  {{ formatTime(currentTime()) }} / {{ formatTime(selectedSegment().end) }}

      div.rep-counter
        @if (selectedSegment().repeatCount === 'infinite')
          span  {{ 'exercise.looper.execution.rep_infinite' | translate: { n: repsCompleted() + 1 } }}
        @else
          span  {{ 'exercise.looper.execution.rep_counted' | translate: { current: repsCompleted() + 1, total: selectedSegment().repeatCount } }}

      div.rate-control
        span.rate-label  {{ 'exercise.looper.execution.speed' | translate }}
        p-slider
          [ngModel]="playbackRateOverride()" [ngModelOptions]="{ standalone: true }"
          [min]="0.25" [max]="2"
          [step]="mediaSource.origin === 'youtube' ? null : 0.05"
          (onChange)="onRateChange($event.value)"
        span.rate-value  {{ playbackRateOverride() }}x

      p-button [label]: 'exercise.looper.execution.next_segment' | translate
        icon="pi pi-step-forward" iconPos="right" severity="secondary"
        (onClick): nextSegment()

    div.segment-chip-strip
      @for (seg of segments; track $index)
        button.seg-chip type="button" [class.seg-chip--current]="$index === selectedIndex()"
          (click)="selectSegment($index)"
          {{ seg.label?.trim() || (formatTime(seg.start) + '–' + formatTime(seg.end)) }}
```

`mediaSource.origin === 'youtube'` renders the YouTube container even for `mediaKind` purposes elsewhere in State/Interactions, since YouTube is always video (ADR-0051) — the `@switch` above branches on origin first specifically to route to the IFrame container instead of a native element.

## Interactions

- **`ngOnInit()`**: `selectedIndex.set(0)`, `currentTime.set(segments[0].start)`, `playbackRateOverride.set(segments[0].playbackRate)`.

- **`ngAfterViewInit()`**: if `mediaSource.origin === 'youtube'`, call `initYoutubePlayer()`. Else: the native `<video>`/`<audio>` element is bound directly in the template via `[src]` — wait for its own `(loadedmetadata)`/`(error)` events (`onMediaReady()`/`onMediaError()`). **Implementation note**: this runs from `ngAfterViewInit()`, not `ngOnInit()` — `#youtubeContainer`'s `ElementRef` (a `@ViewChild`) only resolves once the view has initialized, unlike the native path which binds via template events regardless of timing.

- **`initYoutubePlayer()`** (private, async): extracts the video ID from `mediaSource.url` first (any of the 4 accepted formats, ADR-0051) — if it doesn't parse, calls `onMediaError()` and returns immediately, without ever touching the IFrame API. Otherwise `await loadYoutubeIframeApi()` (loads `https://www.youtube.com/iframe_api` once — module-level singleton promise shared with `looper-exercise-form`'s own YouTube preview via `infrastructure/shared/youtube-iframe-api.ts`, checks `window.YT?.Player` first to avoid re-injecting the script tag), then:

  ```ts
  this.youtubePlayer = new YT.Player(this.youtubeContainer!.nativeElement, {
    videoId,
    playerVars: { controls: 0, disablekb: 1, modestbranding: 1, rel: 0, playsinline: 1 },
    events: {
      onReady: () => {
        this.onMediaReady()
        this.youtubePollRef = setInterval(() => {
          if (this.youtubePlayer) this.checkSegmentBoundary(this.youtubePlayer.getCurrentTime())
        }, 200)
      },
      onError: () => this.onMediaError(),
      onStateChange: (e) => this.isPlaying.set(e.data === YT.PlayerState.PLAYING),
    },
  })
  ```

  **Implementation note**: the `setInterval(200ms)` poll (`youtubePollRef`) must start from _inside_ `onReady`, not right after the `new YT.Player(...)` call returns — `getCurrentTime()`/other playback methods aren't reliably callable for a short window even after construction, only once `onReady` actually fires. The poll calls `checkSegmentBoundary(this.youtubePlayer.getCurrentTime())` — the IFrame API exposes no native `timeupdate`-equivalent event, so this poll is the only way to track position and enforce loop boundaries.

- **`onMediaReady()`**: `loadState.set('ready')`; seeks to the selected segment's start (`seekTo(selectedSegment().start)`, see below) so the very first frame shown is already inside the segment, not the recording's actual start. For `youtube` specifically, also calls `youtubePlayer?.pauseVideo()` immediately after — **implementation note**: `seekTo()` resumes playback as a side effect unless the player is already paused, and right after `onReady` it's "cued", not paused, so without this the video would start playing itself the instant it's ready, before "Empezar" is ever pressed.

- **`onMediaError()`**: `loadState.set('error')`.

- **`retryLoad()`**: `loadState.set('loading')`; for `youtube`, clears `youtubePollRef` (if set) before destroying/recreating the player (`youtubePlayer?.destroy()` then `initYoutubePlayer()`) — **implementation note**: skipping this leaks the old poll interval, which keeps running (harmlessly no-op'ing while `youtubePlayer` is briefly `undefined`) until the new player's own `onReady` starts a _second_ interval, double-processing every tick from then on; for native media, resets the element's `src` to itself (forces a reload) via `mediaEl!.nativeElement.load()`.

- **`onNativeTimeUpdate()`** (native `<video>`/`<audio>` only): `currentTime.set(this.mediaEl!.nativeElement.currentTime)`; `checkSegmentBoundary(this.mediaEl!.nativeElement.currentTime)`.

- **`checkSegmentBoundary(time: number)`** — shared by both native and YouTube polling paths:

  ```ts
  const seg = this.selectedSegment()
  this.currentTime.set(Math.min(seg.end, Math.max(seg.start, time)))
  if (time >= seg.end || time < seg.start) {
    // Reached the end of the segment OR the user/API drifted outside its
    // bounds (e.g. a manual scrub past the edge) — either way, the boundary
    // rule is the same: count a rep and loop back to start.
    const reps = this.repsCompleted() + 1
    if (seg.repeatCount !== 'infinite' && reps >= seg.repeatCount) {
      this.nextSegment()
    } else {
      this.repsCompleted.set(reps)
      this.seekTo(seg.start)
    }
  }
  ```

- **`seekTo(seconds: number)`**: `mediaSource.origin === 'youtube'` → `youtubePlayer!.seekTo(seconds, true)`; else → `mediaEl!.nativeElement.currentTime = seconds`.

- **`selectSegment(index: number)`**: `selectedIndex.set(index)`; `repsCompleted.set(0)`; `playbackRateOverride.set(this.segments[index].playbackRate)`; `applyPlaybackRate(this.segments[index].playbackRate)`; `seekTo(this.segments[index].start)`; if `isPlaying()` was true, resumes playback at the new position (native `.play()` / `youtubePlayer.playVideo()`).

- **`nextSegment()`**: `selectSegment((selectedIndex() + 1) % segments.length)` — the modulo wraps back to the first segment after the last (ADR-0051 decision 5), and this same method is what both automatic boundary-driven advancement and the manual "Siguiente segmento" button call.

- **`onRateChange(value: number)`**: `playbackRateOverride.set(value)`; `applyPlaybackRate(value)` — session-only, never written back to `selectedSegment().playbackRate` (ADR-0051 decision 6).

- **`applyPlaybackRate(rate: number)`**: `mediaSource.origin === 'youtube'` → `youtubePlayer!.setPlaybackRate(rate)`; else → `mediaEl!.nativeElement.playbackRate = rate`.

- **`onProgressBarClick(event: MouseEvent)`** / **`onProgressBarDragStart(event: MouseEvent)`**: computes the click/drag-release X position as a fraction of `.progress-track`'s width, maps it to `seg.start + fraction * (seg.end - seg.start)` (clamped to `[seg.start, seg.end]`), calls `seekTo(...)` — does **not** reset `repsCompleted` (a manual scrub within the segment isn't a new repetition).

- **`formatTime(seconds: number): string`**: `` `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` `` — same inline mm:ss pattern already duplicated across the codebase (`template-detail.component.ts`, `practice-history.component.ts`, etc.), not extracted to a shared util, consistent with that existing precedent.

- **`filenameFrom(url: string): string`**: `new URL(url, window.location.origin).pathname.split('/').pop() || url` — best-effort last path segment for display next to the audio icon; falls back to the raw URL if parsing fails (e.g. a malformed `external_url`, not otherwise validated at this layer).

- **`start()`**: `mediaSource.origin === 'youtube'` → `youtubePlayer?.playVideo()`; else → `mediaEl?.nativeElement.play()`.

- **`finish()`**: calls the same pause logic as `pause()`, then `completed.emit(null)` — success criterion is always manual/`free` (ADR-0051 decision 7), confirmed via the shared shell widget, not by this component.

- **`pause()`**: `mediaSource.origin === 'youtube'` → `youtubePlayer?.pauseVideo()`; else → `mediaEl?.nativeElement.pause()`.

- **`resume()`**: same as `start()`.

- **`isPaused()`**: `return !this.isPlaying()`.

- **`ngOnDestroy()`**: `if (youtubePollRef) clearInterval(youtubePollRef)`; `youtubePlayer?.destroy()`.

## Layout

`.looper-execution`: `display: flex; flex-direction: column; height: 100%`.

`.looper-header`: `display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-bottom: 1px solid var(--surface-border); flex-shrink: 0; flex-wrap: wrap` — `.segment-counter` monospace, `.segment-title` flex-grow ellipsis, `.bpm-reference` muted, pushed right (`margin-left: auto`).

`.player-area`: `position: relative; flex: 1; min-height: 200px; display: flex; align-items: center; justify-content: center; background: #000` — black background for the video case (matches how AlphaTab's `.tab-container`/`.gp-tab-container` always sit on white regardless of theme — here it's black, since video content itself defines its own background, not the app's surface).

`.media-frame` (wraps `.youtube-container`/`.native-media`, `[class.hidden]` moved onto it — see below): `position: relative; width: 100%; aspect-ratio: 16 / 9`. **Fix, post-#398**: `new YT.Player()` replaces `#youtubeContainer` with an `<iframe>` created by YouTube's own script, entirely outside Angular's rendering — that iframe never gets the auto-generated `_ngcontent` attribute view encapsulation relies on for scoping, so a normally-scoped rule targeting `.youtube-container` directly (the original `width: 100%; height: 100%` below) silently never matched it. The iframe kept YouTube's raw 640×360 default while `.player-area`'s flex box stretched it to an unrelated aspect ratio, leaving the video content shifted/cropped instead of centered. `.media-frame` is a plain, always-Angular-rendered `<div>` with no competing intrinsic size, so `aspect-ratio` on it behaves predictably regardless of what ends up inside; `.player-area`'s existing `align-items: center; justify-content: center` then centers this correctly-proportioned box within itself. Moving `[class.hidden]` from `#youtubeContainer`/`#mediaEl` onto `.media-frame` is deliberate too, not just incidental: a binding on the div Angular itself keeps rendering is more robust than one on an element YouTube's script might replace.

`.native-media`: `position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain` — fills `.media-frame` completely; properly scoped, no `::ng-deep` needed (never replaced).

`::ng-deep .media-frame .youtube-container`: same fill rule as `.native-media` above, but unscoped — required only because of the iframe-replacement issue described above.

`.audio-placeholder`: `display: flex; flex-direction: column; align-items: center; gap: 12px; color: var(--text-color-secondary)` — `.audio-icon` `font-size: 64px`, `.audio-filename` `font-size: var(--text-sm)`. The underlying `<audio>` element itself stays visually hidden (`display: none` via `.hidden`, not removed from the DOM — its events still need to fire).

`.segment-control-panel`: `display: flex; flex-direction: column; gap: 10px; padding: 16px; border-top: 1px solid var(--surface-border); flex-shrink: 0`.

`.progress-track`: `height: 8px; border-radius: 4px; background: var(--surface-border); cursor: pointer; position: relative`. `.progress-fill`: `height: 100%; border-radius: 4px; background: var(--primary-color); transition: width 0.1s linear`.

`.time-readout`: `font-family: var(--font-mono, monospace); font-size: var(--text-sm); color: var(--text-color-secondary); text-align: right`.

`.rep-counter`: `text-align: center; font-weight: 600; color: var(--text-color)`.

`.rate-control`: `display: flex; align-items: center; gap: 8px` — `.rate-label` muted, `p-slider` `flex: 1`, `.rate-value` monospace fixed-width (`min-width: 40px; text-align: right`).

`.segment-chip-strip`: `display: flex; gap: 6px; overflow-x: auto; padding: 8px 16px; border-top: 1px solid var(--surface-border); flex-shrink: 0` — same convention as `chord-changes-execution`'s `.sequence-strip`.

`.seg-chip`: same visual as `.seq-chip` (`padding: 2px 8px; border-radius: 4px; border: 1px solid var(--surface-border); background: var(--surface-card); font-size: 0.85rem; color: var(--text-color); white-space: nowrap; cursor: pointer`), plus `border: none` reset (it's a `<button>`, not a `<span>` — needs default button styling stripped). `.seg-chip--current`: `background: var(--primary-color); color: var(--primary-color-text, #06202a); border-color: var(--primary-color); font-weight: 700`.

`.looper-error`: `flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 48px 16px`.

## Responsive

| Element               | Mobile (< 480px)                                  | Desktop (≥ 480px)     |
| --------------------- | ------------------------------------------------- | --------------------- |
| `.looper-header`      | `flex-direction: column; align-items: flex-start` | `flex-direction: row` |
| `.bpm-reference`      | `margin-left: 0`                                  | `margin-left: auto`   |
| `.player-area`        | `min-height: 160px`                               | `min-height: 240px`   |
| `.rate-control`       | full width, `.rate-label` on its own line above   | single row            |
| `.segment-chip-strip` | horizontal scroll                                 | horizontal scroll     |

## Loading state

While the media hasn't fired its ready event yet (`loadState() === 'loading'`): `p-progressspinner` centered over `.player-area` (which is already mounted — the `<video>`/`<audio>`/YouTube container elements must exist in the DOM before they can emit their own ready/error events, same reasoning as `spiderwalk-execution`'s AlphaTab container).

## Empty states

Not applicable — a `looper` Exercise always has ≥ 1 Loop Segment, enforced by `looper-exercise-form` (same invariant as Spiderwalk's ≥ 1 Step), so the segment list is never empty in real execution.

## CSS classes (component-scoped)

```css
.looper-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.looper-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--surface-border);
  flex-shrink: 0;
  flex-wrap: wrap;
}
.segment-counter {
  font-family: var(--font-mono, monospace);
  color: var(--text-color-secondary);
}
.segment-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.bpm-reference {
  margin-left: auto;
  color: var(--text-color-secondary);
  font-size: var(--text-sm);
}
.player-area {
  position: relative;
  flex: 1;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000;
}
.media-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
}
.native-media {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
::ng-deep .media-frame .youtube-container {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.hidden {
  display: none;
}
.audio-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--text-color-secondary);
}
.audio-icon {
  font-size: 64px;
}
.audio-filename {
  font-size: var(--text-sm);
}
.player-loading-spinner {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}
.segment-control-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-top: 1px solid var(--surface-border);
  flex-shrink: 0;
}
.progress-track {
  height: 8px;
  border-radius: 4px;
  background: var(--surface-border);
  cursor: pointer;
  position: relative;
}
.progress-fill {
  height: 100%;
  border-radius: 4px;
  background: var(--primary-color);
  transition: width 0.1s linear;
}
.time-readout {
  font-family: var(--font-mono, monospace);
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  text-align: right;
}
.rep-counter {
  text-align: center;
  font-weight: 600;
  color: var(--text-color);
}
.rate-control {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rate-label {
  color: var(--text-color-secondary);
  font-size: var(--text-sm);
}
.rate-control p-slider {
  flex: 1;
}
.rate-value {
  font-family: var(--font-mono, monospace);
  min-width: 40px;
  text-align: right;
}
.segment-chip-strip {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 8px 16px;
  border-top: 1px solid var(--surface-border);
  flex-shrink: 0;
}
.seg-chip {
  border: none;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--surface-card);
  outline: 1px solid var(--surface-border);
  font-size: 0.85rem;
  color: var(--text-color);
  white-space: nowrap;
  cursor: pointer;
}
.seg-chip--current {
  background: var(--primary-color);
  color: var(--primary-color-text, #06202a);
  outline-color: var(--primary-color);
  font-weight: 700;
}
.looper-error {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 48px 16px;
}
@media (max-width: 479px) {
  .looper-header {
    flex-direction: column;
    align-items: flex-start;
  }
  .bpm-reference {
    margin-left: 0;
  }
  .player-area {
    min-height: 160px;
  }
  .rate-control {
    flex-direction: column;
    align-items: stretch;
  }
}
```

## i18n keys

| Key                                      | Spanish                            |
| ---------------------------------------- | ---------------------------------- |
| `exercise.looper.execution.load_error`   | No se pudo cargar el audio/vídeo   |
| `exercise.looper.execution.retry`        | Reintentar                         |
| `exercise.looper.execution.rep_infinite` | Repetición {{n}} — bucle infinito  |
| `exercise.looper.execution.rep_counted`  | Repetición {{current}} / {{total}} |
| `exercise.looper.execution.speed`        | Velocidad                          |
| `exercise.looper.execution.next_segment` | Siguiente segmento                 |

## Validation

Not applicable — execution component, no form fields.
