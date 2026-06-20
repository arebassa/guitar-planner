import { randomUUID } from 'crypto'
import type { PrismaClient } from '@prisma/client'
import type {
  TipRepository,
  CreateTipData,
  UpdateTipData,
} from '../../../domain/ports/tip.repository.js'
import type { Tip } from '../../../domain/model/tip.entity.js'

export class DatabaseTipAdapter implements TipRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateTipData): Promise<Tip> {
    const row = await this.prisma.tip.create({
      data: {
        id: randomUUID(),
        content: data.content,
        categoryId: data.categoryId ?? null,
        weight: data.weight ?? 1.0,
      },
    })
    return this.toEntity(row)
  }

  async findAll(): Promise<Tip[]> {
    const rows = await this.prisma.tip.findMany({ orderBy: { createdAt: 'desc' } })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<Tip | null> {
    const row = await this.prisma.tip.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async findActive(categoryId?: string | null): Promise<Tip[]> {
    if (categoryId) {
      const rows = await this.prisma.tip.findMany({
        where: { active: true, categoryId },
      })
      if (rows.length > 0) return rows.map((r) => this.toEntity(r))
    }
    const rows = await this.prisma.tip.findMany({ where: { active: true } })
    return rows.map((r) => this.toEntity(r))
  }

  async update(id: string, data: UpdateTipData): Promise<Tip> {
    const row = await this.prisma.tip.update({
      where: { id },
      data: {
        ...(data.content !== undefined && { content: data.content }),
        ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
        ...(data.weight !== undefined && { weight: data.weight }),
        ...(data.active !== undefined && { active: data.active }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.tip.delete({ where: { id } })
  }

  async recordShown(id: string): Promise<Tip> {
    const row = await this.prisma.tip.update({
      where: { id },
      data: { timesShown: { increment: 1 }, lastShown: new Date() },
    })
    return this.toEntity(row)
  }

  private toEntity(row: {
    id: string
    content: string
    categoryId: string | null
    weight: number
    timesShown: number
    lastShown: Date | null
    active: boolean
    createdAt: Date
    updatedAt: Date
  }): Tip {
    return {
      id: row.id,
      content: row.content,
      categoryId: row.categoryId,
      weight: row.weight,
      timesShown: row.timesShown,
      lastShown: row.lastShown,
      active: row.active,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
