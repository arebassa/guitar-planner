# Execution Maximized Mode

## Metadata

- **Type**: component (cross-cutting behavior across existing components — no new route)
- **Files touched**:
  - `frontend/src/app/infrastructure/practices/practice-execution-page.component.ts` — owns the `maximized` signal, the reset-on-exercise-change logic, the toggle button, and hides its own top-level chrome.
  - `frontend/src/app/infrastructure/shared/exercise-execution-shell.component.ts` — accepts a new `@Input maximized`, hides its header/instructions/criterion sections, renders the floating mini-widgets.
  - `frontend/src/app/infrastructure/shared/criterion-progress-ring.component.ts` — new `size` Input (`'normal' | 'compact'`).
  - `frontend/src/app/infrastructure/shared/criterion-counter.component.ts` — new `compact` Input.
  - `frontend/src/app/infrastructure/shared/criterion-consecutive.component.ts` — new `compact` Input.
- **Route**: `/practices/:id/execute` (no new route — modifies the existing execution screen)

## Purpose

Let the player hide everything on the execution screen that isn't the exercise itself while it's running, maximizing the space given to the exercise's own content (tab notation, fretboard, etc.), while keeping anything still actionable during the exercise (an interactive counter, a running countdown, the action footer) visible as small floating elements instead of disappearing with the rest of the chrome. See `CONTEXT.md`'s "Maximized Execution Mode" entry for the full behavioral definition — this spec is the pixel-level implementation of it.

## State

### `PracticeExecutionPageComponent` (additions)

