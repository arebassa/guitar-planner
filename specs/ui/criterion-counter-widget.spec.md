# Criterion Counter / Consecutive widgets — normal-mode sizing

## Metadata

- **Type**: component (shared execution-time widgets)
- **Files touched**:
  - `frontend/src/app/infrastructure/shared/criterion-progress-ring.component.ts` (`app-criterion-progress-ring`)
  - `frontend/src/app/infrastructure/shared/criterion-counter.component.ts` (`app-criterion-counter`)
  - `frontend/src/app/infrastructure/shared/criterion-consecutive.component.ts` (`app-criterion-consecutive`)
  - `frontend/src/assets/i18n/es.json` — removes now-unused keys (see i18n section)
- **Route**: none — modifies the existing `/practices/:id/execute` screen's normal (non-maximized) Success Criterion card for the `repetitions`/`consecutive_repetitions` criterion types.
- **Not touched**: `.exercise-shell__criterion` (the shared card wrapper in `exercise-execution-shell.component.ts`) stays exactly as-is — its height is content-driven and shared by all 5 criterion types (`free`, `bpm_target`, `repetitions`, `consecutive_repetitions`, `checklist`). This spec only shrinks what `repetitions`/`consecutive_repetitions` render inside it, so the other three types are unaffected.

## Purpose

The normal-mode Success Criterion card for `repetitions`/`consecutive_repetitions` was ~784px tall (target text + a 160px ring + a conditional "reached" message + a button row), dwarfing the metronome widget beside it and pushing the exercise's own content far down the page. Target: ~200px total (card padding + content), by dropping the two redundant text lines (the ring itself already shows "current/goal" and turns green on success) and shrinking the ring.

## State

No new signals or inputs. `CriterionCounterComponent`/`CriterionConsecutiveComponent` keep their existing `criterion`/`keybindings`/`compact` `@Input()`s and `countChange`/`reachedChange` `@Output()`s unchanged — this is a template/CSS-only change, not a behavior change. `CriterionProgressRingComponent`'s `size: 'normal' | 'compact'` `@Input()` keeps the same two values; only what `'normal'` renders as changes (160px → 96px). No third size value is introduced — `'normal'` had exactly one consumer (this normal-mode card) before this change and still has exactly one after, so redefining it in place is correct rather than adding a parallel `'medium'` option that would leave the old 160px definition as dead code.

## Template

### `CriterionCounterComponent` / `CriterionConsecutiveComponent` — removed content

Both components had this structure (shown for `CriterionCounterComponent`; `CriterionConsecutiveComponent` is identical except for its extra "Fallo" button, which is unaffected):

```
div.criterion-counter [class.criterion-counter--reached] [class.criterion-counter--compact]
  @if (!compact) {
    p.criterion-counter__target: 'execution.criterion.repetitions.target' | translate: {count: criterion.count}
  }
  app-criterion-progress-ring [current]="count()" [goal]="criterion.count ?? 0" [reached]="reached()" [size]="compact ? 'compact' : 'normal'"
  @if (reached() && !compact) {
    p.criterion-counter__reached-msg: 'execution.criterion.repetitions.reached' | translate
  }
  div.criterion-counter__buttons ...
```

Both `@if` blocks (target text, reached message) are **removed entirely** — not re-gated on a new condition, deleted outright. They were already hidden whenever `compact` was `true` (the Maximized Mode floating widget never showed them); now they're hidden in the remaining (`compact === false`) case too, so the condition became permanently false and the dead branch is deleted rather than kept unreachable. Resulting template:

```
div.criterion-counter [class.criterion-counter--reached] [class.criterion-counter--compact]
  app-criterion-progress-ring [current]="count()" [goal]="criterion.count ?? 0" [reached]="reached()" [size]="compact ? 'compact' : 'normal'"
  div.criterion-counter__buttons ...
```

