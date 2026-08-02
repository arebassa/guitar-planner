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

/** Live, in-execution fretboard label choice (issue #521) — shared between
 *  triad_shapes and triad_changes, stored on each Exercise's own payload. */
export type TriadLabelMode = 'note' | 'interval'

/** Live, in-execution fretboard view choice (issue #522) — 'current' shows
 *  only the active chord's markers (the pre-#522 behavior); 'sequence'
 *  overlays every chord in the current lap's sequence at once, with the
 *  active one visually distinct. Shared between triad_shapes and
 *  triad_changes, stored on each Exercise's own payload alongside
 *  labelMode. */
export type TriadViewScope = 'current' | 'sequence'

// Semitone → interval label, flats-only naming (same convention
// scale-fingering-diagram.component.ts's own INTERVALS uses) — an
// augmented triad's raised 5th (8 semitones from root) is therefore
// labeled 'b6', its enharmonic equivalent, same as any other 8-semitone
// interval elsewhere in the app.
const INTERVAL_LABELS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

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

/** The note sounded at a given string/fret in standard EADGBE tuning. */
export function noteAtPosition(string: number, fret: number): ChromaticNote {
  const pitchClass = (STRING_TUNING[string]! + fret) % 12
  return CHROMATIC_NOTES[pitchClass]!
}

/** The interval label (e.g. '3', 'b3', 'b5') of the note at a given
 *  string/fret relative to `root` — used by the `labelMode: 'interval'`
 *  execution view (issue #521), always relative to the currently-sounding
 *  chord's own root, never the home key. */
export function intervalLabelFromRoot(root: ChromaticNote, string: number, fret: number): string {
  const rootIdx = CHROMATIC_NOTES.indexOf(root)
  const noteIdx = CHROMATIC_NOTES.indexOf(noteAtPosition(string, fret))
  const interval = (noteIdx - rootIdx + 12) % 12
  return INTERVAL_LABELS[interval]!
}

/** Mean fret across a resolved triad's positions — the scalar used to compare
 *  overall hand position between two shapes regardless of string set. */
export function averageFret(positions: readonly ResolvedTriadPosition[]): number {
  return positions.reduce((sum, p) => sum + p.fret, 0) / positions.length
}

/**
 * Picks the inversion whose resolved position sits closest (by average fret)
 * to the previous round's position — the 'closest' inversionMode's voice-leading
 * rule. `candidates` must be supplied in root, first, second order: ties (and
 * the very first round, when `previousPositions` is null) resolve to the
 * earliest candidate in that order, i.e. prefer the lower inversion, falling
 * back to 'root' when there is no previous position to compare against.
 */
export function pickClosestInversion<
  T extends {
    readonly inversion: TriadInversion
    readonly positions: readonly ResolvedTriadPosition[]
  },
>(candidates: readonly T[], previousPositions: readonly ResolvedTriadPosition[] | null): T {
  if (previousPositions === null) {
    return candidates.find((c) => c.inversion === 'root') ?? candidates[0]!
  }
  const prevAvg = averageFret(previousPositions)
  let best = candidates[0]!
  let bestDistance = Math.abs(averageFret(best.positions) - prevAvg)
  for (const candidate of candidates.slice(1)) {
    const distance = Math.abs(averageFret(candidate.positions) - prevAvg)
    if (distance < bestDistance) {
      best = candidate
      bestDistance = distance
    }
  }
  return best
}
