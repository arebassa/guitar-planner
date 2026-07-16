import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  SpiderwalkDrillRepository,
  CreateSpiderwalkDrillData,
  UpdateSpiderwalkDrillData,
} from '../../../domain/ports/spiderwalk-drill.repository.js'
import type {
  SpiderwalkDrill,
  SpiderwalkStep,
  ExecutionTechnique,
} from '../../../domain/model/spiderwalk-drill.entity.js'

export class DatabaseSpiderwalkDrillAdapter implements SpiderwalkDrillRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateSpiderwalkDrillData): Promise<SpiderwalkDrill> {
    const row = await this.prisma.spiderwalkDrill.create({
      data: {
        name: data.name,
        defaultTechnique: data.defaultTechnique,
        steps: data.steps as unknown as Prisma.InputJsonValue,
      },
    })
    return this.toEntity(row)
  }

  async findAll(q?: string): Promise<SpiderwalkDrill[]> {
    const rows = await this.prisma.spiderwalkDrill.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<SpiderwalkDrill | null> {
    const row = await this.prisma.spiderwalkDrill.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateSpiderwalkDrillData): Promise<SpiderwalkDrill> {
    const row = await this.prisma.spiderwalkDrill.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.defaultTechnique !== undefined && { defaultTechnique: data.defaultTechnique }),
        ...(data.steps !== undefined && {
          steps: data.steps as unknown as Prisma.InputJsonValue,
        }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.spiderwalkDrill.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: {
        type: 'spiderwalk',
        payload: { path: ['spiderwalkDrillId'], equals: id },
      },
    })
  }

  private toEntity(row: {
    id: string
    name: string
    defaultTechnique: string
    steps: unknown
    createdAt: Date
  }): SpiderwalkDrill {
    return {
      id: row.id,
      name: row.name,
      defaultTechnique: row.defaultTechnique as ExecutionTechnique,
      steps: row.steps as SpiderwalkStep[],
      createdAt: row.createdAt,
    }
  }
}
