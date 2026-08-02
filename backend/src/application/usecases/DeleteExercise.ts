import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class DeleteExercise {
  constructor(private readonly repo: ExerciseRepository) {}

  async execute(id: string): Promise<void> {
    const exercise = await this.repo.findById(id)
    if (!exercise) throw new Error('Exercise not found')

    const hasHistory = await this.repo.hasAnyPracticeHistory(id)
    const pinnedBlocks = await this.repo.countReferencingBlocks(id)

    const codes: string[] = []
    if (hasHistory) codes.push('has_practice_history')
    if (pinnedBlocks > 0) codes.push('pinned_in_template')

    if (codes.length > 0) {
      throw Object.assign(new Error('Cannot delete: exercise is in use'), {
        status: 409,
        codes,
        pinnedBlocks,
      })
    }

    await this.repo.delete(id)
  }
}
