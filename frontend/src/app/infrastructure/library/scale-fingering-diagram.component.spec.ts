import { ScaleFingeringDiagramComponent } from './scale-fingering-diagram.component'
import { FretboardSvgComponent } from '../shared/fretboard-svg.component'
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

// Minimal stub of the shared neck exposing the geometry methods the overlay uses.
function fakeNeck(fretFrom: number, fretSpacing: number) {
  const padH = 24
  return {
    fretX: (i: number) => padH + i * fretSpacing,
    fretMidX: (i: number) => padH + i * fretSpacing + fretSpacing / 2,
  } as unknown as FretboardSvgComponent
}

describe('ScaleFingeringDiagramComponent', () => {
  it('renders open strings outside the fretboard instead of as a fret zero column', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = OPEN_FINGERING

    expect(comp.visibleStartFret).toBe(1)
    expect(comp.visibleFretCount).toBe(4)
    expect(comp.fretTo).toBe(4)
    expect(comp.showsNut).toBe(true)
    expect(comp.isVisible({ string: 1, fret: 0, isRoot: false })).toBe(true)

    const neck = fakeNeck(comp.visibleStartFret, comp.FRET_W)
    // Open string sits one gap left of the nut (fretX(0) - OPEN_STRING_GAP = 24 - 34).
    expect(comp.dotX({ string: 1, fret: 0, isRoot: false }, neck)).toBe(-10)
    // Fret 1 is centred in the first cell (fretMidX(0) = 24 + 40/2).
    expect(comp.dotX({ string: 2, fret: 1, isRoot: true }, neck)).toBe(44)
  })

  it('keeps closed positions anchored to their configured start fret', () => {
    const comp = new ScaleFingeringDiagramComponent()
    comp.fingering = CLOSED_FINGERING

    expect(comp.visibleStartFret).toBe(5)
    expect(comp.visibleFretCount).toBe(5)
    expect(comp.fretTo).toBe(9)
    expect(comp.showsNut).toBe(false)
    expect(comp.isVisible({ string: 1, fret: 0, isRoot: false })).toBe(false)

    const neck = fakeNeck(comp.visibleStartFret, comp.FRET_W)
    // Fret 5 is the first visible cell (fretMidX(0) = 24 + 40/2).
    expect(comp.dotX({ string: 1, fret: 5, isRoot: true }, neck)).toBe(44)
  })
})
