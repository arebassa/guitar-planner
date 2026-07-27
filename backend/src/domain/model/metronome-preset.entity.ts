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

/** Validates the Ramp fields' internal consistency (ADR-0064) — a no-op
 *  when `rampEnabled` is falsy. Shared by CreateMetronomePreset and
 *  UpdateMetronomePreset (same "entities own their invariants" pattern as
 *  `validateExercise`). */
export function validateMetronomePresetRamp(data: {
  rampEnabled?: boolean
  rampMode?: RampMode | null
  rampOffsetBpm?: number | null
  startBpm?: number | null
  maxBpm?: number | null
  rampTrigger?: RampTrigger | null
  rampInterval?: number | null
  rampIncrementBpm?: number | null
}): void {
  if (!data.rampEnabled) return

  if (data.rampMode === 'ceiling' || data.rampMode === 'floor') {
    if (data.rampOffsetBpm === undefined || data.rampOffsetBpm === null) {
      throw new Error('rampOffsetBpm is required when rampMode is ceiling or floor')
    }
  } else if (data.rampMode === 'manual') {
    if (data.startBpm === undefined || data.startBpm === null) {
      throw new Error('startBpm is required when rampMode is manual')
    }
    if (data.maxBpm === undefined || data.maxBpm === null) {
      throw new Error('maxBpm is required when rampMode is manual')
    }
    if (data.startBpm >= data.maxBpm) {
      throw new Error('startBpm must be less than maxBpm')
    }
  } else {
    throw new Error('rampMode must be one of ceiling, floor, manual when rampEnabled is true')
  }

  if (!data.rampTrigger) {
    throw new Error('rampTrigger is required when rampEnabled is true')
  }
  if (data.rampInterval === undefined || data.rampInterval === null) {
    throw new Error('rampInterval is required when rampEnabled is true')
  }
  if (data.rampIncrementBpm === undefined || data.rampIncrementBpm === null) {
    throw new Error('rampIncrementBpm is required when rampEnabled is true')
  }
}
