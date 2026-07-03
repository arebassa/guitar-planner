export type AdvanceMode = 'bpm' | 'manual'

export interface DegreesDrill {
  readonly id: string
  readonly name: string
  readonly scaleId: string
  readonly selectedDegrees: number[] // 0-based indices into Scale.scaleType.intervals — at least 1
  readonly sequenceLength: number
  readonly advanceMode: AdvanceMode
  readonly beatsPerChord: number
  readonly createdAt: Date
}