- `maximized = signal(false)` — the toggle's own state. Never persisted (no UserSettings field, no localStorage) — starts `false` on every page load.
- `private lastMaximizedResetExerciseId: string | null = null` — internal bookkeeping, not template-bound. Tracks which exercise id the `maximized` reset was last applied for, so the reset only fires when the exercise actually advances — not on every `practice()` refresh for the same exercise (pause/resume/registering the rating don't change which PlannedExercise is current until the _next_ one starts).

**Constructor effect** (new, alongside the existing dynamic-component effect):

```ts
effect(() => {
  const id = this.currentExercise()?.id ?? null
  if (id !== this.lastMaximizedResetExerciseId) {
    this.lastMaximizedResetExerciseId = id
    this.maximized.set(false)
  }
})
```

### `ExerciseExecutionShellComponent` (additions)

- `@Input() maximized = false`
- `hasCompactCriterion = computed(() => { const t = this.successCriterion?.type; return t === 'repetitions' || t === 'consecutive_repetitions' })` — the only two Success Criterion types that get a mini floating widget; `free`, `bpm_target`, and `checklist` are hidden entirely while maximized (checklist items can be arbitrarily long — no mini form makes sense for them; the other two are informational-only, useful before starting but not during).

### `CriterionProgressRingComponent` (addition)

- `@Input() size: 'normal' | 'compact' = 'normal'`

### `CriterionCounterComponent` / `CriterionConsecutiveComponent` (addition)

- `@Input() compact = false`

## Template

### `PracticeExecutionPageComponent` — relevant excerpt

```
div.execution-page
  ── Session bar — hidden while maximized ──────────────────────
  @if (!maximized())
    div.execution-header
      div.execution-header__progress ... (unchanged)
      div.execution-header__timer ... (unchanged)
      div.execution-header__actions
        @if (practice()!.state === 'in_progress') p-button [outlined] pause ... (unchanged)
        @else if (practice()!.state === 'paused') p-button [outlined] resume ... (unchanged)
        p-button [severity=secondary] finish practice ... (unchanged)
        ── New: maximize toggle, inline with the other header actions ──
        p-button [text] [severity=secondary]
          icon: 'pi pi-window-maximize'
          [ariaLabel]: 'execution.maximize.enter' | translate
          [pTooltip]: 'execution.maximize.enter' | translate
          tooltipPosition: bottom
          (onClick): toggleMaximized()

  ── Paused banner — always shown when paused, maximized or not ──
  @if (practice()!.state === 'paused')
    div.paused-banner  (unchanged, no maximized gate)

  div.execution-content
    ... (rest-card / exercise-execution-shell / all-done — unchanged, gains [maximized]="maximized()" on the shell)

  ── Bottom panel — hidden while maximized ──────────────────────
  @if (!maximized())
    div.bottom-panel ... (unchanged)

  ── New: floating restore button, only rendered while maximized ──
  @if (maximized())
    button.maximize-toggle-floating
      [attr.aria-label]: 'execution.maximize.exit' | translate
      [pTooltip]: 'execution.maximize.exit' | translate
      tooltipPosition: left
      (click): toggleMaximized()
      i.pi.pi-window-minimize
```

### `ExerciseExecutionShellComponent` — relevant excerpt

```
section.exercise-shell
  ── Header block — hidden while maximized ──────────────────────
  @if (!maximized)
    header.exercise-shell__header ... (unchanged: title, variation, type, difficulty, bpm, category, timer)

  ── Instructions — hidden while maximized ───────────────────────
  @if (!maximized && instructionsHtml)
    section.exercise-shell__instructions ... (unchanged)

  ── Success criterion — normal flow only when not maximized ─────
  @if (!maximized && successCriterion)
    section.exercise-shell__criterion ... (unchanged: the existing @switch over criterion.type)

  ── Exercise content — always rendered, never gated ─────────────
  main.exercise-shell__content
    ng-content select="[exercise-content]"   (unchanged)

  section.exercise-shell__feedback
    ng-content select="[exercise-feedback]"  (unchanged)

  ── Footer — always rendered, never gated ───────────────────────
  footer.exercise-shell__actions ... (unchanged: Hecho/Terminar, pause, Saltar)

  ── New: floating mini-widgets, only while maximized ────────────
  @if (maximized)
    div.exercise-shell__mini-widgets
      @if (timeRemaining)
        div.exercise-shell__mini-timer
          [class.exercise-shell__mini-timer--expired]: timerExpired
          i.pi.pi-clock
          span: timeRemaining

      @if (hasCompactCriterion())
        @switch (successCriterion!.type)
          @case ('repetitions')
            app-criterion-counter
              [criterion]: successCriterion
              [keybindings]: keybindings
              [compact]: true
              (countChange): repCountChange.emit($event)
              (reachedChange): criteriaMetChange.emit($event)
          @case ('consecutive_repetitions')
            app-criterion-consecutive
              [criterion]: successCriterion
              [keybindings]: keybindings
              [compact]: true
              (countChange): repCountChange.emit($event)
              (reachedChange): criteriaMetChange.emit($event)
```

### `CriterionCounterComponent` — compact branch

Same template as today, with these conditional changes when `compact`:

```
div.criterion-counter [class.criterion-counter--compact]="compact"
  @if (!compact)
    p.criterion-counter__target ... (unchanged — hidden in compact: redundant with the ring's own goal number)

  app-criterion-progress-ring
    [current]: count()
    [goal]: criterion.count ?? 0
    [reached]: reached()
    [size]: compact ? 'compact' : 'normal'

  @if (reached() && !compact)
    p.criterion-counter__reached-msg ... (unchanged — hidden in compact: no room, the ring already turns green)

  div.criterion-counter__buttons
    div.btn-wrap
      p-button [rounded] severity="secondary" icon="pi pi-refresh"
        [size]: compact ? 'small' : undefined
        [ariaLabel]: 'execution.criterion.btn.reset' | translate
        [pTooltip]: compact ? ('execution.criterion.btn.reset' | translate) : undefined
        (onClick): reset()
      @if (!isTouch && !compact)
        span.kb-hint ... (unchanged — hidden in compact: no room)
    div.btn-wrap
      p-button [rounded] severity="primary" icon="pi pi-plus"
        [size]: compact ? 'small' : undefined
        [ariaLabel]: 'execution.criterion.btn.increment' | translate
        [pTooltip]: compact ? ('execution.criterion.btn.increment' | translate) : undefined
        (onClick): increment()
      @if (!isTouch && !compact)
        span.kb-hint ... (unchanged)
```

`CriterionConsecutiveComponent` gets the identical treatment, plus its middle "Fallo" button switches from a labelled button to icon-only when compact:

```
p-button severity="danger"
  [label]: compact ? undefined : ('execution.criterion.consecutive.fail' | translate)
  [icon]: compact ? 'pi pi-times' : undefined
  [rounded]: true
  [size]: compact ? 'small' : undefined
  [ariaLabel]: 'execution.criterion.btn.fail' | translate
  [pTooltip]: compact ? ('execution.criterion.btn.fail' | translate) : undefined
  (onClick): fail()
```

## Interactions

- **`toggleMaximized()`** (new, on `PracticeExecutionPageComponent`): `this.maximized.update((v) => !v)`.
- **Escape key** (extends the existing `ngOnInit` `keydown` listener, desktop only — same `!IS_TOUCH` guard already used for keybindings): if `e.key === 'Escape' && this.maximized()`, call `this.maximized.set(false)`. Does nothing when not maximized. Registered/removed alongside the existing keybindings listener — no new listener, no new `ngOnDestroy` cleanup needed.
- **Exercise change reset**: see the constructor `effect()` in `## State` above — fires automatically, no explicit user action.
- No new service calls, no new API calls, no persistence anywhere. Purely local UI state.

## Layout

### Exercise shell width (maximized)

`.exercise-shell` normally caps at `max-width: 960px; margin: 0 auto`, so hiding the header/instructions/criterion alone would still leave the exercise's own content (the actual point of maximizing) boxed into that same 960px column, unchanged. `[class.exercise-shell--maximized]="maximized"` adds `max-width: none`, so the shell — and everything still rendered inside it (the exercise's own content, the feedback section, the action footer) — stretches to the full width available inside `.execution-content`'s padding. Mirrors the existing mobile override (`.exercise-shell { max-width: none }` under `@media (max-width: 767px)`), now applied on desktop too whenever maximized.

