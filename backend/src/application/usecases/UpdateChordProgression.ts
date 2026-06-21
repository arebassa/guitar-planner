import type {
  ChordProgressionRepository,
  UpdateChordProgressionData,
} from '../../domain/ports/chord-progression.repository.js'
import type { ChordProgression } from '../../domain/model/chord-progression.entity.js'

export class UpdateChordProgression {
  constructor(private readonly repo: ChordProgressionRepository) {}

  async execute(id: string, data: UpdateChordProgressionData): Promise<ChordProgression> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Chord progression not found'), { status: 404 })
    }
    return this.repo.update(id, data)
  }
}
