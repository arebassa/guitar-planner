import type { ChromaticNote } from './fretboard-drill.entity.js'
import type { TriadInversion, TriadQuality, TriadStringSet } from './triad-shape.entity.js'

export type TriadShapeDrillTimer =
  | { mode: 'free' }
  | { mode: 'countdown'; seconds: number }
  | { mode: 'metronome' }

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
  /** Beats per shape in metronome timer mode — mirrors TriadDrill.beatsPerChord (issue #523). */
  readonly beatsPerShape: number
  readonly source: 'seed' | 'user'
  readonly createdAt: Date
}
