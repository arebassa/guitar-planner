import type { ChordRepository } from '../../domain/ports/chord.repository.js'

export class DeleteChord {
  constructor(private readonly repo: ChordRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Chord not found'), { status: 404 })
    }
    return this.repo.delete(id)
  }
}
