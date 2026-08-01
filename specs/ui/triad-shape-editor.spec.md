# TriadShapeEditorComponent

## Metadata

- **Type**: shared component
- **Selector**: `app-triad-shape-editor`
- **File**: `frontend/src/app/infrastructure/library/triad-shape-editor.component.ts`

## Purpose

Interactive grid editor for one `TriadShape`'s 3 relative fret offsets — click a cell to set which relative fret (`+0`–`+4`) a given string uses. Simpler than `ChordFingeringEditorComponent`: no open/muted toggle, no barre, no `label`/`startFret` fields, because a movable triad shape always has exactly 3 sounding notes (one per string in its `stringSet`, never open/muted as a stored state — see `library-triad-shapes-page.spec.md`'s Purpose section for why "open" doesn't generalize to a movable shape).

## Inputs

- `@Input({ required: true }) shape!: TriadShape` — supplies `stringSet` (which 3 strings are editable) and the initial `notes` to seed from.

## Public methods

- `extractNotes(): { string: number; fretOffset: number }[]` — returns the current 3 notes, read by the parent dialog on Guardar (called via a template reference variable, e.g. `#editor`, same convention `library-triad-shapes-page.spec.md` uses).

## State (internal signals)

- `notes = signal<{ string: number; fretOffset: number }[]>([])` — seeded from `shape.notes` in `ngOnChanges` whenever `shape` changes (including the first change — the dialog can be reopened for a different shape without destroying/recreating this component if the parent chooses to keep it mounted, so first-change must be handled the same as later ones, same convention as `MetronomeWidgetComponent`'s `bpm`/`preset` handling, ADR-0066/0069).

`strings` (the 3 editable string numbers, in display column order) is derived from `shape.stringSet` via a pure helper, not stored as its own signal — e.g. `'4-3-2'` → `[4, 3, 2]`.

## Template

```
div.editor-wrap
  div.editor-grid-wrap
    svg.editor-grid [viewBox]="'0 0 ' + SVG_W + ' ' + SVG_H"
      // 3 vertical string lines, full height — stroke: var(--text-color), stroke-width: 1.5,
      //   vector-effect: non-scaling-stroke, opacity: 0.85 (not var(--surface-border), and not
      //   var(--text-color-secondary) either — both proved too low-contrast against the page
      //   background for a grid meant to be read at a glance)
      // FRET_ROWS (5) horizontal offset-row lines — same stroke/width/vector-effect, opacity: 0.4
      // left-margin text labels "+0".."+4", one per row
      // 3 note circles at each note's (string column, fretOffset row) — same visual language as
      // app-triad-shape-diagram's 'normal' size, in-circle offset number included
      // transparent click-target rects, one per (string column × offset row) cell — 3×5 = 15 total
    p.hint → 'library.triad_shape_editor.hint' | translate

  div.preview-wrap
    label → 'library.triad_shape_editor.preview' | translate
    app-triad-shape-diagram [shape]="previewShape()" size="normal"
```

`previewShape()` (computed): `{ ...shape, notes: notes() }` — a shape-shaped object combining the input `shape`'s identity fields with the live-edited `notes()`, fed straight into the shared diagram component so the preview always matches the grid's current state with no duplicated rendering logic.

## Interactions

- **Cell click** — `setOffset(stringNumber, fretOffset)`: replaces the entry for `stringNumber` in `notes()` with `{ string: stringNumber, fretOffset }` (creates a new array, keeps the other 2 strings' entries unchanged, keeps array order stable). No toggle/cycle — clicking a cell always sets that exact value, clicking the string's already-active cell is a no-op (same value, harmless re-set).
- **ngOnChanges**: on any change to `shape` (including first), `notes.set(shape.notes)` (a fresh copy, so in-editor mutations never leak back into the `shape` Input object itself).

## Layout

`.editor-wrap`: `display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap` — same two-column (grid + preview) layout `ChordFingeringEditorComponent` uses, minus its `start-fret-row`/`barre-info` blocks (not applicable here). In the 420px-wide dialog this renders in, the preview (wider than the editable grid, since it always draws all 6 strings — see `app-triad-shape-diagram`'s spec) has no room to sit beside the grid and wraps onto its own row below it; `flex-wrap: wrap` is there specifically for this, not just as a generic safety net.

`.editor-grid-wrap`: `display: flex; flex-direction: column; gap: 8px`.

`.preview-wrap`: `display: flex; flex-direction: column; align-items: center; gap: 8px`.

## Geometry

`ML = 24, SS = 40, FS = 36, NR = 9, FRET_ROWS = 5` — `SVG_W = ML + 2 * SS + 20` (3 strings, 2 gaps), `SVG_H = FRET_ROWS * FS + 12`. This is now the **only** place these constants exist: `app-triad-shape-diagram` no longer hand-draws its own grid (it wraps the shared `app-fretboard-svg`, ADR-0041, with its own internal `sm`/`md` presets — see that component's spec), so there is nothing left to keep visually identical to. This grid stays hand-drawn, and stays deliberately narrower (3 columns, not 6), because it needs click targets, which the read-only shared component doesn't support — editing a string this shape doesn't use is meaningless anyway, so there's no reason to show more than the editable 3.

Click-target rects: one per `(string column, offset row)` cell, `width: SS - 4, height: FS - 4`, centered on that cell, `fill: transparent`, `cursor: pointer` — rendered last (top z-order) so they always receive the click regardless of what's drawn underneath (same "clickable layer last" discipline as `ChordFingeringEditorComponent`'s own render order).

## CSS classes

```css
.editor-wrap {
  display: flex;
  gap: 24px;
  align-items: flex-start;
  flex-wrap: wrap;
}

.editor-grid-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.editor-grid {
  display: block;
  overflow: visible;
  user-select: none;
}

.hint {
  font-size: 0.75rem;
  color: var(--text-color-secondary);
  opacity: 0.7;
  max-width: 200px;
}

.preview-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
```

## i18n keys

| Key                                  | Spanish                                                  |
| ------------------------------------ | -------------------------------------------------------- |
| `library.triad_shape_editor.hint`    | Clic en una celda: fija el traste relativo de esa cuerda |
| `library.triad_shape_editor.preview` | Vista previa                                             |

## Tests

File: `frontend/src/app/infrastructure/library/triad-shape-editor.component.spec.ts`

Coverage:

- `ngOnChanges` seeds `notes()` from `shape.notes`, including on the first change
- `setOffset` replaces only the targeted string's entry, leaves the other 2 untouched
- `setOffset` with the currently-active value is a harmless no-op (same resulting array shape)
- `extractNotes()` returns the live `notes()` value
- `previewShape()` combines the input `shape`'s identity fields with live `notes()`
- Geometry helpers (`stringX`, `offsetY`) — pure math, given a string index or offset, returns the expected SVG coordinate (this component's own grid, no longer shared with `app-triad-shape-diagram`, which delegates its geometry to `app-fretboard-svg`)
- Switching to a different `shape` Input (dialog reused for a second shape without being destroyed) resets `notes()` to the new shape's own values, not a merge with the previous edit
