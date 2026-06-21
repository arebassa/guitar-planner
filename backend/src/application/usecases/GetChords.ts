import type { ChordRepository } from '../../domain/ports/chord.repository.js'
import type { Chord } from '../../domain/model/chord.entity.js'

export class GetChords {
  constructor(private readonly repo: ChordRepository) {}

  async execute(query?: string): Promise<Chord[]> {
    return this.repo.findAll(query)
  }
}
