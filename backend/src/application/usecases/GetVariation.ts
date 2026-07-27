import type { ResolvedVariation } from '../../domain/model/variation.entity.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class GetVariation {
  constructor(
    private readonly repo: VariationRepository,
    private readonly exerciseRepo: ExerciseRepository,
  ) {}

  async execute(id: string): Promise<ResolvedVariation> {
    const variation = await this.repo.findById(id)
    if (!variation) throw Object.assign(new Error('Variation not found'), { status: 404 })

    const exercise = await this.exerciseRepo.findById(variation.exerciseId)
    if (!exercise) throw Object.assign(new Error('Exercise not found'), { status: 404 })

    return {
      ...variation,
      resolvedDifficulty: variation.difficulty ?? exercise.difficulty,
      resolvedBpm: variation.bpm ?? exercise.bpm,
      resolvedMetronomePresetId: variation.metronomePresetId ?? exercise.metronomePresetId,
    }
  }
}
