import { rejectUnknownRelation } from '../unknown-relation.js'
import type { ContentSource } from '../../../domain/model/content-source.js'
import type { PrismaClient } from '@prisma/client'
import type {
  VariationRepository,
  CreateVariationData,
  UpdateVariationData,
} from '../../../domain/ports/variation.repository.js'
import type { Variation } from '../../../domain/model/variation.entity.js'
import type { VariationState } from '../../../domain/model/variation-state.js'

type PrismaVariation = {
  id: string
  source: string
  exerciseId: string
  name: string
  description: string | null
  difficulty: number | null
  bpm: number | null
  key: string | null
  pattern: string | null
  fingering: string | null
  state: string
  notes: string | null
  payload: unknown
  archived: boolean
  metronomePresetId: string | null
  createdAt: Date
  updatedAt: Date
}

export class DatabaseVariationAdapter implements VariationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Variation | null> {
    const row = await this.prisma.variation.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async findByExerciseId(
    exerciseId: string,
    includeArchived = false,
  ): Promise<ReadonlyArray<Variation>> {
    const rows = await this.prisma.variation.findMany({
      where: { exerciseId, ...(includeArchived ? {} : { archived: false }) },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async create(data: CreateVariationData): Promise<Variation> {
    const row = await rejectUnknownRelation(
      this.prisma.variation.create({
        data: {
          id: data.id,
          source: data.source,
          exerciseId: data.exerciseId,
          name: data.name,
          description: data.description ?? null,
          difficulty: data.difficulty ?? null,
          bpm: data.bpm ?? null,
          key: data.key ?? null,
          pattern: data.pattern ?? null,
          fingering: data.fingering ?? null,
          state: data.state,
          notes: data.notes ?? null,
          payload: (data.payload ?? { version: 1 }) as never,
          metronomePresetId: data.metronomePresetId ?? null,
        },
      }),
    )
    return this.toEntity(row)
  }

  async update(id: string, data: UpdateVariationData): Promise<Variation> {
    const updateData: Record<string, unknown> = {}
    if (data.name !== undefined) updateData['name'] = data.name
    if (data.description !== undefined) updateData['description'] = data.description
    if (data.difficulty !== undefined) updateData['difficulty'] = data.difficulty
    if (data.bpm !== undefined) updateData['bpm'] = data.bpm
    if (data.key !== undefined) updateData['key'] = data.key
    if (data.pattern !== undefined) updateData['pattern'] = data.pattern
    if (data.fingering !== undefined) updateData['fingering'] = data.fingering
    if (data.notes !== undefined) updateData['notes'] = data.notes
    if (data.payload !== undefined) updateData['payload'] = data.payload
    if (data.metronomePresetId !== undefined)
      updateData['metronomePresetId'] = data.metronomePresetId

    const row = await this.prisma.variation.update({ where: { id }, data: updateData })
    return this.toEntity(row)
  }

  async archive(id: string): Promise<Variation> {
    const row = await this.prisma.variation.update({
      where: { id },
      data: { archived: true },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.variation.delete({ where: { id } })
  }

  async hasPendingPractices(id: string): Promise<boolean> {
    const count = await this.prisma.plannedExercise.count({
      where: {
        variationId: id,
        state: 'pending',
        practice: { state: { in: ['pending', 'in_progress', 'paused'] } },
      },
    })
    return count > 0
  }

  async hasAnyPracticeHistory(id: string): Promise<boolean> {
    const count = await this.prisma.plannedExercise.count({ where: { variationId: id } })
    return count > 0
  }

  async isPinnedInTemplate(id: string): Promise<boolean> {
    const count = await this.prisma.block.count({ where: { variationId: id } })
    return count > 0
  }

  async usesStrummingPattern(strummingPatternId: string, exerciseType?: string): Promise<boolean> {
    const count = await this.prisma.variation.count({
      where: {
        archived: false,
        ...(exerciseType && { exercise: { type: exerciseType } }),
        payload: { path: ['strummingPatternId'], equals: strummingPatternId },
      },
    })
    return count > 0
  }

  private toEntity(row: PrismaVariation): Variation {
    return {
      id: row.id,
      source: row.source as ContentSource,
      exerciseId: row.exerciseId,
      name: row.name,
      description: row.description,
      difficulty: row.difficulty,
      bpm: row.bpm,
      key: row.key,
      pattern: row.pattern,
      fingering: row.fingering,
      state: row.state as VariationState,
      notes: row.notes,
      payload: (row.payload ?? { version: 1 }) as Record<string, unknown>,
      archived: row.archived,
      metronomePresetId: row.metronomePresetId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
