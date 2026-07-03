export type AdvanceMode = 'bpm' | 'manual'

export interface DegreesDrill {
  id: string
  name: string
  scaleId: string
  selectedDegrees: number[] // 0-based indices into Scale.scaleType.intervals
  sequenceLength: number
  advanceMode: AdvanceMode
  beatsPerChord: number
  createdAt: string
}
