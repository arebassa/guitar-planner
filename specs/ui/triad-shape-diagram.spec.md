# TriadShapeDiagramComponent

## Metadata

- **Type**: shared component
- **Selector**: `app-triad-shape-diagram`
- **File**: `frontend/src/app/infrastructure/library/triad-shape-diagram.component.ts`

## Purpose

Read-only rendering of one `TriadShape`'s 3 relative fret offsets — a thin wrapper around the shared `app-fretboard-svg` (`FretboardSvgComponent`, ADR-0041), not a hand-drawn SVG: `FretboardSvgComponent` already renders a real 6-string neck, string names, fret markers, and note labels, and is the same component every other fretboard-based diagram in the app (scale fingerings, `fretboard_notes`, sweep drills) uses — there's no reason for a triad shape to look inconsistent with them, or for this component to reimplement neck-drawing logic the app already has. (An earlier version of this component hand-drew its own SVG grid — replaced after review; see git history if that geometry is ever needed again for reference.)

Used both as the small, non-interactive thumbnail inside each `library-triad-shapes-page` grid cell and as the live preview alongside `app-triad-shape-editor`'s own interactive grid.

Always shows **all 6 strings of the neck** (`ALL_STRINGS = [1, 2, 3, 4, 5, 6]`), not just the shape's own 3 — a 3-string diagram reads as a disconnected mini-grid with no relationship to a real fretboard; showing all 6, with markers only on the 3 the shape actually uses, lets it read as "these 3 strings out of 6." Unlike an earlier iteration, the 3 unused strings are **not** specially dimmed — `FretboardSvgComponent` has no such concept, and the absence of a marker already makes "not used" clear, the same convention scale fingering diagrams already use for strings a scale doesn't touch.

Purely relative — there is no root note involved. `fretOffset` values (`0`, `1`, `2`...) are passed straight through as each marker's `fret`, so the numbers `FretboardSvgComponent` draws along the bottom are relative offsets, not real fret positions.

## Inputs

- `shape = input.required<TriadShape>()`
- `size = input<'small' | 'normal'>('normal')` — `small` is the grid-cell thumbnail (`FretboardSvgComponent`'s `sm` preset, no string names, no marker labels); `normal` is the editor dialog's live preview (`md` preset, string names shown, each marker labeled with its own offset number).

## Derived state

- `fretTo = computed(() => Math.max(4, ...shape().notes.map(n => n.fretOffset)))` — `MIN_FRET_TO = 4` covers every seeded shape (max span 4); a shape edited past that still renders correctly, the grid simply extends. Always passed as `app-fretboard-svg`'s `fretTo`, with `fretFrom` hardcoded to `0`.
- `markers = computed<FretboardMarker[]>(() => shape().notes.map(n => ({ string: n.string, fret: n.fretOffset, label: size() === 'normal' ? String(n.fretOffset) : undefined })))`

## Template

```
app-fretboard-svg
  [fretFrom]="0"
  [fretTo]="fretTo()"
  [strings]="allStrings"        // always [1, 2, 3, 4, 5, 6]
  [showStringNames]="size() === 'normal'"
  [showNut]="false"             // a relative offset of 0 is not a real open string/nut — see below
  [size]="size() === 'small' ? 'sm' : 'md'"
  [markers]="markers()"
```

`showNut` is forced `false`: every `TriadShape` normalizes so at least one note has `fretOffset === 0` (see `library-triad-shapes-page.spec.md`'s Purpose section for why "open" doesn't generalize to a movable shape), and `fretFrom={0}` always triggers `FretboardSvgComponent`'s open-string gutter for that note (`hasOpenGutter`, ADR-0041) — unavoidable, since a fret-0 note must always be representable. Forcing `showNut = false` at least avoids drawing the thick nut nut bar that would otherwise visually claim "this is a real open string," which would be wrong for a relative offset.

## CSS

```css
:host {
  display: block;
  width: 100%;
}
```

`width: 100%` (not a fixed size) — the host must establish a real containing-block width for `app-fretboard-svg`'s own inner `<svg style="max-width: 100%">` to scale down against in a narrow context (e.g. `library-triad-shapes-page`'s `.shape-cell`); without it, percentage resolution has nothing concrete to resolve against and the SVG renders at its unclamped natural pixel size regardless of the container.

## i18n keys

None — purely numeric/graphical, no text requiring translation.

## Tests

File: `frontend/src/app/infrastructure/library/triad-shape-diagram.component.spec.ts`

Coverage:

- `allStrings` is always `[1, 2, 3, 4, 5, 6]`, regardless of the shape's own `stringSet`
- `markers()` maps each `shape.notes` entry to `{ string, fret: fretOffset }`, with `label: undefined` at `small` size and `label: String(fretOffset)` at `normal` size
- `fretTo()` is at least `4` even when every note is below it, and grows to cover a shape edited past offset 4
- The rendered `app-fretboard-svg` receives `fretFrom: 0`, `showNut: false`, `strings: [1..6]`, and this component's own `markers()`/`fretTo()` (queried via `DebugElement`, asserting on the child component instance's own signals — not just DOM structure)
- `size` maps `small → 'sm'` (no string names) and `normal → 'md'` (string names shown)
- Updates when `shape` input changes
