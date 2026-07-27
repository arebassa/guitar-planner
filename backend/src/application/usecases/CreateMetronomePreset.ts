import type {
  MetronomePresetRepository,
  CreateMetronomePresetData,
} from '../../domain/ports/metronome-preset.repository.js'
import {
  validateMetronomePresetRamp,
  type MetronomePreset,
} from '../../domain/model/metronome-preset.entity.js'

export class CreateMetronomePreset {
  constructor(private readonly repo: MetronomePresetRepository) {}

  async execute(data: CreateMetronomePresetData): Promise<MetronomePreset> {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Metronome preset name is required'), { status: 400 })
    }
    validateMetronomePresetRamp(data)
    return this.repo.create(data)
  }
}
