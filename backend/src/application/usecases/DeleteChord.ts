import type { ChordRepository } from '../../domain/ports/chord.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class DeleteChord {
  constructor(
    private readonly repo: ChordRepository,
    private readonly exerciseRepo: ExerciseRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Chord not found'), { status: 404 })
    }

    const inUse = await this.exerciseRepo.hasActiveExerciseOrVariationReferencingChord(id)
    if (inUse) {
      throw Object.assign(
        new Error('Cannot delete chord: referenced by an active exercise or variation'),
        { status: 409 },
      )
    }

    return this.repo.delete(id)
  }
}
