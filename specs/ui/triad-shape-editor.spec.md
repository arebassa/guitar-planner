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
      // 3 vertical string lines, full height — stroke: var(--text-color-secondary), opacity: 0.9
      //   (not var(--surface-border) — that divider tone is near-invisible against the page
      //   background for a grid meant to be read at a glance, see app-triad-shape-diagram's spec)
      // FRET_ROWS (5) horizontal offset-row lines — same stroke, opacity: 0.5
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

Same per-cell constants as `app-triad-shape-diagram` (`ML = 24, SS = 40, FS = 36, NR = 9, FRET_ROWS = 5`) — this component's own SVG is the interactive counterpart of that diagram's read-only rendering, deliberately kept visually identical cell-for-cell. The two differ only in string count: this grid is only ever the editable 3 strings (`strings()`, from `shape.stringSet`) since editing a string this shape doesn't use is meaningless, while the shared diagram it feeds (`previewShape()`, `normal` size) always draws all 6 — so `SVG_W` here is `ML + 2 * SS + 20` (3 strings, narrower than the preview's own `SVG_W`), not shared between the two.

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
- Geometry helpers (`stringX`, `offsetY`) — pure math, same as `triad-shape-diagram.component.spec.ts`'s own coverage
- Switching to a different `shape` Input (dialog reused for a second shape without being destroyed) resets `notes()` to the new shape's own values, not a merge with the previous edit
