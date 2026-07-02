import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  SweepDrillRepository,
  CreateSweepDrillData,
  UpdateSweepDrillData,
} from '../../../domain/ports/sweep-drill.repository.js'
import type { SweepDrill, SweepTimer } from '../../../domain/model/sweep-drill.entity.js'
import type { ChromaticNote } from '../../../domain/model/fretboard-drill.entity.js'

export class DatabaseSweepDrillAdapter implements SweepDrillRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateSweepDrillData): Promise<SweepDrill> {
    const row = await this.prisma.sweepDrill.create({
      data: {
        name: data.name,
        allowedNotes: data.allowedNotes as unknown as Prisma.InputJsonValue,
        strings: data.strings as unknown as Prisma.InputJsonValue,
        fretFrom: data.fretFrom,
        fretTo: data.fretTo,
        timer: data.timer as unknown as Prisma.InputJsonValue,
        noteCount: data.noteCount ?? null,
      },
    })
    return this.toEntity(row)
  }

  async findAll(q?: string): Promise<SweepDrill[]> {
    const rows = await this.prisma.sweepDrill.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<SweepDrill | null> {
    const row = await this.prisma.sweepDrill.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateSweepDrillData): Promise<SweepDrill> {
    const row = await this.prisma.sweepDrill.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.allowedNotes !== undefined && {
          allowedNotes: data.allowedNotes as unknown as Prisma.InputJsonValue,
        }),
        ...(data.strings !== undefined && {
          strings: data.strings as unknown as Prisma.InputJsonValue,
        }),
        ...(data.fretFrom !== undefined && { fretFrom: data.fretFrom }),
        ...(data.fretTo !== undefined && { fretTo: data.fretTo }),
        ...(data.timer !== undefined && { timer: data.timer as unknown as Prisma.InputJsonValue }),
        ...(data.noteCount !== undefined && { noteCount: data.noteCount }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.sweepDrill.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: {
        type: 'fretboard_sweep',
        payload: { path: ['sweepDrillId'], equals: id },
      },
    })
  }

  private toEntity(row: {
    id: string
    name: string
    allowedNotes: unknown
    strings: unknown
    fretFrom: number
    fretTo: number
    timer: unknown
    noteCount: number | null
    createdAt: Date
  }): SweepDrill {
    return {
      id: row.id,
      name: row.name,
      allowedNotes: row.allowedNotes as ChromaticNote[],
      strings: row.strings as number[],
      fretFrom: row.fretFrom,
      fretTo: row.fretTo,
      timer: row.timer as SweepTimer,
      noteCount: row.noteCount,
      createdAt: row.createdAt,
    }
  }
}
