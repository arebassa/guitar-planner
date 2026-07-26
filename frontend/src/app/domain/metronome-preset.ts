export type CellSound = 'silent' | 'click' | 'beep' | 'wood' | 'cowbell'

export interface MetronomeCell {
  sound: CellSound
  accent: boolean
}

export interface MetronomeBeat {
  subdivisionCount: number
  cells: MetronomeCell[]
}

export type MetronomePresetMode = 'basic' | 'advanced'
export type RampMode = 'ceiling' | 'floor' | 'manual'
export type RampTrigger = 'bars' | 'time'

export interface MetronomePreset {
  id: string
  name: string
  mode: MetronomePresetMode
  timeSignature: string
  beats: MetronomeBeat[]
  rampEnabled: boolean
  rampMode: RampMode | null
  rampOffsetBpm: number | null
  startBpm: number | null
  maxBpm: number | null
  rampTrigger: RampTrigger | null
  rampInterval: number | null
  rampIncrementBpm: number | null
  createdAt: string
  updatedAt: string
}
