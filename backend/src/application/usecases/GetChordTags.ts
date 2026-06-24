import type { ChordRepository } from '../../domain/ports/chord.repository.js'

export class GetChordTags {
  constructor(private readonly repo: ChordRepository) {}

  async execute(): Promise<string[]> {
    return this.repo.findAllTags()
  }
}
