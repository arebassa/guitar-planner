import type { ChordProgressionExerciseService } from '../../domain/services/chord-progression-exercise.service.js'
import type { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'
import { EXERCISE_TYPE } from '../../domain/model/exercise-type.js'
import {
  validateExercise,
  validateInstructionsGateRecommended,
} from '../../domain/model/exercise.entity.js'
import type { Exercise } from '../../domain/model/exercise.entity.js'
import type {
  ExerciseRepository,
  UpdateExerciseData,
} from '../../domain/ports/exercise.repository.js'
import type { CatalogPort } from '../../domain/ports/catalog.port.js'
import type { SuccessCriterionTypeRegistry } from '../../domain/ports/success-criterion.port.js'
import type { ExerciseTypeRegistry } from '../../domain/ports/exercise-type.port.js'
import type { LibraryReferencePort } from '../../domain/ports/library-reference.port.js'
import { validateLibraryReferences } from '../../domain/services/exercise-reference.service.js'

export class UpdateExercise {
  constructor(
    private readonly repo: ExerciseRepository,
    private readonly catalog: CatalogPort,
    private readonly criterionRegistry?: SuccessCriterionTypeRegistry,
    private readonly registry?: ExerciseTypeRegistry,
    private readonly library?: LibraryReferencePort,
    private readonly configs?: ExerciseConfigService,
    private readonly progressions?: ChordProgressionExerciseService,
  ) {}

  async execute(id: string, input: UpdateExerciseData): Promise<Exercise> {
    const exercise = await this.repo.findById(id)
    if (!exercise) throw new Error('Exercise not found')

    if (input.difficulty !== undefined || input.categoryIds !== undefined) {
      const difficulty = input.difficulty ?? exercise.difficulty
      const categoryIds = input.categoryIds ?? exercise.categories.map((c) => c.id)
      validateExercise(difficulty, categoryIds)
    }

    if (input.instructionsGateRecommended !== undefined || input.instructions !== undefined) {
      const recommended = input.instructionsGateRecommended ?? exercise.instructionsGateRecommended
      const instructions =
        input.instructions !== undefined ? input.instructions : exercise.instructions
      validateInstructionsGateRecommended(recommended, instructions)
    }

    if (
      input.successCriteria !== undefined &&
      input.successCriteria !== null &&
      this.criterionRegistry
    ) {
      this.criterionRegistry.validate(input.successCriteria)
    }

    // Types that normalise their payload also check it whole on every edit.
    const plugin = input.payload !== undefined ? this.registry?.resolve(exercise.type) : undefined
    if (plugin?.normalizePayload) {
      plugin.validatePayload(input.payload)
      input = { ...input, payload: plugin.normalizePayload(input.payload!) }
    }

    if (input.payload !== undefined && this.registry && this.library) {
      const { references } = this.registry.resolve(exercise.type).describe()
      await validateLibraryReferences(references, input.payload, this.library)
    }

    if (input.payload !== undefined) {
      await this.configs?.validate(exercise.type, input.payload)
      if (exercise.type === EXERCISE_TYPE.CHORD_PROGRESSION) {
        await this.progressions?.validateExercise(id, input.payload)
      }
    }

    if (input.pieceStatusKey) {
      const statuses = await this.catalog.getValues('repertoire_status')
      const valid = statuses.some((s) => s.key === input.pieceStatusKey)
      if (!valid) {
        throw Object.assign(new Error(`Invalid pieceStatusKey: "${input.pieceStatusKey}"`), {
          status: 422,
        })
      }
    }

    return this.repo.update(id, {
      name: input.name,
      successCriteria: input.successCriteria,
      difficulty: input.difficulty,
      bpm: input.bpm,
      instructions: input.instructions,
      manualPriority: input.manualPriority,
      maintenanceFrequency: input.maintenanceFrequency,
      fixedDuration: input.fixedDuration,
      minDurationMinutes: input.minDurationMinutes,
      maxDurationMinutes: input.maxDurationMinutes,
      targetDurationMinutes: input.targetDurationMinutes,
      bpmProgressionStep: input.bpmProgressionStep,
      favorite: input.favorite,
      temporaryBlockUntil: input.temporaryBlockUntil,
      physicalIntensity: input.physicalIntensity,
      isWarmup: input.isWarmup,
      instructionsGateRecommended: input.instructionsGateRecommended,
      metronomePresetId: input.metronomePresetId,
      payload: input.payload,
      url: input.url,
      categoryIds: input.categoryIds,
      title: input.title,
      artistComposer: input.artistComposer,
      section: input.section,
      pieceStatusKey: input.pieceStatusKey,
      currentBpm: input.currentBpm,
      targetBpm: input.targetBpm,
    })
  }
}
