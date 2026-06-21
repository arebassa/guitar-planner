import { validateExercise } from '../../domain/model/exercise.entity.js'
import type { Exercise } from '../../domain/model/exercise.entity.js'
import type {
  ExerciseRepository,
  UpdateExerciseData,
} from '../../domain/ports/exercise.repository.js'
import type { CatalogPort } from '../../domain/ports/catalog.port.js'

export class UpdateExercise {
  constructor(
    private readonly repo: ExerciseRepository,
    private readonly catalog: CatalogPort,
  ) {}

  async execute(id: string, input: UpdateExerciseData): Promise<Exercise> {
    const exercise = await this.repo.findById(id)
    if (!exercise) throw new Error('Exercise not found')

    if (input.difficulty !== undefined || input.categoryIds !== undefined) {
      const difficulty = input.difficulty ?? exercise.difficulty
      const categoryIds = input.categoryIds ?? exercise.categories.map((c) => c.id)
      validateExercise(difficulty, categoryIds)
    }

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

    return this.repo.update(id, {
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
      payload: input.payload,
      url: input.url,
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
