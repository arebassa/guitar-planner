# LibraryTriadShapesPage

## Metadata

- **Type**: page
- **Selector**: `app-library-triad-shapes-page`
- **File**: `frontend/src/app/infrastructure/library/library-triad-shapes-page.component.ts`
- **Route**: `/library/triad-shapes`

## Purpose

Edits the 48 canonical movable triad fingerings (4 qualities × 4 string sets × 3 inversions, ADR-0070) — a fixed matrix, not a growable list: no create or delete, only editing an always-existing combination back to a valid fingering.

## State

- `shapes = signal<TriadShape[]>([])` — all 48, loaded from the API
- `loading = signal(false)`
- `activeQuality = signal<TriadQuality>('major')` — active tab, one of `'major' | 'minor' | 'diminished' | 'augmented'`
- `editingShape = signal<TriadShape | null>(null)` — the shape currently open in the editor dialog; `null` means the dialog is closed
- `shapesForActiveQuality = computed<TriadShape[]>(() => this.shapes().filter(s => s.quality === this.activeQuality()))` — the 12 shapes shown in the active tab's grid
- `triadShapeService = inject(TriadShapeService)`
- `messageService = inject(MessageService)`

## Constants

```typescript
const QUALITIES: TriadQuality[] = ['major', 'minor', 'diminished', 'augmented']
const STRING_SETS: TriadStringSet[] = ['6-5-4', '5-4-3', '4-3-2', '3-2-1'] // row order, low to high
const INVERSIONS: TriadInversion[] = ['root', 'first', 'second'] // column order
```

`shapeAt(stringSet, inversion)`: looks up the one shape from `shapesForActiveQuality()` matching both — the grid always has exactly one match per cell (48 shapes = 4 qualities × 12 cells, enforced by the fixed matrix; API/seed guarantees this, no defensive "cell is empty" UI state needed).

## Template

```
p-toast

div.page-header
  div.header-text
    h1.page-title → 'library.triad_shape.title' | translate
    p.page-subtitle → 'library.triad_shape.subtitle' | translate

@if (loading()) {
  div.grid-skeleton
    @for (_ of [1,2,3,4]; track _) {
      p-skeleton height="240px" styleClass="w-full mb-2"
    }
} @else {
  p-tabs [value]="activeQuality()" (valueChange)="activeQuality.set($event)"
    p-tablist
      @for (quality of qualities; track quality) {
        p-tab [value]="quality" → 'library.triad_shape.quality.' + quality | translate
      }
    p-tabpanels
      @for (quality of qualities; track quality) {
        p-tabpanel [value]="quality"
          div.shape-grid
            div.shape-grid__corner
            @for (inversion of inversions; track inversion) {
              div.shape-grid__col-header → 'library.triad_shape.inversion.' + inversion | translate
            }
            @for (stringSet of stringSets; track stringSet) {
              div.shape-grid__row-header → 'library.triad_shape.string_set.' + stringSet | translate
              @for (inversion of inversions; track inversion) {
                button.shape-cell type="button" (click)="openEditor(shapeAt(stringSet, inversion))"
                  app-triad-shape-diagram [shape]="shapeAt(stringSet, inversion)" [size]="'small'"
              }
            }
      }
}

@if (editingShape(); as shape) {
  p-dialog [visible]="true" (visibleChange)="closeEditor()" [modal]="true" [draggable]="false" [style]="{width: '420px'}"
    ng-template pTemplate="header"
      span → editorTitle(shape)  // e.g. "Mayor · Cuerdas 4-3-2 · Raíz"

    app-triad-shape-editor #editor [shape]="shape"

    ng-template pTemplate="footer"
      p-button [text] severity="secondary"
        [label]: 'library.triad_shape.restore' | translate
        (onClick): restoreOriginal(shape)
      p-button [text] severity="secondary"
        [label]: 'action.cancel' | translate
        (onClick): closeEditor()
      p-button
        [label]: 'action.save' | translate
        (onClick): save(shape, editor.extractNotes())
}
```

`editorTitle(shape)`: `'library.triad_shape.quality.' + shape.quality | translate` + `' · '` + `'library.triad_shape.string_set.' + shape.stringSet | translate` + `' · '` + `'library.triad_shape.inversion.' + shape.inversion | translate`, all resolved via `TranslateService.instant()` (the dialog header is plain text, not a template with pipes).

