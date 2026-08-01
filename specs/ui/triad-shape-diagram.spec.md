# TriadShapeDiagramComponent

## Metadata

- **Type**: shared component
- **Selector**: `app-triad-shape-diagram`
- **File**: `frontend/src/app/infrastructure/library/triad-shape-diagram.component.ts`

## Purpose

Read-only SVG rendering of one `TriadShape`'s 3 relative fret offsets — a lightweight, custom-drawn diagram (not `svguitar`, unlike `ChordFingeringEditor`'s preview), since a triad shape has no barre, no open/muted states, and always exactly 3 sounding notes — `svguitar`'s full chord-grid feature set would be overkill. Used both as the small, non-interactive thumbnail inside each `library-triad-shapes-page` grid cell and as the live preview alongside `app-triad-shape-editor`'s own interactive grid.

Always draws **all 6 strings of the neck**, not just the shape's own 3 — showing only 3 abstract lines read as a disconnected mini-grid with no relationship to a real fretboard; drawing all 6 (with the 3 the shape doesn't use dimmed) lets the shape read as "these 3 strings out of 6, positioned here."

## Inputs

- `@Input({ required: true }) shape!: TriadShape`
- `@Input() size: 'small' | 'normal' = 'normal'` — `small` is the grid-cell thumbnail (no fret-offset numbers drawn, dots only); `normal` is the editor dialog's live preview (fret-offset numbers shown next to each dot).

## Geometry

Purely relative — there is no root note involved, so no absolute fret numbers are ever drawn, only offsets (`+0`, `+1`, `+2`...). 6 string columns, left→right = string 6 (lowest pitch) → string 1 (highest pitch) — same low-to-high pitch convention `ChordFingeringEditor` already uses — always in this fixed order regardless of the shape's own `stringSet`. `FRET_ROWS = 5` relative-offset rows (`+0` through `+4` — covers every seeded shape, whose offsets are all ≤ 4; a shape edited to use a larger offset still renders, rows simply extend, this constant is a display default not a hard cap).

```typescript
const ALL_STRINGS = [6, 5, 4, 3, 2, 1]
const ML = 24 // left margin (offset-row labels)
const SS = 40 // string spacing
const FS = 36 // fret-row spacing
const NR = 9 // note circle radius
const FRET_ROWS = 5
const SVG_W = ML + (ALL_STRINGS.length - 1) * SS + 20 // 6 strings = 5 gaps
const SVG_H = FRET_ROWS * FS + 12
```

The `<svg>` always carries explicit `[attr.width]="svgW"` and `[attr.height]="svgH"` (in addition to `viewBox`) so it has a well-defined intrinsic size in every flex/grid context it's dropped into — without them, a flex-item `<svg>` with only a `viewBox` can collapse to zero width in some browsers (this bit the `normal`-size preview inside `app-triad-shape-editor`'s `.editor-wrap` flex row once the viewBox grew to fit 6 strings). `small` size then overrides those attributes back down via CSS (`width: 100%; height: 100%` — see CSS classes below), so the two sizing mechanisms don't conflict.

## Template

```
svg.triad-shape-diagram [class.triad-shape-diagram--small]="size === 'small'" [viewBox]="'0 0 ' + SVG_W + ' ' + SVG_H" [width]="SVG_W" [height]="SVG_H"
  // 6 vertical string lines, full height, one per ALL_STRINGS entry
  //   opacity 0.9 if this string is in the shape's own stringSet, else 0.3 (dimmed)
  // FRET_ROWS horizontal offset-row lines
  @if (size !== 'small') {
    // left-margin text labels: "+0", "+1", "+2", "+3", "+4" beside each row
  }
  // 3 note circles, one per shape.notes entry, positioned at (that string's fixed column in
  // ALL_STRINGS, fretOffset row) — never at a column computed from the shape's own 3-string set
  @if (size !== 'small') {
    // small numeric label centered inside each circle showing its own fretOffset (redundant with
    // the row it's on, but confirms at a glance while editing — matches the editor's own grid cells,
    // which show the same number)
  }
```

Note circles: `fill: var(--primary-color); stroke: none` (always — a triad shape has no accent/non-accent distinction, unlike `MetronomeCell`; every note is equally essential). Lines (both string and fret-row): `stroke: var(--text-color-secondary)` — **not** `var(--surface-border)` (`#1E2530`, a divider/border tone that reads as near-invisible against the `#0F172A` page background for a grid meant to be read at a glance; `--text-color-secondary` is the same lighter gray used for labels/metadata elsewhere in the app, per `DESIGN.md`). String lines: `opacity: 0.9` for the shape's own 3 strings, `opacity: 0.3` for the other 3. Fret-row lines: `opacity: 0.5` (always — there's no active/inactive distinction between rows). Text labels (row labels and in-circle numbers, `normal` size only): `font-size: 10px; fill: var(--text-color-secondary)` for row labels, `font-size: 9px; fill: var(--primary-color-text); font-weight: 700` for in-circle numbers (matches the dark-on-cyan convention for text on a primary-colored fill).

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

`normal` (non-small) renders at its explicit `SVG_W × SVG_H` pixel size (the `[width]`/`[height]` attributes above, at 1:1 with the `viewBox` — no CSS override).

## i18n keys

None — purely numeric/graphical, no text requiring translation (offset numbers and row labels are digits and a literal `+`, not translatable strings).

## Tests

File: `frontend/src/app/infrastructure/library/triad-shape-diagram.component.spec.ts`

Coverage:

- Geometry helpers (`stringX`, `offsetY`, `stringIndex`) — pure math, given a string number or index, returns the expected fixed-6-string SVG coordinate
- `isActiveString` — true only for the shape's own 3 strings
- Renders exactly 3 note circles regardless of `shape.notes` order
- Always renders exactly 6 string lines, 3 at opacity 0.9 and 3 at opacity 0.3
- `small` variant omits offset-row labels and in-circle numbers; `normal` variant includes both
- Updates when `shape` input changes (e.g. inside the editor dialog, where the preview must reflect live edits) — both the active/dimmed string split and the note positions
