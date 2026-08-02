import type { ChordProgressionRepository } from '../../domain/ports/chord-progression.repository.js'

export interface DeleteChordProgressionResult {
  affectedExercises: number
}

export class DeleteChordProgression {
  constructor(private readonly repo: ChordProgressionRepository) {}

  async execute(id: string): Promise<DeleteChordProgressionResult> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Chord progression not found'), { status: 404 })
    }
    const affectedExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { affectedExercises }
  }
}
