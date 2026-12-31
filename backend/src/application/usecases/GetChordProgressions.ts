import type { ChordRepository } from '../../domain/ports/chord.repository.js'
import { withChordNames } from '../../domain/services/chord-names.service.js'
import type { ChordProgressionRepository } from '../../domain/ports/chord-progression.repository.js'
import type { ChordProgression } from '../../domain/model/chord-progression.entity.js'

export class GetChordProgressions {
  constructor(
    private readonly repo: ChordProgressionRepository,
    private readonly chords?: ChordRepository,
  ) {}

  async execute(): Promise<ChordProgression[]> {
    const all = await this.repo.findAll()
    return Promise.all(all.map((p) => withChordNames(p, this.chords)))
  }
}
