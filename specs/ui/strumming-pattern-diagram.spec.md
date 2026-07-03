# Strumming Pattern Diagram

## Metadata

- **Type**: component (read-only display, shared)
- **Selector**: `app-strumming-pattern-diagram`
- **File**: `frontend/src/app/infrastructure/shared/strumming-pattern-diagram.component.ts`
- **Used by**: `chord-progression-execution` and `chord-progression-screen-renderer` (issue #251); reusable by the `strumming` type renderer later.

## Purpose

Render a `StrummingPattern` as a read-only rhythmic grid (beat labels + stroke glyphs), reusing the exact visual grammar of the editable `strumming-pattern-form` grid.

## Inputs

```ts
readonly pattern = input.required<StrummingPattern>()   // the resolved library entity
readonly showLegend = input<boolean>(false)             // optional stroke legend below the grid
```

There are **no outputs** — this component is purely presentational and never interactive.

`StrummingPattern` (from `domain/strumming-pattern.ts`): `{ timeSignature, subdivision, bars, pattern: PatternCell[] }` where `PatternCell = { beat: number, stroke: StrokeType }` and `StrokeType = 'down' | 'up' | 'muted' | 'accent_down' | 'accent_up' | 'rest'`.

## State

Reuses the shared helpers already in `infrastructure/library/strumming-pattern-form.utils.ts` — **do not reimplement**:

- `computeGridCells(timeSignature, subdivision, bars, pattern): GridCell[]` — `GridCell = { index, beatLabel, stroke: StrokeType | null, isBeatStart }`.
- `strokeIcon(stroke): string` — `↓ ↑ ✕ ↓! ↑! —` (rest/empty → `—`).
- `cellsPerBar(ts, sub): number` — used for the column count.
- `STROKE_LEGEND` — `{ stroke, icon, labelKey }[]` for the optional legend.

```ts
readonly cells = computed<GridCell[]>(() => {
  const p = this.pattern()
  return computeGridCells(p.timeSignature, p.subdivision, p.bars, p.pattern)
})
readonly columnCount = computed(() => cellsPerBar(this.pattern().timeSignature, this.pattern().subdivision) * this.pattern().bars)
readonly legend = STROKE_LEGEND
strokeIcon = strokeIcon   // expose for the template
```

## Template

```
div.diagram-wrap                                    ← overflow-x: auto wrapper

  div.pattern-grid
    [style.grid-template-columns]="'repeat(' + columnCount() + ', minmax(0, 1fr))'"
    @for (cell of cells(); track cell.index)
      div.grid-cell
        [class.grid-cell--beat-start]="cell.isBeatStart"
        [class.grid-cell--active]="cell.stroke !== null"
        [ngClass]="'stroke-' + (cell.stroke ?? 'rest')"
        span.beat-label  {{ cell.beatLabel }}
        span.stroke-icon {{ strokeIcon(cell.stroke) }}

  @if (showLegend())
    div.pattern-legend
      @for (item of legend; track item.stroke)
        span.legend-item
          span.stroke-icon [ngClass]="'stroke-' + item.stroke"  {{ item.icon }}
          span  {{ item.labelKey | translate }}
```

> The grid renders as a single horizontal row of `columnCount()` cells (all bars in one row). `.grid-cell--beat-start` draws a left divider at each beat boundary. There is **no cursor / active-beat highlight** — the strumming pattern is a static rhythmic reference; the execution's cursor lives on the chord/degree row, not here.

## Interactions

None. Read-only, no click handlers, no outputs. `[ngClass]` / `computed` react to input changes automatically (e.g. if the parent swaps the `pattern` input).

## Layout

- `.diagram-wrap`: `overflow-x: auto` so wide patterns scroll horizontally instead of squashing or overflowing the page.
- `.pattern-grid`: CSS grid, `gap: 4px`, `grid-template-columns: repeat(columnCount(), minmax(0, 1fr))`.
- `.grid-cell`: `min-height: 56px`, bordered rounded box, centered column of beat label (top) + stroke glyph (bottom).
- `.pattern-legend`: flex row, `flex-wrap: wrap`, `gap: 12px`, `margin-top: 8px`.

## Responsive

| Element           | Mobile (< 768px)                                       | Desktop (≥ 768px)         |
| ----------------- | ------------------------------------------------------ | ------------------------- |
| `.pattern-grid`   | same grid; scrolls horizontally inside `.diagram-wrap` | same grid, fits container |
| `.diagram-wrap`   | `overflow-x: auto` (never overflows the page body)     | `overflow-x: auto`        |
| `.pattern-legend` | wraps to multiple rows                                 | single/few rows           |

## Loading state

None. The parent resolves `strummingPatternRef` and only mounts this component once the `StrummingPattern` is loaded; a load failure is the parent's concern.

## Empty states

None. A pattern whose `pattern` array has no cell for a position renders that cell as `—` (rest). An all-rests pattern is a valid render (a full row of `—`).

## CSS classes (component-scoped)

Extracted from `strumming-pattern-form` (drop the editable-only rules: `cursor: pointer`, `:hover`, and the readonly-dim `opacity`).

```css
.diagram-wrap {
  overflow-x: auto;
  width: 100%;
}

.pattern-grid {
  display: grid;
  gap: 4px;
}

.grid-cell {
  min-height: 56px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--surface-ground);
  gap: 2px;
  padding: 2px;
}

.grid-cell--beat-start {
  border-left: 2px solid var(--primary-color);
}

.grid-cell--active {
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
}

.beat-label {
  font-size: 10px;
  color: var(--text-color-secondary);
}

.stroke-icon {
  font-size: 18px;
  font-weight: bold;
}

.stroke-down,
.stroke-accent_down {
  color: var(--primary-color);
}

.stroke-up,
.stroke-accent_up {
  color: var(--green-500);
}

.stroke-muted {
  color: var(--text-color-secondary);
}

.pattern-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8rem;
  color: var(--text-color-secondary);
}
```

## i18n keys

No new keys. The optional legend reuses existing keys (already defined for the strumming form):

| Key                                     | Spanish       |
| --------------------------------------- | ------------- |
| `exercise.strumming.stroke.down`        | Abajo         |
| `exercise.strumming.stroke.up`          | Arriba        |
| `exercise.strumming.stroke.muted`       | Apagado       |
| `exercise.strumming.stroke.accent_down` | Acento abajo  |
| `exercise.strumming.stroke.accent_up`   | Acento arriba |

(Confirmed present in `es.json`; referenced by `STROKE_LEGEND`. The glyphs `↓ ↑ ✕ ↓! ↑! —` are not translated.)

## Validation

None — no form fields.
