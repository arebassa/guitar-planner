# TriadShapeDiagramComponent

## Metadata

- **Type**: shared component
- **Selector**: `app-triad-shape-diagram`
- **File**: `frontend/src/app/infrastructure/library/triad-shape-diagram.component.ts`

## Purpose

Read-only SVG rendering of one `TriadShape`'s 3 relative fret offsets on its 3 strings — a lightweight, custom-drawn diagram (not `svguitar`, unlike `ChordFingeringEditor`'s preview), since a triad shape has no barre, no open/muted states, and always exactly 3 strings — `svguitar`'s full chord-grid feature set would be overkill. Used both as the small, non-interactive thumbnail inside each `library-triad-shapes-page` grid cell and as the live preview alongside `app-triad-shape-editor`'s own interactive grid.

## Inputs

- `@Input({ required: true }) shape!: TriadShape`
- `@Input() size: 'small' | 'normal' = 'normal'` — `small` is the grid-cell thumbnail (no fret-offset numbers drawn, dots only); `normal` is the editor dialog's live preview (fret-offset numbers shown next to each dot).

## Geometry

Purely relative — there is no root note involved, so no absolute fret numbers are ever drawn, only offsets (`+0`, `+1`, `+2`...). 3 string columns (left = the string set's lowest-numbered string... actually **highest string number = lowest pitch**, so the leftmost column is the string set's highest number, e.g. for `stringSet: '4-3-2'` the columns left→right are string 4, string 3, string 2 — same left-to-right low-to-high pitch convention `ChordFingeringEditor` already uses), `FRET_ROWS = 5` relative-offset rows (`+0` through `+4` — covers every seeded shape, whose offsets are all ≤ 4; a shape edited to use a larger offset still renders, rows simply extend, this constant is a display default not a hard cap).

```typescript
const ML = 24 // left margin (offset-row labels)
const SS = 40 // string spacing
const FS = 36 // fret-row spacing
const NR = 9 // note circle radius
const FRET_ROWS = 5
const SVG_W = ML + 2 * SS + 20 // 3 strings = 2 gaps
const SVG_H = FRET_ROWS * FS + 12
```

`small` size scales the whole `viewBox` down via the SVG `width`/`height` attributes (fixed at `72×90`) while keeping the same `viewBox` coordinate system — no separate small-geometry constants needed.

## Template

```
svg.triad-shape-diagram [class.triad-shape-diagram--small]="size === 'small'" [viewBox]="'0 0 ' + SVG_W + ' ' + SVG_H"
  // 3 vertical string lines, full height
  // FRET_ROWS horizontal offset-row lines
  @if (size !== 'small') {
    // left-margin text labels: "+0", "+1", "+2", "+3", "+4" beside each row
  }
  // 3 note circles, one per shape.notes entry, positioned at (string column, fretOffset row)
  @if (size !== 'small') {
    // small numeric label centered inside each circle showing its own fretOffset (redundant with
    // the row it's on, but confirms at a glance while editing — matches the editor's own grid cells,
    // which show the same number)
  }
```

Note circles: `fill: var(--primary-color); stroke: none` (always — a triad shape has no accent/non-accent distinction, unlike `MetronomeCell`; every note is equally essential). Text labels (row labels and in-circle numbers, `normal` size only): `font-size: 10px; fill: var(--text-color-secondary)` for row labels, `font-size: 9px; fill: var(--primary-color-text); font-weight: 700` for in-circle numbers (matches the dark-on-cyan convention for text on a primary-colored fill).

## CSS classes

```css
.triad-shape-diagram {
  display: block;
  overflow: visible;
}

.triad-shape-diagram--small {
  width: 100%;
  height: 100%;
}
```

`normal` (non-small) renders at its natural `SVG_W × SVG_H` pixel size (no CSS width/height override — the `viewBox` and no `width`/`height` attribute override means it renders 1:1).

## i18n keys

None — purely numeric/graphical, no text requiring translation (offset numbers and row labels are digits and a literal `+`, not translatable strings).

## Tests

File: `frontend/src/app/infrastructure/library/triad-shape-diagram.component.spec.ts`

Coverage:

- Geometry helpers (`stringX`, `offsetY`) — pure math, given a string index and offset, returns the expected SVG coordinate
- Renders exactly 3 note circles regardless of `shape.notes` order
- `small` variant omits offset-row labels and in-circle numbers; `normal` variant includes both
- Updates when `shape` input changes (e.g. inside the editor dialog, where the preview must reflect live edits)
