import type { ChordFingeringRepository } from '../../domain/ports/chord-fingering.repository.js'
import type { ChordFingering } from '../../domain/model/chord-fingering.entity.js'

export class GetChordFingerings {
  constructor(private readonly repo: ChordFingeringRepository) {}

  async execute(chordId: string): Promise<ChordFingering[]> {
    return this.repo.findByChordId(chordId)
  }
}
