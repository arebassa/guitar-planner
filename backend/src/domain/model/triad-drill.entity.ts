import type { TriadInversion, TriadStringSet } from './triad-shape.entity.js'

export type TriadDrillInversionMode = 'fixed' | 'all_three' | 'closest'
export type TriadDrillAdvanceMode = 'bpm' | 'manual'

export interface TriadDrill {
  readonly id: string
  readonly name: string
  readonly scaleId: string
  readonly selectedDegrees: number[]
  readonly stringSets: TriadStringSet[]
  readonly inversionMode: TriadDrillInversionMode
  readonly inversion: TriadInversion | null
  readonly fretFrom: number
  readonly fretTo: number
  readonly sequenceLength: number
  readonly advanceMode: TriadDrillAdvanceMode
  readonly beatsPerChord: number
  readonly source: 'seed' | 'user'
  readonly createdAt: Date
}
