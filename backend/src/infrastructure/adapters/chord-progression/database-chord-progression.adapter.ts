import { randomUUID } from 'crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  ChordProgressionRepository,
  CreateChordProgressionData,
  UpdateChordProgressionData,
} from '../../../domain/ports/chord-progression.repository.js'
import type { ChordProgression, ChordRef } from '../../../domain/model/chord-progression.entity.js'

export class DatabaseChordProgressionAdapter implements ChordProgressionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateChordProgressionData): Promise<ChordProgression> {
    const row = await this.prisma.chordProgression.create({
      data: {
        id: randomUUID(),
        name: data.name,
        chords: data.chords as unknown as Prisma.InputJsonValue,
        key: data.key ?? null,
      },
    })
    return this.toEntity(row)
  }

  async findAll(): Promise<ChordProgression[]> {
    const rows = await this.prisma.chordProgression.findMany({ orderBy: { createdAt: 'desc' } })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<ChordProgression | null> {
    const row = await this.prisma.chordProgression.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateChordProgressionData): Promise<ChordProgression> {
    const row = await this.prisma.chordProgression.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.chords !== undefined && {
          chords: data.chords as unknown as Prisma.InputJsonValue,
        }),
        ...(data.key !== undefined && { key: data.key }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.chordProgression.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: { type: 'chord_changes', payload: { path: ['chordProgressionId'], equals: id } },
    })
  }

  private toEntity(row: {
    id: string
    name: string
    chords: unknown
    key: string | null
    createdAt: Date
    updatedAt: Date
  }): ChordProgression {
    return {
      id: row.id,
      name: row.name,
      chords: row.chords as ChordRef[],
      key: row.key,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
