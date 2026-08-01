import { resolveAbsolutePositions } from './triad-shape-resolution'
import type { TriadShape } from './triad-shape'

// major / 3-2-1 / root, per computeCanonicalTriadShapeNotes(major, '3-2-1', 'root')
// on the backend: string 3 -> +2, string 2 -> +2, string 1 -> +0.
const MAJOR_321_ROOT: TriadShape = {
  id: 'shape-1',
  quality: 'major',
  stringSet: '3-2-1',
  inversion: 'root',
  notes: [
    { string: 3, fretOffset: 2 },
    { string: 2, fretOffset: 2 },
    { string: 1, fretOffset: 0 },
  ],
  source: 'seed',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

function byString(positions: { string: number; fret: number }[], string: number): number {
  return positions.find((p) => p.string === string)!.fret
}

describe('resolveAbsolutePositions', () => {
  it('reproduces the canonical (reference-root C) frets when resolved against C', () => {
    const resolved = resolveAbsolutePositions(MAJOR_321_ROOT, 'C')
    expect(byString(resolved, 3)).toBe(5)
    expect(byString(resolved, 2)).toBe(5)
    expect(byString(resolved, 1)).toBe(3)
  })

  it('transposes to a different root, keeping the same relative shape', () => {
    const resolved = resolveAbsolutePositions(MAJOR_321_ROOT, 'D')
    expect(byString(resolved, 3)).toBe(7)
    expect(byString(resolved, 2)).toBe(7)
    expect(byString(resolved, 1)).toBe(5)
  })

  it('octave-shifts the whole shape up when the naive bass fret would push another string negative', () => {
    const resolved = resolveAbsolutePositions(MAJOR_321_ROOT, 'G')
    expect(byString(resolved, 3)).toBe(12)
    expect(byString(resolved, 2)).toBe(12)
    expect(byString(resolved, 1)).toBe(10)
  })

  it('never returns a negative fret, for any root', () => {
    const roots = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
    for (const root of roots) {
      const resolved = resolveAbsolutePositions(MAJOR_321_ROOT, root)
      expect(resolved.every((p) => p.fret >= 0)).toBe(true)
    }
  })

  it('resolves one position per note, preserving string numbers', () => {
    const resolved = resolveAbsolutePositions(MAJOR_321_ROOT, 'A')
    expect(resolved.map((p) => p.string).sort()).toEqual([1, 2, 3])
  })
})
