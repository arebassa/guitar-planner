import type {
  TriadInversion,
  TriadQuality,
  TriadShapeNote,
  TriadStringSet,
} from '../model/triad-shape.entity.js'

/** Pitch class (0–11, C=0) of each open string in standard EADGBE tuning. */
const STRING_TUNING: Record<number, number> = {
  1: 4, // e
  2: 11, // B
  3: 7, // G
  4: 2, // D
  5: 9, // A
  6: 4, // E
}

/** Semitone intervals (root, third, fifth) for each of the 4 supported triad qualities. */
const TRIAD_INTERVALS: Record<TriadQuality, readonly [number, number, number]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
}

const INVERSION_START_INDEX: Record<TriadInversion, number> = {
  root: 0,
  first: 1,
  second: 2,
}

/** `'4-3-2'` → `[4, 3, 2]` — already listed low-to-high pitch (lower-numbered
 *  string = higher pitch), same convention `app-triad-shape-diagram`/
 *  `app-triad-shape-editor` use on the frontend. */
export function stringsOfSet(stringSet: TriadStringSet): number[] {
  return stringSet.split('-').map(Number)
}

/**
 * Computes the canonical movable fingering for a `(quality, stringSet,
 * inversion)` combination — the same formula used both to seed the 48
 * canonical `TriadShape` rows (issue #507) and to recompute a single shape's
 * "restore to original" value (issue #506).
 *
 * Root-agnostic by construction: uses an arbitrary reference root at pitch
 * class 0 to derive each string's fret, then normalizes every offset by
 * subtracting the minimum — the resulting relative shape is invariant to
 * which reference root was used (transposing the reference root shifts every
 * string's fret by the same amount, which cancels out in the subtraction).
 *
 * Each string in the set is first assigned its chord tone (root/third/fifth,
 * rotated so the inversion's bass tone lines up with the lowest-pitched
 * string) independently — the smallest non-negative fret on *that* string
 * that sounds the target pitch class, in isolation. That alone isn't enough:
 * two pitch classes that are a single semitone apart cyclically (e.g. class
 * 11 and class 0) can land on wildly different independently-computed fret
 * numbers depending on each string's own open tuning (11 vs 0, say) — a
 * technically-correct but physically absurd double-digit-fret span for what
 * should be an adjacent-fret voicing. The other two strings are therefore
 * re-anchored to the lowest-pitched string's own independently-computed
 * fret: for each, the ±12-semitone (octave) shift of its own fret that lands
 * closest to the anchor's is chosen (pitch class — and therefore which
 * chord tone sounds — is unaffected by shifting a whole octave). Offsets are
 * then normalized by subtracting the group minimum. Keeps every seeded
 * shape within a 0–3 fret span — genuine close-position triad voicings, not
 * just correct pitch classes.
 */
export function computeCanonicalTriadShapeNotes(
  quality: TriadQuality,
  stringSet: TriadStringSet,
  inversion: TriadInversion,
): TriadShapeNote[] {
  const intervals = TRIAD_INTERVALS[quality]
  const startIndex = INVERSION_START_INDEX[inversion]
  const ordered = [
    intervals[startIndex]!,
    intervals[(startIndex + 1) % 3]!,
    intervals[(startIndex + 2) % 3]!,
  ]

  const strings = stringsOfSet(stringSet)

  const independentFrets = strings.map((string, index) => {
    const targetClass = ((ordered[index]! % 12) + 12) % 12
    return (((targetClass - STRING_TUNING[string]!) % 12) + 12) % 12
  })

  const anchor = independentFrets[0]!
  const frets = independentFrets.map((fret, index) => {
    if (index === 0) return fret
    const candidates = [fret - 12, fret, fret + 12]
    return candidates.reduce((closest, candidate) =>
      Math.abs(candidate - anchor) < Math.abs(closest - anchor) ? candidate : closest,
    )
  })

  const min = Math.min(...frets)

  return strings.map((string, index) => ({
    string,
    fretOffset: frets[index]! - min,
  }))
}
