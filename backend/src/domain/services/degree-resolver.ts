const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const ROOT_INDEX: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
}

export function isProgressionKey(value: unknown): value is string {
  return typeof value === 'string' && value in ROOT_INDEX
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

export function resolveDegree(key: string, mode: string, degree: number, quality: string): string {
  const rootIndex = ROOT_INDEX[key]
  if (rootIndex === undefined) throw new Error(`Unknown key: ${key}`)

  const intervals = SCALE_INTERVALS[mode]
  if (!intervals) throw new Error(`Unknown mode: ${mode}`)

  if (degree < 1 || degree > 7) throw new Error(`Degree must be 1–7, got ${degree}`)

  const noteIndex = (rootIndex + intervals[degree - 1]) % 12
  const note = NOTES[noteIndex]
  const suffix = QUALITY_SUFFIX[quality] ?? ''
  return note + suffix
}

export function resolveProgression(
  key: string,
  mode: string,
  degrees: ReadonlyArray<{ degree: number; quality: string }>,
): string[] {
  return degrees.map((d) => resolveDegree(key, mode, d.degree, d.quality))
}
