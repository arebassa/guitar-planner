import type { ChordProgressionExerciseService } from '../../domain/services/chord-progression-exercise.service.js'
import type { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'
import { creationSource } from '../../domain/model/content-source.js'
import { randomUUID } from 'crypto'
import { EXERCISE_TYPE } from '../../domain/model/exercise-type.js'
import { validateVariation } from '../../domain/model/variation.entity.js'
import type { Variation } from '../../domain/model/variation.entity.js'
import type { VariationRepository } from '../../domain/ports/variation.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'
import { validateVariationStrummingPattern } from '../../domain/services/variation-strumming-pattern.service.js'

export interface CreateVariationInput {
  /** Validated by `creationSource`; defaults to `user`. */
  source?: string
  exerciseId: string
  name: string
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

export class CreateVariation {
  constructor(
    private readonly repo: VariationRepository,
    private readonly exerciseRepo: ExerciseRepository,
    private readonly patternRepo: StrummingPatternRepository,
    private readonly configs?: ExerciseConfigService,
    private readonly progressions?: ChordProgressionExerciseService,
  ) {}

  async execute(input: CreateVariationInput): Promise<Variation> {
    const exercise = await this.exerciseRepo.findById(input.exerciseId)
    if (!exercise) throw Object.assign(new Error('Exercise not found'), { status: 404 })

    validateVariation(input.name)
    await validateVariationStrummingPattern(
      input.payload,
      input.exerciseId,
      this.exerciseRepo,
      this.patternRepo,
    )
    await this.configs?.validate(exercise.type, exercise.payload, input.payload)
    if (exercise.type === EXERCISE_TYPE.CHORD_PROGRESSION) {
      await this.progressions?.validateVariation(exercise.payload, input.payload)
    }

    return this.repo.create({
      id: randomUUID(),
      source: creationSource(input.source),
      exerciseId: input.exerciseId,
      name: input.name,
      description: input.description,
      difficulty: input.difficulty,
      bpm: input.bpm,
      key: input.key,
      pattern: input.pattern,
      fingering: input.fingering,
      state: 'accepted',
      notes: input.notes,
      payload: input.payload,
      metronomePresetId: input.metronomePresetId,
    })
  }
}
