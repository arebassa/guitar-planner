import type { MetronomePresetRepository } from '../../domain/ports/metronome-preset.repository.js'
import type { MetronomePreset } from '../../domain/model/metronome-preset.entity.js'

export class GetMetronomePresets {
  constructor(private readonly repo: MetronomePresetRepository) {}

  async execute(): Promise<MetronomePreset[]> {
    return this.repo.findAll()
  }
}
