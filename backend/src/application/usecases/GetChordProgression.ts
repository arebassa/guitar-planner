import type { ChordRepository } from '../../domain/ports/chord.repository.js'
import { withChordNames } from '../../domain/services/chord-names.service.js'
import type { ChordProgressionRepository } from '../../domain/ports/chord-progression.repository.js'
import type { ChordProgression } from '../../domain/model/chord-progression.entity.js'

export class GetChordProgression {
  constructor(
    private readonly repo: ChordProgressionRepository,
    private readonly chords?: ChordRepository,
  ) {}

  async execute(id: string): Promise<ChordProgression> {
    const progression = await this.repo.findById(id)
    if (!progression) {
      throw Object.assign(new Error('Chord progression not found'), { status: 404 })
    }
    return withChordNames(progression, this.chords)
  }
}
