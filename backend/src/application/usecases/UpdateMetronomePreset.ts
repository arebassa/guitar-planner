import type {
  MetronomePresetRepository,
  UpdateMetronomePresetData,
} from '../../domain/ports/metronome-preset.repository.js'
import {
  validateMetronomePresetRamp,
  type MetronomePreset,
} from '../../domain/model/metronome-preset.entity.js'

export class UpdateMetronomePreset {
  constructor(private readonly repo: MetronomePresetRepository) {}

  async execute(id: string, data: UpdateMetronomePresetData): Promise<MetronomePreset> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Metronome preset not found'), { status: 404 })
    }
    validateMetronomePresetRamp({ ...existing, ...data })
    return this.repo.update(id, data)
  }
}
