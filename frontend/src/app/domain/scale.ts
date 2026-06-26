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
