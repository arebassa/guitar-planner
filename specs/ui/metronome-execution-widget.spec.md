# Metronome Execution Widget

## Metadata

- **Type**: component (cross-cutting — plugs into the existing execution shell, no new route)
- **New file**: `frontend/src/app/infrastructure/shared/metronome-widget.component.ts` (`app-metronome-widget`)
- **Files touched**:
  - `frontend/src/app/infrastructure/shared/exercise-execution-shell.component.ts` — new `@Input metronomePreset`, `@Input started`, `@Input paused`; renders `app-metronome-widget` sharing a row with the Success Criterion section, and again (compact) in the maximized floating widgets stack.
  - `frontend/src/app/infrastructure/practices/practice-execution-page.component.ts` — resolves `resolvedMetronomePresetId` from the current PlannedExercise's snapshot (mirrors how `bpm` is already resolved from `snapshotVariationBpm ?? snapshotBpm`) and fetches/passes the full `MetronomePreset` object down.
- **Route**: none — modifies the existing `/practices/:id/execute` screen.
- **Depends on (assumed, not specced here)**: a `MetronomeClickEngine` service (ADR-0063) injected into `app-metronome-widget`, exposing at minimum:
  - `start(preset: MetronomePreset, bpm: number): void` / `stop(): void` / `pause(): void` / `resume(): void`
  - `setMuted(muted: boolean): void` / `setVolume(volume: number): void` (0–100)
  - `beat$: Observable<{ accent: boolean; bpm: number }>` — emits once per scheduled click (silently, even while muted — the widget's own visual pulse subscribes to this regardless of mute state). `bpm` is the engine's currently-effective BPM for that click (ADR-0066) — equal to the base `bpm` passed to `start()` when the preset has no Ramp (ADR-0064), and the Ramp-computed value once one is active. Previously `{ accent: boolean }` only.
  - This spec treats that surface as given; the engine's own internals (Web Worker, `AudioContext` scheduling, `MetronomeScheduler.computeEffectiveBpm`) are ADR-0063/0064's concern, not this component's.

## Purpose

A self-contained widget (play state driven externally by the execution shell's lifecycle, mute/volume controlled internally) that shows the resolved Metronome Preset's name, a live-updating badge with the currently-effective BPM synced to each click (ADR-0066), and a volume/mute control — rendered once inline next to the Success Criterion in normal mode, and again in a smaller compact variant among the floating widgets in Maximized Execution Mode.

## State

### `MetronomeWidgetComponent` (new)

- `@Input({ required: true }) preset!: MetronomePreset` — always resolved before this component renders (see "when hidden" below); never null inside the component itself.
- `@Input({ required: true }) bpm!: number` — the resolved Exercise/Variation bpm (same value already bound to the shell's `bpm` Input).
- `@Input() started = false` — mirrors the shell's own started state (ADR-0049 unified start gate).
- `@Input() paused = false`
- `@Input() compact = false` — `true` only in the maximized floating stack.
- `private readonly engine = inject(MetronomeClickEngine)`
- `private readonly userSettingsService = inject(UserSettingsService)`
- `muted = signal(false)` — initialized from `UserSettings.metronomeMuted` (persisted, see i18n/CSS notes below for why this isn't ephemeral like the Ramp/counter state); toggling calls `engine.setMuted()` and persists via `userSettingsService.update()`.
- `volume = signal(70)` — initialized from `UserSettings.metronomeVolume` (persisted); dragging the slider calls `engine.setVolume()` live and persists on `(onSlideEnd)`, not on every drag tick (same convention as `onZoomInput`/`onZoomCommit` in `guitar-pro-execution.component.ts`).
- `pulsing = signal(false)` — `true` for 100ms after each `beat$` emission, drives the flash animation class. Not `accent`-aware visually (see Interactions) — same flash regardless of accent, the sound itself carries the accent distinction.
- `currentBpm = signal<number>(this.bpm)` — **new (ADR-0066)**. Initialized from the `bpm` Input (the static Exercise/Variation value) so the badge never renders blank; overwritten with each `beat$` emission's `bpm` field once the engine starts clicking. For a preset with no Ramp this stays visually equal to the Input value for the whole execution; for a Ramp preset it steps up exactly when the engine's scheduler advances the effective BPM (ADR-0064), no separate polling. Reset back to the `bpm` Input in `ngOnChanges` whenever that Input changes (mirrors how `preset`/`bpm` can change between Planned Exercises without this component being destroyed — same instance, new exercise).
- `private pulseTimeoutId: ReturnType<typeof setTimeout> | null = null`

### `ExerciseExecutionShellComponent` (additions)

- `@Input() metronomePreset: MetronomePreset | null = null`
- `@Input() started = false` (new — the widget needs it; the shell itself did not previously need to know this)
- `@Input() paused = false` (new, same reason)
- `hasMetronome = computed(() => this.bpm !== null && this.metronomePreset !== null)` — read as a plain getter-style computed since `bpm`/`metronomePreset` are `@Input()` properties, not signals (same non-`computed()` convention already used by `hasCompactCriterion` in `execution-maximized-mode.spec.md`).

## Template

### `ExerciseExecutionShellComponent` — relevant excerpt (normal mode)

Replaces the existing `@if (!maximized && successCriterion)` block — same outer condition, now a 2-column row instead of a single full-width section:

```
@if (!maximized && successCriterion) {
  <div class="exercise-shell__criterion-row">
    <section class="exercise-shell__criterion">
      <h3 class="exercise-shell__section-title">
        {{ 'execution.criterion.title' | translate }}
      </h3>
      @switch (successCriterion.type) { ... (unchanged, all 4 existing cases) }
    </section>

    @if (hasMetronome()) {
      <app-metronome-widget
        [preset]="metronomePreset!"
        [bpm]="bpm!"
        [started]="started"
        [paused]="paused"
      />
    }
  </div>
}
```

### `ExerciseExecutionShellComponent` — relevant excerpt (maximized floating stack)

Inside the existing `@if (maximized) { div.exercise-shell__mini-widgets ... }` block, added after the existing mini-timer and compact-criterion pieces (bottom of the stack, since it's least urgent to see first):

```
@if (hasMetronome()) {
  <app-metronome-widget
    [preset]="metronomePreset!"
    [bpm]="bpm!"
    [started]="started"
    [paused]="paused"
    [compact]="true"
  />
}
```

### `MetronomeWidgetComponent` — full template

```
div.metronome-widget [class.metronome-widget--compact]="compact"
  div.metronome-widget__ring-wrap
    div.metronome-widget__ring [class.metronome-widget__ring--pulsing]="pulsing()" [class.metronome-widget__ring--idle]="!started" [class.metronome-widget__ring--paused]="paused"
      span.metronome-widget__bpm: currentBpm()

  @if (!compact) {
    div.metronome-widget__footer
      span.metronome-widget__name: preset.name
      p-button [text] [rounded] severity="secondary" size="small"
        [icon]: volumeIcon()
        [ariaLabel]: 'execution.metronome.volume' | translate
        [pTooltip]: 'execution.metronome.volume' | translate
        tooltipPosition: bottom
        (onClick): volumePanel.toggle($event)
  } @else {
    p-button [text] [rounded] severity="secondary" size="small"
      [icon]: volumeIcon()
      [ariaLabel]: 'execution.metronome.volume' | translate
      (onClick): volumePanel.toggle($event)
  }

  p-popover #volumePanel
    div.metronome-widget__volume-panel
      div.metronome-widget__mute-row
        span: 'execution.metronome.mute' | translate
        p-toggleswitch [ngModel]: muted() (ngModelChange): onMutedChange($event)
      p-slider
        [ngModel]: volume()
        (ngModelChange): onVolumeInput($event)
        (onSlideEnd): onVolumeCommit($event)
        [min]: 0
        [max]: 100
        [disabled]: muted()
```

`volumeIcon()`: `pi-volume-off` when `muted()`, `pi-volume-down` when `volume() < 50`, `pi-volume-up` otherwise.

**Note on the `p-toggleswitch` inside `p-popover`**: not wrapped in a `<label>` — per ADR-0062, use a `<div class="metronome-widget__mute-row">` with a guarded `(click)` handler (`isToggleSwitchTarget` from `toggle-switch.util.ts`) exactly like the CAGED-completion filter and the issue #444 fixes, so this new instance doesn't reintroduce the click bug.

## Interactions

- **`onMutedChange(value: boolean)`**: `this.muted.set(value)`, `this.engine.setMuted(value)`, `this.userSettingsService.update({ metronomeMuted: value })` (fire-and-forget, no toast on error — same low-stakes-preference convention as other UserSettings toggles).
- **`onVolumeInput(value: number)`**: `this.volume.set(value)`, `this.engine.setVolume(value)` — live feedback while dragging, no persistence yet.
- **`onVolumeCommit(event)`**: `this.userSettingsService.update({ metronomeVolume: this.volume() })` — persists once, on drag release (matches `onZoomCommit` in `guitar-pro-execution.component.ts`).
- **`beat$` subscription** (constructor, via `takeUntilDestroyed`): on each emission, `this.pulsing.set(true)` and `this.currentBpm.set(event.bpm)` (**new, ADR-0066**); clear any pending `pulseTimeoutId`, then `setTimeout(() => this.pulsing.set(false), 100)`, stored as the new `pulseTimeoutId`. Runs regardless of `muted()` — the flash and the BPM readout are both pure visual feedback, independent of sound.
- **`started`/`paused` Input changes** (via `ngOnChanges`, since they're not signals): when `started` flips `false → true`, call `this.engine.start(this.preset, this.bpm)`. When `paused` flips `true`, call `this.engine.pause()`; flipping back to `false` (while `started` stays `true`) calls `this.engine.resume()`. When `started` flips `true → false` (Terminar), call `this.engine.stop()`.
- **`bpm` Input changes** (via `ngOnChanges`, **new, ADR-0066**): whenever `changes['bpm']` fires (including the first change — the shell reuses one `MetronomeWidgetComponent` instance across every PlannedExercise in a Practice, per `@if (currentExercise())` in `practice-execution-page.component.ts`, so `bpm` legitimately changes mid-lifetime, not just on init), set `this.currentBpm.set(changes['bpm'].currentValue)`. Without this, the badge would carry over the previous exercise's last-clicked (possibly Ramp-elevated) BPM into the next exercise until its own first click.
- **`ngOnDestroy`**: `this.engine.stop()` and clear `pulseTimeoutId` if pending — same cleanup discipline as the existing timer services (`CountdownTimerService`/`BeatCursorService`).
- No new navigation, no API calls beyond the two `UserSettingsService.update()` calls above.

## Layout

### Shared row (normal mode)

`.exercise-shell__criterion-row`: `display: flex; gap: 16px; align-items: stretch` (changed from `flex-start` — the criterion card and the metronome widget previously sized independently and ended up visibly mismatched heights side by side; `stretch` makes both fill the row's height, set by whichever is naturally taller).

Making that actually work took two follow-up fixes, both worth calling out since they're easy to reintroduce by accident:

1. **The host element, not the inner div, is the real flex item.** `<app-metronome-widget>` is a component — Angular doesn't make its host element `display: block` by default, and even blockified as a flex item (per the CSS spec, flex items are always blockified regardless of their own `display`), the _inner_ `.metronome-widget` div doesn't inherit the host's stretched height on its own; it stays auto/content-height, so the visible card border never actually reflected the stretch. Fix: `:host { display: contents; }` on `MetronomeWidgetComponent` — this removes the host's own box from the layout tree entirely, promoting `.metronome-widget` itself to be the direct flex item of `.exercise-shell__criterion-row`.
2. **`p-popover`'s host element is an invisible extra flex child.** Its actual panel content is teleported to a CDK overlay elsewhere, but the `<p-popover>` tag itself still renders in place as a normal (empty, but real) flex participant — see `.metronome-widget > p-popover { position: absolute; }` in the CSS block below.

The criterion `<section>` takes `flex: 1; min-width: 0` (unchanged internal styling otherwise). The widget is a fixed-width sibling: `flex-shrink: 0; width: 160px`.

### `.metronome-widget` (normal, non-compact)

Same card treatment as the criterion section it sits beside: `background: var(--surface-card); border: 1px solid var(--surface-border); border-radius: 8px; padding: 6px 16px 4px` (top/bottom padding trimmed from an original `16px` uniform, screenshot-driven). Internal layout: `display: flex; flex-direction: column; align-items: center; gap: 8px` — no `justify-content` on this element itself; see the ring-wrap note below for how the extra stretched height actually gets distributed (an earlier `justify-content: space-between` attempt on this element fought with `p-popover`'s invisible extra flex-child slot, above).

- **Ring-wrap** (`.metronome-widget__ring-wrap`, wraps the ring): `flex: 1; display: flex; align-items: center; justify-content: center`. Absorbs all the extra height stretch gives this card and centers the ring within it — simpler and more predictable than a `justify-content`/auto-margin combination directly on `.metronome-widget`. In compact mode, `display: contents` makes this wrapper fully transparent to that variant's own horizontal row layout (the ring behaves exactly as if it were a direct child of `.metronome-widget--compact`, unaffected).
- **Ring (redesigned, ADR-0066; resized/rewrapped several times more since, screenshot-driven)**: a 100px circular badge (`border-radius: 50%`), not the previous `pi-circle-fill` icon — at rest, `background: var(--surface-ground); border: 6px solid var(--surface-border); color: var(--text-color)` (border matches `app-criterion-progress-ring`'s normal-size `stroke-width: 6`, once there was room for it). Contains `currentBpm()` as text, centered (`display: flex; align-items: center; justify-content: center`), `font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums` (tabular figures so the badge doesn't jitter in width as digits change during a Ramp, same reasoning as the mini-timer's own `tabular-nums`).
  - `--idle` (before Empezar): same rest styling, no animation — `currentBpm()` already shows the static `bpm` Input value (see State).
  - Once `started`, each pulse (`--pulsing`) transitions `background`/`border-color` to `var(--primary-color)` and `color` to `var(--primary-color-text)` (dark-on-cyan, per DESIGN.md's token for text on primary backgrounds) over the 100ms window (`transition: background-color 0.1s ease, border-color 0.1s ease, color 0.1s ease`) — a flash, not a persistent color change.
  - `--paused`: `opacity: 0.5` on the whole `.metronome-widget__ring`, no pulsing (the `beat$` subscription is inert while paused since the engine itself doesn't emit during pause). The number stays frozen at its last value, same as the rest of the badge.
- **Footer** (`.metronome-widget__footer`): the preset name and the volume button share a single row (`display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%`), replacing an earlier version that stacked them as two separate rows with more padding — this is what let the ring grow to 100px while keeping the whole card compact. Sits naturally sized right after the ring-wrap, flush at the bottom (since the ring-wrap's `flex: 1` already absorbed all the spare height). `.metronome-widget__name` — `font-size: var(--text-sm); line-height: 1; padding: 0; margin: 0; color: var(--text-color-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0` (`line-height: 1` strips the default font line-height's extra vertical space — an earlier version visibly had "padding" the `<span>` itself never declared). Volume button: `p-button [text] [rounded] size="small"`.

### `.metronome-widget--compact` (maximized)

Same card treatment as the other floating widgets (`var(--surface-card)` + border + `box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3)`, matching `.exercise-shell__mini-timer`/the compact criterion widget), `padding: 8px 12px`, `width: 102px` (screenshot-driven — matches the mini-timer and the compact criterion ring, all three floating widgets now a consistent width), `flex-direction: row; align-items: center; justify-content: flex-start` (explicit override of the base rule — this pill never stretches, since it lives in the Maximized Mode floating stack rather than the criterion row, so its ring+button must stay tightly grouped rather than spread apart), `gap: 8px` (horizontal, not stacked — matches the pill-shaped mini-timer's horizontal layout rather than the card-shaped compact criterion). Ring grows from the pre-ADR-0066 24px to **32px** (up from a plain 24px icon — legibility for a 3-digit number at this size needs the extra room; confirmed exact value, not the 36px alternative), `border-width: 2px` (explicit override — the base ring's border grew to 6px for the 100px normal variant, compact stays at its original 2px), font-size `var(--text-xs)` with `font-weight: 700` (the token's default 400 is too light to read at this size) and the same `tabular-nums`. Name is not rendered (`@if (!compact)` gate in the template). Volume button uses PrimeNG `size="small"`.

### Volume popover

`p-popover` default sizing; internal `.metronome-widget__volume-panel`: `display: flex; flex-direction: column; gap: 12px; padding: 12px; min-width: 180px`. `.metronome-widget__mute-row`: `display: flex; align-items: center; justify-content: space-between; gap: 12px; cursor: pointer` (the guarded click-row per ADR-0062).

## Responsive

| Element                          | Mobile (< 768px)                                                                                                                                  | Desktop (≥ 768px)                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `.exercise-shell__criterion-row` | `flex-direction: column` — criterion full width on top, widget full width below, `align-items: stretch`                                           | `flex-direction: row`, widget fixed `160px` |
| `.metronome-widget` (normal)     | Same card, but `width: 100%` (no longer fixed 160px, since it's stacked not side-by-side)                                                         | Fixed `160px`                               |
| `.metronome-widget--compact`     | Same horizontal pill, inherits the mini-widgets container's mobile position (`bottom: 88px; right: 12px`, per `execution-maximized-mode.spec.md`) | Same, `bottom: 76px; right: 16px`           |
| Volume popover                   | Same `p-popover`, PrimeNG handles viewport-edge repositioning automatically                                                                       | Same                                        |

## Loading state

N/A — the widget never fetches its own data; `preset`/`bpm` arrive already resolved via `@Input`. If `practice-execution-page.component.ts`'s own preset-fetch is still in flight when an exercise becomes current, `hasMetronome()` is `false` (since `metronomePreset` is still `null`) and the widget simply doesn't render yet — no skeleton, appears once the input arrives, same "just absent from the DOM" pattern `execution-maximized-mode.spec.md` uses for its own mini-widgets.

## Empty states

N/A — per ADR-0064, `resolvedMetronomePresetId` always resolves to a real preset (falls back to the seeded default), so there is no "no preset" state to design for. The widget's only visibility gate is `hasMetronome()` (bpm resolved), covered above.

## CSS classes

```css
/* exercise-execution-shell.component.ts additions */
.exercise-shell__criterion-row {
  display: flex;
  gap: 16px;
  align-items: stretch;
}

.exercise-shell__criterion-row .exercise-shell__criterion {
  flex: 1;
  min-width: 0;
}

@media (max-width: 767px) {
  .exercise-shell__criterion-row {
    flex-direction: column;
    align-items: stretch;
  }
}
```

```css
/* metronome-widget.component.ts — synced to the shipped component; see
   ADR-0066 (BPM badge redesign) and the "Shared row"/height-equalization
   notes above for how these values were arrived at. */

/* See point 1 in "Shared row" above — without this, .metronome-widget
   never actually reflects .exercise-shell__criterion-row's stretch. */
:host {
  display: contents;
}

.metronome-widget {
  position: relative;
  flex-shrink: 0;
  width: 160px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  padding: 6px 16px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.metronome-widget__ring-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.metronome-widget--compact .metronome-widget__ring-wrap {
  display: contents;
}

.metronome-widget__ring {
  width: 100px;
  height: 100px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-ground);
  border: 6px solid var(--surface-border);
  color: var(--text-color);
  font-size: 28px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  transition:
    background-color 0.1s ease,
    border-color 0.1s ease,
    color 0.1s ease;
}

.metronome-widget__ring--pulsing {
  background: var(--primary-color);
  border-color: var(--primary-color);
  color: var(--primary-color-text);
}

.metronome-widget__ring--paused {
  opacity: 0.5;
}

.metronome-widget__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.metronome-widget__name {
  font-size: var(--text-sm);
  line-height: 1;
  padding: 0;
  margin: 0;
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.metronome-widget__volume-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  min-width: 180px;
}

.metronome-widget__mute-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
}

.metronome-widget--compact {
  width: 102px;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  padding: 8px 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

.metronome-widget--compact .metronome-widget__ring {
  width: 32px;
  height: 32px;
  border-width: 2px;
  font-size: var(--text-xs);
}

@media (max-width: 767px) {
  .metronome-widget:not(.metronome-widget--compact) {
    width: 100%;
  }
}

/* See point 2 in "Shared row" above. */
.metronome-widget > p-popover {
  position: absolute;
}
```

## i18n keys

| Key                          | Spanish               |
| ---------------------------- | --------------------- |
| `execution.metronome.volume` | Volumen del metrónomo |
| `execution.metronome.mute`   | Silenciar             |

No key needed for the ring's BPM number or the preset name — the number is data (`currentBpm()`, no unit suffix per this session's decision — "solo el número", not `120 BPM`), not a translatable label.

## Validation

N/A — no form, no persisted domain data beyond the two low-stakes `UserSettingsService.update()` calls (mute/volume), neither of which has validation rules (mute is boolean, volume is clamped 0–100 by `p-slider`'s own `min`/`max`).
