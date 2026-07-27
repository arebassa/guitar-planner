import type { ResolvedVariation } from '../../domain/model/variation.entity.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class GetVariations {
  constructor(
    private readonly repo: VariationRepository,
    private readonly exerciseRepo: ExerciseRepository,
  ) {}

  async execute(
    exerciseId: string,
    includeArchived = false,
  ): Promise<ReadonlyArray<ResolvedVariation>> {
    const exercise = await this.exerciseRepo.findById(exerciseId)
    if (!exercise) throw Object.assign(new Error('Exercise not found'), { status: 404 })

    const variations = await this.repo.findByExerciseId(exerciseId, includeArchived)
    return variations.map((v) => ({
      ...v,
      resolvedDifficulty: v.difficulty ?? exercise.difficulty,
      resolvedBpm: v.bpm ?? exercise.bpm,
      resolvedMetronomePresetId: v.metronomePresetId ?? exercise.metronomePresetId,
    }))
  }
}
