import type { ChordFingeringRepository } from '../../domain/ports/chord-fingering.repository.js'

export class DeleteChordFingering {
  constructor(private readonly repo: ChordFingeringRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Chord fingering not found'), { status: 404 })
    return this.repo.delete(id)
  }
}
