# ADR-0024 — ChordFingering as structured data rendered by svguitar

A ChordFingering stores fret positions as a versioned JSONB payload (`fingeringData`) and renders it as an SVG diagram via `svguitar`. This replaces the earlier plan (ADR-0021) of storing an uploaded image in V1 and adding structured data in V2. Structured data ships in V1.

## Context

ADR-0021 planned `ChordFingering` with `image_path` and `fingering_data JSONB` — images first, structured data later. On review, images are opaque: you can display them but cannot filter by position, generate diagrams programmatically, or render consistently across screen and PDF. The `svguitar` library (v2.5.1, actively maintained, TypeScript native, SVG output) enables structured fingering data to render as high-quality diagrams from V1, making the image-first approach unnecessary.

## Decision

### Table: `chord_fingerings`

| Column          | Type     | Notes                             |
| --------------- | -------- | --------------------------------- |
| `id`            | UUID PK  |                                   |
| `chordId`       | UUID FK  | → `chords.id`                     |
| `label`         | String   | Required. E.g. "Posición abierta" |
| `fingeringData` | JSONB    | `ChordFingeringData` (see below)  |
| `createdAt`     | DateTime |                                   |
| `updatedAt`     | DateTime |                                   |

No `image_path` column. The SVG is generated at render time from `fingeringData` — never stored.

### `ChordFingeringData` format (own semantic format)

```typescript
interface ChordFingeringData {
  version: 1
  startFret: number // absolute fret where the diagram viewport starts (1 for open chords)
  strings: StringState[] // 6 entries: index 0 = string 1 (high e), index 5 = string 6 (low E)
  barre: BarreData | null
}

type StringState =
  | { type: 'fret'; fret: number } // absolute fret number pressed
  | { type: 'open' } // O — open string
  | { type: 'muted' } // X — muted string

interface BarreData {
  fret: number // absolute fret number
  fromString: number // 1-based (1 = high e)
  toString: number // 1-based (6 = low E)
}
```

Fret numbers are **absolute** (fret 5 = 5th fret on the neck). `startFret` is a viewport hint for the renderer. The rendering adapter converts from this format to svguitar's native `fingers[]` / `barres[]` API.

### Rendering adapter

The renderer lives in `infrastructure/adapters/rendering/chord-fingering-renderer.ts`. It maps `ChordFingeringData` to svguitar inputs and returns an SVG string. The domain and application layers never import svguitar directly.

### Interactive UI (fingering editor)

A `ChordFingeringEditorComponent` renders a 6×N fret grid:

- Click a cell → cycles: empty → fret pressed → empty
- Click a string header (above nut) → cycles: neutral → open (O) → muted (X)
- Double-click a fret row cell → activates barre for that row (fills `fromString`/`toString` automatically based on occupied strings)
- svguitar preview updates in real time as the user edits
- `startFret` controlled via a numeric input below the grid

Finger numbers (1–4) are **not captured in V1** — presence/absence only.

### Seeding from `@tombatossals/chords-db`

The Prisma seed imports fingerings for common chords from `@tombatossals/chords-db`. Their format (`frets[]` index 0 = low E, relative fret numbers, `baseFret`) is mapped to `ChordFingeringData` during seeding:

- Reverse the `frets` array (their index 0 is low E; ours is high e)
- Convert relative frets to absolute: `absoluteFret = relativeFret + baseFret - 1`
- `-1` → `{ type: 'muted' }`, `0` → `{ type: 'open' }`, `N` → `{ type: 'fret', fret: N }`
- `barres[]` → `BarreData` (first barre only in V1; multi-barre is rare)
- Label generated as `"Posición {n}"` (indexed per chord)

## Considered options

- **Upload image (ADR-0021 V1 plan)**: simple to implement but opaque — cannot filter, compare, or render on PDF without the original file. Rejected.
- **Own semantic format → svguitar adapter** (chosen): structured data is queryable and renderable on any target. svguitar is decoupled behind a rendering adapter, so it can be swapped or extended (e.g. render as PDF, render as PNG thumbnail). The adapter pattern matches the existing `ExerciseRendererPort` approach (ADR-0019).
- **Store svguitar's native format directly**: couples the DB schema to a third-party API. If svguitar changes its input format, all stored fingerings require migration. Rejected.
