import type { ChordProgressionRepository } from '../../domain/ports/chord-progression.repository.js'
import type { ChordProgression } from '../../domain/model/chord-progression.entity.js'

export class GetChordProgressions {
  constructor(private readonly repo: ChordProgressionRepository) {}

  async execute(): Promise<ChordProgression[]> {
    return this.repo.findAll()
  }
}