## Interactions

- **ngOnInit**: `loadShapes()`.
- **loadShapes()**: `triadShapeService.getAll()` → `shapes.set(result)`. On error: `p-toast severity="error"` with `i18n: 'library.triad_shape.load_error'`.
- **openEditor(shape)**: `editingShape.set(shape)`.
- **closeEditor()**: `editingShape.set(null)`.
- **save(shape, notes)**: `triadShapeService.update(shape.id, { notes })` → on success, updates the matching entry in `shapes()` in place (or reloads via `loadShapes()`), `closeEditor()`, `messageService.add({ severity: 'success', summary: i18n 'library.triad_shape.save_success' })`. On error: `p-toast severity="error"` with `i18n: 'library.triad_shape.save_error'`, dialog stays open.
- **restoreOriginal(shape)**: `triadShapeService.restoreDefault(shape.id)` — backend recomputes the canonical fret offsets for this `(quality, stringSet, inversion)` from standard triad theory (root + 3rd + 5th intervals against EADGBE tuning) and overwrites the row; no separate "original value" column is stored client- or server-side, it's recomputed on demand. On success: reloads that shape into `shapes()`, `closeEditor()` if the dialog was open for this shape, `messageService.add({ severity: 'success', summary: i18n 'library.triad_shape.restore_success' })`. On error: `p-toast severity="error"` with `i18n: 'library.triad_shape.restore_error'`.

## Layout

### Page structure

