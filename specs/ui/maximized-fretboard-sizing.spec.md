# Maximized Fretboard Sizing

## Metadata

- **Type**: component (shared rendering behavior — no new route, no new visual elements)
- **Files touched**:
  - `frontend/src/app/infrastructure/shared/fretboard-svg.component.ts` — new `maximized` input, dynamic scale computation, `ResizeObserver`-based container-width tracking.
  - `frontend/src/app/infrastructure/library/scale-fingering-diagram.component.ts` — new `@Input maximized`, forwarded to `app-fretboard-svg`.
  - `frontend/src/app/infrastructure/exercises/scales-execution.component.ts` — new `@Input maximized`, forwarded to `app-scale-fingering-diagram`.
  - `frontend/src/app/infrastructure/exercises/fretboard-notes-execution.component.ts` — new `@Input maximized`, forwarded to `app-fretboard-svg`.
  - `frontend/src/app/infrastructure/exercise-types/fretboard-sweep-execution.component.ts` — new `@Input maximized`, forwarded to `app-fretboard-svg`.
  - `frontend/src/app/infrastructure/exercise-types/guitar-pro-execution.component.ts` — new `@Input maximized`, forwarded to the heatmap's `app-fretboard-svg`.
  - `frontend/src/app/domain/exercise-type.ts` — `ExerciseExecutionComponent` interface gains an optional `maximized?: boolean` field.
  - `frontend/src/app/infrastructure/practices/practice-execution-page.component.ts` — new reactive effect pushing `maximized` into the currently-mounted dynamic component on every change (not just at creation).
- **Route**: `/practices/:id/execute` (no new route)

## Purpose

