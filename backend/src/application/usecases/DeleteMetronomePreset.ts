import type { MetronomePresetRepository } from '../../domain/ports/metronome-preset.repository.js'

export class DeleteMetronomePreset {
  constructor(private readonly repo: MetronomePresetRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Metronome preset not found'), { status: 404 })
    }
    return this.repo.delete(id)
  }
}
