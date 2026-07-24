import type { ChordFingeringRepository } from '../../domain/ports/chord-fingering.repository.js'
import type { ChordRepository } from '../../domain/ports/chord.repository.js'
import type {
  ChordFingering,
  ChordFingeringData,
  CagedShapeLetter,
} from '../../domain/model/chord-fingering.entity.js'

const CAGED_SHAPE_LETTERS: readonly CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D']

export interface CreateChordFingeringDto {
  label: string
  fingeringData: ChordFingeringData
  cagedShape?: CagedShapeLetter | null
}

export class CreateChordFingering {
  constructor(
    private readonly repo: ChordFingeringRepository,
    private readonly chordRepo: ChordRepository,
  ) {}

  async execute(chordId: string, dto: CreateChordFingeringDto): Promise<ChordFingering> {
    const chord = await this.chordRepo.findById(chordId)
    if (!chord) throw Object.assign(new Error('Chord not found'), { status: 404 })
    if (!dto.label?.trim()) throw Object.assign(new Error('Label is required'), { status: 422 })
    if (dto.cagedShape != null && !CAGED_SHAPE_LETTERS.includes(dto.cagedShape))
      throw Object.assign(new Error('Invalid caged shape'), { status: 422 })
    if (dto.cagedShape != null) {
      const existing = await this.repo.findByChordIdAndShape(chordId, dto.cagedShape)
      if (existing)
        throw Object.assign(new Error('A fingering for this CAGED shape already exists'), {
          status: 409,
        })
    }
    return this.repo.create({
      chordId,
      label: dto.label.trim(),
      fingeringData: dto.fingeringData,
      cagedShape: dto.cagedShape ?? null,
    })
  }
}
