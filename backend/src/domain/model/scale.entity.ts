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

export const SCALE_TYPES = [
  'major',
  'minor_natural',
  'minor_harmonic',
  'minor_melodic',
  'pentatonic_major',
  'pentatonic_minor',
  'blues',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'locrian',
  'chromatic',
  'whole_tone',
] as const
export type ScaleType = (typeof SCALE_TYPES)[number]

export const SCALE_TYPE_LABELS: Record<ScaleType, string> = {
  major: 'Mayor',
  minor_natural: 'Menor natural',
  minor_harmonic: 'Menor armónica',
  minor_melodic: 'Menor melódica',
  pentatonic_major: 'Pentatónica mayor',
  pentatonic_minor: 'Pentatónica menor',
  blues: 'Blues',
  dorian: 'Dórico',
  phrygian: 'Frigio',
  lydian: 'Lidio',
  mixolydian: 'Mixolidio',
  locrian: 'Locrio',
  chromatic: 'Cromática',
  whole_tone: 'Tonos enteros',
}

export function deriveScaleName(root: ChromaticRoot, scaleType: ScaleType): string {
  return `${root} ${SCALE_TYPE_LABELS[scaleType]}`
}

export interface ScalePosition {
  string: number // 1–6
  fret: number
  isRoot: boolean
  finger?: 1 | 2 | 3 | 4
}

export interface ScaleFingering {
  readonly id: string
  readonly scaleId: string
  readonly label: string
  readonly order: number
  readonly startFret: number
  readonly fretSpan: number
  readonly positions: ScalePosition[]
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface Scale {
  readonly id: string
  readonly root: ChromaticRoot
  readonly scaleType: ScaleType
  readonly name: string
  readonly fingerings: ScaleFingering[]
  readonly createdAt: Date
  readonly updatedAt: Date
}
