import type { PrismaClient } from '@prisma/client'
import type {
  ScaleTypeRepository,
  CreateScaleTypeData,
  UpdateScaleTypeData,
  ScaleTypeFilterParams,
} from '../../../domain/ports/scale-type.repository.js'
import type { ScaleType, ScaleTypeWithCount } from '../../../domain/model/scale-type.entity.js'

type ScaleTypeRow = {
  id: string
  name: string
  intervals: unknown
  createdAt: Date
  updatedAt: Date
  _count?: { scales: number }
}

export class DatabaseScaleTypeAdapter implements ScaleTypeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateScaleTypeData): Promise<ScaleType> {
    const row = await this.prisma.scaleType.create({
      data: {
        name: data.name,
        intervals: data.intervals,
      },
    })
    return this.toEntity(row)
  }

  async findAll(params?: ScaleTypeFilterParams): Promise<ScaleTypeWithCount[]> {
    const rows = await this.prisma.scaleType.findMany({
      where: params?.q ? { name: { contains: params.q, mode: 'insensitive' } } : undefined,
      include: { _count: { select: { scales: true } } },
      orderBy: { name: 'asc' },
    })
    return rows.map((r) => this.toEntityWithCount(r as ScaleTypeRow))
  }

  async findById(id: string): Promise<ScaleTypeWithCount | null> {
    const row = await this.prisma.scaleType.findUnique({
      where: { id },
      include: { _count: { select: { scales: true } } },
    })
    return row ? this.toEntityWithCount(row as ScaleTypeRow) : null
  }

  async update(id: string, data: UpdateScaleTypeData): Promise<ScaleType> {
    const row = await this.prisma.scaleType.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.intervals !== undefined && { intervals: data.intervals }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.scaleType.delete({ where: { id } })
  }

  async countScales(id: string): Promise<number> {
    return this.prisma.scale.count({ where: { scaleTypeId: id } })
  }

  private toEntity(row: ScaleTypeRow): ScaleType {
    return {
      id: row.id,
      name: row.name,
      intervals: row.intervals as number[],
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }

  private toEntityWithCount(row: ScaleTypeRow): ScaleTypeWithCount {
    return {
      ...this.toEntity(row),
      scaleCount: row._count?.scales ?? 0,
    }
  }
}
