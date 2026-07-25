import type { ChordFingeringRepository } from '../../domain/ports/chord-fingering.repository.js'
import type {
  ChordFingering,
  ChordFingeringData,
  CagedShapeLetter,
} from '../../domain/model/chord-fingering.entity.js'

const CAGED_SHAPE_LETTERS: readonly CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D']

export interface UpdateChordFingeringDto {
  label?: string
  fingeringData?: ChordFingeringData
  cagedShape?: CagedShapeLetter | null
}

export class UpdateChordFingering {
  constructor(private readonly repo: ChordFingeringRepository) {}

  async execute(id: string, dto: UpdateChordFingeringDto): Promise<ChordFingering> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Chord fingering not found'), { status: 404 })
    if (dto.label !== undefined && !dto.label.trim())
      throw Object.assign(new Error('Label cannot be empty'), { status: 422 })
    if (dto.cagedShape != null && !CAGED_SHAPE_LETTERS.includes(dto.cagedShape))
      throw Object.assign(new Error('Invalid caged shape'), { status: 422 })
    if (dto.cagedShape != null) {
      const conflict = await this.repo.findByChordIdAndShape(existing.chordId, dto.cagedShape)
      if (conflict && conflict.id !== id)
        throw Object.assign(new Error('A fingering for this CAGED shape already exists'), {
          status: 409,
        })
    }
    return this.repo.update(id, {
      ...(dto.label !== undefined && { label: dto.label.trim() }),
      ...(dto.fingeringData !== undefined && { fingeringData: dto.fingeringData }),
      ...(dto.cagedShape !== undefined && { cagedShape: dto.cagedShape }),
    })
  }
}
