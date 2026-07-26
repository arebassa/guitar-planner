import type { MetronomePresetRepository } from '../../domain/ports/metronome-preset.repository.js'
import type { MetronomePreset } from '../../domain/model/metronome-preset.entity.js'

export class GetMetronomePreset {
  constructor(private readonly repo: MetronomePresetRepository) {}

  async execute(id: string): Promise<MetronomePreset> {
    const preset = await this.repo.findById(id)
    if (!preset) {
      throw Object.assign(new Error('Metronome preset not found'), { status: 404 })
    }
    return preset
  }
}