While in Maximized Execution Mode (see `CONTEXT.md`), make any visible fretboard diagram (`scales`, `fretboard_notes`, `fretboard_sweep` content, and Guitar Pro's optional heatmap overlay) actually bigger — filling the extra space maximizing frees up — instead of staying at its normal fixed pixel size with empty space around it.

## State

### `ExerciseExecutionComponent` interface (`domain/exercise-type.ts`) — addition

```ts
/** Only meaningful for scales/fretboard_notes/fretboard_sweep/guitar_pro
 *  (any type rendering a fretboard diagram as part of its content) — other
 *  types ignore it, same convention as `guitarProDisplay`. */
maximized?: boolean
```

### `PracticeExecutionPageComponent` — addition

A second reactive effect, alongside the existing "push `maximized` down at creation" concern already covered by the base dynamic-component-creation effect (which sets it once via `ref.setInput('maximized', ...)` at creation time, same as `keybindings`/`guitarProDisplay` today). Because the floating toggle can flip `maximized` **while the same exercise stays current** (no new component gets created), a dedicated effect re-pushes the live value into whatever is currently mounted:

```ts
effect(() => {
  const value = this.maximized()
  this.dynamicComponentRef()?.setInput('maximized', value)
})
```

`dynamicComponentRef` is already a signal (`signal<ComponentRef<ExerciseExecutionComponent> | null>(null)`), so this effect re-runs whenever either `maximized()` changes (user toggles) or `dynamicComponentRef()` changes (a new exercise's component was just created) — always keeping the mounted instance's `maximized` input in sync, with no special-casing needed in the creation effect itself.

### `ScalesExecutionComponent` / `FretboardNotesExecutionComponent` / `FretboardSweepExecutionComponent` / `GuitarProExecutionComponent` — addition

```ts
@Input() maximized = false
```

Forwarded straight through to whichever `app-fretboard-svg` (or `app-scale-fingering-diagram`, for scales) each renders — see `## Template`.

### `ScaleFingeringDiagramComponent` — addition

```ts
@Input() maximized = false
```

Forwarded straight through to `app-fretboard-svg`.

### `FretboardSvgComponent` — additions

```ts
readonly maximized = input<boolean>(false)

// Tracks the real available width of the element's parent container via
// ResizeObserver — not window.innerWidth, which would ignore page padding
// and could make the diagram overflow instead of actually fitting the 90%
// target. Not the component's own host width: that would create a circular
// feedback loop, since the host's rendered width already reflects whatever
// size the SVG currently is.
private readonly containerWidth = signal(0)

readonly basePreset = computed(() => SIZE_PRESETS[this.size()])

// Mirrors the existing svgWidth formula, but always at the *base* (size='sm'
// |'md'|'lg', unscaled) preset — deliberately never reads `scale()`, so
// `scale` can safely depend on this without a circular computed graph.
private readonly unscaledSvgWidth = computed(() => {
  const preset = this.basePreset()
  const hasGutter = this.fretFrom() === 0
  const padLeft = hasGutter ? preset.openStringGap + preset.dotRadius + 10 : preset.padRight
  const spaceSpan = this.fretTo() - (hasGutter ? 1 : this.fretFrom())
  return padLeft + preset.padRight + (spaceSpan + 1) * preset.fretSpacing
})

readonly scale = computed(() => {
  if (!this.maximized()) return 1
  const available = this.containerWidth()
  if (!available) return 1
  const unscaled = this.unscaledSvgWidth()
  if (unscaled <= 0) return 1
  return Math.min(MAX_FRETBOARD_SCALE, Math.max(1, (available * 0.9) / unscaled))
})

// Existing `preset` computed — now applies `scale()` on top of the base
// preset. Every other existing computed (fretSpacing, stringSpacing,
// dotRadius, fretMarkerRadius, openStringGap, padLeft, padRight, svgWidth,
// svgHeight...) reads from `preset()` exactly as it does today — none of
// them change, they just receive already-scaled numbers when maximized.
readonly preset = computed(() => {
  const base = this.basePreset()
  const s = this.scale()
  if (s === 1) return base
  return {
    fretSpacing: base.fretSpacing * s,
    stringSpacing: base.stringSpacing * s,
    dotRadius: base.dotRadius * s,
    fretMarkerRadius: base.fretMarkerRadius * s,
    openStringGap: base.openStringGap * s,
    padRight: base.padRight * s,
  }
})
```

```ts
const MAX_FRETBOARD_SCALE = 4
```

**Container width tracking** (constructor, using `inject(ElementRef)`):

```ts
private readonly elementRef = inject(ElementRef<HTMLElement>)
private resizeObserver: ResizeObserver | null = null

ngOnInit(): void {
  const parent = this.elementRef.nativeElement.parentElement
  if (!parent) return
  this.resizeObserver = new ResizeObserver((entries) => {
    const width = entries[0]?.contentRect.width ?? 0
    this.containerWidth.set(width)
  })
  this.resizeObserver.observe(parent)
}

ngOnDestroy(): void {
  this.resizeObserver?.disconnect()
}
```

`FretboardSvgComponent` becomes `implements OnInit, OnDestroy` (it doesn't implement either today). No debouncing on the observer callback — `ResizeObserver` already batches natively; add debouncing later only if it proves janky in practice.

## Template

No new template structure — only new input bindings threaded through the existing chains:

```
PracticeExecutionPageComponent
  effect: dynamicComponentRef()?.setInput('maximized', maximized())

  → ScalesExecutionComponent            [maximized]
      → app-scale-fingering-diagram     [maximized]
          → app-fretboard-svg           [maximized]

  → FretboardNotesExecutionComponent    [maximized]
      → app-fretboard-svg               [maximized]

  → FretboardSweepExecutionComponent    [maximized]
      → app-fretboard-svg               [maximized]

  → GuitarProExecutionComponent         [maximized]
      → app-fretboard-svg (heatmap)     [maximized]   ← only when showHeatmap()
```

## Interactions

- No new user-facing interactions — this is a pure rendering-size response to the existing Maximized Execution Mode toggle (`practice-execution-page.component.ts`'s `toggleMaximized()`, unchanged) and to browser window resize while maximized (via the `ResizeObserver`, see `## State`).
- Toggling maximized on/off: the existing dedicated effect (see `## State`) pushes the new value into the mounted component; `FretboardSvgComponent`'s `scale` computed recalculates immediately (returns `1` the instant `maximized` goes back to `false`, restoring the exact normal fixed-preset rendering — no lingering scaled state).
- Resizing the browser window while maximized: the `ResizeObserver` fires, `containerWidth` updates, `scale`/`preset`/`svgWidth`/`svgHeight` all recompute reactively, the SVG re-renders at the new size.

## Layout

The `<svg>`'s own `width`/`height`/`viewBox` attributes simply report larger numbers when maximized, per `## State`'s `scale` computation — no new layout elements. `fretboard_notes`' `.fretboard-wrap`, `fretboard_sweep`'s `.fretboard-section`, and Guitar Pro's `.gp-heatmap` all already wrap `app-fretboard-svg` directly in a `display: flex; justify-content: center` container (row direction, default `align-items: stretch`) — the container itself always reports its true available width; only the child is centered, unaffected. `scales-execution.component.ts`'s `.fretboard-wrap` equivalent (`.fingerings`) doesn't have `overflow-x: auto` today — add it, matching the other three, so a maximized+scaled diagram that doesn't fit the container scrolls instead of overflowing the page.

**Real bug found and fixed during implementation** — `scales` goes through an extra wrapping component (`app-scale-fingering-diagram`) the other three don't have, and its immediate container, `.fingering-block`, used `align-items: center` (column direction, so _center_ means shrink-wrap along the cross/horizontal axis). That made `app-scale-fingering-diagram`'s own box always exactly as wide as its current content — the SVG itself — so `FretboardSvgComponent`'s `ResizeObserver` (which measures its own parent, i.e. `app-scale-fingering-diagram`) kept reporting back the diagram's _current_ size, never the container's real available width: a circular, stuck-at-1× measurement that silently produced `scale === 1` forever, even fully maximized. Fixed by:

- Removing `align-items: center` from `.fingering-block` (default `stretch` applies instead, so `app-scale-fingering-diagram` now takes the full available width like a normal block-level child).
- Adding `:host { display: flex; justify-content: center; }` to `ScaleFingeringDiagramComponent` itself, so the (now full-width) host still visually centers the diagram inside it — replicating the exact same centering mechanism the other three consumers already use one level higher up.

## Responsive

| Context                                                                                      | Behavior                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Not maximized (any viewport)                                                                 | Unchanged — fixed `sm`/`md`/`lg` preset exactly as today.                                                                                                                                              |
| Maximized, desktop, wide enough container                                                    | Grows to fill 90% of the real available container width, capped at 4× the base preset.                                                                                                                 |
| Maximized, desktop, container narrower than the base preset already needs (many frets shown) | `scale` clamps to `1` (the `Math.max(1, ...)` floor) — never shrinks below the normal fixed size; existing horizontal scroll (or the new one added to scales) applies exactly as it does un-maximized. |
| Maximized, mobile                                                                            | Same computation, no special-casing — `containerWidth` naturally reflects the narrower viewport, so `scale` comes out smaller there than on desktop for the same exercise, but never below `1`.        |
| Window resized while maximized                                                               | Recalculates live via `ResizeObserver`.                                                                                                                                                                |

## Loading state

N/A — no data fetching involved in this change; `FretboardSvgComponent` is a pure presentational component driven entirely by inputs already resolved by its callers.

## Empty states

N/A — no list or panel introduced; this only changes the numeric size of an already-existing diagram.

## CSS classes

`scales-execution.component.ts` (mirrors the existing `.fretboard-wrap`/sweep-drill overflow handling, which `fretboard_notes`/`fretboard_sweep` already have, and drops the shrink-wrap-causing `align-items: center` — see `## Layout`):

```css
.fingerings {
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-x: auto; /* new — a maximized, scaled-up diagram may exceed the container */
}
.fingering-block {
  display: flex;
  flex-direction: column;
  /* align-items: center removed — see ## Layout */
}
```

`scale-fingering-diagram.component.ts` (new — this component had no styles of its own before):

```css
:host {
  display: flex;
  justify-content: center;
}
```

No other CSS changes — everything else is computed SVG attribute values (`width`, `height`, `viewBox`, `r`, coordinates), not CSS.

## i18n keys

None — no new user-facing text.

## Validation

N/A — no form, no persisted data. The only "guard" is the `Math.max(1, ...)` floor and the `MAX_FRETBOARD_SCALE = 4` ceiling in `FretboardSvgComponent.scale`, both pure implementation safeguards documented in `## State`.
