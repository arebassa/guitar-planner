const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const ROOT_INDEX: Record<string, number> = {
  C: 0,
  'C#': 1,
  D: 2,
  'D#': 3,
  E: 4,
  F: 5,
  'F#': 6,
  G: 7,
  'G#': 8,
  A: 9,
  'A#': 10,
  B: 11,
}

const SCALE_INTERVALS: Record<string, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
}

const QUALITY_SUFFIX: Record<string, string> = {
  major: '',
  minor: 'm',
  diminished: 'dim',
  augmented: 'aug',
  dominant7: '7',
  major7: 'maj7',
  minor7: 'm7',
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

export const AVAILABLE_KEYS = NOTES as unknown as string[]

export const DEGREE_OPTIONS = [1, 2, 3, 4, 5, 6, 7].map((d) => ({
  label: ROMAN[d],
  value: d,
}))

export const QUALITY_OPTIONS = [
  { label: 'Mayor', value: 'major' },
  { label: 'Menor', value: 'minor' },
  { label: 'Disminuido', value: 'diminished' },
  { label: 'Dom7', value: 'dominant7' },
  { label: 'Maj7', value: 'major7' },
  { label: 'm7', value: 'minor7' },
]

export const MODE_OPTIONS = [
  { label: 'Mayor', value: 'major' },
  { label: 'Menor', value: 'minor' },
]

export interface DegreeEntry {
  degree: number
  quality: string
}

export function toRoman(degree: number): string {
  return ROMAN[degree] ?? `${degree}`
}

export function qualityLabel(quality: string): string {
  return QUALITY_OPTIONS.find((q) => q.value === quality)?.label ?? quality
}

export function qualitySuffix(quality: string): string {
  return QUALITY_SUFFIX[quality] ?? ''
}

export function resolveDegree(key: string, mode: string, degree: number, quality: string): string {
  const rootIndex = ROOT_INDEX[key]
  if (rootIndex === undefined) return '?'
  const intervals = SCALE_INTERVALS[mode]
  if (!intervals) return '?'
  if (degree < 1 || degree > 7) return '?'
  const noteIndex = (rootIndex + intervals[degree - 1]) % 12
  const note = NOTES[noteIndex]
  return note + (QUALITY_SUFFIX[quality] ?? '')
}

export function resolveProgression(key: string, mode: string, degrees: DegreeEntry[]): string[] {
  return degrees.map((d) => resolveDegree(key, mode, d.degree, d.quality))
}
