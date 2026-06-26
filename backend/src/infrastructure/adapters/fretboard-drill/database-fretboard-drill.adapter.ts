import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  FretboardDrillRepository,
  CreateFretboardDrillData,
  UpdateFretboardDrillData,
} from '../../../domain/ports/fretboard-drill.repository.js'
import type {
  FretboardDrill,
  FretboardTimer,
  FretboardAnswerMode,
  FretboardOnWrongAnswer,
  ChromaticNote,
} from '../../../domain/model/fretboard-drill.entity.js'

export class DatabaseFretboardDrillAdapter implements FretboardDrillRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateFretboardDrillData): Promise<FretboardDrill> {
    const row = await this.prisma.fretboardDrill.create({
      data: {
        name: data.name,
        fretFrom: data.fretFrom,
        fretTo: data.fretTo,
        strings: data.strings as unknown as Prisma.InputJsonValue,
        allowedNotes: data.allowedNotes as unknown as Prisma.InputJsonValue,
        noteCount: data.noteCount ?? null,
        timer: data.timer as unknown as Prisma.InputJsonValue,
        answerMode: data.answerMode as unknown as Prisma.InputJsonValue,
        onWrongAnswer: data.onWrongAnswer,
      },
    })
    return this.toEntity(row)
  }

  async findAll(q?: string): Promise<FretboardDrill[]> {
    const rows = await this.prisma.fretboardDrill.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<FretboardDrill | null> {
    const row = await this.prisma.fretboardDrill.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateFretboardDrillData): Promise<FretboardDrill> {
    const row = await this.prisma.fretboardDrill.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.fretFrom !== undefined && { fretFrom: data.fretFrom }),
        ...(data.fretTo !== undefined && { fretTo: data.fretTo }),
        ...(data.strings !== undefined && {
          strings: data.strings as unknown as Prisma.InputJsonValue,
        }),
        ...(data.allowedNotes !== undefined && {
          allowedNotes: data.allowedNotes as unknown as Prisma.InputJsonValue,
        }),
        ...(data.noteCount !== undefined && { noteCount: data.noteCount }),
        ...(data.timer !== undefined && { timer: data.timer as unknown as Prisma.InputJsonValue }),
        ...(data.answerMode !== undefined && {
          answerMode: data.answerMode as unknown as Prisma.InputJsonValue,
        }),
        ...(data.onWrongAnswer !== undefined && { onWrongAnswer: data.onWrongAnswer }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.fretboardDrill.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: {
        type: 'fretboard_notes',
        payload: { path: ['fretboardDrillId'], equals: id },
      },
    })
  }

  private toEntity(row: {
    id: string
    name: string
    fretFrom: number
    fretTo: number
    strings: unknown
    allowedNotes: unknown
    noteCount: number | null
    timer: unknown
    answerMode: unknown
    onWrongAnswer: string
    createdAt: Date
    updatedAt: Date
  }): FretboardDrill {
    return {
      id: row.id,
      name: row.name,
      fretFrom: row.fretFrom,
      fretTo: row.fretTo,
      strings: row.strings as number[],
      allowedNotes: row.allowedNotes as ChromaticNote[],
      noteCount: row.noteCount,
      timer: row.timer as FretboardTimer,
      answerMode: row.answerMode as FretboardAnswerMode,
      onWrongAnswer: row.onWrongAnswer as FretboardOnWrongAnswer,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
