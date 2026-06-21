import type { ChordProgressionRepository } from '../../domain/ports/chord-progression.repository.js'

export class DeleteChordProgression {
  constructor(private readonly repo: ChordProgressionRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Chord progression not found'), { status: 404 })
    }
    return this.repo.delete(id)
  }
}
