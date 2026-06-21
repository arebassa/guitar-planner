import type { ChordRepository, UpdateChordData } from '../../domain/ports/chord.repository.js'
import type { Chord } from '../../domain/model/chord.entity.js'

export class UpdateChord {
  constructor(private readonly repo: ChordRepository) {}

  async execute(id: string, data: UpdateChordData): Promise<Chord> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Chord not found'), { status: 404 })
    }
    return this.repo.update(id, data)
  }
}
