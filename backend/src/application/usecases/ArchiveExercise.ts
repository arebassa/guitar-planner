import type { Exercise } from '../../domain/model/exercise.entity.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class ArchiveExercise {
  constructor(private readonly repo: ExerciseRepository) {}

  async execute(id: string): Promise<Exercise> {
    const exercise = await this.repo.findById(id)
    if (!exercise) throw new Error('Exercise not found')

    const hasPending = await this.repo.hasPendingPractices(id)
    if (hasPending) {
      throw Object.assign(
        new Error('Cannot archive: exercise is part of a pending practice'),
        { status: 409 },
      )
    }

    return this.repo.archive(id)
  }
}
