import { describe, it, expect } from 'vitest'
import {
  computeCanonicalTriadShapeNotes,
  stringsOfSet,
} from '../domain/services/triad-shape-math.js'
import {
  TRIAD_QUALITIES,
  TRIAD_STRING_SETS,
  TRIAD_INVERSIONS,
} from '../domain/model/triad-shape.entity.js'

const STRING_TUNING: Record<number, number> = { 1: 4, 2: 11, 3: 7, 4: 2, 5: 9, 6: 4 }
const TRIAD_INTERVALS: Record<string, readonly [number, number, number]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
}
const BASS_INTERVAL_INDEX: Record<string, number> = { root: 0, first: 1, second: 2 }

/** Mirrors the bass-anchored resolution `resolveAbsolutePositions` (issue
 *  #508) will implement for real — used here only to verify each seeded
 *  shape's stored offsets actually produce a musically correct triad once
 *  resolved for a concrete root, not just that the offsets look plausible. */
function resolveForReferenceRoot(
  quality: string,
  stringSet: string,
  inversion: string,
  notes: { string: number; fretOffset: number }[],
) {
  const strings = stringsOfSet(stringSet as never)
  const bassString = strings[0]!
  const bassIntervalClass = TRIAD_INTERVALS[quality]![BASS_INTERVAL_INDEX[inversion]!]!
  let bassActualFret = (((bassIntervalClass - STRING_TUNING[bassString]!) % 12) + 12) % 12
  const bassNote = notes.find((n) => n.string === bassString)!

  for (let guard = 0; guard < 5; guard++) {
    const frets = notes.map((n) => bassActualFret + (n.fretOffset - bassNote.fretOffset))
    if (frets.every((f) => f >= 0)) break
    bassActualFret += 12
  }

  return notes.map((n) => {
    const fret = bassActualFret + (n.fretOffset - bassNote.fretOffset)
    const pitchClass = (((STRING_TUNING[n.string]! + fret) % 12) + 12) % 12
    return { string: n.string, fret, pitchClass }
  })
}

describe('stringsOfSet', () => {
  it('parses a stringSet into its numeric strings, low-to-high pitch order', () => {
    expect(stringsOfSet('4-3-2')).toEqual([4, 3, 2])
    expect(stringsOfSet('6-5-4')).toEqual([6, 5, 4])
  })
})

describe('computeCanonicalTriadShapeNotes', () => {
  it('returns exactly 3 notes, one per string in the set', () => {
    const notes = computeCanonicalTriadShapeNotes('major', '4-3-2', 'root')
    expect(notes).toHaveLength(3)
    expect(new Set(notes.map((n) => n.string))).toEqual(new Set([4, 3, 2]))
  })

  it('is deterministic — same inputs always produce the same offsets', () => {
    const a = computeCanonicalTriadShapeNotes('minor', '5-4-3', 'first')
    const b = computeCanonicalTriadShapeNotes('minor', '5-4-3', 'first')
    expect(a).toEqual(b)
  })

  describe('all 48 combinations', () => {
    for (const quality of TRIAD_QUALITIES) {
      for (const stringSet of TRIAD_STRING_SETS) {
        for (const inversion of TRIAD_INVERSIONS) {
          it(`${quality} ${stringSet} ${inversion} is a valid, compact, correct triad`, () => {
            const notes = computeCanonicalTriadShapeNotes(quality, stringSet, inversion)
            const offsets = notes.map((n) => n.fretOffset)

            // Storage invariants (issue #506's own scope).
            expect(offsets.every((o) => o >= 0)).toBe(true)
            expect(offsets).toContain(0)
            // A genuinely playable close-position voicing, not just correct
            // pitch classes — see triad-shape-math.ts's own doc comment for
            // why naive independent-per-string computation isn't enough.
            expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThanOrEqual(4)

            // Musical correctness, resolved for a concrete reference root.
            const resolved = resolveForReferenceRoot(quality, stringSet, inversion, notes)
            expect(resolved.every((r) => r.fret >= 0)).toBe(true)

            const expectedClasses = new Set(
              TRIAD_INTERVALS[quality]!.map((iv) => ((iv % 12) + 12) % 12),
            )
            const actualClasses = new Set(resolved.map((r) => r.pitchClass))
            expect(actualClasses).toEqual(expectedClasses)

            const bassString = stringsOfSet(stringSet)[0]!
            const bassIntervalClass = TRIAD_INTERVALS[quality]![BASS_INTERVAL_INDEX[inversion]!]!
            expect(resolved.find((r) => r.string === bassString)!.pitchClass).toBe(
              bassIntervalClass,
            )
          })
        }
      }
    }
  })
})
