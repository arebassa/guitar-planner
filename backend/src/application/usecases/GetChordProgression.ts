import type { ChordProgressionRepository } from '../../domain/ports/chord-progression.repository.js'
import type { ChordProgression } from '../../domain/model/chord-progression.entity.js'

export class GetChordProgression {
  constructor(private readonly repo: ChordProgressionRepository) {}

  async execute(id: string): Promise<ChordProgression> {
    const progression = await this.repo.findById(id)
    if (!progression) {
      throw Object.assign(new Error('Chord progression not found'), { status: 404 })
    }
    return progression
  }
}
