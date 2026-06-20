import { randomUUID } from 'crypto'
import { validateExercise } from '../../domain/model/exercise.entity.js'
import type { Exercise } from '../../domain/model/exercise.entity.js'
import type { ManualPriority } from '../../domain/model/manual-priority.js'
import type { ExerciseType } from '../../domain/model/exercise-type.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'
import type { CatalogPort } from '../../domain/ports/catalog.port.js'

export interface CreateExerciseInput {
  name: string
  description?: string | null
  difficulty: number
  bpm?: number | null
  notes?: string | null
  manualPriority?: ManualPriority | null
  maintenanceFrequency?: string | null
  fixedDuration?: boolean
  minDurationMinutes?: number | null
  maxDurationMinutes?: number | null
  targetDurationMinutes?: number | null
  bpmProgressionStep?: number | null
  favorite?: boolean
  temporaryBlockUntil?: Date | null
  type?: ExerciseType
  categoryIds: string[]
  title?: string | null
  artistComposer?: string | null
  section?: string | null
  repertoireStatusKey?: string | null
  currentBpm?: number | null
  targetBpm?: number | null
}

export class CreateExercise {
  constructor(
    private readonly repo: ExerciseRepository,
    private readonly catalog: CatalogPort,
  ) {}

  async execute(input: CreateExerciseInput): Promise<Exercise> {
    validateExercise(input.difficulty, input.categoryIds)

    if (input.repertoireStatusKey) {
      const statuses = await this.catalog.getValues('repertoire_status')
      const valid = statuses.some((s) => s.key === input.repertoireStatusKey)
      if (!valid) {
        throw Object.assign(
          new Error(`Invalid repertoireStatusKey: "${input.repertoireStatusKey}"`),
          { status: 422 },
        )
      }
    }

    return this.repo.create({
      id: randomUUID(),
      name: input.name,
      description: input.description,
      difficulty: input.difficulty,
      bpm: input.bpm,
      notes: input.notes,
      manualPriority: input.manualPriority,
      maintenanceFrequency: input.maintenanceFrequency,
      fixedDuration: input.fixedDuration,
      minDurationMinutes: input.minDurationMinutes,
      maxDurationMinutes: input.maxDurationMinutes,
      targetDurationMinutes: input.targetDurationMinutes,
      bpmProgressionStep: input.bpmProgressionStep,
      favorite: input.favorite,
      temporaryBlockUntil: input.temporaryBlockUntil,
      type: input.type ?? 'general',
      categoryIds: input.categoryIds,
      title: input.title,
      artistComposer: input.artistComposer,
      section: input.section,
      repertoireStatusKey: input.repertoireStatusKey,
      currentBpm: input.currentBpm,
      targetBpm: input.targetBpm,
    })
  }
}
