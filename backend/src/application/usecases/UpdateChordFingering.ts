import type { ChordFingeringRepository } from '../../domain/ports/chord-fingering.repository.js'
import type {
  ChordFingering,
  ChordFingeringData,
} from '../../domain/model/chord-fingering.entity.js'

export interface UpdateChordFingeringDto {
  label?: string
  fingeringData?: ChordFingeringData
}

export class UpdateChordFingering {
  constructor(private readonly repo: ChordFingeringRepository) {}

  async execute(id: string, dto: UpdateChordFingeringDto): Promise<ChordFingering> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Chord fingering not found'), { status: 404 })
    if (dto.label !== undefined && !dto.label.trim())
      throw Object.assign(new Error('Label cannot be empty'), { status: 422 })
    return this.repo.update(id, {
      ...(dto.label !== undefined && { label: dto.label.trim() }),
      ...(dto.fingeringData !== undefined && { fingeringData: dto.fingeringData }),
    })
  }
}
