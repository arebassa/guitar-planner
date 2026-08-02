import {
  resolveAbsolutePositions,
  averageFret,
  pickClosestInversion,
} from './triad-shape-resolution'
import type { TriadShape } from './triad-shape'
import type { ResolvedTriadPosition } from './triad-shape-resolution'
import type { TriadInversion } from './triad-shape'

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

interface Candidate {
  inversion: TriadInversion
  positions: ResolvedTriadPosition[]
}

function positionsAt(...frets: number[]): ResolvedTriadPosition[] {
  return frets.map((fret, i) => ({ string: i + 1, fret }))
}

describe('averageFret', () => {
  it('returns the mean fret across all positions', () => {
    expect(averageFret(positionsAt(8, 9, 10))).toBeCloseTo(9)
  })
})

describe('pickClosestInversion', () => {
  const ROOT: Candidate = { inversion: 'root', positions: positionsAt(10, 9, 8) } // avg 9
  const FIRST: Candidate = { inversion: 'first', positions: positionsAt(2, 4, 5) } // avg 3.667
  const SECOND: Candidate = { inversion: 'second', positions: positionsAt(4, 4, 4) } // avg 4

  it('falls back to the root inversion when there is no previous position (first round of a session)', () => {
    const chosen = pickClosestInversion([ROOT, FIRST, SECOND], null)
    expect(chosen.inversion).toBe('root')
  })

  it('falls back to the first candidate when root itself is not among the candidates', () => {
    const chosen = pickClosestInversion([FIRST, SECOND], null)
    expect(chosen.inversion).toBe('first')
  })

  it('picks the candidate with the smallest average-fret distance to the previous position', () => {
    // previous avg = 4.2 -> closest is SECOND (avg 4, distance 0.2) over FIRST (distance 0.533) and ROOT (distance 4.8)
    const previous = positionsAt(5, 4, 4) // avg 4.333... let's use exact values below
    const chosen = pickClosestInversion([ROOT, FIRST, SECOND], previous)
    expect(chosen.inversion).toBe('second')
  })

  it('breaks exact ties by preferring the lower inversion (root < first < second)', () => {
    const tiedFirst: Candidate = { inversion: 'first', positions: positionsAt(9, 9, 9) } // avg 9, same as ROOT
    const previous = positionsAt(9, 9, 9) // avg 9 — exact tie between ROOT and tiedFirst
    const chosen = pickClosestInversion([ROOT, tiedFirst, SECOND], previous)
    expect(chosen.inversion).toBe('root')
  })

  it('does not depend on candidate array order for a clear (non-tied) winner', () => {
    const previous = positionsAt(4, 4, 4) // avg 4, closest to SECOND
    const chosen = pickClosestInversion([SECOND, ROOT, FIRST], previous)
    expect(chosen.inversion).toBe('second')
  })
})
