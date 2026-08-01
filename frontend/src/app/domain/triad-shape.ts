export const TRIAD_QUALITIES = ['major', 'minor', 'diminished', 'augmented'] as const
export type TriadQuality = (typeof TRIAD_QUALITIES)[number]

export const TRIAD_STRING_SETS = ['6-5-4', '5-4-3', '4-3-2', '3-2-1'] as const
export type TriadStringSet = (typeof TRIAD_STRING_SETS)[number]

export const TRIAD_INVERSIONS = ['root', 'first', 'second'] as const
export type TriadInversion = (typeof TRIAD_INVERSIONS)[number]

export interface TriadShapeNote {
  string: number
  fretOffset: number
}

export interface TriadShape {
  id: string
  quality: TriadQuality
  stringSet: TriadStringSet
  inversion: TriadInversion
  notes: TriadShapeNote[]
  source: 'seed' | 'user'
  createdAt: string
  updatedAt: string
}

/** `'4-3-2'` → `[4, 3, 2]` — already listed low-to-high pitch (lower-numbered
 *  string = higher pitch). Shared by the diagram, editor, and page grid. */
export function stringsOfSet(stringSet: TriadStringSet): number[] {
  return stringSet.split('-').map(Number)
}
