import type {
  MetronomePreset,
  MetronomeBeat,
  MetronomePresetMode,
  RampMode,
  RampTrigger,
} from '../model/metronome-preset.entity.js'

export interface CreateMetronomePresetData {
  name: string
  mode: MetronomePresetMode
  timeSignature: string
  beats: MetronomeBeat[]
  rampEnabled?: boolean
  rampMode?: RampMode | null
  rampOffsetBpm?: number | null
  startBpm?: number | null
  maxBpm?: number | null
  rampTrigger?: RampTrigger | null
  rampInterval?: number | null
  rampIncrementBpm?: number | null
}

export interface UpdateMetronomePresetData {
  name?: string
  mode?: MetronomePresetMode
  timeSignature?: string
  beats?: MetronomeBeat[]
  rampEnabled?: boolean
  rampMode?: RampMode | null
  rampOffsetBpm?: number | null
  startBpm?: number | null
  maxBpm?: number | null
  rampTrigger?: RampTrigger | null
  rampInterval?: number | null
  rampIncrementBpm?: number | null
}

export interface MetronomePresetRepository {
  create(data: CreateMetronomePresetData): Promise<MetronomePreset>
  findAll(): Promise<MetronomePreset[]>
  findById(id: string): Promise<MetronomePreset | null>
  update(id: string, data: UpdateMetronomePresetData): Promise<MetronomePreset>
  delete(id: string): Promise<void>
}
