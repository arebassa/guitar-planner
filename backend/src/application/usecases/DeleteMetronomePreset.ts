import type { MetronomePresetRepository } from '../../domain/ports/metronome-preset.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class DeleteMetronomePreset {
  constructor(
    private readonly repo: MetronomePresetRepository,
    private readonly exerciseRepo: ExerciseRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Metronome preset not found'), { status: 404 })
    }

    const inUse = await this.exerciseRepo.hasExerciseOrVariationReferencingMetronomePreset(id)
    if (inUse) {
      throw Object.assign(
        new Error('Cannot delete metronome preset: referenced by an exercise or variation'),
        { status: 409 },
      )
    }

    return this.repo.delete(id)
  }
}
