import type { ChromaticNote } from './fretboard-drill'
import type { TriadInversion, TriadQuality, TriadStringSet } from './triad-shape'

export type TriadShapeDrillTimer =
  | { mode: 'free' }
  | { mode: 'countdown'; seconds: number }
  | { mode: 'metronome' }

export interface TriadShapeDrill {
  id: string
  name: string
  roots: ChromaticNote[]
  qualities: TriadQuality[]
  stringSets: TriadStringSet[]
  inversions: TriadInversion[]
  fretFrom: number
  fretTo: number
  sequenceLength: number
  timer: TriadShapeDrillTimer
  /** Beats per shape in metronome timer mode — mirrors TriadDrill.beatsPerChord (issue #523). */
  beatsPerShape: number
  source: 'seed' | 'user'
  createdAt: string
}
