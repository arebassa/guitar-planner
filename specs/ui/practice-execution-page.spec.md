# Practice Execution Page

## Metadata

- **Type**: page
- **Selector**: `app-practice-execution-page`
- **File**: `frontend/src/app/infrastructure/practices/practice-execution-page.component.ts`
- **Route**: `/practices/:id/execute`

## Purpose

Full-screen focused execution of a Practice: shows one PlannedExercise at a time, renders its type-specific content, drives the success criterion widget, and records the Execution.

> **Fully dynamic (ADR-0042, completed #299-#309)**: `practice-execution-page` no longer has a hardcoded `@if (type === 'x')` chain per exercise type. Every `ExerciseType` plugin (`free`, `strumming`, `scales`, `repertoire`, `fretboard_notes`, `fretboard_sweep`, `chord_changes`, `chord_progression`, `degree_changes`, `sight_reading`) sets `executionComponent`, and the page resolves it dynamically from `ExerciseTypeRegistryService` — see `## Dynamic execution path` below. The page holds no per-type knowledge, imports none of the 10 execution components directly, and carries no legacy scaffolding (`isSelfCompletingExercise`, `fretboardCompleted`, `finishRequest` — all removed in #309). The `[exercise-content]` projection has exactly two branches: `@if (hasDynamicExecutionComponent())` (always true today, since every type has migrated) and a generic `@else` fallback (defensive only — reached if a type is ever registered without an `executionComponent`). **Everything below `## Template` describing a per-type `@if` chain, an in-page criterion `@switch`, or `hasTypeContent()` predates the plugin-registry execution model and no longer matches the real template** — the success-criterion widget lives in the shared `ExerciseExecutionShellComponent` (`frontend/src/app/infrastructure/shared/exercise-execution-shell.component.ts`), and each type's practice content is rendered entirely by its own `executionComponent`. Treat the `## State`, `## Dynamic execution path`, and `## Interactions` sections as authoritative; treat the rest of `## Template` as historical background only.

## Prerequisites

Before implementing, apply these model changes:

1. **Frontend domain model** (`frontend/src/app/domain/practice.ts`): replace `snapshotSuccessCriterion: string | null` with `snapshotSuccessCriteria: SuccessCriterionPayload | null`. Add the type:
   ```ts
   export interface SuccessCriterionPayload {
     version: 1
     type: 'free' | 'bpm_target' | 'repetitions' | 'consecutive_repetitions'
     content?: string // free only
     bpm?: number // bpm_target only
     count?: number // repetitions / consecutive_repetitions only
   }
   ```
2. **UserSettings domain model**: add `keybindings: ExecutionKeybindings | null` to the UserSettings interface. Add the type:
   ```ts
   export interface ExecutionKeybindings {
     increment: string // default: 'Space'
     reset: string // default: 'r'
     fail: string // default: 'f'
     register: string // default: 'Enter'
     skip: string // default: 's'
   }
   ```
3. **DB migration**: `ALTER TABLE "UserSettings" ADD COLUMN "keybindings" JSONB;`
4. **Frontend domain model** (`frontend/src/app/domain/practice.ts`, ADR-0067): add `plannedDurationMode: 'timed' | 'indefinite'` to `PlannedExercise` (mirrors the backend field — see `CONTEXT.md`'s **Planned Exercise**). `templateId: string | null` already exists on `Practice` — no change needed there. Add `preStartCountdownSeconds: number` to `Practice` too (mirrors the backend field — see `CONTEXT.md`'s **Pre-Start Countdown**).

## State

- `practice = signal<Practice | null>(null)` — loaded from API by practice id
- `loading = signal(true)` — true until API responds
- `error = signal<string | null>(null)` — set on API failure
- `currentExercise = computed<PlannedExercise | null>(() => practice()?.plannedExercises.find(pe => pe.state === 'pending') ?? null)` — first pending PlannedExercise
- `doneCount = computed<number>(() => practice()?.plannedExercises.filter(pe => pe.state !== 'pending').length ?? 0)`
- `totalCount = computed<number>(() => practice()?.plannedExercises.length ?? 0)`
- `progressPercent = computed<number>(() => totalCount() === 0 ? 0 : Math.round(doneCount() / totalCount() * 100))`
- `elapsedSeconds = signal(0)` — increments every second while `in_progress`
- `formattedElapsed = computed<string>` — `MM:SS` from `elapsedSeconds()`
- `restCountdown = signal(0)` — seconds remaining in rest period
- `restTotal = signal(0)` — total rest seconds (for ring percentage calculation)
- `restRingPercent = computed<number>(() => restTotal() === 0 ? 0 : restCountdown() / restTotal() * 100)`
- `bottomPanelExpanded = signal(false)`
- `showFinishDialog = signal(false)`
- `rating = signal(0)` — 1–5; 0 means not yet selected
- `actualBpm = signal<number | null>(null)`
- `criteriaMet = signal<boolean | null>(null)`
- `execNotes = signal<string | null>(null)`
- `repCount = signal(0)` — ephemeral counter for `repetitions` and `consecutive_repetitions` criterion types
- `criterionReached = computed<boolean>` — true when `repCount()` >= criterion target
- `checklistResults = signal<{ text: string; met: boolean }[] | null>(null)` — persisted per-item results for `checklist` type; reset to null on each new exercise
- `exerciseElapsedSeconds = signal(0)` — the current exercise's active time in whole seconds, sampled from `ActiveTimeStopwatch` every 250 ms (issue #544), which is its only source; `0` on each new exercise
- `exerciseCountdownSeconds = computed<number>(() => { const pe = currentExercise(); if (!pe || pe.plannedDurationMode === 'indefinite') return 0; return Math.max(0, pe.plannedDurationSeconds - exerciseElapsedSeconds()) })` — seconds remaining for current exercise; always `0` when `indefinite` (ADR-0067 — see the Quick Practice behavior note below, not just a display concern)
- `exerciseCountdownFormatted = computed<string>` — `MM:SS` from `exerciseCountdownSeconds()`
- `exerciseTimerExpired = computed<boolean>(() => { const pe = currentExercise(); if (!pe || pe.plannedDurationMode === 'indefinite') return false; return exerciseElapsedSeconds() >= pe.plannedDurationSeconds })` — true when planned time has elapsed; always `false` when `indefinite`, so the metronome-mute side effect this drives elsewhere (`metronomeRunning`) never fires for an untimed exercise
- `overallRating = signal(0)` — for finish dialog (optional, 0 = not set)
- `overallNotes = signal<string | null>(null)` — for finish dialog
- `keybindings = signal<ExecutionKeybindings>(DEFAULT_KEYBINDINGS)` — loaded from UserSettings; falls back to defaults if null
- `practiceService = inject(PracticeService)`
- `userSettingsService = inject(UserSettingsService)`
- `router = inject(Router)`
- `route = inject(ActivatedRoute)`

`DEFAULT_KEYBINDINGS`:

```ts
const DEFAULT_KEYBINDINGS: ExecutionKeybindings = {
  increment: 'Space',
  reset: 'r',
  fail: 'f',
  register: 'Enter',
  skip: 's',
}
```

### Dynamic execution path (ADR-0042)

- `exerciseTypeRegistry = inject(ExerciseTypeRegistryService)`
- `hasDynamicExecutionComponent = computed(() => !!exerciseTypeRegistry.resolve(currentExercise()?.snapshotExerciseType)?.executionComponent)` — true for every real exercise type today (all 10 have migrated); false only for an exercise whose `snapshotExerciseType` isn't registered in the plugin registry at all
- `dynamicExecutionHost = viewChild('dynamicExecutionHost', { read: ViewContainerRef })` — anchor `<ng-container #dynamicExecutionHost>`, only present in the template while `hasDynamicExecutionComponent()` and not yet completed
- `dynamicExecutionCompleted = signal(false)` — set when the dynamically-created component emits `completed`; reset to `false` by `resetForm()` and whenever a new PlannedExercise starts
- `dynamicComponentRef: ComponentRef<ExerciseExecutionComponent> | null`, `dynamicComponentExerciseId: string | null`, `dynamicComponentSub: Subscription | null` — internal bookkeeping, not template-bound

**Constructor effect**: watches `currentExercise()` + `dynamicExecutionHost()`. When the current exercise's type has an `executionComponent` and it hasn't already been created for this exact PlannedExercise (`dynamicComponentExerciseId !== pe.id`), destroys any previous instance, resets `dynamicExecutionCompleted`, creates the new component via `host.createComponent(executionComponent)`, sets `payload`/`bpm`/`keybindings`, and subscribes to `completed` to set `dynamicExecutionCompleted.set(true)`. When the type has no `executionComponent` (defensive only — no real type reaches this today) or there is no current exercise, destroys any live dynamic component instead.

**Shell wiring**: `<app-exercise-execution-shell [showDoneButton]="!hasDynamicExecutionComponent() || dynamicExecutionCompleted()">`. The shell's own "Hecho" button is hidden entirely while practicing. Once the dynamic component emits `completed`, "Hecho" reappears and `onDoneClicked()` calls `registerExecution()` directly on the next click — there is no longer a `finishRequest` counter or an `isSelfCompletingExercise` check in between; every type behaves identically.

**Finish/pause controls (ADR-0044)**: `ExerciseExecutionComponent` requires `finish(): void` and accepts optional `pause?()/resume?()/isPaused?()`. Rather than each type rendering its own finish button, the shell renders one generic "Terminar" button and one generic pause/resume icon button in its footer, next to "Saltar" — wired generically here, not per type:

- `dynamicComponentRef = signal<ComponentRef<ExerciseExecutionComponent> | null>(null)` — was a plain field; a signal so template bindings that read `.instance` stay reactive across component swaps.
- `executionPaused = signal(false)` — reset to `false` whenever a new dynamic component is created.
- `showPauseExecutionButton = computed(() => hasDynamicExecutionComponent() && !dynamicExecutionCompleted() && !!instance?.pause && !!instance?.resume)` — the pause button only renders for components that actually implement the optional pause contract.
- `onFinishExecution()`: calls `dynamicComponentRef()?.instance.finish()`.
- `onPauseToggleExecution()`: toggles `executionPaused` and calls `instance.pause()`/`instance.resume()` accordingly; no-ops if the instance has neither.
- Shell bindings: `[showFinishButton]="hasDynamicExecutionComponent() && !dynamicExecutionCompleted()"`, `[showPauseButton]="showPauseExecutionButton()"`, `[paused]="executionPaused()"`, `(finish)="onFinishExecution()"`, `(pauseToggle)="onPauseToggleExecution()"`.

**Active time (issue #544)**: `ActiveTimeStopwatch` drives both the countdown and the recorded `durationSeconds`. It starts on activation (after any Pre-Start Countdown), freezes while either the header's or the exercise's own Pausar is on, and stops when `completed` or `sessionEnded` (a type's own results screen) fires. Once the planned time is up the countdown stays at `00:00` while the stopwatch keeps counting. No extra UI. The session counter (`elapsedSeconds`) is separate.

**Content projection**: inside `[exercise-content]`, the first branch is `@if (hasDynamicExecutionComponent())`: while `!dynamicExecutionCompleted()`, only `<ng-container #dynamicExecutionHost>` renders (the component fills it via `createComponent`); once completed, the standard rating/notes form renders (stars, BPM actual input if the exercise has a BPM target, notes editor, book references, error message). The `@else` branch is a generic, type-agnostic fallback rendering the same rating/notes form directly — reachable only if a type is ever registered without an `executionComponent`.

**Unified Exercise Start + Pre-Start Countdown (issue #386, ADR-0049)**: `ExerciseExecutionComponent` now also requires `start(): void`. The shell renders one generic "Empezar" button (see `exercise-execution-shell.component.ts`'s own spec section below) instead of each type gating its own timer/quiz in `ngOnInit()`.

- `exerciseStarted = signal(false)` — reset alongside `maximized` in the same id-change effect (same pattern: tracks `currentExercise()?.id`, not object identity). Bound to the shell's `[started]` input.
- No exercise time elapses before "Empezar" is pressed (the stopwatch hasn't started).
- `onStartClicked()`: if the resolved `preStartCountdownSeconds > 0`, shows the full-screen `<app-start-countdown-overlay>` first; otherwise calls `activateExercise()` directly. That value is resolved once, right after the practice loads: when `practice.templateId` is set, fetched via `TemplateService.getOne(practice.templateId)` (defaulting to `0` on fetch failure) — the pre-ADR-0067 path, unchanged; when `templateId` is `null` (Quick Practice), read directly off `practice.preStartCountdownSeconds` — no fetch, no Template to ask (see the Quick Practice behavior note below).
- `activateExercise()`: sets `exerciseStarted.set(true)` and calls `dynamicComponentRef()?.instance.start()`.
- `preStartCountdownActive`/`preStartCountdownRemaining`/`preStartCountdownTotal` signals drive the overlay; a `setInterval` ticks every second, calling `activateExercise()` when it reaches zero. `skipPreStartCountdown()` (tap-to-skip on the overlay) stops the interval and calls `activateExercise()` immediately.
- Shell bindings: `[started]="exerciseStarted()"`, `(start)="onStartClicked()"`.
- Overlay rendered at the top level of the template (sibling of the shell, not nested inside it) so it can be a true full-viewport fixed overlay: `@if (preStartCountdownActive()) { <app-start-countdown-overlay [remaining]="preStartCountdownRemaining()" [total]="preStartCountdownTotal()" (skip)="skipPreStartCountdown()" /> }`.

**Quick Practice behavior (ADR-0067)**: this page has no separate Quick Practice component — it's the same execution shell, driven by data. See `CONTEXT.md`'s **Quick Practice**.

- `isQuickPractice = computed(() => practice()?.templateId === null)`.
- Pre-Start Countdown: `practice.preStartCountdownSeconds` (new field, set from the duration dialog's toggle, default `0` = disabled) is read directly when `isQuickPractice()` — see `onStartClicked()` above and `CONTEXT.md`'s **Pre-Start Countdown**.
- The exercise-timer display (`exercise-timer` in the header, see Template) is omitted entirely — not just visually zeroed — whenever `currentExercise()?.plannedDurationMode === 'indefinite'`: `@if (currentExercise()!.plannedDurationMode === 'timed') { span.exercise-timer ... }`. A Quick Practice's single Planned Exercise is `indefinite` only when the user picked "sin límite" in the pre-execution duration modal (`quick-practice-duration-dialog`) — one picked a fixed preset/custom duration still shows the normal countdown, same as any Template-generated exercise.
- The header's "Terminar" button (opens the Finish dialog with an overall Practice rating — see Interactions/Layout below) is hidden entirely when `isQuickPractice()`: wrapped in `@if (!isQuickPractice())` at both call sites (sticky header, "all-done" panel) rather than a new shell input, since it's this page's own top-bar button, not the shell's. A single-exercise Quick Practice has no scenario where "end the session early, rate it overall" makes sense on top of Terminar the one exercise — see Interactions' `registerExecution()`/`skipExercise()` for what replaces it.
- **Auto-start, no second "Empezar" (feedback after shipping ADR-0067)**: the duration dialog's own "Empezar" already is the moment of intent to start — requiring a _second_ "Empezar" click on this page, just to dismiss the Unified Exercise Start gate (ADR-0049), was pure friction for a session that is by definition one exercise. The constructor effect that creates the dynamic execution component (see "registry-driven execution component" above) now also calls `onStartClicked()` itself, exactly once, the instant that component exists — guarded by a private `hasAutoStartedQuickPractice` flag so it never re-fires (Quick Practice only ever has one exercise, but the guard is explicit rather than assumed). This still shows the Pre-Start Countdown overlay first if one was configured — `onStartClicked()` is the same method a real click would have called, unaware of who invoked it. Template-generated Practices are unaffected: the guard is `isQuickPractice()`, and the effect is a no-op for them beyond component creation, same as before.
- **No Saltar (feedback after shipping ADR-0067)**: `ExerciseExecutionShellComponent` gained `@Input() showSkipButton = true` (default preserves existing Template-based behavior), wrapping its footer's "Saltar" button in `@if (showSkipButton)`. This page binds `[showSkipButton]="!isQuickPractice()"`. With only one exercise and Terminar always leading to a rating, a separate "give up without rating" action added a button competing with Terminar for the same "I'm done with this" decision, without adding a distinct enough outcome to justify it. The `skip` keybinding (`kb.skip`, default `'s'`) is also disabled for Quick Practice in `onKeydown()` — hiding the button but leaving the shortcut live would just be a back door around the same decision. `skipExercise()`'s own Quick-Practice auto-complete branch (see Interactions) is kept as correct dead code, not deleted — nothing currently reaches it, but it's exactly what should happen if something ever does.

## Template

> **ADR-0067 delta, not reflected in the pseudocode below**: the `span.exercise-timer` block (Exercise header, Section 1) only renders when `currentExercise()!.plannedDurationMode === 'timed'` — omitted entirely for `indefinite`. The "Terminar" `p-button` (both occurrences, sticky header and "All done") and the entire Finish dialog block are only reachable when `!isQuickPractice()`. See State's "Quick Practice behavior (ADR-0067)" note and Interactions' `autoCompleteQuickPractice()` for the authoritative behavior — this Template section predates both and was never rewritten for them, consistent with the "historical background only" caveat above.

### Loading state

```
@if loading()
  div.execution-skeleton
    div.execution-skeleton__header
    div.execution-skeleton__card
      p-skeleton height="32px" width="60%"
      p-skeleton height="20px" width="40%"
      p-skeleton height="120px"
      p-skeleton height="48px"

@else if error()
  div.execution-error
    p-message severity="error"
      [value]: 'execution.loading.error' | translate
    p-button [text]
      label: 'execution.loading.error_action' | translate
      (onClick): router.navigate(['/practices'])
```

### Main execution screen

```
@else if practice()
  div.execution-page
    ── Sticky header ──────────────────────────────────────────
    div.execution-header
      div.execution-header__progress
        p-progressbar
          [value]: progressPercent()
          [showValue]: false
        span.progress-text
          i18n: 'execution.progress'  ← interpolated: doneCount() + '/' + totalCount()

      div.execution-header__timer
        span.timer  ← formattedElapsed()

      div.execution-header__actions
        @if practice().state === 'in_progress'
          p-button [outlined]
            label: 'execution.pause' | translate
            icon: 'pi pi-pause'
            (onClick): pause()
        @else if practice().state === 'paused'
          p-button [outlined]
            label: 'execution.resume' | translate
            icon: 'pi pi-play'
            (onClick): resume()
        p-button [severity: 'secondary']
          label: 'execution.finish' | translate
          icon: 'pi pi-stop'
          (onClick): showFinishDialog.set(true)

    ── Paused banner ──────────────────────────────────────────
    @if practice().state === 'paused'
      div.paused-banner
        span: 'execution.paused_banner' | translate

    ── Content area ───────────────────────────────────────────
    div.execution-content

      ── Rest card ────────────────────────────────────────────
      @if restCountdown() > 0
        div.rest-card
          div.rest-ring
            svg.rest-ring__svg [viewBox: '0 0 120 120']
              circle.rest-ring__track [cx: 60] [cy: 60] [r: 54]
              circle.rest-ring__fill
                [cx: 60] [cy: 60] [r: 54]
                [style.stroke-dashoffset]: ringDashOffset()
                [class.rest-ring__fill--warning]: restCountdown() <= 5
            span.rest-ring__number  ← restCountdown()
          h2.rest-title: 'execution.rest.title' | translate
          @if nextExercise()
            p.rest-next
              'execution.rest.next' | translate  ← interpolated with nextExercise()!.snapshotExerciseName
          p-button [text]
            label: 'execution.rest.skip' | translate
            (onClick): skipRest()

      ── Exercise card ─────────────────────────────────────────
      @else if currentExercise()
        div.exercise-card

          ── Section 1: Exercise header ────────────────────────
          div.exercise-card__header
            div.exercise-card__title-row
              h2.exercise-title  ← currentExercise()!.snapshotExerciseName
              span.exercise-category  ← currentExercise()!.snapshotCategoryName
            @if currentExercise()!.snapshotVariationName
              p.exercise-variation
                'execution.exercise.variation' | translate  ← interpolated with snapshotVariationName
            div.exercise-meta
              span.exercise-difficulty
                'execution.exercise.difficulty' | translate  ← snapshotDifficulty
              @if currentExercise()!.snapshotBpm || currentExercise()!.snapshotVariationBpm
                span.exercise-bpm
                  'execution.exercise.bpm' | translate  ← snapshotVariationBpm ?? snapshotBpm
              span.exercise-timer
                [class.exercise-timer--expired]: exerciseTimerExpired()
                ← exerciseCountdownFormatted()

          ── Section 2: Type-specific content (ExerciseRenderer) ──
          ─ Rendered by the ExerciseType plugin's screen renderer ─
          ─ Only visible when the type has displayable content     ─
          @if hasTypeContent(currentExercise()!)
            div.exercise-card__type-content
              ─ delegate to ExerciseTypeRegistry renderer component ─

          ── Section 3: Success criterion widget ──────────────────
          @if currentExercise()!.snapshotSuccessCriteria
            div.exercise-card__criterion
              h3.criterion-title: 'execution.criterion.title' | translate

              @switch currentExercise()!.snapshotSuccessCriteria!.type

                @case 'free'
                  div.criterion-free
                    div.criterion-free__content
                      [innerHTML]: currentExercise()!.snapshotSuccessCriteria!.content
                    label.criterion-free__check
                      p-checkbox
                        [(ngModel)]: criteriaMetBool
                        [binary]: true
                      span: 'execution.criterion.free.met' | translate

                @case 'bpm_target'
                  div.criterion-bpm
                    p.criterion-bpm__label
                      'execution.criterion.bpm_target.label' | translate  ← bpm value
                    @if actualBpm() !== null
                      p.criterion-bpm__result
                        [class.criterion-bpm__result--met]: actualBpm()! >= currentExercise()!.snapshotSuccessCriteria!.bpm!
                        [class.criterion-bpm__result--not-met]: actualBpm()! < currentExercise()!.snapshotSuccessCriteria!.bpm!
                        @if actualBpm()! >= snapshotSuccessCriteria.bpm!
                          'execution.criterion.bpm_target.met' | translate
                        @else
                          'execution.criterion.bpm_target.not_met' | translate

                @case 'repetitions'
                  div.criterion-counter
                    [class.criterion-counter--reached]: criterionReached()
                    p.criterion-counter__target
                      'execution.criterion.repetitions.target' | translate  ← count value
                    div.criterion-counter__display
                      span.criterion-counter__value  ← repCount()
                      span.criterion-counter__separator  /
                      span.criterion-counter__goal  ← snapshotSuccessCriteria.count
                    @if criterionReached()
                      p.criterion-counter__reached-msg: 'execution.criterion.repetitions.reached' | translate
                    div.criterion-counter__buttons
                      p-button [rounded] severity="primary"
                        icon: 'pi pi-plus'
                        aria-label: keybindingLabel('increment')
                        (onClick): incrementRep()
                      p-button [rounded] severity="secondary"
                        icon: 'pi pi-refresh'
                        aria-label: keybindingLabel('reset')
                        (onClick): resetRep()

                @case 'consecutive_repetitions'
                  div.criterion-counter criterion-counter--consecutive
                    [class.criterion-counter--reached]: criterionReached()
                    p.criterion-counter__target
                      'execution.criterion.consecutive.target' | translate  ← count value
                    div.criterion-counter__display
                      span.criterion-counter__value  ← repCount()
                      span.criterion-counter__separator  /
                      span.criterion-counter__goal  ← snapshotSuccessCriteria.count
                    @if criterionReached()
                      p.criterion-counter__reached-msg: 'execution.criterion.consecutive.reached' | translate
                    div.criterion-counter__buttons
                      p-button [rounded] severity="primary"
                        icon: 'pi pi-plus'
                        aria-label: keybindingLabel('increment')
                        (onClick): incrementRep()
                      p-button [rounded] severity="danger"
                        label: 'execution.criterion.consecutive.fail' | translate
                        aria-label: keybindingLabel('fail')
                        (onClick): failRep()
                      p-button [rounded] severity="secondary"
                        icon: 'pi pi-refresh'
                        aria-label: keybindingLabel('reset')
                        (onClick): resetRep()

                @case 'checklist'
                  app-criteria-list-execution
                    [items]: currentExercise()!.snapshotSuccessCriteria!.items
                    (result): onChecklistResult($event)

          ── Section 4: Execution form ─────────────────────────
          div.exercise-card__form

            ─ Rating ─────────────────────────────────────────
            div.form-rating
              label.form-label: 'execution.form.rating' | translate
              div.star-row
                @for star of [1,2,3,4,5]; track star
                  button.star-btn
                    [class.star-btn--active]: rating() >= star
                    (click): rating.set(star)
                    aria-label: star.toString()
                    ★
              @if rating() > 0
                span.rating-label: 'execution.form.rating_labels.' + rating() | translate

            ─ Actual BPM (only when exercise or variation has BPM) ─
            @if currentExercise()!.snapshotBpm || currentExercise()!.snapshotVariationBpm
              div.form-field
                label.form-label: 'execution.form.actual_bpm' | translate
                p-inputnumber
                  [(ngModel)]: actualBpmValue
                  [showButtons]: true
                  buttonLayout: 'horizontal'
                  [step]: 5
                  [min]: 20
                  [max]: 400
                  incrementButtonIcon: 'pi pi-plus'
                  decrementButtonIcon: 'pi pi-minus'

            ─ Notes ──────────────────────────────────────────
            div.form-field
              label.form-label: 'execution.form.notes' | translate
              p-textarea
                [(ngModel)]: execNotesValue
                [rows]: 2
                [autoResize]: true
                placeholder: 'execution.form.notes_placeholder' | translate

          ── Section 5: Actions ────────────────────────────────
          div.exercise-card__actions
            p-button [primary]
              label: 'execution.action.register' | translate
              [disabled]: rating() === 0
              (onClick): registerExecution()
            p-button [text] severity="secondary"
              label: 'execution.action.skip' | translate
              (onClick): skipExercise()

      ── All done ──────────────────────────────────────────────
      @else
        div.all-done
          p.all-done__message: 'execution.all_done.message' | translate
          p-button [primary]
            label: 'execution.all_done.action' | translate
            (onClick): showFinishDialog.set(true)

    ── Bottom panel ───────────────────────────────────────────
    div.bottom-panel
      [class.bottom-panel--expanded]: bottomPanelExpanded()
      div.bottom-panel__handle
        (click): bottomPanelExpanded.update(v => !v)
        span.bottom-panel__summary
          ← doneCount() + '/' + totalCount() · currentExercise()?.snapshotExerciseName
        span.bottom-panel__chevron
          [class.pi-chevron-up]: bottomPanelExpanded()
          [class.pi-chevron-down]: !bottomPanelExpanded()
      @if bottomPanelExpanded()
        div.bottom-panel__content
          @for pe of practice()!.plannedExercises; track pe.id
            div.pe-row
              [class.pe-row--pending]: pe.state === 'pending'
              [class.pe-row--performed]: pe.state === 'performed'
              [class.pe-row--skipped]: pe.state === 'skipped'
              [class.pe-row--not-performed]: pe.state === 'not_performed'
              span.pe-row__name  ← pe.snapshotExerciseName
              span.pe-row__state: 'execution.list.state.' + pe.state | translate
              @if pe.execution
                span.pe-row__rating  ← '★' + pe.execution.rating

    ── Finish dialog ──────────────────────────────────────────
    p-dialog
      [visible]: showFinishDialog()
      (visibleChange): showFinishDialog.set($event)
      header: 'execution.finish_dialog.title' | translate
      [modal]: true
      [style]: { width: '480px' }

      div.finish-dialog__body
        @if pendingCount() > 0
          p-message severity="warn"
            [value]: 'execution.finish_dialog.pending_warning' | translate  ← interpolated with pendingCount()

        div.form-field
          label.form-label: 'execution.finish_dialog.overall_rating' | translate
          div.star-row
            @for star of [1,2,3,4,5]; track star
              button.star-btn
                [class.star-btn--active]: overallRating() >= star
                (click): overallRating.set(star)
                ★

        div.form-field
          label.form-label: 'execution.finish_dialog.notes' | translate
          p-textarea
            [(ngModel)]: overallNotesValue
            [rows]: 3
            [autoResize]: true

      ng-template pTemplate="footer"
        p-button [text] severity="secondary"
          label: 'execution.finish_dialog.cancel' | translate
          (onClick): showFinishDialog.set(false)
        p-button [primary]
          label: 'execution.finish_dialog.confirm' | translate
          (onClick): completePractice()
```

## Interactions

- **ngOnInit()**:
  1. Load `keybindings` from `userSettingsService.get()`. If `settings.keybindings` is null, keep `DEFAULT_KEYBINDINGS`.
  2. Load practice: `practiceService.getById(route.snapshot.params['id'])`. On success: `practice.set(result); loading.set(false)`. On error: `error.set('...'); loading.set(false)`.
  3. Start a single `setInterval` at 1 s. On each tick: if `practice()?.state === 'in_progress'`, increment both `elapsedSeconds` and `exerciseElapsedSeconds`.
  4. If `practice().startedAt` is set, initialize `elapsedSeconds` from it.
  5. Register `(keydown)` listener on `document` (desktop only — skip if `window.ontouchstart !== undefined`). Map events to: `increment → incrementRep()`, `reset → resetRep()`, `fail → failRep()`, `register → registerExecution()`, `skip → skipExercise()`. The key values are read from `keybindings()`.

- **ngOnDestroy()**: clear all intervals; remove `keydown` listener.

- **pause()**: `practiceService.pause(practice()!.id)` → `practice.update(p => ({ ...p, state: 'paused' }))`.

- **resume()**: `practiceService.resume(practice()!.id)` → `practice.update(p => ({ ...p, state: 'in_progress' }))`.

- **incrementRep()**: `repCount.update(n => n + 1)`. No cap — the user may exceed target.

- **resetRep()**: `repCount.set(0)`.

- **failRep()**: only for `consecutive_repetitions`. `repCount.set(0)`.

- **registerExecution()**: guard: `if (rating() === 0) return`. Call `practiceService.execute(practice()!.id, currentExercise()!.id, { rating: rating(), actualBpm: actualBpm(), criteriaMet: resolveCriteriaMet(), notes: execNotes(), checklistResults: checklistResults() })`. On success: `practice.set(result)`. Reset form signals to initial values including `checklistResults.set(null)`. Reset `exerciseElapsedSeconds` to 0. If more exercises remain (`currentExercise() !== null` after update), start rest using rest duration from `practice().template` (fallback: 30 seconds). **Otherwise (ADR-0067)**: if `isQuickPractice()`, skip rest entirely and call `autoCompleteQuickPractice()` instead of leaving the Practice `in_progress` awaiting a manual "Terminar" — see below.

- **autoCompleteQuickPractice() (ADR-0067)**: `await practiceService.complete(practice()!.id, { overallRating: null, notes: null })`, then `router.navigate(['/practices/quick'])`. No Finish dialog, no overall rating prompt — redundant with the rating just given to the Quick Practice's one exercise. Called from `registerExecution()` and `skipExercise()` whenever `isQuickPractice() && currentExercise() === null` after the update (i.e. the one Planned Exercise just left `pending`, whether performed or skipped).

- **onChecklistResult(event)**: `criteriaMet.set(event.criteriaMet)`. `checklistResults.set(event.checklistResults)`.

- **resolveCriteriaMet()**: returns `boolean | null` based on criterion type:
  - `free` → value of `criteriaMet()` checkbox
  - `bpm_target` → `actualBpm() !== null ? actualBpm()! >= criterion.bpm! : null`
  - `repetitions` / `consecutive_repetitions` → `criterionReached()`
  - `checklist` → `criteriaMet()` (set by `onChecklistResult`)

- **skipExercise()**: `practiceService.skip(practice()!.id, currentExercise()!.id)` → `practice.set(result)`. Reset form. No rest period after skip. **ADR-0067**: if `isQuickPractice() && currentExercise() === null` after the update, call `autoCompleteQuickPractice()` (see above) instead of leaving the Practice `in_progress`.

- **skipRest()**: stop rest countdown interval → `restCountdown.set(0)` → `practiceService.endRest(practice()!.id, true)`.

- **startRest(durationSeconds: number)**: `restTotal.set(durationSeconds); restCountdown.set(durationSeconds)`. Start interval that decrements `restCountdown` by 1 each second. When `restCountdown` reaches 0: stop interval → `practiceService.endRest(practice()!.id, false)`.

- **ringDashOffset()**: computed from `restRingPercent()`. Circle circumference = `2 * π * 54 ≈ 339.3`. Returns `339.3 * (1 - restRingPercent() / 100)`.

- **completePractice()**: called from the Finish dialog's confirm button — unreachable for a Quick Practice since that dialog is hidden entirely when `isQuickPractice()` (see State's Quick Practice behavior note). `practiceService.complete(practice()!.id, { overallRating: overallRating() || null, notes: overallNotes() })` → navigate to `/practices`. Sibling method for Quick Practice: `autoCompleteQuickPractice()` (see above) — same service call shape, `overallRating`/`notes` always `null`, navigates to `/practices/quick` instead.

- **keybindingLabel(action: keyof ExecutionKeybindings)**: returns the key string from `keybindings()` for display in `aria-label`. E.g. `'Space'` → shown as `[Space]`.

- **nextExercise()**: computed — first PlannedExercise after `currentExercise()` in order.

- **pendingCount()**: computed — `practice()?.plannedExercises.filter(pe => pe.state === 'pending').length ?? 0`.

## Layout

### Page structure

Single column. No max-width — fills the viewport. `display: flex; flex-direction: column; height: 100vh; overflow: hidden`. The content area (`div.execution-content`) takes remaining height with `flex: 1; overflow-y: auto`. The bottom panel is fixed to the bottom.

### Sticky header

`position: sticky; top: 0; z-index: 100`. Height: 64px desktop, 56px mobile. Three-column flex: `[progress bar] [timer] [buttons]`. Background: `var(--surface-card)`. Border-bottom: `1px solid var(--surface-border)`. Padding: 0 24px desktop, 0 16px mobile.

### Paused banner

Full-width. Background: `var(--warning-color)` at 20% opacity. Color: `var(--warning-color)`. Padding: 8px 24px. Text centered. Font: `--text-sm`, weight 600.

### Exercise card

Max-width 960px (widened from 720px per issue #343 — the previous width left ~360px of unused margin per side on desktop). Margin: 0 auto. Padding: 24px desktop, 16px mobile. Display: flex column with 24px gap between sections.

### Criterion counter widget

Centered. `display: flex; flex-direction: column; align-items: center; gap: 16px`. Counter display: `font-size: var(--text-2xl); font-weight: 700`. Buttons: 48px × 48px desktop, 64px × 64px mobile. Transition to green background when `criterionReached()`.

### Rest card

Centered, max-width 400px, margin 0 auto. Ring: 120px × 120px SVG. Padding: 48px 24px.

### Bottom panel

`position: fixed; bottom: 0; left: 0; right: 0`. Collapsed height: 48px (handle only). Expanded: up to 60% viewport height (desktop) / 80% (mobile). Background: `var(--surface-card)`. Border-top: `1px solid var(--surface-border)`. Transition: `height 0.25s ease`.

### Finish dialog

Width: 480px desktop, `90vw` mobile. Centered modal.

## Responsive

| Element                 | Mobile (< 768px)                            | Desktop (≥ 768px)                          |
| ----------------------- | ------------------------------------------- | ------------------------------------------ |
| Page padding            | 16px                                        | 24px                                       |
| Header height           | 56px                                        | 64px                                       |
| Header layout           | timer top · progress below · buttons in row | three columns (progress · timer · buttons) |
| Exercise card max-width | 100%                                        | 960px centered                             |
| Counter buttons         | 64px × 64px, no keyboard label              | 48px × 48px, aria-label with key           |
| Keyboard shortcuts      | not registered                              | registered on document                     |
| Execution form fields   | stacked vertically                          | rating row · BPM + notes in row            |
| Bottom panel max-height | 80vh                                        | 60vh                                       |
| Finish dialog width     | 90vw                                        | 480px                                      |

## Loading state

While `loading()` is true: show `div.execution-skeleton` with skeleton shapes mimicking header + exercise card (see Template). When `error()` is set: show `p-message severity="error"` with i18n key `execution.loading.error` + a `p-button` "Volver" navigating to `/practices`.

## Empty states

- **All exercises completed** (no pending PlannedExercise, `restCountdown() === 0`): show `div.all-done` with message `execution.all_done.message` and button "Completar práctica".
- **Practice has zero PlannedExercises** (edge case): same `div.all-done` treatment.

## CSS classes (component-scoped)

```css
.execution-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--surface-ground);
}

.execution-header {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 24px;
  height: 64px;
  background: var(--surface-card);
  border-bottom: 1px solid var(--surface-border);
  flex-shrink: 0;
}

.execution-header__progress {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.progress-text {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.execution-header__timer {
  display: flex;
  justify-content: center;
  min-width: 100px;
}

.timer {
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--text-color);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.05em;
}

.execution-header__actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.paused-banner {
  background: color-mix(in srgb, var(--warning-color) 20%, transparent);
  color: var(--warning-color);
  padding: 8px 24px;
  text-align: center;
  font-size: var(--text-sm);
  font-weight: 600;
  flex-shrink: 0;
}

.execution-content {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  padding-bottom: 80px; /* clearance for bottom panel */
}

/* Rest card */
.rest-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  max-width: 400px;
  margin: 48px auto;
  padding: 48px 24px;
}

.rest-ring {
  position: relative;
  width: 120px;
  height: 120px;
}

.rest-ring__svg {
  width: 120px;
  height: 120px;
  transform: rotate(-90deg);
}

.rest-ring__track {
  fill: none;
  stroke: var(--surface-border);
  stroke-width: 8;
}

.rest-ring__fill {
  fill: none;
  stroke: var(--primary-color);
  stroke-width: 8;
  stroke-linecap: round;
  stroke-dasharray: 339.3;
  transition:
    stroke-dashoffset 1s linear,
    stroke 0.3s ease;
}

.rest-ring__fill--warning {
  stroke: var(--warning-color);
}

.rest-ring__number {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--text-color);
  font-variant-numeric: tabular-nums;
}

.rest-title {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--text-color);
  margin: 0;
}

.rest-next {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
  text-align: center;
}

/* Exercise card */
.exercise-card {
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.exercise-card__header {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.exercise-card__title-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}

.exercise-title {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--text-color);
  margin: 0;
}

.exercise-category {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.exercise-variation {
  font-size: var(--text-base);
  color: var(--primary-color);
  margin: 0;
}

.exercise-meta {
  display: flex;
  gap: 16px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  flex-wrap: wrap;
  align-items: center;
}

.exercise-timer {
  font-size: var(--text-sm);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-color-secondary);
  transition: color 0.3s ease;
}

.exercise-timer--expired {
  color: var(--warning-color);
}

/* Type content */
.exercise-card__type-content {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  padding: 16px;
}

/* Criterion */
.exercise-card__criterion {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.criterion-title {
  font-size: var(--text-lg);
  font-weight: 500;
  color: var(--text-color);
  margin: 0;
}

/* Free criterion */
.criterion-free {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.criterion-free__content {
  font-size: var(--text-base);
  color: var(--text-color);
  line-height: 1.5;
}

.criterion-free__check {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: var(--text-base);
}

/* BPM criterion */
.criterion-bpm {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.criterion-bpm__label {
  font-size: var(--text-base);
  font-weight: 500;
  color: var(--text-color);
  margin: 0;
}

.criterion-bpm__result {
  font-size: var(--text-sm);
  font-weight: 600;
  margin: 0;
}

.criterion-bpm__result--met {
  color: var(--success-color);
}
.criterion-bpm__result--not-met {
  color: var(--danger-color);
}

/* Counter criterion */
.criterion-counter {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 8px 0;
  transition: background 0.3s ease;
  border-radius: 8px;
}

.criterion-counter--reached {
  background: color-mix(in srgb, var(--success-color) 10%, transparent);
}

.criterion-counter__target {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
}

.criterion-counter__display {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.criterion-counter__value {
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--text-color);
  font-variant-numeric: tabular-nums;
  min-width: 48px;
  text-align: right;
}

.criterion-counter--reached .criterion-counter__value {
  color: var(--success-color);
}

.criterion-counter__separator {
  font-size: var(--text-xl);
  color: var(--text-color-secondary);
}

.criterion-counter__goal {
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--text-color-secondary);
  font-variant-numeric: tabular-nums;
  min-width: 48px;
}

.criterion-counter__reached-msg {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--success-color);
  margin: 0;
}

.criterion-counter__buttons {
  display: flex;
  gap: 12px;
}

/* Execution form */
.exercise-card__form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-label {
  display: block;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-color-secondary);
  margin-bottom: 6px;
}

.form-rating {
  display: flex;
  flex-direction: column;
}

.star-row {
  display: flex;
  gap: 8px;
}

.star-btn {
  background: none;
  border: none;
  font-size: 28px;
  cursor: pointer;
  color: var(--surface-border);
  transition: color 0.15s ease;
  padding: 4px;
  line-height: 1;
}

.star-btn--active {
  color: var(--primary-color);
}
.star-btn:hover {
  color: var(--primary-color);
}

.rating-label {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin-top: 6px;
  font-style: italic;
}

.form-field {
  display: flex;
  flex-direction: column;
}

/* Actions */
.exercise-card__actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

/* All done */
.all-done {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 64px 24px;
}

.all-done__message {
  font-size: var(--text-xl);
  color: var(--text-color);
  font-weight: 500;
  margin: 0;
}

/* Bottom panel */
.bottom-panel {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--surface-card);
  border-top: 1px solid var(--surface-border);
  transition: height 0.25s ease;
  height: 48px;
  overflow: hidden;
  z-index: 50;
}

.bottom-panel--expanded {
  height: 60vh;
}

.bottom-panel__handle {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  cursor: pointer;
  user-select: none;
}

.bottom-panel__summary {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bottom-panel__content {
  overflow-y: auto;
  max-height: calc(60vh - 48px);
  padding: 8px 0;
}

.pe-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--surface-border);
  font-size: var(--text-sm);
}

.pe-row__name {
  flex: 1;
  color: var(--text-color);
}
.pe-row__state {
  color: var(--text-color-secondary);
  font-size: var(--text-xs);
}
.pe-row__rating {
  color: var(--primary-color);
}

.pe-row--pending {
  opacity: 1;
}
.pe-row--performed {
  opacity: 0.6;
}
.pe-row--skipped {
  opacity: 0.4;
}
.pe-row--not-performed {
  opacity: 0.4;
}

/* Skeleton */
.execution-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
}

.execution-skeleton__header {
  height: 64px;
  background: var(--surface-card);
  border-radius: 8px;
}

.execution-skeleton__card {
  max-width: 960px;
  margin: 0 auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  background: var(--surface-card);
  border-radius: 8px;
}

/* Error */
.execution-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 64px 24px;
}

/* Finish dialog */
.finish-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

@media (max-width: 767px) {
  .execution-header {
    padding: 0 16px;
    height: 56px;
    flex-wrap: wrap;
    gap: 8px;
  }

  .execution-content {
    padding: 16px;
    padding-bottom: 80px;
  }

  .timer {
    font-size: var(--text-xl);
  }

  .exercise-card {
    max-width: 100%;
  }

  .criterion-counter__buttons :deep(.p-button) {
    width: 64px;
    height: 64px;
  }

  .bottom-panel--expanded {
    height: 80vh;
  }

  .bottom-panel__content {
    max-height: calc(80vh - 48px);
  }

  .exercise-card__actions {
    flex-direction: column;
  }

  .exercise-card__actions p-button {
    width: 100%;
  }
}
```

## i18n keys

| Key                                       | Spanish                                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `execution.pause`                         | Pausar                                                                                          |
| `execution.resume`                        | Reanudar                                                                                        |
| `execution.finish`                        | Finalizar                                                                                       |
| `execution.paused_banner`                 | ⏸ Práctica pausada                                                                              |
| `execution.progress`                      | {{done}} / {{total}} ejercicios                                                                 |
| `execution.rest.title`                    | Descansa                                                                                        |
| `execution.rest.next`                     | A continuación: {{name}}                                                                        |
| `execution.rest.skip`                     | Saltar descanso                                                                                 |
| `execution.exercise.variation`            | Variación: {{name}}                                                                             |
| `execution.exercise.difficulty`           | Dificultad: {{value}}/5                                                                         |
| `execution.exercise.bpm`                  | {{value}} BPM                                                                                   |
| `execution.exercise.planned_duration`     | {{value}} min                                                                                   |
| `execution.criterion.title`               | Criterio de éxito                                                                               |
| `execution.criterion.free.met`            | Criterio cumplido                                                                               |
| `execution.criterion.bpm_target.label`    | Objetivo: {{bpm}} BPM                                                                           |
| `execution.criterion.bpm_target.met`      | ✓ Objetivo alcanzado                                                                            |
| `execution.criterion.bpm_target.not_met`  | ✗ Objetivo no alcanzado                                                                         |
| `execution.criterion.repetitions.target`  | Objetivo: {{count}} repeticiones                                                                |
| `execution.criterion.repetitions.reached` | ¡Objetivo alcanzado!                                                                            |
| `execution.criterion.consecutive.target`  | Objetivo: {{count}} series sin fallo                                                            |
| `execution.criterion.consecutive.reached` | ¡Objetivo alcanzado!                                                                            |
| `execution.criterion.consecutive.fail`    | Fallo                                                                                           |
| `execution.form.rating`                   | Valoración \*                                                                                   |
| `execution.form.rating_labels.1`          | Sin control                                                                                     |
| `execution.form.rating_labels.2`          | Difícil / muchos errores                                                                        |
| `execution.form.rating_labels.3`          | Aceptable                                                                                       |
| `execution.form.rating_labels.4`          | Bien                                                                                            |
| `execution.form.rating_labels.5`          | Dominado                                                                                        |
| `execution.form.actual_bpm`               | BPM real                                                                                        |
| `execution.form.notes`                    | Notas                                                                                           |
| `execution.form.notes_placeholder`        | Observaciones sobre esta ejecución...                                                           |
| `execution.action.register`               | Registrar                                                                                       |
| `execution.action.skip`                   | Saltar                                                                                          |
| `execution.action.finish`                 | Terminar                                                                                        |
| `execution.action.pause`                  | Pausar                                                                                          |
| `execution.action.resume`                 | Reanudar                                                                                        |
| `execution.all_done.message`              | Todos los ejercicios completados                                                                |
| `execution.all_done.action`               | Completar práctica                                                                              |
| `execution.finish_dialog.title`           | Completar práctica                                                                              |
| `execution.finish_dialog.pending_warning` | Quedan {{count}} ejercicios sin realizar — la práctica se marcará como parcialmente completada. |
| `execution.finish_dialog.overall_rating`  | Valoración general (opcional)                                                                   |
| `execution.finish_dialog.notes`           | Notas generales (opcional)                                                                      |
| `execution.finish_dialog.confirm`         | Completar práctica                                                                              |
| `execution.finish_dialog.cancel`          | Cancelar                                                                                        |
| `execution.list.state.pending`            | Pendiente                                                                                       |
| `execution.list.state.performed`          | Realizado                                                                                       |
| `execution.list.state.skipped`            | Saltado                                                                                         |
| `execution.list.state.not_performed`      | No realizado                                                                                    |
| `execution.loading.error`                 | No se pudo cargar la práctica                                                                   |
| `execution.loading.error_action`          | Volver                                                                                          |

> Las claves `execution.criterion.checklist.*` las gestiona `app-criteria-list-execution` — ver `specs/ui/criteria-list-execution.spec.md`.

## Validation

A single guard — no validation summary component. The "Registrar" button is disabled when `rating() === 0`. No other field is mandatory.
