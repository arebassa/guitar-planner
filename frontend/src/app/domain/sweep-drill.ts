import type { ChromaticNote } from './fretboard-drill'

export type SweepTimer = { mode: 'free' } | { mode: 'countdown'; seconds: number }

export interface SweepDrill {
  id: string
  name: string
  allowedNotes: ChromaticNote[]
  strings: number[]
  fretFrom: number
  fretTo: number
  timer: SweepTimer
  noteCount: number | null
  createdAt: string
}