The ring itself already communicates everything those two lines said: "current/goal" centered inside it, and its fill/value color switching to `var(--success-color)` via the existing `[reached]` input when the goal is met — this is not new behavior, just removing the now-redundant restatement in text.

Button row, keyboard hints (`.kb-hint`), and the `--compact` modifier (smaller buttons, no hints, used only by the Maximized Mode floating widget) are **unchanged**.

## Interactions

No changes. `increment()`, `reset()`, `fail()` (consecutive only), keyboard shortcuts, and the `countChange`/`reachedChange` emissions all behave exactly as before — this spec only removes display elements, not logic.

## Layout

### `CriterionProgressRingComponent` — `size="normal"` (redefined)

- Ring: **96px** (was 160px) — `width`/`height` on both `.criterion-ring` and `.criterion-ring__svg`. The SVG's internal `viewBox="0 0 120 120"` and `stroke-dasharray`/`dashOffset()` circumference math are untouched (they scale via the CSS box size, same technique the existing `--compact` variant already relies on) — no JS/TS logic changes needed for the resize.
- `stroke-width`: **6** (was 8) on both `.criterion-ring__track` and `.criterion-ring__fill` — proportionally closer to the `--compact` variant's weight (also 6) than the old 160px ring's 8, avoiding visual over-thickness at the smaller size.
- `.criterion-ring__display` (the centered "current/goal" text): `font-size` **`var(--text-xl)`** (was `var(--text-2xl)`) for the whole display, `font-weight: 700` unchanged.
- `.criterion-ring__value` (the "current" number): inherits the display's `--text-xl`, `color: var(--text-color)` unchanged, switches to `var(--success-color)` when `--reached` unchanged.
- `.criterion-ring__separator`/`.criterion-ring__goal` ("/" and the goal number): `font-size` **`var(--text-base)`** (was `var(--text-xl)`) — kept visually secondary to the current-count value, same hierarchy as before, just scaled down.
- The `@media (max-width: 479px)` override (previously shrinking the ring to 130px on narrow phones) is **removed entirely** — it no longer makes sense once desktop's own "normal" size is 96px (smaller than that override's 130px would have been). 96px applies uniformly at every viewport width now.
- **Backdrop fill (follow-up, matching the metronome widget's ring)**: a new `<circle class="criterion-ring__backdrop" cx="60" cy="60" r="57" />`, `fill: var(--surface-ground); stroke: none`, rendered first (underneath the track/fill circles) inside the same `<svg>`. `r="57"` — the track's own `r="54"` plus half its `stroke-width: 6` — so the fill reaches exactly the track's outer edge. Two things that don't work were tried and rejected first: (1) a `background`/`border-radius: 50%` on the outer `.criterion-ring` div — that div is a 96px **square**, while the SVG's track circle (per its `viewBox="0 0 120 120"`/`r=54` geometry) only fills about 90% of it, so a background there left a visible extra ring of `--surface-ground` outside the actual track stroke; (2) a fill circle at the track's own `r=54` — its edge sits exactly on the stroke's centerline, so the outer half of the stroke width (3px) would still show against the page background instead of the fill. `r=57` avoids both.
- `.criterion-ring--compact` (72px, used only by the Maximized Mode floating widget) inherits the same backdrop circle (it's in the shared SVG markup, not gated by size) — same `--surface-ground` fill, visually consistent at both sizes. Everything else about the compact variant is **unchanged** — out of scope for this spec.

### `CriterionCounterComponent`/`CriterionConsecutiveComponent` — `.criterion-counter` (non-compact)

No layout changes beyond the removed elements above — `display: flex; flex-direction: column; align-items: center; gap: 12px` unchanged. Removing the target-text and reached-msg elements is what shrinks the total height; the container's own `gap`/`padding` rules are untouched. `.criterion-counter--compact` (Maximized Mode) is unchanged.

### Resulting height budget (normal mode, `.exercise-shell__criterion` card)

Card padding (`16px` × 2, unchanged) + ring (`96px`) + gap (`12px`, unchanged) + button row (~`56px`, unchanged — a default-size `p-button` plus its `.kb-hint` label beneath) ≈ **196px**, under the ~200px target. Constant regardless of `reached()` state now (previously the conditional reached-message made the card taller once the goal was met — that layout jump is gone too, a side effect of the deletion rather than a separate change).

## Responsive

| Element                                | Mobile (< 480px)                                                                      | Desktop   |
| -------------------------------------- | ------------------------------------------------------------------------------------- | --------- |
| `.criterion-ring` (`size="normal"`)    | Same 96px — the old phone-specific 130px override is removed                          | 96px      |
| `.criterion-ring--compact`             | Unchanged (72px, out of scope)                                                        | Unchanged |
| `.criterion-counter__buttons`/kb-hints | Unchanged (`.kb-hint` already hides itself below 640px, pre-existing rule, untouched) | Unchanged |

## Loading state

N/A — unchanged from before; these components render synchronously off the already-resolved `criterion` Input, no fetch of their own.

## Empty states

N/A — unchanged; `criterion.count` always has a value by the time these components render (`repetitions`/`consecutive_repetitions` criteria always carry a `count`, enforced at the form level).

## CSS classes

```css
/* criterion-progress-ring.component.ts — size="normal", redefined */
.criterion-ring {
  position: relative;
  width: 96px;
  height: 96px;
}
.criterion-ring__backdrop {
  fill: var(--surface-ground);
  stroke: none;
}
.criterion-ring__svg {
  width: 96px;
  height: 96px;
  transform: rotate(-90deg);
}
.criterion-ring__track {
  fill: none;
  stroke: var(--surface-border);
  stroke-width: 6;
}
.criterion-ring__fill {
  fill: none;
  stroke: var(--primary-color);
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 339.3;
  transition:
    stroke-dashoffset 0.3s ease,
    stroke 0.3s ease;
}
.criterion-ring--reached .criterion-ring__fill {
  stroke: var(--success-color);
}
.criterion-ring__display {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: var(--text-xl);
  font-weight: 700;
}
.criterion-ring__value {
  color: var(--text-color);
  transition: color 0.2s;
}
.criterion-ring--reached .criterion-ring__value {
  color: var(--success-color);
}
.criterion-ring__separator,
.criterion-ring__goal {
  color: var(--text-color-secondary);
  font-size: var(--text-base);
}
/* the old @media (max-width: 479px) 130px override is deleted, not overridden */

/* .criterion-ring--compact and its children: unchanged, not reproduced here */
```

```css
/* criterion-counter.component.ts / criterion-consecutive.component.ts */
/* .criterion-counter__target and .criterion-counter__reached-msg rules are deleted
   (their elements no longer exist in the template) */
```

## i18n keys

The following keys are **removed** from `es.json` (both were exclusively used by the now-deleted template blocks, confirmed via repo-wide search — no other consumer):

| Removed key                               | Was                                    |
| ----------------------------------------- | -------------------------------------- |
| `execution.criterion.repetitions.target`  | "Objetivo: {{count}} repeticiones"     |
| `execution.criterion.repetitions.reached` | "¡Objetivo alcanzado!"                 |
| `execution.criterion.consecutive.target`  | "Objetivo: {{count}} series sin fallo" |
| `execution.criterion.consecutive.reached` | "¡Objetivo alcanzado!"                 |

`execution.criterion.consecutive.fail` ("Fallo", the danger button's tooltip/label) is **kept** — still in active use. The now-empty `execution.criterion.repetitions` object is removed entirely (would otherwise be `{}`); `execution.criterion.consecutive` stays, containing only `fail`.

No new i18n keys — this change only removes text, adds none.

## Validation

N/A — no form, no persisted domain data. Purely a display change to an already-rendered execution-time widget.
