import type { Exercise } from '../../domain/model/exercise.entity.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class DuplicateExercise {
  constructor(private readonly repo: ExerciseRepository) {}

  async execute(id: string): Promise<Exercise> {
    const exercise = await this.repo.findById(id)
    if (!exercise) throw new Error('Exercise not found')
    return this.repo.duplicate(id)
  }
}
