import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class DeleteStrummingPattern {
  constructor(
    private readonly repo: StrummingPatternRepository,
    private readonly exerciseRepo: ExerciseRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Strumming pattern not found'), { status: 404 })
    }

    const inUse = await this.exerciseRepo.hasActiveChordProgressionReferencingPattern(id)
    if (inUse) {
      throw Object.assign(
        new Error(
          'Cannot delete strumming pattern: referenced by active chord progression exercises',
        ),
        { status: 409 },
      )
    }

    return this.repo.delete(id)
  }
}
