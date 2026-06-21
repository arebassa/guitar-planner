import type {
  ChordProgressionRepository,
  CreateChordProgressionData,
} from '../../domain/ports/chord-progression.repository.js'
import type { ChordProgression } from '../../domain/model/chord-progression.entity.js'

export class CreateChordProgression {
  constructor(private readonly repo: ChordProgressionRepository) {}

  async execute(data: CreateChordProgressionData): Promise<ChordProgression> {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Chord progression name is required'), { status: 400 })
    }
    return this.repo.create(data)
  }
}
