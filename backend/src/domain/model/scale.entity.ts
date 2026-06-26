import type { ScaleType } from './scale-type.entity.js'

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

export function deriveScaleName(root: ChromaticRoot, scaleTypeName: string): string {
  return `${root} ${scaleTypeName}`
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
  readonly scaleTypeId: string
  readonly scaleType: ScaleType
  readonly name: string
  readonly fingerings: ScaleFingering[]
  readonly createdAt: Date
  readonly updatedAt: Date
}
