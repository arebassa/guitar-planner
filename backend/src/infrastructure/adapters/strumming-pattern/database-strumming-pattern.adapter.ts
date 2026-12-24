import type { ContentSource } from '../../../domain/model/content-source.js'
import { randomUUID } from 'crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  StrummingPatternRepository,
  CreateStrummingPatternData,
  UpdateStrummingPatternData,
} from '../../../domain/ports/strumming-pattern.repository.js'
import type {
  StrummingPattern,
  PatternCell,
} from '../../../domain/model/strumming-pattern.entity.js'

export class DatabaseStrummingPatternAdapter implements StrummingPatternRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateStrummingPatternData): Promise<StrummingPattern> {
    const row = await this.prisma.strummingPattern.create({
      data: {
        id: randomUUID(),
        source: data.source,
        name: data.name,
        timeSignature: data.timeSignature,
        subdivision: data.subdivision,
        bars: data.bars,
        generationMode: data.generationMode,
        pattern: data.pattern as unknown as Prisma.InputJsonValue,
        randomConstraints: data.randomConstraints
          ? (data.randomConstraints as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull,
      },
    })
    return this.toEntity(row)
  }

  async findAll(): Promise<StrummingPattern[]> {
    const rows = await this.prisma.strummingPattern.findMany({ orderBy: { createdAt: 'desc' } })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<StrummingPattern | null> {
    const row = await this.prisma.strummingPattern.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateStrummingPatternData): Promise<StrummingPattern> {
    const row = await this.prisma.strummingPattern.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.timeSignature !== undefined && { timeSignature: data.timeSignature }),
        ...(data.subdivision !== undefined && { subdivision: data.subdivision }),
        ...(data.bars !== undefined && { bars: data.bars }),
        ...(data.generationMode !== undefined && { generationMode: data.generationMode }),
        ...(data.pattern !== undefined && {
          pattern: data.pattern as unknown as Prisma.InputJsonValue,
        }),
        ...(data.randomConstraints !== undefined && {
          randomConstraints: data.randomConstraints
            ? (data.randomConstraints as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.strummingPattern.delete({ where: { id } })
  }

  private toEntity(row: {
    id: string
    source: string
    name: string
    timeSignature: string
    subdivision: string
    bars: number
    generationMode: string
    pattern: unknown
    randomConstraints: unknown
    createdAt: Date
    updatedAt: Date
  }): StrummingPattern {
    return {
      id: row.id,
      source: row.source as ContentSource,
      name: row.name,
      timeSignature: row.timeSignature,
      subdivision: row.subdivision,
      bars: row.bars,
      generationMode: row.generationMode,
      pattern: row.pattern as PatternCell[],
      randomConstraints: row.randomConstraints as Record<string, unknown> | null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
