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
  it('renders open strings outside the fretboard instead of as a fret zero column', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = OPEN_FINGERING

    expect(comp.visibleStartFret).toBe(1)
    expect(comp.visibleFretCount).toBe(4)
    expect(comp.fretIndices).toEqual([0, 1, 2, 3, 4])
    expect(comp.isVisible({ string: 1, fret: 0, isRoot: false })).toBe(true)
    expect(comp.posTransform({ string: 1, fret: 0, isRoot: false })).toBe('translate(-34, 0)')
    expect(comp.posTransform({ string: 2, fret: 1, isRoot: true })).toBe('translate(20, 22)')
  })

  it('keeps closed positions anchored to their configured start fret', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = CLOSED_FINGERING

    expect(comp.visibleStartFret).toBe(5)
    expect(comp.visibleFretCount).toBe(5)
    expect(comp.showsNut).toBe(false)
    expect(comp.isVisible({ string: 1, fret: 0, isRoot: false })).toBe(false)
    expect(comp.posTransform({ string: 1, fret: 5, isRoot: true })).toBe('translate(20, 0)')
  })
})
