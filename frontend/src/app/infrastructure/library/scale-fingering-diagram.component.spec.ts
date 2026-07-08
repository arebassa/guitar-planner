import { ScaleFingeringDiagramComponent } from './scale-fingering-diagram.component'
import type { ScaleFingering } from '../../domain/scale'

const OPEN_FINGERING: ScaleFingering = {
  id: 'fingering-1',
  scaleId: 'scale-1',
  label: 'Open position',
  order: 1,
  startFret: 0,
  fretSpan: 5,
  positions: [
    { string: 1, fret: 0, isRoot: false },
    { string: 2, fret: 1, isRoot: true },
    { string: 3, fret: 4, isRoot: false },
  ],
  createdAt: '2026-07-07T00:00:00.000Z',
  updatedAt: '2026-07-07T00:00:00.000Z',
}

const CLOSED_FINGERING: ScaleFingering = {
  ...OPEN_FINGERING,
  id: 'fingering-2',
  label: 'Fifth position',
  startFret: 5,
  positions: [
    { string: 1, fret: 5, isRoot: true },
    { string: 2, fret: 7, isRoot: false },
  ],
}

describe('ScaleFingeringDiagramComponent', () => {
  it('delegates the fret 0 (open string) range to the shared FretboardSvgComponent unchanged', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = OPEN_FINGERING

    // startFret/fretTo are passed straight through as fretFrom/fretTo — the
    // shared component owns the fret-0-becomes-a-gutter logic (ADR-0041).
    expect(comp.startFret).toBe(0)
    expect(comp.fretTo).toBe(4)
    expect(comp.isVisible({ string: 1, fret: 0, isRoot: false })).toBe(true)
  })

  it('keeps closed positions anchored to their configured start fret', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = CLOSED_FINGERING

    expect(comp.startFret).toBe(5)
    expect(comp.fretTo).toBe(9)
    expect(comp.isVisible({ string: 1, fret: 0, isRoot: false })).toBe(false)
  })

  it('builds one marker per visible position, with root positions styled as filled squares', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = OPEN_FINGERING
    comp.displayMode = 'note'

    const markers = comp.markers
    expect(markers).toHaveLength(3)

    const root = markers.find((m) => m.string === 2)
    expect(root).toMatchObject({ string: 2, fret: 1, shape: 'square', label: 'C' })

    const openString = markers.find((m) => m.string === 1)
    expect(openString).toMatchObject({ string: 1, fret: 0, shape: 'circle' })
  })

  it('omits labels in "empty" display mode', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = OPEN_FINGERING
    comp.displayMode = 'empty'

    expect(comp.markers.every((m) => m.label === undefined)).toBe(true)
  })

  it('drops positions outside the visible fret window', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = CLOSED_FINGERING

    // fret 0 is never visible once startFret > 0, even though it's still absent
    // from CLOSED_FINGERING.positions — this guards the filter itself, not the data.
    expect(comp.isVisible({ string: 1, fret: 0, isRoot: false })).toBe(false)
    expect(comp.markers).toHaveLength(2)
  })
})
