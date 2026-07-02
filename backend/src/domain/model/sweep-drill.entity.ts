import type { ChromaticNote } from './fretboard-drill.entity.js'

export type SweepTimer = { mode: 'free' } | { mode: 'countdown'; seconds: number }

export interface SweepDrill {
  readonly id: string
  readonly name: string
  readonly allowedNotes: ChromaticNote[]
  readonly strings: number[]
  readonly fretFrom: number
  readonly fretTo: number
  readonly timer: SweepTimer
  readonly noteCount: number | null
  readonly createdAt: Date
}