### Header-inline toggle button (not maximized)

Renders as the last item in `.execution-header__actions`, same flex row as Pausar/Finalizar — no special positioning, inherits the row's `gap: 8px` / `align-items: center`.

### Floating restore button (maximized)

`position: fixed; top: 16px; right: 16px; z-index: 200`. 40×40px, circular. Background `var(--surface-card)`, border `1px solid var(--surface-border)`, `box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3)` — needs to read clearly over any exercise content behind it (a white AlphaTab canvas, a dark fretboard diagram, etc.).

### Mini-widgets container (maximized)

`position: fixed; bottom: 76px; right: 16px; z-index: 200; display: flex; flex-direction: column; align-items: flex-end; gap: 8px`. `bottom: 76px` clears the sticky action footer (which stays at the true bottom in both modes, per `exercise-execution-shell.spec` — footer height + 12px padding ≈ 60px, +16px breathing room). The container itself has no background — each child (mini timer, compact criterion) carries its own surface.

### Mini timer

Pill shape: `display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px`. Same surface treatment as the restore button (`var(--surface-card)` + border + shadow). Text: `var(--text-base)`, `font-variant-numeric: tabular-nums`, monospace-adjacent per existing timer convention. `pi-clock` icon at `14px`, `color: var(--text-color-secondary)`.

### Compact criterion widget

Same card treatment (`var(--surface-card)` background, `1px solid var(--surface-border)`, `border-radius: 8px`, same shadow as the restore button), `padding: 12px`. Ring size 72px (down from 160px), stroke-width 6 (down from 8), ring value/goal text `var(--text-lg)` (down from `--text-2xl`/`--text-xl`). Buttons: PrimeNG `size="small"` (32px, down from the default ~40px `[rounded]` size). Internal gap tightened to `8px` (down from `12px`).

### Transition

Both the floating button and the mini-widgets container fade in/out: `opacity 0.2s ease`. No layout-shift animation — they simply appear/disappear at their fixed position (the header/instructions/criterion/bottom-panel they replace collapse instantly, no height transition, matching how `.paused-banner` already appears/disappears instantly today).

## Responsive

