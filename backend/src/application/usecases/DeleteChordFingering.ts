import type { ChordFingeringRepository } from '../../domain/ports/chord-fingering.repository.js'
import type { ExerciseRepository } from '../../domain/ports/exercise.repository.js'

export class DeleteChordFingering {
  constructor(
    private readonly repo: ChordFingeringRepository,
    private readonly exerciseRepo: ExerciseRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Chord fingering not found'), { status: 404 })

    const inUse = await this.exerciseRepo.hasActiveExerciseOrVariationReferencingChordFingering(id)
    if (inUse) {
      throw Object.assign(
        new Error('Cannot delete chord fingering: referenced by an active exercise or variation'),
        { status: 409 },
      )
    }

    return this.repo.delete(id)
  }
}
