import { validateExercise } from '../../domain/model/exercise.entity.js'
import type { Exercise } from '../../domain/model/exercise.entity.js'
import type {
  ExerciseRepository,
  UpdateExerciseData,
} from '../../domain/ports/exercise.repository.js'

export class UpdateExercise {
  constructor(private readonly repo: ExerciseRepository) {}

  async execute(id: string, input: UpdateExerciseData): Promise<Exercise> {
    const exercise = await this.repo.findById(id)
    if (!exercise) throw new Error('Exercise not found')

    if (input.difficulty !== undefined || input.categoryIds !== undefined) {
      const difficulty = input.difficulty ?? exercise.difficulty
      const categoryIds = input.categoryIds ?? exercise.categories.map((c) => c.id)
      validateExercise(difficulty, categoryIds)
    }

    return this.repo.update(id, input)
  }
}