| Element                     | Mobile (< 768px)                                                                                                                                                                                                                                                                                                                                                | Desktop (≥ 768px)             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Availability                | Same feature, fully available                                                                                                                                                                                                                                                                                                                                   | Same feature, fully available |
| Header-inline toggle button | Same icon-only button, wraps into the header's existing mobile flex-wrap row                                                                                                                                                                                                                                                                                    | Inline in the action row      |
| Floating restore button     | Same `40×40px`, `top: 12px; right: 12px` (matches the page's 16px→ tighter mobile edge margins)                                                                                                                                                                                                                                                                 | `top: 16px; right: 16px`      |
| Mini-widgets container      | Same layout, `bottom: 88px; right: 12px` (mobile footer buttons stack taller — see `execution-sticky-footer` behavior, needs more clearance)                                                                                                                                                                                                                    | `bottom: 76px; right: 16px`   |
| Compact criterion buttons   | Same `size="small"` (32px) — already comfortably above the 44px touch-target rule is _not_ met at 32px, but this is a secondary/mini affordance while the primary-size widget remains available by exiting maximized mode; the increment/reset actions are also reachable via keyboard on desktop and via the always-visible action footer's own flow on mobile | Same                          |
| Escape key                  | Not registered (no physical Escape key) — floating button is the only exit                                                                                                                                                                                                                                                                                      | Registered                    |

## Loading state

N/A — this is a client-side-only UI toggle with no data fetching of its own; it renders within the existing execution screen's already-established loading/error states (see `practice-execution-page.spec.md`'s `## Loading state`), unaffected by this feature.

## Empty states

N/A — no list or panel introduced by this feature can be empty. The mini-widgets container simply renders zero, one, or two children depending on whether the current exercise has a countdown and/or a compact-eligible Success Criterion; there is no "empty" placeholder state for it, it's just absent from the DOM (`@if (maximized)` wrapping each piece independently, not a container that renders empty).

## CSS classes

```css
/* practice-execution-page.component.ts additions */
.maximize-toggle-floating {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 200;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  color: var(--text-color);
  cursor: pointer;
  opacity: 1;
  transition: opacity 0.2s ease;
}

@media (max-width: 767px) {
  .maximize-toggle-floating {
    top: 12px;
    right: 12px;
  }
}
```

```css
/* exercise-execution-shell.component.ts additions */
.exercise-shell--maximized {
  max-width: none;
}

.exercise-shell__mini-widgets {
  position: fixed;
  bottom: 76px;
  right: 16px;
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  opacity: 1;
  transition: opacity 0.2s ease;
}

.exercise-shell__mini-timer {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;
  color: var(--text-color);
}

.exercise-shell__mini-timer i {
  font-size: 14px;
  color: var(--text-color-secondary);
}

.exercise-shell__mini-timer--expired {
  color: var(--warning-color);
}
.exercise-shell__mini-timer--expired i {
  color: var(--warning-color);
}

@media (max-width: 767px) {
  .exercise-shell__mini-widgets {
    bottom: 88px;
    right: 12px;
  }
}
```

```css
/* criterion-counter.component.ts / criterion-consecutive.component.ts additions */
.criterion-counter--compact {
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  padding: 12px;
  gap: 8px;
}
```

```css
/* criterion-progress-ring.component.ts additions */
.criterion-ring--compact,
.criterion-ring--compact .criterion-ring__svg {
  width: 72px;
  height: 72px;
}

.criterion-ring--compact .criterion-ring__track,
.criterion-ring--compact .criterion-ring__fill {
  stroke-width: 6;
}

.criterion-ring--compact .criterion-ring__value,
.criterion-ring--compact .criterion-ring__separator,
.criterion-ring--compact .criterion-ring__goal {
  font-size: var(--text-lg);
}
```

Host binding on `CriterionProgressRingComponent`'s root div gains `[class.criterion-ring--compact]="size === 'compact'"` alongside the existing `[class.criterion-ring--reached]`.

## i18n keys

| Key                        | Spanish   |
| -------------------------- | --------- |
| `execution.maximize.enter` | Maximizar |
| `execution.maximize.exit`  | Restaurar |

No other new keys — the compact criterion widgets reuse `execution.criterion.btn.reset`, `execution.criterion.btn.increment`, `execution.criterion.btn.fail` (already defined), now also surfaced as `pTooltip` text in compact mode (previously only `ariaLabel`, since the `kb-hint` span covered the sighted-user affordance in normal mode — compact mode has no room for the hint, so the tooltip fills that role instead).

## Validation

N/A — no form, no persisted data, nothing to validate. The only "guard" is structural: the mini-criterion widget only renders for the two types whose components already guarantee `criterion.count` is a positive number (enforced at Exercise-creation time by the Success Criterion's own existing validation, unchanged by this feature).
