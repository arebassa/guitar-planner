import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  TriadShapeDrillRepository,
  CreateTriadShapeDrillData,
  UpdateTriadShapeDrillData,
} from '../../../domain/ports/triad-shape-drill.repository.js'
import type { ChromaticNote } from '../../../domain/model/fretboard-drill.entity.js'
import type {
  TriadInversion,
  TriadQuality,
  TriadStringSet,
} from '../../../domain/model/triad-shape.entity.js'
import type {
  TriadShapeDrill,
  TriadShapeDrillTimer,
} from '../../../domain/model/triad-shape-drill.entity.js'

export class DatabaseTriadShapeDrillAdapter implements TriadShapeDrillRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateTriadShapeDrillData): Promise<TriadShapeDrill> {
    const row = await this.prisma.triadShapeDrill.create({
      data: {
        name: data.name,
        roots: data.roots as unknown as Prisma.InputJsonValue,
        qualities: data.qualities as unknown as Prisma.InputJsonValue,
        stringSets: data.stringSets as unknown as Prisma.InputJsonValue,
        inversions: data.inversions as unknown as Prisma.InputJsonValue,
        fretFrom: data.fretFrom,
        fretTo: data.fretTo,
        sequenceLength: data.sequenceLength,
        timer: data.timer as unknown as Prisma.InputJsonValue,
        beatsPerShape: data.beatsPerShape,
      },
    })
    return this.toEntity(row)
  }

  async findAll(q?: string): Promise<TriadShapeDrill[]> {
    const rows = await this.prisma.triadShapeDrill.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<TriadShapeDrill | null> {
    const row = await this.prisma.triadShapeDrill.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateTriadShapeDrillData): Promise<TriadShapeDrill> {
    const row = await this.prisma.triadShapeDrill.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.roots !== undefined && { roots: data.roots as unknown as Prisma.InputJsonValue }),
        ...(data.qualities !== undefined && {
          qualities: data.qualities as unknown as Prisma.InputJsonValue,
        }),
        ...(data.stringSets !== undefined && {
          stringSets: data.stringSets as unknown as Prisma.InputJsonValue,
        }),
        ...(data.inversions !== undefined && {
          inversions: data.inversions as unknown as Prisma.InputJsonValue,
        }),
        ...(data.fretFrom !== undefined && { fretFrom: data.fretFrom }),
        ...(data.fretTo !== undefined && { fretTo: data.fretTo }),
        ...(data.sequenceLength !== undefined && { sequenceLength: data.sequenceLength }),
        ...(data.timer !== undefined && { timer: data.timer as unknown as Prisma.InputJsonValue }),
        ...(data.beatsPerShape !== undefined && { beatsPerShape: data.beatsPerShape }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.triadShapeDrill.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: {
        type: 'triad_shapes',
        payload: { path: ['triadShapeDrillId'], equals: id },
      },
    })
  }

  private toEntity(row: {
    id: string
    name: string
    roots: unknown
    qualities: unknown
    stringSets: unknown
    inversions: unknown
    fretFrom: number
    fretTo: number
    sequenceLength: number
    timer: unknown
    beatsPerShape: number
    source: string
    createdAt: Date
  }): TriadShapeDrill {
    return {
      id: row.id,
      name: row.name,
      roots: row.roots as ChromaticNote[],
      qualities: row.qualities as TriadQuality[],
      stringSets: row.stringSets as TriadStringSet[],
      inversions: row.inversions as TriadInversion[],
      fretFrom: row.fretFrom,
      fretTo: row.fretTo,
      sequenceLength: row.sequenceLength,
      timer: row.timer as TriadShapeDrillTimer,
      beatsPerShape: row.beatsPerShape,
      source: row.source as 'seed' | 'user',
      createdAt: row.createdAt,
    }
  }
}
