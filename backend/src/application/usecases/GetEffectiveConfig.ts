import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import type { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'

/** What a Practice generated now would freeze for an Exercise or Variation. */
export class GetEffectiveConfig {
  constructor(
    private readonly exercises: ExerciseRepository,
    private readonly variations: VariationRepository,
    private readonly configs: ExerciseConfigService,
  ) {}

  async execute(exerciseId: string, variationId?: string) {
    const exercise = await this.exercises.findById(exerciseId)
    if (!exercise) throw Object.assign(new Error('Exercise not found'), { status: 404 })
    const variation = variationId ? await this.variations.findById(variationId) : null
    if (variationId && variation?.exerciseId !== exerciseId) {
      throw Object.assign(new Error('Variation not found'), { status: 404 })
    }

    const resolved = await this.configs.resolve(exercise.type, exercise.payload, variation?.payload)
    return {
      type: exercise.type,
      overridable: resolved !== null,
      config: resolved?.config ?? exercise.payload,
      sources: resolved?.sources ?? null,
    }
  }
}
