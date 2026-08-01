import type { PrismaClient } from '@prisma/client'
import type {
  TriadShapeRepository,
  UpdateTriadShapeData,
} from '../../../domain/ports/triad-shape.repository.js'
import type {
  TriadShape,
  TriadInversion,
  TriadQuality,
  TriadShapeNote,
  TriadStringSet,
} from '../../../domain/model/triad-shape.entity.js'

type PrismaTriadShapeRow = {
  id: string
  quality: string
  stringSet: string
  inversion: string
  notes: unknown
  source: string
  createdAt: Date
  updatedAt: Date
}

export class DatabaseTriadShapeAdapter implements TriadShapeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<TriadShape[]> {
    const rows = await this.prisma.triadShape.findMany({
      orderBy: [{ quality: 'asc' }, { stringSet: 'asc' }, { inversion: 'asc' }],
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<TriadShape | null> {
    const row = await this.prisma.triadShape.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateTriadShapeData): Promise<TriadShape> {
    const row = await this.prisma.triadShape.update({
      where: { id },
      data: { notes: data.notes as object },
    })
    return this.toEntity(row)
  }

  private toEntity(row: PrismaTriadShapeRow): TriadShape {
    return {
      id: row.id,
      quality: row.quality as TriadQuality,
      stringSet: row.stringSet as TriadStringSet,
      inversion: row.inversion as TriadInversion,
      notes: row.notes as TriadShapeNote[],
      source: row.source as 'seed' | 'user',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
