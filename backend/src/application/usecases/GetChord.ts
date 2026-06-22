import type { ChordRepository } from '../../domain/ports/chord.repository.js'
import type { Chord } from '../../domain/model/chord.entity.js'

export class GetChord {
  constructor(private readonly repo: ChordRepository) {}

  async execute(id: string): Promise<Chord> {
    const chord = await this.repo.findById(id)
    if (!chord) throw Object.assign(new Error('Chord not found'), { status: 404 })
    return chord
  }
}
