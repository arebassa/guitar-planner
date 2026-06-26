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
import { deriveScaleName, type ChromaticRoot } from '../../../domain/model/scale.entity.js'
import type { ScaleType } from '../../../domain/model/scale-type.entity.js'

type ScaleTypeRow = {
  id: string
  name: string
  intervals: unknown
  createdAt: Date
  updatedAt: Date
}

type ScaleRow = {
  id: string
  root: string
  scaleTypeId: string
  scaleType: ScaleTypeRow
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
      data: { root: data.root, scaleTypeId: data.scaleTypeId },
      include: {
        scaleType: true,
        fingerings: { orderBy: { order: 'asc' } },
      },
    })
    return this.toEntity(row as ScaleRow)
  }

  async findAll(params?: ScaleFilterParams): Promise<Scale[]> {
    const where: Prisma.ScaleWhereInput = {}
    if (params?.root?.length) where.root = { in: params.root }
    if (params?.scaleTypeId?.length) where.scaleTypeId = { in: params.scaleTypeId }
    const rows = await this.prisma.scale.findMany({
      where,
      include: {
        scaleType: true,
        fingerings: { orderBy: { order: 'asc' } },
      },
      orderBy: [{ root: 'asc' }, { scaleType: { name: 'asc' } }],
    })
    const entities = rows.map((r) => this.toEntity(r as ScaleRow))
    if (params?.q) {
      const q = params.q.toLowerCase()
      return entities.filter((s) => s.name.toLowerCase().includes(q))
    }
    return entities
  }

  async findById(id: string): Promise<Scale | null> {
    const row = await this.prisma.scale.findUnique({
      where: { id },
      include: {
        scaleType: true,
        fingerings: { orderBy: { order: 'asc' } },
      },
    })
    return row ? this.toEntity(row as ScaleRow) : null
  }

  async update(id: string, data: UpdateScaleData): Promise<Scale> {
    const row = await this.prisma.scale.update({
      where: { id },
      data: {
        ...(data.root !== undefined && { root: data.root }),
        ...(data.scaleTypeId !== undefined && { scaleTypeId: data.scaleTypeId }),
      },
      include: {
        scaleType: true,
        fingerings: { orderBy: { order: 'asc' } },
      },
    })
    return this.toEntity(row as ScaleRow)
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
    const scaleType: ScaleType = {
      id: row.scaleType.id,
      name: row.scaleType.name,
      intervals: row.scaleType.intervals as number[],
      createdAt: row.scaleType.createdAt,
      updatedAt: row.scaleType.updatedAt,
    }
    return {
      id: row.id,
      root: row.root as ChromaticRoot,
      scaleTypeId: row.scaleTypeId,
      scaleType,
      name: deriveScaleName(row.root as ChromaticRoot, row.scaleType.name),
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