`div.page-layout`: `display: flex; flex-direction: column; gap: 16px; padding: 24px; max-width: 960px; margin: 0 auto` — no side filter panel (unlike Scales) since there are only 4 qualities, already exposed as tabs, and no search (there's nothing free-text to search — every row is a fixed, named combination).

### Shape grid

`div.shape-grid`: CSS grid, `grid-template-columns: 120px repeat(3, 1fr); gap: 8px; justify-items: center` — first column is the row-header (string set names), remaining 3 columns are the inversions. `justify-items: center` keeps each `.shape-cell` compact and centered within its (wide, responsive) column instead of stretching to fill it. `.shape-grid__corner` is an empty cell (grid position [1,1]). Header cells (`.shape-grid__col-header`, `.shape-grid__row-header`) are centered, `font-weight: 600; font-size: var(--text-sm); color: var(--text-color-secondary)`.

### Shape cell

`.shape-cell`: `width: min(180px, 100%); border: 1px solid var(--surface-border); border-radius: 8px; background: var(--surface-card); display: flex; align-items: center; justify-content: center; padding: 8px; cursor: pointer; transition: border-color 0.15s, background 0.15s;` — the `width: min(180px, 100%)` caps the cell at a legible ~180px on desktop (an unconstrained `1fr` column would otherwise stretch the cell, and the `app-triad-shape-diagram` filling it, to ~270px) while still shrinking to fit narrower mobile columns. No `aspect-ratio` — `app-triad-shape-diagram`'s `small` size wraps `app-fretboard-svg`'s `sm` preset, whose natural shape is landscape (~173×140), not square; forcing a square box would either clip it or waste space. On hover, `border-color: var(--primary-color); background: var(--surface-hover)`. Contains only the `app-triad-shape-diagram` (small size) — no text label inside the cell (the row/column headers already say what it is).

## Responsive

| Element                                              | Mobile (< 768px)                                                         | Desktop (≥ 768px)                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------- |
| `.page-layout`                                       | `padding: 16px`                                                          | `padding: 24px`, `max-width: 960px`                     |
| `.shape-grid`                                        | `grid-template-columns: 72px repeat(3, 1fr); gap: 4px`                   | `grid-template-columns: 120px repeat(3, 1fr); gap: 8px` |
| `.shape-grid__row-header`, `.shape-grid__col-header` | `font-size: var(--text-xs)`                                              | `font-size: var(--text-sm)`                             |
| `p-dialog`                                           | `width: 100%` (near full-width, standard PrimeNG mobile dialog behavior) | `width: 420px`                                          |

## Loading state

`@if (loading())`: 4 `p-skeleton` blocks (one per quality tab's worth of grid), `height="240px"`. Error on load → `p-toast severity="error"`, grid stays empty (no retry button — matches Scales/Chords convention of relying on the toast + a manual page reload).

## Empty states

N/A — the 48 shapes always exist (seeded as Initial Content, ADR-0070); there is no reachable state where `shapesForActiveQuality()` has fewer than 12 entries under normal operation. If the API legitimately returns fewer (e.g. a fresh, unseeded dev database), the missing cells simply render nothing inside `app-triad-shape-diagram` rather than crashing — not a designed empty state, just graceful degradation.

## CSS classes

```css
.page-layout {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  max-width: 960px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.page-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
}

.page-subtitle {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.shape-grid {
  display: grid;
  grid-template-columns: 120px repeat(3, 1fr);
  gap: 8px;
  justify-items: center;
}

.shape-grid__corner {
  /* empty */
}

.shape-grid__col-header,
.shape-grid__row-header {
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  text-align: center;
}

.shape-cell {
  width: min(180px, 100%);
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.shape-cell:hover {
  border-color: var(--primary-color);
  background: var(--surface-hover);
}

@media (max-width: 767px) {
  .page-layout {
    padding: 16px;
  }
  .shape-grid {
    grid-template-columns: 72px repeat(3, 1fr);
    gap: 4px;
  }
  .shape-grid__row-header,
  .shape-grid__col-header {
    font-size: var(--text-xs);
  }
}
```

## i18n keys

| Key                                      | Spanish                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------- |
| `library.triad_shape.title`              | Formas de tríada                                                                       |
| `library.triad_shape.subtitle`           | Digitaciones movibles de las 48 combinaciones de calidad, juego de cuerdas e inversión |
| `library.triad_shape.load_error`         | Error al cargar las formas de tríada                                                   |
| `library.triad_shape.save_success`       | Forma guardada                                                                         |
| `library.triad_shape.save_error`         | Error al guardar la forma                                                              |
| `library.triad_shape.restore`            | Restaurar original                                                                     |
| `library.triad_shape.restore_success`    | Forma restaurada a su valor original                                                   |
| `library.triad_shape.restore_error`      | Error al restaurar la forma                                                            |
| `library.triad_shape.quality.major`      | Mayor                                                                                  |
| `library.triad_shape.quality.minor`      | Menor                                                                                  |
| `library.triad_shape.quality.diminished` | Disminuida                                                                             |
| `library.triad_shape.quality.augmented`  | Aumentada                                                                              |
| `library.triad_shape.inversion.root`     | Raíz                                                                                   |
| `library.triad_shape.inversion.first`    | 1ª inversión                                                                           |
| `library.triad_shape.inversion.second`   | 2ª inversión                                                                           |
| `library.triad_shape.string_set.6-5-4`   | Cuerdas 6-5-4                                                                          |
| `library.triad_shape.string_set.5-4-3`   | Cuerdas 5-4-3                                                                          |
| `library.triad_shape.string_set.4-3-2`   | Cuerdas 4-3-2                                                                          |
| `library.triad_shape.string_set.3-2-1`   | Cuerdas 3-2-1                                                                          |

Reused unchanged: `action.save`, `action.cancel`.

## Validation

No form on this page, and no validation needed in the editor dialog either: `app-triad-shape-editor` guarantees by construction that each of the shape's 3 strings always has exactly one fret offset (clicking a cell moves that string's note, it never clears it to "unset") — see `specs/ui/triad-shape-editor.spec.md`. Guardar is always enabled.

## API contract

`TriadShape` returned by the API:

- `id: string`
- `quality: 'major' | 'minor' | 'diminished' | 'augmented'`
- `stringSet: '6-5-4' | '5-4-3' | '4-3-2' | '3-2-1'`
- `inversion: 'root' | 'first' | 'second'`
- `notes: { string: number; fretOffset: number }[]` — exactly 3 entries, one per string in `stringSet` (e.g. `stringSet: '4-3-2'` → entries for strings 4, 3, 2), `fretOffset >= 0`, relative to the shape's own lowest note (at least one entry has `fretOffset === 0`)
- `source: 'seed' | 'user'` — traceability only (ADR-0065 convention), no behavior tied to it; `restoreOriginal` does not change this field
