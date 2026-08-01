import { CHROMATIC_NOTES, type ChromaticNote } from './fretboard-drill'
import {
  stringsOfSet,
  type TriadInversion,
  type TriadQuality,
  type TriadShape,
} from './triad-shape'

/** Pitch class (0–11, C=0) of each open string in standard EADGBE tuning —
 *  mirrors backend's triad-shape-math.ts STRING_TUNING exactly. */
const STRING_TUNING: Record<number, number> = {
  1: 4, // e
  2: 11, // B
  3: 7, // G
  4: 2, // D
  5: 9, // A
  6: 4, // E
}

/** Semitone intervals (root, third, fifth) for each of the 4 supported
 *  triad qualities — mirrors backend's TRIAD_INTERVALS exactly. */
const TRIAD_INTERVALS: Record<TriadQuality, readonly [number, number, number]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
}

const BASS_INTERVAL_INDEX: Record<TriadInversion, number> = {
  root: 0,
  first: 1,
  second: 2,
}

export interface ResolvedTriadPosition {
  string: number
  fret: number
}

/**
 * Resolves a TriadShape's stored relative fret offsets into absolute fret
 * positions for a given root — the execution-time counterpart of the
 * backend's `computeCanonicalTriadShapeNotes` (triad-shape-math.ts). A
 * TriadShape's own offsets are root-agnostic by construction (see that
 * function's docstring): the relative shape is the same regardless of which
 * root it's played against, so resolving for an arbitrary root only needs
 * to find the absolute fret of the *bass string* (the lowest-pitched string
 * in the set) that sounds the correct pitch class for that root and
 * inversion, then apply every other note's offset relative to it — the same
 * "octave-shift toward the anchor" correction the seeding formula itself
 * uses is applied here too (a bass fret can come out negative before the
 * shift, never after).
 */
export function resolveAbsolutePositions(
  shape: TriadShape,
  root: ChromaticNote,
): ResolvedTriadPosition[] {
  const strings = stringsOfSet(shape.stringSet)
  const bassString = strings[0]!
  const rootPitchClass = CHROMATIC_NOTES.indexOf(root)
  const bassIntervalClass = TRIAD_INTERVALS[shape.quality][BASS_INTERVAL_INDEX[shape.inversion]]
  const bassPitchClass = (((rootPitchClass + bassIntervalClass) % 12) + 12) % 12

  let bassActualFret = (((bassPitchClass - STRING_TUNING[bassString]!) % 12) + 12) % 12
  const bassNote = shape.notes.find((n) => n.string === bassString)!

  for (let guard = 0; guard < 5; guard++) {
    const frets = shape.notes.map((n) => bassActualFret + (n.fretOffset - bassNote.fretOffset))
    if (frets.every((f) => f >= 0)) break
    bassActualFret += 12
  }

  return shape.notes.map((n) => ({
    string: n.string,
    fret: bassActualFret + (n.fretOffset - bassNote.fretOffset),
  }))
}
