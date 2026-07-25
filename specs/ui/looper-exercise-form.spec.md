# LooperExerciseForm

## Metadata

- **Type**: page
- **Selector**: `app-looper-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercises/forms/looper-exercise-form.component.ts`
- **Route (create)**: `/exercises/new/looper`
- **Route (edit)**: `/exercises/:id/edit` (when the exercise has `type === 'looper'`)

## Purpose

Create/edit form for a `looper` Exercise: base fields, a Media Source configuration (upload / external URL / YouTube), a media preview with active start/end capture for all 3 origins (`ADR-0052`, extended post-#398 to cover `external_url`/`youtube`, initially `uploaded`-only), and an ordered list of Loop Segments edited via the same compact chip + shared detail panel pattern established for `SpiderwalkDrill` (issue #391, `specs/ui/spiderwalk-drill-form.spec.md`) — no separate library entity, everything lives in this one page (`ADR-0051`).

## Shared component reused: `DurationStepperInputComponent`

Loop Segment `start`/`end` use the existing `app-duration-stepper-input` (`frontend/src/app/infrastructure/shared/duration-stepper-input.component.ts`) — mm:ss stepper already used elsewhere in the app. It currently hardcodes a minimum of 1 second (`Math.max(1, ...)` in both `parse()` and `step()`), which would make `start = 0:00` unreachable. This spec requires generalizing it with `@Input() min = 1` (defaults to today's behavior everywhere else it's used) and passing `[min]="0"` for the `start` field here. `end` keeps the default `min="1"`.

## Payload

```ts
// Discriminated on `origin`, mirroring guitar_pro's `filePath`/`url` split
// (backend/src/infrastructure/entrypoints/routes/exercise.routes.ts,
// `withGuitarProUrl`): the persisted payload for 'uploaded' stores the
// internal `filePath` (needed to delete/replace the file on disk on
// re-upload), never a directly-fetchable URL. The backend computes and adds
// a `url` field to the payload on every read (GET /exercises, GET
// /exercises/:id, POST /exercises/:id/duplicate) via the same
// `storage.buildPublicUrl(filePath)` mechanism, and the upload endpoint's
// own response also includes it immediately (see Interactions) — so the
// frontend always has a ready-to-use `url` to play/preview from, without
// ever computing it itself. 'external_url'/'youtube' have no file and no
// derivation: `url` is stored as typed, verbatim.
type LooperMediaSource =
  | {
      origin: 'uploaded'
      mediaKind: 'audio' | 'video'
      filePath: string
      url?: string /* added by the backend on read/upload, never sent by the client */
    }
  | { origin: 'external_url'; mediaKind: 'audio' | 'video'; url: string }
  | { origin: 'youtube'; mediaKind: 'video'; url: string }

interface LooperLoopSegment {
  label: string | null
  start: number // seconds
  end: number // seconds, always > start (clamped inline, see Interactions)
  repeatCount: number | 'infinite'
  playbackRate: number // 0.25–2, default 1
}

interface LooperPayloadV1 {
  version: 1
  mediaSource: LooperMediaSource
  segments: LooperLoopSegment[] // always ≥ 1, enforced here (see Validation)
}
```

## State

```ts
exercise = signal<Exercise | null>(null)
isEditMode = computed(() => exercise() !== null)
isTouched = signal(false)
loading = signal(false)
loadError = signal(false)

form = new FormGroup({ ...createBaseExerciseFormControls() }) // base fields only — Media Source and segments are plain signals, same convention as spiderwalk-drill-form's `steps`
private readonly formValue = toSignal(form.valueChanges, { initialValue: form.getRawValue() })

// ── Media Source ──
mediaOrigin = signal<'uploaded' | 'external_url' | 'youtube'>('uploaded')
mediaKind = signal<'audio' | 'video'>('video') // ignored/forced 'video' when mediaOrigin() === 'youtube'; sensible pre-selected default, still an explicit, changeable value per ADR-0051

private stagedFile = signal<File | null>(null) // 'uploaded' origin, create mode or re-upload in edit mode
private existingFilePath = signal('') // 'uploaded' origin, already-saved internal path (edit mode, no new file staged) — sent back verbatim on save, never shown
private existingUploadedFilename = signal('') // display only, derived from existingFilePath
fileDisplayName = computed(() => this.stagedFile()?.name || this.existingUploadedFilename() || null)

// ── Media preview (ADR-0052, extended to all 3 origins post-#398) ──
private existingUrl = signal('') // 'uploaded' origin — the real, backend-computed url (ADR-0051 decision 8), previously received in fillFromExercise() and silently discarded; now kept for playback
private stagedFileBlobUrl = signal<string | null>(null) // URL.createObjectURL(stagedFile()) — see setStagedFile()
// 'uploaded'/'external_url' share this — 'youtube' is handled separately below via its own IFrame player.
previewUrl = computed<string | null>(() => {
  if (mediaOrigin() === 'external_url') return isValidHttpUrl(externalUrlText()) ? externalUrlText() : null
  return this.stagedFileBlobUrl() ?? (this.existingUrl() || null)
})

externalUrlText = signal('') // 'external_url' origin — plain ngModel-bound text
youtubeUrlText = signal('') // 'youtube' origin — plain ngModel-bound text
youtubeUrlError = signal(false) // true when youtubeUrlText() doesn't match any of the 4 accepted formats, set onBlur

// 'youtube' origin preview — signal-based viewChild (not @ViewChild) so an
// effect() can react to it appearing/disappearing as mediaOrigin() switches.
private previewYoutubeContainer = viewChild<ElementRef<HTMLDivElement>>('previewYoutubeContainer')
private previewYoutubePlayer?: YT.Player
private previewYoutubeVideoId: string | null = null

hasMediaSource = computed(() => {
  switch (this.mediaOrigin()) {
    case 'uploaded': return !!this.stagedFile() || !!this.existingFilePath()
    case 'external_url': return isValidHttpUrl(this.externalUrlText())
    case 'youtube': return extractYoutubeVideoId(this.youtubeUrlText()) !== null
  }
})

// ── Loop Segments (same shape/behavior as SpiderwalkDrillFormComponent's steps/selectedStepIndex/selectedStep) ──
segments = signal<LooperLoopSegment[]>([])
selectedSegmentIndex = signal<number | null>(null)
selectedSegment = computed<LooperLoopSegment | null>(() => {
  const idx = selectedSegmentIndex()
  const list = segments()
  return idx !== null && idx < list.length ? list[idx] : null
})

canSave = computed(() => {
  formValue()
  return form.valid && hasMediaSource() && segments().length > 0
})

pendingValidations = computed<ValidationItem[]>(() => {
  formValue()
  if (!isTouched()) return []
  const items: ValidationItem[] = []
  if (!form.controls.name.value?.trim())
    items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
  if (form.controls.difficulty.value == null)
    items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
  if (!form.controls.categoryIds.value?.length)
    items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
  if (!hasMediaSource())
    items.push({ key: 'validation.looper.media_source_required', fieldId: 'media-source-section' })
  if (youtubeUrlError())
    items.push({ key: 'validation.looper.youtube_url_invalid', fieldId: 'youtube-url' })
  if (segments().length === 0)
    items.push({ key: 'validation.looper.segments_required', fieldId: '' })
  return items
})

route = inject(ActivatedRoute)
router = inject(Router)
exerciseService = inject(ExerciseService)
attachmentService = inject(AttachmentService)
bookRefService = inject(BookReferenceService)
looperMediaService = inject(LooperMediaService) // new service, mirrors GuitarProFileService
messageService = inject(MessageService)
t = inject(TranslateService)

@ViewChild('baseFields') private baseFields?: ExerciseFormBaseFieldsComponent
@ViewChild('fileInput') private fileInputRef?: ElementRef<HTMLInputElement>
@ViewChild('previewMediaEl') private previewMediaEl?: ElementRef<HTMLVideoElement | HTMLAudioElement>
```

`isValidHttpUrl(value)`: `try { const u = new URL(value); return u.protocol === 'http:' || u.protocol === 'https:' } catch { return false }`.

`extractYoutubeVideoId(value)`: matches `watch?v=`, `youtu.be/`, `embed/`, `shorts/` (ADR-0051's 4 accepted formats) via regex, returns the extracted ID or `null` if none match.

## Template

### Page shell

Uses the shared `app-form-page-shell` (`frontend/src/app/infrastructure/shared/form-page-shell.component.ts`), same as every other exercise form: back button, dynamic title (`[titleText]="isEditMode() ? (exercise()?.name ?? null) : null"`, `titleKey="exercise.looper.new_title"`), Guardar button (skeleton while `loading()`), validation bar. `contentWidth="fluid"`.

```
app-form-page-shell
  [titleText]: isEditMode() ? (exercise()?.name ?? null) : null
  titleKey="exercise.looper.new_title"
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="exercise.load_error"
  contentWidth="fluid"
  [showSaveButton]: true
  [canSave]: canSave()
  [saveTooltip]: pendingValidations()[0]?.key | translate
  [validationItems]: pendingValidations()
  (back): navigateBack()
  (save): onSave()

  ng-template formPageShellContent
    // Base fields + Media Source section + Loop Segments section, see below
```

### Base fields

```
app-exercise-form-base-fields #baseFields
  [form]: form
  [exerciseId]: exercise()?.id ?? null
  [exerciseToFill]: exercise()
  (touched): isTouched.set(true)
```

### Section: Origen del medio

```
p-card [header]: 'exercise.looper.section_media' | translate

  div.field
    label → 'exercise.looper.origin_label' | translate
    p-selectbutton id="media-source-section"
      [options]: [
        { value: 'uploaded',     label: 'exercise.looper.origin.uploaded' },
        { value: 'external_url', label: 'exercise.looper.origin.external_url' },
        { value: 'youtube',      label: 'exercise.looper.origin.youtube' },
      ]
      optionLabel="label" optionValue="value"
      [ngModel]: mediaOrigin() [ngModelOptions]: { standalone: true }
      (onChange): onOriginChange($event.value)
      ng-template #item let-opt → opt.label | translate

  @if (mediaOrigin() !== 'youtube')
    div.field
      label → 'exercise.looper.media_kind_label' | translate
      p-selectbutton
        [options]: [
          { value: 'video', label: 'exercise.looper.media_kind.video' },
          { value: 'audio', label: 'exercise.looper.media_kind.audio' },
        ]
        optionLabel="label" optionValue="value"
        [ngModel]: mediaKind() [ngModelOptions]: { standalone: true }
        (onChange): mediaKind.set($event.value); isTouched.set(true)
        ng-template #item let-opt → opt.label | translate

  @switch (mediaOrigin())
    @case ('uploaded')
      div.field
        label for="looper-file" → 'exercise.looper.file_label' | translate
        div.file-row
          input #fileInput id="looper-file" type="file"
            [attr.accept]: mediaKind() === 'audio' ? '.mp3,.wav,.m4a' : '.mp4,.mov,.webm'
            (change): onFileSelected($event)
          @if (fileDisplayName())
            span.file-name → fileDisplayName()
        @if (isTouched() && !hasMediaSource())
          p-message severity="error" → 'validation.looper.media_source_required' | translate

    @case ('external_url')
      div.field
        label for="looper-external-url" → 'exercise.looper.external_url_label' | translate
        input pInputText id="looper-external-url" type="url" style="width:100%"
          [ngModel]: externalUrlText() [ngModelOptions]: { standalone: true }
          [placeholder]: 'exercise.looper.external_url_placeholder' | translate
          (ngModelChange): externalUrlText.set($event); isTouched.set(true)
        @if (isTouched() && !hasMediaSource())
          span.error-text → 'validation.looper.media_source_required' | translate

    @case ('youtube')
      div.field
        label for="youtube-url" → 'exercise.looper.youtube_url_label' | translate
        input pInputText id="youtube-url" type="url" style="width:100%"
          [ngModel]: youtubeUrlText() [ngModelOptions]: { standalone: true }
          [placeholder]: 'exercise.looper.youtube_url_placeholder' | translate
          (ngModelChange): youtubeUrlText.set($event); isTouched.set(true)
          (blur): youtubeUrlError.set(!!youtubeUrlText() && extractYoutubeVideoId(youtubeUrlText()) === null)
        @if (youtubeUrlError())
          span.error-text → 'validation.looper.youtube_url_invalid' | translate
```

### Section: Loop Segments

Identical structure to `spiderwalk-drill-form.spec.md`'s chip list + detail panel (`.step-chip-list` → here `.segment-chip-list`, same CSS Grid sizing algorithm via `ResizeObserver`, same `cdkDropList`/`cdkDrag` reordering, same "only one selected at a time" rule) — reusing that exact mechanism, not reinventing it. Differences are only in chip content and panel fields:

```
p-card [header]: 'exercise.looper.section_segments' | translate

  // ── Media preview (ADR-0052, extended to all 3 origins) — 'uploaded'/
  // 'external_url' share the same native <video>/<audio> element via
  // previewUrl(); 'youtube' embeds its own IFrame player ──
  div.preview-section
    @switch (mediaOrigin())
      @case ('youtube')
        @if (hasMediaSource())
          div.preview-frame
            div #previewYoutubeContainer.preview-player

          div.preview-actions
            p-button severity="secondary" size="small" icon="pi pi-map-marker"
              [label]: 'exercise.looper.preview.mark_start' | translate
              [disabled]: selectedSegment() === null
              (onClick): markStartHere()
            p-button severity="secondary" size="small" icon="pi pi-map-marker"
              [label]: 'exercise.looper.preview.mark_end' | translate
              [disabled]: selectedSegment() === null
              (onClick): markEndHere()
        @else
          p-message severity="info" → 'exercise.looper.preview.empty_youtube' | translate
      @default
        @if (previewUrl(); as url)
          @if (mediaKind() === 'video')
            div.preview-frame
              video #previewMediaEl.preview-player [src]="url" controls
          @else
            audio #previewMediaEl.preview-player-audio [src]="url" controls

          div.preview-actions
            p-button severity="secondary" size="small" icon="pi pi-map-marker"
              [label]: 'exercise.looper.preview.mark_start' | translate
              [disabled]: selectedSegment() === null
              (onClick): markStartHere()
            p-button severity="secondary" size="small" icon="pi pi-map-marker"
              [label]: 'exercise.looper.preview.mark_end' | translate
              [disabled]: selectedSegment() === null
              (onClick): markEndHere()
        @else
          p-message severity="info" → (mediaOrigin() === 'external_url' ? 'exercise.looper.preview.empty_url' : 'exercise.looper.preview.empty') | translate

  div.segment-chip-list #segmentChipList
    [style.grid-template-columns]: 'repeat(' + chipColumns() + ', ' + chipWidthPx() + 'px)'
    cdkDropList cdkDropListOrientation="mixed" (cdkDropListDropped): onSegmentDropped($event)

    @for (seg of segments(); track $index; let i = $index)
      button.segment-chip cdkDrag [class.segment-chip--selected]: selectedSegmentIndex() === i
        [style.width.px]: chipWidthPx()
        [attr.aria-label]: 'exercise.looper.segment.select' | translate: { number: i + 1 }
        (click): selectSegment(i)

        span.segment-chip__label
          {{ seg.label?.trim() || (formatTime(seg.start) + '–' + formatTime(seg.end)) }}
          ·
          {{ seg.repeatCount === 'infinite' ? '∞' : (seg.repeatCount + 'x') }}

        button.segment-chip__remove type="button"
          [attr.aria-label]: 'exercise.looper.segment.remove' | translate
          (click): removeSegment(i, $event)
          i.pi.pi-times

    button.segment-chip.segment-chip--add type="button"
      [style.width.px]: chipWidthPx()
      [attr.aria-label]: 'exercise.looper.segment.add' | translate
      (click): addSegment()
      i.pi.pi-plus

  @if (selectedSegment(); as seg)
    div.segment-detail-panel
      div.segment-detail-panel__header
        span.segment-detail-panel__title
          → 'exercise.looper.segment.panel_title' | translate: { number: selectedSegmentIndex()! + 1 }
        p-button [text] severity="secondary" size="small" icon="pi pi-times"
          [label]: 'exercise.looper.segment.remove' | translate
          (onClick): removeSegment(selectedSegmentIndex()!, $event)

      div.field
        label for="seg-label" → 'exercise.looper.segment.label_field' | translate
        input pInputText id="seg-label" style="width:100%"
          [ngModel]: seg.label ?? '' [ngModelOptions]: { standalone: true }
          [placeholder]: 'exercise.looper.segment.label_placeholder' | translate
          (ngModelChange): onSegmentLabelChange($event)

      div.segment-detail-panel__times
        div.field
          label → 'exercise.looper.segment.start_field' | translate
          app-duration-stepper-input [seconds]: seg.start [min]="0" [stepSeconds]="1"
            (secondsChange): onSegmentStartChange($event)
        div.field
          label → 'exercise.looper.segment.end_field' | translate
          app-duration-stepper-input [seconds]: seg.end [min]="1" [stepSeconds]="1"
            (secondsChange): onSegmentEndChange($event)

      div.field
        label → 'exercise.looper.segment.repeat_field' | translate
        div.repeat-row
          p-toggleswitch [ngModel]: seg.repeatCount === 'infinite' [ngModelOptions]: { standalone: true }
            (ngModelChange): onSegmentInfiniteToggle($event)
          span → 'exercise.looper.segment.infinite_label' | translate
          p-inputnumber [ngModel]: seg.repeatCount === 'infinite' ? null : seg.repeatCount
            [ngModelOptions]: { standalone: true } [min]="1" [disabled]: seg.repeatCount === 'infinite'
            (onInput): onSegmentRepeatCountChange($event)

      div.field
        label → 'exercise.looper.segment.rate_field' | translate
        div.rate-row
          p-slider [ngModel]: seg.playbackRate [ngModelOptions]: { standalone: true }
            [min]="0.25" [max]="2" [step]: mediaOrigin() === 'youtube' ? null : 0.05
            (onChange): onSegmentRateChange($event.value)
          span.rate-value → seg.playbackRate + 'x'

  @if (isTouched() && segments().length === 0)
    span.error-text → 'validation.looper.segments_required' | translate
```

## Interactions

- **`ngOnInit()`**: if `exerciseInput`/loaded exercise exists → `fillFromExercise(ex)`. Else defaults stand: `mediaOrigin() === 'uploaded'`, `mediaKind() === 'video'`, `segments() === []`, `selectedSegmentIndex() === null`.

- **`fillFromExercise(ex)`**: `const p = ex.payload as LooperPayloadV1`. `mediaOrigin.set(p.mediaSource.origin)`, `mediaKind.set(p.mediaSource.mediaKind)`. If `origin === 'uploaded'`: `existingFilePath.set(p.mediaSource.filePath)`, `existingUploadedFilename.set(p.mediaSource.filePath.split('/').pop() ?? '')`, `existingUrl.set(p.mediaSource.url ?? '')` (ADR-0052 — previously received and discarded, now kept for the preview). If `origin === 'external_url'`: `externalUrlText.set(p.mediaSource.url)`. If `origin === 'youtube'`: `youtubeUrlText.set(p.mediaSource.url)`. `segments.set([...p.segments])`; if non-empty, `selectedSegmentIndex.set(0)`.

- **`onOriginChange(origin)`**: `mediaOrigin.set(origin)`; clears every other origin's own field (`setStagedFile(null)` — see below, also revokes any blob URL — `existingFilePath.set('')`, `existingUploadedFilename.set('')`, `existingUrl.set('')`, `externalUrlText.set('')`, `youtubeUrlText.set('')`, `youtubeUrlError.set(false)`) — switching origin always starts that new origin's input empty, per the decision that origins are mutually exclusive with no carry-over. `isTouched.set(true)`.

- **`onFileSelected(event)`**: `const file = (event.target as HTMLInputElement).files?.[0]`; if none, return. `setStagedFile(file)`; `existingFilePath.set('')`; `existingUploadedFilename.set('')`; `existingUrl.set('')`; `isTouched.set(true)`.

- **`setStagedFile(file: File | null)`** (ADR-0052): if `stagedFileBlobUrl()` is set, `URL.revokeObjectURL(stagedFileBlobUrl()!)` first — a previously-staged file's blob must never leak, whether it's being replaced by a new one or cleared entirely. `stagedFile.set(file)`. `stagedFileBlobUrl.set(file ? URL.createObjectURL(file) : null)`. Called from `onFileSelected()` and from `onOriginChange()`'s reset (in place of the plain `stagedFile.set(...)` calls this component previously made directly).

- **`getPreviewCurrentTime()`** (private, ADR-0052 follow-up): dispatches by origin — `'youtube'` → `previewYoutubePlayer ? Math.floor(previewYoutubePlayer.getCurrentTime()) : null`; else → `previewMediaEl ? Math.floor(previewMediaEl.nativeElement.currentTime) : null`.

- **`markStartHere()`** (ADR-0052): `const idx = selectedSegmentIndex(); const time = getPreviewCurrentTime(); if (idx === null || time === null) return`. `onSegmentStartChange(time)` — reuses the exact same clamp already applied to manual stepper edits, so a captured value can never produce an invalid `end <= start`.

- **`markEndHere()`** (ADR-0052): same shape — `onSegmentEndChange(time)`.

- **`initPreviewYoutubePlayer(container, videoId)`** (private, async, ADR-0052 follow-up): destroys any existing preview player, `await loadYoutubeIframeApi()` (shared with `looper-execution`, `infrastructure/shared/youtube-iframe-api.ts`), then `new YT.Player(container, { videoId, playerVars: { controls: 1, modestbranding: 1, rel: 0, playsinline: 1 }, events: { onReady: () => previewYoutubePlayer?.pauseVideo() } })` — native controls (unlike `looper-execution`'s hidden-controls player), and an immediate pause since `seekTo()`/being freshly cued would otherwise start it playing on its own.

- **`destroyPreviewYoutubePlayer()`** (private, ADR-0052 follow-up): `previewYoutubePlayer?.destroy()`; clears the player and video-id fields.

- Constructor `effect()` (ADR-0052 follow-up): reads `previewYoutubeContainer()` and derives `videoId` from `mediaOrigin() === 'youtube' ? extractYoutubeVideoId(youtubeUrlText()) : null`. If either is missing, `destroyPreviewYoutubePlayer()`. If `videoId` is unchanged from the currently-shown one, no-op. Otherwise `initPreviewYoutubePlayer(container.nativeElement, videoId)`. Runs on every `youtubeUrlText()` keystroke — harmless, since an incomplete URL just yields no `videoId` (a teardown, not a recreate) until a full one lands.

- **`addSegment()`**: `const current = segments(); const last = current[current.length - 1]`. New segment: `last ? { label: null, start: last.end, end: last.end + 10, repeatCount: last.repeatCount, playbackRate: last.playbackRate } : { label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }` — mirrors `SpiderwalkDrillFormComponent.addStep()`'s "copy from the previous entry, sensible fallback when empty" convention. `segments.set([...current, newSegment])`; `selectedSegmentIndex.set(current.length)`; `isTouched.set(true)`.

- **`removeSegment(index, event)`**: `event.stopPropagation()`. Reselection logic identical to `SpiderwalkDrillFormComponent.removeStep()`: if the removed segment was selected — empty list → `selectedSegmentIndex.set(null)`; else if a segment now occupies `index` → `selectedSegmentIndex.set(index)`; else (`index` was the last) → `selectedSegmentIndex.set(segments().length - 1)`. If a different, earlier segment was removed, decrement `selectedSegmentIndex` by 1 to keep pointing at the same logical segment. `isTouched.set(true)`.

- **`selectSegment(index)`**: `if (selectedSegmentIndex() === index) return` (no-op, re-selecting). Else `selectedSegmentIndex.set(index)`; seeks the preview to the newly-selected segment's start (ADR-0052 decision 6 — playback then continues normally past its `end`, no auto-loop): `'youtube'` → `previewYoutubePlayer?.seekTo(start, true)`; else → `previewMediaEl.nativeElement.currentTime = start` if it exists.

- **`onSegmentDropped(event: CdkDragDrop<LooperLoopSegment[]>)`**: identical to `SpiderwalkDrillFormComponent.onStepDropped()` — capture `const selected = selectedSegment()` (object reference) before reordering, `moveItemInArray`, then `if (selected) selectedSegmentIndex.set(segments().indexOf(selected))` to keep the panel pinned to the same segment across the reorder. `isTouched.set(true)`.

- **`onSegmentLabelChange(value: string)`**: updates `segments()[selectedSegmentIndex()!].label = value.trim() || null`. `isTouched.set(true)`.

- **`onSegmentStartChange(seconds: number)`**: `const seg = segments()[selectedSegmentIndex()!]`; if `seconds >= seg.end`, also bump `end` to `seconds + 1` in the same update (clamp, per the confirmed "never allow an invalid state" rule) — else leave `end` untouched. `isTouched.set(true)`.

- **`onSegmentEndChange(seconds: number)`**: `const seg = segments()[selectedSegmentIndex()!]`; if `seconds <= seg.start`, ignore the change entirely (the `app-duration-stepper-input` visually reverts via its own `ngOnChanges` re-sync, since the signal never actually updated) — else set `end = seconds`. `isTouched.set(true)`.

- **`onSegmentInfiniteToggle(value: boolean)`**: sets `repeatCount = value ? 'infinite' : 3` (3 is a sensible re-entry default, matching `addSegment()`'s own default) on the selected segment. `isTouched.set(true)`.

- **`onSegmentRepeatCountChange(event: InputNumberInputEvent)`**: `const value = typeof event.value === 'number' ? Math.max(1, event.value) : 1`; sets `repeatCount = value` on the selected segment (only reachable when the toggle is off, per the disabled input). `isTouched.set(true)`.

- **`onSegmentRateChange(value: number)`**: sets `playbackRate = value` on the selected segment — this IS persisted (unlike the live session-only override in `looper-execution`, this is the saved default itself, being edited directly). `isTouched.set(true)`.

- **`formatTime(seconds)`**: same inline mm:ss formatter as `looper-execution.spec.md`.

- **`initSegmentChipListResizeObserver()` / `recomputeChipGrid()`**: identical to `spiderwalk-drill-form.spec.md`'s (same `GAP`/`PREFERRED_WIDTH` constants, same "always a multiple of 4 columns" algorithm) — reused verbatim, renamed for this list.

- **`navigateBack()`**: `router.navigate(['/exercises'])`.

- **`ngOnDestroy()`**: `chipListResizeObserver?.disconnect()` (implied by "identical to `spiderwalk-drill-form.spec.md`", made explicit here); `if (stagedFileBlobUrl()) URL.revokeObjectURL(stagedFileBlobUrl()!)` (ADR-0052 — a staged file's blob URL must never outlive the component); `destroyPreviewYoutubePlayer()` (ADR-0052 follow-up).

- **`onSave()`**:
  1. `isTouched.set(true)`; if `!canSave()` return.
  2. `const base = extractBaseExercisePayload(form)`.
  3. Build `mediaSource` for the current `mediaOrigin()`: `external_url` → `{ origin: 'external_url', mediaKind: mediaKind(), url: externalUrlText() }`; `youtube` → `{ origin: 'youtube', mediaKind: 'video', url: youtubeUrlText() }`; `uploaded` (no new file staged) → `{ origin: 'uploaded', mediaKind: mediaKind(), filePath: existingFilePath() }`. `uploaded` **with** a new staged file has no valid `filePath` yet — resolved in steps 4/5 below, mirroring `guitar-pro-exercise-form`'s two-step flow (the upload's storage path depends on the exercise's own id, which doesn't exist until after creation in create mode).
  4. **Edit mode**: if `stagedFile()` is set, first `const uploaded = await looperMediaService.upload(exercise()!.id, stagedFile())` (returns `{ filePath, originalFilename, url }`, same shape as `GuitarProFileService.upload()`) and use `{ origin: 'uploaded', mediaKind: mediaKind(), filePath: uploaded.filePath }` as `mediaSource`. Then `exerciseService.update(exercise()!.id, { ...base, type: 'looper', payload: { version: 1, mediaSource, segments: segments() } })`.
  5. **Create mode**: `const created = await exerciseService.create({ ...base, type: 'looper', payload: { version: 1, mediaSource: mediaOrigin() === 'uploaded' ? { origin: 'uploaded', mediaKind: mediaKind(), filePath: '' } : mediaSource, segments: segments() } })` — `uploaded` starts with an empty `filePath` placeholder, same reasoning as `guitar-pro-exercise-form`. If `mediaOrigin() === 'uploaded'`: `const uploaded = await looperMediaService.upload(created.id, stagedFile()!)`, then `exerciseService.update(created.id, { payload: { version: 1, mediaSource: { origin: 'uploaded', mediaKind: mediaKind(), filePath: uploaded.filePath }, segments: segments() } })`. Then uploads staged attachments (`baseFields?.getStagedFiles()`) and buffered book references (`baseFields?.getBufferedBookRefs()`), identical to every other exercise form's create path.
  6. On success: `router.navigate(['/exercises'])`.
  7. On error (any step): `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('exercise.save_error') })`.

## Layout

### Page structure

Same as every other exercise form: the shell's content area (`contentWidth="fluid"`) provides the outer padding and stacks sections with `gap: 24px` inside it.

### Section: Origen del medio (p-card)

Column of `.field` blocks (`display: flex; flex-direction: column; gap: 6px`), same as `guitar-pro-exercise-form`'s own fields. `.file-row`: `display: flex; align-items: center; gap: 12px; flex-wrap: wrap`. `.file-name`: `font-size: var(--text-sm); color: var(--text-color)`.

### Section: Loop Segments (p-card)

`.segment-chip-list`: identical CSS/sizing algorithm to `spiderwalk-drill-form.spec.md`'s `.step-chip-list` (`display: grid`, dynamic `grid-template-columns` via `ResizeObserver`, `justify-content: center`, `gap: 8px`, `max-height: 420px; overflow-y: auto`).

`.segment-chip`: same visual base as `.step-chip` (padding, border, `cursor: pointer`, `text-align: center`, ellipsis overflow) — `.segment-chip__label` shows two lines' worth of content (label/range + rep count) via `white-space: normal; line-height: 1.2` (unlike Spiderwalk's single-line chip, since a Loop Segment's label can be longer free text rather than a fixed 4-field abbreviation).

`.segment-detail-panel`: same as `.step-detail-panel` (`border: 1px solid var(--surface-border); border-radius: 8px; padding: 16px; margin-top: 16px`). `.segment-detail-panel__header`: `display: flex; align-items: center; justify-content: space-between`. `.segment-detail-panel__times`: `display: flex; gap: 16px` — two `.field` blocks side by side, each wrapping one `app-duration-stepper-input`.

`.repeat-row`: `display: flex; align-items: center; gap: 10px` — toggle, label, then the `p-inputnumber` (`width: 100px`).

`.rate-row`: `display: flex; align-items: center; gap: 8px` — `p-slider` `flex: 1`, `.rate-value` monospace (`min-width: 40px; text-align: right`).

### Media preview (ADR-0052, extended to all 3 origins — see follow-up fix below)

`.preview-section`: `display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px` — sits above `.segment-chip-list` inside the same Loop Segments `p-card`.

`.preview-frame` (video kind and `youtube`, wraps `.preview-player`): `position: relative; width: 100%; max-width: 480px; aspect-ratio: 16 / 9; margin: 0 auto; background: #000; border-radius: 4px; overflow: hidden` — establishes a real, 16:9-locked box that Angular fully controls, centered in the card. **Fix, post-#406**: `new YT.Player()` replaces `#previewYoutubeContainer` with an `<iframe>` created by YouTube's own script, entirely outside Angular's rendering — that iframe never gets the auto-generated `_ngcontent` attribute view encapsulation relies on for scoping, so a normally-scoped rule targeting it directly silently never matched (confirmed: the iframe kept YouTube's raw 640×360 default while the old approach — `width: 100%; max-height: 240px` directly on `.preview-player` — stretched its box to an unrelated aspect ratio, leaving the video content shifted/cropped instead of centered). `.preview-frame` sidesteps this: it's a plain, always-Angular-rendered `<div>` with no competing intrinsic size, so `aspect-ratio` on it behaves predictably regardless of what ends up inside.

`::ng-deep .preview-frame .preview-player`: `position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain` — fills `.preview-frame` completely, for both the native `<video>` (properly scoped already, but the rule is written unscoped so the exact same declaration also reaches the youtube-replaced `<iframe>`) and the iframe case. `::ng-deep` is required only because of the iframe-replacement issue above; using it for the native case too avoids two near-duplicate rules.

`.preview-player-audio` (audio): `width: 100%` — the native audio control bar, no extra box/icon around it (unlike `looper-execution`'s hidden-controls audio placeholder — this player keeps its native controls, ADR-0052 decision 3, and a native audio bar is already self-explanatory). Not wrapped in `.preview-frame` — there's no video frame to lock an aspect ratio on.

`.preview-actions`: `display: flex; gap: 8px` — the two `p-button`s side by side.

## Responsive

| Element                        | Mobile (< 768px)                                        | Desktop (≥ 768px)                                          |
| ------------------------------ | ------------------------------------------------------- | ---------------------------------------------------------- |
| Shell content                  | `padding: 0 0 32px`                                     | `padding: 24px`                                            |
| `.segment-chip-list` columns   | still computed dynamically, always multiple of 4, min 4 | same algorithm, naturally more columns on wider containers |
| `.segment-detail-panel__times` | `flex-direction: column`                                | `flex-direction: row`                                      |
| `.repeat-row`, `.rate-row`     | `flex-wrap: wrap`                                       | single row                                                 |
| `.preview-actions`             | `flex-direction: column; align-items: stretch`          | `flex-direction: row`                                      |

## Loading state

Edit mode: while `loading()` is true, `app-form-page-shell` shows its built-in skeleton and replaces the Guardar button with its own skeleton. On `loadError()`: the shell shows `p-message severity="error"` with `exercise.load_error`. Neither is implemented by this component — both live once, inside the shell.

## Empty states

- **No Loop Segments yet** (new exercise, before the first `addSegment()`): the chip list shows only the `+` add-chip; no detail panel (nothing selected); `validation.looper.segments_required` blocks Guardar. The preview player itself is unaffected by this — it can already be playing before any segment exists (ADR-0052 decision 5); only the two "Marcar" buttons stay disabled.
- **`mediaOrigin() === 'uploaded'` with no file staged/existing**: `.file-row` shows only the empty `<input type="file">`, no `.file-name`; `validation.looper.media_source_required` blocks Guardar. The preview section shows `p-message severity="info"` with `exercise.looper.preview.empty` in place of the player (`previewUrl()` is `null`).
- **`mediaOrigin() === 'external_url'` with no (or invalid) URL typed**: preview section shows `exercise.looper.preview.empty_url` in place of the player (`previewUrl()` is `null`).
- **`mediaOrigin() === 'youtube'` with no (or invalid) URL typed**: preview section shows `exercise.looper.preview.empty_youtube` in place of the IFrame player (`hasMediaSource()` is `false`).

## CSS classes (component-scoped)

```css
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.error-text {
  color: var(--danger-color);
  font-size: var(--text-sm);
}
.file-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.file-name {
  font-size: var(--text-sm);
  color: var(--text-color);
}
.segment-chip-list {
  display: grid;
  justify-content: center;
  gap: 8px;
  padding: 4px;
  max-height: 420px;
  overflow-y: auto;
}
.segment-chip {
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 16px 8px 10px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  cursor: pointer;
  font-size: var(--text-sm);
  color: var(--text-color);
  text-align: center;
  overflow: hidden;
}
.segment-chip__label {
  white-space: normal;
  line-height: 1.2;
}
.segment-chip:hover:not(.segment-chip--selected) {
  border-color: var(--primary-color);
}
.segment-chip--selected {
  border: 2px solid var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
}
.segment-chip--add {
  color: var(--text-color-secondary);
  border-style: dashed;
}
.segment-chip__remove {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 10px;
  height: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-color-secondary);
  cursor: pointer;
}
/* transform: scale(), not font-size, controls the icon's visual size — a
   browser's "minimum font size" accessibility setting clamps any
   font-based size up to that minimum regardless of a smaller font-size we
   ask for, but a transform is applied after text layout and isn't subject
   to that clamp. Matches SpiderwalkDrill's .step-chip__remove exactly
   (issue #391) — fixed post-#406 to stop looking heavier/bigger than it. */
.segment-chip__remove i {
  transform: scale(0.55);
}
.segment-chip__remove:hover {
  color: var(--danger-color);
  background: var(--surface-hover);
}
.segment-detail-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
  padding: 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}
.segment-detail-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.segment-detail-panel__title {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.segment-detail-panel__times {
  display: flex;
  gap: 16px;
}
.repeat-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.repeat-row p-inputnumber {
  width: 100px;
}
.rate-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rate-row p-slider {
  flex: 1;
}
.rate-value {
  font-family: var(--font-mono, monospace);
  min-width: 40px;
  text-align: right;
}
.preview-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}
.preview-frame {
  position: relative;
  width: 100%;
  max-width: 480px;
  aspect-ratio: 16 / 9;
  margin: 0 auto;
  background: #000;
  border-radius: 4px;
  overflow: hidden;
}
::ng-deep .preview-frame .preview-player {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.preview-player-audio {
  width: 100%;
}
.preview-actions {
  display: flex;
  gap: 8px;
}
@media (max-width: 767px) {
  .segment-detail-panel__times {
    flex-direction: column;
  }
  .preview-actions {
    flex-direction: column;
    align-items: stretch;
  }
  .repeat-row,
  .rate-row {
    flex-wrap: wrap;
  }
}
```

## i18n keys

| Key                                         | Spanish                                          |
| ------------------------------------------- | ------------------------------------------------ |
| `exercise.looper.new_title`                 | Nuevo ejercicio — Looper                         |
| `exercise.looper.section_media`             | Origen del medio                                 |
| `exercise.looper.origin_label`              | Origen                                           |
| `exercise.looper.origin.uploaded`           | Subida                                           |
| `exercise.looper.origin.external_url`       | URL externa                                      |
| `exercise.looper.origin.youtube`            | YouTube                                          |
| `exercise.looper.media_kind_label`          | Tipo de medio                                    |
| `exercise.looper.media_kind.audio`          | Audio                                            |
| `exercise.looper.media_kind.video`          | Vídeo                                            |
| `exercise.looper.file_label`                | Fichero                                          |
| `exercise.looper.external_url_label`        | URL del fichero                                  |
| `exercise.looper.external_url_placeholder`  | https://tu-servidor/...                          |
| `exercise.looper.youtube_url_label`         | URL de YouTube                                   |
| `exercise.looper.youtube_url_placeholder`   | https://www.youtube.com/watch?v=...              |
| `exercise.looper.section_segments`          | Loop Segments                                    |
| `exercise.looper.segment.select`            | Seleccionar segmento {{number}}                  |
| `exercise.looper.segment.panel_title`       | Segmento {{number}}                              |
| `exercise.looper.segment.remove`            | Eliminar segmento                                |
| `exercise.looper.segment.add`               | Añadir segmento                                  |
| `exercise.looper.segment.label_field`       | Etiqueta                                         |
| `exercise.looper.segment.label_placeholder` | Ej: Estribillo                                   |
| `exercise.looper.segment.start_field`       | Inicio                                           |
| `exercise.looper.segment.end_field`         | Fin                                              |
| `exercise.looper.segment.repeat_field`      | Repeticiones                                     |
| `exercise.looper.segment.infinite_label`    | Bucle infinito                                   |
| `exercise.looper.segment.rate_field`        | Velocidad por defecto                            |
| `exercise.looper.preview.empty`             | Sube un fichero para ver el preview              |
| `exercise.looper.preview.empty_url`         | Introduce una URL para ver el preview            |
| `exercise.looper.preview.empty_youtube`     | Introduce una URL de YouTube para ver el preview |
| `exercise.looper.preview.mark_start`        | Marcar inicio aquí                               |
| `exercise.looper.preview.mark_end`          | Marcar fin aquí                                  |
| `validation.looper.media_source_required`   | Configura el origen del medio                    |
| `validation.looper.youtube_url_invalid`     | La URL de YouTube no es válida                   |
| `validation.looper.segments_required`       | Añade al menos un Loop Segment                   |
| `exercise.load_error`                       | Error al cargar el ejercicio                     |
| `exercise.save_error`                       | Error al guardar el ejercicio                    |
| `action.save`                               | Guardar                                          |
| `action.back`                               | Volver                                           |

## Validation

Items for `<app-validation-summary>`, visible when `isTouched() && !canSave()`:

| Key                                       | fieldId                | Condición                         |
| ----------------------------------------- | ---------------------- | --------------------------------- |
| `validation.exercise.name_required`       | `field-name`           | `form.controls.name` invalid      |
| `validation.exercise.difficulty_required` | `field-difficulty`     | `form.controls.difficulty` null   |
| `validation.exercise.categories_required` | `field-categories`     | `form.controls.categoryIds` empty |
| `validation.looper.media_source_required` | `media-source-section` | `!hasMediaSource()`               |
| `validation.looper.youtube_url_invalid`   | `youtube-url`          | `youtubeUrlError()`               |
| `validation.looper.segments_required`     | —                      | `segments().length === 0`         |
