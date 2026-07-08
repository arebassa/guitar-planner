# Fretboard marker rendering unified in FretboardSvgComponent

`FretboardSvgComponent` owns all fretboard-diagram note rendering: a rich `FretboardMarker[]`
input (`string`, `fret`, optional `shape`, `filled`, `label`, `color`) replaces the previous
thin `highlightedPositions: {string, fret}[]` input plus the ad-hoc `<ng-content>` overlay that
`ScaleFingeringDiagramComponent` used for root-square and note/finger/interval label styling.
Open strings (`fret === 0`) are unconditionally positioned in a reserved left gutter, outside
the fret grid — this is a physical fact of the instrument (an open string is not "inside" any
fret), not a per-consumer style choice, so it is not configurable. `size` (`sm` | `md` | `lg`)
replaces the raw pixel inputs `fretSpacing`/`stringSpacing`/`padH`, so no consumer computes its
own scaling or gutter math.

## Considered Options

- **Thin geometry helper**: expose a public position method (e.g. `notePosition(pos)`) that
  correctly places fret 0 in the gutter, while leaving all visual styling (shape, labels, fill)
  to per-consumer `<ng-content>` overlays, as `ScaleFingeringDiagramComponent` already did.
  Rejected: three consumers (`fretboard_notes`, `fretboard_sweep`, scale fingering diagrams)
  need the same marker styling logic (filled/hollow dot, optional label), and duplicating that
  per exercise type — inconsistently, as found during this review — was the actual bug that
  prompted this decision.
- **Rich unified marker API** (chosen): the shared component renders shape, fill, label, and
  color itself from plain data. Consumers never touch SVG or gutter geometry.

## Consequences

- `openStringAsRing`, `highlightColor`, and `padH` are removed from `FretboardSvgComponent`'s
  public API — this is a breaking change for all three consumers, migrated together.
- `ScaleFingeringDiagramComponent` no longer projects its own SVG via `<ng-content>`; it computes
  a `FretboardMarker[]` and passes it down like the other two consumers.
- `chord-diagram.component.ts` (ChordFingering rendering via `svguitar`, ADR-0024) is unaffected
  — it is a separate rendering technology and was not in scope for this change.
