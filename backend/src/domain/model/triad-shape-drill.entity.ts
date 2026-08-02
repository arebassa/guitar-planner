import type { ChromaticNote } from './fretboard-drill.entity.js'
import type { TriadInversion, TriadQuality, TriadStringSet } from './triad-shape.entity.js'

export type TriadShapeDrillTimer =
  | { mode: 'free' }
  | { mode: 'countdown'; seconds: number }
  | { mode: 'metronome'; bpm: number }

export interface TriadShapeDrill {
  readonly id: string
  readonly name: string
  readonly roots: ChromaticNote[]
  readonly qualities: TriadQuality[]
  readonly stringSets: TriadStringSet[]
  readonly inversions: TriadInversion[]
  readonly fretFrom: number
  readonly fretTo: number
  readonly sequenceLength: number
  readonly timer: TriadShapeDrillTimer
  readonly source: 'seed' | 'user'
  readonly createdAt: Date
}
