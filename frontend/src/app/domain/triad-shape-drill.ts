import type { ChromaticNote } from './fretboard-drill'
import type { TriadInversion, TriadQuality, TriadStringSet } from './triad-shape'

export type TriadShapeDrillTimer =
  | { mode: 'free' }
  | { mode: 'countdown'; seconds: number }
  | { mode: 'metronome'; bpm: number }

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
  source: 'seed' | 'user'
  createdAt: string
}
