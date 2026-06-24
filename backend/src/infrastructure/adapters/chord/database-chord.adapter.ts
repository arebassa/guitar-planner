import { randomUUID } from 'crypto'
import type { PrismaClient } from '@prisma/client'
import type {
  ChordRepository,
  CreateChordData,
  UpdateChordData,
} from '../../../domain/ports/chord.repository.js'
import type { Chord } from '../../../domain/model/chord.entity.js'

type ChordRow = {
  id: string
  name: string
  root: string | null
  quality: string | null
  difficulty: number | null
  tags: string[]
  createdAt: Date
  updatedAt: Date
}

export class DatabaseChordAdapter implements ChordRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateChordData): Promise<Chord> {
    const row = await this.prisma.chord.create({
      data: {
        id: randomUUID(),
        name: data.name,
        root: data.root ?? null,
        quality: data.quality ?? null,
        difficulty: data.difficulty ?? null,
        tags: data.tags ?? [],
      },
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

  async findAllTags(): Promise<string[]> {
    const rows = await this.prisma.chord.findMany({
      select: { tags: true },
      where: { tags: { isEmpty: false } },
    })
    const all = rows.flatMap((r) => r.tags)
    return [...new Set(all)].sort()
  }

  async update(id: string, data: UpdateChordData): Promise<Chord> {
    const row = await this.prisma.chord.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.root !== undefined && { root: data.root }),
        ...(data.quality !== undefined && { quality: data.quality }),
        ...(data.difficulty !== undefined && { difficulty: data.difficulty }),
        ...(data.tags !== undefined && { tags: data.tags }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.chord.delete({ where: { id } })
  }

  private toEntity(row: ChordRow): Chord {
    return {
      id: row.id,
      name: row.name,
      root: row.root,
      quality: row.quality,
      difficulty: row.difficulty,
      tags: row.tags,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
