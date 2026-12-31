import type { ChordProgressionExerciseService } from '../../domain/services/chord-progression-exercise.service.js'
import type { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'
import { EXERCISE_TYPE } from '../../domain/model/exercise-type.js'
import { validateVariation } from '../../domain/model/variation.entity.js'
import type { Variation } from '../../domain/model/variation.entity.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'
import { validateVariationStrummingPattern } from '../../domain/services/variation-strumming-pattern.service.js'

export interface UpdateVariationInput {
  name?: string
  description?: string | null
  difficulty?: number | null
  bpm?: number | null
  key?: string | null
  pattern?: string | null
  fingering?: string | null
  notes?: string | null
  payload?: Record<string, unknown>
  metronomePresetId?: string | null
}

export class UpdateVariation {
  constructor(
    private readonly repo: VariationRepository,
    private readonly exerciseRepo: ExerciseRepository,
    private readonly patternRepo: StrummingPatternRepository,
    private readonly configs?: ExerciseConfigService,
    private readonly progressions?: ChordProgressionExerciseService,
  ) {}

  async execute(id: string, input: UpdateVariationInput): Promise<Variation> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Variation not found'), { status: 404 })

    if (input.name !== undefined) validateVariation(input.name)

    await validateVariationStrummingPattern(
      input.payload,
      existing.exerciseId,
      this.exerciseRepo,
      this.patternRepo,
    )
    if (input.payload !== undefined && this.configs) {
      const exercise = await this.exerciseRepo.findById(existing.exerciseId)
      if (exercise) await this.configs.validate(exercise.type, exercise.payload, input.payload)
      if (exercise?.type === EXERCISE_TYPE.CHORD_PROGRESSION) {
        await this.progressions?.validateVariation(exercise.payload, input.payload)
      }
    }

    return this.repo.update(id, input)
  }
}
