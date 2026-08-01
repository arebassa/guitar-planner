export const TRIAD_QUALITIES = ['major', 'minor', 'diminished', 'augmented'] as const
export type TriadQuality = (typeof TRIAD_QUALITIES)[number]

export const TRIAD_STRING_SETS = ['6-5-4', '5-4-3', '4-3-2', '3-2-1'] as const
export type TriadStringSet = (typeof TRIAD_STRING_SETS)[number]

export const TRIAD_INVERSIONS = ['root', 'first', 'second'] as const
export type TriadInversion = (typeof TRIAD_INVERSIONS)[number]

export interface TriadShapeNote {
  readonly string: number
  readonly fretOffset: number
}

export interface TriadShape {
  readonly id: string
  readonly quality: TriadQuality
  readonly stringSet: TriadStringSet
  readonly inversion: TriadInversion
  readonly notes: TriadShapeNote[]
  readonly source: 'seed' | 'user'
  readonly createdAt: Date
  readonly updatedAt: Date
}
