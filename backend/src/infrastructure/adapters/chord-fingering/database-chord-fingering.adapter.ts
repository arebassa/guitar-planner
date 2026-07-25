import { randomUUID } from 'crypto'
import type { PrismaClient } from '@prisma/client'
import type {
  ChordFingeringRepository,
  CreateChordFingeringInput,
  UpdateChordFingeringInput,
} from '../../../domain/ports/chord-fingering.repository.js'
import type {
  ChordFingering,
  ChordFingeringData,
  CagedShapeLetter,
} from '../../../domain/model/chord-fingering.entity.js'

type PrismaFingeringRow = {
  id: string
  chordId: string
  label: string
  fingeringData: unknown
  cagedShape: string | null
  createdAt: Date
  updatedAt: Date
}

export class DatabaseChordFingeringAdapter implements ChordFingeringRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByChordId(chordId: string): Promise<ChordFingering[]> {
    const rows = await this.prisma.chordFingering.findMany({
      where: { chordId },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<ChordFingering | null> {
    const row = await this.prisma.chordFingering.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async findByChordIdAndShape(
    chordId: string,
    cagedShape: CagedShapeLetter,
  ): Promise<ChordFingering | null> {
    const row = await this.prisma.chordFingering.findFirst({ where: { chordId, cagedShape } })
    return row ? this.toEntity(row) : null
  }

  async create(data: CreateChordFingeringInput): Promise<ChordFingering> {
    const row = await this.prisma.chordFingering.create({
      data: {
        id: randomUUID(),
        chordId: data.chordId,
        label: data.label,
        fingeringData: data.fingeringData as object,
        cagedShape: data.cagedShape ?? null,
      },
    })
    return this.toEntity(row)
  }

  async update(id: string, data: UpdateChordFingeringInput): Promise<ChordFingering> {
    const row = await this.prisma.chordFingering.update({
      where: { id },
      data: {
        ...(data.label !== undefined && { label: data.label }),
        ...(data.fingeringData !== undefined && { fingeringData: data.fingeringData as object }),
        ...(data.cagedShape !== undefined && { cagedShape: data.cagedShape }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.chordFingering.delete({ where: { id } })
  }

  private toEntity(row: PrismaFingeringRow): ChordFingering {
    return {
      id: row.id,
      chordId: row.chordId,
      label: row.label,
      fingeringData: row.fingeringData as ChordFingeringData,
      cagedShape: row.cagedShape as CagedShapeLetter | null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
