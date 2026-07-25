import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class DeleteExercise {
  constructor(private readonly repo: ExerciseRepository) {}

  async execute(id: string): Promise<void> {
    const exercise = await this.repo.findById(id)
    if (!exercise) throw new Error('Exercise not found')

    const hasHistory = await this.repo.hasAnyPracticeHistory(id)
    if (hasHistory) {
      throw Object.assign(new Error('Cannot delete: exercise has practice history'), {
        status: 409,
      })
    }

    await this.repo.delete(id)
  }
}
