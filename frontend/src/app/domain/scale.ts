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

export const SCALE_TYPE_FAMILIES: Array<{ label: string; types: ScaleType[] }> = [
  {
    label: 'Diatónicas',
    types: ['major', 'minor_natural', 'minor_harmonic', 'minor_melodic'],
  },
  {
    label: 'Pentatónicas',
    types: ['pentatonic_major', 'pentatonic_minor', 'blues'],
  },
  {
    label: 'Modos',
    types: ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'],
  },
  {
    label: 'Otras',
    types: ['chromatic', 'whole_tone'],
  },
]

export function deriveScaleName(root: ChromaticRoot, scaleType: ScaleType): string {
  return `${root} ${SCALE_TYPE_LABELS[scaleType]}`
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
  scaleType: ScaleType
  name: string
  fingerings: ScaleFingering[]
  createdAt: string
  updatedAt: string
}
