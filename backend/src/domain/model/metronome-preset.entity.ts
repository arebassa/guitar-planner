export type CellSound = 'silent' | 'click' | 'beep' | 'wood' | 'cowbell'

export interface MetronomeCell {
  readonly sound: CellSound
  readonly accent: boolean
}

export interface MetronomeBeat {
  readonly subdivisionCount: number
  readonly cells: MetronomeCell[]
}

export type MetronomePresetMode = 'basic' | 'advanced'
export type RampMode = 'ceiling' | 'floor' | 'manual'
export type RampTrigger = 'bars' | 'time'

export interface MetronomePreset {
  readonly id: string
  readonly name: string
  readonly mode: MetronomePresetMode
  readonly timeSignature: string
  readonly beats: MetronomeBeat[]
  readonly rampEnabled: boolean
  readonly rampMode: RampMode | null
  readonly rampOffsetBpm: number | null
  readonly startBpm: number | null
  readonly maxBpm: number | null
  readonly rampTrigger: RampTrigger | null
  readonly rampInterval: number | null
  readonly rampIncrementBpm: number | null
  readonly createdAt: Date
  readonly updatedAt: Date
}
