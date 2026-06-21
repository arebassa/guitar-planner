import { randomUUID } from 'crypto'
import type { PrismaClient } from '@prisma/client'
import type {
  ChordRepository,
  CreateChordData,
  UpdateChordData,
} from '../../../domain/ports/chord.repository.js'
import type { Chord } from '../../../domain/model/chord.entity.js'

export class DatabaseChordAdapter implements ChordRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateChordData): Promise<Chord> {
    const row = await this.prisma.chord.create({
      data: { id: randomUUID(), name: data.name },
    })
    return this.toEntity(row)
  }

  async findAll(query?: string): Promise<Chord[]> {
    const rows = await this.prisma.chord.findMany({
      where: query ? { name: { contains: query, mode: 'insensitive' } } : undefined,
      orderBy: { name: 'asc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<Chord | null> {
    const row = await this.prisma.chord.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateChordData): Promise<Chord> {
    const row = await this.prisma.chord.update({
      where: { id },
      data: { ...(data.name !== undefined && { name: data.name }) },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.chord.delete({ where: { id } })
  }

  private toEntity(row: { id: string; name: string; createdAt: Date; updatedAt: Date }): Chord {
    return { id: row.id, name: row.name, createdAt: row.createdAt, updatedAt: row.updatedAt }
  }
}
