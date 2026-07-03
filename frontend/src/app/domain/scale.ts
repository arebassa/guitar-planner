export const CHROMATIC_ROOTS = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const
export type ChromaticRoot = (typeof CHROMATIC_ROOTS)[number]

export interface ScaleType {
  id: string
  name: string
  intervals: number[]
  createdAt: string
  updatedAt: string
}

export interface ScaleTypeWithCount extends ScaleType {
  scaleCount: number
}

export type ScaleDisplayMode = 'empty' | 'note' | 'interval' | 'finger'
export type ScaleDirection = 'ascending' | 'descending' | 'both'

export interface ScalePosition {
  string: number // 1–6
  fret: number
  isRoot: boolean
  finger?: 1 | 2 | 3 | 4
}

export interface ScaleFingering {
  id: string
  scaleId: string
  label: string
  order: number
  startFret: number
  fretSpan: number
  positions: ScalePosition[]
  createdAt: string
  updatedAt: string
}

export interface Scale {
  id: string
  root: ChromaticRoot
  scaleTypeId: string
  scaleType: ScaleType
  name: string
  fingerings: ScaleFingering[]
  createdAt: string
  updatedAt: string
}

// Interval labels for display
export const INTERVAL_LABELS = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7']

// Chromatic notes for C root preview
const C_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export function previewNotes(intervals: number[]): string {
  return intervals.map((i) => C_NOTES[i]).join(' · ')
}

export interface DegreeInfo {
  index: number // 0-based
  roman: string // 'I', 'IIm', 'IIIdim', ...
  quality: 'major' | 'minor' | 'diminished' | 'augmented'
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

/**
 * Derives the diatonic triad quality + Roman numeral for each degree of a scale,
 * by stacking thirds within the scale's own intervals. See ADR-0038 /
 * specs/ui/degrees-drill-form.spec.md.
 */
export function deriveScaleDegrees(scale: Scale): DegreeInfo[] {
  const intervals = scale.scaleType.intervals
  const n = intervals.length
  return intervals.map((_, i) => {
    const third = (intervals[(i + 2) % n] - intervals[i] + 12) % 12
    const fifth = (intervals[(i + 4) % n] - intervals[i] + 12) % 12
    let quality: DegreeInfo['quality']
    if (third === 4 && fifth === 7) quality = 'major'
    else if (third === 3 && fifth === 7) quality = 'minor'
    else if (third === 3 && fifth === 6) quality = 'diminished'
    else if (third === 4 && fifth === 8) quality = 'augmented'
    else quality = 'major'
    const suffix =
      quality === 'minor'
        ? 'm'
        : quality === 'diminished'
          ? 'dim'
          : quality === 'augmented'
            ? 'aug'
            : ''
    return { index: i, roman: (ROMAN_NUMERALS[i] ?? `${i + 1}`) + suffix, quality }
  })
}
