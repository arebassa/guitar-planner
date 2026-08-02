import type { TriadInversion, TriadStringSet } from './triad-shape'

export type TriadDrillInversionMode = 'fixed' | 'all_three' | 'closest'
export type TriadDrillAdvanceMode = 'bpm' | 'manual'

export interface TriadDrill {
  id: string
  name: string
  scaleId: string
  selectedDegrees: number[]
  stringSets: TriadStringSet[]
  inversionMode: TriadDrillInversionMode
  inversion: TriadInversion | null
  fretFrom: number
  fretTo: number
  sequenceLength: number
  advanceMode: TriadDrillAdvanceMode
  beatsPerChord: number
  source: 'seed' | 'user'
  createdAt: string
}

export interface TriadChangesPayloadV1 {
  version: 1
  triadDrillId: string
}
