import type { ChordRepository, CreateChordData } from '../../domain/ports/chord.repository.js'
import type { Chord } from '../../domain/model/chord.entity.js'

export class CreateChord {
  constructor(private readonly repo: ChordRepository) {}

  async execute(data: CreateChordData): Promise<Chord> {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Chord name is required'), { status: 400 })
    }
    return this.repo.create({
      name: data.name.trim(),
      root: data.root,
      quality: data.quality,
      difficulty: data.difficulty,
      tags: data.tags,
    })
  }
}
