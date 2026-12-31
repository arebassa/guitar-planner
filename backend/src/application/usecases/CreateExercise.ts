import type { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'
import { creationSource } from '../../domain/model/content-source.js'
import { randomUUID } from 'crypto'
import {
  validateExercise,
  validateInstructionsGateRecommended,
} from '../../domain/model/exercise.entity.js'
import type { Exercise } from '../../domain/model/exercise.entity.js'
import { EXERCISE_TYPE } from '../../domain/model/exercise-type.js'
import type { ExerciseType } from '../../domain/model/exercise-type.js'
import type { ManualPriority } from '../../domain/model/manual-priority.js'
import type { SuccessCriterion } from '../../domain/model/success-criterion.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { CatalogPort } from '../../domain/ports/catalog.port.js'
import type { ExerciseTypeRegistry } from '../../domain/ports/exercise-type.port.js'
import type { SuccessCriterionTypeRegistry } from '../../domain/ports/success-criterion.port.js'
import type { LibraryReferencePort } from '../../domain/ports/library-reference.port.js'
import { validateLibraryReferences } from '../../domain/services/exercise-reference.service.js'

export interface CreateExerciseInput {
  /** Validated by `creationSource`; defaults to `user`. */
  source?: string
  name: string
  successCriteria?: SuccessCriterion | null
  difficulty: number
  bpm?: number | null
  instructions?: string | null
  manualPriority?: ManualPriority | null
  maintenanceFrequency?: string | null
  fixedDuration?: boolean
  minDurationMinutes?: number | null
  maxDurationMinutes?: number | null
  targetDurationMinutes?: number | null
  bpmProgressionStep?: number | null
  favorite?: boolean
  temporaryBlockUntil?: Date | null
  physicalIntensity?: number
  isWarmup?: boolean
  instructionsGateRecommended?: boolean
  metronomePresetId?: string | null
  type?: ExerciseType
  payload?: Record<string, unknown>
  url?: string | null
  categoryIds: string[]
  title?: string | null
  artistComposer?: string | null
  section?: string | null
  pieceStatusKey?: string | null
  currentBpm?: number | null
  targetBpm?: number | null
}

export class CreateExercise {
  constructor(
    private readonly repo: ExerciseRepository,
    private readonly catalog: CatalogPort,
    private readonly registry: ExerciseTypeRegistry,
    private readonly criterionRegistry?: SuccessCriterionTypeRegistry,
    private readonly library?: LibraryReferencePort,
    private readonly configs?: ExerciseConfigService,
  ) {}

  async execute(input: CreateExerciseInput): Promise<Exercise> {
    validateExercise(input.difficulty, input.categoryIds)
    validateInstructionsGateRecommended(input.instructionsGateRecommended, input.instructions)

    const type = input.type ?? EXERCISE_TYPE.FREE
    const plugin = this.registry.resolve(type)

    if (input.payload === undefined && plugin.describe().payloadRequired) {
      throw Object.assign(new Error(`Exercise type "${type}" requires a payload`), { status: 422 })
    }

    let payload = input.payload
    if (input.payload !== undefined) {
      plugin.validatePayload(input.payload)
      payload = plugin.normalizePayload?.(input.payload) ?? input.payload
      if (this.library) {
        await validateLibraryReferences(plugin.describe().references, input.payload, this.library)
      }
      await this.configs?.validate(type, input.payload)
    }

    if (
      input.successCriteria !== undefined &&
      input.successCriteria !== null &&
      this.criterionRegistry
    ) {
      this.criterionRegistry.validate(input.successCriteria)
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

    return this.repo.create({
      id: randomUUID(),
      source: creationSource(input.source),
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
      type,
      payload: payload ?? plugin.defaultPayload(),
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
