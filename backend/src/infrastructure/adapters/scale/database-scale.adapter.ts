import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  ScaleRepository,
  CreateScaleData,
  UpdateScaleData,
  CreateScaleFingeringData,
  UpdateScaleFingeringData,
  ScaleFilterParams,
} from '../../../domain/ports/scale.repository.js'
import type { Scale, ScaleFingering, ScalePosition } from '../../../domain/model/scale.entity.js'
import {
  deriveScaleName,
  type ChromaticRoot,
  type ScaleType,
} from '../../../domain/model/scale.entity.js'

type ScaleRow = {
  id: string
  root: string
  scaleType: string
  createdAt: Date
  updatedAt: Date
  fingerings: ScaleFingeringRow[]
}

type ScaleFingeringRow = {
  id: string
  scaleId: string
  label: string
  order: number
  startFret: number
  fretSpan: number
  positions: unknown
  createdAt: Date
  updatedAt: Date
}

export class DatabaseScaleAdapter implements ScaleRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateScaleData): Promise<Scale> {
    const row = await this.prisma.scale.create({
      data: { root: data.root, scaleType: data.scaleType },
      include: { fingerings: { orderBy: { order: 'asc' } } },
    })
    return this.toEntity(row)
  }

  async findAll(params?: ScaleFilterParams): Promise<Scale[]> {
    const where: Prisma.ScaleWhereInput = {}
    if (params?.root?.length) where.root = { in: params.root }
    if (params?.scaleType?.length) where.scaleType = { in: params.scaleType }
    // Text search: match root or scaleType label — filter in-memory after fetch if q provided
    const rows = await this.prisma.scale.findMany({
      where,
      include: { fingerings: { orderBy: { order: 'asc' } } },
      orderBy: [{ root: 'asc' }, { scaleType: 'asc' }],
    })
    if (params?.q) {
      const q = params.q.toLowerCase()
      return rows.map((r) => this.toEntity(r)).filter((s) => s.name.toLowerCase().includes(q))
    }
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<Scale | null> {
    const row = await this.prisma.scale.findUnique({
      where: { id },
      include: { fingerings: { orderBy: { order: 'asc' } } },
    })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateScaleData): Promise<Scale> {
    const row = await this.prisma.scale.update({
      where: { id },
      data: {
        ...(data.root !== undefined && { root: data.root }),
        ...(data.scaleType !== undefined && { scaleType: data.scaleType }),
      },
      include: { fingerings: { orderBy: { order: 'asc' } } },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.scale.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: { type: 'scales', payload: { path: ['scaleId'], equals: id } },
    })
  }

  async addFingering(scaleId: string, data: CreateScaleFingeringData): Promise<ScaleFingering> {
    const row = await this.prisma.scaleFingering.create({
      data: {
        scaleId,
        label: data.label,
        order: data.order,
        startFret: data.startFret,
        fretSpan: data.fretSpan ?? 5,
        positions: data.positions as unknown as Prisma.InputJsonValue,
      },
    })
    return this.toFingeringEntity(row)
  }

  async updateFingering(
    scaleId: string,
    fingeringId: string,
    data: UpdateScaleFingeringData,
  ): Promise<ScaleFingering> {
    const row = await this.prisma.scaleFingering.update({
      where: { id: fingeringId, scaleId },
      data: {
        ...(data.label !== undefined && { label: data.label }),
        ...(data.order !== undefined && { order: data.order }),
        ...(data.startFret !== undefined && { startFret: data.startFret }),
        ...(data.fretSpan !== undefined && { fretSpan: data.fretSpan }),
        ...(data.positions !== undefined && {
          positions: data.positions as unknown as Prisma.InputJsonValue,
        }),
      },
    })
    return this.toFingeringEntity(row)
  }

  async deleteFingering(scaleId: string, fingeringId: string): Promise<void> {
    await this.prisma.scaleFingering.delete({ where: { id: fingeringId, scaleId } })
  }

  async reorderFingerings(scaleId: string, orderedIds: string[]): Promise<void> {
    await this.prisma.$transaction(
      orderedIds.map((id, index) =>
        this.prisma.scaleFingering.update({
          where: { id, scaleId },
          data: { order: index + 1 },
        }),
      ),
    )
  }

  private toEntity(row: ScaleRow): Scale {
    return {
      id: row.id,
      root: row.root as ChromaticRoot,
      scaleType: row.scaleType as ScaleType,
      name: deriveScaleName(row.root as ChromaticRoot, row.scaleType as ScaleType),
      fingerings: row.fingerings.map((f) => this.toFingeringEntity(f)),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }

  private toFingeringEntity(row: ScaleFingeringRow): ScaleFingering {
    return {
      id: row.id,
      scaleId: row.scaleId,
      label: row.label,
      order: row.order,
      startFret: row.startFret,
      fretSpan: row.fretSpan,
      positions: row.positions as ScalePosition[],
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
