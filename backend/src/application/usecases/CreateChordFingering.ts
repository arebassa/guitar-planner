import type { ChordFingeringRepository } from '../../domain/ports/chord-fingering.repository.js'
import type { ChordRepository } from '../../domain/ports/chord.repository.js'
import type {
  ChordFingering,
  ChordFingeringData,
} from '../../domain/model/chord-fingering.entity.js'

export interface CreateChordFingeringDto {
  label: string
  fingeringData: ChordFingeringData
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
    return this.repo.create({ chordId, label: dto.label.trim(), fingeringData: dto.fingeringData })
  }
}
